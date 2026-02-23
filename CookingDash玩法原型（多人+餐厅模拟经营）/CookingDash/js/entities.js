/**
 * CookingDash 游戏实体模块
 * 包含玩家、设施、顾客等游戏对象的定义
 */

// ==================== 全局交互检查函数 ====================
// 默认使用Utils.canInteract，2v2模式可以覆盖此函数
var EntityInteraction = {
    canInteract: function(playerCol, playerRow, targetCol, targetRow) {
        return Utils.canInteract(playerCol, playerRow, targetCol, targetRow);
    }
};

// ==================== 玩家类 ====================
var Player = (function() {
    /**
     * 创建玩家实例
     * @param {boolean} isOpponent 是否是对手
     */
    function Player(isOpponent) {
        this.isOpponent = isOpponent || false;
        
        // 位置（格子坐标）
        var spawn = CONFIG.Map.spawnPoint;
        this.gridCol = spawn[0];
        this.gridRow = spawn[1];
        
        // 像素位置（用于平滑移动）
        var pixelPos = Utils.gridToPixel(this.gridCol, this.gridRow);
        this.x = pixelPos.x;
        this.y = pixelPos.y;
        
        // 移动相关
        this.targetCol = this.gridCol;
        this.targetRow = this.gridRow;
        this.path = [];               // 寻路路径
        this.isMoving = false;
        this.moveProgress = 0;        // 当前格移动进度(0-1)
        this.moveFromX = this.x;
        this.moveFromY = this.y;
        this.moveToX = this.x;
        this.moveToY = this.y;
        
        // 手持物品（最多2个）
        this.inventory = [null, null];
        
        // 状态效果
        this.isFrozen = false;        // 是否被冰冻
        this.frozenTimer = 0;
        this.isBlinded = false;       // 是否被辣椒喷雾（视野模糊）
        this.blindedTimer = 0;
        
        // 交互目标
        this.interactTarget = null;   // 当前交互目标设施
        
        // 金钱
        this.money = 0;
        
        // 道具
        this.powerups = {
            freeze: {
                ready: CONFIG.Powerups.Freeze.initialReady,
                cooldownTimer: 0
            },
            chili: {
                ready: CONFIG.Powerups.Chili.initialReady,
                cooldownTimer: 0
            }
        };
    }
    
    /**
     * 获取空闲的物品槽位索引
     * @returns {number} 槽位索引(0或1)，-1表示已满
     */
    Player.prototype.getFreeSlot = function() {
        if (this.inventory[0] === null) return 0;
        if (this.inventory[1] === null) return 1;
        return -1;
    };
    
    /**
     * 检查是否有空闲槽位
     * @returns {boolean}
     */
    Player.prototype.hasEmptySlot = function() {
        return this.getFreeSlot() !== -1;
    };
    
    /**
     * 检查手持物品是否已满
     * @returns {boolean}
     */
    Player.prototype.isInventoryFull = function() {
        return this.inventory[0] !== null && this.inventory[1] !== null;
    };
    
    /**
     * 添加物品到背包
     * @param {string} itemId 物品ID
     * @returns {boolean} 是否成功添加
     */
    Player.prototype.addItem = function(itemId) {
        var slot = this.getFreeSlot();
        if (slot === -1) return false;
        this.inventory[slot] = itemId;
        return true;
    };
    
    /**
     * 移除指定槽位的物品
     * @param {number} slotIndex 槽位索引
     * @returns {string|null} 被移除的物品ID
     */
    Player.prototype.removeItem = function(slotIndex) {
        var item = this.inventory[slotIndex];
        this.inventory[slotIndex] = null;
        return item;
    };
    
    /**
     * 检查是否持有指定物品
     * @param {string} itemId 物品ID
     * @returns {number} 物品所在槽位索引，-1表示没有
     */
    Player.prototype.hasItem = function(itemId) {
        if (this.inventory[0] === itemId) return 0;
        if (this.inventory[1] === itemId) return 1;
        return -1;
    };
    
    /**
     * 检查是否持有两份成品（用于判断能否加工）
     * @returns {boolean}
     */
    Player.prototype.hasTwoProducts = function() {
        var count = 0;
        for (var i = 0; i < this.inventory.length; i++) {
            if (this.inventory[i]) {
                var itemConfig = CONFIG.Items[this.inventory[i]];
                if (itemConfig && itemConfig.type === 'product') {
                    count++;
                }
            }
        }
        return count >= 2;
    };
    
    /**
     * 设置移动目标
     * @param {number} col 目标列
     * @param {number} row 目标行
     * @param {object} station 目标设施（可选）
     */
    Player.prototype.setMoveTarget = function(col, row, station) {
        // 寻路
        var path = Utils.findPath(this.gridCol, this.gridRow, col, row);
        if (path && path.length > 0) {
            // 移除起点（当前位置）
            if (path[0].col === this.gridCol && path[0].row === this.gridRow) {
                path.shift();
            }
            this.path = path;
            this.interactTarget = station || null;
            if (path.length > 0) {
                this.startMoveToNextCell();
            }
        }
    };
    
    /**
     * 开始移动到路径中的下一个格子
     */
    Player.prototype.startMoveToNextCell = function() {
        if (this.path.length === 0) {
            this.isMoving = false;
            return;
        }
        
        var nextCell = this.path[0];
        this.targetCol = nextCell.col;
        this.targetRow = nextCell.row;
        
        this.moveFromX = this.x;
        this.moveFromY = this.y;
        var targetPixel = Utils.gridToPixel(nextCell.col, nextCell.row);
        this.moveToX = targetPixel.x;
        this.moveToY = targetPixel.y;
        
        this.moveProgress = 0;
        this.isMoving = true;
    };
    
    /**
     * 更新玩家状态
     * @param {number} dt 帧时间（秒）
     */
    Player.prototype.update = function(dt) {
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
                this.powerups.freeze.cooldownTimer = 0;
            }
        }
        if (!this.powerups.chili.ready) {
            this.powerups.chili.cooldownTimer -= dt;
            if (this.powerups.chili.cooldownTimer <= 0) {
                this.powerups.chili.ready = true;
                this.powerups.chili.cooldownTimer = 0;
            }
        }
        
        // 冰冻时不能移动
        if (this.isFrozen) {
            return;
        }
        
        // 更新移动
        if (this.isMoving) {
            var speed = CONFIG.Player.moveSpeed;
            this.moveProgress += speed * dt;
            
            if (this.moveProgress >= 1) {
                // 到达当前目标格
                this.moveProgress = 1;
                this.x = this.moveToX;
                this.y = this.moveToY;
                this.gridCol = this.targetCol;
                this.gridRow = this.targetRow;
                
                // 移除已到达的路径点
                this.path.shift();
                
                // 继续移动到下一个格子
                if (this.path.length > 0) {
                    this.startMoveToNextCell();
                } else {
                    this.isMoving = false;
                }
            } else {
                // 插值移动
                this.x = Utils.lerp(this.moveFromX, this.moveToX, this.moveProgress);
                this.y = Utils.lerp(this.moveFromY, this.moveToY, this.moveProgress);
            }
        }
    };
    
    /**
     * 应用冰冻效果
     */
    Player.prototype.applyFreeze = function() {
        this.isFrozen = true;
        this.frozenTimer = CONFIG.Powerups.Freeze.duration;
        // 冰冻时打断移动和交互
        this.isMoving = false;
        this.path = [];
        this.interactTarget = null;
    };
    
    /**
     * 应用辣椒喷雾效果
     */
    Player.prototype.applyBlind = function() {
        this.isBlinded = true;
        this.blindedTimer = CONFIG.Powerups.Chili.duration;
    };
    
    /**
     * 使用冰冻道具
     * @returns {boolean} 是否成功使用
     */
    Player.prototype.useFreeze = function() {
        if (!this.powerups.freeze.ready) return false;
        this.powerups.freeze.ready = false;
        this.powerups.freeze.cooldownTimer = CONFIG.Powerups.Freeze.cooldown;
        return true;
    };
    
    /**
     * 使用辣椒道具
     * @returns {boolean} 是否成功使用
     */
    Player.prototype.useChili = function() {
        if (!this.powerups.chili.ready) return false;
        this.powerups.chili.ready = false;
        this.powerups.chili.cooldownTimer = CONFIG.Powerups.Chili.cooldown;
        return true;
    };
    
    return Player;
})();

