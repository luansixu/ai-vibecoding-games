/**
 * ============================================
 * 生化大逃杀 - 全局配置文件
 * Bio-Escape Configuration
 * ============================================
 * 所有游戏数值、地图数据、颜色配置均在此文件定义
 * 禁止在其他文件中硬编码数值
 */

var CONFIG = {
    // ========================================
    // 屏幕与渲染设置
    // ========================================
    Screen: {
        width: 720,              // 逻辑分辨率宽度（9:16竖屏）
        height: 1280,            // 逻辑分辨率高度
        backgroundColor: '#0a0a12'  // 背景色（更深的赛博黑）
    },
    
    // ========================================
    // 霓虹赛博风格视觉设置
    // ========================================
    CyberStyle: {
        enabled: true,           // 是否启用赛博风格
        
        // [A] 角色轮廓发光
        entityGlow: {
            enabled: true,
            humanColor: '#ffdd00',       // 人类发光色（金黄）
            monsterColor: '#ff0066',     // 怪物发光色（品红）
            minionColor: '#39ff14',      // 杂兵发光色（荧光绿）
            glowRadius: 15,              // 发光半径
            glowIntensity: 0.6           // 发光强度
        },
        
        // [B] 像素眼睛
        pixelEyes: {
            enabled: true,
            eyeColor: '#ffffff',         // 眼睛颜色
            eyeSize: 4,                  // 眼睛大小（像素）
            eyeSpacing: 0.3,             // 眼睛间距比例
            monsterEyeColor: '#ff0000'   // 怪物眼睛颜色（红色）
        },
        
        // [C] 底部阴影
        entityShadow: {
            enabled: true,
            color: 'rgba(0, 0, 0, 0.5)', // 阴影颜色
            offsetY: 0.1,                // Y轴偏移（米）
            scaleX: 0.8,                 // X轴缩放
            scaleY: 0.3                  // Y轴缩放（椭圆形）
        },
        
        // [D] 呼吸动画
        breathingAnimation: {
            enabled: true,
            speed: 2,                    // 呼吸速度
            scaleAmount: 0.03            // 缩放幅度
        },
        
        // [E] 背景渐变
        backgroundGradient: {
            enabled: true,
            topColor: '#0a0a12',         // 顶部颜色（深黑）
            bottomColor: '#1a1a3a',      // 底部颜色（深紫蓝）
            middleColor: '#0f0f1f'       // 中间颜色
        },
        
        // [F] 地板纹理（已禁用 - 太晃眼）
        floorTexture: {
            enabled: false,                       // 禁用网格效果
            gridColor: 'rgba(0, 255, 170, 0.1)',  // 网格线颜色
            gridSpacing: 50,                      // 网格间距（像素）
            scanlineAlpha: 0.03                   // 扫描线透明度
        },
        
        // [H] 坐标网格（调试/开发辅助）
        coordinateGrid: {
            lineColor: 'rgba(255, 255, 255, 0.25)',      // 普通网格线颜色（淡白色）
            majorLineColor: 'rgba(100, 200, 255, 0.6)',  // 主网格线颜色（浅蓝色，每5m）
            labelColor: 'rgba(100, 200, 255, 0.8)',      // 标注文字颜色（浅蓝色）
            labelInterval: 5,                            // 每隔5m标注一次坐标
            labelFont: '10px Arial'                      // 标注字体
        },
        
        // [G] 环境粒子
        ambientParticles: {
            enabled: true,
            count: 30,                   // 粒子数量
            colors: ['#00ffaa', '#ff0066', '#00aaff', '#ffaa00'],  // 粒子颜色
            minSize: 1,                  // 最小尺寸
            maxSize: 3,                  // 最大尺寸
            speed: 20,                   // 移动速度
            glowAmount: 0.5              // 发光量
        },
        
        // [H] 暗角效果
        vignette: {
            enabled: true,
            intensity: 0.4,              // 暗角强度
            radius: 0.7                  // 暗角半径（0-1）
        },
        
        // [I] 锁门脉冲
        doorPulse: {
            enabled: true,
            pulseSpeed: 2,               // 脉冲速度
            pulseColor: '#ff0066',       // 脉冲颜色
            pulseIntensity: 0.5          // 脉冲强度
        },
        
        // [J] 门框立体
        doorFrame: {
            enabled: true,
            highlightColor: '#ff6600',   // 高光颜色
            shadowColor: '#331100',      // 阴影颜色
            frameWidth: 4                // 门框宽度
        },
        
        // [K] 锁链图案
        lockChain: {
            enabled: true,
            chainColor: '#666666',       // 锁链颜色
            glowColor: '#ff0066'         // 锁链发光色
        },
        
        // [L] 低血量红晕
        lowHealthEffect: {
            enabled: true,
            threshold: 0.3,              // 触发阈值（HP比例）
            color: 'rgba(255, 0, 50, 0.3)',  // 红晕颜色
            pulseSpeed: 3                // 脉冲速度
        },
        
        // [M] 怪物接近警示
        dangerWarning: {
            enabled: true,
            distance: 5,                 // 警示距离（米）
            edgeColor: 'rgba(255, 0, 100, 0.4)',  // 边缘颜色
            pulseSpeed: 4                // 脉冲速度
        },
        
        // [N] 楼层分界线
        floorDivider: {
            enabled: true,
            lineColor: 'rgba(0, 255, 170, 0.2)',  // 分界线颜色
            lineWidth: 2,                // 线宽
            glowColor: 'rgba(0, 255, 170, 0.1)'  // 发光颜色
        },
        
        // [O] 地板刻度标记 - 增强移动感知
        floorMarkers: {
            enabled: true,
            spacing: 2,                  // 刻度间距（米）
            lineColor: '#00ffaa',        // 刻度线颜色
            lineWidth: 2,                // 刻度线宽度
            lineHeight: 8,               // 刻度线高度（像素）
            glowIntensity: 0.6,          // 发光强度
            majorInterval: 5,            // 主刻度间隔（每5个小刻度一个大刻度）
            majorLineHeight: 15,         // 主刻度高度
            majorColor: '#00ffff',       // 主刻度颜色
            showDistance: true           // 是否显示距离数字
        },
        
        // [P] 管道电线装饰 - 赛博朋克风格
        pipeDecoration: {
            enabled: true,
            pipeColor: '#1a3a4a',         // 管道主色
            pipeHighlight: '#2a5a6a',     // 管道高光
            pipeWidth: 6,                 // 管道宽度
            wireColors: ['#ff0066', '#00ffaa', '#ffaa00', '#00aaff'],  // 电线颜色
            wireSpacing: 8,              // 电线间距（米）
            indicatorSpacing: 4,         // 指示灯间距（米）
            indicatorColors: ['#ff0066', '#00ff66', '#ffff00'],  // 指示灯颜色
            indicatorSize: 4,            // 指示灯大小
            blinkSpeed: 3                // 闪烁速度
        },
        
        // [Q] 视差背景层 - 增强深度感
        parallaxLayers: {
            enabled: true,
            layers: [],                  // 点阵层已移除（容易让人头晕）
            citylineEnabled: true,       // 保留城市天际线
            citylineColor: '#0a1a2a',    // 城市剪影颜色
            citylineSpeedFactor: 0.15    // 城市天际线移动速度因子
        },
        
        // [R] 地图元素颜色 - 墙壁、地板、障碍物
        mapElements: {
            enabled: true,
            // 1F 地面（最底层）
            ground: {
                fill: '#2d1f1a',          // 深棕红色（泥土感）
                stroke: '#5d3a2a',        // 棕色边框
                strokeWidth: 2
            },
            // 楼层地板
            floor: {
                fill: '#1a2a3a',          // 深蓝灰色（金属感）
                stroke: '#3a5a7a',        // 青蓝色边框
                strokeWidth: 2
            },
            // 墙壁
            wall: {
                fill: '#2a2a3a',          // 深紫灰色
                stroke: '#5a5a7a',        // 紫灰边框
                strokeWidth: 2
            },
            // 屋顶
            roof: {
                fill: '#1a1a2a',          // 深紫黑色
                stroke: '#3a3a5a',        // 紫色边框
                strokeWidth: 2
            },
            // 发光效果
            glowEnabled: true,
            glowColor: 'rgba(0, 255, 170, 0.2)',
            glowBlur: 5
        }
    },

    // ========================================
    // 游戏规则设置
    // ========================================
    Game: {
        matchDuration: 300,      // 单局时长（秒）
        gravity: 15,             // 重力加速度（米/秒²）
        pixelsPerMeter: 100,     // 每米对应的像素数（拉近视角，约3层楼可见）
        // 角色数量
        humanCount: 4,           // 人类玩家总数（包括玩家控制的）
        monsterPlayerCount: 2,   // 怪物玩家数量
        minionEnabled: true,     // 是否开启杂兵
        // 僵尸生成系统
        minionCount: 4,          // 固定杂兵数量
        minionRespawnTime: 2,    // 杂兵复活时间（秒）
        minionSpawnRadius: 2,    // 杂兵出生点随机半径（米）- 避免重叠
        minionSeparation: 1.2,   // 僵尸之间最小距离（米）- 防止重叠
        monsterRespawnTime: 6,   // 怪物玩家复活时间（秒）
        respawnInvincibleTime: 1.5,  // 复活无敌保护时间（秒）
        respawnFloorOffset: 1    // 复活楼层偏移（在死亡楼层上方几层复活）
    },

    // ========================================
    // 摄像机设置
    // ========================================
    Camera: {
        followSmoothing: 0.1,    // 摄像机跟随平滑度（0-1，越小越平滑）
        boundaryPadding: 100,    // 边界内边距（像素）
        autoOffsetEnabled: false, // 镜头自动控制（战斗时自动偏移）
        // 死亡镜头过渡
        deathLingerTime: 3.0,    // 死亡后停留时间（秒）
        transitionTime: 1.5,     // 平滑过渡时间（秒）
        // 全员死亡时的镜头
        deathZoomOutTarget: { x: 20, y: 18 },  // 拉远目标位置（地图中心偏上）
        deathZoomOutTime: 3.0    // 拉远过渡时间（秒）
    },

    // ========================================
    // 人类角色属性
    // ========================================
    Human: {
        hp: 100,
        speed: 3.5,              // 移动速度（米/秒）
        width: 0.6,              // 碰撞体宽度（米）
        height: 1.4,             // 碰撞体高度（米）- Q版角色比例
        color: '#ffdd00',        // 渲染颜色（霓虹金黄）
        outlineColor: '#cc9900', // 描边颜色（深金色）
        glowColor: '#ffdd00',    // 发光颜色
        // 武器属性（小手枪）
        weapon: {
            damage: 5,           // 伤害
            fireRate: 0.15,      // 射击间隔（秒）
            magazineSize: 30,    // 弹夹容量
            reloadTime: 1.0,     // 换弹时间（秒）
            range: 10,           // 索敌范围（米）
            crossFloorShooting: false // 是否允许跨层射击（true=可以，false=只能同层）
        }
    },

    // ========================================
    // 怪物玩家属性（生化母体）
    // ========================================
    MonsterPlayer: {
        hp: 450,                 // 血量
        speed: 3.5,              // 移动速度（米/秒）
        width: 1.0,              // 碰撞体宽度（米）
        height: 2.0,             // 碰撞体高度（米）
        color: '#ff0066',        // 渲染颜色（霓虹品红）
        outlineColor: '#cc0055', // 描边颜色
        glowColor: '#ff0066',    // 发光颜色
        // 近战属性
        melee: {
            damage: 20,
            attackRate: 1.0,     // 攻击间隔（秒）
            range: 1.0,          // 攻击范围（米）
            recoveryTime: 0.8    // 攻击后摇时间（秒）- 攻击后无法行动
        },
        // 复活系统
        respawn: {
            cooldown: 6,             // 复活冷却时间（秒）
            floorOffset: 1,          // 复活楼层偏移（死亡楼层-1，最低1）
            spawnX: 5,               // 首次生成X坐标（2F1R中央）
            spawnY: 3.8              // 首次生成Y坐标（2F地板高度）
        }
    },

    // ========================================
    // 怪物杂兵属性
    // ========================================
    MonsterMinion: {
        hp: 30,                  // 血量
        speed: 1,                // 移动速度（米/秒）
        width: 0.6,              // 碰撞体宽度（米）
        height: 1.5,             // 碰撞体高度（米）
        color: '#39ff14',        // 渲染颜色（荧光绿）
        outlineColor: '#28b00f', // 描边颜色（深荧光绿）
        glowColor: '#4dff33',    // 发光颜色（亮荧光绿）
        // 近战属性
        melee: {
            damage: 5,
            attackRate: 1.0,     // 攻击间隔（秒）
            range: 0.5,          // 攻击范围（米）
            doorDamage: 5        // 对门的伤害
        }
    },

    // ========================================
    // 静态僵尸（关卡固定僵尸，不可复活）
    // ========================================
    StaticMinion: {
        hp: 200,                 // 血量（与普通杂兵相同）
        speed: 2.5,              // 移动速度（米/秒）
        width: 0.6,              // 碰撞体宽度（米）
        height: 1.5,             // 碰撞体高度（米）
        color: '#9933ff',        // 渲染颜色（紫色）
        outlineColor: '#6622cc', // 描边颜色（深紫色）
        glowColor: '#9933ff',    // 发光颜色（紫色）
        detectRange: 8,          // 发现玩家的距离（米）
        // 近战属性（与普通杂兵相同）
        melee: {
            damage: 5,           // 攻击力（与普通杂兵相同）
            attackRate: 1.0,     // 攻击间隔（秒）
            range: 0.5,          // 攻击范围（米）
            doorDamage: 10       // 对门的伤害
        },
        // 固定出生点位置 [X, Y]
        spawnPoints: [
            { pos: [32, 8.5], floor: 3 },      // #1: 3F D3右方10m
            { pos: [22, 12.5], floor: 4 },     // #2: 4F 开门后可见
            { pos: [12, 24.5], floor: 7 },     // #3: 7F D7左侧10m
            { pos: [9.5, 24.5], floor: 7 }     // #4: 7F #3左侧2.5m
        ]
    },

    // ========================================
    // 掩体系统
    // ========================================
    Cover: {
        width: 0.67,             // 掩体宽度（米）- 原2.0的三分之一
        height: 1.5,             // 掩体高度（米）
        initialHp: 200,          // 初始血量
        maxHp: 800,              // 最大血量
        repairRate: 160,         // 修复速度（HP/秒）
        repairRange: 1.0,        // 修复交互距离（米）
        playerSpeedMultiplier: 0.33,  // 玩家通过时速度倍率（1/3）
        // 视觉配置
        colors: {
            healthy: '#ffaa00',      // 健康状态（橙黄色）
            damaged: '#ff6600',      // 受损状态
            critical: '#ff3300',     // 危急状态
            debris: '#665544',       // 残骸状态
            shield: 'rgba(255, 170, 0, 0.6)',  // 能量盾效果
            glow: '#ffcc00'          // 发光颜色
        },
        // 掩体位置（3层和6层各1个，X坐标随机）
        spawnFloors: [3, 6],     // 生成楼层
        spawnXRange: [8, 32]     // X坐标范围（随机）
    },

    // ========================================
    // 掉落物系统
    // ========================================
    Loot: {
        // 掉落概率
        dropChance: {
            minion: 0.30,            // 杂兵掉落概率 30%
            monsterPlayer: 0.70,     // 怪物玩家掉落概率 70%
            transformedMinion: 0.30  // 转化僵尸掉落概率 30%
        },
        // 金币配置
        coin: {
            pickupRange: 2.0,        // 拾取距离（米）
            size: 50,                // 金币大小（像素）- 大金币
            color: '#ffd700',        // 金币颜色（金色）
            glowColor: '#ffee00',    // 发光颜色
            // 物理参数
            initialSpeed: 6.0,       // 初速度大小（米/秒）
            angleRange: 30,          // 初速度角度范围（±30度）
            gravity: 15.0,           // 重力加速度（米/秒²）
            horizontalDrag: 3.0,     // 水平阻力系数
            // 反弹参数
            bounceRatio: 0.3,        // 反弹系数（30%速度）
            // 落地参数
            landingDelay: 0.4,       // 落地后不可拾取时间（秒）
            landingFlashSpeed: 10,   // 落地闪烁速度
            // 吸收动画参数
            absorbDuration: 0.2,     // 吸收动画时长（秒）
            absorbAccel: 50.0,       // 吸收加速度
            // 拾取特效
            pickupParticles: 8       // 拾取时粒子数量
        },
        // 钥匙配置
        key: {
            pickupRange: 0.5,        // 拾取距离（米）
            size: 80,                // 钥匙大小（像素）- 原40扩大2倍
            // 浮动动画参数
            floatAmplitude: 0.1,     // 上下浮动幅度（米）- 原0.3改为0.1
            floatPeriod: 1.5,        // 浮动周期（秒）
            // 颜色配置
            colors: {
                red: { main: '#ff3333', highlight: '#ff6666', shadow: '#cc0000', glow: '#ff0000' },
                yellow: { main: '#ffcc00', highlight: '#ffee44', shadow: '#cc9900', glow: '#ffaa00' },
                blue: { main: '#3399ff', highlight: '#66bbff', shadow: '#0066cc', glow: '#0088ff' }
            },
            // 拾取特效
            pickupParticles: 12      // 拾取时粒子数量
        }
    },

    // ========================================
    // 宝箱系统
    // ========================================
    Chest: {
        width: 1.0,              // 宝箱宽度（米）
        height: 0.8,             // 宝箱高度（米）
        spawnInterval: 1.5,      // 产出间隔（秒）
        maxSpawns: 3,            // 最大产出数量
        spawnOffsetX: -2,        // 相对撤离区左侧的偏移（米）
        // 视觉配置
        colors: {
            body: '#8b4513',         // 宝箱主体（棕色）
            trim: '#ffd700',         // 装饰边框（金色）
            glow: '#ffaa00'          // 发光效果
        }
    },
    
    // ========================================
    // 信号发射器系统 (Level 2)
    // ========================================
    SignalTransmitter: {
        width: 1.2,              // 发射器宽度（米）
        height: 1.5,             // 发射器高度（米）
        activationTime: 10,      // 激活所需时间（秒）
        interactRange: 1.5,      // 互动范围（米）
        // 视觉配置
        colors: {
            inactive: {
                body: '#2c3e50',      // 未激活主体（深蓝灰）
                trim: '#7f8c8d',      // 边框（灰色）
                screen: '#1a1a2e',    // 屏幕（深色）
                light: '#e74c3c'      // 指示灯（红色）
            },
            activating: {
                body: '#2c3e50',
                trim: '#f39c12',      // 边框（橙色闪烁）
                screen: '#2d4a22',    // 屏幕（绿色渐变）
                light: '#f1c40f'      // 指示灯（黄色）
            },
            active: {
                body: '#1e4d2b',      // 激活主体（深绿）
                trim: '#2ecc71',      // 边框（亮绿）
                screen: '#27ae60',    // 屏幕（绿色）
                light: '#2ecc71'      // 指示灯（绿色）
            }
        }
    },

    // ========================================
    // 紧急撤离器系统 (Level 2)
    // ========================================
    EmergencyEvacuator: {
        width: 1.5,              // 宽度（米）
        height: 2.0,             // 高度（米）
        baseActivationTime: 5,   // 基础激活时间（秒）- 实际时间 = 基础时间 × 存活人类数
        interactRange: 1.5,      // 互动范围（米）
        // 位置（撤离区中心，Y对齐6F地板顶部）
        position: [35, 17.8],
        // 视觉配置
        colors: {
            disabled: {
                body: '#1a1a2e',      // 未启用主体（深灰）
                trim: '#4a4a5a',      // 边框（暗灰）
                screen: '#0d0d15',    // 屏幕（黑色）
                light: '#333333'      // 指示灯（灰色）
            },
            inactive: {
                body: '#2c1e50',      // 未激活主体（深紫）
                trim: '#9b59b6',      // 边框（紫色）
                screen: '#1a1a2e',    // 屏幕（深色）
                light: '#e74c3c'      // 指示灯（红色）
            },
            activating: {
                body: '#2c1e50',
                trim: '#e74c3c',      // 边框（红色闪烁）
                screen: '#4a1a1a',    // 屏幕（红色渐变）
                light: '#f39c12'      // 指示灯（橙色）
            },
            active: {
                body: '#4a1e1e',      // 激活主体（深红）
                trim: '#e74c3c',      // 边框（亮红）
                screen: '#c0392b',    // 屏幕（红色）
                light: '#e74c3c'      // 指示灯（红色闪烁）
            }
        }
    },

    // ========================================
    // 门属性
    // ========================================
    Door: {
        width: 1.0,              // 门宽度（米）- 加厚便于观察
        height: 2.5,             // 门高度（米）
        interactRange: 1.0,      // 解锁/开门触发距离（米）
        openDuration: 3,         // 开门持续时间（秒）后自动关闭
        // 解锁机制
        unlockTime: 40,          // 单人解锁所需时间（秒）
        unlockSpeedPerPerson: 1.0, // 每人解锁速度倍率（2人=2倍速）
        defaultLocked: true,     // 默认锁定状态
        // 动画配置
        animationDuration: 0.3,  // 开关动画时长（秒）
        colors: {
            locked: '#4a3728',   // 锁定状态（更深的棕色）
            closed: '#6d4c41',   // 关闭未锁（深棕色）
            opening: '#8d6e63',  // 开启中（棕色）
            open: '#d7ccc8',     // 开启状态（浅色/透明感）
            closing: '#8d6e63',  // 关闭中（棕色）
            damaged: '#bf360c',  // 受损闪烁（红色）
            broken: '#5d4037',   // 破损状态（深棕色）
            unlocking: '#ffa726', // 解锁中（橙色高亮）
            // 金币门颜色
            coinDoor: '#8b6914',      // 金币门主体（深金色）
            coinDoorGlow: '#ffd700',  // 金币门发光（金色）
            coinText: '#ffdd00'       // 金币数字颜色
        },
        // 门框颜色
        frameColor: '#4e342e',
        // 锁图标
        lockColor: '#ffeb3b',    // 锁的颜色（金色）
        // 封条颜色（普通锁门X形封条）
        sealColor: '#8a8a8a',    // 封条颜色（金属银色）
        sealGlow: '#aaaaaa'      // 封条发光色
    },

    // ========================================
    // 活板门属性
    // ========================================
    Trapdoor: {
        width: 2,                // 活板门宽度（米）
        height: 0.3,             // 活板门厚度（米）
        hp: 150,
        colors: {
            closed: '#ff7043',   // 关闭状态（橙红色）
            open: '#ffab91',     // 开启状态（浅橙色）
            broken: '#bf360c'    // 破损状态（深红色）
        }
    },

    // ========================================
    // 梯子属性
    // ========================================
    Ladder: {
        width: 1,                // 梯子宽度（米）
        climbSpeed: 2.5,         // 攀爬速度（米/秒）
        monsterClimbSpeedMultiplier: 0.5,  // 怪物爬梯速度倍率（相对于移动速度）
        ladderStunDuration: 0.2, // 在梯子上被击中时的眩晕时间（秒）
        color: '#ffd54f',        // 渲染颜色（黄色）
        outlineColor: '#ff8f00'  // 描边颜色
    },

    // ========================================
    // 特殊区域颜色
    // ========================================
    Zones: {
        evacuation: {
            color: 'rgba(33, 150, 243, 0.3)',      // 撤离区填充（半透明蓝）
            borderColor: '#2196f3'                  // 撤离区边框
        },
        platform: {
            color: '#ffeb3b',                       // 单向平台（黄色）
            outlineColor: '#fbc02d'
        },
        slope: {
            color: '#ffc107',                       // 斜坡（琥珀色）
            outlineColor: '#ff8f00'
        }
    },

    // ========================================
    // UI 设置
    // ========================================
    UI: {
        primaryColor: '#4fc3f7',
        dangerColor: '#f44336',
        warningColor: '#ff9800',
        successColor: '#4caf50',
        textColor: '#ffffff',
        fontFamily: 'Arial, "Microsoft YaHei", sans-serif',
        // HP条设置
        hpBar: {
            width: 50,
            height: 6,
            offsetY: -10,        // 距离角色头顶的偏移
            bgColor: '#424242',
            humanColor: '#4caf50',
            monsterColor: '#f44336'
        },
        // 虚拟摇杆设置（移动控制 - 左下角）
        joystick: {
            baseRadius: 60,
            stickRadius: 30,
            baseColor: 'rgba(255, 255, 255, 0.3)',
            stickColor: 'rgba(255, 255, 255, 0.6)',
            activeColor: 'rgba(79, 195, 247, 0.8)'
        },
        // 镜头摇杆设置（视角控制 - 右下角）
        cameraJoystick: {
            baseRadius: 50,           // 底座半径（100像素直径）
            stickRadius: 25,          // 把手半径
            baseColor: 'rgba(255, 255, 255, 0.15)',   // 极简风格：更透明
            stickColor: 'rgba(255, 255, 255, 0.3)',
            activeColor: 'rgba(79, 195, 247, 0.5)',
            maxOffset: 3.5,           // 最大摄像机偏移距离（米）
            recoveryTime: 0.3         // 恢复时间（秒）
        }
    },

    // ========================================
    // 地图数据 - Level_01_BioBuilding (8层楼)
    // ========================================
    Map: {
        name: 'Level_01_BioBuilding_8F',
        // 地图尺寸（米）
        dimensions: {
            width: 50,
            height: 36,      // 8层楼 + 额外空间
            floorHeight: 4
        },

        // ========================================
        // 墙体与地板（静态碰撞体）
        // 8层楼结构，每层4米高，地板0.5米厚
        // ========================================
        walls: [
            // === 地面 ===
            { id: 'w_ground', rect: [0, 0, 40, 0.5], type: 'ground' },
            { id: 'w_ground_outside', rect: [40, 0, 10, 0.5], type: 'ground' },
            
            // === 外墙 ===
            // 左侧外墙（贯穿1-8层）
            { id: 'w_left', rect: [0, 0, 1, 32], type: 'wall' },
            // 右侧外墙（门洞上方，从Y=3.5到顶部）
            { id: 'w_right', rect: [40, 3.5, 1, 28.5], type: 'wall' },
            
            // === 门上方的墙（从门顶到天花板）===
            // 门高2.5m，门底在地板+0.5m，门顶在 floor+3m
            // 天花板在 floor+4m，所以门上墙高1m
            // 门宽1m，墙宽1m居中在门X位置
            // 2F门(x=18, y=4.5) 门顶Y=7, 天花板Y=8
            { id: 'w_above_d2', rect: [17.5, 7, 1, 1], type: 'wall' },
            // 3F门(x=22, y=8.5) 门顶Y=11, 天花板Y=12
            { id: 'w_above_d3', rect: [21.5, 11, 1, 1], type: 'wall' },
            // 4F门(x=18, y=12.5) 门顶Y=15, 天花板Y=16
            { id: 'w_above_d4', rect: [17.5, 15, 1, 1], type: 'wall' },
            // 5F门(x=12, y=16.5) 门顶Y=19, 天花板Y=20
            { id: 'w_above_d5', rect: [11.5, 19, 1, 1], type: 'wall' },
            // 6F门(x=18, y=20.5) 门顶Y=23, 天花板Y=24
            { id: 'w_above_d6', rect: [17.5, 23, 1, 1], type: 'wall' },
            // 7F门(x=22, y=24.5) 门顶Y=27, 天花板Y=28
            { id: 'w_above_d7', rect: [21.5, 27, 1, 1], type: 'wall' },
            
            // === 楼层地板 ===
            // 2F 地板 (Y=4)
            { id: 'w_floor_2f', rect: [0, 4, 40, 0.5], type: 'floor' },
            // 3F 地板 (Y=8)
            { id: 'w_floor_3f', rect: [0, 8, 40, 0.5], type: 'floor' },
            // 4F 地板 (Y=12)
            { id: 'w_floor_4f', rect: [0, 12, 40, 0.5], type: 'floor' },
            // 5F 地板 (Y=16)
            { id: 'w_floor_5f', rect: [0, 16, 40, 0.5], type: 'floor' },
            // 6F 地板 (Y=20)
            { id: 'w_floor_6f', rect: [0, 20, 40, 0.5], type: 'floor' },
            // 7F 地板 (Y=24)
            { id: 'w_floor_7f', rect: [0, 24, 40, 0.5], type: 'floor' },
            // 8F 地板 (Y=28)
            { id: 'w_floor_8f', rect: [0, 28, 40, 0.5], type: 'floor' },
            
            // === 屋顶 ===
            { id: 'w_roof', rect: [0, 32, 41, 0.5], type: 'roof' }
        ],

        // ========================================
        // 门（可交互/可破坏）
        // 每层一扇门，阻挡在路径中间
        // ========================================
        doors: [
            // 1F 主入口大门（最厚）
            { id: 'd1', pos: [40, 0.5], hp: 500, orientation: 'vertical', isMainGate: true },
            // 2F 中间门（左侧路线）
            { id: 'd2', pos: [18, 4.5], hp: 400, orientation: 'vertical' },
            // 3F 中间门（右侧路线）
            { id: 'd3', pos: [22, 8.5], hp: 400, orientation: 'vertical' },
            // 4F 中间门（左侧路线）
            { id: 'd4', pos: [18, 12.5], hp: 400, orientation: 'vertical' },
            // 5F 中间门（在L8顶部和L5底部之间）
            { id: 'd5', pos: [12, 16.5], hp: 400, orientation: 'vertical' },
            // 6F 中间门（左侧路线）- 30秒解锁
            { id: 'd6', pos: [18, 20.5], hp: 400, unlockTime: 30, orientation: 'vertical' },
            // 7F 中间门（右侧路线）
            { id: 'd7', pos: [22, 24.5], hp: 400, orientation: 'vertical' }
            // 8F 无门，直接通向撤离区
        ],

        // ========================================
        // 活板门（水平门，位于梯子口）
        // ========================================
        trapdoors: [
            { id: 't1', pos: [4, 4], hp: 150 },      // 2F 左侧梯子口
            { id: 't2', pos: [34, 8], hp: 150 },     // 3F 右侧梯子口
            { id: 't3', pos: [4, 12], hp: 150 },     // 4F 左侧梯子口
            { id: 't4', pos: [34, 16], hp: 150 },    // 5F 右侧梯子口
            { id: 't5', pos: [4, 20], hp: 150 },     // 6F 左侧梯子口
            { id: 't6', pos: [34, 24], hp: 150 },    // 7F 右侧梯子口
            { id: 't7', pos: [4, 28], hp: 150 }      // 8F 左侧梯子口
        ],

        // ========================================
        // 梯子（攀爬区域）
        // 之字形路线：左→右→左→右...
        // 混合设计：4F和6F有额外的中间梯子
        // ========================================
        ladders: [
            // 主路线梯子（之字形）
            { id: 'l1', pos: [5, 0.5], height: 4 },      // 1F→2F 左侧
            { id: 'l2', pos: [35, 4.5], height: 4 },     // 2F→3F 右侧
            { id: 'l3', pos: [5, 8.5], height: 4 },      // 3F→4F 左侧
            { id: 'l4', pos: [35, 12.5], height: 4 },    // 4F→5F 右侧
            { id: 'l5', pos: [5, 16.5], height: 4 },     // 5F→6F 左侧
            { id: 'l6', pos: [35, 20.5], height: 4 },    // 6F→7F 右侧
            { id: 'l7', pos: [5, 24.5], height: 4 }      // 7F→8F 左侧
        ],

        // ========================================
        // 特殊区域
        // ========================================
        specialZones: {
            // 撤离区（8F右侧）
            evacuation: { rect: [28, 28.5, 10, 3], color: 'blue' }
        },

        // ========================================
        // 出生点
        // ========================================
        spawns: {
            // 人类出生点（1F地面，4个位置）
            humans: [
                [15, 0.5],
                [18, 0.5],
                [21, 0.5],
                [24, 0.5]
            ],
            // 怪物玩家出生点（门外右侧）
            monsterPlayers: [
                [42, 0.5],
                [45, 0.5]
            ],
            // 杂兵出生点（门外右侧）
            monsterMinions: [42, 0.5]
        }
    },

    // ========================================
    // 地图数据 - Level_02_GridMap (网格关卡)
    // 4列 × 6行，每房间 10m × 3.5m
    // ========================================
    Map_Level2: {
        name: 'Level_02_GridMap',
        // 地图尺寸（米）
        dimensions: {
            width: 40,           // 4列 × 10m
            height: 21,          // 6行 × 3.5m
            floorHeight: 3.5,    // 标准层高
            roomWidth: 10        // 标准房间宽
        },

        // ========================================
        // 墙体与地板（静态碰撞体）
        // 网格系统：每格10m宽，3.5m高
        // ========================================
        walls: [
            // === 外墙 ===
            // 左侧外墙
            { id: 'w_left', rect: [0, 0, 0.5, 21], type: 'wall' },
            // 右侧外墙
            { id: 'w_right', rect: [39.5, 0, 0.5, 21], type: 'wall' },
            // 屋顶
            { id: 'w_roof', rect: [0, 21, 40, 0.5], type: 'roof' },
            
            // === Row 0 (1F) 地板 Y=0, 房间高度 Y=0.3~3.5 ===
            // 全部4列都有房间 [1R][2R][3R][4R]
            { id: 'w_floor_r0', rect: [0, 0, 40, 0.3], type: 'ground' },
            // 1F 房间分隔墙
            { id: 'w_r0_sep1', rect: [9.7, 0.3, 0.6, 3.2], type: 'wall' },   // 1F 1R | 2R
            // 1F 2R | 3R 有门 d_r0c2，不需要墙
            // 1F 3R | 4R 有门 d_r0c3，不需要墙
            
            // === Row 1 (2F) 地板 Y=3.5, 房间高度 Y=3.8~7.0 ===
            // [开放][1R][2R][3R] - Col 0 开放，1R 右侧有门
            { id: 'w_floor_r1', rect: [0, 3.5, 40, 0.3], type: 'floor' },
            // 2F 房间分隔墙
            // 2F 1R | 2R 有门 d_r1c2，不需要墙
            // 2F 2R | 3R 有门 d_r1c3，不需要墙
            
            // === Row 2 (3F) 地板 Y=7.0, 房间高度 Y=7.3~10.5 ===
            // [封闭][封闭][1R][2R] - Col 0-1 封闭（无地板）
            { id: 'w_floor_r2', rect: [19.7, 7.0, 20.3, 0.3], type: 'floor' },  // 与左墙对齐
            // 3F 房间分隔墙
            { id: 'w_r2_sep2', rect: [19.7, 7.3, 0.6, 3.2], type: 'wall' },  // 3F 封闭区 | 1R
            // 3F 1R | 2R 有门 d_r2c3，不需要墙
            
            // === Row 3 (4F) 地板 Y=10.5, 房间高度 Y=10.8~14.0 ===
            // [封闭][封闭][1R][2R] - Col 0-1 封闭（无地板）
            { id: 'w_floor_r3', rect: [19.7, 10.5, 20.3, 0.3], type: 'floor' },  // 与左墙对齐
            // 4F 房间分隔墙
            { id: 'w_r3_sep2', rect: [19.7, 10.8, 0.6, 3.2], type: 'wall' }, // 4F 封闭区 | 1R
            // 4F 1R | 2R 有门 d_r3c3，不需要墙
            
            // === Row 4 (5F) 地板 Y=14.0, 房间高度 Y=14.3~17.5 ===
            // [封闭][1R][2R][3R] - Col 0 封闭（无地板）
            { id: 'w_floor_r4', rect: [9.7, 14.0, 30.3, 0.3], type: 'floor' },  // 与左墙对齐
            // 5F 房间分隔墙
            { id: 'w_r4_sep1', rect: [9.7, 14.3, 0.6, 3.2], type: 'wall' },  // 5F 封闭区 | 1R
            // 5F 1R | 2R 有门 d_r4c2，不需要墙
            // 5F 2R | 3R 有门 d_r4c3，不需要墙
            
            // === Row 5 (6F) 地板 Y=17.5, 房间高度 Y=17.8~21 ===
            // 全部4列都有房间 [1R][2R][3R][4R]
            { id: 'w_floor_r5', rect: [0, 17.5, 40, 0.3], type: 'floor' },
            // 6F 无分隔墙（开放空间）
            
            // ========================================
            // 门框上方墙壁（填补门顶到天花板的空隙）
            // 门高2.5m，层高3.5m，地板0.3m，门框上方高度=0.7m
            // ========================================
            // 1F 门框上方 (门Y=0.3, 门顶Y=2.8, 天花板Y=3.5)
            { id: 'w_doorframe_r0c2', rect: [19.5, 2.8, 1.0, 0.7], type: 'wall' },  // X=20 门
            { id: 'w_doorframe_r0c3', rect: [29.5, 2.8, 1.0, 0.7], type: 'wall' },  // X=30 门
            // 2F 门框上方 (门Y=3.8, 门顶Y=6.3, 天花板Y=7.0)
            { id: 'w_doorframe_r1c2', rect: [19.5, 6.3, 1.0, 0.7], type: 'wall' },  // X=20 门
            { id: 'w_doorframe_r1c3', rect: [29.5, 6.3, 1.0, 0.7], type: 'wall' },  // X=30 门
            // 3F 门框上方 (门Y=7.3, 门顶Y=9.8, 天花板Y=10.5)
            { id: 'w_doorframe_r2c3', rect: [29.5, 9.8, 1.0, 0.7], type: 'wall' },  // X=30 门
            // 4F 门框上方 (门Y=10.8, 门顶Y=13.3, 天花板Y=14.0)
            { id: 'w_doorframe_r3c3', rect: [29.5, 13.3, 1.0, 0.7], type: 'wall' }, // X=30 门
            // 5F 门框上方 (门Y=14.3, 门顶Y=16.8, 天花板Y=17.5)
            { id: 'w_doorframe_r4c2', rect: [19.5, 16.8, 1.0, 0.7], type: 'wall' }, // X=20 门
            { id: 'w_doorframe_r4c3', rect: [29.5, 16.8, 1.0, 0.7], type: 'wall' }  // X=30 门
        ],

        // ========================================
        // 门（可交互/可破坏）
        // 暂时全部使用普通门，后续添加钥匙系统
        // ========================================
        doors: [
            // Row 0 (1F), X=20 - 1F 2R | 3R - 普通门 (D1)
            { id: 'd_r0c2', pos: [20, 0.3], hp: 400, unlockTime: 1, orientation: 'vertical' },
            // Row 0 (1F), X=30 - 1F 3R | 4R
            { id: 'd_r0c3', pos: [30, 0.3], hp: 400, unlockTime: 1, orientation: 'vertical' },
            
            // Row 1 (2F), X=20 - 2F 1R | 2R
            { id: 'd_r1c2', pos: [20, 3.8], hp: 400, unlockTime: 1, orientation: 'vertical' },
            // Row 1 (2F), X=30 - 2F 2R | 3R - 黄色钥匙门 (D4)
            { id: 'd_r1c3', pos: [30, 3.8], hp: 400, unlockTime: 1, orientation: 'vertical',
              doorType: 'key', keyType: 'yellow', keyUnlockTime: 1.0 },
            
            // Row 2 (3F), X=30 - 3F 1R | 2R - 金币门
            { id: 'd_r2c3', pos: [30, 7.3], hp: 400, unlockTime: 1, orientation: 'vertical',
              doorType: 'coin', coinRequired: 12, coinConsumeRate: 0.2 },
            
            // Row 3 (4F), X=30 - 4F 1R | 2R - 蓝色钥匙门 (D6)
            { id: 'd_r3c3', pos: [30, 10.8], hp: 400, unlockTime: 1, orientation: 'vertical',
              doorType: 'key', keyType: 'blue', keyUnlockTime: 1.0 },
            
            // Row 4 (5F), X=20 - 5F 1R | 2R - 红色钥匙门
            { id: 'd_r4c2', pos: [20, 14.3], hp: 400, unlockTime: 1, orientation: 'vertical',
              doorType: 'key', keyType: 'red', keyUnlockTime: 1.0 },
            // Row 4 (5F), X=30 - 5F 2R | 3R
            { id: 'd_r4c3', pos: [30, 14.3], hp: 400, unlockTime: 1, orientation: 'vertical' }
        ],

        // ========================================
        // 活板门（暂无）
        // ========================================
        trapdoors: [],

        // ========================================
        // 梯子（攀爬区域）
        // 梯子放在房间中央 (X = Col*10 + 5)
        // 梯子底端对齐所在楼层地板顶部，顶端对齐上层地板顶部
        // 高度 = 3.5m（上层地板顶部 - 本层地板顶部）
        // ========================================
        ladders: [
            // 1F→2F 梯子（底端Y=0.3，顶端Y=3.8，高度=3.5）
            // l_r0c0 已删除（1F1R封闭）
            { id: 'l_r0c3', pos: [35, 0.3], height: 3.5, oneWay: 'up' },     // Col 3: L2 单向向上
            // 1F 3R → 2F 2R 单向梯子（只能向下爬）
            { id: 'l_r0c2_oneway', pos: [23, 0.3], height: 3.5, oneWay: 'down' },  // 单向向下
            
            // 2F→3F 梯子（底端Y=3.8，顶端Y=7.3，高度=3.5）- 需要signal_1解锁
            { id: 'l_r1c2', pos: [25, 3.8], height: 3.5, lockedBy: 'signal_1' },     // Col 2: L3
            
            // 3F→4F 梯子（底端Y=7.3，顶端Y=10.8，高度=3.5）- 需要signal_3解锁
            { id: 'l_r2c3', pos: [35, 7.3], height: 3.5, lockedBy: 'signal_3' },     // Col 3: L4
            
            // 4F→5F 梯子（底端Y=10.8，顶端Y=14.3，高度=3.5）- 位于4F 4R房间，需要signal_2解锁
            { id: 'l_r3c3', pos: [39, 10.8], height: 3.5, lockedBy: 'signal_2' },    // L5 移至4F4R房间右侧
            
            // 5F→6F 梯子（底端Y=14.3，顶端Y=17.8，高度=3.5）- 需要signal_4解锁
            { id: 'l_r4c1', pos: [15, 14.3], height: 3.5, lockedBy: 'signal_4' }     // Col 1: L6
            // L7 已移除（6F 无梯子）
        ],

        // ========================================
        // 房间布局（用于 Dev 模式显示）
        // 每行是一个楼层，true 表示有房间，false 表示封闭
        // ========================================
        rooms: [
            // Row 0 (1F): 全部4个房间存在
            // [1R, 2R, 3R, 4R]
            [true, true, true, true],
            // Row 1 (2F): 1R开放（无左墙），2R-4R存在
            // [1R开放, 2R, 3R, 4R]
            ['open', true, true, true],
            // Row 2 (3F): 1R-2R封闭（无地板），3R-4R存在
            // [1R封闭, 2R封闭, 3R, 4R]
            ['closed', 'closed', true, true],
            // Row 3 (4F): 1R-2R封闭（无地板），3R-4R存在
            // [1R封闭, 2R封闭, 3R, 4R]
            ['closed', 'closed', true, true],
            // Row 4 (5F): 1R封闭，2R-4R存在
            // [1R封闭, 2R, 3R, 4R]
            ['closed', true, true, true],
            // Row 5 (6F): 全部4个房间存在
            // [1R, 2R, 3R, 4R]
            [true, true, true, true]
        ],

        // ========================================
        // 特殊区域
        // ========================================
        specialZones: {
            // 撤离区 (Row 5, Col 3) - X: 30-40, Y: 17.8-21 (6F 4R)
            evacuation: { rect: [30, 17.8, 10, 3], color: 'blue' },
            // Boss房 (Row 5, Col 0) - 暂时只是标记
            bossRoom: { rect: [0, 17.8, 10, 3], color: 'red' }
        },

        // ========================================
        // 出生点
        // ========================================
        spawns: {
            // 人类出生点（Row 1, Col 0 房间内 - 2F1R）
            humans: [
                [3, 3.8],
                [5, 3.8],
                [7, 3.8],
                [5, 3.8]
            ],
            // 怪物玩家出生点（暂不使用）
            monsterPlayers: [],
            // 杂兵出生点（暂不使用）
            monsterMinions: []
        },

        // ========================================
        // 宝箱位置（基于设计图）
        // ========================================
        chests: [
            // Row 0 (1F) - L2在X=35，1F1R已封闭
            // C3(14.7)已替换为信号发射器, C1(7.5)已删除（1F1R封闭）
            { pos: [11.2, 0.3], room: 'r0c1' },  // C2
            { pos: [17.3, 0.3], room: 'r0c1' },  // C4
            { pos: [21.5, 0.3], room: 'r0c2' }, { pos: [27.2, 0.3], room: 'r0c2' },
            { pos: [31.8, 0.3], room: 'r0c3' }, { pos: [37.3, 0.3], room: 'r0c3' },
            
            // Row 1 (2F) - L3在X=25
            { pos: [11.5, 3.8], room: 'r1c1' }, { pos: [17.8, 3.8], room: 'r1c1' },
            { pos: [21.3, 3.8], room: 'r1c2' }, { pos: [28.6, 3.8], room: 'r1c2' },  // C12 右移1m
            { pos: [33.2, 3.8], room: 'r1c3' },  // 移除X=37.5宝箱，改为信号发射器
            
            // Row 2 (3F) - L4在X=35, X=37.8位置改为信号发射器, X=27.4位置改为掩体
            { pos: [21.8, 7.3], room: 'r2c2' },
            { pos: [32.5, 7.3], room: 'r2c3' },
            
            // Row 3 (4F) - L5在X=22
            // C19(24.5)和C22(37.2)已替换为信号发射器
            { pos: [27.3, 10.8], room: 'r3c2' },
            { pos: [33.1, 10.8], room: 'r3c3' },
            
            // Row 4 (5F) - L6在X=15
            // C28(37.1)已替换为信号发射器
            { pos: [11.3, 14.3], room: 'r4c1' }, { pos: [17.6, 14.3], room: 'r4c1' },
            { pos: [21.8, 14.3], room: 'r4c2' }, { pos: [27.5, 14.3], room: 'r4c2' },
            { pos: [33.4, 14.3], room: 'r4c3' }
            // Row 5 (6F) 无宝箱
        ],
        
        // ========================================
        // 信号发射器位置（撤离区开启条件）
        // 原宝箱 C3, C19, C22, C28 替换为信号发射器
        // Y坐标 = 楼层 * 3.5（floorHeight）+ 0.3（地板顶部偏移）
        // ========================================
        signalTransmitters: [
            { id: 'signal_1', pos: [38.5, 3.8], room: 'r1c3', floor: 2 },    // 2F 4R: 1 * 3.5 + 0.3 = 3.8
            { id: 'signal_2', pos: [24.5, 10.8], room: 'r3c2', floor: 4 },   // 4F: 3 * 3.5 + 0.3 = 10.8
            { id: 'signal_3', pos: [37.8, 7.3], room: 'r2c3', floor: 3 },    // 3F: 2 * 3.5 + 0.3 = 7.3 (原chest16位置)
            { id: 'signal_4', pos: [37.1, 14.3], room: 'r4c3', floor: 5 }    // 5F: 4 * 3.5 + 0.3 = 14.3
        ],

        // ========================================
        // 钥匙位置
        // ========================================
        keys: [
            // 1F 3R (X=20~30) 放置黄钥匙（从1F 2R移动过来）
            // 避开宝箱 X=21.5 和 X=27.2
            { id: 'key_yellow_1', type: 'yellow', pos: [24, 0.8], room: 'r0c2' },
            
            // 3F 2R (X=30~40) 放置蓝钥匙
            // 避开宝箱 X=32.5 和 X=37.8，避开梯子L4 X=35
            { id: 'key_blue_1', type: 'blue', pos: [34, 7.8], room: 'r2c3' },
            
            // 5F 3R (X=30~40) 放置红钥匙
            { id: 'key_red_1', type: 'red', pos: [35, 14.8], room: 'r4c3' }
        ],

        // ========================================
        // 掩体位置
        // ========================================
        covers: [
            // 2F 2R (X=10~20) 放置掩体
            { id: 'cover_2f_2r', pos: [15, 3.8], floor: 2 },    // X=15
            // 3F 3R (X=20~30) 放置掩体 - 原chest14位置
            { id: 'cover_3f_3r', pos: [27.4, 7.3], floor: 3 },  // X=27.4
            // 6F 3R (X=20~30) 放置掩体 - B2
            { id: 'cover_6f_3r', pos: [29, 17.8], floor: 6 }    // 原25，右移4m
        ],

        // ========================================
        // 怪物出生点（每个房间左右各1个）
        // 左端 = 房间左边界 + 1米, 右端 = 房间右边界 - 1米
        // Y坐标 = 楼层地板顶部 - 0.1（略低于地板顶部，确保碰撞检测正确）
        // ========================================
        monsterSpawnPoints: [
            // 精简后的怪物出生点（仅保留5个关键位置）
            { id: 'sp_2f_1r_l', room: { floor: 2, col: 0 }, pos: [1, 3.7] },    // SP7: 2F1R左
            { id: 'sp_3f_3r_l', room: { floor: 3, col: 2 }, pos: [21, 7.2] },   // SP15: 3F3R左
            { id: 'sp_4f_3r_l', room: { floor: 4, col: 2 }, pos: [21, 10.7] },  // SP19: 4F3R左
            { id: 'sp_5f_4r_r', room: { floor: 5, col: 3 }, pos: [39, 14.2] },  // SP28: 5F4R右
            { id: 'sp_6f_2r_r', room: { floor: 6, col: 1 }, pos: [19, 17.8] }   // SP32: 6F2R右
        ]
    },

    // ========================================
    // 回合系统配置 (Level 2)
    // ========================================
    WaveSystem: {
        enabled: true,                    // 是否启用回合系统
        prepareTime: 5,                   // 开局准备时间（秒）
        waveCountdown: 15,                // 每回合倒计时（秒）
        spawnInterval: 0.3,               // 怪物生成间隔（秒）
        // 怪物数量公式：存活玩家数 × 回合数 × 倍率
        monsterMultiplier: 4,             // 怪物数量倍率
        // 出生点选择
        spawnPointCount: 2,               // 选择的出生点数量
        excludeCameraView: true,          // 排除摄像头可见范围
        spawnFloorRange: 2,               // 出生点楼层范围（玩家楼层 ±N 层）
        spawnWeights: {
            sameFloor: 50,                // 同楼层权重 (50%)
            adjacentFloor: 35,            // ±1层权重 (35%)
            fartherFloor: 15              // ±2层权重 (15%)
        },
        // UI配置
        ui: {
            radius: 40,                   // 圆形UI半径
            ringWidth: 6,                 // 环形进度条宽度
            prepareColor: '#ffaa00',      // 准备阶段颜色（橙色）
            countdownColor: '#ff4444',    // 倒计时颜色（红色）
            clearColor: '#44ff44',        // 清完怪颜色（绿色）
            textColor: '#ffffff'          // 文字颜色
        }
    },

    // ========================================
    // 游戏状态枚举
    // ========================================
    GameState: {
        LOADING: 'loading',
        MENU: 'menu',
        LEVEL_SELECT: 'level_select',    // 关卡选择
        FACTION_SELECT: 'faction_select',
        PLAYING: 'playing',
        PAUSED: 'paused',
        VICTORY: 'victory',
        DEFEAT: 'defeat'
    },
    
    // ========================================
    // 关卡配置
    // ========================================
    Levels: {
        // 当前选中的关卡ID（默认为2，即病毒大逃杀）
        currentLevel: 2,
        
        // 当前关卡的楼层高度（游戏启动时自动设置）
        // 由 Game.startGame() 根据当前关卡动态设置
        currentFloorHeight: 3.5,
        
        // 关卡列表
        list: [
            {
                id: 1,
                name: 'Level 1',
                subtitle: '测试关卡',
                description: '（已弃用）',
                unlocked: false,  // 禁用入口
                // 使用默认地图配置
                useDefaultMap: true
            },
            {
                id: 2,
                name: '病毒大逃杀',
                subtitle: 'Virus Escape',
                description: '四人合作横板搜打撤',
                unlocked: true,
                // 使用自定义地图配置
                useDefaultMap: false,
                mapConfig: null
            }
        ]
    },

    // ========================================
    // 实体状态枚举
    // ========================================
    EntityState: {
        ALIVE: 'alive',
        DEAD: 'dead',
        RESPAWNING: 'respawning',
        TRANSFORMING: 'transforming'  // 人类转化为僵尸中
    },

    // ========================================
    // 门状态枚举
    // ========================================
    DoorState: {
        CLOSED: 'closed',
        OPEN: 'open',
        BROKEN: 'broken'
    },

    // ========================================
    // AI 设置
    // ========================================
    AI: {
        // 人类AI基础设置
        human: {
            retreatHpThreshold: 30,   // HP低于此值时优先撤退
            groupDistance: 5,         // 抱团距离（米）
            reactionTime: 0.3,        // 反应时间（秒）
            spreadDistance: 2,        // 分散站位最小距离（米）
            retreatSpeed: 0.5,        // 边打边退速度倍率
            coverFireRange: 8,        // 掩护射击范围（米）
            dangerDistance: 3         // 危险距离，触发边打边退（米）
        },
        
        // 人类AI性格模板
        humanPersonalities: [
            {
                name: '领队型',
                icon: '🦁',
                bravery: 0.9,         // 勇敢值：高
                teamwork: 0.5,        // 团队意识：中
                style: 'aggressive',  // 风格：急躁
                waitTime: 1,          // 等待队友时间（秒）
                role: 'vanguard'      // 角色：先锋
            },
            {
                name: '掩护型',
                icon: '🛡️',
                bravery: 0.6,         // 勇敢值：中
                teamwork: 0.9,        // 团队意识：高
                style: 'steady',      // 风格：稳重
                waitTime: 4,          // 等待队友时间（秒）
                role: 'support'       // 角色：掩护
            },
            {
                name: '谨慎型',
                icon: '🐰',
                bravery: 0.4,         // 勇敢值：低
                teamwork: 0.6,        // 团队意识：中
                style: 'cautious',    // 风格：谨慎
                waitTime: 2,          // 等待队友时间（秒）
                role: 'follower'      // 角色：跟随
            }
        ],
        
        // AI状态图标配置
        stateIcons: {
            alert: { icon: '❗', color: '#ff9800', name: '警戒' },
            aiming: { icon: '🎯', color: '#f44336', name: '瞄准' },
            fleeing: { icon: '🏃', color: '#9c27b0', name: '逃跑' },
            covering: { icon: '🛡️', color: '#2196f3', name: '掩护' },
            waiting: { icon: '⏳', color: '#ff9800', name: '等待' },
            climbing: { icon: '🪜', color: '#8bc34a', name: '攀爬' },
            unlocking: { icon: '🔓', color: '#ffc107', name: '解锁' },
            safe: { icon: '✓', color: '#4caf50', name: '安全' }
        },
        
        // 怪物玩家AI
        monsterPlayer: {
            chaseRange: 15,           // 追击范围（米）
            patrolSpeed: 2.0,         // 巡逻速度（米/秒）
            aggroRange: 10            // 仇恨范围（米）
        },
        // 杂兵AI
        minion: {
            detectRange: 8,           // 探测范围（米）
            pathfindingInterval: 0.5  // 寻路更新间隔（秒）
        },
        
        // Level 2 人类AI队友配置
        humanLevel2: {
            // 战斗相关
            fleeDistance: 2,           // 触发逃命的距离（米）
            safeDistance: 5,           // 安全距离（脱离逃命）
            visionRange: 10,           // 视野范围（米）
            idealCombatDistance: 5,    // 理想战斗距离（风筝）
            
            // 撤离相关
            aggressiveRange: 12,       // 激进模式活动范围（米）
            urgentEvacTime: 10,        // 紧急撤离倒计时阈值（秒）
            lowHealthThreshold: 0.3,   // 低血量阈值（30%）
            
            // 掩护队友
            allyDangerEnemyCount: 2,   // 队友被围攻的敌人数量阈值
            allyLowHealthThreshold: 0.3, // 队友低血量阈值
            coverDistance: 3,          // 掩护站位距离（米）
            
            // 人性化
            idleIntervalMin: 10,       // 随机停顿间隔最小值（秒）
            idleIntervalMax: 15,       // 随机停顿间隔最大值（秒）
            idleDurationMin: 1,        // 停顿时长最小值（秒）
            idleDurationMax: 2,        // 停顿时长最大值（秒）
            suboptimalChance: 0.2,     // 次优选择概率
            
            // 战斗后警戒
            alertDuration: 2.5,        // 战斗结束后警戒时间（秒）
            
            // 修理掩体
            repairRange: 2             // 修理掩体的触发范围（米）
        }
    },

    // ========================================
    // 撤离倒计时配置
    // ========================================
    Evacuation: {
        countdownDuration: 45,   // 撤离倒计时（秒）
        ringRadius: 60,          // 倒计时环半径（像素）
        ringWidth: 8,            // 倒计时环宽度（像素）
        ringColor: '#4caf50',    // 倒计时环颜色
        textColor: '#ffffff',    // 数字颜色
        backgroundColor: 'rgba(0, 0, 0, 0.7)'
    },

    // ========================================
    // 视觉特效配置
    // ========================================
    Effects: {
        // 枪口闪光 [B. 更大枪口闪光]
        muzzleFlash: {
            duration: 0.12,      // 持续时间（加长）
            radius: 15,          // 半径（像素）- 加大
            innerRadius: 8,      // 内圈半径
            color: '#ffeb3b',    // 颜色
            glowColor: '#fff8e1', // 发光颜色
            glowRadius: 25       // 发光范围
        },
        // 枪口火焰粒子 [C. 更多粒子]
        muzzleParticles: {
            count: 12,           // 粒子数量（翻倍+）
            speed: 120,          // 粒子速度（加快）
            duration: 0.2,       // 持续时间（加长）
            colors: ['#ffeb3b', '#ff9800', '#ff5722', '#ffffff']  // 火焰颜色（加白色）
        },
        // 命中闪白
        hitFlash: {
            duration: 0.12,      // 持续时间（加长）
            color: '#ffffff'     // 颜色
        },
        // 命中火花 [C. 更多粒子]
        hitSparks: {
            count: 12,           // 火花数量（翻倍）
            speed: 150,          // 火花速度（加快）
            duration: 0.25,      // 持续时间（加长）
            color: '#ffeb3b'     // 火花颜色
        },
        // 命中点闪光 [D. 命中点闪光] - 新增
        impactFlash: {
            duration: 0.15,      // 持续时间
            radius: 20,          // 半径（像素）
            color: '#ffffff',    // 颜色
            ringCount: 2         // 光环数量
        },
        // 血液粒子（怪物绿血）[C. 更多粒子]
        bloodParticles: {
            count: 15,           // 粒子数量（接近翻倍）
            speed: 80,           // 粒子速度（加快）
            duration: 0.4,       // 持续时间（加长）
            colorMonster: '#7cb342',  // 怪物血液颜色（绿色）
            colorHuman: '#e53935'     // 人类血液颜色（红色）
        },
        // 子弹拖尾 [E. 子弹拖尾增强] - 新增
        bulletTrail: {
            width: 4,            // 拖尾宽度（像素）- 保持原大小
            glowWidth: 8,        // 发光宽度 - 保持原大小
            bulletHeadSize: 18,  // 弹头大小（像素）- 3倍大
            color: '#ffeb3b',    // 主颜色
            glowColor: '#fff59d', // 发光颜色
            fadeLength: 0.3      // 淡出长度比例
        },
        // 射手后座 [F. 射手后座表现] - 新增
        shooterRecoil: {
            distance: 0.15,      // 后座距离（米）
            duration: 0.1,       // 后座持续时间
            recovery: 0.15       // 恢复时间
        },
        // 射击屏幕震动 [A. 射击屏幕震动] - 新增
        shootShake: {
            intensity: 0.05,     // 震动强度（米）
            duration: 0.08       // 震动持续时间
        },
        // 怪物近战攻击效果
        monsterMelee: {
            // 怪物玩家攻击效果（更强）
            player: {
                arcRadius: 60,       // 挥击弧形半径（像素）
                arcColor: '#ff2222', // 弧形颜色（更鲜红）
                trailCount: 3,       // 残影数量
                duration: 0.25       // 持续时间
            },
            // 杂兵攻击效果（较弱）
            minion: {
                arcRadius: 40,       // 挥击弧形半径（像素）
                arcColor: '#ff6666', // 弧形颜色（较淡）
                trailCount: 2,       // 残影数量
                duration: 0.2        // 持续时间
            },
            // 命中冲击波
            impactWave: {
                enabled: true,
                radius: 30,          // 冲击波半径
                duration: 0.2,       // 持续时间
                color: '#ff4444'     // 颜色
            },
            // 被攻击屏幕震动（轻微）
            hitShake: {
                playerIntensity: 0.08,   // 怪物玩家攻击震动强度
                minionIntensity: 0.04,   // 杂兵攻击震动强度
                duration: 0.1            // 震动持续时间
            }
        },
        // 击退效果
        knockback: {
            // 杂兵被子弹击中
            minion: {
                distance: 0.5,   // 击退距离（米）
                duration: 0.2    // 击退持续时间（秒）
            },
            // 怪物玩家被子弹击中
            monsterPlayer: {
                distance: 0.5,   // 击退距离（米）
                duration: 0.2    // 击退持续时间（秒）
            },
            // 人类被怪物玩家攻击时（杂兵攻击不击退）
            human: {
                distance: 1.0,   // 击退距离（米）
                duration: 0.5    // 击退持续时间（秒）
            },
            // 撞击碰撞效果
            collision: {
                bounceRatio: 0.5,    // 反弹距离比例（击退距离的一半）
                bounceDuration: 0.2, // 反弹持续时间（秒）
                // 撞击火花
                sparks: {
                    count: 8,        // 火花数量
                    speed: 100,      // 火花速度（像素/秒）
                    duration: 0.3,   // 持续时间
                    colorDoor: '#ffaa00',   // 撞门火花颜色（金色）
                    colorWall: '#888888'    // 撞墙火花颜色（灰色）
                },
                // 冲击波
                shockwave: {
                    radius: 25,      // 冲击波半径（像素）
                    duration: 0.2,   // 持续时间
                    colorDoor: '#ffcc00',   // 撞门冲击波颜色
                    colorWall: '#aaaaaa'    // 撞墙冲击波颜色
                },
                // 屏幕震动
                screenShake: {
                    intensity: 0.06, // 震动强度
                    duration: 0.1    // 震动持续时间
                }
            }
        },
        // 命中停顿（hitlag）- 仅玩家射击时生效
        hitlag: {
            duration: 0.04,      // 停顿时间（秒）- 降低强度
            enabled: true,       // 是否启用
            deathDuration: 0.1   // 死亡时更长的停顿
        },
        // 连射节奏感 [H. 连射节奏感] - 新增
        fireRateVariation: {
            enabled: true,       // 是否启用
            variance: 0.05       // 射击间隔随机变化比例 (±5%)
        },
        // 死亡爆散粒子
        deathExplosion: {
            particleCount: 20,   // 粒子数量
            speed: 150,          // 粒子速度
            duration: 0.6,       // 持续时间
            gravity: 200,        // 重力影响
            colorHuman: ['#e53935', '#ff5722', '#ff8a65'],  // 人类死亡颜色
            colorMonster: ['#7cb342', '#8bc34a', '#aed581'] // 怪物死亡颜色
        },
        // 门破坏粒子
        doorBreak: {
            particleCount: 12,   // 粒子数量
            duration: 0.5,       // 持续时间
            speed: 150,          // 粒子速度
            color: '#8d6e63'     // 粒子颜色
        },
        // 复活光柱
        respawnBeam: {
            duration: 0.5,       // 光柱持续时间
            width: 30,           // 光柱宽度（像素）
            color: '#ff5722'     // 光柱颜色（橙红色）
        },
        // 换弹特效
        reload: {
            particleCount: 4,    // 粒子数量
            duration: 0.3        // 持续时间
        },
        // 倒计时闪烁（最后60秒）
        countdown: {
            flashThreshold: 60,  // 开始闪烁的秒数
            flashSpeed: 2        // 闪烁频率
        }
    },

    // ========================================
    // 音效配置（Web Audio API 合成）
    // ========================================
    Audio: {
        enabled: true,           // 默认开启
        masterVolume: 0.5,       // 主音量
        // 合成音效参数
        synth: {
            // [I. 射击音效加强] - 更有冲击力的枪声
            shoot: { type: 'gunshot', duration: 0.15, frequency: 80, layers: 3 },
            shootEcho: { type: 'noise', duration: 0.3, frequency: 60 },  // [K. 环境回响]
            // [J. 命中音效分层] - 不同命中音效
            hit: { type: 'sine', duration: 0.12, frequency: 600 },
            hitMonster: { type: 'impact', duration: 0.1, frequency: 300 },  // 击中怪物（肉感）
            hitMonsterHeavy: { type: 'noise', duration: 0.15, frequency: 200 },  // 重击怪物
            hitArmor: { type: 'noise', duration: 0.08, frequency: 800 },  // 击中护甲感
            monsterHurt: { type: 'sawtooth', duration: 0.2, frequency: 120 },  // 怪物受伤叫声（更低沉）
            emptyClip: { type: 'square', duration: 0.15, frequency: 300 },
            reload: { type: 'sine', duration: 0.3, frequency: 400 },
            respawn: { type: 'sine', duration: 0.4, frequency: 220 },  // 复活音效
            doorOpen: { type: 'sawtooth', duration: 0.2, frequency: 300 },
            doorClose: { type: 'sawtooth', duration: 0.2, frequency: 250 },
            doorBreak: { type: 'noise', duration: 0.4, frequency: 100 },
            doorUnlock: { type: 'melody', notes: [440, 554, 659] },  // 门解锁音效 - 上升旋律
            // 撞击音效
            impactDoor: { type: 'impact', duration: 0.15, frequency: 400 },   // 撞门 - 金属感
            impactWall: { type: 'noise', duration: 0.12, frequency: 150 },    // 撞墙 - 沉闷
            heartbeat: { type: 'sine', duration: 0.3, frequency: 60 },
            countdown: { type: 'sine', duration: 0.1, frequency: 880 },
            evacuateBeep: { type: 'sine', duration: 0.2, frequency: 660 },
            victory: { type: 'melody', notes: [523, 659, 784, 1047] },
            defeat: { type: 'melody', notes: [440, 392, 349, 330] },
            // 脚步声
            footstepFloor: { type: 'noise', duration: 0.05, frequency: 100 },   // 地板脚步
            footstepLadder: { type: 'noise', duration: 0.08, frequency: 300 },  // 梯子脚步（更清脆）
            // 近战音效 [H. 更有力的挥击声]
            meleeSwoosh: { type: 'swoosh', duration: 0.15, frequency: 200 },    // 怪物挥击（低沉有力）
            meleeSwooshHeavy: { type: 'swoosh', duration: 0.2, frequency: 100 }, // 怪物玩家挥击（更重）
            meleeImpact: { type: 'impact', duration: 0.12, frequency: 150 },    // [I. 肉击命中声]
            monsterRoar: { type: 'roar', duration: 0.3, frequency: 80 },        // [J. 怪物咆哮]
            // 死亡音效
            deathHuman: { type: 'melody', notes: [440, 330, 220] },             // 人类死亡 - 下降旋律
            deathMonster: { type: 'sawtooth', duration: 0.4, frequency: 80 },   // 怪物死亡 - 低沉咆哮
            // 金币音效
            coin: { type: 'melody', notes: [880, 1108, 1318] },                 // 金币拾取 - 清脆上升旋律
            coinSpawn: { type: 'melody', notes: [523, 784] },                   // 金币生成 - 清脆弹出音 (C-G)
            // 钥匙音效
            keyPickup: { type: 'melody', notes: [523, 659, 784, 1047] }         // 钥匙拾取 - 更华丽的上升旋律 (C-E-G-C)
        }
    }
};

// 注意：为了支持数值编辑器，CONFIG 不再被冻结
// 如果需要防止意外修改，请在生产环境中取消此注释
/*
if (typeof Object.freeze === 'function') {
    // 深度冻结对象
    (function deepFreeze(obj) {
        Object.keys(obj).forEach(function(key) {
            if (typeof obj[key] === 'object' && obj[key] !== null) {
                deepFreeze(obj[key]);
            }
        });
        return Object.freeze(obj);
    })(CONFIG);
}
*/

console.log('[Config] 配置加载完成');

