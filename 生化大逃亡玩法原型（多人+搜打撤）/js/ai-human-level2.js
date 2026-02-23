/**
 * ============================================
 * 生化大逃杀 - Level 2 人类AI队友系统 (探索型)
 * Human AI Teammate - Exploration Based
 * ============================================
 * 
 * 行为模式：观察 → 好奇 → 接近 → 互动 → 成功/失败
 * 
 * 状态机（6个状态）：
 * 1. OBSERVE   - 观察：扫描可互动物体
 * 2. APPROACH  - 接近：走向目标
 * 3. INTERACT  - 互动：尝试互动
 * 4. COMBAT    - 战斗：遇到敌人
 * 5. CLIMB     - 爬梯：换楼层
 * 6. EVACUATE  - 撤离：最终目标
 */

console.log('[AIHuman] ===== 探索型AI开始加载 =====');

var AIHumanLevel2 = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 状态常量
    // ========================================
    var STATE = {
        OBSERVE: 'observe',
        APPROACH: 'approach',
        INTERACT: 'interact',
        COMBAT: 'combat',
        CLIMB: 'climb',
        EVACUATE: 'evacuate'
    };

    // ========================================
    // 配置
    // ========================================
    var CONFIG_AI = {
        visionRange: 10,          // 战斗视野范围（=射击范围）
        interactRange: 0.8,       // 互动距离（需小于宝箱的1.0m触发距离）
        combatDistance: 5,        // 理想战斗距离
        combatMinDistance: 3,     // 最小战斗距离（触发后退）
        // 低血量逃跑配置
        lowHealthThreshold: 0.3,  // 低血量阈值（30%）
        safeDistance: 8           // 安全距离（逃跑目标）
    };

    // 可互动物体类型优先级（数字越小优先级越高）
    var PRIORITY = {
        signalTransmitter: 1,
        key: 2,             // 钥匙优先级高（需要先拿钥匙才能开门）
        chest: 3,
        normalDoor: 4,      // 普通上锁门（优先开门探索）
        keyDoor: 5,
        coinDoor: 6
    };

    // ========================================
    // AI数据初始化
    // ========================================
    function initAI(human) {
        human.aiData = {
            state: STATE.OBSERVE,
            previousState: null,
            currentTarget: null,      // 当前目标 { type, id, x, y, object }
            targetFloor: null,        // 目标楼层（用于爬梯）
            
            // 记忆系统
            memory: {
                failedInteractions: [],  // 失败的互动 { id, type, x, y, floor, condition }
                completedObjects: [],    // 已完成的物体ID
                knownItems: []           // 已知物品位置 { type, color/amount, x, y }
            },
            
            // 方案A：门失败信号免疫期 { doorId: cooldownTime }
            failedDoorCooldowns: {},
            
            // 计时器
            stateTimer: 0,
            observeCooldown: 0,
            
            // 卡住检测
            stuckTimer: 0,
            lastX: 0
        };
        console.log('[AIHuman]', human.id, '初始化完成');
    }

    // ========================================
    // 主更新函数
    // ========================================
    self.updateHumanAI = function(human, dt) {
        if (!human.isAI || human.state !== CONFIG.EntityState.ALIVE) return;
        
        if (!human.aiData) {
            initAI(human);
        }

        human.aiData.stateTimer += dt;
        if (human.aiData.observeCooldown > 0) {
            human.aiData.observeCooldown -= dt;
        }
        
        // 方案A：更新门失败信号冷却
        if (human.aiData.failedDoorCooldowns) {
            for (var doorId in human.aiData.failedDoorCooldowns) {
                if (human.aiData.failedDoorCooldowns[doorId] > 0) {
                    human.aiData.failedDoorCooldowns[doorId] -= dt;
                    if (human.aiData.failedDoorCooldowns[doorId] <= 0) {
                        delete human.aiData.failedDoorCooldowns[doorId];
                    }
                }
            }
        }

        // 优先级判断
        var newState = evaluateState(human);
        
        if (newState !== human.aiData.state) {
            human.aiData.previousState = human.aiData.state;
            human.aiData.state = newState;
            human.aiData.stateTimer = 0;
            console.log('[AIHuman]', human.id, '状态切换:', human.aiData.previousState, '->', newState);
        }

        // 执行当前状态
        switch (human.aiData.state) {
            case STATE.OBSERVE:
                updateObserve(human, dt);
                break;
            case STATE.APPROACH:
                updateApproach(human, dt);
                break;
            case STATE.INTERACT:
                updateInteract(human, dt);
                break;
            case STATE.COMBAT:
                updateCombat(human, dt);
                break;
            case STATE.CLIMB:
                updateClimb(human, dt);
                break;
            case STATE.EVACUATE:
                updateEvacuate(human, dt);
                break;
        }

        // 同步状态（兼容性）
        human.aiState = human.aiData.state;
    };

    // ========================================
    // 状态评估（优先级判断）
    // ========================================
    function evaluateState(human) {
        var current = human.aiData.state;

        // 优先级1：战斗（敌人在视野内）
        var enemy = findNearestEnemy(human);
        if (enemy) {
            console.log('[AIHuman]', human.id, '检测到敌人，距离:', enemy.distance.toFixed(1));
            return STATE.COMBAT;
        }

        // 优先级2：记忆中有满足条件的物品（之前失败，现在条件满足了）
        // 提升到撤离之前，确保AI先完成必要的交互（如拿钥匙）
        var memorySatisfied = checkMemoryConditions(human);
        if (memorySatisfied) {
            human.aiData.currentTarget = memorySatisfied;
            // 从记忆中移除（即将重新尝试）
            removeFromMemory(human, memorySatisfied.id);
            console.log('[AIHuman]', human.id, '🎯 记忆触发! 返回目标:', memorySatisfied.id);
            return STATE.APPROACH;
        }

        // 优先级3：撤离区已开放
        if (isEvacuationOpen()) {
            // ========================================
            // 检查是否需要先拿钥匙才能撤离
            // ========================================
            var neededKey = checkIfNeedKeyForEvacuation(human);
            if (neededKey) {
                // 需要钥匙，先去拿钥匙
                console.log('[AIHuman]', human.id, '🔑 撤离需要', neededKey.keyType, '钥匙，先去拾取');
                human.aiData.currentTarget = neededKey;
                return STATE.APPROACH;
            }
            
            // 只在状态改变时打印日志
            if (current !== STATE.EVACUATE) {
                console.log('[AIHuman]', human.id, '撤离区已开放，进入撤离模式');
            }
            return STATE.EVACUATE;
        }

        // 优先级4：保持当前状态（正在互动或爬梯）
        if (current === STATE.INTERACT && human.aiData.currentTarget) {
            return STATE.INTERACT;  // 互动中，保持状态
        }
        if (current === STATE.CLIMB && human.aiData.targetFloor !== null) {
            // 检查是否已经到达目标楼层
            var humanFloorNow = getFloorFromY(human.y);
            if (human.aiData.targetFloor === humanFloorNow && !LadderSystem.isOnLadder(human)) {
                // 已到达目标楼层且不在梯子上，清除爬梯数据
                console.log('[AIHuman]', human.id, 'evaluateState: 已到达目标楼层', humanFloorNow, '，退出CLIMB');
                human.aiData.targetFloor = null;
                human.aiData.climbDirection = null;
                // 不返回 CLIMB，继续往下判断
            } else {
                return STATE.CLIMB;  // 爬梯中，保持状态
            }
        }

        // 优先级5：如果有目标，决定接近或爬梯
        if (human.aiData.currentTarget) {
            var targetFloor = getFloorFromY(human.aiData.currentTarget.y);
            var humanFloor = getFloorFromY(human.y);
            
            console.log('[AIHuman]', human.id, '评估楼层: AI位置 y=' + human.y.toFixed(2) + 
                ' floor=' + humanFloor + ', 目标 y=' + human.aiData.currentTarget.y.toFixed(2) + 
                ' floor=' + targetFloor);
            
            // 需要换楼层
            if (targetFloor !== humanFloor) {
                human.aiData.targetFloor = targetFloor;
                console.log('[AIHuman]', human.id, '需要换楼层! 目标楼层:', targetFloor);
                return STATE.CLIMB;
            }
            
            // 同一楼层，接近目标
            return STATE.APPROACH;
        }

        // 默认：观察
        return STATE.OBSERVE;
    }

    // ========================================
    // OBSERVE 状态：观察可互动物体
    // ========================================
    function updateObserve(human, dt) {
        human.velocityX = 0;
        human.isShooting = false;

        // 冷却中不扫描
        if (human.aiData.observeCooldown > 0) {
            return;
        }

        console.log('[AIHuman]', human.id, '开始观察...');

        // 扫描可互动物体
        var interactables = scanInteractables(human);
        
        // 调试：显示观察到的所有物体
        if (interactables.length > 0) {
            console.log('[AIHuman]', human.id, '观察结果 (' + interactables.length + '个):');
            interactables.forEach(function(item, index) {
                console.log('  ' + (index + 1) + '.', item.type, item.id, 
                    '位置:(' + item.x.toFixed(1) + ',' + item.y.toFixed(1) + ')',
                    '优先级:' + item.priority);
            });
        } else {
            console.log('[AIHuman]', human.id, '观察结果: 无可互动物体');
        }

        if (interactables.length === 0) {
            // 没有可互动物体，尝试探索新房间
            var exploreTarget = findNearestUnexploredRoom(human);
            if (exploreTarget) {
                human.aiData.currentTarget = exploreTarget;
                console.log('[AIHuman]', human.id, '没有可互动物体，前往探索:', 
                    exploreTarget.roomKey, '位置:', exploreTarget.x.toFixed(1), exploreTarget.y.toFixed(1));
            } else {
                // 没有未探索房间，设置冷却等待
                console.log('[AIHuman]', human.id, '所有房间已探索，等待中...');
                human.aiData.observeCooldown = 2.0;
            }
            return;
        }

        // 按优先级选择目标
        var target = selectTarget(human, interactables);
        if (target) {
            human.aiData.currentTarget = target;
            human.aiData.state = STATE.APPROACH;
            console.log('[AIHuman]', human.id, '选择目标:', target.type, target.id, 
                '位置:', target.x.toFixed(1), target.y.toFixed(1));
        } else {
            // 所有目标不可达，尝试探索新房间
            console.log('[AIHuman]', human.id, '所有目标不可达，尝试探索新房间');
            var exploreTarget = findNearestUnexploredRoom(human);
            if (exploreTarget) {
                human.aiData.currentTarget = exploreTarget;
                human.aiData.state = STATE.APPROACH;
                console.log('[AIHuman]', human.id, '前往探索:', exploreTarget.roomKey, 
                    '位置:', exploreTarget.x.toFixed(1), exploreTarget.y.toFixed(1));
            } else {
                // 无路可走，等待
                console.log('[AIHuman]', human.id, '无可探索房间，等待中...');
                human.aiData.observeCooldown = 2.0;
            }
        }
    }

    // ========================================
    // APPROACH 状态：接近目标
    // ========================================
    function updateApproach(human, dt) {
        human.isShooting = false;

        var target = human.aiData.currentTarget;
        if (!target) {
            console.log('[AIHuman]', human.id, '无目标，返回观察');
            human.aiData.state = STATE.OBSERVE;
            return;
        }

        // ========================================
        // ✅ 目标优先级重新评估（每0.5秒检查一次）
        // ========================================
        if (!human.aiData.targetReevalTimer) {
            human.aiData.targetReevalTimer = 0;
        }
        human.aiData.targetReevalTimer += dt;
        
        if (human.aiData.targetReevalTimer >= 0.5) {
            human.aiData.targetReevalTimer = 0;
            
            // 重新扫描当前房间的可互动物品
            var interactables = scanInteractables(human);
            
            // 检查是否有优先级更高的目标
            var higherPriorityTarget = null;
            for (var i = 0; i < interactables.length; i++) {
                var item = interactables[i];
                // 优先级数值越小越高，找到比当前目标优先级更高的
                if (item.priority < target.priority && item.id !== target.id) {
                    // 检查路径是否可达
                    if (hasExplorablePath(human.x, human.y, item.x, item.y)) {
                        higherPriorityTarget = item;
                        break;  // 找到一个就够了
                    }
                }
            }
            
            // 如果有更高优先级的目标，切换目标
            if (higherPriorityTarget) {
                console.log('[AIHuman]', human.id, '🔄 发现更高优先级目标!',
                    '当前:', target.type, '(优先级' + target.priority + ')',
                    '→ 新:', higherPriorityTarget.type, '(优先级' + higherPriorityTarget.priority + ')');
                human.aiData.currentTarget = higherPriorityTarget;
                target = higherPriorityTarget;  // 更新本地引用
            }
        }

        // 检查是否需要换楼层
        var targetFloor = getFloorFromY(target.y);
        var humanFloor = getFloorFromY(human.y);
        if (targetFloor !== humanFloor) {
            human.aiData.targetFloor = targetFloor;
            human.aiData.state = STATE.CLIMB;
            console.log('[AIHuman]', human.id, '需要换楼层:', humanFloor, '->', targetFloor);
            return;
        }

        // 计算距离
        var dx = target.x - human.x;
        var dist = Math.abs(dx);

        // 到达目标
        if (dist < CONFIG_AI.interactRange) {
            human.velocityX = 0;
            human.aiData.stuckTimer = 0;  // 重置卡住计时
            human.aiData.state = STATE.INTERACT;
            console.log('[AIHuman]', human.id, '到达目标，开始互动:', target.type, target.id);
            return;
        }

        // ========================================
        // ✅ 修复：检测前方是否有墙阻挡
        // ========================================
        var wall = findWallBetweenPoints(human.x, target.x, humanFloor);
        if (wall) {
            console.log('[AIHuman]', human.id, '前方有墙阻挡，尝试绕路');
            // 找到绕路梯子
            var bypassLadder = findLadderToBypassWallForHuman(human, target, wall);
            if (bypassLadder) {
                human.aiData.targetFloor = bypassLadder.targetFloor;
                human.aiData.bypassTarget = target;  // 保存原目标，绕路后继续
                human.aiData.state = STATE.CLIMB;
                console.log('[AIHuman]', human.id, '找到绕路方案，先去楼层:', bypassLadder.targetFloor);
                return;
            } else {
                // 找不到绕路，将目标加入失败记忆并放弃
                console.log('[AIHuman]', human.id, '⚠️ 无法绕路，放弃目标:', target.type, target.id);
                addToFailedMemory(human, target, 'wall_blocked');
                human.aiData.currentTarget = null;
                human.aiData.stuckTimer = 0;
                human.velocityX = 0;
                human.aiData.state = STATE.OBSERVE;
                return;
            }
        }

        // 移动向目标
        human.velocityX = (dx > 0 ? 1 : -1) * human.speed;
        human.facingDirection = dx > 0 ? 1 : -1;
        
        // ========================================
        // 卡住检测（兜底机制）
        // ========================================
        var positionDelta = Math.abs(human.x - human.aiData.lastX);
        
        // 如果正在移动但位置几乎没变（被墙阻挡）
        if (human.velocityX !== 0 && positionDelta < 0.05) {
            human.aiData.stuckTimer += dt;
            
            if (human.aiData.stuckTimer > 2.0) {
                console.log('[AIHuman]', human.id, '⚠️ 卡住超过2秒，放弃目标:', target.type, target.id);
                // 清除目标，返回观察状态
                human.aiData.currentTarget = null;
                human.aiData.stuckTimer = 0;
                human.velocityX = 0;
                human.aiData.state = STATE.OBSERVE;
                return;
            }
        } else {
            // 位置有变化，重置计时
            human.aiData.stuckTimer = 0;
        }
        
        // 更新上一帧位置
        human.aiData.lastX = human.x;
    }

    // ========================================
    // INTERACT 状态：与目标互动
    // ========================================
    function updateInteract(human, dt) {
        human.velocityX = 0;
        human.isShooting = false;

        var target = human.aiData.currentTarget;
        if (!target) {
            human.aiData.state = STATE.OBSERVE;
            return;
        }

        // 尝试互动
        var result = tryInteract(human, target);
        
        if (result.success) {
            console.log('[AIHuman]', human.id, '✓ 互动成功:', target.type, target.id);
            // 标记为已完成
            human.aiData.memory.completedObjects.push(target.id);
            // 从失败记忆中移除（如果有）
            removeFromMemory(human, target.id);
            // 清除目标
            human.aiData.currentTarget = null;
            human.aiData.state = STATE.OBSERVE;
            console.log('[AIHuman]', human.id, '→ 返回观察状态，寻找新目标');
        } else if (result.failed) {
            console.log('[AIHuman]', human.id, '✗ 互动失败:', target.type, target.id, 
                '原因:', result.reason, '条件:', JSON.stringify(result.condition));
            
            // 记录到记忆系统
            addToMemory(human, target, result.condition);
            console.log('[AIHuman]', human.id, '📝 已记录到记忆系统，等待条件满足后返回');
            
            // 如果是门，主动退出解锁区域
            if (target.object && (target.type === 'keyDoor' || target.type === 'coinDoor' || target.type === 'normalDoor')) {
                if (typeof Objects !== 'undefined' && Objects.exitUnlockZone) {
                    Objects.exitUnlockZone(human, target.object);
                    console.log('[AIHuman]', human.id, '🚪 已退出门的解锁区域');
                }
            }
            
            // 清除目标
            human.aiData.currentTarget = null;
            human.aiData.state = STATE.OBSERVE;
            console.log('[AIHuman]', human.id, '→ 返回观察状态，寻找新目标');
        }
        // 如果 result.inProgress，继续等待
    }

    // ========================================
    // COMBAT 状态：战斗
    // ========================================
    function updateCombat(human, dt) {
        var enemy = findNearestEnemy(human);
        
        if (!enemy) {
            console.log('[AIHuman]', human.id, '敌人消失，恢复探索');
            human.isShooting = false;
            human.velocityX = 0;
            // 【关键修复】清除爬梯相关数据，确保能正确回到探索状态
            human.aiData.targetFloor = null;
            human.aiData.climbDirection = null;
            human.aiData.currentTarget = null;
            human.aiData.bypassTarget = null;  // 清除绕路目标
            return;
        }

        var dx = enemy.entity.x - human.x;
        var dist = enemy.distance;
        
        // 计算血量百分比
        var healthPercent = human.hp / human.maxHp;
        var isLowHealth = healthPercent < CONFIG_AI.lowHealthThreshold;

        // 面向敌人
        human.facingDirection = dx > 0 ? 1 : -1;

        // ========================================
        // 低血量逃跑逻辑
        // ========================================
        if (isLowHealth) {
            // 已到达安全距离，恢复正常战斗
            if (dist >= CONFIG_AI.safeDistance) {
                console.log('[AIHuman]', human.id, '💚 到达安全距离', dist.toFixed(1), 'm，恢复战斗');
                // 恢复后继续正常战斗逻辑（下面会处理）
            } else {
                // 停止射击，全力逃跑
                human.isShooting = false;
                var escapeDir = dx > 0 ? -1 : 1;  // 远离敌人的方向
                human.velocityX = escapeDir * human.speed;
                
                // 动画：移动中 = Run
                if (typeof StickFigure !== 'undefined' && human.animState) {
                    StickFigure.setAnimation(human.animState, 'run', false);
                }
                
                console.log('[AIHuman]', human.id, '🏃 低血量(' + Math.round(healthPercent * 100) + '%)逃跑中，距离', dist.toFixed(1), 'm → 安全距离', CONFIG_AI.safeDistance, 'm');
                return;
            }
        }

        // ========================================
        // 正常战斗逻辑（风筝）
        // ========================================
        var isMoving = false;
        
        // 风筝逻辑
        if (dist < CONFIG_AI.combatMinDistance) {
            // 太近，后退
            human.velocityX = (dx > 0 ? -1 : 1) * human.speed;
            isMoving = true;
        } else if (dist > CONFIG_AI.combatDistance + 1) {
            // 太远，靠近
            human.velocityX = (dx > 0 ? 1 : -1) * human.speed * 0.5;
            isMoving = true;
        } else {
            // 理想距离，停下射击
            human.velocityX = 0;
            isMoving = false;
        }

        // ========================================
        // 动画状态管理
        // ========================================
        if (isMoving) {
            // 移动中 = Run 动画（边跑边打）
            human.isShooting = true;
            if (typeof StickFigure !== 'undefined' && human.animState) {
                StickFigure.setAnimation(human.animState, 'run', false);
            }
        } else {
            // 站定 = Attack 动画
            human.isShooting = true;
            if (typeof StickFigure !== 'undefined' && human.animState) {
                StickFigure.setAnimation(human.animState, 'attack', false);
            }
        }
    }

    // ========================================
    // CLIMB 状态：爬梯子
    // ========================================
    function updateClimb(human, dt) {
        human.isShooting = false;

        var targetFloor = human.aiData.targetFloor;
        var humanFloor = getFloorFromY(human.y);

        // 检查目标楼层是否有效
        if (targetFloor === null || targetFloor === undefined) {
            console.log('[AIHuman]', human.id, 'CLIMB: 目标楼层无效，返回观察');
            human.aiData.climbDirection = null;  // 清除方向记录
            human.aiData.state = STATE.OBSERVE;
            human.velocityX = 0;
            return;
        }

        // 已到达目标楼层（且不在梯子上）
        if (targetFloor === humanFloor && !LadderSystem.isOnLadder(human)) {
            console.log('[AIHuman]', human.id, '到达目标楼层:', targetFloor);
            human.aiData.targetFloor = null;
            human.aiData.climbDirection = null;  // 清除方向记录
            human.velocityX = 0;
            human.aiData.state = STATE.OBSERVE;
            return;
        }

        // 在梯子上
        if (LadderSystem.isOnLadder(human)) {
            // 使用记录的方向（如果有），否则根据目标计算
            var goingUp;
            if (human.aiData.climbDirection !== null && human.aiData.climbDirection !== undefined) {
                goingUp = human.aiData.climbDirection;
            } else {
                goingUp = targetFloor > humanFloor;
                human.aiData.climbDirection = goingUp;  // 记录方向
            }
            
            // 继续爬梯子直到自然到达终点（不强制退出，避免穿透地板）
            console.log('[AIHuman]', human.id, 'CLIMB: 在梯子上，向', goingUp ? '上' : '下', '爬 (当前F' + (humanFloor+1) + ' → 目标F' + (targetFloor+1) + ')');
            var climbResult = LadderSystem.aiClimb(human, goingUp, dt);
            human.velocityX = 0;
            
            // 处理爬梯结果：只有真正到达梯子终点才退出
            if (climbResult === 'reached_bottom' || climbResult === 'reached_top') {
                console.log('[AIHuman]', human.id, 'CLIMB: 到达梯子终点:', climbResult);
                human.aiData.targetFloor = null;
                human.aiData.climbDirection = null;
                human.aiData.state = STATE.OBSERVE;
            }
            return;
        }

        // 不在梯子上，清除之前的方向记录（因为可能是刚退出梯子）
        human.aiData.climbDirection = null;

        // 找梯子（传入目标楼层以选择正确的梯子）
        var goingUp = targetFloor > humanFloor;
        var ladder = findNearestLadder(human, goingUp, targetFloor);

        if (!ladder) {
            console.log('[AIHuman]', human.id, '找不到梯子（向', goingUp ? '上' : '下', ', 目标F' + (targetFloor + 1) + '），放弃目标');
            human.aiData.targetFloor = null;
            human.aiData.currentTarget = null;
            human.velocityX = 0;
            human.aiData.state = STATE.OBSERVE;
            return;
        }
        
        console.log('[AIHuman]', human.id, 'CLIMB: 找到梯子，位置=', ladder.x.toFixed(1), '向', goingUp ? '上' : '下');

        // 移动到梯子（注意：ladder.x 就是梯子中心X坐标）
        var ladderCenterX = ladder.x;
        var dxToLadder = ladderCenterX - human.x;

        if (Math.abs(dxToLadder) < 0.5) {
            // 已经在梯子范围内，开始攀爬
            human.velocityX = 0;
            
            // 记录攀爬方向（进入梯子时）
            human.aiData.climbDirection = goingUp;
            
            var result = LadderSystem.aiClimb(human, goingUp, dt);
            console.log('[AIHuman]', human.id, 'CLIMB: aiClimb结果=', result, '方向=', goingUp ? '上' : '下');
            
            if (result === 'cooldown') {
                // 梯子冷却中：原地等待冷却结束（约0.8秒）
                console.log('[AIHuman]', human.id, 'CLIMB: 梯子冷却中，等待...');
                human.velocityX = 0;
            } else if (result === 'not_on_ladder') {
                // 不在梯子上，尝试移动到梯子中心
                human.x = ladderCenterX;
            } else if (result === 'reached_bottom' || result === 'reached_top') {
                // 到达梯子终点，完成爬梯任务
                console.log('[AIHuman]', human.id, 'CLIMB: 到达梯子终点:', result);
                human.aiData.targetFloor = null;
                human.aiData.climbDirection = null;
                human.aiData.state = STATE.OBSERVE;
            } else if (result === 'blocked_locked') {
                // ========================================
                // 梯子被锁定：找到对应的信号发射器并设为新目标
                // ========================================
                console.log('[AIHuman]', human.id, 'CLIMB: 梯子被锁定，寻找对应信号发射器');
                
                var signalTarget = findSignalTransmitterForLadder(ladder);
                
                if (signalTarget) {
                    console.log('[AIHuman]', human.id, '🎯 找到解锁信号发射器:', signalTarget.id, '位置:', signalTarget.x.toFixed(1), signalTarget.y.toFixed(1));
                    // 设置信号发射器为新目标
                    human.aiData.currentTarget = signalTarget;
                    human.aiData.targetFloor = null;
                    human.aiData.climbDirection = null;
                    // 记录原目标（解锁后可能继续追求）
                    human.aiData.pendingTargetAfterUnlock = human.aiData.bypassTarget || null;
                    human.aiData.state = STATE.APPROACH;
                } else {
                    // 找不到信号发射器，记录失败并放弃
                    console.log('[AIHuman]', human.id, '⚠️ 找不到信号发射器，放弃当前目标');
                    addToFailedMemory(human, {id: ladder.id, type: 'ladder', x: ladder.x, y: ladder.y}, 'ladder_locked_no_signal');
                    human.aiData.targetFloor = null;
                    human.aiData.currentTarget = null;
                    human.aiData.climbDirection = null;
                    human.aiData.state = STATE.OBSERVE;
                }
            }
        } else {
            human.velocityX = (dxToLadder > 0 ? 1 : -1) * human.speed;
            human.facingDirection = dxToLadder > 0 ? 1 : -1;
        }
    }

    // ========================================
    // EVACUATE 状态：撤离
    // ========================================
    function updateEvacuate(human, dt) {
        human.isShooting = false;

        var evac = Objects.evacuationZone;
        if (!evac) {
            console.log('[AIHuman]', human.id, '撤离区不存在');
            return;
        }

        var evacCenterX = evac.x + evac.width / 2;
        var evacFloor = getFloorFromY(evac.y);
        var humanFloor = getFloorFromY(human.y);

        // 如果在梯子上，先处理爬梯（无论是否同楼层）
        if (LadderSystem.isOnLadder(human)) {
            var goingUp = evacFloor > humanFloor || evacFloor === humanFloor;  // 到达目标楼层时继续向上退出
            var climbResult = LadderSystem.aiClimb(human, goingUp, dt);
            human.velocityX = 0;
            
            if (climbResult === 'reached_top' || climbResult === 'reached_bottom') {
                console.log('[AIHuman]', human.id, 'EVACUATE: 到达梯子终点:', climbResult);
            }
            return;
        }

        // 需要换楼层
        if (humanFloor !== evacFloor) {
            human.aiData.targetFloor = evacFloor;
            // 找梯子
            var goingUp = evacFloor > humanFloor;

            var ladder = findNearestLadder(human, goingUp, evacFloor);
            if (ladder) {
                // ladder.x 已经是梯子中心的 X 坐标
                var ladderCenterX = ladder.x;
                var dxToLadder = ladderCenterX - human.x;
                if (Math.abs(dxToLadder) < 0.5) {
                    // 尝试爬梯子，处理返回值
                    var result = LadderSystem.aiClimb(human, goingUp, dt);
                    human.velocityX = 0;
                    
                    if (result === 'cooldown') {
                        // 梯子冷却中，等待
                        console.log('[AIHuman]', human.id, 'EVACUATE: 梯子冷却中，等待...');
                    } else if (result === 'not_on_ladder') {
                        // 没在梯子上，强制移动到梯子中心
                        human.x = ladderCenterX;
                    }
                } else {
                    human.velocityX = (dxToLadder > 0 ? 1 : -1) * human.speed;
                    human.facingDirection = dxToLadder > 0 ? 1 : -1;
                }
            } else {
                console.log('[AIHuman]', human.id, 'EVACUATE: 找不到通往撤离区的梯子!');
            }
            return;
        }

        // 同楼层，移动到撤离区
        var dx = evacCenterX - human.x;
        if (Math.abs(dx) > 1) {
            human.velocityX = (dx > 0 ? 1 : -1) * human.speed;
            human.facingDirection = dx > 0 ? 1 : -1;
        } else {
            human.velocityX = 0;
            // 检查是否有敌人，有则射击
            var enemy = findNearestEnemy(human);
            if (enemy) {
                human.facingDirection = (enemy.entity.x > human.x) ? 1 : -1;
                human.isShooting = true;
            }
        }
    }

    // ========================================
    // 辅助函数：扫描可互动物体
    // ========================================
    function scanInteractables(human) {
        var result = [];

        // 扫描信号发射器
        if (typeof Loot !== 'undefined' && Loot.signalTransmitters) {
            Loot.signalTransmitters.forEach(function(signal) {
                // 检查信号发射器是否未激活（state !== 'active'）
                if (signal.state !== 'active' && isInExploredRoom(signal.x, signal.y)) {
                    if (!isCompleted(human, signal.id)) {
                        result.push({
                            type: 'signalTransmitter',
                            id: signal.id,
                            x: signal.x,
                            y: signal.y,
                            object: signal,
                            priority: PRIORITY.signalTransmitter
                        });
                    }
                }
            });
        }

        // ========================================
        // 扫描钥匙（高优先级 - 需要先拿钥匙才能开门）
        // 钥匙作为关键物品，不受迷雾限制，始终可见
        // ========================================
        if (typeof Loot !== 'undefined' && Loot.keys) {
            Loot.keys.forEach(function(key) {
                // 跳过已收集的钥匙
                if (key.collected) return;
                
                // 钥匙是关键物品，不检查迷雾（始终可见）
                // 这样AI可以规划路径去拿钥匙
                
                // 检查是否已完成（不应该发生，但保险起见）
                if (isCompleted(human, key.id)) return;
                
                result.push({
                    type: 'key',
                    id: key.id,
                    x: key.x,
                    y: key.y,
                    object: key,
                    keyType: key.type,  // 钥匙颜色类型：'yellow', 'red' 等
                    priority: PRIORITY.key
                });
            });
        }

        // 扫描宝箱
        if (typeof Loot !== 'undefined' && Loot.chests) {
            Loot.chests.forEach(function(chest) {
                if (!chest.isEmpty && isInExploredRoom(chest.x, chest.y)) {
                    if (!isCompleted(human, chest.id)) {
                        result.push({
                            type: 'chest',
                            id: chest.id,
                            x: chest.x,
                            y: chest.y,
                            object: chest,
                            priority: PRIORITY.chest
                        });
                    }
                }
            });
        }

        // 扫描所有上锁的门（普通门、钥匙门、金币门）
        if (typeof Objects !== 'undefined' && Objects.doors) {
            Objects.doors.forEach(function(door) {
                // 跳过已解锁且已打开的门
                if (!door.isLocked && door.state !== CONFIG.DoorState.CLOSED) {
                    return;
                }
                // 跳过已完成的门
                if (isCompleted(human, door.id)) {
                    return;
                }
                // 门位于房间边界，检查门两侧是否有已探索区域
                // 左侧 -0.5m，右侧 +0.5m
                var leftExplored = isInExploredRoom(door.x - 0.5, door.y);
                var rightExplored = isInExploredRoom(door.x + 0.5, door.y);
                if (!leftExplored && !rightExplored) {
                    return; // 两侧都未探索，跳过
                }
                
                // 根据门类型设置
                var type, priority;
                if (door.doorType === 'key') {
                    // 钥匙门：如果在记忆中（没钥匙），跳过
                    if (isInMemory(human, door.id)) return;
                    type = 'keyDoor';
                    priority = PRIORITY.keyDoor;
                } else if (door.doorType === 'coin') {
                    // 金币门：如果在记忆中（没钱），跳过
                    if (isInMemory(human, door.id)) return;
                    type = 'coinDoor';
                    priority = PRIORITY.coinDoor;
                } else {
                    // 普通上锁门
                    type = 'normalDoor';
                    priority = PRIORITY.normalDoor || 50;
                }
                
                result.push({
                    type: type,
                    id: door.id,
                    x: door.x,
                    y: door.y,
                    object: door,
                    priority: priority
                });
            });
        }

        return result;
    }

    // ========================================
    // 辅助函数：选择目标（按优先级+距离）
    // ========================================
    function selectTarget(human, interactables) {
        if (interactables.length === 0) return null;

        // 0. 过滤：只保留路径可达的目标
        // 但钥匙作为关键物品，跳过路径检查（AI需要主动探索去拿）
        var reachableTargets = interactables.filter(function(item) {
            // 钥匙是关键物品，始终可达（跳过路径检查）
            if (item.type === 'key') {
                console.log('[AIHuman]', human.id, '🔑 钥匙跳过路径检查:', item.id);
                return true;
            }
            
            var canReach = hasExplorablePath(human.x, human.y, item.x, item.y);
            if (!canReach) {
                console.log('[AIHuman]', human.id, '🚫 目标不可达:', item.type, item.id, 
                    '(无已探索路径)');
            }
            return canReach;
        });
        
        if (reachableTargets.length === 0) {
            console.log('[AIHuman]', human.id, '⚠️ 所有', interactables.length, '个目标均不可达');
            return null;
        }
        
        console.log('[AIHuman]', human.id, '路径过滤:', interactables.length, '→', reachableTargets.length, '个可达目标');

        // 1. 找到最高优先级（数值最小）
        var highestPriority = Infinity;
        reachableTargets.forEach(function(item) {
            if (item.priority < highestPriority) {
                highestPriority = item.priority;
            }
        });

        // 2. 筛选出所有最高优先级的目标
        var topPriorityTargets = reachableTargets.filter(function(item) {
            return item.priority === highestPriority;
        });

        // 3. 从最高优先级目标中随机选择一个
        var randomIndex = Math.floor(Math.random() * topPriorityTargets.length);
        var selected = topPriorityTargets[randomIndex];
        
        console.log('[AIHuman]', human.id, '目标选择: 共', topPriorityTargets.length, 
            '个优先级', highestPriority, '目标, 随机选择:', selected.type, selected.id);

        return selected;
    }

    // ========================================
    // 辅助函数：尝试互动
    // ========================================
    function tryInteract(human, target) {
        switch (target.type) {
            case 'signalTransmitter':
                return tryInteractSignal(human, target);
            case 'key':
                return tryInteractKey(human, target);
            case 'chest':
                return tryInteractChest(human, target);
            case 'normalDoor':
                return tryInteractNormalDoor(human, target);
            case 'keyDoor':
                return tryInteractKeyDoor(human, target);
            case 'coinDoor':
                return tryInteractCoinDoor(human, target);
            case 'explore':
                // 探索类型：到达目标位置即为成功
                return { success: true };
            default:
                return { success: false, failed: true, reason: 'unknown_type' };
        }
    }

    function tryInteractNormalDoor(human, target) {
        var door = target.object;
        // 门已解锁或已打开
        if (!door.isLocked || door.state === CONFIG.DoorState.OPEN) {
            return { success: true };
        }
        // 门正在被解锁（有人在解锁区域）
        if (door.unlockers && door.unlockers.length > 0) {
            return { inProgress: true };
        }
        // 等待 Objects 模块自动检测并开始解锁
        return { inProgress: true };
    }

    function tryInteractSignal(human, target) {
        var signal = target.object;
        // 检查信号发射器是否已激活（state === 'active'）
        if (signal.state === 'active') {
            console.log('[AIHuman]', human.id, '✓ 信号发射器已激活:', signal.id);
            return { success: true };
        }
        // 信号发射器由 Loot 模块处理（站在附近自动激活）
        // 检查是否正在激活
        if (signal.state === 'activating') {
            return { inProgress: true };
        }
        // 还没开始激活，等待
        return { inProgress: true };
    }

    /**
     * 尝试拾取钥匙
     * 钥匙由 Loot 模块自动处理（站在附近自动拾取）
     */
    function tryInteractKey(human, target) {
        var key = target.object;
        
        // 检查钥匙是否已被收集
        if (key.collected) {
            console.log('[AIHuman]', human.id, '🔑 钥匙已被收集:', key.id);
            return { success: true };
        }
        
        // 钥匙由 Loot 模块自动拾取（checkKeyCollection）
        // AI只需要站在钥匙附近即可
        // 检查AI是否足够接近钥匙
        var dx = Math.abs(human.x - key.x);
        var dy = Math.abs(human.y - key.y);
        
        if (dx < 1.5 && dy < 1.5) {
            // 已经很近了，等待自动拾取
            console.log('[AIHuman]', human.id, '🔑 等待自动拾取钥匙:', key.id);
            return { inProgress: true };
        }
        
        // 还没到达，继续接近
        return { inProgress: true };
    }

    function tryInteractChest(human, target) {
        var chest = target.object;
        if (chest.isEmpty) {
            return { success: true };
        }
        // 宝箱由 Loot 模块处理（站在附近自动搜索）
        if (chest.isBeingSearched) {
            return { inProgress: true };
        }
        return { inProgress: true };
    }

    function tryInteractKeyDoor(human, target) {
        var door = target.object;
        if (door.isUnlocked || door.state === CONFIG.DoorState.OPEN) {
            return { success: true };
        }
        
        // 检查是否有对应钥匙（注意：门使用 keyType，不是 keyColor）
        var keyColor = door.keyType || door.keyColor || 'red';
        var hasKey = checkHasKey(keyColor);
        
        if (!hasKey) {
            return { 
                failed: true, 
                reason: 'need_key',
                condition: { type: 'key', color: keyColor }
            };
        }
        
        // 有钥匙，检查门是否正在解锁
        if (door.unlockers && door.unlockers.length > 0) {
            return { inProgress: true };
        }
        
        // 等待 Objects 模块自动检测并开始解锁
        return { inProgress: true };
    }

    function tryInteractCoinDoor(human, target) {
        var door = target.object;
        if (door.isUnlocked || door.state === CONFIG.DoorState.OPEN) {
            return { success: true };
        }
        
        // 检查金币是否足够
        var requiredCoins = door.coinRequired || door.coinCost || 5;
        var currentCoins = 0;
        if (typeof Loot !== 'undefined') {
            currentCoins = Loot.getCoins ? Loot.getCoins() : (Loot.playerCoins || 0);
        }
        
        if (currentCoins < requiredCoins) {
            return { 
                failed: true, 
                reason: 'need_coins',
                condition: { type: 'coin', amount: requiredCoins }
            };
        }
        
        // 金币足够，检查门是否正在解锁
        if (door.unlockers && door.unlockers.length > 0) {
            return { inProgress: true };
        }
        
        // 等待 Objects 模块自动检测并开始解锁
        return { inProgress: true };
    }

    // ========================================
    // 记忆系统
    // ========================================
    function addToMemory(human, target, condition) {
        var memory = human.aiData.memory;
        
        // 检查是否已在记忆中
        if (isInMemory(human, target.id)) return;
        
        memory.failedInteractions.push({
            id: target.id,
            type: target.type,
            x: target.x,
            y: target.y,
            floor: getFloorFromY(target.y),
            condition: condition
        });
        
        console.log('[AIHuman]', human.id, '添加到记忆:', target.id, '条件:', JSON.stringify(condition));
    }

    function removeFromMemory(human, targetId) {
        var memory = human.aiData.memory;
        memory.failedInteractions = memory.failedInteractions.filter(function(m) {
            return m.id !== targetId;
        });
    }

    function isInMemory(human, targetId) {
        return human.aiData.memory.failedInteractions.some(function(m) {
            return m.id === targetId;
        });
    }

    function isCompleted(human, targetId) {
        return human.aiData.memory.completedObjects.indexOf(targetId) !== -1;
    }

    // ========================================
    // 检查撤离是否需要先拿钥匙
    // ========================================
    /**
     * 检查AI是否需要先拿钥匙才能撤离
     * 如果记忆中有需要钥匙的门，且场景中有对应钥匙，返回钥匙目标
     * @param {Object} human - AI实体
     * @returns {Object|null} - 钥匙目标对象，或null
     */
    function checkIfNeedKeyForEvacuation(human) {
        var memory = human.aiData.memory;
        
        // 检查记忆中是否有需要钥匙的门
        var neededKeyColors = [];
        for (var i = 0; i < memory.failedInteractions.length; i++) {
            var item = memory.failedInteractions[i];
            if (item.condition && item.condition.type === 'key') {
                var keyColor = item.condition.color;
                // 检查是否已经有这个钥匙
                if (!checkHasKey(keyColor)) {
                    neededKeyColors.push(keyColor);
                }
            }
        }
        
        if (neededKeyColors.length === 0) {
            return null;  // 不需要钥匙，或已有钥匙
        }
        
        console.log('[AIHuman]', human.id, '检测到需要钥匙:', neededKeyColors.join(', '));
        
        // 在场景中寻找对应的钥匙
        if (typeof Loot !== 'undefined' && Loot.keys) {
            var humanFloor = getFloorFromY(human.y);
            var bestKey = null;
            var bestDistance = Infinity;
            
            for (var j = 0; j < Loot.keys.length; j++) {
                var key = Loot.keys[j];
                
                // 跳过已收集的钥匙
                if (key.collected) continue;
                
                // 检查是否是需要的钥匙类型
                if (neededKeyColors.indexOf(key.type) === -1) continue;
                
                // 钥匙是关键物品，不检查迷雾（始终可见）
                
                // 计算距离（优先选择同楼层的钥匙）
                var keyFloor = getFloorFromY(key.y);
                var floorDiff = Math.abs(keyFloor - humanFloor);
                var dx = Math.abs(key.x - human.x);
                var distance = floorDiff * 100 + dx;  // 楼层差距权重更高
                
                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestKey = key;
                }
            }
            
            if (bestKey) {
                console.log('[AIHuman]', human.id, '🔑 找到需要的钥匙:', bestKey.id, bestKey.type, 
                    '位置:', bestKey.x.toFixed(1), bestKey.y.toFixed(1));
                return {
                    type: 'key',
                    id: bestKey.id,
                    x: bestKey.x,
                    y: bestKey.y,
                    object: bestKey,
                    keyType: bestKey.type,
                    priority: PRIORITY.key
                };
            } else {
                console.log('[AIHuman]', human.id, '⚠️ 找不到可用的钥匙');
            }
        }
        
        return null;
    }

    function checkMemoryConditions(human) {
        var memory = human.aiData.memory;
        
        if (memory.failedInteractions.length === 0) return null;
        
        for (var i = 0; i < memory.failedInteractions.length; i++) {
            var item = memory.failedInteractions[i];
            var satisfied = false;
            var currentValue = null;
            var requiredValue = null;
            
            if (item.condition && item.condition.type === 'key') {
                satisfied = checkHasKey(item.condition.color);
                currentValue = satisfied ? '有' : '无';
                requiredValue = item.condition.color + '钥匙';
            } else if (item.condition && item.condition.type === 'coin') {
                var currentCoins = 0;
                if (typeof Loot !== 'undefined') {
                    currentCoins = Loot.getCoins ? Loot.getCoins() : (Loot.playerCoins || 0);
                }
                satisfied = currentCoins >= item.condition.amount;
                currentValue = currentCoins;
                requiredValue = item.condition.amount + '金币';
            }
            
            if (satisfied) {
                console.log('[AIHuman]', human.id, '🔔 记忆条件已满足!', item.id, 
                    '需要:', requiredValue, '当前:', currentValue);
                console.log('[AIHuman]', human.id, '→ 返回记忆位置:', item.x.toFixed(1), item.y.toFixed(1));
                return {
                    type: item.type,
                    id: item.id,
                    x: item.x,
                    y: item.y,
                    object: findObjectById(item.id, item.type),
                    priority: 0  // 最高优先级
                };
            }
        }
        
        return null;
    }

    // ========================================
    // 辅助函数
    // ========================================
    /**
     * 获取实体所在楼层
     * @param {Object} entity - 实体对象（需要有 y 和 height 属性）
     * @returns {number} 楼层编号（从0开始）
     */
    function getEntityFloor(entity) {
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        // 使用实体脚底位置判断楼层
        return Math.floor(entity.y / floorHeight);
    }

    /**
     * 查找最近的敌人
     * 条件：
     * 1. 距离在射击范围内（=视野范围）
     * 2. 有视线（墙壁/地板不阻挡，门不阻挡）
     * 3. 必须在相同楼层
     */
    function findNearestEnemy(human) {
        var nearest = null;
        var nearestDist = CONFIG_AI.visionRange;
        var humanCenterY = human.y + human.height * 0.5;
        var humanFloor = getEntityFloor(human);

        // 检查怪物玩家
        if (Entities.monsterPlayer && Entities.monsterPlayer.state === CONFIG.EntityState.ALIVE) {
            var monster = Entities.monsterPlayer;
            var monsterFloor = getEntityFloor(monster);
            
            // 条件3：必须在相同楼层
            if (monsterFloor === humanFloor) {
                var dist = Utils.distance(human.x, human.y, monster.x, monster.y);
                // 条件1：在射击范围内
                if (dist < nearestDist) {
                    var monsterCenterY = monster.y + monster.height * 0.5;
                    // 条件2：有视线（hasLineOfSight 不检查门，只检查墙/地板）
                    if (Physics.hasLineOfSight(human.x, humanCenterY, monster.x, monsterCenterY)) {
                        nearestDist = dist;
                        nearest = { entity: monster, distance: dist };
                    }
                }
            }
        }

        // 检查杂兵
        if (Entities.minions) {
            Entities.minions.forEach(function(minion) {
                if (minion.state === CONFIG.EntityState.ALIVE) {
                    var minionFloor = getEntityFloor(minion);
                    
                    // 条件3：必须在相同楼层
                    if (minionFloor === humanFloor) {
                        var dist = Utils.distance(human.x, human.y, minion.x, minion.y);
                        // 条件1：在射击范围内
                        if (dist < nearestDist) {
                            var minionCenterY = minion.y + minion.height * 0.5;
                            // 条件2：有视线
                            if (Physics.hasLineOfSight(human.x, humanCenterY, minion.x, minionCenterY)) {
                                nearestDist = dist;
                                nearest = { entity: minion, distance: dist };
                            }
                        }
                    }
                }
            });
        }

        return nearest;
    }

    // ========================================
    // 查找梯子对应的信号发射器
    // ========================================
    /**
     * 根据梯子的 lockedBy 属性找到对应的信号发射器
     * @param {Object} ladder - 被锁定的梯子
     * @returns {Object|null} - 信号发射器对象，包含 id, x, y, type
     */
    function findSignalTransmitterForLadder(ladder) {
        if (!ladder || !ladder.lockedBy) {
            return null;
        }
        
        var signalId = ladder.lockedBy;
        
        // 从 Loot 系统查找信号发射器
        if (typeof Loot !== 'undefined' && Loot.signalTransmitters) {
            for (var i = 0; i < Loot.signalTransmitters.length; i++) {
                var signal = Loot.signalTransmitters[i];
                if (signal.id === signalId) {
                    // 检查信号发射器是否已激活
                    if (signal.state === 'active') {
                        console.log('[AIHuman] 信号发射器已激活:', signalId);
                        return null;  // 已激活，不需要去解锁
                    }
                    // 返回信号发射器作为目标
                    return {
                        id: signal.id,
                        type: 'signalTransmitter',
                        x: signal.x,
                        y: signal.y,
                        object: signal  // 保留原始对象引用
                    };
                }
            }
        }
        
        console.log('[AIHuman] 未找到信号发射器:', signalId);
        return null;
    }

    function findNearestLadder(human, goingUp, targetFloor) {
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) return null;

        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var humanFloor = Math.floor(human.y / floorHeight);
        
        // 如果没有提供目标楼层，使用默认逻辑
        if (targetFloor === undefined || targetFloor === null) {
            targetFloor = goingUp ? humanFloor + 1 : humanFloor - 1;
        }
        
        var best = null;
        var bestDist = 999;

        ladders.forEach(function(ladder) {
            var ladderBottomFloor = Math.floor(ladder.y / floorHeight);
            var ladderTopFloor = Math.floor((ladder.y + ladder.height) / floorHeight);

            if (goingUp) {
                // 向上爬：梯子底部必须在当前楼层，顶部必须高于当前楼层（朝正确方向移动）
                if (ladderBottomFloor !== humanFloor) return;   // 入口不在当前楼层
                if (ladderTopFloor <= humanFloor) return;       // 顶部没有更高（无法向上）
                if (ladder.oneWay === 'down') return;           // 单向向下的梯子
            } else {
                // 向下爬：梯子顶部必须在当前楼层，底部必须低于当前楼层（朝正确方向移动）
                if (ladderTopFloor !== humanFloor) return;      // 入口不在当前楼层
                if (ladderBottomFloor >= humanFloor) return;    // 底部没有更低（无法向下）
                if (ladder.oneWay === 'up') return;             // 单向向上的梯子
            }

            // ladder.x 已经是梯子中心的 X 坐标
            var ladderCenterX = ladder.x;
            var dist = Math.abs(ladderCenterX - human.x);
            
            if (dist < bestDist) {
                bestDist = dist;
                best = ladder;
            }
        });

        // 调试日志
        if (best) {
            var bestBottom = Math.floor(best.y / floorHeight);
            var bestTop = Math.floor((best.y + best.height) / floorHeight);
            console.log('[AIHuman] 找到梯子: 底部F' + (bestBottom + 1) + ' 顶部F' + (bestTop + 1) + 
                ' (AI在F' + (humanFloor + 1) + ', 目标F' + (targetFloor + 1) + ')');
        }

        return best;
    }

    function getFloorFromY(y) {
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        return Math.floor(y / floorHeight);
    }

    /**
     * 检测两点之间是否有墙壁（用于人类AI）
     * @param {number} x1 - 起点X
     * @param {number} x2 - 终点X
     * @param {number} floor - 楼层
     * @returns {Object|null} 墙壁对象
     */
    function findWallBetweenPoints(x1, x2, floor) {
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var walls = Physics.getStaticColliders().filter(function(c) {
            return c.type === 'wall';
        });
        
        var minX = Math.min(x1, x2);
        var maxX = Math.max(x1, x2);
        var floorY = floor * floorHeight;
        
        for (var i = 0; i < walls.length; i++) {
            var wall = walls[i];
            // 检查是否是垂直墙（宽度小于1米）且在两点之间
            if (wall.width < 1.0 && 
                wall.x > minX && wall.x < maxX &&
                wall.y >= floorY - 0.5 && wall.y + wall.height <= floorY + floorHeight + 0.5) {
                return wall;
            }
        }
        return null;
    }

    /**
     * 为人类AI找到绕过墙壁的梯子
     * @param {Object} human - 人类
     * @param {Object} target - 目标
     * @param {Object} wall - 阻挡的墙
     * @returns {Object|null} { ladder, targetFloor }
     */
    function findLadderToBypassWallForHuman(human, target, wall) {
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) return null;
        
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var humanFloor = Math.floor(human.y / floorHeight);
        var wallX = wall.x;
        
        // 人类在墙的哪一侧？
        var humanSide = human.x < wallX ? 'left' : 'right';
        
        var bestLadder = null;
        var bestTargetFloor = null;
        var bestDist = Infinity;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var ladderBottomFloor = Math.floor(ladder.y / floorHeight);
            var ladderTopFloor = Math.floor((ladder.y + ladder.height) / floorHeight);
            
            // 梯子必须能从当前楼层使用
            var canGoUp = ladderBottomFloor === humanFloor && ladderTopFloor > humanFloor;
            var canGoDown = ladderTopFloor === humanFloor && ladderBottomFloor < humanFloor;
            
            // 检查单向限制
            if (canGoUp && ladder.oneWay === 'down') canGoUp = false;
            if (canGoDown && ladder.oneWay === 'up') canGoDown = false;
            
            if (!canGoUp && !canGoDown) continue;
            
            // 梯子必须在人类同一侧（不能穿过墙去够梯子）
            var ladderSide = ladder.x < wallX ? 'left' : 'right';
            if (ladderSide !== humanSide) continue;
            
            // 计算距离，优先选择最近的梯子
            var dist = Math.abs(ladder.x - human.x);
            if (dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
                // 优先向上绕路
                bestTargetFloor = canGoUp ? humanFloor + 1 : humanFloor - 1;
            }
        }
        
        if (bestLadder) {
            return { ladder: bestLadder, targetFloor: bestTargetFloor };
        }
        
        return null;
    }

    /**
     * 将目标添加到失败记忆
     * @param {Object} human - 人类
     * @param {Object} target - 目标
     * @param {string} reason - 失败原因
     */
    function addToFailedMemory(human, target, reason) {
        if (!human.aiData.memory.failedInteractions) {
            human.aiData.memory.failedInteractions = [];
        }
        
        // 检查是否已存在
        var exists = human.aiData.memory.failedInteractions.some(function(item) {
            return item.id === target.id;
        });
        
        if (!exists) {
            human.aiData.memory.failedInteractions.push({
                id: target.id,
                type: target.type,
                x: target.x,
                y: target.y,
                floor: getFloorFromY(target.y),
                condition: reason,
                timestamp: Date.now()
            });
            console.log('[AIHuman]', human.id, '记忆: 添加失败目标', target.id, '原因:', reason);
        }
    }

    function isInExploredRoom(x, y) {
        if (typeof FogOfWar === 'undefined' || !FogOfWar.isEnabled()) {
            return true;
        }
        return FogOfWar.isPositionExplored(x, y);
    }

    /**
     * 检查从AI位置到目标位置是否存在由已探索房间组成的路径
     * 使用BFS在已探索房间网格中搜索，支持同楼层和跨楼层路径
     * @param {number} humanX - AI的X坐标
     * @param {number} humanY - AI的Y坐标
     * @param {number} targetX - 目标的X坐标
     * @param {number} targetY - 目标的Y坐标
     * @returns {boolean} 是否存在可达路径
     */
    function hasExplorablePath(humanX, humanY, targetX, targetY) {
        // 如果迷雾系统未启用，始终可达
        if (typeof FogOfWar === 'undefined' || !FogOfWar.isEnabled()) {
            return true;
        }
        
        // 获取房间坐标
        var humanRoom = FogOfWar.getRoomFromPosition(humanX, humanY);
        var targetRoom = FogOfWar.getRoomFromPosition(targetX, targetY);
        
        // 无效房间
        if (!humanRoom || !targetRoom) {
            return false;
        }
        
        // 同一房间 = 直接可达
        if (humanRoom.row === targetRoom.row && humanRoom.col === targetRoom.col) {
            return true;
        }
        
        // BFS搜索已探索房间网格
        var visited = {};
        var queue = [{row: humanRoom.row, col: humanRoom.col}];
        var startKey = 'r' + humanRoom.row + 'c' + humanRoom.col;
        visited[startKey] = true;
        
        while (queue.length > 0) {
            var current = queue.shift();
            
            // 检查上下左右相邻房间
            var neighbors = [
                {row: current.row, col: current.col - 1},  // 左
                {row: current.row, col: current.col + 1},  // 右
                {row: current.row - 1, col: current.col},  // 下楼
                {row: current.row + 1, col: current.col}   // 上楼
            ];
            
            for (var i = 0; i < neighbors.length; i++) {
                var next = neighbors[i];
                
                // 跳过无效行列（负数）
                if (next.row < 0 || next.col < 0) continue;
                
                var nextKey = 'r' + next.row + 'c' + next.col;
                
                // 跳过已访问
                if (visited[nextKey]) continue;
                
                // 跳过未探索房间
                if (!FogOfWar.isRoomExplored(next.row, next.col)) continue;
                
                // 找到目标房间
                if (next.row === targetRoom.row && next.col === targetRoom.col) {
                    return true;
                }
                
                visited[nextKey] = true;
                queue.push(next);
            }
        }
        
        return false;  // 未找到路径
    }

    function isEvacuationOpen() {
        return typeof Objects !== 'undefined' && 
               Objects.evacuationZone && 
               Objects.evacuationZone.isActive;
    }

    // ========================================
    // 随机选择一个未探索房间
    // ========================================
    function findNearestUnexploredRoom(human) {
        if (typeof FogOfWar === 'undefined' || !FogOfWar.isEnabled()) {
            return null;
        }
        
        var mapConfig = CONFIG.Map_Level2;
        if (!mapConfig || !mapConfig.rooms) return null;
        
        var roomWidth = mapConfig.dimensions.roomWidth || 10;
        var floorHeight = mapConfig.dimensions.floorHeight || 3.5;
        var rows = mapConfig.dimensions.rows || 6;
        var cols = mapConfig.dimensions.cols || 4;
        
        // 收集所有未探索房间
        var unexploredRooms = [];
        
        for (var row = 0; row < rows; row++) {
            for (var col = 0; col < cols; col++) {
                // 跳过已探索的房间
                if (FogOfWar.isRoomExplored(row, col)) continue;
                
                // 跳过封闭的房间
                var roomState = mapConfig.rooms[row] && mapConfig.rooms[row][col];
                if (roomState === 'closed' || roomState === false) continue;
                
                // 计算房间中心位置
                var roomCenterX = col * roomWidth + roomWidth / 2;
                var roomCenterY = row * floorHeight + floorHeight / 2;
                
                unexploredRooms.push({
                    type: 'explore',
                    id: 'explore_r' + row + 'c' + col,
                    roomKey: 'r' + row + 'c' + col,
                    x: roomCenterX,
                    y: roomCenterY,
                    floor: row,
                    col: col,
                    object: null,
                    priority: 100  // 探索优先级最低
                });
            }
        }
        
        // 没有未探索房间
        if (unexploredRooms.length === 0) {
            return null;
        }
        
        // 随机选择一个
        var randomIndex = Math.floor(Math.random() * unexploredRooms.length);
        var selected = unexploredRooms[randomIndex];
        
        console.log('[AIHuman]', human.id, '🎲 随机选择探索目标:', selected.roomKey, 
            '(共', unexploredRooms.length, '个未探索房间)');
        
        return selected;
    }

    function checkHasKey(color) {
        if (typeof Loot === 'undefined') return false;
        // 使用 Loot.hasKey() 方法
        if (Loot.hasKey) {
            return Loot.hasKey(color);
        }
        // 备用：直接检查 playerKeys 对象
        return Loot.playerKeys && Loot.playerKeys[color] > 0;
    }

    function findObjectById(id, type) {
        if (type === 'keyDoor' || type === 'coinDoor') {
            if (Objects.doors) {
                for (var i = 0; i < Objects.doors.length; i++) {
                    if (Objects.doors[i].id === id) return Objects.doors[i];
                }
            }
        } else if (type === 'chest') {
            if (Loot.chests) {
                for (var i = 0; i < Loot.chests.length; i++) {
                    if (Loot.chests[i].id === id) return Loot.chests[i];
                }
            }
        } else if (type === 'signalTransmitter') {
            if (Loot.signalTransmitters) {
                for (var i = 0; i < Loot.signalTransmitters.length; i++) {
                    if (Loot.signalTransmitters[i].id === id) return Loot.signalTransmitters[i];
                }
            }
        }
        return null;
    }

    // ========================================
    // 批量更新
    // ========================================
    self.updateAll = function(dt) {
        if (CONFIG.Levels.currentLevel !== 2) return;

        Entities.humans.forEach(function(human) {
            if (human.isAI) {
                self.updateHumanAI(human, dt);
            }
        });
    };

    // ========================================
    // 注册门交互失败回调
    // ========================================
    function registerDoorFailedCallback() {
        if (typeof Objects !== 'undefined' && Objects.onInteractionFailed) {
            Objects.onInteractionFailed(function(door, entity, reason, condition) {
                // 只处理 AI 实体
                if (!entity.isAI || !entity.aiData) return;
                
                // 方案A：检查免疫期（2秒内忽略同一个门的信号）
                var IMMUNITY_DURATION = 2.0;  // 免疫期2秒
                if (entity.aiData.failedDoorCooldowns && entity.aiData.failedDoorCooldowns[door.id] > 0) {
                    // 在免疫期内，忽略此信号
                    console.log('[AIHuman]', entity.id, '🛡️ 免疫期内，忽略门信号:', door.id);
                    return;
                }
                
                console.log('[AIHuman]', entity.id, '📩 收到门交互失败信号:', door.id, reason, JSON.stringify(condition));
                
                // 设置免疫期
                if (!entity.aiData.failedDoorCooldowns) {
                    entity.aiData.failedDoorCooldowns = {};
                }
                entity.aiData.failedDoorCooldowns[door.id] = IMMUNITY_DURATION;
                
                // 记录到记忆系统
                var memoryEntry = {
                    id: door.id,
                    type: door.doorType === 'key' ? 'keyDoor' : 'coinDoor',
                    x: door.x,
                    y: door.y,
                    floor: getFloorFromY(door.y),
                    condition: condition
                };
                
                // 检查是否已经在记忆中
                var exists = entity.aiData.memory.failedInteractions.some(function(m) {
                    return m.id === door.id;
                });
                
                if (!exists) {
                    entity.aiData.memory.failedInteractions.push(memoryEntry);
                    console.log('[AIHuman]', entity.id, '💾 已记录到记忆:', memoryEntry.id, '条件:', JSON.stringify(condition));
                }
                
                // 清除当前目标，切换到观察状态
                entity.aiData.currentTarget = null;
                entity.aiData.state = STATE.OBSERVE;
                entity.aiData.observeCooldown = 0.5; // 短暂冷却后重新观察
                
                console.log('[AIHuman]', entity.id, '→ 状态切换为 OBSERVE，寻找新目标');
            });
            console.log('[AIHuman] ✓ 门交互失败回调注册成功');
        } else {
            console.warn('[AIHuman] ✗ Objects.onInteractionFailed 不存在，稍后重试...');
            // 延迟重试
            setTimeout(registerDoorFailedCallback, 100);
        }
    }
    
    // 尝试注册回调
    registerDoorFailedCallback();

    console.log('[AIHuman] ===== 探索型AI加载完成 =====');
    
    return self;
})();

console.log('[AIHuman] 模块已创建:', typeof AIHumanLevel2 !== 'undefined');