// ==================== 设施基类 ====================
var Station = (function() {
    /**
     * 创建设施实例
     * @param {object} config 设施配置
     */
    function Station(config) {
        this.config = config;
        this.type = config.type;
        this.position = config.position;
        this.col = config.position[0];
        this.row = config.position[1];
        
        // 像素位置
        var pixelPos = Utils.gridToPixel(this.col, this.row);
        this.x = pixelPos.x;
        this.y = pixelPos.y;
    }
    
    /**
     * 更新设施状态（子类重写）
     * @param {number} dt 帧时间
     */
    Station.prototype.update = function(dt) {
        // 基类不做任何事
    };
    
    /**
     * 玩家交互（子类重写）
     * @param {Player} player 玩家实例
     * @returns {boolean} 是否交互成功
     */
    Station.prototype.interact = function(player) {
        return false;
    };
    
    return Station;
})();

// ==================== 烤架（支持多种输入配方） ====================
var Grill = (function() {
    function Grill(config) {
        Station.call(this, config);
        
        // 状态：empty, processing, ready, burnt
        this.state = 'empty';
        this.currentItem = null;
        this.currentRecipe = null;  // 当前使用的配方
        this.processTimer = 0;
        this.burnTimer = 0;
        this.processTime = 0;  // 当前配方的加工时间
        this.burnDelay = 0;    // 当前配方的烧焦延迟
    }
    
    // 继承Station
    Grill.prototype = Object.create(Station.prototype);
    Grill.prototype.constructor = Grill;
    
    /**
     * 获取支持的输入物品列表
     */
    Grill.prototype.getAcceptedInputs = function() {
        // 优先使用 recipes 配置
        if (this.config.recipes) {
            return Object.keys(this.config.recipes);
        }
        // 兼容旧版单输入配置
        return this.config.inputItem ? [this.config.inputItem] : [];
    };
    
    /**
     * 获取指定输入对应的配方
     */
    Grill.prototype.getRecipeFor = function(inputItem) {
        if (this.config.recipes && this.config.recipes[inputItem]) {
            return this.config.recipes[inputItem];
        }
        // 兼容旧版配置
        if (this.config.inputItem === inputItem) {
            return {
                outputItem: this.config.outputItem,
                processTime: this.config.processTime,
                burnDelay: this.config.burnDelay,
                burntItem: this.config.burntItem
            };
        }
        return null;
    };
    
    Grill.prototype.update = function(dt) {
        if (this.state === 'processing') {
            this.processTimer -= dt;
            if (this.processTimer <= 0) {
                // 加工完成
                this.state = 'ready';
                this.currentItem = this.currentRecipe.outputItem;
                this.burnDelay = this.currentRecipe.burnDelay;
                this.burnTimer = this.burnDelay;
            }
        } else if (this.state === 'ready') {
            // 等待取走，倒计时烧焦
            this.burnTimer -= dt;
            if (this.burnTimer <= 0) {
                // 烧焦了
                this.state = 'burnt';
                this.currentItem = this.currentRecipe.burntItem;
            }
        }
    };
    
    Grill.prototype.interact = function(player) {
        // 检查玩家是否在交互范围内
        if (!EntityInteraction.canInteract(player.gridCol, player.gridRow, this.col, this.row)) {
            return false;
        }
        
        if (this.state === 'empty') {
            // 检查玩家是否手持两份成品
            if (player.hasTwoProducts()) {
                return false;
            }
            
            // 尝试放入支持的任意原料
            var acceptedInputs = this.getAcceptedInputs();
            for (var i = 0; i < acceptedInputs.length; i++) {
                var inputItem = acceptedInputs[i];
                var slotIndex = player.hasItem(inputItem);
                if (slotIndex !== -1) {
                    var recipe = this.getRecipeFor(inputItem);
                    if (recipe) {
                        player.removeItem(slotIndex);
                        this.currentItem = inputItem;
                        this.currentRecipe = recipe;
                        this.state = 'processing';
                        this.processTime = recipe.processTime;
                        this.processTimer = recipe.processTime;
                        return true;
                    }
                }
            }
        } else if (this.state === 'ready' || this.state === 'burnt') {
            // 尝试取出成品/烧焦品
            if (player.hasEmptySlot()) {
                player.addItem(this.currentItem);
                this.currentItem = null;
                this.currentRecipe = null;
                this.state = 'empty';
                return true;
            }
        }
        
        return false;
    };
    
    /**
     * 获取加工进度（0-1）
     */
    Grill.prototype.getProgress = function() {
        if (this.state === 'processing' && this.processTime > 0) {
            return 1 - (this.processTimer / this.processTime);
        }
        return this.state === 'ready' || this.state === 'burnt' ? 1 : 0;
    };
    
    /**
     * 获取烧焦倒计时进度（0-1，1表示即将烧焦）
     */
    Grill.prototype.getBurnProgress = function() {
        if (this.state === 'ready' && this.burnDelay > 0) {
            return 1 - (this.burnTimer / this.burnDelay);
        }
        return this.state === 'burnt' ? 1 : 0;
    };
    
    return Grill;
})();

