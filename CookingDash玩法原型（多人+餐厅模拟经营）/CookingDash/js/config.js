/**
 * CookingDash 游戏配置文件
 * 所有游戏数值、设定、资源路径统一在此配置
 * 禁止在逻辑代码中硬编码数字
 */

var CONFIG = {
    // ==================== 游戏模式设置 ====================
    GameMode: {
        current: '1v1',       // 当前模式: '1v1', '2v2', 'coop'
        level: 1,             // 当前关卡（仅合作模式使用）
        modes: ['1v1', '2v2', 'coop'],
        coopMode: 1           // 合作模式的子模式: 1=模式1, 2=模式2
    },
    
    // ==================== 合作模式列表 ====================
    CoopModes: [
        // 模式1：标准模式（原有逻辑）
        {
            id: 1,
            name: '模式1',
            desc: '标准对战模式'
        },
        // 模式2：节奏模式（新节奏系统）
        {
            id: 2,
            name: '模式2',
            desc: '节奏对战模式',
            // 节奏系统配置
            rhythmSystem: {
                enabled: true,
                randomFactor: 0.2,  // ±20% 随机
                // 阶段配置
                phases: {
                    // 阶段1：悠闲期 - 只有部分餐桌活跃，顾客更有耐心
                    phase1: {
                        name: '悠闲时光',
                        icon: '☕',
                        hint: '轻松准备，熟悉节奏',
                        customerCount: 10,       // 减少顾客数
                        avgInterval: 8,          // 8秒/顾客，更悠闲
                        timeLimit: null,         // 无时间限制
                        activeTables: 4,         // A区2个 + B区2个
                        patienceMultiplier: 1.5  // 顾客耐心1.5倍
                    },
                    // 饭点1：高峰期 - 全部餐桌运作，顾客较急
                    rushHour1: {
                        name: '午餐高峰',
                        icon: '🔥',
                        hint: '快速服务，争分夺秒！',
                        customerCount: 20,
                        avgInterval: 2,          // 2秒/餐桌
                        timeLimit: 60,           // 60秒限时
                        activeTables: 6,         // 全部6个餐桌
                        patienceMultiplier: 1.0  // 正常耐心
                    },
                    // 阶段2：悠闲期
                    phase2: {
                        name: '下午茶',
                        icon: '🍰',
                        hint: '稍作休整，准备晚高峰',
                        customerCount: 6,
                        avgInterval: 10,         // 10秒/顾客
                        timeLimit: null,
                        activeTables: 4,         // A区2个 + B区2个
                        patienceMultiplier: 1.5  // 顾客耐心1.5倍
                    },
                    // 饭点2：晚餐高峰
                    rushHour2: {
                        name: '晚餐高峰',
                        icon: '🌙',
                        hint: '最后冲刺！',
                        customerCount: 20,
                        avgInterval: 2,
                        timeLimit: 40,
                        activeTables: 6,
                        patienceMultiplier: 0.8  // 顾客更急躁
                    }
                }
            }
        }
    ],

    // ==================== 屏幕与画布设置 ====================
    Screen: {
        width: 720,           // 逻辑宽度
        height: 1280,         // 逻辑高度（9:16竖屏）
        splitRatio: 0.5       // 上下分屏比例（各占50%）
    },

    // ==================== 游戏时间设置 ====================
    Game: {
        duration: 120,        // 单局时长（秒）
        countdownStart: 3,    // 开局倒计时
        sprintPhaseStart: 30  // 冲刺阶段（最后X秒）
    },

    // ==================== 2v2模式专用配置 ====================
    Mode2v2: {
        // 餐车布局（充满半区）
        cartScale: 1.0,           // 不缩放，直接使用原尺寸
        cartWidth: 350,           // 单个餐车宽度（接近半屏）
        cartHeight: 540,          // 单个餐车高度（接近半区高度）
        
        // 共享订单区域
        sharedOrderHeight: 60,    // 共享订单区域高度
        
        // 顶部留空（给计时器和分数）
        topPadding: 50,
        // 底部留空（给队伍分数）
        bottomPadding: 60,
        
        // 2v2专用地图设置（3x5简化版，1列通道）
        map: {
            gridSize: { cols: 3, rows: 5 },
            cellSize: 100,            // 每个格子像素大小
            offsetX: 25,              // 地图X偏移（居中）
            offsetY: 10,              // 地图Y偏移
            
            // 可行走的通道格子（只有中间1列）
            walkableCells: [
                [2, 1], [2, 2], [2, 3], [2, 4], [2, 5]
            ],
            
            // 玩家出生点
            spawnPoint: [2, 3],
            
            // 允许对角线交互（所有边缘设施都允许）
            diagonalInteractCells: [
                [1, 1], [1, 5], [3, 1], [3, 5]
            ]
        },
        
        // 2v2专用设施配置（3x5布局）
        stations: {
            Trash: { position: [1, 1], type: 'trash' },
            Grill: { 
                position: [1, 2], type: 'grill',
                slotCount: 1,
                recipes: {
                    RawMeat: { outputItem: 'CookedMeat', processTime: 4, burnDelay: 12, burntItem: 'BurntMeat' },
                    PotatoStrips: { outputItem: 'Fries', processTime: 2, burnDelay: 12, burntItem: 'BurntFries' }
                }
            },
            ChoppingBoard: {
                position: [1, 4], type: 'choppingBoard',
                slotCount: 1,
                recipes: {
                    RawCelery: { outputItem: 'ChoppedCelery', processTime: 4 },
                    RawPotato: { outputItem: 'PotatoStrips', processTime: 2 }
                }
            },
            MeatSource: { position: [1, 5], type: 'source', outputItem: 'RawMeat' },
            CelerySource: { position: [3, 5], type: 'source', outputItem: 'RawCelery' },
            Table1: { position: [3, 1], type: 'table', tableIndex: 0 },
            Table2: { position: [3, 2], type: 'table', tableIndex: 1 },
            Table3: { position: [3, 4], type: 'table', tableIndex: 2 }
        },
        
        // 共享订单配置
        sharedOrder: {
            duration: 25,             // 共享订单持续时间（秒）
            appearTime: 30,           // 最后X秒出现
            bonusRate: 0.9,           // 双方完成加成比例（90%）
            possibleItems: ['CookedMeat', 'ChoppedCelery']
        },
        
        // 冲刺阶段配置
        sprintPhase: {
            tipMultiplier: 1.5,       // 小费倍率
            startTime: 30             // 最后30秒开始
        },
        
        // 队伍配置
        teams: {
            player: { name: '我方', color: '#3498DB' },
            enemy: { name: '敌方', color: '#E74C3C' }
        }
    },

    // ==================== 合作模式配置 ====================
    ModeCoop: {
        // 地图设置（7列 × 5行）
        map: {
            gridSize: { cols: 7, rows: 5 },
            cellSize: 100,            // 每个格子像素大小
            offsetX: 10,              // 地图X偏移
            offsetY: 20,              // 地图Y偏移
            
            // 可行走的格子（橙色区域）
            walkableCells: [
                // 行2 (y=2)
                [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
                // 行3 (y=3) - 中间有预制菜和垃圾桶
                [2, 3], [6, 3],
                // 行4 (y=4)
                [2, 4], [3, 4], [4, 4], [5, 4], [6, 4]
            ],
            
            // 玩家出生点
            spawnPointA: [6, 3],   // 玩家A出生点（第六列第三行）
            spawnPointB: [2, 3]    // 玩家B出生点（第二列第三行）
        },
        
        // 设施配置
        stations: {
            // 顾客区域A（绿色，位置对调后在右侧，但zone仍为A）
            TableA1: { position: [5, 1], type: 'table', tableIndex: 0, zone: 'A' },
            TableA2: { position: [6, 1], type: 'table', tableIndex: 1, zone: 'A' },
            TableA3: { position: [7, 1], type: 'table', tableIndex: 2, zone: 'A' },
            
            // 共享订单区域（黑色，中央）
            SharedOrder: { position: [4, 1], type: 'sharedOrder' },
            
            // 顾客区域B（蓝色，位置对调后在左侧，但zone仍为B）
            TableB1: { position: [1, 1], type: 'table', tableIndex: 0, zone: 'B' },
            TableB2: { position: [2, 1], type: 'table', tableIndex: 1, zone: 'B' },
            TableB3: { position: [3, 1], type: 'table', tableIndex: 2, zone: 'B' },
            
            // 加工区A（位置对调后在右侧，但zone仍为A）
            GrillA: {
                position: [7, 2], type: 'grill', zone: 'A',
                slotCount: 1,
                // 支持多种输入
                recipes: {
                    RawMeat: { outputItem: 'CookedMeat', processTime: 4, burnDelay: 12, burntItem: 'BurntMeat' },
                    PotatoStrips: { outputItem: 'Fries', processTime: 2, burnDelay: 12, burntItem: 'BurntFries' }
                }
            },
            ChoppingBoardA: {
                position: [7, 3], type: 'choppingBoard', zone: 'A',
                slotCount: 1,
                // 支持多种输入
                recipes: {
                    RawCelery: { outputItem: 'ChoppedCelery', processTime: 4 },
                    RawPotato: { outputItem: 'PotatoStrips', processTime: 2 }
                }
            },
            
            // 加工区B（位置对调后在左侧，但zone仍为B）
            GrillB: {
                position: [1, 2], type: 'grill', zone: 'B',
                slotCount: 1,
                recipes: {
                    RawMeat: { outputItem: 'CookedMeat', processTime: 4, burnDelay: 12, burntItem: 'BurntMeat' },
                    PotatoStrips: { outputItem: 'Fries', processTime: 2, burnDelay: 12, burntItem: 'BurntFries' }
                }
            },
            ChoppingBoardB: {
                position: [1, 3], type: 'choppingBoard', zone: 'B',
                slotCount: 1,
                recipes: {
                    RawCelery: { outputItem: 'ChoppedCelery', processTime: 4 },
                    RawPotato: { outputItem: 'PotatoStrips', processTime: 2 }
                }
            },
            
            // 预制菜区（紫色，共享）
            PrepAreaA: { position: [3, 3], type: 'prepArea', capacity: 4 },
            PrepAreaB: { position: [5, 3], type: 'prepArea', capacity: 4 },
            
            // 垃圾桶（白色，中央）
            Trash: { position: [4, 3], type: 'trash' },
            
            // 原料区（底部）
            MeatSource: { position: [2, 5], type: 'source', outputItem: 'RawMeat' },
            CelerySource: { position: [3, 5], type: 'source', outputItem: 'RawCelery' },
            PotatoSource: { position: [4, 5], type: 'source', outputItem: 'RawPotato' },
            
            // 咖啡机（特殊设施：自动生产咖啡）
            CoffeeMachine: { 
                position: [5, 5], 
                type: 'coffeeMachine',
                capacity: 2,          // 最大容量2杯
                productionTime: 5,    // 生产一杯需要5秒
                outputItem: 'Coffee'
            }
        },
        
        // 共享订单配置
        sharedOrder: {
            checkInterval: 30,        // 每30秒检测一次
            triggerChance: 0.75,      // 75%概率触发
            duration: 25,             // 订单持续时间（秒）
            possibleItems: ['CookedMeat', 'ChoppedCelery', 'Fries', 'Coffee']
        },
        
        // 自动上菜配置
        autoServe: {
            flySpeed: 500,            // 菜品飞行速度（像素/秒）
            flyDuration: 0.5          // 飞行时间（秒）
        },
        
        // 队伍配置
        teams: {
            player: { name: '我方', color: '#3498DB' },
            enemy: { name: '敌方', color: '#E74C3C' }
        },
        
        // 区域颜色（已对调：A蓝色，B绿色）
        zoneColors: {
            A: '#2196F3',             // 蓝色（玩家A负责）
            B: '#4CAF50',             // 绿色（玩家B负责）
            shared: '#1a1a2e',        // 共享订单区域（黑色）
            prep: '#9C27B0',          // 预制菜区（紫色）
            trash: '#FFFFFF',         // 垃圾桶（白色）
            walkable: '#FF9800',      // 可行走（橙色）
            function: '#FFEB3B'       // 功能区（黄色）
        },
        
        // 2.5D俯视角配置
        isometric: {
            enabled: true,            // 启用2.5D视角
            tileWidth: 95,            // 瓷砖宽度
            tileHeight: 95,           // 瓷砖高度（增大以填满半屏）
            originX: 360,             // 原点X（画布中心）
            originY: 55,              // 原点Y（向上移动，给平台底部留空间）
            heightScale: 0.8          // 高度缩放因子
        },
        
        // 视觉效果配置
        visualEffects: {
            grillSmoke: true,         // 烤架烟雾
            chopSplash: true,         // 切菜飞溅
            heatGlow: true,           // 热力光晕
            walkBounce: true,         // 行走弹跳
            breathAnim: true,         // 呼吸动画
            floorReflection: true,    // 地板反光
            flyingTrail: true,        // 飞行拖尾
            coinBounce: true,         // 金币弹跳
            freezeParticles: true,    // 冰冻粒子
            fireWarning: true         // 火焰警告
        },
        
        // 允许对角线交互的角落格子（只有设施在这些位置时才允许对角交互）
        diagonalInteractCells: [
            [1, 1],   // 左上角
            [1, 5],   // 左下角
            [7, 1],   // 右上角
            [7, 5]    // 右下角
        ]
    },

    // ==================== 地图设置（5x5网格） ====================
    Map: {
        gridSize: 5,
        cellSize: 120,        // 每个格子的像素大小
        offsetX: 60,          // 地图X偏移（居中）
        offsetY: 40,          // 地图Y偏移

        // 可行走的通道格子（橙色区域）
        walkableCells: [
            [2, 2], [2, 3], [2, 4],
            [3, 2], [3, 3], [3, 4],
            [4, 2], [4, 3], [4, 4]
        ],

        // 玩家出生点
        spawnPoint: [3, 3],

        // 允许对角线交互的角落格子
        diagonalInteractCells: [
            [1, 1], [1, 5], [5, 1], [5, 5]
        ]
    },

    // ==================== 设施配置 ====================
    Stations: {
        // 垃圾桶
        Trash: {
            position: [1, 2],
            type: 'trash'
        },
        // 烤架（支持多种输入）
        Grill: {
            position: [1, 3],
            type: 'grill',
            slotCount: 1,
            recipes: {
                RawMeat: { outputItem: 'CookedMeat', processTime: 4, burnDelay: 12, burntItem: 'BurntMeat' },
                PotatoStrips: { outputItem: 'Fries', processTime: 2, burnDelay: 12, burntItem: 'BurntFries' }
            }
        },
        // 切菜板（支持多种输入）
        ChoppingBoard: {
            position: [1, 4],
            type: 'choppingBoard',
            slotCount: 1,
            recipes: {
                RawCelery: { outputItem: 'ChoppedCelery', processTime: 4 },
                RawPotato: { outputItem: 'PotatoStrips', processTime: 2 }
            }
        },
        // 肉排原料台
        MeatSource: {
            position: [3, 5],
            type: 'source',
            outputItem: 'RawMeat'
        },
        // 芹菜原料台
        CelerySource: {
            position: [4, 5],
            type: 'source',
            outputItem: 'RawCelery'
        },
        // 餐桌（3个座位）
        Table1: {
            position: [5, 2],
            type: 'table',
            tableIndex: 0
        },
        Table2: {
            position: [5, 3],
            type: 'table',
            tableIndex: 1
        },
        Table3: {
            position: [5, 4],
            type: 'table',
            tableIndex: 2
        }
    },

    // ==================== 物品配置 ====================
    Items: {
        RawMeat: {
            id: 'RawMeat',
            name: '生肉',
            label: '生肉',
            emoji: '🥩',          // 生肉片emoji
            type: 'raw',
            color: '#E53935',     // 鲜红色
            bgColor: '#EF5350'    // 鲜明红色背景
        },
        CookedMeat: {
            id: 'CookedMeat',
            name: '烤肉',
            label: '熟肉',
            emoji: '🍖',          // 烤肉emoji
            type: 'product',
            color: '#6D4C41',     // 深棕色
            bgColor: '#8D6E63'    // 焦糖棕色
        },
        BurntMeat: {
            id: 'BurntMeat',
            name: '烧焦的肉',
            label: '焦肉',
            emoji: '💀',          // 烧焦emoji
            type: 'waste',
            color: '#212121',     // 深黑色
            bgColor: '#424242'    // 炭黑色
        },
        RawCelery: {
            id: 'RawCelery',
            name: '生芹菜',
            label: '生菜',
            emoji: '🥬',          // 蔬菜emoji
            type: 'raw',
            color: '#66BB6A',     // 鲜绿色
            bgColor: '#81C784'    // 明亮浅绿
        },
        ChoppedCelery: {
            id: 'ChoppedCelery',
            name: '切芹菜',
            label: '切菜',
            emoji: '🥗',          // 沙拉emoji
            type: 'product',
            color: '#2E7D32',     // 深绿色
            bgColor: '#43A047'    // 饱和绿色
        },
        // 新增：土豆系列
        RawPotato: {
            id: 'RawPotato',
            name: '生土豆',
            label: '土豆',
            emoji: '🥔',          // 土豆emoji
            type: 'raw',
            color: '#A1887F',     // 土豆棕色
            bgColor: '#BCAAA4'    // 土豆皮色
        },
        PotatoStrips: {
            id: 'PotatoStrips',
            name: '生土豆条',
            label: '薯条',
            emoji: '🍟',          // 薯条emoji（生的也用这个，区分靠颜色）
            type: 'intermediate', // 中间产物，不是成品
            color: '#FFB74D',     // 淡橙黄色
            bgColor: '#FFCC80'    // 生薯条淡黄
        },
        Fries: {
            id: 'Fries',
            name: '薯条',
            label: '薯条',
            emoji: '🍟',          // 薯条emoji
            type: 'product',
            color: '#F57C00',     // 橙黄色
            bgColor: '#FFB300'    // 金黄色（炸好的）
        },
        BurntFries: {
            id: 'BurntFries',
            name: '烧焦的薯条',
            label: '焦薯',
            emoji: '💀',          // 烧焦emoji
            type: 'waste',
            color: '#212121',
            bgColor: '#424242'
        },
        // 新增：咖啡
        Coffee: {
            id: 'Coffee',
            name: '咖啡',
            label: '咖啡',
            emoji: '☕',          // 咖啡emoji
            type: 'product',
            color: '#4E342E',     // 深咖啡色
            bgColor: '#6D4C41'    // 浓郁咖啡棕
        }
    },

    // ==================== 玩家配置 ====================
    Player: {
        maxSlots: 2,              // 最大手持物品数
        moveSpeed: 4,             // 移动速度（格/秒）
        size: 80                  // 玩家显示大小
    },

    // ==================== 顾客/订单配置 ====================
    Customer: {
        patienceTime: 30,         // 耐心总时长（秒）
        eatTime: 1.5,             // 用餐时长（秒）
        respawnDelay: 3.5,        // 空座后基础刷新延迟（秒）
        
        // 顾客到来错开配置（避免同时到来）
        stagger: {
            initialDelays: [1, 4, 7],    // 开局三个桌子的初始延迟（秒）
            perSeatOffset: 1.5,          // 每个座位额外错开时间（秒）
            randomRange: 1               // 随机偏移范围（秒）
        },

        // 耐心条颜色分段（按经过时间）
        patienceColors: {
            green: { start: 0, end: 4, color: '#4CAF50' },
            yellow: { start: 4, end: 7, color: '#FFC107' },
            red: { start: 7, end: 10, color: '#F44336' }
        },

        // 小费配置（按交付时耐心颜色）
        tips: {
            green: 3,
            yellow: 2,
            red: 0
        }
    },

    // ==================== 订单配置 ====================
    Orders: {
        OrderMeat: {
            id: 'OrderMeat',
            name: '烤肉',
            requiredItem: 'CookedMeat',
            basePrice: 7,
            probability: 0.25     // 等概率（4种菜品）
        },
        OrderCelery: {
            id: 'OrderCelery',
            name: '切芹菜',
            requiredItem: 'ChoppedCelery',
            basePrice: 8,
            probability: 0.25     // 等概率
        },
        OrderFries: {
            id: 'OrderFries',
            name: '薯条',
            requiredItem: 'Fries',
            basePrice: 20,
            probability: 0.25     // 等概率
        },
        OrderCoffee: {
            id: 'OrderCoffee',
            name: '咖啡',
            requiredItem: 'Coffee',
            basePrice: 5,
            probability: 0.25     // 等概率
        }
    },

    // ==================== 道具配置 ====================
    Powerups: {
        Freeze: {
            id: 'freeze',
            name: '冰冻',
            duration: 2,          // 效果持续时间（秒）
            cooldown: 20,         // 冷却时间（秒）
            initialReady: true,   // 开局可用
            icon: '❄️'
        },
        Chili: {
            id: 'chili',
            name: '辣椒喷雾',
            duration: 3,          // 效果持续时间（秒）
            cooldown: 12,         // 冷却时间（秒）
            initialReady: true,   // 开局可用
            icon: '🌶️'
        }
    },

    // ==================== UI配置 ====================
    UI: {
        // 颜色主题（橙红色系暖色调厨房主题）
        colors: {
            // 主色调
            primary: '#E74C3C',       // 主色调（烤番茄红）
            secondary: '#F39C12',     // 次色调（香橙黄）
            accent: '#FFD700',        // 强调色（金色）
            
            // 背景色系
            background: '#2C1810',    // 深色底（深可可棕）
            backgroundMid: '#4A2A18', // 中间色（深咖啡）
            backgroundLight: '#6B4025', // 浅背景（焦糖棕）
            backgroundWarm: '#8B4513', // 暖底色（焦糖棕）
            
            // 面板/容器
            panelBg: 'rgba(44, 24, 16, 0.9)',    // 面板背景（半透明深棕）
            panelBorder: '#FFD700',              // 面板边框（金色）
            overlayBg: 'rgba(30, 15, 10, 0.8)',  // 遮罩背景
            
            // 文字色
            text: '#2D1810',          // 深色文字
            textLight: '#FFFFFF',     // 浅色文字
            textGold: '#FFD700',      // 金色文字
            textCream: '#FFF8DC',     // 奶油米色文字
            textWarm: '#E8C39E',      // 暖米色文字
            textHint: '#C9A66B',      // 提示文字（暖金棕）
            
            // 状态色
            success: '#00B894',       // 成功色（翠绿）
            warning: '#F39C12',       // 警告色（香橙）
            danger: '#E74C3C',        // 危险色（番茄红）
            
            // 地面格子
            floorLight: '#DEB887',    // 亮格（原木色）
            floorDark: '#D2A679',     // 暗格（深原木）
            floorEnemyLight: '#D2B48C', // 敌方亮格（卡其色）
            floorEnemyDark: '#C4A574',  // 敌方暗格（深卡其）
            
            // 按钮色
            buttonPrimary: '#E74C3C',    // 主按钮（番茄红）
            buttonPrimaryHover: '#C0392B',
            buttonSecondary: '#F39C12',  // 次按钮（香橙黄）
            buttonSecondaryHover: '#D68910',
            buttonTertiary: '#D35400',   // 第三按钮（南瓜橙）
            buttonTertiaryHover: '#BA4A00',
            buttonWarm: '#6B4025',       // 暖色按钮（暖棕）
            
            // 装饰色
            decorOrange: '#FF8C00',    // 装饰橙
            decorGlow: '#FFD700',      // 光晕金
            
            // 分隔线
            dividerDark: '#1A0D08',    // 分隔线深色
            dividerMid: '#3D2317',     // 分隔线中色
            
            // 功能区域（保留原有）
            walkable: '#FF9800',      // 可行走区域（橙色）
            station: '#8B4513'        // 设施颜色（焦糖棕）
        },

        // 字体
        fonts: {
            primary: '"Microsoft YaHei", "Noto Sans SC", Arial, sans-serif',
            score: '"Microsoft YaHei", Arial, sans-serif'
        },

        // 动画
        animation: {
            toastDuration: 1000,      // Toast显示时长
            fadeSpeed: 0.1            // 淡入淡出速度
        }
    },

    // ==================== 资源路径配置 ====================
    Assets: {
        images: {
            player: 'assets/images/player.png',
            opponent: 'assets/images/opponent.png',
            grill: 'assets/images/grill.png',
            choppingBoard: 'assets/images/chopping_board.png',
            trash: 'assets/images/trash.png',
            table: 'assets/images/table.png',
            meatSource: 'assets/images/meat_source.png',
            celerySource: 'assets/images/celery_source.png'
        },
        audio: {
            bgm: 'assets/audio/bgm.mp3',
            cook: 'assets/audio/cook.mp3',
            serve: 'assets/audio/serve.mp3',
            coin: 'assets/audio/coin.mp3',
            freeze: 'assets/audio/freeze.mp3',
            chili: 'assets/audio/chili.mp3'
        }
    },

    // ==================== 关卡设置（合作模式专用） ====================
    LevelSettings: {
        // 订单类型开关（决定该局会出现哪些订单）
        orders: {
            meat: true,      // 烤肉订单 → 关闭则移除 MeatSource
            celery: true,    // 蔬菜订单 → 关闭则移除 CelerySource
            fries: false,    // 薯条订单 → 关闭则移除 PotatoSource（默认关闭）
            coffee: false    // 咖啡订单 → 关闭则移除 CoffeeMachine（默认关闭）
        },
        
        // 难度预设
        presets: {
            'standard': { 
                name: '🍽️ 标准厨房', 
                desc: '全部菜品', 
                orders: { meat: true, celery: true, fries: true, coffee: true } 
            },
            'beginner': { 
                name: '📖 新手练习', 
                desc: '仅基础菜品', 
                orders: { meat: true, celery: true, fries: false, coffee: false } 
            },
            'vegetarian': { 
                name: '🥬 素食餐厅', 
                desc: '无肉类', 
                orders: { meat: false, celery: true, fries: true, coffee: true } 
            },
            'fastfood': { 
                name: '🍟 快餐店', 
                desc: '肉+薯条', 
                orders: { meat: true, celery: false, fries: true, coffee: false } 
            },
            'cafe': { 
                name: '☕ 咖啡厅', 
                desc: '轻食+咖啡', 
                orders: { meat: false, celery: true, fries: false, coffee: true } 
            }
        },
        
        // 订单类型与原料台的映射关系
        orderToSource: {
            meat: 'MeatSource',
            celery: 'CelerySource',
            fries: 'PotatoSource',
            coffee: 'CoffeeMachine'
        },
        
        // 订单类型与订单ID的映射
        orderToOrderId: {
            meat: 'OrderMeat',
            celery: 'OrderCelery',
            fries: 'OrderFries',
            coffee: 'OrderCoffee'
        }
    },

    // ==================== 调试配置 ====================
    Debug: {
        enabled: false,           // 是否开启调试模式
        showGrid: true,          // 显示网格
        showPath: false,          // 显示寻路路径
        showHitbox: false         // 显示碰撞框
    },

    // ==================== 新手教程配置 ====================
    Tutorial: {
        // 教程阶段
        phases: {
            // 阶段1：简化地图 - 烤肉教学
            phase1_grill: {
                name: '烤肉基础',
                description: '学习烤肉的完整流程',
                useSimplifiedMap: true,
                targetItem: 'CookedMeat'
            },
            // 阶段2：完整地图 - 切菜教学
            phase2_chop: {
                name: '切菜技巧',
                description: '学习切菜的完整流程',
                useSimplifiedMap: false,
                targetItem: 'ChoppedCelery'
            },
            // 阶段3：验证任务
            phase3_verify: {
                name: '独立挑战',
                description: '独立完成一份烤肉',
                useSimplifiedMap: false,
                targetItem: 'CookedMeat',
                isVerification: true
            }
        },
        
        // 简化地图配置（4列 x 4行）
        simplifiedMap: {
            gridSize: { cols: 4, rows: 4 },
            cellSize: 100,
            offsetX: 160,
            offsetY: 80,
            
            // 可行走的格子
            walkableCells: [
                [2, 2], [3, 2],  // 第2行
                [2, 3], [3, 3]   // 第3行
            ],
            
            // 玩家出生点
            spawnPoint: [2, 3],
            
            // 设施配置
            stations: {
                TableA1: { position: [3, 1], type: 'table', tableIndex: 0, zone: 'A' },
                GrillA: { position: [4, 2], type: 'grill', zone: 'A',
                    slotCount: 1,
                    recipes: {
                        RawMeat: { outputItem: 'CookedMeat', processTime: 4, burnDelay: 12, burntItem: 'BurntMeat' }
                    }
                },
                MeatSource: { position: [2, 4], type: 'source', outputItem: 'RawMeat' },
                Trash: { position: [4, 3], type: 'trash' }
            }
        },
        
        // 2.5D视角配置（简化地图用）
        simplifiedIsometric: {
            enabled: true,
            tileWidth: 120,
            tileHeight: 120,
            originX: 360,
            originY: 100,
            heightScale: 0.8
        },
        
        // 顾客配置
        customer: {
            patienceMultiplier: 999,  // 耐心值倍率（极大值，相当于无限耐心）
            initialDelay: 0.5         // 教程开始后顾客出现延迟（秒）
        },
        
        // UI配置
        ui: {
            highlightColor: '#FFD700',        // 高亮颜色（金色）
            highlightPulseSpeed: 2,           // 高亮闪烁速度
            tipBgColor: 'rgba(0, 0, 0, 0.85)', // 提示背景色
            tipTextColor: '#FFFFFF',          // 提示文字颜色
            arrowColor: '#FFD700',            // 箭头颜色
            successColor: '#00B894',          // 成功颜色
            nextButtonColor: '#00B894'        // 下一步按钮颜色
        },
        
        // 教学步骤文案
        messages: {
            // 阶段1：烤肉教学
            phase1: {
                intro: '欢迎来到烹饪大作战！\n让我们学习如何制作烤肉🍖',
                step1_move: '👆 点击闪烁的格子，移动角色',
                step2_pickup: '👆 点击原料台，拾取生肉🥩',
                step3_move_grill: '👆 前往烤架',
                step4_place: '👆 点击烤架，放入生肉开始烹饪',
                step5_wait: '⏳ 等待烹饪完成...\n注意：放太久会烧焦哦！',
                step6_pickup_cooked: '👆 烤好了！点击烤架取出烤肉🍖',
                step7_serve: '👆 点击手中的烤肉，送给顾客！',
                complete: '🎉 太棒了！你学会了烤肉！\n点击继续学习切菜'
            },
            // 阶段2：切菜教学
            phase2: {
                intro: '现在来学习切菜🥗\n这是完整的厨房地图',
                step1_move: '👆 前往芹菜原料台',
                step2_pickup: '👆 点击原料台，拾取生芹菜🥬',
                step3_move_board: '👆 前往切菜板',
                step4_place: '👆 点击切菜板，放入芹菜开始切菜',
                step5_wait: '⏳ 切菜中...',
                step6_pickup_chopped: '👆 切好了！取出切菜🥗',
                step7_serve: '👆 点击手中的切菜，送给顾客！',
                complete: '🎉 很棒！现在独立完成一次烤肉吧！'
            },
            // 阶段3：验证任务
            phase3: {
                intro: '挑战时间！\n独立完成一份烤肉订单',
                hint_idle: '顾客点了烤肉🍖\n回忆一下步骤：拾取生肉 → 烤架烹饪 → 点击上菜',
                hint_burnt: '⚠️ 烧焦了！\n请将烧焦的食物扔进垃圾桶🗑️\n然后重新制作一份',
                complete: '🎉 做得好！接下来学习处理意外情况'
            },
            // 阶段4：烧焦处理教学
            phase4: {
                intro: '⚠️ 烧焦处理教学\n有时候食物会烧焦，学习如何处理吧！',
                step1_notice: '😱 糟糕！烤架上的肉烧焦了！\n顾客还在等待...',
                step2_pickup_burnt: '👆 点击烤架，取下烧焦的肉',
                step3_move_trash: '👆 前往垃圾桶🗑️',
                step4_trash: '👆 点击垃圾桶，丢弃烧焦的食物',
                step5_restart: '👆 现在重新拾取生肉，再做一份！',
                step6_cook: '👆 放入烤架烹饪，这次要及时取出哦！',
                step7_serve: '👆 烤好了！上菜给顾客',
                complete: '🎉 学会了处理烧焦食物！\n接下来学习处理手满的情况'
            },
            // 阶段5：卡手处理教学
            phase5: {
                intro: '😅 卡手处理教学\n当双手都拿着东西时，会发生什么？',
                step1_notice: '顾客需要切菜🥗\n切菜板上刚好有做好的切菜，去取吧！',
                step2_try_board: '👆 点击切菜板，尝试取出切菜',
                step3_stuck: '😱 拿不了！双手都是生土豆🥔🥔\n这就是"卡手"！需要先清理空间',
                step4_move_trash: '👆 前往垃圾桶🗑️',
                step5_trash: '👆 点击垃圾桶，丢弃一个不需要的原料',
                step6_move_board: '👆 现在去切菜板取做好的切菜',
                step7_pickup: '👆 点击切菜板，取出切菜🥗',
                step8_serve: '👆 上菜给顾客！',
                complete: '🎉 很棒！学会了灵活处理手满情况\n最后学习使用道具'
            },
            // 阶段6：道具教学
            phase6: {
                intro: '⚔️ 道具使用教学\n在对战中可以使用道具干扰对手！',
                step1_enemy: '👀 注意右侧的敌方区域\n敌方AI正在忙碌地工作',
                step2_freeze_intro: '🧊 冰冻道具\n可以让敌人暂时无法行动2秒！',
                step3_freeze_use: '👆 点击右侧的冰冻按钮🧊',
                step4_freeze_effect: '❄️ 看！敌人被冻住了！',
                step5_chili_intro: '🌶️ 辣椒道具\n可以让敌人看不到顾客的需求和耐心值！',
                step6_chili_use: '👆 点击右侧的辣椒按钮🌶️',
                step7_chili_effect: '🔥 敌人现在看不清顾客要什么了！',
                complete: '🎉 恭喜完成全部教程！'
            },
            // 教程完成总结
            summary: {
                title: '🎓 新手教程完成！',
                content: '你已经掌握了：\n\n✅ 烤肉制作流程\n✅ 切菜制作流程\n✅ 处理烧焦食物\n✅ 处理手满情况\n✅ 使用攻击道具\n\n准备好开始正式游戏了吗？',
                buttonStart: '开始游戏',
                buttonReplay: '重玩教程',
                buttonMenu: '返回菜单'
            }
        },
        
        // 完成奖励分数
        completionBonus: {
            phase1: 50,
            phase2: 100,
            phase3: 200,
            phase4: 150,
            phase5: 150,
            phase6: 200
        }
    }
};

