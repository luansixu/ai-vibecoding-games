/**
 * CookingDash 后期处理效果模块
 * 实现Bloom泛光、暗角、色彩分级等效果
 */

var PostProcess = (function() {
    var self = {};
    
    // 离屏画布用于后期处理
    var bloomCanvas, bloomCtx;
    var blurCanvas, blurCtx;
    
    // 配置
    self.config = {
        // Bloom泛光
        bloom: {
            enabled: true,
            intensity: 0.4,        // 泛光强度
            threshold: 0.6,        // 亮度阈值
            blurRadius: 8,         // 模糊半径
            passes: 2              // 模糊次数
        },
        // 暗角效果
        vignette: {
            enabled: true,
            intensity: 0.35,       // 暗角强度
            radius: 0.85           // 暗角半径
        },
        // 色彩分级
        colorGrade: {
            enabled: true,
            temperature: 0.1,      // 色温（正值偏暖，负值偏冷）
            saturation: 1.15,      // 饱和度
            brightness: 1.05,      // 亮度
            contrast: 1.08         // 对比度
        },
        // 光斑效果
        lensFlare: {
            enabled: true,
            spots: []              // 动态光斑位置
        },
        // 柔光效果
        softGlow: {
            enabled: true,
            intensity: 0.15
        }
    };
    
    // ==================== 初始化 ====================
    
    self.init = function(width, height) {
        // 创建Bloom用离屏画布
        bloomCanvas = document.createElement('canvas');
        bloomCanvas.width = width / 2;  // 降低分辨率以提高性能
        bloomCanvas.height = height / 2;
        bloomCtx = bloomCanvas.getContext('2d');
        
        // 创建模糊用离屏画布
        blurCanvas = document.createElement('canvas');
        blurCanvas.width = width / 2;
        blurCanvas.height = height / 2;
        blurCtx = blurCanvas.getContext('2d');
        
        console.log('后期处理系统初始化完成');
    };
    
    // ==================== 主处理函数 ====================
    
    /**
     * 应用所有后期处理效果
     * @param {CanvasRenderingContext2D} ctx - 主画布上下文
     * @param {number} width - 画布宽度
     * @param {number} height - 画布高度
     */
    self.apply = function(ctx, width, height) {
        // 1. 应用Bloom泛光
        if (self.config.bloom.enabled) {
            self.applyBloom(ctx, width, height);
        }
        
        // 2. 应用柔光效果
        if (self.config.softGlow.enabled) {
            self.applySoftGlow(ctx, width, height);
        }
        
        // 3. 应用光斑效果
        if (self.config.lensFlare.enabled) {
            self.applyLensFlare(ctx, width, height);
        }
        
        // 4. 应用色彩分级（通过叠加层模拟）
        if (self.config.colorGrade.enabled) {
            self.applyColorGrade(ctx, width, height);
        }
        
        // 5. 应用暗角效果
        if (self.config.vignette.enabled) {
            self.applyVignette(ctx, width, height);
        }
    };
    
    // ==================== Bloom泛光 ====================
    
    self.applyBloom = function(ctx, width, height) {
        var cfg = self.config.bloom;
        
        // 绘制到低分辨率画布
        bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
        bloomCtx.drawImage(ctx.canvas, 0, 0, bloomCanvas.width, bloomCanvas.height);
        
        // 提取高亮区域（通过增加对比度模拟）
        bloomCtx.globalCompositeOperation = 'source-atop';
        bloomCtx.fillStyle = 'rgba(0,0,0,' + (1 - cfg.threshold) + ')';
        bloomCtx.fillRect(0, 0, bloomCanvas.width, bloomCanvas.height);
        bloomCtx.globalCompositeOperation = 'source-over';
        
        // 应用模糊
        for (var i = 0; i < cfg.passes; i++) {
            self.boxBlur(bloomCtx, bloomCanvas.width, bloomCanvas.height, cfg.blurRadius);
        }
        
        // 叠加回主画布
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = cfg.intensity;
        ctx.drawImage(bloomCanvas, 0, 0, width, height);
        ctx.restore();
    };
    
    /**
     * 简单的盒式模糊
     */
    self.boxBlur = function(context, width, height, radius) {
        // 使用CSS filter进行模糊（如果支持）
        context.filter = 'blur(' + radius + 'px)';
        
        blurCtx.clearRect(0, 0, width, height);
        blurCtx.drawImage(context.canvas, 0, 0);
        
        context.clearRect(0, 0, width, height);
        context.drawImage(blurCanvas, 0, 0);
        
        context.filter = 'none';
    };
    
    // ==================== 柔光效果 ====================
    
    self.applySoftGlow = function(ctx, width, height) {
        var cfg = self.config.softGlow;
        
        // 创建中心发光渐变
        var gradient = ctx.createRadialGradient(
            width / 2, height / 2, 0,
            width / 2, height / 2, Math.max(width, height) * 0.6
        );
        gradient.addColorStop(0, 'rgba(255, 248, 220, ' + cfg.intensity + ')');
        gradient.addColorStop(0.3, 'rgba(255, 240, 200, ' + (cfg.intensity * 0.5) + ')');
        gradient.addColorStop(1, 'rgba(255, 230, 180, 0)');
        
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    };
    
    // ==================== 光斑效果 ====================
    
    self.applyLensFlare = function(ctx, width, height) {
        var cfg = self.config.lensFlare;
        var time = Date.now() / 1000;
        
        // 动态光斑
        var spots = [
            { x: width * 0.2, y: height * 0.15, size: 60, alpha: 0.15 },
            { x: width * 0.8, y: height * 0.1, size: 40, alpha: 0.1 },
            { x: width * 0.5, y: height * 0.05, size: 80, alpha: 0.08 }
        ];
        
        ctx.save();
        
        for (var i = 0; i < spots.length; i++) {
            var spot = spots[i];
            var flicker = Math.sin(time * 2 + i) * 0.3 + 0.7;
            
            var gradient = ctx.createRadialGradient(
                spot.x, spot.y, 0,
                spot.x, spot.y, spot.size
            );
            gradient.addColorStop(0, 'rgba(255, 255, 240, ' + (spot.alpha * flicker) + ')');
            gradient.addColorStop(0.3, 'rgba(255, 250, 220, ' + (spot.alpha * 0.5 * flicker) + ')');
            gradient.addColorStop(1, 'rgba(255, 245, 200, 0)');
            
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(spot.x, spot.y, spot.size, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    };
    
    // ==================== 色彩分级 ====================
    
    self.applyColorGrade = function(ctx, width, height) {
        var cfg = self.config.colorGrade;
        
        ctx.save();
        
        // 色温调整（暖色叠加）
        if (cfg.temperature > 0) {
            ctx.globalCompositeOperation = 'overlay';
            ctx.fillStyle = 'rgba(255, 200, 150, ' + (cfg.temperature * 0.15) + ')';
            ctx.fillRect(0, 0, width, height);
        } else if (cfg.temperature < 0) {
            ctx.globalCompositeOperation = 'overlay';
            ctx.fillStyle = 'rgba(150, 200, 255, ' + (-cfg.temperature * 0.15) + ')';
            ctx.fillRect(0, 0, width, height);
        }
        
        // 增加饱和度效果（通过柔光叠加）
        if (cfg.saturation > 1) {
            ctx.globalCompositeOperation = 'saturation';
            ctx.globalAlpha = (cfg.saturation - 1) * 0.5;
            ctx.drawImage(ctx.canvas, 0, 0);
            ctx.globalAlpha = 1;
        }
        
        ctx.restore();
    };
    
    // ==================== 暗角效果 ====================
    
    self.applyVignette = function(ctx, width, height) {
        var cfg = self.config.vignette;
        
        var centerX = width / 2;
        var centerY = height / 2;
        var maxDist = Math.sqrt(centerX * centerX + centerY * centerY);
        
        var gradient = ctx.createRadialGradient(
            centerX, centerY, maxDist * cfg.radius * 0.5,
            centerX, centerY, maxDist
        );
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(0.5, 'rgba(0, 0, 0, ' + (cfg.intensity * 0.3) + ')');
        gradient.addColorStop(1, 'rgba(0, 0, 0, ' + cfg.intensity + ')');
        
        ctx.save();
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    };
    
    // ==================== 添加高光点 ====================
    
    /**
     * 添加一个动态高光源（用于设施等）
     */
    self.addHighlight = function(x, y, intensity) {
        self.config.lensFlare.spots.push({
            x: x,
            y: y,
            size: 30 + intensity * 20,
            alpha: 0.05 + intensity * 0.1,
            life: 0.5
        });
    };
    
    // ==================== 特殊效果 ====================
    
    /**
     * 绘制梦幻光圈效果
     */
    self.drawDreamyHalo = function(ctx, x, y, radius, color) {
        ctx.save();
        
        var gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, color.replace(')', ', 0.4)').replace('rgb', 'rgba'));
        gradient.addColorStop(0.5, color.replace(')', ', 0.15)').replace('rgb', 'rgba'));
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    };
    
    /**
     * 绘制闪亮星星
     */
    self.drawSparkle = function(ctx, x, y, size, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#FFF';
        ctx.strokeStyle = 'rgba(255, 255, 200, 0.8)';
        ctx.lineWidth = 1;
        
        // 四角星
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.quadraticCurveTo(x + size * 0.15, y - size * 0.15, x + size, y);
        ctx.quadraticCurveTo(x + size * 0.15, y + size * 0.15, x, y + size);
        ctx.quadraticCurveTo(x - size * 0.15, y + size * 0.15, x - size, y);
        ctx.quadraticCurveTo(x - size * 0.15, y - size * 0.15, x, y - size);
        ctx.fill();
        ctx.stroke();
        
        ctx.restore();
    };
    
    return self;
})();