// ==================== 切菜板（支持多种输入配方） ====================
var ChoppingBoard = (function() {
    function ChoppingBoard(config) {
        Station.call(this, config);
        
        // 状态：empty, processing, ready
        this.state = 'empty';
        this.currentItem = null;
        this.currentRecipe = null;  // 当前使用的配方
        this.processTimer = 0;
        this.processTime = 0;  // 当前配方的加工时间
    }
    
    ChoppingBoard.prototype = Object.create(Station.prototype);
    ChoppingBoard.prototype.constructor = ChoppingBoard;
    
    /**
     * 获取支持的输入物品列表
     */
    ChoppingBoard.prototype.getAcceptedInputs = function() {
        if (this.config.recipes) {
            return Object.keys(this.config.recipes);
        }
        return this.config.inputItem ? [this.config.inputItem] : [];
    };
    
    /**
     * 获取指定输入对应的配方
     */
    ChoppingBoard.prototype.getRecipeFor = function(inputItem) {
        if (this.config.recipes && this.config.recipes[inputItem]) {
            return this.config.recipes[inputItem];
        }
        if (this.config.inputItem === inputItem) {
            return {
                outputItem: this.config.outputItem,
                processTime: this.config.processTime
            };
        }
        return null;
    };
    
    ChoppingBoard.prototype.update = function(dt) {
        if (this.state === 'processing') {
            this.processTimer -= dt;
            if (this.processTimer <= 0) {
                this.state = 'ready';
                this.currentItem = this.currentRecipe.outputItem;
            }
        }
    };
    
    ChoppingBoard.prototype.interact = function(player) {
        if (!EntityInteraction.canInteract(player.gridCol, player.gridRow, this.col, this.row)) {
            return false;
        }
        
        if (this.state === 'empty') {
            if (player.hasTwoProducts()) {
                return false;
            }
            
            // 尝试放入支持的任意原料
            var acceptedInputs = this.getAcceptedInputs();
            for (var i = 0; i < acceptedInputs.length; i++) {
                var inputItem = acceptedInputs[i];
                var slotIndex = player.hasItem(inputItem);
                if (slotIndex !== -1) {
                    var recipe = this.getRecipeFor(inputItem);
                    if (recipe) {
                        player.removeItem(slotIndex);
                        this.currentItem = inputItem;
                        this.currentRecipe = recipe;
                        this.state = 'processing';
                        this.processTime = recipe.processTime;
                        this.processTimer = recipe.processTime;
                        return true;
                    }
                }
            }
        } else if (this.state === 'ready') {
            // 取出成品
            if (player.hasEmptySlot()) {
                player.addItem(this.currentItem);
                this.currentItem = null;
                this.currentRecipe = null;
                this.state = 'empty';
                return true;
            }
        }
        
        return false;
    };
    
    ChoppingBoard.prototype.getProgress = function() {
        if (this.state === 'processing' && this.processTime > 0) {
            return 1 - (this.processTimer / this.processTime);
        }
        return this.state === 'ready' ? 1 : 0;
    };
    
    return ChoppingBoard;
})();

