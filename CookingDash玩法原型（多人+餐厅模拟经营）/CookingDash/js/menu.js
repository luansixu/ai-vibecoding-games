/**
 * CookingDash 主菜单模块
 * 简化版：模式选择 + 开始游戏 + 数值编辑器
 */

var Menu = (function() {
    var self = {};

    // 菜单状态
    self.isVisible = true;
    self.selectedMode = 'coop';      // 当前选择的模式
    self.selectedLevel = 1;          // 固定为关卡1
    
    // 弹窗状态
    self.showModePopup = false;      // 模式选择弹窗（已弃用，合作模式为默认）
    self.showLevelSettingsPopup = false;  // 关卡设置弹窗
    self.showTestModePopup = false;  // 测试模式选择弹窗
    self.showCoopModePopup = false;  // 合作模式子模式选择弹窗
    self.showDifficultyPopup = false; // 难度选择弹窗
    
    // 模式定义
    var modes = {
        'coop': { name: '合作模式', icon: '🍳', desc: '合作挑战：自动上菜+预制菜区' }
    };
    
    // 测试模式定义
    var testModes = {
        '1v1': { name: '1v1 对战', icon: '⚔️', desc: '经典对战：你 vs AI对手' },
        '2v2': { name: '2v2 组队', icon: '🤝', desc: '组队协作：你+队友 vs 敌方双人' }
    };
    
    // 订单类型定义（用于UI显示）
    var orderTypes = {
        meat: { name: '烤肉', icon: '🥩' },
        celery: { name: '蔬菜', icon: '🥬' },
        fries: { name: '薯条', icon: '🍟' },
        coffee: { name: '咖啡', icon: '☕' }
    };
    
    // 按钮定义
    var buttons = {
        levelSettings: { x: 0, y: 0, width: 350, height: 55 },  // 关卡设置按钮
        startGame: { x: 0, y: 0, width: 350, height: 80 },
        tutorial: { x: 0, y: 0, width: 350, height: 55 },       // 新手教程按钮
        configEditor: { x: 0, y: 0, width: 140, height: 45 },   // 数值编辑器
        testMode: { x: 0, y: 0, width: 140, height: 45 }        // 测试模式按钮
    };
    
    // 测试模式弹窗按钮
    var testModeButtons = [];
    
    // 合作模式子模式弹窗按钮
    var coopModeButtons = [];
    
    // 难度选择弹窗按钮
    var difficultyButtons = [];
    
    // 难度定义
    var difficulties = {
        'easy': { 
            name: '🍳 小餐馆', 
            desc: '适合新手，节奏轻松',
            detail: '烤肉 + 切菜',
            orders: { meat: true, celery: true, fries: false, coffee: false },
            color: '#4CAF50',  // 绿色
            icon: '🏠'
        },
        'hard': { 
            name: '👨‍🍳 大厨', 
            desc: '完整体验，考验多任务',
            detail: '全部4种菜品',
            orders: { meat: true, celery: true, fries: true, coffee: true },
            color: '#FF5722',  // 橙红色
            icon: '🔥'
        },
        'custom': { 
            name: '⚙️ 自定义', 
            desc: '自由选择菜品组合',
            detail: '点击进入设置',
            orders: null,  // 使用当前设置
            color: '#9C27B0',  // 紫色
            icon: '🎛️'
        }
    };
    
    // 弹窗按钮
    var popupButtons = [];
    
    // 关卡设置弹窗的按钮
    var levelSettingsButtons = {
        presets: [],      // 预设按钮
        orderToggles: [], // 订单开关按钮
        confirm: null     // 确定按钮
    };
    
    // 临时设置（弹窗内编辑用）
    var tempOrderSettings = {};
    
    // 双击检测
    var lastClickTime = 0;
    var lastClickX = 0;
    var lastClickY = 0;
    
    // localStorage key
    var STORAGE_KEY = 'cookingdash_levelSettings';

    /**
     * 初始化菜单
     */
    self.init = function() {
        self.isVisible = true;
        self.selectedMode = 'coop';  // 默认合作模式
        self.selectedLevel = 1;
        self.showModePopup = false;
        self.showLevelSettingsPopup = false;
        self.showTestModePopup = false;
        self.showCoopModePopup = false;
        self.showDifficultyPopup = false;
        updateButtonPositions();
        
        // 从localStorage加载关卡设置
        loadLevelSettings();
        
        // 初始化数值编辑器
        if (typeof ConfigEditor !== 'undefined') {
            ConfigEditor.init();
        }
    };
    
    /**
     * 从localStorage加载关卡设置
     */
    function loadLevelSettings() {
        try {
            var saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                var settings = JSON.parse(saved);
                // 应用保存的设置到CONFIG
                if (settings.orders) {
                    for (var key in settings.orders) {
                        if (CONFIG.LevelSettings.orders.hasOwnProperty(key)) {
                            CONFIG.LevelSettings.orders[key] = settings.orders[key];
                        }
                    }
                }
            }
        } catch (e) {
            console.warn('加载关卡设置失败:', e);
        }
    }
    
    /**
     * 保存关卡设置到localStorage
     */
    function saveLevelSettings() {
        try {
            var settings = {
                orders: CONFIG.LevelSettings.orders
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (e) {
            console.warn('保存关卡设置失败:', e);
        }
    }

    /**
     * 更新按钮位置
     */
    function updateButtonPositions() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var centerX = screenWidth / 2;
        var centerY = screenHeight / 2;
        
        // 新手教程按钮（最上面）
        buttons.tutorial.x = centerX - buttons.tutorial.width / 2;
        buttons.tutorial.y = centerY - 80;

        // 开始游戏按钮（中间，主按钮）
        buttons.startGame.x = centerX - buttons.startGame.width / 2;
        buttons.startGame.y = centerY + 10;
        
        // 数值编辑器按钮（开始游戏下方）
        buttons.configEditor.x = centerX - buttons.configEditor.width / 2;
        buttons.configEditor.y = centerY + 110;
        
        // 测试模式按钮（最下面）
        buttons.testMode.x = centerX - buttons.testMode.width / 2;
        buttons.testMode.y = centerY + 165;
    }

    /**
     * 渲染菜单
     */
    self.render = function(ctx) {
        if (!self.isVisible) return;
        
        // 如果数值编辑器打开，只渲染编辑器
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen) {
            ConfigEditor.render(ctx);
            return;
        }

        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;

        // 背景
        drawBackground(ctx, screenWidth, screenHeight);

        var colors = CONFIG.UI.colors;
        
        // 标题
        ctx.fillStyle = colors.accent;
        ctx.font = 'bold 64px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🍳 CookingDash', screenWidth / 2, 180);

        // 副标题
        ctx.fillStyle = colors.textWarm;
        ctx.font = '28px Microsoft YaHei';
        ctx.fillText('烹饪大作战', screenWidth / 2, 240);

        // 新手教程按钮（最上面）
        drawTutorialButton(ctx, buttons.tutorial);
        
        // 开始游戏按钮（主按钮）
        drawStartButton(ctx, buttons.startGame);
        
        // 数值编辑器按钮
        drawConfigEditorButton(ctx, buttons.configEditor);
        
        // 测试模式按钮（最下面）
        drawTestModeButton(ctx, buttons.testMode);

        // 底部提示
        ctx.fillStyle = colors.textHint;
        ctx.font = '14px Microsoft YaHei';
        ctx.fillText('新手推荐先完成教程学习基础操作', screenWidth / 2, screenHeight - 30);
        
        // 渲染难度选择弹窗
        if (self.showDifficultyPopup) {
            renderDifficultyPopup(ctx, screenWidth, screenHeight);
        }
        
        // 渲染关卡设置弹窗（自定义难度）
        if (self.showLevelSettingsPopup) {
            renderLevelSettingsPopup(ctx, screenWidth, screenHeight);
        }
        
        // 渲染测试模式弹窗
        if (self.showTestModePopup) {
            renderTestModePopup(ctx, screenWidth, screenHeight);
        }
        
        // 渲染合作模式选择弹窗
        if (self.showCoopModePopup) {
            renderCoopModePopup(ctx, screenWidth, screenHeight);
        }
    };
    
    /**
     * 绘制背景（橙红色系暖色调厨房主题）
     */
    function drawBackground(ctx, width, height) {
        var colors = CONFIG.UI.colors;
        
        // 渐变背景（橙红色系暖棕色调）
        var gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, colors.background);       // 深可可棕（顶部）
        gradient.addColorStop(0.25, '#3E2315');            // 深棕色
        gradient.addColorStop(0.5, colors.backgroundMid);  // 深咖啡
        gradient.addColorStop(0.75, colors.backgroundLight); // 焦糖棕
        gradient.addColorStop(1, '#5D3420');               // 红木色（底部）
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        // 装饰性圆形（橙红色调）
        ctx.globalAlpha = 0.12;
        
        // 左上角：番茄红光晕
        ctx.fillStyle = colors.primary;
        ctx.beginPath();
        ctx.arc(80, 120, 180, 0, Math.PI * 2);
        ctx.fill();
        
        // 右下角：香橙黄光晕
        ctx.fillStyle = colors.secondary;
        ctx.beginPath();
        ctx.arc(width - 60, height - 180, 160, 0, Math.PI * 2);
        ctx.fill();
        
        // 中央：金色光晕（标题区域）
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.arc(width / 2, 180, 140, 0, Math.PI * 2);
        ctx.fill();
        
        // 额外装饰：底部暖光
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = colors.decorOrange;
        ctx.beginPath();
        ctx.arc(width / 2, height - 100, 200, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.globalAlpha = 1;
    }
    
    /**
     * 绘制测试模式按钮
     */
    function drawTestModeButton(ctx, btn) {
        var colors = CONFIG.UI.colors;
        
        // 按钮背景（灰色调，表示测试/开发）
        ctx.fillStyle = '#4A4A4A';
        roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 22);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 文字
        ctx.fillStyle = colors.textLight;
        ctx.font = 'bold 16px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧪 测试模式', btn.x + btn.width / 2, btn.y + btn.height / 2);
    }
    
    /**
     * 绘制开始游戏按钮
     */
    function drawStartButton(ctx, btn) {
        var colors = CONFIG.UI.colors;
        
        // 渐变背景（翠绿色保留，与整体形成对比突出）
        var gradient = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.height);
        gradient.addColorStop(0, colors.success);
        gradient.addColorStop(1, '#00A085');
        ctx.fillStyle = gradient;

        roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 40);
        ctx.fill();

        // 文字
        ctx.fillStyle = colors.textLight;
        ctx.font = 'bold 32px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎮 开始游戏', btn.x + btn.width / 2, btn.y + btn.height / 2);
    }
    
    /**
     * 绘制新手教程按钮
     */
    function drawTutorialButton(ctx, btn) {
        var colors = CONFIG.UI.colors;
        
        // 渐变背景（蓝紫色，与开始游戏区分）
        var gradient = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.height);
        gradient.addColorStop(0, '#5C6BC0');  // 靛蓝色
        gradient.addColorStop(1, '#3949AB');
        ctx.fillStyle = gradient;

        roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 28);
        ctx.fill();
        
        // 边框高亮
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 文字
        ctx.fillStyle = colors.textLight;
        ctx.font = 'bold 22px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📖 新手教程', btn.x + btn.width / 2, btn.y + btn.height / 2);
    }
    
    /**
     * 绘制数值编辑器按钮
     */
    function drawConfigEditorButton(ctx, btn) {
        var colors = CONFIG.UI.colors;
        
        // 按钮背景（南瓜橙色调）
        ctx.fillStyle = colors.buttonTertiary;
        roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25);
        ctx.fill();
        
        // 边框（香橙黄）
        ctx.strokeStyle = colors.secondary;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 文字
        ctx.fillStyle = colors.textLight;
        ctx.font = 'bold 18px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚙️ 数值编辑器', btn.x + btn.width / 2, btn.y + btn.height / 2);
    }
    
    /**
     * 绘制关卡设置按钮
     */
    function drawLevelSettingsButton(ctx, btn) {
        var colors = CONFIG.UI.colors;
        
        // 按钮背景（暖色调）
        ctx.fillStyle = colors.buttonWarm;
        roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 12);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = colors.secondary;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 文字
        ctx.fillStyle = colors.textLight;
        ctx.font = 'bold 20px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 获取当前启用的订单数量
        var enabledCount = getEnabledOrderCount();
        var statusText = enabledCount + '/4 菜品';
        
        ctx.fillText('📋 关卡设置', btn.x + btn.width / 2 - 50, btn.y + btn.height / 2);
        
        // 右侧显示当前状态
        ctx.font = '16px Microsoft YaHei';
        ctx.fillStyle = colors.accent;
        ctx.fillText(statusText, btn.x + btn.width / 2 + 80, btn.y + btn.height / 2);
    }
    
    /**
     * 获取当前启用的订单数量
     */
    function getEnabledOrderCount() {
        var count = 0;
        var orders = CONFIG.LevelSettings.orders;
        for (var key in orders) {
            if (orders[key]) count++;
        }
        return count;
    }
    
    /**
     * 渲染难度选择弹窗
     */
    function renderDifficultyPopup(ctx, screenWidth, screenHeight) {
        var colors = CONFIG.UI.colors;
        
        // 遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 弹窗尺寸
        var popupWidth = 500;
        var popupHeight = 420;
        var popupX = (screenWidth - popupWidth) / 2;
        var popupY = (screenHeight - popupHeight) / 2;
        
        // 弹窗背景
        ctx.fillStyle = colors.backgroundMid;
        roundRect(ctx, popupX, popupY, popupWidth, popupHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 标题
        ctx.fillStyle = colors.accent;
        ctx.font = 'bold 32px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('🎮 选择难度', screenWidth / 2, popupY + 50);
        
        // 渲染三张难度卡片
        renderDifficultyCards(ctx, popupX, popupY, popupWidth, popupHeight);
        
        // 底部提示
        ctx.fillStyle = colors.textHint;
        ctx.font = '14px Microsoft YaHei';
        ctx.fillText('点击卡片选择难度，点击外部取消', screenWidth / 2, popupY + popupHeight - 20);
    }
    
    /**
     * 渲染难度卡片
     */
    function renderDifficultyCards(ctx, popupX, popupY, popupWidth, popupHeight) {
        var colors = CONFIG.UI.colors;
        difficultyButtons = [];
        
        var cardWidth = 140;
        var cardHeight = 200;
        var cardSpacing = 20;
        var totalWidth = cardWidth * 3 + cardSpacing * 2;
        var startX = popupX + (popupWidth - totalWidth) / 2;
        var startY = popupY + 90;
        
        var diffKeys = ['easy', 'hard', 'custom'];
        
        for (var i = 0; i < diffKeys.length; i++) {
            var key = diffKeys[i];
            var diff = difficulties[key];
            var cardX = startX + i * (cardWidth + cardSpacing);
            var cardY = startY;
            
            // 保存按钮位置
            difficultyButtons.push({
                key: key,
                x: cardX,
                y: cardY,
                width: cardWidth,
                height: cardHeight
            });
            
            // 卡片背景
            var gradient = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardHeight);
            gradient.addColorStop(0, diff.color);
            gradient.addColorStop(1, shadeColor(diff.color, -30));
            ctx.fillStyle = gradient;
            roundRect(ctx, cardX, cardY, cardWidth, cardHeight, 15);
            ctx.fill();
            
            // 卡片边框
            ctx.strokeStyle = 'rgba(255,255,255,0.3)';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 图标
            ctx.font = '48px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFF';
            ctx.fillText(diff.icon, cardX + cardWidth / 2, cardY + 50);
            
            // 难度名称
            ctx.font = 'bold 18px Microsoft YaHei';
            ctx.fillStyle = '#FFF';
            ctx.fillText(diff.name.replace(/[🍳👨‍🍳⚙️]/g, '').trim(), cardX + cardWidth / 2, cardY + 100);
            
            // 描述
            ctx.font = '13px Microsoft YaHei';
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.fillText(diff.desc, cardX + cardWidth / 2, cardY + 130);
            
            // 详情
            ctx.font = 'bold 14px Microsoft YaHei';
            ctx.fillStyle = '#FFD700';
            ctx.fillText(diff.detail, cardX + cardWidth / 2, cardY + 165);
            
            // 菜品图标
            if (diff.orders) {
                var icons = [];
                if (diff.orders.meat) icons.push('🥩');
                if (diff.orders.celery) icons.push('🥬');
                if (diff.orders.fries) icons.push('🍟');
                if (diff.orders.coffee) icons.push('☕');
                ctx.font = '16px Arial';
                ctx.fillText(icons.join(' '), cardX + cardWidth / 2, cardY + 185);
            }
        }
    }
    
    /**
     * 颜色加深/减淡
     */
    function shadeColor(color, percent) {
        var num = parseInt(color.replace('#', ''), 16);
        var amt = Math.round(2.55 * percent);
        var R = (num >> 16) + amt;
        var G = (num >> 8 & 0x00FF) + amt;
        var B = (num & 0x0000FF) + amt;
        R = Math.max(Math.min(255, R), 0);
        G = Math.max(Math.min(255, G), 0);
        B = Math.max(Math.min(255, B), 0);
        return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    }
    
    /**
     * 渲染关卡设置弹窗
     */
    function renderLevelSettingsPopup(ctx, screenWidth, screenHeight) {
        var colors = CONFIG.UI.colors;
        
        // 遮罩
        ctx.fillStyle = colors.overlayBg;
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 弹窗尺寸（简化后高度减小）
        var popupWidth = 420;
        var popupHeight = 340;
        var popupX = (screenWidth - popupWidth) / 2;
        var popupY = (screenHeight - popupHeight) / 2;
        
        // 弹窗背景
        ctx.fillStyle = colors.backgroundMid;
        roundRect(ctx, popupX, popupY, popupWidth, popupHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 标题
        ctx.fillStyle = colors.accent;
        ctx.font = 'bold 28px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('⚙️ 自定义菜品', screenWidth / 2, popupY + 45);
        
        // === 订单类型区域 ===
        ctx.fillStyle = colors.textWarm;
        ctx.font = '18px Microsoft YaHei';
        ctx.textAlign = 'left';
        ctx.fillText('选择本局出现的订单类型（至少1种）：', popupX + 25, popupY + 85);
        
        // 渲染订单开关
        renderOrderToggles(ctx, popupX, popupY);
        
        // === 确定按钮 ===
        renderConfirmButton(ctx, popupX, popupY, popupWidth, popupHeight);
        
        // 底部提示
        ctx.fillStyle = colors.textHint;
        ctx.font = '14px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('关闭的订单将移除对应的原料台', screenWidth / 2, popupY + popupHeight - 20);
    }
    
    /**
     * 渲染预设按钮
     */
    function renderPresetButtons(ctx, popupX, popupY) {
        var colors = CONFIG.UI.colors;
        var presets = CONFIG.LevelSettings.presets;
        var presetKeys = Object.keys(presets);
        
        // 清空预设按钮数组
        levelSettingsButtons.presets = [];
        
        var startY = popupY + 110;
        var btnWidth = 180;
        var btnHeight = 50;
        var gapX = 15;
        var gapY = 10;
        
        for (var i = 0; i < presetKeys.length; i++) {
            var key = presetKeys[i];
            var preset = presets[key];
            
            // 2列布局
            var col = i % 2;
            var row = Math.floor(i / 2);
            var x = popupX + 25 + col * (btnWidth + gapX);
            var y = startY + row * (btnHeight + gapY);
            
            // 保存按钮位置
            levelSettingsButtons.presets.push({
                x: x, y: y, width: btnWidth, height: btnHeight, key: key
            });
            
            // 检查是否为当前选中的预设
            var isSelected = isPresetMatched(key);
            
            // 按钮背景
            ctx.fillStyle = isSelected ? 'rgba(243, 156, 18, 0.3)' : 'rgba(255, 255, 255, 0.08)';
            roundRect(ctx, x, y, btnWidth, btnHeight, 10);
            ctx.fill();
            
            // 选中边框
            if (isSelected) {
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            
            // 名称
            ctx.fillStyle = isSelected ? colors.accent : colors.textLight;
            ctx.font = 'bold 16px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText(preset.name, x + btnWidth / 2, y + 20);
            
            // 描述
            ctx.fillStyle = colors.textHint;
            ctx.font = '12px Microsoft YaHei';
            ctx.fillText(preset.desc, x + btnWidth / 2, y + 38);
        }
    }
    
    /**
     * 检查当前设置是否匹配某预设
     */
    function isPresetMatched(presetKey) {
        var preset = CONFIG.LevelSettings.presets[presetKey];
        var currentOrders = tempOrderSettings;
        
        for (var key in preset.orders) {
            if (currentOrders[key] !== preset.orders[key]) {
                return false;
            }
        }
        return true;
    }
    
    /**
     * 渲染订单开关
     */
    function renderOrderToggles(ctx, popupX, popupY) {
        var colors = CONFIG.UI.colors;
        var orderKeys = Object.keys(orderTypes);
        
        // 清空开关按钮数组
        levelSettingsButtons.orderToggles = [];
        
        var startY = popupY + 110;  // 上移，因为去掉了预设区域
        var toggleWidth = 170;
        var toggleHeight = 60;
        var gapX = 20;
        var gapY = 15;
        
        for (var i = 0; i < orderKeys.length; i++) {
            var key = orderKeys[i];
            var order = orderTypes[key];
            var isEnabled = tempOrderSettings[key];
            
            // 2列布局
            var col = i % 2;
            var row = Math.floor(i / 2);
            var x = popupX + 25 + col * (toggleWidth + gapX);
            var y = startY + row * (toggleHeight + gapY);
            
            // 保存按钮位置
            levelSettingsButtons.orderToggles.push({
                x: x, y: y, width: toggleWidth, height: toggleHeight, key: key
            });
            
            // 背景
            ctx.fillStyle = isEnabled ? 'rgba(0, 184, 148, 0.25)' : 'rgba(100, 100, 100, 0.15)';
            roundRect(ctx, x, y, toggleWidth, toggleHeight, 12);
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = isEnabled ? colors.success : 'rgba(150, 150, 150, 0.3)';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 图标
            ctx.font = '28px Microsoft YaHei';
            ctx.textAlign = 'left';
            ctx.fillText(order.icon, x + 15, y + toggleHeight / 2 + 5);
            
            // 名称
            ctx.fillStyle = isEnabled ? colors.textLight : colors.textHint;
            ctx.font = 'bold 18px Microsoft YaHei';
            ctx.fillText(order.name, x + 55, y + toggleHeight / 2 - 5);
            
            // 状态文字
            ctx.font = '12px Microsoft YaHei';
            ctx.fillStyle = isEnabled ? colors.success : colors.textHint;
            ctx.fillText(isEnabled ? '✓ 已开启' : '✗ 已关闭', x + 55, y + toggleHeight / 2 + 15);
        }
    }
    
    /**
     * 渲染确定按钮
     */
    function renderConfirmButton(ctx, popupX, popupY, popupWidth, popupHeight) {
        var colors = CONFIG.UI.colors;
        
        var btnWidth = 200;
        var btnHeight = 55;
        var x = popupX + (popupWidth - btnWidth) / 2;
        var y = popupY + popupHeight - 85;
        
        // 保存按钮位置
        levelSettingsButtons.confirm = {
            x: x, y: y, width: btnWidth, height: btnHeight
        };
        
        // 检查是否至少选择了一个订单
        var enabledCount = 0;
        for (var key in tempOrderSettings) {
            if (tempOrderSettings[key]) enabledCount++;
        }
        var canConfirm = enabledCount >= 1;
        
        // 按钮背景
        ctx.fillStyle = canConfirm ? colors.success : 'rgba(150, 150, 150, 0.5)';
        roundRect(ctx, x, y, btnWidth, btnHeight, 27);
        ctx.fill();
        
        // 文字
        ctx.fillStyle = colors.textLight;
        ctx.font = 'bold 22px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎮 开始游戏', x + btnWidth / 2, y + btnHeight / 2);
    }
    
    /**
     * 渲染模式选择弹窗
     */
    /**
     * 渲染测试模式选择弹窗
     */
    function renderTestModePopup(ctx, screenWidth, screenHeight) {
        var colors = CONFIG.UI.colors;
        
        // 遮罩
        ctx.fillStyle = colors.overlayBg;
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 弹窗
        var popupWidth = 400;
        var popupHeight = 280;
        var popupX = (screenWidth - popupWidth) / 2;
        var popupY = (screenHeight - popupHeight) / 2;
        
        // 弹窗背景
        ctx.fillStyle = '#2A2A2A';
        roundRect(ctx, popupX, popupY, popupWidth, popupHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 标题
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 24px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('🧪 测试模式选择', screenWidth / 2, popupY + 40);
        
        // 副标题
        ctx.fillStyle = '#999';
        ctx.font = '14px Microsoft YaHei';
        ctx.fillText('这些模式仅供开发测试使用', screenWidth / 2, popupY + 65);
        
        // 模式选项
        testModeButtons = [];
        var optionY = popupY + 90;
        var optionHeight = 65;
        var optionGap = 10;
        var modeKeys = ['1v1', '2v2'];
        
        for (var i = 0; i < modeKeys.length; i++) {
            var key = modeKeys[i];
            var mode = testModes[key];
            var y = optionY + i * (optionHeight + optionGap);
            
            // 选项按钮
            var optBtn = {
                x: popupX + 30,
                y: y,
                width: popupWidth - 60,
                height: optionHeight,
                mode: key
            };
            testModeButtons.push(optBtn);
            
            // 背景
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            roundRect(ctx, optBtn.x, optBtn.y, optBtn.width, optBtn.height, 10);
            ctx.fill();
            
            // 图标
            ctx.font = '28px Microsoft YaHei';
            ctx.textAlign = 'left';
            ctx.fillText(mode.icon, optBtn.x + 15, optBtn.y + optBtn.height / 2);
            
            // 名称
            ctx.fillStyle = colors.textLight;
            ctx.font = 'bold 20px Microsoft YaHei';
            ctx.fillText(mode.name, optBtn.x + 55, optBtn.y + optBtn.height / 2 - 8);
            
            // 描述
            ctx.fillStyle = '#888';
            ctx.font = '12px Microsoft YaHei';
            ctx.fillText(mode.desc, optBtn.x + 55, optBtn.y + optBtn.height / 2 + 12);
        }
        
        // 关闭提示
        ctx.fillStyle = '#666';
        ctx.font = '14px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('点击外部区域关闭', screenWidth / 2, popupY + popupHeight - 20);
    }
    
    /**
     * 渲染合作模式选择弹窗
     */
    function renderCoopModePopup(ctx, screenWidth, screenHeight) {
        var colors = CONFIG.UI.colors;
        
        // 遮罩
        ctx.fillStyle = colors.overlayBg;
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 弹窗（增加高度以容纳新手教程按钮）
        var popupWidth = 420;
        var popupHeight = 420;
        var popupX = (screenWidth - popupWidth) / 2;
        var popupY = (screenHeight - popupHeight) / 2;
        
        // 弹窗背景
        ctx.fillStyle = '#2A2A2A';
        roundRect(ctx, popupX, popupY, popupWidth, popupHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#FF8C00';  // 橙色主题
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 标题
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 26px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('🍳 选择游戏模式', screenWidth / 2, popupY + 45);
        
        // 副标题
        ctx.fillStyle = '#AAA';
        ctx.font = '14px Microsoft YaHei';
        ctx.fillText('请选择要进入的模式', screenWidth / 2, popupY + 72);
        
        // 模式选项
        var optionY = popupY + 95;
        var optionHeight = 75;
        var optionGap = 15;
        
        for (var i = 0; i < coopModeButtons.length; i++) {
            var btn = coopModeButtons[i];
            // 更新按钮位置
            btn.x = popupX + 40;
            btn.y = optionY + i * (optionHeight + optionGap);
            btn.width = popupWidth - 80;
            btn.height = optionHeight;
            
            // 根据是否是教程按钮使用不同样式
            if (btn.isTutorial) {
                // 新手教程按钮 - 绿色主题
                var gradient = ctx.createLinearGradient(btn.x, btn.y, btn.x + btn.width, btn.y);
                gradient.addColorStop(0, 'rgba(0, 184, 148, 0.25)');
                gradient.addColorStop(1, 'rgba(0, 150, 120, 0.15)');
                ctx.fillStyle = gradient;
                roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 12);
                ctx.fill();
                
                // 边框
                ctx.strokeStyle = 'rgba(0, 184, 148, 0.6)';
                ctx.lineWidth = 2;
                ctx.stroke();
                
                // 图标和名称
                ctx.fillStyle = '#00B894';
                ctx.font = 'bold 24px Microsoft YaHei';
                ctx.textAlign = 'left';
                ctx.fillText('📖 ' + btn.name, btn.x + 20, btn.y + btn.height / 2 - 5);
                
                // 描述
                ctx.fillStyle = '#8BC34A';
                ctx.font = '14px Microsoft YaHei';
                ctx.fillText(btn.desc, btn.x + 20, btn.y + btn.height / 2 + 20);
                
                // 右侧箭头
                ctx.fillStyle = '#00B894';
                ctx.font = '24px Microsoft YaHei';
                ctx.textAlign = 'right';
                ctx.fillText('▶', btn.x + btn.width - 20, btn.y + btn.height / 2 + 5);
            } else {
                // 游戏模式按钮 - 橙色主题
                var gradient = ctx.createLinearGradient(btn.x, btn.y, btn.x + btn.width, btn.y);
                gradient.addColorStop(0, 'rgba(255, 140, 0, 0.2)');
                gradient.addColorStop(1, 'rgba(255, 80, 0, 0.1)');
                ctx.fillStyle = gradient;
                roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 12);
                ctx.fill();
                
                // 边框
                ctx.strokeStyle = 'rgba(255, 140, 0, 0.5)';
                ctx.lineWidth = 2;
                ctx.stroke();
                
                // 模式图标和名称
                ctx.fillStyle = '#FFF';
                ctx.font = 'bold 24px Microsoft YaHei';
                ctx.textAlign = 'left';
                ctx.fillText('📋 ' + btn.name, btn.x + 20, btn.y + btn.height / 2 - 5);
                
                // 描述
                ctx.fillStyle = '#AAA';
                ctx.font = '14px Microsoft YaHei';
                ctx.fillText(btn.desc, btn.x + 20, btn.y + btn.height / 2 + 20);
                
                // 右侧箭头
                ctx.fillStyle = '#FF8C00';
                ctx.font = '24px Microsoft YaHei';
                ctx.textAlign = 'right';
                ctx.fillText('▶', btn.x + btn.width - 20, btn.y + btn.height / 2 + 5);
            }
        }
        
        // 关闭提示
        ctx.fillStyle = '#666';
        ctx.font = '14px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('点击外部区域关闭', screenWidth / 2, popupY + popupHeight - 20);
    }

    /**
     * 绘制圆角矩形
     */
    function roundRect(ctx, x, y, width, height, radius) {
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
    }

    /**
     * 处理点击事件
     */
    self.handleClick = function(x, y) {
        if (!self.isVisible) return null;
        
        // 如果数值编辑器打开，交给编辑器处理
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen) {
            var now = Date.now();
            if (now - lastClickTime < 300 && 
                Math.abs(x - lastClickX) < 10 && 
                Math.abs(y - lastClickY) < 10) {
                ConfigEditor.handleDoubleClick(x, y);
            } else {
                ConfigEditor.handleClick(x, y);
            }
            lastClickTime = now;
            lastClickX = x;
            lastClickY = y;
            return null;
        }
        
        // 处理关卡设置弹窗
        if (self.showLevelSettingsPopup) {
            return handleLevelSettingsClick(x, y);
        }
        
        // 处理测试模式选择弹窗
        if (self.showTestModePopup) {
            for (var j = 0; j < testModeButtons.length; j++) {
                var tBtn = testModeButtons[j];
                if (isInsideButton(x, y, tBtn) && tBtn.mode) {
                    // 选择测试模式并立即开始游戏
                    self.selectedMode = tBtn.mode;
                    self.showTestModePopup = false;
                    self.isVisible = false;
                    CONFIG.GameMode.current = self.selectedMode;
                    CONFIG.GameMode.level = self.selectedLevel;
                    return 'start';
                }
            }
            // 点击弹窗外部关闭
            var sw = CONFIG.Screen.width;
            var sh = CONFIG.Screen.height;
            var pw = 400;
            var ph = 280;
            var px = (sw - pw) / 2;
            var py = (sh - ph) / 2;
            if (x < px || x > px + pw || y < py || y > py + ph) {
                self.showTestModePopup = false;
            }
            return null;
        }
        
        // 处理合作模式选择弹窗
        if (self.showCoopModePopup) {
            for (var k = 0; k < coopModeButtons.length; k++) {
                var cBtn = coopModeButtons[k];
                if (isInsideButton(x, y, cBtn)) {
                    // 检查是否点击了新手教程
                    if (cBtn.isTutorial) {
                        self.showCoopModePopup = false;
                        self.isVisible = false;
                        return 'tutorial';
                    }
                    
                    // 选择合作模式后显示难度选择弹窗
                    CONFIG.GameMode.coopMode = cBtn.id;
                    self.selectedMode = 'coop';
                    self.showCoopModePopup = false;
                    self.showDifficultyPopup = true;
                    return null;
                }
            }
            // 点击弹窗外部关闭（增加高度）
            var csw = CONFIG.Screen.width;
            var csh = CONFIG.Screen.height;
            var cpw = 420;
            var cph = 420;
            var cpx = (csw - cpw) / 2;
            var cpy = (csh - cph) / 2;
            if (x < cpx || x > cpx + cpw || y < cpy || y > cpy + cph) {
                self.showCoopModePopup = false;
            }
            return null;
        }
        
        // 处理难度选择弹窗
        if (self.showDifficultyPopup) {
            return handleDifficultyClick(x, y);
        }
        
        // 检查数值编辑器按钮
        if (isInsideButton(x, y, buttons.configEditor)) {
            if (typeof ConfigEditor !== 'undefined') {
                ConfigEditor.open();
            }
            return null;
        }
        
        // 检查测试模式按钮
        if (isInsideButton(x, y, buttons.testMode)) {
            self.showTestModePopup = true;
            return null;
        }
        
        // 检查新手教程按钮
        if (isInsideButton(x, y, buttons.tutorial)) {
            self.isVisible = false;
            return 'tutorial';
        }

        // 检查开始按钮（显示合作模式选择弹窗）
        if (isInsideButton(x, y, buttons.startGame)) {
            self.showCoopModePopup = true;
            updateCoopModeButtons();
            return null;
        }

        return null;
    };
    
    /**
     * 更新合作模式选择弹窗按钮位置
     */
    function updateCoopModeButtons() {
        coopModeButtons = [];
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var centerX = screenWidth / 2;
        var centerY = screenHeight / 2;
        
        var buttonWidth = 280;
        var buttonHeight = 70;
        var spacing = 20;
        
        var coopModes = CONFIG.CoopModes || [];
        var totalItems = coopModes.length;
        var totalHeight = totalItems * (buttonHeight + spacing) - spacing;
        var startY = centerY - totalHeight / 2;
        
        // 添加游戏模式按钮
        for (var i = 0; i < coopModes.length; i++) {
            var mode = coopModes[i];
            coopModeButtons.push({
                id: mode.id,
                name: mode.name,
                desc: mode.desc,
                isTutorial: false,
                x: centerX - buttonWidth / 2,
                y: startY + i * (buttonHeight + spacing),
                width: buttonWidth,
                height: buttonHeight
            });
        }
    }
    
    /**
     * 打开关卡设置弹窗
     */
    function openLevelSettingsPopup() {
        // 复制当前设置到临时设置
        tempOrderSettings = {};
        for (var key in CONFIG.LevelSettings.orders) {
            tempOrderSettings[key] = CONFIG.LevelSettings.orders[key];
        }
        self.showLevelSettingsPopup = true;
    }
    
    /**
     * 处理难度选择弹窗内的点击
     */
    function handleDifficultyClick(x, y) {
        var sw = CONFIG.Screen.width;
        var sh = CONFIG.Screen.height;
        var pw = 500;
        var ph = 420;
        var px = (sw - pw) / 2;
        var py = (sh - ph) / 2;
        
        // 检查难度卡片按钮
        for (var i = 0; i < difficultyButtons.length; i++) {
            var btn = difficultyButtons[i];
            if (isInsideButton(x, y, btn)) {
                var diff = difficulties[btn.key];
                
                if (btn.key === 'custom') {
                    // 自定义：打开关卡设置弹窗
                    self.showDifficultyPopup = false;
                    openLevelSettingsPopup();
                    return null;
                } else {
                    // 小餐馆或大厨：应用预设并开始游戏
                    for (var key in diff.orders) {
                        CONFIG.LevelSettings.orders[key] = diff.orders[key];
                    }
                    // 开始游戏
                    self.showDifficultyPopup = false;
                    self.isVisible = false;
                    CONFIG.GameMode.current = self.selectedMode;
                    CONFIG.GameMode.level = self.selectedLevel;
                    return 'start';
                }
            }
        }
        
        // 点击弹窗外部关闭
        if (x < px || x > px + pw || y < py || y > py + ph) {
            self.showDifficultyPopup = false;
        }
        return null;
    }
    
    /**
     * 处理关卡设置弹窗内的点击
     */
    function handleLevelSettingsClick(x, y) {
        var sw = CONFIG.Screen.width;
        var sh = CONFIG.Screen.height;
        var pw = 420;
        var ph = 340;  // 简化后高度
        var px = (sw - pw) / 2;
        var py = (sh - ph) / 2;
        
        // 检查订单开关按钮
        for (var j = 0; j < levelSettingsButtons.orderToggles.length; j++) {
            var toggleBtn = levelSettingsButtons.orderToggles[j];
            if (isInsideButton(x, y, toggleBtn)) {
                toggleOrder(toggleBtn.key);
                return;
            }
        }
        
        // 检查确定按钮
        if (levelSettingsButtons.confirm && isInsideButton(x, y, levelSettingsButtons.confirm)) {
            // 检查是否至少选择了一个订单
            var enabledCount = 0;
            for (var key in tempOrderSettings) {
                if (tempOrderSettings[key]) enabledCount++;
            }
            
            if (enabledCount >= 1) {
                // 应用设置
                for (var k in tempOrderSettings) {
                    CONFIG.LevelSettings.orders[k] = tempOrderSettings[k];
                }
                // 保存到localStorage
                saveLevelSettings();
                // 关闭弹窗并开始游戏
                self.showLevelSettingsPopup = false;
                self.isVisible = false;
                CONFIG.GameMode.current = self.selectedMode;
                CONFIG.GameMode.level = self.selectedLevel;
                return 'start';
            }
            return null;
        }
        
        // 点击弹窗外部关闭（不保存）
        if (x < px || x > px + pw || y < py || y > py + ph) {
            self.showLevelSettingsPopup = false;
        }
        return null;
    }
    
    /**
     * 应用预设
     */
    function applyPreset(presetKey) {
        var preset = CONFIG.LevelSettings.presets[presetKey];
        if (preset && preset.orders) {
            for (var key in preset.orders) {
                tempOrderSettings[key] = preset.orders[key];
            }
        }
    }
    
    /**
     * 切换订单开关
     */
    function toggleOrder(orderKey) {
        // 检查如果关闭后是否还有至少1个开启
        if (tempOrderSettings[orderKey]) {
            var enabledCount = 0;
            for (var key in tempOrderSettings) {
                if (tempOrderSettings[key]) enabledCount++;
            }
            // 如果只剩1个开启的，不允许关闭
            if (enabledCount <= 1) {
                return;
            }
        }
        tempOrderSettings[orderKey] = !tempOrderSettings[orderKey];
    }
    
    /**
     * 处理鼠标/触摸按下
     */
    self.handleMouseDown = function(x, y) {
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen) {
            ConfigEditor.handleMouseDown(x, y);
        }
    };
    
    /**
     * 处理鼠标/触摸移动
     */
    self.handleMouseMove = function(x, y) {
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen) {
            ConfigEditor.handleMouseMove(x, y);
        }
    };
    
    /**
     * 处理鼠标/触摸释放
     */
    self.handleMouseUp = function() {
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen) {
            ConfigEditor.handleMouseUp();
        }
    };
    
    /**
     * 处理滚动事件
     */
    self.handleScroll = function(deltaY) {
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen) {
            ConfigEditor.handleScroll(deltaY);
        }
    };

    /**
     * 检查点击是否在按钮内
     */
    function isInsideButton(x, y, btn) {
        return x >= btn.x && x <= btn.x + btn.width &&
               y >= btn.y && y <= btn.y + btn.height;
    }

    /**
     * 显示菜单
     */
    self.show = function() {
        self.isVisible = true;
        self.showModePopup = false;
    };

    /**
     * 隐藏菜单
     */
    self.hide = function() {
        self.isVisible = false;
    };

    return self;
})();

