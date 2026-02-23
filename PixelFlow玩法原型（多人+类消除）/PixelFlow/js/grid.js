/**
 * 3D网格管理器
 * 支持多种形状：菱形(立方体)、三角形(三棱柱)、六边形(六棱柱)、圆形(扇形块)
 */
const Grid = (function() {
    let size = CONFIG.Layout.gridSize;
    let maxLayers = CONFIG.Layout.gridLayers;
    
    // 通用方块存储 - 不同形状使用不同的索引方式
    // 菱形: cells[row][col]
    // 三角形: triangleCells[row][col] (每行col数不同，col可能是正三角或倒三角)
    // 六边形: hexCells[q][r] (轴向坐标)
    // 圆形: circleCells[ring][sector]
    let cells = [];
    let triangleCells = [];
    let hexCells = {};  // 使用对象存储，key为 "q,r"
    let circleCells = [];
    
    // 消除动画队列
    const destroyAnimations = [];
    
    // 层级动画时间（用于同层浮动效果）
    let layerAnimTime = 0;
    
    // 当前关卡配置
    let currentLevel = null;
    let trackType = 'diamond';
    let blockType = 'cube';  // 基本单元类型

    // 初始化指定关卡
    function initLevel(levelConfig) {
        currentLevel = levelConfig || CONFIG.Levels[0];
        size = currentLevel.gridSize || 7;
        maxLayers = currentLevel.maxLayers || 5;
        trackType = currentLevel.trackType || 'diamond';
        blockType = currentLevel.blockType || 'cube';
        
        CONFIG.Layout.gridSize = size;
        CONFIG.Layout.gridLayers = maxLayers;
        
        // 清空所有数据
        cells = [];
        triangleCells = [];
        hexCells = {};
        circleCells = [];
        destroyAnimations.length = 0;
        
        // 根据形状类型生成方块
        switch(currentLevel.shape) {
            // 测试关卡
            case 'testFlat':
                initDiamondCells();
                generateTestFlat();
                break;
            case 'testTriangle':
                initTriangleCells();
                generateTestTriangle();
                break;
            case 'testHex':
                initHexCells();
                generateTestHex();
                break;
            case 'testCircle':
                initCircleCells();
                generateTestCircle();
                break;
                
            // 四边形关卡
            case 'pyramid':
                initDiamondCells();
                generatePyramid();
                break;
            case 'stairs':
                initDiamondCells();
                generateStairs();
                break;
            case 'castle':
                initDiamondCells();
                generateCastle();
                break;
            case 'cross':
                initDiamondCells();
                generateCross();
                break;
                
            // 三角形关卡
            case 'trianglePyramid':
                initTriangleCells();
                generateTrianglePyramid();
                break;
            case 'triangleTower':
                initTriangleCells();
                generateTriangleTower();
                break;
                
            // 六边形关卡
            case 'hexFlat':
                initHexCells();
                generateHexFlat();
                break;
            case 'hexPeak':
                initHexCells();
                generateHexPeak();
                break;
                
            // 圆形关卡
            case 'circleFlat':
                initCircleCells();
                generateCircleFlat();
                break;
            case 'circleSpiral':
                initCircleCells();
                generateCircleSpiral();
                break;
                
            default:
                initDiamondCells();
                generatePyramid();
        }
    }
    
    function init() {
        initLevel(CONFIG.Levels[0]);
    }
    
    // ==================== 数据结构初始化 ====================
    
    function initDiamondCells() {
        cells = [];
        for (let r = 0; r < size; r++) {
            cells[r] = [];
            for (let c = 0; c < size; c++) {
                cells[r][c] = [];
            }
        }
    }
    
    function initTriangleCells() {
        triangleCells = [];
        // 三角形镶嵌：第n行有 2n+1 个格子（正三角和倒三角交替）
        for (let row = 0; row < size; row++) {
            triangleCells[row] = [];
            const colCount = 2 * row + 1;
            for (let col = 0; col < colCount; col++) {
                triangleCells[row][col] = [];
            }
        }
    }
    
    function initHexCells() {
        hexCells = {};
        const radius = currentLevel.hexRadius || 3;
        
        // 六边形网格使用轴向坐标 (q, r)
        // 遍历所有在半径内的六边形
        for (let q = -radius; q <= radius; q++) {
            for (let r = -radius; r <= radius; r++) {
                // 六边形距离条件
                if (Math.abs(q) + Math.abs(r) + Math.abs(-q-r) <= radius * 2) {
                    hexCells[`${q},${r}`] = [];
                }
            }
        }
    }
    
    function initCircleCells() {
        circleCells = [];
        const rings = currentLevel.rings || 4;
        const sectors = currentLevel.sectors || 12;
        
        console.log('initCircleCells: rings=' + rings + ', sectors=' + sectors);
        
        // 圆心是特殊的（只有一个块）
        circleCells[0] = [[]];  // 圆心
        
        // 其他环，每环有sectors个扇区
        for (let ring = 1; ring < rings; ring++) {
            circleCells[ring] = [];
            for (let sector = 0; sector < sectors; sector++) {
                circleCells[ring][sector] = [];
            }
        }
        
        console.log('initCircleCells 完成，circleCells 长度:', circleCells.length);
    }
    
    // ==================== 测试关卡形状生成器 ====================
    
    function generateTestFlat() {
        // 测试关卡-四边形：只有一层，只用两种颜色，棋盘格分布
        const colorCount = currentLevel.colorCount || 2;
        
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                // 棋盘格模式分配颜色
                const colorIndex = (r + c) % colorCount;
                cells[r][c].push(createBlock(colorIndex, 0));  // 第1层
            }
        }
    }
    
    function generateTestTriangle() {
        // 测试关卡-三角形：只有一层，只用两种颜色
        const colorCount = currentLevel.colorCount || 2;
        
        for (let row = 0; row < size; row++) {
            const colCount = 2 * row + 1;
            for (let col = 0; col < colCount; col++) {
                // 交替颜色
                const colorIndex = col % colorCount;
                triangleCells[row][col].push(createBlock(colorIndex, 0));  // 第1层
            }
        }
    }
    
    function generateTestHex() {
        // 测试关卡-六边形：只有一层，只用两种颜色
        const colorCount = currentLevel.colorCount || 2;
        const radius = currentLevel.hexRadius || 2;
        
        let index = 0;
        for (let q = -radius; q <= radius; q++) {
            for (let r = -radius; r <= radius; r++) {
                const key = `${q},${r}`;
                if (!hexCells[key]) continue;
                
                // 交替颜色
                const colorIndex = index % colorCount;
                hexCells[key].push(createBlock(colorIndex, 0));  // 第1层
                index++;
            }
        }
    }
    
    function generateTestCircle() {
        // 测试关卡-圆形：只有一层，只用两种颜色
        const colorCount = currentLevel.colorCount || 2;
        const rings = currentLevel.rings || 3;
        const sectors = currentLevel.sectors || 8;
        
        console.log('generateTestCircle: rings=' + rings + ', sectors=' + sectors);
        console.log('circleCells structure:', circleCells);
        
        // 圆心
        if (!circleCells[0] || !circleCells[0][0]) {
            console.error('circleCells[0][0] 未初始化！');
            return;
        }
        circleCells[0][0].push(createBlock(0, 0));  // 第1层
        
        // 其他环
        for (let ring = 1; ring < rings; ring++) {
            if (!circleCells[ring]) {
                console.error('circleCells[' + ring + '] 未初始化！');
                continue;
            }
            for (let sector = 0; sector < sectors; sector++) {
                if (!circleCells[ring][sector]) {
                    console.error('circleCells[' + ring + '][' + sector + '] 未初始化！');
                    continue;
                }
                // 交替颜色
                const colorIndex = (ring + sector) % colorCount;
                circleCells[ring][sector].push(createBlock(colorIndex, 0));  // 第1层
            }
        }
        console.log('generateTestCircle 完成，总方块数:', getTotalBlocks());
    }
    
    // ==================== 四边形(立方体)形状生成器 ====================
    
    function generatePyramid() {
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const distFromEdge = Math.min(r, c, size - 1 - r, size - 1 - c);
                const height = Math.min(distFromEdge + 1, maxLayers);
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = layer % CONFIG.Pig.colors.length;
                    cells[r][c].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    function generateStairs() {
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const step = Math.floor((r + c) / 2);
                const height = Math.min(step + 1, maxLayers);
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = (step + layer) % CONFIG.Pig.colors.length;
                    cells[r][c].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    function generateCastle() {
        const center = Math.floor(size / 2);
        
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const distFromEdge = Math.min(r, c, size - 1 - r, size - 1 - c);
                const isCorner = (r === 0 || r === size - 1) && (c === 0 || c === size - 1);
                const isEdge = distFromEdge === 0;
                
                let height = 0;
                
                if (isCorner) {
                    height = maxLayers;
                } else if (isEdge) {
                    const pos = r === 0 ? c : (c === size - 1 ? r : (r === size - 1 ? (size - 1 - c) : (size - 1 - r)));
                    height = (pos % 2 === 0) ? maxLayers - 1 : maxLayers - 2;
                } else {
                    height = Math.max(1, 2 - distFromEdge + 1);
                }
                
                height = Math.max(1, Math.min(height, maxLayers));
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = (layer + distFromEdge) % CONFIG.Pig.colors.length;
                    cells[r][c].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    function generateCross() {
        const center = Math.floor(size / 2);
        const crossWidth = 1;
        
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const inVerticalArm = Math.abs(c - center) <= crossWidth;
                const inHorizontalArm = Math.abs(r - center) <= crossWidth;
                const inCenter = inVerticalArm && inHorizontalArm;
                
                let height = 0;
                
                if (inCenter) {
                    height = maxLayers;
                } else if (inVerticalArm || inHorizontalArm) {
                    const dist = inVerticalArm ? Math.abs(r - center) : Math.abs(c - center);
                    height = Math.max(1, maxLayers - dist + 1);
                } else {
                    height = 1;
                }
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = layer % CONFIG.Pig.colors.length;
                    cells[r][c].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    // ==================== 三角形(三棱柱)形状生成器 ====================
    
    function generateTrianglePyramid() {
        // 三角形金字塔：边缘高度低，靠近中心高度高
        // 形成一个漂亮的分层金字塔效果
        for (let row = 0; row < size; row++) {
            const colCount = 2 * row + 1;
            
            for (let col = 0; col < colCount; col++) {
                // 计算该位置到边缘的"三角形距离"
                // 对于正三角网格，距离边缘=min(左边距离，右边距离，上边距离)
                const distFromLeft = Math.floor(col / 2);
                const distFromRight = Math.floor((colCount - 1 - col) / 2);
                const distFromTop = row;
                const distFromEdge = Math.min(distFromLeft, distFromRight, distFromTop);
                
                // 高度与距离边缘成正比，形成金字塔
                const height = Math.min(distFromEdge + 1, maxLayers);
                
                for (let layer = 0; layer < height; layer++) {
                    // 颜色按层分配，同一层同色
                    const colorIndex = layer % CONFIG.Pig.colors.length;
                    triangleCells[row][col].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    function generateTriangleTower() {
        // 三角塔：外围一层，中心轴高耸
        // 形成"城堡塔"效果
        for (let row = 0; row < size; row++) {
            const colCount = 2 * row + 1;
            const centerCol = row; // 每行中心位置的列索引
            
            for (let col = 0; col < colCount; col++) {
                // 计算到中心轴的距离
                const distFromCenter = Math.abs(col - centerCol);
                // 计算到顶点的行距离
                const distFromTop = row;
                
                let height;
                
                // 中心轴（distFromCenter == 0）最高
                if (distFromCenter === 0) {
                    height = maxLayers;
                } else if (distFromCenter <= 1) {
                    // 中心附近稍低
                    height = Math.max(2, maxLayers - 1);
                } else {
                    // 边缘最低
                    height = Math.max(1, Math.min(3, maxLayers - distFromCenter));
                }
                
                for (let layer = 0; layer < height; layer++) {
                    // 颜色按距离中心分配
                    const colorIndex = (layer + distFromCenter) % CONFIG.Pig.colors.length;
                    triangleCells[row][col].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    // ==================== 六边形(六棱柱)形状生成器 ====================
    
    function generateHexFlat() {
        // 扁平六边形：外圈高度低，内圈高度高
        const radius = currentLevel.hexRadius || 3;
        
        for (let q = -radius; q <= radius; q++) {
            for (let r = -radius; r <= radius; r++) {
                const key = `${q},${r}`;
                if (!hexCells[key]) continue;
                
                // 计算六边形距离（到中心的步数）
                const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q-r));
                
                // 外圈矮，内圈高
                const height = Math.max(1, maxLayers - dist);
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = (layer + dist) % CONFIG.Pig.colors.length;
                    hexCells[key].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    function generateHexPeak() {
        // 中心峰六边形：中心最高
        const radius = currentLevel.hexRadius || 3;
        
        for (let q = -radius; q <= radius; q++) {
            for (let r = -radius; r <= radius; r++) {
                const key = `${q},${r}`;
                if (!hexCells[key]) continue;
                
                const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q-r));
                
                // 中心最高，向外递减但保持一定高度
                let height;
                if (dist === 0) {
                    height = maxLayers;
                } else {
                    height = Math.max(2, maxLayers - dist + 1);
                }
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = (layer + q + r) % CONFIG.Pig.colors.length;
                    if (colorIndex < 0) {
                        hexCells[key].push(createBlock((colorIndex + CONFIG.Pig.colors.length) % CONFIG.Pig.colors.length, layer));
                    } else {
                        hexCells[key].push(createBlock(colorIndex, layer));  // 传入层级
                    }
                }
            }
        }
    }
    
    // ==================== 圆形(扇形块)形状生成器 ====================
    
    function generateCircleFlat() {
        const rings = currentLevel.rings || 4;
        const sectors = currentLevel.sectors || 12;
        
        // 圆心（特殊处理）
        const centerHeight = maxLayers;
        for (let layer = 0; layer < centerHeight; layer++) {
            const colorIndex = layer % CONFIG.Pig.colors.length;
            circleCells[0][0].push(createBlock(colorIndex, layer));  // 传入层级
        }
        
        // 其他环
        for (let ring = 1; ring < rings; ring++) {
            const ringHeight = Math.max(1, maxLayers - ring + 1);
            
            for (let sector = 0; sector < sectors; sector++) {
                for (let layer = 0; layer < ringHeight; layer++) {
                    const colorIndex = (layer + sector + ring) % CONFIG.Pig.colors.length;
                    circleCells[ring][sector].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    function generateCircleSpiral() {
        const rings = currentLevel.rings || 4;
        const sectors = currentLevel.sectors || 12;
        
        // 圆心
        const centerHeight = maxLayers;
        for (let layer = 0; layer < centerHeight; layer++) {
            const colorIndex = layer % CONFIG.Pig.colors.length;
            circleCells[0][0].push(createBlock(colorIndex, layer));  // 传入层级
        }
        
        // 螺旋效果：高度随角度变化
        for (let ring = 1; ring < rings; ring++) {
            for (let sector = 0; sector < sectors; sector++) {
                // 螺旋高度：角度和环号决定
                const spiralOffset = Math.floor(sector / 3);
                const baseHeight = Math.max(1, maxLayers - ring);
                const height = Math.min(maxLayers, baseHeight + (spiralOffset % 3));
                
                for (let layer = 0; layer < height; layer++) {
                    const colorIndex = (layer + sector) % CONFIG.Pig.colors.length;
                    circleCells[ring][sector].push(createBlock(colorIndex, layer));  // 传入层级
                }
            }
        }
    }
    
    // ==================== 通用方法 ====================
    
    /**
     * 创建方块
     * @param colorIndex 颜色索引
     * @param stackLayer 在堆叠中的层级位置（0=最底层，越高层级越大）
     */
    function createBlock(colorIndex, stackLayer) {
        // 层级从1开始计数（第1层、第2层...），用于显示和计分
        const displayLayer = (stackLayer || 0) + 1;
        return {
            color: CONFIG.Pig.colors[colorIndex],
            falling: false,
            fallY: 0,
            targetLayer: 0,
            layer: displayLayer  // 花纹层级（1=最底层，值越大花纹越复杂，分数越高）
        };
    }

    // ==================== 渲染 ====================
    
    function update(ctx) {
        // 更新层级动画时间
        layerAnimTime += 0.03;
        
        switch(trackType) {
            case 'triangle':
                updateTriangle(ctx);
                break;
            case 'hexagon':
                updateHexagon(ctx);
                break;
            case 'circle':
                updateCircle(ctx);
                break;
            default:
                updateDiamond(ctx);
        }
        
        updateDestroyAnimations(ctx);
    }
    
    function updateDiamond(ctx) {
        Render3D.drawBasePlatform(ctx, size);
        updateFallingDiamond();
        
        // 收集所有立方体并按正确顺序排序
        // 遮挡规则：上层遮挡下层，同层时前面遮挡后面
        const drawList = [];
        
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const stack = cells[r][c];
                const pos = Render3D.gridToScreen(r, c);
                
                for (let layer = 0; layer < stack.length; layer++) {
                    const block = stack[layer];
                    if (block) {
                        drawList.push({
                            r, c, layer, block, baseY: pos.y,
                            // 排序：layer大的后画（上层遮挡下层），同层Y大的后画（前面遮挡后面）
                            sortKey: layer * 10000 + pos.y
                        });
                    }
                }
            }
        }
        
        // 排序：sortKey 小的先画，大的后画（后画的覆盖先画的）
        drawList.sort((a, b) => a.sortKey - b.sortKey);
        
        // 按排序后的顺序绘制
        for (const item of drawList) {
            drawBlockDiamond(ctx, item.r, item.c, item.layer, item.block);
        }
        
        // 测试关卡显示坐标系
        if (currentLevel && currentLevel.id && String(currentLevel.id).startsWith('0')) {
            drawCoordinateHelper(ctx, 'diamond');
        }
    }
    
    function updateTriangle(ctx) {
        drawTrianglePlatform(ctx);
        updateFallingTriangle();
        
        // 收集所有需要绘制的三棱柱，按正确顺序排序
        // 遮挡规则：上层遮挡下层，同层时前面遮挡后面
        const drawList = [];
        
        for (let row = 0; row < size; row++) {
            const colCount = 2 * row + 1;
            for (let col = 0; col < colCount; col++) {
                const stack = triangleCells[row][col];
                const pos = triangleToScreen(row, col);
                
                for (let layer = 0; layer < stack.length; layer++) {
                    const block = stack[layer];
                    if (block) {
                        drawList.push({
                            row, col, layer, block, baseY: pos.y,
                            // 排序：layer大的后画（上层遮挡下层），同层Y大的后画（前面遮挡后面）
                            sortKey: layer * 10000 + pos.y
                        });
                    }
                }
            }
        }
        
        // 排序：sortKey 小的先画，大的后画（后画的覆盖先画的）
        drawList.sort((a, b) => a.sortKey - b.sortKey);
        
        // 按排序后的顺序绘制
        for (const item of drawList) {
            drawBlockTriangle(ctx, item.row, item.col, item.layer, item.block);
        }
        
        // 测试关卡显示坐标系
        if (currentLevel && currentLevel.id && String(currentLevel.id).startsWith('0')) {
            drawCoordinateHelper(ctx, 'triangle');
        }
    }
    
    function updateHexagon(ctx) {
        const radius = currentLevel.hexRadius || 3;
        Render3D.drawHexagonPlatform(ctx, radius);
        updateFallingHexagon();
        
        // 收集所有六棱柱并按正确顺序排序
        // 遮挡规则：上层遮挡下层，同层时前面遮挡后面
        const drawList = [];
        
        for (const key in hexCells) {
            const [q, r] = key.split(',').map(Number);
            const pos = hexToScreen(q, r);
            const stack = hexCells[key];
            
            for (let layer = 0; layer < stack.length; layer++) {
                const block = stack[layer];
                if (block) {
                    drawList.push({
                        q, r, layer, block, key, baseY: pos.y,
                        // 排序：layer大的后画（上层遮挡下层），同层Y大的后画（前面遮挡后面）
                        sortKey: layer * 10000 + pos.y
                    });
                }
            }
        }
        
        // 排序：sortKey 小的先画，大的后画
        drawList.sort((a, b) => a.sortKey - b.sortKey);
        
        // 按排序后的顺序绘制
        for (const item of drawList) {
            drawBlockHexagon(ctx, item.q, item.r, item.layer, item.block);
        }
        
        // 测试关卡显示坐标系
        if (currentLevel && currentLevel.id && String(currentLevel.id).startsWith('0')) {
            drawCoordinateHelper(ctx, 'hexagon');
        }
    }
    
    function updateCircle(ctx) {
        drawCirclePlatform(ctx);
        updateFallingCircle();
        
        const rings = currentLevel.rings || 4;
        const sectors = currentLevel.sectors || 12;
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        const ringWidth = iso.tileWidth * 0.8;
        
        // 收集所有扇形块并按正确顺序排序
        // 遮挡规则：上层遮挡下层，同层时前面遮挡后面
        const drawList = [];
        
        // 圆心块
        if (circleCells[0] && circleCells[0][0]) {
            const stack = circleCells[0][0];
            for (let layer = 0; layer < stack.length; layer++) {
                const block = stack[layer];
                if (block) {
                    drawList.push({
                        type: 'center',
                        ring: 0, sector: 0, layer, block,
                        baseY: centerY,
                        // 排序：layer大的后画（上层遮挡下层），同层Y大的后画（前面遮挡后面）
                        sortKey: layer * 10000 + centerY
                    });
                }
            }
        }
        
        // 扇形块
        for (let ring = 1; ring < rings; ring++) {
            for (let sector = 0; sector < sectors; sector++) {
                if (!circleCells[ring]) continue;
                const stack = circleCells[ring][sector];
                if (!stack) continue;
                
                const angle = (sector / sectors) * Math.PI * 2 - Math.PI / 2;
                const midRadius = ring * ringWidth;
                const sectorCenterY = centerY + Math.sin(angle) * midRadius * 0.5;
                
                for (let layer = 0; layer < stack.length; layer++) {
                    const block = stack[layer];
                    if (block) {
                        drawList.push({
                            type: 'sector',
                            ring, sector, layer, block,
                            baseY: sectorCenterY,
                            // 排序：layer大的后画（上层遮挡下层），同层Y大的后画（前面遮挡后面）
                            sortKey: layer * 10000 + sectorCenterY
                        });
                    }
                }
            }
        }
        
        // 排序：sortKey 小的先画，大的后画
        drawList.sort((a, b) => a.sortKey - b.sortKey);
        
        // 按排序后的顺序绘制
        for (const item of drawList) {
            if (item.type === 'center') {
                drawBlockCircleCenter(ctx, item.layer, item.block);
            } else {
                drawBlockCircle(ctx, item.ring, item.sector, item.layer, item.block);
            }
        }
        
        // 测试关卡显示坐标系
        if (currentLevel && currentLevel.id && String(currentLevel.id).startsWith('0')) {
            drawCoordinateHelper(ctx, 'circle');
        }
    }
    
    // ==================== 绘制方块（根据基本单元类型） ====================
    
    function drawBlockDiamond(ctx, row, col, layer, block) {
        const iso = CONFIG.Isometric;
        const pos = Render3D.gridToScreen(row, col);
        
        // 层级间隙：每层之间有小缝隙，让玩家能区分层级
        const layerGap = 3;
        // 同层浮动效果：同一层的方块有相同的微弱上下浮动
        const floatAmplitude = 2;
        const floatOffset = Math.sin(layerAnimTime * 2 + layer * Math.PI * 0.5) * floatAmplitude;
        
        const heightOffset = layer * (iso.cubeHeight + layerGap) + floatOffset - block.fallY;
        
        // 传入方块的花纹层级
        Render3D.drawIsoCubeAt(ctx, pos.x, pos.y, heightOffset, block.color, block.layer);
        
        // 显示堆叠数量（改为显示分数）
        if (layer === cells[row][col].length - 1 && cells[row][col].length > 1) {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×' + cells[row][col].length, pos.x, pos.y - heightOffset - iso.cubeHeight/2);
        }
    }
    
    function drawBlockTriangle(ctx, row, col, layer, block) {
        const iso = CONFIG.Isometric;
        const pos = triangleToScreen(row, col);
        
        // 所有三棱柱使用相同的层高（与render3d中的prismHeight一致）
        const layerHeight = iso.cubeHeight * 0.65;
        // 层级间隙：设为0让层与层严丝合缝
        const layerGap = 0;
        // 同层浮动效果：同一层的方块有相同的微弱上下浮动
        const floatAmplitude = 1.5;
        const floatOffset = Math.sin(layerAnimTime * 2 + layer * Math.PI * 0.5) * floatAmplitude;
        
        const heightOffset = layer * layerHeight + layerGap + floatOffset - block.fallY;
        
        // 判断是正三角还是倒三角（偶数col为正三角△，奇数为倒三角▽）
        const isInverted = (col % 2 === 1);
        
        // 传入方块的花纹层级
        Render3D.drawIsoPrism3At(ctx, pos.x, pos.y, heightOffset, block.color, isInverted, block.layer);
        
        // 显示堆叠数量
        if (layer === triangleCells[row][col].length - 1 && triangleCells[row][col].length > 1) {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 10px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×' + triangleCells[row][col].length, pos.x, pos.y - heightOffset - layerHeight * 0.5);
        }
    }
    
    function drawBlockHexagon(ctx, q, r, layer, block) {
        const iso = CONFIG.Isometric;
        const pos = hexToScreen(q, r);
        
        const layerHeight = iso.cubeHeight * 0.85;
        // 层级间隙
        const layerGap = 2.5;
        // 同层浮动效果
        const floatAmplitude = 1.5;
        const floatOffset = Math.sin(layerAnimTime * 2 + layer * Math.PI * 0.5) * floatAmplitude;
        
        const heightOffset = layer * (layerHeight + layerGap) + floatOffset - block.fallY;
        
        // 传入方块的花纹层级
        Render3D.drawIsoPrism6At(ctx, pos.x, pos.y, heightOffset, block.color, block.layer);
        
        // 显示堆叠数量
        const key = `${q},${r}`;
        if (layer === hexCells[key].length - 1 && hexCells[key].length > 1) {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 11px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×' + hexCells[key].length, pos.x, pos.y - heightOffset - layerHeight * 0.5);
        }
    }
    
    function drawBlockCircle(ctx, ring, sector, layer, block) {
        const iso = CONFIG.Isometric;
        const sectors = currentLevel.sectors || 12;
        const rings = currentLevel.rings || 4;
        
        const layerHeight = iso.cubeHeight * 0.8;
        // 层级间隙
        const layerGap = 2.5;
        // 同层浮动效果
        const floatAmplitude = 1.5;
        const floatOffset = Math.sin(layerAnimTime * 2 + layer * Math.PI * 0.5) * floatAmplitude;
        
        const heightOffset = layer * (layerHeight + layerGap) + floatOffset - block.fallY;
        
        // 计算扇形的角度范围
        const anglePerSector = (Math.PI * 2) / sectors;
        const startAngle = sector * anglePerSector - Math.PI / 2;
        const endAngle = startAngle + anglePerSector;
        
        // 计算内外半径
        const baseRadius = iso.tileWidth * 0.5;
        const ringWidth = iso.tileWidth * 0.5;
        const innerRadius = baseRadius + (ring - 1) * ringWidth;
        const outerRadius = innerRadius + ringWidth;
        
        // 传入方块的花纹层级
        Render3D.drawIsoSectorAt(ctx, iso.centerX, iso.centerY - heightOffset, 0, block.color, 
            startAngle, endAngle, innerRadius, outerRadius, block.layer);
        
        // 显示堆叠数量
        if (layer === circleCells[ring][sector].length - 1 && circleCells[ring][sector].length > 1) {
            const midAngle = (startAngle + endAngle) / 2;
            const midRadius = (innerRadius + outerRadius) / 2;
            const textX = iso.centerX + Math.cos(midAngle) * midRadius;
            const textY = iso.centerY - heightOffset + Math.sin(midAngle) * midRadius * 0.5 - iso.cubeHeight * 0.4;
            
            ctx.fillStyle = 'white';
            ctx.font = 'bold 9px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×' + circleCells[ring][sector].length, textX, textY);
        }
    }
    
    function drawBlockCircleCenter(ctx, layer, block) {
        const iso = CONFIG.Isometric;
        
        const layerHeight = iso.cubeHeight * 0.8;
        // 层级间隙
        const layerGap = 2.5;
        // 同层浮动效果
        const floatAmplitude = 1.5;
        const floatOffset = Math.sin(layerAnimTime * 2 + layer * Math.PI * 0.5) * floatAmplitude;
        
        const heightOffset = layer * (layerHeight + layerGap) + floatOffset - block.fallY;
        const radius = iso.tileWidth * 0.4;
        
        // 传入方块的花纹层级
        Render3D.drawCenterCylinder(ctx, iso.centerX, iso.centerY, heightOffset, radius, block.color, block.layer);
        
        // 显示堆叠数量
        if (layer === circleCells[0][0].length - 1 && circleCells[0][0].length > 1) {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 11px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×' + circleCells[0][0].length, iso.centerX, iso.centerY - heightOffset - layerHeight * 0.5);
        }
    }
    
    // ==================== 坐标转换 ====================
    
    function triangleToScreen(row, col) {
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        
        // 三角形单元尺寸（必须与 render3d.js 中的 drawIsoPrism3At 完全一致）
        // render3d.js: tw = iso.tileWidth * 0.48, th = iso.tileHeight * 0.45
        const tw = iso.tileWidth * 0.48;   // 三角形底边宽度（整个底边）
        const th = iso.tileHeight * 0.45;  // 三角形高度的一半
        
        // 紧密咬合的几何关系：
        // 正三角 △ 顶点：上(0, -th), 右下(tw/2, th*0.5), 左下(-tw/2, th*0.5)
        // 倒三角 ▽ 顶点：左上(-tw/2, -th*0.5), 右上(tw/2, -th*0.5), 下(0, th)
        // 
        // 要让正三角右下角与右边倒三角左上角重合：
        // 正三角右下角 x = center_x + tw/2
        // 倒三角左上角 x = center_x + spacing - tw/2
        // 所以 spacing = tw（相邻三角形中心距离等于底边宽度的一半，因为它们共享边）
        const hSpacing = tw / 2;           // 相邻三角形水平间距（两个相邻三角形共享一条边）
        const vSpacing = th * 1.5;         // 相邻行垂直间距（一个完整三角形的高度）
        
        // 判断是正三角（△，偶数col）还是倒三角（▽，奇数col）
        const isUpward = (col % 2 === 0);
        
        // 计算该行的总宽度
        // 每行有 (2*row+1) 个三角形，但由于咬合，总宽度不是简单的乘法
        // 第一个三角形占 tw，后续每个三角形只增加 tw/2（因为共享边）
        // 总宽度 = tw + (colsInRow - 1) * tw/2 = tw * (1 + (colsInRow-1)/2) = tw * (colsInRow + 1) / 2
        const colsInRow = 2 * row + 1;
        const rowWidth = tw * (colsInRow + 1) / 2;
        
        // 计算三角形中心位置
        // X轴：第一个三角形中心在 rowStartX + tw/2，后续每个增加 tw/2
        const rowStartX = centerX - rowWidth / 2;
        const x = rowStartX + tw / 2 + col * hSpacing;
        
        // Y轴：基准位置
        const baseY = centerY - (size - 1) * vSpacing / 2 + row * vSpacing;
        
        // 正三角 △ 底边 Y = baseY + th * 0.5
        // 倒三角 ▽ 上边 Y = baseY - th * 0.5
        // 要让它们在同一水平线：baseY_倒 - th*0.5 = baseY_正 + th*0.5
        // 所以 baseY_倒 = baseY_正 + th
        const yOffset = isUpward ? 0 : th;
        const y = baseY + yOffset;
        
        return { x, y, isUpward };
    }
    
    function hexToScreen(q, r) {
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        
        // 六边形轴向坐标到屏幕坐标
        const hexSize = iso.tileWidth * 0.4;
        
        // 标准六边形到像素转换
        const x = centerX + hexSize * (3/2 * q);
        const y = centerY + hexSize * (Math.sqrt(3)/2 * q + Math.sqrt(3) * r) * 0.5;
        
        return { x, y };
    }
    
    function circleToScreen(ring, sector) {
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        
        if (ring === 0) {
            return { x: centerX, y: centerY };
        }
        
        const sectors = currentLevel.sectors || 12;
        const angle = (sector / sectors) * Math.PI * 2 - Math.PI / 2;
        
        const baseRadius = iso.tileWidth * 0.5;
        const ringWidth = iso.tileWidth * 0.5;
        const radius = baseRadius + (ring - 0.5) * ringWidth;
        
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius * 0.5;
        
        return { x, y };
    }
    
    // ==================== 绘制平台 ====================
    
    function drawTrianglePlatform(ctx) {
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        
        // 计算平台尺寸以匹配网格（与 triangleToScreen 一致）
        const tw = iso.tileWidth * 0.48;   // 三角形底边宽度
        const th = iso.tileHeight * 0.45;  // 三角形高度的一半
        const vSpacing = th * 1.5;         // 行间距
        
        // 最底行宽度
        const bottomRowCols = 2 * (size - 1) + 1;
        const bottomRowWidth = tw * (bottomRowCols + 1) / 2;
        // 总高度
        const totalHeight = (size - 1) * vSpacing + th * 1.5;
        
        // 平台顶点（稍微放大一点作为边框）
        const padding = 25;
        const top = { 
            x: centerX, 
            y: centerY - totalHeight / 2 - padding 
        };
        const bottomLeft = { 
            x: centerX - bottomRowWidth / 2 - padding * 0.8, 
            y: centerY + totalHeight / 2 + padding * 0.5 
        };
        const bottomRight = { 
            x: centerX + bottomRowWidth / 2 + padding * 0.8, 
            y: centerY + totalHeight / 2 + padding * 0.5 
        };
        
        // 阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.moveTo(top.x + 10, top.y + iso.baseHeight + 15);
        ctx.lineTo(bottomRight.x + 10, bottomRight.y + iso.baseHeight + 15);
        ctx.lineTo(bottomLeft.x + 10, bottomLeft.y + iso.baseHeight + 15);
        ctx.closePath();
        ctx.fill();
        
        // 右侧面
        ctx.fillStyle = Render3D.darkenColor(iso.baseColor, 0.7);
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(bottomRight.x, bottomRight.y + iso.baseHeight);
        ctx.lineTo(top.x, top.y + iso.baseHeight);
        ctx.closePath();
        ctx.fill();
        
        // 底部侧面
        ctx.fillStyle = Render3D.darkenColor(iso.baseColor, 0.5);
        ctx.beginPath();
        ctx.moveTo(bottomLeft.x, bottomLeft.y);
        ctx.lineTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(bottomRight.x, bottomRight.y + iso.baseHeight);
        ctx.lineTo(bottomLeft.x, bottomLeft.y + iso.baseHeight);
        ctx.closePath();
        ctx.fill();
        
        // 顶面
        ctx.fillStyle = iso.baseColor;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(bottomLeft.x, bottomLeft.y);
        ctx.closePath();
        ctx.fill();
        
        // 网格线（可选，显示三角形网格辅助线）
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        // 水平线
        for (let row = 0; row < size; row++) {
            const rowY = centerY - totalHeight / 2 + row * vSpacing + vSpacing / 2;
            const rowHalfWidth = ((row + 1) / size) * bottomRowWidth / 2;
            ctx.beginPath();
            ctx.moveTo(centerX - rowHalfWidth, rowY);
            ctx.lineTo(centerX + rowHalfWidth, rowY);
            ctx.stroke();
        }
        
        // 边框高光
        ctx.strokeStyle = iso.baseBorderColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(bottomLeft.x, bottomLeft.y);
        ctx.closePath();
        ctx.stroke();
    }
    
    function drawCirclePlatform(ctx) {
        const iso = CONFIG.Isometric;
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        const rings = currentLevel.rings || 4;
        const outerRadius = rings * iso.tileWidth * 0.55 + 20;
        
        // 阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(centerX + 10, centerY + iso.baseHeight + 10, outerRadius, outerRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 侧面
        ctx.fillStyle = Render3D.darkenColor(iso.baseColor, 0.6);
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + iso.baseHeight, outerRadius, outerRadius * 0.5, 0, 0, Math.PI);
        ctx.lineTo(centerX - outerRadius, centerY);
        ctx.ellipse(centerX, centerY, outerRadius, outerRadius * 0.5, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();
        
        // 顶面
        ctx.fillStyle = iso.baseColor;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, outerRadius, outerRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 同心圆辅助线
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        for (let r = 1; r <= rings; r++) {
            const ringRadius = r * iso.tileWidth * 0.5;
            ctx.beginPath();
            ctx.ellipse(centerX, centerY, ringRadius, ringRadius * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // 扇区分割线
        const sectors = currentLevel.sectors || 12;
        for (let s = 0; s < sectors; s++) {
            const angle = (s / sectors) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(
                centerX + Math.cos(angle) * outerRadius,
                centerY + Math.sin(angle) * outerRadius * 0.5
            );
            ctx.stroke();
        }
        
        // 边框
        ctx.strokeStyle = iso.baseBorderColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, outerRadius, outerRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    
    // ==================== 掉落动画 ====================
    
    function updateFallingDiamond() {
        const fallSpeed = CONFIG.Gravity.fallSpeed;
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                updateStackFalling(cells[r][c], fallSpeed);
            }
        }
    }
    
    function updateFallingTriangle() {
        const fallSpeed = CONFIG.Gravity.fallSpeed;
        for (let row = 0; row < size; row++) {
            const colCount = 2 * row + 1;
            for (let col = 0; col < colCount; col++) {
                if (triangleCells[row] && triangleCells[row][col]) {
                    updateStackFalling(triangleCells[row][col], fallSpeed);
                }
            }
        }
    }
    
    function updateFallingHexagon() {
        const fallSpeed = CONFIG.Gravity.fallSpeed;
        for (const key in hexCells) {
            updateStackFalling(hexCells[key], fallSpeed);
        }
    }
    
    function updateFallingCircle() {
        const fallSpeed = CONFIG.Gravity.fallSpeed;
        const rings = currentLevel.rings || 4;
        const sectors = currentLevel.sectors || 12;
        
        // 圆心
        updateStackFalling(circleCells[0][0], fallSpeed);
        
        // 其他环
        for (let ring = 1; ring < rings; ring++) {
            for (let sector = 0; sector < sectors; sector++) {
                if (circleCells[ring] && circleCells[ring][sector]) {
                    updateStackFalling(circleCells[ring][sector], fallSpeed);
                }
            }
        }
    }
    
    function updateStackFalling(stack, fallSpeed) {
        for (let layer = 0; layer < stack.length; layer++) {
            const block = stack[layer];
            if (block && block.falling) {
                block.fallY -= fallSpeed;
                if (block.fallY <= 0) {
                    block.fallY = 0;
                    block.falling = false;
                }
            }
        }
    }
    
    // ==================== 消除动画 ====================
    
    function updateDestroyAnimations(ctx) {
        for (let i = destroyAnimations.length - 1; i >= 0; i--) {
            const anim = destroyAnimations[i];
            anim.life--;
            
            const progress = 1 - (anim.life / anim.maxLife);
            ctx.globalAlpha = 1 - progress;
            
            for (let p = 0; p < anim.particles.length; p++) {
                const particle = anim.particles[p];
                const px = anim.x + particle.dx * progress * 50;
                const py = anim.y + particle.dy * progress * 50 - progress * 40;
                
                ctx.fillStyle = anim.color;
                ctx.beginPath();
                ctx.arc(px, py, particle.size * (1 - progress * 0.5), 0, Math.PI * 2);
                ctx.fill();
            }
            
            ctx.globalAlpha = 1;
            
            if (anim.life <= 0) {
                destroyAnimations.splice(i, 1);
            }
        }
    }
    
    function addDestroyAnimation(x, y, color) {
        const particles = [];
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            particles.push({
                dx: Math.cos(angle) * (0.5 + Math.random() * 0.5),
                dy: Math.sin(angle) * (0.5 + Math.random() * 0.5),
                size: 4 + Math.random() * 6
            });
        }
        
        destroyAnimations.push({
            x: x,
            y: y,
            color: color,
            life: 20,
            maxLife: 20,
            particles: particles
        });
    }

    // ==================== 射击判定 ====================
    
    function hit(sourceDir, index, color) {
        switch(trackType) {
            case 'triangle':
                return hitTriangle(sourceDir, index, color);
            case 'hexagon':
                return hitHexagon(sourceDir, index, color);
            case 'circle':
                return hitCircle(sourceDir, index, color);
            default:
                return hitDiamond(sourceDir, index, color);
        }
    }
    
    function hitDiamond(sourceDir, index, color) {
        if (index < 0 || index >= size) return 'miss';

        let targetR = -1;
        let targetC = -1;

        if (sourceDir === 0) {
            for (let r = size - 1; r >= 0; r--) {
                if (cells[r][index].length > 0) {
                    targetR = r; targetC = index; break;
                }
            }
        } else if (sourceDir === 1) {
            for (let c = size - 1; c >= 0; c--) {
                if (cells[index][c].length > 0) {
                    targetR = index; targetC = c; break;
                }
            }
        } else if (sourceDir === 2) {
            for (let r = 0; r < size; r++) {
                if (cells[r][index].length > 0) {
                    targetR = r; targetC = index; break;
                }
            }
        } else if (sourceDir === 3) {
            for (let c = 0; c < size; c++) {
                if (cells[index][c].length > 0) {
                    targetR = index; targetC = c; break;
                }
            }
        }

        if (targetR !== -1 && targetC !== -1) {
            return tryRemoveBlock(cells[targetR][targetC], color, 
                Render3D.gridToScreen(targetR, targetC));
        }

        return 'miss';
    }
    
    function hitTriangle(sourceDir, index, color) {
        // 三角形有3条边：0=底边(从左到右), 1=左边(从上到下), 2=右边(从上到下)
        let targetRow = -1;
        let targetCol = -1;
        
        if (sourceDir === 0) {
            // 底边向上射击
            // index 是底边的位置 (0 到 2*size-1)
            const bottomRow = size - 1;
            const colCount = 2 * bottomRow + 1;
            
            if (index >= 0 && index < colCount) {
                // 从底行向上找
                for (let row = bottomRow; row >= 0; row--) {
                    const rowColCount = 2 * row + 1;
                    // 计算该行对应的列
                    const colRatio = index / (colCount - 1);
                    const col = Math.round(colRatio * (rowColCount - 1));
                    
                    if (triangleCells[row] && triangleCells[row][col] && triangleCells[row][col].length > 0) {
                        targetRow = row;
                        targetCol = col;
                        break;
                    }
                }
            }
        } else if (sourceDir === 1) {
            // 左边向右射击 (index是行号)
            if (index >= 0 && index < size && triangleCells[index]) {
                const colCount = 2 * index + 1;
                for (let col = 0; col < colCount; col++) {
                    if (triangleCells[index][col] && triangleCells[index][col].length > 0) {
                        targetRow = index;
                        targetCol = col;
                        break;
                    }
                }
            }
        } else if (sourceDir === 2) {
            // 右边向左射击 (index是行号)
            if (index >= 0 && index < size && triangleCells[index]) {
                const colCount = 2 * index + 1;
                for (let col = colCount - 1; col >= 0; col--) {
                    if (triangleCells[index][col] && triangleCells[index][col].length > 0) {
                        targetRow = index;
                        targetCol = col;
                        break;
                    }
                }
            }
        }
        
        if (targetRow !== -1 && targetCol !== -1) {
            return tryRemoveBlock(triangleCells[targetRow][targetCol], color,
                triangleToScreen(targetRow, targetCol));
        }
        
        return 'miss';
    }
    
    function hitHexagon(sourceDir, index, color) {
        // 六边形有6条边，sourceDir: 0-5
        // index 是沿该边的位置
        const radius = currentLevel.hexRadius || 3;
        
        // 根据边和位置确定射击方向
        // 简化：从边界向中心搜索
        const directions = [
            { dq: -1, dr: 0 },   // 0: 从右向左
            { dq: -1, dr: 1 },   // 1: 从右上向左下
            { dq: 0, dr: 1 },    // 2: 从上向下
            { dq: 1, dr: 0 },    // 3: 从左向右
            { dq: 1, dr: -1 },   // 4: 从左下向右上
            { dq: 0, dr: -1 }    // 5: 从下向上
        ];
        
        const dir = directions[sourceDir % 6];
        
        // 起始位置（边界上的点）
        let startQ, startR;
        const offset = index - radius;
        
        switch(sourceDir % 6) {
            case 0: startQ = radius; startR = offset; break;
            case 1: startQ = radius - offset; startR = radius; break;
            case 2: startQ = -offset; startR = radius + offset; break;
            case 3: startQ = -radius; startR = -offset; break;
            case 4: startQ = -radius + offset; startR = -radius; break;
            case 5: startQ = offset; startR = -radius - offset; break;
        }
        
        // 沿方向搜索
        for (let step = 0; step <= radius * 2; step++) {
            const q = startQ + dir.dq * step;
            const r = startR + dir.dr * step;
            const key = `${q},${r}`;
            
            if (hexCells[key] && hexCells[key].length > 0) {
                return tryRemoveBlock(hexCells[key], color, hexToScreen(q, r));
            }
        }
        
        return 'miss';
    }
    
    function hitCircle(sourceDir, angleIndex, color) {
        // 圆形：从外向内射击
        // angleIndex 是扇区位置
        const rings = currentLevel.rings || 4;
        const sectors = currentLevel.sectors || 12;
        
        const sector = angleIndex % sectors;
        
        // 从外圈向内找
        for (let ring = rings - 1; ring >= 1; ring--) {
            if (circleCells[ring] && circleCells[ring][sector] && circleCells[ring][sector].length > 0) {
                return tryRemoveBlock(circleCells[ring][sector], color,
                    circleToScreen(ring, sector));
            }
        }
        
        // 最后检查圆心
        if (circleCells[0] && circleCells[0][0] && circleCells[0][0].length > 0) {
            return tryRemoveBlock(circleCells[0][0], color, circleToScreen(0, 0));
        }
        
        return 'miss';
    }
    
    /**
     * 尝试移除方块
     * @returns 'miss' | 'block' | { result: 'match', layer: number, score: number }
     */
    function tryRemoveBlock(stack, color, pos) {
        if (stack.length > 0) {
            const bottomBlock = stack[0];
            
            // 支持彩虹色（万能牌）：可以匹配任意颜色
            const isRainbow = (color === 'rainbow');
            const colorMatch = isRainbow || (bottomBlock.color === color);
            
            if (colorMatch) {
                addDestroyAnimation(pos.x, pos.y, bottomBlock.color);
                
                // 获取方块层级，计算得分
                const blockLayer = bottomBlock.layer || 1;
                const baseScore = CONFIG.Pattern ? CONFIG.Pattern.baseScore : 10;
                const score = blockLayer * baseScore;  // 层级 × 基础分数
                
                stack.shift();
                
                // 上面的方块掉落
                for (let i = 0; i < stack.length; i++) {
                    stack[i].falling = true;
                    stack[i].fallY = CONFIG.Isometric.cubeHeight;
                }
                
                // 返回包含层级和分数信息的结果
                return { result: 'match', layer: blockLayer, score: score };
            } else {
                return 'block';
            }
        }
        return 'miss';
    }
    
    // ==================== 统计方法 ====================
    
    function isCleared() {
        return getTotalBlocks() === 0;
    }
    
    function getTotalBlocks() {
        let count = 0;
        
        switch(trackType) {
            case 'triangle':
                for (let row = 0; row < size; row++) {
                    const colCount = 2 * row + 1;
                    for (let col = 0; col < colCount; col++) {
                        if (triangleCells[row] && triangleCells[row][col]) {
                            count += triangleCells[row][col].length;
                        }
                    }
                }
                break;
            case 'hexagon':
                for (const key in hexCells) {
                    count += hexCells[key].length;
                }
                break;
            case 'circle':
                const rings = currentLevel.rings || 4;
                const sectors = currentLevel.sectors || 12;
                count += circleCells[0][0].length; // 圆心
                for (let ring = 1; ring < rings; ring++) {
                    for (let sector = 0; sector < sectors; sector++) {
                        if (circleCells[ring] && circleCells[ring][sector]) {
                            count += circleCells[ring][sector].length;
                        }
                    }
                }
                break;
            default:
                for (let r = 0; r < size; r++) {
                    for (let c = 0; c < size; c++) {
                        if (cells[r] && cells[r][c]) {
                            count += cells[r][c].length;
                        }
                    }
                }
        }
        
        return count;
    }

    function getColorCounts() {
        const counts = {};
        
        const processStack = (stack) => {
            for (let layer = 0; layer < stack.length; layer++) {
                const color = stack[layer].color;
                if (color) {
                    counts[color] = (counts[color] || 0) + 1;
                }
            }
        };
        
        switch(trackType) {
            case 'triangle':
                for (let row = 0; row < size; row++) {
                    const colCount = 2 * row + 1;
                    for (let col = 0; col < colCount; col++) {
                        if (triangleCells[row] && triangleCells[row][col]) {
                            processStack(triangleCells[row][col]);
                        }
                    }
                }
                break;
            case 'hexagon':
                for (const key in hexCells) {
                    processStack(hexCells[key]);
                }
                break;
            case 'circle':
                const rings = currentLevel.rings || 4;
                const sectors = currentLevel.sectors || 12;
                processStack(circleCells[0][0]); // 圆心
                for (let ring = 1; ring < rings; ring++) {
                    for (let sector = 0; sector < sectors; sector++) {
                        if (circleCells[ring] && circleCells[ring][sector]) {
                            processStack(circleCells[ring][sector]);
                        }
                    }
                }
                break;
            default:
                for (let r = 0; r < size; r++) {
                    for (let c = 0; c < size; c++) {
                        if (cells[r] && cells[r][c]) {
                            processStack(cells[r][c]);
                        }
                    }
                }
        }
        
        return counts;
    }
    
    function getCurrentLevel() {
        return currentLevel;
    }
    
    function getSize() {
        return size;
    }
    
    function getTrackType() {
        return trackType;
    }
    
    function getBlockType() {
        return blockType;
    }
    
    // ==================== 坐标系示意图（测试关卡用） ====================
    
    function drawCoordinateHelper(ctx, type) {
        const startX = 30;
        const startY = 100;
        const axisLen = 80;
        
        ctx.save();
        
        // 半透明背景框
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.strokeStyle = 'rgba(0, 217, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(startX - 15, startY - 70, 130, 160, 8);
        ctx.fill();
        ctx.stroke();
        
        // 标题
        ctx.fillStyle = '#00D9FF';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('坐标系', startX + 50, startY - 50);
        
        const centerX = startX + 50;
        const centerY = startY + 20;
        
        if (type === 'diamond') {
            // 菱形坐标系：等轴测视角
            // row轴（向右下）
            ctx.strokeStyle = '#FF5252';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX + 40, centerY + 20);
            ctx.stroke();
            drawArrow(ctx, centerX + 40, centerY + 20, Math.PI / 6);
            ctx.fillStyle = '#FF5252';
            ctx.font = '11px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('row+', centerX + 45, centerY + 25);
            
            // col轴（向左下）
            ctx.strokeStyle = '#448AFF';
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX - 40, centerY + 20);
            ctx.stroke();
            drawArrow(ctx, centerX - 40, centerY + 20, Math.PI * 5 / 6);
            ctx.fillStyle = '#448AFF';
            ctx.textAlign = 'right';
            ctx.fillText('col+', centerX - 45, centerY + 25);
            
            // layer轴（向上）
            ctx.strokeStyle = '#69F0AE';
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX, centerY - 45);
            ctx.stroke();
            drawArrow(ctx, centerX, centerY - 45, -Math.PI / 2);
            ctx.fillStyle = '#69F0AE';
            ctx.textAlign = 'center';
            ctx.fillText('layer+', centerX, centerY - 52);
            
            // 原点标记
            ctx.fillStyle = '#FFD740';
            ctx.beginPath();
            ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillText('(0,0)', centerX + 5, centerY - 8);
            
        } else if (type === 'triangle') {
            // 三角形坐标系
            // row轴（向下）
            ctx.strokeStyle = '#FF5252';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(centerX, centerY - 20);
            ctx.lineTo(centerX, centerY + 35);
            ctx.stroke();
            drawArrow(ctx, centerX, centerY + 35, Math.PI / 2);
            ctx.fillStyle = '#FF5252';
            ctx.font = '11px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('row+', centerX + 5, centerY + 45);
            
            // col轴（沿row水平）
            ctx.strokeStyle = '#448AFF';
            ctx.beginPath();
            ctx.moveTo(centerX - 40, centerY + 15);
            ctx.lineTo(centerX + 40, centerY + 15);
            ctx.stroke();
            drawArrow(ctx, centerX + 40, centerY + 15, 0);
            ctx.fillStyle = '#448AFF';
            ctx.textAlign = 'left';
            ctx.fillText('col+', centerX + 42, centerY + 20);
            
            // layer轴（向上）
            ctx.strokeStyle = '#69F0AE';
            ctx.beginPath();
            ctx.moveTo(centerX - 30, centerY);
            ctx.lineTo(centerX - 30, centerY - 40);
            ctx.stroke();
            drawArrow(ctx, centerX - 30, centerY - 40, -Math.PI / 2);
            ctx.fillStyle = '#69F0AE';
            ctx.textAlign = 'center';
            ctx.fillText('layer+', centerX - 30, centerY - 48);
            
            // 说明
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '9px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('row=行数', centerX, centerY + 60);
            ctx.fillText('col∈[0,2*row]', centerX, centerY + 72);
            
        } else if (type === 'hexagon') {
            // 六边形坐标系（轴坐标q,r）
            // q轴（向右）
            ctx.strokeStyle = '#FF5252';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(centerX - 10, centerY);
            ctx.lineTo(centerX + 45, centerY);
            ctx.stroke();
            drawArrow(ctx, centerX + 45, centerY, 0);
            ctx.fillStyle = '#FF5252';
            ctx.font = '11px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('q+', centerX + 48, centerY + 4);
            
            // r轴（向右下60°）
            ctx.strokeStyle = '#448AFF';
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX + 25, centerY + 40);
            ctx.stroke();
            drawArrow(ctx, centerX + 25, centerY + 40, Math.PI / 3);
            ctx.fillStyle = '#448AFF';
            ctx.textAlign = 'left';
            ctx.fillText('r+', centerX + 30, centerY + 45);
            
            // layer轴（向上）
            ctx.strokeStyle = '#69F0AE';
            ctx.beginPath();
            ctx.moveTo(centerX - 25, centerY + 10);
            ctx.lineTo(centerX - 25, centerY - 40);
            ctx.stroke();
            drawArrow(ctx, centerX - 25, centerY - 40, -Math.PI / 2);
            ctx.fillStyle = '#69F0AE';
            ctx.textAlign = 'center';
            ctx.fillText('layer+', centerX - 25, centerY - 48);
            
            // 原点标记
            ctx.fillStyle = '#FFD740';
            ctx.beginPath();
            ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillText('(0,0)', centerX + 5, centerY - 8);
            
        } else if (type === 'circle') {
            // 圆形坐标系（极坐标）
            // 画圆环示意
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 1;
            for (let i = 1; i <= 2; i++) {
                ctx.beginPath();
                ctx.arc(centerX, centerY, i * 18, 0, Math.PI * 2);
                ctx.stroke();
            }
            
            // ring轴（从中心向外）
            ctx.strokeStyle = '#FF5252';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX + 45, centerY);
            ctx.stroke();
            drawArrow(ctx, centerX + 45, centerY, 0);
            ctx.fillStyle = '#FF5252';
            ctx.font = '11px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('ring+', centerX + 48, centerY + 4);
            
            // sector（顺时针角度）
            ctx.strokeStyle = '#448AFF';
            ctx.beginPath();
            ctx.arc(centerX, centerY, 30, -Math.PI/2, 0);
            ctx.stroke();
            drawArrow(ctx, centerX + 30, centerY, Math.PI / 2);
            ctx.fillStyle = '#448AFF';
            ctx.textAlign = 'left';
            ctx.fillText('sector+', centerX + 32, centerY - 20);
            
            // layer轴（向上）
            ctx.strokeStyle = '#69F0AE';
            ctx.beginPath();
            ctx.moveTo(centerX - 35, centerY + 15);
            ctx.lineTo(centerX - 35, centerY - 35);
            ctx.stroke();
            drawArrow(ctx, centerX - 35, centerY - 35, -Math.PI / 2);
            ctx.fillStyle = '#69F0AE';
            ctx.textAlign = 'center';
            ctx.fillText('layer+', centerX - 35, centerY - 43);
            
            // 圆心
            ctx.fillStyle = '#FFD740';
            ctx.beginPath();
            ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 遮挡规则说明
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.font = '9px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('上层遮挡下层', centerX, startY + 75);
        ctx.fillText('前(Y大)遮挡后(Y小)', centerX, startY + 87);
        
        ctx.restore();
    }
    
    // 绘制箭头
    function drawArrow(ctx, x, y, angle) {
        const arrowSize = 6;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-arrowSize, -arrowSize / 2);
        ctx.lineTo(-arrowSize, arrowSize / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    /**
     * 获取当前暴露（可消除）的方块颜色
     * 只统计每个位置最顶层的方块颜色
     */
    function getExposedColors() {
        const colors = {};
        
        // 只获取每个位置顶层方块的颜色
        const processStack = (stack) => {
            if (stack && stack.length > 0) {
                const topBlock = stack[stack.length - 1];
                if (topBlock && topBlock.color) {
                    colors[topBlock.color] = (colors[topBlock.color] || 0) + 1;
                }
            }
        };
        
        switch(trackType) {
            case 'triangle':
                for (let row = 0; row < size; row++) {
                    const colCount = 2 * row + 1;
                    for (let col = 0; col < colCount; col++) {
                        if (triangleCells[row] && triangleCells[row][col]) {
                            processStack(triangleCells[row][col]);
                        }
                    }
                }
                break;
            case 'hexagon':
                for (const key in hexCells) {
                    processStack(hexCells[key]);
                }
                break;
            case 'circle':
                const rings = currentLevel.rings || 4;
                const sectors = currentLevel.sectors || 12;
                for (let ring = 0; ring <= rings; ring++) {
                    if (ring === 0) {
                        if (circleCells[0] && circleCells[0][0]) {
                            processStack(circleCells[0][0]);
                        }
                    } else {
                        for (let sector = 0; sector < sectors; sector++) {
                            if (circleCells[ring] && circleCells[ring][sector]) {
                                processStack(circleCells[ring][sector]);
                            }
                        }
                    }
                }
                break;
            default: // diamond
                for (let row = 0; row < size; row++) {
                    for (let col = 0; col < size; col++) {
                        if (cells[row] && cells[row][col]) {
                            processStack(cells[row][col]);
                        }
                    }
                }
        }
        
        return colors;
    }
    
    return {
        init: init,
        initLevel: initLevel,
        update: update,
        hit: hit,
        isCleared: isCleared,
        getTotalBlocks: getTotalBlocks,
        getColorCounts: getColorCounts,
        getExposedColors: getExposedColors,
        getCurrentLevel: getCurrentLevel,
        getSize: getSize,
        getTrackType: getTrackType,
        getBlockType: getBlockType,
        triangleToScreen: triangleToScreen,
        hexToScreen: hexToScreen,
        circleToScreen: circleToScreen
    };
})();
