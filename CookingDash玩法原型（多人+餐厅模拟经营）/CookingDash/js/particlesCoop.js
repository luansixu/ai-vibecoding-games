/**
 * CookingDash 合作模式增强粒子效果系统
 * 包含：烤架白烟、切菜飞溅、冰晶、金币弹跳、拖尾等
 */

var ParticlesCoop = (function() {
    var self = {};

    // 粒子容器
    self.particles = [];
    self.trails = [];           // 拖尾效果
    self.steamEmitters = [];    // 蒸汽发射器
    self.glowEffects = [];      // 光晕效果

    // ==================== 初始化 ====================
    
    self.init = function() {
        self.particles = [];
        self.trails = [];
        self.steamEmitters = [];
        self.glowEffects = [];
    };

    // ==================== 更新 ====================
    
    self.update = function(dt) {
        self.updateParticles(dt);
        self.updateTrails(dt);
        self.updateSteamEmitters(dt);
        self.updateGlowEffects(dt);
    };

    self.updateParticles = function(dt) {
        for (var i = self.particles.length - 1; i >= 0; i--) {
            var p = self.particles[i];
            p.life -= dt;
            
            if (p.life <= 0) {
                self.particles.splice(i, 1);
                continue;
            }
            
            // 物理更新
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx += (p.ax || 0) * dt;
            p.vy += (p.ay || 0) * dt;
            
            // 重力
            if (p.gravity) {
                p.vy += p.gravity * dt;
            }
            
            // 阻尼
            if (p.friction) {
                p.vx *= (1 - p.friction * dt);
                p.vy *= (1 - p.friction * dt);
            }
            
            // 旋转
            if (p.rotationSpeed) {
                p.rotation = (p.rotation || 0) + p.rotationSpeed * dt;
            }
            
            // 缩放
            if (p.scaleSpeed) {
                p.scale = Math.max(0.01, (p.scale || 1) + p.scaleSpeed * dt);
            }
            
            // 透明度淡出
            if (p.fadeOut) {
                p.alpha = p.life / p.maxLife;
            }
            
            // 自定义更新
            if (p.onUpdate) {
                p.onUpdate(p, dt);
            }
        }
    };

    self.updateTrails = function(dt) {
        for (var i = self.trails.length - 1; i >= 0; i--) {
            var trail = self.trails[i];
            trail.life -= dt;
            
            if (trail.life <= 0) {
                self.trails.splice(i, 1);
                continue;
            }
            
            trail.alpha = trail.life / trail.maxLife;
        }
    };

    self.updateSteamEmitters = function(dt) {
        for (var i = self.steamEmitters.length - 1; i >= 0; i--) {
            var emitter = self.steamEmitters[i];
            
            if (!emitter.active) {
                self.steamEmitters.splice(i, 1);
                continue;
            }
            
            emitter.timer -= dt;
            if (emitter.timer <= 0) {
                emitter.timer = emitter.interval;
                self.emitSteam(emitter);
            }
        }
    };

    self.updateGlowEffects = function(dt) {
        for (var i = self.glowEffects.length - 1; i >= 0; i--) {
            var glow = self.glowEffects[i];
            glow.life -= dt;
            
            if (glow.life <= 0) {
                self.glowEffects.splice(i, 1);
                continue;
            }
            
            glow.phase += dt * glow.speed;
            glow.alpha = (Math.sin(glow.phase) * 0.3 + 0.7) * (glow.life / glow.maxLife);
        }
    };

    // ==================== 渲染 ====================
    
    self.render = function(ctx) {
        // 先渲染光晕（底层）
        self.renderGlowEffects(ctx);
        
        // 渲染拖尾
        self.renderTrails(ctx);
        
        // 渲染粒子
        self.renderParticles(ctx);
    };

    self.renderParticles = function(ctx) {
        for (var i = 0; i < self.particles.length; i++) {
            var p = self.particles[i];
            
            ctx.save();
            ctx.globalAlpha = p.alpha !== undefined ? p.alpha : 1;
            ctx.translate(p.x, p.y);
            
            if (p.rotation) {
                ctx.rotate(p.rotation);
            }
            
            var scale = p.scale || 1;
            ctx.scale(scale, scale);
            
            // 根据类型渲染
            switch (p.type) {
                case 'smoke':
                    self.renderSmoke(ctx, p);
                    break;
                case 'steam':
                    self.renderSteam(ctx, p);
                    break;
                case 'spark':
                    self.renderSpark(ctx, p);
                    break;
                case 'leaf':
                    self.renderLeaf(ctx, p);
                    break;
                case 'ice':
                    self.renderIce(ctx, p);
                    break;
                case 'coin':
                    self.renderCoin(ctx, p);
                    break;
                case 'star':
                    self.renderStar(ctx, p);
                    break;
                case 'fire':
                    self.renderFire(ctx, p);
                    break;
                case 'chili':
                    self.renderChiliSmoke(ctx, p);
                    break;
                default:
                    self.renderCircle(ctx, p);
            }
            
            ctx.restore();
        }
    };

    self.renderTrails = function(ctx) {
        for (var i = 0; i < self.trails.length; i++) {
            var trail = self.trails[i];
            
            ctx.save();
            ctx.globalAlpha = trail.alpha * 0.5;
            
            var gradient = ctx.createLinearGradient(
                trail.x1, trail.y1, trail.x2, trail.y2
            );
            gradient.addColorStop(0, 'rgba(' + trail.r + ',' + trail.g + ',' + trail.b + ',0)');
            gradient.addColorStop(1, 'rgba(' + trail.r + ',' + trail.g + ',' + trail.b + ',1)');
            
            ctx.strokeStyle = gradient;
            ctx.lineWidth = trail.width;
            ctx.lineCap = 'round';
            
            ctx.beginPath();
            ctx.moveTo(trail.x1, trail.y1);
            ctx.lineTo(trail.x2, trail.y2);
            ctx.stroke();
            
            ctx.restore();
        }
    };

    self.renderGlowEffects = function(ctx) {
        for (var i = 0; i < self.glowEffects.length; i++) {
            var glow = self.glowEffects[i];
            
            ctx.save();
            ctx.globalAlpha = glow.alpha;
            
            var gradient = ctx.createRadialGradient(
                glow.x, glow.y, 0,
                glow.x, glow.y, glow.radius
            );
            gradient.addColorStop(0, glow.color);
            gradient.addColorStop(0.5, glow.color.replace(')', ',0.5)').replace('rgb', 'rgba'));
            gradient.addColorStop(1, 'rgba(0,0,0,0)');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(glow.x, glow.y, glow.radius, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        }
    };

    // ==================== 粒子类型渲染 ====================
    
    self.renderSmoke = function(ctx, p) {
        var gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
        gradient.addColorStop(0, 'rgba(200,200,200,' + (p.alpha * 0.8) + ')');
        gradient.addColorStop(0.5, 'rgba(180,180,180,' + (p.alpha * 0.4) + ')');
        gradient.addColorStop(1, 'rgba(150,150,150,0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
    };

    self.renderSteam = function(ctx, p) {
        var gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
        gradient.addColorStop(0, 'rgba(255,255,255,' + (p.alpha * 0.6) + ')');
        gradient.addColorStop(0.6, 'rgba(240,240,255,' + (p.alpha * 0.3) + ')');
        gradient.addColorStop(1, 'rgba(220,220,255,0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
    };

    self.renderSpark = function(ctx, p) {
        ctx.fillStyle = p.color || '#FFA500';
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        
        // 发光
        ctx.shadowColor = p.color || '#FFA500';
        ctx.shadowBlur = 10;
        ctx.fill();
    };

    self.renderLeaf = function(ctx, p) {
        // 菜叶粒子
        ctx.fillStyle = p.color || '#4CAF50';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, p.rotation || 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 叶脉
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.8, 0);
        ctx.lineTo(p.size * 0.8, 0);
        ctx.stroke();
    };

    self.renderIce = function(ctx, p) {
        // 冰晶（六角形）
        ctx.fillStyle = 'rgba(200, 230, 255, ' + p.alpha + ')';
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + p.alpha + ')';
        ctx.lineWidth = 1;
        
        ctx.beginPath();
        for (var i = 0; i < 6; i++) {
            var angle = i * Math.PI / 3;
            var x = Math.cos(angle) * p.size;
            var y = Math.sin(angle) * p.size;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    };

    self.renderCoin = function(ctx, p) {
        // 金币（带厚度）
        ctx.fillStyle = '#B8860B';
        ctx.beginPath();
        ctx.ellipse(0, 3, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 高光
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.ellipse(-p.size * 0.3, -p.size * 0.15, p.size * 0.3, p.size * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // $符号
        ctx.fillStyle = '#8B7500';
        ctx.font = 'bold ' + (p.size * 0.8) + 'px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0);
    };

    self.renderStar = function(ctx, p) {
        ctx.fillStyle = p.color || '#FFD700';
        self.drawStar(ctx, 0, 0, 5, p.size, p.size * 0.5);
        ctx.fill();
    };

    self.renderFire = function(ctx, p) {
        var gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
        gradient.addColorStop(0, 'rgba(255, 255, 200, ' + p.alpha + ')');
        gradient.addColorStop(0.3, 'rgba(255, 200, 50, ' + (p.alpha * 0.8) + ')');
        gradient.addColorStop(0.6, 'rgba(255, 100, 0, ' + (p.alpha * 0.5) + ')');
        gradient.addColorStop(1, 'rgba(200, 0, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
    };

    self.renderChiliSmoke = function(ctx, p) {
        var gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
        gradient.addColorStop(0, 'rgba(255, 50, 50, ' + (p.alpha * 0.6) + ')');
        gradient.addColorStop(0.5, 'rgba(255, 100, 50, ' + (p.alpha * 0.3) + ')');
        gradient.addColorStop(1, 'rgba(255, 150, 100, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
    };

    self.renderCircle = function(ctx, p) {
        ctx.fillStyle = p.color || '#FFF';
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
    };

    // ==================== 效果生成器 ====================

    /**
     * 烤架烟雾效果
     */
    self.addGrillSmoke = function(x, y, intensity) {
        intensity = intensity || 1;
        var count = Math.ceil(2 * intensity);
        
        for (var i = 0; i < count; i++) {
            self.particles.push({
                type: 'smoke',
                x: x + (Math.random() - 0.5) * 30,
                y: y,
                vx: (Math.random() - 0.5) * 20,
                vy: -30 - Math.random() * 20,
                size: 8 + Math.random() * 10,
                scaleSpeed: 0.5,
                alpha: 0.6,
                fadeOut: true,
                life: 1.5 + Math.random() * 0.5,
                maxLife: 2,
                friction: 0.5
            });
        }
    };

    /**
     * 创建烤架蒸汽发射器
     */
    self.createSteamEmitter = function(x, y, id) {
        self.steamEmitters.push({
            id: id,
            x: x,
            y: y,
            timer: 0,
            interval: 0.15,
            active: true
        });
    };

    /**
     * 停止蒸汽发射器
     */
    self.stopSteamEmitter = function(id) {
        for (var i = 0; i < self.steamEmitters.length; i++) {
            if (self.steamEmitters[i].id === id) {
                self.steamEmitters[i].active = false;
                break;
            }
        }
    };

    self.emitSteam = function(emitter) {
        self.particles.push({
            type: 'steam',
            x: emitter.x + (Math.random() - 0.5) * 20,
            y: emitter.y,
            vx: (Math.random() - 0.5) * 15,
            vy: -40 - Math.random() * 20,
            size: 6 + Math.random() * 8,
            scaleSpeed: 0.8,
            alpha: 0.5,
            fadeOut: true,
            life: 1 + Math.random() * 0.5,
            maxLife: 1.5,
            friction: 0.3
        });
    };

    /**
     * 切菜飞溅效果
     */
    self.addChopSplash = function(x, y, color) {
        color = color || '#4CAF50';
        var count = 8;
        
        for (var i = 0; i < count; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 80 + Math.random() * 60;
            
            self.particles.push({
                type: 'leaf',
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 50,
                size: 4 + Math.random() * 4,
                color: color,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 10,
                gravity: 200,
                alpha: 1,
                fadeOut: true,
                life: 0.8 + Math.random() * 0.4,
                maxLife: 1.2,
                friction: 1
            });
        }
    };

    /**
     * 冰冻效果
     */
    self.addFreezeEffect = function(x, y) {
        // 冰晶粒子
        var count = 15;
        for (var i = 0; i < count; i++) {
            var angle = Math.random() * Math.PI * 2;
            var dist = Math.random() * 40;
            
            self.particles.push({
                type: 'ice',
                x: x + Math.cos(angle) * dist,
                y: y + Math.sin(angle) * dist,
                vx: Math.cos(angle) * 30,
                vy: Math.sin(angle) * 30 - 20,
                size: 5 + Math.random() * 5,
                rotation: Math.random() * Math.PI,
                rotationSpeed: (Math.random() - 0.5) * 3,
                gravity: 50,
                alpha: 1,
                fadeOut: true,
                life: 1 + Math.random() * 0.5,
                maxLife: 1.5,
                friction: 2
            });
        }
        
        // 冰冻光晕
        self.glowEffects.push({
            x: x,
            y: y,
            radius: 60,
            color: 'rgb(100, 200, 255)',
            alpha: 0.8,
            phase: 0,
            speed: 5,
            life: 2,
            maxLife: 2
        });
    };

    /**
     * 辣椒烟雾效果
     */
    self.addChiliSmoke = function(x, y) {
        var count = 20;
        for (var i = 0; i < count; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 50 + Math.random() * 50;
            
            self.particles.push({
                type: 'chili',
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 15 + Math.random() * 15,
                scaleSpeed: 1,
                alpha: 0.7,
                fadeOut: true,
                life: 1 + Math.random() * 0.5,
                maxLife: 1.5,
                friction: 2
            });
        }
        
        // 红色光晕
        self.glowEffects.push({
            x: x,
            y: y,
            radius: 80,
            color: 'rgb(255, 100, 50)',
            alpha: 0.6,
            phase: 0,
            speed: 8,
            life: 1.5,
            maxLife: 1.5
        });
    };

    /**
     * 金币弹跳效果
     */
    self.addCoinBounce = function(x, y, count) {
        count = count || 5;
        
        for (var i = 0; i < count; i++) {
            var angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.6;
            var speed = 150 + Math.random() * 100;
            
            self.particles.push({
                type: 'coin',
                x: x,
                y: y,
                vx: Math.cos(angle) * speed * (Math.random() * 0.5 + 0.5),
                vy: Math.sin(angle) * speed,
                size: 8 + Math.random() * 4,
                rotation: 0,
                rotationSpeed: (Math.random() - 0.5) * 15,
                gravity: 400,
                alpha: 1,
                fadeOut: false,
                life: 1.5,
                maxLife: 1.5,
                friction: 0.5,
                onUpdate: function(p, dt) {
                    // 地面弹跳
                    if (p.y > y + 20 && p.vy > 0) {
                        p.vy *= -0.6;
                        p.vx *= 0.8;
                    }
                }
            });
        }
    };

    /**
     * 拖尾效果
     */
    self.addTrail = function(x1, y1, x2, y2, color, width) {
        var rgb = self.hexToRgb(color || '#FFD700');
        
        self.trails.push({
            x1: x1,
            y1: y1,
            x2: x2,
            y2: y2,
            r: rgb.r,
            g: rgb.g,
            b: rgb.b,
            width: width || 4,
            alpha: 1,
            life: 0.3,
            maxLife: 0.3
        });
    };

    /**
     * 烤架热力光晕
     */
    self.addHeatGlow = function(x, y, duration) {
        self.glowEffects.push({
            x: x,
            y: y,
            radius: 50,
            color: 'rgb(255, 150, 50)',
            alpha: 0.5,
            phase: 0,
            speed: 3,
            life: duration || 999,
            maxLife: duration || 999
        });
    };

    /**
     * 完成光芒
     */
    self.addCompletionGlow = function(x, y) {
        // 光芒粒子
        var count = 12;
        for (var i = 0; i < count; i++) {
            var angle = (i / count) * Math.PI * 2;
            var speed = 100;
            
            self.particles.push({
                type: 'star',
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 6,
                color: '#FFD700',
                alpha: 1,
                fadeOut: true,
                life: 0.5,
                maxLife: 0.5,
                friction: 3
            });
        }
        
        // 闪光
        self.glowEffects.push({
            x: x,
            y: y,
            radius: 40,
            color: 'rgb(255, 215, 0)',
            alpha: 1,
            phase: 0,
            speed: 20,
            life: 0.3,
            maxLife: 0.3
        });
    };

    /**
     * 火焰效果（烧焦警告）
     */
    self.addFireEffect = function(x, y) {
        var count = 5;
        for (var i = 0; i < count; i++) {
            self.particles.push({
                type: 'fire',
                x: x + (Math.random() - 0.5) * 20,
                y: y,
                vx: (Math.random() - 0.5) * 30,
                vy: -50 - Math.random() * 30,
                size: 10 + Math.random() * 10,
                scaleSpeed: -0.3,
                alpha: 1,
                fadeOut: true,
                life: 0.5 + Math.random() * 0.3,
                maxLife: 0.8,
                friction: 1
            });
        }
    };

    /**
     * 拾取涟漪效果
     */
    self.addPickupRipple = function(x, y, color) {
        color = color || '#FFF';
        var rgb = self.hexToRgb(color);
        
        // 扩散圆环
        for (var i = 0; i < 3; i++) {
            (function(delay) {
                setTimeout(function() {
                    self.particles.push({
                        type: 'ripple',
                        x: x,
                        y: y,
                        size: 5,
                        scaleSpeed: 80,
                        color: color,
                        alpha: 0.8,
                        fadeOut: true,
                        life: 0.4,
                        maxLife: 0.4
                    });
                }, delay * 100);
            })(i);
        }
    };

    // ==================== 工具函数 ====================
    
    self.drawStar = function(ctx, cx, cy, spikes, outerRadius, innerRadius) {
        var rot = Math.PI / 2 * 3;
        var step = Math.PI / spikes;
        
        ctx.beginPath();
        ctx.moveTo(cx, cy - outerRadius);
        
        for (var i = 0; i < spikes; i++) {
            var x = cx + Math.cos(rot) * outerRadius;
            var y = cy + Math.sin(rot) * outerRadius;
            ctx.lineTo(x, y);
            rot += step;
            
            x = cx + Math.cos(rot) * innerRadius;
            y = cy + Math.sin(rot) * innerRadius;
            ctx.lineTo(x, y);
            rot += step;
        }
        
        ctx.lineTo(cx, cy - outerRadius);
        ctx.closePath();
    };

    self.hexToRgb = function(hex) {
        var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 255, g: 255, b: 255 };
    };

    return self;
})();

