/**
 * CookingDash 合作模式等距视角渲染器
 * 45度等距投影，Q版角色，3D盒子工作台，丰富视觉效果
 */

var RendererCoopIso = (function() {
    var self = {};
    var canvas = null;
    var ctx = null;

    // 动画状态
    var animState = {
        time: 0,
        walkPhases: {},     // 角色行走相位
        breathPhases: {},   // 角色呼吸相位
        pressEffects: {},   // 工作台按压效果
        heatGlows: {}       // 烤架热力光晕
    };

    // ==================== 初始化 ====================
    
    self.init = function(c) {
        canvas = c;
        ctx = canvas.getContext('2d');
        
        // 从配置初始化2.5D视角参数
        var isoConfig = CONFIG.ModeCoop.isometric;
        Isometric.init({
            tileWidth: isoConfig.tileWidth,
            tileHeight: isoConfig.tileHeight,
            originX: isoConfig.originX,
            originY: isoConfig.originY,
            heightScale: isoConfig.heightScale
        });
        
        // 初始化粒子系统
        ParticlesCoop.init();
        
        // 初始化后期处理系统
        if (typeof PostProcess !== 'undefined') {
            PostProcess.init(canvas.width, canvas.height);
        }
    };

    // ==================== 辅助函数 ====================
    
    /**
     * 智能绘制物品（某些物品使用自定义绘制）
     */
    self.drawItemSmart = function(itemId, x, y, radius, color, label, isGlowing) {
        // 生土豆条使用自定义绘制
        if (itemId === 'PotatoStrips') {
            Isometric.drawPotatoStrips(ctx, x, y, radius, isGlowing);
        } else {
            Isometric.drawItem(ctx, x, y, radius, color, label, isGlowing);
        }
    };

    // ==================== 主渲染 ====================
    
    // 全局Y偏移量（整体下移）
    var globalOffsetY = 30;
    
    self.render = function() {
        animState.time = Date.now() / 1000;
        
        self.clear();
        
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var halfHeight = screenHeight * CONFIG.Screen.splitRatio;
        
        // 教程模式：只渲染我方区域（全屏）
        if (GameCoop.isTutorialMode) {
            self.renderTutorialMode(screenWidth, screenHeight);
            return;
        }
        
        // 应用全局下移偏移
        ctx.save();
        ctx.translate(0, globalOffsetY);
        
        // 渲染敌方区域（上半屏）- 添加裁剪区域防止溢出
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, screenWidth, halfHeight);
        ctx.clip();
        self.renderTeamArea(GameCoop.enemyTeam, 0, halfHeight, true);
        ctx.restore();
        
        // 渲染分割线（装饰性）
        self.renderDivider(halfHeight);
        
        // 渲染我方区域（下半屏）- 添加裁剪区域防止溢出
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, halfHeight, screenWidth, halfHeight - globalOffsetY);  // 裁剪区域减少偏移量
        ctx.clip();
        ctx.translate(0, halfHeight);
        self.renderTeamArea(GameCoop.playerTeam, halfHeight, halfHeight, false);
        ctx.restore();
        
        // 渲染全局UI
        self.renderGlobalUI(halfHeight);
        
        // 渲染飞行物品（全屏）
        self.renderFlyingItems(halfHeight);
        
        // 渲染飞行金币（全屏）
        self.renderFlyingCoins(halfHeight);
        
        // 渲染拾取动画（物品飞向手部）
        self.renderPickupAnimations(halfHeight);
        
        // 渲染任务标签（仅下半屏）
        self.renderTaskMarkers(halfHeight);
        
        // 调试：渲染点击位置
        if (window.debugRender && GameCoop.debugClickPos) {
            var clickInfo = GameCoop.debugClickPos;
            var age = Date.now() - clickInfo.time;
            
            // 2秒内显示
            if (age < 2000) {
                ctx.save();
                ctx.translate(0, halfHeight);  // 转到下半屏
                
                // 绘制实际点击位置（红色X）
                ctx.strokeStyle = 'red';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(clickInfo.screenX - 10, clickInfo.screenY - 10);
                ctx.lineTo(clickInfo.screenX + 10, clickInfo.screenY + 10);
                ctx.moveTo(clickInfo.screenX + 10, clickInfo.screenY - 10);
                ctx.lineTo(clickInfo.screenX - 10, clickInfo.screenY + 10);
                ctx.stroke();
                
                // 绘制计算出的网格中心位置（绿色圆）
                var gridCenter = Isometric.gridToScreen(clickInfo.gridCol, clickInfo.gridRow);
                ctx.strokeStyle = 'lime';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(gridCenter.x, gridCenter.y, 15, 0, Math.PI * 2);
                ctx.stroke();
                
                // 显示坐标信息
                ctx.fillStyle = 'yellow';
                ctx.font = 'bold 12px Arial';
                ctx.textAlign = 'left';
                ctx.fillText('点击: (' + Math.round(clickInfo.screenX) + ', ' + Math.round(clickInfo.screenY) + ')', 10, 20);
                ctx.fillText('网格: (' + clickInfo.gridCol + ', ' + clickInfo.gridRow + ')', 10, 35);
                ctx.fillText('网格中心: (' + Math.round(gridCenter.x) + ', ' + Math.round(gridCenter.y) + ')', 10, 50);
                
                ctx.restore();
            }
        }
        
        // 更新和渲染粒子
        ParticlesCoop.update(1/60);
        ctx.save();
        ctx.translate(0, halfHeight);
        ParticlesCoop.render(ctx);
        ctx.restore();
        
        ctx.restore();  // 恢复全局偏移
        
        // 开发者坐标显示（按D键开启/关闭）- 不受偏移影响
        if (window.devCoordMode) {
            self.renderDevCoordinates(halfHeight);
        }
        
        // ===== 应用后期处理效果 =====
        if (typeof PostProcess !== 'undefined') {
            PostProcess.apply(ctx, screenWidth, screenHeight);
        }
        
        // 添加环境光效果（梦幻光斑）
        self.renderAmbientLights(screenWidth, screenHeight);
    };
    
    /**
     * 教程模式渲染（下半屏显示游戏区域，上半屏显示教程提示或敌方区域）
     */
    self.renderTutorialMode = function(screenWidth, screenHeight) {
        var halfHeight = screenHeight * CONFIG.Screen.splitRatio;
        
        // 获取教程状态
        var tutorialState = (typeof Tutorial !== 'undefined') ? Tutorial.getState() : null;
        var showEnemyArea = tutorialState && tutorialState.showEnemyArea;
        
        if (showEnemyArea && GameCoop.enemyTeam && GameCoop.enemyTeam.playerA) {
            // 阶段6：上半屏显示敌方区域
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, screenWidth, halfHeight);
            ctx.clip();
            self.renderTeamArea(GameCoop.enemyTeam, 0, halfHeight, true);
            ctx.restore();
        } else {
            // 其他阶段：渲染上半屏背景（教程提示区域）
            self.renderTutorialUpperArea(screenWidth, halfHeight);
        }
        
        // 渲染分隔线
        self.renderDivider(halfHeight);
        
        // 渲染下半屏（游戏区域，与正常模式相同）
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, halfHeight, screenWidth, halfHeight);
        ctx.clip();
        ctx.translate(0, halfHeight);
        self.renderTeamArea(GameCoop.playerTeam, halfHeight, halfHeight, false);
        ctx.restore();
        
        // 渲染飞行物品（下半屏）
        self.renderFlyingItems(halfHeight);
        
        // 渲染飞行金币（下半屏）
        self.renderFlyingCoins(halfHeight);
        
        // 渲染拾取动画（物品飞向手部）
        self.renderPickupAnimations(halfHeight);
        
        // 更新和渲染粒子（下半屏）
        ParticlesCoop.update(1/60);
        ctx.save();
        ctx.translate(0, halfHeight);
        ParticlesCoop.render(ctx);
        ctx.restore();
        
        // 添加环境光效果
        self.renderAmbientLights(screenWidth, screenHeight);
    };
    
    /**
     * 渲染教程上半屏区域（放大的提示信息）
     */
    self.renderTutorialUpperArea = function(width, height) {
        var colors = CONFIG.UI.colors;
        
        // 渐变背景
        var gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, colors.background);
        gradient.addColorStop(0.5, colors.backgroundMid);
        gradient.addColorStop(1, colors.backgroundLight);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        
        // 装饰性光晕
        ctx.globalAlpha = 0.15;
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, 150, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    };
    
    
    /**
     * 渲染环境光效果（增强3D氛围感）
     */
    self.renderAmbientLights = function(width, height) {
        var time = animState.time;
        
        // 顶部暖光晕
        ctx.save();
        var topGlow = ctx.createRadialGradient(width / 2, 0, 0, width / 2, 0, height * 0.4);
        topGlow.addColorStop(0, 'rgba(255, 240, 200, 0.08)');
        topGlow.addColorStop(0.5, 'rgba(255, 230, 180, 0.03)');
        topGlow.addColorStop(1, 'rgba(255, 220, 150, 0)');
        ctx.fillStyle = topGlow;
        ctx.fillRect(0, 0, width, height * 0.5);
        ctx.restore();
        
        // 动态闪烁星星
        ctx.save();
        var starPositions = [
            { x: 120, y: 80 }, { x: 600, y: 60 }, { x: 350, y: 40 },
            { x: 180, y: 720 }, { x: 540, y: 700 }, { x: 400, y: 680 }
        ];
        
        for (var i = 0; i < starPositions.length; i++) {
            var star = starPositions[i];
            var flicker = Math.sin(time * 3 + i * 1.5) * 0.5 + 0.5;
            var size = 3 + Math.sin(time * 2 + i) * 1.5;
            
            if (typeof PostProcess !== 'undefined') {
                PostProcess.drawSparkle(ctx, star.x, star.y, size, flicker * 0.4);
            } else {
                // 简单星星效果（后备）
                ctx.globalAlpha = flicker * 0.3;
                ctx.fillStyle = '#FFF';
                ctx.beginPath();
                ctx.arc(star.x, star.y, size, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    };

    self.clear = function() {
        var colors = CONFIG.UI.colors;
        
        // 渐变背景（橙红色系暖色调厨房主题）
        var gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.Screen.height);
        gradient.addColorStop(0, colors.background);       // 深可可棕（顶部）
        gradient.addColorStop(0.25, '#3E2315');            // 深棕色
        gradient.addColorStop(0.5, colors.backgroundMid);  // 深咖啡
        gradient.addColorStop(0.75, colors.backgroundLight); // 焦糖棕
        gradient.addColorStop(1, '#5D3420');               // 红木色（底部）
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    self.renderDivider = function(y) {
        var colors = CONFIG.UI.colors;
        
        // 装饰性分割线（橙红色系）
        ctx.save();
        
        // 渐变分割带
        var gradient = ctx.createLinearGradient(0, y - 12, 0, y + 12);
        gradient.addColorStop(0, 'rgba(231, 76, 60, 0)');      // 番茄红淡出
        gradient.addColorStop(0.3, 'rgba(243, 156, 18, 0.6)'); // 香橙黄
        gradient.addColorStop(0.5, 'rgba(255, 215, 0, 0.9)');  // 金色中心
        gradient.addColorStop(0.7, 'rgba(243, 156, 18, 0.6)'); // 香橙黄
        gradient.addColorStop(1, 'rgba(231, 76, 60, 0)');      // 番茄红淡出
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, y - 4, CONFIG.Screen.width, 8);
        
        // 装饰点（金色）
        ctx.fillStyle = colors.accent;
        for (var i = 0; i < 5; i++) {
            var x = CONFIG.Screen.width / 6 * (i + 1);
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    };

    // ==================== 队伍区域渲染 ====================
    
    self.renderTeamArea = function(team, offsetY, areaHeight, isEnemy) {
        // 渲染地板
        self.renderFloor(isEnemy);
        
        // 渲染立体平台底座（替代原来的墙壁）
        self.renderPlatformBase(isEnemy);
        
        // 收集所有需要渲染的实体并按深度排序
        var entities = self.collectEntities(team, isEnemy);
        entities.sort(function(a, b) { return a.depth - b.depth; });
        
        // 按深度顺序渲染
        for (var i = 0; i < entities.length; i++) {
            self.renderEntity(entities[i], team, isEnemy);
        }
        
        // 渲染共享订单区域
        self.renderSharedOrderSlot(isEnemy);
        
        // 渲染队伍信息
        self.renderTeamInfo(team, areaHeight, isEnemy);
        
        // 渲染道具按钮（仅玩家方）
        if (!isEnemy) {
            self.renderPowerupButtons(team, areaHeight);
        }
    };

    // ==================== 地板渲染（增强纹理） ====================
    
    self.renderFloor = function(isEnemy) {
        var config = CONFIG.ModeCoop;
        var colors = config.zoneColors;
        var time = animState.time;
        
        for (var row = 1; row <= config.map.gridSize.rows; row++) {
            for (var col = 1; col <= config.map.gridSize.cols; col++) {
                var tileColor = self.getTileColor(col, row, colors);
                var pattern = 'tile';
                
                // 根据区域类型绘制增强版地砖
                self.renderEnhancedTile(ctx, col, row, tileColor, pattern, isEnemy);
                
                // 调试：绘制网格坐标（仅玩家方，开启调试模式时）
                if (!isEnemy && window.debugRender) {
                    var pos = Isometric.gridToScreen(col, row);
                    ctx.fillStyle = 'rgba(255,255,255,0.5)';
                    ctx.font = '9px Arial';
                    ctx.textAlign = 'center';
                    ctx.fillText(col + ',' + row, pos.x, pos.y);
                }
            }
        }
        
        // 地板整体光效层
        self.renderFloorLighting(isEnemy);
    };
    
    /**
     * 渲染增强版地砖（带纹理和光效）
     */
    self.renderEnhancedTile = function(ctx, col, row, baseColor, pattern, isEnemy) {
        var pos = Isometric.gridToScreen(col, row);
        var cfg = Isometric.config;
        var hw = cfg.tileWidth / 2;
        var hh = cfg.tileHeight / 2;
        var time = animState.time;
        
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        // 底层阴影（增加深度感）
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.beginPath();
        ctx.moveTo(-hw + 3, -hh + 3);
        ctx.lineTo(hw + 3, -hh + 3);
        ctx.lineTo(hw + 3, hh + 3);
        ctx.lineTo(-hw + 3, hh + 3);
        ctx.closePath();
        ctx.fill();
        
        // 主体地砖（多层渐变）
        var tileGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
        tileGrad.addColorStop(0, Isometric.lightenColor(baseColor, 0.15));
        tileGrad.addColorStop(0.3, baseColor);
        tileGrad.addColorStop(0.7, baseColor);
        tileGrad.addColorStop(1, Isometric.darkenColor(baseColor, 0.12));
        
        ctx.fillStyle = tileGrad;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw, -hh);
        ctx.lineTo(hw, hh);
        ctx.lineTo(-hw, hh);
        ctx.closePath();
        ctx.fill();
        
        // 瓷砖纹理线
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        
        // 横向纹理
        for (var i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(-hw + 5, i * hh * 0.5);
            ctx.lineTo(hw - 5, i * hh * 0.5);
            ctx.stroke();
        }
        
        // 边缘高光（顶部和左侧）
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-hw, hh);
        ctx.lineTo(-hw, -hh);
        ctx.lineTo(hw, -hh);
        ctx.stroke();
        
        // 边缘阴影（底部和右侧）
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.beginPath();
        ctx.moveTo(hw, -hh);
        ctx.lineTo(hw, hh);
        ctx.lineTo(-hw, hh);
        ctx.stroke();
        
        // 可行走区域添加微光效果
        if (GameCoop.isWalkable(col, row)) {
            var pulse = Math.sin(time * 2 + col + row) * 0.03 + 0.05;
            ctx.fillStyle = 'rgba(255, 255, 255, ' + pulse + ')';
            ctx.fillRect(-hw + 2, -hh + 2, hw * 2 - 4, hh * 2 - 4);
        }
        
        // 特殊区域光效
        if (row === 1) {
            // 顾客区域添加柔和光晕
            var areaGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, hw);
            areaGlow.addColorStop(0, 'rgba(255, 255, 200, 0.1)');
            areaGlow.addColorStop(1, 'rgba(255, 255, 200, 0)');
            ctx.fillStyle = areaGlow;
            ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
        }
        
        ctx.restore();
    };
    
    /**
     * 渲染地板整体光效
     */
    self.renderFloorLighting = function(isEnemy) {
        var config = CONFIG.ModeCoop;
        var time = animState.time;
        
        // 中央走廊光带效果
        ctx.save();
        
        var centerX = Isometric.config.originX;
        var lightGrad = ctx.createLinearGradient(centerX - 150, 0, centerX + 150, 0);
        lightGrad.addColorStop(0, 'rgba(255, 250, 220, 0)');
        lightGrad.addColorStop(0.3, 'rgba(255, 250, 220, 0.06)');
        lightGrad.addColorStop(0.5, 'rgba(255, 250, 220, 0.1)');
        lightGrad.addColorStop(0.7, 'rgba(255, 250, 220, 0.06)');
        lightGrad.addColorStop(1, 'rgba(255, 250, 220, 0)');
        
        ctx.fillStyle = lightGrad;
        ctx.fillRect(centerX - 200, 0, 400, 400);
        
        ctx.restore();
    };

    self.getTileColor = function(col, row, colors) {
        // 第一行：顾客区域
        if (row === 1) {
            if (col <= 3) return colors.A;           // A区（绿色）
            if (col === 4) return colors.shared;     // 共享订单（黑色）
            return colors.B;                          // B区（蓝色）
        }
        
        // 可行走区域
        if (GameCoop.isWalkable(col, row)) return colors.walkable;
        
        // 预制菜区
        if ((col === 3 && row === 3) || (col === 5 && row === 3)) return colors.prep;
        
        // 垃圾桶
        if (col === 4 && row === 3) return colors.trash;
        
        // 功能区
        return colors.function;
    };

    self.renderFloorReflection = function() {
        // 地板反光效果
        ctx.save();
        ctx.globalAlpha = 0.05;
        
        var gradient = ctx.createLinearGradient(100, 0, CONFIG.Screen.width - 100, 400);
        gradient.addColorStop(0, 'rgba(255,255,255,0)');
        gradient.addColorStop(0.5, 'rgba(255,255,255,1)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CONFIG.Screen.width, 500);
        
        ctx.restore();
    };

    // ==================== 立体平台底座 ====================
    
    /**
     * 渲染立体平台底座（整个地板区域是一个凸起的平台）
     * 在地板外围显示厚度/侧面
     */
    self.renderPlatformBase = function(isEnemy) {
        var config = CONFIG.ModeCoop.map;
        var cfg = Isometric.config;
        var platformHeight = 45;  // 平台厚度（40-50像素）
        
        // 计算平台的四个角点（网格坐标）
        var left = 0.5;
        var right = config.gridSize.cols + 0.5;
        var top = 0.5;
        var bottom = config.gridSize.rows + 0.5;
        
        // 转换为屏幕坐标
        var topLeft = Isometric.gridToScreen(left, top);
        var topRight = Isometric.gridToScreen(right, top);
        var bottomLeft = Isometric.gridToScreen(left, bottom);
        var bottomRight = Isometric.gridToScreen(right, bottom);
        
        // 获取地板基础颜色（用于侧面）
        var baseColor = '#D4A056';  // 温暖的木质/土地色
        var darkColor = Isometric.darkenColor(baseColor, 0.3);
        var darkerColor = Isometric.darkenColor(baseColor, 0.45);
        
        ctx.save();
        
        // ===== 绘制平台底部阴影 =====
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.moveTo(bottomLeft.x + 8, bottomLeft.y + platformHeight + 10);
        ctx.lineTo(bottomRight.x + 8, bottomRight.y + platformHeight + 10);
        ctx.lineTo(topRight.x + 8, topRight.y + platformHeight + 10);
        ctx.lineTo(topLeft.x + 8, topLeft.y + platformHeight + 10);
        ctx.closePath();
        ctx.fill();
        
        // ===== 绘制平台正面（底部边缘） =====
        var frontGrad = ctx.createLinearGradient(0, bottomLeft.y, 0, bottomLeft.y + platformHeight);
        frontGrad.addColorStop(0, baseColor);
        frontGrad.addColorStop(0.3, darkColor);
        frontGrad.addColorStop(1, darkerColor);
        
        ctx.fillStyle = frontGrad;
        ctx.beginPath();
        ctx.moveTo(bottomLeft.x, bottomLeft.y);
        ctx.lineTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(bottomRight.x, bottomRight.y + platformHeight);
        ctx.lineTo(bottomLeft.x, bottomLeft.y + platformHeight);
        ctx.closePath();
        ctx.fill();
        
        // 正面高光线
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bottomLeft.x, bottomLeft.y + 2);
        ctx.lineTo(bottomRight.x, bottomRight.y + 2);
        ctx.stroke();
        
        // 正面阴影线
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.moveTo(bottomLeft.x, bottomLeft.y + platformHeight - 2);
        ctx.lineTo(bottomRight.x, bottomRight.y + platformHeight - 2);
        ctx.stroke();
        
        // ===== 绘制平台右侧面 =====
        var rightGrad = ctx.createLinearGradient(bottomRight.x, 0, topRight.x + 30, 0);
        rightGrad.addColorStop(0, darkColor);
        rightGrad.addColorStop(1, darkerColor);
        
        ctx.fillStyle = rightGrad;
        ctx.beginPath();
        ctx.moveTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(topRight.x, topRight.y);
        ctx.lineTo(topRight.x, topRight.y + platformHeight);
        ctx.lineTo(bottomRight.x, bottomRight.y + platformHeight);
        ctx.closePath();
        ctx.fill();
        
        // 右侧高光线
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bottomRight.x + 2, bottomRight.y);
        ctx.lineTo(topRight.x + 2, topRight.y);
        ctx.stroke();
        
        // ===== 绘制平台边缘描边 =====
        ctx.strokeStyle = Isometric.darkenColor(baseColor, 0.5);
        ctx.lineWidth = 2;
        
        // 正面边缘
        ctx.beginPath();
        ctx.moveTo(bottomLeft.x, bottomLeft.y);
        ctx.lineTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(bottomRight.x, bottomRight.y + platformHeight);
        ctx.lineTo(bottomLeft.x, bottomLeft.y + platformHeight);
        ctx.closePath();
        ctx.stroke();
        
        // 右侧边缘
        ctx.beginPath();
        ctx.moveTo(bottomRight.x, bottomRight.y);
        ctx.lineTo(topRight.x, topRight.y);
        ctx.lineTo(topRight.x, topRight.y + platformHeight);
        ctx.lineTo(bottomRight.x, bottomRight.y + platformHeight);
        ctx.closePath();
        ctx.stroke();
        
        ctx.restore();
    };

    // ==================== 实体收集与渲染 ====================
    
    self.collectEntities = function(team, isEnemy) {
        var entities = [];
        var mapCfg = CONFIG.ModeCoop.map;
        
        // 添加设施
        for (var i = 0; i < team.stations.length; i++) {
            var station = team.stations[i];
            entities.push({
                type: 'station',
                data: station,
                col: station.col,
                row: station.row,
                depth: station.row  // 使用行号作为深度（行号越大越靠前）
            });
        }
        
        // 添加玩家A（使用浮点行号计算深度，确保平滑排序）
        var rowA = (team.playerA.y - mapCfg.offsetY) / mapCfg.cellSize + 0.5;
        entities.push({
            type: 'player',
            data: team.playerA,
            zone: 'A',
            depth: rowA + 0.1  // 玩家略微靠前（在同行设施之上）
        });
        
        // 添加玩家B
        var rowB = (team.playerB.y - mapCfg.offsetY) / mapCfg.cellSize + 0.5;
        entities.push({
            type: 'player',
            data: team.playerB,
            zone: 'B',
            depth: rowB + 0.1
        });
        
        return entities;
    };

    self.renderEntity = function(entity, team, isEnemy) {
        switch (entity.type) {
            case 'station':
                self.renderStation(entity.data, team, isEnemy);
                break;
            case 'player':
                self.renderPlayer(entity.data, entity.zone, isEnemy);
                break;
        }
    };

    // ==================== 设施渲染 ====================
    
    self.renderStation = function(station, team, isEnemy) {
        var pos = Isometric.gridToScreen(station.col, station.row);
        
        // 调试：为每个设施绘制坐标标签（仅玩家方）
        if (!isEnemy && window.debugRender) {
            ctx.fillStyle = 'white';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('(' + station.col + ',' + station.row + ')', pos.x, pos.y + 50);
        }
        
        switch (station.type) {
            case 'table':
                self.renderTable(station, pos, team, isEnemy);
                break;
            case 'grill':
                self.renderGrill(station, pos, isEnemy);
                break;
            case 'choppingBoard':
                self.renderChoppingBoard(station, pos, isEnemy);
                break;
            case 'source':
                self.renderSource(station, pos);
                break;
            case 'trash':
                self.renderTrash(station, pos);
                break;
            case 'prepArea':
                self.renderPrepArea(station, pos);
                break;
            case 'coffeeMachine':
                self.renderCoffeeMachine(station, pos);
                break;
        }
    };

    // ==================== 餐桌（窗口式） ====================
    
    self.renderTable = function(station, pos, team, isEnemy) {
        var player = station.zone === 'A' ? team.playerA : team.playerB;
        var showOrder = !player.isBlinded;
        
        // 使用等距窗口式顾客区
        var customerInfo = null;
        if (station.state === 'ordering' && station.order) {
            customerInfo = {
                patienceRatio: station.patienceTimer / CONFIG.Customer.patienceTime,
                orderItem: station.order.requiredItem
            };
        }
        
        // 渲染柜台（订单需求和耐心条现在直接显示在桌面上）
        Isometric.drawServiceWindow(ctx, station.col, station.row, 1, station.state, 
            showOrder ? customerInfo : null);
        
        // 金币状态特殊处理 - 添加点击提示
        if (station.state === 'money' && !isEnemy) {
            self.renderMoneyClickHint(pos, station.moneyAmount);
        }
        
        // 遮蔽状态显示问号
        if (station.state === 'ordering' && !showOrder) {
            ctx.save();
            ctx.font = 'bold 32px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#9C27B0';
            ctx.fillText('?', pos.x, pos.y - 30);
            ctx.restore();
        }
        
        // 区域标识（小一点，不遮挡主要内容）（颜色已对调：A蓝色，B绿色）
        ctx.fillStyle = station.zone === 'A' ? 'rgba(33,150,243,0.7)' : 'rgba(76,175,80,0.7)';
        ctx.font = 'bold 10px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText(station.zone + (station.tableIndex + 1), pos.x + 30, pos.y + 35);
    };
    
    // 金币点击提示
    self.renderMoneyClickHint = function(pos, amount) {
        var flash = Math.abs(Math.sin(animState.time * 4));
        
        ctx.save();
        ctx.globalAlpha = 0.8 + flash * 0.2;
        
        // 金额显示
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 14px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('+$' + amount, pos.x, pos.y + 15);
        
        // 点击提示（闪烁）
        ctx.globalAlpha = flash * 0.8;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '10px Microsoft YaHei';
        ctx.fillText('点击收取', pos.x, pos.y + 28);
        
        ctx.restore();
    };

    self.renderTableMoney = function(pos, amount, isEnemy) {
        // 闪烁的金币
        var flash = Math.sin(animState.time * 5) * 0.3 + 0.7;
        
        ctx.save();
        ctx.globalAlpha = flash;
        
        Isometric.drawItem(ctx, pos.x, pos.y - 30, 20, '#FFD700', '$' + amount, true);
        
        // 提示文字
        if (!isEnemy) {
            ctx.globalAlpha = Math.abs(Math.sin(animState.time * 3));
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 12px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText('点击收取', pos.x, pos.y + 5);
        }
        
        ctx.restore();
    };

    self.renderPatienceBar = function(pos, station) {
        var progress = station.patienceTimer / CONFIG.Customer.patienceTime;
        var barWidth = 60;
        var barHeight = 8;
        var barX = pos.x - barWidth / 2;
        var barY = pos.y + 25;
        
        // 背景
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        self.drawRoundRect(ctx, barX - 2, barY - 2, barWidth + 4, barHeight + 4, 4);
        ctx.fill();
        
        // 进度条
        var color = station.getPatienceColor();
        ctx.fillStyle = color;
        self.drawRoundRect(ctx, barX, barY, barWidth * progress, barHeight, 3);
        ctx.fill();
        
        // 低耐心警告闪烁
        if (progress < 0.3) {
            ctx.globalAlpha = Math.abs(Math.sin(animState.time * 8));
            ctx.strokeStyle = '#FF0000';
            ctx.lineWidth = 2;
            self.drawRoundRect(ctx, barX - 1, barY - 1, barWidth + 2, barHeight + 2, 4);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    };

    // ==================== 烤架 ====================
    
    self.renderGrill = function(station, pos, isEnemy) {
        var grillId = 'grill_' + station.col + '_' + station.row;
        
        // 按压效果
        var pressOffset = animState.pressEffects[grillId] || 0;
        
        // === 炭火底座 (方案B) ===
        // 深灰色底座
        Isometric.drawBox(ctx, station.col, station.row, 0.85, 0.85, 20 - pressOffset, 
            '#3D3D3D', '#2D2D2D', '#1D1D1D');
        
        // 炭火发光效果
        ctx.save();
        var glowPulse = Math.sin(animState.time * 2) * 0.15 + 0.85;
        ctx.translate(pos.x, pos.y - 15 + pressOffset);
        
        // 炭火红色发光
        var coalGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 35);
        coalGradient.addColorStop(0, 'rgba(255, 100, 30, ' + (0.9 * glowPulse) + ')');
        coalGradient.addColorStop(0.5, 'rgba(255, 50, 0, ' + (0.6 * glowPulse) + ')');
        coalGradient.addColorStop(1, 'rgba(200, 30, 0, 0)');
        ctx.fillStyle = coalGradient;
        ctx.beginPath();
        ctx.ellipse(0, 5, 32, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 炭块效果
        ctx.fillStyle = '#1a1a1a';
        for (var c = 0; c < 5; c++) {
            var cx = (c - 2) * 12;
            var cy = Math.sin(c * 1.5) * 5;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 6, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            // 炭块上的红点
            ctx.fillStyle = 'rgba(255, 80, 0, ' + (0.7 + Math.sin(animState.time * 3 + c) * 0.3) + ')';
            ctx.beginPath();
            ctx.ellipse(cx, cy - 1, 3, 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1a1a1a';
        }
        ctx.restore();
        
        // === 金属烤网 (方案C) ===
        ctx.save();
        ctx.translate(pos.x, pos.y - 28 + pressOffset);
        
        // 烤网框架
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-32, -12);
        ctx.lineTo(32, -12);
        ctx.lineTo(32, 12);
        ctx.lineTo(-32, 12);
        ctx.closePath();
        ctx.stroke();
        
        // 烤网条纹 - 横向
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 2;
        for (var i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(-30, i * 8);
            ctx.lineTo(30, i * 8);
            ctx.stroke();
        }
        // 烤网条纹 - 纵向
        for (var j = -3; j <= 3; j++) {
            ctx.beginPath();
            ctx.moveTo(j * 9, -10);
            ctx.lineTo(j * 9, 10);
            ctx.stroke();
        }
        
        // 高光效果
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-30, -8);
        ctx.lineTo(30, -8);
        ctx.stroke();
        
        ctx.restore();
        
        // === 火焰效果 (方案A) ===
        self.renderGrillFlames(pos.x, pos.y - 25 + pressOffset);
        
        // 双槽位渲染
        if (station.isDualSlot) {
            self.renderDualSlotGrill(station, pos, pressOffset);
        } else {
            // 单槽位渲染（原逻辑）
            // 热力光晕
            if (station.state === 'processing' || station.state === 'ready') {
                self.renderHeatGlow(pos.x, pos.y);
                if (Math.random() < 0.1) {
                    ParticlesCoop.addGrillSmoke(pos.x, pos.y - 40, 0.5);
                }
            }
            
            // 物品
            if (station.state !== 'empty') {
                var itemId;
                if (station.state === 'processing') {
                    itemId = station.currentItem;
                } else if (station.state === 'ready') {
                    itemId = station.currentRecipe ? station.currentRecipe.outputItem : station.currentItem;
                } else {
                    itemId = station.currentRecipe ? station.currentRecipe.burntItem : station.currentItem;
                }
                
                var itemConfig = CONFIG.Items[itemId];
                var glowing = station.state === 'ready';
                
                // 使用智能绘制（PotatoStrips 使用自定义绘制）
                self.drawItemSmart(itemId, pos.x, pos.y - 45, 18, itemConfig.bgColor, 
                    itemConfig.emoji || itemConfig.label, glowing);
                
                if (station.state === 'ready' && Math.random() < 0.05) {
                    ParticlesCoop.addGrillSmoke(pos.x, pos.y - 50, 0.3);
                }
                
                if (station.state === 'burnt') {
                    ParticlesCoop.addFireEffect(pos.x, pos.y - 50);
                }
            }
            
            // 进度条
            if (station.state === 'processing') {
                self.renderProcessBar(pos, station.getProgress(), '#4CAF50', 
                    Math.ceil(station.processTime * (1 - station.getProgress())) + 's');
            } else if (station.state === 'ready') {
                var burnProgress = station.getBurnProgress();
                var burnRemaining = Math.ceil(station.burnDelay * (1 - burnProgress));
                var barColor = burnRemaining <= 2 ? '#FF0000' : '#FFA726';
                self.renderProcessBar(pos, 1 - burnProgress, barColor, burnRemaining + 's', burnRemaining <= 2);
            }
        }
        
        // 不再显示文字标签，视觉已足够识别
    };
    
    /**
     * 渲染烤架火焰效果（卡通风格）
     */
    self.renderGrillFlames = function(x, y) {
        ctx.save();
        ctx.translate(x, y);
        
        // 多个小火苗
        var flamePositions = [-20, -8, 5, 18];
        for (var i = 0; i < flamePositions.length; i++) {
            var fx = flamePositions[i];
            var flamePhase = animState.time * 4 + i * 1.5;
            var flameHeight = 12 + Math.sin(flamePhase) * 4;
            var flameWidth = 6 + Math.sin(flamePhase * 0.7) * 2;
            
            // 外焰（橙色）
            ctx.fillStyle = '#FF6B35';
            ctx.beginPath();
            ctx.moveTo(fx - flameWidth, 0);
            ctx.quadraticCurveTo(fx - flameWidth * 0.5, -flameHeight * 0.6, fx, -flameHeight);
            ctx.quadraticCurveTo(fx + flameWidth * 0.5, -flameHeight * 0.6, fx + flameWidth, 0);
            ctx.closePath();
            ctx.fill();
            
            // 内焰（黄色）
            ctx.fillStyle = '#FFD93D';
            ctx.beginPath();
            ctx.moveTo(fx - flameWidth * 0.5, 0);
            ctx.quadraticCurveTo(fx - flameWidth * 0.3, -flameHeight * 0.4, fx, -flameHeight * 0.7);
            ctx.quadraticCurveTo(fx + flameWidth * 0.3, -flameHeight * 0.4, fx + flameWidth * 0.5, 0);
            ctx.closePath();
            ctx.fill();
        }
        
        ctx.restore();
    };
    
    /**
     * 渲染双槽位烤架内容
     */
    self.renderDualSlotGrill = function(station, pos, pressOffset) {
        var slotOffsets = [-18, 18];  // 左右两个槽位的X偏移
        
        for (var i = 0; i < station.slots.length; i++) {
            var slot = station.slots[i];
            var slotX = pos.x + slotOffsets[i];
            var slotY = pos.y;
            
            // 热力光晕（有内容时显示）
            if (slot.state === 'processing' || slot.state === 'ready') {
                self.renderHeatGlow(slotX, slotY);
                if (Math.random() < 0.05) {
                    ParticlesCoop.addGrillSmoke(slotX, slotY - 40, 0.3);
                }
            }
            
            // 物品
            if (slot.state !== 'empty') {
                var itemId;
                if (slot.state === 'processing') {
                    itemId = slot.item;
                } else if (slot.state === 'ready') {
                    itemId = slot.recipe ? slot.recipe.outputItem : slot.item;
                } else {
                    itemId = slot.recipe ? slot.recipe.burntItem : slot.item;
                }
                
                var itemConfig = CONFIG.Items[itemId];
                if (itemConfig) {
                    var glowing = slot.state === 'ready';
                    // 使用智能绘制（PotatoStrips 使用自定义绘制）
                    self.drawItemSmart(itemId, slotX, slotY - 45, 14, itemConfig.bgColor, 
                        itemConfig.emoji || itemConfig.label, glowing);
                    
                    if (slot.state === 'ready' && Math.random() < 0.03) {
                        ParticlesCoop.addGrillSmoke(slotX, slotY - 50, 0.2);
                    }
                    
                    if (slot.state === 'burnt') {
                        ParticlesCoop.addFireEffect(slotX, slotY - 50);
                    }
                }
            }
            
            // 进度条（小型，位于物品下方）
            if (slot.state === 'processing') {
                var progress = station.getSlotProgress(i);
                var remaining = Math.ceil(slot.processTime * (1 - progress));
                self.renderMiniProcessBar(slotX, slotY - 25, progress, '#4CAF50', remaining + 's');
            } else if (slot.state === 'ready') {
                var burnProgress = station.getSlotBurnProgress(i);
                var burnRemaining = Math.ceil(slot.burnDelay * (1 - burnProgress));
                var barColor = burnRemaining <= 2 ? '#FF0000' : '#FFA726';
                self.renderMiniProcessBar(slotX, slotY - 25, 1 - burnProgress, barColor, burnRemaining + 's', burnRemaining <= 2);
            }
        }
    };

    self.renderHeatGlow = function(x, y) {
        var pulse = Math.sin(animState.time * 3) * 0.2 + 0.8;
        
        ctx.save();
        ctx.globalAlpha = 0.4 * pulse;
        
        var gradient = ctx.createRadialGradient(x, y - 20, 0, x, y - 20, 50);
        gradient.addColorStop(0, 'rgba(255, 150, 50, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 100, 0, 0.4)');
        gradient.addColorStop(1, 'rgba(255, 50, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y - 20, 50, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    };

    // ==================== 切菜板 ====================
    
    self.renderChoppingBoard = function(station, pos, isEnemy) {
        var boardId = 'board_' + station.col + '_' + station.row;
        var pressOffset = animState.pressEffects[boardId] || 0;
        
        // === 深色木质底座 (方案C) ===
        Isometric.drawBox(ctx, station.col, station.row, 0.85, 0.85, 18 - pressOffset,
            '#5D4037', '#4E342E', '#3E2723');
        
        // === 浅色砧板 (方案C) ===
        ctx.save();
        ctx.translate(pos.x, pos.y - 22 + pressOffset);
        
        // 砧板主体 - 浅米色/白色
        ctx.fillStyle = '#F5F5DC';
        ctx.beginPath();
        // 等角矩形
        ctx.moveTo(0, -14);
        ctx.lineTo(28, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-28, 0);
        ctx.closePath();
        ctx.fill();
        
        // 砧板边缘深色
        ctx.strokeStyle = '#D4C4A8';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // === 刀痕纹理 (方案B) ===
        ctx.strokeStyle = 'rgba(180, 160, 130, 0.5)';
        ctx.lineWidth = 1;
        // 横向刀痕
        for (var i = -2; i <= 2; i++) {
            var yOff = i * 5;
            ctx.beginPath();
            ctx.moveTo(-20 + Math.random() * 5, yOff);
            ctx.lineTo(15 + Math.random() * 5, yOff);
            ctx.stroke();
        }
        // 斜向刀痕
        ctx.strokeStyle = 'rgba(160, 140, 110, 0.4)';
        for (var j = 0; j < 3; j++) {
            ctx.beginPath();
            ctx.moveTo(-15 + j * 12, -8);
            ctx.lineTo(-10 + j * 12, 8);
            ctx.stroke();
        }
        
        ctx.restore();
        
        // === 菜刀图标 (方案A) ===
        self.renderKnifeIcon(pos.x + 22, pos.y - 35 + pressOffset);
        
        // 双槽位渲染
        if (station.isDualSlot) {
            self.renderDualSlotChoppingBoard(station, pos, pressOffset);
        } else {
            // 单槽位渲染（原逻辑）
            if (station.state !== 'empty') {
                var itemId;
                if (station.state === 'processing') {
                    itemId = station.currentItem;
                } else {
                    itemId = station.currentRecipe ? station.currentRecipe.outputItem : station.currentItem;
                }
                
                var itemConfig = CONFIG.Items[itemId];
                if (itemConfig) {
                    // 使用智能绘制（PotatoStrips 使用自定义绘制）
                    self.drawItemSmart(itemId, pos.x, pos.y - 40, 16, itemConfig.bgColor, 
                        itemConfig.emoji || itemConfig.label, station.state === 'ready');
                }
                
                if (station.state === 'processing' && Math.random() < 0.15) {
                    ParticlesCoop.addChopSplash(pos.x, pos.y - 40, itemConfig.bgColor);
                }
            }
            
            if (station.state === 'processing') {
                self.renderProcessBar(pos, station.getProgress(), '#4CAF50',
                    Math.ceil(station.processTime * (1 - station.getProgress())) + 's');
            }
        }
        
        // 不再显示文字标签，视觉已足够识别
    };
    
    /**
     * 渲染菜刀图标（卡通风格）
     */
    self.renderKnifeIcon = function(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.3); // 稍微倾斜
        
        // 刀刃 - 银色金属
        ctx.fillStyle = '#C0C0C0';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(18, -3);
        ctx.lineTo(20, 0);
        ctx.lineTo(18, 3);
        ctx.lineTo(0, 8);
        ctx.closePath();
        ctx.fill();
        
        // 刀刃高光
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.moveTo(2, 1);
        ctx.lineTo(16, -1);
        ctx.lineTo(16, 1);
        ctx.lineTo(2, 3);
        ctx.closePath();
        ctx.fill();
        
        // 刀刃边缘
        ctx.strokeStyle = '#909090';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(18, -3);
        ctx.lineTo(20, 0);
        ctx.stroke();
        
        // 刀柄 - 棕色木质
        ctx.fillStyle = '#8B4513';
        ctx.beginPath();
        ctx.moveTo(-2, 1);
        ctx.lineTo(-12, 4);
        ctx.lineTo(-12, 10);
        ctx.lineTo(-2, 7);
        ctx.closePath();
        ctx.fill();
        
        // 刀柄高光
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(-10, 5, 2, 4);
        
        // 刀柄金属环
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(-3, 2, 3, 5);
        
        ctx.restore();
    };
    
    /**
     * 渲染双槽位切菜板内容
     */
    self.renderDualSlotChoppingBoard = function(station, pos, pressOffset) {
        var slotOffsets = [-18, 18];  // 左右两个槽位的X偏移
        
        for (var i = 0; i < station.slots.length; i++) {
            var slot = station.slots[i];
            var slotX = pos.x + slotOffsets[i];
            var slotY = pos.y;
            
            // 物品
            if (slot.state !== 'empty') {
                var itemId;
                if (slot.state === 'processing') {
                    itemId = slot.item;
                } else {
                    itemId = slot.recipe ? slot.recipe.outputItem : slot.item;
                }
                
                var itemConfig = CONFIG.Items[itemId];
                if (itemConfig) {
                    // 使用智能绘制（PotatoStrips 使用自定义绘制）
                    self.drawItemSmart(itemId, slotX, slotY - 40, 12, itemConfig.bgColor, 
                        itemConfig.emoji || itemConfig.label, slot.state === 'ready');
                    
                    // 切菜飞溅效果
                    if (slot.state === 'processing' && Math.random() < 0.08) {
                        ParticlesCoop.addChopSplash(slotX, slotY - 40, itemConfig.bgColor);
                    }
                }
            }
            
            // 进度条（小型）
            if (slot.state === 'processing') {
                var progress = station.getSlotProgress(i);
                var remaining = Math.ceil(slot.processTime * (1 - progress));
                self.renderMiniProcessBar(slotX, slotY - 25, progress, '#4CAF50', remaining + 's');
            }
        }
    };

    // ==================== 原料站 ====================
    
    // 固定的物品堆叠偏移（避免每帧随机导致抖动）
    var sourceItemOffsets = [
        { x: -5, y: 2 },
        { x: 3, y: -1 },
        { x: -2, y: 1 }
    ];
    
    self.renderSource = function(station, pos) {
        var itemConfig = CONFIG.Items[station.outputItem];
        
        // 3D箱子
        Isometric.drawBox(ctx, station.col, station.row, 0.8, 0.8, 25,
            itemConfig.bgColor, 
            Isometric.darkenColor(itemConfig.bgColor, 0.15),
            Isometric.darkenColor(itemConfig.bgColor, 0.25));
        
        // 物品堆叠效果（使用固定偏移，避免抖动）
        for (var i = 0; i < 3; i++) {
            var offset = sourceItemOffsets[i];
            Isometric.drawItem(ctx, pos.x + offset.x, pos.y - 30 - i * 8 + offset.y, 
                12 - i * 2, itemConfig.bgColor, itemConfig.emoji || '', false);
        }
        
        // 食材新鲜光泽（V17）
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.ellipse(pos.x - 10, pos.y - 40, 8, 4, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        
        // 不再显示文字标签，emoji已足够识别
    };

    // ==================== 垃圾桶 ====================
    
    self.renderTrash = function(station, pos) {
        // 3D圆柱形垃圾桶
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        // 桶身
        ctx.fillStyle = '#607D8B';
        ctx.beginPath();
        ctx.ellipse(0, 20, 25, 12, 0, 0, Math.PI);
        ctx.lineTo(-25, -15);
        ctx.ellipse(0, -15, 25, 12, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();
        
        // 桶身高光
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(-25, -15, 10, 35);
        
        // 桶口
        ctx.fillStyle = '#455A64';
        ctx.beginPath();
        ctx.ellipse(0, -15, 25, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 桶口内部
        ctx.fillStyle = '#263238';
        ctx.beginPath();
        ctx.ellipse(0, -15, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 图标
        ctx.font = '24px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('🗑️', 0, 5);
        
        ctx.restore();
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 11px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('垃圾桶', pos.x, pos.y + 40);
    };

    // ==================== 预制菜区 ====================
    
    self.renderPrepArea = function(station, pos) {
        // 3D展示台（稍微大一点以容纳多个物品）
        Isometric.drawBox(ctx, station.col, station.row, 0.9, 0.9, 25,
            '#9C27B0', '#7B1FA2', '#6A1B9A');
        
        // 发光边框
        ctx.save();
        ctx.strokeStyle = '#E1BEE7';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        
        var hw = Isometric.config.tileWidth * 0.45;
        var hh = Isometric.config.tileHeight * 0.45;
        
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y - hh - 25);
        ctx.lineTo(pos.x + hw, pos.y - 25);
        ctx.lineTo(pos.x, pos.y + hh - 25);
        ctx.lineTo(pos.x - hw, pos.y - 25);
        ctx.closePath();
        ctx.stroke();
        
        ctx.restore();
        
        // 获取存储的物品数组
        var storedItems = station.storedItems || (station.storedItem ? [station.storedItem] : []);
        var capacity = station.capacity || 4;
        var count = storedItems.length;
        
        if (count > 0) {
            // 多物品布局：2x2网格
            var positions = [
                { x: -12, y: -40 },  // 左上
                { x: 12, y: -40 },   // 右上
                { x: -12, y: -25 },  // 左下
                { x: 12, y: -25 }    // 右下
            ];
            
            for (var i = 0; i < count && i < 4; i++) {
                var item = storedItems[i];
                var itemConfig = CONFIG.Items[item];
                if (itemConfig) {
                    var itemPos = positions[i];
                    Isometric.drawItem(ctx, pos.x + itemPos.x, pos.y + itemPos.y, 14, 
                        itemConfig.bgColor, itemConfig.emoji || itemConfig.label, true);
                }
            }
        } else {
            // 空槽提示
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.font = '10px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText('预制菜', pos.x, pos.y - 30);
        }
        
        // 容量显示
        ctx.fillStyle = count >= capacity ? '#FF5252' : '#E1BEE7';
        ctx.font = 'bold 10px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText(count + '/' + capacity, pos.x, pos.y + 10);
        
        // 标签
        ctx.fillStyle = '#E1BEE7';
        ctx.font = 'bold 10px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('预制区', pos.x, pos.y + 25);
    };

    // ==================== 咖啡机 ====================
    
    self.renderCoffeeMachine = function(station, pos) {
        // 3D咖啡机底座
        Isometric.drawBox(ctx, station.col, station.row, 0.8, 0.8, 40,
            '#795548', '#5D4037', '#4E342E');
        
        // 咖啡机顶部装饰
        ctx.save();
        ctx.translate(pos.x, pos.y - 40);
        
        // 咖啡机主体
        ctx.fillStyle = '#3E2723';
        ctx.beginPath();
        ctx.roundRect(-25, -15, 50, 30, 5);
        ctx.fill();
        
        // 咖啡机顶部
        ctx.fillStyle = '#5D4037';
        ctx.beginPath();
        ctx.roundRect(-20, -25, 40, 12, 3);
        ctx.fill();
        
        // 出咖啡口
        ctx.fillStyle = '#1B1B1B';
        ctx.beginPath();
        ctx.roundRect(-10, 5, 20, 10, 2);
        ctx.fill();
        
        ctx.restore();
        
        // 显示咖啡数量
        var coffeeCount = station.coffeeCount || 0;
        
        // 咖啡杯显示
        if (coffeeCount > 0) {
            // 第一杯
            ctx.save();
            ctx.translate(pos.x - 12, pos.y - 25);
            ctx.fillStyle = '#FFF';
            ctx.beginPath();
            ctx.roundRect(-8, -5, 16, 12, 2);
            ctx.fill();
            ctx.fillStyle = '#795548';
            ctx.beginPath();
            ctx.ellipse(0, -3, 6, 3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            
            if (coffeeCount > 1) {
                // 第二杯
                ctx.save();
                ctx.translate(pos.x + 12, pos.y - 25);
                ctx.fillStyle = '#FFF';
                ctx.beginPath();
                ctx.roundRect(-8, -5, 16, 12, 2);
                ctx.fill();
                ctx.fillStyle = '#795548';
                ctx.beginPath();
                ctx.ellipse(0, -3, 6, 3, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
        
        // 生产进度条（如果正在生产）
        if (station.isProducing) {
            var progress = station.getProductionProgress();
            var barWidth = 40;
            var barHeight = 6;
            
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(pos.x - barWidth/2, pos.y + 10, barWidth, barHeight);
            
            ctx.fillStyle = '#4CAF50';
            ctx.fillRect(pos.x - barWidth/2, pos.y + 10, barWidth * progress, barHeight);
            
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 1;
            ctx.strokeRect(pos.x - barWidth/2, pos.y + 10, barWidth, barHeight);
        }
        
        // 标签
        ctx.fillStyle = '#A1887F';
        ctx.font = 'bold 10px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('咖啡机 ☕×' + coffeeCount, pos.x, pos.y + 25);
    };

    // ==================== 共享订单区域 ====================
    
    self.renderSharedOrderSlot = function(isEnemy) {
        var pos = Isometric.gridToScreen(4, 1);
        var so = GameCoop.sharedOrder;
        
        // 背景平台（直接使用网格坐标调用drawBox）
        Isometric.drawBox(ctx, 4, 1, 0.9, 0.9, 25, '#1a1a2e', '#12122a', '#0a0a1e');
        
        // 检查是否有入场动画（仅对玩家方显示动画）
        var hasAppearAnim = !isEnemy && so.active && so.appearAnim && so.appearAnim.active;
        
        if (hasAppearAnim) {
            // 渲染入场动画
            self.renderSharedOrderAppearAnim(pos, so);
        } else {
            // 渲染正常状态
            self.renderSharedOrderNormal(pos, so, isEnemy);
        }
    };
    
    /**
     * 渲染共享订单入场动画
     */
    self.renderSharedOrderAppearAnim = function(finalPos, so) {
        var anim = so.appearAnim;
        var itemA = so.playerAItem;
        var itemB = so.playerBItem;
        var itemConfigA = CONFIG.Items[itemA];
        var itemConfigB = CONFIG.Items[itemB];
        
        // 动画参数
        var startScale = 2.0;       // 初始2倍大小
        var endScale = 1.0;         // 最终1倍大小
        
        // 计算屏幕中央位置（玩家区域的中央）
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        var screenCenterY = halfHeight / 2;  // 玩家半屏的中央
        var startY = screenCenterY - finalPos.y;  // 从最终位置偏移到屏幕中央
        var endY = 0;               // 最终位置偏移
        
        var progress = 0;
        var currentScale = startScale;
        var currentYOffset = startY;
        
        if (anim.phase === 'hold') {
            // 保持阶段：大尺寸，在屏幕中央
            progress = 0;
            currentScale = startScale;
            currentYOffset = startY;
        } else if (anim.phase === 'shrink') {
            // 缩小归位阶段：线性插值
            progress = Math.min(1, anim.timer / anim.shrinkDuration);
            currentScale = startScale + (endScale - startScale) * progress;
            currentYOffset = startY + (endY - startY) * progress;
        }
        
        ctx.save();
        ctx.translate(finalPos.x, finalPos.y + currentYOffset);
        
        // 发光背景（动画期间更明显）
        var glowAlpha = 0.5 * (1 - progress * 0.5);
        ctx.fillStyle = 'rgba(255, 215, 0, ' + glowAlpha + ')';
        ctx.beginPath();
        ctx.arc(0, -25 * currentScale, 50 * currentScale, 0, Math.PI * 2);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3 * currentScale;
        var hw = 40 * currentScale;
        var hh = 20 * currentScale;
        ctx.beginPath();
        ctx.moveTo(0, -hh - 25 * currentScale);
        ctx.lineTo(hw, -25 * currentScale);
        ctx.lineTo(0, hh - 25 * currentScale);
        ctx.lineTo(-hw, -25 * currentScale);
        ctx.closePath();
        ctx.stroke();
        
        // 背景填充
        ctx.fillStyle = 'rgba(26, 26, 46, 0.9)';
        ctx.fill();
        
        // 标题 "共享订单" 文字
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold ' + (14 * currentScale) + 'px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('⚡共享订单⚡', 0, -50 * currentScale);
        
        // B的物品（队友在左边）
        var itemRadius = 12 * currentScale;
        var itemSpacing = 25 * currentScale;
        Isometric.drawItem(ctx, -itemSpacing, -25 * currentScale, itemRadius, 
            itemConfigB.bgColor, itemConfigB.emoji || itemConfigB.label.charAt(0), true);
        
        // A的物品（玩家在右边）
        Isometric.drawItem(ctx, itemSpacing, -25 * currentScale, itemRadius, 
            itemConfigA.bgColor, itemConfigA.emoji || itemConfigA.label.charAt(0), true);
        
        // 玩家标识
        ctx.font = 'bold ' + (10 * currentScale) + 'px Microsoft YaHei';
        ctx.fillStyle = '#2196F3';
        ctx.fillText('队友', -itemSpacing, -5 * currentScale);
        ctx.fillStyle = '#4CAF50';
        ctx.fillText('你', itemSpacing, -5 * currentScale);
        
        // 倒计时
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold ' + (12 * currentScale) + 'px Microsoft YaHei';
        ctx.fillText(Math.ceil(so.timer) + 's', 0, 15 * currentScale);
        
        ctx.restore();
    };
    
    /**
     * 渲染共享订单正常状态
     */
    self.renderSharedOrderNormal = function(pos, so, isEnemy) {
        ctx.save();
        ctx.translate(pos.x, pos.y);
        
        if (so.active) {
            // 边框脉动
            var pulse = Math.sin(animState.time * 4) * 0.3 + 0.7;
            ctx.strokeStyle = 'rgba(255, 215, 0, ' + pulse + ')';
            ctx.lineWidth = 3;
            
            var hw = 40;
            var hh = 20;
            ctx.beginPath();
            ctx.moveTo(0, -hh - 25);
            ctx.lineTo(hw, -25);
            ctx.lineTo(0, hh - 25);
            ctx.lineTo(-hw, -25);
            ctx.closePath();
            ctx.stroke();
            
            // 标题
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 11px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText('共享订单', 0, -45);
            
            // 获取订单信息
            var itemA = isEnemy ? so.enemyOrder.playerAItem : so.playerAItem;
            var itemB = isEnemy ? so.enemyOrder.playerBItem : so.playerBItem;
            var doneA = isEnemy ? so.enemyOrder.playerACompleted : so.playerACompleted;
            var doneB = isEnemy ? so.enemyOrder.playerBCompleted : so.playerBCompleted;
            
            // B的物品（队友在左边）
            if (doneB) {
                ctx.fillStyle = '#4CAF50';
                ctx.font = '16px Microsoft YaHei';
                ctx.fillText('✓', -20, -25);
            } else {
                var itemConfigB = CONFIG.Items[itemB];
                Isometric.drawItem(ctx, -20, -30, 12, itemConfigB.bgColor,
                    itemConfigB.emoji || itemConfigB.label.charAt(0), false);
            }
            
            // A的物品（玩家在右边）
            if (doneA) {
                ctx.fillStyle = '#4CAF50';
                ctx.font = '16px Microsoft YaHei';
                ctx.fillText('✓', 20, -25);
            } else {
                var itemConfigA = CONFIG.Items[itemA];
                Isometric.drawItem(ctx, 20, -30, 12, itemConfigA.bgColor, 
                    itemConfigA.emoji || itemConfigA.label.charAt(0), false);
            }
            
            // 倒计时
            var timerColor = so.timer <= 5 ? '#FF0000' : '#FFF';
            if (so.timer <= 5) {
                ctx.globalAlpha = Math.abs(Math.sin(animState.time * 8));
            }
            ctx.fillStyle = timerColor;
            ctx.font = 'bold 14px Microsoft YaHei';
            ctx.fillText(Math.ceil(so.timer) + 's', 0, 5);
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.font = '10px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText('共享订单', 0, -20);
        }
        
        ctx.restore();
    };

    // ==================== 玩家渲染 ====================
    
    self.renderPlayer = function(player, zone, isEnemy) {
        var playerId = (isEnemy ? 'enemy_' : 'player_') + zone;
        
        // 更新动画状态
        if (!animState.walkPhases[playerId]) animState.walkPhases[playerId] = 0;
        if (!animState.breathPhases[playerId]) animState.breathPhases[playerId] = Math.random() * Math.PI * 2;
        if (!animState.arrowPhases) animState.arrowPhases = {};
        if (!animState.arrowPhases[playerId]) animState.arrowPhases[playerId] = Math.random() * Math.PI * 2;
        
        if (player.isMoving) {
            animState.walkPhases[playerId] += 0.15;  // 行走动画速度
        }
        animState.breathPhases[playerId] += 0.03;
        animState.arrowPhases[playerId] += 0.08;  // 箭头浮动动画速度
        
        // 使用像素坐标直接转换（保持平滑移动）
        var pos = Isometric.pixelToScreen(player.x, player.y);
        
        // 行走弹跳（V5）
        var bounceY = 0;
        if (player.isMoving) {
            bounceY = Math.abs(Math.sin(animState.walkPhases[playerId] * Math.PI * 2)) * 5;
        }
        
        // 手持物品（V6手持姿态）
        self.renderPlayerHands(pos.x, pos.y - bounceY, player, isEnemy);
        
        // 角色身体（颜色已对调：A蓝色，B绿色）
        var bodyColor = zone === 'A' ? '#2196F3' : '#4CAF50';
        if (isEnemy) {
            bodyColor = zone === 'A' ? '#E91E63' : '#F44336';
        }
        
        Isometric.drawCharacter(ctx, pos.x, pos.y, {
            bodyColor: bodyColor,
            scale: 0.8,
            isWalking: player.isMoving,
            walkPhase: animState.walkPhases[playerId],
            isFrozen: player.isFrozen,
            breathPhase: animState.breathPhases[playerId]
        });
        
        // 冰冻效果粒子（V2）
        if (player.isFrozen && Math.random() < 0.05) {
            ParticlesCoop.addFreezeEffect(pos.x, pos.y);
        }
        
        // 头顶箭头标识（替代A/B标识）
        self.renderPlayerArrow(pos.x, pos.y, player, zone, isEnemy, animState.arrowPhases[playerId]);
    };
    
    /**
     * 渲染玩家头顶箭头标识
     * @param {number} x 屏幕X坐标
     * @param {number} y 屏幕Y坐标
     * @param {object} player 玩家对象
     * @param {string} zone 区域（A或B）
     * @param {boolean} isEnemy 是否敌方
     * @param {number} phase 动画相位
     */
    self.renderPlayerArrow = function(x, y, player, zone, isEnemy, phase) {
        // 确定箭头类型和颜色
        var isPlayerControlled = !isEnemy && zone === 'A' && !player.isAI;
        var isTeammate = !isEnemy && (zone === 'B' || player.isAI);
        
        var arrowColor, label, glowColor;
        
        if (isPlayerControlled) {
            // 玩家控制的角色：金色箭头 + "你"
            arrowColor = '#FFD700';
            glowColor = 'rgba(255, 215, 0, 0.5)';
            label = '你';
        } else if (isTeammate) {
            // 队友AI：蓝色箭头
            arrowColor = '#4FC3F7';
            glowColor = 'rgba(79, 195, 247, 0.4)';
            label = null;
        } else {
            // 敌人：红色箭头
            arrowColor = '#FF5252';
            glowColor = 'rgba(255, 82, 82, 0.4)';
            label = null;
        }
        
        // 浮动动画偏移
        var floatOffset = Math.sin(phase) * 5;
        var arrowY = y - 70 + floatOffset;  // 头顶位置
        
        ctx.save();
        
        // 发光效果
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 10;
        
        // 绘制箭头 ▼
        ctx.fillStyle = arrowColor;
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▼', x, arrowY);
        
        // 玩家角色额外显示"你"标签
        if (label) {
            ctx.shadowBlur = 8;
            ctx.font = 'bold 16px Microsoft YaHei';
            ctx.fillStyle = '#FFFFFF';
            // 背景框
            var labelWidth = 30;
            var labelHeight = 20;
            ctx.fillStyle = arrowColor;
            self.roundRectPath(x - labelWidth/2, arrowY - 30 - labelHeight/2, labelWidth, labelHeight, 10);
            ctx.fill();
            // 文字
            ctx.fillStyle = '#000';
            ctx.shadowBlur = 0;
            ctx.fillText(label, x, arrowY - 30);
        }
        
        ctx.restore();
    };
    
    /**
     * 绘制圆角矩形路径（辅助函数）
     */
    self.roundRectPath = function(x, y, width, height, radius) {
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

    self.renderPlayerHands = function(x, y, player, isEnemy) {
        // 手持物品震动效果
        var shakeOffset = { x: 0, y: 0 };
        if (!isEnemy && !player.isAI) {
            shakeOffset = EffectsManager.getShakeOffset('playerHands');
        }
        
        var handOffset = 38;  // 增大间距以适应更大的图标
        var handY = y - 18;   // 稍微抬高一点
        
        // 左手
        self.renderHand(x - handOffset + shakeOffset.x, handY + shakeOffset.y, 
            player.inventory[0], -0.15, 0);
        
        // 右手
        self.renderHand(x + handOffset + shakeOffset.x, handY + shakeOffset.y,
            player.inventory[1], 0.15, 1);
    };

    self.renderHand = function(x, y, itemId, rotation, slotIndex) {
        ctx.save();
        ctx.translate(x, y);
        
        // 检查该槽位是否有正在飞入的拾取动画
        var pickupAnim = EffectsManager.getActivePickupAnimation(slotIndex);
        var animScale = 1;
        var animAlpha = 1;
        
        if (pickupAnim && pickupAnim.progress < 1) {
            // 动画进行中，物品还在飞行，手持显示为空
            itemId = null;
        } else if (pickupAnim && pickupAnim.progress >= 1 && pickupAnim.bounceTime < 0.3) {
            // 动画刚完成，播放弹跳效果
            var bounce = Math.sin(pickupAnim.bounceTime / 0.3 * Math.PI);
            animScale = 1 + bounce * 0.3;
        }
        
        // 手的背景（圆形托盘效果）- 放大
        var trayW = 24;
        var trayH = 18;
        
        // 只有持有物品时才显示托盘
        if (itemId) {
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, trayW, trayH, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        
        if (itemId) {
            var itemConfig = CONFIG.Items[itemId];
            // 使用智能绘制 - 放大尺寸从13→22
            ctx.save();
            ctx.scale(animScale, animScale);
            self.drawItemSmart(itemId, 0, -3, 22, itemConfig.bgColor, itemConfig.emoji || itemConfig.label, false);
            ctx.restore();
        }
        
        ctx.restore();
    };

    // ==================== 进度条 ====================
    
    self.renderProcessBar = function(pos, progress, color, text, isWarning) {
        var barWidth = 50;
        var barHeight = 8;
        var barY = pos.y - 60;
        
        // 背景
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        self.drawRoundRect(ctx, pos.x - barWidth/2 - 2, barY - 2, barWidth + 4, barHeight + 4, 4);
        ctx.fill();
        
        // 进度
        ctx.fillStyle = color;
        self.drawRoundRect(ctx, pos.x - barWidth/2, barY, barWidth * progress, barHeight, 3);
        ctx.fill();
        
        // 警告闪烁
        if (isWarning) {
            ctx.globalAlpha = Math.abs(Math.sin(animState.time * 8));
            ctx.strokeStyle = '#FF0000';
            ctx.lineWidth = 2;
            self.drawRoundRect(ctx, pos.x - barWidth/2 - 1, barY - 1, barWidth + 2, barHeight + 2, 4);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
        
        // 文字
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 10px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText(text, pos.x, barY - 5);
    };
    
    /**
     * 渲染小型进度条（双槽位用）
     */
    self.renderMiniProcessBar = function(x, y, progress, color, text, isWarning) {
        var barWidth = 30;
        var barHeight = 5;
        
        // 背景
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        self.drawRoundRect(ctx, x - barWidth/2 - 1, y - 1, barWidth + 2, barHeight + 2, 2);
        ctx.fill();
        
        // 进度
        ctx.fillStyle = color;
        self.drawRoundRect(ctx, x - barWidth/2, y, barWidth * progress, barHeight, 2);
        ctx.fill();
        
        // 警告闪烁
        if (isWarning) {
            ctx.globalAlpha = Math.abs(Math.sin(animState.time * 8));
            ctx.strokeStyle = '#FF0000';
            ctx.lineWidth = 1;
            self.drawRoundRect(ctx, x - barWidth/2 - 1, y - 1, barWidth + 2, barHeight + 2, 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
        
        // 文字（小型）
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 8px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText(text, x, y - 4);
    };

    // ==================== 队伍信息 ====================
    
    self.renderTeamInfo = function(team, areaHeight, isEnemy) {
        var screenWidth = CONFIG.Screen.width;
        
        // 玩家方的计分板已移到中间分隔条带（renderGlobalUI），这里不再渲染
        if (!isEnemy) {
            // 玩家方计分板在分隔条带中渲染，此处跳过
        } else {
            // 敌方营收显示在左上角（小一点）
            ctx.save();
            ctx.translate(50, 25);
            
            // 金币图标（小）
            ctx.fillStyle = '#B8860B';
            ctx.beginPath();
            ctx.ellipse(0, 2, 10, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#8B7500';
            ctx.font = 'bold 9px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', 0, 0);
            
            // 金额
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 16px Microsoft YaHei';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(team.money, 15, 0);
            
            ctx.restore();
        }
        
        // 队伍标签
        ctx.fillStyle = isEnemy ? '#E74C3C' : '#3498DB';
        ctx.font = 'bold 14px Microsoft YaHei';
        ctx.textAlign = 'right';
        ctx.fillText(isEnemy ? '敌方' : '我方', screenWidth - 15, 25);
    };

    // ==================== 道具按钮 ====================
    
    self.renderPowerupButtons = function(team, areaHeight) {
        // 道具按钮已移到中间分隔条带（renderGlobalUI），这里不再渲染
        // 保留函数以防其他地方调用
    };

    self.renderPowerupButton = function(x, y, size, icon, label, cooldown, maxCooldown, accentColor) {
        var isReady = cooldown <= 0;
        var radius = size / 2;
        
        ctx.save();
        ctx.translate(x, y);
        
        // 3D按钮效果
        // 底部阴影
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(3, 5, radius, radius * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 按钮主体
        var gradient = ctx.createRadialGradient(-10, -10, 0, 0, 0, radius);
        if (isReady) {
            gradient.addColorStop(0, '#FFFFFF');
            gradient.addColorStop(0.5, '#F5F5F5');
            gradient.addColorStop(1, '#E0E0E0');
        } else {
            gradient.addColorStop(0, '#888');
            gradient.addColorStop(1, '#555');
        }
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = isReady ? accentColor : '#444';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 高光
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.ellipse(-radius * 0.3, -radius * 0.3, radius * 0.4, radius * 0.25, -0.5, 0, Math.PI * 2);
        ctx.fill();
        
        // 图标（稍微放大）
        ctx.font = '32px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, 0, 2);
        
        // 冷却遮罩
        if (!isReady) {
            var progress = cooldown / maxCooldown;
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
            ctx.closePath();
            ctx.fill();
            
            // 冷却时间
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 16px Microsoft YaHei';
            ctx.fillText(Math.ceil(cooldown) + 's', 0, radius + 18);
        }
        
        // 标签
        ctx.fillStyle = isReady ? '#FFF' : '#999';
        ctx.font = '11px Microsoft YaHei';
        ctx.fillText(label, 0, -radius - 10);
        
        ctx.restore();
    };

    // ==================== 全局UI ====================
    
    self.renderGlobalUI = function(halfHeight) {
        var screenWidth = CONFIG.Screen.width;
        var playerTeam = GameCoop.playerTeam;
        var enemyTeam = GameCoop.enemyTeam;
        
        // 中间分隔条带UI布局
        // 双轨进度条 | ⏱️ 在中间，❄️ 🌶️ 在右侧垂直排列
        var centerY = 605;  // 固定Y坐标
        var buttonSize = 50;  // 按钮大小
        
        // 元素的位置分布
        var positions = {
            progressBar: screenWidth * 0.5,   // 双轨进度条（中央）
            timer: screenWidth * 0.82,        // 倒计时
            powerupX: screenWidth * 0.92,     // 道具按钮X位置（右侧）
            freezeY: centerY - 50,            // 冰冻按钮Y（上方）
            chiliY: centerY                   // 辣椒按钮Y（下方）
        };
        
        // 1. 冰冻按钮（右侧上方）
        self.renderDividerPowerupButton(
            positions.powerupX, positions.freezeY, buttonSize,
            '❄️', playerTeam.freezeCooldown, CONFIG.Powerups.Freeze.cooldown, '#00BCD4'
        );
        
        // 2. 双轨进度条（上移25像素，Y=580）
        self.renderDualProgressBar(positions.progressBar, centerY - 25, playerTeam.money, enemyTeam.money);
        
        // 3. 倒计时
        self.renderDividerTimer(positions.timer, centerY);
        
        // 4. 辣椒按钮（右侧下方）
        self.renderDividerPowerupButton(
            positions.powerupX, positions.chiliY, buttonSize,
            '🌶️', playerTeam.chiliCooldown, CONFIG.Powerups.Chili.cooldown, '#F44336'
        );
        
        // 5. 节奏系统UI（模式2专用）- 饭点倒计时
        self.renderRhythmUI(halfHeight);
        
        // 游戏状态覆盖
        if (GameCoop.state === 'countdown') {
            self.renderCountdown(halfHeight);
        } else if (GameCoop.state === 'gameover') {
            self.renderGameOver();
        }
    };
    
    // ==================== 节奏系统UI ====================
    
    /**
     * 渲染节奏系统UI（模式2专用）
     * 包含饭点倒计时和当前阶段提示
     */
    self.renderRhythmUI = function(halfHeight) {
        // 检查是否启用节奏系统
        var playerRhythm = GameCoop.getRhythmState(false);
        if (!playerRhythm) return;
        
        var screenWidth = CONFIG.Screen.width;
        
        // 渲染我方节奏UI（下半屏）
        self.renderRhythmStatus(playerRhythm, screenWidth / 2, halfHeight + 80, false);
        
        // 渲染敌方节奏UI（上半屏）
        var enemyRhythm = GameCoop.getRhythmState(true);
        if (enemyRhythm) {
            self.renderRhythmStatus(enemyRhythm, screenWidth / 2, 80, true);
        }
        
        // 渲染阶段切换过渡动画
        self.renderPhaseTransition(halfHeight);
    };
    
    /**
     * 渲染阶段切换过渡动画
     */
    self.renderPhaseTransition = function(halfHeight) {
        var transition = GameCoop.phaseTransition;
        if (!transition || !transition.active) return;
        
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var progress = transition.timer / transition.duration;
        
        // 动画阶段：0-0.3入场，0.3-0.7保持，0.7-1出场
        var alpha = 1;
        var scale = 1;
        var offsetY = 0;
        
        if (progress < 0.2) {
            // 入场：从上方滑入 + 放大
            var t = progress / 0.2;
            alpha = t;
            scale = 0.5 + t * 0.5;
            offsetY = -100 * (1 - t);
        } else if (progress > 0.7) {
            // 出场：向下滑出 + 缩小
            var t = (progress - 0.7) / 0.3;
            alpha = 1 - t;
            scale = 1 - t * 0.3;
            offsetY = 50 * t;
        }
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        // 居中位置（屏幕中央）
        var centerX = screenWidth / 2;
        var centerY = screenHeight / 2 + offsetY;
        
        ctx.translate(centerX, centerY);
        ctx.scale(scale, scale);
        
        // 背景遮罩
        var bgWidth = 400;
        var bgHeight = 120;
        
        // 背景颜色根据是否是饭点
        var bgGradient;
        if (transition.isRushHour) {
            bgGradient = ctx.createLinearGradient(-bgWidth/2, 0, bgWidth/2, 0);
            bgGradient.addColorStop(0, 'rgba(183, 28, 28, 0.95)');
            bgGradient.addColorStop(0.5, 'rgba(244, 67, 54, 0.95)');
            bgGradient.addColorStop(1, 'rgba(183, 28, 28, 0.95)');
        } else {
            bgGradient = ctx.createLinearGradient(-bgWidth/2, 0, bgWidth/2, 0);
            bgGradient.addColorStop(0, 'rgba(27, 94, 32, 0.95)');
            bgGradient.addColorStop(0.5, 'rgba(76, 175, 80, 0.95)');
            bgGradient.addColorStop(1, 'rgba(27, 94, 32, 0.95)');
        }
        
        // 绘制背景
        ctx.fillStyle = bgGradient;
        ctx.beginPath();
        ctx.roundRect(-bgWidth/2, -bgHeight/2, bgWidth, bgHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = transition.isRushHour ? '#FFEB3B' : '#C8E6C9';
        ctx.lineWidth = 4;
        ctx.stroke();
        
        // 主标题
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 32px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(transition.phaseName, 0, -15);
        
        // 策略提示
        ctx.fillStyle = transition.isRushHour ? '#FFEB3B' : '#E8F5E9';
        ctx.font = '18px Microsoft YaHei';
        ctx.fillText(transition.phaseHint, 0, 25);
        
        ctx.restore();
    };
    
    /**
     * 渲染单方节奏状态
     */
    self.renderRhythmStatus = function(rhythm, x, y, isEnemy) {
        if (rhythm.currentPhase === 'ended') return;
        
        // 等待结算状态 - 不显示任何阶段UI（过渡动画会显示）
        if (rhythm.waitingForSettle) return;
        
        var isRushHour = rhythm.currentPhase === 'rushHour1' || rhythm.currentPhase === 'rushHour2';
        
        ctx.save();
        ctx.translate(x, y);
        
        if (isRushHour && rhythm.timeLimit !== null) {
            // 饭点倒计时
            var remaining = Math.max(0, rhythm.timeLimit - rhythm.phaseTimer);
            var seconds = Math.ceil(remaining);
            
            // 背景尺寸
            var bgWidth = 260;
            var bgHeight = 70;
            
            // 闪烁效果（最后5秒）
            var alpha = 1;
            if (remaining <= 5) {
                alpha = 0.7 + Math.sin(animState.time * 8) * 0.3;
            }
            
            ctx.globalAlpha = alpha;
            
            // 背景框（渐变）
            var gradient = ctx.createLinearGradient(-bgWidth/2, 0, bgWidth/2, 0);
            gradient.addColorStop(0, 'rgba(244, 67, 54, 0.95)');
            gradient.addColorStop(0.5, 'rgba(255, 87, 34, 0.95)');
            gradient.addColorStop(1, 'rgba(244, 67, 54, 0.95)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.roundRect(-bgWidth/2, -bgHeight/2, bgWidth, bgHeight, 12);
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = '#FFEB3B';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            // 火焰图标和标题
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 22px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            ctx.fillText('🔥 饭点高峰 ' + seconds + 's', 0, -12);
            
            // 策略提示（仅玩家方显示）
            if (!isEnemy) {
                ctx.fillStyle = '#FFEB3B';
                ctx.font = '14px Microsoft YaHei';
                ctx.fillText('⚡ 快速服务更多顾客！', 0, 15);
            }
            
            ctx.globalAlpha = 1;
        } else {
            // 悠闲阶段提示（仅玩家方显示）
            if (!isEnemy) {
                // 获取当前阶段配置
                var phaseConfig = self.getPhaseConfig(rhythm.currentPhase);
                var icon = phaseConfig ? phaseConfig.icon : '☕';
                var name = phaseConfig ? phaseConfig.name : '悠闲时光';
                var hint = phaseConfig ? phaseConfig.hint : '轻松准备，熟悉节奏';
                var activeCount = rhythm.activeTables ? rhythm.activeTables.length : 6;
                
                var bgWidth = 280;
                var bgHeight = 70;
                
                // 背景框（温暖的咖啡色渐变）
                var gradient = ctx.createLinearGradient(-bgWidth/2, 0, bgWidth/2, 0);
                gradient.addColorStop(0, 'rgba(121, 85, 72, 0.92)');
                gradient.addColorStop(0.5, 'rgba(161, 136, 127, 0.92)');
                gradient.addColorStop(1, 'rgba(121, 85, 72, 0.92)');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.roundRect(-bgWidth/2, -bgHeight/2, bgWidth, bgHeight, 12);
                ctx.fill();
                
                // 边框
                ctx.strokeStyle = '#D7CCC8';
                ctx.lineWidth = 2;
                ctx.stroke();
                
                // 标题（图标 + 名称）
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 20px Microsoft YaHei';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(icon + ' ' + name, 0, -15);
                
                // 策略提示
                ctx.fillStyle = '#EFEBE9';
                ctx.font = '13px Microsoft YaHei';
                ctx.fillText(hint, 0, 8);
                
                // 活跃餐桌提示
                ctx.fillStyle = '#FFCC80';
                ctx.font = '12px Microsoft YaHei';
                ctx.fillText('🍽️ ' + activeCount + '桌营业中', 0, 26);
            }
        }
        
        ctx.restore();
    };
    
    /**
     * 获取阶段配置（从CONFIG中读取）
     */
    self.getPhaseConfig = function(phaseName) {
        var coopMode = CONFIG.GameMode.coopMode || 1;
        var modeConfig = CONFIG.CoopModes[coopMode - 1];
        if (modeConfig && modeConfig.rhythmSystem && modeConfig.rhythmSystem.phases) {
            return modeConfig.rhythmSystem.phases[phaseName];
        }
        return null;
    };
    
    // ==================== 双轨进度条 ====================
    
    // 用于动画的静态变量
    if (!self.progressAnim) {
        self.progressAnim = {
            playerMoney: 0,
            enemyMoney: 0,
            lastPlayerMoney: 0,
            lastEnemyMoney: 0
        };
    }
    
    self.renderDualProgressBar = function(x, y, playerMoney, enemyMoney) {
        var barWidth = 500;   // 进度条总宽度
        var barHeight = 28;   // 条高度
        
        // 动画插值（平滑过渡）
        var anim = self.progressAnim;
        var animSpeed = 0.1;
        anim.playerMoney += (playerMoney - anim.playerMoney) * animSpeed;
        anim.enemyMoney += (enemyMoney - anim.enemyMoney) * animSpeed;
        
        // 计算双方占总营收的比例
        var totalMoney = anim.playerMoney + anim.enemyMoney;
        var playerRatio, enemyRatio;
        
        if (totalMoney <= 0) {
            // 双方都是0时，各占一半
            playerRatio = 0.5;
            enemyRatio = 0.5;
        } else {
            playerRatio = anim.playerMoney / totalMoney;
            enemyRatio = anim.enemyMoney / totalMoney;
        }
        
        // 计算填充宽度
        var playerFillWidth = barWidth * playerRatio;
        var enemyFillWidth = barWidth * enemyRatio;
        
        ctx.save();
        ctx.translate(x - barWidth / 2, y - barHeight / 2);
        
        // === 我方区域（蓝色，从左开始）===
        if (playerFillWidth > 0) {
            var playerGradient = ctx.createLinearGradient(0, 0, playerFillWidth, 0);
            playerGradient.addColorStop(0, '#0066AA');
            playerGradient.addColorStop(1, '#00AAFF');
            ctx.fillStyle = playerGradient;
            ctx.fillRect(0, 0, playerFillWidth, barHeight);
        }
        
        // === 敌方区域（红色，从我方结束位置开始）===
        if (enemyFillWidth > 0) {
            var enemyGradient = ctx.createLinearGradient(playerFillWidth, 0, barWidth, 0);
            enemyGradient.addColorStop(0, '#FF3333');
            enemyGradient.addColorStop(1, '#CC0000');
            ctx.fillStyle = enemyGradient;
            ctx.fillRect(playerFillWidth, 0, enemyFillWidth, barHeight);
        }
        
        // === 分界线（白色细线，在蓝红交界处）===
        if (playerFillWidth > 0 && enemyFillWidth > 0) {
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(playerFillWidth, 0);
            ctx.lineTo(playerFillWidth, barHeight);
            ctx.stroke();
        }
        
        // === 整体边框 ===
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(0, 0, barWidth, barHeight);
        ctx.stroke();
        
        // === 文字显示 ===
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 13px Microsoft YaHei';
        ctx.textBaseline = 'middle';
        
        // 我方金额（左侧）
        ctx.textAlign = 'left';
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 1;
        ctx.fillText('💰' + Math.floor(anim.playerMoney), 8, barHeight / 2);
        
        // 敌方金额（右侧）
        ctx.textAlign = 'right';
        ctx.fillText('💰' + Math.floor(anim.enemyMoney), barWidth - 8, barHeight / 2);
        
        // 重置阴影
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        
        // === 比例百分比显示（在分界线附近）===
        var percentText = Math.round(playerRatio * 100) + '%';
        ctx.font = 'bold 11px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        // 显示在我方区域中央
        if (playerFillWidth > 40) {
            ctx.fillText(percentText, playerFillWidth / 2, barHeight / 2);
        }
        
        ctx.restore();
        
        // === 动态提示文字（在进度条上方）===
        self.renderProgressHint(x, y - barHeight / 2 - 18, playerMoney, enemyMoney);
    };
    
    // 动态提示文字
    self.renderProgressHint = function(x, y, playerMoney, enemyMoney) {
        var diff = playerMoney - enemyMoney;
        var hint = '';
        var color = '#FFF';
        
        if (diff > 20) {
            hint = '🔥 大幅领先！保持优势！';
            color = '#4CAF50';
        } else if (diff > 5) {
            hint = '👍 领先中，继续加油！';
            color = '#8BC34A';
        } else if (diff >= -5) {
            hint = '⚡ 势均力敌！关键时刻！';
            color = '#FFC107';
        } else if (diff >= -20) {
            hint = '⚠️ 稍微落后，快追上！';
            color = '#FF9800';
        } else {
            hint = '🚨 落后较多！使用道具反击！';
            color = '#F44336';
        }
        
        ctx.save();
        ctx.fillStyle = color;
        ctx.font = 'bold 14px Microsoft YaHei';  // 字体增大
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';  // 改为底部对齐
        ctx.fillText(hint, x, y);
        ctx.restore();
    };
    
    // 分隔条带 - 道具按钮
    self.renderDividerPowerupButton = function(x, y, size, icon, cooldown, maxCooldown, accentColor) {
        var isReady = cooldown <= 0;
        var radius = size / 2;
        
        ctx.save();
        ctx.translate(x, y);
        
        // 按钮背景
        var gradient = ctx.createRadialGradient(-5, -5, 0, 0, 0, radius);
        if (isReady) {
            gradient.addColorStop(0, '#FFFFFF');
            gradient.addColorStop(0.6, '#F0F0F0');
            gradient.addColorStop(1, '#D0D0D0');
        } else {
            gradient.addColorStop(0, '#666');
            gradient.addColorStop(1, '#444');
        }
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = isReady ? accentColor : '#333';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 图标
        ctx.font = '24px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, 0, 1);
        
        // 冷却遮罩
        if (!isReady) {
            var progress = cooldown / maxCooldown;
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
            ctx.closePath();
            ctx.fill();
            
            // 冷却时间
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 14px Microsoft YaHei';
            ctx.fillText(Math.ceil(cooldown) + 's', 0, 0);
        }
        
        ctx.restore();
    };
    
    // 分隔条带 - 计分板
    self.renderDividerScorePanel = function(x, y, money) {
        ctx.save();
        ctx.translate(x, y);
        
        // 背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        var bgWidth = 90;
        var bgHeight = 36;
        ctx.beginPath();
        ctx.roundRect(-bgWidth/2, -bgHeight/2, bgWidth, bgHeight, 8);
        ctx.fill();
        
        // 金币图标
        ctx.fillStyle = '#B8860B';
        ctx.beginPath();
        ctx.ellipse(-28, 2, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.ellipse(-28, 0, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#8B7500';
        ctx.font = 'bold 10px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', -28, 0);
        
        // 金额
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 20px Microsoft YaHei';
        ctx.textAlign = 'left';
        ctx.fillText(money, -10, 0);
        
        ctx.restore();
    };
    
    // 分隔条带 - 倒计时
    self.renderDividerTimer = function(x, y) {
        // 检查是否是节奏模式
        var isRhythmMode = GameCoop.rhythmSystem && GameCoop.rhythmSystem.enabled;
        
        var timeStr;
        var isWarning = false;
        
        if (isRhythmMode) {
            // 节奏模式：显示已用时间（正计时）
            var elapsed = Math.floor(GameCoop.gameTimer);
            var minutes = Math.floor(elapsed / 60);
            var seconds = elapsed % 60;
            timeStr = minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
        } else {
            // 标准模式：显示剩余时间（倒计时）
            timeStr = Math.ceil(GameCoop.gameTimer) + 's';
            isWarning = GameCoop.gameTimer <= 10;
        }
        
        ctx.save();
        ctx.translate(x, y);
        
        // 背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        var bgWidth = isRhythmMode ? 80 : 70;
        var bgHeight = 36;
        ctx.beginPath();
        ctx.roundRect(-bgWidth/2, -bgHeight/2, bgWidth, bgHeight, 8);
        ctx.fill();
        
        // 时间图标
        ctx.fillStyle = '#FFF';
        ctx.font = '14px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⏱️', isRhythmMode ? -25 : -18, 0);
        
        // 时间文字
        ctx.fillStyle = isWarning ? '#FF5722' : '#FFF';
        ctx.font = 'bold 18px Microsoft YaHei';
        ctx.textAlign = 'left';
        
        if (isWarning) {
            ctx.globalAlpha = Math.abs(Math.sin(Date.now() / 1000 * 5));
        }
        ctx.fillText(timeStr, isRhythmMode ? -12 : -5, 0);
        
        ctx.restore();
    };

    // ==================== 开发者坐标显示 ====================
    
    self.renderDevCoordinates = function(halfHeight) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        
        ctx.save();
        
        // 半透明背景面板（左侧）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(5, 5, 200, 280);
        
        // 标题
        ctx.fillStyle = '#00FF00';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('📐 开发者坐标 [D关闭]', 12, 22);
        
        // 分隔线
        ctx.strokeStyle = '#00FF00';
        ctx.beginPath();
        ctx.moveTo(10, 30);
        ctx.lineTo(195, 30);
        ctx.stroke();
        
        // 坐标信息
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '12px Consolas, monospace';
        var y = 48;
        var lineHeight = 18;
        
        // 屏幕尺寸
        ctx.fillStyle = '#888';
        ctx.fillText('屏幕尺寸:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText(screenWidth + ' × ' + screenHeight, 90, y);
        y += lineHeight;
        
        // 分割点
        ctx.fillStyle = '#888';
        ctx.fillText('分割线Y:', 12, y);
        ctx.fillStyle = '#FFD700';
        ctx.fillText(halfHeight + 'px', 90, y);
        y += lineHeight;
        
        // 敌方区域
        ctx.fillStyle = '#E74C3C';
        ctx.fillText('敌方区域:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText('Y: 0 ~ ' + halfHeight, 90, y);
        y += lineHeight;
        
        // 玩家区域
        ctx.fillStyle = '#3498DB';
        ctx.fillText('玩家区域:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText('Y: ' + halfHeight + ' ~ ' + screenHeight, 90, y);
        y += lineHeight + 5;
        
        // 当前UI位置
        ctx.fillStyle = '#00FF00';
        ctx.fillText('── 当前UI位置 ──', 12, y);
        y += lineHeight;
        
        var uiCenterY = 605;  // 固定值
        ctx.fillStyle = '#888';
        ctx.fillText('UI条带Y:', 12, y);
        ctx.fillStyle = '#0FF';
        ctx.fillText(uiCenterY + 'px', 90, y);
        y += lineHeight;
        
        ctx.fillStyle = '#888';
        ctx.fillText('冰冻按钮X:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText(Math.round(screenWidth * 0.08) + 'px', 100, y);
        y += lineHeight;
        
        ctx.fillStyle = '#888';
        ctx.fillText('进度条X:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText(Math.round(screenWidth * 0.5) + 'px', 100, y);
        y += lineHeight;
        
        ctx.fillStyle = '#888';
        ctx.fillText('倒计时X:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText(Math.round(screenWidth * 0.82) + 'px', 100, y);
        y += lineHeight;
        
        ctx.fillStyle = '#888';
        ctx.fillText('辣椒按钮X:', 12, y);
        ctx.fillStyle = '#FFF';
        ctx.fillText(Math.round(screenWidth * 0.92) + 'px', 100, y);
        y += lineHeight + 5;
        
        // 鼠标/触摸位置
        ctx.fillStyle = '#FF00FF';
        ctx.fillText('── 当前指针 ──', 12, y);
        y += lineHeight;
        
        if (window.devMousePos) {
            ctx.fillStyle = '#888';
            ctx.fillText('X:', 12, y);
            ctx.fillStyle = '#FFF';
            ctx.fillText(Math.round(window.devMousePos.x) + 'px', 30, y);
            
            ctx.fillStyle = '#888';
            ctx.fillText('Y:', 80, y);
            ctx.fillStyle = '#FFF';
            ctx.fillText(Math.round(window.devMousePos.y) + 'px', 98, y);
        } else {
            ctx.fillStyle = '#666';
            ctx.fillText('移动鼠标/触摸屏幕', 12, y);
        }
        
        // 绘制参考线
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1;
        
        // 分割线（黄色）
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.8)';
        ctx.beginPath();
        ctx.moveTo(0, halfHeight);
        ctx.lineTo(screenWidth, halfHeight);
        ctx.stroke();
        
        // UI条带位置（青色）
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.moveTo(0, uiCenterY);
        ctx.lineTo(screenWidth, uiCenterY);
        ctx.stroke();
        
        // 绘制鼠标位置十字线
        if (window.devMousePos) {
            ctx.strokeStyle = 'rgba(255, 0, 255, 0.8)';
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            // 水平线
            ctx.moveTo(0, window.devMousePos.y);
            ctx.lineTo(screenWidth, window.devMousePos.y);
            // 垂直线
            ctx.moveTo(window.devMousePos.x, 0);
            ctx.lineTo(window.devMousePos.x, screenHeight);
            ctx.stroke();
            
            // 坐标标签
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(255, 0, 255, 0.9)';
            ctx.font = 'bold 11px Consolas';
            var labelText = '(' + Math.round(window.devMousePos.x) + ', ' + Math.round(window.devMousePos.y) + ')';
            ctx.fillText(labelText, window.devMousePos.x + 10, window.devMousePos.y - 10);
        }
        
        ctx.restore();
    };

    self.renderCountdown = function(halfHeight) {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 倒计时数字
        var num = Math.ceil(GameCoop.countdownTimer);
        var scale = 1 + (GameCoop.countdownTimer % 1) * 0.3;
        
        ctx.save();
        ctx.translate(screenWidth / 2, screenHeight / 2);
        ctx.scale(scale, scale);
        
        // 数字光晕
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur = 30;
        
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 120px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(num, 0, 0);
        
        ctx.restore();
        
        // 提示文字
        ctx.fillStyle = '#FFF';
        ctx.font = '24px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('准备开始！', screenWidth / 2, screenHeight / 2 + 80);
    };

    self.renderGameOver = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        
        // 遮罩
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        var result = GameCoop.getResult();
        
        // 结果标题
        var title, titleColor;
        if (result.winner === 'player') {
            title = '🎉 胜利!';
            titleColor = '#4CAF50';
        } else if (result.winner === 'enemy') {
            title = '😢 失败';
            titleColor = '#F44336';
        } else {
            title = '🤝 平局';
            titleColor = '#FFC107';
        }
        
        ctx.fillStyle = titleColor;
        ctx.font = 'bold 56px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.shadowColor = titleColor;
        ctx.shadowBlur = 20;
        ctx.fillText(title, screenWidth / 2, screenHeight / 2 - 80);
        ctx.shadowBlur = 0;
        
        // 分数比较
        ctx.fillStyle = '#FFF';
        ctx.font = '28px Microsoft YaHei';
        ctx.fillText('我方: $' + result.playerMoney, screenWidth / 2, screenHeight / 2);
        ctx.fillText('敌方: $' + result.enemyMoney, screenWidth / 2, screenHeight / 2 + 50);
        
        // 提示
        ctx.fillStyle = '#999';
        ctx.font = '20px Microsoft YaHei';
        ctx.fillText('点击返回菜单', screenWidth / 2, screenHeight / 2 + 120);
    };

    // ==================== 飞行物品 ====================
    
    self.renderFlyingItems = function(halfHeight) {
        for (var i = 0; i < GameCoop.flyingItems.length; i++) {
            var fly = GameCoop.flyingItems[i];
            var t = fly.progress;
            
            // 贝塞尔曲线位置
            var offsetY = fly.team === GameCoop.playerTeam ? halfHeight : 0;
            
            // 直接使用像素坐标转换（平滑）
            var startPos = Isometric.pixelToScreen(fly.startX, fly.startY);
            var endPos = Isometric.pixelToScreen(fly.endX, fly.endY);
            
            var curX = startPos.x + (endPos.x - startPos.x) * t;
            var curY = offsetY + startPos.y + (endPos.y - startPos.y) * t - Math.sin(t * Math.PI) * 60;
            
            // 拖尾效果（V10）
            if (t > 0.1) {
                var prevT = t - 0.1;
                var prevX = startPos.x + (endPos.x - startPos.x) * prevT;
                var prevY = offsetY + startPos.y + (endPos.y - startPos.y) * prevT - Math.sin(prevT * Math.PI) * 60;
                ParticlesCoop.addTrail(prevX, prevY, curX, curY, '#FFD700', 3);
            }
            
            // 物品
            var itemConfig = CONFIG.Items[fly.item];
            Isometric.drawItem(ctx, curX, curY, 18, itemConfig.bgColor, itemConfig.emoji || itemConfig.label, true);
            
            // 光晕
            ctx.save();
            ctx.globalAlpha = 0.3;
            var glow = ctx.createRadialGradient(curX, curY, 0, curX, curY, 30);
            glow.addColorStop(0, '#FFD700');
            glow.addColorStop(1, 'rgba(255,215,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(curX, curY, 30, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    };

    self.renderFlyingCoins = function(halfHeight) {
        for (var i = 0; i < GameCoop.flyingCoins.length; i++) {
            var coin = GameCoop.flyingCoins[i];
            var t = coin.progress;
            
            var offsetY = coin.team === GameCoop.playerTeam ? halfHeight : 0;
            
            // 直接使用像素坐标转换（平滑）
            var startPos = Isometric.pixelToScreen(coin.startX, coin.startY);
            var endPos = Isometric.pixelToScreen(coin.endX, coin.endY);
            
            var curX = startPos.x + (endPos.x - startPos.x) * t;
            var curY = offsetY + startPos.y + (endPos.y - startPos.y) * t - Math.sin(t * Math.PI) * 100;
            
            // 金币弹跳效果（V11）
            var rotation = t * Math.PI * 4;  // 旋转
            
            ctx.save();
            ctx.translate(curX, curY);
            ctx.rotate(rotation);
            
            // 金币
            ctx.fillStyle = '#B8860B';
            ctx.beginPath();
            ctx.ellipse(0, 3, 15, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.ellipse(0, 0, 15, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            
            // 高光
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.beginPath();
            ctx.ellipse(-5, -2, 5, 3, 0, 0, Math.PI * 2);
            ctx.fill();
            
            // 金额
            ctx.fillStyle = '#8B7500';
            ctx.font = 'bold 10px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.rotate(-rotation);  // 文字不旋转
            ctx.fillText('$' + coin.amount, 0, 0);
            
            ctx.restore();
            
            // 闪光轨迹
            ctx.save();
            ctx.globalAlpha = 0.2;
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(curX, curY, 25, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    };
    
    // ==================== 拾取动画（物品飞向手部） ====================
    
    self.renderPickupAnimations = function(halfHeight) {
        var animations = EffectsManager.getPickupAnimations();
        if (!animations || animations.length === 0) return;
        
        for (var i = 0; i < animations.length; i++) {
            var anim = animations[i];
            if (anim.progress >= 1) continue;  // 已完成的不渲染飞行
            
            var t = anim.progress;
            // 使用缓动函数使动画更自然
            var easeT = 1 - Math.pow(1 - t, 3);  // ease-out cubic
            
            // 坐标现在是屏幕坐标，需要加上halfHeight偏移
            var curX = anim.startX + (anim.endX - anim.startX) * easeT;
            var curY = halfHeight + anim.startY + (anim.endY - anim.startY) * easeT - Math.sin(t * Math.PI) * 40;
            
            // 缩放效果：从1.3倍缩小到1倍
            var scale = 1.3 - 0.3 * easeT;
            
            // 轻微旋转效果
            var rotation = t * Math.PI * 0.3;
            
            ctx.save();
            ctx.translate(curX, curY);
            ctx.rotate(rotation);
            ctx.scale(scale, scale);
            
            // 绘制物品
            var itemConfig = CONFIG.Items[anim.itemId];
            if (itemConfig) {
                self.drawItemSmart(anim.itemId, 0, 0, 22, itemConfig.bgColor, itemConfig.emoji || itemConfig.label, true);
            }
            
            ctx.restore();
            
            // 拖尾光点
            if (t > 0.1) {
                ctx.save();
                ctx.globalAlpha = 0.4 * (1 - t);
                var gradient = ctx.createRadialGradient(curX, curY, 0, curX, curY, 25);
                gradient.addColorStop(0, anim.bgColor || '#FFF');
                gradient.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(curX, curY, 25, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    };
    
    /**
     * 渲染任务标签（点击位置显示的数字标记）
     */
    self.renderTaskMarkers = function(halfHeight) {
        var markers = GameCoop.taskMarkers;
        if (!markers || markers.length === 0) return;
        
        ctx.save();
        ctx.translate(0, halfHeight);
        
        for (var i = 0; i < markers.length; i++) {
            var marker = markers[i];
            
            // 获取等距坐标位置
            var pos = Isometric.gridToScreen(marker.col, marker.row);
            
            // 计算动画（入场弹跳效果）
            var age = (Date.now() - marker.createTime) / 1000;
            var bounce = 0;
            if (age < 0.3) {
                // 入场弹跳
                bounce = Math.sin(age / 0.3 * Math.PI) * 15;
            }
            
            // 脉冲呼吸效果
            var pulse = 1 + Math.sin(Date.now() / 300) * 0.1;
            
            ctx.save();
            ctx.translate(pos.x, pos.y - 60 - bounce);
            ctx.scale(pulse, pulse);
            
            // 绘制标签背景（圆角矩形 + 小三角指向）
            var size = 32;
            
            // 阴影
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = 8;
            ctx.shadowOffsetY = 3;
            
            // 背景圆形
            ctx.beginPath();
            ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
            ctx.fillStyle = '#FF5722';  // 橙红色
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            // 小三角指向下方
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.moveTo(-8, size / 2 - 5);
            ctx.lineTo(8, size / 2 - 5);
            ctx.lineTo(0, size / 2 + 10);
            ctx.closePath();
            ctx.fillStyle = '#FF5722';
            ctx.fill();
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 数字
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(marker.number.toString(), 0, 0);
            
            ctx.restore();
        }
        
        ctx.restore();
    };

    // ==================== 工具函数 ====================
    
    self.drawRoundRect = function(ctx, x, y, width, height, radius) {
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

    // ==================== 按压效果API ====================
    
    self.triggerPress = function(stationId) {
        animState.pressEffects[stationId] = 5;
        
        // 渐变恢复
        var recover = function() {
            if (animState.pressEffects[stationId] > 0) {
                animState.pressEffects[stationId] -= 0.5;
                requestAnimationFrame(recover);
            }
        };
        recover();
    };

    return self;
})();

