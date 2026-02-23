/**
 * 输入管理器
 * 统一处理鼠标和触摸事件，转换为游戏内的点击坐标
 */
const Input = (function() {
    const self = {
        x: 0,
        y: 0,
        mouseX: 0,      // 当前鼠标位置（用于悬停检测）
        mouseY: 0,
        clickX: 0,      // 点击位置
        clickY: 0,
        isDown: false,
        justPressed: false,
        
        init: function(canvas) {
            self.canvas = canvas;
            
            // 鼠标事件
            canvas.addEventListener('mousedown', function(e) {
                self.updatePosition(e);
                self.clickX = self.x;
                self.clickY = self.y;
                self.isDown = true;
                self.justPressed = true;
            });
            
            window.addEventListener('mouseup', function(e) {
                self.isDown = false;
            });
            
            canvas.addEventListener('mousemove', function(e) {
                self.updateMousePosition(e);
                if (self.isDown) {
                    self.updatePosition(e);
                }
            });

            // 触摸事件
            canvas.addEventListener('touchstart', function(e) {
                e.preventDefault();
                self.updatePosition(e.touches[0]);
                self.clickX = self.x;
                self.clickY = self.y;
                self.mouseX = self.x;
                self.mouseY = self.y;
                self.isDown = true;
                self.justPressed = true;
            }, {passive: false});

            window.addEventListener('touchend', function(e) {
                self.isDown = false;
            });

            canvas.addEventListener('touchmove', function(e) {
                e.preventDefault();
                if (self.isDown) {
                    self.updatePosition(e.touches[0]);
                    self.mouseX = self.x;
                    self.mouseY = self.y;
                }
            }, {passive: false});
        },

        updatePosition: function(e) {
            const rect = self.canvas.getBoundingClientRect();
            const scaleX = self.canvas.width / rect.width;
            const scaleY = self.canvas.height / rect.height;

            self.x = (e.clientX - rect.left) * scaleX;
            self.y = (e.clientY - rect.top) * scaleY;
        },
        
        updateMousePosition: function(e) {
            const rect = self.canvas.getBoundingClientRect();
            const scaleX = self.canvas.width / rect.width;
            const scaleY = self.canvas.height / rect.height;

            self.mouseX = (e.clientX - rect.left) * scaleX;
            self.mouseY = (e.clientY - rect.top) * scaleY;
        },

        reset: function() {
            self.justPressed = false;
        }
    };

    return self;
})();
