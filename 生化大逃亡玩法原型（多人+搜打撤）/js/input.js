/**
 * ============================================
 * 生化大逃杀 - 输入管理系统
 * Bio-Escape Input Manager
 * ============================================
 * 统一处理键盘（WASD）和虚拟摇杆输入
 */

var Input = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 状态变量
    // ========================================

    // 当前输入方向 (-1 到 1)
    self.direction = { x: 0, y: 0 };
    
    // 鼠标位置（屏幕坐标）- 用于调试显示
    self.mouseScreenX = 0;
    self.mouseScreenY = 0;
    
    // 键盘状态
    var keys = {
        w: false,
        a: false,
        s: false,
        d: false,
        up: false,
        down: false,
        left: false,
        right: false
    };

    // 虚拟摇杆状态
    var joystick = {
        active: false,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        touchId: null
    };

    // 摇杆DOM元素
    var joystickBase = null;
    var joystickStick = null;
    var joystickContainer = null;

    // 摇杆配置
    var joyConfig = CONFIG.UI.joystick;
    var maxDistance = joyConfig.baseRadius - joyConfig.stickRadius;

    // ========================================
    // 镜头摇杆（右下角）
    // ========================================
    
    // 镜头摇杆状态
    var cameraJoystick = {
        active: false,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        touchId: null
    };
    
    // 镜头摇杆DOM元素
    var camJoystickBase = null;
    var camJoystickStick = null;
    var camJoystickContainer = null;
    
    // 镜头摇杆配置
    var camJoyConfig = CONFIG.UI.cameraJoystick;
    var camMaxDistance = camJoyConfig ? (camJoyConfig.baseRadius - camJoyConfig.stickRadius) : 25;

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化输入系统
     * @param {HTMLElement} gameContainer - 游戏容器元素
     */
    self.init = function(gameContainer) {
        // 创建虚拟摇杆UI（移动控制 - 左下角）
        createJoystickUI(gameContainer);
        
        // 创建镜头摇杆UI（视角控制 - 右下角）
        createCameraJoystickUI(gameContainer);

        // 注意：键盘事件已在模块加载时绑定（见文件末尾），无需重复绑定

        // 绑定触摸/鼠标事件到移动摇杆区域
        joystickContainer.addEventListener('touchstart', onTouchStart, { passive: false });
        joystickContainer.addEventListener('touchmove', onTouchMove, { passive: false });
        joystickContainer.addEventListener('touchend', onTouchEnd);
        joystickContainer.addEventListener('touchcancel', onTouchEnd);

        // 绑定触摸/鼠标事件到镜头摇杆区域
        camJoystickContainer.addEventListener('touchstart', onCamTouchStart, { passive: false });
        camJoystickContainer.addEventListener('touchmove', onCamTouchMove, { passive: false });
        camJoystickContainer.addEventListener('touchend', onCamTouchEnd);
        camJoystickContainer.addEventListener('touchcancel', onCamTouchEnd);

        // PC端鼠标模拟触摸
        joystickContainer.addEventListener('mousedown', onMouseDown);
        camJoystickContainer.addEventListener('mousedown', onCamMouseDown);
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);

        console.log('[Input] 输入系统初始化完成');
    };

    /**
     * 创建虚拟摇杆UI
     */
    function createJoystickUI(container) {
        // 摇杆容器（左下角区域）
        joystickContainer = document.createElement('div');
        joystickContainer.id = 'joystick-container';
        joystickContainer.style.cssText = 
            'position: absolute;' +
            'left: 20px;' +
            'bottom: 20px;' +
            'width: ' + (joyConfig.baseRadius * 2 + 40) + 'px;' +
            'height: ' + (joyConfig.baseRadius * 2 + 40) + 'px;' +
            'z-index: 100;' +
            'touch-action: none;';

        // 摇杆底座
        joystickBase = document.createElement('div');
        joystickBase.id = 'joystick-base';
        joystickBase.style.cssText = 
            'position: absolute;' +
            'left: 50%;' +
            'top: 50%;' +
            'transform: translate(-50%, -50%);' +
            'width: ' + (joyConfig.baseRadius * 2) + 'px;' +
            'height: ' + (joyConfig.baseRadius * 2) + 'px;' +
            'border-radius: 50%;' +
            'background: ' + joyConfig.baseColor + ';' +
            'border: 2px solid rgba(255, 255, 255, 0.4);';

        // 摇杆把手
        joystickStick = document.createElement('div');
        joystickStick.id = 'joystick-stick';
        joystickStick.style.cssText = 
            'position: absolute;' +
            'left: 50%;' +
            'top: 50%;' +
            'transform: translate(-50%, -50%);' +
            'width: ' + (joyConfig.stickRadius * 2) + 'px;' +
            'height: ' + (joyConfig.stickRadius * 2) + 'px;' +
            'border-radius: 50%;' +
            'background: ' + joyConfig.stickColor + ';' +
            'border: 2px solid rgba(255, 255, 255, 0.6);' +
            'transition: background 0.1s;';

        joystickBase.appendChild(joystickStick);
        joystickContainer.appendChild(joystickBase);
        container.appendChild(joystickContainer);
    }

    /**
     * 创建镜头摇杆UI（右下角）
     */
    function createCameraJoystickUI(container) {
        if (!camJoyConfig) return;
        
        // 摇杆容器（右下角区域）
        camJoystickContainer = document.createElement('div');
        camJoystickContainer.id = 'camera-joystick-container';
        camJoystickContainer.style.cssText = 
            'position: absolute;' +
            'right: 20px;' +
            'bottom: 20px;' +
            'width: ' + (camJoyConfig.baseRadius * 2 + 40) + 'px;' +
            'height: ' + (camJoyConfig.baseRadius * 2 + 40) + 'px;' +
            'z-index: 100;' +
            'touch-action: none;';

        // 摇杆底座
        camJoystickBase = document.createElement('div');
        camJoystickBase.id = 'camera-joystick-base';
        camJoystickBase.style.cssText = 
            'position: absolute;' +
            'left: 50%;' +
            'top: 50%;' +
            'transform: translate(-50%, -50%);' +
            'width: ' + (camJoyConfig.baseRadius * 2) + 'px;' +
            'height: ' + (camJoyConfig.baseRadius * 2) + 'px;' +
            'border-radius: 50%;' +
            'background: ' + camJoyConfig.baseColor + ';' +
            'border: 1px solid rgba(255, 255, 255, 0.2);';

        // 摇杆把手
        camJoystickStick = document.createElement('div');
        camJoystickStick.id = 'camera-joystick-stick';
        camJoystickStick.style.cssText = 
            'position: absolute;' +
            'left: 50%;' +
            'top: 50%;' +
            'transform: translate(-50%, -50%);' +
            'width: ' + (camJoyConfig.stickRadius * 2) + 'px;' +
            'height: ' + (camJoyConfig.stickRadius * 2) + 'px;' +
            'border-radius: 50%;' +
            'background: ' + camJoyConfig.stickColor + ';' +
            'border: 1px solid rgba(255, 255, 255, 0.3);' +
            'transition: background 0.1s;';

        camJoystickBase.appendChild(camJoystickStick);
        camJoystickContainer.appendChild(camJoystickBase);
        container.appendChild(camJoystickContainer);
    }

    // ========================================
    // 键盘事件处理
    // ========================================

    function onKeyDown(e) {
        var key = e.key.toLowerCase();
        
        // ========================================
        // 自动化测试快捷键（用于AI测试）
        // ========================================
        // 数字键1: 开始游戏/选择人类阵营
        // 数字键2: 选择怪物阵营
        // 数字键0/Escape: 返回上一级菜单
        // Enter/Space: 确认/开始
        // ========================================
        
        if (typeof Game !== 'undefined') {
            var gameState = Game.state;
            var CONFIG_STATE = CONFIG.GameState;
            
            // 菜单状态快捷键
            if (gameState === CONFIG_STATE.MENU) {
                if (key === 'enter' || key === ' ' || key === '1') {
                    // 模拟点击"开始游戏"
                    console.log('[Input] 快捷键: 开始游戏');
                    Game.state = CONFIG_STATE.FACTION_SELECT;
                    CONFIG.Levels.currentLevel = 2;
                    e.preventDefault();
                    return;
                }
            }
            
            // 阵营选择快捷键
            if (gameState === CONFIG_STATE.FACTION_SELECT) {
                if (key === '1' || key === 'h') {
                    // 选择人类阵营
                    console.log('[Input] 快捷键: 选择人类阵营');
                    if (typeof Game.startGameWithFaction === 'function') {
                        Game.startGameWithFaction('human');
                    }
                    e.preventDefault();
                    return;
                }
                if (key === '2' || key === 'm') {
                    // 选择怪物阵营
                    console.log('[Input] 快捷键: 选择怪物阵营');
                    if (typeof Game.startGameWithFaction === 'function') {
                        Game.startGameWithFaction('monster');
                    }
                    e.preventDefault();
                    return;
                }
                if (key === '0' || key === 'escape' || key === 'backspace') {
                    // 返回菜单
                    console.log('[Input] 快捷键: 返回菜单');
                    Game.state = CONFIG_STATE.MENU;
                    e.preventDefault();
                    return;
                }
            }
            
            // 结果界面快捷键
            if (gameState === CONFIG_STATE.VICTORY || gameState === CONFIG_STATE.DEFEAT) {
                if (key === 'enter' || key === ' ' || key === '0' || key === 'escape') {
                    // 返回菜单
                    console.log('[Input] 快捷键: 返回菜单');
                    if (typeof Game.resetGame === 'function') {
                        Game.resetGame();
                    } else {
                        Game.state = CONFIG_STATE.MENU;
                    }
                    e.preventDefault();
                    return;
                }
            }
        }
        
        // ========================================
        // 移动控制键
        // ========================================
        switch(key) {
            case 'w':
            case 'arrowup':
                keys.w = true;
                keys.up = true;
                break;
            case 's':
            case 'arrowdown':
                keys.s = true;
                keys.down = true;
                break;
            case 'a':
            case 'arrowleft':
                keys.a = true;
                keys.left = true;
                break;
            case 'd':
            case 'arrowright':
                keys.d = true;
                keys.right = true;
                break;
        }
        updateDirectionFromKeys();
    }

    function onKeyUp(e) {
        var key = e.key.toLowerCase();
        switch(key) {
            case 'w':
            case 'arrowup':
                keys.w = false;
                keys.up = false;
                break;
            case 's':
            case 'arrowdown':
                keys.s = false;
                keys.down = false;
                break;
            case 'a':
            case 'arrowleft':
                keys.a = false;
                keys.left = false;
                break;
            case 'd':
            case 'arrowright':
                keys.d = false;
                keys.right = false;
                break;
        }
        updateDirectionFromKeys();
    }

    /**
     * 根据键盘状态更新方向
     */
    function updateDirectionFromKeys() {
        // 如果摇杆激活，优先使用摇杆输入
        if (joystick.active) return;

        var x = 0;
        var y = 0;

        if (keys.a || keys.left) x -= 1;
        if (keys.d || keys.right) x += 1;
        if (keys.w || keys.up) y += 1;    // 向上为正
        if (keys.s || keys.down) y -= 1;  // 向下为负

        self.direction.x = x;
        self.direction.y = y;
    }

    // ========================================
    // 触摸事件处理
    // ========================================

    function onTouchStart(e) {
        e.preventDefault();
        if (joystick.active) return;

        var touch = e.touches[0];
        var rect = joystickContainer.getBoundingClientRect();
        
        joystick.active = true;
        joystick.touchId = touch.identifier;
        joystick.startX = rect.left + rect.width / 2;
        joystick.startY = rect.top + rect.height / 2;
        joystick.currentX = touch.clientX;
        joystick.currentY = touch.clientY;

        updateJoystickVisual();
        updateDirectionFromJoystick();
    }

    function onTouchMove(e) {
        e.preventDefault();
        if (!joystick.active) return;

        // 找到对应的触摸点
        for (var i = 0; i < e.touches.length; i++) {
            if (e.touches[i].identifier === joystick.touchId) {
                joystick.currentX = e.touches[i].clientX;
                joystick.currentY = e.touches[i].clientY;
                break;
            }
        }

        updateJoystickVisual();
        updateDirectionFromJoystick();
    }

    function onTouchEnd(e) {
        // 检查是否是我们跟踪的触摸点
        var found = false;
        for (var i = 0; i < e.touches.length; i++) {
            if (e.touches[i].identifier === joystick.touchId) {
                found = true;
                break;
            }
        }

        if (!found) {
            resetJoystick();
        }
    }

    // ========================================
    // 鼠标事件处理（PC端模拟）
    // ========================================

    function onMouseDown(e) {
        if (joystick.active) return;

        var rect = joystickContainer.getBoundingClientRect();
        
        joystick.active = true;
        joystick.startX = rect.left + rect.width / 2;
        joystick.startY = rect.top + rect.height / 2;
        joystick.currentX = e.clientX;
        joystick.currentY = e.clientY;

        updateJoystickVisual();
        updateDirectionFromJoystick();
    }

    function onMouseMove(e) {
        // 总是更新鼠标屏幕位置（用于调试显示）
        self.mouseScreenX = e.clientX;
        self.mouseScreenY = e.clientY;
        
        // 处理移动摇杆
        if (joystick.active) {
            joystick.currentX = e.clientX;
            joystick.currentY = e.clientY;
            updateJoystickVisual();
            updateDirectionFromJoystick();
        }
        
        // 处理镜头摇杆
        if (cameraJoystick.active) {
            cameraJoystick.currentX = e.clientX;
            cameraJoystick.currentY = e.clientY;
            updateCamJoystickVisual();
            updateCameraOffset();
        }
    }

    function onMouseUp(e) {
        // 重置移动摇杆
        if (joystick.active) {
            resetJoystick();
        }
        // 重置镜头摇杆
        if (cameraJoystick.active) {
            resetCamJoystick();
        }
    }

    // ========================================
    // 摇杆逻辑
    // ========================================

    /**
     * 更新摇杆视觉效果
     */
    function updateJoystickVisual() {
        var dx = joystick.currentX - joystick.startX;
        var dy = joystick.currentY - joystick.startY;
        var distance = Math.sqrt(dx * dx + dy * dy);

        // 限制最大距离
        if (distance > maxDistance) {
            dx = dx / distance * maxDistance;
            dy = dy / distance * maxDistance;
        }

        // 更新摇杆把手位置
        joystickStick.style.transform = 
            'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';

        // 激活状态颜色
        joystickStick.style.background = joyConfig.activeColor;
    }

    /**
     * 根据摇杆位置更新方向
     * 修改后的逻辑：
     * - X 轴：超过死区就是最大速度（-1 或 1），不受角度影响
     * - Y 轴：超过死区就是最大值（-1 或 1），只用于控制梯子
     * - 允许对角线移动（同时 X 和 Y 都有值）
     */
    function updateDirectionFromJoystick() {
        var dx = joystick.currentX - joystick.startX;
        var dy = joystick.currentY - joystick.startY;
        var distance = Math.sqrt(dx * dx + dy * dy);

        // 整体死区：摇杆移动距离太小时不响应
        if (distance < 10) {
            self.direction.x = 0;
            self.direction.y = 0;
            return;
        }

        // 归一化到 -1 到 1 的范围
        var normalizedX = dx / maxDistance;
        var normalizedY = dy / maxDistance;
        
        // 单轴死区阈值（30% 的最大距离）
        var deadzone = 0.3;
        
        // X 轴：超过死区就是最大速度
        if (normalizedX > deadzone) {
            self.direction.x = 1;      // 向右最大速度
        } else if (normalizedX < -deadzone) {
            self.direction.x = -1;     // 向左最大速度
        } else {
            self.direction.x = 0;      // 在死区内不移动
        }
        
        // Y 轴：超过死区就是最大值（用于控制梯子上下）
        // 注意：屏幕坐标 Y 向下为正，游戏坐标 Y 向上为正，需要翻转
        if (normalizedY > deadzone) {
            self.direction.y = -1;     // 屏幕向下 → 游戏向下（下梯子）
        } else if (normalizedY < -deadzone) {
            self.direction.y = 1;      // 屏幕向上 → 游戏向上（上梯子）
        } else {
            self.direction.y = 0;      // 在死区内不上下移动
        }
    }

    /**
     * 重置摇杆状态
     */
    function resetJoystick() {
        joystick.active = false;
        joystick.touchId = null;

        // 重置视觉效果
        joystickStick.style.transform = 'translate(-50%, -50%)';
        joystickStick.style.background = joyConfig.stickColor;

        // 如果有键盘输入，使用键盘输入
        updateDirectionFromKeys();
    }

    // ========================================
    // 镜头摇杆事件处理
    // ========================================

    function onCamTouchStart(e) {
        e.preventDefault();
        if (cameraJoystick.active) return;
        if (!camJoystickContainer) return;

        var touch = e.touches[0];
        var rect = camJoystickContainer.getBoundingClientRect();
        
        cameraJoystick.active = true;
        cameraJoystick.touchId = touch.identifier;
        cameraJoystick.startX = rect.left + rect.width / 2;
        cameraJoystick.startY = rect.top + rect.height / 2;
        cameraJoystick.currentX = touch.clientX;
        cameraJoystick.currentY = touch.clientY;

        updateCamJoystickVisual();
        updateCameraOffset();
    }

    function onCamTouchMove(e) {
        e.preventDefault();
        if (!cameraJoystick.active) return;

        // 找到对应的触摸点
        for (var i = 0; i < e.touches.length; i++) {
            if (e.touches[i].identifier === cameraJoystick.touchId) {
                cameraJoystick.currentX = e.touches[i].clientX;
                cameraJoystick.currentY = e.touches[i].clientY;
                break;
            }
        }

        updateCamJoystickVisual();
        updateCameraOffset();
    }

    function onCamTouchEnd(e) {
        // 检查是否是我们跟踪的触摸点
        var found = false;
        for (var i = 0; i < e.touches.length; i++) {
            if (e.touches[i].identifier === cameraJoystick.touchId) {
                found = true;
                break;
            }
        }

        if (!found) {
            resetCamJoystick();
        }
    }

    function onCamMouseDown(e) {
        if (cameraJoystick.active) return;
        if (!camJoystickContainer) return;

        var rect = camJoystickContainer.getBoundingClientRect();
        
        cameraJoystick.active = true;
        cameraJoystick.startX = rect.left + rect.width / 2;
        cameraJoystick.startY = rect.top + rect.height / 2;
        cameraJoystick.currentX = e.clientX;
        cameraJoystick.currentY = e.clientY;

        updateCamJoystickVisual();
        updateCameraOffset();
    }

    /**
     * 更新镜头摇杆视觉效果
     */
    function updateCamJoystickVisual() {
        if (!camJoystickStick || !camJoyConfig) return;
        
        var dx = cameraJoystick.currentX - cameraJoystick.startX;
        var dy = cameraJoystick.currentY - cameraJoystick.startY;
        var distance = Math.sqrt(dx * dx + dy * dy);

        // 限制最大距离
        if (distance > camMaxDistance) {
            dx = dx / distance * camMaxDistance;
            dy = dy / distance * camMaxDistance;
        }

        // 更新摇杆把手位置
        camJoystickStick.style.transform = 
            'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';

        // 激活状态颜色
        camJoystickStick.style.background = camJoyConfig.activeColor;
    }

    /**
     * 根据镜头摇杆位置更新摄像机偏移
     */
    function updateCameraOffset() {
        if (!camJoyConfig) return;
        
        var dx = cameraJoystick.currentX - cameraJoystick.startX;
        var dy = cameraJoystick.currentY - cameraJoystick.startY;
        var distance = Math.sqrt(dx * dx + dy * dy);

        // 死区
        if (distance < 5) {
            Camera.setCameraOffset(0, 0);
            return;
        }

        // 归一化到 -1 到 1 的范围
        var normalizedX = dx / camMaxDistance;
        var normalizedY = dy / camMaxDistance;
        
        // 限制范围
        normalizedX = Utils.clamp(normalizedX, -1, 1);
        normalizedY = Utils.clamp(normalizedY, -1, 1);
        
        // 计算实际偏移量（米）
        // 注意：屏幕Y向下为正，世界坐标Y向上为正，需要翻转
        var maxOffset = camJoyConfig.maxOffset;
        var offsetX = normalizedX * maxOffset;
        var offsetY = -normalizedY * maxOffset;  // 翻转Y轴
        
        // 设置摄像机偏移
        Camera.setCameraOffset(offsetX, offsetY);
    }

    /**
     * 重置镜头摇杆状态
     */
    function resetCamJoystick() {
        cameraJoystick.active = false;
        cameraJoystick.touchId = null;

        // 重置视觉效果
        if (camJoystickStick && camJoyConfig) {
            camJoystickStick.style.transform = 'translate(-50%, -50%)';
            camJoystickStick.style.background = camJoyConfig.stickColor;
        }

        // 通知摄像机开始恢复
        Camera.clearCameraOffset();
    }

    // ========================================
    // 公共方法
    // ========================================

    /**
     * 检查是否有任何输入
     * @returns {boolean}
     */
    self.hasInput = function() {
        return self.direction.x !== 0 || self.direction.y !== 0;
    };

    /**
     * 检查是否按下向下
     * @returns {boolean}
     */
    self.isPressingDown = function() {
        return self.direction.y < -0.5;
    };

    /**
     * 检查是否按下向上
     * @returns {boolean}
     */
    self.isPressingUp = function() {
        return self.direction.y > 0.5;
    };

    /**
     * 获取水平输入（-1 到 1）
     * @returns {number}
     */
    self.getHorizontal = function() {
        return self.direction.x;
    };

    /**
     * 获取垂直输入（-1 到 1，向上为正）
     * @returns {number}
     */
    self.getVertical = function() {
        return self.direction.y;
    };

    /**
     * 显示/隐藏移动摇杆
     * @param {boolean} visible 
     */
    self.setJoystickVisible = function(visible) {
        if (joystickContainer) {
            joystickContainer.style.display = visible ? 'block' : 'none';
        }
    };
    
    /**
     * 显示/隐藏镜头摇杆
     * @param {boolean} visible 
     */
    self.setCameraJoystickVisible = function(visible) {
        if (camJoystickContainer) {
            camJoystickContainer.style.display = visible ? 'block' : 'none';
        }
    };
    
    /**
     * 同时显示/隐藏所有摇杆
     * @param {boolean} visible 
     */
    self.setAllJoysticksVisible = function(visible) {
        self.setJoystickVisible(visible);
        self.setCameraJoystickVisible(visible);
    };

    /**
     * 销毁输入系统
     */
    self.destroy = function() {
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('keyup', onKeyUp);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);

        if (joystickContainer && joystickContainer.parentNode) {
            joystickContainer.parentNode.removeChild(joystickContainer);
        }
        
        if (camJoystickContainer && camJoystickContainer.parentNode) {
            camJoystickContainer.parentNode.removeChild(camJoystickContainer);
        }
    };

    // ========================================
    // 立即绑定键盘事件（菜单快捷键需要在游戏开始前就工作）
    // ========================================
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    console.log('[Input] 键盘事件已绑定（菜单快捷键可用）');

    console.log('[Input] 输入模块加载完成');
    return self;
})();

