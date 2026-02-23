/**
 * CookingDash 游戏入口
 * 支持1v1、2v2、合作模式及新手教程
 */

(function() {
    // ==================== 全局变量 ====================
    var canvas = null;
    var ctx = null;
    var lastTime = 0;
    var isRunning = false;
    var currentGameMode = null;  // 当前游戏模式
    var isTutorialMode = false;  // 是否在教程模式

    // ==================== 初始化 ====================
    
    window.onload = function() {
        initCanvas();
        initInput();
        initAudio();
        initMenu();
        hideLoadingScreen();
        startGameLoop();
    };
    
    function initAudio() {
        // 初始化音频系统
        AudioManager.init();
    }

    function initCanvas() {
        var container = document.getElementById('game-container');
        canvas = document.getElementById('game-canvas');
        
        canvas.width = CONFIG.Screen.width;
        canvas.height = CONFIG.Screen.height;

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        // 初始化所有渲染器
        Renderer.init(canvas);
        Renderer2v2.init(canvas);
        RendererCoop.init(canvas);
        RendererCoopIso.init(canvas);  // 等距视角渲染器
        TutorialRenderer.init(canvas); // 教程渲染器
    }

    function resizeCanvas() {
        var container = document.getElementById('game-container');
        var windowWidth = window.innerWidth;
        var windowHeight = window.innerHeight;

        var targetRatio = CONFIG.Screen.width / CONFIG.Screen.height;
        var windowRatio = windowWidth / windowHeight;

        var displayWidth, displayHeight;

        if (windowRatio > targetRatio) {
            displayHeight = windowHeight;
            displayWidth = windowHeight * targetRatio;
        } else {
            displayWidth = windowWidth;
            displayHeight = windowWidth / targetRatio;
        }

        container.style.width = displayWidth + 'px';
        container.style.height = displayHeight + 'px';
    }

    function initInput() {
        Input.init(canvas);
        
        Input.onTap(function(tapInfo) {
            handleGlobalTap(tapInfo);
        });
        
        // 鼠标/触摸事件回调（用于数值编辑器滑块交互）
        Input.onMouseDown(function(x, y) {
            if (Menu.isVisible) {
                Menu.handleMouseDown(x, y);
            }
        });
        
        Input.onMouseMove(function(x, y) {
            if (Menu.isVisible) {
                Menu.handleMouseMove(x, y);
            }
        });
        
        Input.onMouseUp(function() {
            if (Menu.isVisible) {
                Menu.handleMouseUp();
            }
        });
        
        Input.onScroll(function(deltaY) {
            if (Menu.isVisible) {
                Menu.handleScroll(deltaY);
            }
        });
    }

    function initMenu() {
        Menu.init();
        currentGameMode = null;
    }

    function hideLoadingScreen() {
        var loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) {
            loadingScreen.classList.add('hidden');
            setTimeout(function() {
                loadingScreen.remove();
            }, 500);
        }
    }

    // ==================== 游戏循环 ====================

    function startGameLoop() {
        isRunning = true;
        lastTime = performance.now();
        
        // 调试模式切换（按 D 键）
        window.debugRender = false;  // 默认关闭调试模式
        document.addEventListener('keydown', function(e) {
            // 调试模式切换
            if (e.key === 'd' || e.key === 'D') {
                window.debugRender = !window.debugRender;
                console.log('调试渲染模式:', window.debugRender ? '开启' : '关闭');
            }
        });
        
        requestAnimationFrame(gameLoop);
    }

    function gameLoop(timestamp) {
        if (!isRunning) return;

        var dt = (timestamp - lastTime) / 1000;
        lastTime = timestamp;
        dt = Math.min(dt, 0.1);

        // 更新特效
        EffectsManager.update(dt);

        // 更新和渲染
        if (Menu.isVisible) {
            // 菜单界面
            renderMenu();
        } else if (isTutorialMode) {
            // 教程模式：使用 GameCoop + RendererCoopIso + 教程叠加层
            GameCoop.update(dt);
            Tutorial.update(dt);
            RendererCoopIso.render();      // 渲染游戏画面
            TutorialRenderer.render();     // 渲染教程叠加层（高亮、提示等）
            // 渲染特效
            var ctxTutorial = canvas.getContext('2d');
            EffectsManager.render(ctxTutorial);
        } else if (currentGameMode === '1v1') {
            // 1v1模式
            Game.update(dt);
            Renderer.render();
            // 渲染特效
            var ctx = canvas.getContext('2d');
            EffectsManager.render(ctx);
        } else if (currentGameMode === '2v2') {
            // 2v2模式
            Game2v2.update(dt);
            Renderer2v2.render();
            // 渲染特效
            var ctx2 = canvas.getContext('2d');
            EffectsManager.render(ctx2);
        } else if (currentGameMode === 'coop') {
            // 合作模式（2.5D等距视角）
            GameCoop.update(dt);
            // 使用等距视角渲染器
            if (CONFIG.ModeCoop.isometric && CONFIG.ModeCoop.isometric.enabled) {
                RendererCoopIso.render();
            } else {
                RendererCoop.render();
            }
            // 渲染特效
            var ctx3 = canvas.getContext('2d');
            EffectsManager.render(ctx3);
        }

        requestAnimationFrame(gameLoop);
    }

    function renderMenu() {
        var ctx = canvas.getContext('2d');
        Menu.render(ctx);
    }

    // ==================== 输入处理 ====================

    function handleGlobalTap(tapInfo) {
        // 激活音频系统（需要用户交互）
        AudioManager.resume();
        
        // 菜单界面
        if (Menu.isVisible) {
            var action = Menu.handleClick(tapInfo.x, tapInfo.y);
            if (action === 'start') {
                startGame(Menu.selectedMode);
            } else if (action === 'tutorial') {
                startTutorial();
            }
            return;
        }
        
        // 教程界面
        if (isTutorialMode) {
            var tutorialAction = Tutorial.handleTap(tapInfo);
            if (tutorialAction === 'startGame') {
                // 教程完成后开始正式游戏
                isTutorialMode = false;
                startGame('coop');
            } else if (tutorialAction === 'returnMenu') {
                // 返回菜单
                isTutorialMode = false;
                returnToMenu();
            }
            return;
        }

        // 游戏界面
        if (currentGameMode === '1v1') {
            // 游戏结束时点击重新开始或返回菜单
            if (Game.state === 'gameover') {
                returnToMenu();
                return;
            }
            Game.handleTap(tapInfo);
        } else if (currentGameMode === '2v2') {
            if (Game2v2.state === 'gameover') {
                returnToMenu();
                return;
            }
            Game2v2.handleTap(tapInfo);
        } else if (currentGameMode === 'coop') {
            if (GameCoop.state === 'gameover') {
                returnToMenu();
                return;
            }
            GameCoop.handleTap(tapInfo);
        }
    }

    /**
     * 开始游戏
     */
    function startGame(mode) {
        currentGameMode = mode;
        CONFIG.GameMode.current = mode;
        isTutorialMode = false;

        if (mode === '1v1') {
            Game.init();
        } else if (mode === '2v2') {
            Game2v2.init();
            AI2v2.reset();
        } else if (mode === 'coop') {
            GameCoop.init();
            AICoop.reset();
        }
    }
    
    /**
     * 开始新手教程
     */
    function startTutorial() {
        isTutorialMode = true;
        currentGameMode = null;
        Tutorial.init();
    }

    /**
     * 返回主菜单
     */
    function returnToMenu() {
        currentGameMode = null;
        isTutorialMode = false;
        Menu.show();
    }

    // ==================== 暴露调试接口 ====================
    
    if (CONFIG.Debug.enabled) {
        window.GameDebug = {
            getGame: function() { return currentGameMode === '1v1' ? Game : Game2v2; },
            getCurrentMode: function() { return currentGameMode; },
            returnToMenu: returnToMenu,
            skipToEnd: function() {
                if (currentGameMode === '1v1') {
                    Game.gameTimer = 5;
                } else if (currentGameMode === '2v2') {
                    Game2v2.gameTimer = 5;
                }
            }
        };
        console.log('调试模式已启用。使用 GameDebug 对象访问调试功能。');
    }

})();
