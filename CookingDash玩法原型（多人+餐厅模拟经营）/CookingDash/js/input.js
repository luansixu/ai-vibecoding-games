/**
 * CookingDash 输入管理模块
 * 统一封装鼠标和触摸事件，提供抽象的输入信号
 */

var Input = (function() {
    var self = {};

    // 输入状态
    self.isDown = false;           // 当前是否按下
    self.lastTapPosition = null;   // 最后一次点击位置 {x, y}
    self.tapQueue = [];            // 点击队列

    // 绑定的画布和回调
    var canvas = null;
    var onTapCallback = null;
    var onMouseDownCallback = null;
    var onMouseMoveCallback = null;
    var onMouseUpCallback = null;
    var onScrollCallback = null;

    /**
     * 初始化输入系统
     * @param {HTMLCanvasElement} canvasElement 画布元素
     */
    self.init = function(canvasElement) {
        canvas = canvasElement;

        // 绑定鼠标事件
        canvas.addEventListener('mousedown', handleStart);
        canvas.addEventListener('mouseup', handleEnd);
        canvas.addEventListener('mousemove', handleMove);
        canvas.addEventListener('wheel', handleWheel, { passive: false });

        // 绑定触摸事件
        canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
        canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
        canvas.addEventListener('touchmove', handleTouchMove, { passive: false });

        // 防止右键菜单
        canvas.addEventListener('contextmenu', function(e) {
            e.preventDefault();
        });
    };
    
    /**
     * 设置鼠标按下回调
     */
    self.onMouseDown = function(callback) {
        onMouseDownCallback = callback;
    };
    
    /**
     * 设置鼠标移动回调
     */
    self.onMouseMove = function(callback) {
        onMouseMoveCallback = callback;
    };
    
    /**
     * 设置鼠标释放回调
     */
    self.onMouseUp = function(callback) {
        onMouseUpCallback = callback;
    };
    
    /**
     * 设置滚动回调
     */
    self.onScroll = function(callback) {
        onScrollCallback = callback;
    };

    /**
     * 设置点击回调
     * @param {function} callback 回调函数，参数为 {x, y, isTopHalf}
     */
    self.onTap = function(callback) {
        onTapCallback = callback;
    };

    /**
     * 获取相对于画布的坐标（考虑缩放）
     * @param {Event} e 事件对象
     * @returns {object} {x, y} 逻辑坐标
     */
    function getCanvasPosition(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleX = CONFIG.Screen.width / rect.width;
        var scaleY = CONFIG.Screen.height / rect.height;

        var clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else if (e.changedTouches && e.changedTouches.length > 0) {
            clientX = e.changedTouches[0].clientX;
            clientY = e.changedTouches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    }

    /**
     * 判断点击位置在上半屏还是下半屏
     * @param {number} y Y坐标
     * @returns {boolean} true=上半屏(对手区)，false=下半屏(玩家区)
     */
    function isTopHalf(y) {
        return y < CONFIG.Screen.height * CONFIG.Screen.splitRatio;
    }

    /**
     * 处理点击开始（鼠标）
     */
    function handleStart(e) {
        self.isDown = true;
        var pos = getCanvasPosition(e);
        processTap(pos);
        
        // 触发鼠标按下回调
        if (onMouseDownCallback) {
            onMouseDownCallback(pos.x, pos.y);
        }
    }

    /**
     * 处理点击结束（鼠标）
     */
    function handleEnd(e) {
        self.isDown = false;
        
        // 触发鼠标释放回调
        if (onMouseUpCallback) {
            onMouseUpCallback();
        }
    }

    /**
     * 处理移动（鼠标）
     */
    function handleMove(e) {
        var pos = getCanvasPosition(e);
        
        // 触发鼠标移动回调
        if (onMouseMoveCallback) {
            onMouseMoveCallback(pos.x, pos.y);
        }
    }
    
    /**
     * 处理滚轮滚动
     */
    function handleWheel(e) {
        e.preventDefault();
        
        // 触发滚动回调
        if (onScrollCallback) {
            onScrollCallback(e.deltaY);
        }
    }

    /**
     * 处理触摸开始
     */
    function handleTouchStart(e) {
        e.preventDefault();
        self.isDown = true;
        var pos = getCanvasPosition(e);
        processTap(pos);
        
        // 触发鼠标按下回调
        if (onMouseDownCallback) {
            onMouseDownCallback(pos.x, pos.y);
        }
    }

    /**
     * 处理触摸结束
     */
    function handleTouchEnd(e) {
        e.preventDefault();
        self.isDown = false;
        
        // 触发鼠标释放回调
        if (onMouseUpCallback) {
            onMouseUpCallback();
        }
    }

    /**
     * 处理触摸移动
     */
    function handleTouchMove(e) {
        e.preventDefault();
        var pos = getCanvasPosition(e);
        
        // 触发鼠标移动回调
        if (onMouseMoveCallback) {
            onMouseMoveCallback(pos.x, pos.y);
        }
    }

    /**
     * 处理点击事件
     * @param {object} pos 点击位置 {x, y}
     */
    function processTap(pos) {
        self.lastTapPosition = pos;
        
        var tapInfo = {
            x: pos.x,
            y: pos.y,
            isTopHalf: isTopHalf(pos.y)
        };

        // 加入点击队列
        self.tapQueue.push(tapInfo);

        // 触发回调
        if (onTapCallback) {
            onTapCallback(tapInfo);
        }
    }

    /**
     * 获取并清空点击队列
     * @returns {array} 点击事件数组
     */
    self.consumeTaps = function() {
        var taps = self.tapQueue.slice();
        self.tapQueue = [];
        return taps;
    };

    /**
     * 清空输入状态
     */
    self.clear = function() {
        self.isDown = false;
        self.lastTapPosition = null;
        self.tapQueue = [];
    };

    return self;
})();

