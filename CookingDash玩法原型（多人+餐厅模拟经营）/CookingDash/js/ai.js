/**
 * CookingDash AI对手模块
 * 控制对手的行为决策
 */

var AI = (function() {
    var self = {};

    // AI状态
    self.thinkTimer = 0;           // 思考间隔计时器
    self.thinkInterval = 0.5;      // 思考间隔（秒）
    self.currentGoal = null;       // 当前目标
    self.powerupCheckTimer = 0;    // 道具检查计时器

    /**
     * 更新AI逻辑
     * @param {number} dt 帧时间
     * @param {Player} opponent AI玩家实例
     * @param {array} stations AI区域的设施列表
     */
    self.update = function(dt, opponent, stations) {
        // 如果被冰冻，不做任何事
        if (opponent.isFrozen) {
            return;
        }

        // 道具使用检查（每3秒检查一次）
        self.powerupCheckTimer += dt;
        if (self.powerupCheckTimer >= 3) {
            self.powerupCheckTimer = 0;
            self.checkPowerupUsage(opponent);
        }

        // 思考间隔
        self.thinkTimer += dt;
        if (self.thinkTimer < self.thinkInterval) {
            return;
        }
        self.thinkTimer = 0;

        // 如果正在移动，不重新决策
        if (opponent.isMoving) {
            return;
        }

        // 决策逻辑
        var action = self.decideAction(opponent, stations);
        if (action) {
            self.executeAction(action, opponent, stations);
        }
    };

    /**
     * 检查是否使用道具
     */
    self.checkPowerupUsage = function(opponent) {
        // 随机决定是否使用道具
        if (Utils.random() < 0.3) {
            // 优先使用冰冻
            if (opponent.powerups.freeze.ready) {
                Game.useOpponentPowerup('freeze');
            } else if (opponent.powerups.chili.ready) {
                Game.useOpponentPowerup('chili');
            }
        }
    };

    /**
     * 决定下一步行动
     * @param {Player} opponent AI玩家
     * @param {array} stations 设施列表
     * @returns {object|null} 行动对象
     */
    self.decideAction = function(opponent, stations) {
        var inventory = opponent.inventory;
        var hasBurntMeat = opponent.hasItem('BurntMeat') !== -1;
        
        // 优先级1：如果手持烧焦的肉，去垃圾桶
        if (hasBurntMeat) {
            var trash = self.findStation(stations, 'trash');
            if (trash) {
                return { type: 'interact', station: trash };
            }
        }

        // 优先级2：检查是否有钱币待收
        var moneyTable = self.findTableWithMoney(stations);
        if (moneyTable) {
            return { type: 'interact', station: moneyTable };
        }

        // 优先级3：检查是否有完成的菜品可取
        var readyGrill = self.findStation(stations, 'grill', function(s) {
            return s.state === 'ready' && opponent.hasEmptySlot();
        });
        if (readyGrill) {
            return { type: 'interact', station: readyGrill };
        }

        var readyBoard = self.findStation(stations, 'choppingBoard', function(s) {
            return s.state === 'ready' && opponent.hasEmptySlot();
        });
        if (readyBoard) {
            return { type: 'interact', station: readyBoard };
        }

        // 优先级4：检查是否有等待的顾客可服务
        var hasCookedMeat = opponent.hasItem('CookedMeat') !== -1;
        var hasChoppedCelery = opponent.hasItem('ChoppedCelery') !== -1;

        if (hasCookedMeat || hasChoppedCelery) {
            var targetTable = self.findTableNeedingItem(stations, 
                hasCookedMeat ? 'CookedMeat' : 'ChoppedCelery');
            if (targetTable) {
                return { type: 'interact', station: targetTable };
            }
        }

        // 优先级5：如果加工台空闲且有原料，去放入
        var hasRawMeat = opponent.hasItem('RawMeat') !== -1;
        var hasRawCelery = opponent.hasItem('RawCelery') !== -1;

        if (hasRawMeat && !opponent.hasTwoProducts()) {
            var emptyGrill = self.findStation(stations, 'grill', function(s) {
                return s.state === 'empty';
            });
            if (emptyGrill) {
                return { type: 'interact', station: emptyGrill };
            }
        }

        if (hasRawCelery && !opponent.hasTwoProducts()) {
            var emptyBoard = self.findStation(stations, 'choppingBoard', function(s) {
                return s.state === 'empty';
            });
            if (emptyBoard) {
                return { type: 'interact', station: emptyBoard };
            }
        }

        // 优先级6：如果有空位且需要原料，去取原料
        if (opponent.hasEmptySlot()) {
            // 检查哪种原料更需要
            var needMeat = self.shouldGetRawMeat(opponent, stations);
            var needCelery = self.shouldGetRawCelery(opponent, stations);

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

        // 默认：随机移动或等待
        return null;
    };

    /**
     * 执行行动
     */
    self.executeAction = function(action, opponent, stations) {
        if (action.type === 'interact') {
            opponent.setMoveTarget(action.station.col, action.station.row, action.station);
        }
    };

    /**
     * 查找指定类型的设施
     * @param {array} stations 设施列表
     * @param {string} type 设施类型
     * @param {function} filter 过滤函数（可选）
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
    self.shouldGetRawMeat = function(opponent, stations) {
        // 检查是否有需要烤肉的顾客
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

        // 检查烤架是否空闲
        var grillEmpty = self.findStation(stations, 'grill', function(s) {
            return s.state === 'empty';
        });

        return needMeat && grillEmpty && opponent.hasItem('RawMeat') === -1;
    };

    /**
     * 判断是否应该去取生芹菜
     */
    self.shouldGetRawCelery = function(opponent, stations) {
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

        return needCelery && boardEmpty && opponent.hasItem('RawCelery') === -1;
    };

    return self;
})();

