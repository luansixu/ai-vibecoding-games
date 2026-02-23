/**
 * CookingDash 2v2模式渲染器
 * 负责绘制4个餐车和共享订单区域
 */

var Renderer2v2 = (function() {
    var self = {};

    var canvas = null;
    var ctx = null;
    var colors = null;

    /**
     * 初始化渲染器
     */
    self.init = function(canvasElement) {
        canvas = canvasElement;
        ctx = canvas.getContext('2d');
        colors = CONFIG.UI.colors;
    };

    /**
     * 渲染2v2游戏画面
     */
    self.render = function() {
        // 清空画布
        ctx.fillStyle = colors.background;
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);

        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var cartWidth = CONFIG.Mode2v2.cartWidth;
        var cartHeight = CONFIG.Mode2v2.cartHeight;
        var sharedHeight = CONFIG.Mode2v2.sharedOrderHeight;
        var topPadding = CONFIG.Mode2v2.topPadding || 50;
        var bottomPadding = CONFIG.Mode2v2.bottomPadding || 60;

        // 计算布局
        var midY = screenHeight / 2;  // 屏幕中点
        var gapX = (screenWidth - cartWidth * 2) / 3;  // 两餐车间距
        
        // 上下半区的餐车Y坐标
        var topRowY = topPadding;
        var bottomRowY = midY + sharedHeight / 2;

        // 绘制敌方区域背景（上半部分到共享订单区中线）
        ctx.fillStyle = '#2D2020';
        ctx.fillRect(0, 0, screenWidth, midY);

        // 绘制我方区域背景（共享订单区中线到底部）
        ctx.fillStyle = '#202D2D';
        ctx.fillRect(0, midY, screenWidth, screenHeight - midY);

        // 绘制4个餐车
        var cart1X = gapX;
        var cart2X = gapX * 2 + cartWidth;
        
        // 敌方1（左上）
        self.renderCart(cart1X, topRowY, cartWidth, cartHeight, Game2v2.enemy1Cart, '敌方1', true);
        // 敌方2（右上）
        self.renderCart(cart2X, topRowY, cartWidth, cartHeight, Game2v2.enemy2Cart, '敌方2', true);
        // 玩家（左下）
        self.renderCart(cart1X, bottomRowY, cartWidth, cartHeight, Game2v2.playerCart, '玩家(你)', false);
        // 队友（右下）
        self.renderCart(cart2X, bottomRowY, cartWidth, cartHeight, Game2v2.allyCart, '队友', false);

        // 绘制中间共享订单区域
        self.renderSharedOrderArea(midY - sharedHeight / 2, sharedHeight);

        // 绘制顶部UI（计时器和敌方分数）
        self.renderTopUI();

        // 绘制底部队伍分数
        self.renderTeamScores();

        // 绘制玩家餐车内的道具按钮（右下角）
        self.renderPowerupButtons(cart1X + cartWidth - 120, bottomRowY + cartHeight - 60);

        // 游戏状态覆盖层
        if (Game2v2.state === 'countdown') {
            self.renderCountdown();
        } else if (Game2v2.state === 'gameover') {
            self.renderGameOver();
        }

        // 冲刺阶段提示
        if (Game2v2.isSprintPhase && Game2v2.state !== 'gameover') {
            self.renderSprintIndicator();
        }
        
        // 浮动警告提示（方案C）
        if (Game2v2.state === 'playing' || Game2v2.state === 'sprint') {
            self.renderWarnings(Game2v2.playerCart, cart1X, bottomRowY, cartWidth, cartHeight);
        }
    };
    
    /**
     * 渲染浮动警告提示（只显示烧焦警告，顾客警告在餐桌上显示）
     */
    self.renderWarnings = function(cart, cartX, cartY, cartWidth, cartHeight) {
        var warnings = [];
        
        // 只检查烤架烧焦警告（顾客警告已移到餐桌渲染中）
        for (var i = 0; i < cart.stations.length; i++) {
            var station = cart.stations[i];
            
            if (station.type === 'grill' && station.state === 'ready') {
                var burnRemaining = Math.ceil(station.burnDelay * (1 - station.getBurnProgress()));
                if (burnRemaining <= 2) {
                    warnings.push({
                        type: 'burn',
                        text: '⚠️ 烤肉即将烧焦！',
                        color: '#FF0000',
                        urgent: true
                    });
                }
            }
        }
        
        // 渲染烧焦警告（在餐车底部显示，不遮挡共享订单）
        if (warnings.length > 0) {
            var warningY = cartY + cartHeight + 5;
            
            for (var w = 0; w < warnings.length; w++) {
                var warning = warnings[w];
                var wY = warningY + w * 30;
                
                // 警告背景（闪烁效果）
                var alpha = warning.urgent ? (Math.sin(Date.now() / 100) * 0.3 + 0.7) : 0.9;
                ctx.fillStyle = 'rgba(0,0,0,' + alpha + ')';
                ctx.fillRect(cartX, wY, cartWidth, 25);
                
                // 警告边框
                ctx.strokeStyle = warning.color;
                ctx.lineWidth = 2;
                ctx.strokeRect(cartX, wY, cartWidth, 25);
                
                // 警告文字
                ctx.fillStyle = warning.color;
                ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'center';
                ctx.fillText(warning.text, cartX + cartWidth / 2, wY + 17);
            }
        }
    };
    
    /**
     * 渲染道具按钮
     */
    self.renderPowerupButtons = function(x, y) {
        var player = Game2v2.playerCart.player;
        var buttonSize = 50;
        var gap = 10;
        
        // 冰冻按钮
        self.renderPowerupButton(x, y, buttonSize, CONFIG.Powerups.Freeze, player.powerups.freeze);
        // 辣椒按钮
        self.renderPowerupButton(x + buttonSize + gap, y, buttonSize, CONFIG.Powerups.Chili, player.powerups.chili);
    };
    
    /**
     * 渲染单个道具按钮
     */
    self.renderPowerupButton = function(x, y, size, config, state) {
        // 背景
        ctx.fillStyle = state.ready ? colors.primary : '#555';
        ctx.fillRect(x, y, size, size);
        
        // 图标
        ctx.font = '24px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(config.icon, x + size / 2, y + size / 2 + 8);
        
        // 冷却遮罩
        if (!state.ready) {
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(x, y, size, size);
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(Math.ceil(state.cooldownTimer) + 's', x + size / 2, y + size / 2 + 5);
        }
    };

    /**
     * 渲染单个餐车
     */
    self.renderCart = function(x, y, width, height, cart, label, isEnemy) {
        var scale = CONFIG.Mode2v2.cartScale;
        var labelHeight = 22;

        // 餐车边框
        ctx.strokeStyle = isEnemy ? '#E74C3C' : '#3498DB';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, width - 4, height - 4);

        // 餐车背景
        ctx.fillStyle = isEnemy ? '#1A1212' : '#121A1A';
        ctx.fillRect(x + 3, y + 3, width - 6, height - 6);

        // 餐车标签背景
        ctx.fillStyle = isEnemy ? '#E74C3C' : '#3498DB';
        ctx.fillRect(x + 3, y + 3, width - 6, labelHeight);
        
        // 餐车标签文字
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(label, x + width / 2, y + 17);

        // 保存状态并设置裁剪区域（在标签下方）
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 3, y + 3 + labelHeight, width - 6, height - 6 - labelHeight);
        ctx.clip();

        // 应用缩放和偏移
        ctx.translate(x + 3, y + 3 + labelHeight);
        ctx.scale(scale, scale);

        // 绘制餐车内容（网格、设施、玩家）
        self.renderCartContent(cart, isEnemy);

        ctx.restore();

        // 绘制飞行物品
        self.renderFlyingItems(cart, x, y, width, height);

        // 如果被冰冻，显示冰冻效果
        if (cart.player.isFrozen) {
            ctx.fillStyle = 'rgba(129, 212, 250, 0.4)';
            ctx.fillRect(x + 3, y + 3 + labelHeight, width - 6, height - 6 - labelHeight);
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('❄️冰冻中', x + width / 2, y + height / 2);
        }

        // 餐车收益显示
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'right';
        ctx.fillText('$' + cart.money, x + width - 10, y + height - 8);
    };

    /**
     * 渲染餐车内容（使用2v2简化地图）
     */
    self.renderCartContent = function(cart, isEnemy) {
        var mapConfig = CONFIG.Mode2v2.map;
        var cellSize = mapConfig.cellSize;
        var offsetX = mapConfig.offsetX;
        var offsetY = mapConfig.offsetY;
        var gridCols = mapConfig.gridSize.cols;
        var gridRows = mapConfig.gridSize.rows;

        // 绘制网格背景（可行走区域）
        var walkable = mapConfig.walkableCells;
        ctx.fillStyle = 'rgba(116, 185, 255, 0.2)';
        for (var i = 0; i < walkable.length; i++) {
            var col = walkable[i][0];
            var row = walkable[i][1];
            var gx = offsetX + (col - 1) * cellSize;
            var gy = offsetY + (row - 1) * cellSize;
            ctx.fillRect(gx, gy, cellSize, cellSize);
        }

        // 绘制网格线
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        for (var c = 0; c <= gridCols; c++) {
            ctx.beginPath();
            ctx.moveTo(offsetX + c * cellSize, offsetY);
            ctx.lineTo(offsetX + c * cellSize, offsetY + gridRows * cellSize);
            ctx.stroke();
        }
        for (var r = 0; r <= gridRows; r++) {
            ctx.beginPath();
            ctx.moveTo(offsetX, offsetY + r * cellSize);
            ctx.lineTo(offsetX + gridCols * cellSize, offsetY + r * cellSize);
            ctx.stroke();
        }

        // 绘制设施（简化版）
        for (var s = 0; s < cart.stations.length; s++) {
            self.renderStation(cart.stations[s], cart.player);
        }

        // 绘制玩家
        self.renderPlayer(cart.player, isEnemy);
    };

    /**
     * 渲染设施（简化版）- 使用2v2地图配置
     */
    self.renderStation = function(station, player) {
        var mapConfig = CONFIG.Mode2v2.map;
        var cellSize = mapConfig.cellSize;
        var offsetX = mapConfig.offsetX;
        var offsetY = mapConfig.offsetY;
        var x = offsetX + (station.col - 1) * cellSize;
        var y = offsetY + (station.row - 1) * cellSize;
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 设施背景
        ctx.fillStyle = colors.station;
        ctx.fillRect(x + 4, y + 4, cellSize - 8, cellSize - 8);

        // 根据类型绘制
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';

        switch (station.type) {
            case 'grill':
                self.renderGrillStation(station, x, y, cellSize, cx, cy);
                break;
            case 'choppingBoard':
                self.renderChoppingStation(station, x, y, cellSize, cx, cy);
                break;
            case 'source':
                var itemConfig = CONFIG.Items[station.outputItem];
                ctx.fillStyle = itemConfig.color;
                ctx.beginPath();
                ctx.arc(cx, cy - 5, 25, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
                ctx.fillText(itemConfig.label, cx, y + cellSize - 5);
                break;
            case 'trash':
                ctx.fillStyle = '#546E7A';
                ctx.fillRect(x + 15, y + 20, cellSize - 30, cellSize - 35);
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
                ctx.fillText('垃圾桶', cx, y + cellSize - 5);
                break;
            case 'table':
                self.renderTable(station, x, y, cellSize, player);
                break;
        }
    };
    
    /**
     * 渲染烤架（增强版 - 进度条+倒计时+烧焦警告）
     */
    self.renderGrillStation = function(station, x, y, cellSize, cx, cy) {
        // 烤架背景
        ctx.fillStyle = '#FF6B35';
        ctx.fillRect(x + 8, y + 25, cellSize - 16, cellSize - 45);
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('烤架', cx, y + cellSize - 5);
        
        if (station.state === 'processing') {
            // 烤制中：绿色进度条 + 倒计时
            var progress = station.getProgress();
            var remaining = Math.ceil(station.processTime * (1 - progress));
            
            // 进度条（放大）
            self.renderProgressBar(x + 8, y + 5, cellSize - 16, 12, progress, '#4CAF50');
            
            // 倒计时数字
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(remaining + 's', cx, y + 22);
            
            // 物品图标
            var itemCfg = CONFIG.Items['RawMeat'];
            ctx.fillStyle = itemCfg.bgColor;
            ctx.beginPath();
            ctx.arc(cx, cy + 5, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = '10px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(itemCfg.label, cx, cy + 9);
            
        } else if (station.state === 'ready') {
            // 烤好了：显示烧焦倒计时（红色警告）
            var burnProgress = station.getBurnProgress();
            var burnRemaining = Math.ceil(station.burnDelay * (1 - burnProgress));
            
            // 烧焦进度条（红色，从满到空）
            var barColor = burnRemaining <= 2 ? '#FF0000' : '#F44336';
            self.renderProgressBar(x + 8, y + 5, cellSize - 16, 12, 1 - burnProgress, barColor);
            
            // 烧焦倒计时（闪烁效果）
            if (burnRemaining <= 2) {
                ctx.fillStyle = Math.floor(Date.now() / 300) % 2 === 0 ? '#FF0000' : '#FFF';
            } else {
                ctx.fillStyle = '#FFF';
            }
            ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(burnRemaining + 's', cx, y + 22);
            
            // 完成图标
            var readyItem = CONFIG.Items['CookedMeat'];
            ctx.fillStyle = readyItem.bgColor;
            ctx.beginPath();
            ctx.arc(cx, cy + 5, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = '10px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(readyItem.label, cx, cy + 9);
            
            // 警告标记
            ctx.fillStyle = '#4CAF50';
            ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
            ctx.fillText('✓', x + cellSize - 15, y + 22);
            
        } else if (station.state === 'burnt') {
            // 烧焦了
            ctx.fillStyle = '#333';
            ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
            ctx.fillText('✗', cx, cy);
            ctx.font = '12px ' + CONFIG.UI.fonts.primary;
            ctx.fillStyle = '#F44336';
            ctx.fillText('烧焦', cx, cy + 20);
        }
    };
    
    /**
     * 渲染切菜板（增强版 - 进度条+倒计时）
     */
    self.renderChoppingStation = function(station, x, y, cellSize, cx, cy) {
        // 切菜板背景
        ctx.fillStyle = '#8D6E63';
        ctx.fillRect(x + 8, y + 25, cellSize - 16, cellSize - 45);
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('切菜板', cx, y + cellSize - 5);
        
        if (station.state === 'processing') {
            // 切菜中：绿色进度条 + 倒计时
            var progress = station.getProgress();
            var remaining = Math.ceil(station.processTime * (1 - progress));
            
            // 进度条（放大）
            self.renderProgressBar(x + 8, y + 5, cellSize - 16, 12, progress, '#4CAF50');
            
            // 倒计时数字
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(remaining + 's', cx, y + 22);
            
            // 物品图标
            var itemCfg = CONFIG.Items['RawCelery'];
            ctx.fillStyle = itemCfg.bgColor;
            ctx.beginPath();
            ctx.arc(cx, cy + 5, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = '10px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(itemCfg.label, cx, cy + 9);
            
        } else if (station.state === 'ready') {
            // 切好了
            var readyItem = CONFIG.Items['ChoppedCelery'];
            ctx.fillStyle = readyItem.bgColor;
            ctx.beginPath();
            ctx.arc(cx, cy, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = '12px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(readyItem.label, cx, cy + 5);
            
            // 完成标记
            ctx.fillStyle = '#4CAF50';
            ctx.font = 'bold 18px ' + CONFIG.UI.fonts.primary;
            ctx.fillText('✓', x + cellSize - 15, y + 20);
        }
    };
    
    /**
     * 渲染进度条（增强版）
     */
    self.renderProgressBar = function(x, y, width, height, progress, color) {
        // 背景
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x, y, width, height);
        
        // 进度
        ctx.fillStyle = color;
        ctx.fillRect(x + 1, y + 1, (width - 2) * progress, height - 2);
        
        // 边框
        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, width, height);
    };

    /**
     * 渲染餐桌（增强版 - 放大订单+耐心条+倒计时）
     */
    self.renderTable = function(station, x, y, cellSize, player) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 餐桌
        ctx.fillStyle = '#8D6E63';
        ctx.fillRect(x + 10, y + 55, cellSize - 20, cellSize - 60);

        if (station.state === 'ordering') {
            // 顾客头像
            ctx.fillStyle = '#FFE0B2';
            ctx.beginPath();
            ctx.arc(cx, y + 42, 18, 0, Math.PI * 2);
            ctx.fill();
            // 眼睛
            ctx.fillStyle = '#333';
            ctx.beginPath();
            ctx.arc(cx - 6, y + 40, 3, 0, Math.PI * 2);
            ctx.arc(cx + 6, y + 40, 3, 0, Math.PI * 2);
            ctx.fill();

            // 订单气泡（放大版 - 图标+文字）
            if (!player.isBlinded && station.order) {
                var itemConfig = CONFIG.Items[station.order.requiredItem];
                
                // 气泡背景
                ctx.fillStyle = '#FFF';
                ctx.beginPath();
                ctx.roundRect(x + 2, y + 2, cellSize - 4, 35, 5);
                ctx.fill();
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 2;
                ctx.stroke();
                
                // 物品图标（放大）
                ctx.fillStyle = itemConfig.bgColor;
                ctx.beginPath();
                ctx.arc(x + 22, y + 19, 14, 0, Math.PI * 2);
                ctx.fill();
                
                // 物品文字
                ctx.fillStyle = '#333';
                ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'left';
                ctx.fillText(itemConfig.label, x + 40, y + 24);
            }

            // 耐心条（放大版 + 剩余时间）
            if (!player.isBlinded) {
                var patienceProgress = station.getPatienceProgress();  // 0->1 (时间流逝)
                var remaining = 1 - patienceProgress;  // 剩余比例
                var pColor = station.getPatienceColor();
                var remainingSec = Math.ceil(station.patienceTimer);
                
                // 进度条
                self.renderProgressBar(x + 5, y + cellSize - 18, cellSize - 35, 10, remaining, pColor);
                
                // 剩余秒数
                if (remainingSec <= 5) {
                    ctx.fillStyle = Math.floor(Date.now() / 300) % 2 === 0 ? '#FF0000' : '#FFF';
                } else {
                    ctx.fillStyle = '#FFF';
                }
                ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'right';
                ctx.fillText(remainingSec + 's', x + cellSize - 5, y + cellSize - 9);
                
                // 顾客快走警告（在餐桌左侧显示警告图标）
                if (remainingSec <= 5) {
                    var warningX = x - 5;
                    var warningY = y + 35;
                    var warningFlash = Math.floor(Date.now() / 200) % 2 === 0;
                    
                    // 警告圆圈背景
                    ctx.fillStyle = warningFlash ? '#FF0000' : '#FF6600';
                    ctx.beginPath();
                    ctx.arc(warningX, warningY, 14, 0, Math.PI * 2);
                    ctx.fill();
                    
                    // 感叹号
                    ctx.fillStyle = '#FFF';
                    ctx.font = 'bold 18px ' + CONFIG.UI.fonts.primary;
                    ctx.textAlign = 'center';
                    ctx.fillText('!', warningX, warningY + 6);
                }
            }
        } else if (station.state === 'eating') {
            ctx.fillStyle = '#FFE0B2';
            ctx.beginPath();
            ctx.arc(cx, y + 40, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#333';
            ctx.font = '20px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('😋', cx, y + 48);
        } else if (station.state === 'money') {
            // 金币收取提示
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(cx, y + 40, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#333';
            ctx.font = 'bold 18px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('$', cx, y + 47);
            
            // 闪烁提示
            if (Math.floor(Date.now() / 400) % 2 === 0) {
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
                ctx.fillText('点击收取', cx, y + 70);
            }
        } else {
            // 空座位
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.font = '12px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('空座', cx, y + 45);
        }

        // 座位编号
        ctx.fillStyle = '#FFF';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('座位' + (station.tableIndex + 1), cx, y + cellSize - 2);
    };

    /**
     * 渲染玩家
     */
    self.renderPlayer = function(player, isEnemy) {
        var size = 60;
        var px = player.x;
        var py = player.y;

        // 手持物品（应用震动效果）
        var handSize = 24;
        var handOffset = 35;
        var shakeOffset = EffectsManager.getShakeOffset('playerHands');
        var leftX = px - handOffset + shakeOffset.x;
        var rightX = px + handOffset + shakeOffset.x;
        var handY = py + 5 + shakeOffset.y;
        self.renderHandSlot(leftX, handY, handSize, player.inventory[0]);
        self.renderHandSlot(rightX, handY, handSize, player.inventory[1]);

        // 身体
        ctx.fillStyle = isEnemy ? '#E74C3C' : '#3498DB';
        ctx.beginPath();
        ctx.arc(px, py, size / 2 - 5, 0, Math.PI * 2);
        ctx.fill();

        // 脸
        ctx.fillStyle = '#FFE0B2';
        ctx.beginPath();
        ctx.arc(px, py - 3, 15, 0, Math.PI * 2);
        ctx.fill();

        // 眼睛
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(px - 5, py - 5, 2, 0, Math.PI * 2);
        ctx.arc(px + 5, py - 5, 2, 0, Math.PI * 2);
        ctx.fill();
    };

    /**
     * 渲染手持槽位
     */
    self.renderHandSlot = function(x, y, size, itemId) {
        var halfSize = size / 2;

        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(x, y, halfSize + 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        if (itemId) {
            var itemConfig = CONFIG.Items[itemId];
            if (itemConfig) {
                ctx.fillStyle = itemConfig.bgColor || itemConfig.color;
                ctx.beginPath();
                ctx.arc(x, y, halfSize - 2, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#333';
                ctx.font = 'bold 8px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(itemConfig.label, x, y);
            }
        }
    };

    /**
     * 渲染飞行物品（增强版 - 更醒目）
     */
    self.renderFlyingItems = function(cart, cartX, cartY, cartWidth, cartHeight) {
        var scale = CONFIG.Mode2v2.cartScale;
        var screenHeight = CONFIG.Screen.height;
        var midY = screenHeight / 2;
        var time = Date.now();

        for (var i = 0; i < cart.flyingItems.length; i++) {
            var item = cart.flyingItems[i];
            var itemConfig = CONFIG.Items[item.itemId];

            // 计算起点和终点
            var startX = cartX + item.startX * scale;
            var startY = cartY + 20 + item.startY * scale;
            var endX = CONFIG.Screen.width / 2;
            var endY = midY;

            // 使用缓动函数（先快后慢）
            var easedProgress = 1 - Math.pow(1 - item.progress, 3);
            
            // 插值计算当前位置（带弧线）
            var currentX = Utils.lerp(startX, endX, easedProgress);
            var arcHeight = -80 * Math.sin(easedProgress * Math.PI);
            var currentY = Utils.lerp(startY, endY, easedProgress) + arcHeight;

            // 大小随进度变化（逐渐变大）
            var size = 18 + easedProgress * 12;
            
            // 发光效果
            ctx.shadowColor = '#FFD700';
            ctx.shadowBlur = 15 + Math.sin(time / 100) * 5;
            
            // 绘制飞行物品（带发光）
            ctx.fillStyle = itemConfig.bgColor || itemConfig.color;
            ctx.beginPath();
            ctx.arc(currentX, currentY, size, 0, Math.PI * 2);
            ctx.fill();
            
            // 白色边框
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            ctx.shadowBlur = 0;

            // 物品标签
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText(itemConfig.label, currentX, currentY + 4);
            
            // 拖尾效果
            for (var t = 1; t <= 3; t++) {
                var trailProgress = Math.max(0, easedProgress - t * 0.1);
                var trailX = Utils.lerp(startX, endX, trailProgress);
                var trailArc = -80 * Math.sin(trailProgress * Math.PI);
                var trailY = Utils.lerp(startY, endY, trailProgress) + trailArc;
                var trailSize = size * (1 - t * 0.2);
                var trailAlpha = 0.3 - t * 0.08;
                
                ctx.fillStyle = 'rgba(255, 215, 0, ' + trailAlpha + ')';
                ctx.beginPath();
                ctx.arc(trailX, trailY, trailSize, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    };

    /**
     * 渲染共享订单区域（增强版 - 更醒目）
     */
    self.renderSharedOrderArea = function(y, height) {
        var screenWidth = CONFIG.Screen.width;
        var so = Game2v2.sharedOrder;
        var time = Date.now();

        if (so.active) {
            // ===== 激活状态：超级醒目 =====
            
            // 外层大边框（非常明显）
            var outerBorderFlash = Math.floor(time / 150) % 2 === 0;
            var outerBorderColor = outerBorderFlash ? '#FF6B35' : '#FFD700';
            
            // 绘制多层边框创造立体感
            // 最外层：粗大闪烁边框
            ctx.strokeStyle = outerBorderColor;
            ctx.lineWidth = 8;
            ctx.strokeRect(0, y, screenWidth, height);
            
            // 第二层：白色内边框
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.strokeRect(4, y + 4, screenWidth - 8, height - 8);
            
            // 背景渐变（更深的颜色）
            var gradient = ctx.createLinearGradient(0, y, 0, y + height);
            gradient.addColorStop(0, '#3d1f5e');
            gradient.addColorStop(0.5, '#1a1a2e');
            gradient.addColorStop(1, '#3d1f5e');
            ctx.fillStyle = gradient;
            ctx.fillRect(8, y + 8, screenWidth - 16, height - 16);
            
            // 四角装饰（金色角标）
            var cornerSize = 20;
            ctx.fillStyle = '#FFD700';
            // 左上
            ctx.fillRect(0, y, cornerSize, 6);
            ctx.fillRect(0, y, 6, cornerSize);
            // 右上
            ctx.fillRect(screenWidth - cornerSize, y, cornerSize, 6);
            ctx.fillRect(screenWidth - 6, y, 6, cornerSize);
            // 左下
            ctx.fillRect(0, y + height - 6, cornerSize, 6);
            ctx.fillRect(0, y + height - cornerSize, 6, cornerSize);
            // 右下
            ctx.fillRect(screenWidth - cornerSize, y + height - 6, cornerSize, 6);
            ctx.fillRect(screenWidth - 6, y + height - cornerSize, 6, cornerSize);
            
            // 动态发光效果
            var glowIntensity = Math.sin(time / 200) * 0.4 + 0.6;
            ctx.shadowColor = 'rgba(255, 107, 53, ' + glowIntensity + ')';
            ctx.shadowBlur = 25;
            ctx.strokeStyle = '#FF6B35';
            ctx.lineWidth = 3;
            ctx.strokeRect(6, y + 6, screenWidth - 12, height - 12);
            ctx.shadowBlur = 0;
            
            // 标题背景条（让标题更突出）
            var titleBgFlash = Math.floor(time / 200) % 2 === 0;
            ctx.fillStyle = titleBgFlash ? '#FF6B35' : '#E65100';
            ctx.fillRect(screenWidth / 2 - 100, y + 8, 200, 24);
            
            // 标题边框
            ctx.strokeStyle = '#FFD700';
            ctx.lineWidth = 2;
            ctx.strokeRect(screenWidth / 2 - 100, y + 8, 200, 24);
            
            // 标题文字（大字体、阴影效果）
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            // 文字阴影
            ctx.shadowColor = '#000';
            ctx.shadowBlur = 4;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 2;
            ctx.fillText('⚡ 共享订单 ⚡', screenWidth / 2, y + 25);
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            
            // VS 标志
            ctx.fillStyle = '#FF6B35';
            ctx.font = 'bold 24px ' + CONFIG.UI.fonts.primary;
            ctx.fillText('VS', screenWidth / 2, y + height / 2 + 8);

            // 我方共享订单（左侧）
            self.renderSharedOrderPanelEnhanced(30, y + 30, so.playerItem, so.allyItem, 
                so.playerCompleted, so.allyCompleted, '你', '队友', so.timer, true);

            // 敌方共享订单（右侧）
            if (so.enemyOrder) {
                self.renderSharedOrderPanelEnhanced(screenWidth - 230, y + 30, 
                    so.enemyOrder.enemy1Item, so.enemyOrder.enemy2Item,
                    so.enemyOrder.enemy1Completed, so.enemyOrder.enemy2Completed, '敌1', '敌2', so.timer, false);
            }

            // 大倒计时（中央下方）
            var timerColor = so.timer <= 5 ? '#FF0000' : (so.timer <= 10 ? '#FFA500' : '#4CAF50');
            var timerScale = so.timer <= 5 ? (1 + Math.sin(time / 100) * 0.1) : 1;
            ctx.fillStyle = timerColor;
            ctx.font = 'bold ' + Math.floor(20 * timerScale) + 'px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(Math.ceil(so.timer) + 's', screenWidth / 2, y + height - 8);
            
        } else {
            // ===== 未激活状态 =====
            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(0, y, screenWidth, height);
            
            ctx.strokeStyle = '#333';
            ctx.lineWidth = 2;
            ctx.strokeRect(2, y + 2, screenWidth - 4, height - 4);
            
            ctx.fillStyle = '#666';
            ctx.font = '14px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('⏱ 冲刺阶段将出现共享订单', screenWidth / 2, y + height / 2 + 5);
        }
    };
    
    /**
     * 渲染增强版共享订单面板
     */
    self.renderSharedOrderPanelEnhanced = function(x, y, item1, item2, done1, done2, label1, label2, timer, isPlayer) {
        var item1Config = CONFIG.Items[item1];
        var item2Config = CONFIG.Items[item2];
        var time = Date.now();
        
        // 面板背景
        ctx.fillStyle = isPlayer ? 'rgba(52, 152, 219, 0.3)' : 'rgba(231, 76, 60, 0.3)';
        ctx.fillRect(x, y, 200, 50);
        
        // 第一个物品（玩家/敌1）
        var item1X = x + 50;
        var itemY = y + 25;
        
        // 物品圆圈（带完成动画）
        if (done1 === true || done1 === 'settled') {
            // 已完成：绿色打勾 + 发光
            ctx.fillStyle = '#4CAF50';
            ctx.shadowColor = '#4CAF50';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(item1X, itemY, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('✓', item1X, itemY + 6);
        } else {
            // 未完成：显示需要的物品（闪烁提示）
            var pulse = isPlayer ? (Math.sin(time / 200) * 0.2 + 0.8) : 1;
            ctx.fillStyle = item1Config ? item1Config.bgColor : '#888';
            ctx.globalAlpha = pulse;
            ctx.beginPath();
            ctx.arc(item1X, itemY, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            
            // 物品边框
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 物品名称
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText(item1Config ? item1Config.label : '', item1X, itemY + 4);
        }
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.fillText(label1, item1X, itemY + 32);
        
        // 加号
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('+', x + 100, itemY + 5);
        
        // 第二个物品（队友/敌2）
        var item2X = x + 150;
        
        if (done2 === true || done2 === 'settled') {
            ctx.fillStyle = '#4CAF50';
            ctx.shadowColor = '#4CAF50';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(item2X, itemY, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('✓', item2X, itemY + 6);
        } else {
            var pulse2 = isPlayer ? (Math.sin(time / 200 + 1) * 0.2 + 0.8) : 1;
            ctx.fillStyle = item2Config ? item2Config.bgColor : '#888';
            ctx.globalAlpha = pulse2;
            ctx.beginPath();
            ctx.arc(item2X, itemY, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText(item2Config ? item2Config.label : '', item2X, itemY + 4);
        }
        
        ctx.fillStyle = '#FFF';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.fillText(label2, item2X, itemY + 32);
    };

    /**
     * 渲染共享订单面板
     */
    self.renderSharedOrderPanel = function(x, y, item1, item2, done1, done2, label, timer) {
        var item1Config = CONFIG.Items[item1];
        var item2Config = CONFIG.Items[item2];

        // 面板背景
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x, y, 200, 45);

        // 队伍标签
        ctx.fillStyle = '#AAA';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'left';
        ctx.fillText(label, x + 5, y + 12);

        // 物品1
        ctx.fillStyle = done1 ? '#4CAF50' : item1Config.bgColor;
        ctx.fillRect(x + 40, y + 5, 35, 35);
        ctx.fillStyle = '#333';
        ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(item1Config.label, x + 57, y + 27);
        if (done1 === true) {
            ctx.fillStyle = '#FFF';
            ctx.fillText('✓', x + 57, y + 40);
        }

        // 加号
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('+', x + 95, y + 27);

        // 物品2
        ctx.fillStyle = done2 ? '#4CAF50' : item2Config.bgColor;
        ctx.fillRect(x + 115, y + 5, 35, 35);
        ctx.fillStyle = '#333';
        ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
        ctx.fillText(item2Config.label, x + 132, y + 27);
        if (done2 === true) {
            ctx.fillStyle = '#FFF';
            ctx.fillText('✓', x + 132, y + 40);
        }

        // 奖励提示
        ctx.fillStyle = '#FFD700';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'right';
        ctx.fillText('+90%', x + 195, y + 40);
    };

    /**
     * 渲染顶部UI
     */
    self.renderTopUI = function() {
        var screenWidth = CONFIG.Screen.width;

        // 时间
        var timeStr = Utils.formatTime(Game2v2.gameTimer);
        ctx.fillStyle = Game2v2.isSprintPhase ? '#FFD700' : '#FFF';
        ctx.font = 'bold 28px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(timeStr, screenWidth / 2, 35);

        // VS标记
        ctx.fillStyle = '#FF6B35';
        ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('VS', screenWidth / 2, CONFIG.Screen.height / 2 + 5);
    };

    /**
     * 渲染队伍分数
     */
    self.renderTeamScores = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var scores = Game2v2.teamScores;

        // 我方总分（底部）
        ctx.fillStyle = '#3498DB';
        ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'left';
        ctx.fillText('我方: $' + scores.player.total, 20, screenHeight - 50);

        ctx.fillStyle = '#AAA';
        ctx.font = '12px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('玩家:$' + scores.player.playerContrib + ' 队友:$' + scores.player.allyContrib, 
            20, screenHeight - 30);

        // 敌方总分（顶部）
        ctx.fillStyle = '#E74C3C';
        ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'right';
        ctx.fillText('敌方: $' + scores.enemy.total, screenWidth - 20, 60);
    };

    /**
     * 渲染冲刺阶段指示器
     */
    self.renderSprintIndicator = function() {
        ctx.fillStyle = 'rgba(255, 215, 0, 0.2)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, 50);

        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('⚡ 冲刺阶段 - 小费×1.5 ⚡', CONFIG.Screen.width / 2, 65);
    };

    /**
     * 渲染倒计时
     */
    self.renderCountdown = function() {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);

        var count = Math.ceil(Game2v2.countdownTimer);
        ctx.fillStyle = colors.primary;
        ctx.font = 'bold 100px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(count > 0 ? count : 'GO!', CONFIG.Screen.width / 2, CONFIG.Screen.height / 2);
    };

    /**
     * 渲染游戏结束
     */
    self.renderGameOver = function() {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);

        var result = Game2v2.getResult();
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;

        // 结果标题
        var titleText, titleColor;
        if (result.winner === 'player') {
            titleText = '🎉 我方胜利! 🎉';
            titleColor = '#4CAF50';
        } else if (result.winner === 'enemy') {
            titleText = '😢 敌方胜利 😢';
            titleColor = '#F44336';
        } else {
            titleText = '🤝 平局 🤝';
            titleColor = '#FFC107';
        }

        ctx.fillStyle = titleColor;
        ctx.font = 'bold 40px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(titleText, centerX, centerY - 100);

        // 分数对比
        ctx.fillStyle = '#FFF';
        ctx.font = '24px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('我方总营业额: $' + result.playerTeam.total, centerX, centerY - 30);
        ctx.fillStyle = '#AAA';
        ctx.font = '16px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('(玩家:$' + result.playerTeam.playerContrib + ' 队友:$' + result.playerTeam.allyContrib + ')', 
            centerX, centerY);

        ctx.fillStyle = '#FFF';
        ctx.font = '24px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('敌方总营业额: $' + result.enemyTeam.total, centerX, centerY + 50);

        // 重新开始提示
        ctx.font = '20px ' + CONFIG.UI.fonts.primary;
        ctx.fillStyle = colors.secondary;
        ctx.fillText('点击屏幕重新开始', centerX, centerY + 130);
    };

    /**
     * 渲染迷你进度条
     */
    self.renderMiniProgress = function(x, y, width, height, progress, color) {
        ctx.fillStyle = '#333';
        ctx.fillRect(x, y, width, height);
        if (progress > 0) {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, width * progress, height);
        }
    };

    return self;
})();

