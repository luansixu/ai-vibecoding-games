/**
 * ============================================
 * 生化大逃杀 - UI系统
 * Bio-Escape UI System
 * ============================================
 * 处理所有界面渲染：HP条、倒计时、弹窗等
 */

var UI = (function() {
    'use strict';

    var self = {};

    // UI状态
    var currentScreen = 'menu'; // menu, faction_select, playing, result

    // 结果信息
    var resultInfo = {
        isVictory: false,
        message: ''
    };

    // ========================================
    // 菜单界面
    // ========================================

    /**
     * 渲染主菜单
     * @param {CanvasRenderingContext2D} ctx 
     */
    self.renderMenu = function(ctx) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;

        // 背景（赛博风格渐变）
        if (isCyber) {
            var gradient = ctx.createLinearGradient(0, 0, 0, h);
            gradient.addColorStop(0, '#0a0a12');
            gradient.addColorStop(0.5, '#0f0f1f');
            gradient.addColorStop(1, '#1a1a3a');
            ctx.fillStyle = gradient;
        } else {
            ctx.fillStyle = CONFIG.Screen.backgroundColor;
        }
        ctx.fillRect(0, 0, w, h);
        
        // 赛博风格网格背景
        if (isCyber) {
            ctx.strokeStyle = 'rgba(0, 255, 170, 0.05)';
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

        // 标题（赛博风格）
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#00ffaa';
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 20;
        } else {
            ctx.fillStyle = '#ffffff';
        }
        ctx.font = 'bold 48px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(isCyber ? 'BIO-ESCAPE' : '生化大逃杀', w / 2, h * 0.3);
        ctx.restore();

        ctx.save();
        ctx.font = '24px ' + CONFIG.UI.fontFamily;
        if (isCyber) {
            ctx.fillStyle = '#ff0066';
            ctx.shadowColor = '#ff0066';
            ctx.shadowBlur = 10;
        } else {
            ctx.fillStyle = '#888888';
        }
        ctx.fillText(isCyber ? 'CYBERPUNK EDITION' : 'Bio-Escape Prototype', w / 2, h * 0.3 + 40);
        ctx.restore();

        // 主按钮：开始游戏（大按钮，突出显示）
        var mainBtnY = h * 0.48;
        if (isCyber) {
            drawCyberButton(ctx, w / 2, mainBtnY, 240, 70, '开始游戏', '#00ffaa');
        } else {
            drawButton(ctx, w / 2, mainBtnY, 240, 70, '开始游戏', '#4caf50');
        }
        
        // 副按钮：数值编辑器（纵向排列在开始游戏下方）
        var configBtnY = h * 0.60;
        if (isCyber) {
            drawCyberButton(ctx, w / 2, configBtnY, 180, 50, '数值编辑器', '#ff0066');
        } else {
            drawButton(ctx, w / 2, configBtnY, 180, 50, '数值编辑器', '#ff5722');
        }

        // 提示
        ctx.font = '16px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = '#666666';
        ctx.fillText('PC: WASD移动 | 移动端: 虚拟摇杆', w / 2, h * 0.75);
    };

    /**
     * 检测菜单点击
     * @param {number} x - 点击X坐标
     * @param {number} y - 点击Y坐标
     * @returns {string|null} 点击的按钮ID: 'start', 'config_editor'
     */
    self.checkMenuClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;

        // 主按钮：开始游戏（240x70）
        var mainBtnY = h * 0.48;
        if (x >= w / 2 - 120 && x <= w / 2 + 120 &&
            y >= mainBtnY - 35 && y <= mainBtnY + 35) {
            return 'start';
        }
        
        // 数值编辑器按钮（180x50，纵向排列在开始游戏下方）
        var configBtnY = h * 0.60;
        if (x >= w / 2 - 90 && x <= w / 2 + 90 &&
            y >= configBtnY - 25 && y <= configBtnY + 25) {
            return 'config_editor';
        }

        return null;
    };

    // ========================================
    // 关卡选择界面
    // ========================================

    /**
     * 渲染关卡选择界面
     * @param {CanvasRenderingContext2D} ctx 
     */
    self.renderLevelSelect = function(ctx) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        var levels = CONFIG.Levels.list;

        // 背景（赛博风格渐变）
        if (isCyber) {
            var gradient = ctx.createLinearGradient(0, 0, 0, h);
            gradient.addColorStop(0, '#0a0a12');
            gradient.addColorStop(0.5, '#0f0f1f');
            gradient.addColorStop(1, '#1a1a3a');
            ctx.fillStyle = gradient;
        } else {
            ctx.fillStyle = CONFIG.Screen.backgroundColor;
        }
        ctx.fillRect(0, 0, w, h);
        
        // 赛博风格网格背景
        if (isCyber) {
            ctx.strokeStyle = 'rgba(0, 255, 170, 0.05)';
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

        // 标题
        ctx.fillStyle = isCyber ? '#00ffaa' : '#ffffff';
        ctx.font = 'bold 48px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('选择关卡', w / 2, h * 0.15);
        
        // 副标题
        ctx.fillStyle = isCyber ? 'rgba(0, 255, 170, 0.6)' : '#aaaaaa';
        ctx.font = '20px ' + CONFIG.UI.fontFamily;
        ctx.fillText('SELECT LEVEL', w / 2, h * 0.20);

        // 关卡卡片
        var cardWidth = 280;
        var cardHeight = 320;
        var cardSpacing = 40;
        var totalWidth = levels.length * cardWidth + (levels.length - 1) * cardSpacing;
        var startX = (w - totalWidth) / 2;
        var cardY = h * 0.35;

        for (var i = 0; i < levels.length; i++) {
            var level = levels[i];
            var cardX = startX + i * (cardWidth + cardSpacing);
            
            // 卡片背景
            if (level.unlocked) {
                if (isCyber) {
                    ctx.fillStyle = 'rgba(0, 40, 30, 0.8)';
                } else {
                    ctx.fillStyle = 'rgba(50, 50, 50, 0.9)';
                }
            } else {
                ctx.fillStyle = 'rgba(30, 30, 30, 0.5)';
            }
            
            // 圆角矩形
            roundRect(ctx, cardX, cardY, cardWidth, cardHeight, 15);
            ctx.fill();
            
            // 卡片边框
            if (level.unlocked) {
                ctx.strokeStyle = isCyber ? '#00ffaa' : '#4caf50';
                ctx.lineWidth = 3;
            } else {
                ctx.strokeStyle = '#444444';
                ctx.lineWidth = 2;
            }
            roundRect(ctx, cardX, cardY, cardWidth, cardHeight, 15);
            ctx.stroke();
            
            // 关卡图标区域（模拟预览图）
            var iconY = cardY + 20;
            var iconHeight = 140;
            ctx.fillStyle = level.unlocked ? 
                (isCyber ? 'rgba(0, 80, 60, 0.5)' : 'rgba(70, 70, 70, 0.5)') :
                'rgba(20, 20, 20, 0.5)';
            roundRect(ctx, cardX + 20, iconY, cardWidth - 40, iconHeight, 10);
            ctx.fill();
            
            // 关卡编号
            ctx.fillStyle = level.unlocked ? 
                (isCyber ? '#00ffaa' : '#ffffff') : '#555555';
            ctx.font = 'bold 60px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.fillText(level.id, cardX + cardWidth / 2, iconY + iconHeight / 2 + 20);
            
            // 关卡名称
            ctx.fillStyle = level.unlocked ? '#ffffff' : '#555555';
            ctx.font = 'bold 24px ' + CONFIG.UI.fontFamily;
            ctx.fillText(level.name, cardX + cardWidth / 2, cardY + 190);
            
            // 副标题
            ctx.fillStyle = level.unlocked ? 
                (isCyber ? '#00ffaa' : '#aaaaaa') : '#444444';
            ctx.font = '18px ' + CONFIG.UI.fontFamily;
            ctx.fillText(level.subtitle, cardX + cardWidth / 2, cardY + 220);
            
            // 描述
            ctx.fillStyle = level.unlocked ? '#888888' : '#333333';
            ctx.font = '14px ' + CONFIG.UI.fontFamily;
            ctx.fillText(level.description, cardX + cardWidth / 2, cardY + 260);
            
            // 锁定图标
            if (!level.unlocked) {
                ctx.fillStyle = '#555555';
                ctx.font = '40px ' + CONFIG.UI.fontFamily;
                ctx.fillText('🔒', cardX + cardWidth / 2, cardY + 300);
            }
        }
        
        // 返回按钮
        var backBtnY = h * 0.88;
        ctx.fillStyle = isCyber ? 'rgba(100, 50, 50, 0.6)' : 'rgba(80, 80, 80, 0.8)';
        roundRect(ctx, w / 2 - 80, backBtnY - 25, 160, 50, 10);
        ctx.fill();
        ctx.strokeStyle = isCyber ? '#ff6666' : '#666666';
        ctx.lineWidth = 2;
        roundRect(ctx, w / 2 - 80, backBtnY - 25, 160, 50, 10);
        ctx.stroke();
        
        ctx.fillStyle = isCyber ? '#ff6666' : '#ffffff';
        ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
        ctx.fillText('← 返回', w / 2, backBtnY + 7);
    };
    
    /**
     * 检查关卡选择界面点击
     * @returns {Object|null} { type: 'level', id: 1 } 或 { type: 'back' }
     */
    self.checkLevelSelectClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var levels = CONFIG.Levels.list;
        
        var cardWidth = 280;
        var cardHeight = 320;
        var cardSpacing = 40;
        var totalWidth = levels.length * cardWidth + (levels.length - 1) * cardSpacing;
        var startX = (w - totalWidth) / 2;
        var cardY = h * 0.35;
        
        // 检查关卡卡片点击
        for (var i = 0; i < levels.length; i++) {
            var level = levels[i];
            var cardX = startX + i * (cardWidth + cardSpacing);
            
            if (x >= cardX && x <= cardX + cardWidth &&
                y >= cardY && y <= cardY + cardHeight) {
                if (level.unlocked) {
                    return { type: 'level', id: level.id };
                }
                return null;  // 锁定的关卡不可点击
            }
        }
        
        // 检查返回按钮
        var backBtnY = h * 0.88;
        if (x >= w / 2 - 80 && x <= w / 2 + 80 &&
            y >= backBtnY - 25 && y <= backBtnY + 25) {
            return { type: 'back' };
        }
        
        return null;
    };
    
    /**
     * 绘制圆角矩形路径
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

    // ========================================
    // 阵营选择界面
    // ========================================

    /**
     * 渲染阵营选择界面
     * @param {CanvasRenderingContext2D} ctx 
     */
    self.renderFactionSelect = function(ctx) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;

        // 背景（赛博风格渐变）
        if (isCyber) {
            var gradient = ctx.createLinearGradient(0, 0, 0, h);
            gradient.addColorStop(0, '#0a0a12');
            gradient.addColorStop(0.5, '#0f0f1f');
            gradient.addColorStop(1, '#1a1a3a');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, w, h);
            
            // 网格背景
            ctx.strokeStyle = 'rgba(0, 255, 170, 0.05)';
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
        } else {
            ctx.fillStyle = CONFIG.Screen.backgroundColor;
            ctx.fillRect(0, 0, w, h);
        }

        // 标题（赛博风格）
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#00ffaa';
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 15;
        } else {
            ctx.fillStyle = '#ffffff';
        }
        ctx.font = 'bold 36px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(isCyber ? 'SELECT FACTION' : '选择阵营', w / 2, h * 0.2);
        ctx.restore();

        // 人类阵营按钮
        if (isCyber) {
            drawCyberButton(ctx, w / 2, h * 0.4, 280, 80, '⬡ HUMAN', '#00ffcc');
        } else {
            drawButton(ctx, w / 2, h * 0.4, 280, 80, '👤 人类方', CONFIG.Human.color);
        }
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#00aa88' : '#888888';
        ctx.fillText(isCyber ? 'HP:100 | RANGE:6m | ESCAPE TO WIN' : 'HP:100 | 射程:6m | 逃离到撤离区获胜', w / 2, h * 0.4 + 55);

        // 怪物阵营按钮（生化母体）
        if (isCyber) {
            drawCyberButton(ctx, w / 2, h * 0.6, 280, 80, '⬢ MONSTER', '#ff0066');
        } else {
            drawButton(ctx, w / 2, h * 0.6, 280, 80, '👹 怪物方', CONFIG.MonsterPlayer.color);
        }
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#cc0055' : '#888888';
        ctx.fillText(isCyber ? 'HP:500 | MELEE | KILL ALL HUMANS' : 'HP:500 | 近战 | 击杀所有人类获胜', w / 2, h * 0.6 + 55);

        // 返回按钮（居中）
        if (isCyber) {
            drawCyberButton(ctx, w / 2, h * 0.8, 120, 50, 'BACK', '#666666');
        } else {
            drawButton(ctx, w / 2, h * 0.8, 120, 50, '返回', '#666666');
        }
    };

    /**
     * 检测阵营选择点击
     * @param {number} x - 点击X坐标
     * @param {number} y - 点击Y坐标
     * @returns {string|null} 点击的按钮ID
     */
    self.checkFactionClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;

        // 人类按钮
        if (x >= w / 2 - 140 && x <= w / 2 + 140 &&
            y >= h * 0.4 - 40 && y <= h * 0.4 + 40) {
            return 'human';
        }

        // 怪物按钮（生化母体）
        if (x >= w / 2 - 140 && x <= w / 2 + 140 &&
            y >= h * 0.6 - 40 && y <= h * 0.6 + 40) {
            return 'monster';
        }

        // 返回按钮（居中）
        if (x >= w / 2 - 60 && x <= w / 2 + 60 &&
            y >= h * 0.8 - 25 && y <= h * 0.8 + 25) {
            return 'back';
        }

        return null;
    };

    // ========================================
    // 游戏中HUD
    // ========================================

    /**
     * 渲染游戏HUD
     * @param {CanvasRenderingContext2D} ctx 
     * @param {Object} gameState - 游戏状态信息
     */
    self.renderHUD = function(ctx, gameState) {
        var w = CONFIG.Screen.width;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;

        // 顶部信息栏背景（赛博风格）
        if (isCyber) {
            ctx.fillStyle = 'rgba(10, 10, 20, 0.85)';
            ctx.fillRect(0, 0, w, 80);
            // 底部发光边
            ctx.save();
            ctx.strokeStyle = 'rgba(0, 255, 170, 0.5)';
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(0, 80);
            ctx.lineTo(w, 80);
            ctx.stroke();
            ctx.restore();
        } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, w, 80);
        }

        // 倒计时（赛博风格）
        ctx.save();
        if (isCyber) {
            ctx.font = 'bold 32px ' + CONFIG.UI.fontFamily;
            ctx.fillStyle = gameState.timeRemaining < 60 ? '#ff0066' : '#00ffaa';
            ctx.shadowColor = gameState.timeRemaining < 60 ? '#ff0066' : '#00ffaa';
            ctx.shadowBlur = 15;
        } else {
            ctx.font = 'bold 32px ' + CONFIG.UI.fontFamily;
            ctx.fillStyle = gameState.timeRemaining < 60 ? CONFIG.UI.dangerColor : '#ffffff';
        }
        ctx.textAlign = 'center';
        ctx.fillText(Utils.formatTime(gameState.timeRemaining), w / 2, 45);
        ctx.restore();

        // 存活人数（赛博风格）
        ctx.save();
        ctx.font = '18px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        if (isCyber) {
            ctx.fillStyle = '#00ffcc';
            ctx.shadowColor = '#00ffcc';
            ctx.shadowBlur = 5;
        } else {
            ctx.fillStyle = CONFIG.Human.color;
        }
        ctx.fillText('⬡ ALIVE: ' + gameState.aliveHumans + '/4', 20, 35);
        ctx.restore();

        // 怪物数量（赛博风格）
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = '#ff0066';
            ctx.shadowColor = '#ff0066';
            ctx.shadowBlur = 5;
        } else {
            ctx.fillStyle = CONFIG.MonsterPlayer.color;
        }
        ctx.fillText('⬢ ENEMY: ' + gameState.aliveMonsters, 20, 55);
        ctx.restore();

        // 金币显示（左上角，团队信息栏）
        renderCoinHUD(ctx);

        // 杂兵数量（赛博风格）
        ctx.save();
        ctx.textAlign = 'right';
        if (isCyber) {
            ctx.fillStyle = '#ff3366';
            ctx.shadowColor = '#ff3366';
            ctx.shadowBlur = 5;
        } else {
            ctx.fillStyle = CONFIG.MonsterMinion.color;
        }
        ctx.fillText('MINIONS: ' + gameState.minionCount + '/' + CONFIG.Game.minionCount, w - 20, 35);
        ctx.restore();

        // 回合系统UI（左上角，仅 Level 2）
        if (typeof WaveSpawn !== 'undefined' && WaveSpawn.enabled) {
            renderWaveUI(ctx);
        }

        // 玩家状态（左上角）
        if (Entities.playerEntity && Entities.playerEntity.state === CONFIG.EntityState.ALIVE) {
            renderPlayerStatus(ctx, Entities.playerEntity);
        }
        
        // 怪物玩家复活倒计时（怪物阵营特有）
        if (Game.playerFaction === 'monster') {
            renderMonsterRespawnUI(ctx);
        }
        
        // 玩家行动状态（屏幕上方居中）
        renderPlayerActionStatus(ctx);
        
        // 【新增】撤离区开启提示（人类玩家专属）
        renderEvacuationStatus(ctx);
        
        // 开发者视角按钮（左上角，楼层信息下方）
        renderDevModeButton(ctx);
    };
    
    /**
     * 渲染撤离区开启状态提示（屏幕上方）
     * 仅当玩家控制人类方且撤离区已开启时显示
     */
    function renderEvacuationStatus(ctx) {
        // 只有人类玩家且撤离区已开启时显示
        if (Game.playerFaction !== 'human') return;
        if (!Objects.isEvacuationActive()) return;
        
        var w = CONFIG.Screen.width;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        
        // 位置：顶部信息栏下方（再下移30像素）
        var y = 160;
        
        // 闪烁效果
        var pulse = 0.7 + Math.sin(Date.now() / 300) * 0.3;
        
        ctx.save();
        
        // 背景条（高度×1.5）
        var bgWidth = 440;
        var bgHeight = 108;
        var bgX = (w - bgWidth) / 2;
        
        if (isCyber) {
            // 赛博风格背景
            ctx.fillStyle = 'rgba(33, 150, 243, ' + (0.3 * pulse) + ')';
            ctx.fillRect(bgX, y, bgWidth, bgHeight);
            
            // 发光边框
            ctx.strokeStyle = 'rgba(33, 150, 243, ' + pulse + ')';
            ctx.shadowColor = '#2196f3';
            ctx.shadowBlur = 15 * pulse;
            ctx.lineWidth = 2;
            ctx.strokeRect(bgX, y, bgWidth, bgHeight);
        } else {
            ctx.fillStyle = 'rgba(33, 150, 243, 0.8)';
            ctx.fillRect(bgX, y, bgWidth, bgHeight);
        }
        
        // 文字（字体×1.5）
        ctx.font = 'bold 54px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        if (isCyber) {
            ctx.fillStyle = 'rgba(255, 255, 255, ' + pulse + ')';
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 10;
        } else {
            ctx.fillStyle = '#ffffff';
        }
        
        // 图标 + 文字
        var text = '🚁 撤离区已开启';
        ctx.fillText(text, w / 2, y + bgHeight / 2);
        
        ctx.restore();
    }
    
    /**
     * 渲染玩家行动状态（屏幕上方居中）
     * 显示解锁门、搜索宝箱、修理掩体等状态
     */
    function renderPlayerActionStatus(ctx) {
        var player = Entities.playerEntity;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) return;
        
        var w = CONFIG.Screen.width;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        
        // 收集玩家当前的所有行动状态
        var actions = [];
        
        // 1. 检查解锁门状态
        if (player.isUnlocking && player.unlockingDoor) {
            var door = player.unlockingDoor;
            
            // 钥匙门特殊显示
            if (door.doorType === 'key' && door.keyType) {
                // 检查玩家是否有钥匙
                var hasKey = typeof Loot !== 'undefined' && Loot.hasKey && Loot.hasKey(door.keyType);
                
                if (!hasKey) {
                    // 没有钥匙，显示需要的钥匙类型
                    var keyColorNames = {
                        red: '红色',
                        yellow: '黄色',
                        blue: '蓝色'
                    };
                    var keyColors = {
                        red: '#ff4444',
                        yellow: '#ffcc00',
                        blue: '#4488ff'
                    };
                    var colorName = keyColorNames[door.keyType] || door.keyType;
                    
                    actions.push({
                        type: 'needKey',
                        text: '需要' + colorName + '钥匙',
                        progress: 0,
                        color: keyColors[door.keyType] || '#ff6666',
                        noProgressBar: true  // 不显示进度条
                    });
                } else {
                    // 有钥匙，显示解锁进度
                    var keyProgress = door.keyUnlockProgress / door.keyUnlockTime;
                    var keyRemainTime = Math.ceil(door.keyUnlockTime - door.keyUnlockProgress);
                    
                    actions.push({
                        type: 'keyUnlock',
                        text: '钥匙解锁中 ' + (keyRemainTime > 0 ? keyRemainTime + 's' : ''),
                        progress: keyProgress,
                        color: '#81c784'
                    });
                }
            }
            // 金币门特殊显示
            else if (door.doorType === 'coin') {
                var coinProgress = 1 - (door.coinRemaining / door.coinRequired);
                var playerCoins = typeof Loot !== 'undefined' ? Loot.getCoins() : 0;
                
                var coinStatusText = '金币解锁 ' + door.coinRemaining + '/' + door.coinRequired;
                if (playerCoins <= 0) {
                    coinStatusText = '金币不足! 需要 ' + door.coinRemaining;
                }
                
                actions.push({
                    type: 'coinUnlock',
                    text: coinStatusText,
                    progress: coinProgress,
                    color: playerCoins > 0 ? '#ffd700' : '#ff6666'
                });
            } else {
                // 普通门
                var unlockerCount = door.unlockers ? door.unlockers.length : 1;
                var progress = door.unlockProgress / door.unlockTime;
                var remainTime = Math.ceil((door.unlockTime - door.unlockProgress) / Math.max(1, unlockerCount));
                
                var statusText = '解锁中';
                if (unlockerCount > 1) {
                    statusText = '协力解锁 x' + unlockerCount;
                }
                
                actions.push({
                    type: 'unlock',
                    text: statusText + ' ' + remainTime + 's',
                    progress: progress,
                    color: unlockerCount > 1 ? '#81c784' : '#ff9800'
                });
            }
        }
        
        // 2. 检查搜索宝箱状态
        if (typeof Loot !== 'undefined') {
            var chests = Loot.chests || [];
            for (var i = 0; i < chests.length; i++) {
                var chest = chests[i];
                if (chest.searcher && chest.searcher.id === player.id && chest.isBeingSearched) {
                    actions.push({
                        type: 'search',
                        text: '搜索中...',
                        progress: chest.searchProgress,
                        color: '#ffcc00'
                    });
                    break;
                }
            }
        }
        
        // 3. 检查修理掩体状态
        if (player.isRepairing) {
            var repairableCover = Objects.getRepairableCover(player);
            if (repairableCover) {
                var repairProgress = repairableCover.hp / repairableCover.maxHp;
                actions.push({
                    type: 'repair',
                    text: '修理中...',
                    progress: repairProgress,
                    color: '#4fc3f7'
                });
            }
        }
        
        // 4. 检查锁定梯子状态
        if (typeof Physics !== 'undefined' && typeof LadderSystem !== 'undefined') {
            var nearbyLadder = Physics.getLadderAt(player.x, player.y);
            if (nearbyLadder && nearbyLadder.lockedBy && LadderSystem.isLadderLocked(nearbyLadder)) {
                actions.push({
                    type: 'lockedLadder',
                    text: '无法使用，开启信号发射器解锁',
                    progress: 0,
                    color: '#ffd700',  // 金色
                    noProgressBar: true
                });
            }
        }
        
        // 没有行动状态，不渲染
        if (actions.length === 0) return;
        
        var h = CONFIG.Screen.height;
        
        // 渲染状态（屏幕上方1/4处居中）
        // 体积扩大2倍
        var startY = h * 0.25;  // Y轴位于画面上方的1/4处
        var barWidth = 400;     // 200 * 2
        var barHeight = 24;     // 12 * 2
        var spacing = 80;       // 40 * 2（多个状态之间的间距）
        
        ctx.save();
        
        for (var j = 0; j < actions.length; j++) {
            var action = actions[j];
            var centerX = w / 2;
            var currentY = startY + j * spacing;
            
            // 背景框（扩大2倍）
            ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.fillRect(centerX - barWidth / 2 - 20, currentY - 40, barWidth + 40, 70);
            
            // 边框（赛博风格发光）
            if (isCyber) {
                ctx.save();
                ctx.strokeStyle = action.color;
                ctx.shadowColor = action.color;
                ctx.shadowBlur = 16;
                ctx.lineWidth = 4;
                ctx.strokeRect(centerX - barWidth / 2 - 20, currentY - 40, barWidth + 40, 70);
                ctx.restore();
            }
            
            // 文字（扩大2倍）
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 28px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.fillText(action.text, centerX, currentY - 10);
            
            // 只有非 noProgressBar 才显示进度条
            if (!action.noProgressBar) {
                // 进度条背景
                ctx.fillStyle = 'rgba(50, 50, 50, 0.8)';
                ctx.fillRect(centerX - barWidth / 2, currentY + 4, barWidth, barHeight);
                
                // 进度条
                ctx.fillStyle = action.color;
                ctx.fillRect(centerX - barWidth / 2, currentY + 4, barWidth * action.progress, barHeight);
                
                // 进度条边框
                ctx.strokeStyle = action.color;
                ctx.lineWidth = 2;
                ctx.strokeRect(centerX - barWidth / 2, currentY + 4, barWidth, barHeight);
            }
        }
        
        ctx.restore();
    }
    
    /**
     * 渲染金币和钥匙HUD（左上角团队信息栏）
     */
    function renderCoinHUD(ctx) {
        var coins = 0;
        var keys = { red: 0, yellow: 0, blue: 0 };
        if (typeof Loot !== 'undefined') {
            coins = Loot.getCoins();
            keys = Loot.getPlayerKeys();
        }
        
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        var x = 20;
        var y = 87;  // 下移15像素
        
        ctx.save();
        ctx.textAlign = 'left';
        ctx.font = '16px ' + CONFIG.UI.fontFamily;
        
        // ======== 金币显示 ========
        // 金币图标发光
        if (isCyber) {
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 5;
        }
        
        // 像素风格金币图标
        var iconSize = 14;
        var iconX = x + 7;
        var iconY = y - 5;
        
        // 金币主体（椭圆）
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.ellipse(iconX, iconY, iconSize/2, iconSize/2 - 2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 高光
        ctx.fillStyle = '#ffee88';
        ctx.beginPath();
        ctx.ellipse(iconX - 2, iconY - 2, 2, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 金币文字
        ctx.fillStyle = '#ffd700';
        ctx.fillText('GOLD: ' + coins, x + 20, y);
        
        // ======== 钥匙显示 ========
        var keyY = y + 18;
        var keyStartX = x;
        var keySpacing = 50;
        
        // 只在有任何钥匙或 Level 2 时显示钥匙栏
        var hasAnyKey = keys.red > 0 || keys.yellow > 0 || keys.blue > 0;
        var isLevel2 = CONFIG.Levels && CONFIG.Levels.currentLevel === 2;
        
        if (hasAnyKey || isLevel2) {
            ctx.font = '14px ' + CONFIG.UI.fontFamily;
            
            // 钥匙颜色配置
            var keyColors = [
                { type: 'red', color: '#ff3333', glow: '#ff0000' },
                { type: 'yellow', color: '#ffcc00', glow: '#ffaa00' },
                { type: 'blue', color: '#3399ff', glow: '#0088ff' }
            ];
            
            keyColors.forEach(function(keyInfo, index) {
                var kx = keyStartX + index * keySpacing;
                var count = keys[keyInfo.type];
                
                ctx.save();
                
                // 发光效果
                if (isCyber && count > 0) {
                    ctx.shadowColor = keyInfo.glow;
                    ctx.shadowBlur = 5;
                }
                
                // 绘制迷你像素钥匙图标
                drawMiniPixelKey(ctx, kx + 8, keyY - 4, 12, keyInfo.color, count > 0);
                
                // 钥匙数量
                ctx.fillStyle = count > 0 ? keyInfo.color : '#555555';
                ctx.fillText('x' + count, kx + 18, keyY);
                
                ctx.restore();
            });
        }
        
        ctx.restore();
    }
    
    /**
     * 绘制迷你像素钥匙图标
     */
    function drawMiniPixelKey(ctx, x, y, size, color, active) {
        var pixelSize = size / 6;
        var halfSize = size / 2;
        
        // 简化的钥匙图案
        var pattern = [
            [0, 1, 1, 1, 0, 0],
            [0, 1, 0, 1, 0, 0],
            [0, 1, 1, 1, 0, 0],
            [0, 0, 1, 0, 0, 0],
            [0, 1, 1, 0, 0, 0],
            [0, 0, 1, 0, 0, 0]
        ];
        
        ctx.save();
        ctx.fillStyle = active ? color : '#444444';
        
        for (var row = 0; row < 6; row++) {
            for (var col = 0; col < 6; col++) {
                if (pattern[row][col] === 1) {
                    ctx.fillRect(
                        x - halfSize + col * pixelSize,
                        y - halfSize + row * pixelSize,
                        pixelSize + 0.5,
                        pixelSize + 0.5
                    );
                }
            }
        }
        
        ctx.restore();
    }
    
    /**
     * 渲染怪物玩家复活倒计时UI
     * 仅在怪物阵营且有怪物玩家正在复活时显示
     */
    function renderMonsterRespawnUI(ctx) {
        // 查找正在复活的玩家控制的怪物玩家
        var respawningMonster = null;
        for (var i = 0; i < Entities.monsterPlayers.length; i++) {
            var m = Entities.monsterPlayers[i];
            if (m.isPlayerControlled && m.state === CONFIG.EntityState.RESPAWNING) {
                respawningMonster = m;
                break;
            }
        }
        
        if (!respawningMonster) return;
        
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        
        // 复活倒计时（屏幕中央）
        var respawnTime = Math.ceil(respawningMonster.respawnTimer);
        var progress = 1 - (respawningMonster.respawnTimer / CONFIG.Game.monsterRespawnTime);
        
        ctx.save();
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, h * 0.35, w, h * 0.3);
        
        // 标题文字
        ctx.textAlign = 'center';
        if (isCyber) {
            ctx.fillStyle = '#ff0066';
            ctx.shadowColor = '#ff0066';
            ctx.shadowBlur = 20;
        } else {
            ctx.fillStyle = '#ff4444';
        }
        ctx.font = 'bold 28px ' + CONFIG.UI.fontFamily;
        ctx.fillText('已阵亡', w / 2, h * 0.43);
        
        // 复活倒计时数字
        ctx.font = 'bold 64px ' + CONFIG.UI.fontFamily;
        ctx.fillText(respawnTime + '', w / 2, h * 0.52);
        
        // 复活提示文字
        ctx.font = '18px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#cc0055' : '#888888';
        ctx.shadowBlur = 0;
        ctx.fillText('复活倒计时...', w / 2, h * 0.58);
        
        // 进度条背景
        var barW = 200;
        var barH = 8;
        var barX = (w - barW) / 2;
        var barY = h * 0.61;
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(barX, barY, barW, barH);
        
        // 进度条填充
        ctx.fillStyle = isCyber ? '#ff0066' : '#ff4444';
        ctx.fillRect(barX, barY, barW * progress, barH);
        
        ctx.restore();
    }
    
    /**
     * 渲染开发者视角按钮（右上角，开发调试框下方）
     */
    function renderDevModeButton(ctx) {
        var w = CONFIG.Screen.width;
        var buttonW = 80;
        var buttonH = 30;
        var buttonX = w - 160;  // 与调试框左对齐
        var buttonY = 105;      // 调试框下方
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        var isDevMode = Camera.devMode;
        
        ctx.save();
        
        // 按钮背景
        if (isDevMode) {
            ctx.fillStyle = isCyber ? 'rgba(0, 255, 170, 0.3)' : 'rgba(76, 175, 80, 0.5)';
        } else {
            ctx.fillStyle = 'rgba(50, 50, 50, 0.7)';
        }
        ctx.fillRect(buttonX, buttonY, buttonW, buttonH);
        
        // 按钮边框
        ctx.strokeStyle = isDevMode ? (isCyber ? '#00ffaa' : '#4caf50') : '#666666';
        ctx.lineWidth = 2;
        ctx.strokeRect(buttonX, buttonY, buttonW, buttonH);
        
        // 按钮文字
        ctx.fillStyle = isDevMode ? (isCyber ? '#00ffaa' : '#ffffff') : '#aaaaaa';
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(isDevMode ? '🔧 DEV ON' : '🔧 DEV', buttonX + buttonW / 2, buttonY + buttonH / 2 + 4);
        
        ctx.restore();
        
        // 渲染暂停按钮（DEV按钮右侧）
        renderPauseButton(ctx, buttonX + buttonW + 5, buttonY);
    }
    
    /**
     * 渲染暂停按钮
     */
    function renderPauseButton(ctx, x, y) {
        var buttonW = 35;
        var buttonH = 30;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        var isPaused = typeof Game !== 'undefined' && Game.isPaused;
        
        ctx.save();
        
        // 按钮背景
        if (isPaused) {
            ctx.fillStyle = isCyber ? 'rgba(255, 200, 0, 0.4)' : 'rgba(255, 152, 0, 0.5)';
        } else {
            ctx.fillStyle = 'rgba(50, 50, 50, 0.7)';
        }
        ctx.fillRect(x, y, buttonW, buttonH);
        
        // 按钮边框
        ctx.strokeStyle = isPaused ? (isCyber ? '#ffcc00' : '#ff9800') : '#666666';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, buttonW, buttonH);
        
        // 按钮图标（暂停/播放）
        ctx.fillStyle = isPaused ? (isCyber ? '#ffcc00' : '#ffffff') : '#aaaaaa';
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(isPaused ? '▶' : '⏸', x + buttonW / 2, y + buttonH / 2 + 5);
        
        ctx.restore();
        
        // 渲染网格按钮（暂停按钮右侧）
        renderGridButton(ctx, x + buttonW + 5, y);
    }
    
    /**
     * 渲染网格显示按钮
     */
    function renderGridButton(ctx, x, y) {
        var buttonW = 35;
        var buttonH = 30;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        var showGrid = typeof Game !== 'undefined' && Game.showGrid;
        
        ctx.save();
        
        // 按钮背景
        if (showGrid) {
            ctx.fillStyle = isCyber ? 'rgba(100, 200, 255, 0.4)' : 'rgba(33, 150, 243, 0.5)';
        } else {
            ctx.fillStyle = 'rgba(50, 50, 50, 0.7)';
        }
        ctx.fillRect(x, y, buttonW, buttonH);
        
        // 按钮边框
        ctx.strokeStyle = showGrid ? (isCyber ? '#64c8ff' : '#2196f3') : '#666666';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, buttonW, buttonH);
        
        // 按钮图标（网格符号）
        ctx.fillStyle = showGrid ? (isCyber ? '#64c8ff' : '#ffffff') : '#aaaaaa';
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('⊞', x + buttonW / 2, y + buttonH / 2 + 5);
        
        ctx.restore();
    }
    
    /**
     * 检测开发者按钮点击
     */
    self.checkDevButtonClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var buttonW = 80;
        var buttonH = 30;
        var buttonX = w - 160;
        var buttonY = 105;
        
        return x >= buttonX && x <= buttonX + buttonW &&
               y >= buttonY && y <= buttonY + buttonH;
    }
    
    /**
     * 检测暂停按钮点击
     */
    self.checkPauseButtonClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var devButtonW = 80;
        var buttonW = 35;
        var buttonH = 30;
        var buttonX = w - 160 + devButtonW + 5;  // DEV按钮右侧
        var buttonY = 105;
        
        return x >= buttonX && x <= buttonX + buttonW &&
               y >= buttonY && y <= buttonY + buttonH;
    }
    
    /**
     * 检测网格按钮点击
     */
    self.checkGridButtonClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var devButtonW = 80;
        var pauseButtonW = 35;
        var buttonW = 35;
        var buttonH = 30;
        var buttonX = w - 160 + devButtonW + 5 + pauseButtonW + 5;  // 暂停按钮右侧
        var buttonY = 105;
        
        return x >= buttonX && x <= buttonX + buttonW &&
               y >= buttonY && y <= buttonY + buttonH;
    }

    /**
     * 渲染回合系统UI（左上角圆形）
     */
    function renderWaveUI(ctx) {
        var config = CONFIG.WaveSystem.ui;
        var radius = config.radius;
        var ringWidth = config.ringWidth;
        
        // 位置（左上角，下移25像素）
        var centerX = 60;
        var centerY = 155;  // 在顶部信息栏下方
        
        var state = WaveSpawn.getState();
        var wave = WaveSpawn.getCurrentWave();
        var progress = WaveSpawn.getTimerProgress();
        var remainTime = WaveSpawn.getRemainingTime();
        
        ctx.save();
        
        // 根据状态选择颜色
        var ringColor, glowColor, statusText;
        switch (state) {
            case 'prepare':
                ringColor = config.prepareColor;
                glowColor = config.prepareColor;
                statusText = '准备中';
                break;
            case 'countdown':
                ringColor = config.countdownColor;
                glowColor = config.countdownColor;
                statusText = remainTime + 's';
                break;
            case 'spawning':
                ringColor = config.countdownColor;
                glowColor = config.countdownColor;
                statusText = '刷怪中';
                break;
            case 'fighting':
                ringColor = config.clearColor;
                glowColor = config.clearColor;
                statusText = '战斗中';
                break;
            case 'paused':
                ringColor = '#ff0000';
                glowColor = '#ff0000';
                statusText = '⚠️撤离中';
                break;
            default:
                ringColor = '#666666';
                glowColor = '#666666';
                statusText = '待机';
        }
        
        // 背景圆（深色）
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10, 10, 20, 0.9)';
        ctx.fill();
        
        // 外圈边框
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(100, 100, 100, 0.5)';
        ctx.lineWidth = ringWidth;
        ctx.stroke();
        
        // 进度环（顺时针减少）
        if (progress > 0) {
            ctx.save();
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 10;
            
            ctx.beginPath();
            // 从顶部开始，顺时针绘制
            var startAngle = -Math.PI / 2;
            var endAngle = startAngle + (progress * Math.PI * 2);
            ctx.arc(centerX, centerY, radius, startAngle, endAngle);
            ctx.strokeStyle = ringColor;
            ctx.lineWidth = ringWidth;
            ctx.lineCap = 'round';
            ctx.stroke();
            
            ctx.restore();
        }
        
        // 中心回合数（大字）
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        if (wave > 0) {
            ctx.fillText('R' + wave, centerX, centerY - 5);
        } else {
            ctx.fillText('—', centerX, centerY - 5);
        }
        
        // 状态文字（小字）
        ctx.fillStyle = ringColor;
        ctx.font = 'bold 11px ' + CONFIG.UI.fontFamily;
        ctx.fillText(statusText, centerX, centerY + 18);
        
        // 外层装饰圈
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius + ringWidth + 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(100, 100, 100, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.restore();
    }

    /**
     * 渲染玩家状态面板
     */
    function renderPlayerStatus(ctx, player) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;
        // 左上角位置（在楼层信息下方，下移140像素）
        var panelX = 20;
        var panelY = 295;

        // 背景（赛博风格）
        ctx.save();
        if (isCyber) {
            ctx.fillStyle = 'rgba(10, 10, 20, 0.85)';
            ctx.fillRect(panelX - 10, panelY - 10, 190, 100);
            ctx.strokeStyle = 'rgba(0, 255, 170, 0.3)';
            ctx.shadowColor = '#00ffaa';
            ctx.shadowBlur = 5;
            ctx.strokeRect(panelX - 10, panelY - 10, 190, 100);
        } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(panelX - 10, panelY - 10, 190, 100);
        }
        ctx.restore();

        // HP标签（赛博风格）
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#00ffaa' : '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(isCyber ? 'HP' : 'HP', panelX, panelY + 15);

        // HP条（赛博风格）
        var hpPercent = player.hp / player.maxHp;
        ctx.fillStyle = isCyber ? '#1a1a2e' : '#333333';
        ctx.fillRect(panelX + 30, panelY + 5, 140, 16);
        
        // 赛博风格HP颜色
        if (isCyber) {
            if (hpPercent > 0.6) {
                ctx.fillStyle = '#00ffaa';
            } else if (hpPercent > 0.3) {
                ctx.fillStyle = '#ffaa00';
            } else {
                ctx.fillStyle = '#ff0066';
            }
            ctx.save();
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = 8;
            ctx.fillRect(panelX + 30, panelY + 5, 140 * hpPercent, 16);
            ctx.restore();
        } else {
            ctx.fillStyle = Utils.getHpColor(hpPercent);
            ctx.fillRect(panelX + 30, panelY + 5, 140 * hpPercent, 16);
        }
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(player.hp + '/' + player.maxHp, panelX + 100, panelY + 17);

        // 弹药（赛博风格）
        ctx.textAlign = 'left';
        ctx.font = '14px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#00aaff' : '#ffffff';
        // 根据玩家类型显示不同信息
        if (player.type === 'human' && player.weapon) {
            // 人类玩家：显示弹药信息
            ctx.fillText(isCyber ? 'AMMO' : '弹药', panelX, panelY + 45);
            
            var ammoText = player.weapon.isReloading ? 
                (isCyber ? 'RELOADING...' : '换弹中...') : 
                player.weapon.currentAmmo + '/' + player.weapon.magazineSize;
            ctx.fillText(ammoText, panelX + 50, panelY + 45);

            // 换弹进度条（赛博风格）
            if (player.weapon.isReloading) {
                var reloadPercent = player.weapon.reloadProgress / player.weapon.reloadTime;
                ctx.fillStyle = isCyber ? '#1a1a2e' : '#333333';
                ctx.fillRect(panelX, panelY + 55, 170, 8);
                ctx.save();
                if (isCyber) {
                    ctx.fillStyle = '#ffaa00';
                    ctx.shadowColor = '#ffaa00';
                    ctx.shadowBlur = 5;
                } else {
                    ctx.fillStyle = CONFIG.UI.warningColor;
                }
                ctx.fillRect(panelX, panelY + 55, 170 * reloadPercent, 8);
                ctx.restore();
            }
        } else if (player.type === 'monsterPlayer' && player.melee) {
            // 怪物玩家：显示近战攻击信息
            ctx.fillText(isCyber ? 'MELEE' : '近战', panelX, panelY + 45);
            
            var meleeText;
            if (player.melee.attackCooldown > 0) {
                meleeText = isCyber ? 'COOLDOWN...' : '冷却中...';
            } else {
                meleeText = isCyber ? 'READY' : '就绪';
            }
            ctx.fillStyle = player.melee.attackCooldown > 0 ? (isCyber ? '#ff6600' : '#ff9800') : (isCyber ? '#00ff66' : '#4caf50');
            ctx.fillText(meleeText, panelX + 50, panelY + 45);
            
            // 攻击冷却进度条
            if (player.melee.attackCooldown > 0) {
                var cooldownPercent = player.melee.attackCooldown / player.melee.attackRate;
                ctx.fillStyle = isCyber ? '#1a1a2e' : '#333333';
                ctx.fillRect(panelX, panelY + 55, 170, 8);
                ctx.save();
                if (isCyber) {
                    ctx.fillStyle = '#ff0066';
                    ctx.shadowColor = '#ff0066';
                    ctx.shadowBlur = 5;
                } else {
                    ctx.fillStyle = CONFIG.UI.dangerColor;
                }
                ctx.fillRect(panelX, panelY + 55, 170 * (1 - cooldownPercent), 8);
                ctx.restore();
            }
        }

        // 状态提示（赛博风格）
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#888899' : '#aaaaaa';
        if (player.isClimbing) {
            ctx.fillText(isCyber ? '⬆ CLIMBING' : '🪜 攀爬中', panelX, panelY + 85);
        } else if (Objects.isInEvacuationZone && Objects.isInEvacuationZone(player)) {
            ctx.fillStyle = CONFIG.UI.successColor;
            ctx.fillText('✓ 已到达撤离区', panelX, panelY + 85);
        }
    }

    // ========================================
    // 实体HP条
    // ========================================

    /**
     * 渲染实体HP条
     * @param {CanvasRenderingContext2D} ctx 
     * @param {Object} entity - 实体对象
     */
    self.renderEntityHP = function(ctx, entity) {
        if (entity.state !== CONFIG.EntityState.ALIVE) return;

        var screen = Camera.worldToScreen(entity.x, entity.y + entity.height);
        var hpConfig = CONFIG.UI.hpBar;

        var barX = screen.x - hpConfig.width / 2;
        var barY = screen.y + hpConfig.offsetY;

        // 背景
        ctx.fillStyle = hpConfig.bgColor;
        ctx.fillRect(barX, barY, hpConfig.width, hpConfig.height);

        // HP
        var hpPercent = entity.hp / entity.maxHp;
        var hpColor = entity.faction === 'human' ? hpConfig.humanColor : hpConfig.monsterColor;
        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY, hpConfig.width * hpPercent, hpConfig.height);

        // 边框
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, hpConfig.width, hpConfig.height);

        // 换弹进度条（人类）
        if (entity.type === 'human' && entity.weapon && entity.weapon.isReloading) {
            var reloadPercent = entity.weapon.reloadProgress / entity.weapon.reloadTime;
            ctx.fillStyle = '#333333';
            ctx.fillRect(barX, barY - 8, hpConfig.width, 4);
            ctx.fillStyle = CONFIG.UI.warningColor;
            ctx.fillRect(barX, barY - 8, hpConfig.width * reloadPercent, 4);
        }
    };

    // ========================================
    // 结果界面
    // ========================================

    /**
     * 设置结果信息
     * @param {boolean} isVictory 
     * @param {string} message 
     */
    self.setResult = function(isVictory, message) {
        resultInfo.isVictory = isVictory;
        resultInfo.message = message;
        currentScreen = 'result';
    };

    /**
     * 渲染结果界面
     * @param {CanvasRenderingContext2D} ctx 
     */
    self.renderResult = function(ctx) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;

        // 半透明背景（赛博风格）
        if (isCyber) {
            ctx.fillStyle = 'rgba(10, 10, 20, 0.9)';
        } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        }
        ctx.fillRect(0, 0, w, h);
        
        // 赛博风格扫描线
        if (isCyber) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
            for (var y = 0; y < h; y += 3) {
                ctx.fillRect(0, y, w, 1);
            }
        }

        // 结果标题（赛博风格）
        ctx.save();
        ctx.font = 'bold 48px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        if (isCyber) {
            ctx.fillStyle = resultInfo.isVictory ? '#00ffaa' : '#ff0066';
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = 25;
        } else {
            ctx.fillStyle = resultInfo.isVictory ? CONFIG.UI.successColor : CONFIG.UI.dangerColor;
        }
        ctx.fillText(resultInfo.isVictory ? (isCyber ? 'VICTORY' : '胜 利') : (isCyber ? 'DEFEAT' : '失 败'), w / 2, h * 0.35);
        ctx.restore();

        // 结果信息
        ctx.font = '20px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = isCyber ? '#cccccc' : '#ffffff';
        ctx.fillText(resultInfo.message, w / 2, h * 0.45);

        // 返回按钮（赛博风格）
        if (isCyber) {
            drawCyberButton(ctx, w / 2, h * 0.65, 200, 60, 'MAIN MENU', resultInfo.isVictory ? '#00ffaa' : '#ff0066');
        } else {
            drawButton(ctx, w / 2, h * 0.65, 200, 60, '返回主菜单', '#4caf50');
        }
    };

    /**
     * 检测结果界面点击
     * @param {number} x 
     * @param {number} y 
     * @returns {string|null}
     */
    self.checkResultClick = function(x, y) {
        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;

        if (x >= w / 2 - 100 && x <= w / 2 + 100 &&
            y >= h * 0.65 - 30 && y <= h * 0.65 + 30) {
            return 'menu';
        }
        return null;
    };

    // ========================================
    // 工具函数
    // ========================================

    /**
     * 绘制按钮
     */
    function drawButton(ctx, x, y, width, height, text, color) {
        // 按钮背景
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - height / 2, width, height, 10);
        ctx.fill();

        // 按钮边框
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 按钮文字
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
        ctx.textBaseline = 'alphabetic';
    }
    
    /**
     * 绘制赛博风格按钮
     */
    function drawCyberButton(ctx, x, y, width, height, text, color) {
        var pulse = (Math.sin(Date.now() / 300) + 1) / 2;
        
        ctx.save();
        
        // 发光效果
        ctx.shadowColor = color;
        ctx.shadowBlur = 15 + pulse * 10;
        
        // 按钮背景（深色）
        ctx.fillStyle = 'rgba(10, 10, 20, 0.9)';
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - height / 2, width, height, 5);
        ctx.fill();

        // 霓虹边框
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // 角落装饰
        var cornerSize = 8;
        ctx.fillStyle = color;
        // 左上
        ctx.fillRect(x - width / 2, y - height / 2, cornerSize, 2);
        ctx.fillRect(x - width / 2, y - height / 2, 2, cornerSize);
        // 右上
        ctx.fillRect(x + width / 2 - cornerSize, y - height / 2, cornerSize, 2);
        ctx.fillRect(x + width / 2 - 2, y - height / 2, 2, cornerSize);
        // 左下
        ctx.fillRect(x - width / 2, y + height / 2 - 2, cornerSize, 2);
        ctx.fillRect(x - width / 2, y + height / 2 - cornerSize, 2, cornerSize);
        // 右下
        ctx.fillRect(x + width / 2 - cornerSize, y + height / 2 - 2, cornerSize, 2);
        ctx.fillRect(x + width / 2 - 2, y + height / 2 - cornerSize, 2, cornerSize);

        // 按钮文字
        ctx.fillStyle = color;
        ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
        ctx.textBaseline = 'alphabetic';
        
        ctx.restore();
    }

    /**
     * 显示提示消息
     */
    var toastMessage = null;
    var toastTimer = 0;

    self.showToast = function(message, duration) {
        toastMessage = message;
        toastTimer = duration || 2;
    };

    self.updateToast = function(dt) {
        if (toastTimer > 0) {
            toastTimer -= dt;
        }
        // 更新闪烁提示
        if (flashAlertTimer > 0) {
            flashAlertTimer -= dt;
            flashAlertPhase += dt * 6;  // 闪烁频率
        }
    };

    self.renderToast = function(ctx) {
        if (toastTimer <= 0 || !toastMessage) return;

        var w = CONFIG.Screen.width;
        var alpha = Math.min(1, toastTimer);

        ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.8 * alpha) + ')';
        ctx.beginPath();
        ctx.roundRect(w / 2 - 150, 100, 300, 50, 10);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
        ctx.font = '18px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(toastMessage, w / 2, 130);
    };

    // ========================================
    // 闪烁警告提示（大型醒目提示）
    // ========================================
    var flashAlertMessage = null;
    var flashAlertTimer = 0;
    var flashAlertPhase = 0;
    var flashAlertColor = '#ffd700';

    /**
     * 显示闪烁警告提示
     * @param {string} message - 提示消息
     * @param {number} duration - 持续时间（秒）
     * @param {string} color - 边框颜色（可选，默认金色）
     */
    self.showFlashAlert = function(message, duration, color) {
        flashAlertMessage = message;
        flashAlertTimer = duration || 4;
        flashAlertPhase = 0;
        flashAlertColor = color || '#ffd700';
        console.log('[UI] 显示闪烁警告:', message);
    };

    /**
     * 渲染闪烁警告提示
     */
    self.renderFlashAlert = function(ctx) {
        if (flashAlertTimer <= 0 || !flashAlertMessage) return;

        var w = CONFIG.Screen.width;
        var h = CONFIG.Screen.height;
        var isCyber = CONFIG.CyberStyle && CONFIG.CyberStyle.enabled;

        // 闪烁效果（正弦波）
        var flashAlpha = 0.6 + 0.4 * Math.sin(flashAlertPhase);
        var scale = 1 + 0.02 * Math.sin(flashAlertPhase * 0.5);

        // 整体透明度（淡出效果）
        var fadeAlpha = Math.min(1, flashAlertTimer);

        ctx.save();

        // 位置：屏幕上方1/4处
        var centerX = w / 2;
        var centerY = h * 0.22;
        var boxWidth = 500;
        var boxHeight = 80;

        // 应用缩放
        ctx.translate(centerX, centerY);
        ctx.scale(scale, scale);
        ctx.translate(-centerX, -centerY);

        // 背景
        ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.9 * fadeAlpha) + ')';
        ctx.fillRect(centerX - boxWidth / 2, centerY - boxHeight / 2, boxWidth, boxHeight);

        // 边框（闪烁发光）
        if (isCyber) {
            ctx.shadowColor = flashAlertColor;
            ctx.shadowBlur = 20 + 10 * Math.sin(flashAlertPhase);
        }
        ctx.strokeStyle = flashAlertColor;
        ctx.globalAlpha = flashAlpha * fadeAlpha;
        ctx.lineWidth = 4;
        ctx.strokeRect(centerX - boxWidth / 2, centerY - boxHeight / 2, boxWidth, boxHeight);

        // 文字
        ctx.globalAlpha = fadeAlpha;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 32px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(flashAlertMessage, centerX, centerY);

        ctx.restore();
    };

    console.log('[UI] UI模块加载完成');
    return self;
})();

