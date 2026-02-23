/**
 * CookingDash 新手教程模块
 * 基于 GameCoop 运行，添加教程引导层
 * 
 * 阶段1：完整地图 - 烤肉教学（引导式）
 * 阶段2：完整地图 - 切菜教学（引导式）
 * 阶段3：完整地图 - 验证任务（独立完成烤肉）
 * 阶段4：烧焦处理 - 强制烧焦并教导处理流程
 * 阶段5：卡手处理 - 手满情况下丢弃原料
 * 阶段6：道具教学 - 冰冻和辣椒道具使用
 */

var Tutorial = (function() {
    var self = {};

    // ==================== 教程状态 ====================
    self.isActive = false;           // 教程是否激活
    self.currentPhase = 1;           // 当前阶段 (1-6)
    self.currentStep = 0;            // 当前步骤
    self.score = 0;                  // 教程分数
    self.totalPhases = 6;            // 总阶段数
    
    // ==================== 阶段状态 ====================
    self.phaseState = {
        isIntro: true,               // 是否在介绍界面
        isComplete: false,           // 当前阶段是否完成
        showNextButton: false,       // 是否显示下一步按钮
        stepCompleted: false         // 当前步骤是否完成
    };
    
    // ==================== 高亮目标 ====================
    self.highlightTarget = null;     // 当前高亮目标 {type, col, row, ...}
    self.highlightPulse = 0;         // 高亮动画计时器
    
    // ==================== 提示信息 ====================
    self.currentMessage = '';        // 当前提示文案
    
    // ==================== 烧焦检测 ====================
    self.burntDetected = false;      // 是否检测到烧焦
    self.burntHelpShown = false;     // 是否已显示烧焦帮助
    
    // ==================== 阶段4/5/6特殊状态 ====================
    self.phase4Setup = false;        // 阶段4是否已设置烧焦物品
    self.phase5Setup = false;        // 阶段5是否已设置卡手情况
    self.phase6FreezeUsed = false;   // 阶段6冰冻道具是否已使用
    self.phase6ChiliUsed = false;    // 阶段6辣椒道具是否已使用
    self.showEnemyArea = false;      // 是否显示敌方区域
    
    // 阶段5卡手体验标志
    self.phase5TriedBoard = false;   // 是否尝试过点击切菜板
    self.phase5StuckShown = false;   // 是否已显示卡手提示
    
    // 阶段6自动步骤推进标志
    self.phase6Step1Done = false;    // 步骤1（观察敌人）完成
    self.phase6Step2Done = false;    // 步骤2（冰冻介绍）完成
    self.phase6Step4Done = false;    // 步骤4（看效果）完成
    self.phase6Step5Done = false;    // 步骤5（辣椒介绍）完成
    self.phase6Step7Done = false;    // 步骤7（看效果）完成
    
    // ==================== 完成弹窗 ====================
    self.showCompletionPopup = false;
    self.showSummaryPopup = false;   // 是否显示总结弹窗
    self.completionButtons = [];

    // ==================== 初始化 ====================
    
    /**
     * 初始化教程
     */
    self.init = function() {
        console.log('初始化新手教程');
        
        self.isActive = true;
        self.currentPhase = 1;
        self.currentStep = 0;
        self.score = 0;
        
        self.phaseState = {
            isIntro: true,
            isComplete: false,
            showNextButton: false,
            stepCompleted: false
        };
        
        self.highlightTarget = null;
        self.highlightPulse = 0;
        self.currentMessage = '';
        self.burntDetected = false;
        self.burntHelpShown = false;
        self.showCompletionPopup = false;
        
        // 初始化当前阶段
        self.initPhase(1);
    };
    
    /**
     * 初始化指定阶段
     * @param {number} phase 阶段编号 (1-6)
     */
    self.initPhase = function(phase) {
        console.log('初始化教程阶段:', phase);
        
        self.currentPhase = phase;
        self.currentStep = 0;
        self.phaseState = {
            isIntro: true,
            isComplete: false,
            showNextButton: false,
            stepCompleted: false
        };
        self.burntDetected = false;
        self.burntHelpShown = false;
        
        // 重置阶段特殊状态
        self.phase4Setup = false;
        self.phase5Setup = false;
        self.phase6FreezeUsed = false;
        self.phase6ChiliUsed = false;
        self.showEnemyArea = (phase === 6);  // 阶段6显示敌方区域
        
        // 重置阶段5卡手体验标志
        self.phase5TriedBoard = false;
        self.phase5StuckShown = false;
        
        // 重置阶段6自动步骤推进标志
        self.phase6Step1Done = false;
        self.phase6Step2Done = false;
        self.phase6Step4Done = false;
        self.phase6Step5Done = false;
        self.phase6Step7Done = false;
        
        // 使用 GameCoop 初始化教程模式
        var tutorialConfig = {
            patienceMultiplier: CONFIG.Tutorial.customer.patienceMultiplier,
            showEnemy: (phase === 6),  // 阶段6显示并启用敌方AI
            enableEnemyAI: (phase === 6)
        };
        GameCoop.initTutorial(tutorialConfig);
        
        // 设置当前阶段提示
        var messages = CONFIG.Tutorial.messages;
        if (phase === 1) {
            self.currentMessage = messages.phase1.intro;
        } else if (phase === 2) {
            self.currentMessage = messages.phase2.intro;
        } else if (phase === 3) {
            self.currentMessage = messages.phase3.intro;
        } else if (phase === 4) {
            self.currentMessage = messages.phase4.intro;
        } else if (phase === 5) {
            self.currentMessage = messages.phase5.intro;
        } else if (phase === 6) {
            self.currentMessage = messages.phase6.intro;
        }
    };

    // ==================== 更新逻辑 ====================
    
    /**
     * 更新教程
     * @param {number} dt 时间增量
     */
    self.update = function(dt) {
        if (!self.isActive) return;
        
        // 更新高亮动画
        self.highlightPulse += dt * CONFIG.Tutorial.ui.highlightPulseSpeed;
        
        // 如果在介绍界面，不更新游戏逻辑
        if (self.phaseState.isIntro) return;
        
        // GameCoop.update 会在 main.js 中调用
        
        // 检查当前步骤完成情况
        self.checkStepCompletion();
        
        // 检查烧焦情况（阶段3）
        if (self.currentPhase === 3) {
            self.checkBurntItems();
        }
    };
    
    /**
     * 检查烧焦物品（阶段3）
     */
    self.checkBurntItems = function() {
        var team = GameCoop.playerTeam;
        if (!team) return;
        
        for (var i = 0; i < team.stations.length; i++) {
            var station = team.stations[i];
            if (station.type === 'grill' && station.outputItem) {
                var itemConfig = CONFIG.Items[station.outputItem];
                if (itemConfig && itemConfig.type === 'waste' && !self.burntHelpShown) {
                    self.burntDetected = true;
                    self.currentMessage = CONFIG.Tutorial.messages.phase3.hint_burnt;
                    self.burntHelpShown = true;
                    
                    // 高亮烤架
                    self.highlightTarget = {
                        type: 'station',
                        col: station.col,
                        row: station.row
                    };
                }
            }
        }
    };

    // ==================== 步骤控制 ====================
    
    /**
     * 检查当前步骤完成情况
     */
    self.checkStepCompletion = function() {
        if (self.phaseState.stepCompleted) return;
        
        var completed = false;
        
        if (self.currentPhase === 1) {
            completed = self.checkPhase1Step();
        } else if (self.currentPhase === 2) {
            completed = self.checkPhase2Step();
        } else if (self.currentPhase === 3) {
            completed = self.checkPhase3Completion();
        } else if (self.currentPhase === 4) {
            completed = self.checkPhase4Step();
        } else if (self.currentPhase === 5) {
            completed = self.checkPhase5Step();
        } else if (self.currentPhase === 6) {
            completed = self.checkPhase6Step();
        }
        
        if (completed) {
            console.log('[教程] 步骤完成: 阶段' + self.currentPhase + ' 步骤' + self.currentStep);
            self.phaseState.stepCompleted = true;
            self.advanceStep();
        }
    };
    
    /**
     * 获取玩家A
     */
    self.getPlayerA = function() {
        return GameCoop.playerTeam ? GameCoop.playerTeam.playerA : null;
    };
    
    /**
     * 获取设施
     */
    self.getStation = function(stationId) {
        var team = GameCoop.playerTeam;
        if (!team) return null;
        
        for (var i = 0; i < team.stations.length; i++) {
            if (team.stations[i].id === stationId) {
                return team.stations[i];
            }
        }
        return null;
    };
    
    /**
     * 检查玩家是否在设施旁边
     */
    self.isNearStation = function(stationId) {
        var player = self.getPlayerA();
        var station = self.getStation(stationId);
        if (!player || !station) return false;
        
        var dx = Math.abs(player.col - station.col);
        var dy = Math.abs(player.row - station.row);
        
        return (dx <= 1 && dy <= 1);
    };
    
    /**
     * 检查阶段1步骤完成（允许跳过步骤）
     */
    self.checkPhase1Step = function() {
        var player = self.getPlayerA();
        if (!player) return false;
        
        var step = self.currentStep;
        var grill = self.getStation('GrillA');
        var table = GameCoop.playerTeam ? GameCoop.playerTeam.tablesA[0] : null;
        
        // 检查是否有烤架在加工中（检测双槽位）
        var grillProcessing = grill && (grill.state === 'processing' || 
            (grill.slots && grill.slots.some(function(s) { return s.state === 'processing'; })));
        var grillHasCooked = grill && (grill.outputItem === 'CookedMeat' || 
            (grill.slots && grill.slots.some(function(s) { return s.item === 'CookedMeat' && s.state === 'ready'; })));
        
        switch (step) {
            case 1: // 移动到原料台旁（或已拿到生肉则跳过）
                if (player.hasItem('RawMeat') !== -1) return true;  // 已拿到生肉，跳过
                return self.isNearStation('MeatSource') && !player.isMoving;
            case 2: // 拾取生肉（或已放入烤架则跳过）
                if (grillProcessing) return true;  // 已放入烤架，跳过
                return player.hasItem('RawMeat') !== -1;
            case 3: // 移动到烤架旁（或已放入烤架则跳过）
                if (grillProcessing) return true;
                return self.isNearStation('GrillA') && !player.isMoving;
            case 4: // 放入烤架
                return grillProcessing;
            case 5: // 等待烹饪完成
                if (player.hasItem('CookedMeat') !== -1) return true;  // 已取出，跳过
                return grillHasCooked;
            case 6: // 取出烤肉（或已送餐则跳过）
                if (table && (table.state === 'eating' || table.state === 'empty')) return true;
                return player.hasItem('CookedMeat') !== -1;
            case 7: // 送餐完成
                return table && (table.state === 'eating' || table.state === 'empty');
            default:
                return false;
        }
    };
    
    /**
     * 检查阶段2步骤完成（允许跳过步骤）
     */
    self.checkPhase2Step = function() {
        var player = self.getPlayerA();
        if (!player) return false;
        
        var step = self.currentStep;
        var board = self.getStation('ChoppingBoardA');
        var table = GameCoop.playerTeam ? GameCoop.playerTeam.tablesA[0] : null;
        
        // 检查切菜板状态（检测双槽位）
        var boardProcessing = board && (board.state === 'processing' || 
            (board.slots && board.slots.some(function(s) { return s.state === 'processing'; })));
        var boardHasChopped = board && (board.outputItem === 'ChoppedCelery' || 
            (board.slots && board.slots.some(function(s) { return s.item === 'ChoppedCelery' && s.state === 'ready'; })));
        
        switch (step) {
            case 1: // 移动到芹菜原料台旁（或已拿到芹菜则跳过）
                if (player.hasItem('RawCelery') !== -1) return true;
                return self.isNearStation('CelerySource') && !player.isMoving;
            case 2: // 拾取生芹菜（或已放入切菜板则跳过）
                if (boardProcessing) return true;
                return player.hasItem('RawCelery') !== -1;
            case 3: // 移动到切菜板旁（或已放入切菜板则跳过）
                if (boardProcessing) return true;
                return self.isNearStation('ChoppingBoardA') && !player.isMoving;
            case 4: // 放入切菜板
                return boardProcessing;
            case 5: // 等待切菜完成
                if (player.hasItem('ChoppedCelery') !== -1) return true;
                return boardHasChopped;
            case 6: // 取出切菜（或已送餐则跳过）
                if (table && (table.state === 'eating' || table.state === 'empty')) return true;
                return player.hasItem('ChoppedCelery') !== -1;
            case 7: // 送餐完成
                return table && (table.state === 'eating' || table.state === 'empty');
            default:
                return false;
        }
    };
    
    /**
     * 检查阶段3完成（验证任务）
     */
    self.checkPhase3Completion = function() {
        // 检查是否有顾客正在用餐或已完成
        var table = GameCoop.playerTeam.tablesA[0];
        if (table && (table.state === 'eating' || table.state === 'empty')) {
            // 分数增加说明送餐成功
            if (GameCoop.playerTeam.money > 0) {
                return true;
            }
        }
        return false;
    };
    
    /**
     * 检查阶段4步骤完成（烧焦处理）
     * 步骤：1-看到烧焦提示 2-取下烧焦物 3-移动到垃圾桶 4-丢弃 5-重新拿肉 6-烹饪 7-上菜
     */
    self.checkPhase4Step = function() {
        var player = self.getPlayerA();
        if (!player) return false;
        
        var step = self.currentStep;
        var grill = self.getStation('GrillA');
        var trash = self.getStation('Trash');
        var table = GameCoop.playerTeam ? GameCoop.playerTeam.tablesA[0] : null;
        
        // 检查烤架状态
        var grillHasBurnt = grill && grill.slots && grill.slots.some(function(s) {
            return s.item === 'BurntMeat';
        });
        var grillProcessing = grill && grill.slots && grill.slots.some(function(s) {
            return s.state === 'processing';
        });
        var grillHasCooked = grill && grill.slots && grill.slots.some(function(s) {
            return s.item === 'CookedMeat' && s.state === 'ready';
        });
        
        switch (step) {
            case 1: // 看到烧焦提示
                return self.phase4Setup;  // 烧焦设置完成后自动进入下一步
            case 2: // 取下烧焦物
                return player.hasItem('BurntMeat') !== -1;
            case 3: // 移动到垃圾桶
                if (player.hasItem('BurntMeat') === -1) return true;  // 已丢弃，跳过
                return self.isNearStation('Trash') && !player.isMoving;
            case 4: // 丢弃烧焦物
                return player.hasItem('BurntMeat') === -1;
            case 5: // 重新拿生肉
                if (grillProcessing) return true;  // 已放入烤架
                return player.hasItem('RawMeat') !== -1;
            case 6: // 烹饪（等待烤好或已取出）
                if (player.hasItem('CookedMeat') !== -1) return true;
                return grillHasCooked;
            case 7: // 上菜
                return table && (table.state === 'eating' || table.state === 'empty');
            default:
                return false;
        }
    };
    
    /**
     * 检查阶段5步骤完成（卡手处理）
     * 步骤：1-看到提示 2-尝试点击切菜板 3-显示卡手提示 4-前往垃圾桶 5-丢弃 6-前往切菜板 7-取切菜 8-上菜
     * 场景：切菜板上有做好的切菜，玩家手上拿着两个生土豆
     */
    self.checkPhase5Step = function() {
        var player = self.getPlayerA();
        if (!player) return false;
        
        var step = self.currentStep;
        var board = self.getStation('ChoppingBoardA');
        var table = GameCoop.playerTeam ? GameCoop.playerTeam.tablesA[0] : null;
        
        // 计算手上生土豆数量（使用inventory数组）
        var potatoCount = 0;
        if (player.inventory) {
            for (var i = 0; i < player.inventory.length; i++) {
                if (player.inventory[i] === 'PotatoStrips') potatoCount++;
            }
        }
        
        // 检查玩家是否拿到了切菜
        var hasChoppedCelery = player.hasItem('ChoppedCelery') !== -1;
        
        // 检查顾客是否已经在吃饭（说明切菜已经自动飞过去了）
        var customerEating = table && (table.state === 'eating' || table.state === 'empty');
        
        // 检查切菜板上是否还有切菜
        var boardHasChopped = board && board.slots && board.slots.some(function(s) {
            return s.item === 'ChoppedCelery' && s.state === 'ready';
        });
        
        switch (step) {
            case 1: // 看到提示（设置完成后自动进入）
                return self.phase5Setup;
            case 2: // 尝试点击切菜板（等待玩家点击）
                return self.phase5TriedBoard;
            case 3: // 显示卡手提示（自动进入下一步）
                return self.phase5StuckShown;
            case 4: // 前往垃圾桶
                if (potatoCount < 2) return true;  // 已丢弃，跳过
                return self.isNearStation('Trash') && !player.isMoving;
            case 5: // 丢弃一个原料（只要手上土豆少于2个）
                return potatoCount < 2;
            case 6: // 前往切菜板
                if (hasChoppedCelery || customerEating) return true;  // 已取到切菜或已上菜，跳过
                return self.isNearStation('ChoppingBoardA') && !player.isMoving;
            case 7: // 取切菜（玩家有切菜，或者已经自动上菜了）
                return hasChoppedCelery || customerEating || !boardHasChopped;
            case 8: // 上菜
                return customerEating;
            default:
                return false;
        }
    };
    
    /**
     * 检查阶段6步骤完成（道具教学）
     * 步骤：1-观察敌人 2-冰冻介绍 3-使用冰冻 4-看效果 5-辣椒介绍 6-使用辣椒 7-看效果
     * 注意：自动推进由startPhase和onPowerupUsed中的setTimeout控制
     */
    self.checkPhase6Step = function() {
        var step = self.currentStep;
        
        switch (step) {
            case 1: // 观察敌人 - 由setTimeout自动推进
                return self.phase6Step1Done;
            case 2: // 冰冻介绍 - 由setTimeout自动推进
                return self.phase6Step2Done;
            case 3: // 等待使用冰冻
                return self.phase6FreezeUsed;
            case 4: // 看冰冻效果 - 由onPowerupUsed自动推进
                return self.phase6Step4Done;
            case 5: // 辣椒介绍 - 由setTimeout自动推进
                return self.phase6Step5Done;
            case 6: // 等待使用辣椒
                return self.phase6ChiliUsed;
            case 7: // 看辣椒效果 - 由onPowerupUsed自动推进
                return self.phase6Step7Done;
            default:
                return false;
        }
    };
    
    /**
     * 推进到下一步
     */
    self.advanceStep = function() {
        self.phaseState.stepCompleted = false;
        self.currentStep++;
        
        // 获取下一步的提示和高亮
        self.updateStepGuidance();
        
        // 检查阶段是否完成
        if (self.isPhaseComplete()) {
            self.completePhase();
            return;
        }
        
        // 阶段5步骤3：显示卡手提示后自动进入步骤4
        if (self.currentPhase === 5 && self.currentStep === 3) {
            setTimeout(function() {
                if (self.currentPhase === 5 && self.currentStep === 3) {
                    self.phase5StuckShown = true;
                }
            }, 2500);  // 2.5秒后自动进入下一步
        }
        
        // 阶段6：自动推进某些步骤
        if (self.currentPhase === 6) {
            self.schedulePhase6AutoAdvance();
        }
    };
    
    /**
     * 阶段6：安排自动步骤推进
     */
    self.schedulePhase6AutoAdvance = function() {
        var step = self.currentStep;
        
        // 步骤2（冰冻介绍）：2秒后自动进入步骤3
        if (step === 2) {
            setTimeout(function() {
                if (self.currentPhase === 6 && self.currentStep === 2) {
                    self.phase6Step2Done = true;
                }
            }, 2000);
        }
        // 步骤5（辣椒介绍）：2秒后自动进入步骤6
        else if (step === 5) {
            setTimeout(function() {
                if (self.currentPhase === 6 && self.currentStep === 5) {
                    self.phase6Step5Done = true;
                }
            }, 2000);
        }
    };
    
    /**
     * 更新当前步骤的引导
     */
    self.updateStepGuidance = function() {
        var messages = CONFIG.Tutorial.messages;
        
        if (self.currentPhase === 1) {
            self.updatePhase1Guidance();
        } else if (self.currentPhase === 2) {
            self.updatePhase2Guidance();
        } else if (self.currentPhase === 3) {
            // 阶段3无引导，只显示初始提示
            if (!self.burntDetected) {
                self.currentMessage = messages.phase3.hint_idle;
            }
            self.highlightTarget = null;
        } else if (self.currentPhase === 4) {
            self.updatePhase4Guidance();
        } else if (self.currentPhase === 5) {
            self.updatePhase5Guidance();
        } else if (self.currentPhase === 6) {
            self.updatePhase6Guidance();
        }
    };
    
    /**
     * 更新阶段1引导
     */
    self.updatePhase1Guidance = function() {
        var messages = CONFIG.Tutorial.messages.phase1;
        var step = self.currentStep;
        
        var meatSource = self.getStation('MeatSource');
        var grillA = self.getStation('GrillA');
        
        switch (step) {
            case 1:
                self.currentMessage = messages.step1_move;
                if (meatSource) {
                    self.highlightTarget = { type: 'station', col: meatSource.col, row: meatSource.row };
                }
                break;
            case 2:
                self.currentMessage = messages.step2_pickup;
                if (meatSource) {
                    self.highlightTarget = { type: 'station', col: meatSource.col, row: meatSource.row };
                }
                break;
            case 3:
                self.currentMessage = messages.step3_move_grill;
                if (grillA) {
                    self.highlightTarget = { type: 'station', col: grillA.col, row: grillA.row };
                }
                break;
            case 4:
                self.currentMessage = messages.step4_place;
                if (grillA) {
                    self.highlightTarget = { type: 'station', col: grillA.col, row: grillA.row };
                }
                break;
            case 5:
                self.currentMessage = messages.step5_wait;
                if (grillA) {
                    self.highlightTarget = { type: 'station', col: grillA.col, row: grillA.row };
                }
                break;
            case 6:
                self.currentMessage = messages.step6_pickup_cooked;
                if (grillA) {
                    self.highlightTarget = { type: 'station', col: grillA.col, row: grillA.row };
                }
                break;
            case 7:
                self.currentMessage = messages.step7_serve;
                self.highlightTarget = { type: 'inventory', index: 0 };
                break;
        }
    };
    
    /**
     * 更新阶段2引导
     */
    self.updatePhase2Guidance = function() {
        var messages = CONFIG.Tutorial.messages.phase2;
        var step = self.currentStep;
        
        var celerySource = self.getStation('CelerySource');
        var choppingBoard = self.getStation('ChoppingBoardA');
        
        switch (step) {
            case 1:
                self.currentMessage = messages.step1_move;
                if (celerySource) {
                    self.highlightTarget = { type: 'station', col: celerySource.col, row: celerySource.row };
                }
                break;
            case 2:
                self.currentMessage = messages.step2_pickup;
                if (celerySource) {
                    self.highlightTarget = { type: 'station', col: celerySource.col, row: celerySource.row };
                }
                break;
            case 3:
                self.currentMessage = messages.step3_move_board;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 4:
                self.currentMessage = messages.step4_place;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 5:
                self.currentMessage = messages.step5_wait;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 6:
                self.currentMessage = messages.step6_pickup_chopped;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 7:
                self.currentMessage = messages.step7_serve;
                self.highlightTarget = { type: 'inventory', index: 0 };
                break;
        }
    };
    
    /**
     * 更新阶段4引导（烧焦处理）
     */
    self.updatePhase4Guidance = function() {
        var messages = CONFIG.Tutorial.messages.phase4;
        var step = self.currentStep;
        
        var grill = self.getStation('GrillA');
        var trash = self.getStation('Trash');
        var meatSource = self.getStation('MeatSource');
        
        switch (step) {
            case 1:
                self.currentMessage = messages.step1_notice;
                if (grill) {
                    self.highlightTarget = { type: 'station', col: grill.col, row: grill.row };
                }
                break;
            case 2:
                self.currentMessage = messages.step2_pickup_burnt;
                if (grill) {
                    self.highlightTarget = { type: 'station', col: grill.col, row: grill.row };
                }
                break;
            case 3:
                self.currentMessage = messages.step3_move_trash;
                if (trash) {
                    self.highlightTarget = { type: 'station', col: trash.col, row: trash.row };
                }
                break;
            case 4:
                self.currentMessage = messages.step4_trash;
                if (trash) {
                    self.highlightTarget = { type: 'station', col: trash.col, row: trash.row };
                }
                break;
            case 5:
                self.currentMessage = messages.step5_restart;
                if (meatSource) {
                    self.highlightTarget = { type: 'station', col: meatSource.col, row: meatSource.row };
                }
                break;
            case 6:
                self.currentMessage = messages.step6_cook;
                if (grill) {
                    self.highlightTarget = { type: 'station', col: grill.col, row: grill.row };
                }
                break;
            case 7:
                self.currentMessage = messages.step7_serve;
                self.highlightTarget = { type: 'inventory', index: 0 };
                break;
        }
    };
    
    /**
     * 更新阶段5引导（卡手处理）
     * 场景：切菜板上有做好的切菜，玩家手上拿着两个生土豆
     * 步骤：1-提示 2-尝试点击切菜板 3-卡手提示 4-前往垃圾桶 5-丢弃 6-前往切菜板 7-取切菜 8-上菜
     */
    self.updatePhase5Guidance = function() {
        var messages = CONFIG.Tutorial.messages.phase5;
        var step = self.currentStep;
        
        var trash = self.getStation('Trash');
        var choppingBoard = self.getStation('ChoppingBoardA');
        
        switch (step) {
            case 1:
                self.currentMessage = messages.step1_notice;
                // 高亮切菜板，提示那里有需要的菜
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 2:
                self.currentMessage = messages.step2_try_board;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 3:
                self.currentMessage = messages.step3_stuck;
                self.highlightTarget = null;  // 不高亮，让玩家看到提示
                break;
            case 4:
                self.currentMessage = messages.step4_move_trash;
                if (trash) {
                    self.highlightTarget = { type: 'station', col: trash.col, row: trash.row };
                }
                break;
            case 5:
                self.currentMessage = messages.step5_trash;
                if (trash) {
                    self.highlightTarget = { type: 'station', col: trash.col, row: trash.row };
                }
                break;
            case 6:
                self.currentMessage = messages.step6_move_board;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 7:
                self.currentMessage = messages.step7_pickup;
                if (choppingBoard) {
                    self.highlightTarget = { type: 'station', col: choppingBoard.col, row: choppingBoard.row };
                }
                break;
            case 8:
                self.currentMessage = messages.step8_serve;
                self.highlightTarget = { type: 'inventory', index: 0 };
                break;
        }
    };
    
    /**
     * 更新阶段6引导（道具教学）
     */
    self.updatePhase6Guidance = function() {
        var messages = CONFIG.Tutorial.messages.phase6;
        var step = self.currentStep;
        
        switch (step) {
            case 1:
                self.currentMessage = messages.step1_enemy;
                self.highlightTarget = null;
                break;
            case 2:
                self.currentMessage = messages.step2_freeze_intro;
                self.highlightTarget = { type: 'powerup', powerupType: 'freeze' };
                break;
            case 3:
                self.currentMessage = messages.step3_freeze_use;
                self.highlightTarget = { type: 'powerup', powerupType: 'freeze' };
                break;
            case 4:
                self.currentMessage = messages.step4_freeze_effect;
                self.highlightTarget = null;
                break;
            case 5:
                self.currentMessage = messages.step5_chili_intro;
                self.highlightTarget = { type: 'powerup', powerupType: 'chili' };
                break;
            case 6:
                self.currentMessage = messages.step6_chili_use;
                self.highlightTarget = { type: 'powerup', powerupType: 'chili' };
                break;
            case 7:
                self.currentMessage = messages.step7_chili_effect;
                self.highlightTarget = null;
                break;
        }
    };
    
    /**
     * 检查阶段是否完成
     */
    self.isPhaseComplete = function() {
        if (self.currentPhase === 1 && self.currentStep > 7) return true;
        if (self.currentPhase === 2 && self.currentStep > 7) return true;
        if (self.currentPhase === 3 && self.checkPhase3Completion()) return true;
        if (self.currentPhase === 4 && self.currentStep > 7) return true;
        if (self.currentPhase === 5 && self.currentStep > 8) return true;  // 阶段5有8个步骤
        if (self.currentPhase === 6 && self.currentStep > 7) return true;
        return false;
    };
    
    /**
     * 完成当前阶段
     */
    self.completePhase = function() {
        var messages = CONFIG.Tutorial.messages;
        var bonus = CONFIG.Tutorial.completionBonus;
        
        self.phaseState.isComplete = true;
        
        if (self.currentPhase === 1) {
            self.score += bonus.phase1;
            self.currentMessage = messages.phase1.complete;
            self.phaseState.showNextButton = true;
        } else if (self.currentPhase === 2) {
            self.score += bonus.phase2;
            self.currentMessage = messages.phase2.complete;
            // 自动进入阶段3
            setTimeout(function() {
                self.initPhase(3);
                self.startPhase();
            }, 2000);
        } else if (self.currentPhase === 3) {
            self.score += bonus.phase3;
            self.currentMessage = messages.phase3.complete;
            self.phaseState.showNextButton = true;
        } else if (self.currentPhase === 4) {
            self.score += bonus.phase4;
            self.currentMessage = messages.phase4.complete;
            self.phaseState.showNextButton = true;
        } else if (self.currentPhase === 5) {
            self.score += bonus.phase5;
            self.currentMessage = messages.phase5.complete;
            self.phaseState.showNextButton = true;
        } else if (self.currentPhase === 6) {
            self.score += bonus.phase6;
            self.currentMessage = messages.phase6.complete;
            // 显示总结弹窗
            self.showSummaryPopup = true;
            self.updateSummaryButtons();
        }
        
        self.highlightTarget = null;
    };
    
    /**
     * 更新总结弹窗按钮
     */
    self.updateSummaryButtons = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var centerX = screenWidth / 2;
        var centerY = screenHeight / 2;
        
        var btnWidth = 200;
        var btnHeight = 50;
        var spacing = 15;
        
        self.completionButtons = [
            {
                id: 'start',
                label: '🎮 开始游戏',
                x: centerX - btnWidth / 2,
                y: centerY + 80,
                width: btnWidth,
                height: btnHeight
            },
            {
                id: 'retry',
                label: '🔄 重玩教程',
                x: centerX - btnWidth / 2,
                y: centerY + 80 + btnHeight + spacing,
                width: btnWidth,
                height: btnHeight
            },
            {
                id: 'menu',
                label: '🏠 返回菜单',
                x: centerX - btnWidth / 2,
                y: centerY + 80 + (btnHeight + spacing) * 2,
                width: btnWidth,
                height: btnHeight
            }
        ];
    };
    
    /**
     * 更新完成弹窗按钮
     */
    self.updateCompletionButtons = function() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var centerX = screenWidth / 2;
        var centerY = screenHeight / 2;
        
        var btnWidth = 200;
        var btnHeight = 50;
        var spacing = 15;
        
        self.completionButtons = [
            {
                id: 'retry',
                label: '🔄 再来一次',
                x: centerX - btnWidth / 2,
                y: centerY + 20,
                width: btnWidth,
                height: btnHeight
            },
            {
                id: 'start',
                label: '🎮 开始正式游戏',
                x: centerX - btnWidth / 2,
                y: centerY + 20 + btnHeight + spacing,
                width: btnWidth,
                height: btnHeight
            },
            {
                id: 'menu',
                label: '🏠 返回菜单',
                x: centerX - btnWidth / 2,
                y: centerY + 20 + (btnHeight + spacing) * 2,
                width: btnWidth,
                height: btnHeight
            }
        ];
    };

    // ==================== 输入处理 ====================
    
    /**
     * 处理点击事件
     */
    self.handleTap = function(tapInfo) {
        if (!self.isActive) return null;
        
        var x = tapInfo.x;
        var y = tapInfo.y;
        
        // 总结弹窗点击
        if (self.showSummaryPopup) {
            return self.handleSummaryClick(x, y);
        }
        
        // 完成弹窗点击
        if (self.showCompletionPopup) {
            return self.handleCompletionClick(x, y);
        }
        
        // 介绍界面点击 - 开始教程
        if (self.phaseState.isIntro) {
            self.startPhase();
            return null;
        }
        
        // 下一步按钮点击
        if (self.phaseState.showNextButton) {
            if (self.isNextButtonClicked(x, y)) {
                self.goToNextPhase();
                return null;
            }
        }
        
        // 阶段5步骤2：检测玩家尝试点击切菜板
        if (self.currentPhase === 5 && self.currentStep === 2) {
            self.checkPhase5BoardClick(tapInfo);
        }
        
        // 阶段6：检查道具按钮点击
        if (self.currentPhase === 6) {
            var powerupResult = self.checkPowerupClick(x, y);
            if (powerupResult) {
                return null;
            }
        }
        
        // 将点击事件传递给 GameCoop
        GameCoop.handleTap(tapInfo);
        
        return null;
    };
    
    /**
     * 阶段5步骤2：检测玩家点击切菜板
     * 当玩家点击切菜板附近时，记录尝试并显示卡手提示
     */
    self.checkPhase5BoardClick = function(tapInfo) {
        var choppingBoard = self.getStation('ChoppingBoardA');
        if (!choppingBoard) return;
        
        // 获取切菜板的屏幕位置
        var halfHeight = CONFIG.Screen.height * CONFIG.Screen.splitRatio;
        var boardScreenPos = Isometric.gridToScreen(choppingBoard.col, choppingBoard.row);
        var boardY = boardScreenPos.y + halfHeight;
        
        // 检查点击是否在切菜板附近（扩大范围便于检测）
        var clickRadius = 80;
        var dx = tapInfo.x - boardScreenPos.x;
        var dy = tapInfo.y - boardY;
        var dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < clickRadius) {
            console.log('[教程] 阶段5：玩家尝试点击切菜板');
            self.phase5TriedBoard = true;
            
            // 播放振动反馈（如果支持）
            if (navigator.vibrate) {
                navigator.vibrate([100, 50, 100]);  // 短-停-短的振动模式
            }
            
            // 2秒后自动显示卡手提示并进入下一步
            setTimeout(function() {
                if (self.currentPhase === 5 && self.currentStep === 3 && !self.phase5StuckShown) {
                    self.phase5StuckShown = true;
                }
            }, 2000);
        }
    };
    
    /**
     * 检查道具按钮点击（阶段6）
     * 按钮位置与真实游戏一致（rendererCoopIso.js中的checkPowerupClick）
     */
    self.checkPowerupClick = function(x, y) {
        var screenWidth = CONFIG.Screen.width;
        
        // 位置与真实游戏一致
        var buttonSize = 50;
        var centerY = 605;
        var halfSize = buttonSize / 2;
        
        var powerupX = screenWidth * 0.92;  // 道具按钮X位置（右侧）
        var freezeY = centerY - 50;  // 冰冻按钮Y（上方）
        var chiliY = centerY;  // 辣椒按钮Y（下方）
        
        // 冰冻按钮（右侧上方）
        if (x >= powerupX - halfSize && x <= powerupX + halfSize &&
            y >= freezeY - halfSize && y <= freezeY + halfSize) {
            if (self.currentStep === 3 && !self.phase6FreezeUsed) {
                GameCoop.usePowerup('freeze', 'player');
                self.onPowerupUsed('freeze');
                return true;
            }
        }
        
        // 辣椒按钮（右侧下方）
        if (x >= powerupX - halfSize && x <= powerupX + halfSize &&
            y >= chiliY - halfSize && y <= chiliY + halfSize) {
            if (self.currentStep === 6 && !self.phase6ChiliUsed) {
                GameCoop.usePowerup('chili', 'player');
                self.onPowerupUsed('chili');
                return true;
            }
        }
        
        return false;
    };
    
    /**
     * 处理总结弹窗点击
     */
    self.handleSummaryClick = function(x, y) {
        for (var i = 0; i < self.completionButtons.length; i++) {
            var btn = self.completionButtons[i];
            if (x >= btn.x && x <= btn.x + btn.width &&
                y >= btn.y && y <= btn.y + btn.height) {
                
                if (btn.id === 'retry') {
                    self.showSummaryPopup = false;
                    self.init();
                    return null;
                } else if (btn.id === 'start') {
                    self.isActive = false;
                    self.showSummaryPopup = false;
                    GameCoop.endTutorial();
                    return 'startGame';
                } else if (btn.id === 'menu') {
                    self.isActive = false;
                    self.showSummaryPopup = false;
                    GameCoop.endTutorial();
                    return 'returnMenu';
                }
            }
        }
        return null;
    };
    
    /**
     * 开始当前阶段
     */
    self.startPhase = function() {
        self.phaseState.isIntro = false;
        self.currentStep = 1;
        self.updateStepGuidance();
        
        var phase = self.currentPhase;
        
        // 阶段1-3：生成相应顾客
        if (phase === 1 || phase === 2 || phase === 3) {
            var targetItem;
            if (phase === 1 || phase === 3) {
                targetItem = 'CookedMeat';
            } else if (phase === 2) {
                targetItem = 'ChoppedCelery';
            }
            
            setTimeout(function() {
                GameCoop.tutorialSpawnCustomer(0, targetItem);
            }, CONFIG.Tutorial.customer.initialDelay * 1000);
        }
        
        // 阶段4：烧焦处理 - 在烤架上放一个烧焦的肉
        if (phase === 4) {
            setTimeout(function() {
                // 生成需要烤肉的顾客
                GameCoop.tutorialSpawnCustomer(0, 'CookedMeat');
                // 在烤架上强制放一个烧焦的肉
                self.setupPhase4BurntMeat();
            }, CONFIG.Tutorial.customer.initialDelay * 1000);
        }
        
        // 阶段5：卡手处理 - 玩家手上放两个生肉
        if (phase === 5) {
            setTimeout(function() {
                // 生成需要切菜的顾客
                GameCoop.tutorialSpawnCustomer(0, 'ChoppedCelery');
                // 在玩家手上放两个生肉
                self.setupPhase5FullHands();
            }, CONFIG.Tutorial.customer.initialDelay * 1000);
        }
        
        // 阶段6：道具教学 - 启用敌方AI并显示敌方区域
        if (phase === 6) {
            self.showEnemyArea = true;
            // 敌方AI会自动运作，不需要特殊设置
            // 启动自动步骤推进链
            setTimeout(function() {
                if (self.currentPhase === 6 && self.currentStep === 1) {
                    self.phase6Step1Done = true;  // 触发步骤1完成检测
                }
            }, 2000);
        }
    };
    
    /**
     * 阶段4：设置烧焦的肉
     */
    self.setupPhase4BurntMeat = function() {
        var grill = self.getStation('GrillA');
        if (grill && grill.slots) {
            // 找到一个空槽位，放入烧焦的肉
            for (var i = 0; i < grill.slots.length; i++) {
                if (!grill.slots[i].item) {
                    grill.slots[i].item = 'BurntMeat';
                    grill.slots[i].state = 'ready';
                    break;
                }
            }
        }
        self.phase4Setup = true;
        console.log('[教程] 阶段4：烧焦肉已放置');
    };
    
    /**
     * 阶段5：设置手满情况
     * 场景：切菜板上有做好的切菜，顾客需要切菜，但玩家手上拿着两个生土豆
     */
    self.setupPhase5FullHands = function() {
        var player = self.getPlayerA();
        if (player) {
            // 玩家手上放入两个生土豆（使用inventory数组）
            player.inventory[0] = 'PotatoStrips';
            player.inventory[1] = 'PotatoStrips';
            console.log('[教程] 玩家inventory设置为:', player.inventory);
        }
        
        // 在切菜板上放一份做好的切菜
        var choppingBoard = self.getStation('ChoppingBoardA');
        if (choppingBoard && choppingBoard.slots) {
            for (var i = 0; i < choppingBoard.slots.length; i++) {
                if (!choppingBoard.slots[i].item) {
                    choppingBoard.slots[i].item = 'ChoppedCelery';
                    choppingBoard.slots[i].state = 'ready';
                    console.log('[教程] 切菜板槽位', i, '设置为ChoppedCelery');
                    break;
                }
            }
        }
        
        self.phase5Setup = true;
        console.log('[教程] 阶段5：手满情况已设置（手持生土豆，切菜板有切菜）');
    };
    
    /**
     * 道具使用回调（由Tutorial调用）
     */
    self.onPowerupUsed = function(powerupType) {
        if (self.currentPhase !== 6) return;
        
        if (powerupType === 'freeze') {
            self.phase6FreezeUsed = true;
            console.log('[教程] 冰冻道具已使用');
            // 步骤3完成后，等待2.5秒看效果，然后设置步骤4完成
            setTimeout(function() {
                if (self.currentPhase === 6 && self.currentStep === 4) {
                    self.phase6Step4Done = true;  // 触发步骤4完成检测
                }
            }, 2500);
        } else if (powerupType === 'chili') {
            self.phase6ChiliUsed = true;
            console.log('[教程] 辣椒道具已使用');
            // 步骤6完成后，等待2.5秒看效果，然后设置步骤7完成
            setTimeout(function() {
                if (self.currentPhase === 6 && self.currentStep === 7) {
                    self.phase6Step7Done = true;  // 触发步骤7完成检测
                }
            }, 2500);
        }
    };
    
    /**
     * 进入下一阶段
     */
    self.goToNextPhase = function() {
        var nextPhase = self.currentPhase + 1;
        if (nextPhase <= self.totalPhases) {
            self.initPhase(nextPhase);
        }
    };
    
    /**
     * 处理完成弹窗点击
     */
    self.handleCompletionClick = function(x, y) {
        for (var i = 0; i < self.completionButtons.length; i++) {
            var btn = self.completionButtons[i];
            if (x >= btn.x && x <= btn.x + btn.width &&
                y >= btn.y && y <= btn.y + btn.height) {
                
                if (btn.id === 'retry') {
                    self.init();
                    return null;
                } else if (btn.id === 'start') {
                    self.isActive = false;
                    GameCoop.endTutorial();
                    return 'startGame';
                } else if (btn.id === 'menu') {
                    self.isActive = false;
                    GameCoop.endTutorial();
                    return 'returnMenu';
                }
            }
        }
        return null;
    };
    
    /**
     * 检查下一步按钮是否被点击
     */
    self.isNextButtonClicked = function(x, y) {
        var btnWidth = 200;
        var btnHeight = 55;
        var btnX = CONFIG.Screen.width / 2 - btnWidth / 2;
        var btnY = CONFIG.Screen.height - 100;  // 下半屏底部
        
        return x >= btnX && x <= btnX + btnWidth &&
               y >= btnY && y <= btnY + btnHeight;
    };

    // ==================== 公开接口 ====================
    
    /**
     * 结束教程
     */
    self.end = function() {
        self.isActive = false;
        GameCoop.endTutorial();
    };
    
    /**
     * 获取当前状态（供渲染器使用）
     */
    self.getState = function() {
        return {
            isActive: self.isActive,
            currentPhase: self.currentPhase,
            totalPhases: self.totalPhases,
            currentStep: self.currentStep,
            score: self.score,
            phaseState: self.phaseState,
            highlightTarget: self.highlightTarget,
            highlightPulse: self.highlightPulse,
            currentMessage: self.currentMessage,
            showCompletionPopup: self.showCompletionPopup,
            showSummaryPopup: self.showSummaryPopup,
            showEnemyArea: self.showEnemyArea,
            phase6FreezeUsed: self.phase6FreezeUsed,
            phase6ChiliUsed: self.phase6ChiliUsed,
            phase6Step: self.currentPhase === 6 ? self.currentStep : 0,
            completionButtons: self.completionButtons
        };
    };

    return self;
})();
