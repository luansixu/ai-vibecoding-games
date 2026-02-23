/**
 * CookingDash 合作模式游戏逻辑
 * 玩家A + AI队友B vs 敌方AI组
 * 特点：自动上菜、预制菜区、共享订单
 */

var GameCoop = (function() {
    var self = {};

    // ==================== 游戏状态 ====================
    self.state = 'loading';  // loading, countdown, playing, gameover
    self.gameTimer = 0;
    self.countdownTimer = 0;

    // ==================== 队伍 ====================
    // 我方队伍
    self.playerTeam = {
        playerA: null,       // 玩家控制
        playerB: null,       // AI队友
        stations: [],        // 设施
        tablesA: [],         // 玩家A负责的餐桌（绿色）
        tablesB: [],         // 玩家B负责的餐桌（蓝色）
        prepAreas: [],       // 预制菜区
        money: 0,
        freezeCooldown: 0,
        chiliCooldown: 0
    };
    
    // 敌方队伍
    self.enemyTeam = {
        playerA: null,       // AI敌方A
        playerB: null,       // AI敌方B
        stations: [],
        tablesA: [],
        tablesB: [],
        prepAreas: [],
        money: 0,
        freezeCooldown: 0,
        chiliCooldown: 0
    };

    // ==================== 共享订单 ====================
    self.sharedOrder = {
        active: false,
        timer: 0,
        checkTimer: 0,       // 检测计时器
        playerAItem: null,   // 玩家A需要做的菜
        playerBItem: null,   // 玩家B需要做的菜
        playerACompleted: false,
        playerBCompleted: false,
        enemyOrder: null     // 敌方的共享订单
    };

    // ==================== 飞行菜品动画 ====================
    self.flyingItems = [];   // {item, startX, startY, endX, endY, progress, team, zone}
    self.flyingCoins = [];   // {amount, startX, startY, endX, endY, progress, team, player}

    // ==================== 警告状态 ====================
    self.warningState = {
        burnWarningTime: 0,
        customerWarningTime: {}
    };

    // ==================== 任务队列系统 ====================
    // 任务标签（点击位置显示数字）
    self.taskMarkers = [];  // {col, row, number, screenX, screenY, createTime}

    // ==================== 节奏系统（模式2专用） ====================
    // 双方队伍各自独立的节奏状态
    self.rhythmSystem = {
        enabled: false,       // 是否启用节奏系统
        config: null          // 节奏系统配置
    };
    
    // 我方节奏状态
    self.playerRhythm = null;
    
    // 敌方节奏状态
    self.enemyRhythm = null;
    
    // 阶段切换动画
    self.phaseTransition = {
        active: false,
        timer: 0,
        duration: 2.0,        // 动画持续2秒
        phaseName: '',        // 阶段名称
        phaseHint: '',        // 策略提示
        isRushHour: false     // 是否是饭点
    };

    // ==================== 当前关卡配置 ====================
    self.currentLevelConfig = null;  // 自定义关卡配置（如果有）
    
    // ==================== 教程模式 ====================
    self.isTutorialMode = false;     // 是否为教程模式
    self.tutorialConfig = null;      // 教程配置（耐心倍率等）
    
    // ==================== 初始化 ====================
    
    self.init = function() {
        var config = CONFIG.ModeCoop;
        
        // 检查是否选择了自定义关卡
        self.currentLevelConfig = null;
        var selectedLevel = CONFIG.GameMode.level;
        
        // 使用内置关卡配置（关卡1）
        console.log('加载内置关卡配置');
        
        // 初始化我方队伍
        self.playerTeam = self.createTeam(false);
        
        // 初始化敌方队伍（自动镜像）
        self.enemyTeam = self.createTeam(true);
        
        // 调试：输出所有设施的位置信息
        console.log('===== 设施位置信息 =====');
        console.log('Isometric配置:', JSON.stringify(Isometric.config));
        for (var i = 0; i < self.playerTeam.stations.length; i++) {
            var s = self.playerTeam.stations[i];
            var screenPos = Isometric.gridToScreen(s.col, s.row);
            console.log(s.type + ' at grid(' + s.col + ',' + s.row + ') -> screen(' + Math.round(screenPos.x) + ',' + Math.round(screenPos.y) + ')');
        }
        console.log('========================');
        
        // 初始化共享订单
        self.sharedOrder = {
            active: false,
            timer: 0,
            checkTimer: config.sharedOrder.checkInterval,
            playerAItem: null,
            playerBItem: null,
            playerACompleted: false,
            playerBCompleted: false,
            enemyOrder: null
        };
        
        // 清空飞行物品
        self.flyingItems = [];
        self.flyingCoins = [];
        
        // 清空任务标签
        self.taskMarkers = [];
        
        // 设置游戏时间
        self.countdownTimer = CONFIG.Game.countdownStart;
        
        // 进入倒计时状态
        self.state = 'countdown';
        
        // 初始化节奏系统（模式2专用）
        self.initRhythmSystem();
        
        // 根据模式设置计时器
        if (self.rhythmSystem.enabled) {
            // 节奏模式：从0开始正计时
            self.gameTimer = 0;
        } else {
            // 标准模式：从120开始倒计时
            self.gameTimer = CONFIG.Game.duration;
        }
        
        // 初始化开发者坐标模式
        self.initDevCoordMode();
    };
    
    /**
     * 初始化教程模式
     * @param {object} tutorialConfig 教程配置
     */
    self.initTutorial = function(tutorialConfig) {
        console.log('初始化教程模式');
        
        // 设置教程标志
        self.isTutorialMode = true;
        self.tutorialConfig = tutorialConfig || {};
        
        var config = CONFIG.ModeCoop;
        var showEnemy = tutorialConfig && tutorialConfig.showEnemy;
        var enableEnemyAI = tutorialConfig && tutorialConfig.enableEnemyAI;
        
        // 只初始化我方队伍
        self.playerTeam = self.createTeam(false);
        
        // 根据配置决定是否创建敌方队伍
        if (showEnemy) {
            // 阶段6：需要显示敌方队伍
            self.enemyTeam = self.createTeam(true);
            // 设置敌方AI行为
            if (enableEnemyAI) {
                self.enemyTeam.playerA.isAI = true;
                self.enemyTeam.playerB.isAI = true;
            }
            // 敌方队伍正常生成顾客
            // （但不需要特殊处理，敌方餐桌会正常运作）
        } else {
            // 教程模式下不创建敌方队伍（使用空对象）
            self.enemyTeam = {
                playerA: null,
                playerB: null,
                stations: [],
                tablesA: [],
                tablesB: [],
                prepAreas: [],
                money: 0,
                freezeCooldown: 0,
                chiliCooldown: 0
            };
        }
        
        // 教程模式下禁用B区域餐桌的顾客生成
        for (var i = 0; i < self.playerTeam.tablesB.length; i++) {
            self.playerTeam.tablesB[i].respawnTimer = 999999;  // 永不生成
        }
        
        // 教程模式下隐藏AI队友B（设为不可见）
        if (self.playerTeam.playerB) {
            self.playerTeam.playerB.isHidden = true;
        }
        
        // 初始化共享订单（教程模式下禁用）
        self.sharedOrder = {
            active: false,
            timer: 0,
            checkTimer: 999999,  // 永不触发
            playerAItem: null,
            playerBItem: null,
            playerACompleted: false,
            playerBCompleted: false,
            enemyOrder: null
        };
        
        // 清空飞行物品
        self.flyingItems = [];
        self.flyingCoins = [];
        
        // 清空任务标签
        self.taskMarkers = [];
        
        // 教程模式无时间限制
        self.countdownTimer = 0;  // 跳过倒计时
        self.gameTimer = 0;
        
        // 直接进入游戏状态
        self.state = 'playing';
        
        // 禁用节奏系统
        self.rhythmSystem = { enabled: false, config: null };
        self.playerRhythm = null;
        self.enemyRhythm = null;
        
        // 阻止A区域顾客自动生成（由教程控制）
        for (var j = 0; j < self.playerTeam.tablesA.length; j++) {
            self.playerTeam.tablesA[j].respawnTimer = 999999;
        }
        
        // 重置道具冷却（教程模式下无冷却）
        self.playerTeam.freezeCooldown = 0;
        self.playerTeam.chiliCooldown = 0;
        
        console.log('教程模式初始化完成, showEnemy=' + showEnemy + ', enableEnemyAI=' + enableEnemyAI);
    };
    
    /**
     * 教程模式：使用道具（无冷却限制）
     * @param {string} powerupType 道具类型 'freeze' 或 'chili'
     * @param {string} user 'player' 或 'enemy'
     */
    self.usePowerup = function(powerupType, user) {
        if (!self.isTutorialMode) {
            // 非教程模式使用标准道具逻辑
            if (user === 'player') {
                self.usePlayerPowerup(powerupType);
            } else {
                self.useEnemyPowerup(powerupType);
            }
            return;
        }
        
        // 教程模式：直接使用道具，无冷却限制
        var targetTeam = self.enemyTeam;
        
        if (powerupType === 'freeze') {
            // 冻住敌方两个玩家
            if (targetTeam.playerA) targetTeam.playerA.applyFreeze();
            if (targetTeam.playerB) targetTeam.playerB.applyFreeze();
            
            if (typeof AudioManager !== 'undefined') AudioManager.playPickup();
            if (typeof EffectsManager !== 'undefined') {
                EffectsManager.addFloatingText('❄️ 冰冻敌方!', CONFIG.Screen.width / 2, 100, '#00BCD4', 24);
            }
            console.log('[教程] 使用冰冻道具');
        } else if (powerupType === 'chili') {
            // 致盲敌方两个玩家
            if (targetTeam.playerA) targetTeam.playerA.applyBlind();
            if (targetTeam.playerB) targetTeam.playerB.applyBlind();
            
            if (typeof AudioManager !== 'undefined') AudioManager.playPickup();
            if (typeof EffectsManager !== 'undefined') {
                EffectsManager.addFloatingText('🌶️ 辣椒敌方!', CONFIG.Screen.width / 2, 100, '#F44336', 24);
            }
            console.log('[教程] 使用辣椒道具');
        }
    };
    
    /**
     * 教程模式：生成指定餐桌的顾客
     * @param {number} tableIndex A区域餐桌索引
     * @param {string} orderedItem 指定的订单物品（如 'CookedMeat'）
     */
    self.tutorialSpawnCustomer = function(tableIndex, orderedItem) {
        if (!self.isTutorialMode) return;
        
        var table = self.playerTeam.tablesA[tableIndex];
        if (!table) return;
        
        // 生成顾客
        table.state = 'ordering';
        table.customer = { id: Date.now() };
        
        // 设置指定订单
        for (var key in CONFIG.Orders) {
            if (CONFIG.Orders[key].requiredItem === orderedItem) {
                table.order = CONFIG.Orders[key];
                break;
            }
        }
        
        // 教程模式下耐心值加倍
        var patienceMultiplier = self.tutorialConfig.patienceMultiplier || 2.0;
        table.patienceTimer = CONFIG.Customer.patienceTime * patienceMultiplier;
        
        console.log('教程：生成顾客，订单=' + orderedItem);
    };
    
    /**
     * 结束教程模式
     */
    self.endTutorial = function() {
        self.isTutorialMode = false;
        self.tutorialConfig = null;
    };
    
    /**
     * 初始化节奏系统（模式2专用）
     * 根据当前合作模式决定是否启用节奏系统
     */
    self.initRhythmSystem = function() {
        var coopMode = CONFIG.GameMode.coopMode || 1;
        var modeConfig = CONFIG.CoopModes[coopMode - 1];
        
        // 检查是否启用节奏系统
        if (modeConfig && modeConfig.rhythmSystem && modeConfig.rhythmSystem.enabled) {
            console.log('启用节奏系统（模式2）');
            
            self.rhythmSystem.enabled = true;
            self.rhythmSystem.config = modeConfig.rhythmSystem;
            
            // 初始化我方节奏状态
            self.playerRhythm = self.createRhythmState(self.playerTeam);
            
            // 初始化敌方节奏状态
            self.enemyRhythm = self.createRhythmState(self.enemyTeam);
            
            // 禁用原有的顾客自动重生
            self.disableAutoRespawn(self.playerTeam);
            self.disableAutoRespawn(self.enemyTeam);
        } else {
            console.log('使用标准模式（模式1）');
            self.rhythmSystem.enabled = false;
            self.playerRhythm = null;
            self.enemyRhythm = null;
        }
    };
    
    /**
     * 创建节奏状态对象
     * @param {object} team 队伍对象
     */
    self.createRhythmState = function(team) {
        var config = self.rhythmSystem.config;
        var phase1Config = config.phases.phase1;
        
        // 选择活跃餐桌（悠闲时段只有部分餐桌）
        var allTables = team.tablesA.concat(team.tablesB);
        var activeTables = self.selectActiveTables(allTables, phase1Config.activeTables || allTables.length);
        
        return {
            // 当前阶段：'phase1', 'rushHour1', 'phase2', 'rushHour2', 'ended'
            currentPhase: 'phase1',
            
            // 阶段数据
            customerCount: phase1Config.customerCount,    // 剩余顾客数
            avgInterval: phase1Config.avgInterval,        // 平均间隔
            timeLimit: phase1Config.timeLimit,            // 时间限制（饭点有）
            phaseTimer: 0,                                // 阶段计时器（饭点倒计时用）
            activeTables: activeTables,                   // 当前阶段活跃的餐桌
            patienceMultiplier: phase1Config.patienceMultiplier || 1.0,  // 耐心倍率
            
            // 餐桌独立计时器
            tableTimers: {},  // tableKey -> { timer: number, waitingForCustomer: boolean }
            
            // 统计
            servedCount: 0,     // 已服务顾客数
            totalServed: 0,     // 本局总服务数
            
            // 关联队伍
            team: team
        };
    };
    
    /**
     * 选择活跃餐桌（A区和B区均匀分配）
     * @param {array} allTables 所有餐桌
     * @param {number} count 需要的活跃餐桌数
     * @returns {array} 活跃餐桌的key列表
     */
    self.selectActiveTables = function(allTables, count) {
        // 如果需要的数量大于等于总数，返回全部
        if (count >= allTables.length) {
            var allKeys = allTables.map(function(t) { return t.zone + '_' + t.tableIndex; });
            console.log('[节奏系统] 选择全部餐桌: ' + allKeys.join(', '));
            return allKeys;
        }
        
        // 按区域分组
        var tablesA = allTables.filter(function(t) { return t.zone === 'A'; });
        var tablesB = allTables.filter(function(t) { return t.zone === 'B'; });
        
        // 均匀分配：A区和B区各分一半
        var countA = Math.ceil(count / 2);   // A区至少分一半（向上取整）
        var countB = count - countA;          // B区分剩余的
        
        // 确保不超过各区域的餐桌数
        countA = Math.min(countA, tablesA.length);
        countB = Math.min(countB, tablesB.length);
        
        // 如果某区域不够，把名额给另一区域
        if (countA + countB < count) {
            var remaining = count - countA - countB;
            if (countA < tablesA.length) {
                countA = Math.min(countA + remaining, tablesA.length);
            } else if (countB < tablesB.length) {
                countB = Math.min(countB + remaining, tablesB.length);
            }
        }
        
        // 随机选择各区域的餐桌
        var shuffledA = tablesA.slice().sort(function() { return Math.random() - 0.5; });
        var shuffledB = tablesB.slice().sort(function() { return Math.random() - 0.5; });
        
        var selectedA = shuffledA.slice(0, countA);
        var selectedB = shuffledB.slice(0, countB);
        
        var selected = selectedA.concat(selectedB);
        var selectedKeys = selected.map(function(t) { return t.zone + '_' + t.tableIndex; });
        
        console.log('[节奏系统] 选择活跃餐桌 (A区' + countA + '个 + B区' + countB + '个 = ' + count + '/' + allTables.length + '): ' + selectedKeys.join(', '));
        return selectedKeys;
    };
    
    /**
     * 禁用自动重生（节奏模式下使用节奏系统控制顾客）
     */
    self.disableAutoRespawn = function(team) {
        // 清空所有餐桌的重生计时器，并清除已有顾客
        var allTables = team.tablesA.concat(team.tablesB);
        for (var i = 0; i < allTables.length; i++) {
            var table = allTables[i];
            table.respawnTimer = -1;  // 负值表示不自动重生
            table.rhythmControlled = true;  // 标记为节奏系统控制
            
            // 清除已有顾客（节奏系统会重新控制生成）
            table.state = 'empty';
            table.customer = null;
            table.order = null;
            table.patienceTimer = 0;
        }
    };
    
    /**
     * 初始化开发者坐标显示模式
     * 按 D 键开启/关闭，显示实时坐标信息
     */
    self.initDevCoordMode = function() {
        // 初始化全局变量
        window.devCoordMode = false;
        window.devMousePos = null;
        
        // 键盘事件：按D键切换
        document.addEventListener('keydown', function(e) {
            if (e.key === 'd' || e.key === 'D') {
                window.devCoordMode = !window.devCoordMode;
                console.log('开发者坐标模式: ' + (window.devCoordMode ? '开启' : '关闭'));
            }
        });
        
        // 获取canvas元素
        var canvas = document.getElementById('gameCanvas');
        if (!canvas) return;
        
        // 计算缩放比例的辅助函数
        var getScale = function() {
            var rect = canvas.getBoundingClientRect();
            return {
                scaleX: CONFIG.Screen.width / rect.width,
                scaleY: CONFIG.Screen.height / rect.height,
                rect: rect
            };
        };
        
        // 鼠标移动事件
        canvas.addEventListener('mousemove', function(e) {
            if (!window.devCoordMode) return;
            var scale = getScale();
            window.devMousePos = {
                x: (e.clientX - scale.rect.left) * scale.scaleX,
                y: (e.clientY - scale.rect.top) * scale.scaleY
            };
        });
        
        // 触摸移动事件
        canvas.addEventListener('touchmove', function(e) {
            if (!window.devCoordMode) return;
            if (e.touches.length > 0) {
                var touch = e.touches[0];
                var scale = getScale();
                window.devMousePos = {
                    x: (touch.clientX - scale.rect.left) * scale.scaleX,
                    y: (touch.clientY - scale.rect.top) * scale.scaleY
                };
            }
        });
        
        // 触摸开始事件（点击时更新位置）
        canvas.addEventListener('touchstart', function(e) {
            if (!window.devCoordMode) return;
            if (e.touches.length > 0) {
                var touch = e.touches[0];
                var scale = getScale();
                window.devMousePos = {
                    x: (touch.clientX - scale.rect.left) * scale.scaleX,
                    y: (touch.clientY - scale.rect.top) * scale.scaleY
                };
            }
        });
        
        // 鼠标点击事件（记录点击位置到控制台）
        canvas.addEventListener('click', function(e) {
            if (!window.devCoordMode) return;
            var scale = getScale();
            var x = Math.round((e.clientX - scale.rect.left) * scale.scaleX);
            var y = Math.round((e.clientY - scale.rect.top) * scale.scaleY);
            console.log('📍 点击坐标: X=' + x + ', Y=' + y);
        });
    };

    /**
     * 创建一个队伍
     */
    self.createTeam = function(isEnemy) {
        var config = CONFIG.ModeCoop;
        var customConfig = self.currentLevelConfig;  // 自定义关卡配置
        
        var team = {
            playerA: null,
            playerB: null,
            stations: [],
            tablesA: [],
            tablesB: [],
            prepAreas: [],
            money: 0,
            freezeCooldown: 0,
            chiliCooldown: 0,
            isEnemy: isEnemy
        };
        
        // 获取出生点（优先使用自定义配置）
        var spawnA, spawnB;
        if (customConfig && customConfig.map) {
            spawnA = customConfig.map.spawnPointA;
            spawnB = customConfig.map.spawnPointB;
        } else {
            spawnA = config.map.spawnPointA;
            spawnB = config.map.spawnPointB;
        }
        
        // 创建玩家A
        team.playerA = new Player(isEnemy);
        team.playerA.gridCol = spawnA[0];
        team.playerA.gridRow = spawnA[1];
        var posA = self.gridToPixel(spawnA[0], spawnA[1]);
        team.playerA.x = posA.x;
        team.playerA.y = posA.y;
        team.playerA.zone = 'A';  // 负责绿色区域
        team.playerA.isAI = isEnemy;  // 敌方的A也是AI
        
        // 创建玩家B（AI）
        team.playerB = new Player(isEnemy);
        team.playerB.gridCol = spawnB[0];
        team.playerB.gridRow = spawnB[1];
        var posB = self.gridToPixel(spawnB[0], spawnB[1]);
        team.playerB.x = posB.x;
        team.playerB.y = posB.y;
        team.playerB.zone = 'B';  // 负责蓝色区域
        team.playerB.isAI = true;
        
        // 初始化任务队列（仅玩家A使用，AI不需要）
        team.playerA.taskQueue = [];
        team.playerB.taskQueue = [];
        
        // 重写setMoveTarget以使用合作模式寻路
        self.overridePlayerMovement(team.playerA);
        self.overridePlayerMovement(team.playerB);
        
        // 创建设施（使用自定义配置或默认配置）
        team.stations = self.createStations(team, customConfig);
        
        // 分类餐桌
        for (var i = 0; i < team.stations.length; i++) {
            var station = team.stations[i];
            if (station.type === 'table') {
                if (station.zone === 'A') {
                    team.tablesA.push(station);
                } else if (station.zone === 'B') {
                    team.tablesB.push(station);
                }
            } else if (station.type === 'prepArea') {
                team.prepAreas.push(station);
            }
        }
        
        // 初始化顾客（错开到来）
        var staggerDelays = CONFIG.Customer.stagger.initialDelays;
        for (var j = 0; j < team.tablesA.length; j++) {
            team.tablesA[j].respawnTimer = staggerDelays[j % staggerDelays.length];
        }
        for (var k = 0; k < team.tablesB.length; k++) {
            team.tablesB[k].respawnTimer = staggerDelays[k % staggerDelays.length] + 0.5;
        }
        
        return team;
    };

    /**
     * 检查是否应该跳过创建某个原料台（根据关卡设置）
     * @param {string} stationKey 原料台key（如 MeatSource）
     * @param {object} levelOrders 关卡订单开关设置
     * @param {object} orderToSource 订单类型到原料台的映射
     * @returns {boolean} 是否应该跳过
     */
    function shouldSkipStation(stationKey, levelOrders, orderToSource) {
        // 检查每个订单类型对应的原料台
        for (var orderType in orderToSource) {
            var sourceKey = orderToSource[orderType];
            // 如果当前station是某个订单类型对应的原料台
            if (stationKey === sourceKey) {
                // 如果该订单类型被关闭，则跳过创建
                if (!levelOrders[orderType]) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * 创建设施
     * @param {object} team 队伍对象
     * @param {object} customConfig 自定义关卡配置（可选）
     */
    self.createStations = function(team, customConfig) {
        var stations = [];
        
        // 使用自定义配置或默认配置
        var stationConfigs;
        if (customConfig && customConfig.stations) {
            stationConfigs = customConfig.stations;
            console.log('使用自定义关卡设施配置');
        } else {
            stationConfigs = CONFIG.ModeCoop.stations;
            console.log('使用默认设施配置');
        }
        
        // 获取关卡设置（订单开关）
        var levelOrders = CONFIG.LevelSettings.orders;
        var orderToSource = CONFIG.LevelSettings.orderToSource;
        
        for (var key in stationConfigs) {
            if (stationConfigs.hasOwnProperty(key)) {
                var config = stationConfigs[key];
                
                // 根据关卡设置过滤原料台
                if (shouldSkipStation(key, levelOrders, orderToSource)) {
                    console.log('关卡设置跳过原料台:', key);
                    continue;
                }
                var station;
                
                // 获取位置（自定义配置使用 col/row，默认配置使用 position）
                var stationCol = config.col || (config.position ? config.position[0] : 1);
                var stationRow = config.row || (config.position ? config.position[1] : 1);
                
                // 标准化配置格式 - 保留所有原始配置属性
                var normalizedConfig = {
                    type: config.type,
                    col: stationCol,
                    row: stationRow,
                    position: [stationCol, stationRow],
                    zone: config.zone,
                    outputItem: config.outputItem || config.item,
                    // 加工设备需要的属性
                    inputItem: config.inputItem,
                    processTime: config.processTime,
                    burnDelay: config.burnDelay,
                    recipes: config.recipes,  // 多配方支持
                    burntItem: config.burntItem,
                    slotCount: config.slotCount,
                    // 咖啡机需要的属性
                    capacity: config.capacity,
                    productionTime: config.productionTime,
                    // 餐桌需要的属性
                    tableIndex: config.tableIndex
                };
                
                switch (config.type) {
                    case 'grill':
                        station = new Grill(normalizedConfig);
                        // 合作模式：添加双槽位支持
                        self.upgradeToDualSlot(station, 'grill');
                        break;
                    case 'choppingBoard':
                        station = new ChoppingBoard(normalizedConfig);
                        // 合作模式：添加双槽位支持
                        self.upgradeToDualSlot(station, 'choppingBoard');
                        break;
                    case 'source':
                        station = new SourceStation(normalizedConfig);
                        break;
                    case 'trash':
                        station = new Trash(normalizedConfig);
                        break;
                    case 'table':
                        station = new Table(normalizedConfig);
                        station.zone = config.zone;
                        break;
                    case 'prepArea':
                        station = self.createPrepArea(normalizedConfig);
                        break;
                    case 'coffeeMachine':
                        station = new CoffeeMachine(normalizedConfig);
                        break;
                    case 'sharedOrder':
                        // 共享订单位置，不创建实体
                        continue;
                    default:
                        continue;
                }
                
                if (station) {
                    station.id = key;  // 保存设施ID用于教程查找
                    station.zone = config.zone || null;
                    // 使用合作模式坐标转换
                    var pos = self.gridToPixel(stationCol, stationRow);
                    station.x = pos.x;
                    station.y = pos.y;
                    stations.push(station);
                }
            }
        }
        
        return stations;
    };
    
    /**
     * 升级加工设备为双槽位（合作模式专用）
     * 为 Grill 和 ChoppingBoard 添加双槽位属性和方法
     */
    self.upgradeToDualSlot = function(processor, type) {
        // 双槽位配置
        processor.isDualSlot = true;
        processor.slotCount = 2;
        
        // 双槽位数据结构
        processor.slots = [
            { state: 'empty', item: null, recipe: null, processTimer: 0, processTime: 0, burnTimer: 0, burnDelay: 0 },
            { state: 'empty', item: null, recipe: null, processTimer: 0, processTime: 0, burnTimer: 0, burnDelay: 0 }
        ];
        
        // 记录原始 update 方法
        var originalUpdate = processor.update.bind(processor);
        
        // 重写 update 方法支持双槽位
        processor.update = function(dt) {
            for (var i = 0; i < processor.slots.length; i++) {
                var slot = processor.slots[i];
                
                if (slot.state === 'processing') {
                    slot.processTimer -= dt;
                    if (slot.processTimer <= 0) {
                        slot.state = 'ready';
                        slot.item = slot.recipe.outputItem;
                        // 烤架特有：设置烧焦计时
                        if (type === 'grill' && slot.recipe.burnDelay) {
                            slot.burnDelay = slot.recipe.burnDelay;
                            slot.burnTimer = slot.recipe.burnDelay;
                        }
                    }
                } else if (slot.state === 'ready' && type === 'grill') {
                    // 烤架特有：烧焦倒计时
                    if (slot.burnDelay > 0) {
                        slot.burnTimer -= dt;
                        if (slot.burnTimer <= 0) {
                            slot.state = 'burnt';
                            slot.item = slot.recipe.burntItem;
                        }
                    }
                }
            }
            
            // 更新整体状态（用于兼容旧代码）
            processor.state = processor.getOverallState();
        };
        
        // 获取整体状态（用于兼容旧代码）
        processor.getOverallState = function() {
            var hasProcessing = false;
            var hasReady = false;
            var hasBurnt = false;
            var hasEmpty = false;
            
            for (var i = 0; i < processor.slots.length; i++) {
                var s = processor.slots[i].state;
                if (s === 'processing') hasProcessing = true;
                if (s === 'ready') hasReady = true;
                if (s === 'burnt') hasBurnt = true;
                if (s === 'empty') hasEmpty = true;
            }
            
            // 优先返回可交互状态
            if (hasReady || hasBurnt) return hasReady ? 'ready' : 'burnt';
            if (hasProcessing) return hasEmpty ? 'partial' : 'processing';
            return 'empty';
        };
        
        // 找空闲槽位
        processor.getEmptySlot = function() {
            for (var i = 0; i < processor.slots.length; i++) {
                if (processor.slots[i].state === 'empty') return i;
            }
            return -1;
        };
        
        // 找最先完成的成品槽位（优先取走已完成的）
        processor.getReadySlot = function() {
            // 优先返回 ready 状态（成品）
            for (var i = 0; i < processor.slots.length; i++) {
                if (processor.slots[i].state === 'ready') return i;
            }
            // 其次返回 burnt 状态（烧焦）
            for (var j = 0; j < processor.slots.length; j++) {
                if (processor.slots[j].state === 'burnt') return j;
            }
            return -1;
        };
        
        // 获取槽位进度
        processor.getSlotProgress = function(slotIndex) {
            var slot = processor.slots[slotIndex];
            if (slot.state === 'processing' && slot.processTime > 0) {
                return 1 - (slot.processTimer / slot.processTime);
            }
            return (slot.state === 'ready' || slot.state === 'burnt') ? 1 : 0;
        };
        
        // 获取槽位烧焦进度（仅烤架）
        processor.getSlotBurnProgress = function(slotIndex) {
            var slot = processor.slots[slotIndex];
            if (slot.state === 'ready' && slot.burnDelay > 0) {
                return 1 - (slot.burnTimer / slot.burnDelay);
            }
            return slot.state === 'burnt' ? 1 : 0;
        };
        
        // 初始化整体状态
        processor.state = 'empty';
    };

    /**
     * 创建预制菜区（支持多个物品存储）
     */
    self.createPrepArea = function(config) {
        return {
            type: 'prepArea',
            col: config.position[0],
            row: config.position[1],
            capacity: config.capacity || 4,
            storedItems: [],  // 存储的菜品数组
            
            // 兼容旧代码：storedItem 属性（返回第一个物品或null）
            get storedItem() {
                return this.storedItems.length > 0 ? this.storedItems[0] : null;
            },
            set storedItem(val) {
                if (val === null) {
                    this.storedItems = [];
                } else {
                    this.storedItems = [val];
                }
            },
            
            // 更新（空实现，防止报错）
            update: function(dt) {},
            
            // 检查是否已满
            isFull: function() {
                return this.storedItems.length >= this.capacity;
            },
            
            // 检查是否为空
            isEmpty: function() {
                return this.storedItems.length === 0;
            },
            
            // 获取存储数量
            getCount: function() {
                return this.storedItems.length;
            },
            
            // 放入菜品
            putItem: function(item) {
                if (!this.isFull()) {
                    this.storedItems.push(item);
                    return true;
                }
                return false;
            },
            
            // 取出菜品（取出最后放入的，后进先出）
            takeItem: function() {
                if (this.storedItems.length > 0) {
                    return this.storedItems.pop();
                }
                return null;
            },
            
            // 查找特定类型的菜品
            findItem: function(itemType) {
                for (var i = 0; i < this.storedItems.length; i++) {
                    if (this.storedItems[i] === itemType) {
                        return i;
                    }
                }
                return -1;
            },
            
            // 取出特定类型的菜品
            takeSpecificItem: function(itemType) {
                var index = this.findItem(itemType);
                if (index !== -1) {
                    return this.storedItems.splice(index, 1)[0];
                }
                return null;
            },
            
            // 交互（智能模式 v2）
            // 核心逻辑：
            // 1. 卡手检查（预制区满 AND 手满）→ 不操作
            // 2. 手满时先存入腾空位
            // 3. 预制区有顾客需要的 → 所有匹配菜品飞向顾客
            // 4. 无顾客需求时存入成品
            interact: function(player, needingTables) {
                var finishedItems = ['CookedMeat', 'ChoppedCelery', 'Fries', 'Coffee'];
                var self = this;
                var result = { success: false, actions: [] };
                
                // 检查玩家手上的成品
                var playerFinishedItem = null;
                var playerFinishedSlot = -1;
                for (var i = 0; i < finishedItems.length; i++) {
                    var slot = player.hasItem(finishedItems[i]);
                    if (slot !== -1) {
                        playerFinishedItem = finishedItems[i];
                        playerFinishedSlot = slot;
                        break;
                    }
                }
                
                var hasEmptySlot = player.hasEmptySlot();
                var handsFull = !hasEmptySlot && playerFinishedItem;
                
                // ========== 1. 卡手检查 ==========
                if (this.isFull() && !hasEmptySlot) {
                    return { success: false, reason: 'stuck', actions: [] };
                }
                
                // ========== 2. 手满时先存入腾空位 ==========
                var didStore = false;
                if (handsFull && !this.isFull()) {
                    var item = player.removeItem(playerFinishedSlot);
                    this.storedItems.push(item);
                    result.actions.push({ action: 'put', item: item });
                    didStore = true;
                    hasEmptySlot = true; // 现在有空位了
                }
                
                // ========== 3. 检查预制区是否有顾客需要的菜品 ==========
                // needingTables 是 { itemType: table } 的映射
                var servedItems = [];
                if (needingTables && hasEmptySlot) {
                    for (var itemType in needingTables) {
                        var table = needingTables[itemType];
                        var itemIndex = self.findItem(itemType);
                        if (itemIndex !== -1 && table && !table.pendingServe) {
                            // 从预制区取出并标记飞向顾客
                            var servedItem = self.storedItems.splice(itemIndex, 1)[0];
                            table.pendingServe = true;
                            servedItems.push({
                                item: servedItem,
                                table: table
                            });
                        }
                    }
                }
                
                if (servedItems.length > 0) {
                    result.success = true;
                    result.actions.push({ action: 'serve', items: servedItems });
                    return result;
                }
                
                // ========== 4. 无顾客需求时存入成品 ==========
                if (!didStore && playerFinishedItem && !this.isFull()) {
                    var putItem = player.removeItem(playerFinishedSlot);
                    this.storedItems.push(putItem);
                    result.actions.push({ action: 'put', item: putItem });
                    result.success = true;
                    return result;
                }
                
                // 如果只做了存入操作
                if (didStore) {
                    result.success = true;
                }
                
                return result;
            }
        };
    };

    /**
     * 重写玩家移动方法
     */
    self.overridePlayerMovement = function(player) {
        player.setMoveTarget = function(col, row, station) {
            var path = self.findPath(this.gridCol, this.gridRow, col, row);
            
            if (path && path.length > 0) {
                if (path[0].col === this.gridCol && path[0].row === this.gridRow) {
                    path.shift();
                }
                this.path = path;
                this.interactTarget = station || null;
                
                if (path.length > 0) {
                    this.startMoveToNextCellCoop();
                } else {
                    // 玩家已经在目标位置，确保 isMoving 为 false 以触发交互
                    this.isMoving = false;
                    console.log('玩家已在交互位置，等待下一帧执行交互');
                }
            } else if (station) {
                // 没有路径但有交互目标（玩家已在位置），直接设置交互目标
                this.interactTarget = station;
                this.isMoving = false;
                console.log('无需移动，直接设置交互目标');
            }
        };
        
        player.startMoveToNextCellCoop = function() {
            if (this.path.length === 0) {
                this.isMoving = false;
                return;
            }
            var nextCell = this.path[0];
            this.targetCol = nextCell.col;
            this.targetRow = nextCell.row;
            
            var targetPos = self.gridToPixel(nextCell.col, nextCell.row);
            this.targetX = targetPos.x;
            this.targetY = targetPos.y;
            this.isMoving = true;
        };
        
        // 重写update中的移动完成检测
        var originalUpdate = player.update.bind(player);
        player.update = function(dt) {
            if (this.isFrozen) {
                this.frozenTimer -= dt;
                if (this.frozenTimer <= 0) {
                    this.isFrozen = false;
                }
                return;
            }
            
            if (this.isBlinded) {
                this.blindedTimer -= dt;
                if (this.blindedTimer <= 0) {
                    this.isBlinded = false;
                    this.blindedTimer = 0;
                }
            }
            
            // 道具冷却
            if (this.freezeCooldown > 0) this.freezeCooldown -= dt;
            if (this.chiliCooldown > 0) this.chiliCooldown -= dt;
            
            // 移动逻辑
            if (this.isMoving) {
                var dx = this.targetX - this.x;
                var dy = this.targetY - this.y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                var speed = CONFIG.Player.moveSpeed * CONFIG.ModeCoop.map.cellSize;
                var step = speed * dt;
                
                if (dist <= step) {
                    this.x = this.targetX;
                    this.y = this.targetY;
                    this.gridCol = this.targetCol;
                    this.gridRow = this.targetRow;
                    
                    this.path.shift();
                    if (this.path.length > 0) {
                        this.startMoveToNextCellCoop();
                    } else {
                        this.isMoving = false;
                        
                        // 如果没有交互目标（点击的是空地），移除标签并执行下一个任务
                        if (!this.interactTarget && !this.isAI) {
                            // 移除当前位置的任务标签
                            self.removeTaskMarker(this.gridCol, this.gridRow);
                            self.updateTaskMarkerNumbers();
                            
                            // 检查是否有下一个任务
                            if (this.taskQueue && this.taskQueue.length > 0) {
                                self.executeNextTask(this);
                            }
                        }
                    }
                } else {
                    this.x += (dx / dist) * step;
                    this.y += (dy / dist) * step;
                }
            }
        };
    };

    // ==================== 坐标转换 ====================
    
    self.gridToPixel = function(col, row) {
        var config = CONFIG.ModeCoop.map;
        return {
            x: config.offsetX + (col - 0.5) * config.cellSize,
            y: config.offsetY + (row - 0.5) * config.cellSize
        };
    };
    
    self.pixelToGrid = function(x, y) {
        var config = CONFIG.ModeCoop.map;
        return {
            col: Math.round((x - config.offsetX) / config.cellSize + 0.5),
            row: Math.round((y - config.offsetY) / config.cellSize + 0.5)
        };
    };

    // ==================== 寻路 ====================
    
    self.isWalkable = function(col, row) {
        // 优先使用自定义关卡的可行走区域
        var walkable;
        if (self.currentLevelConfig && self.currentLevelConfig.walkableArea) {
            walkable = self.currentLevelConfig.walkableArea;
        } else {
            walkable = CONFIG.ModeCoop.map.walkableCells;
        }
        
        for (var i = 0; i < walkable.length; i++) {
            if (walkable[i][0] === col && walkable[i][1] === row) {
                return true;
            }
        }
        return false;
    };
    
    self.canInteract = function(playerCol, playerRow, targetCol, targetRow) {
        var dx = Math.abs(targetCol - playerCol);
        var dy = Math.abs(targetRow - playerRow);
        
        // 必须在相邻范围内（1格以内）
        if (dx > 1 || dy > 1 || (dx + dy) === 0) {
            return false;
        }
        
        // 四方向相邻（上下左右）：始终允许
        if (dx + dy === 1) {
            return true;
        }
        
        // 对角线相邻：只有目标设施在角落格子时才允许
        if (dx === 1 && dy === 1) {
            var diagonalCells = CONFIG.ModeCoop.diagonalInteractCells;
            if (diagonalCells) {
                for (var i = 0; i < diagonalCells.length; i++) {
                    if (diagonalCells[i][0] === targetCol && diagonalCells[i][1] === targetRow) {
                        return true;  // 目标在角落，允许对角线交互
                    }
                }
            }
            return false;  // 目标不在角落，不允许对角线交互
        }
        
        return false;
    };
    
    self.findPath = function(startCol, startRow, endCol, endRow) {
        // 如果终点不可走，找最近的可交互位置
        if (!self.isWalkable(endCol, endRow)) {
            var interactPos = self.getInteractPosition(endCol, endRow);
            if (interactPos) {
                endCol = interactPos.col;
                endRow = interactPos.row;
            } else {
                return null;
            }
        }
        
        // 简单A*寻路
        var openList = [{ col: startCol, row: startRow, g: 0, h: 0, f: 0, parent: null }];
        var closedList = [];
        
        while (openList.length > 0) {
            openList.sort(function(a, b) { return a.f - b.f; });
            var current = openList.shift();
            
            if (current.col === endCol && current.row === endRow) {
                var path = [];
                var node = current;
                while (node) {
                    path.unshift({ col: node.col, row: node.row });
                    node = node.parent;
                }
                return path;
            }
            
            closedList.push(current);
            
            // 8方向邻居（包含对角线）
            var neighbors = [
                { col: current.col - 1, row: current.row, cost: 1 },       // 左
                { col: current.col + 1, row: current.row, cost: 1 },       // 右
                { col: current.col, row: current.row - 1, cost: 1 },       // 上
                { col: current.col, row: current.row + 1, cost: 1 },       // 下
                { col: current.col - 1, row: current.row - 1, cost: 1.4 }, // 左上
                { col: current.col + 1, row: current.row - 1, cost: 1.4 }, // 右上
                { col: current.col - 1, row: current.row + 1, cost: 1.4 }, // 左下
                { col: current.col + 1, row: current.row + 1, cost: 1.4 }  // 右下
            ];
            
            for (var i = 0; i < neighbors.length; i++) {
                var neighbor = neighbors[i];
                
                if (!self.isWalkable(neighbor.col, neighbor.row)) continue;
                
                // 对角线移动需要检查相邻格子是否可通行（防止穿墙）
                if (neighbor.cost > 1) {
                    var dx = neighbor.col - current.col;
                    var dy = neighbor.row - current.row;
                    // 检查水平和垂直方向是否有墙挡住
                    if (!self.isWalkable(current.col + dx, current.row) && 
                        !self.isWalkable(current.col, current.row + dy)) {
                        continue;  // 两边都被挡住，不能对角线穿过
                    }
                }
                
                var inClosed = false;
                for (var j = 0; j < closedList.length; j++) {
                    if (closedList[j].col === neighbor.col && closedList[j].row === neighbor.row) {
                        inClosed = true;
                        break;
                    }
                }
                if (inClosed) continue;
                
                var g = current.g + neighbor.cost;
                var h = Math.abs(neighbor.col - endCol) + Math.abs(neighbor.row - endRow);
                var f = g + h;
                
                var inOpen = false;
                for (var k = 0; k < openList.length; k++) {
                    if (openList[k].col === neighbor.col && openList[k].row === neighbor.row) {
                        inOpen = true;
                        if (g < openList[k].g) {
                            openList[k].g = g;
                            openList[k].f = f;
                            openList[k].parent = current;
                        }
                        break;
                    }
                }
                
                if (!inOpen) {
                    openList.push({
                        col: neighbor.col,
                        row: neighbor.row,
                        g: g, h: h, f: f,
                        parent: current
                    });
                }
            }
        }
        
        return null;
    };
    
    self.getInteractPosition = function(targetCol, targetRow) {
        // 四方向交互位置（上下左右）
        var fourDirections = [
            { col: targetCol - 1, row: targetRow },      // 左
            { col: targetCol + 1, row: targetRow },      // 右
            { col: targetCol, row: targetRow - 1 },      // 上
            { col: targetCol, row: targetRow + 1 }       // 下
        ];
        
        // 对角线交互位置
        var diagonalDirections = [
            { col: targetCol - 1, row: targetRow - 1 },  // 左上
            { col: targetCol + 1, row: targetRow - 1 },  // 右上
            { col: targetCol - 1, row: targetRow + 1 },  // 左下
            { col: targetCol + 1, row: targetRow + 1 }   // 右下
        ];
        
        // 优先查找四方向
        for (var i = 0; i < fourDirections.length; i++) {
            if (self.isWalkable(fourDirections[i].col, fourDirections[i].row)) {
                return fourDirections[i];
            }
        }
        
        // 检查目标是否是角落格子，如果是则可以考虑对角线位置
        var isCorner = false;
        var diagonalCells = CONFIG.ModeCoop.diagonalInteractCells;
        if (diagonalCells) {
            for (var j = 0; j < diagonalCells.length; j++) {
                if (diagonalCells[j][0] === targetCol && diagonalCells[j][1] === targetRow) {
                    isCorner = true;
                    break;
                }
            }
        }
        
        // 只有角落格子才查找对角线方向
        if (isCorner) {
            for (var k = 0; k < diagonalDirections.length; k++) {
                if (self.isWalkable(diagonalDirections[k].col, diagonalDirections[k].row)) {
                    return diagonalDirections[k];
                }
            }
        }
        
        return null;
    };

    // ==================== 游戏更新 ====================
    
    self.update = function(dt) {
        if (self.state === 'countdown') {
            self.countdownTimer -= dt;
            if (self.countdownTimer <= 0) {
                self.state = 'playing';
            }
        } else if (self.state === 'playing') {
            // 教程模式：不进行计时
            if (self.isTutorialMode) {
                // 教程模式下只更新我方队伍（且不更新AI）
                self.updateTeamTutorial(self.playerTeam, dt);
                
                // 阶段6：更新敌方队伍（包含AI）
                if (self.tutorialConfig && self.tutorialConfig.showEnemy && self.enemyTeam.playerA) {
                    self.updateTeam(self.enemyTeam, dt, true);
                }
                
                // 更新飞行菜品
                self.updateFlyingItems(dt);
                
                // 更新飞行金币
                self.updateFlyingCoins(dt);
                
                return;  // 教程模式不执行后续逻辑
            }
            
            // 节奏模式（模式2）：不使用时间限制，由节奏系统控制结束
            if (self.rhythmSystem.enabled) {
                // 只累计时间用于显示，不触发游戏结束
                self.gameTimer += dt;
            } else {
                // 标准模式（模式1）：使用时间限制
                self.gameTimer -= dt;
                
                if (self.gameTimer <= 0) {
                    self.gameTimer = 0;
                    self.state = 'gameover';
                    return;
                }
            }
            
            // 更新我方队伍
            self.updateTeam(self.playerTeam, dt, false);
            
            // 更新敌方队伍
            self.updateTeam(self.enemyTeam, dt, true);
            
            // 更新节奏系统（模式2）
            if (self.rhythmSystem.enabled) {
                self.updateRhythmSystem(self.playerRhythm, self.playerTeam, dt);
                self.updateRhythmSystem(self.enemyRhythm, self.enemyTeam, dt);
                
                // 更新阶段切换动画
                self.updatePhaseTransition(dt);
                
                // 持续检查游戏结束条件（当双方都进入ended阶段后）
                self.checkGameEnd();
            }
            
            // 更新共享订单
            self.updateSharedOrder(dt);
            
            // 更新共享订单入场动画
            self.updateSharedOrderAppearAnim(dt);
            
            // 更新飞行菜品
            self.updateFlyingItems(dt);
            
            // 更新飞行金币
            self.updateFlyingCoins(dt);
            
            // 检查警告
            self.checkWarnings(dt);
        }
    };
    
    /**
     * 更新飞行金币
     */
    self.updateFlyingCoins = function(dt) {
        var flyDuration = 0.4;  // 金币飞行时间（秒）
        
        for (var i = self.flyingCoins.length - 1; i >= 0; i--) {
            var coin = self.flyingCoins[i];
            coin.progress += dt / flyDuration;
            
            // 更新终点位置（跟随玩家移动）
            var playerPos = self.gridToPixel(coin.player.gridCol, coin.player.gridRow);
            coin.endX = playerPos.x;
            coin.endY = playerPos.y;
            
            if (coin.progress >= 1) {
                // 飞行完成，金币到账
                coin.team.money += coin.amount;
                
                // 播放到账特效
                var screenY = coin.endY + CONFIG.Screen.height * CONFIG.Screen.splitRatio;
                EffectsManager.addMoneyText(coin.amount, coin.endX, screenY - 30);
                EffectsManager.addCoinParticles(coin.endX, screenY, 3);
                
                self.flyingCoins.splice(i, 1);
            }
        }
    };
    
    // ==================== 节奏系统更新 ====================
    
    /**
     * 更新节奏系统
     * @param {object} rhythm 节奏状态对象
     * @param {object} team 队伍对象
     * @param {number} dt 帧时间
     */
    self.updateRhythmSystem = function(rhythm, team, dt) {
        if (!rhythm || rhythm.currentPhase === 'ended') return;
        
        var config = self.rhythmSystem.config;
        var randomFactor = config.randomFactor;
        
        // 更新饭点倒计时
        if (rhythm.timeLimit !== null) {
            rhythm.phaseTimer += dt;
            
            // 饭点时间到
            if (rhythm.phaseTimer >= rhythm.timeLimit) {
                self.endRushHour(rhythm, team);
                return;
            }
        }
        
        // 更新餐桌计时器并生成顾客
        var allTables = team.tablesA.concat(team.tablesB);
        var activeTables = rhythm.activeTables || [];  // 当前阶段活跃的餐桌
        var activeTableCount = activeTables.length;    // 活跃餐桌数
        
        for (var i = 0; i < allTables.length; i++) {
            var table = allTables[i];
            var tableKey = table.zone + '_' + table.tableIndex;
            
            // 检查此餐桌是否在活跃列表中
            var isActiveTable = activeTables.indexOf(tableKey) !== -1;
            
            // 非活跃餐桌不生成顾客
            if (!isActiveTable) continue;
            
            // 初始化餐桌计时器（带错开）
            if (!rhythm.tableTimers[tableKey]) {
                // 计算初始错开时间：活跃餐桌索引 * (平均间隔 / 活跃餐桌数)
                var activeIndex = activeTables.indexOf(tableKey);
                var staggerOffset = activeIndex * (rhythm.avgInterval / activeTableCount);
                
                rhythm.tableTimers[tableKey] = {
                    timer: staggerOffset,  // 初始错开
                    waitingForCustomer: true,  // 阶段开始就等待
                    initialized: true
                };
                
                console.log('[节奏系统] 活跃餐桌 ' + tableKey + ' 初始等待时间: ' + staggerOffset.toFixed(1) + 's');
            }
            
            var tableTimer = rhythm.tableTimers[tableKey];
            
            // 如果餐桌是空的且没有在等待（顾客离开后）
            if (table.state === 'empty' && !tableTimer.waitingForCustomer && rhythm.customerCount > 0) {
                // 开始计时（顾客离开后的间隔）
                tableTimer.waitingForCustomer = true;
                
                // 计算随机间隔
                var interval = rhythm.avgInterval;
                var randomOffset = (Math.random() * 2 - 1) * interval * randomFactor;
                tableTimer.timer = interval + randomOffset;
                
                // 确保间隔不小于0.5秒
                if (tableTimer.timer < 0.5) tableTimer.timer = 0.5;
            }
            
            // 更新计时器
            if (tableTimer.waitingForCustomer && table.state === 'empty') {
                tableTimer.timer -= dt;
                
                if (tableTimer.timer <= 0 && rhythm.customerCount > 0) {
                    // 生成新顾客，应用耐心倍率
                    table.spawnCustomer(rhythm.patienceMultiplier);
                    rhythm.customerCount--;
                    tableTimer.waitingForCustomer = false;
                    
                    console.log('[节奏系统] ' + (team.isEnemy ? '敌方' : '我方') + 
                                ' - 阶段:' + rhythm.currentPhase + 
                                ' 剩余顾客:' + rhythm.customerCount +
                                ' 活跃餐桌:' + activeTableCount + '/' + allTables.length);
                }
            }
        }
        
        // 检查阶段结束条件
        self.checkPhaseEnd(rhythm, team);
    };
    
    /**
     * 检查阶段是否结束
     */
    self.checkPhaseEnd = function(rhythm, team) {
        // 检查条件：顾客数=0 且 场上无顾客
        if (rhythm.customerCount > 0) return;
        
        var allTables = team.tablesA.concat(team.tablesB);
        var hasActiveCustomer = false;
        
        for (var i = 0; i < allTables.length; i++) {
            if (allTables[i].state !== 'empty') {
                hasActiveCustomer = true;
                break;
            }
        }
        
        // 如果场上还有顾客，等待
        if (hasActiveCustomer) return;
        
        // 阶段结束，进入下一阶段
        self.advanceToNextPhase(rhythm, team);
    };
    
    /**
     * 进入下一阶段
     */
    self.advanceToNextPhase = function(rhythm, team) {
        var config = self.rhythmSystem.config;
        var currentPhase = rhythm.currentPhase;
        var nextPhase = null;
        var nextConfig = null;
        
        switch (currentPhase) {
            case 'phase1':
                nextPhase = 'rushHour1';
                nextConfig = config.phases.rushHour1;
                // 显示饭点过渡动画
                var rushIcon = nextConfig.icon || '🔥';
                self.showPhaseTransition(team, rushIcon + ' ' + nextConfig.name + '！', nextConfig.hint || '快速服务更多顾客！', true);
                break;
            case 'rushHour1':
                // 饭点1结束后直接进入结算
                rhythm.currentPhase = 'ended';
                rhythm.waitingForSettle = false;  // 清除等待标记
                // 显示结束提示
                self.showPhaseTransition(team, '🏁 营业结束', '统计结算中...', false);
                console.log('[节奏系统] ' + (team.isEnemy ? '敌方' : '我方') + ' 进入结束阶段');
                return;
        }
        
        if (nextPhase && nextConfig) {
            rhythm.currentPhase = nextPhase;
            rhythm.customerCount = nextConfig.customerCount;
            rhythm.avgInterval = nextConfig.avgInterval;
            rhythm.timeLimit = nextConfig.timeLimit;
            rhythm.phaseTimer = 0;
            rhythm.patienceMultiplier = nextConfig.patienceMultiplier || 1.0;
            
            // 更新活跃餐桌列表
            var allTables = team.tablesA.concat(team.tablesB);
            rhythm.activeTables = self.selectActiveTables(allTables, nextConfig.activeTables || allTables.length);
            
            // 重置餐桌计时器
            rhythm.tableTimers = {};
            
            console.log('[节奏系统] ' + (team.isEnemy ? '敌方' : '我方') + 
                        ' 进入阶段: ' + nextPhase + 
                        ' 顾客数:' + nextConfig.customerCount +
                        ' 活跃餐桌:' + rhythm.activeTables.length);
        }
    };
    
    /**
     * 饭点时间结束
     */
    self.endRushHour = function(rhythm, team) {
        console.log('[节奏系统] ' + (team.isEnemy ? '敌方' : '我方') + 
                    ' 饭点结束，清除剩余顾客数: ' + rhythm.customerCount);
        
        // 清除剩余顾客数
        rhythm.customerCount = 0;
        rhythm.timeLimit = null;
        
        // 标记为等待结算状态
        rhythm.waitingForSettle = true;
        
        // 显示等待结算提示
        if (team === self.playerTeam) {
            self.showPhaseTransition(team, '📋 饭点结束', '等待顾客离场后结算...', false);
        }
        
        // 注意：不立即切换阶段，等待场上顾客全部离场后再切换
        // checkPhaseEnd 会处理这个逻辑
    };
    
    /**
     * 显示阶段切换动画
     */
    self.showPhaseTransition = function(team, phaseName, phaseHint, isRushHour) {
        if (team === self.playerTeam) {
            self.phaseTransition = {
                active: true,
                timer: 0,
                duration: 2.0,
                phaseName: phaseName,
                phaseHint: phaseHint,
                isRushHour: isRushHour
            };
            
            // 播放音效
            if (isRushHour) {
                AudioManager.playSharedOrderAppear();
            }
        }
    };
    
    /**
     * 更新阶段切换动画
     */
    self.updatePhaseTransition = function(dt) {
        if (self.phaseTransition.active) {
            self.phaseTransition.timer += dt;
            if (self.phaseTransition.timer >= self.phaseTransition.duration) {
                self.phaseTransition.active = false;
            }
        }
    };
    
    /**
     * 显示饭点结束提示
     */
    self.showRushHourEnd = function(team) {
        if (team === self.playerTeam) {
            EffectsManager.addFloatingText('📋 饭点结束', 
                CONFIG.Screen.width / 2, 
                CONFIG.Screen.height - 300, 
                '#4CAF50', 24);
        }
    };
    
    /**
     * 检查游戏是否结束（节奏模式）
     */
    self.checkGameEnd = function() {
        // 检查双方是否都结束
        var playerEnded = self.playerRhythm && self.playerRhythm.currentPhase === 'ended';
        var enemyEnded = self.enemyRhythm && self.enemyRhythm.currentPhase === 'ended';
        
        // 只有当至少一方进入ended状态才检查
        if (!playerEnded && !enemyEnded) return;
        
        // 检查场上是否还有顾客
        var playerHasCustomer = self.hasActiveCustomer(self.playerTeam);
        var enemyHasCustomer = self.hasActiveCustomer(self.enemyTeam);
        
        // 调试日志（只在状态变化时输出）
        if (!self._lastGameEndCheck) {
            self._lastGameEndCheck = {};
        }
        var currentState = playerEnded + '|' + playerHasCustomer + '|' + enemyEnded + '|' + enemyHasCustomer;
        if (self._lastGameEndCheck.state !== currentState) {
            console.log('[节奏系统] 结束检查 - 我方:' + (playerEnded ? '已结束' : self.playerRhythm.currentPhase) + 
                        (playerHasCustomer ? '(有顾客)' : '(无顾客)') +
                        ' 敌方:' + (enemyEnded ? '已结束' : self.enemyRhythm.currentPhase) +
                        (enemyHasCustomer ? '(有顾客)' : '(无顾客)'));
            self._lastGameEndCheck.state = currentState;
        }
        
        if (playerEnded && !playerHasCustomer && enemyEnded && !enemyHasCustomer) {
            // 双方都结束且场上无顾客，游戏结束
            console.log('[节奏系统] ★★★ 游戏结束！★★★');
            self.state = 'gameover';
        }
    };
    
    /**
     * 检查队伍是否还有活跃顾客
     */
    self.hasActiveCustomer = function(team) {
        var allTables = team.tablesA.concat(team.tablesB);
        for (var i = 0; i < allTables.length; i++) {
            if (allTables[i].state !== 'empty') {
                return true;
            }
        }
        return false;
    };
    
    /**
     * 获取当前节奏状态（用于渲染）
     */
    self.getRhythmState = function(isEnemy) {
        if (!self.rhythmSystem.enabled) return null;
        return isEnemy ? self.enemyRhythm : self.playerRhythm;
    };

    self.updateTeam = function(team, dt, isEnemy) {
        // 更新玩家
        team.playerA.update(dt);
        team.playerB.update(dt);
        
        // 更新设施
        for (var i = 0; i < team.stations.length; i++) {
            team.stations[i].update(dt);
        }
        
        // 检查交互
        self.checkPlayerInteraction(team.playerA, team, isEnemy);
        self.checkPlayerInteraction(team.playerB, team, isEnemy);
        
        // 【新增】检查玩家手上的成品是否能自动上菜
        self.checkAutoServeFromHand(team.playerA, team);
        self.checkAutoServeFromHand(team.playerB, team);
        
        // AI控制（队友B和敌方两个）
        if (team.playerB.isAI) {
            AICoop.updatePlayer(team.playerB, team, dt, 'B');
        }
        if (team.playerA.isAI) {
            AICoop.updatePlayer(team.playerA, team, dt, 'A');
        }
        
        // 道具冷却
        if (team.freezeCooldown > 0) team.freezeCooldown -= dt;
        if (team.chiliCooldown > 0) team.chiliCooldown -= dt;
    };
    
    /**
     * 教程模式：队伍更新（只更新玩家A和设施，不更新AI）
     */
    self.updateTeamTutorial = function(team, dt) {
        // 只更新玩家A
        if (team.playerA) {
            team.playerA.update(dt);
        }
        
        // 更新设施
        for (var i = 0; i < team.stations.length; i++) {
            team.stations[i].update(dt);
        }
        
        // 检查玩家A交互
        self.checkPlayerInteraction(team.playerA, team, false);
        
        // 检查玩家A手中成品自动上菜
        self.checkAutoServeFromHand(team.playerA, team);
    };
    
    /**
     * 检查玩家手中的成品是否能自动上菜
     * 当玩家手上有成品，且有顾客需要时，自动触发上菜
     */
    self.checkAutoServeFromHand = function(player, team) {
        // 检查玩家手中是否有成品（包括所有可上菜的成品：烤肉、切菜、薯条、咖啡）
        var finishedItemTypes = ['CookedMeat', 'ChoppedCelery', 'Fries', 'Coffee'];
        var itemsToCheck = [];
        
        for (var j = 0; j < finishedItemTypes.length; j++) {
            var itemType = finishedItemTypes[j];
            var slot = player.hasItem(itemType);
            if (slot !== -1) {
                itemsToCheck.push({ item: itemType, slot: slot });
            }
        }
        
        if (itemsToCheck.length === 0) {
            return; // 手上没有成品
        }
        
        for (var i = 0; i < itemsToCheck.length; i++) {
            var itemInfo = itemsToCheck[i];
            var item = itemInfo.item;
            
            // 【最高优先级】检查共享订单
            if (self.sharedOrder.active && team === self.playerTeam) {
                var neededForSharedOrder = false;
                
                if (player.zone === 'A' && !self.sharedOrder.playerACompleted && 
                    self.sharedOrder.playerAItem === item) {
                    neededForSharedOrder = true;
                } else if (player.zone === 'B' && !self.sharedOrder.playerBCompleted && 
                    self.sharedOrder.playerBItem === item) {
                    neededForSharedOrder = true;
                }
                
                if (neededForSharedOrder) {
                    // 从玩家手中移除物品
                    player.removeItem(itemInfo.slot);
                    
                    // 提交给共享订单
                    self.submitToSharedOrder(player, team, item);
                    return; // 完成一个就返回
                }
            }
            
            // 【普通优先级】检查普通顾客
            var tables = player.zone === 'A' ? team.tablesA : team.tablesB;
            
            // 查找需要这个菜品的顾客（优先耐心最低的）
            // 【关键】排除已有菜品正在飞向的顾客（pendingServe标记）
            var targetTable = null;
            var lowestPatience = Infinity;
            
            for (var j = 0; j < tables.length; j++) {
                var table = tables[j];
                if (table.state === 'ordering' && table.order && 
                    table.order.requiredItem === item && !table.pendingServe) {
                    if (table.patienceTimer < lowestPatience) {
                        lowestPatience = table.patienceTimer;
                        targetTable = table;
                    }
                }
            }
            
            if (targetTable) {
                // 从玩家手中移除物品
                player.removeItem(itemInfo.slot);
                
                // 【关键】立即标记顾客为"等待送达"，防止重复发送
                targetTable.pendingServe = true;
                
                var startPos = self.gridToPixel(player.gridCol, player.gridRow);
                var endPos = self.gridToPixel(targetTable.col, targetTable.row);
                
                // 创建飞行动画
                self.flyingItems.push({
                    item: item,
                    startX: startPos.x,
                    startY: startPos.y,
                    endX: endPos.x,
                    endY: endPos.y,
                    progress: 0,
                    team: team,
                    targetTable: targetTable,
                    isSharedOrder: false,
                    zone: player.zone
                });
                
                // 播放音效和特效
                if (team === self.playerTeam && !player.isAI) {
                    AudioManager.playServeSuccess();
                    var screenY = startPos.y + CONFIG.Screen.height * CONFIG.Screen.splitRatio;
                    EffectsManager.addSuccessText('自动上菜!', startPos.x, screenY - 30);
                }
                
                return; // 完成一个就返回，下一帧再检查其他的
            }
        }
    };

    // ==================== 交互处理 ====================
    
    self.checkPlayerInteraction = function(player, team, isEnemy) {
        if (!player.isMoving && player.interactTarget) {
            var target = player.interactTarget;
            
            if (self.canInteract(player.gridCol, player.gridRow, target.col, target.row)) {
                if (player.isFrozen) {
                    player.interactTarget = null;
                    return;
                }
                
                var prevState = target.state;
                var prevInventory = player.inventory.slice();
                
                // 执行交互
                var result = self.executeInteraction(player, target, team);
                
                // 播放反馈（只对玩家控制的角色）
                if (!isEnemy && !player.isAI && result) {
                    self.playInteractionFeedback(player, target, prevState, prevInventory, result, team);
                }
            }
            
            // 移除当前任务的标签（交互目标位置）
            if (!isEnemy && !player.isAI) {
                self.removeTaskMarker(target.col, target.row);
                self.updateTaskMarkerNumbers();
            }
            
            // 清除当前交互目标
            player.interactTarget = null;
            
            // 检查并执行下一个任务（仅对玩家A）
            if (!isEnemy && !player.isAI && player.taskQueue && player.taskQueue.length > 0) {
                self.executeNextTask(player);
            }
        }
    };
    
    self.executeInteraction = function(player, target, team) {
        var result = { success: false };
        
        switch (target.type) {
            case 'source':
                if (player.hasEmptySlot()) {
                    var pickupSlot = player.getFreeSlot();  // 记录目标槽位
                    player.addItem(target.outputItem);
                    result = { success: true, action: 'pickup', item: target.outputItem, slot: pickupSlot };
                } else {
                    result = { success: false, reason: 'handsFull' };
                }
                break;
                
            case 'grill':
            case 'choppingBoard':
                // 检查玩家是否有权使用该加工设施（A玩家只能用A区设施，B玩家只能用B区设施）
                if (target.zone && target.zone !== player.zone) {
                    result = { success: false, reason: 'wrongZone' };
                } else {
                    result = self.interactWithProcessor(player, target, team);
                }
                break;
                
            case 'table':
                // 合作模式：餐桌只用于收钱，上菜是自动的
                if (target.state === 'money') {
                    var collectedAmount = target.moneyAmount;
                    team.money += collectedAmount;
                    target.moneyAmount = 0;
                    target.customerLeave(true);
                    result = { success: true, action: 'collectMoney', amount: collectedAmount };
                }
                break;
                
            case 'trash':
                // 检查玩家手上是否有物品可以丢弃
                var trashSlot = -1;
                if (player.inventory[0] !== null) {
                    trashSlot = 0;
                } else if (player.inventory[1] !== null) {
                    trashSlot = 1;
                }
                
                if (trashSlot !== -1) {
                    var trashed = player.removeItem(trashSlot);
                    result = { success: true, action: 'trash', item: trashed };
                }
                break;
                
            case 'prepArea':
                var prepPos = self.gridToPixel(target.col, target.row);
                var prepHandled = false;
                
                // 【最高优先级】检查共享订单是否需要预制区的菜品
                if (self.sharedOrder.active && team === self.playerTeam) {
                    var sharedNeededItem = null;
                    if (player.zone === 'A' && !self.sharedOrder.playerACompleted) {
                        sharedNeededItem = self.sharedOrder.playerAItem;
                    } else if (player.zone === 'B' && !self.sharedOrder.playerBCompleted) {
                        sharedNeededItem = self.sharedOrder.playerBItem;
                    }
                    
                    // 检查预制区是否有共享订单需要的菜品
                    if (sharedNeededItem && target.findItem(sharedNeededItem) !== -1) {
                        // 从预制区取出并飞向共享订单区
                        var sharedItem = target.takeSpecificItem(sharedNeededItem);
                        if (sharedItem) {
                            // 标记共享订单完成
                            if (player.zone === 'A') {
                                self.sharedOrder.playerACompleted = true;
                            } else {
                                self.sharedOrder.playerBCompleted = true;
                            }
                            
                            // 飞向共享订单区
                            var sharedOrderPos = self.gridToPixel(4, 1);
                            self.flyingItems.push({
                                item: sharedItem,
                                startX: prepPos.x,
                                startY: prepPos.y - 30,
                                endX: sharedOrderPos.x,
                                endY: sharedOrderPos.y,
                                progress: 0,
                                team: team,
                                isSharedOrder: true
                            });
                            
                            AudioManager.playPickup();
                            EffectsManager.addFloatingText('→共享订单', prepPos.x, prepPos.y - 50, '#FFD700', 14);
                            
                            result = { success: true, action: 'serveToShared' };
                            prepHandled = true;
                        }
                    }
                }
                
                // 【普通优先级】处理普通顾客需求
                if (!prepHandled) {
                    var needingTables = self.getCustomerNeedingTables(team, player.zone);
                    result = target.interact(player, needingTables);
                    
                    // 处理返回的多个动作
                    if (result.success && result.actions) {
                        for (var a = 0; a < result.actions.length; a++) {
                            var actionInfo = result.actions[a];
                            
                            if (actionInfo.action === 'put') {
                                AudioManager.playPutDown();
                                EffectsManager.addFloatingText('存入', prepPos.x, prepPos.y - 30, '#9C27B0', 14);
                            }
                            else if (actionInfo.action === 'serve') {
                                for (var s = 0; s < actionInfo.items.length; s++) {
                                    var serveInfo = actionInfo.items[s];
                                    self.createPrepAreaServeAnimation(target, serveInfo.table, serveInfo.item, team);
                                }
                            }
                        }
                    }
                }
                break;
                
            case 'coffeeMachine':
                // 咖啡机：点击时检查是否有需求
                if (target.hasCoffee()) {
                    var coffeeStartPos = self.gridToPixel(target.col, target.row);
                    var coffeeHandled = false;
                    
                    // 【最高优先级】检查共享订单是否需要咖啡
                    if (self.sharedOrder.active && team === self.playerTeam) {
                        var sharedNeedsCoffee = false;
                        if (player.zone === 'A' && !self.sharedOrder.playerACompleted && 
                            self.sharedOrder.playerAItem === 'Coffee') {
                            sharedNeedsCoffee = true;
                        } else if (player.zone === 'B' && !self.sharedOrder.playerBCompleted && 
                            self.sharedOrder.playerBItem === 'Coffee') {
                            sharedNeedsCoffee = true;
                        }
                        
                        if (sharedNeedsCoffee) {
                            var coffee = target.takeCoffee();
                            if (coffee) {
                                // 标记共享订单完成
                                if (player.zone === 'A') {
                                    self.sharedOrder.playerACompleted = true;
                                } else {
                                    self.sharedOrder.playerBCompleted = true;
                                }
                                
                                // 飞向共享订单区
                                var sharedOrderPos = self.gridToPixel(4, 1);
                                self.flyingItems.push({
                                    item: coffee,
                                    startX: coffeeStartPos.x,
                                    startY: coffeeStartPos.y,
                                    endX: sharedOrderPos.x,
                                    endY: sharedOrderPos.y,
                                    progress: 0,
                                    team: team,
                                    isSharedOrder: true
                                });
                                
                                result = { success: true, action: 'serveCoffeeToShared' };
                                coffeeHandled = true;
                            }
                        }
                    }
                    
                    // 【普通优先级】检查普通顾客需求
                    if (!coffeeHandled) {
                        var coffeeTables = player.zone === 'A' ? team.tablesA : team.tablesB;
                        var coffeeTarget = self.findTableNeedingItem(coffeeTables, 'Coffee');
                        
                        if (coffeeTarget) {
                            var coffee2 = target.takeCoffee();
                            if (coffee2) {
                                coffeeTarget.pendingServe = true;
                                var endPos = self.gridToPixel(coffeeTarget.col, coffeeTarget.row);
                                
                                self.flyingItems.push({
                                    item: coffee2,
                                    startX: coffeeStartPos.x,
                                    startY: coffeeStartPos.y,
                                    endX: endPos.x,
                                    endY: endPos.y,
                                    progress: 0,
                                    team: team,
                                    targetTable: coffeeTarget
                                });
                                
                                result = { success: true, action: 'serveCoffee' };
                                coffeeHandled = true;
                            }
                        }
                    }
                    
                    if (!coffeeHandled) {
                        result = { success: false, reason: 'noCustomerNeedsCoffee' };
                    }
                } else {
                    result = { success: false, reason: 'noCoffeeAvailable' };
                }
                break;
        }
        
        return result;
    };
    
    /**
     * 与加工台交互（支持多配方 + 双槽位）
     */
    self.interactWithProcessor = function(player, processor, team) {
        // 如果是双槽位处理器，使用双槽位逻辑
        if (processor.isDualSlot) {
            return self.interactWithDualSlotProcessor(player, processor, team);
        }
        
        // 单槽位逻辑（保持兼容）
        var result = { success: false };
        
        if (processor.state === 'empty') {
            // 空闲状态，尝试放入原料
            var acceptedInputs = [];
            if (processor.config.recipes) {
                acceptedInputs = Object.keys(processor.config.recipes);
            } else if (processor.config.inputItem) {
                acceptedInputs = [processor.config.inputItem];
            }
            
            var foundItem = null;
            var foundSlot = -1;
            var foundRecipe = null;
            
            for (var i = 0; i < acceptedInputs.length; i++) {
                var inputItem = acceptedInputs[i];
                var slotIndex = player.hasItem(inputItem);
                if (slotIndex !== -1) {
                    foundItem = inputItem;
                    foundSlot = slotIndex;
                    if (processor.config.recipes) {
                        foundRecipe = processor.config.recipes[inputItem];
                    } else {
                        foundRecipe = {
                            outputItem: processor.config.outputItem,
                            processTime: processor.config.processTime,
                            burnDelay: processor.config.burnDelay,
                            burntItem: processor.config.burntItem
                        };
                    }
                    break;
                }
            }
            
            if (foundItem && foundRecipe) {
                player.removeItem(foundSlot);
                processor.currentItem = foundItem;
                processor.currentRecipe = foundRecipe;
                processor.state = 'processing';
                processor.processTime = foundRecipe.processTime;
                processor.processTimer = foundRecipe.processTime;
                result = { success: true, action: 'putIn', item: foundItem };
            } else {
                result = { success: false, reason: 'wrongItem' };
            }
        } else if (processor.state === 'ready' || processor.state === 'burnt') {
            if (player.hasEmptySlot()) {
                var wasBurnt = processor.state === 'burnt';
                var outputItem = processor.currentItem;
                var takeOutSlot = player.getFreeSlot();  // 记录目标槽位
                player.addItem(outputItem);
                processor.currentItem = null;
                processor.currentRecipe = null;
                processor.state = 'empty';
                result = { success: true, action: 'takeOut', item: outputItem, slot: takeOutSlot };
                
                if (!wasBurnt) {
                    self.tryAutoServe(player, team, outputItem);
                }
            } else {
                result = { success: false, reason: 'handsFull' };
            }
        } else if (processor.state === 'processing') {
            result = { success: false, reason: 'processing' };
        }
        
        return result;
    };
    
    /**
     * 双槽位加工台交互逻辑
     * 自动放入空闲槽位，取出时自动取最先完成的
     */
    self.interactWithDualSlotProcessor = function(player, processor, team) {
        var result = { success: false };
        
        // 获取支持的输入物品列表
        var acceptedInputs = [];
        if (processor.config.recipes) {
            acceptedInputs = Object.keys(processor.config.recipes);
        }
        
        // 优先检查是否有成品可取（自动取最先完成的）
        var readySlotIndex = processor.getReadySlot();
        if (readySlotIndex !== -1 && player.hasEmptySlot()) {
            var readySlot = processor.slots[readySlotIndex];
            var wasBurnt = readySlot.state === 'burnt';
            var outputItem = readySlot.item;
            
            // 记录玩家目标槽位
            var playerTargetSlot = player.getFreeSlot();
            
            // 取出物品
            player.addItem(outputItem);
            
            // 重置槽位
            readySlot.state = 'empty';
            readySlot.item = null;
            readySlot.recipe = null;
            readySlot.processTimer = 0;
            readySlot.processTime = 0;
            readySlot.burnTimer = 0;
            readySlot.burnDelay = 0;
            
            result = { success: true, action: 'takeOut', item: outputItem, slot: playerTargetSlot, slotIndex: readySlotIndex };
            
            // 尝试自动上菜（只对成品，不是烧焦的）
            if (!wasBurnt) {
                self.tryAutoServe(player, team, outputItem);
            }
            
            return result;
        }
        
        // 检查是否有空槽位可放入原料
        var emptySlotIndex = processor.getEmptySlot();
        if (emptySlotIndex !== -1) {
            // 检查玩家手上是否有支持的原料
            var foundItem = null;
            var foundPlayerSlot = -1;
            var foundRecipe = null;
            
            for (var i = 0; i < acceptedInputs.length; i++) {
                var inputItem = acceptedInputs[i];
                var playerSlotIndex = player.hasItem(inputItem);
                if (playerSlotIndex !== -1) {
                    foundItem = inputItem;
                    foundPlayerSlot = playerSlotIndex;
                    foundRecipe = processor.config.recipes[inputItem];
                    break;
                }
            }
            
            if (foundItem && foundRecipe) {
                // 放入原料到空槽位
                player.removeItem(foundPlayerSlot);
                
                var targetSlot = processor.slots[emptySlotIndex];
                targetSlot.state = 'processing';
                targetSlot.item = foundItem;
                targetSlot.recipe = foundRecipe;
                targetSlot.processTime = foundRecipe.processTime;
                targetSlot.processTimer = foundRecipe.processTime;
                
                result = { success: true, action: 'putIn', item: foundItem, slotIndex: emptySlotIndex };
                return result;
            } else {
                result = { success: false, reason: 'wrongItem' };
            }
        } else {
            // 没有空槽位，也没有成品可取
            result = { success: false, reason: 'slotsFull' };
        }
        
        return result;
    };

    // ==================== 自动上菜系统 ====================
    
    /**
     * 尝试自动上菜
     * 当玩家从加工台取出成品时，检查是否有对应需求
     * 优先级：共享订单 > 普通顾客
     */
    self.tryAutoServe = function(player, team, item) {
        // 检查是否是成品（包括所有可上菜的成品：烤肉、切菜、薯条、咖啡）
        var finishedItems = ['CookedMeat', 'ChoppedCelery', 'Fries', 'Coffee'];
        if (finishedItems.indexOf(item) === -1) {
            return false;
        }
        
        // 【最高优先级】检查共享订单
        if (self.sharedOrder.active && team === self.playerTeam) {
            var neededForSharedOrder = false;
            
            // 检查当前玩家负责的共享订单部分
            if (player.zone === 'A' && !self.sharedOrder.playerACompleted && 
                self.sharedOrder.playerAItem === item) {
                neededForSharedOrder = true;
            } else if (player.zone === 'B' && !self.sharedOrder.playerBCompleted && 
                self.sharedOrder.playerBItem === item) {
                neededForSharedOrder = true;
            }
            
            if (neededForSharedOrder) {
                // 从玩家手中移除物品
                var itemSlot = player.hasItem(item);
                if (itemSlot === -1) return false;
                player.removeItem(itemSlot);
                
                // 提交给共享订单
                self.submitToSharedOrder(player, team, item);
                return true;
            }
        }
        
        // 【普通优先级】检查普通顾客
        // 获取玩家负责的餐桌
        var tables = player.zone === 'A' ? team.tablesA : team.tablesB;
        
        // 查找需要这个菜品的顾客（优先耐心最低的）
        // 排除已有菜品正在飞向的顾客（pendingServe标记）
        var targetTable = null;
        var lowestPatience = Infinity;
        
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            // 检查：状态为ordering、有订单、需要的是这个菜品、且没有菜品正在飞向
            if (table.state === 'ordering' && table.order && 
                table.order.requiredItem === item && !table.pendingServe) {
                if (table.patienceTimer < lowestPatience) {
                    lowestPatience = table.patienceTimer;
                    targetTable = table;
                }
            }
        }
        
        if (targetTable) {
            // 找到目标，从玩家手中移除物品，创建飞行动画
            var itemSlot2 = player.hasItem(item);
            if (itemSlot2 === -1) return false;  // 安全检查
            player.removeItem(itemSlot2);
            
            // 【关键】立即标记顾客为"等待送达"，防止重复发送
            targetTable.pendingServe = true;
            
            var startPos = self.gridToPixel(player.gridCol, player.gridRow);
            var endPos = self.gridToPixel(targetTable.col, targetTable.row);
            
            self.flyingItems.push({
                item: item,
                startX: startPos.x,
                startY: startPos.y,
                endX: endPos.x,
                endY: endPos.y,
                progress: 0,
                team: team,
                targetTable: targetTable,
                zone: player.zone
            });
            
            // 播放音效
            if (team === self.playerTeam) {
                AudioManager.playServeSuccess();
            }
            
            return true;
        }
        
        return false;
    };
    
    /**
     * 提交菜品到共享订单
     */
    self.submitToSharedOrder = function(player, team, item) {
        var startPos = self.gridToPixel(player.gridCol, player.gridRow);
        // 共享订单位置在(4, 1)
        var sharedOrderPos = self.gridToPixel(4, 1);
        
        // 标记完成
        if (player.zone === 'A') {
            self.sharedOrder.playerACompleted = true;
        } else {
            self.sharedOrder.playerBCompleted = true;
        }
        
        // 创建飞向共享订单区域的动画
        self.flyingItems.push({
            item: item,
            startX: startPos.x,
            startY: startPos.y,
            endX: sharedOrderPos.x,
            endY: sharedOrderPos.y,
            progress: 0,
            team: team,
            targetTable: null,  // 不是普通餐桌
            isSharedOrder: true,
            zone: player.zone
        });
        
        // 播放音效和特效
        if (team === self.playerTeam) {
            AudioManager.playSharedOrderPartComplete();
            var screenY = startPos.y + CONFIG.Screen.height * CONFIG.Screen.splitRatio;
            EffectsManager.addSuccessText('共享订单提交!', startPos.x, screenY - 30);
            EffectsManager.addSuccessParticles(startPos.x, screenY, 8);
        }
        
        // 检查是否双方都完成
        if (self.sharedOrder.playerACompleted && self.sharedOrder.playerBCompleted) {
            // 延迟结算，等待飞行动画完成
            setTimeout(function() {
                if (self.sharedOrder.active) {
                    self.settleSharedOrder(true);
                }
            }, 600);
        }
    };
    
    /**
     * 更新飞行菜品
     */
    self.updateFlyingItems = function(dt) {
        var flyDuration = CONFIG.ModeCoop.autoServe.flyDuration;
        
        for (var i = self.flyingItems.length - 1; i >= 0; i--) {
            var fly = self.flyingItems[i];
            fly.progress += dt / flyDuration;
            
            if (fly.progress >= 1) {
                // 飞行完成
                if (fly.isSharedOrder) {
                    // 共享订单物品到达，不需要额外处理（已在submitToSharedOrder中标记完成）
                } else {
                    // 普通餐桌物品到达，送达顾客
                    self.deliverToTable(fly.targetTable, fly.item, fly.team);
                }
                self.flyingItems.splice(i, 1);
            }
        }
    };
    
    /**
     * 送达餐桌
     */
    self.deliverToTable = function(table, item, team) {
        // 【关键】清除"等待送达"标记
        table.pendingServe = false;
        
        if (table.state === 'ordering' && table.order && 
            table.order.requiredItem === item) {
            // 计算收入
            var basePrice = table.order.basePrice;
            var tip = table.calculateTip();
            var totalPrice = basePrice + tip;
            
            // 开始用餐
            table.state = 'eating';
            table.eatTimer = CONFIG.Customer.eatTime;
            table.moneyAmount = totalPrice;
            
            // 播放特效
            if (team === self.playerTeam) {
                var pos = self.gridToPixel(table.col, table.row);
                EffectsManager.addSuccessText('上菜成功!', pos.x, pos.y - 30);
                EffectsManager.addCoinParticles(pos.x, pos.y, 5);
            }
        }
    };

    // ==================== 共享订单系统 ====================
    
    self.updateSharedOrder = function(dt) {
        var config = CONFIG.ModeCoop.sharedOrder;
        
        if (!self.sharedOrder.active) {
            // 检测是否触发
            self.sharedOrder.checkTimer -= dt;
            if (self.sharedOrder.checkTimer <= 0) {
                self.sharedOrder.checkTimer = config.checkInterval;
                
                // 50%概率触发
                if (Math.random() < config.triggerChance) {
                    self.triggerSharedOrder();
                }
            }
        } else {
            // 更新倒计时
            self.sharedOrder.timer -= dt;
            
            // 检查是否双方都完成
            if (self.sharedOrder.playerACompleted && self.sharedOrder.playerBCompleted) {
                self.settleSharedOrder(true);
            }
            
            // 超时
            if (self.sharedOrder.timer <= 0) {
                self.settleSharedOrder(false);
            }
        }
    };
    
    self.triggerSharedOrder = function() {
        var config = CONFIG.ModeCoop.sharedOrder;
        var items = config.possibleItems.slice(); // 复制数组
        
        // 根据关卡设置过滤可用菜品
        if (CONFIG.LevelSettings) {
            var levelOrders = CONFIG.LevelSettings.orders;
            items = items.filter(function(item) {
                // 菜品与订单类型的映射
                if (item === 'CookedMeat') return levelOrders.meat;
                if (item === 'ChoppedCelery') return levelOrders.celery;
                if (item === 'Fries') return levelOrders.fries;
                if (item === 'Coffee') return levelOrders.coffee;
                return true;
            });
        }
        
        // 如果过滤后没有可用菜品，使用默认
        if (items.length === 0) {
            items = ['CookedMeat'];
        }
        
        // 随机选择两个菜品
        var itemA = items[Math.floor(Math.random() * items.length)];
        var itemB = items[Math.floor(Math.random() * items.length)];
        
        self.sharedOrder = {
            active: true,
            timer: config.duration,
            checkTimer: 0,
            playerAItem: itemA,
            playerBItem: itemB,
            playerACompleted: false,
            playerBCompleted: false,
            enemyOrder: {
                playerAItem: itemB,
                playerBItem: itemA,
                playerACompleted: false,
                playerBCompleted: false
            },
            // 入场动画状态
            appearAnim: {
                active: true,
                phase: 'hold',      // 'hold' = 保持大尺寸, 'shrink' = 缩小归位
                timer: 0,
                holdDuration: 0.5,  // 保持0.5秒
                shrinkDuration: 0.7 // 缩小归位0.7秒
            }
        };
        
        // 播放特效和音效
        AudioManager.playSharedOrderAppear();
        EffectsManager.addSharedOrderAppear();
    };
    
    /**
     * 更新共享订单入场动画
     */
    self.updateSharedOrderAppearAnim = function(dt) {
        if (!self.sharedOrder.active || !self.sharedOrder.appearAnim) return;
        
        var anim = self.sharedOrder.appearAnim;
        if (!anim.active) return;
        
        anim.timer += dt;
        
        if (anim.phase === 'hold') {
            // 保持阶段
            if (anim.timer >= anim.holdDuration) {
                anim.phase = 'shrink';
                anim.timer = 0;
            }
        } else if (anim.phase === 'shrink') {
            // 缩小归位阶段
            if (anim.timer >= anim.shrinkDuration) {
                anim.active = false;
            }
        }
    };
    
    self.settleSharedOrder = function(bothCompleted) {
        var so = self.sharedOrder;
        
        if (bothCompleted) {
            // 双方都完成，获得全额奖励
            var priceA = self.getItemPrice(so.playerAItem);
            var priceB = self.getItemPrice(so.playerBItem);
            var total = priceA + priceB;
            
            self.playerTeam.money += total;
            
            AudioManager.playSharedOrderComplete();
            EffectsManager.addSharedOrderComplete(total);
        } else {
            // 超时结算
            if (so.playerACompleted && !so.playerBCompleted) {
                // 只有A完成
                var priceA2 = self.getItemPrice(so.playerAItem);
                self.playerTeam.money += priceA2;
                EffectsManager.addSharedOrderPartialSuccess('玩家A', priceA2);
            } else if (!so.playerACompleted && so.playerBCompleted) {
                // 只有B完成
                var priceB2 = self.getItemPrice(so.playerBItem);
                self.playerTeam.money += priceB2;
                EffectsManager.addSharedOrderPartialSuccess('队友B', priceB2);
            } else {
                // 都没完成
                EffectsManager.addSharedOrderFail(false, 0);
            }
            
            AudioManager.playSharedOrderFail();
        }
        
        // 重置共享订单
        so.active = false;
        so.checkTimer = CONFIG.ModeCoop.sharedOrder.checkInterval;
    };
    
    self.getItemPrice = function(itemId) {
        for (var key in CONFIG.Orders) {
            if (CONFIG.Orders[key].requiredItem === itemId) {
                return CONFIG.Orders[key].basePrice;
            }
        }
        return 0;
    };

    // ==================== 道具系统 ====================
    
    self.usePlayerPowerup = function(powerupType) {
        var team = self.playerTeam;
        var enemyTeam = self.enemyTeam;
        
        if (powerupType === 'freeze') {
            if (team.freezeCooldown <= 0) {
                team.freezeCooldown = CONFIG.Powerups.Freeze.cooldown;
                
                // 冻住敌方两个玩家
                enemyTeam.playerA.applyFreeze();
                enemyTeam.playerB.applyFreeze();
                
                AudioManager.playPickup();
                EffectsManager.addFloatingText('❄️ 冰冻敌方!', CONFIG.Screen.width / 2, 100, '#00BCD4', 24);
            }
        } else if (powerupType === 'chili') {
            if (team.chiliCooldown <= 0) {
                team.chiliCooldown = CONFIG.Powerups.Chili.cooldown;
                
                // 致盲敌方两个玩家
                enemyTeam.playerA.applyBlind();
                enemyTeam.playerB.applyBlind();
                
                AudioManager.playPickup();
                EffectsManager.addFloatingText('🌶️ 辣椒敌方!', CONFIG.Screen.width / 2, 100, '#F44336', 24);
            }
        }
    };
    
    /**
     * 敌方AI使用道具
     * @param {string} powerupType 道具类型 'freeze' 或 'chili'
     */
    self.useEnemyPowerup = function(powerupType) {
        var enemyTeam = self.enemyTeam;
        var playerTeam = self.playerTeam;
        
        if (powerupType === 'freeze') {
            if (enemyTeam.freezeCooldown <= 0) {
                enemyTeam.freezeCooldown = CONFIG.Powerups.Freeze.cooldown;
                
                // 冻住玩家方两个角色
                playerTeam.playerA.applyFreeze();
                playerTeam.playerB.applyFreeze();
                
                // 【关键】清理被冰冻玩家的任务队列和标签
                self.clearPlayerTasksOnFreeze(playerTeam.playerA);
                
                // 玩家方显示被攻击提示
                EffectsManager.addFloatingText('❄️ 被敌方冰冻!', CONFIG.Screen.width / 2, CONFIG.Screen.height - 200, '#00BCD4', 24);
            }
        } else if (powerupType === 'chili') {
            if (enemyTeam.chiliCooldown <= 0) {
                enemyTeam.chiliCooldown = CONFIG.Powerups.Chili.cooldown;
                
                // 致盲玩家方两个角色
                playerTeam.playerA.applyBlind();
                playerTeam.playerB.applyBlind();
                
                // 玩家方显示被攻击提示
                EffectsManager.addFloatingText('🌶️ 被敌方辣椒!', CONFIG.Screen.width / 2, CONFIG.Screen.height - 200, '#F44336', 24);
            }
        }
    };
    
    /**
     * 清理玩家被冰冻时的任务队列和标签
     * @param {Player} player 被冰冻的玩家
     */
    self.clearPlayerTasksOnFreeze = function(player) {
        if (!player || player.isAI) return;
        
        // 清除任务队列
        if (player.taskQueue) {
            player.taskQueue = [];
        }
        
        // 清除所有任务标签
        self.taskMarkers = [];
        
        console.log('玩家被冰冻，清除所有任务队列和标签');
    };

    // ==================== 警告系统 ====================
    
    self.checkWarnings = function(dt) {
        // 只检查玩家队伍的警告
        var team = self.playerTeam;
        
        if (self.warningState.burnWarningTime > 0) {
            self.warningState.burnWarningTime -= dt;
        }
        
        for (var i = 0; i < team.stations.length; i++) {
            var station = team.stations[i];
            
            // 烧焦警告
            if (station.type === 'grill' && station.state === 'ready') {
                var burnRemaining = station.burnDelay * (1 - station.getBurnProgress());
                if (burnRemaining <= 2 && self.warningState.burnWarningTime <= 0) {
                    AudioManager.playBurnWarning();
                    self.warningState.burnWarningTime = 1.5;
                }
            }
            
            // 顾客警告
            if (station.type === 'table' && station.state === 'ordering') {
                var tableKey = 'table_' + station.zone + '_' + station.tableIndex;
                if (!self.warningState.customerWarningTime[tableKey]) {
                    self.warningState.customerWarningTime[tableKey] = 0;
                }
                if (self.warningState.customerWarningTime[tableKey] > 0) {
                    self.warningState.customerWarningTime[tableKey] -= dt;
                }
                
                if (station.patienceTimer <= 5 && self.warningState.customerWarningTime[tableKey] <= 0) {
                    AudioManager.playCustomerWarning();
                    self.warningState.customerWarningTime[tableKey] = 2;
                }
            }
        }
    };

    // ==================== 输入处理 ====================
    
    // 全局Y偏移量（与渲染器同步）
    var globalOffsetY = 30;
    
    self.handleTap = function(tapInfo) {
        if (self.state !== 'playing') return;
        
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        // 调整点击坐标以适应渲染偏移
        // 教程模式下渲染没有使用 globalOffsetY，所以不需要减去
        var adjustedY = self.isTutorialMode ? tapInfo.y : (tapInfo.y - globalOffsetY);
        
        // 教程模式下不检查道具按钮
        if (!self.isTutorialMode) {
            // 【优先】检查道具按钮（位于分隔条区域，需要在上半屏判断之前检测）
            if (self.checkPowerupClick(tapInfo.x, adjustedY)) {
                return;
            }
        }
        
        // 检查是否是下半屏（玩家区域）- 使用调整后的坐标
        if (adjustedY < halfHeight) return;
        
        // 玩家A被冰冻时忽略输入
        if (self.playerTeam.playerA.isFrozen) return;
        
        // 使用等距坐标转换（与渲染器同步）
        var localY = adjustedY - halfHeight;
        var gridPos;
        
        // 如果启用了等距视角，使用等距坐标转换
        if (CONFIG.ModeCoop.isometric && CONFIG.ModeCoop.isometric.enabled) {
            gridPos = Isometric.screenToGrid(tapInfo.x, localY);
            
            if (!self.isTutorialMode) {
                console.log('点击坐标: tapX=' + tapInfo.x + ', localY=' + localY + 
                           ' -> 网格: col=' + gridPos.col + ', row=' + gridPos.row +
                           ' | Iso配置: originX=' + Isometric.config.originX + 
                           ', originY=' + Isometric.config.originY +
                           ', tileW=' + Isometric.config.tileWidth +
                           ', tileH=' + Isometric.config.tileHeight);
                
                // 验证点击位置与渲染位置是否一致
                var verifyPos = Isometric.gridToScreen(gridPos.col, gridPos.row);
                console.log('反向验证: gridToScreen(' + gridPos.col + ',' + gridPos.row + ') = (' + verifyPos.x + ',' + verifyPos.y + ')');
                
                // 在调试模式下显示点击位置标记
                if (window.debugRender) {
                    self.debugClickPos = {
                        screenX: tapInfo.x,
                        screenY: localY,
                        gridCol: gridPos.col,
                        gridRow: gridPos.row,
                        time: Date.now()
                    };
                }
            }
        } else {
            gridPos = self.pixelToGrid(tapInfo.x, localY);
        }
        
        // 边界检查
        var mapConfig = CONFIG.ModeCoop.map;
        if (gridPos.col < 1 || gridPos.col > mapConfig.gridSize.cols ||
            gridPos.row < 1 || gridPos.row > mapConfig.gridSize.rows) {
            console.log('点击位置超出地图边界');
            return;
        }
        
        // 查找点击的设施
        var clickedStation = self.findStationAt(gridPos.col, gridPos.row, self.playerTeam.stations);
        console.log('找到设施:', clickedStation ? clickedStation.type + ' at (' + clickedStation.col + ',' + clickedStation.row + ')' : '无');
        
        // 优先检查：远程收钱（点击金币直接收取，无需移动）
        if (clickedStation && clickedStation.type === 'table' && clickedStation.state === 'money') {
            // 检查餐桌是否属于玩家A负责的区域
            if (clickedStation.zone === 'A') {
                self.collectMoneyRemotely(clickedStation, self.playerTeam.playerA, self.playerTeam);
                return;  // 不中断当前移动
            }
        }
        
        // 创建任务
        var task = null;
        if (clickedStation) {
            task = {
                col: clickedStation.col,
                row: clickedStation.row,
                station: clickedStation,
                screenX: tapInfo.x,
                screenY: tapInfo.y
            };
        } else if (self.isWalkable(gridPos.col, gridPos.row)) {
            task = {
                col: gridPos.col,
                row: gridPos.row,
                station: null,
                screenX: tapInfo.x,
                screenY: tapInfo.y
            };
        }
        
        if (task) {
            self.addTaskToQueue(self.playerTeam.playerA, task);
        }
    };
    
    /**
     * 添加任务到队列
     */
    self.addTaskToQueue = function(player, task) {
        var queue = player.taskQueue;
        
        // 【方案B】检查玩家是否已在目标位置
        // 如果已在目标位置且是空地任务（无设施），直接视为完成，不创建任务
        if (player.gridCol === task.col && player.gridRow === task.row && !task.station) {
            console.log('玩家已在目标位置，任务立即完成');
            return; // 直接返回，不创建标签
        }
        
        // 计算任务编号（当前执行中的任务算1，队列中的依次递增）
        var taskNumber;
        if (player.isMoving || player.interactTarget) {
            // 如果当前有任务在执行，新任务编号 = 队列长度 + 2（当前执行的是1）
            taskNumber = queue.length + 2;
        } else {
            // 如果当前没有任务，这个任务是第一个，编号为1
            taskNumber = 1;
        }
        
        // 添加任务标签（所有任务都显示标签）
        self.taskMarkers.push({
            col: task.col,
            row: task.row,
            number: taskNumber,
            screenX: task.screenX,
            screenY: task.screenY,
            createTime: Date.now()
        });
        
        // 如果当前没有在执行任务，立即执行
        if (!player.isMoving && !player.interactTarget) {
            player.setMoveTarget(task.col, task.row, task.station);
        } else {
            // 否则加入队列
            queue.push(task);
        }
    };
    
    /**
     * 执行下一个任务
     */
    self.executeNextTask = function(player) {
        var queue = player.taskQueue;
        
        if (queue.length === 0) return;
        
        var nextTask = queue.shift();
        
        // 检查玩家是否已经在目标位置（对于空地任务）
        // 注意：设施任务需要通过正常流程处理，因为目标位置是交互位置而不是设施位置
        if (!nextTask.station && player.gridCol === nextTask.col && player.gridRow === nextTask.row) {
            // 玩家已在目标位置（空地），直接移除标签
            self.removeTaskMarker(nextTask.col, nextTask.row);
            self.updateTaskMarkerNumbers();
            
            // 继续检查下一个任务（递归）
            if (queue.length > 0) {
                self.executeNextTask(player);
            }
            return;
        }
        
        // 执行任务 - 通过 setMoveTarget 设置交互目标，让 checkPlayerInteraction 处理
        player.setMoveTarget(nextTask.col, nextTask.row, nextTask.station);
    };
    
    /**
     * 移除任务标签（移除一个匹配的标签）
     */
    self.removeTaskMarker = function(col, row) {
        for (var i = 0; i < self.taskMarkers.length; i++) {
            var marker = self.taskMarkers[i];
            if (marker.col === col && marker.row === row) {
                self.taskMarkers.splice(i, 1);
                console.log('移除任务标签 (' + col + ',' + row + '), 剩余标签数:', self.taskMarkers.length);
                break;  // 每次只移除一个
            }
        }
    };
    
    /**
     * 更新任务标签编号
     */
    self.updateTaskMarkerNumbers = function() {
        for (var i = 0; i < self.taskMarkers.length; i++) {
            self.taskMarkers[i].number = i + 1;
        }
    };
    
    /**
     * 远程收取金币（金币飞向玩家）
     */
    self.collectMoneyRemotely = function(table, player, team) {
        var collectedAmount = table.moneyAmount;
        
        // 创建金币飞行动画
        var tablePos = self.gridToPixel(table.col, table.row);
        var playerPos = self.gridToPixel(player.gridCol, player.gridRow);
        
        self.flyingCoins.push({
            amount: collectedAmount,
            startX: tablePos.x,
            startY: tablePos.y,
            endX: playerPos.x,
            endY: playerPos.y,
            progress: 0,
            team: team,
            player: player
        });
        
        // 清除餐桌金币状态
        table.moneyAmount = 0;
        table.customerLeave(true);
        
        // 播放音效
        AudioManager.playCoinCollect();
    };
    
    self.findStationAt = function(col, row, stations) {
        // 调试：打印所有设施位置
        console.log('查找设施 at (' + col + ',' + row + ')，所有设施:');
        for (var i = 0; i < stations.length; i++) {
            var s = stations[i];
            console.log('  - ' + s.type + ' at (' + s.col + ',' + s.row + ')');
            if (s.col === col && s.row === row) {
                return s;
            }
        }
        return null;
    };
    
    /**
     * 查找需要特定物品的餐桌（用于咖啡机等）
     */
    self.findTableNeedingItem = function(tables, itemId) {
        var lowestPatience = Infinity;
        var target = null;
        
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            // 【关键】排除已有菜品正在飞向的顾客（pendingServe标记）
            if (table.state === 'ordering' && table.order && 
                table.order.requiredItem === itemId && !table.pendingServe) {
                if (table.patienceTimer < lowestPatience) {
                    lowestPatience = table.patienceTimer;
                    target = table;
                }
            }
        }
        return target;
    };
    
    /**
     * 获取玩家负责区域内所有顾客需要的菜品列表
     * @param {object} team 队伍
     * @param {string} zone 玩家负责的区域 'A' 或 'B'
     * @returns {array} 需要的菜品类型列表（按耐心排序，最急的在前）
     */
    self.getCustomerNeedingItems = function(team, zone) {
        var tables = zone === 'A' ? team.tablesA : team.tablesB;
        var needs = [];
        
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            if (table.state === 'ordering' && table.order && !table.pendingServe) {
                needs.push({
                    item: table.order.requiredItem,
                    patience: table.patienceTimer
                });
            }
        }
        
        // 按耐心排序，最急的在前
        needs.sort(function(a, b) { return a.patience - b.patience; });
        
        // 返回物品类型列表（去重）
        var result = [];
        var seen = {};
        for (var j = 0; j < needs.length; j++) {
            if (!seen[needs[j].item]) {
                result.push(needs[j].item);
                seen[needs[j].item] = true;
            }
        }
        
        return result;
    };
    
    /**
     * 获取玩家负责区域内顾客需要的菜品到餐桌的映射
     * @param {object} team 队伍
     * @param {string} zone 玩家负责的区域 'A' 或 'B'
     * @returns {object} { itemType: table } 映射，每种菜品对应最急需的餐桌
     */
    self.getCustomerNeedingTables = function(team, zone) {
        var tables = zone === 'A' ? team.tablesA : team.tablesB;
        var result = {};
        
        // 收集所有需求
        var needs = [];
        for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            if (table.state === 'ordering' && table.order && !table.pendingServe) {
                needs.push({
                    item: table.order.requiredItem,
                    table: table,
                    patience: table.patienceTimer
                });
            }
        }
        
        // 按耐心排序，最急的在前
        needs.sort(function(a, b) { return a.patience - b.patience; });
        
        // 每种菜品只保留最急需的餐桌
        for (var j = 0; j < needs.length; j++) {
            var need = needs[j];
            if (!result[need.item]) {
                result[need.item] = need.table;
            }
        }
        
        return result;
    };
    
    /**
     * 创建从预制区直接飞向顾客的动画
     */
    self.createPrepAreaServeAnimation = function(prepArea, table, itemType, team) {
        var startPos = self.gridToPixel(prepArea.col, prepArea.row);
        var endPos = self.gridToPixel(table.col, table.row);
        
        // 创建飞行动画（使用 flyingItems 数组）
        self.flyingItems.push({
            item: itemType,
            startX: startPos.x,
            startY: startPos.y - 30,
            endX: endPos.x,
            endY: endPos.y,
            progress: 0,
            team: team,
            zone: table.zone,
            targetTable: table,
            fromPrepArea: true  // 标记来自预制区
        });
        
        // 播放取出音效
        AudioManager.playPickup();
    };
    
    self.checkPowerupClick = function(x, y) {
        var screenWidth = CONFIG.Screen.width;
        
        // UI位置（与渲染代码一致）
        var buttonSize = 50;
        var centerY = 605;
        var halfSize = buttonSize / 2;
        
        // 道具按钮位置：右侧垂直排列
        var powerupX = screenWidth * 0.92;  // 道具按钮X位置（右侧）
        var freezeY = centerY - 50;         // 冰冻按钮Y（上方）
        var chiliY = centerY;               // 辣椒按钮Y（下方）
        
        // 冰冻按钮（右侧上方）
        if (x >= powerupX - halfSize && x <= powerupX + halfSize &&
            y >= freezeY - halfSize && y <= freezeY + halfSize) {
            self.usePlayerPowerup('freeze');
            return true;
        }
        
        // 辣椒按钮（右侧下方）
        if (x >= powerupX - halfSize && x <= powerupX + halfSize &&
            y >= chiliY - halfSize && y <= chiliY + halfSize) {
            self.usePlayerPowerup('chili');
            return true;
        }
        
        return false;
    };

    // ==================== 反馈系统 ====================
    
    self.playInteractionFeedback = function(player, target, prevState, prevInventory, result, team) {
        var pos = self.gridToPixel(target.col, target.row);
        var screenY = pos.y + CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        // 处理失败情况
        if (!result.success) {
            if (result.reason === 'wrongZone') {
                // 玩家尝试使用不属于自己区域的加工设施
                AudioManager.playError();
                EffectsManager.addErrorText('这不是你的设备!', pos.x, screenY - 20);
                EffectsManager.addShake('playerHands');
            } else if (result.reason === 'handsFull') {
                AudioManager.playError();
                EffectsManager.addErrorText('手已满!', pos.x, screenY - 20);
                EffectsManager.addShake('playerHands');
            } else if (result.reason === 'wrongItem') {
                AudioManager.playError();
                EffectsManager.addErrorText('物品不对!', pos.x, screenY - 20);
                EffectsManager.addShake('playerHands');
            }
            return;
        }
        
        switch (result.action) {
            case 'pickup':
                AudioManager.playPickup();
                EffectsManager.addPickupParticles(pos.x, screenY, CONFIG.Items[result.item].bgColor);
                EffectsManager.addFloatingText('拿取', pos.x, screenY - 20, '#FFF', 16);
                // 添加拾取动画（物品飞向手部）
                self.triggerPickupAnimation(player, target, result.item, result.slot);
                break;
                
            case 'putIn':
                AudioManager.playPutDown();
                EffectsManager.addFlash(pos.x, screenY, 20, '#FFA726', 0.2);
                break;
                
            case 'takeOut':
                AudioManager.playProcessComplete();
                EffectsManager.addSuccessParticles(pos.x, screenY, 6);
                var label = CONFIG.Items[result.item] ? CONFIG.Items[result.item].label : '物品';
                EffectsManager.addFloatingText(label + '完成!', pos.x, screenY - 20, '#4CAF50', 18);
                // 添加拾取动画（加工完成的物品飞向手部）
                self.triggerPickupAnimation(player, target, result.item, result.slot);
                break;
                
            case 'collectMoney':
                AudioManager.playCoinCollect();
                EffectsManager.addMoneyText(result.amount, pos.x, screenY - 20);
                break;
                
            case 'trash':
                AudioManager.playTrash();
                EffectsManager.addFloatingText('丢弃', pos.x, screenY - 20, '#9E9E9E', 14);
                break;
                
            case 'put':
                AudioManager.playPutDown();
                EffectsManager.addFloatingText('放入预制区', pos.x, screenY - 20, '#9C27B0', 14);
                break;
                
            case 'take':
                AudioManager.playPickup();
                EffectsManager.addFloatingText('取出', pos.x, screenY - 20, '#9C27B0', 14);
                break;
                
            case 'swap':
                AudioManager.playPickup();
                EffectsManager.addFloatingText('🔄 交换', pos.x, screenY - 20, '#E040FB', 16);
                break;
        }
    };
    
    /**
     * 触发拾取动画（物品飞向玩家手部）
     */
    self.triggerPickupAnimation = function(player, target, itemId, slotIndex) {
        if (!player || !target || !itemId) return;
        if (slotIndex === undefined || slotIndex === null) slotIndex = 0;  // 默认左手
        
        // 使用等距坐标系统（屏幕坐标）
        // 设施的屏幕位置（起始位置）
        var startScreenPos = Isometric.gridToScreen(target.col, target.row);
        
        // 玩家的屏幕位置（使用像素坐标转换以保持平滑）
        var playerScreenPos = Isometric.pixelToScreen(player.x, player.y);
        var handOffset = slotIndex === 0 ? -38 : 38;  // 左手或右手
        var endX = playerScreenPos.x + handOffset;
        var endY = playerScreenPos.y - 18;  // 手的高度
        
        // 获取物品背景色
        var itemConfig = CONFIG.Items[itemId];
        var bgColor = itemConfig ? itemConfig.bgColor : '#FFF';
        
        // 添加动画（使用屏幕坐标）
        EffectsManager.addPickupAnimation(itemId, startScreenPos.x, startScreenPos.y - 30, endX, endY, slotIndex, bgColor);
    };

    // ==================== 游戏结果 ====================
    
    self.getResult = function() {
        var playerMoney = self.playerTeam.money;
        var enemyMoney = self.enemyTeam.money;
        var winner;
        
        if (playerMoney > enemyMoney) {
            winner = 'player';
        } else if (enemyMoney > playerMoney) {
            winner = 'enemy';
        } else {
            winner = 'tie';
        }
        
        return {
            winner: winner,
            playerMoney: playerMoney,
            enemyMoney: enemyMoney
        };
    };

    return self;
})();

