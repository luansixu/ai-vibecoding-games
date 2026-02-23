/**
 * CookingDash 等距视角工具库
 * 提供45度等距坐标转换、深度排序、等距图形绘制等功能
 */

var Isometric = (function() {
    var self = {};

    // ==================== 配置 ====================
    self.config = {
        tileWidth: 100,      // 等距瓷砖宽度
        tileHeight: 50,      // 等距瓷砖高度（宽度的一半，形成45度）
        originX: 360,        // 原点屏幕X位置（画布中心）
        originY: 80,         // 原点屏幕Y位置
        heightScale: 0.6     // 高度缩放因子
    };

    // ==================== 坐标转换 ====================
    
    /**
     * 网格坐标转等距屏幕坐标
     * 视角：摄像机从屏幕上方向下看，正前方与Y/Z平面平行
     * @param {number} col - 列（X轴，左右）
     * @param {number} row - 行（Y轴，前后/深度）
     * @param {number} z - 高度（可选，默认0）
     * @returns {{x: number, y: number}} 屏幕坐标
     */
    self.gridToScreen = function(col, row, z) {
        z = z || 0;
        var cfg = self.config;
        
        // 旋转后的等距投影：正前方朝向屏幕下方
        // col 控制左右位置，row 控制前后（深度）
        var screenX = cfg.originX + (col - 4) * cfg.tileWidth;  // 以第4列为中心
        var screenY = cfg.originY + (row - 1) * cfg.tileHeight - z * cfg.heightScale;
        
        return { x: screenX, y: screenY };
    };

    /**
     * 像素坐标（游戏逻辑坐标）转等距屏幕坐标
     * 用于平滑移动动画
     */
    self.pixelToScreen = function(pixelX, pixelY, z) {
        z = z || 0;
        var cfg = self.config;
        var mapCfg = CONFIG.ModeCoop.map;
        
        // 将像素坐标转换为浮点网格坐标
        var col = (pixelX - mapCfg.offsetX) / mapCfg.cellSize + 0.5;
        var row = (pixelY - mapCfg.offsetY) / mapCfg.cellSize + 0.5;
        
        // 使用浮点网格坐标计算屏幕位置（保持平滑）
        var screenX = cfg.originX + (col - 4) * cfg.tileWidth;
        var screenY = cfg.originY + (row - 1) * cfg.tileHeight - z * cfg.heightScale;
        
        return { x: screenX, y: screenY };
    };

    /**
     * 屏幕坐标转网格坐标
     * @param {number} screenX - 屏幕X
     * @param {number} screenY - 屏幕Y
     * @returns {{col: number, row: number}} 网格坐标
     */
    self.screenToGrid = function(screenX, screenY) {
        var cfg = self.config;
        
        // 反向计算
        var col = (screenX - cfg.originX) / cfg.tileWidth + 4;
        var row = (screenY - cfg.originY) / cfg.tileHeight + 1;
        
        return { col: Math.round(col), row: Math.round(row) };
    };

    /**
     * 计算深度值（用于排序）
     * 深度值越大越靠后渲染（被遮挡）
     */
    self.getDepth = function(col, row, z) {
        z = z || 0;
        return col + row - z * 0.1;
    };

    // ==================== 等距图形绘制 ====================

    /**
     * 绘制2.5D地板瓷砖（正面俯视角）
     */
    self.drawTile = function(ctx, col, row, color, borderColor) {
        var pos = self.gridToScreen(col, row);
        var cfg = self.config;
        var hw = cfg.tileWidth / 2;
        var hh = cfg.tileHeight / 2;
        
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        // 2.5D矩形瓷砖（使用完整尺寸，与点击检测一致）
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);      // 左上
        ctx.lineTo(hw, -hh);       // 右上
        ctx.lineTo(hw, hh);        // 右下
        ctx.lineTo(-hw, hh);       // 左下
        ctx.closePath();
        
        // 填充
        ctx.fillStyle = color;
        ctx.fill();
        
        // 边框
        if (borderColor) {
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        
        ctx.restore();
    };

    /**
     * 绘制2.5D地板瓷砖（带纹理效果）
     */
    self.drawTileTextured = function(ctx, col, row, baseColor, pattern) {
        var pos = self.gridToScreen(col, row);
        var cfg = self.config;
        var hw = cfg.tileWidth / 2;
        var hh = cfg.tileHeight / 2;
        
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        // 2.5D矩形瓷砖（使用完整尺寸，与点击检测一致）
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw, -hh);
        ctx.lineTo(hw, hh);
        ctx.lineTo(-hw, hh);
        ctx.closePath();
        
        // 基础填充（渐变增加深度感）
        var gradient = ctx.createLinearGradient(0, -hh, 0, hh);
        gradient.addColorStop(0, self.lightenColor(baseColor, 0.1));
        gradient.addColorStop(1, self.darkenColor(baseColor, 0.1));
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 纹理线条
        if (pattern === 'tile') {
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            // 横向纹理线
            for (var i = -1; i <= 1; i++) {
                ctx.beginPath();
                ctx.moveTo(-hw + 5, i * hh * 0.6);
                ctx.lineTo(hw - 5, i * hh * 0.6);
                ctx.stroke();
            }
        }
        
        // 顶部边缘高光
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw, -hh);
        ctx.stroke();
        
        // 底部阴影
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.beginPath();
        ctx.moveTo(-hw, hh);
        ctx.lineTo(hw, hh);
        ctx.stroke();
        
        ctx.restore();
    };

    /**
     * 绘制2.5D盒子（工作台、桌子等）
     * 正面俯视角：能看到顶面和正面
     * @param {number} height - 盒子高度（像素）
     * @param {string} topColor - 顶面颜色
     * @param {string} frontColor - 正面颜色（原leftColor）
     * @param {string} sideColor - 侧面颜色（原rightColor）
     */
    self.drawBox = function(ctx, col, row, width, depth, height, topColor, frontColor, sideColor) {
        var pos = self.gridToScreen(col, row);
        var cfg = self.config;
        var hw = (width || 1) * cfg.tileWidth / 2;
        var hd = (depth || 1) * cfg.tileHeight / 2;  // 使用完整深度（与点击检测一致）
        var h = height || 30;
        
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        // ★ 底部投影阴影（增强立体感）
        var shadowGrad = ctx.createRadialGradient(5, hd + 8, 0, 5, hd + 8, hw * 1.3);
        shadowGrad.addColorStop(0, 'rgba(0,0,0,0.4)');
        shadowGrad.addColorStop(0.5, 'rgba(0,0,0,0.2)');
        shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(5, hd + 8, hw * 1.2, hd * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 正面（面向摄像机）
        ctx.beginPath();
        ctx.moveTo(-hw, hd);           // 左下
        ctx.lineTo(hw, hd);            // 右下
        ctx.lineTo(hw, hd - h);        // 右上
        ctx.lineTo(-hw, hd - h);       // 左上
        ctx.closePath();
        ctx.fillStyle = frontColor;
        ctx.fill();
        
        // ★ 正面描边
        ctx.strokeStyle = self.darkenColor(frontColor, 0.3);
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 正面高光（左侧）
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(-hw + 2, hd - h + 2, 10, h - 4);
        
        // 顶面
        ctx.beginPath();
        ctx.moveTo(-hw, -hd - h);      // 左后
        ctx.lineTo(hw, -hd - h);       // 右后
        ctx.lineTo(hw, hd - h);        // 右前
        ctx.lineTo(-hw, hd - h);       // 左前
        ctx.closePath();
        ctx.fillStyle = topColor;
        ctx.fill();
        
        // ★ 顶面描边
        ctx.strokeStyle = self.darkenColor(topColor, 0.25);
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 顶面渐变（增加深度感）
        var topGradient = ctx.createLinearGradient(0, -hd - h, 0, hd - h);
        topGradient.addColorStop(0, 'rgba(255,255,255,0.2)');
        topGradient.addColorStop(1, 'rgba(0,0,0,0.08)');
        ctx.fillStyle = topGradient;
        ctx.beginPath();
        ctx.moveTo(-hw, -hd - h);
        ctx.lineTo(hw, -hd - h);
        ctx.lineTo(hw, hd - h);
        ctx.lineTo(-hw, hd - h);
        ctx.closePath();
        ctx.fill();
        
        // ★ 顶部高光边缘（更明显）
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 2, -hd - h + 2);
        ctx.lineTo(hw - 2, -hd - h + 2);
        ctx.stroke();
        
        // ★ 底部阴影边缘
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw, hd);
        ctx.lineTo(hw, hd);
        ctx.stroke();
        
        ctx.restore();
    };

    /**
     * 绘制带厚度的物品（椭圆形+高光+Emoji）
     * @param {string} label - 可以是emoji或文字
     */
    self.drawItem = function(ctx, screenX, screenY, radius, color, label, isGlowing) {
        var thickness = radius * 0.3;  // 厚度
        var isEmoji = self.isEmoji(label);
        
        ctx.save();
        ctx.translate(screenX, screenY);
        
        // 阴影（右下方）
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(3, 3 + thickness, radius, radius * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 底部（厚度）
        ctx.fillStyle = self.darkenColor(color, 0.3);
        ctx.beginPath();
        ctx.ellipse(0, thickness, radius, radius * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 顶部
        var gradient = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 0, 0, 0, radius);
        gradient.addColorStop(0, self.lightenColor(color, 0.3));
        gradient.addColorStop(0.5, color);
        gradient.addColorStop(1, self.darkenColor(color, 0.2));
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 高光
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.ellipse(-radius * 0.25, -radius * 0.15, radius * 0.3, radius * 0.15, -0.5, 0, Math.PI * 2);
        ctx.fill();
        
        // 发光效果
        if (isGlowing) {
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, radius + 3, radius * 0.6 + 2, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // 显示内容（Emoji或文字）
        if (label) {
            if (isEmoji) {
                // Emoji显示：更大的字号，居中
                var emojiSize = Math.max(16, radius * 1.2);
                ctx.font = emojiSize + 'px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, 0, 2);  // 稍微下移让emoji更居中
            } else {
                // 普通文字标签
                ctx.fillStyle = '#333';
                ctx.font = 'bold ' + Math.max(8, radius * 0.5) + 'px Microsoft YaHei';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, 0, 0);
            }
        }
        
        ctx.restore();
    };
    
    /**
     * 判断字符串是否是emoji
     */
    self.isEmoji = function(str) {
        if (!str) return false;
        // 简单判断：emoji通常是单个字符且字符编码较高
        var emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]/u;
        return emojiRegex.test(str);
    };
    
    /**
     * 绘制生土豆条（自定义卡通风格）
     * 几根淡黄色的条状物，看起来像切好待炸的土豆条
     */
    self.drawPotatoStrips = function(ctx, screenX, screenY, radius, isGlowing) {
        ctx.save();
        ctx.translate(screenX, screenY);
        
        // 背景盘子
        var plateRadius = radius * 1.1;
        
        // 盘子阴影
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(3, 5, plateRadius, plateRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 盘子底部
        ctx.fillStyle = '#E8E0D5';
        ctx.beginPath();
        ctx.ellipse(0, 3, plateRadius, plateRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 盘子顶部
        ctx.fillStyle = '#F5F0EA';
        ctx.beginPath();
        ctx.ellipse(0, 0, plateRadius, plateRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 土豆条 - 5根明显的黄色条
        var stripColors = ['#FFE082', '#FFCA28', '#FFD54F', '#FFC107', '#FFE082']; // 更鲜艳的黄色
        var stripPositions = [
            { x: -6, y: -4, angle: -0.3, len: 14 },
            { x: -2, y: -2, angle: 0.1, len: 16 },
            { x: 3, y: -3, angle: -0.2, len: 14 },
            { x: -4, y: 2, angle: 0.4, len: 12 },
            { x: 4, y: 1, angle: -0.1, len: 13 }
        ];
        
        for (var i = 0; i < stripPositions.length; i++) {
            var strip = stripPositions[i];
            var stripWidth = 3;
            
            ctx.save();
            ctx.translate(strip.x, strip.y);
            ctx.rotate(strip.angle);
            
            // 土豆条本体 - 圆角矩形
            ctx.fillStyle = stripColors[i];
            ctx.beginPath();
            ctx.roundRect(-strip.len / 2, -stripWidth / 2, strip.len, stripWidth, 1.5);
            ctx.fill();
            
            // 土豆条边缘（稍微深一点的橙黄色）
            ctx.strokeStyle = '#E6A800';
            ctx.lineWidth = 0.5;
            ctx.stroke();
            
            // 土豆条高光
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath();
            ctx.roundRect(-strip.len / 2 + 1, -stripWidth / 2 + 0.5, strip.len - 4, 1, 0.5);
            ctx.fill();
            
            ctx.restore();
        }
        
        // 发光效果（如果是完成状态）
        if (isGlowing) {
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, plateRadius + 3, plateRadius * 0.5 + 2, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
    };

    /**
     * 绘制Q版角色（卡通写实风格，增强3D感）
     */
    self.drawCharacter = function(ctx, screenX, screenY, options) {
        var opts = options || {};
        var bodyColor = opts.bodyColor || '#4CAF50';
        var faceColor = opts.faceColor || '#FFE0B2';
        var scale = opts.scale || 1;
        var isWalking = opts.isWalking || false;
        var walkPhase = opts.walkPhase || 0;
        var isFrozen = opts.isFrozen || false;
        var breathPhase = opts.breathPhase || 0;
        
        // 描边颜色（基于身体颜色的深色版本）
        var outlineColor = self.darkenColor(bodyColor, 0.5);
        var outlineWidth = 2.5;  // 描边宽度
        
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.scale(scale, scale);
        
        // 行走弹跳和晃动
        var bounceY = 0;
        var legSwing = 0;
        var bodyTilt = 0;      // 身体左右倾斜
        var headBob = 0;       // 头部晃动
        var armSwing = 0;      // 手臂摆动
        
        if (isWalking) {
            bounceY = Math.abs(Math.sin(walkPhase * Math.PI * 2)) * 6;
            legSwing = Math.sin(walkPhase * Math.PI * 2) * 12;
            bodyTilt = Math.sin(walkPhase * Math.PI * 2) * 0.08;  // 身体摇摆
            headBob = Math.sin(walkPhase * Math.PI * 4) * 2;      // 头部上下点动
            armSwing = Math.sin(walkPhase * Math.PI * 2) * 15;    // 手臂前后摆
        }
        
        // 呼吸效果（更明显）
        var breathScale = 1 + Math.sin(breathPhase) * 0.025;
        var breathOffset = Math.sin(breathPhase) * 1.5;
        
        // ===== 增强动态阴影（更大、更深） =====
        var shadowScale = 1 - bounceY * 0.012;
        
        // 外层模糊阴影
        var shadowGrad = ctx.createRadialGradient(3, 28, 0, 3, 28, 45);
        shadowGrad.addColorStop(0, 'rgba(0,0,0,0.45)');
        shadowGrad.addColorStop(0.5, 'rgba(0,0,0,0.2)');
        shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(3, 28, 40 * shadowScale, 16 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 核心阴影（更深）
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.ellipse(2, 25, 22 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // ===== 腿部（更有立体感） =====
        // 左腿（后腿）
        ctx.save();
        ctx.translate(-9 + legSwing * 0.3, 12 - bounceY * 0.3);
        self.drawLeg(ctx, self.darkenColor(bodyColor, 0.25), false);
        ctx.restore();
        
        // 右腿（前腿）
        ctx.save();
        ctx.translate(9 - legSwing * 0.3, 14 + bounceY * 0.2);
        self.drawLeg(ctx, self.darkenColor(bodyColor, 0.15), true);
        ctx.restore();
        
        // ===== 身体（带倾斜动画） =====
        ctx.save();
        ctx.translate(0, -bounceY + breathOffset);
        ctx.rotate(bodyTilt);
        ctx.scale(breathScale, breathScale);
        
        // 身体阴影（3D效果）
        ctx.fillStyle = self.darkenColor(bodyColor, 0.35);
        ctx.beginPath();
        ctx.moveTo(-17, 2);
        ctx.quadraticCurveTo(-22, 10, -15, 18);
        ctx.lineTo(15, 18);
        ctx.quadraticCurveTo(22, 10, 17, 2);
        ctx.quadraticCurveTo(13, -7, 0, -9);
        ctx.quadraticCurveTo(-13, -7, -17, 2);
        ctx.closePath();
        ctx.fill();
        
        // 身体主体（渐变增加立体感）
        var bodyGrad = ctx.createLinearGradient(-20, -10, 15, 18);
        bodyGrad.addColorStop(0, self.lightenColor(bodyColor, 0.2));
        bodyGrad.addColorStop(0.4, bodyColor);
        bodyGrad.addColorStop(1, self.darkenColor(bodyColor, 0.15));
        
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.quadraticCurveTo(-20, 8, -14, 16);
        ctx.lineTo(14, 16);
        ctx.quadraticCurveTo(20, 8, 16, 0);
        ctx.quadraticCurveTo(12, -8, 0, -10);
        ctx.quadraticCurveTo(-12, -8, -16, 0);
        ctx.closePath();
        ctx.fill();
        
        // ★ 身体描边
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = outlineWidth;
        ctx.stroke();
        
        // 身体高光（增强光泽感）
        var bodyHighlight = ctx.createRadialGradient(-8, -2, 0, -4, 4, 15);
        bodyHighlight.addColorStop(0, 'rgba(255,255,255,0.4)');
        bodyHighlight.addColorStop(0.5, 'rgba(255,255,255,0.1)');
        bodyHighlight.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = bodyHighlight;
        ctx.fillRect(-20, -12, 40, 30);
        
        // 身体边缘高光线
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-14, -5);
        ctx.quadraticCurveTo(-10, -8, 0, -10);
        ctx.stroke();
        
        // ===== 围裙（更精致） =====
        var apronGrad = ctx.createLinearGradient(0, 2, 0, 16);
        apronGrad.addColorStop(0, '#FFFFFF');
        apronGrad.addColorStop(1, '#F5F5F5');
        
        ctx.fillStyle = apronGrad;
        ctx.beginPath();
        ctx.moveTo(-10, 4);
        ctx.lineTo(-8, 16);
        ctx.quadraticCurveTo(0, 18, 8, 16);
        ctx.lineTo(10, 4);
        ctx.quadraticCurveTo(0, 7, -10, 4);
        ctx.closePath();
        ctx.fill();
        
        // 围裙边线
        ctx.strokeStyle = '#E0E0E0';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 围裙带子
        ctx.strokeStyle = '#DDD';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 2);
        ctx.lineTo(-10, 4);
        ctx.moveTo(16, 2);
        ctx.lineTo(10, 4);
        ctx.stroke();
        
        ctx.restore();
        
        // ===== 手臂（带摆动动画） =====
        // 左臂
        ctx.save();
        ctx.translate(-18, -bounceY - 3);
        ctx.rotate(-0.3 - armSwing * 0.015);
        self.drawArm(ctx, self.darkenColor(bodyColor, 0.1), faceColor);
        ctx.restore();
        
        // 右臂
        ctx.save();
        ctx.translate(18, -bounceY - 3);
        ctx.rotate(0.3 + armSwing * 0.015);
        self.drawArm(ctx, bodyColor, faceColor);
        ctx.restore();
        
        // ===== 头部（大Q版，增强立体感） =====
        ctx.save();
        ctx.translate(0, -bounceY - 26 + headBob);
        
        // 头部阴影
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.beginPath();
        ctx.ellipse(2, 3, 21, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 头部主体（多层渐变增加立体感）
        var headGradient = ctx.createRadialGradient(-8, -8, 0, 0, 0, 24);
        headGradient.addColorStop(0, self.lightenColor(faceColor, 0.25));
        headGradient.addColorStop(0.5, faceColor);
        headGradient.addColorStop(1, self.darkenColor(faceColor, 0.1));
        
        ctx.fillStyle = headGradient;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();
        
        // ★ 头部描边
        ctx.strokeStyle = '#8D6E63';  // 肤色深色描边
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 头部边缘柔和光
        var headRim = ctx.createRadialGradient(0, 0, 18, 0, 0, 22);
        headRim.addColorStop(0, 'rgba(255,255,255,0)');
        headRim.addColorStop(0.7, 'rgba(255,255,255,0)');
        headRim.addColorStop(1, 'rgba(255,255,255,0.3)');
        ctx.fillStyle = headRim;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        
        // ===== 厨师帽（更精致） =====
        // 帽子阴影
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.beginPath();
        ctx.moveTo(-17, -11);
        ctx.quadraticCurveTo(-20, -38, 2, -42);
        ctx.quadraticCurveTo(22, -38, 19, -11);
        ctx.closePath();
        ctx.fill();
        
        // 帽子主体（渐变）
        var hatGrad = ctx.createLinearGradient(-18, -38, 10, -10);
        hatGrad.addColorStop(0, '#FFFFFF');
        hatGrad.addColorStop(0.5, '#FAFAFA');
        hatGrad.addColorStop(1, '#F0F0F0');
        
        ctx.fillStyle = hatGrad;
        ctx.beginPath();
        ctx.moveTo(-16, -13);
        ctx.quadraticCurveTo(-19, -38, 0, -42);
        ctx.quadraticCurveTo(19, -38, 16, -13);
        ctx.lineTo(-16, -13);
        ctx.fill();
        
        // ★ 厨师帽描边
        ctx.strokeStyle = '#BDBDBD';  // 白帽灰色描边
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 帽子高光
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.ellipse(-6, -30, 6, 8, -0.2, 0, Math.PI * 2);
        ctx.fill();
        
        // 帽子褶皱细节
        ctx.strokeStyle = 'rgba(200,200,200,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-8, -35);
        ctx.quadraticCurveTo(-5, -32, -3, -35);
        ctx.moveTo(3, -33);
        ctx.quadraticCurveTo(6, -30, 8, -34);
        ctx.stroke();
        
        // 帽子边（立体感）
        var hatBrimGrad = ctx.createLinearGradient(0, -16, 0, -10);
        hatBrimGrad.addColorStop(0, '#F8F8F8');
        hatBrimGrad.addColorStop(1, '#E8E8E8');
        ctx.fillStyle = hatBrimGrad;
        ctx.beginPath();
        ctx.ellipse(0, -13, 19, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 帽边高光线
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, -14, 17, 4, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        
        // ===== 眼睛（更有神） =====
        // 眼白
        ctx.fillStyle = '#FFF';
        ctx.beginPath();
        ctx.ellipse(-7, -1, 5, 6, 0, 0, Math.PI * 2);
        ctx.ellipse(7, -1, 5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 眼球
        ctx.fillStyle = '#2C1810';
        ctx.beginPath();
        ctx.ellipse(-7, 0, 3.5, 4.5, 0, 0, Math.PI * 2);
        ctx.ellipse(7, 0, 3.5, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 瞳孔
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(-7, 0, 2, 0, Math.PI * 2);
        ctx.arc(7, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 眼睛高光（多个，更有神）
        ctx.fillStyle = '#FFF';
        ctx.beginPath();
        ctx.arc(-6, -2, 2, 0, Math.PI * 2);
        ctx.arc(8, -2, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-8, 1, 0.8, 0, Math.PI * 2);
        ctx.arc(6, 1, 0.8, 0, Math.PI * 2);
        ctx.fill();
        
        // ===== 眉毛 =====
        ctx.strokeStyle = '#5D4037';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, -7);
        ctx.quadraticCurveTo(-7, -9, -4, -7);
        ctx.moveTo(4, -7);
        ctx.quadraticCurveTo(7, -9, 10, -7);
        ctx.stroke();
        
        // ===== 嘴巴（微笑） =====
        ctx.strokeStyle = '#8D6E63';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 6, 5, 0.2, Math.PI - 0.2);
        ctx.stroke();
        
        // 嘴巴内部
        ctx.fillStyle = '#C62828';
        ctx.beginPath();
        ctx.arc(0, 6, 4, 0.3, Math.PI - 0.3);
        ctx.fill();
        
        // ===== 腮红（更自然） =====
        var blushGrad = ctx.createRadialGradient(-14, 4, 0, -14, 4, 6);
        blushGrad.addColorStop(0, 'rgba(255, 130, 130, 0.5)');
        blushGrad.addColorStop(1, 'rgba(255, 130, 130, 0)');
        ctx.fillStyle = blushGrad;
        ctx.beginPath();
        ctx.ellipse(-14, 4, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        var blushGrad2 = ctx.createRadialGradient(14, 4, 0, 14, 4, 6);
        blushGrad2.addColorStop(0, 'rgba(255, 130, 130, 0.5)');
        blushGrad2.addColorStop(1, 'rgba(255, 130, 130, 0)');
        ctx.fillStyle = blushGrad2;
        ctx.beginPath();
        ctx.ellipse(14, 4, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
        
        // 冰冻效果
        if (isFrozen) {
            ctx.fillStyle = 'rgba(100, 200, 255, 0.35)';
            ctx.beginPath();
            ctx.ellipse(0, -10 - bounceY, 32, 40, 0, 0, Math.PI * 2);
            ctx.fill();
            
            // 冰晶
            ctx.strokeStyle = 'rgba(200, 240, 255, 0.9)';
            ctx.lineWidth = 2;
            for (var i = 0; i < 6; i++) {
                var angle = i * Math.PI / 3 - Math.PI / 2;
                ctx.beginPath();
                ctx.moveTo(0, -10 - bounceY);
                var len = 25 + Math.sin(i * 1.5) * 5;
                ctx.lineTo(Math.cos(angle) * len, -10 - bounceY + Math.sin(angle) * len);
                ctx.stroke();
            }
            
            // 冰冻图标
            ctx.font = '20px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText('❄️', 0, -10 - bounceY);
        }
        
        ctx.restore();
    };

    /**
     * 绘制角色腿部（增强立体感）
     */
    self.drawLeg = function(ctx, color, isFront) {
        // 腿部阴影
        ctx.fillStyle = self.darkenColor(color, 0.2);
        ctx.beginPath();
        ctx.ellipse(1, 1, 7, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 腿部主体（渐变）
        var legGrad = ctx.createLinearGradient(-7, 0, 7, 0);
        legGrad.addColorStop(0, color);
        legGrad.addColorStop(0.3, self.lightenColor(color, 0.15));
        legGrad.addColorStop(1, self.darkenColor(color, 0.1));
        
        ctx.fillStyle = legGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // ★ 腿部描边
        ctx.strokeStyle = self.darkenColor(color, 0.4);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 高光
        if (isFront) {
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.beginPath();
            ctx.ellipse(-2, -3, 2, 4, -0.3, 0, Math.PI * 2);
            ctx.fill();
        }
    };

    /**
     * 绘制角色手臂（增强立体感）
     */
    self.drawArm = function(ctx, sleeveColor, skinColor) {
        // 袖子阴影
        ctx.fillStyle = self.darkenColor(sleeveColor, 0.2);
        ctx.beginPath();
        ctx.ellipse(1, 6, 6, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 袖子（上臂）
        var sleeveGrad = ctx.createLinearGradient(-6, 0, 6, 0);
        sleeveGrad.addColorStop(0, sleeveColor);
        sleeveGrad.addColorStop(0.4, self.lightenColor(sleeveColor, 0.15));
        sleeveGrad.addColorStop(1, self.darkenColor(sleeveColor, 0.1));
        
        ctx.fillStyle = sleeveGrad;
        ctx.beginPath();
        ctx.ellipse(0, 5, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // ★ 袖子描边
        ctx.strokeStyle = self.darkenColor(sleeveColor, 0.4);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 袖子高光
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath();
        ctx.ellipse(-2, 3, 2, 3, -0.2, 0, Math.PI * 2);
        ctx.fill();
        
        // 手（肤色）
        var handGrad = ctx.createRadialGradient(-1, 14, 0, 0, 14, 6);
        handGrad.addColorStop(0, self.lightenColor(skinColor, 0.15));
        handGrad.addColorStop(1, skinColor);
        
        ctx.fillStyle = handGrad;
        ctx.beginPath();
        ctx.ellipse(0, 14, 5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // ★ 手部描边
        ctx.strokeStyle = '#8D6E63';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 手的高光
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.ellipse(-1.5, 12, 1.5, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
    };

    /**
     * 绘制2.5D窗口式顾客区（柜台）- 正面俯视角
     */
    self.drawServiceWindow = function(ctx, col, row, width, state, customerInfo) {
        var pos = self.gridToScreen(col, row);
        var cfg = self.config;
        
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        // 柜台底座参数
        var boxWidth = cfg.tileWidth * 0.85;
        var boxDepth = cfg.tileHeight * 0.3;
        var boxHeight = 35;
        
        // 正面（面向玩家）
        ctx.fillStyle = '#5D4037';
        ctx.beginPath();
        ctx.moveTo(-boxWidth / 2, boxDepth);
        ctx.lineTo(boxWidth / 2, boxDepth);
        ctx.lineTo(boxWidth / 2, boxDepth - boxHeight);
        ctx.lineTo(-boxWidth / 2, boxDepth - boxHeight);
        ctx.closePath();
        ctx.fill();
        
        // 正面装饰纹理
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(-boxWidth / 2 + 5, boxDepth - boxHeight + 5, 10, boxHeight - 10);
        
        // 顶面
        ctx.fillStyle = '#8D6E63';
        ctx.beginPath();
        ctx.moveTo(-boxWidth / 2, -boxDepth - boxHeight);
        ctx.lineTo(boxWidth / 2, -boxDepth - boxHeight);
        ctx.lineTo(boxWidth / 2, boxDepth - boxHeight);
        ctx.lineTo(-boxWidth / 2, boxDepth - boxHeight);
        ctx.closePath();
        ctx.fill();
        
        // 顶面渐变
        var topGrad = ctx.createLinearGradient(0, -boxDepth - boxHeight, 0, boxDepth - boxHeight);
        topGrad.addColorStop(0, 'rgba(255,255,255,0.1)');
        topGrad.addColorStop(1, 'rgba(0,0,0,0.05)');
        ctx.fillStyle = topGrad;
        ctx.fill();
        
        // 桌面上的内容渲染位置（在顶面中心）
        var tableTopY = -boxHeight;  // 桌面中心Y坐标
        
        // 根据状态渲染不同内容（直接显示在桌面上）
        if (state === 'ordering' && customerInfo) {
            // 在桌面上显示订单需求
            self.drawTableOrderOnTop(ctx, tableTopY, customerInfo);
        } else if (state === 'eating') {
            // 用餐中 - 在桌面显示餐盘
            ctx.font = '28px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText('🍽️', 0, tableTopY + 8);
            
            // 小表情在旁边
            ctx.font = '16px Microsoft YaHei';
            ctx.fillText('😋', 25, tableTopY);
        } else if (state === 'money') {
            // 金币状态 - 在桌面显示金币
            self.drawItem(ctx, 0, tableTopY, 22, '#FFD700', '$', true);
        } else if (state === 'empty') {
            // 空桌 - 显示等待标记
            ctx.font = '20px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(100,100,100,0.5)';
            ctx.fillText('・・・', 0, tableTopY + 5);
        }
        
        ctx.restore();
    };
    
    /**
     * 在桌面上绘制订单需求（使用Emoji，更大更清晰）
     */
    self.drawTableOrderOnTop = function(ctx, tableTopY, customerInfo) {
        var itemConfig = CONFIG.Items[customerInfo.orderItem];
        if (!itemConfig) return;
        
        // 订单物品图标（更大）
        var iconRadius = 22;
        var iconY = tableTopY - 5;
        
        // 图标背景阴影
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(3, iconY + 3, iconRadius + 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 物品图标（带脉冲效果，使用emoji）
        var pulseScale = 1 + Math.sin(Date.now() / 300) * 0.05;
        self.drawItem(ctx, 0, iconY, iconRadius * pulseScale, itemConfig.bgColor, 
            itemConfig.emoji || itemConfig.label.charAt(0), true);
        
        // 耐心值指示（在图标周围的圆环）
        var progress = customerInfo.patienceRatio;
        var ringRadius = iconRadius + 6;
        
        // 背景环
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, iconY, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        
        // 进度环
        var ringColor = '#4CAF50';
        if (progress < 0.3) {
            ringColor = '#F44336';
        } else if (progress < 0.5) {
            ringColor = '#FF9800';
        }
        
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, iconY, ringRadius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();
        
        // 低耐心警告效果
        if (progress < 0.3) {
            var flashAlpha = Math.abs(Math.sin(Date.now() / 150));
            ctx.strokeStyle = 'rgba(255, 0, 0, ' + (flashAlpha * 0.8) + ')';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, iconY, ringRadius + 3, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // 顾客表情（小图标在角落）
        var expression = '😊';
        if (progress < 0.3) {
            expression = '😠';
        } else if (progress < 0.5) {
            expression = '😟';
        }
        ctx.font = '14px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText(expression, iconRadius + 8, iconY - iconRadius - 2);
    };
    
    /**
     * 绘制圆角矩形路径
     */
    self.roundRect = function(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    };

    /**
     * 绘制窗口内的顾客
     */
    self.drawWindowCustomer = function(ctx, offsetY, customerInfo) {
        // 顾客头
        ctx.fillStyle = '#FFE0B2';
        ctx.beginPath();
        ctx.arc(0, offsetY, 15, 0, Math.PI * 2);
        ctx.fill();
        
        // 表情
        ctx.font = '14px Microsoft YaHei';
        ctx.textAlign = 'center';
        var expression = '😊';
        if (customerInfo.patienceRatio < 0.3) {
            expression = '😠';
        } else if (customerInfo.patienceRatio < 0.5) {
            expression = '😟';
        }
        ctx.fillText(expression, 0, offsetY + 5);
        
        // 订单气泡
        if (customerInfo.orderItem) {
            var itemConfig = CONFIG.Items[customerInfo.orderItem];
            if (itemConfig) {
                // 气泡
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.beginPath();
                ctx.moveTo(20, offsetY - 10);
                ctx.lineTo(25, offsetY);
                ctx.lineTo(20, offsetY + 5);
                ctx.lineTo(45, offsetY + 5);
                ctx.quadraticCurveTo(55, offsetY + 5, 55, offsetY - 5);
                ctx.quadraticCurveTo(55, offsetY - 15, 45, offsetY - 15);
                ctx.lineTo(20, offsetY - 15);
                ctx.closePath();
                ctx.fill();
                
                // 物品图标（使用emoji）
                self.drawItem(ctx, 38, offsetY - 5, 10, itemConfig.bgColor, 
                    itemConfig.emoji || itemConfig.label.charAt(0), false);
            }
        }
    };

    // ==================== 颜色工具 ====================
    
    self.lightenColor = function(color, amount) {
        return self.adjustColor(color, amount);
    };
    
    self.darkenColor = function(color, amount) {
        return self.adjustColor(color, -amount);
    };
    
    self.adjustColor = function(color, amount) {
        var hex = color.replace('#', '');
        var r = parseInt(hex.substr(0, 2), 16);
        var g = parseInt(hex.substr(2, 2), 16);
        var b = parseInt(hex.substr(4, 2), 16);
        
        r = Math.min(255, Math.max(0, r + Math.round(255 * amount)));
        g = Math.min(255, Math.max(0, g + Math.round(255 * amount)));
        b = Math.min(255, Math.max(0, b + Math.round(255 * amount)));
        
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    };

    // ==================== 初始化 ====================
    
    self.init = function(options) {
        if (options) {
            for (var key in options) {
                if (self.config.hasOwnProperty(key)) {
                    self.config[key] = options[key];
                }
            }
        }
    };

    return self;
})();

