/**
 * CookingDash 合作模式AI逻辑
 * 控制AI队友和敌方AI的行为
 */

var AICoop = (function() {
    var self = {};

    // AI决策间隔
    var decisionInterval = 0.5;  // 秒
    var decisionTimers = {};
    
    // 敌方道具使用计时器
    var enemyPowerupTimer = 0;
    var enemyPowerupInterval = 5;  // 每5秒检查一次是否使用道具

    /**
     * 重置AI状态
     */
    self.reset = function() {
        decisionTimers = {};
        enemyPowerupTimer = 0;
    };

    /**
     * 更新AI玩家
     * @param {Player} player AI控制的玩家
     * @param {Object} team 所属队伍
     * @param {number} dt 帧时间
     * @param {string} zone 负责的区域 'A' 或 'B'
     */
    self.updatePlayer = function(player, team, dt, zone) {
        // 初始化计时器
        var playerId = player.zone + '_' + (team.isEnemy ? 'enemy' : 'ally');
        if (!decisionTimers[playerId]) {
            decisionTimers[playerId] = 0;
        }
        
        decisionTimers[playerId] -= dt;
        
        // 敌方AI道具使用检查（只需要一个AI来检查）
        if (team.isEnemy && zone === 'A') {
            self.checkEnemyPowerupUsage(team, dt);
        }
        
        // 如果正在移动或被冰冻，不做决策
        if (player.isMoving || player.isFrozen) {
            return;
        }
        
        // 决策冷却
        if (decisionTimers[playerId] > 0) {
            return;
        }
        
        decisionTimers[playerId] = decisionInterval + Math.random() * 0.3;
        
        // 执行AI决策
        var action = self.decideAction(player, team, zone);
        if (action) {
            self.executeAction(player, team, action);
        }
    };
    
    /**
     * 检查敌方AI是否使用道具
     * @param {Object} enemyTeam 敌方队伍
     * @param {number} dt 帧时间
     */
    self.checkEnemyPowerupUsage = function(enemyTeam, dt) {
        enemyPowerupTimer += dt;
        
        if (enemyPowerupTimer < enemyPowerupInterval) {
            return;
        }
        
        enemyPowerupTimer = 0;
        
        // 30%概率使用道具
        if (Math.random() < 0.3) {
            // 优先使用冰冻
            if (enemyTeam.freezeCooldown <= 0) {
                GameCoop.useEnemyPowerup('freeze');
            } else if (enemyTeam.chiliCooldown <= 0) {
                GameCoop.useEnemyPowerup('chili');
            }
        }
    };

    /**
     * AI决策
     */
    self.decideAction = function(player, team, zone) {
        var tables = zone === 'A' ? team.tablesA : team.tablesB;
        
        // 【最高优先级】检查共享订单（仅对我方队伍）
        var sharedOrderAction = self.checkSharedOrderPriority(player, team, zone);
        if (sharedOrderAction) {
            return sharedOrderAction;
        }
        
        // 优先级1：收取金币（AI可以远程收取自己区域的金币）
        var moneyTable = self.findMoneyTable(tables);
        if (moneyTable) {
            return { type: 'collectMoneyRemote', target: moneyTable };
        }
        
        // 优先级2：取出加工台上的成品（最重要！防止烧焦）
        var readyProcessor = self.findReadyProcessor(team.stations, zone);
        var burningGrill = self.findBurningGrill(team.stations, zone);
        var urgentProcessor = burningGrill || readyProcessor;  // 即将烧焦的优先
        
        if (urgentProcessor) {
            if (player.hasEmptySlot()) {
                // 有空槽位，直接取
                return { type: 'takeFromProcessor', target: urgentProcessor };
            } else {
                // 手满了，需要腾出空间！这是关键逻辑
                // 检查手上的物品，找出可以丢弃/暂存的
                var canClearHand = self.tryMakeRoomInHand(player, team, tables);
                if (canClearHand) {
                    return canClearHand;
                }
            }
        }
        
        // 优先级3：处理手上的无用物品（必须清理干净才能做其他事！）
        // 检查手上所有物品（包括原料、中间产物、成品）
        var allItemsInHand = self.getItemsInHand(player);
        
        if (allItemsInHand.length > 0) {
            // 获取当前顾客需要的所有成品类型
            var neededProducts = self.getAllNeededProducts(tables);
            
            // 统计有用和无用的物品
            var uselessItems = [];
            var usefulItems = [];
            
            for (var h = 0; h < allItemsInHand.length; h++) {
                var itemInfo = allItemsInHand[h];
                // 烧焦的物品一定是无用的
                if (itemInfo.item === 'BurntMeat' || itemInfo.item === 'BurntFries') {
                    uselessItems.push(itemInfo);
                } else if (self.isItemUsefulForNeeds(itemInfo.item, neededProducts)) {
                    usefulItems.push(itemInfo);
                } else {
                    uselessItems.push(itemInfo);
                }
            }
            
            // 【关键】如果有无用物品，必须先全部清理掉，不做其他事情
            if (uselessItems.length > 0) {
                var itemToClear = uselessItems[0];
                
                // 如果是成品，尝试放预制区
                if (self.isFinishedProduct(itemToClear.item)) {
                    var emptyPrepArea = self.findEmptyPrepArea(team.prepAreas);
                    if (emptyPrepArea) {
                        return { type: 'putToPrepArea', target: emptyPrepArea };
                    }
                }
                
                // 其他情况（原料、中间产物、烧焦物品）或预制区满了，丢掉
                var trash = self.findTrash(team.stations);
                if (trash) {
                    return { type: 'trash', target: trash };
                }
                
                // 如果连垃圾桶都找不到，只能等待
                return null;
            }
            
            // 如果手满了但所有物品都"有用"，尝试放成品到预制区腾空间
            if (!player.hasEmptySlot()) {
                for (var p = 0; p < usefulItems.length; p++) {
                    if (self.isFinishedProduct(usefulItems[p].item)) {
                        var emptyPrepArea2 = self.findEmptyPrepArea(team.prepAreas);
                        if (emptyPrepArea2) {
                            return { type: 'putToPrepArea', target: emptyPrepArea2 };
                        }
                    }
                }
            }
        }
        
        // 优先级5：放入原料开始加工（根据共享订单或顾客需求）
        // 首先检查共享订单需要什么
        var sharedOrderNeededItem = self.getSharedOrderNeededItem(team, zone);
        var urgentOrder = self.findUrgentOrder(tables);
        
        // 如果共享订单需要某个物品，优先做它
        var targetNeededItem = sharedOrderNeededItem || (urgentOrder ? urgentOrder.order.requiredItem : null);
        
        if (targetNeededItem) {
            var neededItem = targetNeededItem;
            
            // 根据成品类型确定需要的处理流程
            // CookedMeat: RawMeat -> grill -> CookedMeat
            // ChoppedCelery: RawCelery -> choppingBoard -> ChoppedCelery
            // Fries: RawPotato -> choppingBoard -> PotatoStrips -> grill -> Fries
            
            var processorType, inputItem, sourceItem;
            
            if (neededItem === 'CookedMeat') {
                processorType = 'grill';
                inputItem = 'RawMeat';
                sourceItem = 'RawMeat';
            } else if (neededItem === 'ChoppedCelery') {
                processorType = 'choppingBoard';
                inputItem = 'RawCelery';
                sourceItem = 'RawCelery';
            } else if (neededItem === 'Fries') {
                // 薯条需要两步加工：先切后烤
                // 检查手上是否有土豆条（中间产物）
                if (player.hasItem('PotatoStrips') !== -1) {
                    processorType = 'grill';
                    inputItem = 'PotatoStrips';
                    sourceItem = null;  // 不需要从原料台拿
                } else {
                    processorType = 'choppingBoard';
                    inputItem = 'RawPotato';
                    sourceItem = 'RawPotato';
                }
            } else if (neededItem === 'Coffee') {
                // 咖啡由咖啡机自动生产，AI只需要去咖啡机点击
                var coffeeMachine = self.findCoffeeMachine(team.stations);
                if (coffeeMachine && coffeeMachine.hasCoffee()) {
                    return { type: 'interact', target: coffeeMachine };
                }
                // 如果没有咖啡，跳过，等咖啡机生产
                processorType = null;
            } else {
                // 默认逻辑
                processorType = 'choppingBoard';
                inputItem = 'RawCelery';
                sourceItem = 'RawCelery';
            }
            
            if (processorType) {
                // 检查是否有空闲的加工台
                var idleProcessor = self.findIdleProcessor(team.stations, processorType, zone);
                if (idleProcessor) {
                    // 检查手上是否有原料
                    if (player.hasItem(inputItem) !== -1) {
                        return { type: 'putToProcessor', target: idleProcessor };
                    } else if (player.hasEmptySlot() && sourceItem) {
                        // 去拿原料
                        var sourceStation = self.findSourceStation(team.stations, sourceItem);
                        if (sourceStation) {
                            return { type: 'getFromSource', target: sourceStation };
                        }
                    }
                }
            }
        }
        
        // 优先级6：从预制区取出菜品（如果有顾客需要）
        for (var i = 0; i < team.prepAreas.length; i++) {
            var prepArea = team.prepAreas[i];
            if (prepArea.storedItem) {
                var needingTable2 = self.findNeedingTable(tables, prepArea.storedItem);
                if (needingTable2 && player.hasEmptySlot()) {
                    return { type: 'takeFromPrepArea', target: prepArea };
                }
            }
        }
        
        // 优先级7：丢弃烧焦的食物
        var hasBurntMeat = player.hasItem('BurntMeat') !== -1;
        var hasBurntFries = player.hasItem('BurntFries') !== -1;
        if (hasBurntMeat || hasBurntFries) {
            var trash = self.findTrash(team.stations);
            if (trash) {
                return { type: 'trash', target: trash };
            }
        }
        
        // 优先级8：预备性地拿取原料（只拿顾客需要的！）
        var hasAnyItem = player.inventory[0] !== null || player.inventory[1] !== null;
        if (!hasAnyItem) {
            // 先获取顾客需求，确保只拿有用的原料
            var neededProductsForPrep = self.getAllNeededProducts(tables);
            var anyIdleGrill = self.findIdleProcessor(team.stations, 'grill', zone);
            var anyIdleBoard = self.findIdleProcessor(team.stations, 'choppingBoard', zone);
            
            // 检查是否有顾客需要烤肉
            var needsMeat = neededProductsForPrep.indexOf('CookedMeat') !== -1;
            // 检查是否有顾客需要薯条（薯条需要先切后烤，所以烤架也用得上）
            var needsFries = neededProductsForPrep.indexOf('Fries') !== -1;
            // 检查是否有顾客需要切菜
            var needsCelery = neededProductsForPrep.indexOf('ChoppedCelery') !== -1;
            
            // 如果有烤架空闲且有肉类需求
            if (anyIdleGrill && needsMeat) {
                var meatSource = self.findSourceStation(team.stations, 'RawMeat');
                if (meatSource) {
                    return { type: 'getFromSource', target: meatSource };
                }
            }
            
            // 如果有切菜板空闲且有切菜需求
            if (anyIdleBoard && needsCelery) {
                var celerySource = self.findSourceStation(team.stations, 'RawCelery');
                if (celerySource) {
                    return { type: 'getFromSource', target: celerySource };
                }
            }
            
            // 如果有切菜板空闲且有薯条需求（薯条第一步需要切菜板）
            if (anyIdleBoard && needsFries) {
                var potatoSource = self.findSourceStation(team.stations, 'RawPotato');
                if (potatoSource) {
                    return { type: 'getFromSource', target: potatoSource };
                }
            }
        }
        
        return null;
    };

    /**
     * 执行AI动作
     */
    self.executeAction = function(player, team, action) {
        if (!action || !action.target) return;
        
        // 特殊处理：远程收钱
        if (action.type === 'collectMoneyRemote') {
            GameCoop.collectMoneyRemotely(action.target, player, team);
            return;
        }
        
        player.setMoveTarget(action.target.col, action.target.row, action.target);
    };

    // ==================== 辅助查找函数 ====================
    
    /**
     * 获取玩家手上所有物品
     */
    self.getItemsInHand = function(player) {
        var items = [];
        if (player.inventory[0] !== null) {
            items.push({ item: player.inventory[0], slot: 0 });
        }
        if (player.inventory[1] !== null) {
            items.push({ item: player.inventory[1], slot: 1 });
        }
        return items;
    };
    
    /**
     * 获取当前所有顾客需要的成品类型
     */
    self.getAllNeededProducts = function(tables) {
        var products = [];
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            if (table.state === 'ordering' && table.order) {
                var needed = table.order.requiredItem;
                if (products.indexOf(needed) === -1) {
                    products.push(needed);
                }
            }
        }
        return products;
    };
    
    /**
     * 检查物品是否对当前需求有用
     * @param {string} item 物品ID
     * @param {array} neededProducts 需要的成品列表
     */
    self.isItemUsefulForNeeds = function(item, neededProducts) {
        // 定义物品到成品的映射
        var itemToProduct = {
            // 成品
            'CookedMeat': 'CookedMeat',
            'ChoppedCelery': 'ChoppedCelery',
            'Fries': 'Fries',
            'Coffee': 'Coffee',
            // 原料 -> 成品
            'RawMeat': 'CookedMeat',
            'RawCelery': 'ChoppedCelery',
            'RawPotato': 'Fries',
            // 中间产物
            'PotatoStrips': 'Fries'
        };
        
        var targetProduct = itemToProduct[item];
        if (!targetProduct) return false;
        
        return neededProducts.indexOf(targetProduct) !== -1;
    };
    
    /**
     * 检查是否是成品
     */
    self.isFinishedProduct = function(item) {
        var finishedProducts = ['CookedMeat', 'ChoppedCelery', 'Fries', 'Coffee'];
        return finishedProducts.indexOf(item) !== -1;
    };
    
    /**
     * 尝试腾出手上的空间（当需要取东西但手满时）
     * @returns {object|null} 返回一个动作（放预制区/丢垃圾），或null
     */
    self.tryMakeRoomInHand = function(player, team, tables) {
        var allItems = self.getItemsInHand(player);
        var neededProducts = self.getAllNeededProducts(tables);
        
        // 优先级：先丢无用的，再放成品到预制区，最后丢有用的
        
        // 1. 找无用物品丢掉
        for (var i = 0; i < allItems.length; i++) {
            var itemInfo = allItems[i];
            if (!self.isItemUsefulForNeeds(itemInfo.item, neededProducts)) {
                // 烧焦的物品直接丢
                if (itemInfo.item === 'BurntMeat' || itemInfo.item === 'BurntFries') {
                    var trash = self.findTrash(team.stations);
                    if (trash) return { type: 'trash', target: trash };
                }
                // 无用的原料/中间产物也丢
                if (!self.isFinishedProduct(itemInfo.item)) {
                    var trash2 = self.findTrash(team.stations);
                    if (trash2) return { type: 'trash', target: trash2 };
                }
                // 无用的成品放预制区
                var emptyPrepArea = self.findEmptyPrepArea(team.prepAreas);
                if (emptyPrepArea) return { type: 'putToPrepArea', target: emptyPrepArea };
                // 预制区满了，也丢掉
                var trash3 = self.findTrash(team.stations);
                if (trash3) return { type: 'trash', target: trash3 };
            }
        }
        
        // 2. 所有物品都有用，尝试放成品到预制区
        for (var j = 0; j < allItems.length; j++) {
            if (self.isFinishedProduct(allItems[j].item)) {
                var emptyPrepArea2 = self.findEmptyPrepArea(team.prepAreas);
                if (emptyPrepArea2) return { type: 'putToPrepArea', target: emptyPrepArea2 };
            }
        }
        
        // 3. 没有成品，只能丢掉一个原料（优先丢加工步骤少的）
        // 优先级：原料 > 中间产物
        var rawItems = ['RawMeat', 'RawCelery', 'RawPotato'];
        for (var k = 0; k < allItems.length; k++) {
            if (rawItems.indexOf(allItems[k].item) !== -1) {
                var trash4 = self.findTrash(team.stations);
                if (trash4) return { type: 'trash', target: trash4 };
            }
        }
        
        // 4. 最后手段：丢任何东西
        var trash5 = self.findTrash(team.stations);
        if (trash5) return { type: 'trash', target: trash5 };
        
        return null;
    };
    
    self.findMoneyTable = function(tables) {
        for (var i = 0; i < tables.length; i++) {
            if (tables[i].state === 'money') {
                return tables[i];
            }
        }
        return null;
    };
    
    self.findNeedingTable = function(tables, item) {
        var lowestPatience = Infinity;
        var target = null;
        
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            if (table.state === 'ordering' && table.order && 
                table.order.requiredItem === item) {
                if (table.patienceTimer < lowestPatience) {
                    lowestPatience = table.patienceTimer;
                    target = table;
                }
            }
        }
        return target;
    };
    
    self.findReadyProcessor = function(stations, zone) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            // 只返回属于玩家zone的设施
            if ((s.type === 'grill' || s.type === 'choppingBoard') && s.zone === zone) {
                // 双槽位：检查是否有成品槽位
                if (s.isDualSlot && s.getReadySlot) {
                    if (s.getReadySlot() !== -1) {
                        return s;
                    }
                } else {
                    // 单槽位
                    if (s.state === 'ready') {
                        return s;
                    }
                }
            }
        }
        return null;
    };
    
    self.findBurningGrill = function(stations, zone) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            // 只返回属于玩家zone的烤架
            if (s.type === 'grill' && s.zone === zone) {
                // 双槽位：检查每个槽位的烧焦倒计时
                if (s.isDualSlot && s.slots) {
                    for (var j = 0; j < s.slots.length; j++) {
                        var slot = s.slots[j];
                        if (slot.state === 'ready' && slot.burnDelay > 0) {
                            var burnRemaining = slot.burnTimer;
                            if (burnRemaining <= 2) {
                                return s;
                            }
                        }
                    }
                } else {
                    // 单槽位
                    if (s.state === 'ready') {
                        var burnRemaining = s.burnDelay * (1 - s.getBurnProgress());
                        if (burnRemaining <= 2) {
                            return s;
                        }
                    }
                }
            }
        }
        return null;
    };
    
    self.findIdleProcessor = function(stations, type, zone) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            // 只匹配与玩家zone相同的加工设施
            if (s.type === type && s.zone === zone) {
                // 双槽位加工台：检查是否有空槽位
                if (s.isDualSlot && s.getEmptySlot) {
                    if (s.getEmptySlot() !== -1) {
                        return s;
                    }
                } else {
                    // 单槽位加工台：使用原来的判断
                    if (s.state === 'empty') {
                        return s;
                    }
                }
            }
        }
        return null;
    };
    
    self.findSourceStation = function(stations, outputItem) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            if (s.type === 'source' && s.outputItem === outputItem) {
                return s;
            }
        }
        return null;
    };
    
    self.findTrash = function(stations) {
        for (var i = 0; i < stations.length; i++) {
            if (stations[i].type === 'trash') {
                return stations[i];
            }
        }
        return null;
    };
    
    self.findCoffeeMachine = function(stations) {
        for (var i = 0; i < stations.length; i++) {
            if (stations[i].type === 'coffeeMachine') {
                return stations[i];
            }
        }
        return null;
    };
    
    // 找到未满的预制区（优先选择存储物品较少的）
    self.findEmptyPrepArea = function(prepAreas) {
        var bestPrepArea = null;
        var minCount = Infinity;
        
        for (var i = 0; i < prepAreas.length; i++) {
            var prepArea = prepAreas[i];
            // 使用新的方法检查是否未满
            var isFull = prepArea.isFull ? prepArea.isFull() : (prepArea.storedItem !== null);
            var count = prepArea.getCount ? prepArea.getCount() : (prepArea.storedItem ? 1 : 0);
            
            if (!isFull && count < minCount) {
                bestPrepArea = prepArea;
                minCount = count;
            }
        }
        return bestPrepArea;
    };
    
    self.findUrgentOrder = function(tables) {
        var mostUrgent = null;
        var lowestPatience = Infinity;
        
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            if (table.state === 'ordering' && table.order) {
                if (table.patienceTimer < lowestPatience) {
                    lowestPatience = table.patienceTimer;
                    mostUrgent = table;
                }
            }
        }
        return mostUrgent;
    };
    
    /**
     * 检查共享订单优先级
     * 如果AI手上有共享订单需要的成品，返回相应的行动
     */
    self.checkSharedOrderPriority = function(player, team, zone) {
        // 只对我方队伍的AI有效
        if (team !== GameCoop.playerTeam) return null;
        
        var so = GameCoop.sharedOrder;
        if (!so.active) return null;
        
        // 获取当前玩家负责的共享订单物品
        var neededItem = null;
        var isCompleted = false;
        
        if (zone === 'A') {
            neededItem = so.playerAItem;
            isCompleted = so.playerACompleted;
        } else {
            neededItem = so.playerBItem;
            isCompleted = so.playerBCompleted;
        }
        
        // 如果已完成，不需要处理
        if (isCompleted) return null;
        
        // 检查手上是否有需要的成品
        if (player.hasItem(neededItem) !== -1) {
            // 有需要的成品，需要触发自动上菜
            // 由于自动上菜在取出时触发，AI需要把东西放到预制区再取出
            var emptyPrepArea = self.findEmptyPrepArea(team.prepAreas);
            if (emptyPrepArea) {
                return { type: 'putToPrepArea', target: emptyPrepArea };
            }
        }
        
        return null;
    };
    
    /**
     * 获取共享订单需要的物品（如果有的话）
     */
    self.getSharedOrderNeededItem = function(team, zone) {
        // 只对我方队伍有效
        if (team !== GameCoop.playerTeam) return null;
        
        var so = GameCoop.sharedOrder;
        if (!so.active) return null;
        
        // 获取当前玩家负责的共享订单物品
        if (zone === 'A' && !so.playerACompleted) {
            return so.playerAItem;
        } else if (zone === 'B' && !so.playerBCompleted) {
            return so.playerBItem;
        }
        
        return null;
    };

    return self;
})();

