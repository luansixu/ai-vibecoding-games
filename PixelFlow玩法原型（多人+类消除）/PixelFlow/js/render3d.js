/**
 * 等轴测3D渲染工具库
 * 支持多层堆叠渲染
 */
const Render3D = (function() {
    
    // ==================== 颜色工具 ====================
    
    function darkenColor(hexColor, factor) {
        let hex = hexColor.replace('#', '');
        let r = parseInt(hex.substring(0, 2), 16);
        let g = parseInt(hex.substring(2, 4), 16);
        let b = parseInt(hex.substring(4, 6), 16);
        
        r = Math.floor(r * factor);
        g = Math.floor(g * factor);
        b = Math.floor(b * factor);
        
        return `rgb(${r}, ${g}, ${b})`;
    }
    
    function lightenColor(hexColor, factor) {
        let hex = hexColor.replace('#', '');
        let r = parseInt(hex.substring(0, 2), 16);
        let g = parseInt(hex.substring(2, 4), 16);
        let b = parseInt(hex.substring(4, 6), 16);
        
        r = Math.min(255, Math.floor(r + (255 - r) * factor));
        g = Math.min(255, Math.floor(g + (255 - g) * factor));
        b = Math.min(255, Math.floor(b + (255 - b) * factor));
        
        return `rgb(${r}, ${g}, ${b})`;
    }
    
    // ==================== 等轴测坐标转换 ====================
    
    function gridToScreen(row, col) {
        const iso = CONFIG.Isometric;
        const tw = iso.tileWidth;
        const th = iso.tileHeight;
        const size = CONFIG.Layout.gridSize;
        
        const centerOffset = size / 2;
        const adjustedRow = row - centerOffset;
        const adjustedCol = col - centerOffset;
        
        const screenX = iso.centerX + (adjustedCol - adjustedRow) * (tw / 2);
        const screenY = iso.centerY + (adjustedCol + adjustedRow) * (th / 2);
        
        return { x: screenX, y: screenY };
    }
    
    // ==================== 等轴测立方体绘制 ====================
    
    /**
     * 在指定屏幕位置绘制立方体
     * @param x 屏幕X（底面中心）
     * @param y 屏幕Y（底面中心）
     * @param heightOffset 高度偏移（向上）
     * @param baseColor 基础颜色
     * @param patternLayer 花纹层级（可选，1=最内层，数值越大花纹越复杂）
     */
    function drawIsoCubeAt(ctx, x, y, heightOffset, baseColor, patternLayer) {
        const iso = CONFIG.Isometric;
        const tw = iso.tileWidth;
        const th = iso.tileHeight;
        const cubeHeight = iso.cubeHeight;
        const cornerRadius = 6; // 圆角半径
        
        // 立方体顶面中心（向上偏移）
        const topY = y - heightOffset - cubeHeight;
        
        // 颜色
        const topColor = baseColor;
        const rightColor = darkenColor(baseColor, iso.rightBrightness);
        const frontColor = darkenColor(baseColor, iso.frontBrightness);
        
        // 顶面4个顶点
        const top = [
            { x: x, y: topY - th/2 },          // 上
            { x: x + tw/2 - 2, y: topY },      // 右
            { x: x, y: topY + th/2 },          // 下
            { x: x - tw/2 + 2, y: topY }       // 左
        ];
        
        // 底面下点
        const bottomY = y - heightOffset;
        
        // 绘制圆角四边形的辅助函数
        function drawRoundedQuad(points, radius) {
            const n = points.length;
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const curr = points[i];
                const next = points[(i + 1) % n];
                
                // 计算到下一个点的方向
                let dx = next.x - curr.x;
                let dy = next.y - curr.y;
                let len = Math.sqrt(dx * dx + dy * dy);
                const toNextX = dx / len;
                const toNextY = dy / len;
                
                const startX = curr.x + toNextX * radius;
                const startY = curr.y + toNextY * radius;
                
                if (i === 0) {
                    ctx.moveTo(startX, startY);
                } else {
                    ctx.quadraticCurveTo(curr.x, curr.y, startX, startY);
                }
                
                // 画线到下一个角落前的位置
                const endX = next.x - toNextX * radius;
                const endY = next.y - toNextY * radius;
                ctx.lineTo(endX, endY);
            }
            // 闭合第一个角落
            const first = points[0];
            const second = points[1];
            let dx = second.x - first.x;
            let dy = second.y - first.y;
            let len = Math.sqrt(dx * dx + dy * dy);
            ctx.quadraticCurveTo(first.x, first.y, first.x + (dx/len) * radius, first.y + (dy/len) * radius);
            ctx.closePath();
        }
        
        // 绘制左侧面（前面）- 圆角
        const leftFace = [
            { x: top[3].x, y: top[3].y },
            { x: top[2].x, y: top[2].y },
            { x: x, y: bottomY + th/2 },
            { x: x - tw/2 + 2, y: bottomY }
        ];
        drawRoundedQuad(leftFace, cornerRadius);
        ctx.fillStyle = frontColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.35);
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.stroke();
        
        // 绘制右侧面 - 圆角
        const rightFace = [
            { x: top[2].x, y: top[2].y },
            { x: top[1].x, y: top[1].y },
            { x: x + tw/2 - 2, y: bottomY },
            { x: x, y: bottomY + th/2 }
        ];
        drawRoundedQuad(rightFace, cornerRadius);
        ctx.fillStyle = rightColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.35);
        ctx.stroke();
        
        // 绘制顶面 - 圆角
        drawRoundedQuad(top, cornerRadius);
        ctx.fillStyle = topColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.35);
        ctx.stroke();
        
        // 顶面高光（更明显的卡通效果）
        const gradient = ctx.createLinearGradient(top[3].x, top[0].y, top[1].x, top[2].y);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.15)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 添加小高光点（卡通风格）
        ctx.beginPath();
        ctx.arc(x - tw * 0.15, topY - th * 0.1, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.fill();
        
        // 绘制花纹层级
        if (patternLayer && patternLayer >= 1 && CONFIG.Pattern && CONFIG.Pattern.enabled) {
            drawDiamondPattern(ctx, x, topY, tw * 0.45, th * 0.45, patternLayer);
        }
    }
    
    /**
     * 绘制菱形花纹（用于立方体顶面）
     * @param cx 中心X
     * @param cy 中心Y
     * @param halfWidth 菱形半宽
     * @param halfHeight 菱形半高
     * @param layers 花纹层数
     */
    function drawDiamondPattern(ctx, cx, cy, halfWidth, halfHeight, layers) {
        const pattern = CONFIG.Pattern;
        const baseScale = pattern.patternScale;      // 最内层缩放比例
        const gapScale = pattern.patternGap;         // 层间间距比例
        const lineWidth = pattern.patternLineWidth;
        
        ctx.save();
        ctx.strokeStyle = pattern.patternColor;
        ctx.fillStyle = pattern.patternColor;
        ctx.lineWidth = lineWidth;
        
        // 从内到外绘制每一层花纹
        for (let i = 0; i < layers; i++) {
            // 计算该层的缩放比例：最内层最小，向外逐渐变大
            const scale = baseScale + i * gapScale;
            const w = halfWidth * scale;
            const h = halfHeight * scale;
            
            ctx.beginPath();
            ctx.moveTo(cx, cy - h);      // 上
            ctx.lineTo(cx + w, cy);      // 右
            ctx.lineTo(cx, cy + h);      // 下
            ctx.lineTo(cx - w, cy);      // 左
            ctx.closePath();
            
            if (i === 0) {
                // 最内层：实心填充
                ctx.fill();
            } else {
                // 外层：空心描边
                ctx.stroke();
            }
        }
        
        ctx.restore();
    }
    
    // 为了兼容旧代码
    function drawIsoCube(ctx, row, col, height, baseColor) {
        const pos = gridToScreen(row, col);
        drawIsoCubeAt(ctx, pos.x, pos.y, 0, baseColor);
    }
    
    // 绘制底座平台
    function drawBasePlatform(ctx, gridSize) {
        const iso = CONFIG.Isometric;
        const tw = iso.tileWidth;
        const th = iso.tileHeight;
        const baseHeight = iso.baseHeight;
        
        // 四个角
        const topCorner = gridToScreen(0, 0);
        const rightCorner = gridToScreen(0, gridSize);
        const bottomCorner = gridToScreen(gridSize, gridSize);
        const leftCorner = gridToScreen(gridSize, 0);
        
        // 阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.moveTo(topCorner.x + 15, topCorner.y + baseHeight + 25);
        ctx.lineTo(rightCorner.x + 15, rightCorner.y + baseHeight + 25);
        ctx.lineTo(bottomCorner.x + 15, bottomCorner.y + baseHeight + 25);
        ctx.lineTo(leftCorner.x + 15, leftCorner.y + baseHeight + 25);
        ctx.closePath();
        ctx.fill();
        
        // 左侧面
        ctx.fillStyle = darkenColor(iso.baseColor, 0.5);
        ctx.beginPath();
        ctx.moveTo(leftCorner.x, leftCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y + baseHeight);
        ctx.lineTo(leftCorner.x, leftCorner.y + baseHeight);
        ctx.closePath();
        ctx.fill();
        
        // 右侧面
        ctx.fillStyle = darkenColor(iso.baseColor, 0.7);
        ctx.beginPath();
        ctx.moveTo(rightCorner.x, rightCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y + baseHeight);
        ctx.lineTo(rightCorner.x, rightCorner.y + baseHeight);
        ctx.closePath();
        ctx.fill();
        
        // 顶面
        ctx.fillStyle = iso.baseColor;
        ctx.beginPath();
        ctx.moveTo(topCorner.x, topCorner.y);
        ctx.lineTo(rightCorner.x, rightCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y);
        ctx.lineTo(leftCorner.x, leftCorner.y);
        ctx.closePath();
        ctx.fill();
        
        // 网格线
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= gridSize; i++) {
            const start = gridToScreen(i, 0);
            const end = gridToScreen(i, gridSize);
            ctx.beginPath();
            ctx.moveTo(start.x, start.y);
            ctx.lineTo(end.x, end.y);
            ctx.stroke();
            
            const start2 = gridToScreen(0, i);
            const end2 = gridToScreen(gridSize, i);
            ctx.beginPath();
            ctx.moveTo(start2.x, start2.y);
            ctx.lineTo(end2.x, end2.y);
            ctx.stroke();
        }
        
        // 边框高光
        ctx.strokeStyle = iso.baseBorderColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(topCorner.x, topCorner.y);
        ctx.lineTo(rightCorner.x, rightCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y);
        ctx.lineTo(leftCorner.x, leftCorner.y);
        ctx.closePath();
        ctx.stroke();
    }
    
    // ==================== 其他3D效果 ====================
    
    function drawSphere(ctx, cx, cy, radius, baseColor, heightOffset) {
        heightOffset = heightOffset || 0;
        
        // 阴影
        ctx.beginPath();
        ctx.ellipse(cx + 4, cy + radius * 0.4 + 4, radius * 0.9, radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();
        
        const sphereY = cy - heightOffset;
        
        // 球体渐变
        const gradient = ctx.createRadialGradient(
            cx - radius * 0.3, sphereY - radius * 0.3, radius * 0.1,
            cx, sphereY, radius
        );
        gradient.addColorStop(0, lightenColor(baseColor, 0.45));
        gradient.addColorStop(0.3, baseColor);
        gradient.addColorStop(1, darkenColor(baseColor, 0.45));
        
        ctx.beginPath();
        ctx.arc(cx, sphereY, radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 高光
        ctx.beginPath();
        ctx.arc(cx - radius * 0.3, sphereY - radius * 0.3, radius * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fill();
    }
    
    function drawCylinder(ctx, cx, cy, radius, height, baseColor) {
        const topColor = baseColor;
        const sideColor = darkenColor(baseColor, 0.6);
        
        ctx.fillStyle = sideColor;
        ctx.beginPath();
        ctx.ellipse(cx, cy + height, radius, radius * 0.35, 0, 0, Math.PI);
        ctx.lineTo(cx - radius, cy);
        ctx.ellipse(cx, cy, radius, radius * 0.35, 0, Math.PI, 0, true);
        ctx.lineTo(cx + radius, cy + height);
        ctx.closePath();
        ctx.fill();
        
        ctx.fillStyle = topColor;
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius, radius * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius - 2, radius * 0.35 - 1, 0, Math.PI * 1.2, Math.PI * 1.8);
        ctx.stroke();
    }

    // ==================== 三棱柱绘制 ====================
    
    /**
     * 绘制等轴测三棱柱（三角形底面）
     * 所有三棱柱的底面在同一平面上，高度一致
     * @param ctx 绑定上下文
     * @param x 屏幕X中心
     * @param y 屏幕Y基准线（所有三角形共享的底面Y）
     * @param heightOffset 高度偏移（向上）
     * @param baseColor 基础颜色
     * @param isInverted 是否为倒三角形（▽）
     * @param patternLayer 花纹层级（可选）
     */
    function drawIsoPrism3At(ctx, x, y, heightOffset, baseColor, isInverted, patternLayer) {
        const iso = CONFIG.Isometric;
        // 三角形尺寸 - 紧密贴合
        const tw = iso.tileWidth * 0.48;  // 三角形底边宽度
        const th = iso.tileHeight * 0.45; // 三角形高度的一半（等轴测压缩）
        const prismHeight = iso.cubeHeight * 0.65;
        
        // 底面基准Y（所有三棱柱共享）
        const baseY = y - heightOffset;
        // 顶面Y
        const topY = baseY - prismHeight;
        
        // 颜色计算
        const topColor = baseColor;
        const leftColor = darkenColor(baseColor, 0.55);
        const rightColor = darkenColor(baseColor, 0.75);
        const frontColor = darkenColor(baseColor, 0.4);
        
        if (!isInverted) {
            // 正三角形 △ - 尖朝上
            // 底面三个顶点（基准面上）
            const bottom = [
                { x: x, y: baseY - th },           // 上顶点
                { x: x + tw * 0.5, y: baseY + th * 0.5 },  // 右下
                { x: x - tw * 0.5, y: baseY + th * 0.5 }   // 左下
            ];
            
            // 顶面三个顶点（向上偏移prismHeight）
            const top = [
                { x: x, y: topY - th },
                { x: x + tw * 0.5, y: topY + th * 0.5 },
                { x: x - tw * 0.5, y: topY + th * 0.5 }
            ];
            
            // 前面（底边朝向观察者，最下方的面）
            ctx.beginPath();
            ctx.moveTo(top[1].x, top[1].y);
            ctx.lineTo(top[2].x, top[2].y);
            ctx.lineTo(bottom[2].x, bottom[2].y);
            ctx.lineTo(bottom[1].x, bottom[1].y);
            ctx.closePath();
            ctx.fillStyle = frontColor;
            ctx.fill();
            ctx.strokeStyle = darkenColor(baseColor, 0.25);
            ctx.lineWidth = 0.5;
            ctx.stroke();
            
            // 左侧面
            ctx.beginPath();
            ctx.moveTo(top[0].x, top[0].y);
            ctx.lineTo(top[2].x, top[2].y);
            ctx.lineTo(bottom[2].x, bottom[2].y);
            ctx.lineTo(bottom[0].x, bottom[0].y);
            ctx.closePath();
            ctx.fillStyle = leftColor;
            ctx.fill();
            ctx.stroke();
            
            // 右侧面
            ctx.beginPath();
            ctx.moveTo(top[0].x, top[0].y);
            ctx.lineTo(top[1].x, top[1].y);
            ctx.lineTo(bottom[1].x, bottom[1].y);
            ctx.lineTo(bottom[0].x, bottom[0].y);
            ctx.closePath();
            ctx.fillStyle = rightColor;
            ctx.fill();
            ctx.stroke();
            
            // 顶面
            ctx.beginPath();
            ctx.moveTo(top[0].x, top[0].y);
            ctx.lineTo(top[1].x, top[1].y);
            ctx.lineTo(top[2].x, top[2].y);
            ctx.closePath();
            ctx.fillStyle = topColor;
            ctx.fill();
            ctx.strokeStyle = darkenColor(baseColor, 0.3);
            ctx.stroke();
            
            // 顶面高光
            const gradient = ctx.createLinearGradient(top[2].x, top[0].y, top[1].x, top[1].y);
            gradient.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
            gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
            ctx.fillStyle = gradient;
            ctx.fill();
            
            // 绘制花纹（正三角形）
            if (patternLayer && patternLayer >= 1 && CONFIG.Pattern && CONFIG.Pattern.enabled) {
                // 顶面中心
                const centerY = (top[0].y + top[1].y + top[2].y) / 3;
                drawTrianglePattern(ctx, x, centerY, tw * 0.4, th * 0.7, patternLayer, false);
            }
            
        } else {
            // 倒三角形 ▽ - 尖朝下
            // 底面三个顶点（基准面上）
            const bottom = [
                { x: x - tw * 0.5, y: baseY - th * 0.5 },  // 左上
                { x: x + tw * 0.5, y: baseY - th * 0.5 },  // 右上
                { x: x, y: baseY + th }                     // 下顶点
            ];
            
            // 顶面三个顶点
            const top = [
                { x: x - tw * 0.5, y: topY - th * 0.5 },
                { x: x + tw * 0.5, y: topY - th * 0.5 },
                { x: x, y: topY + th }
            ];
            
            // 左侧面（从左上到下顶点）
            ctx.beginPath();
            ctx.moveTo(top[0].x, top[0].y);
            ctx.lineTo(top[2].x, top[2].y);
            ctx.lineTo(bottom[2].x, bottom[2].y);
            ctx.lineTo(bottom[0].x, bottom[0].y);
            ctx.closePath();
            ctx.fillStyle = leftColor;
            ctx.fill();
            ctx.strokeStyle = darkenColor(baseColor, 0.25);
            ctx.lineWidth = 0.5;
            ctx.stroke();
            
            // 右侧面（从右上到下顶点）
            ctx.beginPath();
            ctx.moveTo(top[1].x, top[1].y);
            ctx.lineTo(top[2].x, top[2].y);
            ctx.lineTo(bottom[2].x, bottom[2].y);
            ctx.lineTo(bottom[1].x, bottom[1].y);
            ctx.closePath();
            ctx.fillStyle = rightColor;
            ctx.fill();
            ctx.stroke();
            
            // 顶面（倒三角）
            ctx.beginPath();
            ctx.moveTo(top[0].x, top[0].y);
            ctx.lineTo(top[1].x, top[1].y);
            ctx.lineTo(top[2].x, top[2].y);
            ctx.closePath();
            ctx.fillStyle = topColor;
            ctx.fill();
            ctx.strokeStyle = darkenColor(baseColor, 0.3);
            ctx.stroke();
            
            // 顶面高光
            const gradient = ctx.createLinearGradient(top[0].x, top[0].y, top[2].x, top[2].y);
            gradient.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
            gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
            ctx.fillStyle = gradient;
            ctx.fill();
            
            // 绘制花纹（倒三角形）
            if (patternLayer && patternLayer >= 1 && CONFIG.Pattern && CONFIG.Pattern.enabled) {
                const centerY = (top[0].y + top[1].y + top[2].y) / 3;
                drawTrianglePattern(ctx, x, centerY, tw * 0.4, th * 0.7, patternLayer, true);
            }
        }
    }
    
    /**
     * 绘制三角形花纹（用于三棱柱顶面）
     */
    function drawTrianglePattern(ctx, cx, cy, halfWidth, halfHeight, layers, isInverted) {
        const pattern = CONFIG.Pattern;
        const baseScale = pattern.patternScale;
        const gapScale = pattern.patternGap;
        const lineWidth = pattern.patternLineWidth;
        
        ctx.save();
        ctx.strokeStyle = pattern.patternColor;
        ctx.fillStyle = pattern.patternColor;
        ctx.lineWidth = lineWidth;
        
        for (let i = 0; i < layers; i++) {
            const scale = baseScale + i * gapScale;
            const w = halfWidth * scale;
            const h = halfHeight * scale;
            
            ctx.beginPath();
            if (isInverted) {
                // 倒三角 ▽
                ctx.moveTo(cx - w, cy - h * 0.5);   // 左上
                ctx.lineTo(cx + w, cy - h * 0.5);   // 右上
                ctx.lineTo(cx, cy + h * 0.5);       // 下
            } else {
                // 正三角 △
                ctx.moveTo(cx, cy - h * 0.5);       // 上
                ctx.lineTo(cx + w, cy + h * 0.5);   // 右下
                ctx.lineTo(cx - w, cy + h * 0.5);   // 左下
            }
            ctx.closePath();
            
            if (i === 0) {
                ctx.fill();
            } else {
                ctx.stroke();
            }
        }
        
        ctx.restore();
    }
    
    // ==================== 六棱柱绘制 ====================
    
    /**
     * 绘制等轴测六棱柱（六边形底面）
     * @param patternLayer 花纹层级（可选）
     */
    function drawIsoPrism6At(ctx, x, y, heightOffset, baseColor, patternLayer) {
        const iso = CONFIG.Isometric;
        const radius = iso.tileWidth * 0.35;
        const prismHeight = iso.cubeHeight * 0.85;
        
        const topY = y - heightOffset - prismHeight;
        const bottomY = y - heightOffset;
        
        // 颜色
        const topColor = baseColor;
        
        // 计算六边形6个顶点（顶面和底面）
        const topHex = [];
        const bottomHex = [];
        
        for (let i = 0; i < 6; i++) {
            // 六边形角度，从右边开始，顺时针
            const angle = (i * 60 - 30) * Math.PI / 180;
            const hx = x + Math.cos(angle) * radius;
            // 等轴测压缩Y轴
            const hy_top = topY + Math.sin(angle) * radius * 0.5;
            const hy_bottom = bottomY + Math.sin(angle) * radius * 0.5;
            
            topHex.push({ x: hx, y: hy_top });
            bottomHex.push({ x: hx, y: hy_bottom });
        }
        
        // 绘制可见的3个侧面（索引2,3,4对应的面朝向观察者）
        const sideFaces = [
            { indices: [2, 3], brightness: 0.5 },  // 左前
            { indices: [3, 4], brightness: 0.4 },  // 正前
            { indices: [4, 5], brightness: 0.6 }   // 右前
        ];
        
        for (const face of sideFaces) {
            const i1 = face.indices[0];
            const i2 = face.indices[1];
            
            ctx.beginPath();
            ctx.moveTo(topHex[i1].x, topHex[i1].y);
            ctx.lineTo(topHex[i2].x, topHex[i2].y);
            ctx.lineTo(bottomHex[i2].x, bottomHex[i2].y);
            ctx.lineTo(bottomHex[i1].x, bottomHex[i1].y);
            ctx.closePath();
            ctx.fillStyle = darkenColor(baseColor, face.brightness);
            ctx.fill();
            ctx.strokeStyle = darkenColor(baseColor, 0.3);
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        
        // 顶面
        ctx.beginPath();
        ctx.moveTo(topHex[0].x, topHex[0].y);
        for (let i = 1; i < 6; i++) {
            ctx.lineTo(topHex[i].x, topHex[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = topColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.3);
        ctx.stroke();
        
        // 高光
        const gradient = ctx.createRadialGradient(
            x - radius * 0.3, topY - radius * 0.1, 0,
            x, topY, radius
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 绘制花纹
        if (patternLayer && patternLayer >= 1 && CONFIG.Pattern && CONFIG.Pattern.enabled) {
            drawHexagonPattern(ctx, x, topY, radius * 0.8, patternLayer);
        }
    }
    
    /**
     * 绘制六边形花纹（用于六棱柱顶面）
     */
    function drawHexagonPattern(ctx, cx, cy, radius, layers) {
        const pattern = CONFIG.Pattern;
        const baseScale = pattern.patternScale;
        const gapScale = pattern.patternGap;
        const lineWidth = pattern.patternLineWidth;
        const yScale = 0.5;  // 等轴测Y轴压缩
        
        ctx.save();
        ctx.strokeStyle = pattern.patternColor;
        ctx.fillStyle = pattern.patternColor;
        ctx.lineWidth = lineWidth;
        
        for (let i = 0; i < layers; i++) {
            const scale = baseScale + i * gapScale;
            const r = radius * scale;
            
            ctx.beginPath();
            for (let j = 0; j < 6; j++) {
                const angle = (j * 60 - 30) * Math.PI / 180;
                const px = cx + Math.cos(angle) * r;
                const py = cy + Math.sin(angle) * r * yScale;
                if (j === 0) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                }
            }
            ctx.closePath();
            
            if (i === 0) {
                ctx.fill();
            } else {
                ctx.stroke();
            }
        }
        
        ctx.restore();
    }
    
    // ==================== 扇形块绘制 ====================
    
    /**
     * 绘制等轴测扇形块（披萨片形状）
     * @param startAngle 起始角度（弧度）
     * @param endAngle 结束角度（弧度）
     * @param innerRadius 内半径（0为圆心）
     * @param outerRadius 外半径
     * @param patternLayer 花纹层级（可选）
     */
    function drawIsoSectorAt(ctx, x, y, heightOffset, baseColor, startAngle, endAngle, innerRadius, outerRadius, patternLayer) {
        const iso = CONFIG.Isometric;
        const sectorHeight = iso.cubeHeight * 0.8;
        
        const topY = y - heightOffset - sectorHeight;
        const bottomY = y - heightOffset;
        
        // 颜色
        const topColor = baseColor;
        const sideColor = darkenColor(baseColor, 0.55);
        
        // 等轴测Y轴压缩比
        const yScale = 0.5;
        
        // 计算扇形的4个角点（顶面）
        const segments = 8; // 弧线分段数
        const topOuter = [];
        const topInner = [];
        const bottomOuter = [];
        const bottomInner = [];
        
        for (let i = 0; i <= segments; i++) {
            const angle = startAngle + (endAngle - startAngle) * (i / segments);
            
            // 外弧点
            topOuter.push({
                x: x + Math.cos(angle) * outerRadius,
                y: topY + Math.sin(angle) * outerRadius * yScale
            });
            bottomOuter.push({
                x: x + Math.cos(angle) * outerRadius,
                y: bottomY + Math.sin(angle) * outerRadius * yScale
            });
            
            // 内弧点
            if (innerRadius > 0) {
                topInner.push({
                    x: x + Math.cos(angle) * innerRadius,
                    y: topY + Math.sin(angle) * innerRadius * yScale
                });
                bottomInner.push({
                    x: x + Math.cos(angle) * innerRadius,
                    y: bottomY + Math.sin(angle) * innerRadius * yScale
                });
            }
        }
        
        // 绘制外侧面（弧面）
        ctx.beginPath();
        ctx.moveTo(topOuter[0].x, topOuter[0].y);
        for (let i = 1; i <= segments; i++) {
            ctx.lineTo(topOuter[i].x, topOuter[i].y);
        }
        for (let i = segments; i >= 0; i--) {
            ctx.lineTo(bottomOuter[i].x, bottomOuter[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = sideColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.3);
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 绘制起始边侧面
        const midAngle = (startAngle + endAngle) / 2;
        if (startAngle > -Math.PI / 2 && startAngle < Math.PI / 2) {
            ctx.beginPath();
            if (innerRadius > 0) {
                ctx.moveTo(topInner[0].x, topInner[0].y);
                ctx.lineTo(topOuter[0].x, topOuter[0].y);
                ctx.lineTo(bottomOuter[0].x, bottomOuter[0].y);
                ctx.lineTo(bottomInner[0].x, bottomInner[0].y);
            } else {
                ctx.moveTo(x, topY);
                ctx.lineTo(topOuter[0].x, topOuter[0].y);
                ctx.lineTo(bottomOuter[0].x, bottomOuter[0].y);
                ctx.lineTo(x, bottomY);
            }
            ctx.closePath();
            ctx.fillStyle = darkenColor(baseColor, 0.45);
            ctx.fill();
            ctx.stroke();
        }
        
        // 绘制结束边侧面
        if (endAngle > -Math.PI / 2 && endAngle < Math.PI / 2) {
            ctx.beginPath();
            if (innerRadius > 0) {
                ctx.moveTo(topInner[segments].x, topInner[segments].y);
                ctx.lineTo(topOuter[segments].x, topOuter[segments].y);
                ctx.lineTo(bottomOuter[segments].x, bottomOuter[segments].y);
                ctx.lineTo(bottomInner[segments].x, bottomInner[segments].y);
            } else {
                ctx.moveTo(x, topY);
                ctx.lineTo(topOuter[segments].x, topOuter[segments].y);
                ctx.lineTo(bottomOuter[segments].x, bottomOuter[segments].y);
                ctx.lineTo(x, bottomY);
            }
            ctx.closePath();
            ctx.fillStyle = darkenColor(baseColor, 0.65);
            ctx.fill();
            ctx.stroke();
        }
        
        // 顶面
        ctx.beginPath();
        if (innerRadius > 0) {
            ctx.moveTo(topInner[0].x, topInner[0].y);
            for (let i = 0; i <= segments; i++) {
                ctx.lineTo(topOuter[i].x, topOuter[i].y);
            }
            for (let i = segments; i >= 0; i--) {
                ctx.lineTo(topInner[i].x, topInner[i].y);
            }
        } else {
            ctx.moveTo(x, topY);
            for (let i = 0; i <= segments; i++) {
                ctx.lineTo(topOuter[i].x, topOuter[i].y);
            }
        }
        ctx.closePath();
        ctx.fillStyle = topColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.3);
        ctx.stroke();
        
        // 高光
        const gradient = ctx.createLinearGradient(
            topOuter[0].x, topOuter[0].y,
            topOuter[segments].x, topOuter[segments].y
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 绘制花纹
        if (patternLayer && patternLayer >= 1 && CONFIG.Pattern && CONFIG.Pattern.enabled) {
            // 计算扇形中心位置
            const midAngle = (startAngle + endAngle) / 2;
            const midRadius = (innerRadius + outerRadius) / 2;
            const patternCx = x + Math.cos(midAngle) * midRadius;
            const patternCy = topY + Math.sin(midAngle) * midRadius * yScale;
            const patternSize = (outerRadius - innerRadius) * 0.3;
            
            drawArcPattern(ctx, patternCx, patternCy, patternSize, patternLayer, startAngle, endAngle);
        }
    }
    
    /**
     * 绘制弧形花纹（用于扇形块顶面）
     */
    function drawArcPattern(ctx, cx, cy, size, layers, startAngle, endAngle) {
        const pattern = CONFIG.Pattern;
        const baseScale = pattern.patternScale;
        const gapScale = pattern.patternGap;
        const lineWidth = pattern.patternLineWidth;
        const yScale = 0.5;
        
        ctx.save();
        ctx.strokeStyle = pattern.patternColor;
        ctx.fillStyle = pattern.patternColor;
        ctx.lineWidth = lineWidth;
        
        const midAngle = (startAngle + endAngle) / 2;
        const angleSpan = (endAngle - startAngle) * 0.6;
        
        for (let i = 0; i < layers; i++) {
            const scale = baseScale + i * gapScale;
            const r = size * scale;
            
            // 简化为小弧形标记
            ctx.beginPath();
            const arcStart = midAngle - angleSpan * scale / 2;
            const arcEnd = midAngle + angleSpan * scale / 2;
            
            // 绘制小弧形
            ctx.ellipse(cx, cy, r, r * yScale, 0, arcStart, arcEnd);
            
            if (i === 0) {
                // 最内层画实心弧
                ctx.lineTo(cx, cy);
                ctx.closePath();
                ctx.fill();
            } else {
                ctx.stroke();
            }
        }
        
        ctx.restore();
    }
    
    /**
     * 绘制圆心柱（圆形关卡的中心）
     * @param patternLayer 花纹层级（可选）
     */
    function drawCenterCylinder(ctx, x, y, heightOffset, radius, baseColor, patternLayer) {
        const iso = CONFIG.Isometric;
        const cylinderHeight = iso.cubeHeight;
        
        const topY = y - heightOffset - cylinderHeight;
        const bottomY = y - heightOffset;
        const yScale = 0.5;
        
        // 侧面
        ctx.fillStyle = darkenColor(baseColor, 0.6);
        ctx.beginPath();
        ctx.ellipse(x, bottomY, radius, radius * yScale, 0, 0, Math.PI);
        ctx.lineTo(x - radius, topY);
        ctx.ellipse(x, topY, radius, radius * yScale, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = darkenColor(baseColor, 0.3);
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 顶面
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.ellipse(x, topY, radius, radius * yScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // 高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.beginPath();
        ctx.ellipse(x - radius * 0.3, topY - radius * yScale * 0.2, radius * 0.3, radius * yScale * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制花纹（圆形）
        if (patternLayer && patternLayer >= 1 && CONFIG.Pattern && CONFIG.Pattern.enabled) {
            drawCirclePattern(ctx, x, topY, radius * 0.7, patternLayer);
        }
    }
    
    /**
     * 绘制圆形花纹（用于圆心柱顶面）
     */
    function drawCirclePattern(ctx, cx, cy, radius, layers) {
        const pattern = CONFIG.Pattern;
        const baseScale = pattern.patternScale;
        const gapScale = pattern.patternGap;
        const lineWidth = pattern.patternLineWidth;
        const yScale = 0.5;  // 等轴测Y轴压缩
        
        ctx.save();
        ctx.strokeStyle = pattern.patternColor;
        ctx.fillStyle = pattern.patternColor;
        ctx.lineWidth = lineWidth;
        
        for (let i = 0; i < layers; i++) {
            const scale = baseScale + i * gapScale;
            const r = radius * scale;
            
            ctx.beginPath();
            ctx.ellipse(cx, cy, r, r * yScale, 0, 0, Math.PI * 2);
            
            if (i === 0) {
                ctx.fill();
            } else {
                ctx.stroke();
            }
        }
        
        ctx.restore();
    }
    
    // ==================== 六边形平台绘制 ====================
    
    function drawHexagonPlatform(ctx, hexRadius) {
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        const baseHeight = iso.baseHeight;
        
        // 计算六边形外围尺寸
        const outerSize = (hexRadius * 2 + 1) * iso.tileWidth * 0.4;
        
        // 六边形6个顶点
        const hexPoints = [];
        for (let i = 0; i < 6; i++) {
            const angle = (i * 60 - 30) * Math.PI / 180;
            hexPoints.push({
                x: centerX + Math.cos(angle) * outerSize,
                y: centerY + Math.sin(angle) * outerSize * 0.5
            });
        }
        
        // 阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.moveTo(hexPoints[0].x + 10, hexPoints[0].y + baseHeight + 15);
        for (let i = 1; i < 6; i++) {
            ctx.lineTo(hexPoints[i].x + 10, hexPoints[i].y + baseHeight + 15);
        }
        ctx.closePath();
        ctx.fill();
        
        // 侧面（绘制可见的3个面）
        for (let i = 2; i <= 4; i++) {
            const p1 = hexPoints[i];
            const p2 = hexPoints[(i + 1) % 6];
            
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p2.x, p2.y + baseHeight);
            ctx.lineTo(p1.x, p1.y + baseHeight);
            ctx.closePath();
            ctx.fillStyle = darkenColor(iso.baseColor, 0.5 + (i - 2) * 0.1);
            ctx.fill();
        }
        
        // 顶面
        ctx.fillStyle = iso.baseColor;
        ctx.beginPath();
        ctx.moveTo(hexPoints[0].x, hexPoints[0].y);
        for (let i = 1; i < 6; i++) {
            ctx.lineTo(hexPoints[i].x, hexPoints[i].y);
        }
        ctx.closePath();
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = iso.baseBorderColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 网格线（六边形蜂窝）
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        
        // 简单画几条辅助线
        for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(hexPoints[i].x, hexPoints[i].y);
            ctx.stroke();
        }
    }

    // ==================== 3D立方体动物绘制（用于卡片预览） ====================
    
    /**
     * 绘制圆角立方体风格动物（卡通风格，棱角圆润）
     * @param ctx 绑定上下文
     * @param cx 中心X
     * @param cy 中心Y
     * @param size 大小
     * @param animalType 动物类型: 'pig', 'sheep', 'horse'
     * @param bodyColor 身体颜色
     */
    function draw3DAnimalCard(ctx, cx, cy, size, animalType, bodyColor) {
        ctx.save();
        
        // 立方体尺寸
        const cubeWidth = size * 1.8;
        const cubeHeight = size * 0.9;
        const cubeDepth = size * 1.4;
        
        // 柔和阴影
        ctx.beginPath();
        ctx.ellipse(cx + 3, cy + cubeDepth * 0.5 + 5, cubeWidth * 0.45, cubeWidth * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fill();
        
        // 顶面中心Y
        const topY = cy - cubeDepth * 0.25;
        
        // 绘制圆角立方体身体
        drawRoundedCubeBody(ctx, cx, topY, cubeWidth, cubeHeight, cubeDepth, bodyColor);
        
        // 根据动物类型添加特征
        if (animalType === 'pig') {
            drawCartoonPigFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor);
        } else if (animalType === 'sheep') {
            drawCartoonSheepFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor);
        } else if (animalType === 'horse') {
            drawCartoonHorseFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor);
        }
        
        // 绘制可爱眼睛
        drawRoundedCubeEyes(ctx, cx, topY, cubeWidth * 0.4);
        
        ctx.restore();
    }
    
    /**
     * 绘制圆角立方体身体（带高光效果）
     */
    function drawRoundedCubeBody(ctx, cx, topY, width, height, depth, bodyColor) {
        const hw = width / 2;
        const hh = height / 2;
        const cornerRadius = 8; // 圆角半径
        
        // 等轴测角度
        const isoAngle = 0.5;
        
        // 顶面4个顶点
        const top = [
            { x: cx, y: topY - hh * isoAngle },           // 上
            { x: cx + hw, y: topY },                       // 右
            { x: cx, y: topY + hh * isoAngle },           // 下
            { x: cx - hw, y: topY }                        // 左
        ];
        
        const bottomY = topY + depth;
        
        // 绘制圆角四边形的辅助函数
        function drawRoundedQuad(points, radius) {
            ctx.beginPath();
            const n = points.length;
            for (let i = 0; i < n; i++) {
                const curr = points[i];
                const next = points[(i + 1) % n];
                const prev = points[(i + n - 1) % n];
                
                // 计算方向
                let dx = next.x - curr.x;
                let dy = next.y - curr.y;
                let len = Math.sqrt(dx * dx + dy * dy);
                const toNextX = dx / len;
                const toNextY = dy / len;
                
                const startX = curr.x + toNextX * radius;
                const startY = curr.y + toNextY * radius;
                
                if (i === 0) {
                    ctx.moveTo(startX, startY);
                } else {
                    ctx.quadraticCurveTo(curr.x, curr.y, startX, startY);
                }
                
                // 到下一个角
                const endX = next.x - toNextX * radius;
                const endY = next.y - toNextY * radius;
                ctx.lineTo(endX, endY);
            }
            // 闭合
            const first = points[0];
            const second = points[1];
            let dx = second.x - first.x;
            let dy = second.y - first.y;
            let len = Math.sqrt(dx * dx + dy * dy);
            ctx.quadraticCurveTo(first.x, first.y, first.x + (dx/len) * radius, first.y + (dy/len) * radius);
            ctx.closePath();
        }
        
        // 左侧面（前面）- 圆角
        const leftFace = [
            { x: top[3].x, y: top[3].y },
            { x: top[2].x, y: top[2].y },
            { x: cx, y: bottomY + hh * isoAngle },
            { x: cx - hw, y: bottomY }
        ];
        drawRoundedQuad(leftFace, cornerRadius);
        // 渐变填充
        const leftGrad = ctx.createLinearGradient(leftFace[0].x, leftFace[0].y, leftFace[2].x, leftFace[2].y);
        leftGrad.addColorStop(0, darkenColor(bodyColor, 0.75));
        leftGrad.addColorStop(1, darkenColor(bodyColor, 0.55));
        ctx.fillStyle = leftGrad;
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.stroke();
        
        // 右侧面 - 圆角
        const rightFace = [
            { x: top[2].x, y: top[2].y },
            { x: top[1].x, y: top[1].y },
            { x: cx + hw, y: bottomY },
            { x: cx, y: bottomY + hh * isoAngle }
        ];
        drawRoundedQuad(rightFace, cornerRadius);
        const rightGrad = ctx.createLinearGradient(rightFace[1].x, rightFace[1].y, rightFace[3].x, rightFace[3].y);
        rightGrad.addColorStop(0, darkenColor(bodyColor, 0.9));
        rightGrad.addColorStop(1, darkenColor(bodyColor, 0.7));
        ctx.fillStyle = rightGrad;
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面 - 圆角
        drawRoundedQuad(top, cornerRadius);
        const topGrad = ctx.createLinearGradient(top[3].x, top[0].y, top[1].x, top[2].y);
        topGrad.addColorStop(0, lightenColor(bodyColor, 0.2));
        topGrad.addColorStop(0.5, bodyColor);
        topGrad.addColorStop(1, darkenColor(bodyColor, 0.85));
        ctx.fillStyle = topGrad;
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面大高光（椭圆形）
        ctx.beginPath();
        ctx.ellipse(cx - hw * 0.2, topY - hh * isoAngle * 0.3, hw * 0.35, hh * 0.25, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fill();
        
        // 顶面小高光点
        ctx.beginPath();
        ctx.arc(cx - hw * 0.3, topY - hh * isoAngle * 0.1, 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fill();
        
        // 左侧面高光条
        ctx.beginPath();
        ctx.moveTo(top[3].x + 5, top[3].y + 8);
        ctx.lineTo(top[3].x + 3, top[3].y + depth * 0.4);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
    }
    
    /**
     * 绘制圆角立方体眼睛
     */
    function drawRoundedCubeEyes(ctx, cx, topY, spacing) {
        const eyeY = topY + spacing * 0.35;
        const eyeRadius = spacing * 0.25;
        
        for (let i = -1; i <= 1; i += 2) {
            const ex = cx + i * spacing * 0.45;
            
            // 眼白
            ctx.beginPath();
            ctx.arc(ex, eyeY, eyeRadius, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = '#4a4a4a';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 瞳孔
            ctx.beginPath();
            ctx.arc(ex + eyeRadius * 0.1, eyeY + eyeRadius * 0.1, eyeRadius * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = '#333333';
            ctx.fill();
            
            // 眼睛高光
            ctx.beginPath();
            ctx.arc(ex - eyeRadius * 0.2, eyeY - eyeRadius * 0.2, eyeRadius * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
        }
    }
    
    /**
     * 绘制卡通小猪特征（圆角立方体版）
     */
    function drawCartoonPigFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor) {
        // 猪耳朵（顶部）
        const earY = topY - cubeHeight * 0.4;
        const earSize = cubeWidth * 0.18;
        
        for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.ellipse(cx + i * cubeWidth * 0.35, earY, earSize * 0.8, earSize, i * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = bodyColor;
            ctx.fill();
            ctx.strokeStyle = darkenColor(bodyColor, 0.4);
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 耳朵内部
            ctx.beginPath();
            ctx.ellipse(cx + i * cubeWidth * 0.35, earY + 2, earSize * 0.4, earSize * 0.5, i * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = darkenColor(bodyColor, 0.75);
            ctx.fill();
        }
        
        // 猪鼻子
        const noseY = topY + cubeHeight * 0.6;
        ctx.beginPath();
        ctx.ellipse(cx, noseY, cubeWidth * 0.18, cubeWidth * 0.12, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.7);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 鼻孔
        for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.ellipse(cx + i * cubeWidth * 0.06, noseY, 3, 4, 0, 0, Math.PI * 2);
            ctx.fillStyle = darkenColor(bodyColor, 0.4);
            ctx.fill();
        }
    }
    
    /**
     * 绘制卡通小羊特征（圆角立方体版）
     */
    function drawCartoonSheepFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor) {
        // 羊角（顶部）
        const hornY = topY - cubeHeight * 0.5;
        
        for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.moveTo(cx + i * cubeWidth * 0.3, hornY + 10);
            ctx.quadraticCurveTo(
                cx + i * cubeWidth * 0.5, hornY - 5,
                cx + i * cubeWidth * 0.35, hornY - 15
            );
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#d4a574';
            ctx.stroke();
            
            // 羊角高光
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.stroke();
        }
        
        // 毛绒绒效果（顶部）
        for (let i = 0; i < 5; i++) {
            const angle = (i / 5) * Math.PI - Math.PI / 2;
            const bx = cx + Math.cos(angle) * cubeWidth * 0.25;
            const by = topY - cubeHeight * 0.3 + Math.sin(angle) * 5;
            ctx.beginPath();
            ctx.arc(bx, by, 6, 0, Math.PI * 2);
            ctx.fillStyle = lightenColor(bodyColor, 0.1);
            ctx.fill();
        }
    }
    
    /**
     * 绘制卡通小马特征（圆角立方体版）
     */
    function drawCartoonHorseFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor) {
        // 马耳朵（顶部，尖尖的）
        const earY = topY - cubeHeight * 0.5;
        
        for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.moveTo(cx + i * cubeWidth * 0.25, earY + 15);
            ctx.lineTo(cx + i * cubeWidth * 0.35, earY - 8);
            ctx.lineTo(cx + i * cubeWidth * 0.2, earY + 5);
            ctx.closePath();
            ctx.fillStyle = bodyColor;
            ctx.fill();
            ctx.strokeStyle = darkenColor(bodyColor, 0.4);
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        
        // 马鬃毛
        ctx.beginPath();
        ctx.moveTo(cx - cubeWidth * 0.1, topY - cubeHeight * 0.4);
        for (let i = 0; i < 5; i++) {
            const mx = cx - cubeWidth * 0.1 + i * 6;
            const my = topY - cubeHeight * 0.4 - (i % 2 === 0 ? 8 : 12);
            ctx.lineTo(mx, my);
        }
        ctx.lineTo(cx + cubeWidth * 0.15, topY - cubeHeight * 0.35);
        ctx.fillStyle = darkenColor(bodyColor, 0.5);
        ctx.fill();
    }
    
    /**
     * 绘制动物立方体身体
     */
    function drawAnimalCube(ctx, cx, topY, width, height, depth, bodyColor) {
        const hw = width / 2;
        const hh = height / 2;
        
        // 等轴测角度
        const isoAngle = 0.5; // Y轴压缩比
        
        // 顶面4个顶点
        const top = [
            { x: cx, y: topY - hh * isoAngle },           // 上
            { x: cx + hw, y: topY },                       // 右
            { x: cx, y: topY + hh * isoAngle },           // 下
            { x: cx - hw, y: topY }                        // 左
        ];
        
        // 底面下点
        const bottomY = topY + depth;
        
        // 左侧面（前面）
        ctx.beginPath();
        ctx.moveTo(top[3].x, top[3].y);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.lineTo(cx, bottomY + hh * isoAngle);
        ctx.lineTo(cx - hw, bottomY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.65);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 右侧面
        ctx.beginPath();
        ctx.moveTo(top[2].x, top[2].y);
        ctx.lineTo(top[1].x, top[1].y);
        ctx.lineTo(cx + hw, bottomY);
        ctx.lineTo(cx, bottomY + hh * isoAngle);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.8);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面
        ctx.beginPath();
        ctx.moveTo(top[0].x, top[0].y);
        ctx.lineTo(top[1].x, top[1].y);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.lineTo(top[3].x, top[3].y);
        ctx.closePath();
        ctx.fillStyle = bodyColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面高光
        const gradient = ctx.createLinearGradient(top[3].x, top[0].y, top[1].x, top[2].y);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
        ctx.fillStyle = gradient;
        ctx.fill();
    }
    
    /**
     * 绘制立方体上的眼睛
     */
    function drawCubeEyes(ctx, cx, topY, spacing) {
        const eyeY = topY + spacing * 0.3;
        const eyeRadius = spacing * 0.22;
        
        // 左眼
        ctx.beginPath();
        ctx.arc(cx - spacing * 0.5, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 左眼瞳孔
        ctx.beginPath();
        ctx.arc(cx - spacing * 0.45, eyeY + eyeRadius * 0.15, eyeRadius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#222222';
        ctx.fill();
        
        // 左眼高光
        ctx.beginPath();
        ctx.arc(cx - spacing * 0.55, eyeY - eyeRadius * 0.2, eyeRadius * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        
        // 右眼
        ctx.beginPath();
        ctx.arc(cx + spacing * 0.5, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 右眼瞳孔
        ctx.beginPath();
        ctx.arc(cx + spacing * 0.55, eyeY + eyeRadius * 0.15, eyeRadius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#222222';
        ctx.fill();
        
        // 右眼高光
        ctx.beginPath();
        ctx.arc(cx + spacing * 0.45, eyeY - eyeRadius * 0.2, eyeRadius * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    }
    
    /**
     * 绘制小猪特征：猪鼻子
     */
    function drawPigFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor) {
        const noseY = topY + cubeWidth * 0.55;
        const noseWidth = cubeWidth * 0.35;
        const noseHeight = cubeWidth * 0.22;
        
        // 猪鼻子椭圆
        ctx.beginPath();
        ctx.ellipse(cx, noseY, noseWidth, noseHeight, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.7);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.5);
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 鼻孔
        const nostrilSpacing = noseWidth * 0.45;
        const nostrilRadius = noseWidth * 0.2;
        
        ctx.beginPath();
        ctx.ellipse(cx - nostrilSpacing, noseY, nostrilRadius, nostrilRadius * 1.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.4);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(cx + nostrilSpacing, noseY, nostrilRadius, nostrilRadius * 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    /**
     * 绘制小羊特征：两个羊角
     */
    function drawSheepFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor) {
        const hornColor = '#F5DEB3'; // 米黄色羊角
        const hornY = topY - cubeWidth * 0.15;
        const hornSpacing = cubeWidth * 0.35;
        
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeStyle = hornColor;
        
        // 左羊角（螺旋形）
        ctx.beginPath();
        ctx.moveTo(cx - hornSpacing, hornY);
        ctx.quadraticCurveTo(cx - hornSpacing - 8, hornY - 12, cx - hornSpacing - 4, hornY - 18);
        ctx.quadraticCurveTo(cx - hornSpacing + 4, hornY - 22, cx - hornSpacing + 2, hornY - 14);
        ctx.stroke();
        
        // 右羊角
        ctx.beginPath();
        ctx.moveTo(cx + hornSpacing, hornY);
        ctx.quadraticCurveTo(cx + hornSpacing + 8, hornY - 12, cx + hornSpacing + 4, hornY - 18);
        ctx.quadraticCurveTo(cx + hornSpacing - 4, hornY - 22, cx + hornSpacing - 2, hornY - 14);
        ctx.stroke();
        
        // 羊角高光
        ctx.strokeStyle = lightenColor(hornColor, 0.5);
        ctx.lineWidth = 1.5;
        
        ctx.beginPath();
        ctx.moveTo(cx - hornSpacing - 2, hornY - 4);
        ctx.lineTo(cx - hornSpacing - 5, hornY - 10);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(cx + hornSpacing + 2, hornY - 4);
        ctx.lineTo(cx + hornSpacing + 5, hornY - 10);
        ctx.stroke();
    }
    
    /**
     * 绘制小马特征：耳朵和马鬃
     */
    function drawHorseFeatures(ctx, cx, topY, cubeWidth, cubeHeight, bodyColor) {
        const earY = topY - cubeWidth * 0.1;
        const earSpacing = cubeWidth * 0.35;
        const earHeight = cubeWidth * 0.35;
        const earWidth = cubeWidth * 0.15;
        
        // 左耳朵（三角形）
        ctx.beginPath();
        ctx.moveTo(cx - earSpacing - earWidth, earY);
        ctx.lineTo(cx - earSpacing, earY - earHeight);
        ctx.lineTo(cx - earSpacing + earWidth * 0.5, earY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.85);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.5);
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 右耳朵
        ctx.beginPath();
        ctx.moveTo(cx + earSpacing + earWidth, earY);
        ctx.lineTo(cx + earSpacing, earY - earHeight);
        ctx.lineTo(cx + earSpacing - earWidth * 0.5, earY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.85);
        ctx.fill();
        ctx.stroke();
        
        // 马鬃（中间几根毛）
        const maneColor = darkenColor(bodyColor, 0.5);
        ctx.strokeStyle = maneColor;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        
        for (let i = 0; i < 4; i++) {
            const maneX = cx - cubeWidth * 0.15 + i * cubeWidth * 0.1;
            const maneY = topY - cubeWidth * 0.2;
            ctx.beginPath();
            ctx.moveTo(maneX, maneY + 5);
            ctx.quadraticCurveTo(maneX - 3, maneY - 8, maneX + 2, maneY - 15);
            ctx.stroke();
        }
    }
    
    // ==================== 轨道上的3D立方体动物 ====================
    
    /**
     * 绘制轨道上的3D立方体动物
     * @param ctx 绑定上下文
     * @param cx 中心X
     * @param cy 中心Y（底部位置）
     * @param size 立方体大小
     * @param animalType 动物类型: 'pig', 'sheep', 'horse'
     * @param bodyColor 身体颜色
     * @param heightOffset 高度偏移（向上浮动）
     * @param facingAngle 面朝角度（弧度），0=右，PI/2=下，PI=左，-PI/2=上
     */
    function draw3DAnimalOnTrack(ctx, cx, cy, size, animalType, bodyColor, heightOffset, facingAngle) {
        ctx.save();
        
        heightOffset = heightOffset || 0;
        facingAngle = facingAngle || Math.PI; // 默认朝下
        
        // 根据角度计算朝向（简化为4个主要方向）
        // 将角度归一化到 -PI 到 PI
        while (facingAngle > Math.PI) facingAngle -= Math.PI * 2;
        while (facingAngle < -Math.PI) facingAngle += Math.PI * 2;
        
        // 确定朝向：0=右下(默认), 1=左下, 2=左上, 3=右上
        let facing = 0;
        if (facingAngle >= -Math.PI / 4 && facingAngle < Math.PI / 4) {
            facing = 0; // 朝右
        } else if (facingAngle >= Math.PI / 4 && facingAngle < Math.PI * 3 / 4) {
            facing = 1; // 朝下
        } else if (facingAngle >= Math.PI * 3 / 4 || facingAngle < -Math.PI * 3 / 4) {
            facing = 2; // 朝左
        } else {
            facing = 3; // 朝上
        }
        
        // 立方体尺寸
        const cubeWidth = size * 2;
        const cubeHeight = size * 1.0;
        const cubeDepth = size * 1.5;
        
        // 阴影
        ctx.beginPath();
        ctx.ellipse(cx + 3, cy + 5, cubeWidth * 0.45, cubeWidth * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();
        
        // 顶面Y（考虑高度偏移）
        const topY = cy - cubeDepth * 0.4 - heightOffset;
        
        // 绘制3D立方体身体（带朝向）
        drawTrackAnimalCubeWithFacing(ctx, cx, topY, cubeWidth, cubeHeight, cubeDepth, bodyColor, facing);
        
        // 根据动物类型添加特征（带朝向）
        if (animalType === 'pig') {
            drawTrackPigFeaturesWithFacing(ctx, cx, topY, cubeWidth, bodyColor, facing);
        } else if (animalType === 'sheep') {
            drawTrackSheepFeaturesWithFacing(ctx, cx, topY, cubeWidth, bodyColor, facing);
        } else if (animalType === 'horse') {
            drawTrackHorseFeaturesWithFacing(ctx, cx, topY, cubeWidth, bodyColor, facing);
        }
        
        // 绘制眼睛（带朝向）
        drawTrackCubeEyesWithFacing(ctx, cx, topY, cubeWidth * 0.4, facing);
        
        ctx.restore();
        
        // 返回顶部Y坐标（用于显示弹药数）
        return topY - cubeHeight * 0.3;
    }
    
    /**
     * 根据朝向绘制立方体身体
     * facing: 0=右, 1=下, 2=左, 3=上
     */
    function drawTrackAnimalCubeWithFacing(ctx, cx, topY, width, height, depth, bodyColor, facing) {
        const hw = width / 2;
        const hh = height / 2;
        const isoAngle = 0.5;
        
        // 顶面4个顶点
        const top = [
            { x: cx, y: topY - hh * isoAngle },     // 0: 上
            { x: cx + hw, y: topY },                 // 1: 右
            { x: cx, y: topY + hh * isoAngle },     // 2: 下
            { x: cx - hw, y: topY }                  // 3: 左
        ];
        
        const bottomY = topY + depth;
        
        // 根据朝向调整亮度分配
        // facing: 0=右, 1=下, 2=左, 3=上
        // 面朝的方向应该是最亮的（作为"正面"）
        let leftBrightness, rightBrightness;
        
        if (facing === 0 || facing === 1) {
            // 朝右或朝下：右侧面是正面（亮），左侧面暗
            leftBrightness = 0.55;
            rightBrightness = 0.85;
        } else {
            // 朝左或朝上：左侧面是正面（亮），右侧面暗
            leftBrightness = 0.85;
            rightBrightness = 0.55;
        }
        
        // 左侧面
        ctx.beginPath();
        ctx.moveTo(top[3].x, top[3].y);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.lineTo(cx, bottomY + hh * isoAngle);
        ctx.lineTo(cx - hw, bottomY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, leftBrightness);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 右侧面
        ctx.beginPath();
        ctx.moveTo(top[2].x, top[2].y);
        ctx.lineTo(top[1].x, top[1].y);
        ctx.lineTo(cx + hw, bottomY);
        ctx.lineTo(cx, bottomY + hh * isoAngle);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, rightBrightness);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面
        ctx.beginPath();
        ctx.moveTo(top[0].x, top[0].y);
        ctx.lineTo(top[1].x, top[1].y);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.lineTo(top[3].x, top[3].y);
        ctx.closePath();
        ctx.fillStyle = bodyColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面高光
        const gradient = ctx.createLinearGradient(top[3].x, top[0].y, top[1].x, top[2].y);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
        ctx.fillStyle = gradient;
        ctx.fill();
    }
    
    /**
     * 根据朝向绘制眼睛
     * 眼睛绘制在立方体的侧面上（与鼻子同一个面）
     * facing: 0=右, 1=下, 2=左, 3=上
     */
    function drawTrackCubeEyesWithFacing(ctx, cx, topY, spacing, facing) {
        // 当朝右或朝上时，动物背对观察者，不绘制眼睛
        if (facing === 0 || facing === 3) {
            return;
        }
        
        const eyeRadius = spacing * 0.22;
        let eye1X, eye2X, eyeY;
        
        if (facing === 1) {
            // 朝下：眼睛在左前面（我们能看到的较暗的面）
            // 左前面的中心偏左下
            const faceOffsetX = -spacing * 0.5;
            const faceOffsetY = spacing * 0.55;
            
            eye1X = cx + faceOffsetX - spacing * 0.25;
            eye2X = cx + faceOffsetX + spacing * 0.15;
            eyeY = topY + faceOffsetY;
        } else {
            // facing === 2，朝左：眼睛也在左前面
            const faceOffsetX = -spacing * 0.55;
            const faceOffsetY = spacing * 0.45;
            
            eye1X = cx + faceOffsetX - spacing * 0.2;
            eye2X = cx + faceOffsetX + spacing * 0.2;
            eyeY = topY + faceOffsetY;
        }
        
        // 绘制两只眼睛
        for (let i = 0; i < 2; i++) {
            const eyeX = i === 0 ? eye1X : eye2X;
            
            // 眼白
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eyeRadius, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = '#333333';
            ctx.lineWidth = 1;
            ctx.stroke();
            
            // 瞳孔
            ctx.beginPath();
            ctx.arc(eyeX + eyeRadius * 0.1, eyeY + eyeRadius * 0.1, eyeRadius * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = '#222222';
            ctx.fill();
            
            // 高光
            ctx.beginPath();
            ctx.arc(eyeX - eyeRadius * 0.2, eyeY - eyeRadius * 0.2, eyeRadius * 0.2, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
        }
    }
    
    /**
     * 根据朝向绘制小猪特征（猪鼻子与眼睛在同一个面上）
     */
    function drawTrackPigFeaturesWithFacing(ctx, cx, topY, cubeWidth, bodyColor, facing) {
        // 当朝右或朝上时，猪鼻子在背面，不绘制，改为绘制尾巴
        if (facing === 0 || facing === 3) {
            drawPigTail(ctx, cx, topY, cubeWidth, bodyColor, facing);
            return;
        }
        
        // 猪鼻子与眼睛在同一个面（左前面）
        let noseX, noseY;
        const noseWidth = cubeWidth * 0.28;
        const noseHeight = cubeWidth * 0.18;
        
        if (facing === 1) {
            // 朝下：鼻子在左前面，眼睛下方
            noseX = cx - cubeWidth * 0.35;
            noseY = topY + cubeWidth * 0.8;
        } else {
            // facing === 2，朝左：鼻子在左前面
            noseX = cx - cubeWidth * 0.45;
            noseY = topY + cubeWidth * 0.7;
        }
        
        // 猪鼻子
        ctx.beginPath();
        ctx.ellipse(noseX, noseY, noseWidth, noseHeight, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.7);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.5);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 鼻孔
        const nostrilSpacing = noseWidth * 0.35;
        ctx.beginPath();
        ctx.ellipse(noseX - nostrilSpacing, noseY, noseWidth * 0.18, noseHeight * 0.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.4);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(noseX + nostrilSpacing, noseY, noseWidth * 0.18, noseHeight * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    /**
     * 绘制小猪尾巴（背面特征，在右前面）
     */
    function drawPigTail(ctx, cx, topY, cubeWidth, bodyColor, facing) {
        // 尾巴在右前面（背对时可见的面）
        let tailX = cx + cubeWidth * 0.35;
        let tailY = topY + cubeWidth * 0.6;
        
        // 卷曲的尾巴
        ctx.strokeStyle = darkenColor(bodyColor, 0.6);
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.quadraticCurveTo(tailX + 8, tailY - 6, tailX + 5, tailY - 12);
        ctx.quadraticCurveTo(tailX - 2, tailY - 15, tailX - 3, tailY - 8);
        ctx.stroke();
    }
    
    /**
     * 根据朝向绘制小羊特征（羊角在顶面上）
     */
    function drawTrackSheepFeaturesWithFacing(ctx, cx, topY, cubeWidth, bodyColor, facing) {
        const hornColor = '#F5DEB3';
        // 羊角在顶面上，沿着等轴测的对角线方向排列
        const hornY = topY - cubeWidth * 0.05;
        const hornSpacing = cubeWidth * 0.28;
        
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.strokeStyle = hornColor;
        
        // 左羊角（在顶面的左上方向）
        const leftHornX = cx - hornSpacing;
        const leftHornY = hornY - hornSpacing * 0.3;
        ctx.beginPath();
        ctx.moveTo(leftHornX, leftHornY);
        ctx.quadraticCurveTo(leftHornX - 10, leftHornY - 12, leftHornX - 6, leftHornY - 18);
        ctx.quadraticCurveTo(leftHornX + 4, leftHornY - 22, leftHornX + 2, leftHornY - 13);
        ctx.stroke();
        
        // 右羊角（在顶面的右上方向）
        const rightHornX = cx + hornSpacing;
        const rightHornY = hornY - hornSpacing * 0.3;
        ctx.beginPath();
        ctx.moveTo(rightHornX, rightHornY);
        ctx.quadraticCurveTo(rightHornX + 10, rightHornY - 12, rightHornX + 6, rightHornY - 18);
        ctx.quadraticCurveTo(rightHornX - 4, rightHornY - 22, rightHornX - 2, rightHornY - 13);
        ctx.stroke();
        
        // 羊角高光
        ctx.strokeStyle = lightenColor(hornColor, 0.5);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(leftHornX - 2, leftHornY - 4);
        ctx.lineTo(leftHornX - 6, leftHornY - 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rightHornX + 2, rightHornY - 4);
        ctx.lineTo(rightHornX + 6, rightHornY - 10);
        ctx.stroke();
        
        // 如果背对观察者，在右前面绘制蓬松的毛
        if (facing === 0 || facing === 3) {
            drawSheepBackWool(ctx, cx, topY, cubeWidth);
        }
    }
    
    /**
     * 绘制小羊背部的毛（在右前面）
     */
    function drawSheepBackWool(ctx, cx, topY, cubeWidth) {
        ctx.fillStyle = '#FFFEF8';
        const woolSize = cubeWidth * 0.1;
        
        // 在右前面绘制几个毛球
        const baseX = cx + cubeWidth * 0.25;
        const baseY = topY + cubeWidth * 0.5;
        
        for (let i = 0; i < 3; i++) {
            const wx = baseX + (i % 2) * woolSize * 1.3;
            const wy = baseY + Math.floor(i / 2) * woolSize * 1.1 + (i % 2) * woolSize * 0.5;
            ctx.beginPath();
            ctx.arc(wx, wy, woolSize, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    /**
     * 根据朝向绘制小马特征（耳朵和鬃毛在顶面上）
     */
    function drawTrackHorseFeaturesWithFacing(ctx, cx, topY, cubeWidth, bodyColor, facing) {
        // 耳朵在顶面上，沿着等轴测对角线方向排列
        const earY = topY - cubeWidth * 0.02;
        const earSpacing = cubeWidth * 0.28;
        const earHeight = cubeWidth * 0.35;
        const earWidth = cubeWidth * 0.12;
        
        // 左耳（在顶面左上方向）
        const leftEarX = cx - earSpacing;
        const leftEarY = earY - earSpacing * 0.25;
        ctx.beginPath();
        ctx.moveTo(leftEarX - earWidth, leftEarY);
        ctx.lineTo(leftEarX, leftEarY - earHeight);
        ctx.lineTo(leftEarX + earWidth * 0.6, leftEarY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.85);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.5);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 右耳（在顶面右上方向）
        const rightEarX = cx + earSpacing;
        const rightEarY = earY - earSpacing * 0.25;
        ctx.beginPath();
        ctx.moveTo(rightEarX + earWidth, rightEarY);
        ctx.lineTo(rightEarX, rightEarY - earHeight);
        ctx.lineTo(rightEarX - earWidth * 0.6, rightEarY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.85);
        ctx.fill();
        ctx.stroke();
        
        // 马鬃（在顶面中央，沿着头顶方向）
        const maneColor = darkenColor(bodyColor, 0.5);
        ctx.strokeStyle = maneColor;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        
        for (let i = 0; i < 4; i++) {
            const maneX = cx - cubeWidth * 0.12 + i * cubeWidth * 0.08;
            const maneY = topY - cubeWidth * 0.08 - i * 2;
            ctx.beginPath();
            ctx.moveTo(maneX, maneY + 3);
            ctx.quadraticCurveTo(maneX - 2, maneY - 6, maneX + 2, maneY - 14);
            ctx.stroke();
        }
        
        // 如果背对观察者，在右前面绘制马尾
        if (facing === 0 || facing === 3) {
            drawHorseTail(ctx, cx, topY, cubeWidth, bodyColor);
        }
    }
    
    /**
     * 绘制马尾巴（在右前面）
     */
    function drawHorseTail(ctx, cx, topY, cubeWidth, bodyColor) {
        // 马尾在右前面
        const tailX = cx + cubeWidth * 0.35;
        const tailY = topY + cubeWidth * 0.55;
        
        const tailColor = darkenColor(bodyColor, 0.5);
        ctx.strokeStyle = tailColor;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        
        // 几缕马尾
        for (let i = 0; i < 3; i++) {
            const tx = tailX + (i - 1) * 3;
            ctx.beginPath();
            ctx.moveTo(tx, tailY);
            ctx.quadraticCurveTo(tx + 4, tailY + 8, tx + 6 - i * 2, tailY + 16);
            ctx.stroke();
        }
    }
    
    /**
     * 绘制轨道动物立方体身体
     */
    function drawTrackAnimalCube(ctx, cx, topY, width, height, depth, bodyColor) {
        const hw = width / 2;
        const hh = height / 2;
        const isoAngle = 0.5;
        
        // 顶面4个顶点
        const top = [
            { x: cx, y: topY - hh * isoAngle },
            { x: cx + hw, y: topY },
            { x: cx, y: topY + hh * isoAngle },
            { x: cx - hw, y: topY }
        ];
        
        const bottomY = topY + depth;
        
        // 左侧面
        ctx.beginPath();
        ctx.moveTo(top[3].x, top[3].y);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.lineTo(cx, bottomY + hh * isoAngle);
        ctx.lineTo(cx - hw, bottomY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.65);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 右侧面
        ctx.beginPath();
        ctx.moveTo(top[2].x, top[2].y);
        ctx.lineTo(top[1].x, top[1].y);
        ctx.lineTo(cx + hw, bottomY);
        ctx.lineTo(cx, bottomY + hh * isoAngle);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.8);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面
        ctx.beginPath();
        ctx.moveTo(top[0].x, top[0].y);
        ctx.lineTo(top[1].x, top[1].y);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.lineTo(top[3].x, top[3].y);
        ctx.closePath();
        ctx.fillStyle = bodyColor;
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.4);
        ctx.stroke();
        
        // 顶面高光
        const gradient = ctx.createLinearGradient(top[3].x, top[0].y, top[1].x, top[2].y);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
        ctx.fillStyle = gradient;
        ctx.fill();
    }
    
    /**
     * 绘制轨道动物眼睛
     */
    function drawTrackCubeEyes(ctx, cx, topY, spacing) {
        const eyeY = topY + spacing * 0.35;
        const eyeRadius = spacing * 0.28;
        
        // 左眼
        ctx.beginPath();
        ctx.arc(cx - spacing * 0.5, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(cx - spacing * 0.45, eyeY + eyeRadius * 0.15, eyeRadius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#222222';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(cx - spacing * 0.55, eyeY - eyeRadius * 0.25, eyeRadius * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        
        // 右眼
        ctx.beginPath();
        ctx.arc(cx + spacing * 0.5, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#333333';
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(cx + spacing * 0.55, eyeY + eyeRadius * 0.15, eyeRadius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#222222';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(cx + spacing * 0.45, eyeY - eyeRadius * 0.25, eyeRadius * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    }
    
    /**
     * 绘制轨道小猪特征
     */
    function drawTrackPigFeatures(ctx, cx, topY, cubeWidth, bodyColor) {
        const noseY = topY + cubeWidth * 0.6;
        const noseWidth = cubeWidth * 0.4;
        const noseHeight = cubeWidth * 0.25;
        
        // 猪鼻子
        ctx.beginPath();
        ctx.ellipse(cx, noseY, noseWidth, noseHeight, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.7);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.5);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 鼻孔
        const nostrilSpacing = noseWidth * 0.45;
        ctx.beginPath();
        ctx.ellipse(cx - nostrilSpacing, noseY, noseWidth * 0.2, noseHeight * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = darkenColor(bodyColor, 0.4);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(cx + nostrilSpacing, noseY, noseWidth * 0.2, noseHeight * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    /**
     * 绘制轨道小羊特征
     */
    function drawTrackSheepFeatures(ctx, cx, topY, cubeWidth, bodyColor) {
        const hornColor = '#F5DEB3';
        const hornY = topY - cubeWidth * 0.1;
        const hornSpacing = cubeWidth * 0.4;
        
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.strokeStyle = hornColor;
        
        // 左羊角
        ctx.beginPath();
        ctx.moveTo(cx - hornSpacing, hornY);
        ctx.quadraticCurveTo(cx - hornSpacing - 10, hornY - 15, cx - hornSpacing - 5, hornY - 22);
        ctx.quadraticCurveTo(cx - hornSpacing + 5, hornY - 26, cx - hornSpacing + 3, hornY - 16);
        ctx.stroke();
        
        // 右羊角
        ctx.beginPath();
        ctx.moveTo(cx + hornSpacing, hornY);
        ctx.quadraticCurveTo(cx + hornSpacing + 10, hornY - 15, cx + hornSpacing + 5, hornY - 22);
        ctx.quadraticCurveTo(cx + hornSpacing - 5, hornY - 26, cx + hornSpacing - 3, hornY - 16);
        ctx.stroke();
        
        // 高光
        ctx.strokeStyle = lightenColor(hornColor, 0.5);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - hornSpacing - 3, hornY - 5);
        ctx.lineTo(cx - hornSpacing - 7, hornY - 12);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + hornSpacing + 3, hornY - 5);
        ctx.lineTo(cx + hornSpacing + 7, hornY - 12);
        ctx.stroke();
    }
    
    /**
     * 绘制轨道小马特征
     */
    function drawTrackHorseFeatures(ctx, cx, topY, cubeWidth, bodyColor) {
        const earY = topY - cubeWidth * 0.05;
        const earSpacing = cubeWidth * 0.4;
        const earHeight = cubeWidth * 0.4;
        const earWidth = cubeWidth * 0.18;
        
        // 左耳
        ctx.beginPath();
        ctx.moveTo(cx - earSpacing - earWidth, earY);
        ctx.lineTo(cx - earSpacing, earY - earHeight);
        ctx.lineTo(cx - earSpacing + earWidth * 0.5, earY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.85);
        ctx.fill();
        ctx.strokeStyle = darkenColor(bodyColor, 0.5);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 右耳
        ctx.beginPath();
        ctx.moveTo(cx + earSpacing + earWidth, earY);
        ctx.lineTo(cx + earSpacing, earY - earHeight);
        ctx.lineTo(cx + earSpacing - earWidth * 0.5, earY);
        ctx.closePath();
        ctx.fillStyle = darkenColor(bodyColor, 0.85);
        ctx.fill();
        ctx.stroke();
        
        // 马鬃
        const maneColor = darkenColor(bodyColor, 0.5);
        ctx.strokeStyle = maneColor;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        
        for (let i = 0; i < 5; i++) {
            const maneX = cx - cubeWidth * 0.2 + i * cubeWidth * 0.1;
            const maneY = topY - cubeWidth * 0.15;
            ctx.beginPath();
            ctx.moveTo(maneX, maneY + 6);
            ctx.quadraticCurveTo(maneX - 4, maneY - 10, maneX + 3, maneY - 20);
            ctx.stroke();
        }
    }

    return {
        darkenColor: darkenColor,
        lightenColor: lightenColor,
        gridToScreen: gridToScreen,
        drawIsoCube: drawIsoCube,
        drawIsoCubeAt: drawIsoCubeAt,
        drawBasePlatform: drawBasePlatform,
        drawSphere: drawSphere,
        drawCylinder: drawCylinder,
        // 新增的渲染函数
        drawIsoPrism3At: drawIsoPrism3At,
        drawIsoPrism6At: drawIsoPrism6At,
        drawIsoSectorAt: drawIsoSectorAt,
        drawCenterCylinder: drawCenterCylinder,
        drawHexagonPlatform: drawHexagonPlatform,
        // 3D卡通动物
        draw3DAnimalCard: draw3DAnimalCard,
        draw3DAnimalOnTrack: draw3DAnimalOnTrack
    };
})();
