/**
 * ============================================
 * 生化大逃杀 - 摄像机系统
 * Bio-Escape Camera System
 * ============================================
 * 负责视角跟随和坐标转换
 */

var Camera = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 摄像机状态
    // ========================================

    // 摄像机世界坐标（米）
    self.x = 0;
    self.y = 0;

    // 目标坐标（用于平滑跟随）
    var targetX = 0;
    var targetY = 0;

    // 跟随目标
    var followTarget = null;

    // 地图边界（米）
    var bounds = {
        minX: 0,
        maxX: 50,
        minY: 0,
        maxY: 20
    };

    // 配置
    var smoothing = CONFIG.Camera.followSmoothing;
    var padding = CONFIG.Camera.boundaryPadding;

    // ========================================
    // 镜头偏移系统（手动摇杆 + 自动战斗）
    // ========================================
    
    // 当前偏移量（米）
    var offsetX = 0;
    var offsetY = 0;
    
    // 手动摇杆目标偏移量（米）
    var manualOffsetX = 0;
    var manualOffsetY = 0;
    
    // 自动战斗目标偏移量（米）
    var autoOffsetX = 0;
    var autoOffsetY = 0;
    
    // 手动摇杆是否激活
    var isManualActive = false;
    
    // 自动偏移是否激活
    var isAutoActive = false;
    
    // 是否正在恢复中
    var isRecovering = false;
    
    // 恢复速度（每秒恢复的比例）
    var recoverySpeed = 1 / (CONFIG.UI.cameraJoystick ? CONFIG.UI.cameraJoystick.recoveryTime : 0.3);

    // ========================================
    // 死亡过渡状态
    // ========================================
    
    // 镜头状态：'following' | 'lingering' | 'transitioning' | 'zoomingOut'
    var cameraState = 'following';
    
    // 死亡停留计时器
    var lingerTimer = 0;
    
    // 过渡相关
    var transitionStartX = 0;
    var transitionStartY = 0;
    var transitionTargetX = 0;
    var transitionTargetY = 0;
    var transitionProgress = 0;
    var transitionDuration = 0;
    
    // 待切换的目标（停留结束后使用）
    var pendingTarget = null;

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化摄像机
     * @param {Object} mapConfig - 地图配置（可选）
     */
    self.init = function(mapConfig) {
        if (mapConfig && mapConfig.dimensions) {
            bounds.maxX = mapConfig.dimensions.width;
            bounds.maxY = mapConfig.dimensions.height;
        }

        // 计算视口在世界坐标中的尺寸（米）
        self.viewportWidth = Utils.pixelsToMeters(CONFIG.Screen.width);
        self.viewportHeight = Utils.pixelsToMeters(CONFIG.Screen.height);

        // 更新边界限制（考虑视口大小）
        updateBoundsLimit();

        console.log('[Camera] 摄像机初始化完成');
        console.log('[Camera] 视口尺寸:', self.viewportWidth.toFixed(2), 'x', self.viewportHeight.toFixed(2), '米');
    };

    /**
     * 更新边界限制
     */
    function updateBoundsLimit() {
        // 摄像机中心点的移动范围
        self.limitMinX = bounds.minX + self.viewportWidth / 2;
        self.limitMaxX = bounds.maxX - self.viewportWidth / 2;
        self.limitMinY = bounds.minY + self.viewportHeight / 2;
        self.limitMaxY = bounds.maxY - self.viewportHeight / 2;

        // 如果地图小于视口，居中显示
        if (self.limitMinX > self.limitMaxX) {
            self.limitMinX = self.limitMaxX = (bounds.minX + bounds.maxX) / 2;
        }
        if (self.limitMinY > self.limitMaxY) {
            self.limitMinY = self.limitMaxY = (bounds.minY + bounds.maxY) / 2;
        }
    }

    // ========================================
    // 跟随逻辑
    // ========================================

    /**
     * 设置跟随目标（立即切换，无过渡）
     * @param {Object} target - 跟随目标对象（需要有x, y属性）
     */
    self.setFollowTarget = function(target) {
        followTarget = target;
        cameraState = 'following';
        pendingTarget = null;
        lingerTimer = 0;
        transitionProgress = 0;
        
        if (target) {
            // 立即跳转到目标位置
            self.x = target.x;
            self.y = target.y;
            clampPosition();
        }
    };
    
    /**
     * 开始死亡停留（目标死亡时调用）
     * 镜头停留在当前位置，等待一段时间后平滑移动到新目标
     * @param {Object} newTarget - 新的跟随目标（可为null表示全员死亡）
     */
    self.startDeathLinger = function(newTarget) {
        // 保存当前位置（死亡瞬间的镜头位置）
        // 不再跟随任何目标
        followTarget = null;
        pendingTarget = newTarget;
        
        // 进入停留状态
        cameraState = 'lingering';
        lingerTimer = CONFIG.Camera.deathLingerTime;
        
        console.log('[Camera] 开始死亡停留，' + CONFIG.Camera.deathLingerTime + '秒后过渡');
    };
    
    /**
     * 开始平滑过渡到新目标
     */
    function startTransition(targetX, targetY, duration) {
        transitionStartX = self.x;
        transitionStartY = self.y;
        transitionTargetX = targetX;
        transitionTargetY = targetY;
        transitionProgress = 0;
        transitionDuration = duration;
        cameraState = 'transitioning';
        
        console.log('[Camera] 开始平滑过渡到 (' + targetX.toFixed(1) + ', ' + targetY.toFixed(1) + ')');
    }
    
    /**
     * 开始拉远展示全局（全员死亡时）
     */
    function startZoomOut() {
        var target = CONFIG.Camera.deathZoomOutTarget;
        startTransition(target.x, target.y, CONFIG.Camera.deathZoomOutTime);
        cameraState = 'zoomingOut';
        
        console.log('[Camera] 全员死亡，镜头拉远展示全局');
    }

    /**
     * 获取当前跟随目标
     * @returns {Object|null} 当前跟随的目标实体
     */
    self.getFollowTarget = function() {
        return followTarget;
    };
    
    /**
     * 获取当前镜头状态
     * @returns {string} 'following' | 'lingering' | 'transitioning' | 'zoomingOut'
     */
    self.getState = function() {
        return cameraState;
    };

    /**
     * 更新摄像机位置
     * @param {number} dt - 帧时间间隔（秒）
     */
    self.update = function(dt) {
        // Dev模式下镜头固定不动
        if (self.devMode) {
            self.x = devModeX;
            self.y = devModeY;
            return;
        }
        
        switch (cameraState) {
            case 'following':
                // 正常跟随模式
                if (followTarget) {
                    // 更新偏移量（平滑过渡或恢复）
                    updateOffset(dt);
                    
                    // 目标位置 = 角色位置 + 偏移量
                    targetX = followTarget.x + offsetX;
                    targetY = followTarget.y + offsetY;
                    self.x = Utils.lerp(self.x, targetX, smoothing);
                    self.y = Utils.lerp(self.y, targetY, smoothing);
                }
                break;
                
            case 'lingering':
                // 死亡停留模式 - 镜头静止不动
                lingerTimer -= dt;
                if (lingerTimer <= 0) {
                    // 停留结束，开始过渡
                    if (pendingTarget) {
                        // 有新目标，平滑过渡到新目标位置
                        startTransition(
                            pendingTarget.x, 
                            pendingTarget.y, 
                            CONFIG.Camera.transitionTime
                        );
                    } else {
                        // 全员死亡，拉远展示全局
                        startZoomOut();
                    }
                }
                break;
                
            case 'transitioning':
                // 平滑过渡模式
                transitionProgress += dt / transitionDuration;
                if (transitionProgress >= 1) {
                    // 过渡完成
                    transitionProgress = 1;
                    self.x = transitionTargetX;
                    self.y = transitionTargetY;
                    
                    // 切换到跟随模式
                    if (pendingTarget) {
                        followTarget = pendingTarget;
                        pendingTarget = null;
                        cameraState = 'following';
                        console.log('[Camera] 过渡完成，开始跟随:', followTarget.id);
                    }
                } else {
                    // 使用缓动函数实现平滑过渡（ease-out）
                    var eased = easeOutCubic(transitionProgress);
                    self.x = transitionStartX + (transitionTargetX - transitionStartX) * eased;
                    self.y = transitionStartY + (transitionTargetY - transitionStartY) * eased;
                }
                break;
                
            case 'zoomingOut':
                // 拉远展示全局模式
                transitionProgress += dt / transitionDuration;
                if (transitionProgress >= 1) {
                    transitionProgress = 1;
                    self.x = transitionTargetX;
                    self.y = transitionTargetY;
                    // 保持在zoomingOut状态，不再移动
                } else {
                    var eased = easeOutCubic(transitionProgress);
                    self.x = transitionStartX + (transitionTargetX - transitionStartX) * eased;
                    self.y = transitionStartY + (transitionTargetY - transitionStartY) * eased;
                }
                break;
        }

        // 限制在边界内
        clampPosition();
    };
    
    /**
     * 缓动函数 - ease-out cubic
     * @param {number} t - 进度 (0-1)
     * @returns {number} 缓动后的值
     */
    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    /**
     * 限制摄像机位置在边界内
     */
    function clampPosition() {
        self.x = Utils.clamp(self.x, self.limitMinX, self.limitMaxX);
        self.y = Utils.clamp(self.y, self.limitMinY, self.limitMaxY);
    }

    // ========================================
    // 坐标转换
    // ========================================

    /**
     * 世界坐标转屏幕坐标
     * @param {number} worldX - 世界X坐标（米）
     * @param {number} worldY - 世界Y坐标（米）
     * @returns {Object} {x, y} 屏幕坐标（像素）
     */
    self.worldToScreen = function(worldX, worldY) {
        return Utils.worldToScreen(worldX, worldY, self);
    };

    /**
     * 屏幕坐标转世界坐标
     * @param {number} screenX - 屏幕X坐标（像素）
     * @param {number} screenY - 屏幕Y坐标（像素）
     * @returns {Object} {x, y} 世界坐标（米）
     */
    self.screenToWorld = function(screenX, screenY) {
        return Utils.screenToWorld(screenX, screenY, self);
    };

    /**
     * 检查世界坐标是否在视口内
     * @param {number} worldX 
     * @param {number} worldY 
     * @param {number} margin - 边距（米）
     * @returns {boolean}
     */
    self.isInView = function(worldX, worldY, margin) {
        margin = margin || 0;
        var halfW = self.viewportWidth / 2 + margin;
        var halfH = self.viewportHeight / 2 + margin;
        
        return worldX >= self.x - halfW &&
               worldX <= self.x + halfW &&
               worldY >= self.y - halfH &&
               worldY <= self.y + halfH;
    };

    /**
     * 检查矩形是否在视口内
     * @param {number} x - 矩形左下角X
     * @param {number} y - 矩形左下角Y
     * @param {number} width - 矩形宽度
     * @param {number} height - 矩形高度
     * @returns {boolean}
     */
    self.isRectInView = function(x, y, width, height) {
        var halfW = self.viewportWidth / 2;
        var halfH = self.viewportHeight / 2;
        
        return x + width >= self.x - halfW &&
               x <= self.x + halfW &&
               y + height >= self.y - halfH &&
               y <= self.y + halfH;
    };
    
    /**
     * 获取摄像机可见区域边界（世界坐标）
     * @returns {Object} { left, right, top, bottom }
     */
    self.getViewBounds = function() {
        var halfW = self.viewportWidth / 2;
        var halfH = self.viewportHeight / 2;
        
        // Dev模式下视野更大
        if (self.devMode) {
            halfW = halfW / self.devZoom;
            halfH = halfH / self.devZoom;
        }
        
        return {
            left: self.x - halfW,
            right: self.x + halfW,
            top: self.y + halfH,
            bottom: self.y - halfH
        };
    };

    // ========================================
    // 镜头摇杆偏移方法
    // ========================================
    
    /**
     * 更新偏移量（内部方法）
     * @param {number} dt - 帧时间
     */
    function updateOffset(dt) {
        // 确定目标偏移量（优先级：手动 > 自动 > 无）
        var targetX = 0;
        var targetY = 0;
        
        if (isManualActive) {
            // 手动摇杆优先级最高
            targetX = manualOffsetX;
            targetY = manualOffsetY;
            isRecovering = false;
        } else if (isAutoActive) {
            // 自动战斗偏移
            targetX = autoOffsetX;
            targetY = autoOffsetY;
            isRecovering = false;
        } else if (isRecovering) {
            // 恢复到原点
            targetX = 0;
            targetY = 0;
        }
        
        // 平滑过渡到目标偏移
        var lerpSpeed = isRecovering ? 0.2 : 0.15;
        offsetX = Utils.lerp(offsetX, targetX, lerpSpeed);
        offsetY = Utils.lerp(offsetY, targetY, lerpSpeed);
        
        // 检查是否完全恢复
        if (isRecovering && Math.abs(offsetX) < 0.01 && Math.abs(offsetY) < 0.01) {
            offsetX = 0;
            offsetY = 0;
            isRecovering = false;
        }
    }
    
    /**
     * 设置摄像机偏移（由镜头摇杆调用）
     * @param {number} dx - X方向偏移量（米）
     * @param {number} dy - Y方向偏移量（米）
     */
    /**
     * 设置手动摇杆偏移（由镜头摇杆调用）
     * @param {number} dx - X方向偏移量（米）
     * @param {number} dy - Y方向偏移量（米）
     */
    self.setCameraOffset = function(dx, dy) {
        var maxOffset = CONFIG.UI.cameraJoystick ? CONFIG.UI.cameraJoystick.maxOffset : 3.5;
        
        // 限制在最大范围内
        manualOffsetX = Utils.clamp(dx, -maxOffset, maxOffset);
        manualOffsetY = Utils.clamp(dy, -maxOffset, maxOffset);
        isManualActive = true;
        isRecovering = false;
    };
    
    /**
     * 清除手动摇杆偏移（松开摇杆时调用）
     */
    self.clearCameraOffset = function() {
        manualOffsetX = 0;
        manualOffsetY = 0;
        isManualActive = false;
        
        // 如果自动偏移也没激活，开始恢复
        if (!isAutoActive) {
            isRecovering = true;
        }
    };
    
    /**
     * 设置自动战斗偏移（开枪锁定敌人时调用）
     * @param {number} dx - X方向偏移量（米）
     * @param {number} dy - Y方向偏移量（米）
     */
    self.setAutoCameraOffset = function(dx, dy) {
        var maxOffset = 3.5;  // 自动偏移上限3.5米
        
        // 限制在最大范围内
        autoOffsetX = Utils.clamp(dx, -maxOffset, maxOffset);
        autoOffsetY = Utils.clamp(dy, -maxOffset, maxOffset);
        isAutoActive = true;
    };
    
    /**
     * 清除自动战斗偏移（射程内无敌人时调用）
     */
    self.clearAutoCameraOffset = function() {
        autoOffsetX = 0;
        autoOffsetY = 0;
        isAutoActive = false;
        
        // 如果手动偏移也没激活，开始恢复
        if (!isManualActive) {
            isRecovering = true;
        }
    };
    
    /**
     * 检查自动偏移是否激活
     * @returns {boolean}
     */
    self.isAutoCameraActive = function() {
        return isAutoActive;
    };
    
    /**
     * 获取当前偏移量
     * @returns {Object} { x, y }
     */
    self.getOffset = function() {
        return { x: offsetX, y: offsetY };
    };
    
    /**
     * 检查是否有偏移
     * @returns {boolean}
     */
    self.hasOffset = function() {
        return Math.abs(offsetX) > 0.01 || Math.abs(offsetY) > 0.01;
    };

    // ========================================
    // 特效方法
    // ========================================

    /**
     * 立即移动摄像机到指定位置
     * @param {number} x - 目标X坐标（米）
     * @param {number} y - 目标Y坐标（米）
     */
    self.moveTo = function(x, y) {
        self.x = x;
        self.y = y;
        clampPosition();
    };

    /**
     * 摄像机震动效果（简单实现）
     * @param {number} intensity - 震动强度（米）
     * @param {number} duration - 持续时间（秒）
     */
    var shakeTimer = 0;
    var shakeIntensity = 0;
    var originalX = 0;
    var originalY = 0;

    self.shake = function(intensity, duration) {
        shakeIntensity = intensity;
        shakeTimer = duration;
        originalX = self.x;
        originalY = self.y;
    };

    /**
     * 更新震动效果（在update中调用）
     */
    self.updateShake = function(dt) {
        if (shakeTimer > 0) {
            shakeTimer -= dt;
            if (shakeTimer > 0) {
                self.x = originalX + (Math.random() - 0.5) * 2 * shakeIntensity;
                self.y = originalY + (Math.random() - 0.5) * 2 * shakeIntensity;
            } else {
                self.x = originalX;
                self.y = originalY;
            }
        }
    };

    // ========================================
    // 调试方法
    // ========================================

    /**
     * 获取摄像机信息（调试用）
     * @returns {Object}
     */
    self.getDebugInfo = function() {
        return {
            x: self.x.toFixed(2),
            y: self.y.toFixed(2),
            viewportWidth: self.viewportWidth.toFixed(2),
            viewportHeight: self.viewportHeight.toFixed(2),
            target: followTarget ? {
                x: followTarget.x.toFixed(2),
                y: followTarget.y.toFixed(2)
            } : null
        };
    };

    // ========================================
    // 开发者视角
    // ========================================
    
    // 开发者模式标志
    self.devMode = false;
    
    // 开发者模式下的缩放比例（用于显示整个地图）
    self.devZoom = 1.0;
    
    // 开发者模式缩放范围
    var devZoomMin = 0.1;
    var devZoomMax = 2.0;
    var devZoomStep = 0.1;  // 每次滚轮缩放的步长
    
    // 原始的pixelsPerMeter值
    var originalPPM = null;
    
    // 进入Dev模式时保存的相机位置
    var devModeX = 0;
    var devModeY = 0;
    
    /**
     * 切换开发者视角
     */
    self.toggleDevMode = function() {
        self.devMode = !self.devMode;
        
        if (self.devMode) {
            // 进入开发者模式：计算能看到整个地图的缩放比例
            originalPPM = CONFIG.Game.pixelsPerMeter;
            
            // 计算需要的缩放比例（让整个地图能在屏幕内显示）
            var mapWidth = bounds.maxX;
            var mapHeight = bounds.maxY;
            var scaleX = CONFIG.Screen.width / (mapWidth * originalPPM);
            var scaleY = CONFIG.Screen.height / (mapHeight * originalPPM);
            self.devZoom = Math.min(scaleX, scaleY) * 0.95;  // 留一点边距
            
            // 相机移动到地图中心并保存位置
            devModeX = mapWidth / 2;
            devModeY = mapHeight / 2;
            self.x = devModeX;
            self.y = devModeY;
            
            console.log('[Camera] 开发者视角已开启，缩放:', self.devZoom.toFixed(2));
            console.log('[Camera] Dev模式：镜头已固定，使用滚轮缩放视角');
        } else {
            // 退出开发者模式：恢复原始设置
            self.devZoom = 1.0;
            
            // 如果有跟随目标，立即跳转到目标位置
            if (followTarget) {
                self.x = followTarget.x;
                self.y = followTarget.y;
                clampPosition();
            }
            
            console.log('[Camera] 开发者视角已关闭');
        }
    };
    
    /**
     * Dev模式下处理滚轮缩放
     * @param {number} delta - 滚轮方向（正数=放大，负数=缩小）
     */
    self.handleDevZoom = function(delta) {
        if (!self.devMode) return;
        
        // 计算新的缩放值
        var newZoom = self.devZoom + delta * devZoomStep;
        newZoom = Utils.clamp(newZoom, devZoomMin, devZoomMax);
        
        if (newZoom !== self.devZoom) {
            self.devZoom = newZoom;
            console.log('[Camera] Dev缩放:', self.devZoom.toFixed(2));
        }
    };
    
    // Dev模式拖动状态
    var devDragging = false;
    var devDragStartX = 0;
    var devDragStartY = 0;
    var devDragCamStartX = 0;
    var devDragCamStartY = 0;
    
    /**
     * Dev模式下开始拖动
     * @param {number} screenX - 屏幕X坐标
     * @param {number} screenY - 屏幕Y坐标
     */
    self.startDevDrag = function(screenX, screenY) {
        if (!self.devMode) return;
        
        devDragging = true;
        devDragStartX = screenX;
        devDragStartY = screenY;
        devDragCamStartX = devModeX;
        devDragCamStartY = devModeY;
    };
    
    /**
     * Dev模式下拖动中
     * @param {number} screenX - 屏幕X坐标
     * @param {number} screenY - 屏幕Y坐标
     */
    self.updateDevDrag = function(screenX, screenY) {
        if (!self.devMode || !devDragging) return;
        
        // 计算屏幕坐标偏移
        var deltaScreenX = screenX - devDragStartX;
        var deltaScreenY = screenY - devDragStartY;
        
        // 将屏幕偏移转换为世界坐标偏移（考虑缩放）
        var ppm = self.getEffectivePPM();
        var deltaWorldX = -deltaScreenX / ppm;  // 拖动方向与移动方向相反
        var deltaWorldY = deltaScreenY / ppm;   // Y轴在屏幕和世界坐标系中方向相反
        
        // 更新相机位置
        devModeX = devDragCamStartX + deltaWorldX;
        devModeY = devDragCamStartY + deltaWorldY;
        
        // 限制在地图范围内
        devModeX = Utils.clamp(devModeX, 0, bounds.maxX);
        devModeY = Utils.clamp(devModeY, 0, bounds.maxY);
    };
    
    /**
     * Dev模式下结束拖动
     */
    self.endDevDrag = function() {
        devDragging = false;
    };
    
    /**
     * 检查是否正在Dev拖动
     */
    self.isDevDragging = function() {
        return self.devMode && devDragging;
    };
    
    /**
     * 获取当前的实际pixelsPerMeter（考虑开发者缩放）
     */
    self.getEffectivePPM = function() {
        return CONFIG.Game.pixelsPerMeter * self.devZoom;
    };
    
    /**
     * 开发者模式下的世界坐标转屏幕坐标
     */
    self.worldToScreenDev = function(worldX, worldY) {
        var ppm = self.getEffectivePPM();
        var screenCenterX = CONFIG.Screen.width / 2;
        var screenCenterY = CONFIG.Screen.height / 2;
        
        var screenX = screenCenterX + (worldX - self.x) * ppm;
        var screenY = screenCenterY - (worldY - self.y) * ppm;
        
        return { x: screenX, y: screenY };
    };

    console.log('[Camera] 摄像机模块加载完成');
    return self;
})();

