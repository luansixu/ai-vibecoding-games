/**
 * CookingDash 2v2模式游戏逻辑
 * 管理4个餐车、共享订单、队伍收益
 */

var Game2v2 = (function() {
    var self = {};

    // ==================== 游戏状态 ====================
    self.state = 'loading';  // loading, countdown, playing, sprint, gameover
    self.gameTimer = 0;      // 游戏剩余时间
    self.countdownTimer = 0;

    // ==================== 队伍和玩家 ====================
    // 我方队伍
    self.playerCart = null;      // 玩家餐车
    self.allyCart = null;        // 队友餐车（AI）
    
    // 敌方队伍
    self.enemy1Cart = null;      // 敌方1餐车（AI）
    self.enemy2Cart = null;      // 敌方2餐车（AI）

    // 队伍分数
    self.teamScores = {
        player: { total: 0, playerContrib: 0, allyContrib: 0 },
        enemy: { total: 0, enemy1Contrib: 0, enemy2Contrib: 0 }
    };

    // ==================== 共享订单 ====================
    self.sharedOrder = {
        active: false,
        timer: 0,
        playerItem: null,       // 玩家需要做的菜品
        allyItem: null,         // 队友需要做的菜品
        playerCompleted: false,
        allyCompleted: false,
        enemyOrder: null        // 敌方的共享订单
    };

    // 冲刺阶段标记
    self.isSprintPhase = false;

    // ==================== 餐车类 ====================
    
    /**
     * 餐车类 - 包含独立的玩家、设施、顾客
     */
    function Cart(id, isPlayerControlled, teamType) {
        this.id = id;
        this.isPlayerControlled = isPlayerControlled;  // 是否由玩家控制
        this.teamType = teamType;  // 'player' 或 'enemy'
        
        // 创建餐车内的玩家（使用2v2地图配置）
        this.player = new Player(false);
        
        // 设置2v2专用出生点
        var mapConfig = CONFIG.Mode2v2.map;
        var spawn = mapConfig.spawnPoint;
        this.player.gridCol = spawn[0];
        this.player.gridRow = spawn[1];
        var pixelPos = self.gridToPixel2v2(spawn[0], spawn[1]);
        this.player.x = pixelPos.x;
        this.player.y = pixelPos.y;
        
        // 重写setMoveTarget以使用2v2寻路
        var player = this.player;
        player.setMoveTarget = function(col, row, station) {
            console.log('setMoveTarget: 目标(' + col + ',' + row + '), 当前位置(' + this.gridCol + ',' + this.gridRow + ')');
            
            var path = self.findPath2v2(this.gridCol, this.gridRow, col, row);
            console.log('生成路径:', JSON.stringify(path));
            
            if (path && path.length > 0) {
                // 如果第一个路径点就是当前位置，跳过它
                if (path[0].col === this.gridCol && path[0].row === this.gridRow) {
                    path.shift();
                    console.log('跳过当前位置，剩余路径:', JSON.stringify(path));
                }
                this.path = path;
                this.interactTarget = station || null;
                if (path.length > 0) {
                    this.startMoveToNextCell2v2();
                    console.log('开始移动到:', path[0].col, path[0].row);
                } else {
                    // 已经在目标位置，直接设置交互目标
                    console.log('已在交互位置，等待交互');
                }
            } else {
                console.log('无法生成路径');
            }
        };
        
        // 重写startMoveToNextCell以使用2v2坐标转换
        player.startMoveToNextCell2v2 = function() {
            if (this.path.length === 0) {
                this.isMoving = false;
                return;
            }
            var nextCell = this.path[0];
            this.targetCol = nextCell.col;
            this.targetRow = nextCell.row;
            this.moveFromX = this.x;
            this.moveFromY = this.y;
            var targetPixel = self.gridToPixel2v2(nextCell.col, nextCell.row);
            this.moveToX = targetPixel.x;
            this.moveToY = targetPixel.y;
            this.moveProgress = 0;
            this.isMoving = true;
        };
        
        // 重写update中的移动逻辑
        var originalUpdate = player.update.bind(player);
        player.update = function(dt) {
            // 更新冰冻状态
            if (this.isFrozen) {
                this.frozenTimer -= dt;
                if (this.frozenTimer <= 0) {
                    this.isFrozen = false;
                    this.frozenTimer = 0;
                }
            }
            
            // 更新致盲状态
            if (this.isBlinded) {
                this.blindedTimer -= dt;
                if (this.blindedTimer <= 0) {
                    this.isBlinded = false;
                    this.blindedTimer = 0;
                }
            }
            
            // 更新道具冷却
            if (!this.powerups.freeze.ready) {
                this.powerups.freeze.cooldownTimer -= dt;
                if (this.powerups.freeze.cooldownTimer <= 0) {
                    this.powerups.freeze.ready = true;
                }
            }
            if (!this.powerups.chili.ready) {
                this.powerups.chili.cooldownTimer -= dt;
                if (this.powerups.chili.cooldownTimer <= 0) {
                    this.powerups.chili.ready = true;
                }
            }
            
            if (this.isFrozen) return;
            
            // 更新移动
            if (this.isMoving) {
                var speed = CONFIG.Player.moveSpeed;
                this.moveProgress += speed * dt;
                
                if (this.moveProgress >= 1) {
                    this.moveProgress = 1;
                    this.x = this.moveToX;
                    this.y = this.moveToY;
                    this.gridCol = this.targetCol;
                    this.gridRow = this.targetRow;
                    this.path.shift();
                    
                    if (this.path.length > 0) {
                        this.startMoveToNextCell2v2();
                    } else {
                        this.isMoving = false;
                    }
                } else {
                    this.x = Utils.lerp(this.moveFromX, this.moveToX, this.moveProgress);
                    this.y = Utils.lerp(this.moveFromY, this.moveToY, this.moveProgress);
                }
            }
        };
        
        // 创建餐车内的设施
        this.stations = self.createStations();
        
        // 初始化餐桌顾客
        this.initTables();
        
        // 餐车个人收益
        this.money = 0;
        
        // 飞行动画队列（菜品飞向共享订单）
        this.flyingItems = [];
    }
    
    /**
     * 初始化餐桌顾客
     */
    Cart.prototype.initTables = function() {
        var tableIndex = 0;
        var staggerDelays = CONFIG.Customer.stagger.initialDelays;
        
        for (var i = 0; i < this.stations.length; i++) {
            var station = this.stations[i];
            if (station instanceof Table) {
                station.respawnTimer = staggerDelays[tableIndex % staggerDelays.length];
                tableIndex++;
            }
        }
    };
    
    /**
     * 更新餐车
     */
    Cart.prototype.update = function(dt) {
        // 更新玩家
        this.player.update(dt);
        
        // 更新设施
        for (var i = 0; i < this.stations.length; i++) {
            this.stations[i].update(dt);
        }
        
        // 检查交互
        self.checkPlayerInteraction(this.player, this.stations, this);
        
        // 更新飞行物品动画
        this.updateFlyingItems(dt);
    };
    
    /**
     * 更新飞行物品动画
     */
    Cart.prototype.updateFlyingItems = function(dt) {
        for (var i = this.flyingItems.length - 1; i >= 0; i--) {
            var item = this.flyingItems[i];
            item.progress += dt * 2;  // 0.5秒飞行时间
            
            if (item.progress >= 1) {
                // 动画结束，触发共享订单交付
                self.onSharedOrderItemDelivered(this, item.itemId);
                this.flyingItems.splice(i, 1);
            }
        }
    };
    
    /**
     * 添加飞行物品动画
     */
    Cart.prototype.addFlyingItem = function(itemId, startX, startY) {
        this.flyingItems.push({
            itemId: itemId,
            startX: startX,
            startY: startY,
            progress: 0
        });
    };

    // ==================== 初始化 ====================
    
    /**
     * 初始化2v2游戏
     */
    self.init = function() {
        // 【重要】覆盖全局交互检查函数，使用2v2版本
        EntityInteraction.canInteract = function(playerCol, playerRow, targetCol, targetRow) {
            return self.canInteract2v2(playerCol, playerRow, targetCol, targetRow);
        };
        
        // 创建4个餐车
        self.playerCart = new Cart('player', true, 'player');
        self.allyCart = new Cart('ally', false, 'player');
        self.enemy1Cart = new Cart('enemy1', false, 'enemy');
        self.enemy2Cart = new Cart('enemy2', false, 'enemy');
        
        // 重置分数
        self.teamScores = {
            player: { total: 0, playerContrib: 0, allyContrib: 0 },
            enemy: { total: 0, enemy1Contrib: 0, enemy2Contrib: 0 }
        };
        
        // 重置共享订单
        self.sharedOrder = {
            active: false,
            timer: 0,
            playerItem: null,
            allyItem: null,
            playerCompleted: false,
            allyCompleted: false,
            enemyOrder: null
        };
        
        self.isSprintPhase = false;
        
        // 设置游戏时间
        self.gameTimer = CONFIG.Game.duration;
        self.countdownTimer = CONFIG.Game.countdownStart;
        
        self.state = 'countdown';
    };

    /**
     * 创建一套设施（使用2v2专用配置）
     */
    self.createStations = function() {
        var stations = [];
        // 使用2v2专用的设施配置
        var stationConfigs = CONFIG.Mode2v2.stations;
        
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
                
                // 【重要】用2v2的坐标转换重新计算像素位置
                var pixelPos = self.gridToPixel2v2(station.col, station.row);
                station.x = pixelPos.x;
                station.y = pixelPos.y;
                
                stations.push(station);
            }
        }
        
        return stations;
    };

    // ==================== 2v2专用工具函数 ====================
    
    /**
     * 2v2地图：格子坐标转像素坐标
     */
    self.gridToPixel2v2 = function(col, row) {
        var mapConfig = CONFIG.Mode2v2.map;
        var cellSize = mapConfig.cellSize;
        var offsetX = mapConfig.offsetX;
        var offsetY = mapConfig.offsetY;
        return {
            x: offsetX + (col - 1) * cellSize + cellSize / 2,
            y: offsetY + (row - 1) * cellSize + cellSize / 2
        };
    };
    
    /**
     * 2v2地图：像素坐标转格子坐标
     */
    self.pixelToGrid2v2 = function(x, y) {
        var mapConfig = CONFIG.Mode2v2.map;
        var cellSize = mapConfig.cellSize;
        var offsetX = mapConfig.offsetX;
        var offsetY = mapConfig.offsetY;
        var col = Math.floor((x - offsetX) / cellSize) + 1;
        var row = Math.floor((y - offsetY) / cellSize) + 1;
        return { col: col, row: row };
    };
    
    /**
     * 2v2地图：检查格子是否可行走
     */
    self.isWalkable2v2 = function(col, row) {
        var walkable = CONFIG.Mode2v2.map.walkableCells;
        for (var i = 0; i < walkable.length; i++) {
            if (walkable[i][0] === col && walkable[i][1] === row) {
                return true;
            }
        }
        return false;
    };
    
    /**
     * 2v2地图：检查是否可以与目标交互（仅四方向）
     */
    self.canInteract2v2 = function(playerCol, playerRow, targetCol, targetRow) {
        var dx = Math.abs(targetCol - playerCol);
        var dy = Math.abs(targetRow - playerRow);
        
        // 仅四方向相邻（上下左右）
        if (dx + dy === 1) return true;
        
        return false;
    };
    
    /**
     * 2v2地图：A*寻路
     */
    self.findPath2v2 = function(startCol, startRow, endCol, endRow) {
        console.log('findPath2v2: 从(' + startCol + ',' + startRow + ') 到(' + endCol + ',' + endRow + ')');
        
        // 如果起点就是终点
        if (startCol === endCol && startRow === endRow) {
            console.log('起点即终点');
            return [{ col: endCol, row: endRow }];
        }
        
        // 如果终点不可行走，找最近的可交互位置
        if (!self.isWalkable2v2(endCol, endRow)) {
            console.log('终点(' + endCol + ',' + endRow + ')不可行走，寻找交互位置');
            var interactPos = self.getInteractPositions2v2(endCol, endRow);
            console.log('可交互位置:', JSON.stringify(interactPos));
            
            if (interactPos.length === 0) {
                console.log('没有可交互位置！');
                return null;
            }
            
            var nearestPos = null;
            var nearestDist = Infinity;
            for (var i = 0; i < interactPos.length; i++) {
                var dist = Math.abs(startCol - interactPos[i].col) + Math.abs(startRow - interactPos[i].row);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestPos = interactPos[i];
                }
            }
            if (nearestPos) {
                console.log('最近交互位置:', nearestPos.col, nearestPos.row);
                endCol = nearestPos.col;
                endRow = nearestPos.row;
            }
        }
        
        // 简化寻路：因为只有1列通道，直接沿着通道走
        var path = [];
        var currentRow = startRow;
        
        while (currentRow !== endRow) {
            if (currentRow < endRow) currentRow++;
            else currentRow--;
            path.push({ col: 2, row: currentRow });  // 通道始终是第2列
        }
        
        console.log('最终路径:', JSON.stringify(path));
        return path.length > 0 ? path : [{ col: endCol, row: endRow }];
    };
    
    /**
     * 2v2地图：获取可交互位置（仅四方向）
     */
    self.getInteractPositions2v2 = function(stationCol, stationRow) {
        var positions = [];
        // 仅四方向：上、下、左、右
        var directions = [[0, -1], [0, 1], [-1, 0], [1, 0]];
        
        for (var i = 0; i < directions.length; i++) {
            var newCol = stationCol + directions[i][0];
            var newRow = stationRow + directions[i][1];
            if (self.isWalkable2v2(newCol, newRow)) {
                positions.push({ col: newCol, row: newRow });
            }
        }
        
        return positions;
    };

    // ==================== 游戏更新 ====================
    
    /**
     * 更新游戏逻辑
     */
    self.update = function(dt) {
        if (self.state === 'countdown') {
            self.countdownTimer -= dt;
            if (self.countdownTimer <= 0) {
                self.state = 'playing';
            }
        } else if (self.state === 'playing' || self.state === 'sprint') {
            self.gameTimer -= dt;
            
            // 检查进入冲刺阶段
            if (!self.isSprintPhase && self.gameTimer <= CONFIG.Mode2v2.sprintPhase.startTime) {
                self.enterSprintPhase();
            }
            
            // 更新共享订单
            if (self.sharedOrder.active) {
                self.updateSharedOrder(dt);
            }
            
            if (self.gameTimer <= 0) {
                self.gameTimer = 0;
                self.state = 'gameover';
                return;
            }
            
            // 检查玩家餐车的警告（烧焦、顾客即将离开）
            self.checkWarnings(self.playerCart, dt);
            
            // 更新4个餐车
            self.playerCart.update(dt);
            
            // AI控制的餐车
            AI2v2.updateCart(dt, self.allyCart);
            AI2v2.updateCart(dt, self.enemy1Cart);
            AI2v2.updateCart(dt, self.enemy2Cart);
        }
    };

    // 警告状态跟踪（避免重复播放音效）
    var warningStates = {
        burnWarning: {},      // { stationId: lastWarnTime }
        customerWarning: {},  // { tableIndex: lastWarnTime }
        burntPlayed: {}       // { stationId: true }
    };
    
    /**
     * 检查并触发警告音效
     */
    self.checkWarnings = function(cart, dt) {
        var now = Date.now();
        
        for (var i = 0; i < cart.stations.length; i++) {
            var station = cart.stations[i];
            
            // 烤架烧焦警告
            if (station.type === 'grill') {
                var stationId = cart.id + '_grill';
                
                if (station.state === 'ready') {
                    var burnRemaining = Math.ceil(station.burnDelay * (1 - station.getBurnProgress()));
                    
                    // 剩余2秒时警告（每1.5秒播放一次）
                    if (burnRemaining <= 2 && burnRemaining > 0) {
                        var lastWarn = warningStates.burnWarning[stationId] || 0;
                        if (now - lastWarn > 1500) {
                            AudioManager.playBurnWarning();
                            warningStates.burnWarning[stationId] = now;
                        }
                    }
                } else if (station.state === 'burnt') {
                    // 烧焦时播放一次音效
                    if (!warningStates.burntPlayed[stationId]) {
                        AudioManager.playBurnt();
                        warningStates.burntPlayed[stationId] = true;
                        
                        // 添加烧焦特效
                        var effectPos = self.getEffectScreenPos(cart, station.x, station.y);
                        EffectsManager.addErrorText('烧焦了!', effectPos.x, effectPos.y - 20);
                    }
                } else {
                    // 重置烧焦状态
                    warningStates.burntPlayed[stationId] = false;
                }
            }
            
            // 顾客即将离开警告
            if (station.type === 'table' && station.state === 'ordering') {
                var tableId = cart.id + '_table' + station.tableIndex;
                var patienceRemaining = Math.ceil(station.patienceTimer);
                
                // 剩余5秒时警告（每2秒播放一次）
                if (patienceRemaining <= 5 && patienceRemaining > 0) {
                    var lastWarn2 = warningStates.customerWarning[tableId] || 0;
                    if (now - lastWarn2 > 2000) {
                        AudioManager.playCustomerWarning();
                        warningStates.customerWarning[tableId] = now;
                    }
                }
            }
        }
    };

    /**
     * 进入冲刺阶段
     */
    self.enterSprintPhase = function() {
        self.isSprintPhase = true;
        self.state = 'sprint';
        
        // 触发共享订单
        self.triggerSharedOrder();
    };

    /**
     * 触发共享订单
     */
    self.triggerSharedOrder = function() {
        var possibleItems = CONFIG.Mode2v2.sharedOrder.possibleItems;
        
        // 随机选择两个不同的菜品
        var items = Utils.shuffle(possibleItems.slice());
        
        // 播放共享订单出现音效和特效
        AudioManager.playSharedOrderAppear();
        EffectsManager.addSharedOrderAppear();
        
        self.sharedOrder = {
            active: true,
            timer: CONFIG.Mode2v2.sharedOrder.duration,
            playerItem: items[0],
            allyItem: items[1] || items[0],
            playerCompleted: false,
            allyCompleted: false,
            // 敌方的共享订单（随机分配）
            enemyOrder: {
                enemy1Item: items[1] || items[0],
                enemy2Item: items[0],
                enemy1Completed: false,
                enemy2Completed: false
            }
        };
    };

    /**
     * 更新共享订单
     */
    self.updateSharedOrder = function(dt) {
        self.sharedOrder.timer -= dt;
        
        // 提前完成检查已移到onSharedOrderItemDelivered中
        
        // 超时结算
        if (self.sharedOrder.timer <= 0) {
            // 检查我方是否部分完成或全部未完成
            var playerDone = self.sharedOrder.playerCompleted === true;
            var allyDone = self.sharedOrder.allyCompleted === true;
            
            if (!playerDone || !allyDone) {
                // 我方没有全部完成：播放失败音效
                if (!playerDone && !allyDone) {
                    // 双方都没完成
                    AudioManager.playSharedOrderFail();
                    EffectsManager.addSharedOrderFail();
                } else {
                    // 只有一方完成，给部分奖励但显示遗憾提示
                    EffectsManager.addFloatingText('部分完成...', CONFIG.Screen.width / 2, CONFIG.Screen.height / 2, '#FFA500', 20);
                }
            }
            
            self.settleSharedOrder('player', false);
            self.settleSharedOrder('enemy', false);
            self.sharedOrder.active = false;
        }
    };

    /**
     * 结算共享订单
     */
    self.settleSharedOrder = function(team, isEarly) {
        var config = CONFIG.Mode2v2.sharedOrder;
        var bonusRate = config.bonusRate;  // 0.9 = 90%加成
        
        if (team === 'player') {
            var playerDone = self.sharedOrder.playerCompleted;
            var allyDone = self.sharedOrder.allyCompleted;
            
            if (playerDone && allyDone) {
                // ===== 双方都完成：大成功！=====
                var playerItemPrice = self.getItemPrice(self.sharedOrder.playerItem);
                var allyItemPrice = self.getItemPrice(self.sharedOrder.allyItem);
                
                var playerBonus = Math.floor(playerItemPrice * (1 + bonusRate));
                var allyBonus = Math.floor(allyItemPrice * (1 + bonusRate));
                var totalBonus = playerBonus + allyBonus;
                
                self.addTeamMoney('player', 'player', playerBonus);
                self.addTeamMoney('player', 'ally', allyBonus);
                
                self.sharedOrder.playerCompleted = 'settled';
                self.sharedOrder.allyCompleted = 'settled';
                
                // 播放胜利音效和庆祝特效
                AudioManager.playSharedOrderComplete();
                EffectsManager.addSharedOrderComplete(totalBonus);
                
            } else if (!isEarly) {
                // ===== 超时结算 =====
                if (playerDone && !allyDone) {
                    // 仅玩家完成
                    var price1 = self.getItemPrice(self.sharedOrder.playerItem);
                    self.addTeamMoney('player', 'player', price1);
                    
                    // 部分成功音效和特效
                    AudioManager.playSharedOrderFail();
                    EffectsManager.addSharedOrderPartialSuccess('你', price1);
                    
                } else if (!playerDone && allyDone) {
                    // 仅队友完成
                    var price2 = self.getItemPrice(self.sharedOrder.allyItem);
                    self.addTeamMoney('player', 'ally', price2);
                    
                    // 部分成功音效和特效
                    AudioManager.playSharedOrderFail();
                    EffectsManager.addSharedOrderPartialSuccess('队友', price2);
                    
                } else {
                    // ===== 双方都没完成：完全失败 =====
                    AudioManager.playSharedOrderFail();
                    EffectsManager.addSharedOrderFail(false, 0);
                }
            }
        } else if (team === 'enemy') {
            var eo = self.sharedOrder.enemyOrder;
            if (!eo) return;
            
            if (eo.enemy1Completed && eo.enemy2Completed) {
                var e1Price = self.getItemPrice(eo.enemy1Item);
                var e2Price = self.getItemPrice(eo.enemy2Item);
                
                self.addTeamMoney('enemy', 'enemy1', Math.floor(e1Price * (1 + bonusRate)));
                self.addTeamMoney('enemy', 'enemy2', Math.floor(e2Price * (1 + bonusRate)));
                
                eo.enemy1Completed = 'settled';
                eo.enemy2Completed = 'settled';
            } else if (!isEarly) {
                if (eo.enemy1Completed && !eo.enemy2Completed) {
                    self.addTeamMoney('enemy', 'enemy1', self.getItemPrice(eo.enemy1Item));
                } else if (!eo.enemy1Completed && eo.enemy2Completed) {
                    self.addTeamMoney('enemy', 'enemy2', self.getItemPrice(eo.enemy2Item));
                }
            }
        }
    };

    /**
     * 获取物品对应的价格
     */
    self.getItemPrice = function(itemId) {
        for (var key in CONFIG.Orders) {
            if (CONFIG.Orders[key].requiredItem === itemId) {
                return CONFIG.Orders[key].basePrice;
            }
        }
        return 0;
    };

    /**
     * 添加队伍金钱
     */
    self.addTeamMoney = function(team, contributor, amount) {
        if (team === 'player') {
            self.teamScores.player.total += amount;
            if (contributor === 'player') {
                self.teamScores.player.playerContrib += amount;
                self.playerCart.money += amount;
            } else {
                self.teamScores.player.allyContrib += amount;
                self.allyCart.money += amount;
            }
        } else {
            self.teamScores.enemy.total += amount;
            if (contributor === 'enemy1') {
                self.teamScores.enemy.enemy1Contrib += amount;
                self.enemy1Cart.money += amount;
            } else {
                self.teamScores.enemy.enemy2Contrib += amount;
                self.enemy2Cart.money += amount;
            }
        }
    };

    /**
     * 检查玩家交互（重写以支持共享订单和2v2地图）
     */
    self.checkPlayerInteraction = function(player, stations, cart) {
        if (!player.isMoving && player.interactTarget) {
            var target = player.interactTarget;
            
            // 使用2v2专用的交互判定
            if (self.canInteract2v2(player.gridCol, player.gridRow, target.col, target.row)) {
                if (player.isFrozen) {
                    player.interactTarget = null;
                    return;
                }
                
                // 记录交互前状态
                var wasProcessingStation = (target instanceof Grill || target instanceof ChoppingBoard);
                var hadReadyItem = wasProcessingStation && target.state === 'ready';
                var readyItemId = hadReadyItem ? target.currentItem : null;
                var wasMoneyTable = (target instanceof Table && target.state === 'money');
                var wasOrderingTable = (target instanceof Table && target.state === 'ordering');
                var moneyBefore = player.money;
                var inventoryBefore = player.inventory.slice();  // 复制数组
                var wasSourceStation = (target.type === 'source');
                var wasTrash = (target.type === 'trash');
                var wasEmptyGrill = (target instanceof Grill && target.state === 'empty');
                var wasEmptyBoard = (target instanceof ChoppingBoard && target.state === 'empty');
                
                // 执行交互
                var success = target.interact(player);
                
                // 计算特效位置（转换为屏幕坐标）
                var effectPos = self.getEffectScreenPos(cart, target.x, target.y);
                
                // 只有玩家餐车才播放音效和特效（让玩家专注自己的操作）
                var isPlayerCart = cart.isPlayerControlled;
                
                if (success) {
                    // ===== 成功：音效和特效反馈 =====
                    
                    // 从原料站拿取
                    if (wasSourceStation) {
                        if (isPlayerCart) {
                            AudioManager.playPickup();
                            var itemConfig = CONFIG.Items[target.outputItem];
                            EffectsManager.addPickupParticles(effectPos.x, effectPos.y, itemConfig.bgColor);
                            EffectsManager.addFloatingText('拿取', effectPos.x, effectPos.y - 20, '#FFF', 14);
                        }
                    }
                    
                    // 从加工台取出成品
                    if (hadReadyItem && readyItemId) {
                        if (isPlayerCart) {
                            AudioManager.playProcessComplete();
                            EffectsManager.addSuccessParticles(effectPos.x, effectPos.y, 6);
                            var itemName = CONFIG.Items[readyItemId] ? CONFIG.Items[readyItemId].label : '';
                            EffectsManager.addFloatingText(itemName + '完成!', effectPos.x, effectPos.y - 20, '#4CAF50', 16);
                        }
                        self.checkSharedOrderItem(cart, readyItemId, player);
                    }
                    
                    // 放入加工台
                    if (wasEmptyGrill || wasEmptyBoard) {
                        if (isPlayerCart) {
                            AudioManager.playPutDown();
                            EffectsManager.addFlash(effectPos.x, effectPos.y, 20, '#FFA726', 0.2);
                        }
                    }
                    
                    // 上菜成功
                    if (wasOrderingTable && target.state === 'eating') {
                        if (isPlayerCart) {
                            AudioManager.playServeSuccess();
                            EffectsManager.addSuccessText('上菜成功!', effectPos.x, effectPos.y - 30);
                        }
                    }
                    
                    // 收取金币
                    if (wasMoneyTable) {
                        var moneyCollected = player.money - moneyBefore;
                        if (moneyCollected > 0) {
                            if (isPlayerCart) {
                                AudioManager.playCoinCollect();
                                EffectsManager.addMoneyText(moneyCollected, effectPos.x, effectPos.y - 20);
                            }
                            self.addTeamMoney(cart.teamType, cart.id, moneyCollected);
                        }
                    }
                    
                    // 丢垃圾
                    if (wasTrash) {
                        if (isPlayerCart) {
                            AudioManager.playTrash();
                            EffectsManager.addFloatingText('丢弃', effectPos.x, effectPos.y - 20, '#9E9E9E', 14);
                        }
                    }
                } else {
                    // ===== 失败：错误反馈（只对玩家餐车） =====
                    if (isPlayerCart) {
                        // 尝试从原料站拿取但手满
                        if (wasSourceStation && !player.hasEmptySlot()) {
                            AudioManager.playError();
                            EffectsManager.addErrorText('手已满!', effectPos.x, effectPos.y - 20);
                            EffectsManager.addShake('playerHands');
                        }
                        
                        // 尝试从加工台取出但手满
                        if (hadReadyItem && !player.hasEmptySlot()) {
                            AudioManager.playError();
                            EffectsManager.addErrorText('手已满!', effectPos.x, effectPos.y - 20);
                            EffectsManager.addShake('playerHands');
                        }
                    }
                }
            }
            
            player.interactTarget = null;
        }
    };
    
    /**
     * 获取特效在屏幕上的位置
     */
    self.getEffectScreenPos = function(cart, localX, localY) {
        var cartBounds = self.getCartBounds(cart.id);
        var scale = CONFIG.Mode2v2.cartScale;
        var labelHeight = 22;
        
        return {
            x: cartBounds.x + 3 + localX * scale,
            y: cartBounds.y + 3 + labelHeight + localY * scale
        };
    };
    
    /**
     * 获取指定餐车的屏幕边界
     */
    self.getCartBounds = function(cartId) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var cartWidth = CONFIG.Mode2v2.cartWidth;
        var cartHeight = CONFIG.Mode2v2.cartHeight;
        var sharedHeight = CONFIG.Mode2v2.sharedOrderHeight;
        var topPadding = CONFIG.Mode2v2.topPadding || 50;
        
        var midY = screenHeight / 2;
        var gapX = (screenWidth - cartWidth * 2) / 3;
        var cart1X = gapX;
        var cart2X = gapX * 2 + cartWidth;
        var topRowY = topPadding;
        var bottomRowY = midY + sharedHeight / 2;
        
        switch (cartId) {
            case 'player':
                return { x: cart1X, y: bottomRowY, width: cartWidth, height: cartHeight };
            case 'ally':
                return { x: cart2X, y: bottomRowY, width: cartWidth, height: cartHeight };
            case 'enemy1':
                return { x: cart1X, y: topRowY, width: cartWidth, height: cartHeight };
            case 'enemy2':
                return { x: cart2X, y: topRowY, width: cartWidth, height: cartHeight };
            default:
                return { x: 0, y: 0, width: cartWidth, height: cartHeight };
        }
    };

    /**
     * 检查取出的物品是否匹配共享订单
     */
    self.checkSharedOrderItem = function(cart, itemId, player) {
        if (!self.sharedOrder.active) return;
        
        // 检查是否是共享订单需要的物品
        var neededItem = null;
        var isPlayerCart = cart.id === 'player';
        var isAllyCart = cart.id === 'ally';
        var isEnemy1Cart = cart.id === 'enemy1';
        var isEnemy2Cart = cart.id === 'enemy2';
        
        if (isPlayerCart && itemId === self.sharedOrder.playerItem && !self.sharedOrder.playerCompleted) {
            neededItem = 'player';
        } else if (isAllyCart && itemId === self.sharedOrder.allyItem && !self.sharedOrder.allyCompleted) {
            neededItem = 'ally';
        } else if (isEnemy1Cart && self.sharedOrder.enemyOrder) {
            var eo = self.sharedOrder.enemyOrder;
            if (itemId === eo.enemy1Item && !eo.enemy1Completed) {
                neededItem = 'enemy1';
            }
        } else if (isEnemy2Cart && self.sharedOrder.enemyOrder) {
            var eo2 = self.sharedOrder.enemyOrder;
            if (itemId === eo2.enemy2Item && !eo2.enemy2Completed) {
                neededItem = 'enemy2';
            }
        }
        
        // 如果匹配，从玩家手中移除物品并添加飞行动画
        if (neededItem) {
            var slotIndex = player.hasItem(itemId);
            if (slotIndex !== -1) {
                player.removeItem(slotIndex);
                cart.addFlyingItem(itemId, player.x, player.y);
            }
        }
    };

    /**
     * 共享订单物品到达时触发
     */
    self.onSharedOrderItemDelivered = function(cart, itemId) {
        if (!self.sharedOrder.active) return;
        
        var screenWidth = CONFIG.Screen.width;
        var midY = CONFIG.Screen.height / 2;
        var isPlayerTeam = (cart.id === 'player' || cart.id === 'ally');
        
        if (cart.id === 'player') {
            self.sharedOrder.playerCompleted = true;
            // 玩家完成：播放确认音效和特效
            AudioManager.playSharedOrderPartComplete();
            EffectsManager.addSharedOrderPartComplete(screenWidth / 4, midY, '你');
        } else if (cart.id === 'ally') {
            self.sharedOrder.allyCompleted = true;
            // 队友完成也给玩家提示
            EffectsManager.addSharedOrderPartComplete(screenWidth / 4 + 100, midY, '队友');
        } else if (cart.id === 'enemy1' && self.sharedOrder.enemyOrder) {
            self.sharedOrder.enemyOrder.enemy1Completed = true;
        } else if (cart.id === 'enemy2' && self.sharedOrder.enemyOrder) {
            self.sharedOrder.enemyOrder.enemy2Completed = true;
        }
        
        // 检查我方是否双方都完成
        if (isPlayerTeam && self.sharedOrder.playerCompleted === true && self.sharedOrder.allyCompleted === true) {
            // 双方都完成：播放庆祝音效和特效
            AudioManager.playSharedOrderComplete();
            EffectsManager.addSharedOrderComplete();
            // 立即结算
            self.settleSharedOrder('player', true);
        }
        
        // 检查敌方是否双方都完成
        if (!isPlayerTeam && self.sharedOrder.enemyOrder) {
            var eo = self.sharedOrder.enemyOrder;
            if (eo.enemy1Completed === true && eo.enemy2Completed === true) {
                self.settleSharedOrder('enemy', true);
            }
        }
    };

    // ==================== 输入处理 ====================
    
    /**
     * 处理玩家点击
     */
    self.handleTap = function(tapInfo) {
        if (self.state !== 'playing' && self.state !== 'sprint') return;
        
        // 先检查道具按钮点击
        if (self.checkPowerupClick(tapInfo.x, tapInfo.y)) {
            return;
        }
        
        // 处理玩家餐车区域的点击
        var cartBounds = self.getPlayerCartBounds();
        var labelHeight = 22;  // 与renderer2v2保持一致
        var scale = CONFIG.Mode2v2.cartScale;
        
        // 检查点击是否在餐车内容区域（排除标签区域）
        var contentY = cartBounds.y + 3 + labelHeight;
        var contentHeight = cartBounds.height - 6 - labelHeight;
        
        if (tapInfo.x >= cartBounds.x + 3 && tapInfo.x <= cartBounds.x + cartBounds.width - 3 &&
            tapInfo.y >= contentY && tapInfo.y <= contentY + contentHeight) {
            
            // 如果玩家被冰冻，忽略输入
            if (self.playerCart.player.isFrozen) return;
            
            // 转换为餐车内部坐标（考虑边框、标题栏和缩放）
            var localX = (tapInfo.x - cartBounds.x - 3) / scale;
            var localY = (tapInfo.y - contentY) / scale;
            
            // 转换为格子坐标（使用2v2专用函数）
            var gridPos = self.pixelToGrid2v2(localX, localY);
            
            console.log('点击坐标:', tapInfo.x, tapInfo.y, '-> 内部:', localX, localY, '-> 格子:', gridPos.col, gridPos.row);
            
            // 查找点击的设施
            var clickedStation = self.findStationAt(gridPos.col, gridPos.row, self.playerCart.stations);
            
            if (clickedStation) {
                console.log('点击了设施:', clickedStation.type, '位置:', clickedStation.col, clickedStation.row);
                self.playerCart.player.setMoveTarget(clickedStation.col, clickedStation.row, clickedStation);
            } else if (self.isWalkable2v2(gridPos.col, gridPos.row)) {
                console.log('点击了可行走区域');
                self.playerCart.player.setMoveTarget(gridPos.col, gridPos.row, null);
            } else {
                console.log('点击了不可行走区域');
            }
        }
    };

    /**
     * 获取玩家餐车的屏幕边界
     */
    self.getPlayerCartBounds = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var cartWidth = CONFIG.Mode2v2.cartWidth;
        var cartHeight = CONFIG.Mode2v2.cartHeight;
        var sharedHeight = CONFIG.Mode2v2.sharedOrderHeight;
        
        // 与renderer2v2.js中的布局一致
        var midY = screenHeight / 2;
        var gapX = (screenWidth - cartWidth * 2) / 3;
        var cart1X = gapX;
        var bottomRowY = midY + sharedHeight / 2;
        
        return {
            x: cart1X,
            y: bottomRowY,
            width: cartWidth,
            height: cartHeight
        };
    };

    /**
     * 查找设施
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
     * 检查道具点击
     */
    self.checkPowerupClick = function(x, y) {
        // 道具按钮在玩家餐车内右下角
        var cartBounds = self.getPlayerCartBounds();
        var buttonSize = 50;
        var gap = 10;
        var buttonX = cartBounds.x + cartBounds.width - 120;
        var buttonY = cartBounds.y + cartBounds.height - 60;
        
        // 冰冻按钮
        if (x >= buttonX && x <= buttonX + buttonSize && 
            y >= buttonY && y <= buttonY + buttonSize) {
            self.usePlayerPowerup('freeze');
            return true;
        }
        
        // 辣椒按钮
        var chiliX = buttonX + buttonSize + gap;
        if (x >= chiliX && x <= chiliX + buttonSize && 
            y >= buttonY && y <= buttonY + buttonSize) {
            self.usePlayerPowerup('chili');
            return true;
        }
        
        return false;
    };

    /**
     * 使用道具
     */
    self.usePlayerPowerup = function(powerupType) {
        var player = self.playerCart.player;
        
        if (powerupType === 'freeze') {
            if (player.useFreeze()) {
                // 随机命中敌方一人
                var target = Utils.random() < 0.5 ? self.enemy1Cart : self.enemy2Cart;
                target.player.applyFreeze();
            }
        } else if (powerupType === 'chili') {
            if (player.useChili()) {
                var target2 = Utils.random() < 0.5 ? self.enemy1Cart : self.enemy2Cart;
                target2.player.applyBlind();
            }
        }
    };

    // ==================== 收益处理 ====================
    
    /**
     * 处理普通订单收益（由Table调用）
     * 重写以支持队伍收益汇总
     */
    self.onMoneyCollected = function(cart, amount) {
        // 冲刺阶段小费倍率
        if (self.isSprintPhase) {
            amount = Math.floor(amount * CONFIG.Mode2v2.sprintPhase.tipMultiplier);
        }
        
        if (cart.teamType === 'player') {
            self.addTeamMoney('player', cart.id === 'player' ? 'player' : 'ally', amount);
        } else {
            self.addTeamMoney('enemy', cart.id === 'enemy1' ? 'enemy1' : 'enemy2', amount);
        }
    };

    // ==================== 游戏结果 ====================
    
    /**
     * 获取游戏结果
     */
    self.getResult = function() {
        var playerTotal = self.teamScores.player.total;
        var enemyTotal = self.teamScores.enemy.total;
        var winner;
        
        if (playerTotal > enemyTotal) {
            winner = 'player';
        } else if (enemyTotal > playerTotal) {
            winner = 'enemy';
        } else {
            winner = 'tie';
        }
        
        return {
            winner: winner,
            playerTeam: self.teamScores.player,
            enemyTeam: self.teamScores.enemy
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

