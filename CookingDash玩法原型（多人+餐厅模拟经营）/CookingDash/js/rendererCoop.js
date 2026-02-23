/**
 * CookingDash 合作模式渲染器
 * 渲染7x5地图、两个队伍、飞行菜品等
 */

var RendererCoop = (function() {
    var self = {};
    var canvas = null;
    var ctx = null;

    self.init = function(c) {
        canvas = c;
        ctx = canvas.getContext('2d');
    };

    self.render = function() {
        self.clear();
        
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var halfHeight = screenHeight * CONFIG.Screen.splitRatio;
        
        // 渲染敌方区域（上半屏）
        ctx.save();
        ctx.translate(0, 0);
        self.renderTeamArea(GameCoop.enemyTeam, 0, halfHeight, true);
        ctx.restore();
        
        // 渲染分割线
        ctx.fillStyle = '#333';
        ctx.fillRect(0, halfHeight - 3, screenWidth, 6);
        
        // 渲染我方区域（下半屏）
        ctx.save();
        ctx.translate(0, halfHeight);
        self.renderTeamArea(GameCoop.playerTeam, 0, halfHeight, false);
        ctx.restore();
        
        // 渲染全局UI
        self.renderGlobalUI();
        
        // 渲染飞行菜品（全屏）
        self.renderFlyingItems();
        
        // 渲染飞行金币（全屏）
        self.renderFlyingCoins();
    };

    self.clear = function() {
        ctx.fillStyle = CONFIG.UI.colors.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    /**
     * 渲染队伍区域
     */
    self.renderTeamArea = function(team, offsetY, areaHeight, isEnemy) {
        var config = CONFIG.ModeCoop;
        var mapConfig = config.map;
        var cellSize = mapConfig.cellSize;
        
        // 渲染网格背景
        self.renderGrid(mapConfig, isEnemy);
        
        // 渲染设施
        for (var i = 0; i < team.stations.length; i++) {
            self.renderStation(team.stations[i], team, isEnemy);
        }
        
        // 渲染共享订单区域
        self.renderSharedOrderSlot(mapConfig, isEnemy);
        
        // 渲染玩家
        self.renderPlayer(team.playerA, isEnemy, 'A');
        self.renderPlayer(team.playerB, isEnemy, 'B');
        
        // 渲染金币和时间
        self.renderTeamInfo(team, areaHeight, isEnemy);
        
        // 渲染道具按钮（只对玩家方）
        if (!isEnemy) {
            self.renderPowerupButtons(team, areaHeight);
        }
    };

    /**
     * 渲染网格
     */
    self.renderGrid = function(mapConfig, isEnemy) {
        var cellSize = mapConfig.cellSize;
        var colors = CONFIG.ModeCoop.zoneColors;
        
        for (var row = 1; row <= mapConfig.gridSize.rows; row++) {
            for (var col = 1; col <= mapConfig.gridSize.cols; col++) {
                var x = mapConfig.offsetX + (col - 1) * cellSize;
                var y = mapConfig.offsetY + (row - 1) * cellSize;
                
                var cellColor = '#333';  // 默认暗色
                
                // 第一行：顾客区域
                if (row === 1) {
                    if (col <= 3) {
                        cellColor = colors.A;  // 绿色（A区顾客）
                    } else if (col === 4) {
                        cellColor = colors.shared;  // 黑色（共享订单）
                    } else {
                        cellColor = colors.B;  // 蓝色（B区顾客）
                    }
                }
                // 可行走区域
                else if (GameCoop.isWalkable(col, row)) {
                    cellColor = colors.walkable;  // 橙色
                }
                // 预制菜区
                else if ((col === 3 && row === 3) || (col === 5 && row === 3)) {
                    cellColor = colors.prep;  // 紫色
                }
                // 垃圾桶
                else if (col === 4 && row === 3) {
                    cellColor = colors.trash;  // 白色
                }
                // 功能区
                else {
                    cellColor = colors.function;  // 黄色
                }
                
                ctx.fillStyle = cellColor;
                ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
                
                // 网格边框
                ctx.strokeStyle = 'rgba(0,0,0,0.3)';
                ctx.lineWidth = 1;
                ctx.strokeRect(x, y, cellSize - 2, cellSize - 2);
            }
        }
    };

    /**
     * 渲染设施
     */
    self.renderStation = function(station, team, isEnemy) {
        var mapConfig = CONFIG.ModeCoop.map;
        var cellSize = mapConfig.cellSize;
        var x = mapConfig.offsetX + (station.col - 1) * cellSize;
        var y = mapConfig.offsetY + (station.row - 1) * cellSize;
        
        switch (station.type) {
            case 'table':
                self.renderTable(station, x, y, cellSize, team, isEnemy);
                break;
            case 'grill':
                self.renderGrill(station, x, y, cellSize, isEnemy);
                break;
            case 'choppingBoard':
                self.renderChoppingBoard(station, x, y, cellSize, isEnemy);
                break;
            case 'source':
                self.renderSource(station, x, y, cellSize);
                break;
            case 'trash':
                self.renderTrash(station, x, y, cellSize);
                break;
            case 'prepArea':
                self.renderPrepArea(station, x, y, cellSize);
                break;
        }
    };

    /**
     * 渲染餐桌
     */
    self.renderTable = function(station, x, y, cellSize, team, isEnemy) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;
        
        // 餐桌背景
        ctx.fillStyle = '#8D6E63';
        ctx.fillRect(x + 10, y + 40, cellSize - 22, cellSize - 50);
        
        var player = station.zone === 'A' ? team.playerA : team.playerB;
        var showOrder = !isEnemy || !player.isBlinded;
        
        if (station.state === 'ordering') {
            // 顾客头像
            ctx.fillStyle = '#FFE0B2';
            ctx.beginPath();
            ctx.arc(cx, y + 25, 15, 0, Math.PI * 2);
            ctx.fill();
            
            // 表情
            var remainingSec = Math.ceil(station.patienceTimer);
            ctx.fillStyle = '#333';
            ctx.font = '14px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            if (remainingSec <= 3) {
                ctx.fillText('😠', cx, y + 30);
            } else if (remainingSec <= 5) {
                ctx.fillText('😟', cx, y + 30);
            } else {
                ctx.fillText('😊', cx, y + 30);
            }
            
            // 订单需求
            if (showOrder && station.order) {
                var itemConfig = CONFIG.Items[station.order.requiredItem];
                ctx.fillStyle = itemConfig.bgColor;
                ctx.beginPath();
                ctx.arc(cx, y + 55, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#333';
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.fillText(itemConfig.label, cx, y + 59);
            }
            
            // 耐心条
            if (showOrder) {
                var progress = 1 - station.getPatienceProgress();
                var barWidth = cellSize - 20;
                var barHeight = 6;
                var barX = x + 10;
                var barY = y + cellSize - 12;
                
                ctx.fillStyle = '#333';
                ctx.fillRect(barX, barY, barWidth, barHeight);
                ctx.fillStyle = station.getPatienceColor();
                ctx.fillRect(barX, barY, barWidth * progress, barHeight);
                
                // 剩余秒数
                if (remainingSec <= 5) {
                    ctx.fillStyle = Math.floor(Date.now() / 300) % 2 === 0 ? '#FF0000' : '#FFF';
                    ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                    ctx.textAlign = 'right';
                    ctx.fillText(remainingSec + 's', x + cellSize - 5, barY - 2);
                }
            }
            
        } else if (station.state === 'eating') {
            ctx.fillStyle = '#FFE0B2';
            ctx.beginPath();
            ctx.arc(cx, y + 30, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#333';
            ctx.font = '14px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('😋', cx, y + 35);
            
        } else if (station.state === 'money') {
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(cx, y + 35, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#333';
            ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('$' + station.moneyAmount, cx, y + 40);
            
            // 闪烁提示
            if (!isEnemy && Math.floor(Date.now() / 400) % 2 === 0) {
                ctx.fillStyle = '#FFF';
                ctx.font = '10px ' + CONFIG.UI.fonts.primary;
                ctx.fillText('点击', cx, y + 58);
            }
        }
        
        // 区域标识
        ctx.fillStyle = station.zone === 'A' ? '#4CAF50' : '#2196F3';
        ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(station.zone + (station.tableIndex + 1), cx, y + cellSize - 2);
    };

    /**
     * 渲染烤架
     */
    self.renderGrill = function(station, x, y, cellSize, isEnemy) {
        var cx = x + cellSize / 2;
        
        // 背景
        ctx.fillStyle = '#FF6B35';
        ctx.fillRect(x + 8, y + 20, cellSize - 18, cellSize - 35);
        
        // 烤架条纹
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        for (var i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(x + 12, y + 30 + i * 15);
            ctx.lineTo(x + cellSize - 14, y + 30 + i * 15);
            ctx.stroke();
        }
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('烤架' + (station.zone || ''), cx, y + cellSize - 5);
        
        // 物品和进度
        if (station.state !== 'empty') {
            var itemId = station.state === 'processing' ? station.config.inputItem :
                        station.state === 'ready' ? station.config.outputItem :
                        station.config.burntItem;
            
            self.renderItemIcon(cx, y + 45, 18, itemId);
            
            if (station.state === 'processing') {
                var progress = station.getProgress();
                self.renderProgressBar(x + 8, y + 5, cellSize - 18, 8, progress, '#4CAF50');
                var sec = Math.ceil(station.processTime * (1 - progress));
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.fillText(sec + 's', cx, y + 18);
            } else if (station.state === 'ready') {
                var burnProgress = station.getBurnProgress();
                var burnRemaining = Math.ceil(station.burnDelay * (1 - burnProgress));
                var barColor = burnRemaining <= 2 ? '#FF0000' : '#F44336';
                self.renderProgressBar(x + 8, y + 5, cellSize - 18, 8, 1 - burnProgress, barColor);
                
                if (burnRemaining <= 2) {
                    ctx.fillStyle = Math.floor(Date.now() / 200) % 2 === 0 ? '#FF0000' : '#FFF';
                } else {
                    ctx.fillStyle = '#FFF';
                }
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.fillText(burnRemaining + 's', cx, y + 18);
            }
        }
    };

    /**
     * 渲染切菜板
     */
    self.renderChoppingBoard = function(station, x, y, cellSize, isEnemy) {
        var cx = x + cellSize / 2;
        
        // 背景
        ctx.fillStyle = '#8D6E63';
        ctx.fillRect(x + 8, y + 20, cellSize - 18, cellSize - 35);
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 11px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('切菜板' + (station.zone || ''), cx, y + cellSize - 5);
        
        // 物品和进度
        if (station.state !== 'empty') {
            var itemId = station.state === 'processing' ? station.config.inputItem :
                        station.config.outputItem;
            
            self.renderItemIcon(cx, y + 45, 18, itemId);
            
            if (station.state === 'processing') {
                var progress = station.getProgress();
                self.renderProgressBar(x + 8, y + 5, cellSize - 18, 8, progress, '#4CAF50');
                var sec = Math.ceil(station.processTime * (1 - progress));
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.fillText(sec + 's', cx, y + 18);
            }
        }
    };

    /**
     * 渲染原料站
     */
    self.renderSource = function(station, x, y, cellSize) {
        var cx = x + cellSize / 2;
        var itemConfig = CONFIG.Items[station.outputItem];
        
        // 背景
        ctx.fillStyle = itemConfig.bgColor;
        ctx.fillRect(x + 5, y + 5, cellSize - 12, cellSize - 12);
        
        // 物品图标
        self.renderItemIcon(cx, y + cellSize / 2, 25, station.outputItem);
        
        // 标签
        ctx.fillStyle = '#333';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(itemConfig.label, cx, y + cellSize - 8);
    };

    /**
     * 渲染垃圾桶
     */
    self.renderTrash = function(station, x, y, cellSize) {
        var cx = x + cellSize / 2;
        
        // 背景
        ctx.fillStyle = '#ECEFF1';
        ctx.fillRect(x + 5, y + 5, cellSize - 12, cellSize - 12);
        
        // 图标
        ctx.fillStyle = '#607D8B';
        ctx.font = '30px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('🗑️', cx, y + cellSize / 2 + 10);
        
        // 标签
        ctx.fillStyle = '#333';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('垃圾桶', cx, y + cellSize - 5);
    };

    /**
     * 渲染预制菜区
     */
    self.renderPrepArea = function(station, x, y, cellSize) {
        var cx = x + cellSize / 2;
        
        // 背景
        ctx.fillStyle = '#9C27B0';
        ctx.fillRect(x + 5, y + 5, cellSize - 12, cellSize - 12);
        
        // 边框
        ctx.strokeStyle = '#E1BEE7';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, cellSize - 12, cellSize - 12);
        
        // 存储的物品
        if (station.storedItem) {
            self.renderItemIcon(cx, y + cellSize / 2 - 5, 22, station.storedItem);
        } else {
            // 空槽位提示
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '12px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('预制菜', cx, y + cellSize / 2);
        }
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('预制区', cx, y + cellSize - 8);
    };

    /**
     * 渲染共享订单槽位
     */
    self.renderSharedOrderSlot = function(mapConfig, isEnemy) {
        var cellSize = mapConfig.cellSize;
        var x = mapConfig.offsetX + 3 * cellSize;  // 第4列
        var y = mapConfig.offsetY;
        
        var so = GameCoop.sharedOrder;
        
        // 背景
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
        
        if (so.active) {
            // 边框闪烁
            var flash = Math.floor(Date.now() / 200) % 2 === 0;
            ctx.strokeStyle = flash ? '#FFD700' : '#FF6B35';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 2, y + 2, cellSize - 6, cellSize - 6);
            
            // 标题
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            var cx = x + cellSize / 2;
            ctx.fillText('共享订单', cx, y + 15);
            
            // 显示需要的物品
            var itemA = isEnemy ? so.enemyOrder.playerAItem : so.playerAItem;
            var itemB = isEnemy ? so.enemyOrder.playerBItem : so.playerBItem;
            var doneA = isEnemy ? so.enemyOrder.playerACompleted : so.playerACompleted;
            var doneB = isEnemy ? so.enemyOrder.playerBCompleted : so.playerBCompleted;
            
            // A的物品
            if (doneA) {
                ctx.fillStyle = '#4CAF50';
                ctx.fillText('✓', cx - 20, y + 50);
            } else {
                self.renderItemIcon(cx - 20, y + 45, 15, itemA);
            }
            
            // B的物品
            if (doneB) {
                ctx.fillStyle = '#4CAF50';
                ctx.fillText('✓', cx + 20, y + 50);
            } else {
                self.renderItemIcon(cx + 20, y + 45, 15, itemB);
            }
            
            // 倒计时
            var timerColor = so.timer <= 5 ? '#FF0000' : '#FFF';
            ctx.fillStyle = timerColor;
            ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(Math.ceil(so.timer) + 's', cx, y + cellSize - 8);
        } else {
            // 未激活
            ctx.fillStyle = '#666';
            ctx.font = '10px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('共享订单', x + cellSize / 2, y + cellSize / 2);
        }
    };

    /**
     * 渲染玩家
     */
    self.renderPlayer = function(player, isEnemy, zone) {
        var px = player.x;
        var py = player.y;
        var size = 50;
        
        // 手持物品
        var handSize = 20;
        var handOffset = 28;
        var shakeOffset = { x: 0, y: 0 };
        if (!isEnemy && !player.isAI) {
            shakeOffset = EffectsManager.getShakeOffset('playerHands');
        }
        
        // 左手
        self.renderHandSlot(px - handOffset + shakeOffset.x, py + shakeOffset.y, handSize, player.inventory[0]);
        // 右手
        self.renderHandSlot(px + handOffset + shakeOffset.x, py + shakeOffset.y, handSize, player.inventory[1]);
        
        // 身体
        var bodyColor = zone === 'A' ? '#4CAF50' : '#2196F3';
        if (isEnemy) {
            bodyColor = zone === 'A' ? '#F44336' : '#E91E63';
        }
        
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.arc(px, py, size / 2 - 5, 0, Math.PI * 2);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = isEnemy ? '#B71C1C' : '#1565C0';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 脸
        ctx.fillStyle = '#FFE0B2';
        ctx.beginPath();
        ctx.arc(px, py - 3, 14, 0, Math.PI * 2);
        ctx.fill();
        
        // 眼睛
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(px - 5, py - 5, 2, 0, Math.PI * 2);
        ctx.arc(px + 5, py - 5, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 区域标识
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(zone, px, py + size / 2 + 12);
        
        // 冰冻效果
        if (player.isFrozen) {
            ctx.fillStyle = 'rgba(0, 188, 212, 0.5)';
            ctx.beginPath();
            ctx.arc(px, py, size / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = '20px ' + CONFIG.UI.fonts.primary;
            ctx.fillText('❄️', px, py + 5);
        }
    };

    /**
     * 渲染手持槽位
     */
    self.renderHandSlot = function(x, y, size, itemId) {
        // 槽位背景
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(x, y, size / 2 + 2, 0, Math.PI * 2);
        ctx.fill();
        
        if (itemId) {
            self.renderItemIcon(x, y, size / 2, itemId);
        }
    };

    /**
     * 渲染物品图标
     */
    self.renderItemIcon = function(x, y, radius, itemId) {
        var itemConfig = CONFIG.Items[itemId];
        if (!itemConfig) return;
        
        ctx.fillStyle = itemConfig.bgColor;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#333';
        ctx.font = 'bold ' + Math.max(8, radius * 0.7) + 'px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(itemConfig.label, x, y);
        ctx.textBaseline = 'alphabetic';
    };

    /**
     * 渲染进度条
     */
    self.renderProgressBar = function(x, y, width, height, progress, color) {
        ctx.fillStyle = '#333';
        ctx.fillRect(x, y, width, height);
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width * Math.max(0, Math.min(1, progress)), height);
    };

    /**
     * 渲染队伍信息
     */
    self.renderTeamInfo = function(team, areaHeight, isEnemy) {
        var screenWidth = CONFIG.Screen.width;
        
        // 金币
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'left';
        ctx.fillText('$' + team.money, 20, 30);
        
        // 队伍标签
        ctx.fillStyle = isEnemy ? '#E74C3C' : '#3498DB';
        ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'right';
        ctx.fillText(isEnemy ? '敌方' : '我方', screenWidth - 20, 30);
    };

    /**
     * 渲染道具按钮
     */
    self.renderPowerupButtons = function(team, areaHeight) {
        var screenWidth = CONFIG.Screen.width;
        var buttonSize = 70;
        var buttonY = areaHeight - 90;
        var padding = 20;
        
        // 冰冻按钮
        self.renderPowerupButton(
            padding, buttonY, buttonSize,
            '❄️', '冰冻',
            team.freezeCooldown,
            CONFIG.Powerups.Freeze.cooldown
        );
        
        // 辣椒按钮
        self.renderPowerupButton(
            screenWidth - padding - buttonSize, buttonY, buttonSize,
            '🌶️', '辣椒',
            team.chiliCooldown,
            CONFIG.Powerups.Chili.cooldown
        );
    };

    self.renderPowerupButton = function(x, y, size, icon, label, cooldown, maxCooldown) {
        var isReady = cooldown <= 0;
        
        // 背景
        ctx.fillStyle = isReady ? 'rgba(255,255,255,0.9)' : 'rgba(100,100,100,0.7)';
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = isReady ? '#FFD700' : '#666';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 图标
        ctx.font = '28px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(icon, x + size / 2, y + size / 2 + 8);
        
        // 冷却遮罩
        if (!isReady) {
            var progress = cooldown / maxCooldown;
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.beginPath();
            ctx.moveTo(x + size / 2, y + size / 2);
            ctx.arc(x + size / 2, y + size / 2, size / 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
            ctx.closePath();
            ctx.fill();
            
            // 冷却时间
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(Math.ceil(cooldown) + 's', x + size / 2, y + size + 15);
        }
        
        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.fillText(label, x + size / 2, y - 5);
    };

    /**
     * 渲染全局UI
     */
    self.renderGlobalUI = function() {
        var screenWidth = CONFIG.Screen.width;
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        // 游戏时间
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 24px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(Math.ceil(GameCoop.gameTimer) + 's', screenWidth / 2, halfHeight + 25);
        
        // 游戏状态
        if (GameCoop.state === 'countdown') {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, screenWidth, CONFIG.Screen.height);
            
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 80px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(Math.ceil(GameCoop.countdownTimer), screenWidth / 2, CONFIG.Screen.height / 2);
        } else if (GameCoop.state === 'gameover') {
            self.renderGameOver();
        }
    };

    /**
     * 渲染飞行菜品
     */
    self.renderFlyingItems = function() {
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        for (var i = 0; i < GameCoop.flyingItems.length; i++) {
            var fly = GameCoop.flyingItems[i];
            var t = fly.progress;
            
            // 计算当前位置（贝塞尔曲线）
            var offsetY = fly.team === GameCoop.playerTeam ? halfHeight : 0;
            var curX = fly.startX + (fly.endX - fly.startX) * t;
            var curY = offsetY + fly.startY + (fly.endY - fly.startY) * t - Math.sin(t * Math.PI) * 50;
            
            // 绘制飞行物品
            self.renderItemIcon(curX, curY, 20, fly.item);
            
            // 轨迹特效
            ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
            ctx.beginPath();
            ctx.arc(curX, curY, 25, 0, Math.PI * 2);
            ctx.fill();
        }
    };
    
    /**
     * 渲染飞行金币
     */
    self.renderFlyingCoins = function() {
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        for (var i = 0; i < GameCoop.flyingCoins.length; i++) {
            var coin = GameCoop.flyingCoins[i];
            var t = coin.progress;
            
            // 计算当前位置（贝塞尔曲线，向上拱起）
            var offsetY = coin.team === GameCoop.playerTeam ? halfHeight : 0;
            var curX = coin.startX + (coin.endX - coin.startX) * t;
            var curY = offsetY + coin.startY + (coin.endY - coin.startY) * t - Math.sin(t * Math.PI) * 80;
            
            // 绘制金币
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(curX, curY, 15, 0, Math.PI * 2);
            ctx.fill();
            
            // 金币边框
            ctx.strokeStyle = '#FFA500';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 金额文字
            ctx.fillStyle = '#333';
            ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$' + coin.amount, curX, curY);
            ctx.textBaseline = 'alphabetic';
            
            // 轨迹光晕
            ctx.fillStyle = 'rgba(255, 215, 0, 0.2)';
            ctx.beginPath();
            ctx.arc(curX, curY, 25, 0, Math.PI * 2);
            ctx.fill();
        }
    };

    /**
     * 渲染游戏结束
     */
    self.renderGameOver = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        
        // 遮罩
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        var result = GameCoop.getResult();
        
        // 结果标题
        ctx.fillStyle = result.winner === 'player' ? '#4CAF50' : 
                       result.winner === 'enemy' ? '#F44336' : '#FFC107';
        ctx.font = 'bold 48px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        
        var title = result.winner === 'player' ? '🎉 胜利!' :
                   result.winner === 'enemy' ? '😢 失败' : '🤝 平局';
        ctx.fillText(title, screenWidth / 2, screenHeight / 2 - 60);
        
        // 分数
        ctx.fillStyle = '#FFF';
        ctx.font = '24px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('我方: $' + result.playerMoney, screenWidth / 2, screenHeight / 2);
        ctx.fillText('敌方: $' + result.enemyMoney, screenWidth / 2, screenHeight / 2 + 40);
        
        // 提示
        ctx.fillStyle = '#999';
        ctx.font = '18px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('点击返回菜单', screenWidth / 2, screenHeight / 2 + 100);
    };

    return self;
})();