// ==================== 原料台 ====================
var SourceStation = (function() {
    function SourceStation(config) {
        Station.call(this, config);
        this.outputItem = config.outputItem;
    }
    
    SourceStation.prototype = Object.create(Station.prototype);
    SourceStation.prototype.constructor = SourceStation;
    
    SourceStation.prototype.interact = function(player) {
        if (!EntityInteraction.canInteract(player.gridCol, player.gridRow, this.col, this.row)) {
            return false;
        }
        
        // 如果玩家有空位，给予原料
        if (player.hasEmptySlot()) {
            player.addItem(this.outputItem);
            return true;
        }
        
        return false;
    };
    
    return SourceStation;
})();

// ==================== 垃圾桶 ====================
var Trash = (function() {
    function Trash(config) {
        Station.call(this, config);
    }
    
    Trash.prototype = Object.create(Station.prototype);
    Trash.prototype.constructor = Trash;
    
    Trash.prototype.interact = function(player) {
        if (!EntityInteraction.canInteract(player.gridCol, player.gridRow, this.col, this.row)) {
            return false;
        }
        
        // 丢弃槽位1的物品（先拿到的）
        if (player.inventory[0] !== null) {
            player.removeItem(0);
            return true;
        } else if (player.inventory[1] !== null) {
            player.removeItem(1);
            return true;
        }
        
        return false;
    };
    
    return Trash;
})();

