/**
 * ============================================
 * 生化大逃杀 - 工具函数库
 * Bio-Escape Utilities
 * ============================================
 */

var Utils = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 数学工具
    // ========================================

    /**
     * 限制数值在指定范围内
     * @param {number} value - 输入值
     * @param {number} min - 最小值
     * @param {number} max - 最大值
     * @returns {number}
     */
    self.clamp = function(value, min, max) {
        return Math.max(min, Math.min(max, value));
    };

    /**
     * 线性插值
     * @param {number} a - 起始值
     * @param {number} b - 结束值
     * @param {number} t - 插值因子 (0-1)
     * @returns {number}
     */
    self.lerp = function(a, b, t) {
        return a + (b - a) * t;
    };

    /**
     * 计算两点之间的距离
     * @param {number} x1 
     * @param {number} y1 
     * @param {number} x2 
     * @param {number} y2 
     * @returns {number}
     */
    self.distance = function(x1, y1, x2, y2) {
        var dx = x2 - x1;
        var dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    };

    /**
     * 生成指定范围内的随机整数
     * @param {number} min - 最小值（包含）
     * @param {number} max - 最大值（包含）
     * @returns {number}
     */
    self.randomInt = function(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    };

    /**
     * 生成指定范围内的随机浮点数
     * @param {number} min - 最小值
     * @param {number} max - 最大值
     * @returns {number}
     */
    self.randomFloat = function(min, max) {
        return Math.random() * (max - min) + min;
    };

    /**
     * 从数组中随机选择一个元素
     * @param {Array} array 
     * @returns {*}
     */
    self.randomChoice = function(array) {
        if (!array || array.length === 0) return null;
        return array[Math.floor(Math.random() * array.length)];
    };

    /**
     * 角度转弧度
     * @param {number} degrees 
     * @returns {number}
     */
    self.degToRad = function(degrees) {
        return degrees * Math.PI / 180;
    };

    /**
     * 弧度转角度
     * @param {number} radians 
     * @returns {number}
     */
    self.radToDeg = function(radians) {
        return radians * 180 / Math.PI;
    };

    // ========================================
    // 碰撞检测
    // ========================================

    /**
     * AABB矩形碰撞检测
     * @param {Object} rect1 - {x, y, width, height}
     * @param {Object} rect2 - {x, y, width, height}
     * @returns {boolean}
     */
    self.rectCollision = function(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
               rect1.x + rect1.width > rect2.x &&
               rect1.y < rect2.y + rect2.height &&
               rect1.y + rect1.height > rect2.y;
    };

    /**
     * 点是否在矩形内
     * @param {number} px - 点X坐标
     * @param {number} py - 点Y坐标
     * @param {Object} rect - {x, y, width, height}
     * @returns {boolean}
     */
    self.pointInRect = function(px, py, rect) {
        return px >= rect.x && 
               px <= rect.x + rect.width &&
               py >= rect.y && 
               py <= rect.y + rect.height;
    };

    /**
     * 圆形碰撞检测
     * @param {Object} circle1 - {x, y, radius}
     * @param {Object} circle2 - {x, y, radius}
     * @returns {boolean}
     */
    self.circleCollision = function(circle1, circle2) {
        var dist = self.distance(circle1.x, circle1.y, circle2.x, circle2.y);
        return dist < circle1.radius + circle2.radius;
    };

    /**
     * 圆形与矩形碰撞检测
     * @param {Object} circle - {x, y, radius}
     * @param {Object} rect - {x, y, width, height}
     * @returns {boolean}
     */
    self.circleRectCollision = function(circle, rect) {
        // 找到矩形上离圆心最近的点
        var closestX = self.clamp(circle.x, rect.x, rect.x + rect.width);
        var closestY = self.clamp(circle.y, rect.y, rect.y + rect.height);
        
        // 计算距离
        var dist = self.distance(circle.x, circle.y, closestX, closestY);
        return dist < circle.radius;
    };

    // ========================================
    // 坐标转换
    // ========================================

    /**
     * 游戏世界坐标转屏幕像素坐标
     * @param {number} worldX - 世界X坐标（米）
     * @param {number} worldY - 世界Y坐标（米，向上为正）
     * @param {Object} camera - 摄像机对象
     * @returns {Object} {x, y} 屏幕坐标
     */
    self.worldToScreen = function(worldX, worldY, camera) {
        var ppm = CONFIG.Game.pixelsPerMeter;
        // Y轴翻转：世界坐标向上为正，屏幕坐标向下为正
        var screenX = (worldX - camera.x) * ppm + CONFIG.Screen.width / 2;
        var screenY = CONFIG.Screen.height / 2 - (worldY - camera.y) * ppm;
        return { x: screenX, y: screenY };
    };

    /**
     * 屏幕像素坐标转游戏世界坐标
     * @param {number} screenX - 屏幕X坐标
     * @param {number} screenY - 屏幕Y坐标
     * @param {Object} camera - 摄像机对象
     * @returns {Object} {x, y} 世界坐标（米）
     */
    self.screenToWorld = function(screenX, screenY, camera) {
        var ppm = CONFIG.Game.pixelsPerMeter;
        var worldX = (screenX - CONFIG.Screen.width / 2) / ppm + camera.x;
        var worldY = (CONFIG.Screen.height / 2 - screenY) / ppm + camera.y;
        return { x: worldX, y: worldY };
    };

    /**
     * 米转像素
     * @param {number} meters 
     * @returns {number}
     */
    self.metersToPixels = function(meters) {
        return meters * CONFIG.Game.pixelsPerMeter;
    };

    /**
     * 像素转米
     * @param {number} pixels 
     * @returns {number}
     */
    self.pixelsToMeters = function(pixels) {
        return pixels / CONFIG.Game.pixelsPerMeter;
    };

    // ========================================
    // 时间工具
    // ========================================

    /**
     * 格式化时间显示（秒 -> MM:SS）
     * @param {number} seconds 
     * @returns {string}
     */
    self.formatTime = function(seconds) {
        var mins = Math.floor(seconds / 60);
        var secs = Math.floor(seconds % 60);
        return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    };

    // ========================================
    // 颜色工具
    // ========================================

    /**
     * 将十六进制颜色转换为RGBA
     * @param {string} hex - 十六进制颜色（如 #FF5733）
     * @param {number} alpha - 透明度 (0-1)
     * @returns {string}
     */
    self.hexToRgba = function(hex, alpha) {
        var r = parseInt(hex.slice(1, 3), 16);
        var g = parseInt(hex.slice(3, 5), 16);
        var b = parseInt(hex.slice(5, 7), 16);
        return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
    };

    /**
     * 根据HP百分比获取颜色
     * @param {number} hpPercent - HP百分比 (0-1)
     * @returns {string}
     */
    self.getHpColor = function(hpPercent) {
        if (hpPercent > 0.6) {
            return CONFIG.UI.successColor;
        } else if (hpPercent > 0.3) {
            return CONFIG.UI.warningColor;
        } else {
            return CONFIG.UI.dangerColor;
        }
    };

    // ========================================
    // 数组工具
    // ========================================

    /**
     * 从数组中移除指定元素
     * @param {Array} array 
     * @param {*} element 
     * @returns {boolean} 是否成功移除
     */
    self.removeFromArray = function(array, element) {
        var index = array.indexOf(element);
        if (index > -1) {
            array.splice(index, 1);
            return true;
        }
        return false;
    };

    /**
     * 打乱数组顺序（Fisher-Yates算法）
     * @param {Array} array 
     * @returns {Array} 返回原数组（已打乱）
     */
    self.shuffleArray = function(array) {
        for (var i = array.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var temp = array[i];
            array[i] = array[j];
            array[j] = temp;
        }
        return array;
    };

    // ========================================
    // 向量工具
    // ========================================

    /**
     * 向量归一化
     * @param {number} x 
     * @param {number} y 
     * @returns {Object} {x, y}
     */
    self.normalize = function(x, y) {
        var len = Math.sqrt(x * x + y * y);
        if (len === 0) return { x: 0, y: 0 };
        return { x: x / len, y: y / len };
    };

    /**
     * 获取从点A指向点B的方向向量
     * @param {number} ax 
     * @param {number} ay 
     * @param {number} bx 
     * @param {number} by 
     * @returns {Object} {x, y, distance}
     */
    self.directionTo = function(ax, ay, bx, by) {
        var dx = bx - ax;
        var dy = by - ay;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist === 0) return { x: 0, y: 0, distance: 0 };
        return {
            x: dx / dist,
            y: dy / dist,
            distance: dist
        };
    };

    console.log('[Utils] 工具函数库加载完成');
    return self;
})();

