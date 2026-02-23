/**
 * ============================================
 * 生化大逃杀 - 数值编辑器
 * Bio-Escape Config Editor
 * ============================================
 * 允许玩家在游戏开始前自定义游戏数值
 */

var ConfigEditor = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 编辑器状态
    // ========================================
    
    var isOpen = false;           // 编辑器是否打开
    var currentTab = 0;           // 当前标签页索引
    var scrollOffset = 0;         // 滚动偏移
    var hoveredItem = null;       // 鼠标悬停的项目
    var draggingSlider = null;    // 正在拖拽的滑动条
    var tooltipItem = null;       // 显示提示的项目
    var hasChanges = false;       // 是否有修改（本次会话）
    var showConfirmDialog = false; // 是否显示确认弹窗
    
    // 修改后的配置值
    var modifiedValues = {};
    
    // 本地存储的键名
    var STORAGE_KEY = 'bioEscape_customConfig';

    // ========================================
    // 可编辑数值定义
    // ========================================
    
    var tabs = [
        { id: 'character', name: '角色属性' },
        { id: 'weapon', name: '武器参数' },
        { id: 'monster', name: '怪物参数' },
        { id: 'rules', name: '游戏规则' },
        { id: 'wave', name: '回合系统' },
        { id: 'evac', name: '撤离设置' }
    ];

    // 数值配置项定义
    var editableItems = {
        character: [
            {
                id: 'human_hp',
                name: '人类HP',
                path: 'Human.hp',
                min: 10,
                max: 500,
                step: 10,
                defaultValue: 100,
                description: '人类角色的最大生命值，生命值归零则死亡'
            },
            {
                id: 'human_speed',
                name: '人类移动速度',
                path: 'Human.speed',
                min: 1.0,
                max: 10.0,
                step: 0.5,
                defaultValue: 3.5,
                description: '人类角色的移动速度（米/秒）'
            },
            {
                id: 'human_range',
                name: '攻击范围',
                path: 'Human.weapon.range',
                min: 2,
                max: 15,
                step: 1,
                defaultValue: 10,
                description: '人类自动射击的索敌范围（米）'
            }
        ],
        weapon: [
            {
                id: 'bullet_damage',
                name: '子弹伤害',
                path: 'Human.weapon.damage',
                min: 1,
                max: 50,
                step: 1,
                defaultValue: 5,
                description: '每发子弹造成的伤害值'
            },
            {
                id: 'fire_rate',
                name: '射速间隔',
                path: 'Human.weapon.fireRate',
                min: 0.1,
                max: 2.0,
                step: 0.05,
                defaultValue: 0.15,
                description: '两次射击之间的间隔时间（秒），越小越快'
            },
            {
                id: 'magazine_size',
                name: '弹夹容量',
                path: 'Human.weapon.magazineSize',
                min: 1,
                max: 50,
                step: 1,
                defaultValue: 30,
                description: '弹夹可容纳的子弹数量'
            },
            {
                id: 'reload_time',
                name: '换弹时间',
                path: 'Human.weapon.reloadTime',
                min: 0.5,
                max: 5.0,
                step: 0.5,
                defaultValue: 1.0,
                description: '换弹所需时间（秒）'
            },
            {
                id: 'knockback_minion',
                name: '杂兵击退距离',
                path: 'Effects.knockback.minion.distance',
                min: 0,
                max: 2.0,
                step: 0.1,
                defaultValue: 0.5,
                description: '子弹击中杂兵时的击退距离（米）'
            },
            {
                id: 'knockback_monster_distance',
                name: '怪物玩家击退距离',
                path: 'Effects.knockback.monsterPlayer.distance',
                min: 0,
                max: 2.0,
                step: 0.1,
                defaultValue: 0.5,
                description: '子弹击中怪物玩家时的击退距离（米）'
            },
            {
                id: 'knockback_monster_duration',
                name: '怪物玩家击退时间',
                path: 'Effects.knockback.monsterPlayer.duration',
                min: 0.05,
                max: 1.0,
                step: 0.05,
                defaultValue: 0.2,
                description: '怪物玩家被击退的持续时间（秒）'
            },
            {
                id: 'cross_floor_shooting',
                name: '跨层射击',
                path: 'Human.weapon.crossFloorShooting',
                type: 'checkbox',
                defaultValue: false,
                description: '勾选时可以射击不同楼层的敌人，取消勾选时只能射击同一楼层的敌人'
            }
        ],
        monster: [
            {
                id: 'monster_hp',
                name: '怪物玩家HP',
                path: 'MonsterPlayer.hp',
                min: 100,
                max: 2000,
                step: 50,
                defaultValue: 450,
                description: '怪物玩家的最大生命值'
            },
            {
                id: 'monster_speed',
                name: '怪物玩家速度',
                path: 'MonsterPlayer.speed',
                min: 1.0,
                max: 10.0,
                step: 0.5,
                defaultValue: 3.5,
                description: '怪物玩家的移动速度（米/秒）'
            },
            {
                id: 'monster_damage',
                name: '怪物玩家伤害',
                path: 'MonsterPlayer.melee.damage',
                min: 5,
                max: 100,
                step: 5,
                defaultValue: 20,
                description: '怪物玩家每次攻击造成的伤害'
            },
            {
                id: 'monster_attack_rate',
                name: '怪物攻击间隔',
                path: 'MonsterPlayer.melee.attackRate',
                min: 0.3,
                max: 3.0,
                step: 0.1,
                defaultValue: 1.0,
                description: '怪物玩家攻击的间隔时间（秒）'
            },
            {
                id: 'monster_attack_range',
                name: '怪物攻击范围',
                path: 'MonsterPlayer.melee.range',
                min: 0.5,
                max: 3.0,
                step: 0.1,
                defaultValue: 1.0,
                description: '怪物玩家的攻击范围（米）'
            },
            {
                id: 'monster_recovery_time',
                name: '怪物攻击后摇',
                path: 'MonsterPlayer.melee.recoveryTime',
                min: 0,
                max: 2.0,
                step: 0.1,
                defaultValue: 0.8,
                description: '怪物玩家攻击后的硬直时间（秒），期间无法移动'
            },
            {
                id: 'monster_respawn',
                name: '怪物复活时间',
                path: 'Game.monsterRespawnTime',
                min: 1,
                max: 30,
                step: 1,
                defaultValue: 6,
                description: '怪物玩家死亡后复活所需时间（秒）'
            },
            {
                id: 'minion_hp',
                name: '杂兵HP',
                path: 'MonsterMinion.hp',
                min: 10,
                max: 500,
                step: 10,
                defaultValue: 30,
                description: '怪物杂兵的最大生命值'
            },
            {
                id: 'minion_speed',
                name: '杂兵速度',
                path: 'MonsterMinion.speed',
                min: 0.5,
                max: 8.0,
                step: 0.5,
                defaultValue: 1,
                description: '怪物杂兵的移动速度（米/秒）'
            },
            {
                id: 'minion_damage',
                name: '杂兵伤害',
                path: 'MonsterMinion.melee.damage',
                min: 1,
                max: 50,
                step: 1,
                defaultValue: 5,
                description: '怪物杂兵每次攻击造成的伤害'
            },
            {
                id: 'minion_door_damage',
                name: '杂兵破门伤害',
                path: 'MonsterMinion.melee.doorDamage',
                min: 5,
                max: 50,
                step: 5,
                defaultValue: 5,
                description: '杂兵攻击门时造成的伤害'
            },
            {
                id: 'minion_respawn',
                name: '杂兵复活时间',
                path: 'Game.minionRespawnTime',
                min: 1,
                max: 30,
                step: 1,
                defaultValue: 2,
                description: '杂兵死亡后复活所需时间（秒）'
            }
        ],
        rules: [
            {
                id: 'game_duration',
                name: '游戏时长',
                path: 'Game.matchDuration',
                min: 60,
                max: 600,
                step: 30,
                defaultValue: 300,
                description: '单局游戏的时间限制（秒）'
            },
            {
                id: 'human_count',
                name: '人类玩家数量',
                path: 'Game.humanCount',
                min: 1,
                max: 8,
                step: 1,
                defaultValue: 4,
                description: '人类玩家的数量（包括玩家控制的角色）'
            },
            {
                id: 'monster_player_count',
                name: '怪物玩家数量',
                path: 'Game.monsterPlayerCount',
                min: 0,
                max: 4,
                step: 1,
                defaultValue: 2,
                description: '怪物玩家的数量（由AI控制的强力怪物）'
            },
            {
                id: 'minion_enabled',
                name: '开启杂兵',
                path: 'Game.minionEnabled',
                type: 'checkbox',
                defaultValue: true,
                description: '是否在游戏中生成杂兵（普通僵尸）'
            },
            {
                id: 'camera_auto_offset',
                name: '镜头自动控制',
                path: 'Camera.autoOffsetEnabled',
                type: 'checkbox',
                defaultValue: false,
                description: '战斗时镜头自动朝敌人方向偏移，关闭后仅保留手动摇杆控制'
            },
            {
                id: 'ladder_climb_speed',
                name: '梯子攀爬速度',
                path: 'Ladder.climbSpeed',
                min: 1.0,
                max: 5.0,
                step: 0.5,
                defaultValue: 2.5,
                description: '角色攀爬梯子的速度（米/秒）'
            },
            {
                id: 'cover_initial_hp',
                name: '掩体初始血量',
                path: 'Cover.initialHp',
                min: 50,
                max: 500,
                step: 50,
                defaultValue: 200,
                description: '掩体的初始血量'
            },
            {
                id: 'cover_max_hp',
                name: '掩体最大血量',
                path: 'Cover.maxHp',
                min: 500,
                max: 3000,
                step: 100,
                defaultValue: 800,
                description: '掩体修复后的最大血量'
            },
            {
                id: 'cover_repair_rate',
                name: '掩体修复速度',
                path: 'Cover.repairRate',
                min: 20,
                max: 300,
                step: 20,
                defaultValue: 160,
                description: '掩体修复速度（HP/秒）'
            }
        ],
        // ========================================
        // 回合系统标签页
        // ========================================
        wave: [
            {
                id: 'wave_enabled',
                name: '回合系统',
                path: 'WaveSystem.enabled',
                type: 'checkbox',
                defaultValue: true,
                description: '是否启用回合制怪物生成系统（Level 2专用）'
            },
            {
                id: 'wave_prepare_time',
                name: '开局准备时间',
                path: 'WaveSystem.prepareTime',
                min: 0,
                max: 30,
                step: 5,
                defaultValue: 5,
                description: '游戏开始时玩家的准备时间（秒）'
            },
            {
                id: 'wave_countdown',
                name: '回合倒计时',
                path: 'WaveSystem.waveCountdown',
                min: 10,
                max: 60,
                step: 5,
                defaultValue: 15,
                description: '每个回合的倒计时时间（秒）'
            },
            {
                id: 'wave_spawn_interval',
                name: '怪物生成间隔',
                path: 'WaveSystem.spawnInterval',
                min: 0.1,
                max: 2.0,
                step: 0.1,
                defaultValue: 0.3,
                description: '回合内怪物的生成间隔（秒）'
            },
            {
                id: 'wave_monster_multiplier',
                name: '怪物数量倍率',
                path: 'WaveSystem.monsterMultiplier',
                min: 1,
                max: 10,
                step: 1,
                defaultValue: 4,
                description: '怪物数量 = 存活玩家 × 回合数 × 此倍率'
            },
            {
                id: 'wave_spawn_point_count',
                name: '出生点数量',
                path: 'WaveSystem.spawnPointCount',
                min: 1,
                max: 5,
                step: 1,
                defaultValue: 2,
                description: '每回合选择的怪物出生点数量'
            }
        ],
        // ========================================
        // 撤离设置标签页
        // ========================================
        evac: [
            {
                id: 'evac_countdown',
                name: '撤离倒计时',
                path: 'Evacuation.countdownDuration',
                min: 10,
                max: 120,
                step: 5,
                defaultValue: 45,
                description: '撤离区开启后的倒计时时间（秒）'
            },
            {
                id: 'signal_activation_time',
                name: '信号器激活时间',
                path: 'SignalTransmitter.activationTime',
                min: 3,
                max: 30,
                step: 1,
                defaultValue: 10,
                description: '信号发射器需要站立激活的时间（秒）'
            }
        ]
    };

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化编辑器
     */
    self.init = function() {
        // 从本地存储加载配置
        loadFromStorage();
        
        // 应用配置
        applyModifiedValues();
        
        console.log('[ConfigEditor] 数值编辑器初始化完成');
    };

    /**
     * 从本地存储加载配置
     */
    function loadFromStorage() {
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                var loadedValues = JSON.parse(stored);
                modifiedValues = {};
                
                // 验证每个路径是否有效
                Object.keys(loadedValues).forEach(function(path) {
                    if (isValidPath(path)) {
                        modifiedValues[path] = loadedValues[path];
                    } else {
                        console.warn('[ConfigEditor] 忽略无效配置路径:', path);
                    }
                });
                
                console.log('[ConfigEditor] 已加载本地配置');
            } else {
                modifiedValues = {};
            }
        } catch (e) {
            console.warn('[ConfigEditor] 加载配置失败:', e);
            modifiedValues = {};
        }
    }
    
    /**
     * 检查配置路径是否有效
     */
    function isValidPath(path) {
        var parts = path.split('.');
        var obj = CONFIG;
        for (var i = 0; i < parts.length; i++) {
            if (obj === undefined || obj === null || obj[parts[i]] === undefined) {
                return false;
            }
            obj = obj[parts[i]];
        }
        return true;
    }

    /**
     * 保存配置到本地存储
     */
    function saveToStorage() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(modifiedValues));
            console.log('[ConfigEditor] 配置已保存到本地存储');
        } catch (e) {
            console.warn('[ConfigEditor] 保存配置失败:', e);
        }
    }

    /**
     * 应用修改后的值到CONFIG
     */
    function applyModifiedValues() {
        Object.keys(modifiedValues).forEach(function(path) {
            setConfigValue(path, modifiedValues[path]);
        });
    }

    /**
     * 根据路径设置CONFIG中的值
     */
    function setConfigValue(path, value) {
        var parts = path.split('.');
        var obj = CONFIG;
        for (var i = 0; i < parts.length - 1; i++) {
            if (obj[parts[i]] === undefined) {
                console.warn('[ConfigEditor] 配置路径不存在:', path);
                return;
            }
            obj = obj[parts[i]];
        }
        obj[parts[parts.length - 1]] = value;
    }

    /**
     * 根据路径获取CONFIG中的值
     */
    function getConfigValue(path) {
        var parts = path.split('.');
        var obj = CONFIG;
        for (var i = 0; i < parts.length; i++) {
            if (obj[parts[i]] === undefined) {
                return undefined;
            }
            obj = obj[parts[i]];
        }
        return obj;
    }

    /**
     * 获取项目当前值（优先使用修改后的值）
     */
    function getItemValue(item) {
        if (modifiedValues[item.path] !== undefined) {
            return modifiedValues[item.path];
        }
        var configValue = getConfigValue(item.path);
        return configValue !== undefined ? configValue : item.defaultValue;
    }

    /**
     * 设置项目值
     */
    function setItemValue(item, value) {
        // checkbox 类型直接设置布尔值
        if (item.type === 'checkbox') {
            value = Boolean(value);
        } else {
            // 限制范围
            value = Math.max(item.min, Math.min(item.max, value));
            
            // 对齐到步进
            value = Math.round(value / item.step) * item.step;
            
            // 修正浮点精度
            value = parseFloat(value.toFixed(2));
        }
        
        modifiedValues[item.path] = value;
        setConfigValue(item.path, value);
        saveToStorage();
        
        // 标记有修改
        hasChanges = true;
    }

    // ========================================
    // 编辑器控制
    // ========================================

    /**
     * 打开编辑器
     */
    self.open = function() {
        // 应用配置到 CONFIG
        applyModifiedValues();
        
        isOpen = true;
        currentTab = 0;
        scrollOffset = 0;
        hoveredItem = null;
        draggingSlider = null;
        hasChanges = false;        // 重置修改标记
        showConfirmDialog = false; // 重置弹窗状态
        
        console.log('[ConfigEditor] 打开数值编辑器');
    };

    /**
     * 应用配置到 CONFIG（游戏开始时调用）
     */
    self.applyConfig = function() {
        // 先重置为默认值
        Object.keys(editableItems).forEach(function(tabId) {
            editableItems[tabId].forEach(function(item) {
                setConfigValue(item.path, item.defaultValue);
            });
        });
        
        // 再应用自定义配置
        Object.keys(modifiedValues).forEach(function(path) {
            setConfigValue(path, modifiedValues[path]);
        });
        
        console.log('[ConfigEditor] 已应用配置');
    };

    /**
     * 请求关闭编辑器（显示确认弹窗）
     */
    self.requestClose = function() {
        if (hasChanges) {
            showConfirmDialog = true;
        } else {
            self.close();
        }
    };

    /**
     * 关闭编辑器
     */
    self.close = function() {
        isOpen = false;
        draggingSlider = null;
        showConfirmDialog = false;
    };

    /**
     * 编辑器是否打开
     */
    self.isOpen = function() {
        return isOpen;
    };
    
    /**
     * 是否显示确认弹窗
     */
    self.isDialogOpen = function() {
        return showConfirmDialog;
    };
    
    /**
     * 关闭确认弹窗
     */
    self.closeDialog = function() {
        showConfirmDialog = false;
    };

    /**
     * 重置所有值为默认
     */
    self.resetAll = function() {
        modifiedValues = {};
        localStorage.removeItem(STORAGE_KEY);
        
        // 重新从默认值设置CONFIG
        Object.keys(editableItems).forEach(function(tabId) {
            editableItems[tabId].forEach(function(item) {
                setConfigValue(item.path, item.defaultValue);
            });
        });
        
        console.log('[ConfigEditor] 已重置所有配置为默认值');
    };

    /**
     * 导出配置为JSON
     */
    self.exportConfig = function() {
        // 收集所有配置项的详细信息
        var detailedValues = {};
        var categorizedValues = {};
        
        // 遍历所有标签页收集配置
        tabs.forEach(function(tab) {
            var tabItems = editableItems[tab.id];
            if (!tabItems) return;
            
            categorizedValues[tab.name] = {};
            
            tabItems.forEach(function(item) {
                var currentValue = getItemValue(item);
                var isModified = modifiedValues[item.path] !== undefined;
                
                // 详细值（用于恢复）
                detailedValues[item.path] = currentValue;
                
                // 分类值（用于阅读）
                categorizedValues[tab.name][item.name] = {
                    value: currentValue,
                    default: item.defaultValue,
                    modified: isModified,
                    type: item.type || 'slider'
                };
            });
        });
        
        var exportData = {
            version: '2.0',
            editorVersion: '数值编辑器 v2.0',
            timestamp: new Date().toISOString(),
            // 用于恢复的精简数据
            values: modifiedValues,
            // 所有当前值（包括默认值）
            allValues: detailedValues,
            // 分类展示（便于阅读）
            categories: categorizedValues,
            // 统计信息
            stats: {
                totalItems: Object.keys(detailedValues).length,
                modifiedItems: Object.keys(modifiedValues).length,
                tabCount: tabs.length
            }
        };
        
        var json = JSON.stringify(exportData, null, 2);
        var blob = new Blob([json], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        
        // 生成带时间戳的文件名
        var date = new Date();
        var filename = 'bio-escape-config-' + 
            date.getFullYear() + '-' +
            String(date.getMonth() + 1).padStart(2, '0') + '-' +
            String(date.getDate()).padStart(2, '0') + '-' +
            String(date.getHours()).padStart(2, '0') +
            String(date.getMinutes()).padStart(2, '0') +
            '.json';
        
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        console.log('[ConfigEditor] 配置已导出:', filename);
        console.log('[ConfigEditor] 导出统计: 共', exportData.stats.totalItems, '项配置,', 
                    exportData.stats.modifiedItems, '项已修改');
        
        // 显示导出成功提示
        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast('配置已导出: ' + filename, 2.0);
        }
    };

    /**
     * 导入配置
     */
    self.importConfig = function() {
        var input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        
        input.onchange = function(e) {
            var file = e.target.files[0];
            if (!file) return;
            
            var reader = new FileReader();
            reader.onload = function(e) {
                try {
                    var data = JSON.parse(e.target.result);
                    
                    // 兼容新旧版本的配置文件
                    var importedValues = data.values || {};
                    var importedVersion = data.version || '1.0';
                    
                    // 验证配置路径
                    var validValues = {};
                    var validCount = 0;
                    var invalidCount = 0;
                    
                    Object.keys(importedValues).forEach(function(path) {
                        if (isValidPath(path)) {
                            validValues[path] = importedValues[path];
                            validCount++;
                        } else {
                            console.warn('[ConfigEditor] 忽略无效配置路径:', path);
                            invalidCount++;
                        }
                    });
                    
                    if (validCount > 0) {
                        // 合并导入的配置
                        Object.keys(validValues).forEach(function(path) {
                            modifiedValues[path] = validValues[path];
                        });
                        
                        applyModifiedValues();
                        saveToStorage();
                        hasChanges = true;
                        
                        console.log('[ConfigEditor] 配置已导入 (版本:', importedVersion, ')');
                        console.log('[ConfigEditor] 导入统计: 有效', validCount, '项, 无效', invalidCount, '项');
                        
                        // 显示导入成功提示
                        var message = '已导入 ' + validCount + ' 项配置';
                        if (invalidCount > 0) {
                            message += '（' + invalidCount + ' 项无效已跳过）';
                        }
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast(message, 2.0);
                        } else {
                            alert(message);
                        }
                    } else {
                        alert('导入失败：配置文件中没有有效的配置项');
                    }
                } catch (err) {
                    console.error('[ConfigEditor] 导入失败:', err);
                    alert('导入失败：无效的配置文件格式');
                }
            };
            reader.readAsText(file);
        };
        
        input.click();
    };

    // ========================================
    // 渲染
    // ========================================

    /**
     * 渲染编辑器界面
     */
    self.render = function(ctx) {
        if (!isOpen) return;

        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;

        // 背景
        if (isCyber) {
            var gradient = ctx.createLinearGradient(0, 0, 0, h);
            gradient.addColorStop(0, '#0a0a12');
            gradient.addColorStop(0.5, '#0f0f1f');
            gradient.addColorStop(1, '#1a1a3a');
            ctx.fillStyle = gradient;
        } else {
            ctx.fillStyle = '#1a1a1a';
        }
        ctx.fillRect(0, 0, w, h);

        // 网格背景
        if (isCyber) {
            ctx.strokeStyle = 'rgba(0, 255, 170, 0.03)';
            ctx.lineWidth = 1;
            for (var x = 0; x < w; x += 40) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }
            for (var y = 0; y < h; y += 40) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
        }

        // 顶部栏
        renderHeader(ctx, w, h, isCyber);

        // 标签页
        renderTabs(ctx, w, h, isCyber);

        // 内容区域
        renderContent(ctx, w, h, isCyber);

        // 底部按钮
        renderFooter(ctx, w, h, isCyber);

        // 提示框
        renderTooltip(ctx, w, h, isCyber);
        
        // 确认弹窗（最顶层）
        if (showConfirmDialog) {
            renderConfirmDialog(ctx, w, h, isCyber);
        }
    };

    /**
     * 渲染顶部栏
     */
    function renderHeader(ctx, w, h, isCyber) {
        var headerHeight = 60;

        // 背景
        ctx.fillStyle = isCyber ? 'rgba(0, 20, 30, 0.8)' : 'rgba(30, 30, 30, 0.9)';
        ctx.fillRect(0, 0, w, headerHeight);

        // 底部边框
        ctx.strokeStyle = isCyber ? '#00ffaa' : '#444444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, headerHeight);
        ctx.lineTo(w, headerHeight);
        ctx.stroke();

        // 返回按钮
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#00ffaa';
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 10;
        } else {
            ctx.fillStyle = '#ffffff';
        }
        ctx.font = 'bold 24px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('← 返回', 20, headerHeight / 2);
        ctx.restore();

        // 标题
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#00ffaa';
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 15;
        } else {
            ctx.fillStyle = '#ffffff';
        }
        ctx.font = 'bold 28px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        var titleText = isCyber ? 'GAME CONFIG' : '数值编辑器';
        ctx.fillText(titleText, w / 2, headerHeight / 2 - 8);
        ctx.restore();
        
        // 作用域说明（显示当前编辑的关卡）
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#ff0066';
            ctx.shadowColor = '#ff0066';
            ctx.shadowBlur = 5;
        } else {
            ctx.fillStyle = '#888888';
        }
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        var scopeText = isCyber ? '▶ VIRUS ESCAPE (Level 2)' : '▶ 作用于：病毒大逃杀';
        ctx.fillText(scopeText, w / 2, headerHeight / 2 + 12);
        ctx.restore();
        
        // 修改状态指示
        if (hasChanges) {
            ctx.save();
            ctx.fillStyle = '#ffaa00';
            ctx.font = '12px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.fillText('● 已修改', w / 2, headerHeight / 2 + 28);
            ctx.restore();
        }

        // 重置按钮
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#ff6600';
            ctx.shadowColor = '#ff6600';
            ctx.shadowBlur = 10;
        } else {
            ctx.fillStyle = '#ff6666';
        }
        ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'right';
        ctx.fillText('重置全部', w - 20, headerHeight / 2);
        ctx.restore();
    }

    /**
     * 渲染标签页
     */
    function renderTabs(ctx, w, h, isCyber) {
        var tabY = 70;
        var tabHeight = 45;
        var tabWidth = w / tabs.length;
        // 根据标签页数量调整字体大小
        var fontSize = tabs.length > 5 ? 13 : 16;

        tabs.forEach(function(tab, index) {
            var isActive = index === currentTab;
            var x = index * tabWidth;

            // 背景
            if (isActive) {
                ctx.fillStyle = isCyber ? 'rgba(0, 255, 170, 0.2)' : 'rgba(76, 175, 80, 0.3)';
            } else {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            }
            ctx.fillRect(x, tabY, tabWidth, tabHeight);

            // 底部指示线
            if (isActive) {
                ctx.fillStyle = isCyber ? '#00ffaa' : '#4caf50';
                ctx.fillRect(x, tabY + tabHeight - 3, tabWidth, 3);
            }

            // 文字
            ctx.save();
            if (isActive) {
                ctx.fillStyle = isCyber ? '#00ffaa' : '#4caf50';
                if (isCyber) {
                    ctx.shadowColor = '#00ffaa';
                    ctx.shadowBlur = 10;
                }
            } else {
                ctx.fillStyle = '#888888';
            }
            ctx.font = (isActive ? 'bold ' : '') + fontSize + 'px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tab.name, x + tabWidth / 2, tabY + tabHeight / 2);
            ctx.restore();
        });
    }

    /**
     * 渲染内容区域
     */
    function renderContent(ctx, w, h, isCyber) {
        var contentY = 120;  // 稍微上移，避免顶部数值被裁剪
        var contentHeight = h - 245;
        var itemHeight = 80;
        var padding = 20;

        var tabId = tabs[currentTab].id;
        var items = editableItems[tabId];

        // 内容背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(0, contentY, w, contentHeight);

        // 裁剪区域（上方多留10px空间给数值显示）
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, contentY - 10, w, contentHeight + 10);
        ctx.clip();

        items.forEach(function(item, index) {
            var itemY = contentY + index * itemHeight - scrollOffset;

            // 检查是否在可见区域
            if (itemY + itemHeight < contentY || itemY > contentY + contentHeight) {
                return;
            }

            renderItem(ctx, item, padding, itemY, w - padding * 2, itemHeight - 10, isCyber);
        });

        ctx.restore();

        // 滚动指示
        var totalHeight = items.length * itemHeight;
        if (totalHeight > contentHeight) {
            var scrollbarHeight = (contentHeight / totalHeight) * contentHeight;
            var scrollbarY = contentY + (scrollOffset / totalHeight) * contentHeight;

            ctx.fillStyle = isCyber ? 'rgba(0, 255, 170, 0.3)' : 'rgba(255, 255, 255, 0.3)';
            ctx.fillRect(w - 8, scrollbarY, 6, scrollbarHeight);
        }
    }

    /**
     * 渲染单个配置项
     */
    function renderItem(ctx, item, x, y, width, height, isCyber) {
        var value = getItemValue(item);
        var isHovered = hoveredItem === item.id;
        var isModified = modifiedValues[item.path] !== undefined;

        // 背景
        if (isHovered) {
            ctx.fillStyle = isCyber ? 'rgba(0, 255, 170, 0.1)' : 'rgba(255, 255, 255, 0.1)';
            ctx.fillRect(x - 5, y, width + 10, height);
        }

        // 名称
        ctx.save();
        ctx.fillStyle = isCyber ? '#00ffaa' : '#ffffff';
        if (isModified) {
            ctx.fillStyle = isCyber ? '#ffaa00' : '#ffcc00';
        }
        ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(item.name, x, y + 5);
        ctx.restore();

        // 信息图标
        ctx.save();
        ctx.fillStyle = isCyber ? 'rgba(0, 255, 170, 0.5)' : 'rgba(255, 255, 255, 0.5)';
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText('ⓘ', x + item.name.length * 16 + 20, y + 7);
        ctx.restore();

        // ========== Checkbox 类型 ==========
        if (item.type === 'checkbox') {
            // 当前值显示（开/关）
            ctx.save();
            ctx.fillStyle = value ? (isCyber ? '#00ffaa' : '#4caf50') : '#888888';
            ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'right';
            ctx.fillText(value ? '开启' : '关闭', x + width, y + 8);
            ctx.restore();

            // 复选框
            var checkboxY = y + 35;
            var checkboxSize = 28;
            
            // 复选框背景
            ctx.fillStyle = 'rgba(50, 50, 50, 0.8)';
            ctx.beginPath();
            ctx.roundRect(x, checkboxY, checkboxSize, checkboxSize, 5);
            ctx.fill();
            
            // 复选框边框
            ctx.strokeStyle = isCyber ? '#00ffaa' : '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x, checkboxY, checkboxSize, checkboxSize, 5);
            ctx.stroke();
            
            // 如果选中，绘制勾选标记
            if (value) {
                ctx.save();
                ctx.strokeStyle = isCyber ? '#00ffaa' : '#4caf50';
                ctx.lineWidth = 4;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                if (isCyber) {
                    ctx.shadowColor = '#00ffaa';
                    ctx.shadowBlur = 8;
                }
                ctx.beginPath();
                ctx.moveTo(x + 6, checkboxY + 14);
                ctx.lineTo(x + 12, checkboxY + 20);
                ctx.lineTo(x + 22, checkboxY + 8);
                ctx.stroke();
                ctx.restore();
            }
            
            // 提示文字
            ctx.save();
            ctx.fillStyle = '#888888';
            ctx.font = '14px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'left';
            ctx.fillText('点击切换', x + checkboxSize + 10, checkboxY + 18);
            ctx.restore();

            // 存储复选框位置信息供点击检测使用
            item._checkboxRect = {
                x: x,
                y: checkboxY,
                width: checkboxSize,
                height: checkboxSize
            };
            item._infoIconRect = {
                x: x + item.name.length * 16 + 15,
                y: y + 2,
                width: 20,
                height: 20
            };
            return;
        }

        // ========== 滑动条类型（默认）==========
        // 当前值
        ctx.save();
        ctx.fillStyle = isCyber ? '#ffffff' : '#cccccc';
        ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'right';
        ctx.fillText(formatValue(value, item), x + width, y + 8);
        ctx.restore();

        // 滑动条（右侧留出空间给数字显示）
        var sliderY = y + 35;
        var sliderWidth = width - 40;  // 右侧留40px给最大值显示
        var sliderHeight = 20;

        // 滑动条背景
        ctx.fillStyle = 'rgba(50, 50, 50, 0.8)';
        ctx.beginPath();
        ctx.roundRect(x, sliderY, sliderWidth, sliderHeight, 5);
        ctx.fill();

        // 滑动条填充
        var percent = (value - item.min) / (item.max - item.min);
        var fillWidth = sliderWidth * percent;

        ctx.save();
        if (isCyber) {
            var gradient = ctx.createLinearGradient(x, sliderY, x + fillWidth, sliderY);
            gradient.addColorStop(0, '#004444');
            gradient.addColorStop(1, '#00ffaa');
            ctx.fillStyle = gradient;
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 5;
        } else {
            ctx.fillStyle = '#4caf50';
        }
        ctx.beginPath();
        ctx.roundRect(x, sliderY, fillWidth, sliderHeight, 5);
        ctx.fill();
        ctx.restore();

        // 滑块
        var knobX = x + fillWidth;
        ctx.save();
        ctx.fillStyle = isCyber ? '#00ffaa' : '#ffffff';
        if (isCyber) {
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.arc(knobX, sliderY + sliderHeight / 2, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 范围提示
        ctx.save();
        ctx.fillStyle = '#666666';
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText(formatValue(item.min, item), x, sliderY + sliderHeight + 15);
        ctx.textAlign = 'right';
        ctx.fillText(formatValue(item.max, item), x + width, sliderY + sliderHeight + 15);
        ctx.restore();

        // 存储滑动条位置信息供点击检测使用
        item._sliderRect = {
            x: x,
            y: sliderY,
            width: sliderWidth,  // 使用实际滑动条宽度
            height: sliderHeight
        };
        item._infoIconRect = {
            x: x + item.name.length * 16 + 15,
            y: y + 2,
            width: 20,
            height: 20
        };
    }

    /**
     * 格式化数值显示
     */
    function formatValue(value, item) {
        if (item.step < 1) {
            return value.toFixed(1);
        }
        return String(Math.round(value));
    }

    /**
     * 渲染底部按钮
     */
    function renderFooter(ctx, w, h, isCyber) {
        var footerY = h - 120;
        var footerHeight = 120;

        // 背景
        ctx.fillStyle = isCyber ? 'rgba(0, 20, 30, 0.8)' : 'rgba(30, 30, 30, 0.9)';
        ctx.fillRect(0, footerY, w, footerHeight);

        // 顶部边框
        ctx.strokeStyle = isCyber ? '#00ffaa' : '#444444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, footerY);
        ctx.lineTo(w, footerY);
        ctx.stroke();

        // 配置统计信息
        var totalItems = 0;
        var modifiedCount = Object.keys(modifiedValues).length;
        tabs.forEach(function(tab) {
            if (editableItems[tab.id]) {
                totalItems += editableItems[tab.id].length;
            }
        });
        
        ctx.save();
        ctx.fillStyle = isCyber ? '#88aaaa' : '#888888';
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('共 ' + totalItems + ' 项配置 | 已修改 ' + modifiedCount + ' 项', w / 2, footerY + 12);
        ctx.restore();

        // 保存按钮（突出显示）
        var saveY = footerY + 40;
        ctx.save();
        
        // 保存按钮发光背景
        if (isCyber) {
            ctx.shadowColor = '#00ff88';
            ctx.shadowBlur = 20;
        }
        
        // 保存按钮背景
        var saveWidth = 200;
        var saveHeight = 42;
        ctx.fillStyle = isCyber ? 'rgba(0, 80, 60, 0.8)' : 'rgba(76, 175, 80, 0.8)';
        ctx.beginPath();
        ctx.roundRect(w / 2 - saveWidth / 2, saveY - saveHeight / 2, saveWidth, saveHeight, 8);
        ctx.fill();
        
        // 保存按钮边框
        ctx.strokeStyle = isCyber ? '#00ff88' : '#4caf50';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 保存按钮文字
        ctx.fillStyle = isCyber ? '#00ff88' : '#ffffff';
        ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★ 保存配置 ★', w / 2, saveY);
        ctx.restore();

        // 导出/导入按钮
        var bottomY = footerY + 90;
        drawEditorButton(ctx, w / 4, bottomY, 130, 32, '📤 导出JSON', 
            isCyber ? '#00aaff' : '#2196f3', isCyber);
        drawEditorButton(ctx, w * 3 / 4, bottomY, 130, 32, '📥 导入JSON', 
            isCyber ? '#ff9900' : '#ff9800', isCyber);
    }

    /**
     * 绘制编辑器按钮
     */
    function drawEditorButton(ctx, x, y, width, height, text, color, isCyber) {
        ctx.save();

        if (isCyber) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 10;
        }

        // 背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - height / 2, width, height, 5);
        ctx.fill();

        // 边框
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // 文字
        ctx.fillStyle = color;
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);

        ctx.restore();
    }

    /**
     * 渲染提示框
     */
    function renderTooltip(ctx, w, h, isCyber) {
        if (!tooltipItem) return;

        var item = findItemById(tooltipItem);
        if (!item) return;

        var tooltipWidth = 280;
        var tooltipHeight = 60;
        var tooltipX = Math.min(w - tooltipWidth - 20, Math.max(20, lastMouseX - tooltipWidth / 2));
        var tooltipY = Math.max(20, lastMouseY - tooltipHeight - 20);

        // 背景
        ctx.save();
        ctx.fillStyle = isCyber ? 'rgba(0, 30, 40, 0.95)' : 'rgba(50, 50, 50, 0.95)';
        if (isCyber) {
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 15;
        }
        ctx.beginPath();
        ctx.roundRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight, 8);
        ctx.fill();

        // 边框
        ctx.strokeStyle = isCyber ? '#00ffaa' : '#666666';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        // 文字
        ctx.save();
        ctx.fillStyle = isCyber ? '#00ffaa' : '#ffffff';
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        // 自动换行
        var words = item.description;
        var maxWidth = tooltipWidth - 20;
        var lineHeight = 18;
        var lines = [];
        var currentLine = '';

        for (var i = 0; i < words.length; i++) {
            var testLine = currentLine + words[i];
            var metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && currentLine.length > 0) {
                lines.push(currentLine);
                currentLine = words[i];
            } else {
                currentLine = testLine;
            }
        }
        lines.push(currentLine);

        lines.forEach(function(line, index) {
            ctx.fillText(line, tooltipX + 10, tooltipY + 10 + index * lineHeight);
        });

        ctx.restore();
    }
    
    /**
     * 渲染确认弹窗
     */
    function renderConfirmDialog(ctx, w, h, isCyber) {
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, w, h);
        
        // 弹窗尺寸
        var dialogWidth = 350;
        var dialogHeight = 180;
        var dialogX = (w - dialogWidth) / 2;
        var dialogY = (h - dialogHeight) / 2;
        
        ctx.save();
        
        // 弹窗背景
        if (isCyber) {
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 30;
        }
        ctx.fillStyle = isCyber ? 'rgba(10, 20, 30, 0.95)' : 'rgba(40, 40, 40, 0.95)';
        ctx.beginPath();
        ctx.roundRect(dialogX, dialogY, dialogWidth, dialogHeight, 10);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = isCyber ? '#00ffaa' : '#666666';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.restore();
        
        // 标题
        ctx.save();
        ctx.fillStyle = isCyber ? '#00ffaa' : '#ffffff';
        if (isCyber) {
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 10;
        }
        ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('配置已自动保存', dialogX + dialogWidth / 2, dialogY + 40);
        ctx.restore();
        
        // 说明文字
        ctx.fillStyle = isCyber ? '#88ccaa' : '#cccccc';
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('您的修改已自动保存到本地', dialogX + dialogWidth / 2, dialogY + 70);
        ctx.fillText('确定要返回主菜单吗？', dialogX + dialogWidth / 2, dialogY + 90);
        
        // 按钮
        var btnY = dialogY + 140;
        var btnWidth = 100;
        var btnHeight = 35;
        
        // 确认按钮
        ctx.save();
        if (isCyber) {
            ctx.shadowColor = '#00ff88';
            ctx.shadowBlur = 10;
        }
        ctx.fillStyle = isCyber ? 'rgba(0, 80, 60, 0.8)' : 'rgba(76, 175, 80, 0.8)';
        ctx.beginPath();
        ctx.roundRect(dialogX + dialogWidth / 2 - btnWidth - 20, btnY - btnHeight / 2, btnWidth, btnHeight, 5);
        ctx.fill();
        ctx.strokeStyle = isCyber ? '#00ff88' : '#4caf50';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = isCyber ? '#00ff88' : '#ffffff';
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.fillText('确认返回', dialogX + dialogWidth / 2 - btnWidth / 2 - 20, btnY);
        ctx.restore();
        
        // 取消按钮
        ctx.save();
        if (isCyber) {
            ctx.shadowColor = '#ff6666';
            ctx.shadowBlur = 10;
        }
        ctx.fillStyle = isCyber ? 'rgba(80, 30, 30, 0.8)' : 'rgba(150, 60, 60, 0.8)';
        ctx.beginPath();
        ctx.roundRect(dialogX + dialogWidth / 2 + 20, btnY - btnHeight / 2, btnWidth, btnHeight, 5);
        ctx.fill();
        ctx.strokeStyle = isCyber ? '#ff6666' : '#d32f2f';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = isCyber ? '#ff6666' : '#ffffff';
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.fillText('继续编辑', dialogX + dialogWidth / 2 + btnWidth / 2 + 20, btnY);
        ctx.restore();
    }

    /**
     * 根据ID查找项目
     */
    function findItemById(id) {
        for (var tabId in editableItems) {
            var items = editableItems[tabId];
            for (var i = 0; i < items.length; i++) {
                if (items[i].id === id) {
                    return items[i];
                }
            }
        }
        return null;
    }

    // ========================================
    // 交互处理
    // ========================================

    var lastMouseX = 0;
    var lastMouseY = 0;

    /**
     * 处理鼠标/触摸移动
     */
    self.handleMouseMove = function(x, y) {
        if (!isOpen) return;

        lastMouseX = x;
        lastMouseY = y;

        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;

        // 处理滑动条拖拽
        if (draggingSlider) {
            var item = findItemById(draggingSlider);
            if (item && item._sliderRect) {
                var rect = item._sliderRect;
                var percent = (x - rect.x) / rect.width;
                percent = Math.max(0, Math.min(1, percent));
                var newValue = item.min + percent * (item.max - item.min);
                setItemValue(item, newValue);
            }
            return;
        }

        // 检测悬停
        var contentY = 120;
        var contentHeight = h - 245;
        var itemHeight = 80;

        if (y >= contentY && y <= contentY + contentHeight) {
            var tabId = tabs[currentTab].id;
            var items = editableItems[tabId];

            hoveredItem = null;
            tooltipItem = null;

            items.forEach(function(item, index) {
                var itemY = contentY + index * itemHeight - scrollOffset;

                if (y >= itemY && y < itemY + itemHeight) {
                    hoveredItem = item.id;

                    // 检测信息图标悬停
                    if (item._infoIconRect) {
                        var iconRect = item._infoIconRect;
                        if (x >= iconRect.x && x <= iconRect.x + iconRect.width &&
                            y >= itemY + 2 && y <= itemY + 22) {
                            tooltipItem = item.id;
                        }
                    }
                }
            });
        } else {
            hoveredItem = null;
            tooltipItem = null;
        }
    };

    /**
     * 处理鼠标/触摸按下
     */
    self.handleMouseDown = function(x, y) {
        if (!isOpen) return false;

        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        
        // 如果确认弹窗打开，只处理弹窗内的点击
        if (showConfirmDialog) {
            var dialogWidth = 350;
            var dialogHeight = 180;
            var dialogX = (w - dialogWidth) / 2;
            var dialogY = (h - dialogHeight) / 2;
            var btnY = dialogY + 140;
            var btnWidth = 100;
            var btnHeight = 35;
            
            // 确认返回按钮
            if (x >= dialogX + dialogWidth / 2 - btnWidth - 20 &&
                x <= dialogX + dialogWidth / 2 - 20 &&
                y >= btnY - btnHeight / 2 && y <= btnY + btnHeight / 2) {
                self.close();
                return true;
            }
            
            // 继续编辑按钮
            if (x >= dialogX + dialogWidth / 2 + 20 &&
                x <= dialogX + dialogWidth / 2 + btnWidth + 20 &&
                y >= btnY - btnHeight / 2 && y <= btnY + btnHeight / 2) {
                showConfirmDialog = false;
                return true;
            }
            
            // 点击弹窗外部不做任何操作
            return true;
        }

        // 检测返回按钮
        if (x >= 10 && x <= 120 && y >= 10 && y <= 50) {
            self.requestClose();
            return true;
        }

        // 检测重置按钮
        if (x >= w - 120 && x <= w - 10 && y >= 10 && y <= 50) {
            if (confirm('确定要重置所有配置为默认值吗？')) {
                self.resetAll();
                hasChanges = false;
            }
            return true;
        }

        // 检测标签页
        var tabY = 70;
        var tabHeight = 45;
        var tabWidth = w / tabs.length;

        if (y >= tabY && y <= tabY + tabHeight) {
            var tabIndex = Math.floor(x / tabWidth);
            if (tabIndex >= 0 && tabIndex < tabs.length) {
                currentTab = tabIndex;
                scrollOffset = 0;
                return true;
            }
        }

        // 检测滑动条
        var contentY = 120;
        var contentHeight = h - 245;
        var itemHeight = 80;

        if (y >= contentY && y <= contentY + contentHeight) {
            var tabId = tabs[currentTab].id;
            var items = editableItems[tabId];

            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                var itemY = contentY + i * itemHeight - scrollOffset;

                // 检测 checkbox 点击
                if (item._checkboxRect) {
                    var checkRect = item._checkboxRect;
                    var checkboxY = itemY + 35;

                    // 扩大点击区域，包括"点击切换"文字区域
                    if (x >= checkRect.x && x <= checkRect.x + 120 &&
                        y >= checkboxY - 5 && y <= checkboxY + checkRect.height + 5) {
                        // 切换 checkbox 值
                        var currentValue = getItemValue(item);
                        setItemValue(item, !currentValue);
                        return true;
                    }
                }

                // 检测滑动条点击
                if (item._sliderRect) {
                    var rect = item._sliderRect;
                    var sliderY = itemY + 35;

                    if (x >= rect.x && x <= rect.x + rect.width &&
                        y >= sliderY - 5 && y <= sliderY + rect.height + 5) {
                        draggingSlider = item.id;

                        // 立即更新值
                        var percent = (x - rect.x) / rect.width;
                        percent = Math.max(0, Math.min(1, percent));
                        var newValue = item.min + percent * (item.max - item.min);
                        setItemValue(item, newValue);

                        return true;
                    }
                }
            }
        }

        // 检测底部按钮区域
        var footerY = h - 120;

        if (y >= footerY) {
            // 保存按钮（位置调整为 footerY + 40）
            var saveY = footerY + 40;
            var saveWidth = 200;
            var saveHeight = 42;
            if (x >= w / 2 - saveWidth / 2 && x <= w / 2 + saveWidth / 2 &&
                y >= saveY - saveHeight / 2 && y <= saveY + saveHeight / 2) {
                // 保存按钮点击 - 显示保存成功提示
                saveToStorage();
                hasChanges = false;
                
                // 计算统计信息
                var totalItems = 0;
                tabs.forEach(function(tab) {
                    if (editableItems[tab.id]) {
                        totalItems += editableItems[tab.id].length;
                    }
                });
                var modifiedCount = Object.keys(modifiedValues).length;
                
                if (typeof UI !== 'undefined' && UI.showToast) {
                    UI.showToast('配置已保存！(' + modifiedCount + '/' + totalItems + ' 项已修改)', 1.5);
                }
                return true;
            }
            
            // 导出/导入按钮（位置调整为 footerY + 90）
            var bottomY = footerY + 90;
            
            // 导出按钮
            if (x >= w / 4 - 65 && x <= w / 4 + 65 &&
                y >= bottomY - 16 && y <= bottomY + 16) {
                self.exportConfig();
                return true;
            }

            // 导入按钮
            if (x >= w * 3 / 4 - 65 && x <= w * 3 / 4 + 65 &&
                y >= bottomY - 16 && y <= bottomY + 16) {
                self.importConfig();
                return true;
            }
        }

        return true;
    };

    /**
     * 处理鼠标/触摸释放
     */
    self.handleMouseUp = function(x, y) {
        draggingSlider = null;
    };

    /**
     * 处理滚轮滚动
     */
    self.handleWheel = function(deltaY) {
        if (!isOpen) return;

        var h = CONFIG.Screen.height;
        var contentHeight = h - 245;
        var itemHeight = 80;
        var tabId = tabs[currentTab].id;
        var items = editableItems[tabId];
        var totalHeight = items.length * itemHeight;
        var maxScroll = Math.max(0, totalHeight - contentHeight);

        scrollOffset += deltaY;
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));
    };

    return self;
})();

