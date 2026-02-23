/**
 * CookingDash 渲染系统
 * 负责绘制所有游戏元素到Canvas
 */

var Renderer = (function() {
    var self = {};

    // Canvas相关
    var canvas = null;
    var ctx = null;

    // 颜色配置
    var colors = null;

    /**
     * 初始化渲染器
     * @param {HTMLCanvasElement} canvasElement Canvas元素
     */
    self.init = function(canvasElement) {
        canvas = canvasElement;
        ctx = canvas.getContext('2d');
        colors = CONFIG.UI.colors;
    };

    /**
     * 清空画布
     */
    self.clear = function() {
        ctx.fillStyle = colors.background;
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);
    };

    /**
     * 渲染整个游戏画面
     */
    self.render = function() {
        self.clear();

        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;

        // 绘制上半屏（对手区域）
        ctx.save();
        ctx.translate(0, 0);
        self.renderGameArea(Game.opponent, Game.opponentStations, true);
        ctx.restore();

        // 绘制分隔线
        ctx.strokeStyle = colors.primary;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, halfHeight);
        ctx.lineTo(CONFIG.Screen.width, halfHeight);
        ctx.stroke();

        // 绘制下半屏（玩家区域）
        ctx.save();
        ctx.translate(0, halfHeight);
        self.renderGameArea(Game.player, Game.playerStations, false);
        ctx.restore();

        // 绘制顶部UI（时间、分数）
        self.renderTopUI();

        // 绘制游戏状态覆盖层
        if (Game.state === 'countdown') {
            self.renderCountdown();
        } else if (Game.state === 'gameover') {
            self.renderGameOver();
        }

        // 如果玩家被冰冻，显示冰冻效果
        if (Game.player.isFrozen) {
            self.renderFreezeEffect(true);
        }
        if (Game.opponent.isFrozen) {
            self.renderFreezeEffect(false);
        }
    };

    /**
     * 渲染游戏区域（单个玩家的区域）
     * @param {Player} player 玩家实例
     * @param {array} stations 设施列表
     * @param {boolean} isOpponent 是否是对手区域
     */
    self.renderGameArea = function(player, stations, isOpponent) {
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;

        // 绘制背景
        ctx.fillStyle = isOpponent ? '#3D4852' : '#2D3436';
        ctx.fillRect(0, 0, CONFIG.Screen.width, halfHeight);

        // 绘制网格
        self.renderGrid();

        // 绘制设施
        for (var i = 0; i < stations.length; i++) {
            self.renderStation(stations[i], isOpponent, player);
        }

        // 绘制玩家
        self.renderPlayer(player, isOpponent);

        // 绘制玩家物品栏
        self.renderInventory(player, isOpponent);

        // 绘制金钱
        self.renderMoney(player, isOpponent);

        // 绘制道具按钮（仅玩家区域）
        if (!isOpponent) {
            self.renderPowerupButtons(player);
        }
    };

    /**
     * 绘制网格
     */
    self.renderGrid = function() {
        var cellSize = CONFIG.Map.cellSize;
        var offsetX = CONFIG.Map.offsetX;
        var offsetY = CONFIG.Map.offsetY;
        var gridSize = CONFIG.Map.gridSize;

        // 绘制可行走区域
        ctx.fillStyle = Utils.hexToRgba(colors.walkable, 0.3);
        var walkable = CONFIG.Map.walkableCells;
        for (var i = 0; i < walkable.length; i++) {
            var col = walkable[i][0];
            var row = walkable[i][1];
            var x = offsetX + (col - 1) * cellSize;
            var y = offsetY + (row - 1) * cellSize;
            ctx.fillRect(x, y, cellSize, cellSize);
        }

        // 绘制网格线
        ctx.strokeStyle = Utils.hexToRgba('#FFFFFF', 0.2);
        ctx.lineWidth = 1;
        for (var c = 0; c <= gridSize; c++) {
            // 垂直线
            ctx.beginPath();
            ctx.moveTo(offsetX + c * cellSize, offsetY);
            ctx.lineTo(offsetX + c * cellSize, offsetY + gridSize * cellSize);
            ctx.stroke();
            // 水平线
            ctx.beginPath();
            ctx.moveTo(offsetX, offsetY + c * cellSize);
            ctx.lineTo(offsetX + gridSize * cellSize, offsetY + c * cellSize);
            ctx.stroke();
        }
    };

    /**
     * 绘制设施
     * @param {Station} station 设施实例
     * @param {boolean} isOpponent 是否是对手区域
     * @param {Player} player 对应的玩家实例
     */
    self.renderStation = function(station, isOpponent, player) {
        var cellSize = CONFIG.Map.cellSize;
        var offsetX = CONFIG.Map.offsetX;
        var offsetY = CONFIG.Map.offsetY;
        var x = offsetX + (station.col - 1) * cellSize;
        var y = offsetY + (station.row - 1) * cellSize;
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 设施背景
        ctx.fillStyle = colors.station;
        self.drawRoundedRect(x + 4, y + 4, cellSize - 8, cellSize - 8, 8);

        // 根据设施类型绘制
        switch (station.type) {
            case 'grill':
                self.renderGrill(station, x, y, cellSize, isOpponent, player);
                break;
            case 'choppingBoard':
                self.renderChoppingBoard(station, x, y, cellSize, isOpponent, player);
                break;
            case 'source':
                self.renderSource(station, x, y, cellSize);
                break;
            case 'trash':
                self.renderTrash(x, y, cellSize);
                break;
            case 'table':
                self.renderTable(station, x, y, cellSize, isOpponent, player);
                break;
        }
    };

    /**
     * 绘制烤架
     */
    self.renderGrill = function(station, x, y, cellSize, isOpponent, player) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 烤架背景
        ctx.fillStyle = '#FF6B35';
        ctx.fillRect(x + 15, y + 25, cellSize - 30, cellSize - 50);

        // 烤架条纹
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 3;
        for (var i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(x + 20, y + 35 + i * 12);
            ctx.lineTo(x + cellSize - 20, y + 35 + i * 12);
            ctx.stroke();
        }

        // 底部标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('烤架', cx, y + cellSize - 8);

        // 如果有物品或在加工，显示物品图标
        if (station.state !== 'empty') {
            // 确定当前物品
            var itemId = station.currentItem;
            if (station.state === 'processing') {
                itemId = station.config.inputItem;  // 加工中显示原料
            } else if (station.state === 'ready') {
                itemId = station.config.outputItem; // 完成显示成品
            } else if (station.state === 'burnt') {
                itemId = station.config.burntItem;  // 烧焦显示焦品
            }

            // 绘制物品图标
            if (itemId) {
                self.renderItemIcon(cx, cy - 5, 22, itemId);
            }

            // 绘制进度条
            if (station.state === 'processing') {
                var progress = station.getProgress();
                self.renderProgressBar(x + 10, y + 5, cellSize - 20, 8, progress, '#4CAF50');
                
                // 显示加工倒计时
                var remainingSec = Math.ceil(station.processTime * (1 - progress));
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'center';
                ctx.fillText(remainingSec + 's', cx, y + 18);
                
            } else if (station.state === 'ready') {
                // 烧焦倒计时（红色警告条）
                var burnProgress = station.getBurnProgress();
                var burnRemaining = Math.ceil(station.burnDelay * (1 - burnProgress));
                
                // 进度条颜色根据剩余时间变化
                var barColor = burnRemaining <= 2 ? '#FF0000' : '#F44336';
                self.renderProgressBar(x + 10, y + 5, cellSize - 20, 8, 1 - burnProgress, barColor);
                
                // 倒计时数字（闪烁）
                if (burnRemaining <= 2) {
                    ctx.fillStyle = Math.floor(Date.now() / 200) % 2 === 0 ? '#FF0000' : '#FFF';
                } else {
                    ctx.fillStyle = '#FFF';
                }
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'center';
                ctx.fillText(burnRemaining + 's', cx, y + 18);
                
                // 警告感叹号（剩余2秒内）
                if (burnRemaining <= 2 && !isOpponent) {
                    var warningFlash = Math.floor(Date.now() / 150) % 2 === 0;
                    ctx.fillStyle = warningFlash ? '#FF0000' : '#FF6600';
                    ctx.beginPath();
                    ctx.arc(x + cellSize - 8, y + 8, 10, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#FFF';
                    ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
                    ctx.fillText('!', x + cellSize - 8, y + 13);
                }
            }
        }
    };

    /**
     * 绘制切菜板
     */
    self.renderChoppingBoard = function(station, x, y, cellSize, isOpponent, player) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 切菜板背景
        ctx.fillStyle = '#8D6E63';
        self.drawRoundedRect(x + 15, y + 20, cellSize - 30, cellSize - 45, 5);

        // 刀的图标（右侧）
        ctx.fillStyle = '#B0BEC5';
        ctx.fillRect(x + cellSize - 35, y + 30, 6, 35);
        ctx.fillStyle = '#795548';
        ctx.fillRect(x + cellSize - 38, y + 58, 12, 12);

        // 底部标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('切菜板', cx, y + cellSize - 8);

        // 如果有物品，显示物品图标
        if (station.state !== 'empty') {
            var itemId = station.currentItem;
            if (station.state === 'processing') {
                itemId = station.config.inputItem;  // 加工中显示原料
            } else if (station.state === 'ready') {
                itemId = station.config.outputItem; // 完成显示成品
            }

            // 绘制物品图标（偏左显示，给刀留位置）
            if (itemId) {
                self.renderItemIcon(cx - 15, cy - 5, 22, itemId);
            }

            // 绘制进度条
            if (station.state === 'processing') {
                var progress = station.getProgress();
                self.renderProgressBar(x + 10, y + 5, cellSize - 20, 8, progress, '#4CAF50');
            }
        }
    };

    /**
     * 绘制原料台
     */
    self.renderSource = function(station, x, y, cellSize) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;
        var itemConfig = CONFIG.Items[station.outputItem];

        // 原料台背景
        ctx.fillStyle = '#78909C';
        self.drawRoundedRect(x + 10, y + 10, cellSize - 20, cellSize - 30, 8);

        // 原料图标（带文字）
        self.renderItemIcon(cx, cy - 5, 28, station.outputItem);

        // 底部标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('原料台', cx, y + cellSize - 8);
    };

    /**
     * 绘制垃圾桶
     */
    self.renderTrash = function(x, y, cellSize) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 垃圾桶主体
        ctx.fillStyle = '#546E7A';
        ctx.fillRect(x + 25, y + 35, cellSize - 50, cellSize - 50);

        // 垃圾桶盖
        ctx.fillStyle = '#37474F';
        ctx.fillRect(x + 20, y + 25, cellSize - 40, 12);

        // 文字
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 14px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('垃圾桶', cx, y + cellSize - 10);
    };

    /**
     * 绘制餐桌/顾客
     */
    self.renderTable = function(station, x, y, cellSize, isOpponent, player) {
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2;

        // 餐桌
        ctx.fillStyle = '#8D6E63';
        self.drawRoundedRect(x + 10, y + 50, cellSize - 20, cellSize - 60, 5);

        // 根据状态绘制
        if (station.state === 'ordering') {
            // 绘制顾客
            ctx.fillStyle = '#FFE0B2';
            ctx.beginPath();
            ctx.arc(cx, y + 30, 20, 0, Math.PI * 2);
            ctx.fill();

            // 顾客表情（根据耐心变化）
            var remainingSec = Math.ceil(station.patienceTimer);
            ctx.fillStyle = '#333';
            ctx.font = '16px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            if (remainingSec <= 3) {
                ctx.fillText('😠', cx, y + 35);  // 生气
            } else if (remainingSec <= 5) {
                ctx.fillText('😟', cx, y + 35);  // 担心
            } else {
                ctx.fillText('😊', cx, y + 35);  // 开心
            }

            // 订单气泡（如果没有被致盲）
            var showOrder = !isOpponent || !player.isBlinded;
            if (showOrder) {
                self.renderOrderBubble(station, cx - 40, y + 5);
            } else {
                // 被致盲时显示问号
                self.renderBlindedBubble(cx - 40, y + 5);
            }

            // 耐心条（如果没有被致盲）
            if (showOrder) {
                var patienceProgress = station.getPatienceProgress();
                var patienceColor = station.getPatienceColor();
                self.renderProgressBar(x + 10, y + cellSize - 15, cellSize - 20, 6, 
                    1 - patienceProgress, patienceColor);
                
                // 剩余秒数
                if (remainingSec <= 5) {
                    ctx.fillStyle = Math.floor(Date.now() / 300) % 2 === 0 ? '#FF0000' : '#FFF';
                } else {
                    ctx.fillStyle = '#FFF';
                }
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.textAlign = 'right';
                ctx.fillText(remainingSec + 's', x + cellSize - 5, y + cellSize - 6);
                
                // 顾客快走警告图标（在餐桌左上角）
                if (remainingSec <= 5 && !isOpponent) {
                    var warningFlash = Math.floor(Date.now() / 200) % 2 === 0;
                    ctx.fillStyle = warningFlash ? '#FF0000' : '#FF6600';
                    ctx.beginPath();
                    ctx.arc(x + 8, y + 8, 12, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#FFF';
                    ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
                    ctx.textAlign = 'center';
                    ctx.fillText('!', x + 8, y + 14);
                }
            } else {
                // 被致盲时显示灰色条
                self.renderProgressBar(x + 10, y + cellSize - 15, cellSize - 20, 6, 0.5, '#666');
            }

        } else if (station.state === 'eating') {
            // 用餐中
            ctx.fillStyle = '#FFE0B2';
            ctx.beginPath();
            ctx.arc(cx, y + 30, 20, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#333';
            ctx.font = '16px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('😋', cx, y + 35);

        } else if (station.state === 'money') {
            // 有钱币（放大+闪烁提示）
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(cx, y + 32, 22, 0, Math.PI * 2);
            ctx.fill();
            
            // 金币边框闪烁
            if (!isOpponent) {
                var coinFlash = Math.floor(Date.now() / 300) % 2 === 0;
                ctx.strokeStyle = coinFlash ? '#FFF' : '#FFA500';
                ctx.lineWidth = 3;
                ctx.stroke();
            }

            ctx.fillStyle = '#333';
            ctx.font = 'bold 16px ' + CONFIG.UI.fonts.primary;
            ctx.textAlign = 'center';
            ctx.fillText('$' + station.moneyAmount, cx, y + 38);
            
            // 点击收取提示（闪烁）
            if (!isOpponent && Math.floor(Date.now() / 400) % 2 === 0) {
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 10px ' + CONFIG.UI.fonts.primary;
                ctx.fillText('点击收取', cx, y + 55);
            }
        }

        // 座位编号
        ctx.fillStyle = '#FFF';
        ctx.font = '10px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('座位' + (station.tableIndex + 1), cx, y + cellSize - 3);
    };

    /**
     * 绘制订单气泡
     */
    self.renderOrderBubble = function(station, x, y) {
        if (!station.order) return;

        // 气泡背景
        ctx.fillStyle = '#FFF';
        self.drawRoundedRect(x, y, 40, 40, 6);

        // 物品图标（带文字）
        self.renderItemIconRect(x + 3, y + 3, 34, station.order.requiredItem);
    };

    /**
     * 绘制致盲状态的气泡
     */
    self.renderBlindedBubble = function(x, y) {
        // 气泡背景
        ctx.fillStyle = '#666';
        self.drawRoundedRect(x, y, 35, 35, 5);

        // 问号
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('?', x + 17, y + 25);
    };

    /**
     * 绘制玩家
     */
    self.renderPlayer = function(player, isOpponent) {
        var size = CONFIG.Player.size;
        var px = player.x;
        var py = player.y;

        // ===== 先绘制两侧的手持物品（带震动效果） =====
        var handSize = 32;        // 手持物品图标大小
        var handOffset = 45;      // 手与身体中心的水平距离
        var handY = py + 5;       // 手的垂直位置（略低于中心）
        
        // 获取震动偏移（只对玩家应用）
        var shakeOffset = { x: 0, y: 0 };
        if (!isOpponent && typeof EffectsManager !== 'undefined') {
            shakeOffset = EffectsManager.getShakeOffset('playerHands');
        }

        // 左手（槽位0）
        var leftHandX = px - handOffset + shakeOffset.x;
        self.renderHandSlot(leftHandX, handY + shakeOffset.y, handSize, player.inventory[0], '左');

        // 右手（槽位1）
        var rightHandX = px + handOffset + shakeOffset.x;
        self.renderHandSlot(rightHandX, handY + shakeOffset.y, handSize, player.inventory[1], '右');

        // ===== 绘制玩家身体 =====
        ctx.fillStyle = isOpponent ? '#E74C3C' : '#3498DB';
        ctx.beginPath();
        ctx.arc(px, py, size / 2 - 5, 0, Math.PI * 2);
        ctx.fill();

        // 边框
        ctx.strokeStyle = isOpponent ? '#C0392B' : '#2980B9';
        ctx.lineWidth = 4;
        ctx.stroke();

        // 玩家脸部
        ctx.fillStyle = '#FFE0B2';
        ctx.beginPath();
        ctx.arc(px, py - 5, 20, 0, Math.PI * 2);
        ctx.fill();

        // 眼睛
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(px - 7, py - 8, 3, 0, Math.PI * 2);
        ctx.arc(px + 7, py - 8, 3, 0, Math.PI * 2);
        ctx.fill();

        // 标签
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 12px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(isOpponent ? '对手' : '你', px, py + size / 2 + 15);
    };

    /**
     * 绘制单个手持槽位（跟随角色）
     * @param {number} x 中心X坐标
     * @param {number} y 中心Y坐标
     * @param {number} size 槽位大小
     * @param {string|null} itemId 物品ID
     * @param {string} handLabel 标签（左/右）
     */
    self.renderHandSlot = function(x, y, size, itemId, handLabel) {
        var halfSize = size / 2;

        // 槽位背景（圆形）
        ctx.fillStyle = Utils.hexToRgba('#FFFFFF', 0.3);
        ctx.beginPath();
        ctx.arc(x, y, halfSize + 2, 0, Math.PI * 2);
        ctx.fill();

        // 槽位边框
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 如果有物品，绘制带文字的物品图标
        if (itemId) {
            self.renderItemIcon(x, y, halfSize - 2, itemId);
        }
    };

    /**
     * 绘制物品图标（带文字标签）
     * @param {number} x 中心X坐标
     * @param {number} y 中心Y坐标
     * @param {number} radius 半径
     * @param {string} itemId 物品ID
     */
    self.renderItemIcon = function(x, y, radius, itemId) {
        var itemConfig = CONFIG.Items[itemId];
        if (!itemConfig) return;

        // 物品背景色
        ctx.fillStyle = itemConfig.bgColor || itemConfig.color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        // 物品边框
        ctx.strokeStyle = itemConfig.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        // 物品文字标签
        var label = itemConfig.label || itemConfig.name;
        var fontSize = Math.max(10, Math.min(radius * 0.7, 14));
        ctx.fillStyle = '#333333';
        ctx.font = 'bold ' + fontSize + 'px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y);
    };

    /**
     * 绘制方形物品图标（用于订单气泡等）
     * @param {number} x 左上角X
     * @param {number} y 左上角Y
     * @param {number} size 尺寸
     * @param {string} itemId 物品ID
     */
    self.renderItemIconRect = function(x, y, size, itemId) {
        var itemConfig = CONFIG.Items[itemId];
        if (!itemConfig) return;

        // 物品背景
        ctx.fillStyle = itemConfig.bgColor || itemConfig.color;
        self.drawRoundedRect(x, y, size, size, 5);

        // 物品边框
        ctx.strokeStyle = itemConfig.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // 物品文字标签
        var label = itemConfig.label || itemConfig.name;
        var fontSize = Math.max(10, Math.min(size * 0.35, 12));
        ctx.fillStyle = '#333333';
        ctx.font = 'bold ' + fontSize + 'px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + size / 2, y + size / 2);
    };

    /**
     * 绘制物品栏（已移至角色两侧，此函数保留为空以保持兼容）
     */
    self.renderInventory = function(player, isOpponent) {
        // 物品栏现在直接显示在角色两侧（renderPlayer中实现）
        // 此函数不再绘制底部固定物品栏
    };

    /**
     * 绘制金钱显示
     */
    self.renderMoney = function(player, isOpponent) {
        var x = isOpponent ? CONFIG.Screen.width - 20 : CONFIG.Screen.width - 20;
        var y = 30;

        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 24px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'right';
        ctx.fillText('$' + player.money, x, y);
    };

    /**
     * 绘制道具按钮
     */
    self.renderPowerupButtons = function(player) {
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        var buttonSize = 80;
        var buttonY = halfHeight - 100;
        var buttonPadding = 30;

        // 冰冻按钮（左下）
        self.renderPowerupButton(
            buttonPadding, buttonY, buttonSize,
            CONFIG.Powerups.Freeze,
            player.powerups.freeze
        );

        // 辣椒按钮（右下）
        self.renderPowerupButton(
            CONFIG.Screen.width - buttonPadding - buttonSize, buttonY, buttonSize,
            CONFIG.Powerups.Chili,
            player.powerups.chili
        );
    };

    /**
     * 绘制单个道具按钮
     */
    self.renderPowerupButton = function(x, y, size, config, state) {
        // 按钮背景
        ctx.fillStyle = state.ready ? colors.primary : '#555';
        self.drawRoundedRect(x, y, size, size, 12);

        // 图标
        ctx.font = '36px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(config.icon, x + size / 2, y + size / 2 + 12);

        // 冷却遮罩
        if (!state.ready) {
            ctx.fillStyle = Utils.hexToRgba('#000', 0.5);
            self.drawRoundedRect(x, y, size, size, 12);

            // 冷却时间
            var cdTime = Math.ceil(state.cooldownTimer);
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 20px ' + CONFIG.UI.fonts.primary;
            ctx.fillText(cdTime + 's', x + size / 2, y + size / 2 + 8);
        }
    };

    /**
     * 绘制顶部UI
     */
    self.renderTopUI = function() {
        // 时间显示（中央）
        var timeStr = Utils.formatTime(Game.gameTimer);
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 32px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(timeStr, CONFIG.Screen.width / 2, 40);

        // 玩家分数（下方）
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        ctx.font = 'bold 28px ' + CONFIG.UI.fonts.primary;
        
        // 对手分数（上半屏左上）
        ctx.textAlign = 'left';
        ctx.fillStyle = '#E74C3C';
        ctx.fillText('对手: $' + Game.opponent.money, 20, 35);

        // 玩家分数（下半屏左上）
        ctx.fillStyle = '#3498DB';
        ctx.fillText('你: $' + Game.player.money, 20, halfHeight + 35);
    };

    /**
     * 绘制开局倒计时
     */
    self.renderCountdown = function() {
        // 半透明遮罩
        ctx.fillStyle = Utils.hexToRgba('#000', 0.7);
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);

        // 倒计时数字
        var count = Math.ceil(Game.countdownTimer);
        ctx.fillStyle = colors.primary;
        ctx.font = 'bold 120px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText(count > 0 ? count : 'GO!', CONFIG.Screen.width / 2, CONFIG.Screen.height / 2);
    };

    /**
     * 绘制游戏结束画面
     */
    self.renderGameOver = function() {
        // 半透明遮罩
        ctx.fillStyle = Utils.hexToRgba('#000', 0.8);
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);

        var result = Game.getResult();
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;

        // 结果标题
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 48px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';

        var titleText = '';
        var titleColor = '#FFF';
        if (result.winner === 'player') {
            titleText = '🎉 你赢了! 🎉';
            titleColor = '#4CAF50';
        } else if (result.winner === 'opponent') {
            titleText = '😢 你输了 😢';
            titleColor = '#F44336';
        } else {
            titleText = '🤝 平局 🤝';
            titleColor = '#FFC107';
        }

        ctx.fillStyle = titleColor;
        ctx.fillText(titleText, centerX, centerY - 80);

        // 分数对比
        ctx.fillStyle = '#FFF';
        ctx.font = '32px ' + CONFIG.UI.fonts.primary;
        ctx.fillText('你的营业额: $' + result.playerMoney, centerX, centerY);
        ctx.fillText('对手营业额: $' + result.opponentMoney, centerX, centerY + 50);

        // 重新开始提示
        ctx.font = '24px ' + CONFIG.UI.fonts.primary;
        ctx.fillStyle = colors.secondary;
        ctx.fillText('点击屏幕重新开始', centerX, centerY + 130);
    };

    /**
     * 绘制冰冻效果
     * @param {boolean} isPlayer 是否是玩家区域
     */
    self.renderFreezeEffect = function(isPlayer) {
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        var y = isPlayer ? halfHeight : 0;

        // 冰蓝色遮罩
        ctx.fillStyle = Utils.hexToRgba('#81D4FA', 0.4);
        ctx.fillRect(0, y, CONFIG.Screen.width, halfHeight);

        // 冰冻文字
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 36px ' + CONFIG.UI.fonts.primary;
        ctx.textAlign = 'center';
        ctx.fillText('❄️ 冰冻中 ❄️', CONFIG.Screen.width / 2, y + halfHeight / 2);
    };

    /**
     * 绘制进度条
     */
    self.renderProgressBar = function(x, y, width, height, progress, color) {
        // 背景
        ctx.fillStyle = '#333';
        self.drawRoundedRect(x, y, width, height, height / 2);

        // 进度
        if (progress > 0) {
            ctx.fillStyle = color;
            self.drawRoundedRect(x, y, width * progress, height, height / 2);
        }
    };

    /**
     * 绘制圆角矩形
     */
    self.drawRoundedRect = function(x, y, width, height, radius) {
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
        ctx.fill();
    };

    return self;
})();