// ==================== 餐桌/顾客座位 ====================
var Table = (function() {
    function Table(config) {
        Station.call(this, config);
        this.tableIndex = config.tableIndex;
        
        // 顾客状态：empty, ordering, eating, money
        this.state = 'empty';
        this.customer = null;
        this.order = null;
        this.patienceTimer = 0;
        this.eatTimer = 0;
        this.respawnTimer = 0;
        this.moneyAmount = 0;
        
        // 上一个订单类型（用于防止连续同类）
        this.lastOrderType = null;
    }
    
    Table.prototype = Object.create(Station.prototype);
    Table.prototype.constructor = Table;
    
    /**
     * 生成新顾客
     * @param {number} patienceMultiplier 耐心倍率（可选，默认1.0）
     */
    Table.prototype.spawnCustomer = function(patienceMultiplier) {
        this.state = 'ordering';
        this.customer = { id: Date.now() };
        this.patienceMultiplier = patienceMultiplier || 1.0;  // 保存耐心倍率
        
        // 获取所有订单key
        var orderKeys = Object.keys(CONFIG.Orders);
        
        // 合作模式下，根据关卡设置过滤订单
        if (CONFIG.GameMode.current === 'coop' && CONFIG.LevelSettings) {
            var levelOrders = CONFIG.LevelSettings.orders;
            var orderToOrderId = CONFIG.LevelSettings.orderToOrderId;            
            orderKeys = orderKeys.filter(function(key) {
                // 检查该订单类型是否被启用
                for (var orderType in orderToOrderId) {
                    if (orderToOrderId[orderType] === key) {
                        return levelOrders[orderType];
                    }
                }
                return true; // 未在映射表中的订单默认允许
            });
        }
        
        // 过滤掉与上一个相同的订单（避免连续相同）
        var availableOrders = orderKeys.filter(function(key) {
            return key !== this.lastOrderType;
        }.bind(this));
        
        // 如果过滤后没有可选订单，则从所有订单中选
        if (availableOrders.length === 0) {
            availableOrders = orderKeys;
        }
        
        var selectedOrderKey = Utils.randomChoice(availableOrders);
        this.order = CONFIG.Orders[selectedOrderKey];
        this.lastOrderType = selectedOrderKey;
        
        // 应用耐心倍率（悠闲时段顾客更有耐心）
        this.patienceTimer = CONFIG.Customer.patienceTime * this.patienceMultiplier;
        this.maxPatienceTime = this.patienceTimer;  // 保存最大耐心时间用于进度计算
    };
    
    Table.prototype.update = function(dt) {
        if (this.state === 'empty') {
            // 节奏系统控制的餐桌不自动重生（由节奏系统控制）
            if (this.rhythmControlled) {
                // 不做任何事，由 GameCoop.updateRhythmSystem 控制顾客生成
            } else {
                // 等待重生（标准模式）
                if (this.respawnTimer > 0) {
                    this.respawnTimer -= dt;
                    if (this.respawnTimer <= 0) {
                        this.spawnCustomer();
                    }
                }
            }
        } else if (this.state === 'ordering') {
            // 耐心倒计时
            this.patienceTimer -= dt;
            if (this.patienceTimer <= 0) {
                // 跑单
                this.customerLeave(false);
            }
        } else if (this.state === 'eating') {
            // 用餐中
            this.eatTimer -= dt;
            if (this.eatTimer <= 0) {
                // 用餐结束，留下钱
                this.state = 'money';
            }
        }
    };
    
    /**
     * 顾客离开
     * @param {boolean} served 是否成功服务
     */
    Table.prototype.customerLeave = function(served) {
        this.customer = null;
        this.order = null;
        this.state = 'empty';
        
        // 基础延迟 + 根据座位索引错开 + 少量随机
        var stagger = CONFIG.Customer.stagger;
        var baseDelay = CONFIG.Customer.respawnDelay;
        var staggerOffset = this.tableIndex * stagger.perSeatOffset;
        var randomOffset = Utils.random() * stagger.randomRange;
        
        this.respawnTimer = baseDelay + staggerOffset + randomOffset;
    };
    
    /**
     * 交互：交付菜品或收钱
     */
    Table.prototype.interact = function(player) {
        if (!EntityInteraction.canInteract(player.gridCol, player.gridRow, this.col, this.row)) {
            return false;
        }
        
        if (this.state === 'ordering') {
            // 尝试交付菜品
            var requiredItem = this.order.requiredItem;
            var slotIndex = player.hasItem(requiredItem);
            
            if (slotIndex !== -1) {
                // 正确的菜品
                player.removeItem(slotIndex);
                
                // 计算金额（基础价 + 小费）
                var basePrice = this.order.basePrice;
                var tip = this.calculateTip();
                this.moneyAmount = basePrice + tip;
                
                // 进入用餐状态
                this.state = 'eating';
                this.eatTimer = CONFIG.Customer.eatTime;
                
                return true;
            }
            // 错误的菜品：不做任何事，玩家保留物品
        } else if (this.state === 'money') {
            // 收钱
            player.money += this.moneyAmount;
            this.moneyAmount = 0;
            this.customerLeave(true);
            return true;
        }
        
        return false;
    };
    
    /**
     * 计算小费（基于当前耐心）
     */
    Table.prototype.calculateTip = function() {
        var elapsed = CONFIG.Customer.patienceTime - this.patienceTimer;
        var colors = CONFIG.Customer.patienceColors;
        var tips = CONFIG.Customer.tips;
        
        if (elapsed < colors.green.end) {
            return tips.green;
        } else if (elapsed < colors.yellow.end) {
            return tips.yellow;
        } else {
            return tips.red;
        }
    };
    
    /**
     * 获取当前耐心颜色
     */
    Table.prototype.getPatienceColor = function() {
        if (this.state !== 'ordering') return null;
        
        var elapsed = CONFIG.Customer.patienceTime - this.patienceTimer;
        var colors = CONFIG.Customer.patienceColors;
        
        if (elapsed < colors.green.end) {
            return colors.green.color;
        } else if (elapsed < colors.yellow.end) {
            return colors.yellow.color;
        } else {
            return colors.red.color;
        }
    };
    
    /**
     * 获取耐心进度（0-1，1表示耐心耗尽）
     */
    Table.prototype.getPatienceProgress = function() {
        if (this.state !== 'ordering') return 0;
        var maxTime = this.maxPatienceTime || CONFIG.Customer.patienceTime;
        return 1 - (this.patienceTimer / maxTime);
    };
    
    return Table;
})();

