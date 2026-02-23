/**
 * CookingDash 特效模块
 * 包含粒子效果、弹出文字、闪烁效果等
 */

var EffectsManager = (function() {
    var self = {};
    
    // 特效列表
    var floatingTexts = [];   // 浮动文字
    var particles = [];       // 粒子
    var flashes = [];         // 闪烁效果
    var shakes = [];          // 震动效果
    var pickupAnimations = []; // 拾取动画（物品飞向手部）
    
    // 全屏闪烁状态
    self.screenFlash = { active: false, color: '#FFF', timer: 0, duration: 0 };
    
    // ==================== 浮动文字 ====================
    
    /**
     * 添加浮动文字（在操作位置弹出）
     * @param {string} text 文字内容
     * @param {number} x 屏幕X坐标
     * @param {number} y 屏幕Y坐标
     * @param {string} color 颜色
     * @param {number} size 字体大小
     */
    self.addFloatingText = function(text, x, y, color, size) {
        floatingTexts.push({
            text: text,
            x: x,
            y: y,
            startY: y,
            color: color || '#FFF',
            size: size || 18,
            alpha: 1,
            life: 1.5,      // 持续1.5秒
            maxLife: 1.5,
            scale: 0.5,     // 从小变大
            velocityY: -60  // 向上飘动速度
        });
    };
    
    /**
     * 添加金币收取文字（带特殊效果）
     */
    self.addMoneyText = function(amount, x, y) {
        self.addFloatingText('+$' + amount, x, y, '#FFD700', 22);
        // 同时添加金币粒子
        self.addCoinParticles(x, y, 5);
    };
    
    /**
     * 添加成功提示
     */
    self.addSuccessText = function(text, x, y) {
        self.addFloatingText(text, x, y, '#4CAF50', 20);
        // 添加成功粒子
        self.addSuccessParticles(x, y, 8);
    };
    
    /**
     * 添加错误提示
     */
    self.addErrorText = function(text, x, y) {
        self.addFloatingText(text, x, y, '#F44336', 18);
    };
    
    // ==================== 粒子效果 ====================
    
    /**
     * 添加金币粒子
     */
    self.addCoinParticles = function(x, y, count) {
        for (var i = 0; i < count; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 50 + Math.random() * 80;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 50,  // 向上偏移
                size: 4 + Math.random() * 4,
                color: '#FFD700',
                alpha: 1,
                life: 0.6 + Math.random() * 0.3,
                maxLife: 0.6 + Math.random() * 0.3,
                gravity: 150,
                type: 'coin'
            });
        }
    };
    
    /**
     * 添加成功粒子（绿色星星）
     */
    self.addSuccessParticles = function(x, y, count) {
        for (var i = 0; i < count; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 60 + Math.random() * 60;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 3 + Math.random() * 3,
                color: '#4CAF50',
                alpha: 1,
                life: 0.5 + Math.random() * 0.3,
                maxLife: 0.5 + Math.random() * 0.3,
                gravity: 0,
                type: 'star'
            });
        }
    };
    
    /**
     * 添加拿取物品粒子（简约闪烁）
     */
    self.addPickupParticles = function(x, y, color) {
        for (var i = 0; i < 4; i++) {
            var angle = (Math.PI / 2) * i;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * 40,
                vy: Math.sin(angle) * 40,
                size: 3,
                color: color || '#FFF',
                alpha: 1,
                life: 0.3,
                maxLife: 0.3,
                gravity: 0,
                type: 'pickup'
            });
        }
    };
    
    // ==================== 拾取动画（物品飞向手部） ====================
    
    /**
     * 添加拾取动画
     * @param {string} itemId 物品ID
     * @param {number} startX 起始X坐标
     * @param {number} startY 起始Y坐标
     * @param {number} endX 结束X坐标（玩家手部位置）
     * @param {number} endY 结束Y坐标
     * @param {number} slotIndex 目标槽位（0左手，1右手）
     * @param {string} bgColor 物品背景色
     */
    self.addPickupAnimation = function(itemId, startX, startY, endX, endY, slotIndex, bgColor) {
        // 移除同一槽位的旧动画
        for (var i = pickupAnimations.length - 1; i >= 0; i--) {
            if (pickupAnimations[i].slotIndex === slotIndex) {
                pickupAnimations.splice(i, 1);
            }
        }
        
        pickupAnimations.push({
            itemId: itemId,
            startX: startX,
            startY: startY,
            endX: endX,
            endY: endY,
            slotIndex: slotIndex,
            bgColor: bgColor || '#FFF',
            progress: 0,
            duration: 0.25,  // 0.25秒飞行时间
            bounceTime: 0
        });
    };
    
    /**
     * 获取指定槽位的活动拾取动画
     * @param {number} slotIndex 槽位索引
     * @returns {Object|null} 动画对象或null
     */
    self.getActivePickupAnimation = function(slotIndex) {
        for (var i = 0; i < pickupAnimations.length; i++) {
            if (pickupAnimations[i].slotIndex === slotIndex) {
                return pickupAnimations[i];
            }
        }
        return null;
    };
    
    /**
     * 获取所有活动拾取动画（用于渲染）
     */
    self.getPickupAnimations = function() {
        return pickupAnimations;
    };
    
    // ==================== 闪烁效果 ====================
    
    /**
     * 添加闪烁效果
     * @param {number} x 中心X
     * @param {number} y 中心Y
     * @param {number} radius 半径
     * @param {string} color 颜色
     * @param {number} duration 持续时间
     */
    self.addFlash = function(x, y, radius, color, duration) {
        flashes.push({
            x: x,
            y: y,
            radius: radius || 30,
            maxRadius: (radius || 30) * 1.5,
            color: color || '#FFF',
            alpha: 0.8,
            life: duration || 0.3,
            maxLife: duration || 0.3
        });
    };
    
    // ==================== 震动效果 ====================
    
    /**
     * 添加震动效果（用于手满等错误提示）
     * @param {string} targetId 目标ID（如 'playerHands'）
     */
    self.addShake = function(targetId) {
        shakes.push({
            targetId: targetId,
            intensity: 8,
            life: 0.3,
            maxLife: 0.3
        });
    };
    
    /**
     * 获取当前震动偏移
     */
    self.getShakeOffset = function(targetId) {
        for (var i = 0; i < shakes.length; i++) {
            if (shakes[i].targetId === targetId) {
                var shake = shakes[i];
                var progress = shake.life / shake.maxLife;
                var intensity = shake.intensity * progress;
                return {
                    x: (Math.random() - 0.5) * intensity * 2,
                    y: (Math.random() - 0.5) * intensity * 2
                };
            }
        }
        return { x: 0, y: 0 };
    };
    
    // ==================== 更新与渲染 ====================
    
    /**
     * 更新所有特效
     */
    self.update = function(dt) {
        // 更新浮动文字
        for (var i = floatingTexts.length - 1; i >= 0; i--) {
            var ft = floatingTexts[i];
            ft.life -= dt;
            ft.y += ft.velocityY * dt;
            ft.alpha = Math.max(0, ft.life / ft.maxLife);
            ft.scale = Math.min(1, 1.5 - ft.life / ft.maxLife);  // 从0.5放大到1
            
            if (ft.life <= 0) {
                floatingTexts.splice(i, 1);
            }
        }
        
        // 更新粒子
        for (var j = particles.length - 1; j >= 0; j--) {
            var p = particles[j];
            p.life -= dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.gravity * dt;
            p.alpha = Math.max(0, p.life / p.maxLife);
            
            if (p.life <= 0) {
                particles.splice(j, 1);
            }
        }
        
        // 更新闪烁
        for (var k = flashes.length - 1; k >= 0; k--) {
            var f = flashes[k];
            f.life -= dt;
            f.alpha = Math.max(0, f.life / f.maxLife) * 0.8;
            f.radius = f.maxRadius - (f.maxRadius - f.radius) * (f.life / f.maxLife);
            
            if (f.life <= 0) {
                flashes.splice(k, 1);
            }
        }
        
        // 更新震动
        for (var m = shakes.length - 1; m >= 0; m--) {
            shakes[m].life -= dt;
            if (shakes[m].life <= 0) {
                shakes.splice(m, 1);
            }
        }
        
        // 更新屏幕闪烁
        if (self.screenFlash.active) {
            self.screenFlash.timer -= dt;
            if (self.screenFlash.timer <= 0) {
                self.screenFlash.active = false;
            }
        }
        
        // 更新拾取动画
        for (var n = pickupAnimations.length - 1; n >= 0; n--) {
            var anim = pickupAnimations[n];
            anim.progress += dt / anim.duration;
            
            if (anim.progress >= 1) {
                // 动画完成，进入弹跳阶段
                anim.progress = 1;
                anim.bounceTime += dt;
                
                if (anim.bounceTime >= 0.4) {
                    // 弹跳完成，移除动画
                    pickupAnimations.splice(n, 1);
                }
            }
        }
    };
    
    /**
     * 渲染所有特效
     * @param {CanvasRenderingContext2D} ctx 画布上下文
     */
    self.render = function(ctx) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        
        // ===== 渲染屏幕边框闪烁（共享订单出现时） =====
        if (self.screenFlash.active) {
            var progress = self.screenFlash.timer / self.screenFlash.duration;
            var flashOn = Math.floor(Date.now() / 100) % 2 === 0;
            
            if (flashOn) {
                ctx.save();
                
                // 绘制闪烁的粗边框
                var borderWidth = 15 + Math.sin(Date.now() / 50) * 5;
                ctx.strokeStyle = self.screenFlash.color;
                ctx.lineWidth = borderWidth;
                ctx.globalAlpha = 0.8 * progress;
                ctx.strokeRect(borderWidth / 2, borderWidth / 2, 
                    screenWidth - borderWidth, screenHeight - borderWidth);
                
                // 四角高亮
                var cornerSize = 60;
                ctx.fillStyle = '#FFD700';
                ctx.globalAlpha = 0.9 * progress;
                
                // 左上角
                ctx.fillRect(0, 0, cornerSize, 8);
                ctx.fillRect(0, 0, 8, cornerSize);
                // 右上角
                ctx.fillRect(screenWidth - cornerSize, 0, cornerSize, 8);
                ctx.fillRect(screenWidth - 8, 0, 8, cornerSize);
                // 左下角
                ctx.fillRect(0, screenHeight - 8, cornerSize, 8);
                ctx.fillRect(0, screenHeight - cornerSize, 8, cornerSize);
                // 右下角
                ctx.fillRect(screenWidth - cornerSize, screenHeight - 8, cornerSize, 8);
                ctx.fillRect(screenWidth - 8, screenHeight - cornerSize, 8, cornerSize);
                
                ctx.restore();
            }
        }
        
        // 渲染闪烁效果
        for (var k = 0; k < flashes.length; k++) {
            var f = flashes[k];
            ctx.save();
            ctx.globalAlpha = f.alpha;
            ctx.fillStyle = f.color;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        
        // 渲染粒子
        for (var j = 0; j < particles.length; j++) {
            var p = particles[j];
            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            
            if (p.type === 'star') {
                // 星星形状
                self.drawStar(ctx, p.x, p.y, p.size);
            } else {
                // 圆形
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        
        // 渲染浮动文字
        for (var i = 0; i < floatingTexts.length; i++) {
            var ft = floatingTexts[i];
            ctx.save();
            ctx.globalAlpha = ft.alpha;
            ctx.fillStyle = ft.color;
            ctx.font = 'bold ' + Math.floor(ft.size * ft.scale) + 'px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // 描边效果
            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.lineWidth = 3;
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillText(ft.text, ft.x, ft.y);
            
            ctx.restore();
        }
    };
    
    /**
     * 绘制星星
     */
    self.drawStar = function(ctx, x, y, size) {
        ctx.beginPath();
        for (var i = 0; i < 5; i++) {
            var angle = (i * 4 * Math.PI / 5) - Math.PI / 2;
            var px = x + Math.cos(angle) * size;
            var py = y + Math.sin(angle) * size;
            if (i === 0) {
                ctx.moveTo(px, py);
            } else {
                ctx.lineTo(px, py);
            }
        }
        ctx.closePath();
        ctx.fill();
    };
    
    /**
     * 清空所有特效
     */
    self.clear = function() {
        floatingTexts = [];
        particles = [];
        flashes = [];
        shakes = [];
    };
    
    // ==================== 共享订单专属特效 ====================
    
    /**
     * 共享订单出现 - 超级震撼全屏效果
     */
    self.addSharedOrderAppear = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var midY = screenHeight / 2;
        
        // ===== 第一阶段：全屏白色闪烁 =====
        flashes.push({
            x: screenWidth / 2,
            y: screenHeight / 2,
            radius: screenWidth,
            maxRadius: screenWidth,
            color: '#FFF',
            alpha: 0.8,
            life: 0.3,
            maxLife: 0.3,
            isFullScreen: true
        });
        
        // ===== 第二阶段：金色中央爆炸 =====
        self.addFlash(screenWidth / 2, midY, 350, '#FFD700', 0.8);
        
        // ===== 第三阶段：四个角落向中心的光线 =====
        var corners = [
            { x: 0, y: 0 },
            { x: screenWidth, y: 0 },
            { x: 0, y: screenHeight },
            { x: screenWidth, y: screenHeight }
        ];
        for (var c = 0; c < corners.length; c++) {
            var corner = corners[c];
            var dx = screenWidth / 2 - corner.x;
            var dy = midY - corner.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var vx = (dx / dist) * 400;
            var vy = (dy / dist) * 400;
            
            for (var p = 0; p < 8; p++) {
                particles.push({
                    x: corner.x + (Math.random() - 0.5) * 50,
                    y: corner.y + (Math.random() - 0.5) * 50,
                    vx: vx + (Math.random() - 0.5) * 50,
                    vy: vy + (Math.random() - 0.5) * 50,
                    size: 8 + Math.random() * 6,
                    color: '#FFD700',
                    alpha: 1,
                    life: 0.5 + Math.random() * 0.2,
                    maxLife: 0.5 + Math.random() * 0.2,
                    gravity: 0,
                    type: 'star'
                });
            }
        }
        
        // ===== 第四阶段：中央粒子大爆发 =====
        for (var i = 0; i < 60; i++) {
            var angle = (Math.PI * 2 / 60) * i;
            var speed = 200 + Math.random() * 150;
            particles.push({
                x: screenWidth / 2,
                y: midY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 6 + Math.random() * 6,
                color: ['#FFD700', '#FF6B35', '#FFA500', '#FFEB3B'][Math.floor(Math.random() * 4)],
                alpha: 1,
                life: 1.0 + Math.random() * 0.5,
                maxLife: 1.0 + Math.random() * 0.5,
                gravity: 0,
                type: 'star'
            });
        }
        
        // ===== 震撼大标题 =====
        floatingTexts.push({
            text: '⚡⚡ 共享订单来了！⚡⚡',
            x: screenWidth / 2,
            y: midY - 80,
            startY: midY - 80,
            color: '#FFD700',
            size: 40,
            alpha: 1,
            life: 3,
            maxLife: 3,
            scale: 0.2,
            velocityY: -20
        });
        
        // ===== 副标题提示 =====
        floatingTexts.push({
            text: '快完成你的任务！',
            x: screenWidth / 2,
            y: midY - 30,
            startY: midY - 30,
            color: '#FFF',
            size: 24,
            alpha: 1,
            life: 2.5,
            maxLife: 2.5,
            scale: 0.3,
            velocityY: -15
        });
        
        // ===== 启动全屏闪烁动画（持续一段时间） =====
        self.startScreenFlash('#FF6B35', 1.5);
    };
    
    /**
     * 启动持续的屏幕边框闪烁
     */
    self.startScreenFlash = function(color, duration) {
        self.screenFlash = {
            active: true,
            color: color,
            duration: duration,
            timer: duration
        };
    };
    
    /**
     * 共享订单单人完成 - 确认特效
     */
    self.addSharedOrderPartComplete = function(x, y, label) {
        // 绿色确认粒子
        for (var i = 0; i < 12; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 60 + Math.random() * 40;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 4 + Math.random() * 3,
                color: '#4CAF50',
                alpha: 1,
                life: 0.5,
                maxLife: 0.5,
                gravity: 0,
                type: 'star'
            });
        }
        
        // 完成文字
        self.addFloatingText(label + '完成!', x, y - 30, '#4CAF50', 20);
    };
    
    /**
     * 共享订单全部完成 - 庆祝特效（超级夸张情绪爆发）
     */
    self.addSharedOrderComplete = function(bonusAmount) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var midY = screenHeight / 2;
        
        // ===== 第一波：中央大爆炸 =====
        self.addFlash(screenWidth / 2, midY, 400, '#FFD700', 1.0);
        
        // ===== 第二波：金币雨（从上方落下）=====
        for (var c = 0; c < 40; c++) {
            var coinX = Math.random() * screenWidth;
            var coinDelay = Math.random() * 0.5;
            particles.push({
                x: coinX,
                y: -20 - Math.random() * 100,
                vx: (Math.random() - 0.5) * 50,
                vy: 100 + Math.random() * 100,
                size: 6 + Math.random() * 4,
                color: '#FFD700',
                alpha: 1,
                life: 2 + Math.random() * 0.5 + coinDelay,
                maxLife: 2 + Math.random() * 0.5 + coinDelay,
                gravity: 200,
                type: 'coin',
                delay: coinDelay
            });
        }
        
        // ===== 第三波：彩色星星爆发 =====
        for (var i = 0; i < 80; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 150 + Math.random() * 250;
            var startX = screenWidth / 2 + (Math.random() - 0.5) * 60;
            var startY = midY + (Math.random() - 0.5) * 30;
            particles.push({
                x: startX,
                y: startY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 80,
                size: 5 + Math.random() * 7,
                color: ['#FFD700', '#FFA500', '#FF6B35', '#4CAF50', '#E91E63', '#9C27B0'][Math.floor(Math.random() * 6)],
                alpha: 1,
                life: 1.2 + Math.random() * 0.6,
                maxLife: 1.2 + Math.random() * 0.6,
                gravity: 60,
                type: 'star'
            });
        }
        
        // ===== 主标题：庆祝文字（超大） =====
        floatingTexts.push({
            text: '🎉 大成功! 🎉',
            x: screenWidth / 2,
            y: midY - 30,
            startY: midY - 30,
            color: '#FFD700',
            size: 42,
            alpha: 1,
            life: 3,
            maxLife: 3,
            scale: 0.3,
            velocityY: -50
        });
        
        // ===== 金币奖励提示（闪闪发光） =====
        floatingTexts.push({
            text: '+$' + (bonusAmount || '???') + ' 奖励!',
            x: screenWidth / 2,
            y: midY + 30,
            startY: midY + 30,
            color: '#4CAF50',
            size: 32,
            alpha: 1,
            life: 2.5,
            maxLife: 2.5,
            scale: 0.4,
            velocityY: -35
        });
        
        // ===== +90%加成标签 =====
        floatingTexts.push({
            text: '⭐ +90% 加成 ⭐',
            x: screenWidth / 2,
            y: midY + 70,
            startY: midY + 70,
            color: '#FF6B35',
            size: 24,
            alpha: 1,
            life: 2,
            maxLife: 2,
            scale: 0.5,
            velocityY: -25
        });
    };
    
    /**
     * 共享订单失败 - 失败特效（明显的失败反馈）
     */
    self.addSharedOrderFail = function(partialSuccess, partialAmount) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var midY = screenHeight / 2;
        
        // ===== 红色警告闪烁（多次） =====
        self.addFlash(screenWidth / 2, midY, 250, '#F44336', 0.6);
        
        // ===== 破碎效果：向下坠落的灰色碎片 =====
        for (var i = 0; i < 30; i++) {
            var startX = screenWidth / 2 + (Math.random() - 0.5) * 200;
            var startY = midY - 50 + Math.random() * 30;
            particles.push({
                x: startX,
                y: startY,
                vx: (Math.random() - 0.5) * 80,
                vy: 50 + Math.random() * 100,
                size: 4 + Math.random() * 4,
                color: '#666',
                alpha: 1,
                life: 1 + Math.random() * 0.5,
                maxLife: 1 + Math.random() * 0.5,
                gravity: 300,
                type: 'debris'
            });
        }
        
        // ===== 红色X粒子 =====
        for (var j = 0; j < 20; j++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 60 + Math.random() * 80;
            particles.push({
                x: screenWidth / 2,
                y: midY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 5 + Math.random() * 3,
                color: '#F44336',
                alpha: 1,
                life: 0.6 + Math.random() * 0.3,
                maxLife: 0.6 + Math.random() * 0.3,
                gravity: 0,
                type: 'star'
            });
        }
        
        if (partialSuccess) {
            // ===== 部分成功：一人完成 =====
            floatingTexts.push({
                text: '⚠️ 队友未完成 ⚠️',
                x: screenWidth / 2,
                y: midY - 40,
                startY: midY - 40,
                color: '#FF9800',
                size: 28,
                alpha: 1,
                life: 2.5,
                maxLife: 2.5,
                scale: 0.4,
                velocityY: -40
            });
            
            floatingTexts.push({
                text: '仅获得 $' + partialAmount,
                x: screenWidth / 2,
                y: midY + 10,
                startY: midY + 10,
                color: '#FFF',
                size: 22,
                alpha: 1,
                life: 2,
                maxLife: 2,
                scale: 0.5,
                velocityY: -30
            });
            
            floatingTexts.push({
                text: '(无加成)',
                x: screenWidth / 2,
                y: midY + 45,
                startY: midY + 45,
                color: '#999',
                size: 16,
                alpha: 1,
                life: 1.5,
                maxLife: 1.5,
                scale: 0.6,
                velocityY: -20
            });
        } else {
            // ===== 完全失败：双方都没完成 =====
            floatingTexts.push({
                text: '💔 共享订单失败 💔',
                x: screenWidth / 2,
                y: midY - 20,
                startY: midY - 20,
                color: '#F44336',
                size: 32,
                alpha: 1,
                life: 2.5,
                maxLife: 2.5,
                scale: 0.3,
                velocityY: -45
            });
            
            floatingTexts.push({
                text: '双方都未完成，0奖励',
                x: screenWidth / 2,
                y: midY + 30,
                startY: midY + 30,
                color: '#999',
                size: 20,
                alpha: 1,
                life: 2,
                maxLife: 2,
                scale: 0.5,
                velocityY: -30
            });
        }
    };
    
    /**
     * 共享订单部分成功（仅一人完成）
     */
    self.addSharedOrderPartialSuccess = function(whoCompleted, amount) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var midY = screenHeight / 2;
        
        // 橙色闪光（介于成功和失败之间）
        self.addFlash(screenWidth / 2, midY, 180, '#FF9800', 0.5);
        
        // 少量金色粒子
        for (var i = 0; i < 20; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 80 + Math.random() * 60;
            particles.push({
                x: screenWidth / 2,
                y: midY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 50,
                size: 4 + Math.random() * 3,
                color: '#FFD700',
                alpha: 1,
                life: 0.8,
                maxLife: 0.8,
                gravity: 100,
                type: 'coin'
            });
        }
        
        floatingTexts.push({
            text: whoCompleted + '独自完成!',
            x: screenWidth / 2,
            y: midY - 30,
            startY: midY - 30,
            color: '#FF9800',
            size: 26,
            alpha: 1,
            life: 2,
            maxLife: 2,
            scale: 0.4,
            velocityY: -40
        });
        
        floatingTexts.push({
            text: '+$' + amount + ' (无加成)',
            x: screenWidth / 2,
            y: midY + 20,
            startY: midY + 20,
            color: '#FFF',
            size: 22,
            alpha: 1,
            life: 2,
            maxLife: 2,
            scale: 0.5,
            velocityY: -30
        });
    };
    
    return self;
})();

