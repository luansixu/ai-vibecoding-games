/**
 * CookingDash 数值编辑器
 * 用于调整游戏中的各种数值参数
 * 在游戏开始前的模式选择画面使用
 */

var ConfigEditor = (function() {
    var self = {};
    
    // 编辑器状态
    self.isOpen = false;
    self.scrollY = 0;
    self.maxScrollY = 0;
    
    // 当前悬停/拖动的滑块
    self.activeSlider = null;
    self.isDragging = false;
    
    // 默认值备份（用于重置）
    var defaultValues = {};
    
    // 配置项定义
    var configItems = [];
    
    // 进入编辑器时的配置快照（用于检测变化）
    var entrySnapshot = {};
    
    // 确认弹窗状态
    self.showConfirmDialog = false;
    self.confirmDialogType = null; // 'save' | 'preset'
    self.pendingPreset = null;
    
    // 预设配置
    var presets = {
        easy: {
            name: '🟢 新手模式',
            desc: '顾客更耐心，加工更快',
            values: {
                'Customer.patienceTime': 15,
                'Customer.eatTime': 1.5,
                'Stations.Grill.recipes.RawMeat.processTime': 4,
                'Stations.Grill.recipes.RawMeat.burnDelay': 8,
                'Stations.Grill.recipes.PotatoStrips.processTime': 2,
                'Stations.Grill.recipes.PotatoStrips.burnDelay': 12,
                'Stations.ChoppingBoard.recipes.RawCelery.processTime': 3,
                'Stations.ChoppingBoard.recipes.RawPotato.processTime': 2,
                'Player.moveSpeed': 4,
                'Powerups.Freeze.cooldown': 20,
                'Powerups.Chili.cooldown': 12
            }
        },
        normal: {
            name: '🟡 标准模式',
            desc: '默认游戏配置',
            values: null // 使用 defaultValues
        },
        hard: {
            name: '🔴 挑战模式',
            desc: '顾客急躁，节奏紧张',
            values: {
                'Customer.patienceTime': 7,
                'Customer.eatTime': 2.5,
                'Stations.Grill.recipes.RawMeat.processTime': 6,
                'Stations.Grill.recipes.RawMeat.burnDelay': 4,
                'Stations.Grill.recipes.PotatoStrips.processTime': 3,
                'Stations.Grill.recipes.PotatoStrips.burnDelay': 6,
                'Stations.ChoppingBoard.recipes.RawCelery.processTime': 5,
                'Stations.ChoppingBoard.recipes.RawPotato.processTime': 3,
                'Player.moveSpeed': 3,
                'Powerups.Freeze.cooldown': 30,
                'Powerups.Chili.cooldown': 20
            }
        }
    };
    
    // localStorage 键名
    var STORAGE_KEY = 'CookingDash_Config';
    
    // ==================== 初始化 ====================
    
    self.init = function() {
        // 保存默认值
        self.saveDefaultValues();
        
        // 定义所有配置项
        self.defineConfigItems();
        
        // 从 localStorage 加载上次保存的配置
        self.loadFromStorage();
    };
    
    /**
     * 保存当前CONFIG的默认值
     */
    self.saveDefaultValues = function() {
        defaultValues = {
            // 游戏时长
            'Game.duration': CONFIG.Game.duration,
            'Game.countdownStart': CONFIG.Game.countdownStart,
            
            // 顾客系统
            'Customer.patienceTime': CONFIG.Customer.patienceTime,
            'Customer.eatTime': CONFIG.Customer.eatTime,
            'Customer.respawnDelay': CONFIG.Customer.respawnDelay,
            'Customer.stagger.initialDelays[0]': CONFIG.Customer.stagger.initialDelays[0],
            'Customer.stagger.initialDelays[1]': CONFIG.Customer.stagger.initialDelays[1],
            'Customer.stagger.initialDelays[2]': CONFIG.Customer.stagger.initialDelays[2],
            'Customer.stagger.perSeatOffset': CONFIG.Customer.stagger.perSeatOffset,
            
            // 加工系统（使用 recipes 结构）
            'Stations.Grill.recipes.RawMeat.processTime': CONFIG.Stations.Grill.recipes.RawMeat.processTime,
            'Stations.Grill.recipes.RawMeat.burnDelay': CONFIG.Stations.Grill.recipes.RawMeat.burnDelay,
            'Stations.Grill.recipes.PotatoStrips.processTime': CONFIG.Stations.Grill.recipes.PotatoStrips.processTime,
            'Stations.Grill.recipes.PotatoStrips.burnDelay': CONFIG.Stations.Grill.recipes.PotatoStrips.burnDelay,
            'Stations.ChoppingBoard.recipes.RawCelery.processTime': CONFIG.Stations.ChoppingBoard.recipes.RawCelery.processTime,
            'Stations.ChoppingBoard.recipes.RawPotato.processTime': CONFIG.Stations.ChoppingBoard.recipes.RawPotato.processTime,
            
            // 玩家属性
            'Player.moveSpeed': CONFIG.Player.moveSpeed,
            'Player.maxSlots': CONFIG.Player.maxSlots,
            
            // 道具系统
            'Powerups.Freeze.duration': CONFIG.Powerups.Freeze.duration,
            'Powerups.Freeze.cooldown': CONFIG.Powerups.Freeze.cooldown,
            'Powerups.Chili.duration': CONFIG.Powerups.Chili.duration,
            'Powerups.Chili.cooldown': CONFIG.Powerups.Chili.cooldown,
            
            // 共享订单
            'ModeCoop.sharedOrder.checkInterval': CONFIG.ModeCoop.sharedOrder.checkInterval,
            'ModeCoop.sharedOrder.triggerChance': CONFIG.ModeCoop.sharedOrder.triggerChance,
            'ModeCoop.sharedOrder.duration': CONFIG.ModeCoop.sharedOrder.duration,
            
            // 经济系统
            'Orders.OrderMeat.basePrice': CONFIG.Orders.OrderMeat.basePrice,
            'Orders.OrderCelery.basePrice': CONFIG.Orders.OrderCelery.basePrice
        };
    };
    
    /**
     * 定义所有配置项
     */
    self.defineConfigItems = function() {
        configItems = [
            // ===== 游戏时长 =====
            {
                category: '🎮 游戏时长',
                items: [
                    { key: 'Game.duration', label: '单局时长', unit: '秒', min: 30, max: 300, step: 10 },
                    { key: 'Game.countdownStart', label: '开局倒计时', unit: '秒', min: 1, max: 10, step: 1 }
                ]
            },
            
            // ===== 顾客系统 =====
            {
                category: '👥 顾客系统',
                items: [
                    { key: 'Customer.patienceTime', label: '顾客耐心时间', unit: '秒', min: 5, max: 30, step: 1 },
                    { key: 'Customer.eatTime', label: '用餐时间', unit: '秒', min: 1, max: 10, step: 0.5 },
                    { key: 'Customer.respawnDelay', label: '刷新延迟', unit: '秒', min: 0, max: 10, step: 0.5 },
                    { key: 'Customer.stagger.initialDelays[0]', label: '座位1初始延迟', unit: '秒', min: 0, max: 15, step: 0.5 },
                    { key: 'Customer.stagger.initialDelays[1]', label: '座位2初始延迟', unit: '秒', min: 0, max: 15, step: 0.5 },
                    { key: 'Customer.stagger.initialDelays[2]', label: '座位3初始延迟', unit: '秒', min: 0, max: 15, step: 0.5 },
                    { key: 'Customer.stagger.perSeatOffset', label: '座位间隔偏移', unit: '秒', min: 0, max: 5, step: 0.5 }
                ]
            },
            
            // ===== 加工系统 =====
            {
                category: '🍳 加工系统',
                items: [
                    { key: 'Stations.Grill.recipes.RawMeat.processTime', label: '烤肉加工时间', unit: '秒', min: 1, max: 15, step: 0.5 },
                    { key: 'Stations.Grill.recipes.RawMeat.burnDelay', label: '烤肉烧焦延迟', unit: '秒', min: 1, max: 20, step: 0.5 },
                    { key: 'Stations.Grill.recipes.PotatoStrips.processTime', label: '炸薯条时间', unit: '秒', min: 1, max: 15, step: 0.5 },
                    { key: 'Stations.Grill.recipes.PotatoStrips.burnDelay', label: '薯条烧焦延迟', unit: '秒', min: 1, max: 20, step: 0.5 },
                    { key: 'Stations.ChoppingBoard.recipes.RawCelery.processTime', label: '切芹菜时间', unit: '秒', min: 1, max: 15, step: 0.5 },
                    { key: 'Stations.ChoppingBoard.recipes.RawPotato.processTime', label: '切土豆时间', unit: '秒', min: 1, max: 15, step: 0.5 }
                ]
            },
            
            // ===== 玩家属性 =====
            {
                category: '🏃 玩家属性',
                items: [
                    { key: 'Player.moveSpeed', label: '移动速度', unit: '格/秒', min: 1, max: 10, step: 0.5 },
                    { key: 'Player.maxSlots', label: '手持上限', unit: '个', min: 1, max: 4, step: 1 }
                ]
            },
            
            // ===== 道具系统 =====
            {
                category: '⚡ 道具系统',
                items: [
                    { key: 'Powerups.Freeze.duration', label: '冰冻持续时间', unit: '秒', min: 1, max: 10, step: 0.5 },
                    { key: 'Powerups.Freeze.cooldown', label: '冰冻冷却时间', unit: '秒', min: 5, max: 60, step: 5 },
                    { key: 'Powerups.Chili.duration', label: '辣椒持续时间', unit: '秒', min: 1, max: 10, step: 0.5 },
                    { key: 'Powerups.Chili.cooldown', label: '辣椒冷却时间', unit: '秒', min: 5, max: 60, step: 5 }
                ]
            },
            
            // ===== 共享订单 =====
            {
                category: '🤝 共享订单',
                items: [
                    { key: 'ModeCoop.sharedOrder.checkInterval', label: '检测间隔', unit: '秒', min: 5, max: 60, step: 5 },
                    { key: 'ModeCoop.sharedOrder.triggerChance', label: '触发概率', unit: '%', min: 0, max: 100, step: 5, isPercent: true },
                    { key: 'ModeCoop.sharedOrder.duration', label: '订单持续时间', unit: '秒', min: 10, max: 60, step: 5 }
                ]
            },
            
            // ===== 经济系统 =====
            {
                category: '💰 经济系统',
                items: [
                    { key: 'Orders.OrderMeat.basePrice', label: '烤肉基础价格', unit: '$', min: 1, max: 50, step: 1 },
                    { key: 'Orders.OrderCelery.basePrice', label: '切菜基础价格', unit: '$', min: 1, max: 50, step: 1 }
                ]
            }
        ];
    };
    
    // ==================== 数值读写 ====================
    
    /**
     * 根据key路径获取CONFIG中的值
     */
    self.getValue = function(key) {
        var parts = key.replace(/\[(\d+)\]/g, '.$1').split('.');
        var obj = CONFIG;
        for (var i = 0; i < parts.length; i++) {
            obj = obj[parts[i]];
        }
        return obj;
    };
    
    /**
     * 根据key路径设置CONFIG中的值
     */
    self.setValue = function(key, value) {
        var parts = key.replace(/\[(\d+)\]/g, '.$1').split('.');
        var obj = CONFIG;
        for (var i = 0; i < parts.length - 1; i++) {
            obj = obj[parts[i]];
        }
        obj[parts[parts.length - 1]] = value;
    };
    
    /**
     * 获取默认值
     */
    self.getDefaultValue = function(key) {
        return defaultValues[key];
    };
    
    /**
     * 重置所有值为默认
     */
    self.resetAll = function() {
        for (var key in defaultValues) {
            self.setValue(key, defaultValues[key]);
        }
    };
    
    /**
     * 重置单个值为默认
     */
    self.resetSingle = function(key) {
        if (defaultValues[key] !== undefined) {
            self.setValue(key, defaultValues[key]);
        }
    };
    
    /**
     * 导出配置到文件
     */
    self.exportConfig = function() {
        // 获取当前时间戳
        var now = new Date();
        var timestamp = now.getFullYear() + '-' + 
                       String(now.getMonth() + 1).padStart(2, '0') + '-' + 
                       String(now.getDate()).padStart(2, '0') + '_' + 
                       String(now.getHours()).padStart(2, '0') + '-' + 
                       String(now.getMinutes()).padStart(2, '0');
        
        // 构建配置对象（全中文字段名）
        var exportData = {
            导出时间: timestamp.replace('_', ' ').replace(/-/g, '/'),
            版本: '1.0',
            说明: 'CookingDash 游戏配置导出',
            
            游戏时间: {
                单局时长_秒: CONFIG.Game.duration,
                开局倒计时_秒: CONFIG.Game.countdownStart,
                冲刺阶段开始_秒: CONFIG.Game.sprintPhaseStart
            },
            
            顾客配置: {
                耐心时间_秒: CONFIG.Customer.patienceTime,
                用餐时间_秒: CONFIG.Customer.eatTime,
                刷新延迟_秒: CONFIG.Customer.respawnDelay,
                到来错开: {
                    初始延迟_秒: CONFIG.Customer.stagger.initialDelays.slice(),
                    每座位额外延迟_秒: CONFIG.Customer.stagger.perSeatOffset,
                    随机偏移范围_秒: CONFIG.Customer.stagger.randomRange
                }
            },
            
            加工时间: {
                烤架_烤肉: {
                    加工时间_秒: CONFIG.Stations.Grill.recipes.RawMeat.processTime,
                    烧焦延迟_秒: CONFIG.Stations.Grill.recipes.RawMeat.burnDelay
                },
                烤架_薯条: {
                    加工时间_秒: CONFIG.Stations.Grill.recipes.PotatoStrips.processTime,
                    烧焦延迟_秒: CONFIG.Stations.Grill.recipes.PotatoStrips.burnDelay
                },
                切菜板_芹菜: {
                    加工时间_秒: CONFIG.Stations.ChoppingBoard.recipes.RawCelery.processTime
                },
                切菜板_土豆: {
                    加工时间_秒: CONFIG.Stations.ChoppingBoard.recipes.RawPotato.processTime
                }
            },
            
            订单价格: {
                烤肉订单: {
                    基础价格: CONFIG.Orders.OrderMeat.basePrice,
                    生成概率: CONFIG.Orders.OrderMeat.probability
                },
                切菜订单: {
                    基础价格: CONFIG.Orders.OrderCelery.basePrice,
                    生成概率: CONFIG.Orders.OrderCelery.probability
                }
            },
            
            小费配置: {
                绿色状态: CONFIG.Customer.tips.green,
                黄色状态: CONFIG.Customer.tips.yellow,
                红色状态: CONFIG.Customer.tips.red
            },
            
            道具配置: {
                冰冻: {
                    持续时间_秒: CONFIG.Powerups.Freeze.duration,
                    冷却时间_秒: CONFIG.Powerups.Freeze.cooldown
                },
                辣椒喷雾: {
                    持续时间_秒: CONFIG.Powerups.Chili.duration,
                    冷却时间_秒: CONFIG.Powerups.Chili.cooldown
                }
            },
            
            共享订单: {
                检测间隔_秒: CONFIG.ModeCoop.sharedOrder.checkInterval,
                触发概率: CONFIG.ModeCoop.sharedOrder.triggerChance,
                持续时间_秒: CONFIG.ModeCoop.sharedOrder.duration
            },
            
            玩家配置: {
                移动速度: CONFIG.Player.moveSpeed,
                最大手持数量: CONFIG.Player.maxSlots
            }
        };
        
        // 转为 JSON 字符串
        var jsonStr = JSON.stringify(exportData, null, 2);
        
        // 创建 Blob 并触发下载
        var blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        
        var a = document.createElement('a');
        a.href = url;
        a.download = '游戏配置_' + timestamp + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        console.log('配置已导出:', a.download);
    };
    
    // ==================== localStorage 存储 ====================
    
    /**
     * 保存当前配置到 localStorage
     */
    self.saveToStorage = function() {
        try {
            var configToSave = {};
            for (var key in defaultValues) {
                var currentVal = self.getValue(key);
                // 只保存与默认值不同的配置
                if (currentVal !== defaultValues[key]) {
                    configToSave[key] = currentVal;
                }
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(configToSave));
            console.log('配置已保存到本地存储');
            return true;
        } catch (e) {
            console.error('保存配置失败:', e);
            return false;
        }
    };
    
    /**
     * 从 localStorage 加载配置
     */
    self.loadFromStorage = function() {
        try {
            var saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                var configData = JSON.parse(saved);
                var loadedCount = 0;
                for (var key in configData) {
                    if (defaultValues[key] !== undefined) {
                        self.setValue(key, configData[key]);
                        loadedCount++;
                    }
                }
                if (loadedCount > 0) {
                    console.log('已加载 ' + loadedCount + ' 项自定义配置');
                }
                return true;
            }
        } catch (e) {
            console.error('加载配置失败:', e);
        }
        return false;
    };
    
    /**
     * 创建当前配置快照
     */
    self.createSnapshot = function() {
        var snapshot = {};
        for (var key in defaultValues) {
            snapshot[key] = self.getValue(key);
        }
        return snapshot;
    };
    
    /**
     * 检测配置是否有变化
     */
    self.hasChanges = function() {
        for (var key in entrySnapshot) {
            if (self.getValue(key) !== entrySnapshot[key]) {
                return true;
            }
        }
        return false;
    };
    
    /**
     * 获取修改项数量
     */
    self.getModifiedCount = function() {
        var count = 0;
        for (var key in defaultValues) {
            if (self.getValue(key) !== defaultValues[key]) {
                count++;
            }
        }
        return count;
    };
    
    /**
     * 应用预设配置
     */
    self.applyPreset = function(presetKey) {
        var preset = presets[presetKey];
        if (!preset) return;
        
        if (presetKey === 'normal') {
            // 标准模式 = 重置为默认值
            self.resetAll();
        } else if (preset.values) {
            // 先重置为默认，再应用预设
            self.resetAll();
            for (var key in preset.values) {
                if (defaultValues[key] !== undefined) {
                    self.setValue(key, preset.values[key]);
                }
            }
        }
    };
    
    // ==================== 界面控制 ====================
    
    self.open = function() {
        self.isOpen = true;
        self.scrollY = 0;
        self.activeSlider = null;
        self.isDragging = false;
        self.showConfirmDialog = false;
        
        // 记录进入时的配置快照
        entrySnapshot = self.createSnapshot();
    };
    
    self.close = function() {
        self.isOpen = false;
        self.showConfirmDialog = false;
    };
    
    /**
     * 尝试关闭编辑器（检测变化）
     */
    self.tryClose = function() {
        if (self.hasChanges()) {
            // 有变化，显示确认弹窗
            self.showConfirmDialog = true;
            self.confirmDialogType = 'save';
        } else {
            // 无变化，直接关闭
            self.close();
        }
    };
    
    /**
     * 确认保存并关闭
     */
    self.confirmSaveAndClose = function() {
        self.saveToStorage();
        self.close();
    };
    
    /**
     * 不保存直接关闭
     */
    self.discardAndClose = function() {
        // 恢复到进入时的状态
        for (var key in entrySnapshot) {
            self.setValue(key, entrySnapshot[key]);
        }
        self.close();
    };
    
    // ==================== 渲染 ====================
    
    self.render = function(ctx) {
        if (!self.isOpen) return;
        
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        
        // 半透明背景（暖色调）
        var colors = CONFIG.UI.colors;
        ctx.fillStyle = 'rgba(30, 15, 10, 0.92)';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 标题（金色）
        ctx.fillStyle = colors.accent;
        ctx.font = 'bold 42px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('⚙️ 数值编辑器', screenWidth / 2, 50);
        
        // 修改数量提示
        var modCount = self.getModifiedCount();
        if (modCount > 0) {
            ctx.fillStyle = colors.secondary;  // 香橙黄
            ctx.font = '16px Microsoft YaHei';
            ctx.fillText('已修改 ' + modCount + ' 项配置', screenWidth / 2, 75);
        } else {
            ctx.fillStyle = colors.textHint;
            ctx.font = '16px Microsoft YaHei';
            ctx.fillText('当前为默认配置', screenWidth / 2, 75);
        }
        
        // 关闭按钮
        self.renderCloseButton(ctx, screenWidth - 50, 50);
        
        // 重置全部按钮
        self.renderResetAllButton(ctx, 80, 50);
        
        // 导出配置按钮
        self.renderExportButton(ctx, 220, 50);
        
        // 预设按钮区域
        self.renderPresetButtons(ctx, screenWidth / 2, 105);
        
        // 内容区域
        var contentY = 145;
        var contentHeight = screenHeight - 195;
        
        // 裁剪区域
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, contentY, screenWidth, contentHeight);
        ctx.clip();
        
        // 渲染配置项
        var y = contentY - self.scrollY + 10;
        var itemHeight = 80;
        var categoryHeight = 55;
        
        for (var c = 0; c < configItems.length; c++) {
            var category = configItems[c];
            
            // 分类标题
            if (y + categoryHeight > contentY - 20 && y < contentY + contentHeight + 20) {
                ctx.fillStyle = colors.secondary;  // 香橙黄
                ctx.font = 'bold 24px Microsoft YaHei';
                ctx.textAlign = 'left';
                ctx.fillText(category.category, 30, y + 35);
                
                // 分隔线
                ctx.strokeStyle = 'rgba(243, 156, 18, 0.3)';  // 香橙黄透明
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(30, y + 48);
                ctx.lineTo(screenWidth - 30, y + 48);
                ctx.stroke();
            }
            y += categoryHeight;
            
            // 配置项
            for (var i = 0; i < category.items.length; i++) {
                var item = category.items[i];
                
                if (y + itemHeight > contentY - 20 && y < contentY + contentHeight + 20) {
                    self.renderConfigItem(ctx, item, 30, y, screenWidth - 60, itemHeight);
                }
                y += itemHeight;
            }
            
            y += 10; // 分类间距
        }
        
        // 计算最大滚动
        self.maxScrollY = Math.max(0, y + self.scrollY - contentY - contentHeight + 50);
        
        ctx.restore();
        
        // 滚动条
        if (self.maxScrollY > 0) {
            self.renderScrollbar(ctx, screenWidth - 15, contentY, 8, contentHeight);
        }
        
        // 底部提示
        ctx.fillStyle = colors.textHint;
        ctx.font = '16px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('↑↓ 滚动 · 双击配置项重置 · 修改将在关闭时提示保存', screenWidth / 2, screenHeight - 25);
        
        // 确认弹窗
        if (self.showConfirmDialog) {
            self.renderConfirmDialog(ctx, screenWidth, screenHeight);
        }
    };
    
    /**
     * 渲染预设按钮
     */
    self.renderPresetButtons = function(ctx, centerX, y) {
        var buttonWidth = 130;
        var buttonHeight = 36;
        var spacing = 15;
        var totalWidth = buttonWidth * 3 + spacing * 2;
        var startX = centerX - totalWidth / 2;
        
        var presetKeys = ['easy', 'normal', 'hard'];
        var colors = ['#4CAF50', '#FF9800', '#E53935'];
        
        self._presetButtonBounds = [];
        
        for (var i = 0; i < presetKeys.length; i++) {
            var preset = presets[presetKeys[i]];
            var x = startX + i * (buttonWidth + spacing);
            var color = colors[i];
            
            // 按钮背景
            ctx.fillStyle = color;
            self.roundRect(ctx, x, y, buttonWidth, buttonHeight, 18);
            ctx.fill();
            
            // 按钮文字
            ctx.fillStyle = '#FFF';
            ctx.font = 'bold 16px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText(preset.name, x + buttonWidth / 2, y + buttonHeight / 2 + 6);
            
            // 保存按钮位置
            self._presetButtonBounds.push({
                x: x,
                y: y,
                width: buttonWidth,
                height: buttonHeight,
                key: presetKeys[i]
            });
        }
    };
    
    /**
     * 渲染确认弹窗
     */
    self.renderConfirmDialog = function(ctx, screenWidth, screenHeight) {
        // 遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        
        // 弹窗
        var dialogWidth = 420;
        var dialogHeight = 200;
        var dialogX = (screenWidth - dialogWidth) / 2;
        var dialogY = (screenHeight - dialogHeight) / 2;
        
        // 弹窗背景
        ctx.fillStyle = '#2D2D2D';
        self.roundRect(ctx, dialogX, dialogY, dialogWidth, dialogHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        self.roundRect(ctx, dialogX, dialogY, dialogWidth, dialogHeight, 20);
        ctx.stroke();
        
        // 图标
        ctx.font = '48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('💾', screenWidth / 2, dialogY + 60);
        
        // 标题
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 24px Microsoft YaHei';
        ctx.fillText('检测到数值更改', screenWidth / 2, dialogY + 100);
        
        // 提示文字
        ctx.fillStyle = '#AAA';
        ctx.font = '18px Microsoft YaHei';
        ctx.fillText('是否保存当前配置？', screenWidth / 2, dialogY + 130);
        
        // 按钮
        var btnWidth = 140;
        var btnHeight = 45;
        var btnY = dialogY + dialogHeight - 65;
        var btnSpacing = 30;
        
        // 保存按钮
        var saveBtnX = screenWidth / 2 - btnWidth - btnSpacing / 2;
        ctx.fillStyle = '#4CAF50';
        self.roundRect(ctx, saveBtnX, btnY, btnWidth, btnHeight, 22);
        ctx.fill();
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 20px Microsoft YaHei';
        ctx.fillText('✓ 保存', saveBtnX + btnWidth / 2, btnY + btnHeight / 2 + 7);
        
        // 不保存按钮
        var discardBtnX = screenWidth / 2 + btnSpacing / 2;
        ctx.fillStyle = '#757575';
        self.roundRect(ctx, discardBtnX, btnY, btnWidth, btnHeight, 22);
        ctx.fill();
        ctx.fillStyle = '#FFF';
        ctx.fillText('✗ 不保存', discardBtnX + btnWidth / 2, btnY + btnHeight / 2 + 7);
        
        // 保存按钮位置
        self._confirmSaveBtnBounds = { x: saveBtnX, y: btnY, width: btnWidth, height: btnHeight };
        self._confirmDiscardBtnBounds = { x: discardBtnX, y: btnY, width: btnWidth, height: btnHeight };
    };
    
    /**
     * 渲染单个配置项
     */
    self.renderConfigItem = function(ctx, item, x, y, width, height) {
        var currentValue = self.getValue(item.key);
        var defaultValue = self.getDefaultValue(item.key);
        var isModified = currentValue !== defaultValue;
        
        // 处理百分比显示
        var displayValue = item.isPercent ? (currentValue * 100) : currentValue;
        var displayDefault = item.isPercent ? (defaultValue * 100) : defaultValue;
        
        // 背景 - 修改项使用更明显的高亮
        if (isModified) {
            // 修改项：橙色渐变背景 + 左侧高亮条
            var bgGradient = ctx.createLinearGradient(x, y, x + width, y);
            bgGradient.addColorStop(0, 'rgba(255, 152, 0, 0.25)');
            bgGradient.addColorStop(1, 'rgba(255, 152, 0, 0.08)');
            ctx.fillStyle = bgGradient;
            ctx.fillRect(x, y, width, height - 5);
            
            // 左侧高亮条
            ctx.fillStyle = '#FF9800';
            ctx.fillRect(x, y, 4, height - 5);
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.fillRect(x, y, width, height - 5);
        }
        
        // 修改标记图标
        if (isModified) {
            ctx.fillStyle = '#FF9800';
            ctx.font = '16px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('●', x + 12, y + 30);
        }
        
        // 标签
        ctx.fillStyle = isModified ? '#FFE0B2' : '#FFF';
        ctx.font = '22px Microsoft YaHei';
        ctx.textAlign = 'left';
        ctx.fillText(item.label, x + (isModified ? 35 : 15), y + 30);
        
        // 当前值
        var valueText = displayValue.toFixed(item.step < 1 ? 1 : 0) + ' ' + item.unit;
        ctx.fillStyle = isModified ? '#FFB74D' : '#4CAF50';
        ctx.font = 'bold 24px Microsoft YaHei';
        ctx.textAlign = 'right';
        ctx.fillText(valueText, x + width - 15, y + 30);
        
        // 默认值对比提示
        if (isModified) {
            ctx.fillStyle = '#888';
            ctx.font = '14px Microsoft YaHei';
            var diffText = '默认: ' + displayDefault.toFixed(item.step < 1 ? 1 : 0);
            // 显示变化方向
            if (displayValue > displayDefault) {
                diffText += ' ↑';
            } else {
                diffText += ' ↓';
            }
            ctx.fillText(diffText, x + width - 130, y + 30);
        }
        
        // 滑块
        var sliderX = x + 15;
        var sliderY = y + 48;
        var sliderWidth = width - 30;
        var sliderHeight = 18;
        
        // 计算滑块位置
        var minVal = item.isPercent ? item.min / 100 : item.min;
        var maxVal = item.isPercent ? item.max / 100 : item.max;
        var progress = (currentValue - minVal) / (maxVal - minVal);
        progress = Math.max(0, Math.min(1, progress));
        
        // 滑块背景
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        self.roundRect(ctx, sliderX, sliderY, sliderWidth, sliderHeight, 9);
        ctx.fill();
        
        // 滑块进度
        var progressWidth = sliderWidth * progress;
        if (progressWidth > 0) {
            var gradient = ctx.createLinearGradient(sliderX, 0, sliderX + sliderWidth, 0);
            gradient.addColorStop(0, '#4CAF50');
            gradient.addColorStop(1, '#8BC34A');
            ctx.fillStyle = gradient;
            self.roundRect(ctx, sliderX, sliderY, progressWidth, sliderHeight, 9);
            ctx.fill();
        }
        
        // 滑块手柄
        var handleX = sliderX + progressWidth;
        var handleRadius = 14;
        
        ctx.fillStyle = '#FFF';
        ctx.beginPath();
        ctx.arc(handleX, sliderY + sliderHeight / 2, handleRadius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#4CAF50';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 保存滑块信息用于交互检测
        item._sliderBounds = {
            x: sliderX,
            y: sliderY,
            width: sliderWidth,
            height: sliderHeight,
            handleX: handleX,
            handleY: sliderY + sliderHeight / 2,
            handleRadius: handleRadius,
            itemY: y,
            itemHeight: height
        };
    };
    
    /**
     * 渲染关闭按钮
     */
    self.renderCloseButton = function(ctx, x, y) {
        ctx.fillStyle = '#E74C3C';
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 10);
        ctx.lineTo(x + 10, y + 10);
        ctx.moveTo(x + 10, y - 10);
        ctx.lineTo(x - 10, y + 10);
        ctx.stroke();
        
        // 保存按钮位置
        self._closeButtonBounds = { x: x, y: y, radius: 28 };
    };
    
    /**
     * 渲染重置全部按钮
     */
    self.renderResetAllButton = function(ctx, x, y) {
        ctx.fillStyle = '#9C27B0';
        self.roundRect(ctx, x - 60, y - 22, 120, 44, 22);
        ctx.fill();
        
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 16px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('🔄 重置全部', x, y + 7);
        
        // 保存按钮位置
        self._resetAllButtonBounds = { x: x - 60, y: y - 22, width: 120, height: 44 };
    };
    
    /**
     * 渲染导出配置按钮
     */
    self.renderExportButton = function(ctx, x, y) {
        ctx.fillStyle = '#2196F3';
        self.roundRect(ctx, x - 60, y - 22, 120, 44, 22);
        ctx.fill();
        
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 16px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText('📤 导出配置', x, y + 7);
        
        // 保存按钮位置
        self._exportButtonBounds = { x: x - 60, y: y - 22, width: 120, height: 44 };
    };
    
    /**
     * 渲染滚动条
     */
    self.renderScrollbar = function(ctx, x, y, width, height) {
        // 背景
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        self.roundRect(ctx, x, y, width, height, 4);
        ctx.fill();
        
        // 滑块
        var scrollRatio = self.scrollY / self.maxScrollY;
        var thumbHeight = Math.max(30, height * (height / (height + self.maxScrollY)));
        var thumbY = y + scrollRatio * (height - thumbHeight);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        self.roundRect(ctx, x, thumbY, width, thumbHeight, 4);
        ctx.fill();
    };
    
    /**
     * 绘制圆角矩形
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
    
    // ==================== 交互处理 ====================
    
    /**
     * 处理点击事件
     */
    self.handleClick = function(x, y) {
        if (!self.isOpen) return false;
        
        // 如果确认弹窗打开，优先处理弹窗点击
        if (self.showConfirmDialog) {
            return self.handleConfirmDialogClick(x, y);
        }
        
        // 关闭按钮 - 改为尝试关闭（检测变化）
        if (self._closeButtonBounds) {
            var cb = self._closeButtonBounds;
            var dist = Math.sqrt(Math.pow(x - cb.x, 2) + Math.pow(y - cb.y, 2));
            if (dist <= cb.radius) {
                self.tryClose();
                return true;
            }
        }
        
        // 重置全部按钮
        if (self._resetAllButtonBounds) {
            var rb = self._resetAllButtonBounds;
            if (x >= rb.x && x <= rb.x + rb.width && y >= rb.y && y <= rb.y + rb.height) {
                self.resetAll();
                return true;
            }
        }
        
        // 导出配置按钮
        if (self._exportButtonBounds) {
            var eb = self._exportButtonBounds;
            if (x >= eb.x && x <= eb.x + eb.width && y >= eb.y && y <= eb.y + eb.height) {
                self.exportConfig();
                return true;
            }
        }
        
        // 预设按钮
        if (self._presetButtonBounds) {
            for (var i = 0; i < self._presetButtonBounds.length; i++) {
                var pb = self._presetButtonBounds[i];
                if (x >= pb.x && x <= pb.x + pb.width && y >= pb.y && y <= pb.y + pb.height) {
                    self.applyPreset(pb.key);
                    return true;
                }
            }
        }
        
        return true; // 阻止事件传递到菜单
    };
    
    /**
     * 处理确认弹窗点击
     */
    self.handleConfirmDialogClick = function(x, y) {
        // 保存按钮
        if (self._confirmSaveBtnBounds) {
            var sb = self._confirmSaveBtnBounds;
            if (x >= sb.x && x <= sb.x + sb.width && y >= sb.y && y <= sb.y + sb.height) {
                self.confirmSaveAndClose();
                return true;
            }
        }
        
        // 不保存按钮
        if (self._confirmDiscardBtnBounds) {
            var db = self._confirmDiscardBtnBounds;
            if (x >= db.x && x <= db.x + db.width && y >= db.y && y <= db.y + db.height) {
                self.discardAndClose();
                return true;
            }
        }
        
        return true; // 阻止事件传递
    };
    
    /**
     * 处理双击事件（重置单项）
     */
    self.handleDoubleClick = function(x, y) {
        if (!self.isOpen) return false;
        
        var contentY = 90;
        var adjustedY = y + self.scrollY - contentY;
        
        // 检查是否点击了某个配置项
        for (var c = 0; c < configItems.length; c++) {
            var category = configItems[c];
            for (var i = 0; i < category.items.length; i++) {
                var item = category.items[i];
                if (item._sliderBounds) {
                    var bounds = item._sliderBounds;
                    if (y >= bounds.itemY && y <= bounds.itemY + bounds.itemHeight) {
                        self.resetSingle(item.key);
                        return true;
                    }
                }
            }
        }
        
        return true;
    };
    
    /**
     * 处理鼠标/触摸按下
     */
    self.handleMouseDown = function(x, y) {
        if (!self.isOpen) return false;
        
        // 检查是否点击了滑块
        for (var c = 0; c < configItems.length; c++) {
            var category = configItems[c];
            for (var i = 0; i < category.items.length; i++) {
                var item = category.items[i];
                if (item._sliderBounds) {
                    var bounds = item._sliderBounds;
                    if (x >= bounds.x && x <= bounds.x + bounds.width &&
                        y >= bounds.y - 5 && y <= bounds.y + bounds.height + 5) {
                        self.activeSlider = item;
                        self.isDragging = true;
                        self.updateSliderValue(item, x);
                        return true;
                    }
                }
            }
        }
        
        return true;
    };
    
    /**
     * 处理鼠标/触摸移动
     */
    self.handleMouseMove = function(x, y) {
        if (!self.isOpen) return false;
        
        if (self.isDragging && self.activeSlider) {
            self.updateSliderValue(self.activeSlider, x);
            return true;
        }
        
        return false;
    };
    
    /**
     * 处理鼠标/触摸释放
     */
    self.handleMouseUp = function() {
        self.isDragging = false;
        self.activeSlider = null;
    };
    
    /**
     * 更新滑块值
     */
    self.updateSliderValue = function(item, mouseX) {
        var bounds = item._sliderBounds;
        if (!bounds) return;
        
        var progress = (mouseX - bounds.x) / bounds.width;
        progress = Math.max(0, Math.min(1, progress));
        
        var minVal = item.isPercent ? item.min / 100 : item.min;
        var maxVal = item.isPercent ? item.max / 100 : item.max;
        var stepVal = item.isPercent ? item.step / 100 : item.step;
        
        var value = minVal + progress * (maxVal - minVal);
        
        // 对齐到步进值
        value = Math.round(value / stepVal) * stepVal;
        value = Math.max(minVal, Math.min(maxVal, value));
        
        // 设置值
        self.setValue(item.key, value);
    };
    
    /**
     * 处理滚动
     */
    self.handleScroll = function(deltaY) {
        if (!self.isOpen) return false;
        
        self.scrollY += deltaY;
        self.scrollY = Math.max(0, Math.min(self.maxScrollY, self.scrollY));
        
        return true;
    };
    
    return self;
})();

