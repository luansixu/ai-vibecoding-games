/**
 * ============================================
 * 生化大逃杀 - 火柴人骨骼动画系统 V2
 * Bio-Escape Stick Figure Animation System
 * ============================================
 * 使用简单骨骼插值实现火柴人动画
 * 支持：双手持枪、背枪奔跑、后坐力动画
 */

var StickFigure = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 骨骼定义
    // ========================================
    
    // 缩放因子（调整整体大小）
    var SCALE = 2.8;
    
    // 基础骨骼结构（相对于角色脚底中心点）
    // 设计高度约32像素（未缩放），缩放后约90像素
    var BASE_SKELETON_RAW = {
        head: { x: 0, y: -30 },       // 头部中心
        neck: { x: 0, y: -24 },       // 颈部
        shoulder: { x: 0, y: -20 },   // 肩膀中心
        leftShoulder: { x: -5, y: -20 },
        rightShoulder: { x: 5, y: -20 },
        leftElbow: { x: -8, y: -14 },
        rightElbow: { x: 8, y: -14 },
        leftHand: { x: -10, y: -10 },
        rightHand: { x: 10, y: -10 },
        hip: { x: 0, y: -10 },        // 髋部
        leftHip: { x: -3, y: -10 },
        rightHip: { x: 3, y: -10 },
        leftKnee: { x: -4, y: -5 },
        rightKnee: { x: 4, y: -5 },
        leftFoot: { x: -5, y: 0 },
        rightFoot: { x: 5, y: 0 }
    };
    
    // 应用缩放的骨骼
    var BASE_SKELETON = {};
    for (var joint in BASE_SKELETON_RAW) {
        BASE_SKELETON[joint] = {
            x: BASE_SKELETON_RAW[joint].x * SCALE,
            y: BASE_SKELETON_RAW[joint].y * SCALE
        };
    }

    // 身体部位尺寸
    var BODY_PARAMS = {
        headRadius: 5 * SCALE,        // 头部半径（缩小到2/3）
        lineWidth: 10,                // 线条粗细（人类/杂兵）- 加粗到2倍
        lineWidthMonster: 12,         // 线条粗细（怪物玩家）- 加粗到2倍
        eyeSize: 3,                   // 眼睛大小
        eyeSpacing: 3                 // 眼睛间距（配合小头调整）
    };

    // 枪械参数
    var GUN_PARAMS = {
        length: 24 * SCALE,           // 枪总长度
        bodyWidth: 4 * SCALE,         // 枪身宽度
        barrelLength: 10 * SCALE,     // 枪管长度
        barrelWidth: 2 * SCALE,       // 枪管宽度
        stockLength: 8 * SCALE,       // 枪托长度
        stockWidth: 3 * SCALE,        // 枪托宽度
        gripHeight: 5 * SCALE,        // 握把高度
        sightHeight: 3 * SCALE        // 瞄具高度
    };

    // ========================================
    // 动画关键帧定义
    // ========================================

    var ANIMATIONS = {
        // ============ 待机动画 - 极其轻微的呼吸 ============
        idle: {
            duration: 2.0,
            loop: true,
            gunMode: 'lowered',  // 枪自然下垂
            frames: [
                { // 帧0：正常 - 右手持枪下垂
                    offset: { y: 0 },
                    joints: {
                        rightHand: { dx: 4, dy: 2 },
                        rightElbow: { dx: 2, dy: 0 }
                    }
                },
                { // 帧1：吸气微微上升
                    offset: { y: -0.5 },
                    joints: {
                        shoulder: { dx: 0, dy: -0.3 },
                        rightHand: { dx: 4, dy: 1.5 },
                        rightElbow: { dx: 2, dy: -0.3 }
                    }
                },
                { // 帧2：恢复
                    offset: { y: 0 },
                    joints: {
                        rightHand: { dx: 4, dy: 2 },
                        rightElbow: { dx: 2, dy: 0 }
                    }
                },
                { // 帧3：呼气微微下降
                    offset: { y: 0.5 },
                    joints: {
                        shoulder: { dx: 0, dy: 0.3 },
                        rightHand: { dx: 4, dy: 2.5 },
                        rightElbow: { dx: 2, dy: 0.3 }
                    }
                }
            ]
        },

        // ============ 奔跑动画 - 全新设计 ============
        // 设计原则：
        // 1. 身体前倾约15度
        // 2. 肘关节始终在肩-手连线的外侧弯曲
        // 3. 膝盖始终在髋-脚连线的前侧弯曲
        // 4. 支撑腿在身体下方，摆动腿向后蹬
        run: {
            duration: 0.5,
            loop: true,
            gunMode: 'back',  // 枪背在背上
            frames: [
                { // === 帧1：右腿支撑着地，左腿后蹬 ===
                    offset: { y: 0 },
                    joints: {
                        // -- 身体前倾约15度 --
                        head: { dx: 3, dy: 1 },
                        neck: { dx: 2, dy: 1 },
                        shoulder: { dx: 2, dy: 0 },
                        leftShoulder: { dx: 2, dy: 0 },
                        rightShoulder: { dx: 2, dy: 0 },
                        hip: { dx: 1, dy: 0 },
                        leftHip: { dx: 1, dy: 0 },
                        rightHip: { dx: 1, dy: 0 },
                        
                        // -- 左臂前摆（肘弯曲向外）--
                        leftHand: { dx: 10, dy: -4 },     // 手向前上
                        leftElbow: { dx: 4, dy: -6 },     // 肘在肩手之间，向外弯
                        
                        // -- 右臂后摆（肘弯曲向外）--
                        rightHand: { dx: -2, dy: 4 },     // 手向后下
                        rightElbow: { dx: 2, dy: 0 },     // 肘在肩手之间
                        
                        // -- 右腿支撑（膝微弯）--
                        rightFoot: { dx: 0, dy: 0 },      // 脚在身体正下方
                        rightKnee: { dx: 2, dy: 1 },      // 膝盖微向前弯
                        
                        // -- 左腿后蹬（膝弯曲）--
                        leftFoot: { dx: -8, dy: -2 },     // 脚向后蹬
                        leftKnee: { dx: -2, dy: 2 }       // 膝盖弯曲
                    }
                },
                { // === 帧2：腾空过渡 ===
                    offset: { y: -3 },
                    joints: {
                        // -- 身体保持前倾 --
                        head: { dx: 3, dy: 1 },
                        neck: { dx: 2, dy: 1 },
                        shoulder: { dx: 2, dy: 0 },
                        leftShoulder: { dx: 2, dy: 0 },
                        rightShoulder: { dx: 2, dy: 0 },
                        hip: { dx: 1, dy: 0 },
                        leftHip: { dx: 1, dy: 0 },
                        rightHip: { dx: 1, dy: 0 },
                        
                        // -- 手臂中间位置 --
                        leftHand: { dx: 4, dy: 0 },
                        leftElbow: { dx: 2, dy: -2 },
                        rightHand: { dx: 4, dy: 0 },
                        rightElbow: { dx: 2, dy: -2 },
                        
                        // -- 双腿收起 --
                        rightFoot: { dx: -2, dy: -3 },
                        rightKnee: { dx: 0, dy: -1 },
                        leftFoot: { dx: -2, dy: -3 },
                        leftKnee: { dx: 0, dy: -1 }
                    }
                },
                { // === 帧3：左腿支撑着地，右腿后蹬（帧1镜像）===
                    offset: { y: 0 },
                    joints: {
                        // -- 身体前倾 --
                        head: { dx: 3, dy: 1 },
                        neck: { dx: 2, dy: 1 },
                        shoulder: { dx: 2, dy: 0 },
                        leftShoulder: { dx: 2, dy: 0 },
                        rightShoulder: { dx: 2, dy: 0 },
                        hip: { dx: 1, dy: 0 },
                        leftHip: { dx: 1, dy: 0 },
                        rightHip: { dx: 1, dy: 0 },
                        
                        // -- 右臂前摆 --
                        rightHand: { dx: 10, dy: -4 },
                        rightElbow: { dx: 4, dy: -6 },
                        
                        // -- 左臂后摆 --
                        leftHand: { dx: -2, dy: 4 },
                        leftElbow: { dx: 2, dy: 0 },
                        
                        // -- 左腿支撑 --
                        leftFoot: { dx: 0, dy: 0 },
                        leftKnee: { dx: 2, dy: 1 },
                        
                        // -- 右腿后蹬 --
                        rightFoot: { dx: -8, dy: -2 },
                        rightKnee: { dx: -2, dy: 2 }
                    }
                },
                { // === 帧4：腾空过渡（同帧2）===
                    offset: { y: -3 },
                    joints: {
                        head: { dx: 3, dy: 1 },
                        neck: { dx: 2, dy: 1 },
                        shoulder: { dx: 2, dy: 0 },
                        leftShoulder: { dx: 2, dy: 0 },
                        rightShoulder: { dx: 2, dy: 0 },
                        hip: { dx: 1, dy: 0 },
                        leftHip: { dx: 1, dy: 0 },
                        rightHip: { dx: 1, dy: 0 },
                        
                        leftHand: { dx: 4, dy: 0 },
                        leftElbow: { dx: 2, dy: -2 },
                        rightHand: { dx: 4, dy: 0 },
                        rightElbow: { dx: 2, dy: -2 },
                        
                        rightFoot: { dx: -2, dy: -3 },
                        rightKnee: { dx: 0, dy: -1 },
                        leftFoot: { dx: -2, dy: -3 },
                        leftKnee: { dx: 0, dy: -1 }
                    }
                }
            ]
        },

        // ============ 射击动画 - 双手持枪（参考图风格）============
        shoot: {
            duration: 0.2,
            loop: false,
            gunMode: 'aiming',  // 双手持枪瞄准
            frames: [
                { // 帧0：标准射击姿势（基础关键帧）
                    offset: { y: 0 },
                    joints: {
                        // 右手（握把）- 非常靠近肩膀，几乎贴身
                        rightHand: { dx: 2, dy: -10 },
                        rightElbow: { dx: 0, dy: -6 },
                        rightShoulder: { dx: 1, dy: 0 },
                        // 左手（护木）- 向前伸展，手臂微弯
                        leftHand: { dx: 20, dy: -10 },
                        leftElbow: { dx: 12, dy: -9 },
                        leftShoulder: { dx: 2, dy: 0 },
                        // 宽站姿
                        leftFoot: { dx: -4, dy: 0 },
                        rightFoot: { dx: 4, dy: 0 },
                        leftKnee: { dx: -3, dy: 0 },
                        rightKnee: { dx: 3, dy: 0 },
                        // 身体微微前倾
                        shoulder: { dx: 1, dy: 0 },
                        head: { dx: 1, dy: 0 }
                    }
                },
                { // 帧1：开火！微小后坐力
                    offset: { y: 0 },
                    joints: {
                        // 右手微微后移（后坐力）
                        rightHand: { dx: 0, dy: -11 },
                        rightElbow: { dx: -1, dy: -7 },
                        rightShoulder: { dx: 0, dy: 0 },
                        // 左手也微微后移
                        leftHand: { dx: 18, dy: -11 },
                        leftElbow: { dx: 10, dy: -10 },
                        leftShoulder: { dx: 1, dy: 0 },
                        // 身体微微后仰
                        shoulder: { dx: -1, dy: 1 },
                        head: { dx: 0, dy: 1 },
                        // 站姿保持
                        leftFoot: { dx: -4, dy: 0 },
                        rightFoot: { dx: 4, dy: 0 },
                        leftKnee: { dx: -3, dy: 0 },
                        rightKnee: { dx: 3, dy: 0 }
                    }
                },
                { // 帧2：恢复瞄准姿势
                    offset: { y: 0 },
                    joints: {
                        rightHand: { dx: 2, dy: -10 },
                        rightElbow: { dx: 0, dy: -6 },
                        rightShoulder: { dx: 1, dy: 0 },
                        leftHand: { dx: 20, dy: -10 },
                        leftElbow: { dx: 12, dy: -9 },
                        leftShoulder: { dx: 2, dy: 0 },
                        leftFoot: { dx: -4, dy: 0 },
                        rightFoot: { dx: 4, dy: 0 },
                        leftKnee: { dx: -3, dy: 0 },
                        rightKnee: { dx: 3, dy: 0 },
                        shoulder: { dx: 1, dy: 0 },
                        head: { dx: 1, dy: 0 }
                    }
                }
            ]
        },

        // ============ 瞄准待机动画 - 双手持枪等待射击 ============
        aiming: {
            duration: 1.5,
            loop: true,
            gunMode: 'aiming',  // 双手持枪瞄准
            frames: [
                { // 帧0：标准瞄准姿势
                    offset: { y: 0 },
                    joints: {
                        // 右手（握把）- 非常靠近肩膀
                        rightHand: { dx: 2, dy: -10 },
                        rightElbow: { dx: 0, dy: -6 },
                        rightShoulder: { dx: 1, dy: 0 },
                        // 左手（护木）- 向前伸展
                        leftHand: { dx: 20, dy: -10 },
                        leftElbow: { dx: 12, dy: -9 },
                        leftShoulder: { dx: 2, dy: 0 },
                        // 宽站姿
                        leftFoot: { dx: -4, dy: 0 },
                        rightFoot: { dx: 4, dy: 0 },
                        leftKnee: { dx: -3, dy: 0 },
                        rightKnee: { dx: 3, dy: 0 },
                        shoulder: { dx: 1, dy: 0 },
                        head: { dx: 1, dy: 0 }
                    }
                },
                { // 帧1：极微小的呼吸（几乎看不出）
                    offset: { y: -0.3 },
                    joints: {
                        rightHand: { dx: 2, dy: -10.2 },
                        rightElbow: { dx: 0, dy: -6.1 },
                        rightShoulder: { dx: 1, dy: 0 },
                        leftHand: { dx: 20, dy: -10.2 },
                        leftElbow: { dx: 12, dy: -9.1 },
                        leftShoulder: { dx: 2, dy: 0 },
                        leftFoot: { dx: -4, dy: 0 },
                        rightFoot: { dx: 4, dy: 0 },
                        leftKnee: { dx: -3, dy: 0 },
                        rightKnee: { dx: 3, dy: 0 },
                        shoulder: { dx: 1, dy: -0.2 },
                        head: { dx: 1, dy: -0.2 }
                    }
                },
                { // 帧2：恢复
                    offset: { y: 0 },
                    joints: {
                        rightHand: { dx: 2, dy: -10 },
                        rightElbow: { dx: 0, dy: -6 },
                        rightShoulder: { dx: 1, dy: 0 },
                        leftHand: { dx: 20, dy: -10 },
                        leftElbow: { dx: 12, dy: -9 },
                        leftShoulder: { dx: 2, dy: 0 },
                        leftFoot: { dx: -4, dy: 0 },
                        rightFoot: { dx: 4, dy: 0 },
                        leftKnee: { dx: -3, dy: 0 },
                        rightKnee: { dx: 3, dy: 0 },
                        shoulder: { dx: 1, dy: 0 },
                        head: { dx: 1, dy: 0 }
                    }
                }
            ]
        },

        // ============ 爬梯子动画 ============
        climb: {
            duration: 0.5,
            loop: true,
            gunMode: 'back',  // 枪背在背上
            frames: [
                { // 帧0：右手上，左脚上
                    offset: { y: 0 },
                    joints: {
                        rightHand: { dx: 2, dy: -10 },
                        rightElbow: { dx: 1, dy: -8 },
                        leftHand: { dx: -2, dy: -4 },
                        leftElbow: { dx: -1, dy: -2 },
                        leftFoot: { dx: 0, dy: -3 },
                        rightFoot: { dx: 0, dy: 2 },
                        leftKnee: { dx: -1, dy: -2 },
                        rightKnee: { dx: 1, dy: 1 }
                    }
                },
                { // 帧1：过渡
                    offset: { y: -2 },
                    joints: {
                        rightHand: { dx: 2, dy: -6 },
                        leftHand: { dx: -2, dy: -6 },
                        leftFoot: { dx: 0, dy: 0 },
                        rightFoot: { dx: 0, dy: 0 }
                    }
                },
                { // 帧2：左手上，右脚上
                    offset: { y: 0 },
                    joints: {
                        leftHand: { dx: -2, dy: -10 },
                        leftElbow: { dx: -1, dy: -8 },
                        rightHand: { dx: 2, dy: -4 },
                        rightElbow: { dx: 1, dy: -2 },
                        rightFoot: { dx: 0, dy: -3 },
                        leftFoot: { dx: 0, dy: 2 },
                        rightKnee: { dx: 1, dy: -2 },
                        leftKnee: { dx: -1, dy: 1 }
                    }
                },
                { // 帧3：过渡
                    offset: { y: -2 },
                    joints: {
                        rightHand: { dx: 2, dy: -6 },
                        leftHand: { dx: -2, dy: -6 },
                        leftFoot: { dx: 0, dy: 0 },
                        rightFoot: { dx: 0, dy: 0 }
                    }
                }
            ]
        },

        // ============ 受击动画 ============
        hit: {
            duration: 0.2,
            loop: false,
            gunMode: 'none',
            frames: [
                { // 帧0：被击中后仰
                    offset: { y: 0 },
                    joints: {
                        head: { dx: -4, dy: 2 },
                        shoulder: { dx: -3, dy: 1 },
                        leftHand: { dx: -6, dy: 3 },
                        rightHand: { dx: -6, dy: 3 }
                    }
                },
                { // 帧1：最大后仰
                    offset: { y: 2 },
                    joints: {
                        head: { dx: -6, dy: 4 },
                        shoulder: { dx: -4, dy: 2 },
                        leftHand: { dx: -8, dy: 5 },
                        rightHand: { dx: -8, dy: 5 }
                    }
                },
                { // 帧2：恢复
                    offset: { y: 0 },
                    joints: {}
                }
            ]
        },

        // ============ 死亡动画 ============
        death: {
            duration: 1.0,
            loop: false,
            gunMode: 'none',
            frames: [
                { // 帧0：开始倒下
                    offset: { y: 0 },
                    rotation: 0,
                    alpha: 1,
                    joints: {}
                },
                { // 帧1：倒下中
                    offset: { y: 8 },
                    rotation: 45,
                    alpha: 1,
                    joints: {
                        leftHand: { dx: -10, dy: 6 },
                        rightHand: { dx: 10, dy: 6 },
                        leftFoot: { dx: -3, dy: 3 },
                        rightFoot: { dx: 3, dy: 3 }
                    }
                },
                { // 帧2：倒地
                    offset: { y: 16 },
                    rotation: 90,
                    alpha: 1,
                    joints: {
                        leftHand: { dx: -12, dy: 10 },
                        rightHand: { dx: 12, dy: 10 },
                        leftFoot: { dx: -5, dy: 5 },
                        rightFoot: { dx: 5, dy: 5 }
                    }
                },
                { // 帧3：开始消散
                    offset: { y: 16 },
                    rotation: 90,
                    alpha: 0.6,
                    joints: {
                        leftHand: { dx: -12, dy: 10 },
                        rightHand: { dx: 12, dy: 10 }
                    }
                },
                { // 帧4：消散
                    offset: { y: 16 },
                    rotation: 90,
                    alpha: 0.2,
                    joints: {}
                },
                { // 帧5：完全消散
                    offset: { y: 16 },
                    rotation: 90,
                    alpha: 0,
                    joints: {}
                }
            ]
        },

        // ============ 怪物近战攻击（挥爪） ============
        // 设计原则：保持肢体长度不变，通过弯曲和旋转表现攻击
        melee: {
            duration: 0.30,
            loop: false,
            gunMode: 'none',
            frames: [
                { // 帧0：蓄力（身体微后仰，双臂弯曲抬起）
                    offset: { y: 0 },
                    clawEffect: 0,
                    joints: {
                        head: { dx: -2, dy: 0 },
                        shoulder: { dx: -2, dy: 0 },
                        leftShoulder: { dx: -2, dy: 0 },
                        rightShoulder: { dx: -2, dy: 0 },
                        // 左臂弯曲抬起（肘外展，手在肩上方）
                        leftElbow: { dx: -4, dy: -8 },
                        leftHand: { dx: 2, dy: -12 },
                        // 右臂弯曲抬起
                        rightElbow: { dx: -2, dy: -6 },
                        rightHand: { dx: 4, dy: -10 }
                    }
                },
                { // 帧1：挥爪中（身体前倾，手臂向前下方挥动，肘保持弯曲）
                    offset: { y: -2 },
                    clawEffect: 0.5,
                    joints: {
                        head: { dx: 4, dy: -1 },
                        shoulder: { dx: 3, dy: -1 },
                        leftShoulder: { dx: 3, dy: -1 },
                        rightShoulder: { dx: 3, dy: -1 },
                        hip: { dx: 1, dy: 0 },
                        leftHip: { dx: 1, dy: 0 },
                        rightHip: { dx: 1, dy: 0 },
                        // 左臂挥下（肘向前，手在肘前下方）
                        leftElbow: { dx: 6, dy: -4 },
                        leftHand: { dx: 10, dy: 2 },
                        // 右臂跟随挥下
                        rightElbow: { dx: 8, dy: -2 },
                        rightHand: { dx: 12, dy: 4 }
                    }
                },
                { // 帧2：挥爪完成（身体前倾到位，手臂完成弧线挥动）
                    offset: { y: -3 },
                    clawEffect: 1.0,
                    joints: {
                        head: { dx: 5, dy: -2 },
                        shoulder: { dx: 4, dy: -1 },
                        leftShoulder: { dx: 4, dy: -1 },
                        rightShoulder: { dx: 4, dy: -1 },
                        hip: { dx: 2, dy: 0 },
                        leftHip: { dx: 2, dy: 0 },
                        rightHip: { dx: 2, dy: 0 },
                        // 左臂挥到下方（保持弯曲）
                        leftElbow: { dx: 4, dy: 2 },
                        leftHand: { dx: 8, dy: 8 },
                        // 右臂挥到下方
                        rightElbow: { dx: 6, dy: 4 },
                        rightHand: { dx: 10, dy: 10 }
                    }
                },
                { // 帧3：收回
                    offset: { y: -1 },
                    clawEffect: 0.3,
                    joints: {
                        head: { dx: 2, dy: 0 },
                        shoulder: { dx: 1, dy: 0 },
                        leftShoulder: { dx: 1, dy: 0 },
                        rightShoulder: { dx: 1, dy: 0 },
                        leftElbow: { dx: 2, dy: 0 },
                        leftHand: { dx: 4, dy: 2 },
                        rightElbow: { dx: 3, dy: 1 },
                        rightHand: { dx: 5, dy: 3 }
                    }
                },
                { // 帧4：回到待机
                    offset: { y: 0 },
                    clawEffect: 0,
                    joints: {}
                }
            ]
        },

        // ============ 怪物奔跑（无武器） ============
        monsterRun: {
            duration: 0.3,
            loop: true,
            gunMode: 'none',
            frames: [
                { // 帧0：冲刺姿势1
                    offset: { y: -3 },
                    joints: {
                        leftFoot: { dx: 8, dy: -2 },
                        rightFoot: { dx: -8, dy: 0 },
                        leftKnee: { dx: 4, dy: -3 },
                        rightKnee: { dx: -4, dy: 1 },
                        leftHand: { dx: 10, dy: -6 },
                        rightHand: { dx: -8, dy: 4 },
                        leftElbow: { dx: 6, dy: -4 },
                        rightElbow: { dx: -4, dy: 2 },
                        head: { dx: 3, dy: -1 },
                        shoulder: { dx: 2, dy: -1 }
                    }
                },
                { // 帧1：腾空
                    offset: { y: -5 },
                    joints: {
                        leftFoot: { dx: 0, dy: -3 },
                        rightFoot: { dx: 0, dy: -3 },
                        leftHand: { dx: 4, dy: -2 },
                        rightHand: { dx: -4, dy: -2 },
                        head: { dx: 3, dy: -1 }
                    }
                },
                { // 帧2：冲刺姿势2
                    offset: { y: -3 },
                    joints: {
                        leftFoot: { dx: -8, dy: 0 },
                        rightFoot: { dx: 8, dy: -2 },
                        leftKnee: { dx: -4, dy: 1 },
                        rightKnee: { dx: 4, dy: -3 },
                        leftHand: { dx: -8, dy: 4 },
                        rightHand: { dx: 10, dy: -6 },
                        leftElbow: { dx: -4, dy: 2 },
                        rightElbow: { dx: 6, dy: -4 },
                        head: { dx: 3, dy: -1 },
                        shoulder: { dx: 2, dy: -1 }
                    }
                },
                { // 帧3：腾空
                    offset: { y: -5 },
                    joints: {
                        leftFoot: { dx: 0, dy: -3 },
                        rightFoot: { dx: 0, dy: -3 },
                        leftHand: { dx: -4, dy: -2 },
                        rightHand: { dx: 4, dy: -2 },
                        head: { dx: 3, dy: -1 }
                    }
                }
            ]
        },

        // ============ 怪物待机 ============
        monsterIdle: {
            duration: 1.5,
            loop: true,
            gunMode: 'none',
            frames: [
                { // 帧0
                    offset: { y: 0 },
                    joints: {
                        leftHand: { dx: 2, dy: -2 },
                        rightHand: { dx: 2, dy: -2 }
                    }
                },
                { // 帧1：威吓姿势
                    offset: { y: -1 },
                    joints: {
                        leftHand: { dx: 4, dy: -4 },
                        rightHand: { dx: 4, dy: -4 },
                        shoulder: { dx: 1, dy: 0 }
                    }
                },
                { // 帧2
                    offset: { y: 0 },
                    joints: {
                        leftHand: { dx: 2, dy: -2 },
                        rightHand: { dx: 2, dy: -2 }
                    }
                },
                { // 帧3
                    offset: { y: 1 },
                    joints: {
                        leftHand: { dx: 0, dy: 0 },
                        rightHand: { dx: 0, dy: 0 }
                    }
                }
            ]
        }
    };

    // ========================================
    // 工具函数
    // ========================================

    /**
     * 线性插值
     */
    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    /**
     * 计算当前帧的骨骼位置
     */
    self.calculateSkeleton = function(animState) {
        var animName = animState.current || 'idle';
        var anim = ANIMATIONS[animName];
        
        if (!anim) {
            return { 
                skeleton: BASE_SKELETON, 
                offset: { y: 0 }, 
                rotation: 0, 
                alpha: 1,
                gunMode: 'lowered'
            };
        }

        var frames = anim.frames;
        var frameCount = frames.length;
        var progress = (animState.time % anim.duration) / anim.duration;
        
        // 计算当前帧和下一帧
        var frameIndex = Math.floor(progress * frameCount);
        if (frameIndex >= frameCount) frameIndex = frameCount - 1;
        var nextFrameIndex = anim.loop ? ((frameIndex + 1) % frameCount) : Math.min(frameIndex + 1, frameCount - 1);
        
        // 帧间插值比例
        var frameProgress = (progress * frameCount) - frameIndex;
        frameProgress = Math.max(0, Math.min(1, frameProgress));

        var currentFrame = frames[frameIndex];
        var nextFrame = frames[nextFrameIndex];

        // 插值计算骨骼位置
        var skeleton = {};
        for (var joint in BASE_SKELETON) {
            var base = BASE_SKELETON[joint];
            var currentOffset = (currentFrame.joints && currentFrame.joints[joint]) || { dx: 0, dy: 0 };
            var nextOffset = (nextFrame.joints && nextFrame.joints[joint]) || { dx: 0, dy: 0 };

            skeleton[joint] = {
                x: base.x + lerp(currentOffset.dx || 0, nextOffset.dx || 0, frameProgress) * SCALE,
                y: base.y + lerp(currentOffset.dy || 0, nextOffset.dy || 0, frameProgress) * SCALE
            };
        }

        // 整体偏移
        var offset = {
            y: lerp(currentFrame.offset ? currentFrame.offset.y : 0, 
                    nextFrame.offset ? nextFrame.offset.y : 0, 
                    frameProgress) * SCALE
        };

        // 旋转和透明度
        var rotation = lerp(currentFrame.rotation || 0, nextFrame.rotation || 0, frameProgress);
        var alpha = lerp(currentFrame.alpha !== undefined ? currentFrame.alpha : 1,
                        nextFrame.alpha !== undefined ? nextFrame.alpha : 1,
                        frameProgress);

        return { 
            skeleton: skeleton, 
            offset: offset, 
            rotation: rotation, 
            alpha: alpha,
            gunMode: anim.gunMode || 'none'
        };
    };

    // ========================================
    // 渲染火柴人
    // ========================================

    /**
     * 渲染火柴人
     */
    self.render = function(ctx, screenX, screenY, animState, options) {
        options = options || {};
        var color = options.color || '#00ffcc';
        var glowColor = options.glowColor || color;
        var type = options.type || 'human';
        var lineWidth = type === 'monsterPlayer' ? BODY_PARAMS.lineWidthMonster : BODY_PARAMS.lineWidth;
        var hasGun = options.hasGun !== false && type === 'human';
        var flashWhite = options.flashWhite || false;

        // 计算骨骼
        var skelData = self.calculateSkeleton(animState);
        var skeleton = skelData.skeleton;
        var offset = skelData.offset;
        var rotation = skelData.rotation;
        var alpha = skelData.alpha;
        var gunMode = skelData.gunMode;

        // 方向
        var dir = animState.direction || 1;

        ctx.save();
        
        // 移动到角色位置
        ctx.translate(screenX, screenY + (offset.y || 0));
        
        // 旋转（死亡动画）
        if (rotation !== 0) {
            ctx.rotate(rotation * Math.PI / 180 * dir);
        }
        
        // 透明度
        ctx.globalAlpha = alpha;
        
        // 方向翻转
        ctx.scale(dir, 1);

        // 闪白效果
        var drawColor = flashWhite ? '#ffffff' : color;

        // 发光效果
        if (options.glow) {
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 10;
        }

        ctx.strokeStyle = drawColor;
        ctx.fillStyle = drawColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // ========== 先绘制背后的枪（如果是背枪状态）==========
        if (hasGun && gunMode === 'back') {
            renderGunOnBack(ctx, skeleton);
        }

        // ========== 绘制身体 ==========
        
        // 躯干
        drawLine(ctx, skeleton.shoulder, skeleton.hip);

        // 左腿
        drawLine(ctx, skeleton.leftHip, skeleton.leftKnee);
        drawLine(ctx, skeleton.leftKnee, skeleton.leftFoot);

        // 右腿
        drawLine(ctx, skeleton.rightHip, skeleton.rightKnee);
        drawLine(ctx, skeleton.rightKnee, skeleton.rightFoot);

        // 左臂
        drawLine(ctx, skeleton.leftShoulder, skeleton.leftElbow);
        drawLine(ctx, skeleton.leftElbow, skeleton.leftHand);

        // 右臂
        drawLine(ctx, skeleton.rightShoulder, skeleton.rightElbow);
        drawLine(ctx, skeleton.rightElbow, skeleton.rightHand);

        // 颈部
        drawLine(ctx, skeleton.shoulder, skeleton.neck);

        // 头部
        ctx.beginPath();
        ctx.arc(skeleton.head.x, skeleton.head.y, BODY_PARAMS.headRadius, 0, Math.PI * 2);
        ctx.fill();

        // 眼睛
        renderEyes(ctx, skeleton.head, type, dir, flashWhite);

        // 装饰（怪物角、杂兵锯齿）
        if (type === 'monsterPlayer') {
            renderMonsterDecorations(ctx, skeleton.head, drawColor);
        } else if (type === 'minion') {
            renderMinionDecorations(ctx, skeleton.head, drawColor);
        }

        // ========== 绘制爪痕效果（怪物攻击时）==========
        if ((type === 'monsterPlayer' || type === 'minion') && animState.current === 'melee') {
            renderClawEffect(ctx, skeleton, animState, drawColor, dir);
        }

        // ========== 绘制前面的枪（如果是持枪/瞄准状态）==========
        if (hasGun && (gunMode === 'aiming' || gunMode === 'lowered')) {
            renderGunInHands(ctx, skeleton, gunMode, animState);
        }

        ctx.restore();
    };

    /**
     * 绘制线条
     */
    function drawLine(ctx, from, to) {
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
    }

    /**
     * 渲染眼睛
     */
    function renderEyes(ctx, headPos, type, dir, flashWhite) {
        var eyeSize = BODY_PARAMS.eyeSize;
        var spacing = BODY_PARAMS.eyeSpacing;
        
        ctx.save();
        
        if (flashWhite) {
            ctx.fillStyle = '#ffffff';
        } else if (type === 'monsterPlayer') {
            ctx.fillStyle = '#ff0000';
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 8;
        } else if (type === 'minion') {
            ctx.fillStyle = '#ff66ff';
            eyeSize = 2;
        } else {
            ctx.fillStyle = '#ffffff';
        }

        // 眼睛位置（考虑朝向）
        var eyeY = headPos.y - 1;
        ctx.beginPath();
        ctx.arc(headPos.x - spacing, eyeY, eyeSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(headPos.x + spacing, eyeY, eyeSize, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /**
     * 渲染怪物装饰（角、獠牙）
     */
    function renderMonsterDecorations(ctx, headPos, color) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;

        var s = SCALE * 0.8;
        
        // 尖角
        ctx.beginPath();
        ctx.moveTo(headPos.x - 6*s, headPos.y - 6*s);
        ctx.lineTo(headPos.x - 9*s, headPos.y - 18*s);
        ctx.lineTo(headPos.x - 3*s, headPos.y - 8*s);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(headPos.x + 6*s, headPos.y - 6*s);
        ctx.lineTo(headPos.x + 9*s, headPos.y - 18*s);
        ctx.lineTo(headPos.x + 3*s, headPos.y - 8*s);
        ctx.fill();

        // 獠牙
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(headPos.x - 5*s, headPos.y + 6*s);
        ctx.lineTo(headPos.x - 4*s, headPos.y + 14*s);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(headPos.x + 5*s, headPos.y + 6*s);
        ctx.lineTo(headPos.x + 4*s, headPos.y + 14*s);
        ctx.stroke();

        ctx.restore();
    }

    /**
     * 渲染杂兵装饰
     */
    function renderMinionDecorations(ctx, headPos, color) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;

        var s = SCALE * 0.6;
        var spikes = 5;
        var innerR = BODY_PARAMS.headRadius + 2 * s;
        var outerR = BODY_PARAMS.headRadius + 7 * s;
        
        for (var i = 0; i < spikes; i++) {
            var angle = (i / spikes) * Math.PI * 2 - Math.PI / 2;
            var x1 = headPos.x + Math.cos(angle) * innerR;
            var y1 = headPos.y + Math.sin(angle) * innerR;
            var x2 = headPos.x + Math.cos(angle) * outerR;
            var y2 = headPos.y + Math.sin(angle) * outerR;
            
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        }

        ctx.restore();
    }

    /**
     * 渲染爪痕效果
     * @param {CanvasRenderingContext2D} ctx - 画布上下文
     * @param {Object} skeleton - 骨骼位置
     * @param {Object} animState - 动画状态
     * @param {string} color - 颜色
     * @param {number} dir - 朝向 (1=右, -1=左)
     */
    function renderClawEffect(ctx, skeleton, animState, color, dir) {
        // 获取当前动画帧的爪痕效果强度
        var anim = ANIMATIONS.melee;
        if (!anim || !anim.frames) return;
        
        var frameCount = anim.frames.length;
        var progress = (animState.time % anim.duration) / anim.duration;
        var frameIndex = Math.floor(progress * frameCount);
        frameIndex = Math.min(frameIndex, frameCount - 1);
        
        var frame = anim.frames[frameIndex];
        var clawEffect = frame.clawEffect || 0;
        
        if (clawEffect <= 0) return;
        
        ctx.save();
        
        // 爪痕从两只手延伸出去
        var hands = [skeleton.leftHand, skeleton.rightHand];
        
        for (var h = 0; h < hands.length; h++) {
            var hand = hands[h];
            
            // 每只手画3条爪痕
            for (var i = 0; i < 3; i++) {
                // 扇形分布 + 顺时针旋转45度（Math.PI/4 ≈ 0.785）
                var baseAngle = (i - 1) * 0.25 + (h === 0 ? -0.3 : 0.2);
                var angle = baseAngle + Math.PI / 4;  // 顺时针旋转45度
                var length = (12 + i * 4) * SCALE * clawEffect;  // 缩短爪痕长度
                
                // 爪痕起点（手的位置，Z轴上移0.3m ≈ 10像素）
                var startX = hand.x;
                var startY = hand.y - 10;  // 上移0.3m
                
                // 爪痕终点
                var endX = startX + Math.cos(angle) * length * dir;
                var endY = startY + Math.sin(angle) * length;
                
                // 渐变颜色（从实到虚）
                var gradient = ctx.createLinearGradient(startX, startY, endX, endY);
                gradient.addColorStop(0, color);
                gradient.addColorStop(0.5, color);
                gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                
                ctx.strokeStyle = gradient;
                ctx.lineWidth = (4 - i * 0.5) * clawEffect;
                ctx.lineCap = 'round';
                
                // 画弧形爪痕
                ctx.beginPath();
                ctx.moveTo(startX, startY);
                
                // 使用二次贝塞尔曲线让爪痕有弧度
                var ctrlX = (startX + endX) / 2 + (h === 0 ? -10 : 10) * dir * clawEffect;
                var ctrlY = (startY + endY) / 2 - 5 * clawEffect;
                ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
                ctx.stroke();
            }
        }
        
        // 添加发光效果
        ctx.shadowColor = color;
        ctx.shadowBlur = 15 * clawEffect;
        
        ctx.restore();
    }

    // ========================================
    // 枪械渲染
    // ========================================

    /**
     * 渲染背在背上的枪（枪口朝下）
     */
    function renderGunOnBack(ctx, skeleton) {
        ctx.save();
        
        // 枪的位置在背后，从肩膀斜向下
        var gunCenterX = skeleton.shoulder.x - 8 * SCALE;
        var gunCenterY = skeleton.shoulder.y + 5 * SCALE;
        
        // 枪斜着背，枪口朝下
        ctx.translate(gunCenterX, gunCenterY);
        ctx.rotate(Math.PI * 0.7);  // 约125度，枪口朝下
        
        renderGunShape(ctx, 0.8);  // 稍微小一点
        
        ctx.restore();
    }

    /**
     * 渲染手持的枪
     */
    function renderGunInHands(ctx, skeleton, gunMode, animState) {
        ctx.save();
        
        if (gunMode === 'aiming') {
            // 双手持枪瞄准：枪托在右手（握把），枪口在左手前方
            // 枪的中心点在两手之间偏向左手（枪身较长）
            var gunX = skeleton.rightHand.x + (skeleton.leftHand.x - skeleton.rightHand.x) * 0.4;
            var gunY = (skeleton.leftHand.y + skeleton.rightHand.y) / 2;
            
            // 枪保持水平
            ctx.translate(gunX, gunY);
            
            renderGunShape(ctx, 1.0);
        } else if (gunMode === 'lowered') {
            // 枪在前方下垂握持（单手持枪）
            var gunX = skeleton.rightHand.x;
            var gunY = skeleton.rightHand.y;
            
            ctx.translate(gunX, gunY);
            ctx.rotate(Math.PI * 0.35);  // 枪口朝下约60度
            
            renderGunShape(ctx, 0.85);
        }
        
        ctx.restore();
    }

    /**
     * 渲染枪械形状（中等细节）
     */
    function renderGunShape(ctx, scale) {
        scale = scale || 1.0;
        var s = scale;
        
        ctx.save();
        
        // 枪身主体颜色
        var bodyColor = '#3d3d3d';
        var metalColor = '#555555';
        var woodColor = '#5c4033';
        
        // ====== 枪托（后部）======
        ctx.fillStyle = woodColor;
        ctx.beginPath();
        ctx.moveTo(-GUN_PARAMS.stockLength * s, -GUN_PARAMS.stockWidth * 0.5 * s);
        ctx.lineTo(-GUN_PARAMS.stockLength * 0.3 * s, -GUN_PARAMS.bodyWidth * 0.5 * s);
        ctx.lineTo(-GUN_PARAMS.stockLength * 0.3 * s, GUN_PARAMS.bodyWidth * 0.5 * s);
        ctx.lineTo(-GUN_PARAMS.stockLength * s, GUN_PARAMS.stockWidth * 0.8 * s);
        ctx.closePath();
        ctx.fill();
        
        // ====== 枪身（中部）======
        ctx.fillStyle = bodyColor;
        ctx.fillRect(
            -GUN_PARAMS.stockLength * 0.3 * s, 
            -GUN_PARAMS.bodyWidth * 0.5 * s,
            GUN_PARAMS.length * 0.5 * s, 
            GUN_PARAMS.bodyWidth * s
        );
        
        // ====== 枪管（前部）======
        ctx.fillStyle = metalColor;
        ctx.fillRect(
            GUN_PARAMS.length * 0.2 * s,
            -GUN_PARAMS.barrelWidth * 0.5 * s,
            GUN_PARAMS.barrelLength * s,
            GUN_PARAMS.barrelWidth * s
        );
        
        // 枪口
        ctx.fillStyle = '#222222';
        ctx.beginPath();
        ctx.arc(
            GUN_PARAMS.length * 0.2 * s + GUN_PARAMS.barrelLength * s,
            0,
            GUN_PARAMS.barrelWidth * 0.4 * s,
            0, Math.PI * 2
        );
        ctx.fill();
        
        // ====== 握把 ======
        ctx.fillStyle = woodColor;
        ctx.fillRect(
            -GUN_PARAMS.stockLength * 0.1 * s,
            GUN_PARAMS.bodyWidth * 0.3 * s,
            GUN_PARAMS.bodyWidth * 0.8 * s,
            GUN_PARAMS.gripHeight * s
        );
        
        // ====== 简单瞄具 ======
        ctx.fillStyle = metalColor;
        // 后准星
        ctx.fillRect(
            -GUN_PARAMS.stockLength * 0.1 * s,
            -GUN_PARAMS.bodyWidth * 0.5 * s - GUN_PARAMS.sightHeight * 0.5 * s,
            2 * s * SCALE,
            GUN_PARAMS.sightHeight * 0.5 * s
        );
        // 前准星
        ctx.fillRect(
            GUN_PARAMS.length * 0.15 * s,
            -GUN_PARAMS.bodyWidth * 0.5 * s - GUN_PARAMS.sightHeight * 0.3 * s,
            1.5 * s * SCALE,
            GUN_PARAMS.sightHeight * 0.3 * s
        );
        
        ctx.restore();
    }

    // ========================================
    // 辅助方法
    // ========================================

    /**
     * 获取枪口屏幕位置（相对于脚底中心，像素）
     * 简化计算：基于角色高度和朝向设定合理的枪口位置
     */
    self.getGunMuzzleOffset = function(animState) {
        var dir = (animState && animState.direction) || 1;
        
        // 枪口高度：约在胸部位置（降低约 35 像素 ≈ 1.1米）
        // 原来是 20 * SCALE = 56，现在改为 21 像素
        var gunHeight = 21;  // 枪口高度（相对于脚底，向上为负）
        
        if (!animState) {
            return { x: 30 * dir, y: -gunHeight };
        }
        
        var skelData = self.calculateSkeleton(animState);
        var offset = skelData.offset || { y: 0 };
        
        if (skelData.gunMode === 'aiming') {
            // 瞄准状态：枪口在前方
            var muzzleX = 28 * dir;  // 约 28 像素向前（减少 0.2 米 ≈ 7 像素）
            var muzzleY = -gunHeight + (offset.y || 0);
            
            return { x: muzzleX, y: muzzleY };
        }
        
        if (skelData.gunMode === 'lowered') {
            // 下垂状态：枪口在前下方
            var muzzleX = 20 * dir;  // 约 20 像素向前
            var muzzleY = -gunHeight + 10 + (offset.y || 0);  // 稍低一点
            
            return { x: muzzleX, y: muzzleY };
        }
        
        // 默认位置（枪在背上或无枪）
        return {
            x: 10 * dir,
            y: -gunHeight
        };
    };
    
    /**
     * 获取枪口世界位置（兼容旧API）
     */
    self.getGunMuzzlePosition = function(entity, screenX, screenY) {
        var offset = self.getGunMuzzleOffset(entity.animState);
        return {
            x: screenX + offset.x,
            y: screenY + offset.y
        };
    };

    /**
     * 获取火柴人高度
     */
    self.getHeight = function() {
        return Math.abs(BASE_SKELETON.head.y) + BODY_PARAMS.headRadius;
    };

    /**
     * 创建动画状态
     */
    self.createAnimState = function() {
        return {
            current: 'idle',
            time: 0,
            direction: 1,
            finished: false
        };
    };
    
    // 兼容旧API
    self.createAnimationState = self.createAnimState;

    /**
     * 根据实体状态确定应该播放的动画
     */
    self.determineAnimation = function(entity) {
        if (!entity) return 'idle';
        
        var type = entity.type;
        var isMonster = (type === 'monsterPlayer' || type === 'minion');
        
        // 死亡状态
        if (entity.hp <= 0 || entity.isDead) {
            return 'death';
        }
        
        // 受击状态
        if (entity.hitFlash && entity.hitFlash > 0) {
            return 'hit';
        }
        
        // 射击状态（正在开火的瞬间）- 播放后坐力动画
        if (entity.isShooting) {
            return isMonster ? 'melee' : 'shoot';
        }
        
        // 怪物攻击
        if (entity.isAttacking && isMonster) {
            return 'melee';
        }
        
        // 爬梯子
        if (entity.isClimbing) {
            return 'climb';
        }
        
        // 移动状态 - 只检查水平速度
        var isMoving = Math.abs(entity.velocityX || 0) > 0.1;
        if (isMoving) {
            return isMonster ? 'monsterRun' : 'run';
        }
        
        // 人类有目标且速度为0 → 瞄准状态
        // 目标存储在 entity.weapon.target 中
        var hasTarget = entity.weapon && entity.weapon.target;
        if (!isMonster && hasTarget && !isMoving) {
            return 'aiming';
        }
        
        // 待机
        return isMonster ? 'monsterIdle' : 'idle';
    };

    /**
     * 设置动画
     */
    self.setAnimation = function(animState, animName, force) {
        if (!animState) return;
        
        if (force || animState.current !== animName) {
            animState.current = animName;
            animState.time = 0;
            animState.finished = false;
        }
    };

    /**
     * 更新动画
     */
    self.updateAnimation = function(animState, dt) {
        if (!animState) return;
        
        animState.time += dt;
        
        var anim = ANIMATIONS[animState.current];
        if (anim) {
            if (anim.loop) {
                // 循环动画
                if (animState.time >= anim.duration) {
                    animState.time = animState.time % anim.duration;
                }
                animState.finished = false;
            } else {
                // 非循环动画
                if (animState.time >= anim.duration) {
                    animState.finished = true;
                }
            }
        }
    };

    /**
     * 更新动画状态（旧API兼容）
     */
    self.updateAnimState = function(animState, dt, animName) {
        if (!animState) return;
        
        // 切换动画时重置时间
        if (animState.current !== animName) {
            animState.current = animName;
            animState.time = 0;
            animState.finished = false;
        } else {
            self.updateAnimation(animState, dt);
        }
    };

    return self;
})();

