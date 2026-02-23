/* 游戏全局配置 */
const CONFIG = {
    debug: false,

    Screen: {
        width: 720,
        height: 1280,
        backgroundColor: '#4a4a5a'  // 卡通暖灰色背景
    },
    
    // 背景颜色配置（渐变色）- UI编辑器可修改
    Background: {
        topColor: '#5a5060',      // 顶部颜色
        bottomColor: '#3a3040'    // 底部颜色
    },
    
    // 卡通风格配置（暖色调）
    CartoonStyle: {
        // 主色调（暖色系）
        bgColor1: '#5a5565',        // 背景渐变色1（暖灰紫）
        bgColor2: '#3d3845',        // 背景渐变色2
        panelColor: '#6a6075',      // 面板颜色
        panelBorder: '#8a7a90',     // 面板边框
        trackColor: '#5a5060',      // 轨道颜色（暖色）
        trackBorder: '#7a6a80',     // 轨道边框
        
        // 暖色强调色
        accentWarm: '#e8a87c',      // 暖橙色
        accentPink: '#d4a5a5',      // 暖粉色
        accentYellow: '#f0d78c',    // 暖黄色
        
        // 圆角设置
        borderRadius: 15,           // 默认圆角
        buttonRadius: 25,           // 按钮圆角
        cardRadius: 12,             // 卡片圆角
        
        // 描边设置
        strokeWidth: 3,             // 描边宽度
        highlightWidth: 2,          // 高光宽度
        
        // 高光颜色
        highlightColor: 'rgba(255, 245, 230, 0.45)',
        shadowColor: 'rgba(60, 40, 30, 0.3)'
    },

    Layout: {
        topAreaHeightRatio: 0.60,
        // 网格配置（爽快消除版：增大默认尺寸）
        gridSize: 9,            // 默认9x9的消除区
        gridLayers: 5,
        gridCellSize: 20,       // 稍微减小单元格以容纳更多方块
        gridYOffset: 100,       // 稍微上移
        
        trackPadding: 50,
        
        // 【UI编辑器调整】
        waitingSlotY: 859,      // UI编辑器调整
        feederY: 850,           // 送料带上移（原980）
        feederGap: 160,         // 送料带间距收窄
    },

    // 等轴测3D渲染配置（UI编辑器调整）
    Isometric: {
        tileWidth: 62,      // UI编辑器调整
        tileHeight: 31,
        cubeHeight: 45,
        
        centerX: 324,
        centerY: 500,       // UI编辑器调整
        
        topBrightness: 1.0,
        rightBrightness: 0.7,
        frontBrightness: 0.5,
        
        baseHeight: 18,
        baseColor: '#6a5a65',       // 卡通暖色底座颜色
        baseBorderColor: '#8a7a85'  // 卡通暖色底座边框
    },

    // 重力系统
    Gravity: {
        fallSpeed: 8,
        fallDelay: 5
    },
    
    // 花纹层级系统配置
    Pattern: {
        enabled: true,               // 是否启用花纹系统
        baseScore: 10,               // 基础分数（每层 = baseScore × 层数）
        patternScale: 0.25,          // 最内层花纹相对于方块的缩放比例
        patternGap: 0.15,            // 每层花纹之间的间距比例
        patternLineWidth: 2,         // 花纹线条宽度
        patternColor: 'rgba(255, 255, 255, 0.85)',  // 花纹颜色（白色高对比）
        patternShadow: 'rgba(0, 0, 0, 0.3)'         // 花纹阴影颜色
    },
    
    // 道具系统配置
    Items: {
        enabled: true,
        
        // 万能牌：生成彩色动物，可消除任意颜色方块
        wildCard: {
            id: 'wildCard',
            name: '万能牌',
            icon: '🌈',
            description: '生成彩色动物，可消除任意颜色方块',
            initialCount: 3,         // 初始数量
            ammo: 20,                // 子弹数
            color: 'rainbow'         // 彩虹色（特殊标记）
        },
        
        // 增强牌：临时增加战备席栏位
        enhanceCard: {
            id: 'enhanceCard',
            name: '增强牌',
            icon: '➕',
            description: '战备席栏位+1',
            initialCount: 3,         // 初始数量
            duration: 40,            // 持续时间（秒）
            slotIncrease: 1          // 增加的栏位数
        },
        
        // 加速牌：动物移动速度翻倍
        speedCard: {
            id: 'speedCard',
            name: '加速牌',
            icon: '⚡',
            description: '动物速度×2',
            initialCount: 3,         // 初始数量
            duration: 15,            // 持续时间（秒）
            speedMultiplier: 2       // 速度倍数
        }
    },

    Pig: {
        radius: 22,
        speed: 4.8,         // 【提速1.6倍】原速度3 × 1.6 = 4.8
        feederSpeed: 4.8,   // 【提速1.6倍】原速度3 × 1.6 = 4.8
        hp: 1, 
        // 【爽快消除】大幅提升子弹数，让玩家有充足的弹药消除更多方块
        minAmmo: 25,    // 从15提升到25
        maxAmmo: 45,    // 从25提升到45
        // 卡通风格鲜艳色彩
        colors: [
            '#FF4757',  // 鲜艳红色（高饱和度）
            '#2ED573',  // 翠绿色（高饱和度）
            '#1E90FF',  // 道奇蓝（高饱和度）
            '#FFD93D',  // 亮黄色（高饱和度）
            '#FF6B9D',  // 亮粉色（高饱和度）
            '#A855F7',  // 亮紫色（高饱和度）
            '#FF8C42'   // 亮橙色（高饱和度）
        ],
        height: 20
    },

    Bullet: {
        speed: 18,
        radius: 8,
        color: '#FFFFFF',
        glowColor: 'rgba(255, 255, 255, 0.5)'
    },
    
    // 音效配置
    Sound: {
        enabled: true,          // 是否启用音效
        masterVolume: 0.6,      // 主音量 (0-1)
        
        // 各类音效配置
        effects: {
            // 泡泡爆炸音效（点击/选择时）
            bubblePop: {
                enabled: true,
                volume: 0.5,
                pitch: 800,         // 基础频率 Hz
                pitchVariation: 200 // 随机频率变化范围
            },
            // 派遣动物音效
            deploy: {
                enabled: true,
                volume: 0.4,
                pitch: 600
            },
            // 方块消除音效
            blockDestroy: {
                enabled: true,
                volume: 0.5,
                pitch: 400
            },
            // 得分音效
            score: {
                enabled: true,
                volume: 0.4,
                pitch: 1000
            },
            // 按钮点击音效
            buttonClick: {
                enabled: true,
                volume: 0.3,
                pitch: 700
            },
            // 错误/失败音效
            error: {
                enabled: true,
                volume: 0.4,
                pitch: 200
            },
            // 胜利音效
            victory: {
                enabled: true,
                volume: 0.6,
                pitch: 800
            }
        }
    },

    // UI 主题配置（卡通风格）
    UI: {
        fontFamily: '"Comic Sans MS", "Microsoft YaHei", Arial, sans-serif',
        
        // 主色调（暖色系）
        primaryColor: '#FFF8F0',
        secondaryColor: 'rgba(255, 248, 240, 0.85)',
        
        // 强调色（暖橙色）
        accentColor: '#E8A87C',
        accentGlow: 'rgba(232, 168, 124, 0.4)',
        
        // 功能色（暖色调卡通化）
        successColor: '#7BC47F',
        warningColor: '#F5C542',
        dangerColor: '#E07B7B',
        
        // 顶部栏（UI编辑器调整）
        topBarHeight: 211,
        
        // ===== 顶部栏细节参数 =====
        TopBar: {
            // 第一行：分数显示
            scoreRow: {
                y: 30,                  // 分数行Y位置
                player1BoxWidth: 142,   // 玩家1分数框宽度
                player1BoxHeight: 36,   // 玩家1分数框高度
                player1FontSize: 24,    // 玩家1字体大小
                player1IconSize: 24,    // 玩家1图标大小
                
                otherStartX: 163,       // 其他玩家起始X
                otherBoxWidth: 115,     // 其他玩家分数框宽度
                otherBoxHeight: 42,     // 其他玩家分数框高度
                otherFontSize: 26,      // 其他玩家字体大小
                otherIconSize: 26,      // 其他玩家图标大小
                otherGap: 115           // 其他玩家间距
            },
            
            // 第二行：进度条
            progressBar: {
                y: 62,                  // 进度条Y位置
                width: 350,             // 进度条宽度
                height: 12,             // 进度条高度
                x: 15,                  // 进度条X位置
                fontSize: 21            // 剩余方块字体大小
            },
            
            // 第三行：其他玩家战备区
            compactSlots: {
                visible: true,          // 是否可见
                y: 140,                 // 战备区Y位置
                totalWidth: 280,        // 总宽度（固定）
                iconSize: 32,           // 图标大小（优先级最高）
                // 以下参数已弃用，槽位大小自动计算
                cardWidth: 62,          // (弃用)卡片宽度
                cardHeight: 38,         // (弃用)卡片高度
                cardGap: 20             // (弃用)卡片间距
            },
            
            // 右上角按钮区
            buttons: {
                fontSize: 14,           // 按钮字体大小
                height: 32,             // 按钮高度
                gap: 10                 // 按钮间距
            }
        },
        
        // 分隔线（暖色调）
        dividerColor: 'rgba(232, 168, 124, 0.3)',
        
        // 卡通风格额外配置（暖色调）
        cardBg: 'rgba(100, 85, 95, 0.9)',
        cardBorder: '#a08a95',
        buttonBg: '#E8A87C',
        buttonBorder: '#C88A5C'
    },
    
    // 多人对战模式配置
    MultiPlayer: {
        enabled: true,       // 是否启用多人模式
        playerCount: 3,      // 玩家数量
        timeLimit: 120,      // 限时120秒
        handSize: 3,         // 每人手牌上限
        waitingSlotSize: 3,  // 每人战备席上限
        maxTrackAnimals: 5,  // 轨道同时最大上场动物数（所有玩家共享）
        initialScore: 100,   // 开局分数
        scorePerBlock: 10,   // 每消除一个方块得分
        overflowPenalty: 40, // 战备席溢出扣分
        shuffleCost: 20,     // 重新洗牌消耗分数
        speedMultiplier: 0.67, // 多人模式速度倍率（原速度的2/3）
        
        // 牌库系统配置
        deck: {
            enabled: true,              // 是否启用牌库系统
            ammoPerBlock: 1.2,          // 每个可消除方块对应的子弹数
            minCardsPerColor: 2,        // 每种颜色最少的牌数
            maxCardsPerColor: 8,        // 每种颜色最多的牌数
            ammoVariation: 0.3,         // 子弹数量浮动范围（±30%）
            drawCost: 0,                // 抽牌消耗分数（0表示免费）
            showDeckCount: true         // 是否显示牌库剩余数量
        },
        
        // 玩家配置（卡通风格颜色）
        players: [
            { id: 1, name: '玩家1', species: 'pig',   icon: '🐷', baseColor: '#45B7D1' },
            { id: 2, name: '玩家2', species: 'sheep', icon: '🐑', baseColor: '#96CEB4' },
            { id: 3, name: '玩家3', species: 'horse', icon: '🐴', baseColor: '#F39C12' }
        ]
    },
    
    // AI配置
    AI: {
        enabled: true,       // 是否启用AI（玩家2和玩家3由AI控制）
        
        // 难度等级配置
        difficulty: {
            // 新手：反应慢、经常选错、很少用道具
            beginner: {
                name: '新手',
                decisionInterval: { min: 3000, max: 5000 },  // 决策间隔（毫秒）
                deployChance: 0.4,           // 每次决策派遣动物的概率
                optimalChoiceRate: 0.5,      // 最优选择概率
                itemUseChance: 0.05,         // 道具使用概率
                maxTrackAnimals: 1,          // 最大同时在轨道的动物数
                reactionDelay: { min: 500, max: 1500 }  // 额外反应延迟
            },
            // 标准：中等反应、70%正确选择、偶尔用道具
            standard: {
                name: '标准',
                decisionInterval: { min: 2000, max: 3500 },
                deployChance: 0.6,
                optimalChoiceRate: 0.7,
                itemUseChance: 0.12,
                maxTrackAnimals: 2,
                reactionDelay: { min: 300, max: 800 }
            },
            // 挑战：反应快、90%正确选择、主动用道具
            challenge: {
                name: '挑战',
                decisionInterval: { min: 1000, max: 2000 },
                deployChance: 0.8,
                optimalChoiceRate: 0.9,
                itemUseChance: 0.2,
                maxTrackAnimals: 2,
                reactionDelay: { min: 100, max: 400 }
            }
        },
        
        // 行为模式配置
        behaviorMode: {
            // 激进：优先派遣动物、积极使用道具
            aggressive: {
                name: '激进',
                deployPriorityMultiplier: 1.5,   // 派遣优先级倍数
                itemUsePriorityMultiplier: 1.3,  // 道具使用倍数
                waitingSlotThreshold: 1          // 战备席几个时才考虑派遣（越小越激进）
            },
            // 保守：谨慎派遣、保留道具
            conservative: {
                name: '保守',
                deployPriorityMultiplier: 0.7,
                itemUsePriorityMultiplier: 0.5,
                waitingSlotThreshold: 2
            }
        },
        
        // 公平性配置
        fairness: {
            // AI可见玩家手牌（略微作弊，但行为更聪明）
            canSeePlayerHand: {
                name: 'AI可见手牌',
                description: 'AI可以看到玩家1的手牌，做出更有针对性的决策'
            },
            // AI不可见玩家手牌（更公平）
            cannotSeePlayerHand: {
                name: 'AI不可见手牌',
                description: 'AI无法看到玩家1的手牌，决策基于场上信息'
            }
        }
    },
    
    // 关卡配置
    Levels: [
        // ===== 测试关卡 (4个) =====
        {
            id: '0(1)',
            name: '测试-四边形',
            description: '单层双色 - 菱形轨道',
            trackType: 'diamond',
            shape: 'testFlat',
            gridSize: 5,
            maxLayers: 1,
            colorCount: 2,
            blockType: 'cube'
        },
        {
            id: '0(2)',
            name: '测试-三角形',
            description: '单层双色 - 三角轨道',
            trackType: 'triangle',
            shape: 'testTriangle',
            gridSize: 5,
            maxLayers: 1,
            colorCount: 2,
            blockType: 'prism3'
        },
        {
            id: '0(3)',
            name: '测试-六边形',
            description: '单层双色 - 六边形轨道',
            trackType: 'hexagon',
            shape: 'testHex',
            hexRadius: 2,
            maxLayers: 1,
            colorCount: 2,
            blockType: 'prism6'
        },
        {
            id: '0(4)',
            name: '测试-圆形',
            description: '单层双色 - 圆形轨道',
            trackType: 'circle',
            shape: 'testCircle',
            rings: 3,
            sectors: 8,
            maxLayers: 1,
            colorCount: 2,
            blockType: 'sector'
        },
        
        // ===== 四边形关卡 (3个) =====
        {
            id: 1,
            name: '金字塔',
            description: '经典金字塔形状',
            trackType: 'diamond',
            shape: 'pyramid',
            gridSize: 7,
            maxLayers: 5,
            blockType: 'cube'  // 立方体基本单元
        },
        {
            id: 2,
            name: '阶梯',
            description: '对角阶梯形状',
            trackType: 'diamond',
            shape: 'stairs',
            gridSize: 7,
            maxLayers: 5,
            blockType: 'cube'
        },
        {
            id: 3,
            name: '城堡',
            description: '空心城堡形状',
            trackType: 'diamond',
            shape: 'castle',
            gridSize: 7,
            maxLayers: 5,
            blockType: 'cube'
        },
        
        // ===== 三角形关卡 (2个) =====
        {
            id: 4,
            name: '三角塔',
            description: '三角形消除区 - 三棱柱堆叠',
            trackType: 'triangle',
            shape: 'trianglePyramid',
            gridSize: 6,
            maxLayers: 4,
            blockType: 'prism3'  // 三棱柱基本单元
        },
        {
            id: 5,
            name: '金字塔之巅',
            description: '高层三角金字塔',
            trackType: 'triangle',
            shape: 'triangleTower',
            gridSize: 5,
            maxLayers: 6,
            blockType: 'prism3'
        },
        
        // ===== 六边形关卡 (2个) =====
        {
            id: 6,
            name: '蜂巢',
            description: '六边形蜂窝结构',
            trackType: 'hexagon',
            shape: 'hexFlat',
            hexRadius: 3,  // 从中心到边缘的六边形层数
            maxLayers: 4,
            blockType: 'prism6'  // 六棱柱基本单元
        },
        {
            id: 7,
            name: '蜂巢之心',
            description: '中心高耸的六边形',
            trackType: 'hexagon',
            shape: 'hexPeak',
            hexRadius: 3,
            maxLayers: 6,
            blockType: 'prism6'
        },
        
        // ===== 圆形关卡 (2个) =====
        {
            id: 8,
            name: '靶心',
            description: '圆形扇形消除区',
            trackType: 'circle',
            shape: 'circleFlat',
            rings: 4,
            sectors: 12,  // 扇区数量
            maxLayers: 3,
            blockType: 'sector'  // 扇形块基本单元
        },
        {
            id: 9,
            name: '旋涡',
            description: '螺旋上升的圆形塔',
            trackType: 'circle',
            shape: 'circleSpiral',
            rings: 4,
            sectors: 12,
            maxLayers: 5,
            blockType: 'sector'
        },
        
        // ===== 多人对战关卡（爽快消除版） =====
        {
            id: 'multi-1',
            name: '三人混战',
            description: '超大消除区，爽快对战！',
            trackType: 'diamond',
            shape: 'pyramid',
            gridSize: 9,        // 从7提升到9，更大的消除区
            maxLayers: 5,       // 从4提升到5，更多层数
            blockType: 'cube',
            multiPlayer: true
        },
        {
            id: 'multi-2',
            name: '蜂巢争霸',
            description: '超大蜂巢，限时对战',
            trackType: 'hexagon',
            shape: 'hexFlat',
            hexRadius: 4,       // 从3提升到4，更大的六边形
            maxLayers: 4,       // 从3提升到4
            blockType: 'prism6',
            multiPlayer: true
        },
        // 新增：巨型消除关卡
        {
            id: 'multi-3',
            name: '消除狂潮',
            description: '超大金字塔，爆发消除！',
            trackType: 'diamond',
            shape: 'pyramid',
            gridSize: 11,       // 超大11x11
            maxLayers: 6,       // 6层金字塔
            blockType: 'cube',
            multiPlayer: true
        }
    ]
};

// 计算派生数据
CONFIG.Derived = {
    gridWidth: CONFIG.Layout.gridSize * CONFIG.Layout.gridCellSize,
    gridHeight: CONFIG.Layout.gridSize * CONFIG.Layout.gridCellSize,
};

CONFIG.Derived.gridX = (CONFIG.Screen.width - CONFIG.Derived.gridWidth) / 2;
CONFIG.Derived.gridY = CONFIG.Layout.gridYOffset;

CONFIG.Derived.track = {
    top: CONFIG.Derived.gridY - CONFIG.Layout.trackPadding,
    bottom: CONFIG.Derived.gridY + CONFIG.Derived.gridHeight + CONFIG.Layout.trackPadding,
    left: CONFIG.Derived.gridX - CONFIG.Layout.trackPadding,
    right: CONFIG.Derived.gridX + CONFIG.Derived.gridWidth + CONFIG.Layout.trackPadding
};
