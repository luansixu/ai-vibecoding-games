/**
 * CookingDash 游戏主逻辑模块
 * 管理游戏状态、场景初始化、交互处理
 */

var Game = (function() {
    var self = {};

    // ==================== 游戏状态 ====================
    self.state = 'loading';  // loading, countdown, playing, paused, gameover
    self.gameTimer = 0;      // 游戏剩余时间
    self.countdownTimer = 0; // 开局倒计时

    // ==================== 游戏对象 ====================
    self.player = null;      // 本地玩家
    self.opponent = null;    // 对手（AI）
    self.stations = [];      // 所有设施
    self.playerStations = [];   // 玩家区域设施
    self.opponentStations = []; // 对手区域设施
    
    // ==================== 警告状态跟踪 ====================
    self.warningState = {
        burnWarningTime: 0,      // 烧焦警告冷却
        customerWarningTime: {}  // 顾客警告冷却（按座位索引）
    };

    // ==================== 初始化 ====================
    
    /**
     * 初始化游戏
     */
    self.init = function() {
        // 创建玩家
        self.player = new Player(false);
        self.opponent = new Player(true);
        
        // 创建设施（玩家区域）
        self.playerStations = self.createStations();
        
        // 创建设施（对手区域 - 镜像）
        self.opponentStations = self.createStations();
        
        // 合并设施列表
        self.stations = self.playerStations.concat(self.opponentStations);
        
        // 初始生成顾客（错开到来时间，避免同时到来）
        var tableIndex = 0;
        var staggerDelays = CONFIG.Customer.stagger.initialDelays;
        
        for (var i = 0; i < self.playerStations.length; i++) {
            var station = self.playerStations[i];
            if (station instanceof Table) {
                station.respawnTimer = staggerDelays[tableIndex % staggerDelays.length];
                tableIndex++;
            }
        }
        
        tableIndex = 0;
        for (var j = 0; j < self.opponentStations.length; j++) {
            var opStation = self.opponentStations[j];
            if (opStation instanceof Table) {
                opStation.respawnTimer = staggerDelays[tableIndex % staggerDelays.length];
                tableIndex++;
            }
        }
        
        // 设置游戏时间
        self.gameTimer = CONFIG.Game.duration;
        self.countdownTimer = CONFIG.Game.countdownStart;
        
        // 进入倒计时状态
        self.state = 'countdown';
    };

    /**
     * 创建一套设施
     * @returns {array} 设施数组
     */
    self.createStations = function() {
        var stations = [];
        var stationConfigs = CONFIG.Stations;
        
        // 遍历所有设施配置
        for (var key in stationConfigs) {
            if (stationConfigs.hasOwnProperty(key)) {
                var config = stationConfigs[key];
                var station;
                
                switch (config.type) {
                    case 'grill':
                        station = new Grill(config);
                        break;
                    case 'choppingBoard':
                        station = new ChoppingBoard(config);
                        break;
                    case 'source':
                        station = new SourceStation(config);
                        break;
                    case 'trash':
                        station = new Trash(config);
                        break;
                    case 'table':
                        station = new Table(config);
                        break;
                    default:
                        station = new Station(config);
                }
                
                stations.push(station);
            }
        }
        
        return stations;
    };

    // ==================== 游戏更新 ====================
    
    /**
     * 更新游戏逻辑
     * @param {number} dt 帧时间（秒）
     */
    self.update = function(dt) {
        if (self.state === 'countdown') {
            // 倒计时阶段
            self.countdownTimer -= dt;
            if (self.countdownTimer <= 0) {
                self.state = 'playing';
            }
        } else if (self.state === 'playing') {
            // 游戏进行中
            self.gameTimer -= dt;
            
            if (self.gameTimer <= 0) {
                self.gameTimer = 0;
                self.state = 'gameover';
                return;
            }
            
            // 更新玩家
            self.player.update(dt);
            self.opponent.update(dt);
            
            // 更新设施
            for (var i = 0; i < self.playerStations.length; i++) {
                self.playerStations[i].update(dt);
            }
            for (var j = 0; j < self.opponentStations.length; j++) {
                self.opponentStations[j].update(dt);
            }
            
            // 检查玩家是否到达交互目标
            self.checkPlayerInteraction(self.player, self.playerStations, false);
            self.checkPlayerInteraction(self.opponent, self.opponentStations, true);
            
            // 检查警告（只对玩家区域）
            self.checkWarnings(dt);
            
            // 更新AI
            AI.update(dt, self.opponent, self.opponentStations);
        }
    };
    
    // ==================== 警告系统 ====================
    
    /**
     * 检查并触发警告音效和特效
     */
    self.checkWarnings = function(dt) {
        // 更新警告冷却时间
        if (self.warningState.burnWarningTime > 0) {
            self.warningState.burnWarningTime -= dt;
        }
        
        for (var i = 0; i < self.playerStations.length; i++) {
            var station = self.playerStations[i];
            
            // 烤架烧焦警告
            if (station.type === 'grill' && station.state === 'ready') {
                var burnRemaining = station.burnDelay * (1 - station.getBurnProgress());
                
                if (burnRemaining <= 2 && self.warningState.burnWarningTime <= 0) {
                    // 播放烧焦警告音效（每1.5秒一次）
                    AudioManager.playBurnWarning();
                    self.warningState.burnWarningTime = 1.5;
                }
                
                // 烧焦了
                if (station.state === 'burnt' && station.justBurnt) {
                    AudioManager.playBurnt();
                    var pos = Utils.gridToPixel(station.col, station.row);
                    var screenY = pos.y + CONFIG.Screen.height * CONFIG.Screen.splitRatio;
                    EffectsManager.addErrorText('烧焦了!', pos.x, screenY - 20);
                    station.justBurnt = false;
                }
            }
            
            // 顾客即将离开警告
            if (station.type === 'table' && station.state === 'ordering') {
                var patienceRemaining = station.patienceTimer;
                var tableKey = 'table_' + station.tableIndex;
                
                if (!self.warningState.customerWarningTime[tableKey]) {
                    self.warningState.customerWarningTime[tableKey] = 0;
                }
                
                if (self.warningState.customerWarningTime[tableKey] > 0) {
                    self.warningState.customerWarningTime[tableKey] -= dt;
                }
                
                if (patienceRemaining <= 5 && self.warningState.customerWarningTime[tableKey] <= 0) {
                    // 播放顾客警告音效（每2秒一次）
                    AudioManager.playCustomerWarning();
                    self.warningState.customerWarningTime[tableKey] = 2;
                }
            }
        }
    };

    /**
     * 检查并执行玩家交互
     * @param {Player} player 玩家实例
     * @param {array} stations 该玩家对应的设施列表
     * @param {boolean} isOpponent 是否是对手
     */
    self.checkPlayerInteraction = function(player, stations, isOpponent) {
        // 如果玩家不在移动中且有交互目标
        if (!player.isMoving && player.interactTarget) {
            var target = player.interactTarget;
            
            // 检查是否可以交互
            if (Utils.canInteract(player.gridCol, player.gridRow, target.col, target.row)) {
                // 如果被冰冻，取消交互
                if (player.isFrozen) {
                    player.interactTarget = null;
                    return;
                }
                
                // 记录交互前状态
                var prevState = target.state;
                var prevMoney = player.money;
                var prevInventory = player.inventory.slice();
                var wasMoneyTable = (target.type === 'table' && target.state === 'money');
                
                // 执行交互
                var success = target.interact(player);
                
                // 只对玩家（非对手）播放音效和特效
                if (!isOpponent && success !== false) {
                    self.playInteractionFeedback(player, target, prevState, prevMoney, prevInventory, wasMoneyTable);
                }
            }
            
            // 清除交互目标
            player.interactTarget = null;
        }
    };
    
    /**
     * 播放交互反馈（音效+特效）
     * 震动条件：手上物品类型不对 / 手空但需要物品 / 手满但需要空手
     */
    self.playInteractionFeedback = function(player, target, prevState, prevMoney, prevInventory, wasMoneyTable) {
        // 计算特效位置（屏幕坐标）
        var pos = Utils.gridToPixel(target.col, target.row);
        var screenY = pos.y + CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        var effectX = pos.x;
        var effectY = screenY;
        
        // 检测状态是否发生变化（用于判断交互是否成功）
        var stateChanged = (prevState !== target.state);
        var inventoryChanged = (player.inventory.length !== prevInventory.length);
        var moneyChanged = (player.money !== prevMoney);
        
        // 根据设施类型和状态变化确定反馈
        switch (target.type) {
            case 'source':
                // 拿取原材料
                if (inventoryChanged && player.inventory.length > prevInventory.length) {
                    // 成功拿取
                    var newItem = player.inventory[player.inventory.length - 1];
                    var itemConfig = CONFIG.Items[newItem];
                    AudioManager.playPickup();
                    EffectsManager.addPickupParticles(effectX, effectY, itemConfig ? itemConfig.bgColor : '#FFF');
                    EffectsManager.addFloatingText('拿取', effectX, effectY - 20, '#FFF', 14);
                } else if (!player.hasEmptySlot()) {
                    // 手满了但需要空手 → 震动
                    AudioManager.playError();
                    EffectsManager.addErrorText('手已满!', effectX, effectY - 20);
                    EffectsManager.addShake('playerHands');
                }
                break;
                
            case 'grill':
            case 'choppingBoard':
                var isGrill = (target.type === 'grill');
                var requiredInput = isGrill ? 'RawMeat' : 'RawCelery';
                var outputItem = isGrill ? 'CookedMeat' : 'ChoppedCelery';
                
                if (stateChanged && prevState === 'idle' && target.state === 'processing') {
                    // 成功放入物品开始加工
                    AudioManager.playPutDown();
                    EffectsManager.addFlash(effectX, effectY, 20, '#FFA726', 0.2);
                    
                } else if (stateChanged && (prevState === 'ready' || prevState === 'burnt') && target.state === 'idle') {
                    // 成功取出物品
                    if (prevState === 'ready') {
                        var itemCfg = CONFIG.Items[outputItem];
                        AudioManager.playProcessComplete();
                        EffectsManager.addSuccessParticles(effectX, effectY, 6);
                        EffectsManager.addFloatingText((itemCfg ? itemCfg.label : '物品') + '完成!', effectX, effectY - 20, '#4CAF50', 16);
                    } else {
                        AudioManager.playPickup();
                        EffectsManager.addFloatingText('取出焦肉', effectX, effectY - 20, '#666', 14);
                    }
                    
                } else {
                    // 交互失败，判断原因并决定是否震动
                    if (target.state === 'idle') {
                        // 工作台空闲，需要放入物品
                        if (!player.hasItem(requiredInput)) {
                            if (player.inventory.length === 0) {
                                // 手是空的但需要物品 → 震动
                                AudioManager.playError();
                                EffectsManager.addErrorText('需要' + (isGrill ? '生肉' : '芹菜') + '!', effectX, effectY - 20);
                                EffectsManager.addShake('playerHands');
                            } else {
                                // 手上物品类型不对 → 震动
                                AudioManager.playError();
                                EffectsManager.addErrorText('物品不对!', effectX, effectY - 20);
                                EffectsManager.addShake('playerHands');
                            }
                        }
                    } else if (target.state === 'processing') {
                        // 正在加工中
                        if (player.inventory.length > 0) {
                            // 手上有东西但工作台在忙 → 震动
                            AudioManager.playError();
                            EffectsManager.addFloatingText('加工中...', effectX, effectY - 20, '#FFA500', 14);
                            EffectsManager.addShake('playerHands');
                        } else {
                            // 空手等待，不震动，只提示
                            EffectsManager.addFloatingText('加工中...', effectX, effectY - 20, '#FFA500', 14);
                        }
                    } else if (target.state === 'ready' || target.state === 'burnt') {
                        // 有东西待取但没取成功
                        if (!player.hasEmptySlot()) {
                            // 手满了但需要空手 → 震动
                            AudioManager.playError();
                            EffectsManager.addErrorText('手已满!', effectX, effectY - 20);
                            EffectsManager.addShake('playerHands');
                        }
                    }
                }
                break;
                
            case 'table':
                if (wasMoneyTable && moneyChanged) {
                    // 成功收取金币（不震动）
                    var collected = player.money - prevMoney;
                    AudioManager.playCoinCollect();
                    EffectsManager.addMoneyText(collected, effectX, effectY - 20);
                    
                } else if (stateChanged && prevState === 'ordering' && target.state === 'eating') {
                    // 成功上菜（不震动）
                    AudioManager.playServeSuccess();
                    EffectsManager.addSuccessText('上菜成功!', effectX, effectY - 30);
                    
                } else if (target.state === 'ordering') {
                    // 上菜失败
                    var requiredItem = target.order ? target.order.requiredItem : null;
                    var requiredLabel = requiredItem ? CONFIG.Items[requiredItem].label : '菜品';
                    
                    if (player.inventory.length === 0) {
                        // 手是空的但需要物品 → 震动
                        AudioManager.playError();
                        EffectsManager.addErrorText('需要' + requiredLabel + '!', effectX, effectY - 20);
                        EffectsManager.addShake('playerHands');
                    } else if (!player.hasItem(requiredItem)) {
                        // 手上物品类型不对 → 震动
                        AudioManager.playError();
                        EffectsManager.addErrorText('不是这个!', effectX, effectY - 20);
                        EffectsManager.addShake('playerHands');
                    }
                } else if (target.state === 'empty' || target.state === 'eating') {
                    // 空桌或正在用餐
                    if (player.inventory.length > 0) {
                        // 手上有东西但没顾客 → 震动
                        EffectsManager.addFloatingText('没有顾客', effectX, effectY - 20, '#999', 14);
                        EffectsManager.addShake('playerHands');
                    }
                }
                break;
                
            case 'trash':
                // 丢弃物品
                if (inventoryChanged && player.inventory.length < prevInventory.length) {
                    // 成功丢弃（不震动）
                    AudioManager.playTrash();
                    EffectsManager.addFloatingText('丢弃', effectX, effectY - 20, '#9E9E9E', 14);
                } else if (player.inventory.length === 0) {
                    // 手是空的 → 不震动，只提示
                    EffectsManager.addFloatingText('手上没东西', effectX, effectY - 20, '#999', 14);
                }
                break;
        }
    };

    // ==================== 输入处理 ====================
    
    /**
     * 处理玩家点击
     * @param {object} tapInfo 点击信息 {x, y, isTopHalf}
     */
    self.handleTap = function(tapInfo) {
        // 只在游戏进行中处理
        if (self.state !== 'playing') return;
        
        // 只处理下半屏（玩家区域）的点击
        if (tapInfo.isTopHalf) return;
        
        // 如果玩家被冰冻，忽略输入
        if (self.player.isFrozen) return;
        
        // 将点击坐标转换为玩家区域的本地坐标
        var localY = tapInfo.y - CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        // 检查是否点击了道具按钮
        if (self.checkPowerupClick(tapInfo.x, localY)) {
            return;
        }
        
        // 转换为格子坐标
        var gridPos = Utils.pixelToGrid(tapInfo.x, localY);
        
        // 查找点击的设施
        var clickedStation = self.findStationAt(gridPos.col, gridPos.row, self.playerStations);
        
        if (clickedStation) {
            // 点击了设施，设置移动目标
            self.player.setMoveTarget(clickedStation.col, clickedStation.row, clickedStation);
        } else if (Utils.isWalkable(gridPos.col, gridPos.row)) {
            // 点击了可行走区域
            self.player.setMoveTarget(gridPos.col, gridPos.row, null);
        }
    };

    /**
     * 查找指定位置的设施
     * @param {number} col 列号
     * @param {number} row 行号
     * @param {array} stations 设施列表
     * @returns {Station|null} 设施实例或null
     */
    self.findStationAt = function(col, row, stations) {
        for (var i = 0; i < stations.length; i++) {
            if (stations[i].col === col && stations[i].row === row) {
                return stations[i];
            }
        }
        return null;
    };

    /**
     * 检查是否点击了道具按钮
     * @param {number} x X坐标
     * @param {number} y Y坐标（相对于玩家区域）
     * @returns {boolean} 是否点击了道具
     */
    self.checkPowerupClick = function(x, y) {
        var screenWidth = CONFIG.Screen.width;
        var screenHalfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        // 道具按钮位置（底部两侧）
        var buttonSize = 80;
        var buttonY = screenHalfHeight - 100;
        var buttonPadding = 30;
        
        // 冰冻按钮（左下）
        var freezeBtn = {
            x: buttonPadding,
            y: buttonY,
            width: buttonSize,
            height: buttonSize
        };
        
        // 辣椒按钮（右下）
        var chiliBtn = {
            x: screenWidth - buttonPadding - buttonSize,
            y: buttonY,
            width: buttonSize,
            height: buttonSize
        };
        
        // 检查冰冻按钮
        if (x >= freezeBtn.x && x <= freezeBtn.x + freezeBtn.width &&
            y >= freezeBtn.y && y <= freezeBtn.y + freezeBtn.height) {
            self.usePlayerPowerup('freeze');
            return true;
        }
        
        // 检查辣椒按钮
        if (x >= chiliBtn.x && x <= chiliBtn.x + chiliBtn.width &&
            y >= chiliBtn.y && y <= chiliBtn.y + chiliBtn.height) {
            self.usePlayerPowerup('chili');
            return true;
        }
        
        return false;
    };

    /**
     * 玩家使用道具
     * @param {string} powerupType 道具类型 'freeze' 或 'chili'
     */
    self.usePlayerPowerup = function(powerupType) {
        if (powerupType === 'freeze') {
            if (self.player.useFreeze()) {
                // 对对手施加冰冻
                self.opponent.applyFreeze();
                // 播放冰冻音效和特效
                AudioManager.playPickup();  // 使用道具音
                EffectsManager.addFloatingText('❄️ 冰冻!', CONFIG.Screen.width / 2, 100, '#00BCD4', 24);
                EffectsManager.addFlash(CONFIG.Screen.width / 2, CONFIG.Screen.height * 0.25, 100, '#00BCD4', 0.3);
            } else {
                // 冷却中
                EffectsManager.addFloatingText('冷却中...', CONFIG.Screen.width / 2 - 150, CONFIG.Screen.height - 80, '#999', 14);
            }
        } else if (powerupType === 'chili') {
            if (self.player.useChili()) {
                // 对对手施加致盲
                self.opponent.applyBlind();
                // 播放辣椒音效和特效
                AudioManager.playPickup();  // 使用道具音
                EffectsManager.addFloatingText('🌶️ 辣椒!', CONFIG.Screen.width / 2, 100, '#F44336', 24);
                EffectsManager.addFlash(CONFIG.Screen.width / 2, CONFIG.Screen.height * 0.25, 100, '#F44336', 0.3);
            } else {
                // 冷却中
                EffectsManager.addFloatingText('冷却中...', CONFIG.Screen.width / 2 + 150, CONFIG.Screen.height - 80, '#999', 14);
            }
        }
    };

    /**
     * AI使用道具
     * @param {string} powerupType 道具类型
     */
    self.useOpponentPowerup = function(powerupType) {
        if (powerupType === 'freeze') {
            if (self.opponent.useFreeze()) {
                self.player.applyFreeze();
            }
        } else if (powerupType === 'chili') {
            if (self.opponent.useChili()) {
                self.player.applyBlind();
            }
        }
    };

    // ==================== 游戏结果 ====================
    
    /**
     * 获取游戏结果
     * @returns {object} {winner, playerMoney, opponentMoney}
     */
    self.getResult = function() {
        var playerMoney = self.player.money;
        var opponentMoney = self.opponent.money;
        var winner;
        
        if (playerMoney > opponentMoney) {
            winner = 'player';
        } else if (opponentMoney > playerMoney) {
            winner = 'opponent';
        } else {
            winner = 'tie';
        }
        
        return {
            winner: winner,
            playerMoney: playerMoney,
            opponentMoney: opponentMoney
        };
    };

    /**
     * 重新开始游戏
     */
    self.restart = function() {
        self.init();
    };

    return self;
})();

