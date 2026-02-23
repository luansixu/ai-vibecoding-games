/**
 * ============================================
 * 生化大逃杀 - 实体系统
 * Bio-Escape Entity System
 * ============================================
 * 定义所有角色实体：人类、怪物玩家、怪物杂兵
 */

var Entities = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 实体管理
    // ========================================

    // 所有实体列表
    self.humans = [];
    self.monsterPlayers = [];
    self.minions = [];

    // 玩家控制的实体
    self.playerEntity = null;

    // 实体ID计数器
    var entityIdCounter = 0;

    // ========================================
    // 基础实体类
    // ========================================

    /**
     * 创建基础实体
     * @param {Object} config - 配置对象
     * @returns {Object}
     */
    function createBaseEntity(config) {
        // 创建火柴人动画状态
        var animState = null;
        if (typeof StickFigure !== 'undefined') {
            animState = StickFigure.createAnimationState();
        }
        
        return {
            id: 'entity_' + (++entityIdCounter),
            type: config.type || 'unknown',
            
            // 位置（世界坐标，米）
            x: config.x || 0,
            y: config.y || 0,
            
            // 尺寸（米）
            width: config.width || 1,
            height: config.height || 2,
            
            // 速度
            velocityX: 0,
            velocityY: 0,
            speed: config.speed || 3,
            
            // 状态
            hp: config.hp || 100,
            maxHp: config.hp || 100,
            state: CONFIG.EntityState.ALIVE,
            
            // 渲染
            color: config.color || '#ffffff',
            outlineColor: config.outlineColor || '#000000',
            
            // 移动方向 (-1: 左, 1: 右)
            facingDirection: 1,
            
            // 火柴人动画状态
            animState: animState,
            
            // 梯子相关
            isClimbing: false,
            canClimb: false,
            climbingLadder: null,  // 当前攀爬的梯子对象
            
            // 下落穿透
            isDropping: false,
            dropTimer: 0,
            
            // 控制标记
            isPlayerControlled: false,
            isAI: true
        };
    }

    // ========================================
    // 人类实体
    // ========================================

    /**
     * 创建人类实体
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {boolean} isPlayer - 是否为玩家控制
     * @returns {Object}
     */
    self.createHuman = function(x, y, isPlayer) {
        var config = CONFIG.Human;
        var human = createBaseEntity({
            type: 'human',
            x: x,
            y: y,
            width: config.width,
            height: config.height,
            speed: config.speed,
            hp: config.hp,
            color: config.color,
            outlineColor: config.outlineColor
        });

        // 人类特有属性
        human.isPlayerControlled = isPlayer || false;
        human.isAI = !isPlayer;
        human.faction = 'human';

        // 武器系统
        human.weapon = {
            damage: config.weapon.damage,
            fireRate: config.weapon.fireRate,
            magazineSize: config.weapon.magazineSize,
            reloadTime: config.weapon.reloadTime,
            range: config.weapon.range,
            
            // 状态
            currentAmmo: config.weapon.magazineSize,
            isReloading: false,
            reloadProgress: 0,
            fireCooldown: 0,
            
            // 目标
            target: null
        };

        // 是否在射击状态（停止移动时）
        human.isShooting = false;
        human.shootingTimer = 0;  // 射击动画计时器

        // AI性格系统（仅AI有）
        if (!isPlayer) {
            // 分配性格（根据已有AI数量分配不同性格）
            var personalities = CONFIG.AI.humanPersonalities;
            var personalityIndex = self.humans.filter(function(h) { return h.isAI; }).length % personalities.length;
            var personality = personalities[personalityIndex];
            
            human.personality = {
                name: personality.name,
                icon: personality.icon,
                bravery: personality.bravery,
                teamwork: personality.teamwork,
                style: personality.style,
                waitTime: personality.waitTime,
                role: personality.role
            };
            
            // AI状态机
            human.aiState = 'idle';           // 当前AI状态
            human.aiStateIcon = null;         // 当前显示的状态图标
            human.aiStateTimer = 0;           // 状态计时器
            human.waitTimer = 0;              // 等待队友计时器
            human.isWaiting = false;          // 是否在等待队友
            human.isCovering = false;         // 是否在掩护射击
            human.lookDirection = 1;          // 视线方向（可能与移动方向不同）
            
            console.log('[Entities] AI性格:', personality.name, personality.icon);
        } else {
            human.personality = null;
            human.aiState = null;
            human.aiStateIcon = null;
        }

        self.humans.push(human);
        
        if (isPlayer) {
            self.playerEntity = human;
        }

        console.log('[Entities] 创建人类:', human.id, isPlayer ? '(玩家)' : '(AI)');
        return human;
    };

    // ========================================
    // 怪物玩家实体
    // ========================================

    /**
     * 创建怪物玩家实体
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {Object}
     */
    self.createMonsterPlayer = function(x, y) {
        var config = CONFIG.MonsterPlayer;
        var monster = createBaseEntity({
            type: 'monsterPlayer',
            x: x,
            y: y,
            width: config.width,
            height: config.height,
            speed: config.speed,
            hp: config.hp,
            color: config.color,
            outlineColor: config.outlineColor
        });

        // 怪物玩家特有属性
        monster.faction = 'monster';
        monster.isAI = true;
        monster.isPlayerControlled = false;  // 默认由AI控制，可在生成时覆盖

        // 近战属性
        monster.melee = {
            damage: config.melee.damage,
            attackRate: config.melee.attackRate,
            range: config.melee.range,
            recoveryTime: config.melee.recoveryTime || 0,  // 攻击后摇时间
            attackCooldown: 0,
            target: null
        };

        // 攻击后摇状态
        monster.isInRecovery = false;
        monster.recoveryTimer = 0;

        // 复活相关
        monster.respawnTimer = 0;
        monster.spawnPoint = { x: x, y: y };

        // 梯子离开状态标记
        monster.justExitedLadder = false;

        self.monsterPlayers.push(monster);

        console.log('[Entities] 创建怪物玩家:', monster.id);
        return monster;
    };

    // ========================================
    // 怪物杂兵实体
    // ========================================

    /**
     * 创建怪物杂兵实体
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {boolean} isStatic - 是否为静态僵尸（不可复活）
     * @returns {Object}
     */
    self.createMinion = function(x, y, isStatic) {
        // 根据是否为静态僵尸选择配置
        var config = isStatic ? CONFIG.StaticMinion : CONFIG.MonsterMinion;
        var minion = createBaseEntity({
            type: 'minion',
            x: x,
            y: y,
            width: config.width,
            height: config.height,
            speed: config.speed,
            hp: config.hp,
            color: config.color,
            outlineColor: config.outlineColor
        });

        // 杂兵特有属性
        minion.faction = 'monster';
        minion.isAI = true;
        
        // 静态僵尸标记
        minion.isStatic = isStatic || false;
        minion.canRespawn = !isStatic;  // 静态僵尸不可复活

        // 近战属性
        minion.melee = {
            damage: config.melee.damage,
            attackRate: config.melee.attackRate,
            range: config.melee.range,
            doorDamage: config.melee.doorDamage,
            attackCooldown: 0,
            target: null,
            attackingDoor: null
        };

        // AI状态（静态僵尸初始为idle待机状态，普通杂兵为move）
        minion.aiState = isStatic ? 'idle' : 'move'; // idle, move, attackDoor, chase, attack

        // 梯子离开状态标记
        minion.justExitedLadder = false;
        
        // 静态僵尸记录初始位置和楼层
        if (isStatic) {
            minion.spawnFloor = self.getFloorByY(y);
            minion.spawnPosition = { x: x, y: y };  // 记录出生位置
        }

        self.minions.push(minion);

        console.log('[Entities] 创建' + (isStatic ? '静态' : '') + '杂兵:', minion.id);
        return minion;
    };
    
    /**
     * 根据Y坐标获取楼层
     * @param {number} y - Y坐标
     * @returns {number} 楼层数 (1-8)
     */
    self.getFloorByY = function(y) {
        // 每层高度4米：1F=0-4, 2F=4-8, 3F=8-12, ...
        var floorHeight = CONFIG.Map.dimensions.floorHeight || 4;
        var floor = Math.floor(y / floorHeight) + 1;
        return Math.max(1, Math.min(floor, 8));  // 限制在1-8层
    };
    
    /**
     * 检查两个实体之间是否有锁着的门
     * @param {Object} entity1 - 实体1
     * @param {Object} entity2 - 实体2
     * @returns {boolean} 是否有锁着的门阻挡
     */
    self.hasLockedDoorBetween = function(entity1, entity2) {
        if (!Objects || !Objects.doors) return false;
        
        var minX = Math.min(entity1.x, entity2.x);
        var maxX = Math.max(entity1.x, entity2.x);
        
        for (var i = 0; i < Objects.doors.length; i++) {
            var door = Objects.doors[i];
            // 检查门是否在两个实体之间
            if (door.x > minX && door.x < maxX) {
                // 检查门是否在同一层（Y坐标相近）
                var doorY = door.y;
                var entityY = entity1.y;
                if (Math.abs(doorY - entityY) < 2) {  // 同层检测
                    // 检查门是否锁着（LOCKED 状态）
                    if (door.state === CONFIG.DoorState.LOCKED) {
                        return true;
                    }
                }
            }
        }
        return false;
    };

    // ========================================
    // 击退碰撞检测
    // ========================================
    
    /**
     * 检测击退移动路径上是否会碰到障碍物
     * 使用扫描检测：检测从当前位置到目标位置的整个路径
     * @param {Object} entity - 实体
     * @param {number} startX - 起始X坐标
     * @param {number} endX - 目标X坐标
     * @returns {Object|null} 碰撞信息 {type: 'door'|'wall', obstacle, x}，或 null
     */
    function checkKnockbackCollision(entity, endX) {
        var startX = entity.x;
        var entityWidth = entity.width || 0.8;
        var entityHeight = entity.height || 1.6;
        var entityY = entity.y;
        var halfWidth = entityWidth / 2;
        
        // 判断实体是否为怪物（怪物不能通过门，即使门是打开的）
        var isMonster = entity.type === 'monsterPlayer' || entity.type === 'minion';
        
        // 移动方向：1 = 向右，-1 = 向左
        var direction = endX > startX ? 1 : -1;
        
        // 计算扫描范围（从起点边缘到终点边缘）
        var scanStart = direction > 0 ? startX + halfWidth : endX - halfWidth;
        var scanEnd = direction > 0 ? endX + halfWidth : startX - halfWidth;
        var scanMin = Math.min(scanStart, scanEnd);
        var scanMax = Math.max(scanStart, scanEnd);
        
        var closestCollision = null;
        var closestDistance = Infinity;
        
        // 检测门碰撞
        if (typeof Objects !== 'undefined' && Objects.doors) {
            for (var i = 0; i < Objects.doors.length; i++) {
                var door = Objects.doors[i];
                
                // 破坏的门不阻挡任何实体
                if (door.state === CONFIG.DoorState.BROKEN) {
                    continue;
                }
                
                // 对于人类：打开的门不阻挡
                // 对于怪物：即使门是打开的也阻挡（怪物不能通过门）
                if (!isMonster && door.state === CONFIG.DoorState.OPEN) {
                    continue;
                }
                
                // 检测Y轴是否在同一层（门的Y是底部，高度向上）
                var doorBottom = door.y;
                var doorTop = door.y + door.height;
                var entityBottom = entityY;
                var entityTop = entityY + entityHeight;
                
                // Y轴必须有重叠
                if (entityTop <= doorBottom || entityBottom >= doorTop) {
                    continue;
                }
                
                // 门的X范围
                var doorLeft = door.x - door.width / 2;
                var doorRight = door.x + door.width / 2;
                
                // 检测门是否在扫描路径上
                if (doorRight < scanMin || doorLeft > scanMax) {
                    continue;
                }
                
                // 计算碰撞点：实体边缘刚好触碰门边缘的位置
                var stopX;
                if (direction > 0) {
                    // 向右移动，停在门左边
                    stopX = doorLeft - halfWidth;
                } else {
                    // 向左移动，停在门右边
                    stopX = doorRight + halfWidth;
                }
                
                // 确保碰撞点在有效范围内（在起点和终点之间）
                var validStop = direction > 0 ? 
                    (stopX >= startX && stopX <= endX) : 
                    (stopX <= startX && stopX >= endX);
                
                if (validStop) {
                    var dist = Math.abs(stopX - startX);
                    if (dist < closestDistance) {
                        closestDistance = dist;
                        closestCollision = {
                            type: 'door',
                            obstacle: door,
                            x: stopX
                        };
                    }
                }
            }
        }
        
        // 检测墙体碰撞
        if (typeof Physics !== 'undefined') {
            var colliders = Physics.getStaticColliders();
            for (var j = 0; j < colliders.length; j++) {
                var collider = colliders[j];
                if (collider.type !== 'wall') continue;
                
                // 检测Y轴是否重叠
                var colliderBottom = collider.y;
                var colliderTop = collider.y + collider.height;
                var entBottom = entityY;
                var entTop = entityY + entityHeight;
                
                if (entTop <= colliderBottom || entBottom >= colliderTop) {
                    continue;
                }
                
                // 墙的X范围
                var wallLeft = collider.x;
                var wallRight = collider.x + collider.width;
                
                // 检测墙是否在扫描路径上
                if (wallRight < scanMin || wallLeft > scanMax) {
                    continue;
                }
                
                // 计算碰撞点
                var wallStopX;
                if (direction > 0) {
                    wallStopX = wallLeft - halfWidth;
                } else {
                    wallStopX = wallRight + halfWidth;
                }
                
                // 确保碰撞点在有效范围内
                var wallValidStop = direction > 0 ? 
                    (wallStopX >= startX && wallStopX <= endX) : 
                    (wallStopX <= startX && wallStopX >= endX);
                
                if (wallValidStop) {
                    var wallDist = Math.abs(wallStopX - startX);
                    if (wallDist < closestDistance) {
                        closestDistance = wallDist;
                        closestCollision = {
                            type: 'wall',
                            obstacle: collider,
                            x: wallStopX
                        };
                    }
                }
            }
        }
        
        return closestCollision;
    }
    
    /**
     * 处理击退更新（带碰撞检测）
     * @param {Object} entity - 实体
     * @param {number} dt - 帧时间
     */
    function updateKnockbackWithCollision(entity, dt) {
        if (!entity.knockbackTimer || entity.knockbackTimer <= 0) return;
        
        // 如果实体在梯子上，清除击退状态（梯子上不应该左右移动）
        if (typeof LadderSystem !== 'undefined' && LadderSystem.isOnLadder(entity)) {
            entity.knockbackTimer = 0;
            entity.knockbackVelocity = 0;
            entity.isBouncingBack = false;
            return;
        }
        
        var deltaX = entity.knockbackVelocity * dt;
        var newX = entity.x + deltaX;
        
        // 如果已经在反弹状态，不再检测碰撞
        if (entity.isBouncingBack) {
            entity.x = newX;
            entity.knockbackTimer -= dt;
            if (entity.knockbackTimer <= 0) {
                entity.knockbackVelocity = 0;
                entity.isBouncingBack = false;
            }
            return;
        }
        
        // 检测碰撞
        var collision = checkKnockbackCollision(entity, newX);
        
        if (collision) {
            // 发生碰撞：停止在碰撞点
            entity.x = collision.x;
            entity.knockbackTimer = 0;
            entity.knockbackVelocity = 0;
            
            // 创建撞击效果
            var impactY = entity.y + entity.height / 2;
            Effects.createImpactEffect(collision.x, impactY, collision.type, entity.knockbackDirection || 1);
            
            // 应用反弹
            var bounceDirection = -(entity.knockbackDirection || 1);
            Effects.applyImpactBounce(entity, bounceDirection);
        } else {
            // 正常移动
            entity.x = newX;
            entity.knockbackTimer -= dt;
            if (entity.knockbackTimer <= 0) {
                entity.knockbackVelocity = 0;
            }
        }
    }

    // ========================================
    // 实体更新
    // ========================================

    /**
     * 更新所有实体
     * @param {number} dt - 帧时间
     */
    self.update = function(dt) {
        // 收集需要转化的人类（避免在遍历时修改数组）
        var humansToTransform = [];
        
        // 更新人类
        self.humans.forEach(function(human) {
            if (human.state === CONFIG.EntityState.ALIVE) {
                updateHuman(human, dt);
            } else if (human.state === CONFIG.EntityState.TRANSFORMING) {
                // 更新转化计时
                human.transformTimer -= dt;
                if (human.transformTimer <= 0) {
                    humansToTransform.push(human);
                }
            }
            // 更新火柴人动画
            updateEntityAnimation(human, dt);
        });
        
        // 执行转化（在遍历结束后）
        humansToTransform.forEach(function(human) {
            self.completeTransformation(human);
        });

        // 更新怪物玩家
        self.monsterPlayers.forEach(function(monster) {
            if (monster.state === CONFIG.EntityState.ALIVE) {
                updateMonsterPlayer(monster, dt);
            } else if (monster.state === CONFIG.EntityState.RESPAWNING) {
                updateRespawn(monster, dt);
            }
            // 更新火柴人动画
            updateEntityAnimation(monster, dt);
        });

        // 更新杂兵
        self.minions.forEach(function(minion) {
            if (minion.state === CONFIG.EntityState.ALIVE) {
                updateMinion(minion, dt);
            }
            // 更新火柴人动画
            updateEntityAnimation(minion, dt);
        });
    };
    
    /**
     * 更新实体的火柴人动画状态
     */
    function updateEntityAnimation(entity, dt) {
        if (!entity.animState || typeof StickFigure === 'undefined') return;
        
        // 确定应该播放的动画
        var targetAnim = StickFigure.determineAnimation(entity);
        
        // 设置动画（非强制，避免打断正在播放的动画）
        var currentAnim = entity.animState.current;
        
        // 只有在当前动画结束或需要切换到更高优先级动画时才切换
        if (entity.animState.finished || shouldSwitchAnimation(currentAnim, targetAnim)) {
            StickFigure.setAnimation(entity.animState, targetAnim, false);
        }
        
        // 更新动画时间
        StickFigure.updateAnimation(entity.animState, dt);
        
        // 更新朝向
        if (entity.facingDirection) {
            entity.animState.direction = entity.facingDirection;
        }
    }
    
    /**
     * 判断是否应该切换动画
     */
    function shouldSwitchAnimation(current, target) {
        // 动画优先级（数值越高越不容易被打断）
        var priority = {
            'death': 5,      // 死亡 - 最高，不可打断
            'hit': 4,        // 受击
            'shoot': 3,      // 射击（后坐力动画）
            'melee': 3,      // 近战
            'aiming': 2,     // 瞄准待机（有目标时的持枪姿势）
            'climb': 2,      // 爬梯子
            'run': 1,        // 奔跑
            'monsterRun': 1,
            'walk': 1,
            'idle': 0,       // 待机 - 最低
            'monsterIdle': 0
        };
        
        // 可以自由切换的循环动画（状态动画）
        var loopAnims = ['idle', 'monsterIdle', 'walk', 'run', 'monsterRun', 'climb', 'aiming'];
        
        var currentPriority = priority[current] !== undefined ? priority[current] : 0;
        var targetPriority = priority[target] !== undefined ? priority[target] : 0;
        
        // 死亡动画不被打断
        if (current === 'death') return false;
        
        // 高优先级动画可以打断低优先级
        if (targetPriority > currentPriority) return true;
        
        // 循环动画之间可以自由切换（包括从高到低）
        // 例如：run → idle, aiming → run, idle → aiming 等
        if (loopAnims.indexOf(current) >= 0 && loopAnims.indexOf(target) >= 0) {
            return current !== target;
        }
        
        return false;
    }

    /**
     * 更新人类实体
     */
    function updateHuman(human, dt) {
        // 更新梯子离开冷却（防止立即重新进入梯子）
        if (human.ladderExitCooldown && human.ladderExitCooldown > 0) {
            human.ladderExitCooldown -= dt;
        }
        
        // 更新武器冷却
        if (human.weapon.fireCooldown > 0) {
            human.weapon.fireCooldown -= dt;
        }

        // 更新换弹
        if (human.weapon.isReloading) {
            human.weapon.reloadProgress += dt;
            if (human.weapon.reloadProgress >= human.weapon.reloadTime) {
                human.weapon.isReloading = false;
                human.weapon.reloadProgress = 0;
                human.weapon.currentAmmo = human.weapon.magazineSize;
                
                // 换弹完成特效
                if (typeof Effects !== 'undefined') {
                    Effects.createReloadEffect(human.x, human.y);
                }
            }
        }
        
        // 更新击退效果（带碰撞检测）
        updateKnockbackWithCollision(human, dt);

        // 更新下落穿透计时器
        if (human.isDropping) {
            human.dropTimer -= dt;
            if (human.dropTimer <= 0) {
                human.isDropping = false;
            }
        }

        // 移动和物理由Game模块处理
    }

    /**
     * 更新怪物玩家实体
     */
    function updateMonsterPlayer(monster, dt) {
        // 更新攻击冷却
        if (monster.melee.attackCooldown > 0) {
            monster.melee.attackCooldown -= dt;
        }
        
        // 更新攻击动画计时器
        if (monster.attackAnimTimer && monster.attackAnimTimer > 0) {
            monster.attackAnimTimer -= dt;
            if (monster.attackAnimTimer <= 0) {
                monster.isAttacking = false;
                monster.attackAnimTimer = 0;
            }
        }

        // 更新下落穿透计时器
        if (monster.isDropping) {
            monster.dropTimer -= dt;
            if (monster.dropTimer <= 0) {
                monster.isDropping = false;
            }
        }
        
        // 更新击退效果（带碰撞检测）
        updateKnockbackWithCollision(monster, dt);
        
        // 更新无敌保护计时
        if (monster.invincibleTimer && monster.invincibleTimer > 0) {
            monster.invincibleTimer -= dt;
            // 无敌期间持续闪烁（白光）
            monster.respawnFlash = 0.5 + Math.sin(Date.now() / 100) * 0.5;
            
            if (monster.invincibleTimer <= 0) {
                monster.invincibleTimer = 0;
                monster.respawnFlash = 0;
            }
        }
        
        // 更新梯子离开冷却（防止立即重新进入梯子）
        if (monster.ladderExitCooldown && monster.ladderExitCooldown > 0) {
            monster.ladderExitCooldown -= dt;
        }
    }

    /**
     * 更新杂兵实体
     */
    function updateMinion(minion, dt) {
        // 更新攻击冷却
        if (minion.melee.attackCooldown > 0) {
            minion.melee.attackCooldown -= dt;
        }
        
        // 更新攻击动画计时器
        if (minion.attackAnimTimer && minion.attackAnimTimer > 0) {
            minion.attackAnimTimer -= dt;
            if (minion.attackAnimTimer <= 0) {
                minion.isAttacking = false;
                minion.attackAnimTimer = 0;
            }
        }
        
        // 更新击退效果（带碰撞检测）
        updateKnockbackWithCollision(minion, dt);
        
        // 更新梯子离开冷却（防止立即重新进入梯子）
        if (minion.ladderExitCooldown && minion.ladderExitCooldown > 0) {
            minion.ladderExitCooldown -= dt;
        }
    }

    /**
     * 怪物玩家死亡时切换镜头跟随
     * @param {Object} deadMonster - 刚死亡的怪物玩家
     */
    function switchCameraOnMonsterDeath(deadMonster) {
        console.log('[Entities] 玩家控制的怪物玩家死亡，切换镜头');
        
        // 查找其他存活的怪物玩家
        var otherAliveMonster = null;
        for (var i = 0; i < self.monsterPlayers.length; i++) {
            var m = self.monsterPlayers[i];
            if (m !== deadMonster && m.state === CONFIG.EntityState.ALIVE) {
                otherAliveMonster = m;
                break;
            }
        }
        
        if (otherAliveMonster) {
            // 切换镜头到另一个怪物玩家
            console.log('[Entities] 镜头切换到:', otherAliveMonster.id);
            Camera.startDeathLinger(otherAliveMonster);
            return;
        }
        
        // 没有其他存活的怪物玩家，切换到人类AI
        var aliveHuman = null;
        for (var j = 0; j < self.humans.length; j++) {
            var h = self.humans[j];
            if (h.state === CONFIG.EntityState.ALIVE) {
                aliveHuman = h;
                break;
            }
        }
        
        if (aliveHuman) {
            console.log('[Entities] 所有怪物玩家阵亡，镜头切换到人类AI:', aliveHuman.id);
            Camera.startDeathLinger(aliveHuman);
        } else {
            console.log('[Entities] 无可用跟随目标');
        }
    }
    
    /**
     * 更新复活计时
     */
    function updateRespawn(monster, dt) {
        monster.respawnTimer -= dt;
        if (monster.respawnTimer <= 0) {
            // 计算复活位置（死亡楼层上一层的最左侧）
            var respawnPos = calculateRespawnPosition(monster);
            
            // 复活
            monster.state = CONFIG.EntityState.ALIVE;
            monster.hp = monster.maxHp;
            monster.x = respawnPos.x;
            monster.y = respawnPos.y;
            monster.velocityX = 0;
            monster.velocityY = 0;
            
            // 设置无敌保护
            monster.invincibleTimer = CONFIG.Game.respawnInvincibleTime;
            monster.respawnFlash = 1.0;  // 闪烁效果
            
            // 复活光柱效果
            if (typeof Effects !== 'undefined' && Effects.createRespawnBeam) {
                Effects.createRespawnBeam(monster.x, monster.y);
            }
            
            var floorHeight = CONFIG.Levels.currentFloorHeight || CONFIG.Map.dimensions.floorHeight;
            console.log('[Entities] 怪物玩家复活:', monster.id, '位置:', Math.floor(respawnPos.y / floorHeight) + 1, 'F');
            
            // 如果是玩家控制的怪物玩家复活，切换镜头回来
            if (monster.isPlayerControlled && Game.playerFaction === 'monster') {
                console.log('[Entities] 玩家控制的怪物玩家复活，镜头切换回来');
                Camera.setFollowTarget(monster);
                self.playerEntity = monster;
                
                UI.showToast('已复活！', 1.5);
            }
        }
    }
    
    /**
     * 计算复活位置（死亡楼层-1层的最左侧已探索房间内随机位置）
     * @param {Object} entity - 复活的实体
     * @returns {Object} 复活位置 {x, y}
     */
    function calculateRespawnPosition(entity) {
        // 使用当前关卡的楼层高度
        var floorHeight = CONFIG.Levels.currentFloorHeight || CONFIG.Map.dimensions.floorHeight;
        var roomWidth = CONFIG.Levels.currentLevel === 2 ? CONFIG.Map_Level2.dimensions.roomWidth : 10;
        
        // 获取死亡楼层（0-based）
        var deathFloor = entity.deathFloor !== undefined ? entity.deathFloor : Math.floor(entity.y / floorHeight);
        
        // ========================================
        // Level 2 特殊处理：最低复活楼层为2F（避免1F封闭房间）
        // 2F/3F死亡 → 2F复活（固定位置）
        // 4F及以上死亡 → 死亡楼层-1复活
        // ========================================
        var minRespawnFloor = CONFIG.Levels.currentLevel === 2 ? 1 : 0;  // Level 2: 最低2F(floor=1), 其他: 最低1F(floor=0)
        var respawnFloor = Math.max(deathFloor - 1, minRespawnFloor);
        
        var respawnX, respawnY;
        
        // Level 2 且复活在2F时，使用固定位置（2F1R左侧）
        if (CONFIG.Levels.currentLevel === 2 && respawnFloor === 1) {
            // 固定复活点：2F1R房间左侧 (与出生点 sp_2f_1r_l 一致)
            respawnX = 1 + Math.random() * 1.5;  // X = 1~2.5，房间内部左侧
            respawnY = 3.7;  // 2F地板上方
            
            console.log('[Entities] 复活位置计算 (2F固定点):', 
                '死亡楼层:', deathFloor + 1, 'F',
                '复活楼层: 2F (固定)',
                '复活坐标: (', respawnX.toFixed(1), ',', respawnY.toFixed(1), ')');
        } else {
            // 其他楼层：查找该楼层最左侧已探索的房间
            var leftmostExploredCol = findLeftmostExploredRoom(respawnFloor);
            
            // 计算复活X坐标（在该房间内随机）
            var roomStartX = leftmostExploredCol * roomWidth;
            respawnX = roomStartX + 1 + Math.random() * (roomWidth - 2);  // 留出墙壁边距
            
            // 计算复活Y坐标（地板上方）
            respawnY = respawnFloor * floorHeight + 0.5;
            
            console.log('[Entities] 复活位置计算:', 
                '死亡楼层:', deathFloor + 1, 'F',
                '复活楼层:', respawnFloor + 1, 'F',
                '最左侧已探索房间列:', leftmostExploredCol,
                '复活坐标: (', respawnX.toFixed(1), ',', respawnY.toFixed(1), ')');
        }
        
        return { x: respawnX, y: respawnY };
    }
    
    /**
     * 查找指定楼层最左侧的已探索房间
     * @param {number} floor - 楼层（0-based）
     * @returns {number} 最左侧已探索房间的列号
     */
    function findLeftmostExploredRoom(floor) {
        // 如果没有迷雾系统，直接返回最左侧（列0）
        if (typeof FogOfWar === 'undefined' || !FogOfWar.isRoomExplored) {
            return 0;
        }
        
        // 从左到右查找第一个已探索的房间
        // Level 2: 4列 (width=40, roomWidth=10)
        var maxCols = CONFIG.Levels.currentLevel === 2 ? 
            Math.floor(CONFIG.Map_Level2.dimensions.width / CONFIG.Map_Level2.dimensions.roomWidth) : 4;
        
        for (var col = 0; col < maxCols; col++) {
            // FogOfWar 使用 1-based 楼层编号
            if (FogOfWar.isRoomExplored(floor + 1, col)) {
                return col;
            }
        }
        
        // 如果没有已探索的房间，返回最左侧
        return 0;
    }

    // ========================================
    // 伤害处理
    // ========================================

    /**
     * 对实体造成伤害
     * @param {Object} entity - 目标实体
     * @param {number} damage - 伤害值
     * @param {Object} source - 伤害来源（可选）
     * @returns {boolean} 是否成功造成伤害
     */
    self.dealDamage = function(entity, damage, source) {
        if (entity.state !== CONFIG.EntityState.ALIVE) return false;
        
        // Dev模式下玩家无敌
        if (Camera.devMode && entity.isPlayerControlled) {
            console.log('[Entities] Dev模式：玩家无敌，伤害无效');
            return false;
        }
        
        // 无敌保护检查
        if (entity.invincibleTimer && entity.invincibleTimer > 0) {
            console.log('[Entities]', entity.id, '处于无敌状态，伤害无效');
            return false;
        }

        entity.hp -= damage;
        
        // 记录最后攻击者（用于转化判定）
        entity.lastAttacker = source;
        
        console.log('[Entities]', entity.id, '受到', damage, '点伤害, 剩余HP:', entity.hp);

        if (entity.hp <= 0) {
            entity.hp = 0;
            self.killEntity(entity, source);
        }
        return true;
    };

    /**
     * 击杀实体
     * @param {Object} entity - 目标实体
     * @param {Object} killer - 击杀者（可选）
     */
    self.killEntity = function(entity, killer) {
        console.log('[Entities]', entity.id, '死亡');

        // 记录死亡位置（用于计算复活楼层）
        var floorHeight = CONFIG.Levels.currentFloorHeight || CONFIG.Map.dimensions.floorHeight;
        entity.deathFloor = Math.floor(entity.y / floorHeight);
        entity.deathPosition = { x: entity.x, y: entity.y };
        console.log('[Entities]', entity.id, '死亡楼层:', entity.deathFloor + 1, 'F');

        // 人类被怪物玩家击杀 -> 进入转化状态
        if (entity.type === 'human' && killer && killer.type === 'monsterPlayer') {
            entity.state = CONFIG.EntityState.TRANSFORMING;
            entity.transformTimer = 1.0;  // 1秒转化时间
            entity.originalColor = entity.color;  // 记录原始颜色
            entity.velocityX = 0;
            entity.velocityY = 0;
            console.log('[Entities]', entity.id, '被怪物玩家击杀，正在转化为僵尸...');
            
            // 创建转化特效
            if (typeof Effects !== 'undefined' && Effects.createTransformEffect) {
                Effects.createTransformEffect(entity);
            }
            return;
        }

        // 正常死亡处理
        entity.state = CONFIG.EntityState.DEAD;

        // 创建死亡爆散粒子特效
        if (typeof Effects !== 'undefined' && Effects.createDeathExplosion) {
            Effects.createDeathExplosion(entity);
        }

        // 怪物死亡时尝试掉落金币
        if (entity.type === 'monsterPlayer' || entity.type === 'minion') {
            if (typeof Loot !== 'undefined' && Loot.tryDropCoin) {
                Loot.tryDropCoin(entity);
            }
        }

        // 怪物玩家进入复活状态
        if (entity.type === 'monsterPlayer') {
            entity.state = CONFIG.EntityState.RESPAWNING;
            entity.respawnTimer = CONFIG.Game.monsterRespawnTime;
            console.log('[Entities]', entity.id, '将在', CONFIG.Game.monsterRespawnTime, '秒后复活');
            
            // 如果是玩家控制的怪物玩家死亡，切换镜头跟随
            if (entity.isPlayerControlled && Game.playerFaction === 'monster') {
                switchCameraOnMonsterDeath(entity);
            }
        }

        // 杂兵复活处理
        if (entity.type === 'minion') {
            // 静态僵尸或转化僵尸不复活，保持DEAD状态
            if (entity.isStatic || entity.canRespawn === false || entity.isTransformed) {
                entity.state = CONFIG.EntityState.DEAD;
                console.log('[Entities]', entity.id, '永久死亡');
            } else {
                // 普通杂兵进入复活状态
                entity.state = CONFIG.EntityState.RESPAWNING;
                entity.respawnTimer = CONFIG.Game.minionRespawnTime;
                console.log('[Entities]', entity.id, '将在', CONFIG.Game.minionRespawnTime, '秒后复活');
            }
        }
    };
    
    /**
     * 完成人类转化为僵尸
     * @param {Object} human - 正在转化的人类
     */
    self.completeTransformation = function(human) {
        console.log('[Entities]', human.id, '转化完成，变成僵尸！');
        
        // 从人类列表移除
        var humanIndex = self.humans.indexOf(human);
        if (humanIndex > -1) {
            self.humans.splice(humanIndex, 1);
        }
        
        // 如果是玩家，清除玩家实体引用
        if (human.isPlayerControlled) {
            self.playerEntity = null;
        }
        
        // 创建转化后的僵尸
        var config = CONFIG.MonsterMinion;
        var zombie = createBaseEntity({
            type: 'minion',
            x: human.x,
            y: human.y,
            width: config.width,
            height: config.height,
            speed: config.speed,
            hp: config.hp,
            maxHp: config.hp,
            color: human.originalColor || human.color,  // 保留原始颜色
            outlineColor: config.outlineColor
        });
        
        // 转化僵尸特有属性
        zombie.faction = 'monster';
        zombie.isAI = true;
        zombie.isTransformed = true;      // 标记为转化僵尸
        zombie.canRespawn = false;        // 不可复活
        zombie.originalHumanColor = human.originalColor || human.color;  // 用于特殊渲染
        zombie.wasPlayer = human.isPlayerControlled;  // 记录是否曾是玩家
        
        // 近战属性
        zombie.melee = {
            damage: config.melee.damage,
            attackRate: config.melee.attackRate,
            range: config.melee.range,
            doorDamage: config.melee.doorDamage,
            attackCooldown: 0,
            target: null,
            attackingDoor: null
        };
        
        // 使用怪物玩家 AI 状态
        zombie.aiState = 'chase';
        zombie.useMonsterPlayerAI = true;  // 标记使用怪物玩家 AI
        
        // 梯子状态
        zombie.justExitedLadder = false;
        
        self.minions.push(zombie);
        
        // 创建转化完成特效
        if (typeof Effects !== 'undefined' && Effects.createTransformCompleteEffect) {
            Effects.createTransformCompleteEffect(zombie);
        }
        
        console.log('[Entities] 转化僵尸已创建:', zombie.id, '原人类:', human.id);
        return zombie;
    };

    // ========================================
    // 查询方法
    // ========================================

    /**
     * 获取所有存活的人类
     * @returns {Array}
     */
    self.getAliveHumans = function() {
        return self.humans.filter(function(h) {
            return h.state === CONFIG.EntityState.ALIVE;
        });
    };

    /**
     * 获取所有存活的怪物（包括玩家怪物和杂兵）
     * @returns {Array}
     */
    self.getAliveMonsters = function() {
        var monsters = [];
        
        self.monsterPlayers.forEach(function(m) {
            if (m.state === CONFIG.EntityState.ALIVE) {
                monsters.push(m);
            }
        });
        
        self.minions.forEach(function(m) {
            if (m.state === CONFIG.EntityState.ALIVE) {
                monsters.push(m);
            }
        });
        
        return monsters;
    };

    /**
     * 查找范围内最近的敌人
     * @param {Object} entity - 查询实体
     * @param {number} range - 搜索范围（米）
     * @returns {Object|null}
     */
    self.findNearestEnemy = function(entity, range) {
        var enemies = [];
        
        if (entity.faction === 'human') {
            // 人类的敌人是怪物
            enemies = self.getAliveMonsters();
        } else {
            // 怪物的敌人是人类
            enemies = self.getAliveHumans();
        }

        // 检查是否限制只能同层射击
        var crossFloorShooting = CONFIG.Human.weapon.crossFloorShooting;
        var floorHeight = CONFIG.Map.dimensions.floorHeight || 4;
        var entityFloor = Math.floor(entity.y / floorHeight);

        var nearest = null;
        var nearestDist = range;

        enemies.forEach(function(enemy) {
            // 如果不允许跨层射击，检查是否在同一层
            if (!crossFloorShooting) {
                var enemyFloor = Math.floor(enemy.y / floorHeight);
                if (entityFloor !== enemyFloor) {
                    return; // 跳过不同楼层的敌人
                }
            }
            
            // 注意：门不再阻挡射击和视野（2024-01更新）
            // 只检查墙壁/地板的视线阻挡
            var entityCenterY = entity.y + entity.height * 0.5;
            var enemyCenterY = enemy.y + enemy.height * 0.5;
            if (!Physics.hasLineOfSight(entity.x, entityCenterY, enemy.x, enemyCenterY)) {
                return; // 跳过视线被阻挡的敌人（墙壁/地板）
            }
            
            var dist = Utils.distance(entity.x, entity.y, enemy.x, enemy.y);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearest = enemy;
            }
        });

        // ========================================
        // ✅ 梯子口射击检测：检查射击者是否在梯子顶端，可以向下射击爬梯子的敌人
        // ========================================
        var ladderTarget = findEnemyOnLadderBelow(entity, range);
        if (ladderTarget) {
            // 比较梯子上的敌人和常规最近敌人，选择更近的
            var ladderDist = Utils.distance(entity.x, entity.y, ladderTarget.x, ladderTarget.y);
            if (!nearest || ladderDist < nearestDist) {
                nearest = ladderTarget;
            }
        }

        return nearest;
    };

    /**
     * 梯子口射击：检测射击者是否在梯子顶端附近，并找到正在爬这个梯子的敌人
     * @param {Object} entity - 射击者实体
     * @param {number} range - 射击范围
     * @returns {Object|null} 梯子上的敌人或null
     */
    function findEnemyOnLadderBelow(entity, range) {
        // 只有人类可以使用梯子口射击（对怪物射击）
        if (entity.faction !== 'human') return null;
        
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) return null;
        
        var ladderTopRange = 0.5;  // 梯子顶端左右0.5米范围
        
        // 先检查是否有敌人在爬梯子
        var enemies = self.getAliveMonsters();
        var climbingEnemies = enemies.filter(function(e) {
            return LadderSystem.isOnLadder(e);
        });
        
        // 没有敌人在爬梯子，直接返回
        if (climbingEnemies.length === 0) return null;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var ladderTopY = ladder.y + ladder.height;  // 梯子顶端Y坐标
            var ladderX = ladder.x;  // 梯子中心X坐标（ladder.x已经是中心）
            
            // 检查射击者是否在梯子顶端附近（左右0.5m，Y轴在顶端上方一个合理范围内）
            var xInRange = Math.abs(entity.x - ladderX) <= ladderTopRange;
            var yAtTop = entity.y >= ladderTopY - 0.5 && entity.y <= ladderTopY + 1.5;
            
            if (!xInRange || !yAtTop) continue;
            
            console.log('[Entities] 🪜 射击者', entity.id, '在梯子顶端附近',
                'ladderX:', ladderX.toFixed(1), 'entityX:', entity.x.toFixed(1),
                'ladderTopY:', ladderTopY.toFixed(1), 'entityY:', entity.y.toFixed(1));
            
            // 在梯子顶端附近，检查是否有敌人正在爬这个梯子
            for (var j = 0; j < climbingEnemies.length; j++) {
                var enemy = climbingEnemies[j];
                
                // 检查敌人爬的是否是这个梯子
                // 方法1：通过 climbingLadder 属性直接比较
                if (enemy.climbingLadder && enemy.climbingLadder.id === ladder.id) {
                    // 检查距离是否在射击范围内
                    var dist = Utils.distance(entity.x, entity.y, enemy.x, enemy.y);
                    console.log('[Entities] 🎯 发现爬梯敌人:', enemy.id, 
                        '距离:', dist.toFixed(1), '射程:', range);
                    if (dist <= range) {
                        console.log('[Entities] ✅ 梯子口射击! 射击者:', entity.id, 
                            '攻击爬梯敌人:', enemy.id);
                        return enemy;
                    }
                }
            }
        }
        
        return null;
    }

    /**
     * 检查两个实体之间是否有关闭的门
     * @param {Object} entity1 - 实体1
     * @param {Object} entity2 - 实体2
     * @returns {boolean}
     */
    function hasDoorBetween(entity1, entity2) {
        var minX = Math.min(entity1.x, entity2.x);
        var maxX = Math.max(entity1.x, entity2.x);
        var floorHeight = CONFIG.Map.dimensions.floorHeight || 4;
        var entityFloor = Math.floor(entity1.y / floorHeight);
        
        for (var i = 0; i < Objects.doors.length; i++) {
            var door = Objects.doors[i];
            // 检查门是否在两者之间（X轴）
            if (door.x > minX && door.x < maxX) {
                // 检查是否同层（Y轴）
                var doorFloor = Math.floor(door.y / floorHeight);
                if (doorFloor === entityFloor) {
                    // 检查门是否关闭（任何关闭的门都阻挡射击）
                    if (door.state === CONFIG.DoorState.CLOSED) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /**
     * 查找范围内最近的人类
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} range - 搜索范围
     * @param {boolean} checkLineOfSight - 是否检查视线（默认true）
     * @param {number} sourceHeight - 射击者高度（用于视线检测，默认1.0）
     * @returns {Object|null}
     */
    self.findNearestHuman = function(x, y, range, checkLineOfSight, sourceHeight) {
        // 默认启用视线检测
        if (checkLineOfSight === undefined) checkLineOfSight = true;
        if (sourceHeight === undefined) sourceHeight = 1.0;
        
        var nearest = null;
        var nearestDist = range;
        var sourceCenterY = y + sourceHeight * 0.5;

        self.getAliveHumans().forEach(function(human) {
            var dist = Utils.distance(x, y, human.x, human.y);
            if (dist < nearestDist) {
                // 检查视线是否被墙壁/地板阻挡
                if (checkLineOfSight) {
                    var humanCenterY = human.y + human.height * 0.5;
                    if (!Physics.hasLineOfSight(x, sourceCenterY, human.x, humanCenterY)) {
                        return; // 视线被阻挡，跳过
                    }
                }
                nearestDist = dist;
                nearest = human;
            }
        });

        return nearest;
    };

    // ========================================
    // 重置
    // ========================================

    /**
     * 清除所有实体
     */
    self.clear = function() {
        self.humans = [];
        self.monsterPlayers = [];
        self.minions = [];
        self.playerEntity = null;
        entityIdCounter = 0;
        console.log('[Entities] 所有实体已清除');
    };

    console.log('[Entities] 实体模块加载完成');
    return self;
})();

