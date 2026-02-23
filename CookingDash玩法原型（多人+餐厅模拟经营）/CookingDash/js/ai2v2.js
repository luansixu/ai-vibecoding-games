/**
 * CookingDash 2v2模式AI模块
 * 控制AI队友和敌人的行为
 */

var AI2v2 = (function() {
    var self = {};

    // 每个AI的状态
    var aiStates = {};

    /**
     * 更新餐车AI
     * @param {number} dt 帧时间
     * @param {Cart} cart 餐车实例
     */
    self.updateCart = function(dt, cart) {
        var player = cart.player;
        
        // 【重要】先更新餐车（设施加工、顾客耐心等），无论AI是否决策
        cart.update(dt);

        // 如果被冰冻，不做决策
        if (player.isFrozen) {
            return;
        }

        // 获取或初始化AI状态
        if (!aiStates[cart.id]) {
            aiStates[cart.id] = {
                thinkTimer: 0,
                powerupCheckTimer: 0
            };
        }
        var state = aiStates[cart.id];

        // 道具使用检查（每5秒）
        state.powerupCheckTimer += dt;
        if (state.powerupCheckTimer >= 5) {
            state.powerupCheckTimer = 0;
            self.checkPowerupUsage(cart);
        }

        // 思考间隔
        state.thinkTimer += dt;
        if (state.thinkTimer < 0.5) {
            return;
        }
        state.thinkTimer = 0;

        // 如果正在移动，不重新决策
        if (player.isMoving) {
            return;
        }

        // 决策逻辑
        var action = self.decideAction(cart);
        if (action) {
            self.executeAction(action, cart);
        }
    };

    /**
     * 检查是否使用道具
     */
    self.checkPowerupUsage = function(cart) {
        // 只有敌方AI使用道具
        if (cart.teamType !== 'enemy') return;

        if (Utils.random() < 0.25) {
            if (cart.player.powerups.freeze.ready) {
                // 随机攻击我方一人
                var target = Utils.random() < 0.5 ? Game2v2.playerCart : Game2v2.allyCart;
                if (cart.player.useFreeze()) {
                    target.player.applyFreeze();
                }
            } else if (cart.player.powerups.chili.ready) {
                var target2 = Utils.random() < 0.5 ? Game2v2.playerCart : Game2v2.allyCart;
                if (cart.player.useChili()) {
                    target2.player.applyBlind();
                }
            }
        }
    };

    /**
     * 决定下一步行动
     */
    self.decideAction = function(cart) {
        var player = cart.player;
        var stations = cart.stations;
        var hasBurntMeat = player.hasItem('BurntMeat') !== -1;
        
        // 优先级1：如果手持烧焦的肉，去垃圾桶
        if (hasBurntMeat) {
            var trash = self.findStation(stations, 'trash');
            if (trash) {
                return { type: 'interact', station: trash };
            }
        }

        // 优先级2：检查共享订单需求
        if (Game2v2.sharedOrder.active) {
            var sharedAction = self.checkSharedOrderNeed(cart);
            if (sharedAction) {
                return sharedAction;
            }
        }

        // 优先级3：检查是否有钱币待收
        var moneyTable = self.findTableWithMoney(stations);
        if (moneyTable) {
            return { type: 'interact', station: moneyTable };
        }

        // 优先级4：检查是否有完成的菜品可取
        var readyGrill = self.findStation(stations, 'grill', function(s) {
            return s.state === 'ready' && player.hasEmptySlot();
        });
        if (readyGrill) {
            return { type: 'interact', station: readyGrill };
        }

        var readyBoard = self.findStation(stations, 'choppingBoard', function(s) {
            return s.state === 'ready' && player.hasEmptySlot();
        });
        if (readyBoard) {
            return { type: 'interact', station: readyBoard };
        }

        // 优先级5：检查是否有等待的顾客可服务
        var hasCookedMeat = player.hasItem('CookedMeat') !== -1;
        var hasChoppedCelery = player.hasItem('ChoppedCelery') !== -1;

        if (hasCookedMeat || hasChoppedCelery) {
            var targetTable = self.findTableNeedingItem(stations, 
                hasCookedMeat ? 'CookedMeat' : 'ChoppedCelery');
            if (targetTable) {
                return { type: 'interact', station: targetTable };
            }
        }

        // 优先级6：如果加工台空闲且有原料，去放入
        var hasRawMeat = player.hasItem('RawMeat') !== -1;
        var hasRawCelery = player.hasItem('RawCelery') !== -1;

        if (hasRawMeat && !player.hasTwoProducts()) {
            var emptyGrill = self.findStation(stations, 'grill', function(s) {
                return s.state === 'empty';
            });
            if (emptyGrill) {
                return { type: 'interact', station: emptyGrill };
            }
        }

        if (hasRawCelery && !player.hasTwoProducts()) {
            var emptyBoard = self.findStation(stations, 'choppingBoard', function(s) {
                return s.state === 'empty';
            });
            if (emptyBoard) {
                return { type: 'interact', station: emptyBoard };
            }
        }

        // 优先级7：取原料
        if (player.hasEmptySlot()) {
            var needMeat = self.shouldGetRawMeat(player, stations, cart);
            var needCelery = self.shouldGetRawCelery(player, stations, cart);

            if (needMeat) {
                var meatSource = self.findStation(stations, 'source', function(s) {
                    return s.outputItem === 'RawMeat';
                });
                if (meatSource) {
                    return { type: 'interact', station: meatSource };
                }
            }

            if (needCelery) {
                var celerySource = self.findStation(stations, 'source', function(s) {
                    return s.outputItem === 'RawCelery';
                });
                if (celerySource) {
                    return { type: 'interact', station: celerySource };
                }
            }
        }

        return null;
    };

    /**
     * 检查共享订单需求
     */
    self.checkSharedOrderNeed = function(cart) {
        var so = Game2v2.sharedOrder;
        var player = cart.player;
        var stations = cart.stations;
        var neededItem = null;
        
        // 确定该餐车需要的共享订单物品
        if (cart.id === 'ally' && !so.allyCompleted) {
            neededItem = so.allyItem;
        } else if (cart.id === 'enemy1' && so.enemyOrder && !so.enemyOrder.enemy1Completed) {
            neededItem = so.enemyOrder.enemy1Item;
        } else if (cart.id === 'enemy2' && so.enemyOrder && !so.enemyOrder.enemy2Completed) {
            neededItem = so.enemyOrder.enemy2Item;
        }
        
        if (!neededItem) return null;
        
        // 检查是否已经持有该物品
        if (player.hasItem(neededItem) !== -1) {
            // 已经有了，会自动触发交付
            return null;
        }
        
        // 检查是否需要去取成品
        if (neededItem === 'CookedMeat') {
            var readyGrill = self.findStation(stations, 'grill', function(s) {
                return s.state === 'ready' && s.currentItem === 'CookedMeat';
            });
            if (readyGrill && player.hasEmptySlot()) {
                return { type: 'interact', station: readyGrill };
            }
            
            // 检查是否需要放入原料
            var hasRawMeat = player.hasItem('RawMeat') !== -1;
            if (hasRawMeat) {
                var emptyGrill = self.findStation(stations, 'grill', function(s) {
                    return s.state === 'empty';
                });
                if (emptyGrill) {
                    return { type: 'interact', station: emptyGrill };
                }
            }
            
            // 去取原料
            if (player.hasEmptySlot()) {
                var meatSource = self.findStation(stations, 'source', function(s) {
                    return s.outputItem === 'RawMeat';
                });
                if (meatSource) {
                    return { type: 'interact', station: meatSource };
                }
            }
        } else if (neededItem === 'ChoppedCelery') {
            var readyBoard = self.findStation(stations, 'choppingBoard', function(s) {
                return s.state === 'ready' && s.currentItem === 'ChoppedCelery';
            });
            if (readyBoard && player.hasEmptySlot()) {
                return { type: 'interact', station: readyBoard };
            }
            
            var hasRawCelery = player.hasItem('RawCelery') !== -1;
            if (hasRawCelery) {
                var emptyBoard = self.findStation(stations, 'choppingBoard', function(s) {
                    return s.state === 'empty';
                });
                if (emptyBoard) {
                    return { type: 'interact', station: emptyBoard };
                }
            }
            
            if (player.hasEmptySlot()) {
                var celerySource = self.findStation(stations, 'source', function(s) {
                    return s.outputItem === 'RawCelery';
                });
                if (celerySource) {
                    return { type: 'interact', station: celerySource };
                }
            }
        }
        
        return null;
    };

    /**
     * 执行行动
     */
    self.executeAction = function(action, cart) {
        if (action.type === 'interact') {
            cart.player.setMoveTarget(action.station.col, action.station.row, action.station);
        }
    };

    /**
     * 查找设施
     */
    self.findStation = function(stations, type, filter) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            if (s.type === type) {
                if (!filter || filter(s)) {
                    return s;
                }
            }
        }
        return null;
    };

    /**
     * 查找有钱币的餐桌
     */
    self.findTableWithMoney = function(stations) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            if (s instanceof Table && s.state === 'money') {
                return s;
            }
        }
        return null;
    };

    /**
     * 查找需要指定物品的餐桌
     */
    self.findTableNeedingItem = function(stations, itemId) {
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            if (s instanceof Table && s.state === 'ordering' && s.order) {
                if (s.order.requiredItem === itemId) {
                    return s;
                }
            }
        }
        return null;
    };

    /**
     * 判断是否应该去取生肉
     */
    self.shouldGetRawMeat = function(player, stations, cart) {
        // 检查共享订单需求
        if (Game2v2.sharedOrder.active) {
            var neededItem = self.getCartSharedOrderItem(cart);
            if (neededItem === 'CookedMeat') {
                return true;
            }
        }
        
        // 检查普通顾客需求
        var needMeat = false;
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            if (s instanceof Table && s.state === 'ordering' && s.order) {
                if (s.order.requiredItem === 'CookedMeat') {
                    needMeat = true;
                    break;
                }
            }
        }

        var grillEmpty = self.findStation(stations, 'grill', function(s) {
            return s.state === 'empty';
        });

        return needMeat && grillEmpty && player.hasItem('RawMeat') === -1;
    };

    /**
     * 判断是否应该去取生芹菜
     */
    self.shouldGetRawCelery = function(player, stations, cart) {
        if (Game2v2.sharedOrder.active) {
            var neededItem = self.getCartSharedOrderItem(cart);
            if (neededItem === 'ChoppedCelery') {
                return true;
            }
        }
        
        var needCelery = false;
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            if (s instanceof Table && s.state === 'ordering' && s.order) {
                if (s.order.requiredItem === 'ChoppedCelery') {
                    needCelery = true;
                    break;
                }
            }
        }

        var boardEmpty = self.findStation(stations, 'choppingBoard', function(s) {
            return s.state === 'empty';
        });

        return needCelery && boardEmpty && player.hasItem('RawCelery') === -1;
    };

    /**
     * 获取餐车对应的共享订单物品
     */
    self.getCartSharedOrderItem = function(cart) {
        var so = Game2v2.sharedOrder;
        if (!so.active) return null;
        
        if (cart.id === 'ally' && !so.allyCompleted) {
            return so.allyItem;
        } else if (cart.id === 'enemy1' && so.enemyOrder && !so.enemyOrder.enemy1Completed) {
            return so.enemyOrder.enemy1Item;
        } else if (cart.id === 'enemy2' && so.enemyOrder && !so.enemyOrder.enemy2Completed) {
            return so.enemyOrder.enemy2Item;
        }
        return null;
    };

    /**
     * 重置AI状态
     */
    self.reset = function() {
        aiStates = {};
    };

    return self;
})();

