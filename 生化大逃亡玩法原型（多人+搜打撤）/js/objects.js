/**
 * ============================================
 * 生化大逃杀 - 交互物体系统
 * Bio-Escape Interactive Objects
 * ============================================
 * 定义所有交互物体：门、活板门、撤离区
 */

var Objects = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 物体管理
    // ========================================

    // 门列表
    self.doors = [];
    
    // 活板门列表
    self.trapdoors = [];
    
    // 掩体列表
    self.covers = [];
    
    // 撤离区
    self.evacuationZone = null;
    
    // 交互失败回调列表（用于通知 AI）
    var interactionFailedCallbacks = [];
    
    /**
     * 注册交互失败回调
     * @param {Function} callback - 回调函数，参数：(door, entity, reason, condition)
     */
    self.onInteractionFailed = function(callback) {
        if (typeof callback === 'function') {
            interactionFailedCallbacks.push(callback);
            console.log('[Objects] 已注册交互失败回调');
        }
    };
    
    /**
     * 通知交互失败（内部调用）
     * @param {Object} door - 门对象
     * @param {Object} entity - 尝试交互的实体
     * @param {string} reason - 失败原因 ('needKey' | 'needCoins')
     * @param {Object} condition - 成功条件 { type: 'key', color: 'blue' } 或 { type: 'coins', amount: 10 }
     */
    function notifyInteractionFailed(door, entity, reason, condition) {
        console.log('[Objects] 🚫 门交互失败信号发出:', door.id, '实体:', entity.id, '原因:', reason, '条件:', JSON.stringify(condition));
        interactionFailedCallbacks.forEach(function(cb) {
            try {
                cb(door, entity, reason, condition);
            } catch (e) {
                console.error('[Objects] 交互失败回调执行错误:', e);
            }
        });
    }

    // ========================================
    // 门系统
    // ========================================

    /**
     * 创建门
     * @param {Object} config - 门配置
     * @returns {Object}
     */
    self.createDoor = function(config) {
        var doorConfig = CONFIG.Door;
        var door = {
            id: config.id,
            x: config.pos[0],
            y: config.pos[1],
            width: doorConfig.width,
            height: doorConfig.height,
            hp: config.hp,
            maxHp: config.hp,
            orientation: config.orientation || 'vertical',
            isMainGate: config.isMainGate || false,
            state: CONFIG.DoorState.CLOSED,
            openTimer: 0,
            
            // 锁定系统
            isLocked: doorConfig.defaultLocked,  // 默认锁定
            unlockProgress: 0,                    // 解锁进度
            unlockTime: config.unlockTime || doorConfig.unlockTime,   // 解锁所需时间（支持自定义）
            unlockers: [],                        // 当前在解锁区域内的人类列表
            unlockZoneRadius: doorConfig.interactRange,  // 解锁区域半径
            
            // 金币门系统
            doorType: config.doorType || 'normal',     // 门类型：'normal', 'coin', 'key'
            coinRequired: config.coinRequired || 0,     // 解锁所需金币总数
            coinRemaining: config.coinRequired || 0,    // 剩余所需金币（递减）
            coinConsumeRate: config.coinConsumeRate || 0.2,  // 金币消耗间隔（秒）
            coinConsumeTimer: 0,                        // 金币消耗计时器
            coinUnlocker: null,                         // 当前正在用金币解锁的人
            
            // 钥匙门系统
            keyType: config.keyType || null,            // 需要的钥匙类型：'red', 'yellow', 'blue'
            keyUnlockTime: config.keyUnlockTime || 1.0, // 钥匙解锁所需时间（秒）
            keyUnlockProgress: 0,                       // 钥匙解锁进度
            keyUnlocker: null,                          // 当前正在用钥匙解锁的人
            
            // 视觉效果
            shakeTimer: 0,                              // 抖动计时器（无钥匙时）
            shakeIntensity: 0,                          // 抖动强度
            
            // 颜色
            colors: doorConfig.colors
        };

        self.doors.push(door);
        var typeStr = door.doorType === 'coin' ? '金币门(需' + door.coinRequired + '金币)' : 
                      door.doorType === 'key' ? '钥匙门(需' + door.keyType + '钥匙)' : '普通门';
        console.log('[Objects] 创建门:', door.id, typeStr, 'HP:', door.hp, '锁定:', door.isLocked);
        return door;
    };

    // ========================================
    // 解锁区域系统
    // ========================================
    
    /**
     * 检查人类是否在门的解锁区域内
     * 使用矩形区域检测：门两侧各 unlockZoneRadius 米，高度覆盖门的整个范围
     * @param {Object} human - 人类实体
     * @param {Object} door - 门对象
     * @returns {boolean}
     */
    self.isInUnlockZone = function(human, door) {
        if (!door.isLocked) return false;
        if (door.state === CONFIG.DoorState.BROKEN) return false;
        
        // 检测X轴距离：门两侧都可以解锁
        var xDist = Math.abs(human.x - door.x);
        if (xDist > door.unlockZoneRadius) return false;
        
        // 检测Y轴：使用动态层高计算楼层
        var humanFloor = getFloorNumber(human.y);
        var doorFloor = getFloorNumber(door.y);
        
        // 同一楼层即可解锁
        return humanFloor === doorFloor;
    };
    
    /**
     * 人类进入解锁区域
     * @param {Object} human - 人类实体
     * @param {Object} door - 门对象
     */
    self.enterUnlockZone = function(human, door) {
        if (!door.unlockers) door.unlockers = [];
        
        // 如果正在解锁其他门，先退出
        if (human.isUnlocking && human.unlockingDoor && human.unlockingDoor.id !== door.id) {
            self.exitUnlockZone(human, human.unlockingDoor);
        }
        
        // 检查是否已经在列表中
        var alreadyIn = door.unlockers.some(function(u) { return u.id === human.id; });
        if (!alreadyIn) {
            door.unlockers.push(human);
            human.isUnlocking = true;
            human.unlockingDoor = door;
            console.log('[Objects] 人类进入解锁区域:', human.id, '门:', door.id, '当前人数:', door.unlockers.length);
        }
    };
    
    /**
     * 人类离开解锁区域
     * @param {Object} human - 人类实体
     * @param {Object} door - 门对象
     */
    self.exitUnlockZone = function(human, door) {
        if (!door.unlockers) return;
        
        door.unlockers = door.unlockers.filter(function(u) { return u.id !== human.id; });
        human.isUnlocking = false;
        human.unlockingDoor = null;
        console.log('[Objects] 人类离开解锁区域:', human.id, '门:', door.id, '剩余人数:', door.unlockers.length);
    };
    
    /**
     * 更新门的解锁进度（每帧调用）
     * @param {Object} door - 门对象
     * @param {number} dt - 帧时间
     * @returns {boolean} 是否解锁完成
     */
    self.updateDoorUnlock = function(door, dt) {
        if (!door.isLocked) return true;
        if (door.state === CONFIG.DoorState.BROKEN) return true;
        
        // 金币门使用独立的解锁逻辑
        if (door.doorType === 'coin') {
            return updateCoinDoorUnlock(door, dt);
        }
        
        // 钥匙门使用独立的解锁逻辑
        if (door.doorType === 'key') {
            return updateKeyDoorUnlock(door, dt);
        }
        
        // 普通门解锁逻辑
        if (!door.unlockers || door.unlockers.length === 0) return false;
        
        // 清理死亡的解锁者
        door.unlockers = door.unlockers.filter(function(u) {
            return u.state === CONFIG.EntityState.ALIVE;
        });
        
        if (door.unlockers.length === 0) return false;
        
        // 多人加速解锁：每人贡献1倍速度
        var speedMultiplier = door.unlockers.length * CONFIG.Door.unlockSpeedPerPerson;
        door.unlockProgress += dt * speedMultiplier;
        
        // 解锁完成
        if (door.unlockProgress >= door.unlockTime) {
            door.isLocked = false;
            door.unlockProgress = door.unlockTime;
            
            // 播放解锁音效
            if (typeof Audio !== 'undefined' && Audio.play) {
                Audio.play('doorUnlock');
            }
            
            // 清除所有解锁者状态
            door.unlockers.forEach(function(u) {
                u.isUnlocking = false;
                u.unlockingDoor = null;
            });
            door.unlockers = [];
            
            console.log('[Objects] 门解锁完成:', door.id);
            
            // 自动打开门
            self.openDoor(door);
            
            // 触发开门波次
            if (typeof Game !== 'undefined' && Game.triggerDoorWave) {
                Game.triggerDoorWave();
            }
            
            return true;
        }
        
        return false;
    };
    
    /**
     * 更新金币门的解锁进度
     * @param {Object} door - 金币门对象
     * @param {number} dt - 帧时间
     * @returns {boolean} 是否解锁完成
     */
    function updateCoinDoorUnlock(door, dt) {
        // 检查是否有人在解锁区域
        if (!door.unlockers || door.unlockers.length === 0) {
            door.coinUnlocker = null;
            return false;
        }
        
        // 清理死亡的解锁者
        door.unlockers = door.unlockers.filter(function(u) {
            return u.state === CONFIG.EntityState.ALIVE;
        });
        
        if (door.unlockers.length === 0) {
            door.coinUnlocker = null;
            return false;
        }
        
        // 只有一个人能解锁金币门（先到先得）
        if (!door.coinUnlocker) {
            door.coinUnlocker = door.unlockers[0];
        }
        
        // 检查当前解锁者是否还在列表中
        var unlockerStillPresent = door.unlockers.some(function(u) {
            return u.id === door.coinUnlocker.id;
        });
        
        if (!unlockerStillPresent) {
            door.coinUnlocker = door.unlockers[0];
        }
        
        // 金币门已经解锁完成（剩余金币为0）
        if (door.coinRemaining <= 0) {
            completeCoinDoorUnlock(door);
            return true;
        }
        
        // 获取玩家金币数量
        var playerCoins = 0;
        if (typeof Loot !== 'undefined') {
            playerCoins = Loot.getCoins();
        }
        
        // 没有金币，无法继续解锁
        if (playerCoins <= 0) {
            // 触发门抖动（表示金币不足）- 只在首次触发时发送信号
            if (door.shakeTimer <= 0) {
                door.shakeTimer = 0.5;  // 抖动0.5秒
                door.shakeIntensity = 3;  // 抖动像素数
                
                // 向所有尝试解锁的人发送失败信号
                door.unlockers.forEach(function(unlocker) {
                    notifyInteractionFailed(door, unlocker, 'needCoins', {
                        type: 'coins',
                        amount: door.coinRemaining
                    });
                });
            }
            return false;
        }
        
        // 更新金币消耗计时器
        door.coinConsumeTimer += dt;
        
        // 每隔 coinConsumeRate 秒消耗一枚金币
        if (door.coinConsumeTimer >= door.coinConsumeRate) {
            door.coinConsumeTimer = 0;
            
            // 消耗金币
            if (typeof Loot !== 'undefined' && Loot.consumeCoin) {
                if (Loot.consumeCoin(1)) {
                    door.coinRemaining--;
                    console.log('[Objects] 金币门消耗金币:', door.id, '剩余:', door.coinRemaining);
                    
                    // 播放金币消耗音效
                    if (typeof Audio !== 'undefined' && Audio.play) {
                        Audio.play('coin');
                    }
                    
                    // 检查是否解锁完成
                    if (door.coinRemaining <= 0) {
                        completeCoinDoorUnlock(door);
                        return true;
                    }
                }
            }
        }
        
        return false;
    }
    
    /**
     * 完成金币门解锁
     */
    function completeCoinDoorUnlock(door) {
        door.isLocked = false;
        door.isUnlocked = true;  // 标记为已解锁，怪物可以攻击
        door.coinRemaining = 0;
        
        // 播放解锁音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('doorUnlock');
        }
        
        console.log('[Objects] 金币门已解锁，怪物现在可以攻击:', door.id);
        
        // 清除解锁者状态
        if (door.unlockers) {
            door.unlockers.forEach(function(u) {
                u.isUnlocking = false;
                u.unlockingDoor = null;
            });
            door.unlockers = [];
        }
        door.coinUnlocker = null;
        
        console.log('[Objects] 金币门解锁完成:', door.id);
        
        // 自动打开门
        self.openDoor(door);
        
        // 触发开门波次
        if (typeof Game !== 'undefined' && Game.triggerDoorWave) {
            Game.triggerDoorWave();
        }
    }

    // ========================================
    // 钥匙门解锁系统
    // ========================================

    /**
     * 更新钥匙门解锁进度
     * @param {Object} door - 门对象
     * @param {number} dt - 帧时间
     * @returns {boolean} 是否解锁完成
     */
    function updateKeyDoorUnlock(door, dt) {
        // 检查是否有人在解锁区域
        if (!door.unlockers || door.unlockers.length === 0) {
            door.keyUnlocker = null;
            door.keyUnlockProgress = 0;
            return false;
        }
        
        // 清理死亡的解锁者
        door.unlockers = door.unlockers.filter(function(u) {
            return u.state === CONFIG.EntityState.ALIVE;
        });
        
        if (door.unlockers.length === 0) {
            door.keyUnlocker = null;
            door.keyUnlockProgress = 0;
            return false;
        }
        
        // 只有一个人能解锁钥匙门
        if (!door.keyUnlocker) {
            door.keyUnlocker = door.unlockers[0];
        }
        
        // 检查当前解锁者是否还在列表中
        var unlockerStillPresent = door.unlockers.some(function(u) {
            return u.id === door.keyUnlocker.id;
        });
        
        if (!unlockerStillPresent) {
            door.keyUnlocker = door.unlockers[0];
            door.keyUnlockProgress = 0;  // 重置进度
        }
        
        // 检查玩家是否拥有对应的钥匙
        var hasKey = false;
        if (typeof Loot !== 'undefined' && Loot.hasKey) {
            hasKey = Loot.hasKey(door.keyType);
        }
        
        // 没有钥匙，触发抖动效果
        if (!hasKey) {
            // 触发门抖动（表示无法解锁）- 只在首次触发时发送信号
            if (door.shakeTimer <= 0) {
                door.shakeTimer = 0.5;  // 抖动0.5秒
                door.shakeIntensity = 3;  // 抖动像素数
                
                // 向所有尝试解锁的人发送失败信号
                door.unlockers.forEach(function(unlocker) {
                    notifyInteractionFailed(door, unlocker, 'needKey', {
                        type: 'key',
                        color: door.keyType
                    });
                });
            }
            door.keyUnlockProgress = 0;
            return false;
        }
        
        // 更新解锁进度（无需静止，只要在区域内有钥匙即可）
        door.keyUnlockProgress += dt;
        
        // 解锁完成
        if (door.keyUnlockProgress >= door.keyUnlockTime) {
            completeKeyDoorUnlock(door);
            return true;
        }
        
        return false;
    }

    /**
     * 完成钥匙门解锁
     * @param {Object} door - 门对象
     */
    function completeKeyDoorUnlock(door) {
        // 消耗钥匙
        if (typeof Loot !== 'undefined' && Loot.useKey) {
            Loot.useKey(door.keyType);
        }
        
        door.isLocked = false;
        door.isUnlocked = true;  // 标记为已解锁，怪物可以攻击
        door.keyUnlockProgress = 0;
        
        // 播放解锁音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('keyPickup');  // 使用钥匙音效
        }
        
        console.log('[Objects] 钥匙门已解锁，怪物现在可以攻击:', door.id);
        
        // 清除解锁者状态
        if (door.unlockers) {
            door.unlockers.forEach(function(u) {
                u.isUnlocking = false;
                u.unlockingDoor = null;
            });
            door.unlockers = [];
        }
        door.keyUnlocker = null;
        
        console.log('[Objects] 钥匙门解锁完成:', door.id, '钥匙类型:', door.keyType);
        
        // 自动打开门
        self.openDoor(door);
        
        // 触发开门波次
        if (typeof Game !== 'undefined' && Game.triggerDoorWave) {
            Game.triggerDoorWave();
        }
    }

    /**
     * 更新门的抖动效果
     * @param {Object} door - 门对象
     * @param {number} dt - 帧时间
     */
    function updateDoorShake(door, dt) {
        if (door.shakeTimer > 0) {
            door.shakeTimer -= dt;
            if (door.shakeTimer <= 0) {
                door.shakeTimer = 0;
                door.shakeIntensity = 0;
            }
        }
    }
    
    /**
     * 获取人类可进入的解锁区域门
     * @param {Object} human - 人类实体
     * @returns {Object|null} 可解锁的门
     */
    self.getUnlockZoneDoor = function(human) {
        for (var i = 0; i < self.doors.length; i++) {
            var door = self.doors[i];
            if (self.isInUnlockZone(human, door)) {
                return door;
            }
        }
        return null;
    };
    
    /**
     * 根据ID获取门对象
     * @param {string} doorId - 门的ID
     * @returns {Object|null} 门对象
     */
    self.getDoorById = function(doorId) {
        for (var i = 0; i < self.doors.length; i++) {
            if (self.doors[i].id === doorId) {
                return self.doors[i];
            }
        }
        return null;
    };

    /**
     * 旧版解锁函数（保留兼容性）
     */
    self.unlockDoor = function(door, human, dt) {
        // 重定向到新系统
        if (!self.isInUnlockZone(human, door)) {
            self.enterUnlockZone(human, door);
        }
        return self.updateDoorUnlock(door, dt);
    };

    /**
     * 停止解锁（保留兼容性）
     */
    self.stopUnlocking = function(door) {
        // 进度保留，只清除解锁者
        if (door.unlockers) {
            door.unlockers.forEach(function(u) {
                u.isUnlocking = false;
                u.unlockingDoor = null;
            });
            door.unlockers = [];
        }
    };

    /**
     * 人类开门（仅用于已解锁的门）
     * @param {Object} door - 门对象
     */
    self.openDoor = function(door) {
        if (door.state === CONFIG.DoorState.CLOSED && !door.isLocked) {
            door.state = CONFIG.DoorState.OPEN;
            door.openTimer = CONFIG.Door.openDuration;
            
            // 触发开门动画
            if (typeof Effects !== 'undefined') {
                Effects.startDoorOpenAnimation(door.id);
            }
            
            // 播放开门音效
            if (typeof Audio !== 'undefined') {
                Audio.play('doorOpen');
            }
            
            console.log('[Objects] 门打开:', door.id);
        }
    };

    /**
     * 关门
     * @param {Object} door - 门对象
     */
    self.closeDoor = function(door) {
        if (door.state === CONFIG.DoorState.OPEN) {
            door.state = CONFIG.DoorState.CLOSED;
            // 注意：关门后不重新上锁
            
            // 触发关门动画
            if (typeof Effects !== 'undefined') {
                Effects.startDoorCloseAnimation(door.id);
            }
            
            // 播放关门音效
            if (typeof Audio !== 'undefined') {
                Audio.play('doorClose');
            }
            
            console.log('[Objects] 门关闭:', door.id);
        }
    };

    /**
     * 获取解锁进度百分比
     * @param {Object} door - 门对象
     * @returns {number} 0-1
     */
    self.getUnlockProgress = function(door) {
        if (!door.isLocked) return 1;
        return door.unlockProgress / door.unlockTime;
    };

    /**
     * 获取当前地图的层高（动态获取，支持不同关卡）
     * @returns {number} 层高（米）
     */
    function getFloorHeight() {
        // 直接从 CONFIG 获取当前关卡的层高
        var levelId = CONFIG.Levels.currentLevel;
        if (levelId === 2 && CONFIG.Map_Level2 && CONFIG.Map_Level2.dimensions) {
            return CONFIG.Map_Level2.dimensions.floorHeight;  // 3.5m
        }
        // Level 1 或默认
        if (CONFIG.Map && CONFIG.Map.dimensions && CONFIG.Map.dimensions.floorHeight) {
            return CONFIG.Map.dimensions.floorHeight;  // 4.0m
        }
        return 4.0;
    }

    /**
     * 根据 Y 坐标计算楼层号
     * @param {number} y - Y 坐标
     * @returns {number} 楼层号（0=1F, 1=2F, ...）
     */
    function getFloorNumber(y) {
        var floorHeight = getFloorHeight();
        return Math.floor(y / floorHeight);
    }

    /**
     * 检查人类是否可以解锁门
     * @param {Object} human - 人类实体
     * @returns {Object|null} 可解锁的门
     */
    self.getUnlockableDoor = function(human) {
        var interactRange = CONFIG.Door.interactRange;
        var humanFloor = getFloorNumber(human.y);
        
        for (var i = 0; i < self.doors.length; i++) {
            var door = self.doors[i];
            if (door.state === CONFIG.DoorState.BROKEN) continue;
            if (!door.isLocked) continue;  // 只返回锁着的门
            
            // 必须在同一楼层才能解锁
            var doorFloor = getFloorNumber(door.y);
            if (doorFloor !== humanFloor) continue;
            
            var dist = Utils.distance(human.x, human.y + human.height / 2, 
                                       door.x, door.y + door.height / 2);
            if (dist <= interactRange) {
                return door;
            }
        }
        return null;
    };

    /**
     * 获取下一个需要解锁的门（用于AI寻路）
     * @param {Object} entity - 实体
     * @returns {Object|null} 下一个锁着的门
     */
    self.getNextLockedDoor = function(entity) {
        var evac = self.evacuationZone;
        if (!evac) return null;
        
        // 找到路径上第一个锁着的门（排除主入口门，因为那是怪物进攻的入口）
        var lockedDoors = self.doors.filter(function(door) {
            // 必须是锁着的、没被破坏的门
            if (!door.isLocked || door.state === CONFIG.DoorState.BROKEN) return false;
            
            // 排除主入口门（d1在x=40，是给怪物用的）
            if (door.isMainGate) return false;
            
            return true;
        });
        
        if (lockedDoors.length === 0) return null;
        
        // 按Y坐标排序（从低到高，即从1楼到4楼）
        lockedDoors.sort(function(a, b) {
            return a.y - b.y;
        });
        
        // 计算实体当前楼层
        var currentFloor = getFloorNumber(entity.y);
        var floorHeight = getFloorHeight();
        
        // 找到当前楼层或上方楼层的第一扇锁着的门
        for (var i = 0; i < lockedDoors.length; i++) {
            var door = lockedDoors[i];
            var doorFloor = getFloorNumber(door.y);
            
            // 只返回当前楼层或上方楼层的门
            if (doorFloor >= currentFloor) {
                // 如果门在当前楼层，检查是否在通往梯子的路径上
                if (doorFloor === currentFloor) {
                    // 找到当前楼层的梯子
                    var ladders = Physics.getLadderZones();
                    var ladderOnFloor = null;
                    for (var j = 0; j < ladders.length; j++) {
                        var ladder = ladders[j];
                        var ladderFloor = getFloorNumber(ladder.y);
                        if (ladderFloor === currentFloor) {
                            ladderOnFloor = ladder;
                            break;
                        }
                    }
                    
                    // 如果有梯子，检查门是否在人类和梯子之间
                    if (ladderOnFloor) {
                        var minX = Math.min(entity.x, ladderOnFloor.x);
                        var maxX = Math.max(entity.x, ladderOnFloor.x);
                        if (door.x >= minX && door.x <= maxX) {
                            return door;  // 门在路径上
                        }
                    }
                } else {
                    // 门在上方楼层，人类需要先上楼才能到达
                    // 只有当门在一层楼高度+1米内时才返回
                    if (door.y - entity.y < floorHeight + 1) {
                        return door;
                    }
                }
            }
        }
        
        // 如果没找到路径上的门，返回最近的锁着的门（按Y排序后的第一个）
        return lockedDoors.length > 0 ? lockedDoors[0] : null;
    };

    /**
     * 对门造成伤害
     * @param {Object} door - 门对象
     * @param {number} damage - 伤害值
     */
    self.damageDoor = function(door, damage) {
        if (door.state === CONFIG.DoorState.BROKEN) return;

        door.hp -= damage;
        
        // 触发受击闪烁
        if (typeof Effects !== 'undefined') {
            Effects.doorHitFlash(door.id);
        }
        
        console.log('[Objects] 门受损:', door.id, '剩余HP:', door.hp);

        if (door.hp <= 0) {
            door.hp = 0;
            door.state = CONFIG.DoorState.BROKEN;
            
            // 触发破坏粒子效果
            if (typeof Effects !== 'undefined') {
                Effects.createDoorBreakParticles(door.x, door.y, door.width, door.height);
            }
            
            console.log('[Objects] 门被破坏:', door.id);
        }
    };

    /**
     * 检测人类是否靠近门
     * @param {Object} human - 人类实体
     * @returns {Object|null} 靠近的门
     */
    self.getNearbyDoor = function(human) {
        var interactRange = CONFIG.Door.interactRange;
        var humanFloor = getFloorNumber(human.y);
        
        for (var i = 0; i < self.doors.length; i++) {
            var door = self.doors[i];
            if (door.state === CONFIG.DoorState.CLOSED) {
                // 必须在同一楼层才能开门
                var doorFloor = getFloorNumber(door.y);
                if (doorFloor !== humanFloor) continue;
                
                var dist = Utils.distance(human.x, human.y, door.x, door.y);
                if (dist < interactRange) {
                    return door;
                }
            }
        }
        return null;
    };

    /**
     * 检测实体是否被门阻挡
     * @param {Object} entity - 实体
     * @param {number} newX - 新X位置
     * @param {number} newY - 新Y位置
     * @returns {Object|null} 阻挡的门
     */
    self.checkDoorCollision = function(entity, newX, newY) {
        var entityRect = {
            x: newX - entity.width / 2,
            y: newY,
            width: entity.width,
            height: entity.height
        };

        var isMonster = entity.faction === 'monster';

        for (var i = 0; i < self.doors.length; i++) {
            var door = self.doors[i];
            
            // 判断门是否阻挡该实体
            var shouldBlock = false;
            
            if (isMonster) {
                // 怪物：只要门没被摧毁，就阻挡（无论开关状态）
                shouldBlock = door.state !== CONFIG.DoorState.BROKEN;
            } else {
                // 人类：只有关闭的门才阻挡
                shouldBlock = door.state === CONFIG.DoorState.CLOSED;
            }
            
            if (shouldBlock) {
                var doorRect = {
                    x: door.x - door.width / 2,
                    y: door.y,
                    width: door.width,
                    height: door.height
                };

                if (Utils.rectCollision(entityRect, doorRect)) {
                    return door;
                }
            }
        }
        return null;
    };

    // ========================================
    // 活板门系统
    // ========================================

    /**
     * 创建活板门
     * @param {Object} config - 活板门配置
     * @returns {Object}
     */
    self.createTrapdoor = function(config) {
        var trapConfig = CONFIG.Trapdoor;
        var trapdoor = {
            id: config.id,
            x: config.pos[0],
            y: config.pos[1],
            width: trapConfig.width,
            height: trapConfig.height,
            hp: config.hp,
            maxHp: config.hp,
            state: CONFIG.DoorState.CLOSED,
            
            // 颜色
            colors: trapConfig.colors
        };

        self.trapdoors.push(trapdoor);
        
        // 添加到物理系统
        Physics.addTrapdoorCollider(trapdoor);

        console.log('[Objects] 创建活板门:', trapdoor.id, 'HP:', trapdoor.hp);
        return trapdoor;
    };

    /**
     * 人类开启活板门
     * @param {Object} trapdoor - 活板门对象
     */
    self.openTrapdoor = function(trapdoor) {
        if (trapdoor.state === CONFIG.DoorState.CLOSED) {
            trapdoor.state = CONFIG.DoorState.OPEN;
            // 从物理系统移除碰撞
            Physics.removeTrapdoorCollider(trapdoor.id);
            console.log('[Objects] 活板门打开:', trapdoor.id);
        }
    };

    /**
     * 对活板门造成伤害
     * @param {Object} trapdoor - 活板门对象
     * @param {number} damage - 伤害值
     */
    self.damageTrapdoor = function(trapdoor, damage) {
        if (trapdoor.state === CONFIG.DoorState.BROKEN) return;

        trapdoor.hp -= damage;
        console.log('[Objects] 活板门受损:', trapdoor.id, '剩余HP:', trapdoor.hp);

        if (trapdoor.hp <= 0) {
            trapdoor.hp = 0;
            trapdoor.state = CONFIG.DoorState.BROKEN;
            // 从物理系统移除碰撞
            Physics.removeTrapdoorCollider(trapdoor.id);
            console.log('[Objects] 活板门被破坏:', trapdoor.id);
        }
    };

    /**
     * 检测人类是否站在活板门上
     * @param {Object} human - 人类实体
     * @returns {Object|null} 所在的活板门
     */
    self.getTrapdoorBelow = function(human) {
        for (var i = 0; i < self.trapdoors.length; i++) {
            var trapdoor = self.trapdoors[i];
            if (trapdoor.state === CONFIG.DoorState.CLOSED) {
                // 检查人类是否站在活板门上方
                if (human.x >= trapdoor.x && human.x <= trapdoor.x + trapdoor.width) {
                    var humanBottom = human.y;
                    var trapTop = trapdoor.y + trapdoor.height;
                    if (Math.abs(humanBottom - trapTop) < 0.1) {
                        return trapdoor;
                    }
                }
            }
        }
        return null;
    };

    // ========================================
    // 撤离区系统
    // ========================================

    /**
     * 初始化撤离区
     * @param {Object} config - 撤离区配置
     */
    self.initEvacuationZone = function(config) {
        // Level 2 撤离区默认不激活，需要满足条件才能开启
        var isLevel2 = CONFIG.Levels.currentLevel === 2;
        
        self.evacuationZone = {
            x: config.rect[0],
            y: config.rect[1],
            width: config.rect[2],
            height: config.rect[3],
            color: CONFIG.Zones.evacuation.color,
            borderColor: CONFIG.Zones.evacuation.borderColor,
            // Level 2 需要激活才能使用
            isActive: !isLevel2,  // Level 1 默认激活，Level 2 默认不激活
            activationReason: null  // 激活原因 ('signal' 或 'last_survivor')
        };
        
        if (isLevel2) {
            console.log('[Objects] Level 2 撤离区初始化完成（未激活，需满足条件）');
        } else {
            console.log('[Objects] 撤离区初始化完成');
        }
    };

    /**
     * 激活撤离区 (Level 2)
     * @param {string} reason - 激活原因 ('signal' 或 'last_survivor')
     */
    self.activateEvacuation = function(reason) {
        if (!self.evacuationZone) return;
        if (self.evacuationZone.isActive) return;  // 已激活
        
        self.evacuationZone.isActive = true;
        self.evacuationZone.activationReason = reason;
        
        var reasonText = reason === 'signal' ? '所有信号发射器已激活' : '仅剩一名幸存者';
        console.log('[Objects] 撤离区已激活！原因:', reasonText);
        
        // 播放撤离区激活音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('evacuationOpen');
        }
    };

    /**
     * 检查撤离区是否已激活
     * @returns {boolean}
     */
    self.isEvacuationActive = function() {
        return self.evacuationZone && self.evacuationZone.isActive;
    };

    /**
     * 检测实体是否在撤离区内
     * @param {Object} entity - 实体
     * @returns {boolean}
     */
    self.isInEvacuationZone = function(entity) {
        if (!self.evacuationZone) return false;
        // 撤离区未激活时返回 false
        if (!self.evacuationZone.isActive) return false;
        
        return Utils.pointInRect(
            entity.x, 
            entity.y + entity.height / 2,
            self.evacuationZone
        );
    };

    /**
     * 检测所有存活人类是否都在撤离区
     * @returns {boolean}
     */
    self.areAllHumansEvacuated = function() {
        var aliveHumans = Entities.getAliveHumans();
        if (aliveHumans.length === 0) return false;

        for (var i = 0; i < aliveHumans.length; i++) {
            if (!self.isInEvacuationZone(aliveHumans[i])) {
                return false;
            }
        }
        return true;
    };

    // ========================================
    // 更新
    // ========================================

    /**
     * 更新所有物体
     * @param {number} dt - 帧时间
     */
    self.update = function(dt) {
        
        // 自动检测所有人类的解锁区域状态
        if (typeof Entities !== 'undefined' && Entities.humans) {
            Entities.humans.forEach(function(human) {
                if (human.state !== CONFIG.EntityState.ALIVE) return;
                
                // 检查每扇门
                self.doors.forEach(function(door) {
                    // 跳过未锁定的门
                    if (!door.isLocked) return;
                    
                    var inZone = self.isInUnlockZone(human, door);
                    var alreadyIn = door.unlockers && door.unlockers.some(function(u) { 
                        return u.id === human.id; 
                    });
                    
                    // 在区域内且不在列表中 → 进入
                    if (inZone && !alreadyIn) {
                        self.enterUnlockZone(human, door);
                    } 
                    // 不在区域内但在列表中 → 离开
                    else if (!inZone && alreadyIn) {
                        self.exitUnlockZone(human, door);
                    }
                });
            });
        }
        
        // 更新门
        self.doors.forEach(function(door) {
            // 更新解锁进度（新解锁区域系统）
            if (door.isLocked && door.unlockers && door.unlockers.length > 0) {
                self.updateDoorUnlock(door, dt);
            }
            
            // 更新门抖动效果
            updateDoorShake(door, dt);
            
            // 门打开后，检测是否有人在门内，没人时立刻关闭
            if (door.state === CONFIG.DoorState.OPEN) {
                // 检查是否有人在门内
                var hasEntityInDoor = false;
                var doorRect = {
                    x: door.x - door.width / 2 - 0.5,
                    y: door.y,
                    width: door.width + 1.0,  // 关门检测区：门宽+1米
                    height: door.height
                };

                Entities.humans.concat(Entities.monsterPlayers).forEach(function(entity) {
                    if (entity.state === CONFIG.EntityState.ALIVE) {
                        var entityRect = {
                            x: entity.x - entity.width / 2,
                            y: entity.y,
                            width: entity.width,
                            height: entity.height
                        };
                        if (Utils.rectCollision(entityRect, doorRect)) {
                            hasEntityInDoor = true;
                        }
                    }
                });

                // 没人在门内时立刻关闭
                if (!hasEntityInDoor) {
                    self.closeDoor(door);
                }
            }
        });
    };

    // ========================================
    // 初始化
    // ========================================

    // ========================================
    // 掩体系统
    // ========================================

    /**
     * 创建掩体
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} floor - 所在楼层
     * @param {string} customId - 可选，自定义ID
     */
    self.createCover = function(x, y, floor, customId) {
        var config = CONFIG.Cover;
        var cover = {
            id: customId || ('cover_' + floor + '_' + self.covers.length),
            x: x,
            y: y,
            width: config.width,
            height: config.height,
            hp: config.initialHp,
            maxHp: config.maxHp,
            floor: floor,
            // 状态
            state: 'healthy',  // healthy, damaged, critical, debris
            isDebris: false,   // 是否为残骸（可通过，可修复）
            // 修复相关
            isBeingRepaired: false,
            repairer: null,    // 当前修复者
            repairRange: config.repairRange,
            // 视觉
            colors: config.colors,
            animTimer: 0
        };
        
        self.covers.push(cover);
        console.log('[Objects] 创建掩体:', cover.id, '位置:', x.toFixed(1), y.toFixed(1), '楼层:', floor);
        return cover;
    };

    /**
     * 初始化掩体（根据配置在指定楼层随机生成）
     * @param {Object} mapConfig - 可选，地图配置
     */
    self.initCovers = function(mapConfig) {
        var config = CONFIG.Cover;
        var floorHeight = (mapConfig && mapConfig.dimensions) ? 
            mapConfig.dimensions.floorHeight : 
            (CONFIG.Map.dimensions.floorHeight || 4);
        
        config.spawnFloors.forEach(function(floor) {
            // 随机X坐标
            var minX = config.spawnXRange[0];
            var maxX = config.spawnXRange[1];
            var x = minX + Math.random() * (maxX - minX);
            
            // Y坐标根据楼层计算（地板上方）
            var y = (floor - 1) * floorHeight + 0.5;
            
            self.createCover(x, y, floor);
        });
    };

    /**
     * 对掩体造成伤害
     * @param {Object} cover - 掩体对象
     * @param {number} damage - 伤害值
     */
    self.damageCover = function(cover, damage) {
        if (cover.isDebris) return;  // 残骸不受伤害
        
        cover.hp -= damage;
        console.log('[Objects] 掩体受损:', cover.id, '剩余HP:', cover.hp);
        
        // 更新状态
        if (cover.hp <= 0) {
            cover.hp = 0;
            cover.isDebris = true;
            cover.state = 'debris';
            console.log('[Objects] 掩体变成残骸:', cover.id);
        } else if (cover.hp < cover.maxHp * 0.3) {
            cover.state = 'critical';
        } else if (cover.hp < cover.maxHp * 0.7) {
            cover.state = 'damaged';
        }
    };

    /**
     * 修复掩体
     * @param {Object} cover - 掩体对象
     * @param {number} dt - 帧时间
     * @returns {boolean} 是否正在修复
     */
    self.repairCover = function(cover, dt) {
        if (cover.hp >= cover.maxHp) return false;  // 已满血
        
        var repairAmount = CONFIG.Cover.repairRate * dt;
        cover.hp = Math.min(cover.hp + repairAmount, cover.maxHp);
        
        // 残骸被修复后恢复为可用
        if (cover.isDebris && cover.hp > 0) {
            cover.isDebris = false;
        }
        
        // 更新状态
        if (cover.hp >= cover.maxHp * 0.7) {
            cover.state = 'healthy';
        } else if (cover.hp >= cover.maxHp * 0.3) {
            cover.state = 'damaged';
        } else {
            cover.state = 'critical';
        }
        
        return true;
    };

    /**
     * 检查实体是否在掩体内
     * @param {Object} entity - 实体
     * @returns {Object|null} 所在的掩体，或null
     */
    self.getCoverAt = function(entity) {
        for (var i = 0; i < self.covers.length; i++) {
            var cover = self.covers[i];
            if (cover.isDebris) continue;  // 残骸不算掩体
            
            // 检查实体是否在掩体范围内
            if (entity.x >= cover.x - cover.width / 2 &&
                entity.x <= cover.x + cover.width / 2 &&
                Math.abs(entity.y - cover.y) < 2) {  // 同层判定
                return cover;
            }
        }
        return null;
    };

    /**
     * 检查实体是否可以修复掩体
     * @param {Object} entity - 实体
     * @returns {Object|null} 可修复的掩体，或null
     */
    self.getRepairableCover = function(entity) {
        for (var i = 0; i < self.covers.length; i++) {
            var cover = self.covers[i];
            if (cover.hp >= cover.maxHp) continue;  // 已满血
            
            // 检查距离
            var dist = Utils.distance(entity.x, entity.y, cover.x, cover.y);
            if (dist <= cover.repairRange) {
                return cover;
            }
        }
        return null;
    };

    /**
     * 检查掩体碰撞（用于僵尸）
     * @param {Object} entity - 实体
     * @param {number} newX - 新X坐标
     * @returns {Object|null} 碰撞的掩体，或null
     */
    self.checkCoverCollision = function(entity, newX) {
        // 只有僵尸会被掩体阻挡
        if (entity.faction !== 'monster') return null;
        
        var entityWidth = entity.width || 1;
        var entityHalfWidth = entityWidth / 2;
        
        for (var i = 0; i < self.covers.length; i++) {
            var cover = self.covers[i];
            if (cover.isDebris) continue;  // 残骸不阻挡
            
            // 检查是否同层（使用更宽松的判定）
            var floorHeight = CONFIG.Map.dimensions.floorHeight || 4;
            var entityFloor = Math.floor(entity.y / floorHeight);
            var coverFloor = Math.floor(cover.y / floorHeight);
            if (entityFloor !== coverFloor) continue;
            
            var coverLeft = cover.x - cover.width / 2;
            var coverRight = cover.x + cover.width / 2;
            
            // 简化检测：检查新位置是否与掩体重叠
            var newLeft = newX - entityHalfWidth;
            var newRight = newX + entityHalfWidth;
            
            // 如果新位置与掩体有重叠，就阻挡
            if (newRight > coverLeft && newLeft < coverRight) {
                return cover;
            }
        }
        return null;
    };

    /**
     * 获取玩家在掩体内的速度倍率
     * @param {Object} entity - 实体
     * @returns {number} 速度倍率（1.0 或 0.33）
     */
    self.getCoverSpeedMultiplier = function(entity) {
        if (entity.faction === 'monster') return 1.0;  // 僵尸不受影响（会被阻挡）
        
        var cover = self.getCoverAt(entity);
        if (cover) {
            return CONFIG.Cover.playerSpeedMultiplier;
        }
        return 1.0;
    };

    /**
     * 根据地图配置初始化所有物体
     * @param {Object} mapConfig - 地图配置
     */
    self.init = function(mapConfig) {
        // 清空
        self.doors = [];
        self.trapdoors = [];
        self.covers = [];
        self.evacuationZone = null;

        // 创建门
        if (mapConfig.doors) {
            mapConfig.doors.forEach(function(doorConfig) {
                self.createDoor(doorConfig);
            });
        }

        // 创建活板门
        if (mapConfig.trapdoors) {
            mapConfig.trapdoors.forEach(function(trapConfig) {
                self.createTrapdoor(trapConfig);
            });
        }

        // 初始化撤离区
        if (mapConfig.specialZones && mapConfig.specialZones.evacuation) {
            self.initEvacuationZone(mapConfig.specialZones.evacuation);
        }

        // 初始化掩体
        if (CONFIG.Levels.currentLevel === 1) {
            // Level 1: 使用随机生成
            self.initCovers(mapConfig);
        } else if (CONFIG.Levels.currentLevel === 2 && mapConfig.covers) {
            // Level 2: 使用配置中的固定位置
            mapConfig.covers.forEach(function(coverData) {
                self.createCover(coverData.pos[0], coverData.pos[1], coverData.floor, coverData.id);
            });
        }

        console.log('[Objects] 物体系统初始化完成');
        console.log('[Objects] 门数量:', self.doors.length);
        console.log('[Objects] 活板门数量:', self.trapdoors.length);
        console.log('[Objects] 掩体数量:', self.covers.length);
    };

    /**
     * 清除所有物体
     */
    self.clear = function() {
        self.doors = [];
        self.trapdoors = [];
        self.covers = [];
        self.evacuationZone = null;
        console.log('[Objects] 所有物体已清除');
    };

    console.log('[Objects] 物体模块加载完成');
    return self;
})();

