/**
 * ============================================
 * 生化大逃杀 - 入口文件
 * Bio-Escape Entry Point
 * ============================================
 * 初始化游戏并启动
 */

(function() {
    'use strict';

    // 等待DOM加载完成
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    function init() {
        console.log('========================================');
        console.log('  生化大逃杀 Bio-Escape Prototype');
        console.log('  Version: 1.0.0');
        console.log('========================================');

        // 获取Canvas元素
        var canvas = document.getElementById('game-canvas');
        if (!canvas) {
            console.error('[Main] 找不到Canvas元素！');
            return;
        }

        // 检查Canvas支持
        if (!canvas.getContext) {
            alert('您的浏览器不支持Canvas，请使用现代浏览器！');
            return;
        }

        // 检查必要的全局对象
        var requiredModules = ['CONFIG', 'Utils', 'Input', 'Camera', 'Physics', 
                                'Entities', 'Objects', 'Weapons', 'AI', 'UI', 'Game'];
        var missingModules = [];
        
        requiredModules.forEach(function(module) {
            if (typeof window[module] === 'undefined') {
                missingModules.push(module);
            }
        });

        if (missingModules.length > 0) {
            console.error('[Main] 缺少模块:', missingModules.join(', '));
            alert('游戏加载失败：缺少模块 ' + missingModules.join(', '));
            return;
        }

        // 初始化游戏
        try {
            Game.init(canvas);
            console.log('[Main] 游戏启动成功！');
        } catch (e) {
            console.error('[Main] 游戏初始化失败:', e);
            alert('游戏初始化失败：' + e.message);
        }

        // 处理窗口大小变化
        window.addEventListener('resize', handleResize);
        handleResize();

        // 阻止默认触摸行为（防止页面滚动）
        document.body.addEventListener('touchmove', function(e) {
            if (e.target.closest('#game-container')) {
                e.preventDefault();
            }
        }, { passive: false });

        // 禁用右键菜单
        canvas.addEventListener('contextmenu', function(e) {
            e.preventDefault();
        });
    }

    /**
     * 处理窗口大小变化
     */
    function handleResize() {
        var container = document.getElementById('game-container');
        var canvas = document.getElementById('game-canvas');
        
        if (!container || !canvas) return;

        var windowWidth = window.innerWidth;
        var windowHeight = window.innerHeight;

        // 计算9:16比例
        var targetRatio = CONFIG.Screen.width / CONFIG.Screen.height;
        var windowRatio = windowWidth / windowHeight;

        var scale;
        var displayWidth;
        var displayHeight;

        if (windowRatio > targetRatio) {
            // 窗口太宽，以高度为基准
            displayHeight = windowHeight;
            displayWidth = displayHeight * targetRatio;
        } else {
            // 窗口太高，以宽度为基准
            displayWidth = windowWidth;
            displayHeight = displayWidth / targetRatio;
        }

        // 设置容器样式
        container.style.width = displayWidth + 'px';
        container.style.height = displayHeight + 'px';
        container.style.left = (windowWidth - displayWidth) / 2 + 'px';
        container.style.top = (windowHeight - displayHeight) / 2 + 'px';

        // Canvas保持逻辑分辨率不变，通过CSS缩放
        canvas.style.width = displayWidth + 'px';
        canvas.style.height = displayHeight + 'px';
    }
})();

