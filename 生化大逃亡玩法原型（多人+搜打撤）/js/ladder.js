/**
 * ============================================
 * 生化大逃杀 - 梯子系统
 * Bio-Escape Ladder System
 * ============================================
 * 专门处理梯子攀爬逻辑
 * 当角色在梯子上时，完全由此系统控制
 */

var LadderSystem = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 核心API
    // ========================================

    /**
     * 尝试让实体进入梯子
     * @param {Object} entity - 实体对象
     * @param {number} inputY - 垂直输入（1=上，-1=下，0=无）
     * @returns {boolean|string} 成功返回true，失败返回false，单向梯子阻止返回'blocked_oneway'
     */
    self.tryEnterLadder = function(entity, inputY) {
        // 如果已经在梯子上，不需要再进入
        if (entity.climbingLadder) return false;
        
        // 没有输入，不进入梯子
        if (inputY === 0) return false;
        
        // 检查离开梯子的冷却时间（防止刚离开又进入）
        if (entity.ladderExitCooldown && entity.ladderExitCooldown > 0) {
            return false;
        }
        
        // 检查是否在梯子范围内
        var ladder = Physics.getLadderAt(entity.x, entity.y);
        if (!ladder) return false;
        
        // ========================================
        // ✅ 检查梯子锁定状态（需要信号发射器解锁）
        // ========================================
        if (ladder.lockedBy) {
            var isUnlocked = checkLadderUnlocked(ladder);
            if (!isUnlocked) {
                triggerLockedFeedback(ladder, entity);
                return 'blocked_locked';
            }
        }
        
        var ladderTop = ladder.y + ladder.height;
        var ladderBottom = ladder.y;
        
        // 检查单向梯子限制
        if (ladder.oneWay === 'up') {
            // 只能向上的梯子：阻止向下爬
            if (inputY < 0) {
                triggerOneWayFeedback(ladder, entity, 'up');
                return 'blocked_oneway';
            }
        } else if (ladder.oneWay === 'down') {
            // 只能向下的梯子：阻止向上爬
            if (inputY > 0) {
                triggerOneWayFeedback(ladder, entity, 'down');
                return 'blocked_oneway';
            }
        }
        
        // 关键检查：如果在梯子顶部区域，只有按"下"才能进入
        // 如果在梯子底部区域，只有按"上"才能进入
        // 这样可以防止在2楼路过梯子顶部时误触发
        if (entity.y >= ladderTop - 0.5) {
            // 在梯子顶部区域：只有按"下"才进入梯子
            if (inputY > 0) return false;  // 按上不进入
            // 单向向上梯子在顶部不能进入（不能向下爬）
            if (ladder.oneWay === 'up') {
                triggerOneWayFeedback(ladder, entity, 'up');
                return 'blocked_oneway';
            }
        } else if (entity.y <= ladderBottom + 0.5) {
            // 在梯子底部区域：只有按"上"才进入梯子
            if (inputY < 0) return false;  // 按下不进入
            // 单向向下梯子在底部不能进入（不能向上爬）
            if (ladder.oneWay === 'down') {
                triggerOneWayFeedback(ladder, entity, 'down');
                return 'blocked_oneway';
            }
        }
        
        // 进入梯子
        enterLadder(entity, ladder);
        return true;
    };
    
    /**
     * 触发单向梯子无法使用的反馈
     * @param {Object} ladder - 梯子对象
     * @param {Object} entity - 尝试使用的实体
     * @param {string} oneWayType - 单向类型 ('up' 或 'down')
     */
    function triggerOneWayFeedback(ladder, entity, oneWayType) {
        // 设置梯子抖动效果
        ladder.shakeTimer = 0.5;  // 抖动0.5秒
        ladder.shakeIntensity = 3;  // 抖动幅度
        
        // 显示提示（只对玩家显示）
        if (!entity.isAI && typeof UI !== 'undefined' && UI.showToast) {
            if (oneWayType === 'up') {
                UI.showToast('此梯子仅限向上攀爬', 1.5);
            } else {
                UI.showToast('此梯子仅限向下攀爬', 1.5);
            }
        }
        
        console.log('[Ladder] 单向梯子阻止:', ladder.id, '类型:', oneWayType);
    }

    /**
     * 检查梯子是否已解锁（通过信号发射器）
     * @param {Object} ladder - 梯子对象
     * @returns {boolean} 是否已解锁
     */
    function checkLadderUnlocked(ladder) {
        if (!ladder.lockedBy) return true;  // 没有锁定条件，默认解锁
        
        // 查找对应的信号发射器
        if (typeof Loot !== 'undefined' && Loot.signalTransmitters) {
            for (var i = 0; i < Loot.signalTransmitters.length; i++) {
                var signal = Loot.signalTransmitters[i];
                if (signal.id === ladder.lockedBy) {
                    // 检查信号发射器是否已激活（state === 'active'）
                    return signal.state === 'active';
                }
            }
        }
        
        return false;  // 找不到对应信号发射器，保持锁定
    }

    /**
     * 触发锁定梯子的反馈
     * @param {Object} ladder - 梯子对象
     * @param {Object} entity - 尝试使用的实体
     */
    function triggerLockedFeedback(ladder, entity) {
        // 设置梯子抖动效果（比单向梯子稍弱）
        ladder.shakeTimer = 0.3;
        ladder.shakeIntensity = 2;
        
        // 播放失败音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('deny');  // 使用拒绝音效
        }
        
        // 显示提示（只对玩家显示）
        if (!entity.isAI && typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast('无法使用，开启信号发射器解锁', 2.0);
        }
        
        console.log('[Ladder] 梯子被锁定:', ladder.id, '需要:', ladder.lockedBy);
    }

    /**
     * 公开API：检查梯子是否被锁定
     * @param {Object} ladder - 梯子对象
     * @returns {boolean} 是否被锁定（true=锁定，false=已解锁）
     */
    self.isLadderLocked = function(ladder) {
        if (!ladder || !ladder.lockedBy) return false;
        return !checkLadderUnlocked(ladder);
    };

    /**
     * 更新在梯子上的实体
     * @param {Object} entity - 实体对象
     * @param {number} inputY - 垂直输入（1=上，-1=下，0=无）
     * @param {number} dt - 帧时间
     * @returns {boolean} 是否仍在梯子上
     */
    self.updateClimbing = function(entity, inputY, dt) {
        var ladder = entity.climbingLadder;
        if (!ladder) return false;
        
        // 检查梯子眩晕状态（被击中时暂停移动）
        if (entity.ladderStunTimer && entity.ladderStunTimer > 0) {
            entity.ladderStunTimer -= dt;
            // 眩晕期间停止移动但保持在梯子上
            entity.velocityX = 0;
            entity.velocityY = 0;
            return true;  // 仍在梯子上，但无法移动
        }
        
        // 检查是否被挤出梯子范围（关键修复！）
        var xOffset = Math.abs(entity.x - ladder.x);
        if (xOffset > 1.0) {
            console.log('[Ladder] 玩家被挤离梯子, xOffset=', xOffset);
            exitLadder(entity, 'pushed_off');
            return false;
        }
        
        var ladderTop = ladder.y + ladder.height;
        var ladderBottom = ladder.y;
        var climbSpeed = CONFIG.Ladder.climbSpeed;
        
        // 锁定x坐标到梯子中心
        entity.x = ladder.x;
        entity.velocityX = 0;
        
        // 根据输入移动
        if (inputY > 0) {
            // 向上爬
            entity.y += climbSpeed * dt;
            
            // 检查是否到达顶部
            if (entity.y >= ladderTop) {
                entity.y = ladderTop;
                // 需要继续按上才能离开（选项4B）
                // 所以这里只是停在顶部，不自动离开
            }
        } else if (inputY < 0) {
            // 向下爬
            entity.y -= climbSpeed * dt;
            
            // 检查是否到达底部
            if (entity.y <= ladderBottom) {
                entity.y = ladderBottom;
                // 到达底部，离开梯子
                exitLadder(entity, 'bottom');
                return false;
            }
        }
        // inputY === 0 时，静止不动（抓住梯子）
        
        // 确保y坐标在梯子范围内
        entity.y = Math.max(ladderBottom, Math.min(ladderTop, entity.y));
        
        // 设置速度为0（由梯子系统直接控制位置）
        entity.velocityY = 0;
        
        return true;
    };

    /**
     * 尝试从梯子顶部离开（需要按上键）
     * @param {Object} entity - 实体对象
     * @param {number} inputY - 垂直输入
     * @returns {boolean} 是否成功离开
     */
    self.tryExitAtTop = function(entity, inputY) {
        var ladder = entity.climbingLadder;
        if (!ladder) return false;
        
        var ladderTop = ladder.y + ladder.height;
        
        // 只有在梯子顶部且按上时才能离开
        if (entity.y >= ladderTop - 0.1 && inputY > 0) {
            exitLadder(entity, 'top');
            return true;
        }
        
        return false;
    };

    /**
     * 检查实体是否在梯子上
     * @param {Object} entity - 实体对象
     * @returns {boolean}
     */
    self.isOnLadder = function(entity) {
        return entity.climbingLadder !== null && entity.climbingLadder !== undefined;
    };

    /**
     * 强制让实体离开梯子
     * @param {Object} entity - 实体对象
     */
    self.forceExit = function(entity) {
        if (entity.climbingLadder) {
            exitLadder(entity, 'forced');
        }
    };

    // ========================================
    // AI专用API
    // ========================================

    /**
     * AI尝试进入并攀爬梯子
     * @param {Object} entity - AI实体
     * @param {boolean} goingUp - 是否往上爬
     * @param {number} dt - 帧时间
     * @returns {string} 状态：'climbing'|'reached_top'|'reached_bottom'|'not_on_ladder'|'cooldown'|'pushed_off'|'stunned'
     */
    self.aiClimb = function(entity, goingUp, dt) {
        // 检查离开梯子的冷却时间（注意：不在这里更新冷却，由 entities.js 统一更新）
        if (entity.ladderExitCooldown && entity.ladderExitCooldown > 0) {
            return 'cooldown';
        }
        
        // 检查梯子眩晕状态（被击中时暂停移动）
        if (entity.ladderStunTimer && entity.ladderStunTimer > 0) {
            entity.ladderStunTimer -= dt;
            // 眩晕期间停止移动但保持在梯子上
            entity.velocityX = 0;
            entity.velocityY = 0;
            return 'stunned';
        }
        
        var ladder = entity.climbingLadder;
        
        // 检查是否被挤出梯子范围（关键修复！）
        if (ladder) {
            var xOffset = Math.abs(entity.x - ladder.x);
            if (xOffset > 1.0) {
                // 实体被挤离梯子，强制退出
                console.log('[Ladder] 实体被挤离梯子:', entity.id, 'xOffset=', xOffset);
                exitLadder(entity, 'pushed_off');
                return 'pushed_off';
            }
        }
        
        // 如果不在梯子上，尝试进入
        if (!ladder) {
            ladder = Physics.getLadderAt(entity.x, entity.y);
            if (ladder) {
                var ladderTop = ladder.y + ladder.height;
                var ladderBottom = ladder.y;
                
                // 安全检查：如果实体已经在梯子顶端上方或底端下方，不进入
                if (entity.y > ladderTop + 0.3) {
                    return 'not_on_ladder';
                }
                if (entity.y < ladderBottom - 0.3) {
                    return 'not_on_ladder';
                }
                
                // ✅ 锁定梯子检查（AI也需要检查）
                if (ladder.lockedBy && !checkLadderUnlocked(ladder)) {
                    console.log('[Ladder] AI被锁定梯子阻止:', entity.id, '梯子:', ladder.id);
                    return 'blocked_locked';
                }
                
                // 单向梯子检查
                if (ladder.oneWay === 'up' && !goingUp) {
                    // 单向向上梯子，不能向下爬
                    return 'blocked_oneway';
                }
                if (ladder.oneWay === 'down' && goingUp) {
                    // 单向向下梯子，不能向上爬
                    return 'blocked_oneway';
                }
                
                enterLadder(entity, ladder);
            } else {
                return 'not_on_ladder';
            }
        }
        
        var ladderTop = ladder.y + ladder.height;
        var ladderBottom = ladder.y;
        
        // 在梯子上时的单向检查
        if (ladder.oneWay === 'up' && !goingUp) {
            // 单向向上梯子，尝试向下爬时阻止
            return 'blocked_oneway';
        }
        if (ladder.oneWay === 'down' && goingUp) {
            // 单向向下梯子，尝试向上爬时阻止
            return 'blocked_oneway';
        }
        
        // 计算攀爬速度：怪物使用移动速度的一半，人类使用配置的攀爬速度
        var climbSpeed;
        if (entity.faction === 'monster') {
            // 怪物爬梯速度 = 移动速度 * 倍率（默认0.5）
            var speedMultiplier = CONFIG.Ladder.monsterClimbSpeedMultiplier || 0.5;
            climbSpeed = (entity.speed || CONFIG.Ladder.climbSpeed) * speedMultiplier;
        } else {
            // 人类使用配置的攀爬速度
            climbSpeed = CONFIG.Ladder.climbSpeed;
        }
        
        // 锁定x坐标
        entity.x = ladder.x;
        entity.velocityX = 0;
        entity.velocityY = 0;
        
        if (goingUp) {
            // 向上爬
            entity.y += climbSpeed * dt;
            
            if (entity.y >= ladderTop) {
                entity.y = ladderTop;
                // AI到达顶部，自动离开
                exitLadder(entity, 'top');
                return 'reached_top';
            }
        } else {
            // 向下爬
            entity.y -= climbSpeed * dt;
            
            if (entity.y <= ladderBottom) {
                entity.y = ladderBottom;
                exitLadder(entity, 'bottom');
                return 'reached_bottom';
            }
        }
        
        // 确保y坐标在梯子范围内
        entity.y = Math.max(ladderBottom, Math.min(ladderTop, entity.y));
        
        return 'climbing';
    };

    /**
     * AI移动到梯子位置
     * @param {Object} entity - AI实体
     * @param {Object} targetLadder - 目标梯子
     * @param {number} dt - 帧时间
     * @returns {boolean} 是否已到达梯子位置
     */
    self.aiMoveToLadder = function(entity, targetLadder, dt) {
        if (!targetLadder) return false;
        
        var dx = targetLadder.x - entity.x;
        
        if (Math.abs(dx) > 0.3) {
            // 还没到梯子位置，继续移动
            entity.velocityX = (dx > 0 ? 1 : -1) * entity.speed;
            entity.facingDirection = dx > 0 ? 1 : -1;
            return false;
        } else {
            // 到达梯子位置
            entity.x = targetLadder.x;
            entity.velocityX = 0;
            return true;
        }
    };

    // ========================================
    // 内部函数
    // ========================================

    /**
     * 进入梯子
     */
    function enterLadder(entity, ladder) {
        entity.climbingLadder = ladder;
        entity.isClimbing = true;
        entity.velocityX = 0;
        entity.velocityY = 0;
        
        // 锁定x坐标到梯子中心
        entity.x = ladder.x;
        
        console.log('[Ladder] 实体进入梯子:', entity.id, '梯子:', ladder.id);
    }

    /**
     * 离开梯子
     */
    function exitLadder(entity, exitType) {
        var ladder = entity.climbingLadder;
        if (!ladder) return;
        
        var ladderTop = ladder.y + ladder.height;
        
        if (exitType === 'top') {
            // 从顶部离开：站到上层平台
            // 给予Y轴向上的小位移，确保正确站到地板上
            entity.y = ladderTop + 0.2;
            
            // 设置朝向（不瞬移，让AI通过正常移动离开梯子范围）
            // 冷却时间 (ladderExitCooldown) 会防止立即重新进入梯子
            if (entity.isAI) {
                var exitDirection = 1;
                
                if (entity.faction === 'human' && Objects.evacuationZone) {
                    // 人类AI：朝向撤离区
                    exitDirection = Objects.evacuationZone.x > entity.x ? 1 : -1;
                } else if (entity.faction === 'monster') {
                    // 怪物/杂兵：朝向最近的人类
                    var nearestHuman = Entities.findNearestHuman(entity.x, entity.y, Infinity);
                    if (nearestHuman) {
                        exitDirection = nearestHuman.x > entity.x ? 1 : -1;
                    } else {
                        exitDirection = entity.x < 20 ? 1 : -1;
                    }
                }
                
                // 只设置朝向，不瞬移X坐标
                entity.facingDirection = exitDirection;
            }
            // 玩家控制的角色：不自动移动X坐标，让玩家自己走
        } else if (exitType === 'bottom') {
            // 从底部离开：站到下层地面
            // 梯子底端已对齐地板顶部，直接使用梯子底部坐标
            entity.y = ladder.y;
            // 只设置朝向，不瞬移X坐标
            if (entity.isAI) {
                // 不再瞬移，让AI通过正常移动离开
            }
        } else if (exitType === 'pushed_off') {
            // 被挤出梯子：不调整位置，只清除状态
            entity.velocityY = 0;
        }
        // exitType === 'forced' 时也不调整位置
        
        entity.climbingLadder = null;
        entity.isClimbing = false;
        entity.velocityY = 0;
        
        // 设置"刚离开梯子"状态，防止立即重新进入
        // 冷却时间需要足够长，让实体有足够时间落到地板上
        entity.justExitedLadder = true;
        entity.ladderExitCooldown = 0.8;  // 从0.3秒增加到0.8秒
        
    }

    // ========================================
    // 初始化
    // ========================================

    self.init = function() {
        console.log('[Ladder] 梯子系统初始化完成');
    };

    return self;
})();

