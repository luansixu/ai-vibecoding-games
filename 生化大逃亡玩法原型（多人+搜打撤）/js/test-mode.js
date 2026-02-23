/**
 * ============================================
 * 生化大逃杀 - 自动化测试模块
 * Bio-Escape Test Mode
 * ============================================
 * 提供自动化测试接口，支持 Browser MCP 等工具调用
 * 
 * 使用方法：
 * 1. URL参数启动: ?test=auto 自动运行测试
 * 2. 控制台命令: TestMode.runTest('菜单测试')
 * 3. 全局API: window.GameTest.startHuman()
 */

var TestMode = (function() {
    'use strict';

    var self = {};
    
    // 测试状态
    self.enabled = false;
    self.currentTest = null;
    self.testResults = [];
    self.logHistory = [];

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化测试模式
     */
    self.init = function() {
        // 检查URL参数
        var urlParams = new URLSearchParams(window.location.search);
        var testParam = urlParams.get('test');
        
        if (testParam) {
            self.enabled = true;
            console.log('[TestMode] 测试模式已启用，参数:', testParam);
            
            // 等待游戏对象就绪，最多重试10次
            var waitForGame = function(retryCount) {
                retryCount = retryCount || 0;
                
                if (typeof Game !== 'undefined' && typeof CONFIG !== 'undefined') {
                    console.log('[TestMode] 游戏对象已就绪，开始执行测试');
                    if (testParam === 'auto') {
                        self.runAllTests();
                    } else if (testParam === 'human') {
                        self.startHumanGame();
                    } else if (testParam === 'monster') {
                        self.startMonsterGame();
                    }
                } else if (retryCount < 10) {
                    console.log('[TestMode] 等待游戏加载... (重试 ' + (retryCount + 1) + '/10)');
                    setTimeout(function() {
                        waitForGame(retryCount + 1);
                    }, 500);
                } else {
                    console.error('[TestMode] 游戏对象加载超时！');
                }
            };
            
            // 延迟执行，等待游戏初始化
            setTimeout(function() {
                waitForGame(0);
            }, 500);
        }
        
        // 暴露全局API
        exposeGlobalAPI();
        
        console.log('[TestMode] 测试模块初始化完成');
        console.log('[TestMode] 可用命令: TestMode.help()');
    };

    // ========================================
    // 全局 API（供 Browser MCP 调用）
    // ========================================

    function exposeGlobalAPI() {
        window.GameTest = {
            // 游戏控制
            startHuman: self.startHumanGame,
            startMonster: self.startMonsterGame,
            restart: self.restartGame,
            pause: self.pauseGame,
            resume: self.resumeGame,
            
            // 玩家控制
            moveLeft: function() { self.setInput(-1, 0); },
            moveRight: function() { self.setInput(1, 0); },
            moveUp: function() { self.setInput(0, 1); },
            moveDown: function() { self.setInput(0, -1); },
            stop: function() { self.setInput(0, 0); },
            
            // 信息获取
            getState: self.getGameState,
            getPlayer: self.getPlayerInfo,
            getEntities: self.getEntitiesInfo,
            getLogs: function() { return self.logHistory; },
            
            // 测试运行
            runTest: self.runTest,
            runAllTests: self.runAllTests,
            
            // 帮助
            help: self.help
        };
        
        console.log('[TestMode] 全局API已暴露: window.GameTest');
    }

    // ========================================
    // 游戏控制 API
    // ========================================

    /**
     * 开始人类阵营游戏
     */
    self.startHumanGame = function() {
        self.log('开始人类阵营游戏');
        
        if (typeof Game === 'undefined') {
            self.log('错误: Game 未定义', 'error');
            return false;
        }
        
        // 设置关卡
        CONFIG.Levels.currentLevel = 2;
        
        // 如果在菜单，先进入阵营选择
        if (Game.state === CONFIG.GameState.MENU) {
            Game.state = CONFIG.GameState.FACTION_SELECT;
        }
        
        // 开始游戏
        if (Game.state === CONFIG.GameState.FACTION_SELECT) {
            if (typeof Game.startGameWithFaction === 'function') {
                Game.startGameWithFaction('human');
                self.log('游戏已启动 - 人类阵营');
                return true;
            }
        }
        
        self.log('无法启动游戏，当前状态: ' + Game.state, 'warn');
        return false;
    };

    /**
     * 开始怪物阵营游戏
     */
    self.startMonsterGame = function() {
        self.log('开始怪物阵营游戏');
        
        if (typeof Game === 'undefined') {
            self.log('错误: Game 未定义', 'error');
            return false;
        }
        
        CONFIG.Levels.currentLevel = 2;
        
        if (Game.state === CONFIG.GameState.MENU) {
            Game.state = CONFIG.GameState.FACTION_SELECT;
        }
        
        if (Game.state === CONFIG.GameState.FACTION_SELECT) {
            if (typeof Game.startGameWithFaction === 'function') {
                Game.startGameWithFaction('monster');
                self.log('游戏已启动 - 怪物阵营');
                return true;
            }
        }
        
        self.log('无法启动游戏，当前状态: ' + Game.state, 'warn');
        return false;
    };

    /**
     * 重启游戏
     */
    self.restartGame = function() {
        self.log('重启游戏');
        
        if (typeof Game !== 'undefined' && typeof Game.resetGame === 'function') {
            Game.resetGame();
            return true;
        }
        
        // 备用方案：直接设置状态
        if (typeof Game !== 'undefined') {
            Game.state = CONFIG.GameState.MENU;
            return true;
        }
        
        return false;
    };

    /**
     * 暂停游戏
     */
    self.pauseGame = function() {
        if (typeof Game !== 'undefined') {
            Game.isPaused = true;
            self.log('游戏已暂停');
            return true;
        }
        return false;
    };

    /**
     * 恢复游戏
     */
    self.resumeGame = function() {
        if (typeof Game !== 'undefined') {
            Game.isPaused = false;
            self.log('游戏已恢复');
            return true;
        }
        return false;
    };

    // ========================================
    // 玩家控制 API
    // ========================================

    /**
     * 设置输入方向
     * @param {number} x - 水平方向 (-1, 0, 1)
     * @param {number} y - 垂直方向 (-1, 0, 1)
     */
    self.setInput = function(x, y) {
        if (typeof Input !== 'undefined') {
            Input.direction.x = x;
            Input.direction.y = y;
            return true;
        }
        return false;
    };

    /**
     * 模拟按键（持续一段时间）
     * @param {string} direction - 'left', 'right', 'up', 'down'
     * @param {number} duration - 持续时间（毫秒）
     */
    self.pressDirection = function(direction, duration) {
        duration = duration || 500;
        
        var dirs = {
            'left': [-1, 0],
            'right': [1, 0],
            'up': [0, 1],
            'down': [0, -1]
        };
        
        var dir = dirs[direction];
        if (!dir) {
            self.log('未知方向: ' + direction, 'error');
            return false;
        }
        
        self.setInput(dir[0], dir[1]);
        self.log('按下方向: ' + direction + ' (' + duration + 'ms)');
        
        setTimeout(function() {
            self.setInput(0, 0);
            self.log('释放方向: ' + direction);
        }, duration);
        
        return true;
    };

    // ========================================
    // 信息获取 API
    // ========================================

    /**
     * 获取游戏状态
     */
    self.getGameState = function() {
        if (typeof Game === 'undefined') {
            return { error: 'Game not defined' };
        }
        
        return {
            state: Game.state,
            timeRemaining: Game.timeRemaining,
            isPaused: Game.isPaused,
            playerFaction: Game.playerFaction,
            currentLevel: CONFIG.Levels ? CONFIG.Levels.currentLevel : null
        };
    };

    /**
     * 获取玩家信息
     */
    self.getPlayerInfo = function() {
        if (typeof Entities === 'undefined') {
            return { error: 'Entities not defined' };
        }
        
        // 查找玩家实体
        var player = null;
        var entities = Entities.humans || [];
        
        for (var i = 0; i < entities.length; i++) {
            if (entities[i].isPlayer) {
                player = entities[i];
                break;
            }
        }
        
        // 如果是怪物阵营，查找怪物玩家
        if (!player && Entities.monsterPlayer) {
            player = Entities.monsterPlayer;
        }
        
        if (!player) {
            return { error: 'Player not found' };
        }
        
        return {
            type: player.type,
            x: player.x,
            y: player.y,
            hp: player.hp,
            maxHp: player.maxHp,
            isAlive: player.isAlive,
            state: player.state
        };
    };

    /**
     * 获取所有实体信息
     */
    self.getEntitiesInfo = function() {
        if (typeof Entities === 'undefined') {
            return { error: 'Entities not defined' };
        }
        
        return {
            humans: (Entities.humans || []).map(function(e) {
                return {
                    id: e.id,
                    isPlayer: e.isPlayer,
                    x: Math.round(e.x * 10) / 10,
                    y: Math.round(e.y * 10) / 10,
                    hp: e.hp,
                    isAlive: e.isAlive
                };
            }),
            monsterPlayer: Entities.monsterPlayer ? {
                x: Math.round(Entities.monsterPlayer.x * 10) / 10,
                y: Math.round(Entities.monsterPlayer.y * 10) / 10,
                hp: Entities.monsterPlayer.hp,
                isAlive: Entities.monsterPlayer.isAlive
            } : null,
            minionsCount: Entities.minions ? Entities.minions.length : 0
        };
    };

    // ========================================
    // 测试运行
    // ========================================

    /**
     * 运行指定测试
     * @param {string} testName - 测试名称
     */
    self.runTest = function(testName) {
        var tests = {
            '菜单测试': testMenu,
            '人类游戏测试': testHumanGame,
            '怪物游戏测试': testMonsterGame,
            '移动测试': testMovement
        };
        
        var testFn = tests[testName];
        if (!testFn) {
            self.log('未知测试: ' + testName, 'error');
            self.log('可用测试: ' + Object.keys(tests).join(', '));
            return false;
        }
        
        self.log('========== 开始测试: ' + testName + ' ==========');
        self.currentTest = testName;
        
        try {
            testFn();
            return true;
        } catch (e) {
            self.log('测试出错: ' + e.message, 'error');
            return false;
        }
    };

    /**
     * 运行所有测试
     */
    self.runAllTests = function() {
        self.log('========== 开始自动化测试 ==========');
        self.testResults = [];
        
        // 测试序列
        var sequence = [
            { name: '菜单测试', delay: 0 },
            { name: '人类游戏测试', delay: 2000 },
            { name: '移动测试', delay: 5000 }
        ];
        
        sequence.forEach(function(item) {
            setTimeout(function() {
                self.runTest(item.name);
            }, item.delay);
        });
        
        // 最后输出结果
        setTimeout(function() {
            self.log('========== 测试完成 ==========');
            self.log('结果: ' + JSON.stringify(self.testResults));
        }, 10000);
    };

    // ========================================
    // 具体测试用例
    // ========================================

    function testMenu() {
        var state = self.getGameState();
        
        if (state.state === CONFIG.GameState.MENU) {
            self.log('✓ 菜单状态正确');
            self.testResults.push({ name: '菜单测试', passed: true });
        } else {
            self.log('✗ 菜单状态错误: ' + state.state, 'error');
            self.testResults.push({ name: '菜单测试', passed: false });
        }
    }

    function testHumanGame() {
        self.startHumanGame();
        
        setTimeout(function() {
            var state = self.getGameState();
            if (state.state === CONFIG.GameState.PLAYING) {
                self.log('✓ 人类游戏启动成功');
                self.testResults.push({ name: '人类游戏测试', passed: true });
            } else {
                self.log('✗ 人类游戏启动失败', 'error');
                self.testResults.push({ name: '人类游戏测试', passed: false });
            }
        }, 1000);
    }

    function testMonsterGame() {
        self.restartGame();
        
        setTimeout(function() {
            self.startMonsterGame();
            
            setTimeout(function() {
                var state = self.getGameState();
                if (state.state === CONFIG.GameState.PLAYING && state.playerFaction === 'monster') {
                    self.log('✓ 怪物游戏启动成功');
                    self.testResults.push({ name: '怪物游戏测试', passed: true });
                } else {
                    self.log('✗ 怪物游戏启动失败', 'error');
                    self.testResults.push({ name: '怪物游戏测试', passed: false });
                }
            }, 1000);
        }, 500);
    }

    function testMovement() {
        var startPos = self.getPlayerInfo();
        
        if (startPos.error) {
            self.log('✗ 无法获取玩家位置', 'error');
            self.testResults.push({ name: '移动测试', passed: false });
            return;
        }
        
        self.log('起始位置: (' + startPos.x + ', ' + startPos.y + ')');
        
        // 向右移动
        self.pressDirection('right', 500);
        
        setTimeout(function() {
            var endPos = self.getPlayerInfo();
            
            if (endPos.x > startPos.x) {
                self.log('✓ 移动测试通过，新位置: (' + endPos.x + ', ' + endPos.y + ')');
                self.testResults.push({ name: '移动测试', passed: true });
            } else {
                self.log('✗ 移动测试失败，位置未改变', 'error');
                self.testResults.push({ name: '移动测试', passed: false });
            }
        }, 600);
    }

    // ========================================
    // 日志系统
    // ========================================

    /**
     * 记录日志
     * @param {string} message - 日志消息
     * @param {string} level - 日志级别 ('info', 'warn', 'error')
     */
    self.log = function(message, level) {
        level = level || 'info';
        var timestamp = new Date().toISOString().substr(11, 8);
        var logEntry = '[' + timestamp + '] [TestMode] ' + message;
        
        self.logHistory.push({
            time: timestamp,
            level: level,
            message: message
        });
        
        // 保持日志历史在合理范围
        if (self.logHistory.length > 100) {
            self.logHistory.shift();
        }
        
        // 输出到控制台
        switch (level) {
            case 'error':
                console.error(logEntry);
                break;
            case 'warn':
                console.warn(logEntry);
                break;
            default:
                console.log(logEntry);
        }
    };

    // ========================================
    // 帮助信息
    // ========================================

    /**
     * 显示帮助信息
     */
    self.help = function() {
        console.log('');
        console.log('========== TestMode 帮助 ==========');
        console.log('');
        console.log('【URL参数启动】');
        console.log('  ?test=auto    - 自动运行所有测试');
        console.log('  ?test=human   - 直接开始人类阵营');
        console.log('  ?test=monster - 直接开始怪物阵营');
        console.log('');
        console.log('【全局API (window.GameTest)】');
        console.log('  GameTest.startHuman()   - 开始人类游戏');
        console.log('  GameTest.startMonster() - 开始怪物游戏');
        console.log('  GameTest.restart()      - 重启游戏');
        console.log('  GameTest.pause()        - 暂停');
        console.log('  GameTest.resume()       - 恢复');
        console.log('');
        console.log('  GameTest.moveLeft()     - 向左移动');
        console.log('  GameTest.moveRight()    - 向右移动');
        console.log('  GameTest.moveUp()       - 向上移动');
        console.log('  GameTest.moveDown()     - 向下移动');
        console.log('  GameTest.stop()         - 停止移动');
        console.log('');
        console.log('  GameTest.getState()     - 获取游戏状态');
        console.log('  GameTest.getPlayer()    - 获取玩家信息');
        console.log('  GameTest.getEntities()  - 获取所有实体');
        console.log('  GameTest.getLogs()      - 获取测试日志');
        console.log('');
        console.log('  GameTest.runTest(name)  - 运行指定测试');
        console.log('  GameTest.runAllTests()  - 运行所有测试');
        console.log('=====================================');
        console.log('');
        
        return '输入 GameTest.xxx() 执行命令';
    };

    // ========================================
    // 模块加载时初始化
    // ========================================
    
    // 等待DOM和其他模块加载完成
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', self.init);
    } else {
        // DOM已加载，延迟初始化确保其他模块就绪
        setTimeout(self.init, 100);
    }

    console.log('[TestMode] 测试模块加载完成');
    return self;
})();
