/**
 * Level 2 专用 AI 系统
 * 怪物杂兵状态机
 * 
 * 状态：CHASE, ATTACK, CLIMB, BREAK_DOOR, BREAK_COVER
 */

console.log('[AI-Level2] ===== 文件开始加载 =====');

var AILevel2 = (function() {
    'use strict';
    
    var self = {};
    
    // ========================================
    // 常量定义
    // ========================================
    
    var STATE = {
        CHASE: 'chase',           // 追击
        ATTACK: 'attack',         // 攻击
        CLIMB: 'climb',           // 爬梯
        BREAK_DOOR: 'break_door', // 破门
        BREAK_COVER: 'break_cover' // 破掩体
    };
    
    var CLIMB_SUB_STATE = {
        MOVE_TO: 'move_to',       // 移动到梯子
        ON_LADDER: 'on_ladder',   // 在梯子上
        COOLDOWN: 'cooldown'      // 冷却中
    };
    
    // 配置参数
    var CONFIG_AI = {
        ladderCooldown: 1.5,      // 梯子冷却时间（秒）
        floorThreshold: 1.0,      // 换层判断阈值（米）
        ladderSearchRange: 15,    // 梯子搜索范围（米）
        ladderSnapDistance: 0.5,  // 到达梯子的判定距离
        climbSpeed: 0.83,         // 爬梯速度（米/秒）- 原速度的1/3
        // 追踪模式配置
        targetSearchInterval: 1.0, // 目标搜索间隔（秒）
        attackCooldown: 2.5,       // 攻击冷却时间（秒）
        doorDamage: 20,            // 门伤害
        // 梯子追击配置
        verticalGapThreshold: 1.0, // 同楼层垂直距离阈值（超过则认为目标在梯子上）
        // 攻击配置
        attackRange: 1.5           // 攻击范围（米）
    };
    
    // ========================================
    // 主更新函数
    // ========================================
    
    /**
     * 更新所有杂兵 AI（Level 2 专用）
     */
    self.updateAllMinions = function(dt) {
        if (CONFIG.Levels.currentLevel !== 2) return;
        
        var aliveCount = 0;
        Entities.minions.forEach(function(minion) {
            if (minion.state === CONFIG.EntityState.ALIVE) {
                aliveCount++;
                updateMinionAI(minion, dt);
            }
        });
        
        // 每3秒输出一次总览
        if (!self._debugTimer) self._debugTimer = 0;
        self._debugTimer += dt;
        if (self._debugTimer >= 3.0) {
            console.log('[AI-L2] === 杂兵AI总览 === 存活:', aliveCount, '总数:', Entities.minions.length);
            self._debugTimer = 0;
        }
    };
    
    /**
     * 更新所有怪物玩家 AI（Level 2 专用）
     * 复用杂兵AI逻辑，但只处理AI控制的怪物玩家
     */
    self.updateAllMonsterPlayers = function(dt) {
        if (CONFIG.Levels.currentLevel !== 2) return;
        
        Entities.monsterPlayers.forEach(function(monster) {
            // 只处理AI控制的怪物玩家（玩家控制的由Input系统处理）
            if (monster.state === CONFIG.EntityState.ALIVE && monster.isAI) {
                updateMonsterPlayerAI(monster, dt);
            }
        });
    };
    
    /**
     * 更新怪物玩家 AI（复用杂兵AI逻辑）
     */
    function updateMonsterPlayerAI(monster, dt) {
        // 初始化 AI 状态（如果未初始化）
        if (!monster.aiState2) {
            console.log('[AI-L2] 初始化怪物玩家AI:', monster.id);
            initMinionAI(monster);  // 复用杂兵AI初始化
        }
        
        // 更新冷却计时器
        updateCooldowns(monster, dt);
        
        // 根据当前状态执行逻辑（复用杂兵AI状态机）
        switch (monster.aiState2.state) {
            case STATE.CHASE:
                updateChaseState(monster, dt);
                break;
            case STATE.ATTACK:
                updateAttackState(monster, dt);
                break;
            case STATE.CLIMB:
                updateClimbState(monster, dt);
                break;
            case STATE.CLIMB_ON_LADDER:
                updateClimbOnLadderState(monster, dt);
                break;
            case STATE.BREAK_DOOR:
                updateBreakDoorState(monster, dt);
                break;
            case STATE.BREAK_COVER:
                updateBreakCoverState(monster, dt);
                break;
        }
    }
    
    /**
     * 更新单个杂兵 AI
     */
    function updateMinionAI(minion, dt) {
        // 初始化 AI 状态（如果未初始化）
        if (!minion.aiState2) {
            console.log('[AI-L2] 初始化杂兵AI:', minion.id);
            initMinionAI(minion);
        }
        
        // 更新冷却计时器
        updateCooldowns(minion, dt);
        
        // 根据当前状态执行逻辑
        switch (minion.aiState2.state) {
            case STATE.CHASE:
                updateChaseState(minion, dt);
                break;
            case STATE.ATTACK:
                updateAttackState(minion, dt);
                break;
            case STATE.CLIMB:
                updateClimbState(minion, dt);
                break;
            case STATE.BREAK_DOOR:
                updateBreakDoorState(minion, dt);
                break;
            case STATE.BREAK_COVER:
                updateBreakCoverState(minion, dt);
                break;
            default:
                // 默认进入追击状态
                changeState(minion, STATE.CHASE);
        }
    }
    
    /**
     * 初始化杂兵 AI 状态
     */
    function initMinionAI(minion) {
        minion.aiState2 = {
            state: STATE.CHASE,
            climbSubState: null,
            targetLadder: null,
            climbDirection: 0,  // 1=上, -1=下
            // 【纠错机制】卡住检测
            lastX: minion.x,
            lastY: minion.y,
            stuckTimer: 0,           // 卡住计时器
            stuckCount: 0,           // 连续卡住次数
            wallBlockedTime: 0,      // 被墙阻挡的时间
            ladderCooldown: 0,
            targetDoor: null,
            targetCover: null,
            // 追踪模式
            targetSearchTimer: 0,     // 目标搜索计时器
            cachedTarget: null,       // 缓存的目标
            attackCooldown: 0,        // 攻击冷却计时器
            // 路径规划
            pathPlan: null,           // 当前路径计划 { type: 'move'|'climb'|'break_door', target: ... }
            targetRoom: null          // 目标房间 { floor, col }
        };
    }
    
    /**
     * 更新冷却计时器
     */
    function updateCooldowns(minion, dt) {
        if (minion.aiState2.ladderCooldown > 0) {
            minion.aiState2.ladderCooldown -= dt;
        }
        
        // 目标搜索计时器
        if (minion.aiState2.targetSearchTimer > 0) {
            minion.aiState2.targetSearchTimer -= dt;
        }
        
        // 攻击冷却计时器
        if (minion.aiState2.attackCooldown > 0) {
            minion.aiState2.attackCooldown -= dt;
        }
        
        // 同步到旧的冷却变量（兼容性）
        minion.ladderExitCooldown = minion.aiState2.ladderCooldown;
    }
    
    /**
     * 切换状态
     */
    function changeState(minion, newState, data) {
        var oldState = minion.aiState2.state;
        minion.aiState2.state = newState;
        
        // 同步到旧的 aiState（兼容 weapons.js）
        if (newState === STATE.ATTACK) {
            minion.aiState = 'attack';
        } else if (newState === STATE.CHASE) {
            minion.aiState = 'chase';
        } else {
            minion.aiState = 'chase';  // 其他状态映射为 chase
        }
        
        // 状态进入时的初始化
        switch (newState) {
            case STATE.CLIMB:
                minion.aiState2.climbSubState = CLIMB_SUB_STATE.MOVE_TO;
                minion.aiState2.targetLadder = data ? data.ladder : null;
                minion.aiState2.climbDirection = data ? data.direction : 1;
                break;
            case STATE.BREAK_DOOR:
                minion.aiState2.targetDoor = data ? data.door : null;
                break;
            case STATE.BREAK_COVER:
                minion.aiState2.targetCover = data ? data.cover : null;
                break;
        }
        
        // console.log('[AI-L2] 状态切换:', minion.id, oldState, '->', newState);
    }
    
    // ========================================
    // 【特殊事件】撤离冲刺模式
    // 当撤离倒计时激活时，怪物直接向右冲刺寻找玩家
    // ========================================
    
    function updateEvacuationRushMode(minion, dt, floorHeight) {
        // 目标方向：撤离区在右侧 (X ≈ 35-40)
        var targetX = 40;  // 撤离区X坐标
        var rushSpeed = minion.speed * 1.2;  // 冲刺速度加成
        var attackRange = minion.melee ? minion.melee.range : CONFIG_AI.attackRange;
        
        // 更新攻击冷却
        if (minion.aiState2.attackCooldown > 0) {
            minion.aiState2.attackCooldown -= dt;
        }
        
        // 1. 检测附近是否有人类可以攻击（使用更大的检测范围）
        var target = Entities.findNearestHuman(minion.x, minion.y, attackRange * 2, false);
        if (target) {
            var distToTarget = Utils.distance(minion.x, minion.y, target.x, target.y);
            
            if (distToTarget <= attackRange) {
                // 在攻击范围内，直接攻击！
                minion.velocityX = 0;  // 停下来攻击
                minion.facingDirection = target.x > minion.x ? 1 : -1;
                
                if (minion.aiState2.attackCooldown <= 0) {
                    // 执行攻击
                    console.log('[AI-L2] 🗡️ 撤离冲刺攻击:', minion.id, '->', target.id);
                    
                    if (typeof Weapons !== 'undefined' && Weapons.meleeAttack) {
                        Weapons.meleeAttack(minion, target);
                    }
                    
                    // 攻击动画
                    minion.isAttacking = true;
                    minion.attackAnimTimer = 0.3;
                    
                    // 重置冷却
                    minion.aiState2.attackCooldown = CONFIG_AI.attackCooldown;
                }
                return;  // 攻击中，不移动
            } else {
                // 目标在检测范围内但不在攻击范围，向目标移动
                var dx = target.x - minion.x;
                minion.velocityX = (dx > 0 ? 1 : -1) * rushSpeed;
                minion.facingDirection = dx > 0 ? 1 : -1;
                return;
            }
        }
        
        // 2. 检测前方是否有门/掩体阻挡
        var blockage = detectBlockage(minion, 1, floorHeight);  // 向右检测
        
        if (blockage) {
            if (blockage.type === 'door') {
                // 前方有门，攻击门
                changeState(minion, STATE.BREAK_DOOR, { door: blockage.object });
                return;
            } else if (blockage.type === 'cover') {
                // 前方有掩体，攻击掩体
                changeState(minion, STATE.BREAK_COVER, { cover: blockage.object });
                return;
            }
        }
        
        // 3. 检测是否需要爬梯子（目标在不同楼层）
        var nearestHuman = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
        if (nearestHuman) {
            var minionFloor = Math.floor(minion.y / floorHeight);
            var targetFloor = Math.floor(nearestHuman.y / floorHeight);
            
            if (minionFloor !== targetFloor) {
                // 目标在不同楼层，寻找梯子
                var goingUp = targetFloor > minionFloor;
                var ladder = findNearestUsableLadder(minion, goingUp, floorHeight);
                
                if (ladder) {
                    var ladderDist = Math.abs(ladder.x - minion.x);
                    if (ladderDist < 2) {
                        // 靠近梯子，开始爬
                        changeState(minion, STATE.CLIMB, { 
                            ladder: ladder, 
                            direction: goingUp ? 1 : -1 
                        });
                        return;
                    } else {
                        // 向梯子移动（优先于向右冲刺）
                        var ladderDir = ladder.x > minion.x ? 1 : -1;
                        minion.velocityX = ladderDir * rushSpeed;
                        minion.facingDirection = ladderDir;
                        return;
                    }
                }
            }
        }
        
        // 4. 默认行为：向右冲刺
        if (minion.x < targetX) {
            minion.velocityX = rushSpeed;
            minion.facingDirection = 1;
        } else {
            // 已经到达右侧，寻找最近的人类
            if (nearestHuman) {
                var dx = nearestHuman.x - minion.x;
                minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
                minion.facingDirection = dx > 0 ? 1 : -1;
            } else {
                // 没有目标，停止
                minion.velocityX = 0;
            }
        }
        
        // 调试日志（每2秒一次）
        if (!minion.aiState2.rushDebugTimer) minion.aiState2.rushDebugTimer = 0;
        minion.aiState2.rushDebugTimer += dt;
        if (minion.aiState2.rushDebugTimer >= 2.0) {
            minion.aiState2.rushDebugTimer = 0;
            console.log('[AI-L2] 🚀 撤离冲刺:', minion.id, 
                'X=' + minion.x.toFixed(1), 
                '速度=' + minion.velocityX.toFixed(1),
                '阻挡=' + (blockage ? blockage.type : '无'));
        }
    }
    
    // ========================================
    // CHASE 状态（追击）
    // ========================================
    
    function updateChaseState(minion, dt) {
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var roomWidth = CONFIG.Map_Level2.dimensions.roomWidth || 10;
        
        // ========================================
        // 【高优先级】撤离冲刺模式
        // 当撤离倒计时激活时，怪物直接向右冲刺
        // ========================================
        var isEvacuationActive = typeof Effects !== 'undefined' && 
                                  Effects.evacuationCountdown && 
                                  Effects.evacuationCountdown.active;
        
        if (isEvacuationActive) {
            // 撤离冲刺模式 - 直接向右移动
            return updateEvacuationRushMode(minion, dt, floorHeight);
        }
        
        
        // ========================================
        // 【纠错机制】卡住检测
        // ========================================
        var moveThreshold = 0.1;  // 移动阈值（米）
        var stuckTimeThreshold = 1.5;  // 卡住时间阈值（秒）
        var maxStuckCount = 3;  // 最大连续卡住次数
        
        // 检测是否移动
        var movedX = Math.abs(minion.x - minion.aiState2.lastX);
        var movedY = Math.abs(minion.y - minion.aiState2.lastY);
        
        if (movedX < moveThreshold && movedY < moveThreshold && 
            minion.velocityX !== 0) {  // 有移动意图但没移动
            minion.aiState2.stuckTimer += dt;
        } else {
            // 在移动，重置卡住计时器
            minion.aiState2.stuckTimer = 0;
            minion.aiState2.wallBlockedTime = 0;
        }
        
        // 更新位置记录
        minion.aiState2.lastX = minion.x;
        minion.aiState2.lastY = minion.y;
        
        // 检测是否卡住
        if (minion.aiState2.stuckTimer >= stuckTimeThreshold) {
            minion.aiState2.stuckCount++;
            minion.aiState2.stuckTimer = 0;
            console.log('[AI-L2]', minion.id, '⚠️ 检测到卡住! 连续次数:', minion.aiState2.stuckCount);
            
            // 【方案C改进】在触发卡死切换状态前，先检查是否在梯子上
            if (LadderSystem.isOnLadder(minion)) {
                // 在梯子上卡住，随机选择向上或向下离开梯子
                // 只在首次检测到梯子上卡住时决定方向，之后保持该方向直到离开
                if (!minion.aiState2.ladderEscapeDirection) {
                    minion.aiState2.ladderEscapeDirection = Math.random() < 0.5 ? 'up' : 'down';
                    console.log('[AI-L2]', minion.id, '🪜 在梯子上卡住，随机选择方向:', minion.aiState2.ladderEscapeDirection);
                }
                
                var goingUp = minion.aiState2.ladderEscapeDirection === 'up';
                var climbResult = LadderSystem.aiClimb(minion, goingUp, dt);
                
                if (climbResult === 'reached_top' || climbResult === 'reached_bottom') {
                    console.log('[AI-L2]', minion.id, '✅ 成功离开梯子:', climbResult, '开始新一轮观察');
                    // 重置所有卡住相关状态
                    minion.aiState2.stuckCount = 0;
                    minion.aiState2.stuckTimer = 0;
                    minion.aiState2.ladderEscapeDirection = null;
                    // 清除路径规划，重新观察
                    minion.aiState2.pathPlan = null;
                    minion.aiState2.cachedTarget = null;
                    minion.aiState2.targetSearchTimer = 0;
                } else if (climbResult === 'blocked') {
                    // 如果被阻挡，尝试反方向
                    console.log('[AI-L2]', minion.id, '⚠️ 攀爬方向被阻挡，尝试反方向');
                    minion.aiState2.ladderEscapeDirection = goingUp ? 'down' : 'up';
                }
                return;  // 不执行后续的状态切换
            }
            
            // 强制重新规划路径
            minion.aiState2.pathPlan = null;
            minion.aiState2.cachedTarget = null;
            minion.aiState2.targetSearchTimer = 0;  // 立即重新搜索目标
            
            // ========================================
            // 修复：只有当目标在不同楼层时才强制找梯子
            // 如果在同一楼层，可能只是被其他怪物阻挡，继续尝试移动
            // ========================================
            if (minion.aiState2.stuckCount >= maxStuckCount) {
                var stuckTarget = minion.aiState2.cachedTarget;
                var minionFloorCheck = Math.floor(minion.y / floorHeight);
                var targetFloorCheck = stuckTarget ? Math.floor(stuckTarget.y / floorHeight) : minionFloor;
                
                if (minionFloorCheck !== targetFloorCheck) {
                    // 目标在不同楼层，强制找梯子
                    console.log('[AI-L2]', minion.id, '🔄 连续卡住', maxStuckCount, '次，目标在不同楼层，强制寻找梯子');
                    var anyLadder = findAnyUsableLadder(minion, floorHeight);
                    if (anyLadder) {
                        minion.aiState2.stuckCount = 0;
                        changeState(minion, STATE.CLIMB, {
                            ladder: anyLadder.ladder,
                            direction: anyLadder.direction
                        });
                        return;
                    }
                } else {
                    // 目标在同一楼层，可能被其他怪物阻挡
                    // 尝试随机偏移一点位置，避免拥挤
                    console.log('[AI-L2]', minion.id, '🔄 连续卡住', maxStuckCount, '次，但目标在同楼层，尝试绕行');
                    minion.aiState2.stuckCount = 0;  // 重置计数，继续尝试
                    
                    // 随机向上或向下微调Y位置（尝试绕开拥挤）
                    // 注意：这只是一个临时措施，实际上应该改进碰撞处理
                }
            }
        }
        
        // 调试：每帧输出状态（限制频率）
        if (!minion.aiState2.debugTimer) minion.aiState2.debugTimer = 0;
        minion.aiState2.debugTimer += dt;
        if (minion.aiState2.debugTimer >= 1.0) {
            console.log('[AI-L2] CHASE状态:', minion.id, 
                '位置:', minion.x.toFixed(1), minion.y.toFixed(1),
                '速度:', minion.velocityX ? minion.velocityX.toFixed(1) : 0,
                '路径:', minion.aiState2.pathPlan ? minion.aiState2.pathPlan.action : 'null',
                '卡住:', minion.aiState2.stuckTimer.toFixed(1) + 's');
            minion.aiState2.debugTimer = 0;
        }
        
        // 1. 目标搜索（每1秒执行一次路径规划）
        var target = minion.aiState2.cachedTarget;
        
        // ========================================
        // 修复：如果正在执行爬梯子计划，不要频繁重新规划
        // 只有在目标死亡或到达目标楼层后才重新规划
        // ========================================
        var currentPlan = minion.aiState2.pathPlan;
        var isExecutingClimbPlan = currentPlan && currentPlan.action === 'climb' && currentPlan.ladder;
        
        if (minion.aiState2.targetSearchTimer <= 0) {
            // 重新搜索目标（禁用视线检测，怪物是"全知"的）
            target = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
            minion.aiState2.cachedTarget = target;
            minion.aiState2.targetSearchTimer = CONFIG_AI.targetSearchInterval;
            
            if (target) {
                var minionFloor = Math.floor(minion.y / floorHeight);
                var targetFloor = Math.floor(target.y / floorHeight);
                
                // 只在以下情况重新规划路径：
                // 1. 没有当前计划
                // 2. 当前计划是 'move' 且目标可能改变了
                // 3. 已到达目标楼层
                // 4. 卡住时间超过阈值
                var shouldReplan = !currentPlan || 
                    currentPlan.action === 'move' ||
                    currentPlan.action === 'wall_blocked' ||
                    minionFloor === targetFloor ||
                    minion.aiState2.stuckTimer >= 1.0;
                
                if (shouldReplan) {
                    console.log('[AI-L2]', minion.id, '===== 开始搜索目标 =====');
                    console.log('[AI-L2]', minion.id, '找到目标:', target.id, '位置:', target.x.toFixed(1), target.y.toFixed(1));
                    minion.aiState2.pathPlan = calculatePath(minion, target, floorHeight, roomWidth);
                    console.log('[AI-L2]', minion.id, '路径计划:', JSON.stringify(minion.aiState2.pathPlan));
                } else if (isExecutingClimbPlan) {
                    // 正在执行爬梯子计划，只更新目标缓存，不改变路径
                    console.log('[AI-L2]', minion.id, '📍 保持爬梯子计划，目标:', target.id);
                }
            } else {
                console.log('[AI-L2]', minion.id, '没有找到目标!');
            }
        }
        
        // 验证缓存目标是否仍然有效
        if (target && target.state !== CONFIG.EntityState.ALIVE) {
            target = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
            minion.aiState2.cachedTarget = target;
            if (target) {
                minion.aiState2.pathPlan = calculatePath(minion, target, floorHeight, roomWidth);
            }
        }
        
        if (!target) {
            minion.velocityX = 0;
            return;
        }
        
        var dx = target.x - minion.x;
        var dy = target.y - minion.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        
        // 2. 检测是否在攻击范围内
        if (dist <= minion.melee.range) {
            changeState(minion, STATE.ATTACK);
            return;
        }
        
        // 3. 执行路径计划
        var plan = minion.aiState2.pathPlan;
        var moveDirection = dx > 0 ? 1 : -1;
        
        // 【纠错】处理被墙阻挡的情况
        if (plan && plan.action === 'wall_blocked') {
            // 停止移动，等待纠错机制触发
            minion.velocityX = 0;
            minion.aiState2.wallBlockedTime += dt;
            console.log('[AI-L2]', minion.id, '🚧 路径被墙阻挡，等待中...');
            return;
        }
        
        if (plan && plan.action === 'climb' && plan.ladder) {
            var ladderDx = plan.ladder.x - minion.x;
            var ladderDirection = ladderDx > 0 ? 1 : -1;
            
            if (Math.abs(ladderDx) > CONFIG_AI.ladderSnapDistance) {
                // 先移动到梯子位置，但要检查前方阻挡物
                var blockageToLadder = detectBlockage(minion, ladderDirection, { x: plan.ladder.x, y: minion.y });
                
                if (blockageToLadder) {
                    // 移动到梯子的路上有阻挡物
                    if (blockageToLadder.type === 'door_breakable') {
                        changeState(minion, STATE.BREAK_DOOR, { door: blockageToLadder.object });
                        return;
                    } else if (blockageToLadder.type === 'door_locked') {
                        // 锁着的门，停下等待
                        minion.velocityX = 0;
                        return;
                    } else if (blockageToLadder.type === 'cover') {
                        changeState(minion, STATE.BREAK_COVER, { cover: blockageToLadder.object });
                        return;
                    }
                }
                
                // 无阻挡，移动到梯子
                minion.velocityX = ladderDirection * minion.speed;
                minion.facingDirection = ladderDirection;
                return;
            } else {
                // 到达梯子，开始爬
                changeState(minion, STATE.CLIMB, { 
                    ladder: plan.ladder, 
                    direction: plan.direction 
                });
                return;
            }
        }
        
        // 3.5 处理 move_to_ladder 计划（向锁定的梯子移动）
        if (plan && plan.action === 'move_to_ladder' && plan.targetX !== undefined) {
            var toladderDx = plan.targetX - minion.x;
            
            if (Math.abs(toladderDx) > 0.5) {
                var toladderDir = toladderDx > 0 ? 1 : -1;
                
                // 检查路上的阻挡物
                var blockageToLadder = detectBlockage(minion, toladderDir, { x: plan.targetX, y: minion.y });
                
                if (blockageToLadder) {
                    if (blockageToLadder.type === 'door_breakable') {
                        changeState(minion, STATE.BREAK_DOOR, { door: blockageToLadder.object });
                        return;
                    } else if (blockageToLadder.type === 'cover') {
                        changeState(minion, STATE.BREAK_COVER, { cover: blockageToLadder.object });
                        return;
                    }
                }
                
                // 向梯子移动
                minion.velocityX = toladderDir * minion.speed;
                minion.facingDirection = toladderDir;
                console.log('[AI-L2]', minion.id, '向梯子位置移动 X:', plan.targetX.toFixed(1));
                return;
            } else {
                // 已到达梯子位置，等待梯子解锁
                minion.velocityX = 0;
                console.log('[AI-L2]', minion.id, '已到达梯子位置，等待解锁');
                return;
            }
        }
        
        // 4. 检测前方阻挡物（直接追击模式）
        var blockage = detectBlockage(minion, moveDirection, target);
        
        if (blockage) {
            switch (blockage.type) {
                case 'door_breakable':
                    changeState(minion, STATE.BREAK_DOOR, { door: blockage.object });
                    return;
                case 'door_locked':
                    // 未解锁的特殊门，停止等待
                    minion.velocityX = 0;
                    return;
                case 'cover':
                    changeState(minion, STATE.BREAK_COVER, { cover: blockage.object });
                    return;
                case 'wall':
                    // 遇到墙，累计墙阻挡时间
                    minion.aiState2.wallBlockedTime += dt;
                    console.log('[AI-L2]', minion.id, '遇到墙，被阻挡时间:', minion.aiState2.wallBlockedTime.toFixed(1) + 's');
                    
                    // 重新计算路径
                    minion.aiState2.pathPlan = calculatePath(minion, target, floorHeight, roomWidth);
                    if (minion.aiState2.pathPlan && minion.aiState2.pathPlan.action === 'climb') {
                        minion.aiState2.wallBlockedTime = 0;  // 找到路径，重置计时
                        return; // 下一帧执行爬梯
                    }
                    
                    // 【纠错】被墙阻挡超过2秒，强制寻找任何可用梯子
                    if (minion.aiState2.wallBlockedTime >= 2.0) {
                        console.log('[AI-L2]', minion.id, '⚠️ 被墙阻挡过久，强制寻找任意梯子');
                        var escapeLadder = findAnyUsableLadder(minion, floorHeight);
                        if (escapeLadder) {
                            minion.aiState2.wallBlockedTime = 0;
                            changeState(minion, STATE.CLIMB, {
                                ladder: escapeLadder.ladder,
                                direction: escapeLadder.direction
                            });
                            return;
                        }
                    }
                    
                    minion.velocityX = 0;
                    return;
            }
        }
        
        // 5. 无阻挡，直接追击
        minion.velocityX = moveDirection * minion.speed;
        minion.facingDirection = moveDirection;
        minion.isClimbing = false;
    }
    
    /**
     * 计算从怪物到目标的路径
     * @param {Object} minion - 怪物
     * @param {Object} target - 目标（玩家）
     * @param {number} floorHeight - 楼层高度
     * @param {number} roomWidth - 房间宽度
     * @returns {Object} 路径计划 { action: 'move'|'climb', ladder?, direction? }
     */
    function calculatePath(minion, target, floorHeight, roomWidth) {
        var minionFloor = Math.floor(minion.y / floorHeight);
        var targetFloor = Math.floor(target.y / floorHeight);
        
        var dx = target.x - minion.x;
        var dy = target.y - minion.y;
        var horizontalDist = Math.abs(dx);
        var verticalDist = Math.abs(dy);
        
        console.log('[AI-L2] 路径计算:', minion.id, 
            '怪物Y:', minion.y.toFixed(1), '楼层:', minionFloor,
            '目标Y:', target.y.toFixed(1), '楼层:', targetFloor);
        
        // ========================================
        // 混合方案：检测目标是否在梯子上
        // ========================================
        var targetOnLadder = false;
        var targetLadder = null;
        
        // 方式1：检查目标的 isClimbing 标记
        if (target.isClimbing) {
            targetOnLadder = true;
            targetLadder = findLadderAtPosition(target.x, target.y);
            console.log('[AI-L2]', minion.id, '🪜 目标正在爬梯子 (isClimbing)');
        }
        
        // 方式2：同楼层但垂直距离异常（目标可能在梯子上）
        if (!targetOnLadder && minionFloor === targetFloor && verticalDist > CONFIG_AI.verticalGapThreshold) {
            targetLadder = findLadderAtPosition(target.x, target.y);
            if (targetLadder) {
                targetOnLadder = true;
                console.log('[AI-L2]', minion.id, '🪜 目标在梯子上 (垂直距离异常:', verticalDist.toFixed(1), 'm)');
            }
        }
        
        // 如果目标在梯子上，直接去爬同一个梯子
        if (targetOnLadder && targetLadder) {
            var climbDirection = target.y > minion.y ? 1 : -1;
            
            // ✅ 检查单向梯子限制
            var canUseLadder = true;
            if (climbDirection === 1 && targetLadder.oneWay === 'down') {
                // 需要向上但梯子只能向下
                canUseLadder = false;
                console.log('[AI-L2]', minion.id, '🚫 梯子只能向下，无法向上追击');
            }
            if (climbDirection === -1 && targetLadder.oneWay === 'up') {
                // 需要向下但梯子只能向上
                canUseLadder = false;
                console.log('[AI-L2]', minion.id, '🚫 梯子只能向上，无法向下追击');
            }
            
            if (canUseLadder) {
                console.log('[AI-L2]', minion.id, '→ 追击梯子上的目标，方向:', climbDirection > 0 ? '向上' : '向下');
                return {
                    action: 'climb',
                    ladder: targetLadder,
                    direction: climbDirection
                };
            }
            // 梯子不可用，继续走常规路径
        }
        
        // ========================================
        // 常规逻辑：楼层判断
        // ========================================
        
        console.log('[AI-L2] 路径计算:', minion.id, 
            '怪物Y:', minion.y.toFixed(1), '楼层:', minionFloor,
            '目标Y:', target.y.toFixed(1), '楼层:', targetFloor);
        
        // 如果在同一楼层
        if (minionFloor === targetFloor) {
            // ✅ 修复：检测是否有墙阻挡
            var wall = findWallBetween(minion.x, target.x, minionFloor, floorHeight);
            console.log('[AI-L2]', minion.id, '同楼层墙检测: 怪物X=', minion.x.toFixed(1), 
                '目标X=', target.x.toFixed(1), '发现墙:', wall ? wall.id || 'unknown' : '无');
            if (wall) {
                console.log('[AI-L2]', minion.id, '⚠️ 同楼层但有墙阻挡，需要绕路! 墙:', JSON.stringify(wall));
                // 有墙阻挡，需要找梯子绕路
                var bypassLadder = findLadderToBypassWall(minion, target, wall, floorHeight);
                if (bypassLadder) {
                    console.log('[AI-L2]', minion.id, '找到绕路梯子:', bypassLadder.ladder.id, 
                        '方向:', bypassLadder.direction > 0 ? '向上' : '向下');
                    return {
                        action: 'climb',
                        ladder: bypassLadder.ladder,
                        direction: bypassLadder.direction
                    };
                }
                
                // 【纠错】找不到理想绕路梯子，尝试找任何可用梯子
                console.log('[AI-L2]', minion.id, '找不到理想绕路梯子，尝试任意梯子');
                var anyLadder = findAnyUsableLadder(minion, floorHeight);
                if (anyLadder) {
                    console.log('[AI-L2]', minion.id, '使用备选梯子:', anyLadder.ladder.id);
                    return {
                        action: 'climb',
                        ladder: anyLadder.ladder,
                        direction: anyLadder.direction
                    };
                }
                
                // 实在没有梯子，标记为被墙阻挡
                console.log('[AI-L2]', minion.id, '⚠️ 无法绕过墙壁，返回wall_blocked');
                return { action: 'wall_blocked', wall: wall };
            }
            console.log('[AI-L2]', minion.id, '同楼层，直接移动');
            return { action: 'move' };
        }
        
        // 需要换层 - 智能判断：考虑梯子位置
        var goingUp = targetFloor > minionFloor;
        console.log('[AI-L2]', minion.id, '需要换层，方向:', goingUp ? '向上' : '向下');
        
        // ========================================
        // 多段路径规划 (方案C)
        // 如果当前楼层没有直达目标楼层的梯子，
        // 先找能到达任何中间楼层的梯子，逐层接近目标
        // ========================================
        var ladder = findNearestUsableLadder(minion, goingUp, floorHeight);
        
        if (ladder) {
            // 检查梯子是否被锁定
            if (ladder.lockedBy && !isSignalActivated(ladder.lockedBy)) {
                console.log('[AI-L2]', minion.id, '⚠️ 梯子被锁定:', ladder.id, '需要信号:', ladder.lockedBy);
                // 梯子被锁，尝试找其他方向的梯子
                var altLadder = findNearestUsableLadder(minion, !goingUp, floorHeight);
                if (altLadder && (!altLadder.lockedBy || isSignalActivated(altLadder.lockedBy))) {
                    console.log('[AI-L2]', minion.id, '📍 使用替代路线:', altLadder.id);
                    ladder = altLadder;
                    goingUp = !goingUp;
                } else {
                    // 没有替代梯子，强制使用（可能需要等待解锁）
                    console.log('[AI-L2]', minion.id, '⏳ 没有替代路线，等待梯子解锁');
                }
            }
            
            console.log('[AI-L2]', minion.id, '找到梯子:', ladder.id, '位置X:', ladder.x);
            return {
                action: 'climb',
                ladder: ladder,
                direction: goingUp ? 1 : -1
            };
        }
        
        // ========================================
        // 多段路径：当前楼层没有直达梯子，尝试反方向
        // 例如：在1F想上3F，但1F没有向上的梯子
        // 尝试：先下到0F（如果有），或者找任何可用梯子
        // ========================================
        console.log('[AI-L2]', minion.id, '📍 当前楼层无', goingUp ? '向上' : '向下', '梯子，尝试多段路径');
        
        // 尝试反方向
        var altDirectionLadder = findNearestUsableLadder(minion, !goingUp, floorHeight);
        if (altDirectionLadder && (!altDirectionLadder.lockedBy || isSignalActivated(altDirectionLadder.lockedBy))) {
            console.log('[AI-L2]', minion.id, '📍 使用反方向梯子绕路:', altDirectionLadder.id);
            return {
                action: 'climb',
                ladder: altDirectionLadder,
                direction: !goingUp ? 1 : -1
            };
        }
        
        // 尝试找任意可用梯子（紧急情况）
        var anyLadder = findAnyUsableLadder(minion, floorHeight);
        if (anyLadder) {
            console.log('[AI-L2]', minion.id, '📍 使用任意可用梯子:', anyLadder.ladder.id);
            return {
                action: 'climb',
                ladder: anyLadder.ladder,
                direction: anyLadder.direction
            };
        }
        
        // 找不到任何可用梯子
        // ========================================
        // 修复：向当前楼层可到达的最近梯子移动（即使被锁定）
        // 关键：只考虑底部或顶部在当前楼层的梯子
        // ========================================
        var allLadders = Physics.getLadderZones();
        if (allLadders && allLadders.length > 0) {
            var nearestLadder = null;
            var nearestDist = Infinity;
            var nearestDirection = 0;
            
            console.log('[AI-L2]', minion.id, '🔍 搜索当前楼层(' + minionFloor + ')的梯子...');
            
            for (var i = 0; i < allLadders.length; i++) {
                var lad = allLadders[i];
                var ladBottomFloor = Math.floor(lad.y / floorHeight);
                var ladTopFloor = Math.floor((lad.y + lad.height) / floorHeight);
                
                // 检查梯子是否在当前楼层可到达
                var reachable = false;
                var direction = 0;
                
                if (ladBottomFloor === minionFloor) {
                    // 梯子底部在当前楼层，可以向上爬
                    reachable = true;
                    direction = 1;  // 向上
                } else if (ladTopFloor === minionFloor) {
                    // 梯子顶部在当前楼层，可以向下爬
                    reachable = true;
                    direction = -1;  // 向下
                }
                
                if (reachable) {
                    var dist = Math.abs(lad.x - minion.x);
                    console.log('[AI-L2]   梯子', lad.id, 'X=', lad.x, '距离=', dist.toFixed(1), 
                        '底层=', ladBottomFloor, '顶层=', ladTopFloor, 
                        '锁定=', lad.lockedBy || '无');
                    
                    if (dist < nearestDist) {
                        nearestDist = dist;
                        nearestLadder = lad;
                        nearestDirection = direction;
                    }
                }
            }
            
            if (nearestLadder) {
                console.log('[AI-L2]', minion.id, '⚠️ 向当前楼层的梯子移动:', nearestLadder.id, 
                    'X=', nearestLadder.x, '方向=', nearestDirection > 0 ? '上' : '下',
                    '锁定=', nearestLadder.lockedBy || '无');
                return { 
                    action: 'move_to_ladder', 
                    ladder: nearestLadder,
                    targetX: nearestLadder.x,
                    direction: nearestDirection
                };
            } else {
                console.log('[AI-L2]', minion.id, '❌ 当前楼层(' + minionFloor + ')没有可到达的梯子!');
            }
        }
        
        console.log('[AI-L2]', minion.id, '⚠️ 找不到任何梯子，直接移动');
        return { action: 'move' };
    }
    
    /**
     * 检查信号发射器是否已激活
     * @param {string} signalId - 信号发射器ID
     * @returns {boolean} 是否已激活
     */
    function isSignalActivated(signalId) {
        if (!signalId) return true;
        
        // 通过Loot系统检查信号发射器状态
        if (typeof Loot !== 'undefined' && Loot.signalTransmitters) {
            var transmitter = Loot.signalTransmitters.find(function(t) {
                return t.id === signalId;
            });
            if (transmitter) {
                return transmitter.activated === true;
            }
        }
        
        // 找不到信号发射器，假设未激活
        return false;
    }
    
    /**
     * 在指定位置查找梯子
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {Object|null} 梯子对象
     */
    function findLadderAtPosition(x, y) {
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) return null;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            
            // 检查X坐标是否在梯子范围内（左右各1米容差）
            var ladderLeft = ladder.x - 1.0;
            var ladderRight = ladder.x + 1.0;
            
            // 检查Y坐标是否在梯子范围内
            var ladderBottom = ladder.y;
            var ladderTop = ladder.y + ladder.height;
            
            if (x >= ladderLeft && x <= ladderRight && y >= ladderBottom && y <= ladderTop) {
                return ladder;
            }
        }
        
        return null;
    }
    
    /**
     * 找到最近的可用梯子（考虑单向限制）
     * @param {Object} minion - 怪物
     * @param {boolean} goingUp - 是否向上
     * @param {number} floorHeight - 楼层高度
     * @returns {Object|null} 梯子对象
     */
    function findNearestUsableLadder(minion, goingUp, floorHeight) {
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) {
            console.log('[AI-L2] 没有梯子数据!');
            return null;
        }
        
        var minionFloor = Math.floor(minion.y / floorHeight);
        var bestLadder = null;
        var bestDist = Infinity;
        
        console.log('[AI-L2] 搜索梯子: 怪物楼层=', minionFloor, '方向=', goingUp ? '上' : '下', '梯子数量=', ladders.length);
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            
            var ladderBottomFloor = Math.floor(ladder.y / floorHeight);
            var ladderTopFloor = Math.floor((ladder.y + ladder.height) / floorHeight);
            
            // 检查梯子是否可用
            var canUse = false;
            var reason = '';
            
            if (goingUp) {
                // 向上：梯子底部在当前楼层，顶部更高
                if (ladderBottomFloor === minionFloor && ladderTopFloor > minionFloor) {
                    // 检查单向限制
                    if (!ladder.oneWay || ladder.oneWay === 'up') {
                        canUse = true;
                    } else {
                        reason = '单向限制(down)';
                    }
                } else {
                    reason = '底层=' + ladderBottomFloor + '!=怪物层' + minionFloor + ' 或 顶层=' + ladderTopFloor + '<=怪物层';
                }
            } else {
                // 向下：梯子顶部在当前楼层，底部更低
                if (ladderTopFloor === minionFloor && ladderBottomFloor < minionFloor) {
                    // 检查单向限制
                    if (!ladder.oneWay || ladder.oneWay === 'down') {
                        canUse = true;
                    } else {
                        reason = '单向限制(up)';
                    }
                } else {
                    reason = '顶层=' + ladderTopFloor + '!=怪物层' + minionFloor + ' 或 底层=' + ladderBottomFloor + '>=怪物层';
                }
            }
            
            console.log('[AI-L2]   梯子', ladder.id, 'Y=', ladder.y, '底层=', ladderBottomFloor, '顶层=', ladderTopFloor, '可用=', canUse, reason);
            
            if (canUse) {
                var dist = Math.abs(ladder.x - minion.x);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestLadder = ladder;
                }
            }
        }
        
        return bestLadder;
    }
    
    /**
     * 找到可以绕过墙壁的梯子
     * 策略：找到一个梯子，先爬到其他楼层，再回到目标楼层
     * @param {Object} minion - 怪物
     * @param {Object} target - 目标
     * @param {Object} wall - 阻挡的墙
     * @param {number} floorHeight - 楼层高度
     * @returns {Object|null} { ladder, direction }
     */
    function findLadderToBypassWall(minion, target, wall, floorHeight) {
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) return null;
        
        var minionFloor = Math.floor(minion.y / floorHeight);
        var wallX = wall.x;
        
        // 怪物在墙的哪一侧？
        var minionSide = minion.x < wallX ? 'left' : 'right';
        var targetSide = target.x < wallX ? 'left' : 'right';
        
        console.log('[AI-L2]', minion.id, '绕路分析: 怪物在墙', minionSide, '侧, 目标在', targetSide, '侧');
        
        var bestLadder = null;
        var bestDirection = 0;
        var bestDist = Infinity;
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var ladderBottomFloor = Math.floor(ladder.y / floorHeight);
            var ladderTopFloor = Math.floor((ladder.y + ladder.height) / floorHeight);
            
            // 梯子必须能从当前楼层使用
            var canGoUp = ladderBottomFloor === minionFloor && ladderTopFloor > minionFloor;
            var canGoDown = ladderTopFloor === minionFloor && ladderBottomFloor < minionFloor;
            
            // 检查单向限制
            if (canGoUp && ladder.oneWay === 'down') canGoUp = false;
            if (canGoDown && ladder.oneWay === 'up') canGoDown = false;
            
            if (!canGoUp && !canGoDown) continue;
            
            // 梯子必须在怪物同一侧（不能穿过墙去够梯子）
            var ladderSide = ladder.x < wallX ? 'left' : 'right';
            if (ladderSide !== minionSide) continue;
            
            // 计算距离，优先选择最近的梯子
            var dist = Math.abs(ladder.x - minion.x);
            if (dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
                // 优先向上绕路（通常更容易找到路径）
                bestDirection = canGoUp ? 1 : -1;
            }
        }
        
        if (bestLadder) {
            return { ladder: bestLadder, direction: bestDirection };
        }
        
        return null;
    }
    
    /**
     * 【纠错机制】寻找任何可用的梯子（用于被卡住时逃脱）
     * @param {Object} minion - 怪物
     * @param {number} floorHeight - 楼层高度
     * @returns {Object|null} { ladder, direction }
     */
    function findAnyUsableLadder(minion, floorHeight) {
        var ladders = Physics.getLadderZones();
        if (!ladders || ladders.length === 0) return null;
        
        var minionFloor = Math.floor(minion.y / floorHeight);
        var bestLadder = null;
        var bestDirection = 0;
        var bestDist = Infinity;
        
        console.log('[AI-L2]', minion.id, '🔍 紧急搜索梯子，当前楼层:', minionFloor);
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var ladderBottomFloor = Math.floor(ladder.y / floorHeight);
            var ladderTopFloor = Math.floor((ladder.y + ladder.height) / floorHeight);
            
            // 梯子必须能从当前楼层使用
            var canGoUp = ladderBottomFloor === minionFloor && ladderTopFloor > minionFloor;
            var canGoDown = ladderTopFloor === minionFloor && ladderBottomFloor < minionFloor;
            
            // 检查单向限制
            if (canGoUp && ladder.oneWay === 'down') canGoUp = false;
            if (canGoDown && ladder.oneWay === 'up') canGoDown = false;
            
            if (!canGoUp && !canGoDown) continue;
            
            // 计算到梯子的水平距离
            var dist = Math.abs(ladder.x - minion.x);
            
            // 检查去梯子的路上是否有墙阻挡
            var wallToLadder = findWallBetween(minion.x, ladder.x, minionFloor, floorHeight);
            if (wallToLadder) {
                // 有墙阻挡，增加惩罚距离
                dist += 100;
            }
            
            if (dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
                // 优先向上（通常向上走可以找到更多路径）
                bestDirection = canGoUp ? 1 : -1;
            }
        }
        
        if (bestLadder) {
            console.log('[AI-L2]', minion.id, '✅ 找到逃脱梯子:', bestLadder.id, 
                '距离:', Math.abs(bestLadder.x - minion.x).toFixed(1), 'm',
                '方向:', bestDirection > 0 ? '向上' : '向下');
            return { ladder: bestLadder, direction: bestDirection };
        }
        
        console.log('[AI-L2]', minion.id, '❌ 没有找到可用梯子');
        return null;
    }
    
    // ========================================
    // ATTACK 状态（攻击）
    // ========================================
    
    function updateAttackState(minion, dt) {
        var target = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
        
        if (!target) {
            changeState(minion, STATE.CHASE);
            return;
        }
        
        var dx = target.x - minion.x;
        var dy = target.y - minion.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        
        // 检测目标是否仍在攻击范围内
        if (dist > minion.melee.range * 1.2) {
            changeState(minion, STATE.CHASE);
            return;
        }
        
        // 停止移动
        minion.velocityX = 0;
        
        // 面向目标
        minion.facingDirection = dx > 0 ? 1 : -1;
        
        // 攻击由 weapons.js 处理（updateMinionAttack）
    }
    
    // ========================================
    // CLIMB 状态（爬梯）
    // ========================================
    
    function updateClimbState(minion, dt) {
        var subState = minion.aiState2.climbSubState;
        
        switch (subState) {
            case CLIMB_SUB_STATE.MOVE_TO:
                updateClimbMoveToState(minion, dt);
                break;
            case CLIMB_SUB_STATE.ON_LADDER:
                updateClimbOnLadderState(minion, dt);
                break;
            case CLIMB_SUB_STATE.COOLDOWN:
                updateClimbCooldownState(minion, dt);
                break;
            default:
                changeState(minion, STATE.CHASE);
        }
    }
    
    /**
     * CLIMB 子状态：移动到梯子
     */
    function updateClimbMoveToState(minion, dt) {
        var ladder = minion.aiState2.targetLadder;
        
        if (!ladder) {
            changeState(minion, STATE.CHASE);
            return;
        }
        
        // 检查是否在冷却中
        if (minion.aiState2.ladderCooldown > 0) {
            // 冷却中，继续朝目标方向移动但不进入梯子
            var target = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
            if (target) {
                var dx = target.x - minion.x;
                minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
                minion.facingDirection = dx > 0 ? 1 : -1;
            }
            return;
        }
        
        var dx = ladder.x - minion.x;
        
        if (Math.abs(dx) > CONFIG_AI.ladderSnapDistance) {
            // 还没到梯子位置，继续移动
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
        } else {
            // 到达梯子 X 位置
            minion.x = ladder.x;
            minion.velocityX = 0;
            
            // ========================================
            // 修复：通过 LadderSystem 验证是否能进入梯子
            // 防止在不存在梯子的位置"爬梯子"
            // ========================================
            var goingUp = minion.aiState2.climbDirection > 0;
            var climbResult = LadderSystem.aiClimb(minion, goingUp, dt);
            
            if (climbResult === 'climbing' || climbResult === 'reached_top' || climbResult === 'reached_bottom') {
                // 成功进入梯子
                minion.isClimbing = true;
                minion.aiState2.climbSubState = CLIMB_SUB_STATE.ON_LADDER;
                console.log('[AI-L2]', minion.id, '✅ 成功进入梯子:', ladder.id, '结果:', climbResult);
            } else if (climbResult === 'blocked_locked') {
                // 梯子被锁定
                console.log('[AI-L2]', minion.id, '🔒 梯子被锁定:', ladder.id);
                changeState(minion, STATE.CHASE);
            } else if (climbResult === 'blocked_oneway') {
                // 单向限制
                console.log('[AI-L2]', minion.id, '🚫 梯子单向限制:', ladder.id);
                changeState(minion, STATE.CHASE);
            } else if (climbResult === 'not_on_ladder') {
                // 实际位置没有梯子！这是之前的bug
                console.log('[AI-L2]', minion.id, '⚠️ 实际位置没有梯子! 目标梯子:', ladder.id, 
                    '怪物位置:', minion.x.toFixed(1), minion.y.toFixed(1),
                    '梯子范围: X=', ladder.x, 'Y=', ladder.y, '~', (ladder.y + ladder.height));
                // 重新规划路径
                minion.aiState2.pathPlan = null;
                changeState(minion, STATE.CHASE);
            } else {
                // 其他情况（冷却等）
                console.log('[AI-L2]', minion.id, '⏳ 等待梯子:', climbResult);
            }
        }
    }
    
    /**
     * CLIMB 子状态：在梯子上
     */
    function updateClimbOnLadderState(minion, dt) {
        var ladder = minion.aiState2.targetLadder;
        
        if (!ladder || !minion.climbingLadder) {
            // 意外离开梯子
            minion.isClimbing = false;
            changeState(minion, STATE.CHASE);
            return;
        }
        
        var direction = minion.aiState2.climbDirection;
        var ladderTop = ladder.y + ladder.height;
        var ladderBottom = ladder.y;
        
        // 锁定 X 坐标
        minion.x = ladder.x;
        minion.velocityX = 0;
        
        // ========================================
        // 在梯子上攻击玩家
        // ========================================
        var attackRange = minion.melee ? minion.melee.range : 1.5;
        var nearbyTarget = Entities.findNearestHuman(minion.x, minion.y, attackRange * 1.5, false);
        
        if (nearbyTarget) {
            var distToTarget = Utils.distance(minion.x, minion.y, nearbyTarget.x, nearbyTarget.y);
            
            if (distToTarget <= attackRange) {
                // 玩家在攻击范围内 - 停下来！
                
                if (minion.aiState2.attackCooldown <= 0) {
                    // 冷却结束，执行攻击
                    console.log('[AI-L2]', minion.id, '🗡️ 在梯子上攻击:', nearbyTarget.id);
                    
                    // 面向目标
                    minion.facingDirection = nearbyTarget.x > minion.x ? 1 : -1;
                    
                    // 造成伤害
                    if (minion.melee && typeof Entities !== 'undefined') {
                        Entities.dealDamage(nearbyTarget, minion.melee.damage, minion);
                        
                        // 攻击特效
                        if (typeof Weapons !== 'undefined') {
                            Weapons.createDamageNumber(nearbyTarget.x, nearbyTarget.y + nearbyTarget.height, minion.melee.damage, 'monster');
                        }
                        if (typeof Effects !== 'undefined') {
                            var hitDir = nearbyTarget.x > minion.x ? 1 : -1;
                            Effects.createMeleeEffect(minion.x, minion.y, hitDir, true, 'minion');
                            Effects.createHitFlash(nearbyTarget.id);
                        }
                    }
                    
                    // 攻击动画
                    minion.isAttacking = true;
                    minion.attackAnimTimer = 0.3;
                    
                    // 重置攻击冷却
                    minion.aiState2.attackCooldown = CONFIG_AI.attackCooldown;
                }
                
                // ✅ 无论是否在冷却中，玩家在攻击范围内就停下来等待
                return;
            }
        }
        
        // ========================================
        // 爬梯逻辑（只有玩家不在攻击范围内才执行）
        // ========================================
        var climbSpeed = CONFIG_AI.climbSpeed;
        
        if (direction > 0) {
            // 向上爬
            minion.y += climbSpeed * dt;
            
            if (minion.y >= ladderTop) {
                // 到达顶端
                minion.y = ladderTop + 0.2;
                exitLadder(minion);
            }
        } else {
            // 向下爬
            minion.y -= climbSpeed * dt;
            
            if (minion.y <= ladderBottom) {
                // 到达底端
                minion.y = ladderBottom;
                exitLadder(minion);
            }
        }
    }
    
    /**
     * 离开梯子
     */
    function exitLadder(minion) {
        minion.climbingLadder = null;
        minion.isClimbing = false;
        minion.aiState2.ladderCooldown = CONFIG_AI.ladderCooldown;
        minion.aiState2.climbSubState = CLIMB_SUB_STATE.COOLDOWN;
        
        // 设置朝向（面向最近的玩家）
        var target = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
        if (target) {
            minion.facingDirection = target.x > minion.x ? 1 : -1;
        }
    }
    
    /**
     * CLIMB 子状态：冷却中
     */
    function updateClimbCooldownState(minion, dt) {
        // 冷却中继续追击
        if (minion.aiState2.ladderCooldown <= 0) {
            // 冷却结束，返回追击状态
            changeState(minion, STATE.CHASE);
            return;
        }
        
        // 冷却期间继续朝目标方向移动
        var target = Entities.findNearestHuman(minion.x, minion.y, Infinity, false);
        if (target) {
            var dx = target.x - minion.x;
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
        }
    }
    
    // ========================================
    // BREAK_DOOR 状态（破门）
    // ========================================
    
    function updateBreakDoorState(minion, dt) {
        var door = minion.aiState2.targetDoor;
        
        if (!door || door.state === CONFIG.DoorState.BROKEN) {
            // 门已被破坏
            changeState(minion, STATE.CHASE);
            return;
        }
        
        // 检查是否是未解锁的特殊门
        if (isLockedSpecialDoor(door)) {
            // 未解锁的特殊门，停止等待，返回追击（会在那里停下）
            minion.velocityX = 0;
            changeState(minion, STATE.CHASE);
            return;
        }
        
        // ✅ 检查与门的水平距离（门是垂直物体，只检查X轴距离）
        var attackRange = minion.melee ? minion.melee.range : 1.5;
        var horizontalDist = Math.abs(door.x - minion.x);
        
        if (horizontalDist > attackRange + 0.5) {
            // 超出攻击范围，移动靠近门
            var dx = door.x - minion.x;
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
            return;
        }
        
        // 在攻击范围内，停止移动
        minion.velocityX = 0;
        
        // 面向门
        minion.facingDirection = door.x > minion.x ? 1 : -1;
        
        // 攻击门（使用追踪模式配置：2.5秒冷却，20伤害）
        if (minion.aiState2.attackCooldown <= 0) {
            Objects.damageDoor(door, CONFIG_AI.doorDamage);
            minion.aiState2.attackCooldown = CONFIG_AI.attackCooldown;
            
            // 攻击动画
            minion.isAttacking = true;
            minion.attackAnimTimer = 0.3;
        }
    }
    
    // ========================================
    // BREAK_COVER 状态（破掩体）
    // ========================================
    
    function updateBreakCoverState(minion, dt) {
        var cover = minion.aiState2.targetCover;
        
        if (!cover || cover.isDebris || cover.state === 'debris') {
            // 掩体已被破坏
            changeState(minion, STATE.CHASE);
            return;
        }
        
        // ✅ 检查与掩体的水平距离（掩体是垂直物体，只检查X轴距离）
        var attackRange = minion.melee ? minion.melee.range : 1.5;
        var horizontalDist = Math.abs(cover.x - minion.x);
        
        if (horizontalDist > attackRange + 0.5) {
            // 超出攻击范围，移动靠近掩体
            var dx = cover.x - minion.x;
            minion.velocityX = (dx > 0 ? 1 : -1) * minion.speed;
            minion.facingDirection = dx > 0 ? 1 : -1;
            return;
        }
        
        // 在攻击范围内，停止移动
        minion.velocityX = 0;
        
        // 面向掩体
        minion.facingDirection = cover.x > minion.x ? 1 : -1;
        
        // 攻击掩体（使用追踪模式配置：2.5秒冷却，20伤害）
        if (minion.aiState2.attackCooldown <= 0) {
            Objects.damageCover(cover, CONFIG_AI.doorDamage);
            minion.aiState2.attackCooldown = CONFIG_AI.attackCooldown;
            
            // 攻击动画
            minion.isAttacking = true;
            minion.attackAnimTimer = 0.3;
        }
    }
    
    // ========================================
    // 辅助函数
    // ========================================
    
    /**
     * 检测前方阻挡物
     */
    function detectBlockage(minion, direction, target) {
        var checkX = minion.x + direction * 0.5;
        var checkY = minion.y;
        var dy = target.y - minion.y;
        
        // 1. 检测门
        var door = Objects.checkDoorCollision(minion, checkX, checkY);
        if (door && door.state !== CONFIG.DoorState.BROKEN && door.state !== CONFIG.DoorState.OPEN) {
            if (isLockedSpecialDoor(door)) {
                return { type: 'door_locked', object: door };
            } else {
                return { type: 'door_breakable', object: door };
            }
        }
        
        // 2. 检测掩体
        var covers = Objects.covers || [];
        for (var i = 0; i < covers.length; i++) {
            var cover = covers[i];
            if (cover.isDebris || cover.state === 'debris') continue;
            
            var coverLeft = cover.x - cover.width / 2;
            var coverRight = cover.x + cover.width / 2;
            
            if (checkX >= coverLeft && checkX <= coverRight &&
                Math.abs(checkY - cover.y) < 1.5) {
                return { type: 'cover', object: cover };
            }
        }
        
        // 3. 检测墙壁
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var currentFloor = Math.floor(minion.y / floorHeight);
        var wall = findWallBetween(minion.x, target.x, currentFloor, floorHeight);
        if (wall) {
            return { type: 'wall', object: wall };
        }
        
        // 4. 检测是否需要换层
        if (Math.abs(dy) >= CONFIG_AI.floorThreshold) {
            return { type: 'need_climb', object: null };
        }
        
        return null;
    }
    
    /**
     * 检测两点之间是否有墙壁
     */
    function findWallBetween(x1, x2, floor, floorHeight) {
        var walls = Physics.getStaticColliders().filter(function(c) {
            return c.type === 'wall';
        });
        
        var minX = Math.min(x1, x2);
        var maxX = Math.max(x1, x2);
        var floorY = floor * floorHeight;
        
        // 调试：输出检测范围
        // console.log('[AI-L2] 墙检测范围: X=', minX.toFixed(1), '~', maxX.toFixed(1), 
        //     'Y=', (floorY - 0.5).toFixed(1), '~', (floorY + floorHeight + 0.5).toFixed(1));
        
        for (var i = 0; i < walls.length; i++) {
            var wall = walls[i];
            // 检查是否是垂直墙且在两点之间
            var isVertical = wall.width < 1.0;
            var inXRange = wall.x > minX && wall.x < maxX;
            var inYRange = wall.y >= floorY - 0.5 && wall.y + wall.height <= floorY + floorHeight + 0.5;
            
            if (isVertical && inXRange && inYRange) {
                console.log('[AI-L2] ⚠️ 发现阻挡墙:', wall.id || 'unknown', 
                    'X=', wall.x, 'Y=', wall.y, 'W=', wall.width, 'H=', wall.height);
                return wall;
            }
        }
        return null;
    }
    
    /**
     * 检查是否是未解锁的特殊门
     */
    function isLockedSpecialDoor(door) {
        if (!door) return false;
        var isSpecial = door.doorType === 'key' || door.doorType === 'coin';
        var isUnlocked = door.isUnlocked === true;
        return isSpecial && !isUnlocked;
    }
    
    /**
     * 寻找最佳梯子
     */
    function findBestLadder(minion, target, forWallBypass) {
        var ladders = Physics.getLadderZones();
        var bestLadder = null;
        var bestDist = Infinity;
        var climbDirection = 0;
        
        var dy = target.y - minion.y;
        var goingUp = dy > 0;
        
        // 使用楼层高度计算当前楼层
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var minionFloor = Math.floor(minion.y / floorHeight);
        
        for (var i = 0; i < ladders.length; i++) {
            var ladder = ladders[i];
            var dist = Math.abs(ladder.x - minion.x);
            
            // 检查距离限制
            if (dist > CONFIG_AI.ladderSearchRange) continue;
            
            var ladderBottom = ladder.y;
            var ladderTop = ladder.y + ladder.height;
            var ladderBottomFloor = Math.floor(ladderBottom / floorHeight);
            var ladderTopFloor = Math.floor(ladderTop / floorHeight);
            
            // 检查梯子是否可用
            var canUse = false;
            var direction = 0;
            
            if (goingUp) {
                // 需要向上：梯子底部必须在当前楼层或附近，顶部必须更高
                if (ladderBottomFloor === minionFloor && ladderTopFloor > minionFloor) {
                    // 检查单向梯子
                    if (!ladder.oneWay || ladder.oneWay === 'up') {
                        canUse = true;
                        direction = 1;
                    }
                }
            } else {
                // 需要向下：梯子顶部必须在当前楼层或附近，底部必须更低
                if (ladderTopFloor === minionFloor && ladderBottomFloor < minionFloor) {
                    // 检查单向梯子
                    if (!ladder.oneWay || ladder.oneWay === 'down') {
                        canUse = true;
                        direction = -1;
                    }
                }
            }
            
            if (canUse && dist < bestDist) {
                bestDist = dist;
                bestLadder = ladder;
                climbDirection = direction;
            }
        }
        
        if (bestLadder) {
            return {
                ladder: bestLadder,
                direction: climbDirection
            };
        }
        
        return null;
    }
    
    // ========================================
    // 公开 API
    // ========================================
    
    /**
     * 获取杂兵当前 AI 状态（用于调试）
     */
    self.getMinionState = function(minion) {
        if (!minion.aiState2) return 'uninitialized';
        return minion.aiState2.state;
    };
    
    /**
     * 强制重置杂兵 AI 状态
     */
    self.resetMinionAI = function(minion) {
        initMinionAI(minion);
    };
    
    console.log('[AI-Level2] Level 2 专用 AI 系统加载完成');
    
    return self;
})();

