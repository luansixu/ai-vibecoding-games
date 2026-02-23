/**
 * 霓虹赛博风格视觉效果模块
 * 包含所有赛博朋克风格的视觉增强效果
 */

var CyberEffects = (function() {
    'use strict';
    
    var self = {};
    
    // 环境粒子数组
    var ambientParticles = [];
    
    // 时间变量（用于动画）
    var time = 0;
    
    // ========================================
    // 初始化
    // ========================================
    
    /**
     * 初始化赛博效果
     */
    self.init = function() {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        // 初始化环境粒子
        initAmbientParticles();
        
        console.log('[CyberEffects] 霓虹赛博风格已启用');
    };
    
    /**
     * 初始化环境粒子
     */
    function initAmbientParticles() {
        var config = CONFIG.CyberStyle.ambientParticles;
        if (!config || !config.enabled) return;
        
        ambientParticles = [];
        for (var i = 0; i < config.count; i++) {
            ambientParticles.push({
                x: Math.random() * CONFIG.Screen.width,
                y: Math.random() * CONFIG.Screen.height,
                size: config.minSize + Math.random() * (config.maxSize - config.minSize),
                color: config.colors[Math.floor(Math.random() * config.colors.length)],
                speedX: (Math.random() - 0.5) * config.speed,
                speedY: (Math.random() - 0.5) * config.speed,
                alpha: 0.3 + Math.random() * 0.7,
                twinkleSpeed: 1 + Math.random() * 3
            });
        }
    };
    
    // ========================================
    // 更新
    // ========================================
    
    /**
     * 更新赛博效果
     */
    self.update = function(deltaTime) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        time += deltaTime;
        
        // 更新环境粒子
        updateAmbientParticles(deltaTime);
    };
    
    /**
     * 更新环境粒子
     */
    function updateAmbientParticles(deltaTime) {
        var config = CONFIG.CyberStyle.ambientParticles;
        if (!config || !config.enabled) return;
        
        ambientParticles.forEach(function(p) {
            p.x += p.speedX * deltaTime;
            p.y += p.speedY * deltaTime;
            
            // 边界循环
            if (p.x < 0) p.x = CONFIG.Screen.width;
            if (p.x > CONFIG.Screen.width) p.x = 0;
            if (p.y < 0) p.y = CONFIG.Screen.height;
            if (p.y > CONFIG.Screen.height) p.y = 0;
        });
    };
    
    // ========================================
    // 渲染 - 背景层（最底层）
    // ========================================
    
    /**
     * 渲染赛博背景（在地图之前渲染）
     */
    self.renderBackground = function(ctx) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        // [E] 背景渐变
        renderBackgroundGradient(ctx);
        
        // [Q] 视差背景层 - 增强移动感
        renderParallaxLayers(ctx);
        
        // [F] 地板纹理 - 网格线（已改为世界坐标系）
        renderFloorGrid(ctx);
    };
    
    /**
     * [E] 渲染背景渐变
     */
    function renderBackgroundGradient(ctx) {
        var config = CONFIG.CyberStyle.backgroundGradient;
        if (!config || !config.enabled) return;
        
        var gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.Screen.height);
        gradient.addColorStop(0, config.topColor);
        gradient.addColorStop(0.5, config.middleColor);
        gradient.addColorStop(1, config.bottomColor);
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);
    };
    
    /**
     * [F] 渲染地板网格纹理（跟随摄像机移动的世界坐标系）
     */
    function renderFloorGrid(ctx) {
        var config = CONFIG.CyberStyle.floorTexture;
        if (!config || !config.enabled) return;
        
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var spacing = config.gridSpacing;
        
        // 获取摄像机位置用于偏移计算
        var camOffsetX = 0;
        var camOffsetY = 0;
        if (typeof Camera !== 'undefined') {
            var ppm = CONFIG.Game.pixelsPerMeter;
            camOffsetX = (Camera.x * ppm) % spacing;
            camOffsetY = (Camera.y * ppm) % spacing;
        }
        
        ctx.strokeStyle = config.gridColor;
        ctx.lineWidth = 1;
        
        // 垂直线 - 跟随摄像机水平移动
        for (var x = -spacing + camOffsetX; x < w + spacing; x += spacing) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        
        // 水平线 - 跟随摄像机垂直移动
        for (var y = -spacing + camOffsetY; y < h + spacing; y += spacing) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
        
        // 扫描线效果
        if (config.scanlineAlpha > 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, ' + config.scanlineAlpha + ')';
            for (var sy = 0; sy < h; sy += 2) {
                ctx.fillRect(0, sy, w, 1);
            }
        }
    };
    
    /**
     * [Q] 渲染视差背景层 - 多层背景增强深度感
     */
    function renderParallaxLayers(ctx) {
        var config = CONFIG.CyberStyle.parallaxLayers;
        if (!config || !config.enabled) return;
        
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        
        // 获取摄像机位置
        var camX = 0;
        var camY = 0;
        if (typeof Camera !== 'undefined') {
            camX = Camera.x * CONFIG.Game.pixelsPerMeter;
            camY = Camera.y * CONFIG.Game.pixelsPerMeter;
        }
        
        // 渲染城市天际线（最远层）
        if (config.citylineEnabled) {
            renderCityline(ctx, camX, config.citylineColor, config.citylineSpeedFactor);
        }
        
        // 渲染各个视差层
        config.layers.forEach(function(layer, index) {
            renderParallaxDots(ctx, layer, camX, camY);
        });
    };
    
    /**
     * 渲染城市天际线剪影
     */
    function renderCityline(ctx, camX, color, speedFactor) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        
        // 基于摄像机位置计算偏移
        var offset = (camX * speedFactor) % (w * 2);
        
        ctx.fillStyle = color;
        
        // 生成建筑物剪影
        var buildings = [
            { x: 0, width: 60, height: 80 },
            { x: 70, width: 40, height: 120 },
            { x: 120, width: 80, height: 60 },
            { x: 210, width: 50, height: 150 },
            { x: 270, width: 70, height: 90 },
            { x: 350, width: 45, height: 130 },
            { x: 405, width: 90, height: 70 },
            { x: 505, width: 55, height: 110 },
            { x: 570, width: 65, height: 85 },
            { x: 645, width: 75, height: 140 }
        ];
        
        // 绘制两组建筑物以实现无缝循环
        for (var repeat = -1; repeat <= 1; repeat++) {
            var baseX = repeat * w - offset;
            buildings.forEach(function(b, buildingIndex) {
                var bx = baseX + b.x;
                if (bx + b.width < 0 || bx > w) return;
                
                var by = h - b.height - 100;  // 底部留出空间
                
                // 建筑物主体
                ctx.fillStyle = color;
                ctx.fillRect(bx, by, b.width, b.height);
                
                // 添加窗户光点（使用伪随机，避免闪烁）
                ctx.fillStyle = 'rgba(0, 255, 200, 0.15)';
                var windowIndex = 0;
                for (var wy = by + 10; wy < by + b.height - 10; wy += 15) {
                    for (var wx = bx + 5; wx < bx + b.width - 5; wx += 12) {
                        // 使用基于位置的伪随机，保持窗户稳定
                        var seed = (buildingIndex * 100 + windowIndex * 7) % 10;
                        if (seed > 3) {
                            ctx.fillRect(wx, wy, 4, 6);
                        }
                        windowIndex++;
                    }
                }
            });
        }
    };
    
    /**
     * 渲染视差点阵层
     */
    function renderParallaxDots(ctx, layer, camX, camY) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var spacing = layer.spacing;
        
        // 根据速度因子计算偏移
        var offsetX = (camX * layer.speedFactor) % spacing;
        var offsetY = (camY * layer.speedFactor) % spacing;
        
        ctx.fillStyle = layer.color;
        
        // 绘制点阵
        for (var x = -spacing + offsetX; x < w + spacing; x += spacing) {
            for (var y = -spacing + offsetY; y < h + spacing; y += spacing) {
                ctx.beginPath();
                ctx.arc(x, y, layer.dotSize, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    };
    
    // ========================================
    // 渲染 - 实体增强
    // ========================================
    
    /**
     * 渲染实体发光效果（只设置阴影，不绘制覆盖层）
     * 返回发光颜色供后续使用
     */
    self.renderEntityGlow = function(ctx, entity, screenX, screenY, w, h) {
        // 此函数不再绘制任何内容，发光效果改为在实体绘制时通过shadowBlur实现
        // 保留函数以防其他地方调用
    };
    
    /**
     * 获取实体发光颜色
     */
    self.getEntityGlowColor = function(entity) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return null;
        
        var config = CONFIG.CyberStyle.entityGlow;
        if (!config || !config.enabled) return null;
        
        if (entity.type === 'human') {
            // 区分玩家（金黄）和队友AI（青绿）
            return entity.isPlayerControlled ? config.humanColor : '#00ffcc';
        } else if (entity.type === 'monsterPlayer') {
            return config.monsterColor;
        } else {
            return config.minionColor;
        }
    };
    
    /**
     * 渲染实体阴影（在实体之前渲染）
     */
    self.renderEntityShadow = function(ctx, entity, screenX, screenY, w, h) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        var config = CONFIG.CyberStyle.entityShadow;
        if (!config || !config.enabled) return;
        
        var ppm = CONFIG.Game.pixelsPerMeter;
        var shadowY = screenY + h + config.offsetY * ppm;
        var shadowW = w * config.scaleX;
        var shadowH = h * config.scaleY;
        
        ctx.save();
        ctx.fillStyle = config.color;
        ctx.beginPath();
        ctx.ellipse(screenX, shadowY, shadowW / 2, shadowH / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    };
    
    /**
     * 渲染像素眼睛
     */
    self.renderPixelEyes = function(ctx, entity, screenX, screenY, w, h) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        var config = CONFIG.CyberStyle.pixelEyes;
        if (!config || !config.enabled) return;
        
        var eyeSize = config.eyeSize;
        var eyeY = screenY + h * 0.25;  // 眼睛在上方1/4处
        var spacing = w * config.eyeSpacing;
        
        // 眼睛颜色（怪物红眼）
        var eyeColor = (entity.type === 'human') ? config.eyeColor : config.monsterEyeColor;
        
        ctx.fillStyle = eyeColor;
        
        // 左眼
        ctx.fillRect(screenX - spacing - eyeSize / 2, eyeY, eyeSize, eyeSize);
        // 右眼
        ctx.fillRect(screenX + spacing - eyeSize / 2, eyeY, eyeSize, eyeSize);
        
        // 怪物眼睛发光
        if (entity.type !== 'human') {
            ctx.save();
            ctx.shadowColor = eyeColor;
            ctx.shadowBlur = 8;
            ctx.fillRect(screenX - spacing - eyeSize / 2, eyeY, eyeSize, eyeSize);
            ctx.fillRect(screenX + spacing - eyeSize / 2, eyeY, eyeSize, eyeSize);
            ctx.restore();
        }
    };
    
    /**
     * 获取呼吸动画缩放
     */
    self.getBreathingScale = function(entity) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return 1;
        
        var config = CONFIG.CyberStyle.breathingAnimation;
        if (!config || !config.enabled) return 1;
        
        // 每个实体有稍微不同的呼吸相位
        var phase = (entity.id || 0) * 0.5;
        var breathe = Math.sin(time * config.speed + phase) * config.scaleAmount;
        
        return 1 + breathe;
    };
    
    // ========================================
    // 渲染 - 门效果增强
    // ========================================
    
    /**
     * 渲染锁门脉冲效果
     */
    self.renderDoorPulse = function(ctx, door, screenX, screenY, w, h) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        if (door.state !== CONFIG.DoorState.LOCKED) return;
        
        var config = CONFIG.CyberStyle.doorPulse;
        if (!config || !config.enabled) return;
        
        var pulse = (Math.sin(time * config.pulseSpeed) + 1) / 2 * config.pulseIntensity;
        
        ctx.save();
        ctx.strokeStyle = config.pulseColor;
        ctx.lineWidth = 2;
        ctx.globalAlpha = pulse;
        ctx.shadowColor = config.pulseColor;
        ctx.shadowBlur = 15;
        ctx.strokeRect(screenX, screenY, w, h);
        ctx.restore();
    };
    
    /**
     * 渲染门框立体效果
     */
    self.renderDoorFrame = function(ctx, door, screenX, screenY, w, h) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        var config = CONFIG.CyberStyle.doorFrame;
        if (!config || !config.enabled) return;
        
        var frameW = config.frameWidth;
        
        // 高光边（左上）
        ctx.fillStyle = config.highlightColor;
        ctx.fillRect(screenX - frameW, screenY - frameW, w + frameW * 2, frameW);  // 上
        ctx.fillRect(screenX - frameW, screenY, frameW, h);  // 左
        
        // 阴影边（右下）
        ctx.fillStyle = config.shadowColor;
        ctx.fillRect(screenX, screenY + h, w + frameW, frameW);  // 下
        ctx.fillRect(screenX + w, screenY, frameW, h + frameW);  // 右
    };
    
    /**
     * 渲染锁链图案
     */
    self.renderLockChain = function(ctx, door, screenX, screenY, w, h) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        if (door.state !== CONFIG.DoorState.LOCKED) return;
        
        var config = CONFIG.CyberStyle.lockChain;
        if (!config || !config.enabled) return;
        
        var centerX = screenX + w / 2;
        var centerY = screenY + h / 2;
        
        // 绘制X形锁链
        ctx.save();
        ctx.strokeStyle = config.chainColor;
        ctx.lineWidth = 3;
        ctx.shadowColor = config.glowColor;
        ctx.shadowBlur = 5;
        
        // X形
        var size = Math.min(w, h) * 0.3;
        ctx.beginPath();
        ctx.moveTo(centerX - size, centerY - size);
        ctx.lineTo(centerX + size, centerY + size);
        ctx.moveTo(centerX + size, centerY - size);
        ctx.lineTo(centerX - size, centerY + size);
        ctx.stroke();
        
        // 中心锁
        ctx.fillStyle = config.glowColor;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    };
    
    // ========================================
    // 渲染 - 后处理效果（最顶层）
    // ========================================
    
    /**
     * 渲染所有后处理效果（在所有内容之后渲染）
     */
    self.renderPostProcess = function(ctx, playerEntity) {
        if (!CONFIG.CyberStyle || !CONFIG.CyberStyle.enabled) return;
        
        // [G] 环境粒子
        renderAmbientParticles(ctx);
        
        // [N] 楼层分界线
        renderFloorDividers(ctx);
        
        // [M] 怪物接近警示
        if (playerEntity) {
            renderDangerWarning(ctx, playerEntity);
        }
        
        // [L] 低血量红晕
        if (playerEntity) {
            renderLowHealthEffect(ctx, playerEntity);
        }
        
        // [H] 暗角效果（最后渲染）
        renderVignette(ctx);
    };
    
    /**
     * [G] 渲染环境粒子
     */
    function renderAmbientParticles(ctx) {
        var config = CONFIG.CyberStyle.ambientParticles;
        if (!config || !config.enabled) return;
        
        ambientParticles.forEach(function(p) {
            // 闪烁效果
            var twinkle = (Math.sin(time * p.twinkleSpeed) + 1) / 2;
            var alpha = p.alpha * (0.5 + twinkle * 0.5);
            
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = config.glowAmount * 10;
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        });
    };
    
    /**
     * [H] 渲染暗角效果
     */
    function renderVignette(ctx) {
        var config = CONFIG.CyberStyle.vignette;
        if (!config || !config.enabled) return;
        
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var centerX = w / 2;
        var centerY = h / 2;
        var maxDist = Math.sqrt(centerX * centerX + centerY * centerY);
        var innerRadius = maxDist * config.radius;
        
        var gradient = ctx.createRadialGradient(
            centerX, centerY, innerRadius * 0.5,
            centerX, centerY, maxDist
        );
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, ' + config.intensity + ')');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
    };
    
    /**
     * [L] 渲染低血量红晕效果
     */
    function renderLowHealthEffect(ctx, player) {
        var config = CONFIG.CyberStyle.lowHealthEffect;
        if (!config || !config.enabled) return;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) return;
        
        var hpRatio = player.hp / player.maxHp;
        if (hpRatio > config.threshold) return;
        
        // 血量越低，效果越强
        var intensity = 1 - (hpRatio / config.threshold);
        var pulse = (Math.sin(time * config.pulseSpeed) + 1) / 2;
        var alpha = intensity * (0.3 + pulse * 0.3);
        
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        
        // 红色边缘渐变
        var gradient = ctx.createRadialGradient(
            w / 2, h / 2, w * 0.3,
            w / 2, h / 2, w * 0.8
        );
        gradient.addColorStop(0, 'rgba(255, 0, 50, 0)');
        gradient.addColorStop(1, 'rgba(255, 0, 50, ' + alpha + ')');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
    };
    
    /**
     * [M] 渲染怪物接近警示
     */
    function renderDangerWarning(ctx, player) {
        var config = CONFIG.CyberStyle.dangerWarning;
        if (!config || !config.enabled) return;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) return;
        
        // 检查是否有怪物接近
        var nearestDist = Infinity;
        
        // 检查怪物玩家
        if (typeof Entities !== 'undefined') {
            Entities.monsterPlayers.forEach(function(monster) {
                if (monster.state !== CONFIG.EntityState.ALIVE) return;
                var dx = monster.x - player.x;
                var dy = monster.y - player.y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < nearestDist) nearestDist = dist;
            });
            
            // 检查杂兵
            Entities.minions.forEach(function(minion) {
                if (minion.state !== CONFIG.EntityState.ALIVE) return;
                var dx = minion.x - player.x;
                var dy = minion.y - player.y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < nearestDist) nearestDist = dist;
            });
        }
        
        if (nearestDist > config.distance) return;
        
        // 距离越近，警示越强
        var intensity = 1 - (nearestDist / config.distance);
        var pulse = (Math.sin(time * config.pulseSpeed) + 1) / 2;
        var alpha = intensity * pulse * 0.4;
        
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var edgeSize = 30;
        
        // 边缘红色闪烁
        ctx.fillStyle = 'rgba(255, 0, 100, ' + alpha + ')';
        ctx.fillRect(0, 0, w, edgeSize);  // 上
        ctx.fillRect(0, h - edgeSize, w, edgeSize);  // 下
        ctx.fillRect(0, 0, edgeSize, h);  // 左
        ctx.fillRect(w - edgeSize, 0, edgeSize, h);  // 右
    };
    
    /**
     * [O] 渲染地板刻度标记 - 在实际地板上绘制参照物
     */
    self.renderFloorMarkers = function(ctx) {
        var config = CONFIG.CyberStyle.floorMarkers;
        if (!config || !config.enabled) return;
        if (typeof Camera === 'undefined' || typeof Physics === 'undefined') return;
        
        var ppm = CONFIG.Game.pixelsPerMeter;
        var spacing = config.spacing;  // 米
        
        // 获取所有地板碰撞体
        var colliders = Physics.getStaticColliders();
        
        colliders.forEach(function(collider) {
            // 只处理地板类型
            if (collider.type !== 'floor' && collider.type !== 'ground') return;
            
            // 检查是否在视野内
            if (!Camera.isRectInView(collider.x, collider.y, collider.width, collider.height)) return;
            
            // 地板顶部Y坐标
            var floorTopY = collider.y + collider.height;
            var floorLeftX = collider.x;
            var floorRightX = collider.x + collider.width;
            
            // 计算刻度起始位置（对齐到spacing）
            var startX = Math.ceil(floorLeftX / spacing) * spacing;
            
            ctx.save();
            
            // 绘制刻度线
            var markerIndex = 0;
            for (var worldX = startX; worldX < floorRightX; worldX += spacing) {
                var screen = Camera.worldToScreen(worldX, floorTopY);
                
                // 判断是主刻度还是小刻度
                var isMajor = (Math.round(worldX / spacing) % config.majorInterval === 0);
                var lineHeight = isMajor ? config.majorLineHeight : config.lineHeight;
                var lineColor = isMajor ? config.majorColor : config.lineColor;
                
                // 发光效果
                ctx.strokeStyle = lineColor;
                ctx.lineWidth = config.lineWidth;
                ctx.shadowColor = lineColor;
                ctx.shadowBlur = config.glowIntensity * 10;
                
                // 绘制刻度线（从地板顶部向上）
                ctx.beginPath();
                ctx.moveTo(screen.x, screen.y);
                ctx.lineTo(screen.x, screen.y - lineHeight);
                ctx.stroke();
                
                // 主刻度显示距离数字
                if (isMajor && config.showDistance) {
                    ctx.shadowBlur = 0;
                    ctx.fillStyle = lineColor;
                    ctx.font = '10px ' + CONFIG.UI.fontFamily;
                    ctx.textAlign = 'center';
                    ctx.fillText(Math.round(worldX) + 'm', screen.x, screen.y - lineHeight - 5);
                }
                
                markerIndex++;
            }
            
            ctx.restore();
        });
    };
    
    /**
     * [P] 渲染管道电线装饰 - 赛博朋克风格
     */
    self.renderPipeDecoration = function(ctx) {
        var config = CONFIG.CyberStyle.pipeDecoration;
        if (!config || !config.enabled) return;
        if (typeof Camera === 'undefined' || typeof Physics === 'undefined') return;
        
        var ppm = CONFIG.Game.pixelsPerMeter;
        
        // 获取所有地板碰撞体
        var colliders = Physics.getStaticColliders();
        
        colliders.forEach(function(collider) {
            // 只处理地板类型（不处理墙壁）
            if (collider.type !== 'floor' && collider.type !== 'ground') return;
            
            // 检查是否在视野内
            if (!Camera.isRectInView(collider.x, collider.y, collider.width, collider.height)) return;
            
            var screen = Camera.worldToScreen(collider.x, collider.y + collider.height);
            var floorWidth = collider.width * ppm;
            var floorHeight = collider.height * ppm;
            
            ctx.save();
            
            // 绘制管道（沿着地板底部）
            var pipeY = screen.y + floorHeight - config.pipeWidth / 2;
            
            // 管道主体
            ctx.fillStyle = config.pipeColor;
            ctx.fillRect(screen.x, pipeY - config.pipeWidth / 2, floorWidth, config.pipeWidth);
            
            // 管道高光（顶部）
            ctx.fillStyle = config.pipeHighlight;
            ctx.fillRect(screen.x, pipeY - config.pipeWidth / 2, floorWidth, 2);
            
            // 绘制电线
            var wireSpacingPx = config.wireSpacing * ppm;
            var wireIndex = 0;
            for (var wx = 0; wx < floorWidth; wx += wireSpacingPx) {
                var wireColor = config.wireColors[wireIndex % config.wireColors.length];
                var wireX = screen.x + wx;
                
                // 波浪形电线
                ctx.strokeStyle = wireColor;
                ctx.lineWidth = 2;
                ctx.shadowColor = wireColor;
                ctx.shadowBlur = 4;
                
                ctx.beginPath();
                ctx.moveTo(wireX, pipeY);
                
                // 绘制垂下的电线
                var wireLength = 15 + Math.sin(wireIndex * 1.5) * 8;
                var swayX = Math.sin(time * 2 + wireIndex) * 3;
                
                ctx.quadraticCurveTo(
                    wireX + swayX, pipeY + wireLength / 2,
                    wireX + swayX * 0.5, pipeY + wireLength
                );
                ctx.stroke();
                
                wireIndex++;
            }
            
            // 绘制指示灯
            var indicatorSpacingPx = config.indicatorSpacing * ppm;
            var indicatorIndex = 0;
            for (var ix = indicatorSpacingPx / 2; ix < floorWidth; ix += indicatorSpacingPx) {
                var indicatorX = screen.x + ix;
                var indicatorColor = config.indicatorColors[indicatorIndex % config.indicatorColors.length];
                
                // 闪烁效果
                var blink = (Math.sin(time * config.blinkSpeed + indicatorIndex * 0.7) + 1) / 2;
                var alpha = 0.3 + blink * 0.7;
                
                // 发光背景
                ctx.shadowColor = indicatorColor;
                ctx.shadowBlur = 8 * alpha;
                
                // 指示灯
                ctx.fillStyle = indicatorColor;
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(indicatorX, pipeY, config.indicatorSize, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.globalAlpha = 1;
                indicatorIndex++;
            }
            
            ctx.restore();
        });
    };
    
    /**
     * [N] 渲染楼层分界线
     */
    function renderFloorDividers(ctx) {
        var config = CONFIG.CyberStyle.floorDivider;
        if (!config || !config.enabled) return;
        
        if (typeof Camera === 'undefined') return;
        
        var ppm = CONFIG.Game.pixelsPerMeter;
        var floorHeight = CONFIG.Map.dimensions.floorHeight;
        var floorCount = 8;  // 8层楼
        
        for (var floor = 0; floor <= floorCount; floor++) {
            var worldY = floor * floorHeight;
            var screen = Camera.worldToScreen(0, worldY);
            
            // 检查是否在视野内
            if (screen.y < -50 || screen.y > CONFIG.Screen.height + 50) continue;
            
            // 发光效果
            ctx.save();
            ctx.strokeStyle = config.lineColor;
            ctx.lineWidth = config.lineWidth;
            ctx.shadowColor = config.glowColor;
            ctx.shadowBlur = 10;
            
            ctx.beginPath();
            ctx.moveTo(0, screen.y);
            ctx.lineTo(CONFIG.Screen.width, screen.y);
            ctx.stroke();
            
            // 楼层标签
            ctx.fillStyle = config.lineColor;
            ctx.font = '12px ' + CONFIG.UI.fontFamily;
            ctx.fillText((floor + 1) + 'F', 10, screen.y - 5);
            
            ctx.restore();
        }
    };
    
    // ========================================
    // 清理
    // ========================================
    
    /**
     * 清理所有效果
     */
    self.clear = function() {
        ambientParticles = [];
        time = 0;
    };
    
    return self;
})();

