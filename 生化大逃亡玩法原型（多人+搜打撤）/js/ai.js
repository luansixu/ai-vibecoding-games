/**
 * ============================================
 * 生化大逃杀 - AI系统 (战术增强版)
 * Bio-Escape Tactical AI System
 * ============================================
 * 控制非玩家角色的行为
 * 包含：个体性格、战术行为、视觉反馈
 */

var AI = (function() {
    'use strict';

    var self = {};

    // AI配置
    var config = CONFIG.AI;

    // ========================================
    // 辅助函数
    // ========================================

    /**
     * 设置AI状态图标
     */
    function setAIState(human, stateName) {
        if (!human.personality) return;
        
        var stateConfig = config.stateIcons[stateName];
        if (stateConfig) {
            human.aiState = stateName;
            human.aiStateIcon = stateConfig;
        }
    }

    /**
     * 获取其他AI队友
     */
    function getOtherAIHumans(human) {
        return Entities.humans.filter(function(h) {
            return h.isAI && h.id !== human.id && h.state === CONFIG.EntityState.ALIVE;
        });
    }

    /**
     * 检查是否有队友正在爬梯子
     */
    function isAnyTeammateClimbing(human) {
        var teammates = getOtherAIHumans(human);
        for (var i = 0; i < teammates.length; i++) {
            if (teammates[i].isClimbing) {
                return true;
            }
        }
        // 也检查玩家
        var player = Entities.playerEntity;
        if (player && player.state === CONFIG.EntityState.ALIVE && player.isClimbing) {
            return true;
        }
        return false;
    }

    /**
     * 检查是否有队友在附近需要等待
     */
    function hasLaggingTeammate(human, threshold) {
        var teammates = getOtherAIHumans(human);
        for (var i = 0; i < teammates.length; i++) {
            var dist = Utils.distance(human.x, human.y, teammates[i].x, teammates[i].y);
            if (dist > threshold && teammates[i].y < human.y - 1) {
                return true;
            }
        }
        return false;
    }

    /**
     * 获取与其他AI的最小距离
     */
    function getMinDistanceToOtherAI(human) {
        var minDist = Infinity;
        var teammates = getOtherAIHumans(human);
        teammates.forEach(function(t) {
            var dist = Utils.distance(human.x, human.y, t.x, t.y);
            if (dist < minDist) {
                minDist = dist;
            }
        });
        return minDist;
    }
    
    /**
     * 检查门是否是未解锁的特殊门（钥匙门或金币门）
     * 特殊门在未解锁前怪物不会攻击
     * @param {Object} door - 门对象
     * @returns {boolean} 是否是未解锁的特殊门
     */
    function isLockedSpecialDoor(door) {
        // 检查门是否有类型
        if (!door || !door.doorType) return false;
        
        // 检查是否是特殊门类型
        if (door.doorType === 'key' || door.doorType === 'coin') {
            // 检查是否已解锁
            // 如果 isUnlocked 为 true，则门已解锁，可以被攻击
            return !door.isUnlocked;
        }
        
        return false;
    }

    /**
     * 获取远离其他AI的方向
     */
    function getSpreadDirection(human) {
        var teammates = getOtherAIHumans(human);
        if (teammates.length === 0) return 0;

        var avgX = 0;
        teammates.forEach(function(t) {
            avgX += t.x;
        });
        avgX /= teammates.length;

        // 远离平均位置的方向
        return human.x > avgX ? 1 : -1;
    }

    // ========================================
    // 人类AI主逻辑（简化反应式版本）
    // ========================================

    /**
     * 更新人类AI
     * 核心逻辑：向撤离区移动，被阻挡时分析原因并处理
     */
    self.updateHumanAI = function(human, dt) {
        if (!human.isAI || human.state !== CONFIG.EntityState.ALIVE) return;

        // 初始化
        human.isShooting = false;
        
        // 获取撤离区
        var evac = Objects.evacuationZone;
        if (!evac) return;

        // 检查是否已到达撤离区
        if (Objects.isInEvacuationZone(human)) {
            handleEvacuationZoneBehavior(human, dt);
            return;
        }

        // 检查是否在梯子上
        if (LadderSystem.isOnLadder(human)) {
            LadderSystem.aiClimb(human, true, dt);
            setAIState(human, 'climbing');
            return;
        }
        
        // 优先检查：是否在任何门的解锁区域内
        var unlockZoneDoor = Objects.getUnlockZoneDoor(human);
        if (unlockZoneDoor) {
            // 在解锁区域内，执行解锁逻辑
            handleLockedDoorSimple(human, unlockZoneDoor, dt);
            handleCombatSimple(human);
            applyHumanSeparation(human, dt);
            return;
        }

        // 分析当前状况并决定行动
        var blockage = analyzeBlockageSimple(human, evac);
        
        if (blockage) {
            handleBlockageSimple(human, blockage, dt);
        } else {
            moveTowardsTargetSimple(human, evac.x + evac.width / 2, dt);
            setAIState(human, 'alert');
        }

        // 处理战斗（速度为0时可以射击）
        handleCombatSimple(human);
        
        // 分散逻辑：避免AI重叠
        applyHumanSeparation(human, dt);
    };
    
    /**
     * 撤离区行为处理
     * - 攻击范围内有敌人：战斗状态
     * - 攻击范围内无敌人：在撤离区内以一半速度随机移动
     */
    function handleEvacuationZoneBehavior(human, dt) {
        var evac = Objects.evacuationZone;
        if (!evac) {
            human.velocityX = 0;
            return;
        }
        
        // 检查攻击范围内是否有敌人
        var nearestEnemy = Entities.findNearestEnemy(human, human.weapon.range);
        
        if (nearestEnemy) {
            // 攻击范围内有敌人 → 战斗状态
            human.velocityX = 0;
            human.isShooting = true;
            human.lookDirection = nearestEnemy.x > human.x ? 1 : -1;
            human.facingDirection = human.lookDirection;
            setAIState(human, 'aiming');
        } else {
            // 攻击范围内无敌人 → 在撤离区内随机移动
            human.isShooting = false;
            setAIState(human, 'safe');
            
            // 初始化随机移动状态
            if (!human.evacPatrolTimer) {
                human.evacPatrolTimer = 0;
                human.evacPatrolDir = Math.random() > 0.5 ? 1 : -1;
            }
            
            // 更新巡逻计时器
            human.evacPatrolTimer -= dt;
            if (human.evacPatrolTimer <= 0) {
                // 随机切换方向（每1-3秒切换一次）
                human.evacPatrolTimer = 1 + Math.random() * 2;
                human.evacPatrolDir = Math.random() > 0.5 ? 1 : -1;
            }
            
            // 计算撤离区边界
            var evacLeft = evac.x + 0.5;  // 留一点边距
            var evacRight = evac.x + evac.width - 0.5;
            
            // 检查是否会超出边界
            var halfSpeed = human.speed * 0.5;
            var nextX = human.x + human.evacPatrolDir * halfSpeed * dt;
            
            if (nextX < evacLeft) {
                // 到达左边界，转向
                human.evacPatrolDir = 1;
                human.x = evacLeft;
            } else if (nextX > evacRight) {
                // 到达右边界，转向
                human.evacPatrolDir = -1;
                human.x = evacRight;
            }
            
            // 以一半速度移动
            human.velocityX = human.evacPatrolDir * halfSpeed;
            human.facingDirection = human.evacPatrolDir;
        }
    }
    
    /**
     * 人类AI分散逻辑（已禁用物理分离）
     * 改为仅视觉分离：逻辑上可以重叠，渲染时错开显示
     * 计算视觉偏移量供渲染使用
     */
    function applyHumanSeparation(human, dt) {
        // 不再物理分离，只计算视觉偏移
        // 视觉偏移在 game.js 的 renderEntities 中处理
        
        // 清除之前可能存在的物理分离效果
        // 人类之间可以自由穿过
    }

    /**
     * 分析阻挡原因
     * 重要：先检测当前楼层的门和墙壁，再决定是否上楼！
     */
    function analyzeBlockageSimple(human, evac) {
        var evacCenterX = evac.x + evac.width / 2;
        var moveDir = evacCenterX > human.x ? 1 : -1;
        
        // 获取当前楼层（使用当前关卡的楼层高度）
        var floorHeight = CONFIG.Levels.currentFloorHeight;
        var currentFloor = Math.floor(human.y / floorHeight);
        var evacFloor = Math.floor(evac.y / floorHeight);
        
        // 检查是否正在绕墙状态（持续直到换楼层成功）
        if (human.wallBypassState && human.wallBypassState.active) {
            // 检查是否已经换到其他楼层
            if (currentFloor !== human.wallBypassState.originalFloor) {
                // 成功换楼层，清除绕墙状态
                human.wallBypassState = null;
            } else {
                // 仍在原楼层，继续绕墙
                return { reason: 'wall_blocking', wall: human.wallBypassState.wall };
            }
        }
        
        // 刚离开梯子时不检测墙壁（防止循环爬同一个梯子）
        if (human.ladderExitCooldown && human.ladderExitCooldown > 0) {
            // 冷却期间检查是否需要换楼层，但不检测墙壁
            if (evacFloor > currentFloor) {
                return { reason: 'need_climb_up' };
            }
            if (evacFloor < currentFloor) {
                return { reason: 'need_climb_down' };
            }
            return null;
        }
        
        // 1. 检查当前楼层到目标之间是否有墙壁阻挡
        var wallBetween = findWallBetween(human, evacCenterX, currentFloor);
        if (wallBetween) {
            // 设置绕墙状态
            human.wallBypassState = {
                active: true,
                wall: wallBetween,
                originalFloor: currentFloor
            };
            return { reason: 'wall_blocking', wall: wallBetween };
        }
        
        // 2. 检查当前楼层是否有锁着的门阻挡前进
        var lockedDoor = findLockedDoorOnFloor(human, currentFloor, moveDir);
        if (lockedDoor) {
            return { reason: 'locked_door', door: lockedDoor };
        }
        
        // 3. 当前楼层没有阻挡，检查是否需要换楼层
        if (evacFloor > currentFloor) {
            return { reason: 'need_climb_up' };
        }
        if (evacFloor < currentFloor) {
            return { reason: 'need_climb_down' };
        }
        
        return null;
    }
    
    /**
     * 查找实体到目标之间是否有墙壁阻挡
     * @param {Object} entity - 实体
     * @param {number} targetX - 目标X坐标
     * @param {number} floor - 当前楼层（0-based）
     * @returns {Object|null} 阻挡的墙壁或null
     */
    function findWallBetween(entity, targetX, floor) {
        var colliders = Physics.getStaticColliders();
        var floorHeight = CONFIG.Levels.currentFloorHeight;
        var floorY = floor * floorHeight;  // 楼层底部Y坐标
        var floorTop = floorY + floorHeight;
        
        var minX = Math.min(entity.x, targetX);
        var maxX = Math.max(entity.x, targetX);
        
        for (var i = 0; i < colliders.length; i++) {
            var collider = colliders[i];
            if (collider.type !== 'wall') continue;
            
            // 检查墙壁是否在当前楼层
            var wallTop = collider.y + collider.height;
            var wallBottom = collider.y;
            if (wallBottom > floorTop || wallTop < floorY) continue;
            
            // 检查墙壁是否在实体和目标之间
            var wallLeft = collider.x;
            var wallRight = collider.x + collider.width;
            
            // 墙壁的X范围与[entity.x, targetX]范围有交集
            if (wallRight > minX && wallLeft < maxX) {
                return collider;
            }
        }
        
        return null;
    }
    
    /**
     * 旧版函数（向后兼容）- 检测前方墙壁
     */
    function findWallAhead(entity, floor, moveDir) {
        var colliders = Physics.getStaticColliders();
        var checkDist = 1.5;
        var floorHeight = CONFIG.Levels.currentFloorHeight;
        var floorY = floor * floorHeight;
        
        for (var i = 0; i < colliders.length; i++) {
            var collider = colliders[i];
            if (collider.type !== 'wall') continue;
            
            var wallTop = collider.y + collider.height;
            var wallBottom = collider.y;
            if (wallBottom > floorY + floorHeight || wallTop < floorY) continue;
            
            var wallCenterX = collider.x + collider.width / 2;
            var dx = wallCenterX - entity.x;
            
            if (dx * moveDir > 0 && Math.abs(dx) < checkDist) {
                return collider;
            }
        }
        
        return null;
    }

    /**
     * 查找当前楼层上，在前进方向的锁着的门
     * 排除主大门（d1），因为那是怪物进攻用的
     */
    function findLockedDoorOnFloor(human, floor, moveDir) {
        var doors = Objects.doors;
        var best = null;
        var bestDist = Infinity;
        
        for (var i = 0; i < doors.length; i++) {
            var door = doors[i];
            
            // 跳过未锁、已破坏、主大门
            if (!door.isLocked) continue;
            if (door.state === CONFIG.DoorState.BROKEN) continue;
            if (door.isMainGate) continue;
            
            // 检查是否在同一楼层
            var doorFloor = Math.floor(door.y / CONFIG.Levels.currentFloorHeight);
            if (doorFloor !== floor) continue;
            
            // 优先检查：如果AI已经在这个门的解锁区域内，直接返回这个门
            if (Objects.isInUnlockZone(human, door)) {
                return door;
            }
            
            // 检查是否在前进方向上
            var dx = door.x - human.x;
            if (dx * moveDir <= 0) continue;  // 门在身后且不在解锁区域，跳过
            
            // 找最近的锁着的门
            var dist = Math.abs(dx);
            if (dist < bestDist) {
                bestDist = dist;
                best = door;
            }
        }
        
        return best;
    }

    /**
     * 处理阻挡
     */
    function handleBlockageSimple(human, blockage, dt) {
        switch (blockage.reason) {
            case 'need_climb_up':
                handleNeedClimbUpSimple(human, dt);
                break;
            case 'need_climb_down':
                handleNeedClimbDownSimple(human, dt);
                break;
            case 'locked_door':
                handleLockedDoorSimple(human, blockage.door, dt);
                break;
            case 'wall_blocking':
                // 墙壁阻挡：需要找梯子绕过去
                handleWallBlockingSimple(human, blockage.wall, dt);
                break;
            default:
                human.velocityX = 0;
                setAIState(human, 'alert');
        }
    }
    
    /**
     * 处理墙壁阻挡
     * 找梯子爬到其他楼层绕过墙壁
     */
    function handleWallBlockingSimple(human, wall, dt) {
        setAIState(human, 'climbing');
        
        // **关键修复**：冷却期间不进入梯子
        if (human.ladderExitCooldown && human.ladderExitCooldown > 0) {
            // 冷却期间继续朝撤离区移动
            var evac = Objects.evacuationZone;
            if (evac) {
                var dx = evac.x - human.x;
                human.velocityX = (dx > 0 ? 1 : -1) * human.speed;
                human.facingDirection = dx > 0 ? 1 : -1;
            }
            return;
        }
        
        // 找最近的能用的梯子
        var ladders = Physics.getLadderZones();
        var bestLadder = null;
        var bestDist = Infinity;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var dist = Math.abs(ladder.x - human.x);
            
            // 梯子必须在当前楼层可以到达（不在墙壁后面）
            var wallCenterX = wall.x + wall.width / 2;
            var ladderIsBeforeWall = (human.x < wallCenterX) ? 
                (ladder.x < wallCenterX) : (ladder.x > wallCenterX);
            
            if (ladderIsBeforeWall && dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
            }
        }
        
        if (bestLadder) {
            // 移动到梯子位置
            var dx = bestLadder.x - human.x;
            if (Math.abs(dx) > 0.5) {
                human.velocityX = (dx > 0 ? 1 : -1) * human.speed;
                human.facingDirection = dx > 0 ? 1 : -1;
            } else {
                // 到达梯子，开始爬
                human.velocityX = 0;
                human.x = bestLadder.x;
                human.climbingLadder = bestLadder;
                human.isClimbing = true;
                human.velocityY = CONFIG.Ladder.climbSpeed;
            }
        } else {
            // 没有找到可用的梯子，停止
            human.velocityX = 0;
        }
    }

    /**
     * 处理需要上楼
     */
    function handleNeedClimbUpSimple(human, dt) {
        setAIState(human, 'climbing');
        
        var ladder = findNearestLadderOnFloorSimple(human.x, human.y);
        
        if (ladder) {
            var atLadder = LadderSystem.aiMoveToLadder(human, ladder, dt);
            if (atLadder) {
                LadderSystem.aiClimb(human, true, dt);
            }
        } else {
            human.velocityX = 0;
        }
    }

    /**
     * 处理需要下楼
     */
    function handleNeedClimbDownSimple(human, dt) {
        setAIState(human, 'climbing');
        
        var ladder = findLadderToGoDownSimple(human.x, human.y);
        
        if (ladder) {
            var atLadder = LadderSystem.aiMoveToLadder(human, ladder, dt);
            if (atLadder) {
                LadderSystem.aiClimb(human, false, dt);
            }
        } else {
            human.velocityX = 0;
        }
    }

    /**
     * 处理锁着的门（使用新的解锁区域系统）
     */
    function handleLockedDoorSimple(human, door, dt) {
        // 检查是否已经在解锁区域内
        if (Objects.isInUnlockZone(human, door)) {
            // 在解锁区域内：确保被添加到解锁者列表
            // 无论之前的isUnlocking状态如何，都尝试加入当前门的解锁队列
            Objects.enterUnlockZone(human, door);
            
            // 锁定位置，专注解锁和射击
            human.velocityX = 0;
            setAIState(human, 'unlocking');
            
            // 解锁进度在 Objects.update 中更新
        } else {
            // 不在解锁区域：如果之前在解锁其他门，需要退出
            if (human.isUnlocking && human.unlockingDoor && human.unlockingDoor.id !== door.id) {
                Objects.exitUnlockZone(human, human.unlockingDoor);
            }
            
            // 移动到门前
            moveTowardsTargetSimple(human, door.x, dt);
            setAIState(human, 'alert');
        }
    }

    /**
     * 处理战斗（速度为0时可以射击）
     */
    function handleCombatSimple(human) {
        if (Math.abs(human.velocityX) > 0.1) return;
        if (LadderSystem.isOnLadder(human)) return;
        
        var enemy = Entities.findNearestEnemy(human, human.weapon.range);
        if (enemy) {
            human.isShooting = true;
            human.lookDirection = enemy.x > human.x ? 1 : -1;
            human.facingDirection = human.lookDirection;
        }
    }

    /**
     * 向目标移动
     */
    function moveTowardsTargetSimple(human, targetX, dt) {
        var dx = targetX - human.x;
        
        if (Math.abs(dx) > 0.5) {
            human.velocityX = (dx > 0 ? 1 : -1) * human.speed;
            human.facingDirection = dx > 0 ? 1 : -1;
        } else {
            human.velocityX = 0;
        }
    }

    /**
     * 找当前楼层最近的梯子
     */
    function findNearestLadderOnFloorSimple(x, y) {
        var ladders = Physics.getLadderZones();
        var nearest = null;
        var nearestDist = Infinity;
        
        ladders.forEach(function(ladder) {
            if (Math.abs(ladder.y - y) < 2) {
                var dist = Math.abs(x - ladder.x);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearest = ladder;
                }
            }
        });
        
        return nearest;
    }

    /**
     * 找可以往下爬的梯子
     */
    function findLadderToGoDownSimple(x, y) {
        var ladders = Physics.getLadderZones();
        var nearest = null;
        var nearestDist = Infinity;
        
        ladders.forEach(function(ladder) {
            var ladderTop = ladder.y + ladder.height;
            if (Math.abs(ladderTop - y) < 2) {
                var dist = Math.abs(x - ladder.x);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearest = ladder;
                }
            }
        });
        
        return nearest;
    }

    // ========================================
    // 旧函数（保留兼容性）
    // ========================================

    /**
     * 处理门解锁状态
     */
    function handleDoorUnlockState(human, door, threat, threatDist, dt) {
        // 使用新的解锁区域系统
        var inUnlockZone = Objects.isInUnlockZone(human, door);

        // 还没到解锁区域
        if (!inUnlockZone) {
            // 如果之前在解锁其他门，需要退出
            if (human.isUnlocking && human.unlockingDoor && human.unlockingDoor.id !== door.id) {
                Objects.exitUnlockZone(human, human.unlockingDoor);
            }
            
            // 移动到门前
            setAIState(human, 'alert');
            moveTowards(human, door.x, dt);
            
            // 移动中射击
            if (threat && threatDist < human.weapon.range) {
                human.isShooting = true;
                human.lookDirection = threat.x > human.x ? 1 : -1;
            }
            return;
        }

        // 在解锁区域内：确保被添加到解锁者列表
        Objects.enterUnlockZone(human, door);
        
        setAIState(human, 'unlocking');
        human.velocityX = 0;  // 锁定位置
        
        // 解锁进度在 Objects.update 中更新
        // 多人同时解锁会自动加速

        // 解锁同时射击（可以边解锁边射击）
        if (threat && threatDist < human.weapon.range) {
            human.isShooting = true;
            human.lookDirection = threat.x > human.x ? 1 : -1;
        }
    }

    /**
     * 检查是否有队友在解锁同一扇门
     */
    function isTeammateUnlockingDoor(human, door) {
        var teammates = getOtherAIHumans(human);
        for (var i = 0; i < teammates.length; i++) {
            if (teammates[i].isUnlocking && teammates[i].unlockingDoor === door) {
                return true;
            }
        }
        // 检查玩家
        var player = Entities.playerEntity;
        if (player && player.state === CONFIG.EntityState.ALIVE && 
            player.isUnlocking && player.unlockingDoor === door) {
            return true;
        }
        return false;
    }

    /**
     * 队友解锁时的掩护状态
     */
    function handleCoveringWhileTeammateUnlocks(human, threat, threatDist, dt) {
        setAIState(human, 'covering');
        human.isCovering = true;
        human.velocityX = 0;

        if (threat) {
            human.isShooting = true;
            human.lookDirection = threat.x > human.x ? 1 : -1;
            human.facingDirection = human.lookDirection;
        }
    }

    // ========================================
    // 各状态处理函数
    // ========================================

    /**
     * 安全状态 - 已到达撤离区
     */
    function handleSafeState(human, threat, threatDist, dt) {
        setAIState(human, 'safe');
        human.velocityX = 0;

        // 在撤离区内仍可射击附近敌人
        if (threat && threatDist < human.weapon.range) {
            human.isShooting = true;
            human.lookDirection = threat.x > human.x ? 1 : -1;
            setAIState(human, 'aiming');
        }
    }

    /**
     * 逃跑状态 - HP低
     */
    function handleFleeingState(human, threat, needClimbUp, dt) {
        setAIState(human, 'fleeing');

        if (needClimbUp) {
            // 优先爬梯子逃跑
            var climbResult = moveTowardsLadderAndClimb(human, dt);
            if (human.isClimbing) {
                setAIState(human, 'climbing');
            }
        } else {
            // 向撤离区逃跑
            moveTowardsEvacuation(human, dt);
        }

        // 边逃边打（如果敌人很近）
        if (threat) {
            var dist = Utils.distance(human.x, human.y, threat.x, threat.y);
            if (dist < human.weapon.range * 0.7) {
                human.isShooting = true;
                human.lookDirection = threat.x > human.x ? 1 : -1;
            }
        }
    }

    /**
     * 判断是否应该提供掩护
     */
    function shouldProviderCover(human, threat, threatDist) {
        if (!threat) return false;
        if (threatDist > config.human.coverFireRange) return false;

        var personality = human.personality;

        // 掩护型性格（support role）优先掩护
        if (personality.role === 'support') {
            return isAnyTeammateClimbing(human);
        }

        // 其他性格：只有高团队意识才掩护
        if (personality.teamwork > 0.7 && isAnyTeammateClimbing(human)) {
            return true;
        }

        return false;
    }

    /**
     * 掩护状态 - 掩护队友
     */
    function handleCoveringState(human, threat, dt) {
        setAIState(human, 'covering');
        human.isCovering = true;

        // 停止移动，专注射击
        human.velocityX = 0;

        if (threat) {
            human.isShooting = true;
            human.lookDirection = threat.x > human.x ? 1 : -1;
            human.facingDirection = human.lookDirection;

            // 检查是否弹夹打空（弹夹打空就走）
            if (human.weapon.currentAmmo <= 0 && !human.weapon.isReloading) {
                human.isCovering = false;
            }
        }

        // 如果没有队友在爬梯子了，结束掩护
        if (!isAnyTeammateClimbing(human)) {
            human.isCovering = false;
        }
    }

    /**
     * 攀爬状态 - 需要上楼
     */
    function handleClimbingState(human, threat, threatDist, dt) {
        var personality = human.personality;

        // 检查是否需要等待队友
        if (shouldWaitForTeammates(human)) {
            handleWaitingState(human, threat, dt);
            return;
        }

        // 重置等待计时器
        human.isWaiting = false;
        human.waitTimer = 0;

        // 检查是否有危险需要边打边退
        if (threat && threatDist < config.human.dangerDistance) {
            handleRetreatingCombat(human, threat, dt);
            return;
        }

        // 检测是否需要分散站位
        var minDist = getMinDistanceToOtherAI(human);
        if (minDist < config.human.spreadDistance && !human.isClimbing) {
            spreadOut(human, dt);
        }

        // 向梯子移动并攀爬
        var climbResult = moveTowardsLadderAndClimb(human, dt);

        if (human.isClimbing) {
            setAIState(human, 'climbing');
        } else {
            // 移动中，如果有敌人在射程内就射击
            if (threat && threatDist < human.weapon.range) {
                human.isShooting = true;
                human.lookDirection = threat.x > human.x ? 1 : -1;
                setAIState(human, 'aiming');
            } else {
                setAIState(human, 'alert');
            }
        }
    }

    /**
     * 判断是否应该等待队友
     */
    function shouldWaitForTeammates(human) {
        var personality = human.personality;
        
        // 只有团队意识高的才等待
        if (personality.teamwork < 0.6) return false;
        
        // 先锋型不等待
        if (personality.role === 'vanguard') return false;

        // 检查是否有队友落后
        return hasLaggingTeammate(human, config.human.groupDistance);
    }

    /**
     * 等待状态 - 等待队友
     */
    function handleWaitingState(human, threat, dt) {
        setAIState(human, 'waiting');
        human.isWaiting = true;
        human.waitTimer += dt;

        // 停止移动
        human.velocityX = 0;

        // 等待时可以射击
        if (threat) {
            var dist = Utils.distance(human.x, human.y, threat.x, threat.y);
            if (dist < human.weapon.range) {
                human.isShooting = true;
                human.lookDirection = threat.x > human.x ? 1 : -1;
            }
        }

        // 等待超时，继续前进
        var maxWaitTime = human.personality.waitTime;
        if (human.waitTimer >= maxWaitTime) {
            human.isWaiting = false;
            human.waitTimer = 0;
        }
    }

    /**
     * 边打边退（危险距离内）
     */
    function handleRetreatingCombat(human, threat, dt) {
        setAIState(human, 'fleeing');

        // 面向敌人
        human.lookDirection = threat.x > human.x ? 1 : -1;

        // 射击
        human.isShooting = true;

        // 后退移动（速度减半）
        var retreatDir = threat.x > human.x ? -1 : 1;
        human.velocityX = retreatDir * human.speed * config.human.retreatSpeed;
        
        // 注意：移动方向和面朝方向相反
        human.facingDirection = human.lookDirection;
    }

    /**
     * 分散站位
     */
    function spreadOut(human, dt) {
        var spreadDir = getSpreadDirection(human);
        human.velocityX = spreadDir * human.speed * 0.5;
        human.facingDirection = spreadDir;
    }

    /**
     * 移动到撤离区状态
     */
    function handleMovingToEvacState(human, threat, threatDist, dt) {
        // 检查危险距离
        if (threat && threatDist < config.human.dangerDistance) {
            handleRetreatingCombat(human, threat, dt);
            return;
        }

        // 向撤离区移动
        moveTowardsEvacuation(human, dt);

        // 移动中射击
        if (threat && threatDist < human.weapon.range) {
            human.isShooting = true;
            human.lookDirection = threat.x > human.x ? 1 : -1;
            setAIState(human, 'aiming');
        } else {
            setAIState(human, 'alert');
        }
    }

    // ========================================
    // 移动辅助函数
    // ========================================

    /**
     * 向撤离区移动
     */
    function moveTowardsEvacuation(human, dt) {
        var evac = Objects.evacuationZone;
        if (!evac) return;

        var targetX = evac.x + evac.width / 2;
        moveTowards(human, targetX, dt);
        
        // 处理门
        handleDoorAI(human);
    }

    /**
     * 向目标X坐标移动
     */
    function moveTowards(entity, targetX, dt) {
        var dx = targetX - entity.x;
        
        if (Math.abs(dx) > 0.5) {
            entity.velocityX = (dx > 0 ? 1 : -1) * entity.speed;
            entity.facingDirection = dx > 0 ? 1 : -1;
        } else {
            entity.velocityX = 0;
        }
    }

    /**
     * 移动到梯子并攀爬（使用新的梯子系统）
     */
    function moveTowardsLadderAndClimb(human, dt) {
        var evac = Objects.evacuationZone;
        if (!evac) return false;

        // 如果已经在梯子上，使用梯子系统攀爬
        if (LadderSystem.isOnLadder(human)) {
            var climbResult = LadderSystem.aiClimb(human, true, dt);  // true = 往上爬
            
            if (climbResult === 'reached_top') {
                console.log('[AI] 人类到达梯子顶部，y=', human.y, ', x=', human.x);
                return true;
            } else if (climbResult === 'climbing') {
                return true;
            }
            // reached_bottom 或 not_on_ladder 继续往下执行
        }
        
        // 不在梯子上，找梯子并移动过去
        var bestLadder = findLadderForCurrentFloor(human.x, human.y);
        
        if (bestLadder) {
            // 使用梯子系统移动到梯子
            var atLadder = LadderSystem.aiMoveToLadder(human, bestLadder, dt);
            
            if (atLadder) {
                // 已经到达梯子位置，尝试开始攀爬
                var climbResult = LadderSystem.aiClimb(human, true, dt);
                if (climbResult === 'climbing' || climbResult === 'reached_top') {
                    return true;
                }
            }
            
            // 处理门和活板门
            handleDoorAI(human);
            handleTrapdoorAI(human);
            
            return true;
        }
        
        return false;
    }

    /**
     * 查找当前楼层的梯子
     */
    function findLadderForCurrentFloor(x, y) {
        var ladders = Physics.getLadderZones();
        var bestLadder = null;
        var bestDist = Infinity;
        
        ladders.forEach(function(ladder) {
            if (Math.abs(ladder.y - y) < 2) {
                var dist = Math.abs(x - ladder.x);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestLadder = ladder;
                }
            }
        });
        
        return bestLadder;
    }

    /**
     * 处理门AI
     */
    function handleDoorAI(human) {
        var nearbyDoor = Objects.getNearbyDoor(human);
        if (nearbyDoor) {
            Objects.openDoor(nearbyDoor);
        }
    }

    /**
     * 处理活板门AI
     */
    function handleTrapdoorAI(human) {
        var trapdoor = Objects.getTrapdoorBelow(human);
        if (trapdoor && trapdoor.state === CONFIG.DoorState.CLOSED) {
            var evac = Objects.evacuationZone;
            if (evac && human.y < evac.y) {
                Objects.openTrapdoor(trapdoor);
            }
        }
    }

    // ========================================
    // 怪物玩家AI（反应式设计）
    // ========================================

    /**
     * 更新怪物玩家AI
     * 核心逻辑：追击最近的人类，被阻挡时分析原因并处理
     */
    self.updateMonsterPlayerAI = function(monster, dt) {
        if (monster.state !== CONFIG.EntityState.ALIVE) return;

        // 检查攻击后摇（后摇期间无法行动）
        if (monster.isInRecovery) {
            monster.recoveryTimer -= dt;
            if (monster.recoveryTimer <= 0) {
                monster.isInRecovery = false;
                monster.recoveryTimer = 0;
            } else {
                // 后摇期间停止移动
                monster.velocityX = 0;
                monster.velocityY = 0;
                return;
            }
        }

        // 检查是否在梯子上
        if (LadderSystem.isOnLadder(monster)) {
            // 怪物玩家是"全知"的，始终能追踪到人类（无限范围）
            var target = Entities.findNearestHuman(monster.x, monster.y, Infinity);
            var goingUp = target ? (target.y > monster.y) : true;  // 默认往上
            LadderSystem.aiClimb(monster, goingUp, dt);
            return;
        }

        // 怪物玩家是"全知"的，始终能追踪到人类（无限范围）
        var target = Entities.findNearestHuman(monster.x, monster.y, Infinity);

        if (!target) {
            // 所有人类都死了，回退到巡逻模式
            patrolMonster(monster, dt);
            return;
        }

        // 有目标，分析如何追击
        var dist = Utils.distance(monster.x, monster.y, target.x, target.y);
        
        // 在攻击范围内，停止移动
        if (dist <= monster.melee.range) {
            monster.velocityX = 0;
            return;
        }

        // 分析阻挡原因
        var blockage = analyzeMonsterBlockage(monster, target);
        
        if (blockage) {
            handleMonsterBlockage(monster, blockage, dt);
        } else {
            // 没有阻挡，直接向目标移动
            moveMonsterTowardsTarget(monster, target.x, dt);
        }
        
        // 分散逻辑：避免怪物玩家重叠
        applyMonsterSeparation(monster, dt);
    };
    
    /**
     * 怪物巡逻模式
     */
    var monsterPatrolDirection = {};
    function patrolMonster(monster, dt) {
        // 初始化巡逻方向（朝向建筑内部，即向左）
        if (!monsterPatrolDirection[monster.id]) {
            monsterPatrolDirection[monster.id] = -1;  // 默认向左（进入建筑）
        }
        
        monster.velocityX = monsterPatrolDirection[monster.id] * config.monsterPlayer.patrolSpeed;
        monster.facingDirection = monsterPatrolDirection[monster.id];
        
        // 边界检测：撞墙就转向
        if (monster.x < 2) {
            monsterPatrolDirection[monster.id] = 1;
        } else if (monster.x > CONFIG.Map.dimensions.width - 2) {
            monsterPatrolDirection[monster.id] = -1;
        }
    }

    /**
     * 分析怪物的阻挡原因
     */
    function analyzeMonsterBlockage(monster, target) {
        var dy = target.y - monster.y;
        var moveDir = target.x > monster.x ? 1 : -1;
        var floorHeight = CONFIG.Levels.currentFloorHeight;
        var currentFloor = Math.floor(monster.y / floorHeight);
        
        // 检查是否正在绕墙状态
        if (monster.wallBypassState && monster.wallBypassState.active) {
            if (currentFloor !== monster.wallBypassState.originalFloor) {
                monster.wallBypassState = null;
            } else {
                return { reason: 'wall_blocking', wall: monster.wallBypassState.wall };
            }
        }
        
        // 刚离开梯子时不检测墙壁（防止循环爬同一个梯子）
        if (monster.ladderExitCooldown && monster.ladderExitCooldown > 0) {
            return null;  // 冷却期间不设置新的绕墙状态
        }
        
        // 检查到目标之间是否有墙壁阻挡
        var wallBetween = findWallBetween(monster, target.x, currentFloor);
        if (wallBetween) {
            monster.wallBypassState = {
                active: true,
                wall: wallBetween,
                originalFloor: currentFloor
            };
            return { reason: 'wall_blocking', wall: wallBetween };
        }
        
        // 检查Y轴差异（需要换楼层）
        if (dy > 1.5) {
            return { reason: 'need_climb_up' };
        }
        if (dy < -1.5) {
            return { reason: 'need_climb_down' };
        }
        
        // 检查前方是否有门（只要门没被摧毁就阻挡怪物）
        var door = findDoorAheadForMonster(monster, moveDir);
        if (door && door.state !== CONFIG.DoorState.BROKEN) {
            // 特殊门（钥匙门、金币门）在未解锁前怪物无法攻击
            // 视为不可通过的阻挡，返回 'special_door_blocking'
            if (isLockedSpecialDoor(door)) {
                return { reason: 'special_door_blocking', door: door };
            }
            return { reason: 'door_blocking', door: door };
        }
        
        return null;
    }

    /**
     * 查找怪物前方的门
     */
    function findDoorAheadForMonster(monster, moveDir) {
        var doors = Objects.doors;
        
        for (var i = 0; i < doors.length; i++) {
            var door = doors[i];
            var dx = door.x - monster.x;
            var dy = Math.abs(door.y - monster.y);
            
            // 门在前方且在同一楼层，距离3米内
            if (dy < 2 && dx * moveDir > 0 && Math.abs(dx) < 3) {
                return door;
            }
        }
        return null;
    }

    /**
     * 处理怪物的阻挡
     */
    function handleMonsterBlockage(monster, blockage, dt) {
        switch (blockage.reason) {
            case 'need_climb_up':
                handleMonsterClimbUp(monster, dt);
                break;
            case 'need_climb_down':
                handleMonsterClimbDown(monster, dt);
                break;
            case 'door_blocking':
                // 门阻挡：移动到门前（攻击由武器系统处理）
                moveMonsterTowardsTarget(monster, blockage.door.x, dt);
                break;
            case 'special_door_blocking':
                // 特殊门阻挡：停止移动，不攻击门（等待玩家解锁）
                monster.velocityX = 0;
                break;
            case 'wall_blocking':
                // 墙壁阻挡：找梯子绕过去
                handleMonsterWallBlocking(monster, blockage.wall, dt);
                break;
            default:
                monster.velocityX = 0;
        }
    }
    
    /**
     * 处理怪物遇到墙壁阻挡
     * 找梯子爬到其他楼层绕过墙壁
     */
    function handleMonsterWallBlocking(monster, wall, dt) {
        // **关键修复**：冷却期间不进入梯子，继续追击
        if (monster.ladderExitCooldown && monster.ladderExitCooldown > 0) {
            var target = Entities.findNearestHuman(monster.x, monster.y, Infinity);
            if (target) {
                var dx = target.x - monster.x;
                monster.velocityX = (dx > 0 ? 1 : -1) * monster.speed;
                monster.facingDirection = dx > 0 ? 1 : -1;
            }
            return;
        }
        
        // 找最近的能用的梯子
        var ladders = Physics.getLadderZones();
        var bestLadder = null;
        var bestDist = Infinity;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var dist = Math.abs(ladder.x - monster.x);
            
            // 梯子必须在当前楼层可以到达（不在墙壁后面）
            var wallCenterX = wall.x + wall.width / 2;
            var ladderIsBeforeWall = (monster.x < wallCenterX) ? 
                (ladder.x < wallCenterX) : (ladder.x > wallCenterX);
            
            if (ladderIsBeforeWall && dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
            }
        }
        
        if (bestLadder) {
            // 移动到梯子位置
            var dx = bestLadder.x - monster.x;
            if (Math.abs(dx) > 0.5) {
                monster.velocityX = (dx > 0 ? 1 : -1) * monster.speed;
                monster.facingDirection = dx > 0 ? 1 : -1;
            } else {
                // 到达梯子，开始爬
                monster.velocityX = 0;
                monster.x = bestLadder.x;
                monster.climbingLadder = bestLadder;
                monster.isClimbing = true;
                // 判断应该往上还是往下爬
                var target = Entities.findNearestHuman(monster.x, monster.y, Infinity);
                if (target && target.y > monster.y) {
                    monster.velocityY = CONFIG.Ladder.climbSpeed;
                } else {
                    monster.velocityY = -CONFIG.Ladder.climbSpeed;
                }
            }
        } else {
            // 没有找到可用的梯子，停止
            monster.velocityX = 0;
        }
    }

    /**
     * 怪物需要上楼
     */
    function handleMonsterClimbUp(monster, dt) {
        var ladder = findNearestLadderOnFloorForMonster(monster.x, monster.y, true);
        
        if (ladder) {
            var atLadder = LadderSystem.aiMoveToLadder(monster, ladder, dt);
            if (atLadder) {
                LadderSystem.aiClimb(monster, true, dt);
            }
        } else {
            // 找不到梯子，回退到巡逻模式
            patrolMonster(monster, dt);
        }
    }

    /**
     * 怪物需要下楼
     */
    function handleMonsterClimbDown(monster, dt) {
        var ladder = findNearestLadderOnFloorForMonster(monster.x, monster.y, false);
        
        if (ladder) {
            var atLadder = LadderSystem.aiMoveToLadder(monster, ladder, dt);
            if (atLadder) {
                LadderSystem.aiClimb(monster, false, dt);
            }
        } else {
            // 找不到梯子，回退到巡逻模式
            patrolMonster(monster, dt);
        }
    }

    /**
     * 为怪物查找当前楼层的梯子
     */
    function findNearestLadderOnFloorForMonster(x, y, goingUp) {
        var ladders = Physics.getLadderZones();
        var best = null;
        var bestDist = Infinity;

        ladders.forEach(function(ladder) {
            var ladderBottom = ladder.y;
            var ladderTop = ladder.y + ladder.height;
            
            if (goingUp) {
                // 往上爬：找底部在当前楼层附近的梯子
                if (Math.abs(ladderBottom - y) < 2) {
                    var dist = Math.abs(x - ladder.x);
                    if (dist < bestDist) {
                        bestDist = dist;
                        best = ladder;
                    }
                }
            } else {
                // 往下爬：找顶部在当前楼层附近的梯子
                if (Math.abs(ladderTop - y) < 2) {
                    var dist = Math.abs(x - ladder.x);
                    if (dist < bestDist) {
                        bestDist = dist;
                        best = ladder;
                    }
                }
            }
        });

        return best;
    }

    /**
     * 怪物向目标移动
     */
    function moveMonsterTowardsTarget(monster, targetX, dt) {
        var dx = targetX - monster.x;
        
        if (Math.abs(dx) > 0.5) {
            monster.velocityX = (dx > 0 ? 1 : -1) * monster.speed;
            monster.facingDirection = dx > 0 ? 1 : -1;
        } else {
            monster.velocityX = 0;
        }
    }

    /**
     * 怪物玩家分散逻辑：避免重叠
     */
    function applyMonsterSeparation(monster, dt) {
        var separation = 1.5;  // 分散距离
        var separationForce = 0;

        // 检查与其他怪物玩家的距离
        Entities.monsterPlayers.forEach(function(other) {
            if (other.id === monster.id) return;
            if (other.state !== CONFIG.EntityState.ALIVE) return;

            var dx = monster.x - other.x;
            var dy = monster.y - other.y;
            var dist = Math.sqrt(dx * dx + dy * dy);

            // 如果太近且在同一层
            if (dist < separation && dist > 0.01 && Math.abs(dy) < 1) {
                var force = (separation - dist) / separation;
                separationForce += (dx > 0 ? 1 : -1) * force * 2;
            }
        });

        // 应用分散力
        if (Math.abs(separationForce) > 0.1) {
            monster.x += separationForce * dt;
        }
    }

    // ========================================
    // 杂兵AI（保持不变）
    // ========================================

    self.updateMinionAI = function(minion, dt) {
        if (minion.state !== CONFIG.EntityState.ALIVE) return;

        // 转化僵尸使用怪物玩家 AI
        if (minion.useMonsterPlayerAI) {
            self.updateMonsterPlayerAI(minion, dt);
            return;
        }
        
        // Level 2 使用专用 AI 系统
        if (CONFIG.Levels.currentLevel === 2 && typeof AILevel2 !== 'undefined') {
            // AILevel2 在 updateAll 中统一处理，这里跳过
            return;
        }

        // 僵尸分散逻辑：避免重叠（非idle状态时）
        if (minion.aiState !== 'idle') {
            applyMinionSeparation(minion, dt);
        }

        switch (minion.aiState) {
            case 'idle':
                // 静态僵尸待机状态：检测玩家
                handleStaticMinionIdle(minion, dt);
                break;

            case 'move':
                moveTowardsBuilding(minion, dt);
                break;

            case 'attackDoor':
                // 只要门没被摧毁就继续攻击
                if (minion.melee.attackingDoor && 
                    minion.melee.attackingDoor.state !== CONFIG.DoorState.BROKEN) {
                    minion.velocityX = 0;
                } else {
                    minion.aiState = 'chase';
                    minion.melee.attackingDoor = null;
                }
                break;

            case 'chase':
                chaseHuman(minion, dt);
                break;

            case 'attack':
                var target = Entities.findNearestHuman(minion.x, minion.y, minion.melee.range);
                if (!target) {
                    minion.aiState = 'chase';
                } else {
                    minion.velocityX = 0;
                }
                break;
        }
    };

    /**
     * 静态僵尸待机状态：检测玩家
     * 条件：同层 + 无门阻挡 + 在检测范围内
     */
    function handleStaticMinionIdle(minion, dt) {
        // 待机时不移动
        minion.velocityX = 0;
        
        // 检测范围
        var detectRange = CONFIG.StaticMinion.detectRange || 8;
        
        // 查找最近的人类
        var target = Entities.findNearestHuman(minion.x, minion.y, detectRange);
        if (!target) return;
        
        // 检查是否同层
        var dy = target.y - minion.y;
        var sameFloor = Math.abs(dy) <= 1.5;
        if (!sameFloor) return;
        
        // 检查是否有门阻挡（任何关闭的门，不仅是锁住的门）
        var hasDoorBetween = checkDoorBetween(minion, target);
        if (hasDoorBetween) return;
        
        // 满足所有条件，发现玩家！切换到普通杂兵AI
        minion.aiState = 'chase';
        minion.isActivated = true;  // 标记已激活
        console.log('[AI] 静态僵尸', minion.id, '发现玩家！开始追击');
    }

    /**
     * 检查两个实体之间是否有关闭的门
     */
    function checkDoorBetween(entity1, entity2) {
        var minX = Math.min(entity1.x, entity2.x);
        var maxX = Math.max(entity1.x, entity2.x);
        
        for (var i = 0; i < Objects.doors.length; i++) {
            var door = Objects.doors[i];
            // 检查门是否在两者之间（X轴）
            if (door.x > minX && door.x < maxX) {
                // 检查是否同层（Y轴）
                var doorFloor = Math.floor(door.y / (CONFIG.Map.dimensions.floorHeight || 4));
                var entityFloor = Math.floor(entity1.y / (CONFIG.Map.dimensions.floorHeight || 4));
                if (doorFloor === entityFloor) {
                    // 检查门是否关闭（任何关闭的门都阻挡视线）
                    if (door.state === CONFIG.DoorState.CLOSED) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /**
     * 僵尸分散逻辑：避免重叠
     */
    function applyMinionSeparation(minion, dt) {
        var separation = CONFIG.Game.minionSeparation;
        var separationForce = 0;

        // 检查与其他僵尸的距离
        Entities.minions.forEach(function(other) {
            if (other.id === minion.id) return;
            if (other.state !== CONFIG.EntityState.ALIVE) return;

            var dx = minion.x - other.x;
            var dy = minion.y - other.y;
            var dist = Math.sqrt(dx * dx + dy * dy);

            // 如果太近且在同一层
            if (dist < separation && Math.abs(dy) < 1) {
                // 计算推开力（距离越近推力越大）
                var force = (separation - dist) / separation;
                separationForce += (dx > 0 ? 1 : -1) * force * 2;
            }
        });

        // 应用分散力（轻微调整位置）
        if (Math.abs(separationForce) > 0.1) {
            minion.x += separationForce * dt;
        }
    }

    function moveTowardsBuilding(minion, dt) {
        // 边界检测：如果已经到达建筑左侧（x < 5），切换到chase状态
        if (minion.x < 5) {
            minion.velocityX = 0;
            minion.aiState = 'chase';
            return;
        }

        // 边界检测：如果撞到左墙（x < 2），停止并切换状态
        if (minion.x < 2) {
            minion.velocityX = 0;
            minion.aiState = 'chase';
            return;
        }

        minion.velocityX = -minion.speed;
        minion.facingDirection = -1;

        // 检查是否碰到门（只要门没被摧毁就攻击）
        // 特殊门（钥匙门、金币门）在未解锁前不攻击
        var door = Objects.checkDoorCollision(minion, minion.x - 0.1, minion.y);
        if (door && door.state !== CONFIG.DoorState.BROKEN) {
            // 检查是否是未解锁的特殊门
            if (!isLockedSpecialDoor(door)) {
                minion.aiState = 'attackDoor';
                minion.melee.attackingDoor = door;
                minion.velocityX = 0;
                return;
            }
            // 是未解锁的特殊门，停下但不攻击
            minion.velocityX = 0;
            return;
        }

        // 如果进入建筑内部（x < 38，门的位置大约在40），切换到chase
        if (minion.x < 38) {
            minion.aiState = 'chase';
            return;
        }

        // 杂兵是"全知"的，始终能感知人类（无限范围）
        var target = Entities.findNearestHuman(minion.x, minion.y, Infinity);
        if (target) {
            minion.aiState = 'chase';
        }
    }

    function chaseHuman(minion, dt) {
        // 杂兵是"全知"的，始终能追踪到人类（无限范围）
        var target = Entities.findNearestHuman(minion.x, minion.y, Infinity);

        if (!target) {
            // 所有人类都死了，回退到巡逻模式（静态僵尸回到待机）
            if (minion.isStatic) {
                minion.aiState = 'idle';
                minion.velocityX = 0;
            } else {
                patrolMinion(minion, dt);
            }
            return;
        }

        var dist = Utils.distance(minion.x, minion.y, target.x, target.y);
        var dy = target.y - minion.y;  // 楼层差异
        
        // 静态僵尸：只追击同层目标
        if (minion.isStatic) {
            var sameFloor = Math.abs(dy) <= 1.5;
            if (!sameFloor) {
                // 目标不在同层，停止移动等待
                minion.velocityX = 0;
                minion.isClimbing = false;
                return;
            }
        }

        // 如果正在梯子上，优先处理梯子逻辑
        if (LadderSystem.isOnLadder(minion)) {
            // 继续攀爬，方向取决于目标位置
            var goingUp = dy > 0;
            LadderSystem.aiClimb(minion, goingUp, dt);
            return;
        }
        
        if (dist <= minion.melee.range) {
            minion.aiState = 'attack';
            minion.velocityX = 0;
            minion.isClimbing = false;
        } else {
            // 检查是否需要爬楼（目标在不同楼层）
            if (Math.abs(dy) > 1.5) {
                // 静态僵尸不爬楼
                if (minion.isStatic) {
                    minion.velocityX = 0;
                    minion.isClimbing = false;
                    return;
                }
                // 普通杂兵：目标在不同楼层，需要找梯子
                handleMinionLadderAI(minion, target, dt);
            } else {
                // 同楼层，检查墙壁阻挡
                var floorHeight = CONFIG.Levels.currentFloorHeight;
                var currentFloor = Math.floor(minion.y / floorHeight);
                
                // 检查是否正在绕墙状态
                if (minion.wallBypassState && minion.wallBypassState.active) {
                    if (currentFloor !== minion.wallBypassState.originalFloor) {
                        // 成功换楼层，清除绕墙状态
                        minion.wallBypassState = null;
                    } else {
                        // 仍在原楼层，继续绕墙
                        handleMinionWallBlocking(minion, minion.wallBypassState.wall, target, dt);
                        return;
                    }
                }
                
                // 刚离开梯子时不检测墙壁（防止循环爬同一个梯子）
                if (minion.ladderExitCooldown && minion.ladderExitCooldown > 0) {
                    // 冷却期间直接追击，不设置新的绕墙状态
                    minion.isClimbing = false;
                    var dx2 = target.x - minion.x;
                    minion.velocityX = (dx2 > 0 ? 1 : -1) * minion.speed;
                    minion.facingDirection = dx2 > 0 ? 1 : -1;
                    return;
                }
                
                // 检查到目标之间是否有墙壁阻挡
                var wallBetween = findWallBetween(minion, target.x, currentFloor);
                
                if (wallBetween) {
                    // 设置绕墙状态
                    minion.wallBypassState = {
                        active: true,
                        wall: wallBetween,
                        originalFloor: currentFloor
                    };
                    // 墙壁阻挡，需要找梯子绕过去
                    handleMinionWallBlocking(minion, wallBetween, target, dt);
                } else {
                    // 没有墙壁阻挡，直接追击
                    minion.isClimbing = false;
                    var dx = target.x - minion.x;
                    minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
                    minion.facingDirection = dx > 0 ? 1 : -1;
                }
            }

            // 检查门（只要门没被摧毁就攻击）
            // 特殊门（钥匙门、金币门）在未解锁前不攻击
            var door = Objects.checkDoorCollision(minion, minion.x + minion.velocityX * dt, minion.y);
            if (door && door.state !== CONFIG.DoorState.BROKEN) {
                // 检查是否是未解锁的特殊门
                if (!isLockedSpecialDoor(door)) {
                    minion.aiState = 'attackDoor';
                    minion.melee.attackingDoor = door;
                    minion.velocityX = 0;
                } else {
                    // 是未解锁的特殊门，停下但不攻击
                    minion.velocityX = 0;
                }
            }
        }
    }
    
    /**
     * 处理杂兵遇到墙壁阻挡
     * 找梯子爬到其他楼层绕过墙壁
     */
    function handleMinionWallBlocking(minion, wall, target, dt) {
        // 静态僵尸遇到墙壁就停下
        if (minion.isStatic) {
            minion.velocityX = 0;
            return;
        }
        
        // **关键修复**：冷却期间不进入梯子，直接追击
        if (minion.ladderExitCooldown && minion.ladderExitCooldown > 0) {
            var dx = target.x - minion.x;
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
            return;
        }
        
        // 找最近的能用的梯子
        var ladders = Physics.getLadderZones();
        var bestLadder = null;
        var bestDist = Infinity;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var dist = Math.abs(ladder.x - minion.x);
            
            // 梯子必须在当前楼层可以到达（不在墙壁后面）
            var wallCenterX = wall.x + wall.width / 2;
            var ladderIsBeforeWall = (minion.x < wallCenterX) ? 
                (ladder.x < wallCenterX) : (ladder.x > wallCenterX);
            
            if (ladderIsBeforeWall && dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
            }
        }
        
        if (bestLadder) {
            // 移动到梯子位置
            var dx = bestLadder.x - minion.x;
            if (Math.abs(dx) > 0.5) {
                minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
                minion.facingDirection = dx > 0 ? 1 : -1;
            } else {
                // 到达梯子，开始爬
                minion.velocityX = 0;
                minion.x = bestLadder.x;
                minion.climbingLadder = bestLadder;
                minion.isClimbing = true;
                // 判断应该往上还是往下爬（朝向目标所在楼层）
                if (target.y > minion.y) {
                    minion.velocityY = CONFIG.Ladder.climbSpeed;
                } else {
                    minion.velocityY = -CONFIG.Ladder.climbSpeed;
                }
            }
        } else {
            // 没有找到可用的梯子，停止
            minion.velocityX = 0;
        }
    }
    
    /**
     * 杂兵巡逻模式
     */
    var minionPatrolDirection = {};
    function patrolMinion(minion, dt) {
        // 初始化巡逻方向（朝向建筑内部，即向左）
        if (!minionPatrolDirection[minion.id]) {
            minionPatrolDirection[minion.id] = -1;  // 默认向左（进入建筑）
        }
        
        minion.velocityX = minionPatrolDirection[minion.id] * minion.speed;
        minion.facingDirection = minionPatrolDirection[minion.id];
        
        // 边界检测：撞墙就转向
        if (minion.x < 2) {
            minionPatrolDirection[minion.id] = 1;
        } else if (minion.x > CONFIG.Map.dimensions.width - 2) {
            minionPatrolDirection[minion.id] = -1;
        }
    }

    /**
     * 杂兵梯子寻路AI（使用新的梯子系统）
     */
    function handleMinionLadderAI(minion, target, dt) {
        if (!target) return;
        
        // 检查是否在梯子冷却期间（刚离开梯子）
        if (minion.ladderExitCooldown && minion.ladderExitCooldown > 0) {
            // 冷却期间直接追击x轴方向，不尝试进入梯子
            var dx = target.x - minion.x;
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
            return;
        }
        
        var dy = target.y - minion.y;
        var goingUp = dy > 0;

        // 如果已经在梯子上，使用梯子系统
        if (LadderSystem.isOnLadder(minion)) {
            LadderSystem.aiClimb(minion, goingUp, dt);
            return;
        }
        
        // 不在梯子上，寻找合适的梯子
        var nearestLadder = findLadderForMinionFloor(minion.x, minion.y, goingUp);
        
        if (nearestLadder) {
            // 移动到梯子位置
            var atLadder = LadderSystem.aiMoveToLadder(minion, nearestLadder, dt);
            if (atLadder) {
                // 到达梯子，开始攀爬
                LadderSystem.aiClimb(minion, goingUp, dt);
            }
        } else {
            // 找不到梯子，直接追击x轴方向
            var dx = target.x - minion.x;
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
        }
    }

    /**
     * 为杂兵查找当前楼层的梯子
     */
    function findLadderForMinionFloor(x, y, goingUp) {
        var ladders = Physics.getLadderZones();
        var bestLadder = null;
        var bestDist = Infinity;

        ladders.forEach(function(ladder) {
            var ladderBottom = ladder.y;
            var ladderTop = ladder.y + ladder.height;

            if (goingUp) {
                // 往上爬：实体必须在梯子底端附近（可以进入梯子底部）
                // 条件：实体Y在梯子底端±1范围内，且梯子顶端高于实体
                var nearBottom = Math.abs(y - ladderBottom) < 1.0;
                var canClimbUp = ladderTop > y;
                var condition = nearBottom && canClimbUp;
                if (condition) {
                    var dist = Math.abs(x - ladder.x);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestLadder = ladder;
                    }
                }
            } else {
                // 往下爬：实体必须在梯子顶端附近（可以进入梯子顶部）
                // 条件：实体Y在梯子顶端±1范围内，且梯子底端低于实体
                var nearTop = Math.abs(y - ladderTop) < 1.0;
                var canClimbDown = ladderBottom < y;
                var condition = nearTop && canClimbDown;
                if (condition) {
                    var dist = Math.abs(x - ladder.x);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestLadder = ladder;
                    }
                }
            }
        });

        return bestLadder;
    }

    // ========================================
    // 主更新函数
    // ========================================

    self.update = function(dt) {
        // Level 2 人类AI使用专用系统
        if (CONFIG.Levels.currentLevel === 2) {
            if (typeof AIHumanLevel2 !== 'undefined') {
                AIHumanLevel2.updateAll(dt);
            } else {
                console.log('[AI] 错误: AIHumanLevel2 未定义！');
            }
        } else {
            Entities.humans.forEach(function(human) {
                if (human.isAI) {
                    self.updateHumanAI(human, dt);
                }
            });
        }

        // Level 2 怪物玩家使用专用 AI 系统（复用杂兵AI）
        if (CONFIG.Levels.currentLevel === 2 && typeof AILevel2 !== 'undefined') {
            AILevel2.updateAllMonsterPlayers(dt);
        } else {
            Entities.monsterPlayers.forEach(function(monster) {
                self.updateMonsterPlayerAI(monster, dt);
            });
        }

        // Level 2 杂兵使用专用 AI 系统
        if (CONFIG.Levels.currentLevel === 2 && typeof AILevel2 !== 'undefined') {
            AILevel2.updateAllMinions(dt);
        } else {
            Entities.minions.forEach(function(minion) {
                self.updateMinionAI(minion, dt);
            });
        }
    };

    console.log('[AI] 战术AI系统加载完成');
    return self;
})();
