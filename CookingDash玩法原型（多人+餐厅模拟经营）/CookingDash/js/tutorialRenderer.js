/**
 * CookingDash 新手教程渲染器
 * 负责渲染教程叠加层：
 * - 上半屏：放大的提示信息、阶段指示器、分数
 * - 下半屏：高亮效果（覆盖在游戏画面上）
 */

var TutorialRenderer = (function() {
    var self = {};
    
    // Canvas上下文
    var canvas = null;
    var ctx = null;
    
    // ==================== 初始化 ====================
    
    /**
     * 初始化渲染器
     */
    self.init = function(canvasElement) {
        canvas = canvasElement;
        ctx = canvas.getContext('2d');
    };
    
    /**
     * 渲染教程叠加层
     * 在 RendererCoopIso.render() 之后调用
     */
    self.render = function() {
        if (!Tutorial.isActive) return;
        
        var state = Tutorial.getState();
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        
        // 渲染上半屏UI
        self.renderUpperUI(state, halfHeight);
        
        // 渲染高亮效果（下半屏）
        if (state.highlightTarget && !state.phaseState.isIntro) {
            self.renderHighlight(state, halfHeight);
        }
        
        // 阶段6：渲染道具按钮
        if (state.currentPhase === 6 && !state.phaseState.isIntro) {
            self.renderPowerupButtons(state);
        }
        
        // 渲染介绍界面
        if (state.phaseState.isIntro) {
            self.renderIntroOverlay(state);
        }
        
        // 渲染下一步按钮（下半屏底部）
        if (state.phaseState.showNextButton) {
            self.renderNextButton(state);
        }
        
        // 渲染总结弹窗
        if (state.showSummaryPopup) {
            self.renderSummaryPopup(state);
        }
        
        // 渲染完成弹窗（旧版，保留兼容）
        if (state.showCompletionPopup && !state.showSummaryPopup) {
            self.renderCompletionPopup(state);
        }
    };
    
    // ==================== 上半屏UI渲染 ====================
    
    /**
     * 渲染上半屏UI（提示、分数、阶段指示器）
     */
    self.renderUpperUI = function(state, halfHeight) {
        // 分数显示（左上角）
        self.renderScore(state);
        
        // 阶段指示器（右上角）
        self.renderPhaseIndicator(state);
        
        // 放大的提示信息（上半屏中央）
        if (!state.phaseState.isIntro) {
            self.renderLargeMessage(state, halfHeight);
        }
    };
    
    /**
     * 渲染分数
     */
    self.renderScore = function(state) {
        ctx.font = 'bold 28px Microsoft YaHei';
        ctx.fillStyle = '#FFD700';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('💰 ' + state.score, 20, 20);
    };
    
    /**
     * 渲染阶段指示器
     */
    self.renderPhaseIndicator = function(state) {
        var x = CONFIG.Screen.width - 20;
        var y = 20;
        
        ctx.font = 'bold 18px Microsoft YaHei';
        ctx.fillStyle = '#FFF';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        
        var phaseNames = {
            1: '烤肉教学',
            2: '切菜教学',
            3: '独立挑战',
            4: '烧焦处理',
            5: '卡手处理',
            6: '道具使用'
        };
        
        var totalPhases = state.totalPhases || 6;
        var phaseText = '阶段 ' + state.currentPhase + '/' + totalPhases + '：' + (phaseNames[state.currentPhase] || '');
        ctx.fillText(phaseText, x, y);
        
        // 进度点
        var dotY = y + 30;
        var dotSpacing = 20;
        
        for (var i = 1; i <= totalPhases; i++) {
            var dotX = x - (totalPhases - i) * dotSpacing;
            
            ctx.beginPath();
            ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
            
            if (i < state.currentPhase) {
                ctx.fillStyle = '#00B894';  // 已完成
            } else if (i === state.currentPhase) {
                ctx.fillStyle = '#FFD700';  // 当前
            } else {
                ctx.fillStyle = '#666';     // 未开始
            }
            ctx.fill();
        }
    };
    
    /**
     * 渲染放大的提示信息（上半屏中央）
     */
    self.renderLargeMessage = function(state, halfHeight) {
        if (!state.currentMessage) return;
        
        var message = state.currentMessage;
        var lines = message.split('\n');
        
        var centerX = CONFIG.Screen.width / 2;
        var centerY = halfHeight / 2 + 30;  // 上半屏中央偏下
        
        // 背景框
        var boxWidth = 500;
        var lineHeight = 40;
        var boxHeight = lines.length * lineHeight + 50;
        var boxX = centerX - boxWidth / 2;
        var boxY = centerY - boxHeight / 2;
        
        // 背景
        ctx.fillStyle = CONFIG.Tutorial.ui.tipBgColor;
        self.roundRect(boxX, boxY, boxWidth, boxHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = CONFIG.Tutorial.ui.highlightColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 装饰性图标
        var phaseIcon = '🍖';
        if (state.currentPhase === 2) phaseIcon = '🥗';
        if (state.currentPhase === 3) phaseIcon = '🏆';
        if (state.currentPhase === 4) phaseIcon = '🔥';
        if (state.currentPhase === 5) phaseIcon = '🗑️';
        if (state.currentPhase === 6) phaseIcon = '⚔️';
        
        ctx.font = '40px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(phaseIcon, centerX, boxY + 35);
        
        // 文字（放大）
        ctx.font = 'bold 24px Microsoft YaHei';
        ctx.fillStyle = CONFIG.Tutorial.ui.tipTextColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        for (var i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], centerX, boxY + 80 + i * lineHeight);
        }
    };
    
    // ==================== 下半屏高亮渲染 ====================
    
    /**
     * 渲染高亮效果
     */
    self.renderHighlight = function(state, halfHeight) {
        var target = state.highlightTarget;
        if (!target) return;
        
        // 柔和的脉冲动画（0.5 ~ 0.9 透明度范围）
        var pulse = Math.sin(state.highlightPulse * Math.PI) * 0.2 + 0.7;
        var color = 'rgba(255, 215, 0, ' + pulse + ')';
        
        if (target.type === 'station') {
            // 高亮设施 - 使用等距视角坐标
            var screenPos = Isometric.gridToScreen(target.col, target.row);
            // 转换到下半屏坐标
            var adjustedY = screenPos.y + halfHeight;
            
            self.drawHighlightCircle(screenPos.x, adjustedY - 20, 55, color);
            
            // 箭头指示
            self.drawArrow(screenPos.x, adjustedY - 110, screenPos.x, adjustedY - 70, color);
        } else if (target.type === 'inventory') {
            // 高亮手持物品（在下半屏底部）
            var invX = CONFIG.Screen.width / 2;
            var invY = CONFIG.Screen.height - 80;
            
            ctx.strokeStyle = color;
            ctx.lineWidth = 4;
            self.roundRect(invX - 50, invY - 40, 100, 80, 12);
            ctx.stroke();
            
            // 箭头
            self.drawArrow(invX, invY - 80, invX, invY - 50, color);
        } else if (target.type === 'powerup') {
            // 道具按钮高亮由renderPowerupButtons处理
        }
    };
    
    /**
     * 绘制高亮圆圈（柔和的边框效果，不填充内部）
     */
    self.drawHighlightCircle = function(x, y, radius, color) {
        // 外圈光晕（柔和）
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        
        // 主边框（金色虚线）
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 4]);  // 虚线效果
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);  // 恢复实线
    };
    
    /**
     * 绘制箭头
     */
    self.drawArrow = function(x1, y1, x2, y2, color) {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 3;
        
        // 线
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        
        // 箭头
        var angle = Math.atan2(y2 - y1, x2 - x1);
        var arrowSize = 12;
        
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - arrowSize * Math.cos(angle - Math.PI / 6), y2 - arrowSize * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - arrowSize * Math.cos(angle + Math.PI / 6), y2 - arrowSize * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
    };
    
    // ==================== 全屏覆盖层 ====================
    
    /**
     * 渲染介绍遮罩
     */
    self.renderIntroOverlay = function(state) {
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);
        
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;
        
        // 标题
        ctx.font = 'bold 42px Microsoft YaHei';
        ctx.fillStyle = '#FFD700';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        var titles = {
            1: '🍖 烤肉教学',
            2: '🥗 切菜教学',
            3: '🏆 独立挑战',
            4: '🔥 烧焦处理',
            5: '🗑️ 卡手处理',
            6: '⚔️ 道具使用'
        };
        var title = titles[state.currentPhase] || '';
        
        ctx.fillText(title, centerX, centerY - 80);
        
        // 提示文字
        ctx.font = '24px Microsoft YaHei';
        ctx.fillStyle = '#FFF';
        var lines = state.currentMessage.split('\n');
        for (var i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], centerX, centerY + i * 35);
        }
        
        // 点击继续提示
        ctx.font = '18px Microsoft YaHei';
        ctx.fillStyle = '#AAA';
        ctx.fillText('点击屏幕开始', centerX, centerY + 120);
    };
    
    /**
     * 渲染下一步按钮
     */
    self.renderNextButton = function(state) {
        var btnWidth = 200;
        var btnHeight = 55;
        var btnX = CONFIG.Screen.width / 2 - btnWidth / 2;
        var btnY = CONFIG.Screen.height - 100;
        
        // 按钮背景
        ctx.fillStyle = CONFIG.Tutorial.ui.nextButtonColor;
        self.roundRect(btnX, btnY, btnWidth, btnHeight, 27);
        ctx.fill();
        
        // 按钮文字
        ctx.font = 'bold 22px Microsoft YaHei';
        ctx.fillStyle = '#FFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('下一步 →', btnX + btnWidth / 2, btnY + btnHeight / 2);
        
        // 高亮动画
        var pulse = Math.sin(state.highlightPulse * Math.PI) * 0.3 + 0.7;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + pulse + ')';
        ctx.lineWidth = 3;
        self.roundRect(btnX, btnY, btnWidth, btnHeight, 27);
        ctx.stroke();
    };
    
    /**
     * 渲染完成弹窗
     */
    self.renderCompletionPopup = function(state) {
        // 遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);
        
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;
        
        // 弹窗背景
        var popupWidth = 380;
        var popupHeight = 380;
        var popupX = centerX - popupWidth / 2;
        var popupY = centerY - popupHeight / 2;
        
        ctx.fillStyle = CONFIG.UI.colors.backgroundMid;
        self.roundRect(popupX, popupY, popupWidth, popupHeight, 20);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 标题
        ctx.font = 'bold 36px Microsoft YaHei';
        ctx.fillStyle = '#FFD700';
        ctx.textAlign = 'center';
        ctx.fillText('🎉 恭喜完成！', centerX, popupY + 55);
        
        // 分数
        ctx.font = 'bold 28px Microsoft YaHei';
        ctx.fillStyle = '#FFF';
        ctx.fillText('获得分数: ' + state.score, centerX, popupY + 110);
        
        // 按钮
        for (var i = 0; i < state.completionButtons.length; i++) {
            var btn = state.completionButtons[i];
            
            // 按钮背景
            var btnColor = '#00B894';
            if (btn.id === 'retry') btnColor = '#F39C12';
            if (btn.id === 'menu') btnColor = '#E74C3C';
            
            ctx.fillStyle = btnColor;
            self.roundRect(btn.x, btn.y, btn.width, btn.height, 25);
            ctx.fill();
            
            // 按钮文字
            ctx.font = 'bold 20px Microsoft YaHei';
            ctx.fillStyle = '#FFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btn.label, btn.x + btn.width / 2, btn.y + btn.height / 2);
        }
    };
    
    // ==================== 阶段6道具按钮 ====================
    
    /**
     * 渲染道具按钮（阶段6）
     * 位置与真实游戏一致（分隔条右侧）
     */
    self.renderPowerupButtons = function(state) {
        var screenWidth = CONFIG.Screen.width;
        var buttonSize = 50;  // 与真实游戏一致
        var halfSize = buttonSize / 2;
        
        // 位置与真实游戏一致（rendererCoopIso.js中的renderGlobalUI）
        var centerY = 605;  // 分隔线Y坐标
        var powerupX = screenWidth * 0.92;  // 道具按钮X位置（右侧）
        var freezeY = centerY - 50;  // 冰冻按钮Y（上方）
        var chiliY = centerY;  // 辣椒按钮Y（下方）
        
        // 获取阶段6的当前步骤
        var phase6Step = state.phase6Step || state.currentStep;
        
        // 冰冻按钮
        var freezeEnabled = (phase6Step === 3 && !state.phase6FreezeUsed);
        self.renderPowerupButton(powerupX - halfSize, freezeY - halfSize, buttonSize, buttonSize, '❄️', '冰冻', freezeEnabled, state);
        
        // 辣椒按钮
        var chiliEnabled = (phase6Step === 6 && !state.phase6ChiliUsed);
        self.renderPowerupButton(powerupX - halfSize, chiliY - halfSize, buttonSize, buttonSize, '🌶️', '辣椒', chiliEnabled, state);
    };
    
    /**
     * 渲染单个道具按钮
     */
    self.renderPowerupButton = function(x, y, width, height, icon, label, enabled, state) {
        // 按钮背景
        if (enabled) {
            // 启用状态 - 闪烁高亮
            var pulse = Math.sin(state.highlightPulse * Math.PI) * 0.3 + 0.7;
            ctx.fillStyle = 'rgba(255, 215, 0, ' + pulse + ')';
        } else {
            ctx.fillStyle = 'rgba(100, 100, 100, 0.6)';
        }
        
        self.roundRect(x, y, width, height, 15);
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = enabled ? '#FFD700' : '#666';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // 图标
        ctx.font = '32px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = enabled ? '#FFF' : '#888';
        ctx.fillText(icon, x + width / 2, y + height / 2 - 5);
        
        // 标签
        ctx.font = 'bold 12px Microsoft YaHei';
        ctx.fillText(label, x + width / 2, y + height - 12);
        
        // 启用时的指示箭头
        if (enabled) {
            ctx.fillStyle = '#FFD700';
            ctx.font = '20px Arial';
            ctx.fillText('👈', x - 25, y + height / 2);
        }
    };
    
    // ==================== 总结弹窗 ====================
    
    /**
     * 渲染总结弹窗
     */
    self.renderSummaryPopup = function(state) {
        // 遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);
        
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;
        
        // 弹窗背景
        var popupWidth = 450;
        var popupHeight = 520;
        var popupX = centerX - popupWidth / 2;
        var popupY = centerY - popupHeight / 2;
        
        // 渐变背景
        var gradient = ctx.createLinearGradient(popupX, popupY, popupX, popupY + popupHeight);
        gradient.addColorStop(0, '#2D3436');
        gradient.addColorStop(1, '#1E272E');
        ctx.fillStyle = gradient;
        self.roundRect(popupX, popupY, popupWidth, popupHeight, 25);
        ctx.fill();
        
        // 金色边框
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 4;
        ctx.stroke();
        
        // 标题
        ctx.font = 'bold 38px Microsoft YaHei';
        ctx.fillStyle = '#FFD700';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎓 新手教程完成！', centerX, popupY + 55);
        
        // 分数
        ctx.font = 'bold 26px Microsoft YaHei';
        ctx.fillStyle = '#FFF';
        ctx.fillText('总分: ' + state.score + ' 分', centerX, popupY + 105);
        
        // 分割线
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(popupX + 40, popupY + 130);
        ctx.lineTo(popupX + popupWidth - 40, popupY + 130);
        ctx.stroke();
        
        // 技能列表
        var skills = [
            { icon: '✅', text: '烤肉制作流程' },
            { icon: '✅', text: '切菜制作流程' },
            { icon: '✅', text: '处理烧焦食物' },
            { icon: '✅', text: '处理手满情况' },
            { icon: '✅', text: '使用攻击道具' }
        ];
        
        ctx.font = '20px Microsoft YaHei';
        ctx.textAlign = 'left';
        var skillY = popupY + 165;
        var skillX = popupX + 100;
        
        for (var i = 0; i < skills.length; i++) {
            ctx.fillStyle = '#00B894';
            ctx.fillText(skills[i].icon, skillX, skillY + i * 35);
            ctx.fillStyle = '#FFF';
            ctx.fillText(skills[i].text, skillX + 35, skillY + i * 35);
        }
        
        // 提示文字
        ctx.font = '18px Microsoft YaHei';
        ctx.fillStyle = '#AAA';
        ctx.textAlign = 'center';
        ctx.fillText('准备好开始正式游戏了吗？', centerX, skillY + skills.length * 35 + 20);
        
        // 按钮
        for (var j = 0; j < state.completionButtons.length; j++) {
            var btn = state.completionButtons[j];
            
            // 按钮背景
            var btnColor = '#00B894';
            if (btn.id === 'retry') btnColor = '#F39C12';
            if (btn.id === 'menu') btnColor = '#636E72';
            
            ctx.fillStyle = btnColor;
            self.roundRect(btn.x, btn.y, btn.width, btn.height, 25);
            ctx.fill();
            
            // 按钮高亮边框（开始游戏按钮）
            if (btn.id === 'start') {
                var pulse = Math.sin(state.highlightPulse * Math.PI) * 0.4 + 0.6;
                ctx.strokeStyle = 'rgba(255, 255, 255, ' + pulse + ')';
                ctx.lineWidth = 3;
                ctx.stroke();
            }
            
            // 按钮文字
            ctx.font = 'bold 20px Microsoft YaHei';
            ctx.fillStyle = '#FFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btn.label, btn.x + btn.width / 2, btn.y + btn.height / 2);
        }
    };
    
    // ==================== 辅助函数 ====================
    
    /**
     * 绘制圆角矩形
     */
    self.roundRect = function(x, y, width, height, radius) {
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
    
    return self;
})();