// ==================== 咖啡机（自动生产） ====================
var CoffeeMachine = (function() {
    function CoffeeMachine(config) {
        Station.call(this, config);
        
        this.capacity = config.capacity || 2;        // 最大容量
        this.productionTime = config.productionTime || 5;  // 生产一杯时间
        this.outputItem = config.outputItem || 'Coffee';
        
        // 当前状态
        this.coffeeCount = 1;      // 开局有1杯咖啡
        this.productionTimer = 0;  // 生产计时器
        this.isProducing = false;  // 是否正在生产
        
        // 开局启动生产（如果未满）
        if (this.coffeeCount < this.capacity) {
            this.startProduction();
        }
    }
    
    CoffeeMachine.prototype = Object.create(Station.prototype);
    CoffeeMachine.prototype.constructor = CoffeeMachine;
    
    /**
     * 开始生产咖啡
     */
    CoffeeMachine.prototype.startProduction = function() {
        if (this.coffeeCount < this.capacity && !this.isProducing) {
            this.isProducing = true;
            this.productionTimer = this.productionTime;
        }
    };
    
    CoffeeMachine.prototype.update = function(dt) {
        // 如果正在生产
        if (this.isProducing) {
            this.productionTimer -= dt;
            if (this.productionTimer <= 0) {
                // 生产完成
                this.coffeeCount++;
                this.isProducing = false;
                
                // 如果还没满，继续生产
                if (this.coffeeCount < this.capacity) {
                    this.startProduction();
                }
            }
        } else if (this.coffeeCount < this.capacity) {
            // 如果没在生产但未满，开始生产
            this.startProduction();
        }
    };
    
    /**
     * 获取当前咖啡数量
     */
    CoffeeMachine.prototype.getCoffeeCount = function() {
        return this.coffeeCount;
    };
    
    /**
     * 是否有咖啡可取
     */
    CoffeeMachine.prototype.hasCoffee = function() {
        return this.coffeeCount > 0;
    };
    
    /**
     * 取走一杯咖啡（用于自动上菜）
     * 返回取走的咖啡物品ID
     */
    CoffeeMachine.prototype.takeCoffee = function() {
        if (this.coffeeCount > 0) {
            this.coffeeCount--;
            // 如果取走后未满，开始生产
            if (!this.isProducing && this.coffeeCount < this.capacity) {
                this.startProduction();
            }
            return this.outputItem;
        }
        return null;
    };
    
    /**
     * 获取生产进度（0-1）
     */
    CoffeeMachine.prototype.getProductionProgress = function() {
        if (this.isProducing) {
            return 1 - (this.productionTimer / this.productionTime);
        }
        return 0;
    };
    
    /**
     * 交互：在合作模式中，点击咖啡机会自动上菜
     * 这里返回 false，实际交互逻辑在 gameCoop.js 中处理
     */
    CoffeeMachine.prototype.interact = function(player) {
        // 咖啡机的交互由 gameCoop.js 特殊处理
        return false;
    };
    
    return CoffeeMachine;
})();

