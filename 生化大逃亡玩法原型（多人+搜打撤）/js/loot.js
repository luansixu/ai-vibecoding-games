/**
 * ============================================
 * 生化大逃杀 - 掉落物与宝箱系统
 * Loot & Chest System
 * ============================================
 */

var Loot = (function() {
    'use strict';

    var self = {};

    // 掉落物列表
    self.items = [];
    
    // 宝箱列表
    self.chests = [];
    
    // 钥匙列表
    self.keys = [];
    
    // 信号发射器列表 (Level 2)
    self.signalTransmitters = [];
    
    // 紧急撤离器 (Level 2)
    self.emergencyEvacuator = null;
    
    // 玩家金币数量
    self.playerCoins = 0;
    
    // 玩家钥匙数量
    self.playerKeys = {
        red: 0,
        yellow: 0,
        blue: 0
    };

    // 宝箱交互配置
    var CHEST_CONFIG = {
        interactRange: 1.0,      // 互动距离（米）
        searchDuration: 1.0      // 搜索倒计时（秒）
    };

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化掉落物系统
     */
    self.init = function() {
        self.items = [];
        self.chests = [];
        self.keys = [];
        self.signalTransmitters = [];
        self.playerCoins = 0;
        self.playerKeys = { red: 0, yellow: 0, blue: 0 };
        
        // 创建宝箱
        createChest();
        
        // 创建地图上的钥匙
        createKeys();
        
        // Level 2: 创建信号发射器和紧急撤离器
        if (CONFIG.Levels.currentLevel === 2) {
            createSignalTransmitters();
            createEmergencyEvacuator();
        }
        
        console.log('[Loot] 掉落物系统初始化完成');
    };

    /**
     * 清除所有掉落物
     */
    self.clear = function() {
        self.items = [];
        self.chests = [];
        self.keys = [];
        self.signalTransmitters = [];
        self.emergencyEvacuator = null;
        self.playerCoins = 0;
        self.playerKeys = { red: 0, yellow: 0, blue: 0 };
    };

    // ========================================
    // 金币掉落
    // ========================================

    /**
     * 尝试掉落金币（根据实体类型和概率）
     * @param {Object} entity - 死亡的实体
     */
    self.tryDropCoin = function(entity) {
        var config = CONFIG.Loot.dropChance;
        var dropChance = 0;
        
        // 根据实体类型确定掉落概率
        if (entity.type === 'monsterPlayer') {
            dropChance = config.monsterPlayer;
        } else if (entity.type === 'minion') {
            // 转化僵尸算作杂兵
            dropChance = entity.isTransformed ? config.transformedMinion : config.minion;
        }
        
        // 概率判定
        if (Math.random() < dropChance) {
            self.createCoin(entity.x, entity.y);
            console.log('[Loot] 金币掉落:', entity.id, '位置:', entity.x.toFixed(1), entity.y.toFixed(1));
        }
    };

    /**
     * 创建金币
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {boolean} fromChest - 是否来自宝箱（决定物理动画）
     */
    self.createCoin = function(x, y, fromChest) {
        var coinConfig = CONFIG.Loot.coin;
        
        // 计算初速度（随机角度：垂直向上±30度）
        var angleRange = coinConfig.angleRange * Math.PI / 180;  // 转换为弧度
        var angle = Math.PI / 2 + (Math.random() * 2 - 1) * angleRange;  // 90度±30度
        var speed = coinConfig.initialSpeed;
        
        // 计算出生楼层的地板Y坐标
        var floorY = getFloorYAtPosition(y);
        
        var coin = {
            id: 'coin_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            type: 'coin',
            x: x,
            y: y,
            // 物理状态
            velocityX: fromChest ? Math.cos(angle) * speed : 0,
            velocityY: fromChest ? Math.sin(angle) * speed : 0,
            floorY: floorY,  // 出生楼层地板Y坐标
            // 状态机：'flying' -> 'bouncing' -> 'landed' -> 'absorbing'
            state: fromChest ? 'flying' : 'landed',
            hasBounced: false,  // 是否已经反弹过
            // 落地计时器
            landingTimer: fromChest ? 0 : coinConfig.landingDelay,
            canPickup: !fromChest,  // 是否可拾取
            // 吸收动画
            absorbTarget: null,     // 吸收目标（玩家）
            absorbTimer: 0,         // 吸收动画计时器
            absorbStartX: 0,        // 吸收起始位置
            absorbStartY: 0,
            pendingAbsorbTarget: null,  // 出生时预设的吸收目标
            // 渲染
            size: coinConfig.size,
            color: coinConfig.color,
            glowColor: coinConfig.glowColor,
            // 动画
            animTimer: Math.random() * Math.PI * 2,  // 随机初始相位
            // 拾取
            pickupRange: coinConfig.pickupRange
        };
        
        // 出生时检测：是否有玩家在X距离范围内
        if (fromChest) {
            coin.pendingAbsorbTarget = findNearbyHumanByX(x, coinConfig.pickupRange);
        }
        
        self.items.push(coin);
        return coin;
    };
    
    /**
     * 查找X坐标距离内最近的人类
     * @param {number} coinX - 金币X坐标
     * @param {number} range - 检测范围
     * @returns {Object|null} - 找到的人类实体或null
     */
    function findNearbyHumanByX(coinX, range) {
        var humans = Entities.getAliveHumans();
        var closest = null;
        var closestDist = Infinity;
        
        for (var i = 0; i < humans.length; i++) {
            var human = humans[i];
            var xDist = Math.abs(human.x - coinX);
            
            if (xDist <= range && xDist < closestDist) {
                closest = human;
                closestDist = xDist;
            }
        }
        
        return closest;
    }
    
    /**
     * 获取指定Y坐标所在楼层的地板Y坐标
     */
    function getFloorYAtPosition(y) {
        var mapConfig;
        var levelId = CONFIG.Levels.currentLevel;
        
        if (levelId === 2) {
            mapConfig = CONFIG.Map_Level2;
        } else {
            mapConfig = CONFIG.Map;
        }
        
        var floorHeight = mapConfig.dimensions.floorHeight;
        var groundY = 0.3;  // 地面高度
        
        // 计算所在楼层
        var floorNumber = Math.floor((y - groundY) / floorHeight);
        
        // 返回该楼层地板顶部Y坐标
        return groundY + floorNumber * floorHeight;
    }

    // ========================================
    // 宝箱系统
    // ========================================

    /**
     * 创建宝箱
     */
    function createChest() {
        var levelId = CONFIG.Levels.currentLevel;
        
        if (levelId === 2) {
            // Level 2: 使用地图配置中的宝箱数据
            var chests = CONFIG.Map_Level2.chests;
            if (chests && chests.length > 0) {
                for (var i = 0; i < chests.length; i++) {
                    var chestData = chests[i];
                    createSingleChest('chest_' + i, chestData.pos[0], chestData.pos[1], chestData.color);
                }
                console.log('[Loot] Level 2: 创建了', chests.length, '个宝箱');
            }
        } else {
            // Level 1: 使用原有逻辑
            var chestConfig = CONFIG.Chest;
            var evac = CONFIG.Map.specialZones.evacuation;
            
            if (!evac) {
                console.warn('[Loot] 无法创建宝箱：撤离区未定义');
                return;
            }
            
            // 宝箱1：撤离区左侧边界 - 2米
            var chestX = evac.rect[0] + chestConfig.spawnOffsetX;
            var chestY = evac.rect[1] + 0.5;  // 地板上方
            
            createSingleChest('chest_1', chestX, chestY);
            
            // 宝箱2：1楼测试用宝箱（玩家出生点附近）
            createSingleChest('chest_test_1F', 8, 0.5);
        }
    }

    /**
     * 创建单个宝箱
     * @param {string} id - 宝箱ID
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {string} customColor - 可选，自定义颜色 ('blue', 'red', 'yellow' 等)
     */
    function createSingleChest(id, x, y, customColor) {
        var chestConfig = CONFIG.Chest;
        
        // 根据自定义颜色设置宝箱颜色
        var colors = Object.assign({}, chestConfig.colors);  // 复制默认颜色
        if (customColor === 'blue') {
            colors = {
                body: '#1a4a6e',      // 深蓝色主体
                trim: '#4fc3f7',      // 亮蓝色边框
                glow: '#00bfff'       // 蓝色发光
            };
        } else if (customColor === 'red') {
            colors = {
                body: '#6e1a1a',      // 深红色主体
                trim: '#ff6666',      // 亮红色边框
                glow: '#ff3333'       // 红色发光
            };
        } else if (customColor === 'yellow') {
            colors = {
                body: '#6e5a1a',      // 深黄色主体
                trim: '#ffcc00',      // 亮黄色边框
                glow: '#ffaa00'       // 黄色发光
            };
        }
        
        var chest = {
            id: id,
            x: x,
            y: y,
            width: chestConfig.width,
            height: chestConfig.height,
            // 产出状态
            spawnCount: 0,
            maxSpawns: chestConfig.maxSpawns,
            isEmpty: false,        // 是否已空
            // 交互状态
            searchProgress: 0,     // 搜索进度（0-1）
            isBeingSearched: false, // 是否正在被搜索
            searcher: null,        // 当前搜索者
            // 视觉
            colors: colors,
            customColor: customColor || null,  // 保存自定义颜色类型
            animTimer: 0
        };
        
        self.chests.push(chest);
        var colorStr = customColor ? ' [' + customColor + ']' : '';
        console.log('[Loot] 宝箱创建:', chest.id + colorStr, '位置:', x.toFixed(1), y.toFixed(1));
    }

    // ========================================
    // 钥匙系统
    // ========================================

    /**
     * 从地图配置创建钥匙
     */
    function createKeys() {
        var levelId = CONFIG.Levels.currentLevel;
        
        if (levelId === 2) {
            // Level 2: 使用地图配置中的钥匙数据
            var keysData = CONFIG.Map_Level2.keys;
            if (keysData && keysData.length > 0) {
                for (var i = 0; i < keysData.length; i++) {
                    var keyData = keysData[i];
                    createSingleKey(keyData.id, keyData.type, keyData.pos[0], keyData.pos[1]);
                }
                console.log('[Loot] Level 2: 创建了', keysData.length, '把钥匙');
            }
        }
        // Level 1 暂时不放置钥匙
    }

    /**
     * 创建单个钥匙
     * @param {string} id - 钥匙ID
     * @param {string} type - 钥匙类型 ('red', 'yellow', 'blue')
     * @param {number} x - X坐标（米）
     * @param {number} y - Y坐标（米）
     */
    function createSingleKey(id, type, x, y) {
        var keyConfig = CONFIG.Loot.key;
        var colorConfig = keyConfig.colors[type] || keyConfig.colors.yellow;
        
        var key = {
            id: id,
            type: type,              // 'red', 'yellow', 'blue'
            x: x,
            y: y,
            baseY: y,                // 基准Y坐标（用于浮动动画）
            collected: false,        // 是否已被收集
            // 动画状态
            animTimer: Math.random() * Math.PI * 2,  // 随机初始相位
            floatAmplitude: keyConfig.floatAmplitude,
            floatPeriod: keyConfig.floatPeriod,
            // 颜色
            colors: colorConfig,
            // 收集特效
            collectParticles: []
        };
        
        self.keys.push(key);
        console.log('[Loot] 钥匙创建:', key.id, '类型:', type, '位置:', x.toFixed(1), y.toFixed(1));
    }

    /**
     * 更新钥匙（浮动动画和收集检测）
     * @param {number} dt - 帧时间
     */
    function updateKeys(dt) {
        var keyConfig = CONFIG.Loot.key;
        
        self.keys.forEach(function(key) {
            if (key.collected) return;
            
            // 更新浮动动画
            key.animTimer += dt;
            var floatOffset = Math.sin(key.animTimer * (2 * Math.PI / key.floatPeriod)) * key.floatAmplitude;
            key.y = key.baseY + floatOffset;
        });
        
        // 检查玩家收集
        checkKeyPickup();
        
        // 更新收集粒子
        updateKeyParticles(dt);
    }

    /**
     * 检查玩家收集钥匙
     * 使用马里奥风格的收集检测：
     * - X轴距离检测（水平范围）
     * - Y轴检测玩家是否在钥匙高度范围内（从地面到钥匙上方）
     */
    function checkKeyPickup() {
        var player = Entities.playerEntity;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) return;
        
        var keyConfig = CONFIG.Loot.key;
        var pickupRangeX = keyConfig.pickupRange;  // 水平范围
        var pickupRangeY = 1.5;  // 垂直范围（玩家高度约1.5m）
        
        // 检查所有未收集的钥匙
        self.keys.forEach(function(key) {
            if (key.collected) return;
            
            // 水平距离检测
            var dx = Math.abs(player.x - key.x);
            // 垂直距离检测：玩家脚底到钥匙的距离
            var playerTop = player.y + 1.5;  // 玩家头顶
            var playerBottom = player.y;      // 玩家脚底
            
            // 钥匙在玩家垂直范围内（钥匙Y在玩家脚底和头顶+额外范围之间）
            var keyInVerticalRange = key.y >= playerBottom - 0.3 && key.y <= playerTop + 0.5;
            
            if (dx <= pickupRangeX && keyInVerticalRange) {
                collectKey(key, player);
            }
        });
        
        // AI 队友也可以收集钥匙
        Entities.humans.forEach(function(human) {
            if (!human.isAI || human.state !== CONFIG.EntityState.ALIVE) return;
            
            self.keys.forEach(function(key) {
                if (key.collected) return;
                
                var dx = Math.abs(human.x - key.x);
                var humanTop = human.y + 1.5;
                var humanBottom = human.y;
                var keyInVerticalRange = key.y >= humanBottom - 0.3 && key.y <= humanTop + 0.5;
                
                if (dx <= pickupRangeX && keyInVerticalRange) {
                    collectKey(key, human);
                }
            });
        });
    }

    /**
     * 收集钥匙
     * @param {Object} key - 钥匙对象
     * @param {Object} collector - 收集者
     */
    function collectKey(key, collector) {
        if (key.collected) return;
        
        key.collected = true;
        
        // 增加玩家钥匙计数
        self.playerKeys[key.type]++;
        
        // 播放收集音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('keyPickup');
        }
        
        // 创建收集粒子特效
        createKeyPickupParticles(key);
        
        console.log('[Loot] 钥匙收集:', key.id, '类型:', key.type, '收集者:', collector.id);
        console.log('[Loot] 当前钥匙:', self.playerKeys);
    }

    /**
     * 创建钥匙收集粒子特效
     * @param {Object} key - 被收集的钥匙
     */
    function createKeyPickupParticles(key) {
        var particleCount = CONFIG.Loot.key.pickupParticles;
        var colors = key.colors;
        
        for (var i = 0; i < particleCount; i++) {
            var angle = (i / particleCount) * Math.PI * 2;
            var speed = 2 + Math.random() * 2;
            
            key.collectParticles.push({
                x: key.x,
                y: key.y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1.0,
                maxLife: 1.0,
                color: Math.random() > 0.5 ? colors.main : colors.highlight,
                size: 4 + Math.random() * 4
            });
        }
    }

    /**
     * 更新钥匙收集粒子
     * @param {number} dt - 帧时间
     */
    function updateKeyParticles(dt) {
        self.keys.forEach(function(key) {
            if (!key.collectParticles) return;
            
            for (var i = key.collectParticles.length - 1; i >= 0; i--) {
                var p = key.collectParticles[i];
                
                // 更新位置
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                
                // 减速
                p.vx *= 0.95;
                p.vy *= 0.95;
                
                // 减少生命
                p.life -= dt * 2;
                
                // 移除死亡粒子
                if (p.life <= 0) {
                    key.collectParticles.splice(i, 1);
                }
            }
        });
    }

    /**
     * 渲染钥匙
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} key - 钥匙对象
     * @param {number} ppm - 每米像素数
     */
    function renderKey(ctx, key, ppm) {
        // 已收集的钥匙只渲染粒子
        if (key.collected) {
            renderKeyParticles(ctx, key, ppm);
            return;
        }
        
        var screen = Camera.worldToScreen(key.x, key.y);
        var size = CONFIG.Loot.key.size;
        var colors = key.colors;
        
        ctx.save();
        ctx.translate(screen.x, screen.y);
        
        // 发光效果
        ctx.shadowColor = colors.glow;
        ctx.shadowBlur = 15 + Math.sin(key.animTimer * 4) * 5;
        
        // 绘制像素风格钥匙
        drawPixelKey(ctx, 0, 0, size, colors);
        
        ctx.restore();
    }

    /**
     * 绘制像素风格钥匙
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} x - 中心X
     * @param {number} y - 中心Y
     * @param {number} size - 整体大小
     * @param {Object} colors - 颜色配置
     */
    function drawPixelKey(ctx, x, y, size, colors) {
        var pixelSize = size / 8;  // 8x8 像素网格
        var halfSize = size / 2;
        
        // 钥匙像素图案（基于参考图）
        // 1 = 主色, 2 = 高光, 3 = 阴影
        var pattern = [
            [0, 0, 1, 1, 1, 1, 0, 0],
            [0, 1, 2, 2, 2, 1, 1, 0],
            [0, 1, 2, 0, 0, 2, 1, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 1, 3, 0, 0, 0],
            [0, 0, 1, 1, 3, 0, 0, 0],
            [0, 0, 0, 1, 3, 0, 0, 0],
            [0, 0, 0, 1, 3, 0, 0, 0]
        ];
        
        var colorMap = {
            1: colors.main,
            2: colors.highlight,
            3: colors.shadow
        };
        
        ctx.save();
        
        // 绘制每个像素
        for (var row = 0; row < 8; row++) {
            for (var col = 0; col < 8; col++) {
                var pixel = pattern[row][col];
                if (pixel === 0) continue;
                
                ctx.fillStyle = colorMap[pixel];
                ctx.fillRect(
                    x - halfSize + col * pixelSize,
                    y - halfSize + row * pixelSize,
                    pixelSize + 0.5,  // 微小重叠避免缝隙
                    pixelSize + 0.5
                );
            }
        }
        
        ctx.restore();
    }

    /**
     * 渲染钥匙收集粒子
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} key - 钥匙对象
     * @param {number} ppm - 每米像素数
     */
    function renderKeyParticles(ctx, key, ppm) {
        if (!key.collectParticles || key.collectParticles.length === 0) return;
        
        key.collectParticles.forEach(function(p) {
            var screen = Camera.worldToScreen(p.x, p.y);
            var alpha = p.life / p.maxLife;
            var currentSize = p.size * alpha;
            
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 5;
            
            // 绘制方形粒子（像素风格）
            ctx.fillRect(
                screen.x - currentSize / 2,
                screen.y - currentSize / 2,
                currentSize,
                currentSize
            );
            
            ctx.restore();
        });
    }

    /**
     * 检查玩家是否拥有指定类型的钥匙
     * @param {string} type - 钥匙类型
     * @returns {boolean}
     */
    self.hasKey = function(type) {
        return self.playerKeys[type] > 0;
    };

    /**
     * 消耗指定类型的钥匙
     * @param {string} type - 钥匙类型
     * @returns {boolean} 是否成功消耗
     */
    self.useKey = function(type) {
        if (self.playerKeys[type] > 0) {
            self.playerKeys[type]--;
            console.log('[Loot] 使用钥匙:', type, '剩余:', self.playerKeys[type]);
            return true;
        }
        return false;
    };

    /**
     * 获取玩家钥匙数量
     * @returns {Object}
     */
    self.getPlayerKeys = function() {
        return self.playerKeys;
    };

    // ========================================
    // 信号发射器系统 (Level 2)
    // ========================================

    /**
     * 创建信号发射器
     */
    function createSignalTransmitters() {
        var transmitters = CONFIG.Map_Level2.signalTransmitters;
        if (!transmitters || transmitters.length === 0) {
            console.warn('[Loot] Level 2 没有配置信号发射器');
            return;
        }
        
        var config = CONFIG.SignalTransmitter;
        
        for (var i = 0; i < transmitters.length; i++) {
            var data = transmitters[i];
            var transmitter = {
                id: data.id,
                x: data.pos[0],
                y: data.pos[1],
                width: config.width,
                height: config.height,
                floor: data.floor,
                room: data.room,
                // 状态
                state: 'inactive',        // 'inactive', 'activating', 'active'
                activationProgress: 0,    // 激活进度 (0-1)
                activationTime: config.activationTime,
                // 交互
                activator: null,          // 当前激活者
                interactRange: config.interactRange,
                // 动画
                animTimer: Math.random() * Math.PI * 2,
                pulseTimer: 0
            };
            
            self.signalTransmitters.push(transmitter);
            console.log('[Loot] 信号发射器创建:', transmitter.id, '位置:', data.pos[0].toFixed(1), data.pos[1].toFixed(1), '楼层:', data.floor);
        }
        
        console.log('[Loot] Level 2: 创建了', self.signalTransmitters.length, '个信号发射器');
    }

    /**
     * 更新信号发射器
     * @param {number} dt - 帧时间
     */
    function updateSignalTransmitters(dt) {
        // 获取所有存活的人类（包括玩家和AI队友）
        var allHumans = [];
        if (typeof Entities !== 'undefined' && Entities.humans) {
            allHumans = Entities.humans.filter(function(h) {
                return h.state === CONFIG.EntityState.ALIVE;
            });
        }
        
        if (allHumans.length === 0) return;
        
        self.signalTransmitters.forEach(function(transmitter) {
            // 更新动画计时器
            transmitter.animTimer += dt;
            
            // 已激活的发射器不需要处理
            if (transmitter.state === 'active') {
                transmitter.pulseTimer += dt;
                return;
            }
            
            // 检查是否有任何人类在范围内
            var activator = null;
            for (var i = 0; i < allHumans.length; i++) {
                var human = allHumans[i];
                var dx = Math.abs(human.x - transmitter.x);
                var dy = Math.abs(human.y - transmitter.y);
                var inRange = dx < transmitter.interactRange && dy < 2;
                
                if (inRange) {
                    activator = human;
                    break;  // 找到一个激活者即可
                }
            }
            
            if (activator) {
                // 有人在范围内，开始/继续激活（无需静止）
                transmitter.state = 'activating';
                transmitter.activator = activator;
                transmitter.activationProgress += dt / transmitter.activationTime;
                
                // 更新激活者状态显示
                if (activator.currentAction !== 'activating_signal') {
                    activator.currentAction = 'activating_signal';
                }
                activator.actionProgress = transmitter.activationProgress;
                
                // 检查是否完成激活
                if (transmitter.activationProgress >= 1) {
                    transmitter.state = 'active';
                    transmitter.activationProgress = 1;
                    activator.currentAction = null;
                    activator.actionProgress = 0;
                    
                    console.log('[Loot] 信号发射器激活:', transmitter.id, '激活者:', activator.id);
                    
                    // 播放激活音效
                    if (typeof Audio !== 'undefined' && Audio.play) {
                        Audio.play('signalActivate');
                    }
                    
                    // ✅ 特殊提示：signal_1/2/3/4 激活时显示梯子解锁提示
                    if (transmitter.id === 'signal_1' || transmitter.id === 'signal_2' || transmitter.id === 'signal_3' || transmitter.id === 'signal_4') {
                        if (typeof UI !== 'undefined' && UI.showFlashAlert) {
                            UI.showFlashAlert('楼层梯子解锁，尽快撤离', 4, '#00ff88');
                        }
                    }
                    
                    // 检查是否所有发射器都已激活
                    checkAllTransmittersActive();
                }
            } else {
                // 没有人在范围内，保留进度但标记为暂停
                if (transmitter.state === 'activating') {
                    // 清除之前激活者的状态
                    if (transmitter.activator && transmitter.activator.currentAction === 'activating_signal') {
                        transmitter.activator.currentAction = null;
                        transmitter.activator.actionProgress = 0;
                    }
                    
                    transmitter.state = 'inactive';
                    // ✅ 保留进度，不重置 activationProgress
                    transmitter.activator = null;
                }
            }
        });
    }

    /**
     * 检查是否所有信号发射器都已激活
     */
    function checkAllTransmittersActive() {
        var allActive = self.signalTransmitters.every(function(t) {
            return t.state === 'active';
        });
        
        if (allActive) {
            console.log('[Loot] 所有信号发射器已激活！撤离区开启！');
            // 触发撤离区开启
            if (typeof Objects !== 'undefined' && Objects.activateEvacuation) {
                Objects.activateEvacuation('signal');
            }
        }
    }

    // ========================================
    // 紧急撤离器系统
    // ========================================

    /**
     * 创建紧急撤离器 (Level 2)
     */
    function createEmergencyEvacuator() {
        var config = CONFIG.EmergencyEvacuator;
        if (!config) {
            console.log('[Loot] 未找到紧急撤离器配置');
            return;
        }
        
        self.emergencyEvacuator = {
            id: 'emergency_evacuator',
            x: config.position[0],
            y: config.position[1],
            width: config.width,
            height: config.height,
            interactRange: config.interactRange,
            baseActivationTime: config.baseActivationTime,
            state: 'disabled',        // disabled(撤离区未开启), inactive, activating, active
            activationProgress: 0,    // 激活进度 (0-1)
            activator: null,          // 当前激活者
            animTimer: 0,             // 动画计时器
            pulseTimer: 0             // 脉冲计时器
        };
        
        console.log('[Loot] 创建紧急撤离器:', config.position);
    }

    /**
     * 更新紧急撤离器
     * @param {number} dt - 帧时间
     */
    function updateEmergencyEvacuator(dt) {
        var evacuator = self.emergencyEvacuator;
        if (!evacuator) return;
        
        // 更新动画计时器
        evacuator.animTimer += dt;
        
        // 已激活的撤离器不需要处理
        if (evacuator.state === 'active') {
            evacuator.pulseTimer += dt;
            return;
        }
        
        // 检查撤离区是否已激活
        var evacuationActive = typeof Objects !== 'undefined' && Objects.isEvacuationActive();
        
        if (!evacuationActive) {
            // 撤离区未激活，保持禁用状态
            if (evacuator.state !== 'disabled') {
                evacuator.state = 'disabled';
            }
            return;
        }
        
        // 撤离区已激活，检查是否有玩家在范围内
        if (evacuator.state === 'disabled') {
            evacuator.state = 'inactive';
        }
        
        // 获取所有存活的人类
        var allHumans = [];
        if (typeof Entities !== 'undefined' && Entities.humans) {
            allHumans = Entities.humans.filter(function(h) {
                return h.state === CONFIG.EntityState.ALIVE;
            });
        }
        
        if (allHumans.length === 0) return;
        
        // 计算当前激活时间：基础时间 × 存活人类数
        var currentActivationTime = evacuator.baseActivationTime * allHumans.length;
        
        // 检查是否有任何人类在范围内
        var activator = null;
        for (var i = 0; i < allHumans.length; i++) {
            var human = allHumans[i];
            var dx = Math.abs(human.x - evacuator.x);
            var dy = Math.abs(human.y - evacuator.y);
            var inRange = dx < evacuator.interactRange && dy < 2;
            
            if (inRange) {
                activator = human;
                break;
            }
        }
        
        if (activator) {
            // 有人在范围内，开始/继续激活
            evacuator.state = 'activating';
            evacuator.activator = activator;
            evacuator.activationProgress += dt / currentActivationTime;
            
            // 更新激活者状态显示
            if (activator.currentAction !== 'activating_evacuator') {
                activator.currentAction = 'activating_evacuator';
            }
            activator.actionProgress = evacuator.activationProgress;
            
            // 检查是否完成激活
            if (evacuator.activationProgress >= 1) {
                evacuator.state = 'active';
                evacuator.activationProgress = 1;
                activator.currentAction = null;
                activator.actionProgress = 0;
                
                console.log('[Loot] 紧急撤离器激活！开始撤离倒计时！');
                
                // 播放激活音效
                if (typeof Audio !== 'undefined' && Audio.play) {
                    Audio.play('evacuationOpen');
                }
                
                // 显示提示
                if (typeof UI !== 'undefined' && UI.showFlashAlert) {
                    UI.showFlashAlert('紧急撤离启动！准备撤离！', 4, '#ff4444');
                }
                
                // 开始撤离倒计时
                if (typeof Effects !== 'undefined' && Effects.startEvacuationCountdown) {
                    Effects.startEvacuationCountdown();
                }
            }
        } else {
            // 没有人在范围内，保留进度但标记为暂停
            if (evacuator.state === 'activating') {
                // 清除之前激活者的状态
                if (evacuator.activator && evacuator.activator.currentAction === 'activating_evacuator') {
                    evacuator.activator.currentAction = null;
                    evacuator.activator.actionProgress = 0;
                }
                
                evacuator.state = 'inactive';
                // 保留进度
                evacuator.activator = null;
            }
        }
    }

    /**
     * 渲染紧急撤离器
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} ppm - 每米像素数
     */
    function renderEmergencyEvacuator(ctx, ppm) {
        var evacuator = self.emergencyEvacuator;
        if (!evacuator) return;
        
        // 与信号发射器一致：使用顶部坐标作为参考点
        var screen = Camera.worldToScreen(evacuator.x, evacuator.y + evacuator.height);
        var w = evacuator.width * ppm;
        var h = evacuator.height * ppm;
        
        var config = CONFIG.EmergencyEvacuator;
        var colors = config.colors[evacuator.state] || config.colors.disabled;
        
        ctx.save();
        
        // 发光效果
        if (evacuator.state === 'active') {
            ctx.shadowColor = colors.light;
            ctx.shadowBlur = 25 + Math.sin(evacuator.pulseTimer * 5) * 15;
        } else if (evacuator.state === 'activating') {
            ctx.shadowColor = colors.trim;
            ctx.shadowBlur = 15 + Math.sin(evacuator.animTimer * 6) * 8;
        } else if (evacuator.state === 'inactive') {
            ctx.shadowColor = colors.trim;
            ctx.shadowBlur = 8;
        }
        
        // 主体（机箱）- 从顶部往下绘制
        ctx.fillStyle = colors.body;
        ctx.fillRect(screen.x - w / 2, screen.y, w, h);
        
        // 边框
        ctx.strokeStyle = colors.trim;
        ctx.lineWidth = 3;
        ctx.strokeRect(screen.x - w / 2, screen.y, w, h);
        
        // 屏幕区域
        var screenW = w * 0.7;
        var screenH = h * 0.4;
        var screenX = screen.x - screenW / 2;
        var screenY = screen.y + h * 0.15;
        
        ctx.fillStyle = colors.screen;
        ctx.fillRect(screenX, screenY, screenW, screenH);
        
        // 警告符号（三角形感叹号）
        if (evacuator.state !== 'disabled') {
            ctx.fillStyle = evacuator.state === 'active' ? '#ff0000' : '#ffaa00';
            ctx.font = 'bold ' + (screenH * 0.7) + 'px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚠', screen.x, screenY + screenH / 2);
        }
        
        // 指示灯
        var lightRadius = w * 0.08;
        var lightY = screen.y + h * 0.65;  // 调整指示灯位置
        ctx.beginPath();
        ctx.arc(screen.x, lightY, lightRadius, 0, Math.PI * 2);
        ctx.fillStyle = colors.light;
        if (evacuator.state === 'activating' || evacuator.state === 'active') {
            // 闪烁效果
            var blink = Math.sin(evacuator.animTimer * 8) > 0;
            ctx.globalAlpha = blink ? 1 : 0.3;
        }
        ctx.fill();
        ctx.globalAlpha = 1;
        
        // 进度条（激活中或有进度时显示）
        if (evacuator.activationProgress > 0 && evacuator.state !== 'active') {
            var progressW = w * 0.8;
            var progressH = 8;
            var progressX = screen.x - progressW / 2;
            var progressY = screen.y + h + 10;  // 进度条在主体下方
            
            // 背景
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(progressX, progressY, progressW, progressH);
            
            // 进度
            ctx.fillStyle = '#ff4444';
            ctx.fillRect(progressX, progressY, progressW * evacuator.activationProgress, progressH);
            
            // 百分比文字
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.fillText(Math.floor(evacuator.activationProgress * 100) + '%', screen.x, progressY + progressH + 12);
        }
        
        // 标签（在主体上方）
        ctx.fillStyle = evacuator.state === 'disabled' ? '#666666' : '#ffffff';
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        var labelY = screen.y - 10;
        ctx.fillText('紧急撤离器', screen.x, labelY);
        
        // 状态提示（禁用时）
        if (evacuator.state === 'disabled') {
            ctx.fillStyle = '#888888';
            ctx.font = '10px ' + CONFIG.UI.fontFamily;
            ctx.fillText('(撤离区未开启)', screen.x, labelY + 14);
        }
        
        ctx.restore();
    }

    /**
     * 检查撤离区是否应该开启
     * @returns {boolean}
     */
    self.shouldEvacuationOpen = function() {
        // 条件1：所有信号发射器激活
        if (self.signalTransmitters.length > 0) {
            var allActive = self.signalTransmitters.every(function(t) {
                return t.state === 'active';
            });
            if (allActive) return true;
        }
        
        // 条件2：只剩一个人类存活
        var aliveHumans = Entities.getAliveHumans();
        if (aliveHumans && aliveHumans.length <= 1) {
            return true;
        }
        
        return false;
    };

    /**
     * 获取信号发射器状态摘要
     * @returns {Object} { total, activated }
     */
    self.getSignalStatus = function() {
        var activated = self.signalTransmitters.filter(function(t) {
            return t.state === 'active';
        }).length;
        
        return {
            total: self.signalTransmitters.length,
            activated: activated
        };
    };

    /**
     * 渲染信号发射器
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} transmitter - 发射器对象
     * @param {number} ppm - 每米像素数
     */
    function renderSignalTransmitter(ctx, transmitter, ppm) {
        var screen = Camera.worldToScreen(transmitter.x, transmitter.y + transmitter.height);
        var w = transmitter.width * ppm;
        var h = transmitter.height * ppm;
        
        var config = CONFIG.SignalTransmitter;
        var colors = config.colors[transmitter.state] || config.colors.inactive;
        
        ctx.save();
        
        // 发光效果
        if (transmitter.state === 'active') {
            ctx.shadowColor = colors.light;
            ctx.shadowBlur = 20 + Math.sin(transmitter.pulseTimer * 3) * 10;
        } else if (transmitter.state === 'activating') {
            ctx.shadowColor = colors.trim;
            ctx.shadowBlur = 10 + Math.sin(transmitter.animTimer * 5) * 5;
        }
        
        // 主体（机箱）- 从顶部往下绘制
        ctx.fillStyle = colors.body;
        ctx.fillRect(screen.x - w / 2, screen.y, w, h);
        
        // 边框
        ctx.strokeStyle = colors.trim;
        ctx.lineWidth = 2;
        ctx.strokeRect(screen.x - w / 2, screen.y, w, h);
        
        // 屏幕（在机箱上部）
        var screenW = w * 0.7;
        var screenH = h * 0.4;
        var screenX = screen.x - screenW / 2;
        var screenY = screen.y + h * 0.15;
        
        ctx.fillStyle = colors.screen;
        ctx.fillRect(screenX, screenY, screenW, screenH);
        
        // 屏幕内容
        if (transmitter.state === 'active') {
            // 激活状态：显示绿色波形
            ctx.strokeStyle = '#00ff00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (var i = 0; i < screenW; i += 4) {
                var waveY = screenY + screenH / 2 + Math.sin((i + transmitter.pulseTimer * 100) * 0.1) * (screenH * 0.3);
                if (i === 0) {
                    ctx.moveTo(screenX + i, waveY);
                } else {
                    ctx.lineTo(screenX + i, waveY);
                }
            }
            ctx.stroke();
        } else if (transmitter.state === 'activating') {
            // 激活中：显示进度条
            var progressW = screenW * 0.8;
            var progressH = screenH * 0.3;
            var progressX = screenX + (screenW - progressW) / 2;
            var progressY = screenY + (screenH - progressH) / 2;
            
            // 进度条背景
            ctx.fillStyle = '#333333';
            ctx.fillRect(progressX, progressY, progressW, progressH);
            
            // 进度条填充
            ctx.fillStyle = '#f1c40f';
            ctx.fillRect(progressX, progressY, progressW * transmitter.activationProgress, progressH);
            
            // 百分比文字
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold ' + (progressH * 0.8) + 'px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(Math.floor(transmitter.activationProgress * 100) + '%', screen.x, progressY + progressH / 2);
        } else {
            // 未激活：显示 "OFFLINE"
            ctx.fillStyle = '#e74c3c';
            ctx.font = 'bold ' + (screenH * 0.4) + 'px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('OFFLINE', screen.x, screenY + screenH / 2);
        }
        
        // 指示灯（在机箱底部附近）
        var lightRadius = 6;
        var lightY = screen.y + h * 0.85;
        
        ctx.beginPath();
        ctx.arc(screen.x, lightY, lightRadius, 0, Math.PI * 2);
        ctx.fillStyle = colors.light;
        ctx.fill();
        
        // 指示灯发光
        if (transmitter.state === 'active' || transmitter.state === 'activating') {
            ctx.shadowColor = colors.light;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(screen.x, lightY, lightRadius * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
        }
        
        // 天线（从机箱顶部往上延伸）
        var antennaH = h * 0.3;
        ctx.strokeStyle = colors.trim;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(screen.x, screen.y);
        ctx.lineTo(screen.x, screen.y - antennaH);
        ctx.stroke();
        
        // 天线顶部圆球
        ctx.beginPath();
        ctx.arc(screen.x, screen.y - antennaH, 5, 0, Math.PI * 2);
        ctx.fillStyle = transmitter.state === 'active' ? '#2ecc71' : (transmitter.state === 'activating' ? '#f1c40f' : '#e74c3c');
        ctx.fill();
        
        // DEV 模式显示 ID
        if (Camera.devMode) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(transmitter.id, screen.x, screen.y - antennaH - 15);
        }
        
        ctx.restore();
    }

    // ========================================
    // 更新逻辑
    // ========================================

    /**
     * 更新掉落物系统
     * @param {number} dt - 帧时间
     */
    self.update = function(dt) {
        // 更新金币
        updateCoins(dt);
        
        // 更新金币粒子
        updateCoinParticles(dt);
        
        // 更新宝箱交互
        updateChestInteraction(dt);
        
        // 更新钥匙
        updateKeys(dt);
        
        // Level 2: 更新信号发射器和紧急撤离器
        if (CONFIG.Levels.currentLevel === 2) {
            updateSignalTransmitters(dt);
            updateEmergencyEvacuator(dt);
        }
        
        // 检查玩家拾取
        checkPickup();
    };

    /**
     * 更新金币状态
     */
    function updateCoins(dt) {
        var coinConfig = CONFIG.Loot.coin;
        
        self.items.forEach(function(coin) {
            // 更新动画计时器（用于闪烁/旋转效果）
            coin.animTimer += dt * 5;
            
            switch (coin.state) {
                case 'flying':
                    // 应用重力
                    coin.velocityY -= coinConfig.gravity * dt;
                    
                    // 应用水平阻力
                    if (coin.velocityX > 0) {
                        coin.velocityX = Math.max(0, coin.velocityX - coinConfig.horizontalDrag * dt);
                    } else if (coin.velocityX < 0) {
                        coin.velocityX = Math.min(0, coin.velocityX + coinConfig.horizontalDrag * dt);
                    }
                    
                    // 更新位置
                    coin.x += coin.velocityX * dt;
                    coin.y += coin.velocityY * dt;
                    
                    // 检测落地（到达出生楼层地板）
                    if (coin.y <= coin.floorY && coin.velocityY < 0) {
                        coin.y = coin.floorY;
                        
                        if (!coin.hasBounced) {
                            // 第一次落地：反弹
                            coin.velocityY = Math.abs(coin.velocityY) * coinConfig.bounceRatio;
                            coin.velocityX *= 0.5;  // 水平速度也减少
                            coin.hasBounced = true;
                            coin.state = 'bouncing';
                        }
                    }
                    break;
                    
                case 'bouncing':
                    // 反弹中继续物理运动
                    coin.velocityY -= coinConfig.gravity * dt;
                    
                    // 应用水平阻力
                    if (coin.velocityX > 0) {
                        coin.velocityX = Math.max(0, coin.velocityX - coinConfig.horizontalDrag * dt);
                    } else if (coin.velocityX < 0) {
                        coin.velocityX = Math.min(0, coin.velocityX + coinConfig.horizontalDrag * dt);
                    }
                    
                    coin.x += coin.velocityX * dt;
                    coin.y += coin.velocityY * dt;
                    
                    // 再次落地：停止
                    if (coin.y <= coin.floorY && coin.velocityY < 0) {
                        coin.y = coin.floorY;
                        coin.velocityX = 0;
                        coin.velocityY = 0;
                        coin.state = 'landed';
                        coin.landingTimer = coinConfig.landingDelay;
                        coin.canPickup = false;
                    }
                    break;
                    
                case 'landed':
                    // 落地后等待可拾取
                    if (!coin.canPickup) {
                        coin.landingTimer -= dt;
                        if (coin.landingTimer <= 0) {
                            coin.canPickup = true;
                            
                            // 0.4s闪烁结束后，如果有预设目标，自动开始吸收
                            if (coin.pendingAbsorbTarget) {
                                // 检查目标是否还活着
                                if (coin.pendingAbsorbTarget.state === CONFIG.EntityState.ALIVE) {
                                    coin.state = 'absorbing';
                                    coin.absorbTarget = coin.pendingAbsorbTarget;
                                    coin.absorbTimer = 0;
                                    coin.absorbStartX = coin.x;
                                    coin.absorbStartY = coin.y;
                                }
                                coin.pendingAbsorbTarget = null;
                            }
                        }
                    }
                    break;
                    
                case 'absorbing':
                    // 吸收动画：加速飞向目标玩家
                    coin.absorbTimer += dt;
                    var progress = Math.min(1, coin.absorbTimer / coinConfig.absorbDuration);
                    
                    // 使用缓动函数（ease-in）使其加速
                    var eased = progress * progress;
                    
                    // 获取目标当前位置（玩家可能在移动）
                    var targetX = coin.absorbTarget.x;
                    var targetY = coin.absorbTarget.y + 0.5;  // 瞄准玩家中心
                    
                    // 插值到目标位置
                    coin.x = coin.absorbStartX + (targetX - coin.absorbStartX) * eased;
                    coin.y = coin.absorbStartY + (targetY - coin.absorbStartY) * eased;
                    
                    // 动画完成
                    if (progress >= 1) {
                        coin.state = 'collected';
                    }
                    break;
            }
            
            // 兼容旧代码（已弃用的弹跳逻辑）
            if (coin.bouncing) {
                coin.bounceTimer -= dt;
                
                if (coin.bounceTimer > 0) {
                    // 计算弹跳Y偏移（抛物线）
                    var progress = 1 - (coin.bounceTimer / 0.5);
                    var bounceOffset = Math.sin(progress * Math.PI) * 1.5;
                    coin.y = coin.baseY + bounceOffset;
                } else {
                    // 弹跳结束
                    coin.bouncing = false;
                    coin.y = coin.baseY;
                }
            }
        });
    }

    /**
     * 更新宝箱交互
     */
    function updateChestInteraction(dt) {
        // 获取所有存活的人类
        var humans = Entities.getAliveHumans();
        
        self.chests.forEach(function(chest) {
            // 更新动画计时器
            chest.animTimer += dt;
            
            // 已空的宝箱不处理交互
            if (chest.isEmpty) {
                chest.isBeingSearched = false;
                chest.searcher = null;
                return;
            }
            
            // 重置搜索状态
            chest.isBeingSearched = false;
            var previousSearcher = chest.searcher;
            chest.searcher = null;
            
            // 检查每个人类是否在搜索
            for (var i = 0; i < humans.length; i++) {
                var human = humans[i];
                
                // 计算距离
                var dist = Utils.distance(human.x, human.y, chest.x, chest.y);
                if (dist > CHEST_CONFIG.interactRange) continue;
                
                // 检查是否静止（速度接近0）
                var isStationary = Math.abs(human.velocityX) < 0.1;
                if (!isStationary) continue;
                
                // 满足条件，开始/继续搜索
                chest.isBeingSearched = true;
                chest.searcher = human;
                break;  // 只允许一个人搜索（先到先得）
            }
            
            // 更新搜索进度
            if (chest.isBeingSearched) {
                chest.searchProgress += dt / CHEST_CONFIG.searchDuration;
                
                // 搜索完成，产出金币
                if (chest.searchProgress >= 1) {
                    spawnCoinFromChest(chest);
                    chest.spawnCount++;
                    chest.searchProgress = 0;  // 重置进度
                    
                    // 检查是否耗尽
                    if (chest.spawnCount >= chest.maxSpawns) {
                        chest.isEmpty = true;
                        console.log('[Loot] 宝箱已空:', chest.id);
                    }
                }
            } else {
                // 没人搜索，进度归零
                if (chest.searchProgress > 0) {
                    chest.searchProgress = 0;
                }
            }
        });
    }

    /**
     * 从宝箱产出金币
     */
    function spawnCoinFromChest(chest) {
        // 金币从宝箱位置向上弹出
        var coinX = chest.x + (Math.random() - 0.5) * 0.5;  // 轻微随机X偏移
        var coinY = chest.y + chest.height;  // 从宝箱顶部产出
        
        self.createCoin(coinX, coinY, true);  // true = 弹跳动画
        
        // 播放金币生成音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('coinSpawn');
        }
        
        console.log('[Loot] 宝箱产出金币:', chest.spawnCount + 1, '/', chest.maxSpawns);
    }

    /**
     * 检查玩家拾取
     */
    function checkPickup() {
        var player = Entities.playerEntity;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) return;
        
        // 也检查 AI 队友拾取
        var humans = Entities.getAliveHumans();
        
        // 遍历所有金币
        for (var i = self.items.length - 1; i >= 0; i--) {
            var coin = self.items[i];
            
            // 只有可拾取状态的金币才能被拾取
            if (!coin.canPickup) continue;
            
            // 飞行中或反弹中不可拾取
            if (coin.state === 'flying' || coin.state === 'bouncing') continue;
            
            // 吸收完成，执行拾取
            if (coin.state === 'collected') {
                // 拾取金币
                self.playerCoins++;
                
                // 创建拾取粒子特效
                createCoinPickupEffect(coin.x, coin.y);
                
                // 播放金币音效
                if (typeof Audio !== 'undefined' && Audio.play) {
                    Audio.play('coin');
                }
                
                // 移除金币
                self.items.splice(i, 1);
                console.log('[Loot] 金币拾取! 总金币:', self.playerCoins);
                continue;
            }
            
            // 正在吸收中，跳过检测
            if (coin.state === 'absorbing') continue;
            
            // 检查是否有人类在拾取范围内（触发吸收动画）
            for (var j = 0; j < humans.length; j++) {
                var human = humans[j];
                var dist = Utils.distance(human.x, human.y, coin.x, coin.y);
                
                if (dist <= coin.pickupRange) {
                    // 开始吸收动画
                    coin.state = 'absorbing';
                    coin.absorbTarget = human;
                    coin.absorbTimer = 0;
                    coin.absorbStartX = coin.x;
                    coin.absorbStartY = coin.y;
                    break;
                }
            }
        }
    }
    
    /**
     * 创建金币拾取粒子特效
     */
    function createCoinPickupEffect(x, y) {
        var particleCount = CONFIG.Loot.coin.pickupParticles;
        
        // 创建金色粒子
        for (var i = 0; i < particleCount; i++) {
            var angle = (Math.PI * 2 / particleCount) * i + Math.random() * 0.5;
            var speed = 2 + Math.random() * 2;
            
            var particle = {
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0.4,
                maxLife: 0.4,
                size: 4 + Math.random() * 4,
                color: '#ffd700'
            };
            
            coinParticles.push(particle);
        }
    }
    
    // 金币粒子数组
    var coinParticles = [];
    
    /**
     * 更新金币粒子
     */
    function updateCoinParticles(dt) {
        for (var i = coinParticles.length - 1; i >= 0; i--) {
            var p = coinParticles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 5 * dt;  // 轻微重力
            p.life -= dt;
            
            if (p.life <= 0) {
                coinParticles.splice(i, 1);
            }
        }
    }
    
    /**
     * 渲染金币粒子
     */
    function renderCoinParticles(ctx) {
        var ppm = CONFIG.Game.pixelsPerMeter || 32;
        
        coinParticles.forEach(function(p) {
            var screen = Camera.worldToScreen(p.x, p.y);
            var alpha = p.life / p.maxLife;
            
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.shadowColor = '#ffee00';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, p.size * alpha, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    // ========================================
    // 渲染
    // ========================================

    /**
     * 渲染所有掉落物和宝箱
     * @param {CanvasRenderingContext2D} ctx
     */
    self.render = function(ctx) {
        var ppm = CONFIG.Game.pixelsPerMeter || 32;
        
        // 渲染宝箱
        self.chests.forEach(function(chest) {
            renderChest(ctx, chest, ppm);
        });
        
        // 渲染钥匙
        self.keys.forEach(function(key) {
            renderKey(ctx, key, ppm);
        });
        
        // Level 2: 渲染信号发射器和紧急撤离器
        if (CONFIG.Levels.currentLevel === 2) {
            self.signalTransmitters.forEach(function(transmitter) {
                renderSignalTransmitter(ctx, transmitter, ppm);
            });
            renderEmergencyEvacuator(ctx, ppm);
        }
        
        // 渲染金币
        self.items.forEach(function(coin) {
            if (coin.type === 'coin') {
                renderCoin(ctx, coin, ppm);
            }
        });
        
        // 渲染金币粒子特效
        renderCoinParticles(ctx);
    };

    /**
     * 渲染宝箱
     */
    function renderChest(ctx, chest, ppm) {
        var screen = Camera.worldToScreen(chest.x, chest.y + chest.height);
        var w = chest.width * ppm;
        var h = chest.height * ppm;
        
        ctx.save();
        
        // 空箱子使用灰色调
        var bodyColor = chest.isEmpty ? '#555555' : chest.colors.body;
        var trimColor = chest.isEmpty ? '#777777' : chest.colors.trim;
        
        // 发光效果（非空且有人搜索时）
        if (!chest.isEmpty && chest.isBeingSearched) {
            ctx.shadowColor = '#ffff00';
            ctx.shadowBlur = 15 + Math.sin(chest.animTimer * 5) * 5;
        } else if (!chest.isEmpty) {
            ctx.shadowColor = chest.colors.glow;
            ctx.shadowBlur = 8 + Math.sin(chest.animTimer * 3) * 3;
        }
        
        // 宝箱主体
        ctx.fillStyle = bodyColor;
        ctx.fillRect(screen.x - w/2, screen.y, w, h);
        
        // 装饰边框
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(screen.x - w/2, screen.y, w, h);
        
        // 中间锁扣
        ctx.fillStyle = trimColor;
        ctx.fillRect(screen.x - 5, screen.y + h * 0.3, 10, h * 0.4);
        
        // 空箱子显示"空"标记
        if (chest.isEmpty) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(screen.x - w/2, screen.y, w, h);
            
            // 空字样
            ctx.fillStyle = '#888888';
            ctx.font = 'bold 14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('空', screen.x, screen.y + h/2 + 5);
        }
        
        ctx.restore();
        
        // 渲染搜索进度条（环形）
        // 注意：玩家的搜索状态显示在屏幕上方，这里只显示AI队友的
        if (!chest.isEmpty && chest.isBeingSearched && chest.searchProgress > 0) {
            var player = Entities.playerEntity;
            var isPlayerSearching = chest.searcher && player && chest.searcher.id === player.id;
            
            // 只有AI在搜索时才显示宝箱上的进度条
            if (!isPlayerSearching) {
                renderSearchProgress(ctx, screen.x, screen.y - 10, chest.searchProgress);
            }
        }
    }

    /**
     * 渲染搜索进度条（环形）
     */
    function renderSearchProgress(ctx, x, y, progress) {
        var radius = 15;
        var lineWidth = 4;
        
        ctx.save();
        
        // 背景圆环
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
        
        // 进度圆环
        ctx.strokeStyle = '#ffdd00';
        ctx.shadowColor = '#ffdd00';
        ctx.shadowBlur = 10;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        // 从顶部开始（-90度），顺时针
        var startAngle = -Math.PI / 2;
        var endAngle = startAngle + (Math.PI * 2 * progress);
        ctx.arc(x, y, radius, startAngle, endAngle);
        ctx.stroke();
        
        // 中心显示剩余时间
        var remainTime = ((1 - progress) * CHEST_CONFIG.searchDuration).toFixed(1);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowBlur = 0;
        ctx.fillText(remainTime, x, y);
        
        ctx.restore();
    }

    /**
     * 渲染金币（像素风格）
     */
    function renderCoin(ctx, coin, ppm) {
        var screen = Camera.worldToScreen(coin.x, coin.y);
        var size = coin.size;
        
        // 旋转效果（模拟3D旋转的宽度变化）
        var rotation = Math.sin(coin.animTimer) * 0.5 + 0.5;  // 0.5 到 1
        var displayWidth = size * rotation;
        
        ctx.save();
        
        // 落地后不可拾取时的闪烁效果
        if (coin.state === 'landed' && !coin.canPickup) {
            var flashSpeed = CONFIG.Loot.coin.landingFlashSpeed;
            var flash = Math.sin(coin.animTimer * flashSpeed) * 0.5 + 0.5;
            ctx.globalAlpha = 0.5 + flash * 0.5;  // 0.5 到 1 闪烁
        }
        
        // 吸收动画时缩小
        if (coin.state === 'absorbing') {
            var absorbProgress = coin.absorbTimer / CONFIG.Loot.coin.absorbDuration;
            var scale = 1 - absorbProgress * 0.5;  // 逐渐缩小到 50%
            size *= scale;
            displayWidth *= scale;
        }
        
        // 发光效果
        ctx.shadowColor = coin.glowColor;
        ctx.shadowBlur = 8;
        
        // 像素风格金币
        ctx.fillStyle = coin.color;
        
        // 简化的金币图案（中心圆形）
        ctx.beginPath();
        ctx.ellipse(screen.x, screen.y, displayWidth / 2, size / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 高光
        ctx.fillStyle = '#ffff88';
        ctx.beginPath();
        ctx.ellipse(screen.x - displayWidth * 0.15, screen.y - size * 0.15, 
                    displayWidth * 0.15, size * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#cc9900';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(screen.x, screen.y, displayWidth / 2, size / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.restore();
    }

    // ========================================
    // 公共接口
    // ========================================

    /**
     * 获取玩家金币数量
     */
    self.getCoins = function() {
        return self.playerCoins;
    };

    /**
     * 消耗金币
     * @param {number} amount - 消耗数量
     * @returns {boolean} 是否成功消耗
     */
    self.spendCoins = function(amount) {
        if (self.playerCoins >= amount) {
            self.playerCoins -= amount;
            return true;
        }
        return false;
    };

    /**
     * 添加金币
     * @param {number} amount - 添加数量
     */
    self.addCoins = function(amount) {
        self.playerCoins += amount;
    };
    
    /**
     * 消耗金币（spendCoins的别名，用于金币门解锁）
     * @param {number} amount - 消耗数量
     * @returns {boolean} 是否成功消耗
     */
    self.consumeCoin = function(amount) {
        return self.spendCoins(amount);
    };

    console.log('[Loot] 掉落物系统加载完成');
    return self;
})();
