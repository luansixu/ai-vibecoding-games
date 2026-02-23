/**
 * 游戏主控制器
 * 支持3D堆叠、重力系统和多关卡
 */
const Game = (function() {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    let lastTime = 0;
    let isGameOver = false;
    let isVictory = false;
    let bullets = [];
    let initialBlocks = 0;
    
    // ==================== 分数飘字系统 ====================
    let scorePopups = [];  // 分数飘字数组
    
    // ==================== 连击系统（跟随动物） ====================
    let playerCombos = {};        // 每个玩家的连击数据 { playerId: { count, lastHitTime, displayTime, animalId, bounceTime } }
    const COMBO_TIMEOUT = 1500;   // 连击超时（毫秒）
    const COMBO_DISPLAY_DURATION = 2000;  // 连击文字显示时长（增加到2秒）
    
    // ==================== 动物分数追踪器（累加显示） ====================
    let animalScoreTrackers = {}; // { animalId: { score, x, y, bounceTime, alpha, displayTime } }
    const SCORE_TRACKER_DURATION = 1500;  // 分数显示持续时间（毫秒）
    let animalIdCounter = 0;      // 动物唯一ID计数器
    
    /**
     * 初始化玩家连击数据和分数追踪器
     */
    function initPlayerCombos() {
        playerCombos = {};
        animalScoreTrackers = {};  // 清空动物分数追踪器
        animalIdCounter = 0;       // 重置动物ID计数器
        
        const players = Player.getPlayers();
        players.forEach(function(player) {
            playerCombos[player.id] = {
                count: 0,
                lastHitTime: 0,
                displayTime: 0,
                animalId: null,
                bounceTime: 0
            };
        });
    }
    
    // ==================== 子弹特效系统 ====================
    let bulletTrails = [];        // 子弹拖尾粒子
    let shootParticles = [];      // 射击爆炸粒子
    
    let feeders = [[], [], []];
    let waitingSlots = [null, null, null, null, null];
    let trackPigs = [];
    
    let SLOT_POSITIONS = [];
    let FEEDER_X = [];
    const TRACK_POINTS = {};
    
    // 小猪队列
    let pigQueue = [];
    let currentFeederCol = 0;
    
    // 动画计时器
    let animationTime = 0;
    let slotPulsePhase = 0;
    
    // 关卡系统
    let currentLevelIndex = 0;
    let showingVictoryDialog = false;
    let victoryDialogButtons = [];
    
    // 关卡选择页面
    let showingLevelSelect = false;
    let levelSelectButtons = [];
    let levelSelectPreviousState = ''; // 记录从哪里进入关卡选择
    
    // 设置页面
    let showingSettings = false;
    let settingsButtons = [];
    const SETTINGS_BUTTON = { x: 660, y: 25, size: 36 }; // 齿轮按钮位置
    
    // 加速模式按钮（在设置按钮左边）
    const SPEED_TOGGLE_BUTTON = { x: 600, y: 25, width: 50, height: 24 }; // 加速开关按钮
    let speedModeEnabled = false;  // 玩家是否开启了加速模式（按钮状态）
    
    // 加速必胜模式（游戏内自动触发）
    let isSpeedUpMode = false;
    let speedUpMultiplier = 2.0;
    
    // 计时模式开关（多人模式测试用）
    // true: 正常计时，时间结束触发结算
    // false: 不计时，只有消除区方块全部清除才触发结算
    let timerModeEnabled = false;  // 默认关闭计时模式
    const TIMER_MODE_BUTTON = { x: 560, y: 52, width: 80, height: 24 }; // 计时模式按钮
    
    // ==================== AI配置系统 ====================
    const AI_CONFIG_BUTTON = { x: 440, y: 52, width: 110, height: 24 }; // AI配置按钮
    let showingAIConfigPanel = false;  // 是否显示AI配置面板
    
    // AI当前配置状态（默认：新手难度、保守模式、不可见手牌）
    let aiSettings = {
        difficulty: 'beginner',      // 'beginner' | 'standard' | 'challenge'
        behaviorMode: 'conservative',  // 'aggressive' | 'conservative'
        fairness: 'cannotSeePlayerHand'  // 'canSeePlayerHand' | 'cannotSeePlayerHand'
    };
    
    // AI配置面板区域
    const AI_CONFIG_PANEL = {
        x: 200,
        y: 100,
        width: 320,
        height: 280
    };
    
    // ==================== 开场倒计时系统 ====================
    let isCountingDown = false;      // 是否正在倒计时
    let countdownValue = 5;          // 当前倒计时数字
    let countdownStartTime = 0;      // 倒计时开始时间
    const COUNTDOWN_DURATION = 5;    // 倒计时总秒数
    let countdownAnimPhase = 0;      // 倒计时动画相位
    let aiStarted = false;           // AI是否已启动
    
    // ==================== 游戏开始前配置界面 ====================
    let showingPreGameConfig = false;  // 是否显示开始前配置界面
    
    // ==================== AI行为系统 ====================
    // AI玩家状态（玩家2和玩家3）
    let aiPlayers = {
        2: { lastDecisionTime: 0, nextDecisionDelay: 2000 },
        3: { lastDecisionTime: 0, nextDecisionDelay: 2500 }
    };
    
    // ==================== 道具系统 ====================
    // 道具UI区域（在手牌区域左侧）
    const ITEM_AREA = { x: 20, y: 980, width: 60, height: 140 };
    
    // 拖拽状态
    let isDraggingItem = false;
    let draggedItem = null;        // 当前拖拽的道具类型 'freezeGate' | 'colorGate'
    let draggedItemColor = null;   // 变色门的颜色
    let dragPosition = { x: 0, y: 0 };
    
    // 场上的门列表
    let activeGates = [];
    
    // 道具按钮区域
    let itemButtons = [];

    function init() {
        canvas.width = CONFIG.Screen.width;
        canvas.height = CONFIG.Screen.height;
        
        Input.init(canvas);
        
        // 初始化音效系统（在第一次用户交互时自动激活）
        if (typeof Sound !== 'undefined') {
            // 监听首次用户交互来激活音频
            var initSound = function() {
                Sound.init();
                canvas.removeEventListener('click', initSound);
                canvas.removeEventListener('touchstart', initSound);
            };
            canvas.addEventListener('click', initSound, { once: true });
            canvas.addEventListener('touchstart', initSound, { once: true });
        }
        
        // 初始化位置数组
        initPositions();
        
        // 开始第一关（多人模式启用时跳转到多人关卡）
        if (CONFIG.MultiPlayer.enabled) {
            // 查找第一个多人关卡
            const multiLevelIndex = CONFIG.Levels.findIndex(l => l.multiPlayer);
            startLevel(multiLevelIndex >= 0 ? multiLevelIndex : 0);
        } else {
            startLevel(0);
        }
        
        requestAnimationFrame(loop);
    }
    
    // 初始化位置
    function initPositions() {
        SLOT_POSITIONS.length = 0;
        FEEDER_X.length = 0;
        
        const cx = CONFIG.Screen.width / 2;
        for (let i = 0; i < 5; i++) {
            SLOT_POSITIONS.push({
                x: cx + (i - 2) * 70,
                y: CONFIG.Layout.waitingSlotY
            });
        }
        for (let i = 0; i < 3; i++) {
            FEEDER_X.push(cx + (i - 1) * CONFIG.Layout.feederGap);
        }
    }
    
    // 开始指定关卡
    function startLevel(levelIndex) {
        currentLevelIndex = levelIndex;
        const levelConfig = CONFIG.Levels[levelIndex];
        
        // 重置游戏状态
        isGameOver = false;
        isVictory = false;
        showingVictoryDialog = false;
        victoryDialogButtons = [];
        bullets = [];
        pigQueue = [];
        currentFeederCol = 0;
        
        // 重置加速模式
        isSpeedUpMode = false;
        
        // 重置面板状态
        showingDeckPanel = false;
        showingDiscardPanel = false;
        
        // 重置上阵CD
        resetAllCooldowns();
        
        // 重置小猪
        feeders = [[], [], []];
        waitingSlots = [null, null, null, null, null];
        trackPigs.length = 0;
        
        // 初始化网格
        console.log('开始初始化关卡:', levelConfig.name, ', trackType:', levelConfig.trackType);
        Grid.initLevel(levelConfig);
        initialBlocks = Grid.getTotalBlocks();
        console.log('Grid初始化完成，总方块数:', initialBlocks);
        
        // 重新计算轨道点
        calculateTrackPoints();
        console.log('轨道点计算完成');
        
        // 多人模式初始化
        if (CONFIG.MultiPlayer.enabled && levelConfig.multiPlayer) {
            initMultiPlayerMode();
        } else {
            // 单人模式
            generatePigQueue();
            console.log('小猪队列生成完成，队列长度:', pigQueue.length);
            
            fillFeeders();
            console.log('传送带填充完成');
        }
    }
    
    // 多人模式初始化
    function initMultiPlayerMode() {
        console.log('初始化多人模式');
        
        // 初始化玩家系统
        Player.init();
        
        // 初始化玩家连击数据
        initPlayerCombos();
        
        // 只生成牌库，不生成手牌（手牌将在游戏开始1秒后自动抽取）
        const deckEnabled = CONFIG.MultiPlayer.deck && CONFIG.MultiPlayer.deck.enabled;
        if (deckEnabled) {
            generateDeckForAllPlayers();
            console.log('牌库生成完成，手牌将在游戏开始后1秒抽取');
        } else {
            // 如果未启用牌库，使用原来的逻辑
            generateHandsForAllPlayers();
        }
        
        // 重置自动抽牌状态
        autoDrawTimer = 0;
        hasAutoDrawn = false;
        
        // 显示开始前配置界面
        showingPreGameConfig = true;
        
        console.log('多人模式初始化完成，等待玩家配置后开始');
    }
    
    /**
     * 启动开场倒计时
     */
    function startCountdown() {
        isCountingDown = true;
        countdownValue = COUNTDOWN_DURATION;
        countdownStartTime = Date.now();
        countdownAnimPhase = 0;
        aiStarted = false;
        
        // 暂停游戏计时器（倒计时期间不计时）
        Player.pauseTimer();
        
        console.log('开场倒计时开始: ' + COUNTDOWN_DURATION + '秒');
    }
    
    // ==================== 游戏开始前配置界面 ====================
    
    /**
     * 绘制游戏开始前配置界面
     */
    function drawPreGameConfig(ctx) {
        if (!showingPreGameConfig) return;
        
        const ui = CONFIG.UI;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 面板背景
        const panelWidth = 400;
        const panelHeight = 450;
        const panelX = centerX - panelWidth / 2;
        const panelY = centerY - panelHeight / 2;
        
        // 渐变背景
        const bgGradient = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelHeight);
        bgGradient.addColorStop(0, 'rgba(20, 30, 60, 0.95)');
        bgGradient.addColorStop(0.5, 'rgba(30, 50, 90, 0.95)');
        bgGradient.addColorStop(1, 'rgba(20, 30, 60, 0.95)');
        ctx.fillStyle = bgGradient;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 20, bgGradient, false);
        
        // 发光边框
        ctx.shadowColor = '#00d9ff';
        ctx.shadowBlur = 25;
        ctx.strokeStyle = '#00d9ff';
        ctx.lineWidth = 3;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 20, null, '#00d9ff');
        ctx.shadowBlur = 0;
        
        // 标题
        ctx.fillStyle = '#00d9ff';
        ctx.font = 'bold 28px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎮 游戏配置', centerX, panelY + 45);
        
        // 装饰线
        ctx.strokeStyle = 'rgba(0, 217, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(panelX + 40, panelY + 75);
        ctx.lineTo(panelX + panelWidth - 40, panelY + 75);
        ctx.stroke();
        
        let currentY = panelY + 100;
        const sectionHeight = 85;
        
        // === AI难度设置 ===
        drawPreGameSection(ctx, panelX, currentY, panelWidth, '🤖 AI难度', [
            { key: 'beginner', label: '新手', selected: aiSettings.difficulty === 'beginner' },
            { key: 'standard', label: '标准', selected: aiSettings.difficulty === 'standard' },
            { key: 'challenge', label: '挑战', selected: aiSettings.difficulty === 'challenge' }
        ], 'difficulty');
        
        currentY += sectionHeight;
        
        // === AI行为模式 ===
        drawPreGameSection(ctx, panelX, currentY, panelWidth, '⚔️ AI行为模式', [
            { key: 'aggressive', label: '激进', selected: aiSettings.behaviorMode === 'aggressive' },
            { key: 'conservative', label: '保守', selected: aiSettings.behaviorMode === 'conservative' }
        ], 'behaviorMode');
        
        currentY += sectionHeight;
        
        // === 计时模式 ===
        drawPreGameSection(ctx, panelX, currentY, panelWidth, '⏱️ 计时模式', [
            { key: 'timer_on', label: '开启计时', selected: timerModeEnabled },
            { key: 'timer_off', label: '无限模式', selected: !timerModeEnabled }
        ], 'timerMode');
        
        currentY += sectionHeight;
        
        // === 开始游戏按钮 ===
        const btnWidth = 200;
        const btnHeight = 50;
        const btnX = centerX - btnWidth / 2;
        const btnY = currentY + 15;
        
        // 按钮发光效果
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 20;
        
        // 按钮渐变背景
        const btnGradient = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnHeight);
        btnGradient.addColorStop(0, '#00cc66');
        btnGradient.addColorStop(0.5, '#00ff88');
        btnGradient.addColorStop(1, '#00cc66');
        ctx.fillStyle = btnGradient;
        Utils.drawRoundRect(ctx, btnX, btnY, btnWidth, btnHeight, 12, btnGradient, false);
        
        // 按钮边框
        ctx.strokeStyle = '#88ffbb';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, btnX, btnY, btnWidth, btnHeight, 12, null, '#88ffbb');
        ctx.shadowBlur = 0;
        
        // 按钮文字
        ctx.fillStyle = 'white';
        ctx.font = 'bold 22px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🚀 开始游戏', centerX, btnY + btnHeight / 2);
        
        // 底部提示
        ctx.fillStyle = 'rgba(200, 200, 200, 0.7)';
        ctx.font = '14px ' + ui.fontFamily;
        ctx.fillText('点击开始游戏后进入5秒倒计时', centerX, panelY + panelHeight - 25);
    }
    
    /**
     * 绘制预配置界面的选项区域
     */
    function drawPreGameSection(ctx, panelX, y, panelWidth, title, options, category) {
        const ui = CONFIG.UI;
        const sectionPadding = 25;
        const sectionWidth = panelWidth - sectionPadding * 2;
        const sectionX = panelX + sectionPadding;
        
        // 区域背景
        ctx.fillStyle = 'rgba(0, 50, 100, 0.4)';
        Utils.drawRoundRect(ctx, sectionX, y, sectionWidth, 70, 10, ctx.fillStyle, false);
        
        // 标题
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, sectionX + 15, y + 10);
        
        // 选项按钮
        const optionY = y + 38;
        const optionHeight = 26;
        const gap = 12;
        let optionX = sectionX + 15;
        
        options.forEach((opt, i) => {
            const optionWidth = opt.label.length * 14 + 30;
            
            // 按钮背景
            if (opt.selected) {
                ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
            } else {
                ctx.fillStyle = 'rgba(60, 80, 120, 0.7)';
            }
            Utils.drawRoundRect(ctx, optionX, optionY, optionWidth, optionHeight, 6, ctx.fillStyle, false);
            
            // 按钮边框
            ctx.strokeStyle = opt.selected ? '#00d9ff' : 'rgba(100, 150, 200, 0.5)';
            ctx.lineWidth = opt.selected ? 2 : 1;
            Utils.drawRoundRect(ctx, optionX, optionY, optionWidth, optionHeight, 6, null, ctx.strokeStyle);
            
            // 按钮文字
            ctx.fillStyle = opt.selected ? 'white' : 'rgba(200, 220, 255, 0.9)';
            ctx.font = (opt.selected ? 'bold ' : '') + '13px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(opt.label, optionX + optionWidth / 2, optionY + optionHeight / 2);
            
            optionX += optionWidth + gap;
        });
    }
    
    /**
     * 处理预配置界面点击
     */
    function handlePreGameConfigClick(tx, ty) {
        if (!showingPreGameConfig) return false;
        
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const panelWidth = 400;
        const panelHeight = 450;
        const panelX = centerX - panelWidth / 2;
        const panelY = centerY - panelHeight / 2;
        
        // 检查开始游戏按钮
        const btnWidth = 200;
        const btnHeight = 50;
        const btnX = centerX - btnWidth / 2;
        const btnY = panelY + 100 + 85 * 3 + 15;
        
        if (tx >= btnX && tx <= btnX + btnWidth &&
            ty >= btnY && ty <= btnY + btnHeight) {
            // 播放开始游戏音效
            if (typeof Sound !== 'undefined') Sound.playDeploy();
            // 点击开始游戏
            showingPreGameConfig = false;
            startCountdown();
            console.log('玩家点击开始游戏，配置:', {
                difficulty: aiSettings.difficulty,
                behaviorMode: aiSettings.behaviorMode,
                timerMode: timerModeEnabled ? '开启' : '关闭'
            });
            return true;
        }
        
        // 检查选项点击
        const sectionPadding = 25;
        const sectionX = panelX + sectionPadding;
        let currentY = panelY + 100;
        const sectionHeight = 85;
        
        // AI难度
        if (checkPreGameOptionClick(tx, ty, sectionX, currentY, ['beginner', 'standard', 'challenge'], ['新手', '标准', '挑战'], 'difficulty')) {
            return true;
        }
        
        currentY += sectionHeight;
        
        // AI行为模式
        if (checkPreGameOptionClick(tx, ty, sectionX, currentY, ['aggressive', 'conservative'], ['激进', '保守'], 'behaviorMode')) {
            return true;
        }
        
        currentY += sectionHeight;
        
        // 计时模式
        if (checkPreGameTimerOptionClick(tx, ty, sectionX, currentY)) {
            return true;
        }
        
        return true;  // 阻止其他点击
    }
    
    /**
     * 检查预配置选项点击
     */
    function checkPreGameOptionClick(tx, ty, sectionX, sectionY, keys, labels, category) {
        const optionY = sectionY + 38;
        const optionHeight = 26;
        
        if (ty < optionY || ty > optionY + optionHeight) return false;
        
        const gap = 12;
        let optionX = sectionX + 15;
        
        for (let i = 0; i < keys.length; i++) {
            const optionWidth = labels[i].length * 14 + 30;
            
            if (tx >= optionX && tx <= optionX + optionWidth) {
                // 播放选项音效
                if (typeof Sound !== 'undefined') Sound.playBubblePop();
                if (category === 'difficulty') {
                    aiSettings.difficulty = keys[i];
                    console.log('AI难度设置为:', keys[i]);
                } else if (category === 'behaviorMode') {
                    aiSettings.behaviorMode = keys[i];
                    console.log('AI行为模式设置为:', keys[i]);
                }
                return true;
            }
            
            optionX += optionWidth + gap;
        }
        
        return false;
    }
    
    /**
     * 检查计时模式选项点击
     */
    function checkPreGameTimerOptionClick(tx, ty, sectionX, sectionY) {
        const optionY = sectionY + 38;
        const optionHeight = 26;
        
        if (ty < optionY || ty > optionY + optionHeight) return false;
        
        const gap = 12;
        let optionX = sectionX + 15;
        
        // 开启计时按钮
        const opt1Width = 4 * 14 + 30;  // "开启计时"
        if (tx >= optionX && tx <= optionX + opt1Width) {
            // 播放选项音效
            if (typeof Sound !== 'undefined') Sound.playBubblePop();
            timerModeEnabled = true;
            console.log('计时模式: 开启');
            return true;
        }
        
        optionX += opt1Width + gap;
        
        // 无限模式按钮
        const opt2Width = 4 * 14 + 30;  // "无限模式"
        if (tx >= optionX && tx <= optionX + opt2Width) {
            // 播放选项音效
            if (typeof Sound !== 'undefined') Sound.playBubblePop();
            timerModeEnabled = false;
            console.log('计时模式: 关闭（无限模式）');
            return true;
        }
        
        return false;
    }
    
    /**
     * 更新倒计时
     */
    function updateCountdown() {
        if (!isCountingDown) return;
        
        const elapsed = (Date.now() - countdownStartTime) / 1000;
        const newValue = Math.ceil(COUNTDOWN_DURATION - elapsed);
        
        // 数字变化时的动画效果
        if (newValue !== countdownValue && newValue > 0) {
            countdownAnimPhase = 1.0;  // 重置动画
        }
        
        countdownValue = newValue;
        
        // 动画衰减
        if (countdownAnimPhase > 0) {
            countdownAnimPhase -= 0.05;
        }
        
        // 倒计时结束
        if (elapsed >= COUNTDOWN_DURATION) {
            isCountingDown = false;
            onCountdownComplete();
        }
    }
    
    /**
     * 倒计时结束回调
     */
    function onCountdownComplete() {
        console.log('倒计时结束，游戏开始！');
        
        // 开始游戏计时（如果启用了计时模式）
        if (timerModeEnabled) {
            Player.startTimer();
        }
        
        // 启动AI
        aiStarted = true;
        
        // 初始化AI玩家的决策时间
        const now = Date.now();
        const diffConfig = CONFIG.AI.difficulty[aiSettings.difficulty];
        
        aiPlayers[2].lastDecisionTime = now;
        aiPlayers[2].nextDecisionDelay = randomInRange(diffConfig.decisionInterval.min, diffConfig.decisionInterval.max);
        
        aiPlayers[3].lastDecisionTime = now;
        aiPlayers[3].nextDecisionDelay = randomInRange(diffConfig.decisionInterval.min, diffConfig.decisionInterval.max) + 500; // 玩家3稍微延迟
        
        console.log('AI已启动，难度:', aiSettings.difficulty);
    }
    
    /**
     * 生成指定范围内的随机数
     */
    function randomInRange(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    
    // ==================== AI行为逻辑 ====================
    
    /**
     * 更新所有AI玩家
     */
    function updateAI() {
        if (!aiStarted || isCountingDown) return;
        
        const now = Date.now();
        
        // 更新玩家2（AI）
        updateAIPlayer(2, now);
        
        // 更新玩家3（AI）
        updateAIPlayer(3, now);
    }
    
    /**
     * 更新单个AI玩家
     */
    function updateAIPlayer(playerId, now) {
        const aiState = aiPlayers[playerId];
        if (!aiState) return;
        
        // 检查是否到了决策时间
        if (now - aiState.lastDecisionTime < aiState.nextDecisionDelay) {
            return;
        }
        
        // 获取AI配置
        const diffConfig = CONFIG.AI.difficulty[aiSettings.difficulty];
        const modeConfig = CONFIG.AI.behaviorMode[aiSettings.behaviorMode];
        
        // 执行AI决策
        makeAIDecision(playerId, diffConfig, modeConfig);
        
        // 更新下次决策时间
        aiState.lastDecisionTime = now;
        aiState.nextDecisionDelay = randomInRange(diffConfig.decisionInterval.min, diffConfig.decisionInterval.max);
    }
    
    /**
     * AI做出决策
     */
    function makeAIDecision(playerId, diffConfig, modeConfig) {
        const player = Player.getPlayer(playerId);
        if (!player) return;
        
        // 获取当前场上该玩家的角色数量
        const trackCharacters = player.trackCharacters.filter(c => 
            c.state === 'track' || c.state === 'jumping_to_track'
        );
        const trackCount = trackCharacters.length;
        
        // 获取战备席角色
        const waitingSlots = Player.getWaitingSlots(playerId);
        const waitingCount = waitingSlots.length;
        
        // 获取手牌
        const hand = player.hand;
        const handCount = hand.length;
        
        // 决策0：检查是否需要洗牌（手牌无法消除任何方块）
        if (handCount > 0 && shouldAIShuffle(playerId, hand)) {
            tryAIShuffle(playerId);
            return;  // 洗牌后这轮不做其他决策
        }
        
        // 决策1：是否派遣动物（先检查轨道是否已满）
        if (!canDeployToTrack()) {
            // 轨道已满，不派遣
            return;
        }
        
        const shouldDeploy = shouldDeployAnimal(trackCount, waitingCount, handCount, diffConfig, modeConfig);
        
        if (shouldDeploy) {
            // 决定从哪里派遣（优先战备席，避免溢出）
            if (waitingCount > 0 && waitingCount >= modeConfig.waitingSlotThreshold) {
                // 从战备席派遣
                deployFromWaitingSlot(playerId, diffConfig);
            } else if (handCount > 0) {
                // 从手牌派遣
                deployFromHand(playerId, diffConfig);
            } else if (waitingCount > 0) {
                // 手牌没了，从战备席派遣
                deployFromWaitingSlot(playerId, diffConfig);
            }
        }
        
        // 决策2：是否使用道具（TODO: 后续实现）
        // if (Math.random() < diffConfig.itemUseChance * modeConfig.itemUsePriorityMultiplier) {
        //     useAIItem(playerId, diffConfig);
        // }
    }
    
    /**
     * 判断AI是否应该洗牌
     * 当手牌和战备席中都没有能匹配当前层级（顶层）方块颜色的卡牌时返回true
     */
    function shouldAIShuffle(playerId, hand) {
        const player = Player.getPlayer(playerId);
        if (!player) return false;
        
        // 获取当前暴露（可消除）的方块颜色（只统计顶层）
        const exposedColors = Grid.getExposedColors();
        const availableColors = Object.keys(exposedColors).filter(c => exposedColors[c] > 0);
        
        if (availableColors.length === 0) return false;  // 没有可消除的方块了
        
        // 收集手牌中的颜色
        const handColors = new Set();
        for (const character of hand) {
            if (character && character.color) {
                handColors.add(character.color);
            }
        }
        
        // 收集战备席中的颜色
        const waitingSlots = player.waitingSlots || [];
        const waitingColors = new Set();
        for (const character of waitingSlots) {
            if (character && character.color) {
                waitingColors.add(character.color);
            }
        }
        
        // 检查手牌或战备席是否有任何可消除当前层级的颜色
        for (const color of availableColors) {
            if (handColors.has(color) || waitingColors.has(color)) {
                return false;  // 有可用颜色，不需要洗牌
            }
        }
        
        // 手牌和战备席都没有可消除当前层级的颜色
        console.log('AI玩家' + playerId + ' 检测到手牌和战备席都没有匹配当前层级的颜色');
        console.log('  当前层级可消除颜色:', availableColors);
        console.log('  手牌颜色:', Array.from(handColors));
        console.log('  战备席颜色:', Array.from(waitingColors));
        
        return true;
    }
    
    /**
     * AI尝试洗牌
     */
    function tryAIShuffle(playerId) {
        const player = Player.getPlayer(playerId);
        if (!player) return false;
        
        const shuffleCost = CONFIG.MultiPlayer.shuffleCost;
        
        // 检查分数是否足够
        if (player.score < shuffleCost) {
            console.log('AI玩家' + playerId + ' 分数不足，无法洗牌');
            return false;
        }
        
        // 执行洗牌（先将手牌放回牌库，再重新抽取）
        const result = performShuffleWithDeck(player, true);
        if (result) {
            console.log('AI玩家' + playerId + ' 检测到手牌无法消除，执行洗牌');
        }
        
        return result;
    }
    
    /**
     * 判断是否应该派遣动物
     */
    function shouldDeployAnimal(trackCount, waitingCount, handCount, diffConfig, modeConfig) {
        // 如果场上已经有足够的动物，不派遣
        if (trackCount >= diffConfig.maxTrackAnimals) {
            return false;
        }
        
        // 如果没有可派遣的动物，不派遣
        if (waitingCount === 0 && handCount === 0) {
            return false;
        }
        
        // 根据行为模式调整派遣概率
        let deployChance = diffConfig.deployChance * modeConfig.deployPriorityMultiplier;
        
        // 如果战备席快满了，增加派遣概率
        if (waitingCount >= 2) {
            deployChance = Math.min(1.0, deployChance * 1.5);
        }
        
        // 如果场上没有动物，大幅增加派遣概率
        if (trackCount === 0) {
            deployChance = Math.min(1.0, deployChance * 2.0);
        }
        
        return Math.random() < deployChance;
    }
    
    /**
     * AI从战备席派遣动物
     */
    function deployFromWaitingSlot(playerId, diffConfig) {
        const waitingSlots = Player.getWaitingSlots(playerId);
        if (waitingSlots.length === 0) return;
        
        // 选择最佳颜色的动物
        const slotIndex = selectBestAnimalIndex(waitingSlots, diffConfig);
        
        if (slotIndex !== -1) {
            sendWaitingSlotToTrack(playerId, slotIndex);
            console.log('AI玩家' + playerId + ' 从战备席派遣动物');
        }
    }
    
    /**
     * AI从手牌派遣动物
     */
    function deployFromHand(playerId, diffConfig) {
        const player = Player.getPlayer(playerId);
        if (!player || player.hand.length === 0) return;
        
        // 选择最佳颜色的动物
        const handIndex = selectBestAnimalIndex(player.hand, diffConfig);
        
        if (handIndex !== -1 && canDeployToTrack()) {
            sendCharacterToTrack(playerId, handIndex);
            console.log('AI玩家' + playerId + ' 从手牌派遣动物');
        }
    }
    
    /**
     * 选择最佳动物索引
     */
    function selectBestAnimalIndex(animals, diffConfig) {
        if (animals.length === 0) return -1;
        
        // 根据optimalChoiceRate决定是否做最优选择
        if (Math.random() > diffConfig.optimalChoiceRate) {
            // 随机选择
            return Math.floor(Math.random() * animals.length);
        }
        
        // 最优选择：选择能匹配最多底层方块的颜色
        const colorCounts = Grid.getColorCounts();
        let bestIndex = 0;
        let bestScore = -1;
        
        for (let i = 0; i < animals.length; i++) {
            const animal = animals[i];
            const color = animal.color;
            const count = colorCounts[color] || 0;
            
            // 综合考虑方块数量和弹药数
            const score = count * 10 + animal.ammo;
            
            if (score > bestScore) {
                bestScore = score;
                bestIndex = i;
            }
        }
        
        return bestIndex;
    }
    
    /**
     * 绘制倒计时UI
     */
    function drawCountdown(ctx) {
        if (!isCountingDown) return;
        
        const ui = CONFIG.UI;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2 - 50;
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 倒计时数字的缩放动画
        const scale = 1 + countdownAnimPhase * 0.5;
        const alpha = 0.7 + countdownAnimPhase * 0.3;
        
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.scale(scale, scale);
        
        // 外圈发光
        const glowSize = 120 + Math.sin(animationTime * 3) * 10;
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, glowSize);
        gradient.addColorStop(0, `rgba(0, 217, 255, ${0.3 * alpha})`);
        gradient.addColorStop(0.5, `rgba(0, 150, 255, ${0.15 * alpha})`);
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, glowSize, 0, Math.PI * 2);
        ctx.fill();
        
        // 数字阴影
        ctx.shadowColor = '#00d9ff';
        ctx.shadowBlur = 30;
        
        // 倒计时数字
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.font = 'bold 120px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        if (countdownValue > 0) {
            ctx.fillText(countdownValue.toString(), 0, 0);
        }
        
        ctx.shadowBlur = 0;
        ctx.restore();
        
        // 提示文字
        ctx.fillStyle = 'rgba(200, 200, 200, 0.9)';
        ctx.font = '24px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('准备开始...', centerX, centerY + 100);
        
        // 底部提示
        ctx.fillStyle = 'rgba(255, 215, 0, 0.8)';
        ctx.font = '16px ' + ui.fontFamily;
        ctx.fillText('🤖 AI将在倒计时结束后开始行动', centerX, centerY + 140);
    }
    
    // ==================== 牌库系统 ====================
    
    /**
     * 生成牌库（根据消除区方块分析）
     * 牌库规则：
     * 1. 颜色种类 = 消除区方块的颜色种类
     * 2. 子弹总数 = 可消除方块数量 × 系数
     * 3. 每种颜色的牌数相对均匀
     */
    function generateDeckForAllPlayers() {
        const colorCounts = Grid.getColorCounts();
        const colors = Object.keys(colorCounts);
        const totalBlocks = Grid.getTotalBlocks();
        const players = Player.getPlayers();
        
        if (colors.length === 0) {
            console.warn('消除区没有方块，无法生成牌库');
            return;
        }
        
        // 每个玩家的牌库子弹总数 = 完整的消除区方块数
        // 这样每个玩家都能独立清除所有方块
        const blocksPerPlayer = {};
        colors.forEach(function(color) {
            // 每种颜色的方块数完整分配给每个玩家（不再除以玩家数）
            blocksPerPlayer[color] = colorCounts[color];
        });
        
        console.log('牌库生成 - 颜色种类:', colors.length, ', 总方块:', totalBlocks);
        console.log('每种颜色方块数:', colorCounts);
        console.log('每个玩家牌库子弹总数:', totalBlocks, '（可独立清除全部方块）');
        
        // 为每个玩家生成牌库（子弹数精确等于完整的方块数）
        for (const player of players) {
            const deck = generatePlayerDeckExact(colors, blocksPerPlayer, player);
            Player.setDeck(player.id, deck);
        }
        
        console.log('所有玩家牌库生成完成');
    }
    
    /**
     * 为单个玩家生成牌库（子弹数精确匹配方块数）
     * @param colors 颜色数组
     * @param blocksPerPlayer 每种颜色分配给每个玩家的方块数
     * @param player 玩家对象
     */
    function generatePlayerDeckExact(colors, blocksPerPlayer, player) {
        const deck = [];
        const minAmmoPerCard = 10;  // 少于10个方块时只生成1张牌
        
        console.log(player.name + ' 牌库生成:');
        
        // 为每种颜色生成牌
        colors.forEach(function(color) {
            const colorAmmo = blocksPerPlayer[color];  // 这种颜色的总子弹数（精确等于方块数）
            
            if (colorAmmo <= 0) return;
            
            // 计算这种颜色需要多少张牌
            let cardCount;
            if (colorAmmo < minAmmoPerCard) {
                // 少于10个方块，只生成1张牌
                cardCount = 1;
            } else {
                // 根据子弹数计算牌数，每张牌大约10-30个子弹
                cardCount = Math.max(1, Math.ceil(colorAmmo / 25));
            }
            
            // 精确分配子弹到每张牌
            const cardAmmos = distributeAmmoExact(colorAmmo, cardCount);
            
            // 创建牌
            cardAmmos.forEach(function(ammo) {
                deck.push({
                    color: color,
                    ammo: ammo
                });
            });
            
            console.log('  ' + color + ': ' + colorAmmo + '个子弹 -> ' + cardCount + '张牌 ' + JSON.stringify(cardAmmos));
        });
        
        // 洗牌（随机打乱顺序）
        shuffleArray(deck);
        
        return deck;
    }
    
    /**
     * 精确分配子弹到指定数量的牌上（总和必须等于totalAmmo）
     */
    function distributeAmmoExact(totalAmmo, cardCount) {
        if (cardCount <= 0) return [];
        if (cardCount === 1) return [totalAmmo];
        
        const result = [];
        let remaining = totalAmmo;
        
        for (let i = 0; i < cardCount; i++) {
            if (i === cardCount - 1) {
                // 最后一张牌获得剩余所有子弹
                result.push(remaining);
            } else {
                // 计算这张牌的子弹数（带随机变化）
                const avgRemaining = remaining / (cardCount - i);
                const variation = Math.floor(avgRemaining * 0.3);
                const minVal = Math.max(1, Math.floor(avgRemaining - variation));
                const maxVal = Math.ceil(avgRemaining + variation);
                const ammo = Math.floor(Math.random() * (maxVal - minVal + 1)) + minVal;
                
                result.push(ammo);
                remaining -= ammo;
            }
        }
        
        return result;
    }
    
    /**
     * 将子弹数分配到指定数量的牌上
     */
    function distributeAmmoToDeck(totalAmmo, cardCount, minAmmo, maxAmmo, variation) {
        if (cardCount <= 0) return [];
        
        const result = [];
        let remaining = totalAmmo;
        
        for (let i = 0; i < cardCount; i++) {
            if (i === cardCount - 1) {
                // 最后一张牌获得剩余子弹
                result.push(Math.max(minAmmo, Math.min(maxAmmo, remaining)));
            } else {
                // 计算平均值并添加随机浮动
                const avg = remaining / (cardCount - i);
                const varRange = avg * variation;
                let ammo = Math.round(avg + (Math.random() - 0.5) * 2 * varRange);
                ammo = Math.max(minAmmo, Math.min(maxAmmo, ammo));
                result.push(ammo);
                remaining -= ammo;
            }
        }
        
        return result;
    }
    
    /**
     * 洗牌算法（Fisher-Yates）
     */
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const temp = array[i];
            array[i] = array[j];
            array[j] = temp;
        }
    }
    
    // 为所有玩家生成手牌（从牌库抽取）
    function generateHandsForAllPlayers() {
        const deckEnabled = CONFIG.MultiPlayer.deck && CONFIG.MultiPlayer.deck.enabled;
        const players = Player.getPlayers();
        const handSize = CONFIG.MultiPlayer.handSize;
        
        if (deckEnabled) {
            // 先生成牌库
            generateDeckForAllPlayers();
            
            // 从牌库抽取手牌
            for (const player of players) {
                drawHandFromDeck(player, handSize);
            }
        } else {
            // 旧逻辑：随机生成
            const colorCounts = Grid.getColorCounts();
            const colors = Object.keys(colorCounts);
            
            for (const player of players) {
                for (let i = 0; i < handSize; i++) {
                    const color = colors[Math.floor(Math.random() * colors.length)];
                    const ammo = Math.floor(Math.random() * (CONFIG.Pig.maxAmmo - CONFIG.Pig.minAmmo + 1)) + CONFIG.Pig.minAmmo;
                    
                    const character = new Pig(0, 0, color, ammo);
                    character.setSpecies(player.species);  // 设置物种并更新身体颜色
                    character.ownerId = player.id;
                    character.state = 'hand';
                    
                    player.hand.push(character);
                }
            }
        }
        
        console.log('所有玩家手牌生成完成');
    }
    
    /**
     * 从牌库抽取手牌（带动画）
     * @param player 玩家对象
     * @param count 抽取数量
     * @param withAnimation 是否播放动画（默认true）
     */
    function drawHandFromDeck(player, count, withAnimation) {
        if (withAnimation === undefined) withAnimation = true;
        
        const drawnCards = Player.drawFromDeck(player.id, count);
        if (drawnCards.length === 0) return;
        
        // 计算手牌目标位置
        const handY = CONFIG.Layout.waitingSlotY + 10;
        const smallCardHeight = 90;
        const handAreaY = handY + smallCardHeight + 35;
        const cardWidth = 122;
        const cardHeight = 129;
        const handSize = CONFIG.MultiPlayer.handSize;
        const startX = (canvas.width - cardWidth * handSize) / 2;
        
        // 牌库位置（左下角）
        const deckX = deckButton ? deckButton.x + deckButton.width / 2 : 60;
        const deckY = deckButton ? deckButton.y + deckButton.height / 2 : handAreaY + 60;
        
        // 当前手牌数（动画开始前）
        const currentHandCount = player.hand.length;
        
        drawnCards.forEach(function(cardData, index) {
            const character = new Pig(0, 0, cardData.color, cardData.ammo);
            character.setSpecies(player.species);  // 设置物种并更新身体颜色
            character.ownerId = player.id;
            character.state = 'hand';
            
            if (withAnimation) {
                // 计算目标位置（新卡牌的位置）
                const targetIndex = currentHandCount + index;
                const targetX = startX + targetIndex * cardWidth + cardWidth / 2;
                const targetY = handAreaY + cardHeight / 2;
                
                // 创建发牌动画
                dealingAnimations.push({
                    character: character,
                    player: player,
                    startX: deckX,
                    startY: deckY,
                    targetX: targetX,
                    targetY: targetY,
                    currentX: deckX,
                    currentY: deckY,
                    progress: 0,
                    duration: 300 + index * 100,  // 每张牌间隔100ms
                    delay: index * 80,  // 延迟发牌
                    elapsed: 0,
                    scale: 0.3,
                    rotation: Math.random() * 0.4 - 0.2,
                    added: false
                });
            } else {
                // 无动画直接添加
                player.hand.push(character);
            }
        });
        
        // 播放抽牌音效
        if (typeof Sound !== 'undefined' && drawnCards.length > 0) {
            Sound.playBubblePop();
        }
    }
    
    /**
     * 执行洗牌（先将手牌放回牌库，再重新抽取）
     * @param player 玩家对象
     * @param isAI 是否为AI玩家（用于日志）
     */
    function performShuffleWithDeck(player, isAI) {
        const playerId = player.id;
        const shuffleCost = CONFIG.MultiPlayer.shuffleCost || 20;
        const handSize = CONFIG.MultiPlayer.handSize;
        
        // 检查分数是否足够
        if (player.score < shuffleCost) {
            console.log(player.name + ' 分数不足，无法洗牌');
            return false;
        }
        
        // 扣分
        Player.deductScore(playerId, shuffleCost);
        
        // 添加扣分飘字（在洗牌按钮位置）
        const btnX = canvas.width / 2;
        const btnY = CONFIG.Layout.waitingSlotY + 130;
        addScorePopup(btnX, btnY, -shuffleCost, 'penalty');
        
        // 先将当前手牌放回牌库
        const returnedCount = Player.returnHandToDeck(playerId);
        
        // 从牌库重新抽取手牌（玩家带动画，AI不带动画）
        const withAnimation = !isAI;
        drawHandFromDeck(player, handSize, withAnimation);
        
        const prefix = isAI ? 'AI' : '';
        console.log(prefix + player.name + ' 洗牌：放回 ' + returnedCount + ' 张，重新抽取 ' + handSize + ' 张');
        
        return true;
    }
    
    /**
     * 执行自动抽牌（游戏开始1秒后调用）
     */
    function performAutoDraw() {
        console.log('自动抽牌开始...');
        
        const players = Player.getPlayers();
        const handSize = CONFIG.MultiPlayer.handSize;
        
        // 为每个玩家从牌库抽取手牌（玩家1带动画，AI玩家不带动画）
        for (let i = 0; i < players.length; i++) {
            const player = players[i];
            const withAnimation = (i === 0);  // 只有玩家1有动画
            drawHandFromDeck(player, handSize, withAnimation);
        }
        
        console.log('自动抽牌完成，每位玩家抽取了 ' + handSize + ' 张牌');
    }
    
    // 下一关
    function nextLevel() {
        if (currentLevelIndex < CONFIG.Levels.length - 1) {
            startLevel(currentLevelIndex + 1);
        } else {
            // 已经是最后一关，重新开始
            startLevel(0);
        }
    }
    
    // 重玩当前关
    function restartLevel() {
        startLevel(currentLevelIndex);
    }
    
    // 根据消除区方块颜色和数量生成小猪队列
    // 确保子弹总数与方块数量严格相等
    function generatePigQueue() {
        pigQueue = [];
        const colorCounts = Grid.getColorCounts();
        const minAmmo = CONFIG.Pig.minAmmo;
        const maxAmmo = CONFIG.Pig.maxAmmo;
        
        for (const color in colorCounts) {
            const blockCount = colorCounts[color];
            
            // 精确分配弹药：将 blockCount 分成若干份，每份在 [minAmmo, maxAmmo] 范围内
            const pigAmmos = distributeAmmo(blockCount, minAmmo, maxAmmo);
            
            for (let i = 0; i < pigAmmos.length; i++) {
                pigQueue.push({
                    color: color,
                    ammo: pigAmmos[i]
                });
            }
        }
        
        // 打乱队列顺序
        shuffleArray(pigQueue);
        
        // 计算总弹药数（应该等于总方块数）
        let totalAmmo = 0;
        pigQueue.forEach(p => totalAmmo += p.ammo);
        console.log('生成小猪队列:', pigQueue.length, '只, 总弹药:', totalAmmo, ', 总方块:', initialBlocks);
    }
    
    // 将总数精确分配成若干份，每份在 [min, max] 范围内
    function distributeAmmo(total, min, max) {
        const result = [];
        let remaining = total;
        
        while (remaining > 0) {
            if (remaining <= max) {
                // 剩余数量可以放在一只小猪里
                if (remaining >= min) {
                    result.push(remaining);
                    remaining = 0;
                } else {
                    // 剩余太少，需要从之前的小猪借一些
                    if (result.length > 0) {
                        // 找一只可以分出来的小猪
                        for (let i = result.length - 1; i >= 0; i--) {
                            const canGive = result[i] - min;
                            if (canGive > 0) {
                                const give = Math.min(canGive, min - remaining);
                                result[i] -= give;
                                remaining += give;
                                if (remaining >= min) {
                                    result.push(remaining);
                                    remaining = 0;
                                    break;
                                }
                            }
                        }
                        // 如果还是不够，强制添加（边界情况）
                        if (remaining > 0) {
                            result.push(remaining);
                            remaining = 0;
                        }
                    } else {
                        // 第一只就不够，直接用（边界情况）
                        result.push(remaining);
                        remaining = 0;
                    }
                }
            } else {
                // 还有很多，分配一个合理的数量
                // 估算还需要多少只小猪
                const estimatedPigs = Math.ceil(remaining / max);
                // 尽量平均分配
                const ammo = Math.floor(remaining / estimatedPigs);
                // 确保在范围内
                const finalAmmo = Math.max(min, Math.min(max, ammo));
                result.push(finalAmmo);
                remaining -= finalAmmo;
            }
        }
        
        return result;
    }
    
    // Fisher-Yates 洗牌算法
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }
    
    function calculateTrackPoints() {
        const levelConfig = CONFIG.Levels[currentLevelIndex];
        const trackType = levelConfig.trackType || 'diamond';
        const gridSize = CONFIG.Layout.gridSize;
        const iso = CONFIG.Isometric;
        const baseOffset = iso.baseHeight;
        
        TRACK_POINTS.type = trackType;
        
        if (trackType === 'triangle') {
            calculateTriangleTrack(gridSize, iso, baseOffset);
        } else if (trackType === 'hexagon') {
            calculateHexagonTrack(levelConfig, iso, baseOffset);
        } else if (trackType === 'circle') {
            calculateCircleTrack(levelConfig, iso, baseOffset);
        } else {
            calculateDiamondTrack(gridSize, iso, baseOffset);
        }
        
        CONFIG.Derived.track = {
            points: TRACK_POINTS,
            type: trackType
        };
    }
    
    function calculateDiamondTrack(gridSize, iso, baseOffset) {
        const trackOffset = 1.5;
        
        const topCorner = Render3D.gridToScreen(-trackOffset, -trackOffset);
        const rightCorner = Render3D.gridToScreen(-trackOffset, gridSize + trackOffset);
        const bottomCorner = Render3D.gridToScreen(gridSize + trackOffset, gridSize + trackOffset);
        const leftCorner = Render3D.gridToScreen(gridSize + trackOffset, -trackOffset);
        
        TRACK_POINTS.top = { x: topCorner.x, y: topCorner.y + baseOffset };
        TRACK_POINTS.right = { x: rightCorner.x, y: rightCorner.y + baseOffset };
        TRACK_POINTS.bottom = { x: bottomCorner.x, y: bottomCorner.y + baseOffset };
        TRACK_POINTS.left = { x: leftCorner.x, y: leftCorner.y + baseOffset };
        TRACK_POINTS.segments = 4;
    }
    
    function calculateTriangleTrack(gridSize, iso, baseOffset) {
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        
        // 计算与网格匹配的轨道尺寸（必须与 grid.js triangleToScreen 一致）
        const tw = iso.tileWidth * 0.48;   // 三角形底边宽度
        const th = iso.tileHeight * 0.45;  // 三角形高度的一半
        const vSpacing = th * 1.5;         // 行间距
        
        // 最底行的三角形数量和宽度
        const bottomRowCols = 2 * (gridSize - 1) + 1;
        const bottomRowWidth = tw * (bottomRowCols + 1) / 2;
        
        // 网格总高度
        const totalHeight = (gridSize - 1) * vSpacing + th * 1.5;
        
        // 轨道外边距
        const padding = 40;
        
        // 三角形轨道三个顶点（与网格边界平行）
        TRACK_POINTS.top = { 
            x: centerX, 
            y: centerY - totalHeight / 2 - padding + baseOffset 
        };
        TRACK_POINTS.bottomLeft = { 
            x: centerX - bottomRowWidth / 2 - padding, 
            y: centerY + totalHeight / 2 + padding * 0.5 + baseOffset 
        };
        TRACK_POINTS.bottomRight = { 
            x: centerX + bottomRowWidth / 2 + padding, 
            y: centerY + totalHeight / 2 + padding * 0.5 + baseOffset 
        };
        TRACK_POINTS.segments = 3;
    }
    
    function calculateCircleTrack(levelConfig, iso, baseOffset) {
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        const rings = levelConfig.rings || 4;
        const radius = rings * iso.tileWidth * 0.55 + 50;
        
        TRACK_POINTS.center = { x: centerX, y: centerY };
        TRACK_POINTS.radius = radius;
        TRACK_POINTS.radiusY = radius * 0.5; // 等轴测压缩
        TRACK_POINTS.baseOffset = baseOffset;
        TRACK_POINTS.segments = levelConfig.sectors || 12; // 扇区数
    }
    
    function calculateHexagonTrack(levelConfig, iso, baseOffset) {
        const centerX = iso.centerX;
        const centerY = iso.centerY;
        const hexRadius = levelConfig.hexRadius || 3;
        
        // 六边形轨道的六个顶点
        const outerSize = (hexRadius * 2 + 1) * iso.tileWidth * 0.4 + 50;
        
        TRACK_POINTS.hexPoints = [];
        for (let i = 0; i < 6; i++) {
            const angle = (i * 60 - 30) * Math.PI / 180;
            TRACK_POINTS.hexPoints.push({
                x: centerX + Math.cos(angle) * outerSize,
                y: centerY + Math.sin(angle) * outerSize * 0.5 + baseOffset
            });
        }
        
        TRACK_POINTS.center = { x: centerX, y: centerY };
        TRACK_POINTS.segments = 6;
    }

    function fillFeeders() {
        // 循环填充三列传送带
        for (let col = 0; col < 3; col++) {
            while (feeders[col].length < 3 && pigQueue.length > 0) {
                spawnFeederPig(col);
            }
        }
    }

    function spawnFeederPig(col) {
        // 从队列中取出下一只小猪
        if (pigQueue.length === 0) return;
        
        const pigData = pigQueue.shift();
        
        const startY = CONFIG.Screen.height + 50 + feeders[col].length * 60;
        const pig = new Pig(FEEDER_X[col], startY, pigData.color, pigData.ammo);
        
        const targetY = CONFIG.Layout.feederY + feeders[col].length * 60;
        pig.targetX = FEEDER_X[col];
        pig.targetY = targetY;
        
        feeders[col].push(pig);
    }

    function update(dt) {
        if (isGameOver || isVictory) return;
        
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        const isMultiPlayer = CONFIG.MultiPlayer.enabled && currentLevel.multiPlayer;

        // 处理道具拖拽（多人模式）
        if (isMultiPlayer && isDraggingItem) {
            // 更新拖拽位置
            handleItemDrag(Input.x, Input.y);
            
            // 检测释放（鼠标/触摸抬起）
            if (!Input.isDown) {
                handleItemRelease(Input.x, Input.y);
            }
        }
        
        if (Input.justPressed) {
            // 先检查加速模式按钮
            if (checkSpeedToggleButtonClick()) {
                toggleSpeedMode();
                Input.reset();
                return;
            }
            
            // 检查设置按钮
            if (checkSettingsButtonClick()) {
                showSettings();
                Input.reset();
                return; // 不再处理其他输入
            }
            
            // 多人模式：先检查道具按钮
            if (isMultiPlayer && checkItemButtonClick(Input.x, Input.y)) {
                // 道具已使用，重置输入状态
                Input.reset();
                return;
            }
            
            // 多人模式使用不同的输入处理
            if (isMultiPlayer) {
                handleMultiPlayerInput(Input.x, Input.y);
            } else {
                handleInput(Input.x, Input.y);
            }
            Input.reset();
        }
        
        // 多人模式更新
        if (isMultiPlayer) {
            // 如果显示预配置界面，只更新动画
            if (showingPreGameConfig) {
                animationTime += 0.016;
                return;
            }
            
            // 更新倒计时
            updateCountdown();
            
            // 如果正在倒计时，跳过游戏逻辑
            if (isCountingDown) {
                // 倒计时期间只更新动画
                animationTime += 0.016;
                return;
            }
            
            // 自动抽牌逻辑：游戏开始1秒后自动从牌库抽取3张手牌
            const deckEnabled = CONFIG.MultiPlayer.deck && CONFIG.MultiPlayer.deck.enabled;
            if (deckEnabled && !hasAutoDrawn) {
                autoDrawTimer += dt;
                // 1秒后自动抽牌
                if (autoDrawTimer >= 1000) {
                    performAutoDraw();
                    hasAutoDrawn = true;
                }
            }
            
            // 只有在计时模式下才更新计时器
            if (timerModeEnabled) {
                Player.updateTimer(dt / 1000);
                
                // 检查时间是否结束
                if (Player.isTimeUp()) {
                    endMultiPlayerGame();
                    return;
                }
            }
            
            // 无论是否计时模式，都检查方块是否全部消除
            if (Grid.isCleared()) {
                endMultiPlayerGame();
                return;
            }
            
            // 更新玩家 buff 状态
            Player.updateBuffs();
            
            // 更新场上所有角色
            updateMultiPlayerCharacters();
            
            // 更新发牌动画
            updateDealingAnimations(dt);
            
            // 更新卡牌拒绝动画
            updateCardRejectAnimations(dt);
            
            // 更新卡牌飞行动画
            updateCardFlyAnimations(dt);
            
            // 更新上阵CD
            updateDeployCooldowns(dt);
            
            // 更新分数飘字
            updateScorePopups(dt);
            
            // 更新连击显示
            updateComboDisplay(dt);
            
            // 更新动物分数追踪器
            updateAnimalScoreTrackers(dt);
            
            // 更新子弹特效
            updateBulletEffects(dt);
            
            // 检查自动补牌（手牌为空时）
            checkAutoRefill(dt);
            
            // 更新道具门
            updateGates(dt);
            
            // 检测门与角色的碰撞
            checkGateCollisions();
            
            // 更新AI行为
            updateAI();
        } else {
            // 单人模式
            // 检测是否进入加速必胜模式
            checkSpeedUpMode();

            for (let i = trackPigs.length - 1; i >= 0; i--) {
                const pig = trackPigs[i];
                pig.update();
                if (pig.state === 'dead') {
                    trackPigs.splice(i, 1);
                } else if (pig.state === 'returning' && !isSpeedUpMode) {
                    // 只有非加速模式下才移出轨道
                    trackPigs.splice(i, 1);
                }
            }

            for (let col = 0; col < 3; col++) {
                for (let i = 0; i < feeders[col].length; i++) {
                    const pig = feeders[col][i];
                    const idealY = CONFIG.Layout.feederY + i * 60;
                    pig.targetY = idealY;
                    
                    if (Math.abs(pig.y - idealY) > 1) {
                        pig.y += (idealY - pig.y) * 0.1;
                    }
                    pig.update();
                }
                // 只有队列中还有小猪时才继续填充
                if (feeders[col].length < 3 && pigQueue.length > 0) {
                    spawnFeederPig(col);
                }
            }
            
            // 检查游戏结束条件
            checkGameOver();
        }

        for (let i = 0; i < 5; i++) {
            if (waitingSlots[i]) {
                if (waitingSlots[i].state === 'returning') {
                    waitingSlots[i].update();
                } else {
                    waitingSlots[i].update();
                    const dx = waitingSlots[i].targetX - waitingSlots[i].x;
                    const dy = waitingSlots[i].targetY - waitingSlots[i].y;
                    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
                         waitingSlots[i].x += dx * 0.1;
                         waitingSlots[i].y += dy * 0.1;
                    }
                }
            }
        }

        updateBullets();
        
        // 更新动画计时器
        animationTime += 0.016;
        slotPulsePhase += 0.05;
    }
    
    // 检测是否进入加速必胜模式
    function checkSpeedUpMode() {
        // 如果玩家没有开启加速模式按钮，则不进入加速模式
        if (!speedModeEnabled) {
            isSpeedUpMode = false;
            return;
        }
        
        if (isSpeedUpMode) return; // 已经是加速模式，不需要再检测
        
        // 统计全场小猪数量
        let totalPigs = pigQueue.length;
        
        for (let col = 0; col < 3; col++) {
            totalPigs += feeders[col].length;
        }
        
        for (let i = 0; i < 5; i++) {
            if (waitingSlots[i]) totalPigs++;
        }
        
        totalPigs += trackPigs.length;
        
        // 当小猪数量 <= 5 时，进入加速模式
        // 只加速游戏，不自动上场，保留玩家操作感
        if (totalPigs <= 5 && totalPigs > 0) {
            isSpeedUpMode = true;
        }
    }
    
    // 获取当前速度倍率
    function getSpeedMultiplier() {
        // 基础倍率：加速模式下使用加速倍率，否则为1
        let baseMultiplier = isSpeedUpMode ? speedUpMultiplier : 1.0;
        
        // 多人模式下额外应用速度倍率（减速到原来的2/3）
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        if (CONFIG.MultiPlayer.enabled && currentLevel && currentLevel.multiPlayer) {
            baseMultiplier *= CONFIG.MultiPlayer.speedMultiplier;
        }
        
        return baseMultiplier;
    }
    
    // 获取当前是否是加速模式
    function isInSpeedUpMode() {
        return isSpeedUpMode;
    }
    
    // 检查游戏结束状态
    function checkGameOver() {
        if (isGameOver || isVictory) return;
        
        const remainingBlocks = Grid.getTotalBlocks();
        
        // 加速模式下：只要方块全部消除就胜利
        if (isSpeedUpMode) {
            if (remainingBlocks === 0) {
                isVictory = true;
                showingVictoryDialog = true;
                setupDialogButtons(true);
            }
            return;
        }
        
        // 统计还有多少小猪和子弹
        let availablePigs = pigQueue.length;
        let totalAmmo = 0;
        
        // 队列中的
        pigQueue.forEach(p => totalAmmo += p.ammo);
        
        // 传送带上的
        for (let col = 0; col < 3; col++) {
            availablePigs += feeders[col].length;
            feeders[col].forEach(p => totalAmmo += p.ammo);
        }
        
        // 战备席上的
        for (let i = 0; i < 5; i++) {
            if (waitingSlots[i]) {
                availablePigs++;
                totalAmmo += waitingSlots[i].ammo;
            }
        }
        
        // 轨道上的
        trackPigs.forEach(p => {
            availablePigs++;
            totalAmmo += p.ammo;
        });
        
        // 胜利条件：方块全部消除
        // 不再检查"小猪不足"，因为小猪数量是根据方块数精确生成的
        // 唯一的失败方式是：战备席已满时小猪无处可去（由 pig.js 中的 onLapComplete 触发）
        if (remainingBlocks === 0) {
            isVictory = true;
            showingVictoryDialog = true;
            setupDialogButtons(true);
        }
    }
    
    // 设置弹窗按钮
    function setupDialogButtons(isWin) {
        victoryDialogButtons = [];
        
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const btnWidth = 200;
        const btnHeight = 45;
        const btnGap = 15;
        
        let btnY = centerY + 50;
        
        if (isWin) {
            const hasNextLevel = currentLevelIndex < CONFIG.Levels.length - 1;
            
            if (hasNextLevel) {
                // 下一关按钮
                victoryDialogButtons.push({
                    x: centerX - btnWidth / 2,
                    y: btnY,
                    width: btnWidth,
                    height: btnHeight,
                    text: '下一关 ▶',
                    action: 'next',
                    color: CONFIG.UI.successColor
                });
                btnY += btnHeight + btnGap;
                
                // 再来一次按钮
                victoryDialogButtons.push({
                    x: centerX - btnWidth / 2,
                    y: btnY,
                    width: btnWidth,
                    height: btnHeight,
                    text: '🔄 再来一次',
                    action: 'restart',
                    color: CONFIG.UI.accentColor
                });
                btnY += btnHeight + btnGap;
            } else {
                // 最后一关 - 显示全部通关
                victoryDialogButtons.push({
                    x: centerX - btnWidth / 2,
                    y: btnY,
                    width: btnWidth,
                    height: btnHeight,
                    text: '🏆 重新挑战',
                    action: 'restart_all',
                    color: CONFIG.UI.warningColor
                });
                btnY += btnHeight + btnGap;
            }
        } else {
            // 失败 - 再来一次
            victoryDialogButtons.push({
                x: centerX - btnWidth / 2,
                y: btnY,
                width: btnWidth,
                height: btnHeight,
                text: '🔄 再来一次',
                action: 'restart',
                color: CONFIG.UI.accentColor
            });
            btnY += btnHeight + btnGap;
        }
        
        // 关卡选择按钮（始终显示）
        victoryDialogButtons.push({
            x: centerX - btnWidth / 2,
            y: btnY,
            width: btnWidth,
            height: btnHeight,
            text: '📋 关卡选择',
            action: 'level_select',
            color: '#6c757d'
        });
    }
    
    // 设置关卡选择页面按钮
    function setupLevelSelectButtons() {
        levelSelectButtons = [];
        
        const levels = CONFIG.Levels;
        const cols = 2;
        const btnWidth = 280;
        const btnHeight = 80;
        const gapX = 30;
        const gapY = 20;
        const startY = 180;
        
        const totalWidth = cols * btnWidth + (cols - 1) * gapX;
        const startX = (canvas.width - totalWidth) / 2;
        
        for (let i = 0; i < levels.length; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            
            const level = levels[i];
            
            // 根据轨道类型选择颜色
            let color = CONFIG.UI.accentColor;
            if (level.trackType === 'triangle') {
                color = '#FF6B6B';
            } else if (level.trackType === 'circle') {
                color = '#4ECDC4';
            } else {
                color = '#95E1D3';
            }
            
            levelSelectButtons.push({
                x: startX + col * (btnWidth + gapX),
                y: startY + row * (btnHeight + gapY),
                width: btnWidth,
                height: btnHeight,
                levelIndex: i,
                level: level,
                color: color
            });
        }
        
        // 返回按钮
        levelSelectButtons.push({
            x: (canvas.width - 200) / 2,
            y: canvas.height - 120,
            width: 200,
            height: 50,
            text: '← 返回',
            action: 'back',
            color: '#6c757d'
        });
    }
    
    // 显示关卡选择
    function showLevelSelect() {
        // 记录进入前的状态
        if (showingSettings) {
            levelSelectPreviousState = 'settings';
        } else if (showingVictoryDialog) {
            levelSelectPreviousState = 'victory';
        } else {
            levelSelectPreviousState = 'game';
        }
        
        showingVictoryDialog = false;
        showingSettings = false;
        showingLevelSelect = true;
        setupLevelSelectButtons();
    }

    function handleInput(tx, ty) {
        for (let i = 0; i < 5; i++) {
            const pig = waitingSlots[i];
            if (pig && pig.state === 'waiting_slot') {
                if (Utils.pointInCircle(tx, ty, pig.x, pig.y, CONFIG.Pig.radius * 1.5)) {
                    if (trackPigs.length < 5) {
                        waitingSlots[i] = null;
                        compactWaitingSlots();
                        sendToTrack(pig);
                    }
                    return;
                }
            }
        }

        for (let col = 0; col < 3; col++) {
            if (feeders[col].length > 0) {
                const pig = feeders[col][0];
                if (Utils.pointInCircle(tx, ty, pig.x, pig.y, CONFIG.Pig.radius * 1.5)) {
                    if (trackPigs.length < 5) {
                        feeders[col].shift();
                        sendToTrack(pig);
                    }
                    return;
                }
            }
        }
    }

    function compactWaitingSlots() {
        const tempPigs = [];
        for (let i = 0; i < 5; i++) {
            if (waitingSlots[i]) {
                tempPigs.push(waitingSlots[i]);
            }
        }
        for (let i = 0; i < 5; i++) {
            if (i < tempPigs.length) {
                waitingSlots[i] = tempPigs[i];
                waitingSlots[i].targetX = SLOT_POSITIONS[i].x;
                waitingSlots[i].targetY = SLOT_POSITIONS[i].y;
            } else {
                waitingSlots[i] = null;
            }
        }
    }
    
    // ==================== 多人模式输入处理 ====================
    
    function handleMultiPlayerInput(tx, ty) {
        // 如果显示预配置界面，处理预配置点击
        if (showingPreGameConfig) {
            handlePreGameConfigClick(tx, ty);
            return;
        }
        
        // 如果牌库面板打开，优先处理面板点击
        if (showingDeckPanel) {
            handleDeckPanelClick(tx, ty);
            return;
        }
        
        // 如果弃牌区面板打开，优先处理面板点击
        if (showingDiscardPanel) {
            handleDiscardPanelClick(tx, ty);
            return;
        }
        
        // 如果AI配置面板打开，优先处理面板点击
        if (showingAIConfigPanel) {
            handleAIConfigPanelClick(tx, ty);
            return;
        }
        
        // 检查AI配置按钮点击（倒计时期间也可以调整）
        if (checkAIConfigButtonClick(tx, ty)) {
            return;
        }
        
        // 检查计时模式按钮点击（倒计时期间也可以调整）
        if (checkTimerModeButtonClick(tx, ty)) {
            return;
        }
        
        // 倒计时期间禁止游戏操作
        if (isCountingDown) {
            return;
        }
        
        // 注意：玩家标签页已删除，玩家只能操作自己（玩家1）的手牌
        
        const currentPlayer = Player.getCurrent();
        
        // 检查牌库按钮点击（查看牌库信息）
        if (deckButton && checkDeckButtonClick(tx, ty, currentPlayer)) {
            return;
        }
        
        // 检查弃牌区按钮点击（查看弃牌区详情）
        if (discardPileButton && checkDiscardPileButtonClick(tx, ty)) {
            return;
        }
        
        // 检查洗牌按钮点击
        if (shuffleButton && shuffleButton.enabled) {
            if (tx >= shuffleButton.x && tx <= shuffleButton.x + shuffleButton.width &&
                ty >= shuffleButton.y && ty <= shuffleButton.y + shuffleButton.height) {
                // 播放按钮音效
                if (typeof Sound !== 'undefined') Sound.playButtonClick();
                // 执行洗牌（先将手牌放回牌库，再重新抽取）
                performShuffleWithDeck(currentPlayer);
                return;
            }
        }
        
        // 检查战备席点击
        for (const slot of waitingSlotCards) {
            if (tx >= slot.x && tx <= slot.x + slot.width &&
                ty >= slot.y && ty <= slot.y + slot.height) {
                // 检查战备席CD是否结束
                if (!canDeployFromWaitingSlot()) {
                    // CD中，播放错误音效
                    if (typeof Sound !== 'undefined') Sound.playError();
                    return;
                }
                // 检查轨道是否已满
                if (!canDeployToTrack()) {
                    // 轨道已满，播放拒绝动画
                    startCardRejectAnimation(slot.slotIndex, slot.x, slot.y, slot.width, slot.height, 'waiting');
                    return;
                }
                // 播放派遣音效
                if (typeof Sound !== 'undefined') Sound.playDeploy();
                // 触发战备席CD
                triggerWaitingSlotCD();
                // 从战备席送入轨道
                sendWaitingSlotToTrack(currentPlayer.id, slot.slotIndex);
                return;
            }
        }
        
        // 检查手牌点击
        const hand = currentPlayer.hand;
        const handY = CONFIG.Layout.waitingSlotY + 10;
        const smallCardHeight = 90;
        const handAreaY = handY + smallCardHeight + 20;
        const cardWidth = 100;
        const cardHeight = 120;
        const handSize = CONFIG.MultiPlayer.handSize;
        const startX = (canvas.width - cardWidth * handSize) / 2;
        
        for (let i = 0; i < hand.length; i++) {
            const character = hand[i];
            if (!character) continue;
            
            const cardX = startX + i * cardWidth;
            
            // 检查点击是否在卡片区域内
            if (tx >= cardX + 5 && tx <= cardX + cardWidth - 5 &&
                ty >= handAreaY + 15 && ty <= handAreaY + cardHeight - 5) {
                
                // 检查手牌CD是否结束
                if (!canDeployFromHand(i)) {
                    // CD中，播放错误音效
                    if (typeof Sound !== 'undefined') Sound.playError();
                    return;
                }
                
                // 检查轨道是否已满
                if (!canDeployToTrack()) {
                    // 轨道已满，播放拒绝动画
                    startCardRejectAnimation(i, cardX, handAreaY, cardWidth, cardHeight, 'hand');
                    return;
                }
                
                // 播放泡泡音效（选择角色）
                if (typeof Sound !== 'undefined') Sound.playBubblePop();
                // 触发手牌CD
                triggerHandCardCD(i);
                // 将角色送入轨道
                sendCharacterToTrack(currentPlayer.id, i);
                return;
            }
        }
    }
    
    /**
     * 获取当前轨道上所有玩家的动物总数
     */
    function getTotalTrackAnimals() {
        const players = Player.getPlayers();
        let total = 0;
        for (const player of players) {
            total += player.trackCharacters ? player.trackCharacters.length : 0;
        }
        return total;
    }
    
    /**
     * 检查是否可以上场（轨道未满）
     */
    function canDeployToTrack() {
        const maxAnimals = CONFIG.MultiPlayer.maxTrackAnimals || 5;
        const currentCount = getTotalTrackAnimals();
        return currentCount < maxAnimals;
    }
    
    // 将角色从手牌送入轨道
    function sendCharacterToTrack(playerId, handIndex) {
        const player = Player.getPlayer(playerId);
        if (!player) return;
        
        // 检查轨道是否已满
        if (!canDeployToTrack()) {
            console.log(player.name + ' 无法上场：轨道已满');
            if (typeof Sound !== 'undefined') Sound.playError();
            return;
        }
        
        const character = player.hand[handIndex];
        if (!character) return;
        
        // 获取手牌卡片的实际位置（与 drawMultiPlayerHandArea 中一致）
        const handY = CONFIG.Layout.waitingSlotY + 10;
        const smallCardHeight = 90;
        const handAreaY = handY + smallCardHeight + 35;  // 手牌区Y坐标
        const cardWidth = 100;
        const cardHeight = 120;
        const handSize = CONFIG.MultiPlayer.handSize;
        const startX = (canvas.width - cardWidth * handSize) / 2;
        
        // 记录跳跃起点（手牌卡片中心位置）
        character.jumpStartX = startX + handIndex * cardWidth + cardWidth / 2;
        character.jumpStartY = handAreaY + cardHeight / 2;
        
        // 设置轨道起点作为跳跃终点
        const trackType = TRACK_POINTS.type || 'diamond';
        
        if (trackType === 'triangle') {
            character.targetX = TRACK_POINTS.bottomLeft.x;
            character.targetY = TRACK_POINTS.bottomLeft.y;
        } else if (trackType === 'circle') {
            const startAngle = Math.PI / 2;
            character.targetX = TRACK_POINTS.center.x + Math.cos(startAngle) * TRACK_POINTS.radius;
            character.targetY = TRACK_POINTS.center.y + TRACK_POINTS.baseOffset + Math.sin(startAngle) * TRACK_POINTS.radiusY;
        } else if (trackType === 'hexagon') {
            character.targetX = TRACK_POINTS.hexPoints[0].x;
            character.targetY = TRACK_POINTS.hexPoints[0].y;
        } else {
            // 菱形轨道起点
            character.targetX = TRACK_POINTS.left.x;
            character.targetY = TRACK_POINTS.left.y;
        }
        
        // 设置跳跃起始位置为手牌位置
        character.x = character.jumpStartX;
        character.y = character.jumpStartY;
        
        // 跳跃动画参数
        character.state = 'jumping_to_track';
        character.jumpProgress = 0;
        character.jumpStartTime = Date.now();
        character.jumpDuration = 300;  // 0.3秒
        character.jumpHeight = 120;    // 手牌距离轨道更远，跳跃高度更大
        
        // 轨道相关参数初始化
        character.trackSegment = 0;
        character.segmentProgress = 0;
        character.lastShootPosition = -999;
        
        // 分配唯一动物ID用于分数追踪
        character.animalId = ++animalIdCounter;
        
        // 初始化该动物的分数追踪器
        animalScoreTrackers[character.animalId] = {
            score: 0,
            bounceTime: 0,
            displayTime: 0,
            playerId: playerId
        };
        
        // 从手牌移除
        player.hand.splice(handIndex, 1);
        
        // 添加到场上
        Player.addToTrack(playerId, character);
        
        console.log(player.name, '的角色从手牌跳跃上场，起点:', character.jumpStartX.toFixed(0), character.jumpStartY.toFixed(0));
    }
    
    // 将角色从战备席送入轨道
    function sendWaitingSlotToTrack(playerId, slotIndex) {
        const player = Player.getPlayer(playerId);
        if (!player) return;
        
        // 检查轨道是否已满
        if (!canDeployToTrack()) {
            console.log(player.name + ' 无法从战备席上场：轨道已满');
            if (typeof Sound !== 'undefined') Sound.playError();
            return;
        }
        
        const character = Player.removeFromWaitingSlot(playerId, slotIndex);
        if (!character) return;
        
        // 获取战备席的实际位置（与 drawMultiPlayerHandArea 中一致）
        const handY = CONFIG.Layout.waitingSlotY + 10;
        const smallCardWidth = 70;
        const smallCardHeight = 90;
        const slotSize = CONFIG.MultiPlayer.waitingSlotSize || 3;
        const slotAreaWidth = smallCardWidth * slotSize + 15 * (slotSize - 1) + 40;
        const slotAreaX = (canvas.width - slotAreaWidth) / 2;
        const slotStartX = slotAreaX + 20;
        
        // 记录跳跃起点（战备席卡片中心位置）
        character.jumpStartX = slotStartX + slotIndex * (smallCardWidth + 15) + smallCardWidth / 2;
        character.jumpStartY = handY + smallCardHeight / 2;
        
        // 设置轨道起点作为跳跃终点
        const trackType = TRACK_POINTS.type || 'diamond';
        
        if (trackType === 'triangle') {
            character.targetX = TRACK_POINTS.bottomLeft.x;
            character.targetY = TRACK_POINTS.bottomLeft.y;
        } else if (trackType === 'circle') {
            const startAngle = Math.PI / 2;
            character.targetX = TRACK_POINTS.center.x + Math.cos(startAngle) * TRACK_POINTS.radius;
            character.targetY = TRACK_POINTS.center.y + TRACK_POINTS.baseOffset + Math.sin(startAngle) * TRACK_POINTS.radiusY;
        } else if (trackType === 'hexagon') {
            character.targetX = TRACK_POINTS.hexPoints[0].x;
            character.targetY = TRACK_POINTS.hexPoints[0].y;
        } else {
            // 菱形轨道起点
            character.targetX = TRACK_POINTS.left.x;
            character.targetY = TRACK_POINTS.left.y;
        }
        
        // 设置跳跃起始位置为战备席位置
        character.x = character.jumpStartX;
        character.y = character.jumpStartY;
        
        // 跳跃动画参数
        character.state = 'jumping_to_track';
        character.jumpProgress = 0;
        character.jumpStartTime = Date.now();  // 记录开始时间
        character.jumpDuration = 300;  // 0.3秒 = 300毫秒
        character.jumpHeight = 100;    // 跳跃高度
        
        character.trackSegment = 0;
        character.segmentProgress = 0;
        character.lastShootPosition = -999;
        
        // 分配唯一动物ID用于分数追踪
        character.animalId = ++animalIdCounter;
        
        // 初始化该动物的分数追踪器
        animalScoreTrackers[character.animalId] = {
            score: 0,
            bounceTime: 0,
            displayTime: 0,
            playerId: playerId
        };
        
        // 添加到场上
        Player.addToTrack(playerId, character);
        
        console.log(player.name, '的角色从战备席跳跃上场，起点:', character.jumpStartX.toFixed(0), character.jumpStartY.toFixed(0));
    }
    
    // 为单个玩家生成手牌（从牌库抽取或随机生成）
    function generateHandForPlayer(player) {
        const deckEnabled = CONFIG.MultiPlayer.deck && CONFIG.MultiPlayer.deck.enabled;
        const handSize = CONFIG.MultiPlayer.handSize;
        
        if (deckEnabled) {
            // 从牌库抽取
            drawHandFromDeck(player, handSize);
        } else {
            // 旧逻辑：随机生成
            const colorCounts = Grid.getColorCounts();
            const colors = Object.keys(colorCounts);
            
            for (let i = 0; i < handSize; i++) {
                const color = colors[Math.floor(Math.random() * colors.length)];
                const ammo = Math.floor(Math.random() * (CONFIG.Pig.maxAmmo - CONFIG.Pig.minAmmo + 1)) + CONFIG.Pig.minAmmo;
                
                const character = new Pig(0, 0, color, ammo);
                character.setSpecies(player.species);  // 设置物种并更新身体颜色
                character.ownerId = player.id;
                character.state = 'hand';
                
                player.hand.push(character);
            }
        }
    }
    
    // 更新多人模式的场上角色
    function updateMultiPlayerCharacters() {
        const players = Player.getPlayers();
        
        for (const player of players) {
            for (let i = player.trackCharacters.length - 1; i >= 0; i--) {
                const character = player.trackCharacters[i];
                character.update();
                
                if (character.state === 'dead') {
                    // 角色死亡（没弹药了），移入弃牌区（变灰）
                    player.trackCharacters.splice(i, 1);
                    Player.addToDiscardPile(player.id, character, 'empty');
                } else if (character.state === 'returning') {
                    // 角色走完一圈，还有弹药，尝试回到战备席
                    player.trackCharacters.splice(i, 1);
                    
                    // 尝试添加到战备席（如果满了会自动移入弃牌区）
                    const success = Player.addToWaitingSlot(player.id, character);
                    
                    // 如果战备席已满（溢出），显示扣分飘字
                    if (!success) {
                        const penalty = CONFIG.MultiPlayer.overflowPenalty || 40;
                        // 在战备席位置显示扣分飘字
                        const slotY = CONFIG.Layout.waitingSlotY + 50;
                        addScorePopup(canvas.width / 2, slotY, -penalty, 'penalty');
                    }
                }
            }
        }
        
        // 检查是否所有方块都被消除
        if (Grid.isCleared()) {
            endMultiPlayerGame();
        }
    }
    
    /**
     * 更新发牌动画
     */
    function updateDealingAnimations(dt) {
        for (let i = dealingAnimations.length - 1; i >= 0; i--) {
            const anim = dealingAnimations[i];
            
            anim.elapsed += dt;
            
            // 延迟处理
            if (anim.elapsed < anim.delay) continue;
            
            // 计算动画进度
            const activeTime = anim.elapsed - anim.delay;
            anim.progress = Math.min(1, activeTime / anim.duration);
            
            // 缓动函数（easeOutBack - 有弹性效果）
            const easeOutBack = function(t) {
                const c1 = 1.70158;
                const c3 = c1 + 1;
                return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
            };
            
            const easedProgress = easeOutBack(anim.progress);
            
            // 更新位置
            anim.currentX = anim.startX + (anim.targetX - anim.startX) * easedProgress;
            anim.currentY = anim.startY + (anim.targetY - anim.startY) * easedProgress;
            
            // 更新缩放（从0.3到1）
            anim.scale = 0.3 + 0.7 * easedProgress;
            
            // 更新旋转（逐渐归零）
            anim.rotation = anim.rotation * (1 - easedProgress);
            
            // 动画完成
            if (anim.progress >= 1 && !anim.added) {
                anim.added = true;
                anim.player.hand.push(anim.character);
                
                // 播放落地音效
                if (typeof Sound !== 'undefined') {
                    Sound.playBubblePop();
                }
                
                // 移除动画
                dealingAnimations.splice(i, 1);
            }
        }
    }
    
    /**
     * 绘制发牌动画
     */
    function drawDealingAnimations(ctx) {
        const ui = CONFIG.UI;
        
        dealingAnimations.forEach(function(anim) {
            if (anim.elapsed < anim.delay) return;  // 还在延迟中
            
            ctx.save();
            
            // 移动到当前位置
            ctx.translate(anim.currentX, anim.currentY);
            ctx.rotate(anim.rotation);
            ctx.scale(anim.scale, anim.scale);
            
            // 绘制卡牌
            const cardWidth = 100;
            const cardHeight = 120;
            const halfW = cardWidth / 2;
            const halfH = cardHeight / 2;
            
            // 卡牌阴影
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = 15 * anim.scale;
            ctx.shadowOffsetY = 5 * anim.scale;
            
            // 卡牌背景
            ctx.fillStyle = anim.character.color || '#888888';
            Utils.drawRoundRect(ctx, -halfW, -halfH, cardWidth, cardHeight, 12, ctx.fillStyle, false);
            
            // 卡牌高光
            const gradient = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
            gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
            gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
            ctx.fillStyle = gradient;
            Utils.drawRoundRect(ctx, -halfW, -halfH, cardWidth, cardHeight, 12, ctx.fillStyle, false);
            
            // 卡牌边框
            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 2;
            Utils.drawRoundRect(ctx, -halfW, -halfH, cardWidth, cardHeight, 12, null, ctx.strokeStyle);
            
            // 动物图标
            ctx.fillStyle = 'white';
            ctx.font = '36px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const animalIcon = getAnimalEmojiBySpecies(anim.player.species);
            ctx.fillText(animalIcon, 0, -10);
            
            // 弹药数
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            Utils.drawRoundRect(ctx, -30, halfH - 35, 60, 24, 6, ctx.fillStyle, false);
            ctx.fillStyle = '#FFD54F';
            ctx.font = 'bold 14px ' + ui.fontFamily;
            ctx.fillText('💎' + (anim.character.ammo || 0), 0, halfH - 23);
            
            ctx.restore();
        });
    }
    
    // ==================== 卡牌拒绝动画（轨道满时的摇头反馈） ====================
    
    /**
     * 开始卡牌拒绝动画
     * @param {number} index - 卡牌索引
     * @param {number} x - 卡牌原始X坐标
     * @param {number} y - 卡牌原始Y坐标
     * @param {number} width - 卡牌宽度
     * @param {number} height - 卡牌高度
     * @param {string} type - 'hand' 或 'waiting'
     */
    function startCardRejectAnimation(index, x, y, width, height, type) {
        // 检查是否已经有该卡牌的动画在播放
        const existing = cardRejectAnimations.find(a => a.index === index && a.type === type);
        if (existing) return;
        
        // 播放错误音效
        if (typeof Sound !== 'undefined') Sound.playError();
        
        cardRejectAnimations.push({
            index: index,
            type: type,
            originalX: x,
            originalY: y,
            width: width,
            height: height,
            elapsed: 0,
            duration: 500,  // 动画总时长 500ms
            phase: 'up',    // 阶段：up（向上滑出）-> shake（摇头）-> down（回落）
            offsetX: 0,
            offsetY: 0
        });
    }
    
    /**
     * 更新卡牌拒绝动画
     */
    function updateCardRejectAnimations(dt) {
        for (let i = cardRejectAnimations.length - 1; i >= 0; i--) {
            const anim = cardRejectAnimations[i];
            anim.elapsed += dt;
            
            const progress = Math.min(1, anim.elapsed / anim.duration);
            
            if (progress < 0.2) {
                // 阶段1：向上滑出 (0-20%)
                const upProgress = progress / 0.2;
                const easeOut = 1 - Math.pow(1 - upProgress, 2);
                anim.offsetY = -25 * easeOut;  // 向上滑出25px
                anim.offsetX = 0;
            } else if (progress < 0.7) {
                // 阶段2：摇头效果 (20-70%)
                const shakeProgress = (progress - 0.2) / 0.5;
                // 使用正弦波产生左右摇摆效果，逐渐衰减
                const shakeIntensity = 12 * (1 - shakeProgress);  // 摇摆幅度逐渐减小
                const shakeFrequency = 4;  // 摇摆频率
                anim.offsetX = Math.sin(shakeProgress * Math.PI * shakeFrequency * 2) * shakeIntensity;
                anim.offsetY = -25;  // 保持在上方
            } else {
                // 阶段3：回落 (70-100%)
                const downProgress = (progress - 0.7) / 0.3;
                const easeIn = Math.pow(downProgress, 2);
                anim.offsetY = -25 * (1 - easeIn);  // 从-25px回到0
                anim.offsetX = 0;
            }
            
            // 动画完成，移除
            if (anim.elapsed >= anim.duration) {
                cardRejectAnimations.splice(i, 1);
            }
        }
    }
    
    /**
     * 获取卡牌的拒绝动画偏移（用于绘制时应用）
     * @returns {object|null} 包含offsetX和offsetY的对象，如果没有动画返回null
     */
    function getCardRejectOffset(index, type) {
        const anim = cardRejectAnimations.find(a => a.index === index && a.type === type);
        if (anim) {
            return { offsetX: anim.offsetX, offsetY: anim.offsetY, progress: anim.elapsed / anim.duration };
        }
        return null;
    }
    
    // ==================== 卡牌飞行动画系统 ====================
    
    /**
     * 创建卡牌飞行动画（用于各种卡牌移动场景）
     * @param startX 起始X坐标
     * @param startY 起始Y坐标
     * @param endX 目标X坐标
     * @param endY 目标Y坐标
     * @param cardData 卡牌数据 { color, ammo, species }
     * @param type 动画类型 'toDiscard' | 'toDeck' | 'toHand'
     * @param onComplete 动画完成回调
     * @param delay 延迟时间（毫秒）
     */
    function startCardFlyAnimation(startX, startY, endX, endY, cardData, type, onComplete, delay) {
        // 播放对应音效
        if (typeof Sound !== 'undefined') {
            if (type === 'toDiscard') {
                Sound.playBubblePop();
            } else {
                Sound.playButtonClick();
            }
        }
        
        cardFlyAnimations.push({
            startX: startX,
            startY: startY,
            endX: endX,
            endY: endY,
            currentX: startX,
            currentY: startY,
            cardData: cardData,
            type: type,
            elapsed: 0,
            delay: delay || 0,
            duration: 400,  // 动画持续时间
            onComplete: onComplete,
            scale: 1,
            rotation: 0,
            alpha: 1
        });
    }
    
    /**
     * 更新卡牌飞行动画
     */
    function updateCardFlyAnimations(dt) {
        for (let i = cardFlyAnimations.length - 1; i >= 0; i--) {
            const anim = cardFlyAnimations[i];
            
            anim.elapsed += dt;
            
            // 延迟处理
            if (anim.elapsed < anim.delay) continue;
            
            const activeTime = anim.elapsed - anim.delay;
            const progress = Math.min(1, activeTime / anim.duration);
            
            // 使用缓动函数
            const easeProgress = easeOutBack(progress);
            
            // 计算当前位置
            anim.currentX = anim.startX + (anim.endX - anim.startX) * easeProgress;
            anim.currentY = anim.startY + (anim.endY - anim.startY) * easeProgress;
            
            // 缩放和旋转效果
            if (anim.type === 'toDiscard') {
                // 移入弃牌区：逐渐缩小并旋转
                anim.scale = 1 - progress * 0.3;
                anim.rotation = progress * 0.2;  // 轻微旋转
                anim.alpha = 1 - progress * 0.2;
            } else {
                // 其他动画：弹跳效果
                anim.scale = 1 + Math.sin(progress * Math.PI) * 0.1;
                anim.rotation = 0;
                anim.alpha = 1;
            }
            
            // 动画完成
            if (progress >= 1) {
                if (anim.onComplete) {
                    anim.onComplete(anim.cardData);
                }
                cardFlyAnimations.splice(i, 1);
            }
        }
    }
    
    /**
     * 绘制卡牌飞行动画
     */
    function drawCardFlyAnimations(ctx) {
        const ui = CONFIG.UI;
        
        cardFlyAnimations.forEach(function(anim) {
            if (anim.elapsed < anim.delay) return;  // 还在延迟中
            
            ctx.save();
            ctx.globalAlpha = anim.alpha;
            
            // 移动到卡牌中心位置
            ctx.translate(anim.currentX, anim.currentY);
            ctx.rotate(anim.rotation);
            ctx.scale(anim.scale, anim.scale);
            
            // 绘制卡牌背景
            const cardW = 60;
            const cardH = 75;
            const cardColor = anim.cardData.color || '#888888';
            
            // 卡牌阴影
            ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetX = 3;
            ctx.shadowOffsetY = 3;
            
            // 卡牌背景
            ctx.fillStyle = cardColor;
            Utils.drawRoundRect(ctx, -cardW/2, -cardH/2, cardW, cardH, 6, cardColor, false);
            
            // 高光
            const highlight = ctx.createLinearGradient(-cardW/2, -cardH/2, -cardW/2, cardH/2);
            highlight.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
            highlight.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
            highlight.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
            ctx.fillStyle = highlight;
            Utils.drawRoundRect(ctx, -cardW/2, -cardH/2, cardW, cardH, 6, highlight, false);
            
            // 边框
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 2;
            Utils.drawRoundRect(ctx, -cardW/2, -cardH/2, cardW, cardH, 6, null, ctx.strokeStyle);
            
            // 绘制动物图标
            if (anim.cardData.species) {
                const emoji = getAnimalEmojiBySpecies(anim.cardData.species);
                ctx.font = '24px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = 'white';
                ctx.fillText(emoji, 0, -5);
            }
            
            // 子弹数
            if (anim.cardData.ammo !== undefined) {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                Utils.drawRoundRect(ctx, -20, cardH/2 - 20, 40, 16, 4, ctx.fillStyle, false);
                ctx.fillStyle = '#FFD700';
                ctx.font = 'bold 10px ' + ui.fontFamily;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('×' + anim.cardData.ammo, 0, cardH/2 - 12);
            }
            
            // 移入弃牌区时添加灰色效果
            if (anim.type === 'toDiscard') {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
                Utils.drawRoundRect(ctx, -cardW/2, -cardH/2, cardW, cardH, 6, ctx.fillStyle, false);
            }
            
            ctx.restore();
        });
    }
    
    /**
     * 缓动函数 - easeOutBack
     */
    function easeOutBack(x) {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    
    // ==================== 上阵CD系统函数 ====================
    
    /**
     * 更新所有CD冷却时间
     */
    function updateDeployCooldowns(dt) {
        // 更新战备席共享CD
        if (waitingSlotCD > 0) {
            waitingSlotCD = Math.max(0, waitingSlotCD - dt);
        }
        
        // 更新手牌区各格子CD
        for (let i = 0; i < handCardCDs.length; i++) {
            if (handCardCDs[i] > 0) {
                handCardCDs[i] = Math.max(0, handCardCDs[i] - dt);
            }
        }
    }
    
    /**
     * 检查战备席是否可以派遣（CD是否结束）
     */
    function canDeployFromWaitingSlot() {
        return waitingSlotCD <= 0;
    }
    
    /**
     * 检查指定手牌格子是否可以派遣
     */
    function canDeployFromHand(handIndex) {
        if (handIndex < 0 || handIndex >= handCardCDs.length) return true;
        return handCardCDs[handIndex] <= 0;
    }
    
    /**
     * 触发战备席CD（任意卡牌上阵后调用）
     */
    function triggerWaitingSlotCD() {
        waitingSlotCD = DEPLOY_CD_TIME;
    }
    
    /**
     * 触发手牌格子CD
     */
    function triggerHandCardCD(handIndex) {
        if (handIndex >= 0 && handIndex < handCardCDs.length) {
            handCardCDs[handIndex] = DEPLOY_CD_TIME;
        }
    }
    
    /**
     * 获取战备席CD进度（0-1，0表示CD完成，1表示刚开始CD）
     */
    function getWaitingSlotCDProgress() {
        return waitingSlotCD / DEPLOY_CD_TIME;
    }
    
    /**
     * 获取手牌格子CD进度
     */
    function getHandCardCDProgress(handIndex) {
        if (handIndex < 0 || handIndex >= handCardCDs.length) return 0;
        return handCardCDs[handIndex] / DEPLOY_CD_TIME;
    }
    
    /**
     * 重置所有CD（关卡开始时调用）
     */
    function resetAllCooldowns() {
        waitingSlotCD = 0;
        handCardCDs = [0, 0, 0];
    }
    
    /**
     * 绘制CD遮罩效果
     * @param ctx 画布上下文
     * @param x 左上角X坐标
     * @param y 左上角Y坐标
     * @param width 宽度
     * @param height 高度
     * @param progress CD进度（0-1，1表示刚开始CD，0表示CD结束）
     * @param borderRadius 圆角半径
     */
    function drawCDOverlay(ctx, x, y, width, height, progress, borderRadius) {
        ctx.save();
        
        // 1. 半透明黑色遮罩
        ctx.fillStyle = `rgba(0, 0, 0, ${0.5 * progress})`;
        Utils.drawRoundRect(ctx, x, y, width, height, borderRadius, ctx.fillStyle, false);
        
        // 2. 扫描式冷却动画（从上往下消失）
        // 创建裁剪区域（只显示CD中的部分）
        ctx.beginPath();
        const clipHeight = height * progress;
        ctx.roundRect(x, y, width, clipHeight, borderRadius);
        ctx.clip();
        
        // 冷却中的部分显示深色
        ctx.fillStyle = 'rgba(100, 100, 100, 0.6)';
        Utils.drawRoundRect(ctx, x, y, width, height, borderRadius, ctx.fillStyle, false);
        
        // 绘制CD边界线（冷却边界发光效果）
        if (progress > 0.05 && progress < 0.95) {
            ctx.restore();
            ctx.save();
            
            const lineY = y + clipHeight;
            const gradient = ctx.createLinearGradient(x, lineY - 5, x, lineY + 5);
            gradient.addColorStop(0, 'rgba(255, 200, 100, 0)');
            gradient.addColorStop(0.5, 'rgba(255, 200, 100, 0.8)');
            gradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
            
            ctx.strokeStyle = gradient;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x + 5, lineY);
            ctx.lineTo(x + width - 5, lineY);
            ctx.stroke();
        }
        
        ctx.restore();
        
        // 3. 显示CD文字（可选）
        if (progress > 0.1) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('CD', x + width / 2, y + height / 2);
        }
    }
    
    /**
     * 检查并执行自动补牌（手牌为空时）
     */
    function checkAutoRefill(dt) {
        if (!hasAutoDrawn) return;  // 初始抽牌还未完成
        if (isCountingDown) return;  // 倒计时中
        if (dealingAnimations.length > 0) return;  // 有发牌动画进行中
        
        // 冷却处理
        if (autoRefillCooldown > 0) {
            autoRefillCooldown -= dt;
            return;
        }
        
        const currentPlayer = Player.getPlayerByIndex(0);  // 玩家1
        if (!currentPlayer) return;
        
        // 检查手牌是否为空
        if (currentPlayer.hand.length === 0) {
            const deckCount = Player.getDeckCount(currentPlayer.id);
            
            if (deckCount > 0) {
                console.log(currentPlayer.name + ' 手牌为空，自动从牌库抽取...');
                
                const drawCount = Math.min(CONFIG.MultiPlayer.handSize, deckCount);
                drawHandFromDeck(currentPlayer, drawCount, true);  // 带动画
                
                // 设置冷却，避免频繁触发
                autoRefillCooldown = 1000;
            } else {
                console.log(currentPlayer.name + ' 牌库也为空，无法补牌');
            }
        }
    }

    // 多人模式游戏结束
    function endMultiPlayerGame() {
        isVictory = true;
        isGameOver = false;
        showingVictoryDialog = true;
        Player.pauseTimer();
        
        // 播放胜利音效
        if (typeof Sound !== 'undefined') Sound.playVictory();
        
        console.log('多人游戏结束');
        const result = Player.getWinner();
        if (result.tie) {
            console.log('平局！', result.tied.length, '名玩家得分相同:', result.winner.score);
        } else {
            console.log('获胜者:', result.winner.name, '得分:', result.winner.score);
        }
    }
    
    /**
     * 多人模式得分（方块被消除时调用）
     * @param playerId 玩家ID
     * @param score 得分（根据方块层级计算）
     * @param layer 方块层级（用于显示得分特效）
     * @param x 方块X坐标（可选，用于飘字）
     * @param y 方块Y坐标（可选，用于飘字）
     */
    function onBlockDestroyedMultiPlayer(playerId, score, layer, x, y) {
        if (!CONFIG.MultiPlayer.enabled) return;
        
        // 播放方块消除音效
        if (typeof Sound !== 'undefined') Sound.playBlockDestroy();
        
        // 使用传入的层级分数，如果没有则使用默认值
        const points = score || CONFIG.MultiPlayer.scorePerBlock || 10;
        Player.addScore(playerId, points);
        
        // 高层级方块消除时播放得分音效
        if (layer && layer > 1 && typeof Sound !== 'undefined') {
            Sound.playScore();
        }
        
        // 找到当前正在射击的动物（轨道上该玩家的活动角色）
        const player = Player.getPlayer(playerId);
        let shootingAnimal = null;
        if (player && player.trackCharacters) {
            // 找到正在轨道上移动并射击的动物
            shootingAnimal = player.trackCharacters.find(c => 
                c.state === 'track' && c.animalId
            );
        }
        
        if (shootingAnimal && shootingAnimal.animalId) {
            // 累加分数到该动物的追踪器
            const tracker = animalScoreTrackers[shootingAnimal.animalId];
            if (tracker) {
                tracker.score += points;
                tracker.bounceTime = 200;  // 200ms跳动效果
                tracker.displayTime = SCORE_TRACKER_DURATION;
            }
            
            // 记录该玩家的连击（关联动物）
            registerHit(playerId, shootingAnimal.animalId);
        } else {
            // 没找到动物时使用旧的飘字方式
            const popupX = x || canvas.width / 2;
            const popupY = y || CONFIG.Isometric.centerY;
            addScorePopup(popupX, popupY, points, 'score');
            registerHit(playerId, null);
        }
    }

    function sendToTrack(pig) {
        pig.state = 'moving_to_track';
        
        // 根据轨道类型设置起点
        const trackType = TRACK_POINTS.type || 'diamond';
        
        if (trackType === 'triangle') {
            // 三角形起点：左下角
            pig.targetX = TRACK_POINTS.bottomLeft.x;
            pig.targetY = TRACK_POINTS.bottomLeft.y;
        } else if (trackType === 'circle') {
            // 圆形起点：底部（角度 = π/2，即正下方）
            const startAngle = Math.PI / 2;
            pig.targetX = TRACK_POINTS.center.x + Math.cos(startAngle) * TRACK_POINTS.radius;
            pig.targetY = TRACK_POINTS.center.y + TRACK_POINTS.baseOffset + Math.sin(startAngle) * TRACK_POINTS.radiusY;
        } else {
            // 菱形起点：左下角
            pig.targetX = TRACK_POINTS.left.x;
            pig.targetY = TRACK_POINTS.bottom.y;
        }
        
        trackPigs.push(pig);
    }

    function tryReturnToWaiting(pig) {
        for (let i = 0; i < 5; i++) {
            if (waitingSlots[i] === null) {
                waitingSlots[i] = pig;
                pig.targetX = SLOT_POSITIONS[i].x;
                pig.targetY = SLOT_POSITIONS[i].y;
                return true;
            }
        }
        return false;
    }

    function spawnBullet(x, y, dir, color) {
        const bullet = {
            x: x, 
            y: y - CONFIG.Pig.height,
            dir: dir,
            color: color,
            life: 15,
            startX: x,
            startY: y - CONFIG.Pig.height
        };
        
        // 圆形轨道子弹：计算朝向圆心的方向
        if (dir === 20) {
            const tp = TRACK_POINTS;
            const toCenter = Math.atan2(tp.center.y - y, tp.center.x - x);
            bullet.dx = Math.cos(toCenter);
            bullet.dy = Math.sin(toCenter) * 0.5; // 等轴测压缩
        }
        
        // 六边形轨道子弹：计算朝向中心的方向
        if (dir >= 30 && dir < 40) {
            const tp = TRACK_POINTS;
            const toCenter = Math.atan2(tp.center.y - y, tp.center.x - x);
            bullet.dx = Math.cos(toCenter);
            bullet.dy = Math.sin(toCenter) * 0.5; // 等轴测压缩
        }
        
        bullets.push(bullet);
    }
    
    // 带方向向量的子弹生成（用于三角形等需要精确方向的轨道）
    function spawnBulletWithDirection(x, y, dirX, dirY, color) {
        const bullet = {
            x: x, 
            y: y - CONFIG.Pig.height,
            dir: 100, // 特殊标记：使用自定义方向
            dx: dirX,
            dy: dirY,
            color: color,
            life: 15,
            startX: x,
            startY: y - CONFIG.Pig.height
        };
        
        bullets.push(bullet);
    }

    function updateBullets() {
        const speed = CONFIG.Bullet.speed;
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            
            if (b.dir < 10) {
                // 菱形轨道子弹方向
                if (b.dir === 0) {
                    b.x += speed * 0.5;
                    b.y -= speed * 0.25;
                } else if (b.dir === 1) {
                    b.x -= speed * 0.5;
                    b.y -= speed * 0.25;
                } else if (b.dir === 2) {
                    b.x -= speed * 0.5;
                    b.y += speed * 0.25;
                } else if (b.dir === 3) {
                    b.x += speed * 0.5;
                    b.y += speed * 0.25;
                }
            } else if (b.dir >= 10 && b.dir < 20) {
                // 三角形轨道子弹方向 (dir - 10 = 实际方向)
                const triDir = b.dir - 10;
                if (triDir === 0) { // 底边向上
                    b.y -= speed * 0.4;
                } else if (triDir === 1) { // 右边向左下
                    b.x -= speed * 0.4;
                    b.y += speed * 0.2;
                } else { // 左边向右下
                    b.x += speed * 0.4;
                    b.y += speed * 0.2;
                }
            } else if (b.dir === 20) {
                // 圆形轨道子弹：朝向圆心
                b.x += b.dx * speed * 0.6;
                b.y += b.dy * speed * 0.6;
            } else if (b.dir >= 30 && b.dir < 40) {
                // 六边形轨道子弹：朝向中心
                b.x += b.dx * speed * 0.6;
                b.y += b.dy * speed * 0.6;
            } else if (b.dir === 100) {
                // 自定义方向子弹（三角形等）：使用预计算的方向向量
                b.x += b.dx * speed * 0.6;
                b.y += b.dy * speed * 0.6;
            }
            
            b.life--;
            if (b.life <= 0) {
                bullets.splice(i, 1);
            }
        }
    }

    function draw() {
        drawBackground(ctx);
        
        // 绘制顶部UI（在背景之上）
        drawTopUI(ctx);
        
        // 绘制分隔线
        drawDivider(ctx, CONFIG.UI.topBarHeight);
        
        drawIsoTrack(ctx);
        
        // 绘制轨道动物数量提示（多人模式）
        if (CONFIG.MultiPlayer.enabled) {
            drawTrackCountIndicator(ctx);
        }
        
        // 绘制网格（包含方块）
        Grid.update(ctx);
        
        // 绘制子弹特效（拖尾和粒子）
        drawBulletEffects(ctx);

        // 绘制子弹
        bullets.forEach(b => {
            // 子弹颜色（使用动物颜色）
            const bulletColor = b.color || '#FFFFFF';
            
            // 将颜色转换为安全的半透明格式（处理HSL等特殊颜色）
            let semiTransparentColor;
            if (bulletColor.startsWith('hsl')) {
                // HSL颜色使用hsla格式
                semiTransparentColor = bulletColor.replace('hsl', 'hsla').replace(')', ', 0.5)');
            } else if (bulletColor.startsWith('#') && bulletColor.length === 7) {
                // 十六进制颜色添加透明度
                semiTransparentColor = bulletColor + '80';
            } else {
                semiTransparentColor = 'rgba(255, 255, 255, 0.5)';
            }
            
            // 外部光晕（使用子弹颜色）
            const gradient = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, CONFIG.Bullet.radius * 3);
            gradient.addColorStop(0, bulletColor);
            gradient.addColorStop(0.5, semiTransparentColor);
            gradient.addColorStop(1, 'transparent');
            ctx.beginPath();
            ctx.arc(b.x, b.y, CONFIG.Bullet.radius * 3, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();
            
            // 子弹核心（使用子弹颜色，稍微亮一点）
            ctx.beginPath();
            ctx.arc(b.x, b.y, CONFIG.Bullet.radius, 0, Math.PI * 2);
            ctx.fillStyle = bulletColor;
            ctx.fill();
            
            // 高光点（白色，增加立体感）
            ctx.beginPath();
            ctx.arc(b.x - CONFIG.Bullet.radius * 0.3, b.y - CONFIG.Bullet.radius * 0.3, CONFIG.Bullet.radius * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fill();
        });

        // 绘制分隔线（消除区与操作区之间）
        drawDivider(ctx, CONFIG.Layout.waitingSlotY - 60);
        
        // 多人模式：使用不同的底部UI
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        if (CONFIG.MultiPlayer.enabled && currentLevel.multiPlayer) {
            drawMultiPlayerBottomUI(ctx);
            
            // 绘制发牌动画（在手牌区之上）
            drawDealingAnimations(ctx);
            
            // 绘制卡牌飞行动画
            drawCardFlyAnimations(ctx);
            
            drawMultiPlayerCharacters(ctx);
            
            // 绘制道具门
            drawGates(ctx);
            
            // 道具UI已整合到底部战备席+道具区（紫色大道具区域）
            // drawItemsUI(ctx); // 已删除重复的小道具区域
            
            // 如果正在拖拽道具，绘制预览
            if (isDraggingItem) {
                drawDragPreview(ctx);
            }
            
            // 绘制牌库面板（覆盖在所有UI之上）
            const currentPlayer = Player.getCurrent();
            if (currentPlayer) {
                drawDeckPanel(ctx, currentPlayer);
                drawDiscardPanel(ctx, currentPlayer);
            }
            
            // 绘制动物分数和连击（跟随动物）
            drawAnimalScoreAndCombo(ctx);
            
            // 绘制分数飘字（最上层）
            drawScorePopups(ctx);
            
            // 绘制连击显示（备用：动物不在场时）
            drawComboDisplay(ctx);
        } else {
            drawSlots3D(ctx);
            drawFeederArea(ctx);
            
            // 绘制猪
            const allPigs = [];
            for (let col = 0; col < 3; col++) {
                feeders[col].forEach(p => allPigs.push(p));
            }
            waitingSlots.forEach(p => { if(p) allPigs.push(p); });
            trackPigs.forEach(p => allPigs.push(p));
            
            allPigs.sort((a, b) => a.y - b.y);
            allPigs.forEach(p => p.draw(ctx));
        }
        
        // 加速模式提示
        if (isSpeedUpMode && !isVictory && !isGameOver) {
            drawSpeedUpIndicator(ctx);
        }
        
        if (isGameOver || isVictory) {
            drawEndScreen(ctx);
        }
        
        // 关卡选择页面
        if (showingLevelSelect) {
            drawLevelSelectScreen(ctx);
        }
        
        // 设置页面
        if (showingSettings) {
            drawSettingsScreen(ctx);
        }
        
        // AI配置面板
        drawAIConfigPanel(ctx);
        
        // 开场倒计时
        drawCountdown(ctx);
        
        // 游戏开始前配置界面（最顶层）
        drawPreGameConfig(ctx);
    }
    
    function drawBackground(ctx) {
        // 使用配置的背景渐变色
        const bg = CONFIG.Background || { topColor: '#5a5060', bottomColor: '#3a3040' };
        const topColor = bg.topColor || '#5a5060';
        const bottomColor = bg.bottomColor || '#3a3040';
        
        const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.Screen.height);
        gradient.addColorStop(0, topColor);           // 顶部颜色
        gradient.addColorStop(0.5, blendColors(topColor, bottomColor, 0.5));  // 中间过渡
        gradient.addColorStop(1, bottomColor);        // 底部颜色
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 卡通风格：柔和的暖色圆形装饰
        ctx.globalAlpha = 0.06;
        for (let i = 0; i < 8; i++) {
            const x = (i * 197 + 50) % canvas.width;
            const y = (i * 163 + 100) % (canvas.height * 0.6);
            const radius = 40 + (i % 3) * 20;
            
            ctx.fillStyle = '#a08a90';  // 暖粉灰色
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        
        // 底部暖色渐变
        const bottomGradient = ctx.createLinearGradient(0, canvas.height - 200, 0, canvas.height);
        bottomGradient.addColorStop(0, 'transparent');
        bottomGradient.addColorStop(1, 'rgba(80, 50, 60, 0.4)');  // 暖色底部
        ctx.fillStyle = bottomGradient;
        ctx.fillRect(0, canvas.height - 200, canvas.width, 200);
    }
    
    // 绘制顶部UI栏
    function drawTopUI(ctx) {
        const ui = CONFIG.UI;
        const topHeight = ui.topBarHeight;
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        
        // 顶部栏背景
        const topGradient = ctx.createLinearGradient(0, 0, 0, topHeight);
        topGradient.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
        topGradient.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
        ctx.fillStyle = topGradient;
        ctx.fillRect(0, 0, canvas.width, topHeight);
        
        // 多人模式：使用不同的顶部UI
        if (CONFIG.MultiPlayer.enabled && currentLevel.multiPlayer) {
            drawMultiPlayerTopUI(ctx);
            return;
        }
        
        // 关卡标签
        ctx.fillStyle = ui.accentColor;
        ctx.font = 'bold 14px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`第 ${currentLevel.id} 关`, 20, 18);
        
        // 关卡名称
        ctx.fillStyle = 'white';
        ctx.font = 'bold 20px ' + ui.fontFamily;
        ctx.fillText(currentLevel.name, 20, 40);
        
        // 设置按钮（齿轮图标）
        drawSettingsButton(ctx);
        
        // 加速模式开关按钮
        drawSpeedToggleButton(ctx);
        
        // 关卡进度指示器（右上角，移到加速按钮左边）
        ctx.textAlign = 'right';
        ctx.fillStyle = ui.secondaryColor;
        ctx.font = '14px ' + ui.fontFamily;
        ctx.fillText(`${currentLevelIndex + 1} / ${CONFIG.Levels.length}`, SPEED_TOGGLE_BUTTON.x - 15, 28);
        
        // 进度条
        const currentBlocks = Grid.getTotalBlocks();
        const progress = initialBlocks > 0 ? 1 - (currentBlocks / initialBlocks) : 0;
        
        const barX = 20;
        const barY = 55;
        const barWidth = canvas.width - 40;
        const barHeight = 12;
        
        // 进度条背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        Utils.drawRoundRect(ctx, barX, barY, barWidth, barHeight, 6, 'rgba(0, 0, 0, 0.5)', false);
        
        // 进度条边框
        ctx.strokeStyle = 'rgba(0, 217, 255, 0.3)';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, barX, barY, barWidth, barHeight, 6, null, 'rgba(0, 217, 255, 0.3)');
        
        // 进度条填充（渐变）
        if (progress > 0) {
            const progressGradient = ctx.createLinearGradient(barX, 0, barX + barWidth * progress, 0);
            progressGradient.addColorStop(0, ui.accentColor);
            progressGradient.addColorStop(1, ui.successColor);
            Utils.drawRoundRect(ctx, barX, barY, Math.max(12, barWidth * progress), barHeight, 6, progressGradient, false);
        }
        
        // 进度百分比
        ctx.fillStyle = 'white';
        ctx.font = 'bold 11px ' + ui.fontFamily;
        ctx.textAlign = 'right';
        ctx.fillText(Math.floor(progress * 100) + '%', barX + barWidth - 5, barY + barHeight / 2 + 1);
        
        // 统计信息行
        const statsY = 85;
        
        // 剩余方块
        ctx.fillStyle = ui.secondaryColor;
        ctx.font = '14px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText('🧱', 25, statsY);
        ctx.fillStyle = 'white';
        ctx.fillText(currentBlocks + ' 方块', 50, statsY);
        
        // 剩余小猪
        let remainingPigs = pigQueue.length;
        for (let col = 0; col < 3; col++) {
            remainingPigs += feeders[col].length;
        }
        for (let i = 0; i < 5; i++) {
            if (waitingSlots[i]) remainingPigs++;
        }
        remainingPigs += trackPigs.length;
        
        ctx.textAlign = 'right';
        ctx.fillStyle = remainingPigs > 5 ? 'white' : ui.dangerColor;
        ctx.fillText(remainingPigs + ' 小猪', canvas.width - 50, statsY);
        ctx.fillStyle = ui.secondaryColor;
        ctx.fillText('🐷', canvas.width - 20, statsY);
    }
    
    // 多人模式顶部UI（优化版 - 使用配置参数）
    function drawMultiPlayerTopUI(ctx) {
        const ui = CONFIG.UI;
        const tb = ui.TopBar || {};  // 顶部栏配置
        const scoreRow = tb.scoreRow || {};
        const progressBar = tb.progressBar || {};
        const players = Player.getPlayers();
        
        // 设置按钮
        drawSettingsButton(ctx);
        
        // ========== 第一行：玩家分数 ==========
        const scoreY = scoreRow.y || 28;
        const p1BoxW = scoreRow.player1BoxWidth || 140;
        const p1BoxH = scoreRow.player1BoxHeight || 36;
        const p1FontSize = scoreRow.player1FontSize || 22;
        const p1IconSize = scoreRow.player1IconSize || 22;
        
        // 玩家1分数（突出显示，左侧）
        const player1 = players[0];
        ctx.fillStyle = 'rgba(0, 217, 255, 0.15)';
        Utils.drawRoundRect(ctx, 15, scoreY - p1BoxH/2, p1BoxW, p1BoxH, 10, ctx.fillStyle, false);
        ctx.strokeStyle = ui.accentColor;
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, 15, scoreY - p1BoxH/2, p1BoxW, p1BoxH, 10, null, ui.accentColor);
        
        ctx.font = p1IconSize + 'px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(player1.icon, 24, scoreY);
        
        ctx.fillStyle = ui.accentColor;
        ctx.font = 'bold ' + p1FontSize + 'px ' + ui.fontFamily;
        ctx.fillText(player1.score + '分', 52, scoreY);
        
        // 玩家2和玩家3分数（中间）
        const otherStartX = scoreRow.otherStartX || 165;
        const otherBoxW = scoreRow.otherBoxWidth || 110;
        const otherBoxH = scoreRow.otherBoxHeight || 30;
        const otherFontSize = scoreRow.otherFontSize || 16;
        const otherIconSize = scoreRow.otherIconSize || 16;
        const otherGap = scoreRow.otherGap || 115;
        
        for (let i = 1; i < players.length; i++) {
            const player = players[i];
            const x = otherStartX + (i - 1) * otherGap;
            
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            Utils.drawRoundRect(ctx, x, scoreY - otherBoxH/2, otherBoxW, otherBoxH, 8, ctx.fillStyle, false);
            ctx.strokeStyle = player.baseColor || 'rgba(255,255,255,0.4)';
            ctx.lineWidth = 1.5;
            Utils.drawRoundRect(ctx, x, scoreY - otherBoxH/2, otherBoxW, otherBoxH, 8, null, ctx.strokeStyle);
            
            ctx.font = otherIconSize + 'px ' + ui.fontFamily;
            ctx.textAlign = 'left';
            ctx.fillStyle = 'white';
            ctx.fillText(player.icon, x + 10, scoreY);
            
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.font = 'bold ' + otherFontSize + 'px ' + ui.fontFamily;
            ctx.fillText(player.score + '分', x + 36, scoreY);
        }
        
        // ========== 第二行：进度条 ==========
        const currentBlocks = Grid.getTotalBlocks();
        const progress = initialBlocks > 0 ? 1 - (currentBlocks / initialBlocks) : 0;
        
        const barX = progressBar.x || 15;
        const barY = progressBar.y || 68;
        const barWidth = progressBar.width || 300;
        const barHeight = progressBar.height || 12;
        const barFontSize = progressBar.fontSize || 13;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        Utils.drawRoundRect(ctx, barX, barY, barWidth, barHeight, barHeight/2, ctx.fillStyle, false);
        
        if (progress > 0) {
            const progressGradient = ctx.createLinearGradient(barX, 0, barX + barWidth * progress, 0);
            progressGradient.addColorStop(0, ui.accentColor);
            progressGradient.addColorStop(1, ui.successColor);
            Utils.drawRoundRect(ctx, barX, barY, Math.max(barHeight, barWidth * progress), barHeight, barHeight/2, progressGradient, false);
        }
        
        // 剩余方块（进度条右侧）
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.font = barFontSize + 'px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText('🧱 ' + currentBlocks + ' 剩余', barX + barWidth + 12, barY + barHeight/2);
        
        // ========== 右上角：计时/AI设置 ==========
        drawTimerModeButton(ctx);
        
        // ========== 第三行：其他玩家战备区（横向紧凑显示） ==========
        drawOtherPlayersCompactSlots(ctx);
    }
    
    /**
     * 绘制其他玩家的战备区（横向紧凑条状，在顶部下方）
     * 使用配置参数，避免遮挡消除区
     * 图标优先显示，槽位自动等距缩小适应
     */
    function drawOtherPlayersCompactSlots(ctx) {
        const ui = CONFIG.UI;
        const tb = ui.TopBar || {};
        const cs = tb.compactSlots || {};
        const players = Player.getPlayers();
        const slotSize = CONFIG.MultiPlayer.waitingSlotSize || 3;
        const screenWidth = CONFIG.Screen.width;
        
        // 检查是否可见
        if (cs.visible === false) return;
        
        const startY = cs.y || 90;
        const iconSize = cs.iconSize || 14;
        
        // 固定总宽度（可配置）
        const totalWidth = cs.totalWidth || 280;
        const padding = 15;  // 左右内边距
        const statusWidth = 30;  // 状态文字宽度（如 "2/3"）
        
        // 图标占用的宽度（基于图标大小动态计算，给图标足够空间）
        const iconAreaWidth = iconSize + 12;
        
        // 剩余宽度用于槽位（自动等距分配）
        const availableForSlots = totalWidth - iconAreaWidth - statusWidth - padding;
        
        // 动态计算槽位大小（保持正方形比例）
        const slotGap = 4;  // 固定间距
        const slotWidth = Math.max(16, (availableForSlots - slotGap * (slotSize - 1)) / slotSize);
        const slotHeight = Math.min(slotWidth * 0.7, iconSize * 1.8);  // 高度与图标成比例
        
        // 背景条高度取图标和槽位的最大值
        const bgHeight = Math.max(slotHeight + 12, iconSize + 14);
        
        // 绘制玩家2和玩家3的战备区（横向排列）
        for (let playerIdx = 1; playerIdx < players.length; playerIdx++) {
            const player = players[playerIdx];
            const waitingSlots = player.waitingSlots || [];
            
            // 玩家2在左边，玩家3在右边
            const isPlayer2 = playerIdx === 1;
            const baseX = isPlayer2 ? 15 : screenWidth - totalWidth - 15;
            
            // 背景条
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            Utils.drawRoundRect(ctx, baseX, startY, totalWidth, bgHeight, 8, ctx.fillStyle, false);
            
            // 边框（使用玩家颜色）
            const borderColor = player.baseColor || (isPlayer2 ? '#6BC5FF' : '#FF9966');
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = 2;
            Utils.drawRoundRect(ctx, baseX, startY, totalWidth, bgHeight, 8, null, borderColor);
            
            // 计算槽位起始位置（在图标之后）
            const slotStartX = baseX + iconAreaWidth + 4;
            const slotY = startY + (bgHeight - slotHeight) / 2;
            
            // 绘制战备槽
            for (let i = 0; i < slotSize; i++) {
                const slotX = slotStartX + i * (slotWidth + slotGap);
                const character = waitingSlots[i];
                
                if (character) {
                    // 有动物：绘制彩色小方块
                    ctx.fillStyle = character.color;
                    Utils.drawRoundRect(ctx, slotX, slotY, slotWidth, slotHeight, 4, character.color, false);
                    ctx.strokeStyle = Render3D.darkenColor(character.color, 0.5);
                    ctx.lineWidth = 1.5;
                    Utils.drawRoundRect(ctx, slotX, slotY, slotWidth, slotHeight, 4, null, ctx.strokeStyle);
                    
                    // 小眼睛（大小基于槽位大小）
                    const eyeRadius = Math.max(2, slotWidth / 10);
                    const eyeOffset = Math.max(3, slotWidth / 5);
                    ctx.fillStyle = 'white';
                    ctx.beginPath();
                    ctx.arc(slotX + slotWidth / 2 - eyeOffset, slotY + slotHeight / 2, eyeRadius, 0, Math.PI * 2);
                    ctx.arc(slotX + slotWidth / 2 + eyeOffset, slotY + slotHeight / 2, eyeRadius, 0, Math.PI * 2);
                    ctx.fill();
                    
                    // 黑眼珠
                    ctx.fillStyle = '#333';
                    ctx.beginPath();
                    ctx.arc(slotX + slotWidth / 2 - eyeOffset, slotY + slotHeight / 2, eyeRadius / 2, 0, Math.PI * 2);
                    ctx.arc(slotX + slotWidth / 2 + eyeOffset, slotY + slotHeight / 2, eyeRadius / 2, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    // 空槽位
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                    ctx.lineWidth = 1;
                    ctx.setLineDash([3, 2]);
                    Utils.drawRoundRect(ctx, slotX, slotY, slotWidth, slotHeight, 4, null, ctx.strokeStyle);
                    ctx.setLineDash([]);
                }
            }
            
            // 槽位状态（右侧）
            const statusFontSize = Math.max(10, iconSize * 0.6);
            ctx.font = 'bold ' + statusFontSize + 'px ' + ui.fontFamily;
            ctx.textAlign = 'left';
            ctx.fillStyle = waitingSlots.length >= slotSize ? '#FF6B6B' : 'rgba(255, 255, 255, 0.7)';
            ctx.textBaseline = 'middle';
            ctx.fillText(waitingSlots.length + '/' + slotSize, slotStartX + slotSize * (slotWidth + slotGap) + 6, startY + bgHeight / 2);
            
            // 最后绘制玩家图标（确保在最上层，与边界重叠时在上方）
            ctx.save();
            // 图标背景圆（使其更突出）
            const iconCenterX = baseX + iconAreaWidth / 2;
            const iconCenterY = startY + bgHeight / 2;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.beginPath();
            ctx.arc(iconCenterX, iconCenterY, iconSize / 2 + 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 图标
            ctx.font = iconSize + 'px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'white';
            ctx.fillText(player.icon, iconCenterX, iconCenterY);
            ctx.restore();
        }
    }
    
    /**
     * 绘制计时模式开关按钮
     */
    function drawTimerModeButton(ctx) {
        const btn = TIMER_MODE_BUTTON;
        const ui = CONFIG.UI;
        
        // 按钮背景
        ctx.fillStyle = timerModeEnabled ? 'rgba(0, 217, 255, 0.3)' : 'rgba(100, 100, 100, 0.3)';
        Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 6, ctx.fillStyle, false);
        
        // 按钮边框
        ctx.strokeStyle = timerModeEnabled ? ui.accentColor : 'rgba(150, 150, 150, 0.5)';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 6, null, ctx.strokeStyle);
        
        // 按钮文字
        ctx.fillStyle = timerModeEnabled ? 'white' : 'rgba(200, 200, 200, 0.8)';
        ctx.font = 'bold 11px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const text = timerModeEnabled ? '⏱️ 计时' : '⏸️ 无限';
        ctx.fillText(text, btn.x + btn.width / 2, btn.y + btn.height / 2);
        
        // 如果是无限模式，显示提示
        if (!timerModeEnabled) {
            ctx.fillStyle = 'rgba(255, 215, 0, 0.8)';
            ctx.font = '9px ' + ui.fontFamily;
            ctx.fillText('(测试)', btn.x + btn.width / 2, btn.y + btn.height + 10);
        }
        
        // 绘制AI配置按钮（在计时按钮左侧）
        drawAIConfigButton(ctx);
    }
    
    /**
     * 绘制AI配置按钮
     */
    function drawAIConfigButton(ctx) {
        const btn = AI_CONFIG_BUTTON;
        const ui = CONFIG.UI;
        
        // 按钮背景（紫色系）
        ctx.fillStyle = showingAIConfigPanel ? 'rgba(138, 43, 226, 0.5)' : 'rgba(138, 43, 226, 0.3)';
        Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 6, ctx.fillStyle, false);
        
        // 按钮边框
        ctx.strokeStyle = showingAIConfigPanel ? '#BA55D3' : 'rgba(186, 85, 211, 0.6)';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 6, null, ctx.strokeStyle);
        
        // 按钮文字
        ctx.fillStyle = 'white';
        ctx.font = 'bold 11px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 获取当前难度名称
        const diffName = CONFIG.AI.difficulty[aiSettings.difficulty].name;
        ctx.fillText('🤖 AI: ' + diffName, btn.x + btn.width / 2, btn.y + btn.height / 2);
    }
    
    /**
     * 绘制AI配置面板
     */
    function drawAIConfigPanel(ctx) {
        if (!showingAIConfigPanel) return;
        
        const panel = AI_CONFIG_PANEL;
        const ui = CONFIG.UI;
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 面板背景
        const bgGradient = ctx.createLinearGradient(panel.x, panel.y, panel.x, panel.y + panel.height);
        bgGradient.addColorStop(0, 'rgba(40, 20, 60, 0.95)');
        bgGradient.addColorStop(1, 'rgba(20, 10, 40, 0.95)');
        ctx.fillStyle = bgGradient;
        Utils.drawRoundRect(ctx, panel.x, panel.y, panel.width, panel.height, 15, bgGradient, false);
        
        // 面板边框（紫色发光）
        ctx.shadowColor = '#BA55D3';
        ctx.shadowBlur = 20;
        ctx.strokeStyle = '#BA55D3';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, panel.x, panel.y, panel.width, panel.height, 15, null, '#BA55D3');
        ctx.shadowBlur = 0;
        
        // 标题
        ctx.fillStyle = '#DDA0DD';
        ctx.font = 'bold 18px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🤖 AI 行为配置', panel.x + panel.width / 2, panel.y + 30);
        
        // 关闭按钮
        ctx.fillStyle = 'rgba(255, 100, 100, 0.8)';
        ctx.font = 'bold 16px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('✕', panel.x + panel.width - 20, panel.y + 20);
        
        const startY = panel.y + 60;
        const rowHeight = 65;
        
        // === 第一行：难度等级 ===
        drawAIConfigSection(ctx, panel.x + 15, startY, '难度等级', [
            { key: 'beginner', label: '新手', selected: aiSettings.difficulty === 'beginner' },
            { key: 'standard', label: '标准', selected: aiSettings.difficulty === 'standard' },
            { key: 'challenge', label: '挑战', selected: aiSettings.difficulty === 'challenge' }
        ], 'difficulty');
        
        // === 第二行：行为模式 ===
        drawAIConfigSection(ctx, panel.x + 15, startY + rowHeight, '行为模式', [
            { key: 'aggressive', label: '激进', selected: aiSettings.behaviorMode === 'aggressive' },
            { key: 'conservative', label: '保守', selected: aiSettings.behaviorMode === 'conservative' }
        ], 'behaviorMode');
        
        // === 第三行：公平性 ===
        drawAIConfigSection(ctx, panel.x + 15, startY + rowHeight * 2, '公平性', [
            { key: 'canSeePlayerHand', label: '可见手牌', selected: aiSettings.fairness === 'canSeePlayerHand' },
            { key: 'cannotSeePlayerHand', label: '不可见', selected: aiSettings.fairness === 'cannotSeePlayerHand' }
        ], 'fairness');
        
        // === 确认按钮 ===
        const confirmBtn = {
            x: panel.x + panel.width / 2 - 50,
            y: panel.y + panel.height - 45,
            width: 100,
            height: 32
        };
        
        ctx.fillStyle = 'rgba(138, 43, 226, 0.8)';
        Utils.drawRoundRect(ctx, confirmBtn.x, confirmBtn.y, confirmBtn.width, confirmBtn.height, 8, ctx.fillStyle, false);
        ctx.strokeStyle = '#DDA0DD';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, confirmBtn.x, confirmBtn.y, confirmBtn.width, confirmBtn.height, 8, null, '#DDA0DD');
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('确认', confirmBtn.x + confirmBtn.width / 2, confirmBtn.y + confirmBtn.height / 2);
    }
    
    /**
     * 绘制AI配置选项区域
     */
    function drawAIConfigSection(ctx, x, y, title, options, category) {
        const ui = CONFIG.UI;
        const sectionWidth = AI_CONFIG_PANEL.width - 30;
        
        // 区域背景
        ctx.fillStyle = 'rgba(60, 30, 80, 0.5)';
        Utils.drawRoundRect(ctx, x, y, sectionWidth, 55, 8, ctx.fillStyle, false);
        
        // 标题
        ctx.fillStyle = '#DDA0DD';
        ctx.font = 'bold 12px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, x + 10, y + 8);
        
        // 选项按钮
        const optionY = y + 28;
        const optionHeight = 22;
        const gap = 8;
        let optionX = x + 10;
        
        options.forEach((opt, i) => {
            const optionWidth = ctx.measureText(opt.label).width + 24;
            
            // 按钮背景
            if (opt.selected) {
                ctx.fillStyle = 'rgba(186, 85, 211, 0.8)';
            } else {
                ctx.fillStyle = 'rgba(80, 40, 100, 0.6)';
            }
            Utils.drawRoundRect(ctx, optionX, optionY, optionWidth, optionHeight, 5, ctx.fillStyle, false);
            
            // 按钮边框
            ctx.strokeStyle = opt.selected ? '#DDA0DD' : 'rgba(150, 100, 180, 0.5)';
            ctx.lineWidth = 1;
            Utils.drawRoundRect(ctx, optionX, optionY, optionWidth, optionHeight, 5, null, ctx.strokeStyle);
            
            // 按钮文字
            ctx.fillStyle = opt.selected ? 'white' : 'rgba(200, 180, 220, 0.9)';
            ctx.font = '11px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(opt.label, optionX + optionWidth / 2, optionY + optionHeight / 2);
            
            optionX += optionWidth + gap;
        });
    }
    
    /**
     * 检测AI配置按钮点击
     */
    function checkAIConfigButtonClick(x, y) {
        const btn = AI_CONFIG_BUTTON;
        if (x >= btn.x && x <= btn.x + btn.width &&
            y >= btn.y && y <= btn.y + btn.height) {
            // 播放按钮音效
            if (typeof Sound !== 'undefined') Sound.playButtonClick();
            showingAIConfigPanel = !showingAIConfigPanel;
            console.log('AI配置面板:', showingAIConfigPanel ? '打开' : '关闭');
            return true;
        }
        return false;
    }
    
    /**
     * 处理AI配置面板点击
     */
    function handleAIConfigPanelClick(x, y) {
        if (!showingAIConfigPanel) return false;
        
        const panel = AI_CONFIG_PANEL;
        
        // 检查是否点击面板外部（关闭面板）
        if (x < panel.x || x > panel.x + panel.width ||
            y < panel.y || y > panel.y + panel.height) {
            showingAIConfigPanel = false;
            return true;
        }
        
        // 检查关闭按钮
        if (x >= panel.x + panel.width - 30 && x <= panel.x + panel.width &&
            y >= panel.y && y <= panel.y + 40) {
            showingAIConfigPanel = false;
            return true;
        }
        
        // 检查确认按钮
        const confirmBtn = {
            x: panel.x + panel.width / 2 - 50,
            y: panel.y + panel.height - 45,
            width: 100,
            height: 32
        };
        if (x >= confirmBtn.x && x <= confirmBtn.x + confirmBtn.width &&
            y >= confirmBtn.y && y <= confirmBtn.y + confirmBtn.height) {
            showingAIConfigPanel = false;
            console.log('AI配置已确认:', aiSettings);
            return true;
        }
        
        const startY = panel.y + 60;
        const rowHeight = 65;
        
        // 检查难度选项
        if (y >= startY + 28 && y <= startY + 50) {
            const diffOptions = ['beginner', 'standard', 'challenge'];
            const clickedOption = getClickedOption(x, panel.x + 25, ['新手', '标准', '挑战']);
            if (clickedOption !== -1) {
                aiSettings.difficulty = diffOptions[clickedOption];
                console.log('AI难度设置为:', aiSettings.difficulty);
                return true;
            }
        }
        
        // 检查行为模式选项
        if (y >= startY + rowHeight + 28 && y <= startY + rowHeight + 50) {
            const modeOptions = ['aggressive', 'conservative'];
            const clickedOption = getClickedOption(x, panel.x + 25, ['激进', '保守']);
            if (clickedOption !== -1) {
                aiSettings.behaviorMode = modeOptions[clickedOption];
                console.log('AI行为模式设置为:', aiSettings.behaviorMode);
                return true;
            }
        }
        
        // 检查公平性选项
        if (y >= startY + rowHeight * 2 + 28 && y <= startY + rowHeight * 2 + 50) {
            const fairOptions = ['canSeePlayerHand', 'cannotSeePlayerHand'];
            const clickedOption = getClickedOption(x, panel.x + 25, ['可见手牌', '不可见']);
            if (clickedOption !== -1) {
                aiSettings.fairness = fairOptions[clickedOption];
                console.log('AI公平性设置为:', aiSettings.fairness);
                return true;
            }
        }
        
        return true;  // 点击在面板内，消费事件
    }
    
    /**
     * 获取点击的选项索引
     */
    function getClickedOption(clickX, startX, labels) {
        let optionX = startX;
        const gap = 8;
        const optionHeight = 22;
        
        for (let i = 0; i < labels.length; i++) {
            // 估算按钮宽度
            const optionWidth = labels[i].length * 12 + 24;
            
            if (clickX >= optionX && clickX <= optionX + optionWidth) {
                return i;
            }
            optionX += optionWidth + gap;
        }
        return -1;
    }
    
    /**
     * 获取当前AI配置
     */
    function getAISettings() {
        return {
            difficulty: CONFIG.AI.difficulty[aiSettings.difficulty],
            behaviorMode: CONFIG.AI.behaviorMode[aiSettings.behaviorMode],
            fairness: aiSettings.fairness,
            raw: aiSettings
        };
    }
    
    /**
     * 检测计时模式按钮点击
     */
    function checkTimerModeButtonClick(x, y) {
        const btn = TIMER_MODE_BUTTON;
        if (x >= btn.x && x <= btn.x + btn.width &&
            y >= btn.y && y <= btn.y + btn.height) {
            // 播放按钮音效
            if (typeof Sound !== 'undefined') Sound.playButtonClick();
            timerModeEnabled = !timerModeEnabled;
            
            // 根据模式切换计时器状态
            if (timerModeEnabled) {
                Player.startTimer();
                console.log('计时模式已开启');
            } else {
                Player.pauseTimer();
                console.log('计时模式已关闭（无限模式）');
            }
            return true;
        }
        return false;
    }
    
    // 绘制设置按钮（齿轮图标）
    function drawSettingsButton(ctx) {
        const btn = SETTINGS_BUTTON;
        const cx = btn.x;
        const cy = btn.y;
        const size = btn.size / 2;
        
        // 检查悬停
        const isHovered = checkSettingsButtonHover();
        
        // 按钮背景
        ctx.beginPath();
        ctx.arc(cx, cy, size + 2, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.1)';
        ctx.fill();
        
        // 齿轮图标
        ctx.save();
        ctx.translate(cx, cy);
        
        // 旋转动画（悬停时）
        if (isHovered) {
            ctx.rotate(animationTime * 0.5);
        }
        
        // 齿轮外圈齿
        const teeth = 8;
        const outerRadius = size * 0.85;
        const innerRadius = size * 0.55;
        const toothDepth = size * 0.2;
        
        ctx.beginPath();
        for (let i = 0; i < teeth; i++) {
            const angle = (i / teeth) * Math.PI * 2;
            const nextAngle = ((i + 0.5) / teeth) * Math.PI * 2;
            
            // 齿尖
            ctx.lineTo(
                Math.cos(angle) * (outerRadius + toothDepth),
                Math.sin(angle) * (outerRadius + toothDepth)
            );
            ctx.lineTo(
                Math.cos(angle + 0.15) * outerRadius,
                Math.sin(angle + 0.15) * outerRadius
            );
            // 齿谷
            ctx.lineTo(
                Math.cos(nextAngle - 0.15) * outerRadius,
                Math.sin(nextAngle - 0.15) * outerRadius
            );
            ctx.lineTo(
                Math.cos(nextAngle) * (outerRadius + toothDepth),
                Math.sin(nextAngle) * (outerRadius + toothDepth)
            );
        }
        ctx.closePath();
        ctx.fillStyle = isHovered ? 'white' : 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
        
        // 中心圆孔
        ctx.beginPath();
        ctx.arc(0, 0, innerRadius * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(0, 0, 0, 0.8)' : 'rgba(0, 0, 0, 0.6)';
        ctx.fill();
        
        ctx.restore();
    }
    
    // 绘制加速模式开关按钮
    function drawSpeedToggleButton(ctx) {
        const btn = SPEED_TOGGLE_BUTTON;
        const isHovered = checkSpeedToggleButtonHover();
        
        // 按钮背景
        ctx.beginPath();
        ctx.roundRect(btn.x - btn.width / 2, btn.y - btn.height / 2, btn.width, btn.height, 12);
        
        if (speedModeEnabled) {
            // 开启状态 - 金色/黄色
            ctx.fillStyle = isHovered ? 'rgba(255, 215, 0, 0.4)' : 'rgba(255, 215, 0, 0.25)';
            ctx.fill();
            ctx.strokeStyle = '#FFD700';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 闪电图标和文字
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 11px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡ON', btn.x, btn.y);
        } else {
            // 关闭状态 - 灰色
            ctx.fillStyle = isHovered ? 'rgba(150, 150, 150, 0.3)' : 'rgba(100, 100, 100, 0.2)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(150, 150, 150, 0.5)';
            ctx.lineWidth = 1;
            ctx.stroke();
            
            // 文字
            ctx.fillStyle = 'rgba(200, 200, 200, 0.7)';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('加速', btn.x, btn.y);
        }
    }
    
    // 检查加速模式按钮悬停
    function checkSpeedToggleButtonHover() {
        const btn = SPEED_TOGGLE_BUTTON;
        return Input.mouseX >= btn.x - btn.width / 2 && 
               Input.mouseX <= btn.x + btn.width / 2 &&
               Input.mouseY >= btn.y - btn.height / 2 && 
               Input.mouseY <= btn.y + btn.height / 2;
    }
    
    // 检查加速模式按钮点击
    function checkSpeedToggleButtonClick() {
        const btn = SPEED_TOGGLE_BUTTON;
        return Input.clickX >= btn.x - btn.width / 2 && 
               Input.clickX <= btn.x + btn.width / 2 &&
               Input.clickY >= btn.y - btn.height / 2 && 
               Input.clickY <= btn.y + btn.height / 2;
    }
    
    // 切换加速模式
    function toggleSpeedMode() {
        speedModeEnabled = !speedModeEnabled;
        // 如果关闭了加速模式，立即退出加速状态
        if (!speedModeEnabled) {
            isSpeedUpMode = false;
        }
    }
    
    // 检查设置按钮悬停
    function checkSettingsButtonHover() {
        const btn = SETTINGS_BUTTON;
        const dx = Input.mouseX - btn.x;
        const dy = Input.mouseY - btn.y;
        return Math.sqrt(dx * dx + dy * dy) <= btn.size / 2 + 5;
    }
    
    // 检查设置按钮点击
    function checkSettingsButtonClick() {
        const btn = SETTINGS_BUTTON;
        const dx = Input.clickX - btn.x;
        const dy = Input.clickY - btn.y;
        return Math.sqrt(dx * dx + dy * dy) <= btn.size / 2 + 5;
    }
    
    // 显示设置页面
    function showSettings() {
        showingSettings = true;
        setupSettingsButtons();
    }
    
    // 设置页面按钮
    function setupSettingsButtons() {
        settingsButtons = [];
        
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const btnWidth = 250;
        const btnHeight = 55;
        const btnGap = 20;
        
        // 重新开始按钮
        settingsButtons.push({
            x: centerX - btnWidth / 2,
            y: centerY - 20,
            width: btnWidth,
            height: btnHeight,
            text: '🔄 重新开始',
            action: 'restart',
            color: CONFIG.UI.accentColor
        });
        
        // 关卡选择按钮
        settingsButtons.push({
            x: centerX - btnWidth / 2,
            y: centerY - 20 + btnHeight + btnGap,
            width: btnWidth,
            height: btnHeight,
            text: '📋 关卡选择',
            action: 'level_select',
            color: CONFIG.UI.successColor
        });
        
        // 返回游戏按钮
        settingsButtons.push({
            x: centerX - btnWidth / 2,
            y: centerY - 20 + (btnHeight + btnGap) * 2,
            width: btnWidth,
            height: btnHeight,
            text: '▶ 继续游戏',
            action: 'resume',
            color: '#6c757d'
        });
    }
    
    // 绘制设置页面
    function drawSettingsScreen(ctx) {
        // 半透明背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const centerX = canvas.width / 2;
        
        // 标题
        ctx.fillStyle = 'white';
        ctx.font = 'bold 36px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚙️ 设置', centerX, canvas.height / 2 - 120);
        
        // 当前关卡信息
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        ctx.fillStyle = CONFIG.UI.secondaryColor;
        ctx.font = '16px ' + CONFIG.UI.fontFamily;
        ctx.fillText(`当前关卡: 第 ${currentLevel.id} 关 - ${currentLevel.name}`, centerX, canvas.height / 2 - 70);
        
        // 绘制按钮
        settingsButtons.forEach((btn, index) => {
            const isHovered = checkButtonHover(btn);
            const btnPulse = 0.8 + Math.sin(animationTime * 3 + index * 0.5) * 0.2;
            
            // 按钮背景
            const bgAlpha = isHovered ? 0.4 : 0.2 * btnPulse;
            ctx.fillStyle = hexToRgba(btn.color, bgAlpha);
            Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 28, hexToRgba(btn.color, bgAlpha), false);
            
            // 按钮边框
            ctx.strokeStyle = btn.color;
            ctx.lineWidth = isHovered ? 3 : 2;
            Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 28, null, btn.color);
            
            // 按钮文字
            ctx.fillStyle = 'white';
            ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btn.text, btn.x + btn.width / 2, btn.y + btn.height / 2);
        });
    }
    
    // 处理设置页面点击
    function handleSettingsClick() {
        const mx = Input.clickX;
        const my = Input.clickY;
        
        for (let i = 0; i < settingsButtons.length; i++) {
            const btn = settingsButtons[i];
            if (mx >= btn.x && mx <= btn.x + btn.width &&
                my >= btn.y && my <= btn.y + btn.height) {
                
                switch(btn.action) {
                    case 'restart':
                        showingSettings = false;
                        restartLevel();
                        break;
                    case 'level_select':
                        showingSettings = false;
                        showLevelSelect();
                        break;
                    case 'resume':
                        showingSettings = false;
                        break;
                }
                return;
            }
        }
    }
    
    // 绘制分隔线
    function drawDivider(ctx, y) {
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(0.2, CONFIG.UI.dividerColor);
        gradient.addColorStop(0.5, CONFIG.UI.accentGlow);
        gradient.addColorStop(0.8, CONFIG.UI.dividerColor);
        gradient.addColorStop(1, 'transparent');
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
        
        // 中心光点
        const glowSize = 4 + Math.sin(animationTime * 3) * 2;
        ctx.fillStyle = CONFIG.UI.accentColor;
        ctx.beginPath();
        ctx.arc(canvas.width / 2, y, glowSize, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawIsoTrack(ctx) {
        const tp = TRACK_POINTS;
        const trackType = tp.type || 'diamond';
        
        if (trackType === 'triangle') {
            drawTriangleTrack(ctx);
        } else if (trackType === 'hexagon') {
            drawHexagonTrack(ctx);
        } else if (trackType === 'circle') {
            drawCircleTrack(ctx);
        } else {
            drawDiamondTrack(ctx);
        }
    }
    
    /**
     * 绘制轨道动物数量指示器
     */
    function drawTrackCountIndicator(ctx) {
        const ui = CONFIG.UI;
        const maxAnimals = CONFIG.MultiPlayer.maxTrackAnimals || 5;
        const currentCount = getTotalTrackAnimals();
        const isFull = currentCount >= maxAnimals;
        
        // 计算位置：轨道下方中央
        const centerX = canvas.width / 2;
        const indicatorY = CONFIG.Layout.waitingSlotY - 90;  // 分隔线上方
        
        // 指示器背景
        const bgWidth = 80;
        const bgHeight = 32;
        const bgX = centerX - bgWidth / 2;
        const bgY = indicatorY - bgHeight / 2;
        
        // 背景颜色（满时变红）
        if (isFull) {
            ctx.fillStyle = 'rgba(255, 80, 80, 0.85)';
        } else {
            ctx.fillStyle = 'rgba(60, 60, 80, 0.85)';
        }
        Utils.drawRoundRect(ctx, bgX, bgY, bgWidth, bgHeight, 8, ctx.fillStyle, false);
        
        // 边框
        ctx.strokeStyle = isFull ? '#FF6666' : 'rgba(150, 150, 180, 0.6)';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, bgX, bgY, bgWidth, bgHeight, 8, null, ctx.strokeStyle);
        
        // 图标
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'white';
        ctx.fillText('🐾', bgX + 18, indicatorY);
        
        // 数量文字
        ctx.font = 'bold 14px ' + ui.fontFamily;
        ctx.fillStyle = isFull ? '#FFCCCC' : '#FFFFFF';
        ctx.fillText(currentCount + '/' + maxAnimals, bgX + bgWidth / 2 + 10, indicatorY);
        
        // 满时添加警告动画效果
        if (isFull) {
            const pulse = 0.7 + Math.sin(animationTime * 5) * 0.3;
            ctx.globalAlpha = pulse;
            ctx.strokeStyle = '#FF4444';
            ctx.lineWidth = 3;
            Utils.drawRoundRect(ctx, bgX - 2, bgY - 2, bgWidth + 4, bgHeight + 4, 10, null, ctx.strokeStyle);
            ctx.globalAlpha = 1.0;
        }
    }
    
    // ==================== 分数飘字系统 ====================
    
    /**
     * 添加分数飘字
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} value - 分数值（正数为加分，负数为扣分）
     * @param {string} type - 类型：'score'|'combo'|'penalty'
     */
    function addScorePopup(x, y, value, type) {
        const popup = {
            x: x,
            y: y,
            value: value,
            type: type || 'score',
            alpha: 1.0,
            offsetY: 0,
            scale: 1.5,  // 初始放大
            lifetime: 80,  // 总生命周期（帧）
            maxLifetime: 80
        };
        
        // 根据类型设置颜色
        if (value > 0) {
            popup.color = '#4AFF4A';  // 绿色加分
            popup.text = '+' + value;
        } else {
            popup.color = '#FF4A4A';  // 红色扣分
            popup.text = value.toString();
        }
        
        // 连击类型特殊处理
        if (type === 'combo') {
            popup.color = '#FFD700';  // 金色连击
            popup.text = value + ' COMBO!';
            popup.scale = 2.0;
            popup.lifetime = 60;
            popup.maxLifetime = 60;
        }
        
        scorePopups.push(popup);
    }
    
    /**
     * 更新分数飘字
     */
    function updateScorePopups(dt) {
        for (let i = scorePopups.length - 1; i >= 0; i--) {
            const popup = scorePopups[i];
            
            popup.lifetime--;
            
            // 计算动画进度
            const progress = 1 - (popup.lifetime / popup.maxLifetime);
            
            // 上飘效果（加分向上，扣分向下）
            if (popup.value >= 0) {
                popup.offsetY = -60 * progress;  // 向上飘60px
            } else {
                popup.offsetY = 30 * progress;   // 向下沉30px
            }
            
            // 缩放效果：先放大后缩小
            if (progress < 0.2) {
                popup.scale = 1.5 + 0.5 * (progress / 0.2);  // 1.5 -> 2.0
            } else {
                popup.scale = 2.0 - 0.8 * ((progress - 0.2) / 0.8);  // 2.0 -> 1.2
            }
            
            // 淡出效果
            if (progress > 0.6) {
                popup.alpha = 1 - ((progress - 0.6) / 0.4);
            }
            
            // 移除已完成的飘字
            if (popup.lifetime <= 0) {
                scorePopups.splice(i, 1);
            }
        }
    }
    
    /**
     * 绘制分数飘字
     */
    function drawScorePopups(ctx) {
        const ui = CONFIG.UI;
        
        scorePopups.forEach(function(popup) {
            ctx.save();
            
            ctx.globalAlpha = popup.alpha;
            ctx.font = 'bold ' + Math.round(18 * popup.scale) + 'px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            const drawX = popup.x;
            const drawY = popup.y + popup.offsetY;
            
            // 描边效果
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.lineWidth = 3;
            ctx.strokeText(popup.text, drawX, drawY);
            
            // 填充颜色
            ctx.fillStyle = popup.color;
            ctx.fillText(popup.text, drawX, drawY);
            
            // 连击类型添加光晕
            if (popup.type === 'combo') {
                ctx.shadowColor = popup.color;
                ctx.shadowBlur = 15;
                ctx.fillText(popup.text, drawX, drawY);
                ctx.shadowBlur = 0;
            }
            
            ctx.restore();
        });
    }
    
    // ==================== 连击系统 ====================
    
    /**
     * 记录一次消除，更新指定玩家的连击状态
     * @param {number} playerId - 玩家ID
     * @param {number} animalId - 动物ID（用于跟随显示）
     */
    function registerHit(playerId, animalId) {
        // 确保玩家连击数据存在
        if (!playerCombos[playerId]) {
            playerCombos[playerId] = { count: 0, lastHitTime: 0, displayTime: 0, animalId: null, bounceTime: 0 };
        }
        
        const combo = playerCombos[playerId];
        const now = Date.now();
        
        if (now - combo.lastHitTime < COMBO_TIMEOUT) {
            // 在连击时间内，增加连击数
            combo.count++;
            combo.bounceTime = 150;  // 数字变化时跳动150ms
        } else {
            // 超时，重置连击
            combo.count = 1;
        }
        
        combo.lastHitTime = now;
        combo.animalId = animalId;  // 记录当前关联的动物
        
        // 连击达到3以上时才显示连击提示（避免眼花缭乱）
        if (combo.count >= 3) {
            // 刷新显示时间（持续显示，不会每次都重新出现）
            combo.displayTime = COMBO_DISPLAY_DURATION;
            
            // 播放连击音效（连击数越高音调越高）
            if (typeof Sound !== 'undefined') {
                Sound.playCombo(combo.count);
            }
        }
    }
    
    /**
     * 更新所有玩家的连击显示
     */
    function updateComboDisplay(dt) {
        const now = Date.now();
        
        // 更新每个玩家的连击状态
        for (const playerId in playerCombos) {
            const combo = playerCombos[playerId];
            
            // 减少显示时间
            if (combo.displayTime > 0) {
                combo.displayTime -= dt;
            }
            
            // 减少跳动时间
            if (combo.bounceTime > 0) {
                combo.bounceTime -= dt;
            }
            
            // 检查连击是否超时
            if (now - combo.lastHitTime > COMBO_TIMEOUT && combo.count > 0) {
                combo.count = 0;
            }
        }
    }
    
    /**
     * 更新动物分数追踪器
     */
    function updateAnimalScoreTrackers(dt) {
        for (const animalId in animalScoreTrackers) {
            const tracker = animalScoreTrackers[animalId];
            
            // 减少跳动时间
            if (tracker.bounceTime > 0) {
                tracker.bounceTime -= dt;
            }
            
            // 减少显示时间
            if (tracker.displayTime > 0) {
                tracker.displayTime -= dt;
            }
            
            // 检查动物是否还在场上
            let animalExists = false;
            const players = Player.getPlayers();
            for (const player of players) {
                if (player.trackCharacters.some(c => c.animalId === parseInt(animalId))) {
                    animalExists = true;
                    break;
                }
            }
            
            // 动物离场后，延迟一段时间再删除追踪器
            if (!animalExists && tracker.displayTime <= 0) {
                delete animalScoreTrackers[animalId];
            }
        }
    }
    
    /**
     * 绘制动物分数追踪器和连击（跟随动物显示）
     */
    function drawAnimalScoreAndCombo(ctx) {
        const ui = CONFIG.UI;
        const players = Player.getPlayers();
        
        players.forEach(function(player) {
            const combo = playerCombos[player.id];
            
            // 遍历该玩家在轨道上的动物
            if (player.trackCharacters) {
                player.trackCharacters.forEach(function(animal) {
                    if (!animal.animalId || animal.state !== 'track') return;
                    
                    const tracker = animalScoreTrackers[animal.animalId];
                    if (!tracker || tracker.score === 0) return;
                    
                    // 计算动物下方的显示位置
                    const displayX = animal.x;
                    const displayY = animal.y + 45;  // 动物下方45px
                    
                    // ===== 绘制累计分数 =====
                    const scoreBounce = tracker.bounceTime > 0 ? 
                        Math.sin((tracker.bounceTime / 200) * Math.PI) * 8 : 0;
                    const scoreScale = 1.0 + (tracker.bounceTime > 0 ? 0.3 : 0);
                    
                    ctx.save();
                    
                    // 分数文字
                    const fontSize = Math.round(16 * scoreScale);
                    ctx.font = 'bold ' + fontSize + 'px ' + ui.fontFamily;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    
                    // 光晕效果
                    ctx.shadowColor = '#4AFF4A';
                    ctx.shadowBlur = 8;
                    
                    // 描边
                    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
                    ctx.lineWidth = 3;
                    ctx.strokeText('+' + tracker.score, displayX, displayY - scoreBounce);
                    
                    // 填充（绿色）
                    ctx.fillStyle = '#4AFF4A';
                    ctx.fillText('+' + tracker.score, displayX, displayY - scoreBounce);
                    
                    ctx.restore();
                    
                    // ===== 绘制连击（如果该动物正在连击且 >= 3） =====
                    if (combo && combo.count >= 3 && combo.displayTime > 0 && combo.animalId === animal.animalId) {
                        const comboBounce = combo.bounceTime > 0 ? 
                            Math.sin((combo.bounceTime / 150) * Math.PI) * 6 : 0;
                        const comboScale = 1.0 + (combo.bounceTime > 0 ? 0.2 : 0);
                        
                        // 连击显示在分数下方
                        const comboY = displayY + 22;
                        
                        ctx.save();
                        
                        // 根据连击数选择颜色
                        let comboColor;
                        if (combo.count >= 10) {
                            comboColor = '#FF00FF';  // 紫色
                        } else if (combo.count >= 7) {
                            comboColor = '#FF4444';  // 红色
                        } else if (combo.count >= 5) {
                            comboColor = '#FF8800';  // 橙色
                        } else {
                            comboColor = '#FFD700';  // 金色
                        }
                        
                        const comboFontSize = Math.round(14 * comboScale);
                        ctx.font = 'bold ' + comboFontSize + 'px ' + ui.fontFamily;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        
                        // 光晕
                        ctx.shadowColor = comboColor;
                        ctx.shadowBlur = 6;
                        
                        // 描边
                        ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
                        ctx.lineWidth = 2;
                        ctx.strokeText(combo.count + ' HIT', displayX, comboY - comboBounce);
                        
                        // 填充
                        ctx.fillStyle = comboColor;
                        ctx.fillText(combo.count + ' HIT', displayX, comboY - comboBounce);
                        
                        ctx.restore();
                    }
                });
            }
        });
    }
    
    /**
     * 绘制所有玩家的连击显示（备用：当动物不在场时）
     */
    function drawComboDisplay(ctx) {
        // 现在连击跟随动物显示，这个函数保留作为备用
        // 只有当连击关联的动物不在场时才在固定位置显示
        const ui = CONFIG.UI;
        const players = Player.getPlayers();
        
        players.forEach(function(player, index) {
            const combo = playerCombos[player.id];
            if (!combo || combo.count < 3 || combo.displayTime <= 0) return;
            
            // 检查关联的动物是否还在场上
            let animalOnTrack = false;
            if (combo.animalId && player.trackCharacters) {
                animalOnTrack = player.trackCharacters.some(c => 
                    c.animalId === combo.animalId && c.state === 'track'
                );
            }
            
            // 如果动物还在场上，跳过（由 drawAnimalScoreAndCombo 处理）
            if (animalOnTrack) return;
            
            // 动物不在场时，在固定位置显示
            let displayX, displayY;
            if (index === 0) {
                displayX = canvas.width / 2;
                displayY = CONFIG.Layout.waitingSlotY - 30;
            } else if (index === 1) {
                displayX = 180;
                displayY = 380;
            } else {
                displayX = canvas.width - 180;
                displayY = 380;
            }
            
            const displayProgress = Math.min(1, combo.displayTime / COMBO_DISPLAY_DURATION);
            let alpha = displayProgress < 0.2 ? displayProgress / 0.2 : 1;
            
            ctx.save();
            
            let comboColor;
            if (combo.count >= 10) {
                comboColor = '#FF00FF';
            } else if (combo.count >= 7) {
                comboColor = '#FF4444';
            } else if (combo.count >= 5) {
                comboColor = '#FF8800';
            } else {
                comboColor = '#FFD700';
            }
            
            const fontSize = 18;
            ctx.globalAlpha = alpha;
            ctx.font = 'bold ' + fontSize + 'px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            ctx.shadowColor = comboColor;
            ctx.shadowBlur = 8;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.lineWidth = 2;
            ctx.strokeText(combo.count + ' COMBO', displayX, displayY);
            ctx.fillStyle = comboColor;
            ctx.fillText(combo.count + ' COMBO', displayX, displayY);
            
            ctx.restore();
        });
    }
    
    // ==================== 子弹特效系统 ====================
    
    /**
     * 创建射击粒子效果
     * @param {number} x - 射击位置X
     * @param {number} y - 射击位置Y
     * @param {string} color - 子弹颜色
     */
    function createShootParticles(x, y, color) {
        const particleCount = 8;
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 / particleCount) * i + Math.random() * 0.5;
            const speed = 2 + Math.random() * 3;
            
            shootParticles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: color,
                size: 3 + Math.random() * 3,
                alpha: 1.0,
                lifetime: 20 + Math.random() * 10
            });
        }
    }
    
    /**
     * 为子弹添加拖尾
     * @param {object} bullet - 子弹对象
     */
    function addBulletTrail(bullet) {
        bulletTrails.push({
            x: bullet.x,
            y: bullet.y,
            color: bullet.color,
            size: CONFIG.Bullet.radius * 0.8,
            alpha: 0.6,
            lifetime: 8
        });
    }
    
    /**
     * 更新子弹特效
     */
    function updateBulletEffects(dt) {
        // 更新射击粒子
        for (let i = shootParticles.length - 1; i >= 0; i--) {
            const p = shootParticles[i];
            
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.92;  // 阻力
            p.vy *= 0.92;
            p.lifetime--;
            p.alpha = p.lifetime / 30;
            p.size *= 0.95;
            
            if (p.lifetime <= 0) {
                shootParticles.splice(i, 1);
            }
        }
        
        // 更新子弹拖尾
        for (let i = bulletTrails.length - 1; i >= 0; i--) {
            const trail = bulletTrails[i];
            
            trail.lifetime--;
            trail.alpha = trail.lifetime / 8 * 0.5;
            trail.size *= 0.9;
            
            if (trail.lifetime <= 0) {
                bulletTrails.splice(i, 1);
            }
        }
        
        // 为现有子弹添加拖尾（每3帧添加一次）
        if (Math.floor(animationTime * 60) % 3 === 0) {
            bullets.forEach(function(bullet) {
                addBulletTrail(bullet);
            });
        }
    }
    
    /**
     * 绘制子弹特效
     */
    function drawBulletEffects(ctx) {
        // 绘制子弹拖尾（在子弹之前绘制）
        bulletTrails.forEach(function(trail) {
            ctx.save();
            ctx.globalAlpha = trail.alpha;
            
            // 处理HSL颜色的半透明格式
            let semiTransparentColor;
            if (trail.color.startsWith('hsl')) {
                semiTransparentColor = trail.color.replace('hsl', 'hsla').replace(')', ', 0.5)');
            } else if (trail.color.startsWith('#') && trail.color.length === 7) {
                semiTransparentColor = trail.color + '80';
            } else {
                semiTransparentColor = 'rgba(255, 255, 255, 0.5)';
            }
            
            const gradient = ctx.createRadialGradient(
                trail.x, trail.y, 0,
                trail.x, trail.y, trail.size * 2
            );
            gradient.addColorStop(0, trail.color);
            gradient.addColorStop(0.5, semiTransparentColor);
            gradient.addColorStop(1, 'transparent');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(trail.x, trail.y, trail.size * 2, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        });
        
        // 绘制射击粒子
        shootParticles.forEach(function(p) {
            ctx.save();
            ctx.globalAlpha = p.alpha;
            
            // 粒子光晕
            const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
            gradient.addColorStop(0, 'white');
            gradient.addColorStop(0.3, p.color);
            gradient.addColorStop(1, 'transparent');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        });
    }
    
    function drawDiamondTrack(ctx) {
        const tp = TRACK_POINTS;
        const trackWidth = 32;
        const railOffset = 12;  // 轨道边缘偏移量
        const cornerRadius = 25; // 圆角半径（卡通风格）
        
        // 计算内外轨道点（向内/向外偏移）
        const centerX = (tp.top.x + tp.bottom.x) / 2;
        const centerY = (tp.top.y + tp.bottom.y) / 2;
        
        // 计算各点到中心的方向，用于偏移
        function offsetPoint(p, offset) {
            const dx = p.x - centerX;
            const dy = p.y - centerY;
            const len = Math.sqrt(dx * dx + dy * dy);
            return {
                x: p.x + (dx / len) * offset,
                y: p.y + (dy / len) * offset
            };
        }
        
        // 外轨道点
        const outerTop = offsetPoint(tp.top, railOffset);
        const outerRight = offsetPoint(tp.right, railOffset);
        const outerBottom = offsetPoint(tp.bottom, railOffset);
        const outerLeft = offsetPoint(tp.left, railOffset);
        
        // 内轨道点
        const innerTop = offsetPoint(tp.top, -railOffset);
        const innerRight = offsetPoint(tp.right, -railOffset);
        const innerBottom = offsetPoint(tp.bottom, -railOffset);
        const innerLeft = offsetPoint(tp.left, -railOffset);
        
        // 绘制圆角菱形路径的辅助函数
        function drawRoundedDiamond(points, radius) {
            const [top, right, bottom, left] = points;
            ctx.beginPath();
            
            // 从上到右的圆角
            let dx = right.x - top.x;
            let dy = right.y - top.y;
            let len = Math.sqrt(dx * dx + dy * dy);
            let startX = top.x + (dx / len) * radius;
            let startY = top.y + (dy / len) * radius;
            ctx.moveTo(startX, startY);
            
            // 右角圆角
            let endX = right.x - (dx / len) * radius;
            let endY = right.y - (dy / len) * radius;
            ctx.lineTo(endX, endY);
            ctx.quadraticCurveTo(right.x, right.y, 
                right.x + (bottom.x - right.x) / len * radius,
                right.y + (bottom.y - right.y) / len * radius);
            
            // 右到下
            dx = bottom.x - right.x;
            dy = bottom.y - right.y;
            len = Math.sqrt(dx * dx + dy * dy);
            endX = bottom.x - (dx / len) * radius;
            endY = bottom.y - (dy / len) * radius;
            ctx.lineTo(endX, endY);
            ctx.quadraticCurveTo(bottom.x, bottom.y,
                bottom.x + (left.x - bottom.x) / Math.sqrt((left.x - bottom.x) ** 2 + (left.y - bottom.y) ** 2) * radius,
                bottom.y + (left.y - bottom.y) / Math.sqrt((left.x - bottom.x) ** 2 + (left.y - bottom.y) ** 2) * radius);
            
            // 下到左
            dx = left.x - bottom.x;
            dy = left.y - bottom.y;
            len = Math.sqrt(dx * dx + dy * dy);
            endX = left.x - (dx / len) * radius;
            endY = left.y - (dy / len) * radius;
            ctx.lineTo(endX, endY);
            ctx.quadraticCurveTo(left.x, left.y,
                left.x + (top.x - left.x) / Math.sqrt((top.x - left.x) ** 2 + (top.y - left.y) ** 2) * radius,
                left.y + (top.y - left.y) / Math.sqrt((top.x - left.x) ** 2 + (top.y - left.y) ** 2) * radius);
            
            // 左到上
            dx = top.x - left.x;
            dy = top.y - left.y;
            len = Math.sqrt(dx * dx + dy * dy);
            endX = top.x - (dx / len) * radius;
            endY = top.y - (dy / len) * radius;
            ctx.lineTo(endX, endY);
            ctx.quadraticCurveTo(top.x, top.y, startX, startY);
            
            ctx.closePath();
        }
        
        // 绘制轨道底色（卡通风格暖色调）
        ctx.fillStyle = 'rgba(90, 70, 80, 0.85)';
        drawRoundedDiamond([outerTop, outerRight, outerBottom, outerLeft], cornerRadius);
        ctx.fill();
        
        // 挖空内部
        ctx.globalCompositeOperation = 'destination-out';
        drawRoundedDiamond([innerTop, innerRight, innerBottom, innerLeft], cornerRadius * 0.7);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        
        // 重新绘制内部填充为更深的颜色
        ctx.fillStyle = 'rgba(60, 50, 55, 0.9)';
        drawRoundedDiamond([innerTop, innerRight, innerBottom, innerLeft], cornerRadius * 0.7);
        ctx.fill();
        
        // 绘制轨道中心线（虚线效果）- 也用圆角
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = 'rgba(150, 120, 130, 0.5)';
        ctx.lineWidth = 2;
        drawRoundedDiamond([tp.top, tp.right, tp.bottom, tp.left], cornerRadius * 0.85);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // 绘制外轨道边线（卡通风格粗描边暖色）
        ctx.strokeStyle = '#a08090';  // 暖粉灰色边框
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawRoundedDiamond([outerTop, outerRight, outerBottom, outerLeft], cornerRadius);
        ctx.stroke();
        
        // 绘制内轨道边线
        drawRoundedDiamond([innerTop, innerRight, innerBottom, innerLeft], cornerRadius * 0.7);
        ctx.stroke();
        
        // 绘制高光效果（卡通风格）
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 2;
        // 上半部分高光
        ctx.beginPath();
        ctx.moveTo(outerLeft.x + 20, outerLeft.y - 10);
        ctx.quadraticCurveTo(outerTop.x, outerTop.y - 5, outerTop.x + 30, outerTop.y + 15);
        ctx.stroke();
        
        // 绘制轨道装饰点（四角 - 暖色调）
        const corners = [tp.top, tp.right, tp.bottom, tp.left];
        corners.forEach((corner, i) => {
            const pulse = 0.7 + Math.sin(animationTime * 2 + i * Math.PI / 2) * 0.3;
            
            // 外圈（暖粉色）
            ctx.beginPath();
            ctx.arc(corner.x, corner.y, 10, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200, 150, 160, ${0.4 * pulse})`;
            ctx.fill();
            
            // 内圈（暖橙色）
            ctx.beginPath();
            ctx.arc(corner.x, corner.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(232, 168, 124, ${0.9 * pulse})`;
            ctx.fill();
            
            // 高光点
            ctx.beginPath();
            ctx.arc(corner.x - 2, corner.y - 2, 2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 250, 240, 0.7)';
            ctx.fill();
        });
        
        drawTrackFlowingLights(ctx);
        drawTrackArrows(ctx);
    }
    
    function drawTriangleTrack(ctx) {
        const tp = TRACK_POINTS;
        const railOffset = 12;
        const cornerRadius = 20; // 圆角半径
        
        // 计算三角形中心
        const centerX = (tp.top.x + tp.bottomRight.x + tp.bottomLeft.x) / 3;
        const centerY = (tp.top.y + tp.bottomRight.y + tp.bottomLeft.y) / 3;
        
        // 偏移函数
        function offsetPoint(p, offset) {
            const dx = p.x - centerX;
            const dy = p.y - centerY;
            const len = Math.sqrt(dx * dx + dy * dy);
            return {
                x: p.x + (dx / len) * offset,
                y: p.y + (dy / len) * offset
            };
        }
        
        // 绘制圆角三角形路径
        function drawRoundedTriangle(points, radius) {
            const [p1, p2, p3] = points;
            ctx.beginPath();
            
            for (let i = 0; i < 3; i++) {
                const curr = points[i];
                const next = points[(i + 1) % 3];
                const prev = points[(i + 2) % 3];
                
                // 计算到下一个点的方向
                let dx = next.x - curr.x;
                let dy = next.y - curr.y;
                let len = Math.sqrt(dx * dx + dy * dy);
                const toNextX = dx / len;
                const toNextY = dy / len;
                
                // 计算到上一个点的方向
                dx = prev.x - curr.x;
                dy = prev.y - curr.y;
                len = Math.sqrt(dx * dx + dy * dy);
                const toPrevX = dx / len;
                const toPrevY = dy / len;
                
                // 圆角起点和终点
                const startX = curr.x + toPrevX * radius;
                const startY = curr.y + toPrevY * radius;
                const endX = curr.x + toNextX * radius;
                const endY = curr.y + toNextY * radius;
                
                if (i === 0) {
                    ctx.moveTo(endX, endY);
                } else {
                    ctx.quadraticCurveTo(curr.x, curr.y, endX, endY);
                }
                
                // 画到下一个角落的直线
                const nextCorner = points[(i + 1) % 3];
                dx = nextCorner.x - curr.x;
                dy = nextCorner.y - curr.y;
                len = Math.sqrt(dx * dx + dy * dy);
                const lineEndX = nextCorner.x - (dx / len) * radius;
                const lineEndY = nextCorner.y - (dy / len) * radius;
                ctx.lineTo(lineEndX, lineEndY);
            }
            
            // 闭合第一个角落
            const first = points[0];
            const last = points[2];
            let dx = first.x - last.x;
            let dy = first.y - last.y;
            let len = Math.sqrt(dx * dx + dy * dy);
            ctx.quadraticCurveTo(first.x, first.y, 
                first.x + (points[1].x - first.x) / Math.sqrt((points[1].x - first.x) ** 2 + (points[1].y - first.y) ** 2) * radius,
                first.y + (points[1].y - first.y) / Math.sqrt((points[1].x - first.x) ** 2 + (points[1].y - first.y) ** 2) * radius);
            
            ctx.closePath();
        }
        
        // 外轨道点
        const outerTop = offsetPoint(tp.top, railOffset);
        const outerBR = offsetPoint(tp.bottomRight, railOffset);
        const outerBL = offsetPoint(tp.bottomLeft, railOffset);
        
        // 内轨道点
        const innerTop = offsetPoint(tp.top, -railOffset);
        const innerBR = offsetPoint(tp.bottomRight, -railOffset);
        const innerBL = offsetPoint(tp.bottomLeft, -railOffset);
        
        // 绘制轨道底色（卡通紫灰色）
        ctx.fillStyle = 'rgba(70, 60, 90, 0.85)';
        drawRoundedTriangle([outerTop, outerBR, outerBL], cornerRadius);
        ctx.fill();
        
        // 内部颜色
        ctx.fillStyle = 'rgba(50, 45, 70, 0.9)';
        drawRoundedTriangle([innerTop, innerBR, innerBL], cornerRadius * 0.7);
        ctx.fill();
        
        // 中心虚线
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = 'rgba(120, 100, 150, 0.5)';
        ctx.lineWidth = 2;
        drawRoundedTriangle([tp.top, tp.bottomRight, tp.bottomLeft], cornerRadius * 0.85);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // 外轨道边线（卡通风格粗描边）
        ctx.strokeStyle = '#8a7aa8';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawRoundedTriangle([outerTop, outerBR, outerBL], cornerRadius);
        ctx.stroke();
        
        // 内轨道边线
        drawRoundedTriangle([innerTop, innerBR, innerBL], cornerRadius * 0.7);
        ctx.stroke();
        
        // 角落装饰点（卡通风格）
        const corners = [tp.top, tp.bottomRight, tp.bottomLeft];
        corners.forEach((corner, i) => {
            const pulse = 0.7 + Math.sin(animationTime * 2 + i * Math.PI * 2 / 3) * 0.3;
            
            ctx.beginPath();
            ctx.arc(corner.x, corner.y, 10, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(155, 135, 180, ${0.4 * pulse})`;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(corner.x, corner.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(180, 160, 210, ${0.9 * pulse})`;
            ctx.fill();
            
            // 高光点
            ctx.beginPath();
            ctx.arc(corner.x - 2, corner.y - 2, 2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.fill();
        });
        
        drawTriangleFlowingLights(ctx);
        drawTriangleArrows(ctx);
    }
    
    function drawHexagonTrack(ctx) {
        const tp = TRACK_POINTS;
        const hexPoints = tp.hexPoints;
        const railOffset = 12;
        const cornerRadius = 15; // 圆角半径
        
        if (!hexPoints || hexPoints.length < 6) return;
        
        // 计算六边形中心
        let centerX = 0, centerY = 0;
        hexPoints.forEach(p => {
            centerX += p.x;
            centerY += p.y;
        });
        centerX /= 6;
        centerY /= 6;
        
        // 偏移函数
        function offsetPoint(p, offset) {
            const dx = p.x - centerX;
            const dy = p.y - centerY;
            const len = Math.sqrt(dx * dx + dy * dy);
            return {
                x: p.x + (dx / len) * offset,
                y: p.y + (dy / len) * offset
            };
        }
        
        // 绘制圆角多边形路径
        function drawRoundedPolygon(points, radius) {
            const n = points.length;
            ctx.beginPath();
            
            for (let i = 0; i < n; i++) {
                const curr = points[i];
                const next = points[(i + 1) % n];
                const prev = points[(i + n - 1) % n];
                
                // 计算方向
                let dx = next.x - curr.x;
                let dy = next.y - curr.y;
                let len = Math.sqrt(dx * dx + dy * dy);
                const toNextX = dx / len;
                const toNextY = dy / len;
                
                dx = prev.x - curr.x;
                dy = prev.y - curr.y;
                len = Math.sqrt(dx * dx + dy * dy);
                const toPrevX = dx / len;
                const toPrevY = dy / len;
                
                const startX = curr.x + toNextX * radius;
                const startY = curr.y + toNextY * radius;
                
                if (i === 0) {
                    ctx.moveTo(startX, startY);
                } else {
                    ctx.quadraticCurveTo(curr.x, curr.y, startX, startY);
                }
                
                // 画到下一个角落的线
                const nextCorner = points[(i + 1) % n];
                dx = nextCorner.x - curr.x;
                dy = nextCorner.y - curr.y;
                len = Math.sqrt(dx * dx + dy * dy);
                const endX = nextCorner.x - (dx / len) * radius;
                const endY = nextCorner.y - (dy / len) * radius;
                ctx.lineTo(endX, endY);
            }
            
            // 闭合第一个角落
            const first = points[0];
            const last = points[n - 1];
            let dx = first.x - last.x;
            let dy = first.y - last.y;
            let len = Math.sqrt(dx * dx + dy * dy);
            const nextDir = {
                x: (points[1].x - first.x),
                y: (points[1].y - first.y)
            };
            const nextLen = Math.sqrt(nextDir.x * nextDir.x + nextDir.y * nextDir.y);
            ctx.quadraticCurveTo(first.x, first.y,
                first.x + (nextDir.x / nextLen) * radius,
                first.y + (nextDir.y / nextLen) * radius);
            
            ctx.closePath();
        }
        
        // 计算内外轨道点
        const outerPoints = hexPoints.map(p => offsetPoint(p, railOffset));
        const innerPoints = hexPoints.map(p => offsetPoint(p, -railOffset));
        
        // 绘制轨道底色（卡通紫灰色）
        ctx.fillStyle = 'rgba(70, 60, 90, 0.85)';
        drawRoundedPolygon(outerPoints, cornerRadius);
        ctx.fill();
        
        // 内部颜色
        ctx.fillStyle = 'rgba(50, 45, 70, 0.9)';
        drawRoundedPolygon(innerPoints, cornerRadius * 0.7);
        ctx.fill();
        ctx.fill('evenodd');
        
        // 中心虚线（圆角）
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = 'rgba(120, 100, 150, 0.5)';
        ctx.lineWidth = 2;
        drawRoundedPolygon(hexPoints, cornerRadius * 0.85);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // 外轨道边线（卡通风格粗描边）
        ctx.strokeStyle = '#8a7aa8';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawRoundedPolygon(outerPoints, cornerRadius);
        ctx.stroke();
        
        // 内轨道边线
        drawRoundedPolygon(innerPoints, cornerRadius * 0.7);
        ctx.stroke();
        
        // 角落装饰点（卡通风格）
        hexPoints.forEach((corner, i) => {
            const pulse = 0.7 + Math.sin(animationTime * 2 + i * Math.PI / 3) * 0.3;
            
            ctx.beginPath();
            ctx.arc(corner.x, corner.y, 10, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(155, 135, 180, ${0.4 * pulse})`;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(corner.x, corner.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(180, 160, 210, ${0.9 * pulse})`;
            ctx.fill();
            
            // 高光点
            ctx.beginPath();
            ctx.arc(corner.x - 2, corner.y - 2, 2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.fill();
        });
        
        drawHexagonFlowingLights(ctx);
        drawHexagonArrows(ctx);
    }
    
    function drawHexagonFlowingLights(ctx) {
        const tp = TRACK_POINTS;
        const hexPoints = tp.hexPoints;
        if (!hexPoints || hexPoints.length < 6) return;
        
        const numLights = 12;
        const speed = 0.3;
        
        // 计算六边形总周长
        let totalLength = 0;
        const segmentLengths = [];
        for (let i = 0; i < 6; i++) {
            const next = (i + 1) % 6;
            const length = Math.sqrt(
                Math.pow(hexPoints[next].x - hexPoints[i].x, 2) +
                Math.pow(hexPoints[next].y - hexPoints[i].y, 2)
            );
            segmentLengths.push(length);
            totalLength += length;
        }
        
        for (let i = 0; i < numLights; i++) {
            const t = ((animationTime * speed + i / numLights) % 1);
            let targetDist = t * totalLength;
            
            // 找到在哪条边上
            let cumDist = 0;
            let x, y;
            for (let seg = 0; seg < 6; seg++) {
                if (targetDist <= cumDist + segmentLengths[seg]) {
                    const segProgress = (targetDist - cumDist) / segmentLengths[seg];
                    const next = (seg + 1) % 6;
                    x = hexPoints[seg].x + (hexPoints[next].x - hexPoints[seg].x) * segProgress;
                    y = hexPoints[seg].y + (hexPoints[next].y - hexPoints[seg].y) * segProgress;
                    break;
                }
                cumDist += segmentLengths[seg];
            }
            
            if (x !== undefined) {
                const alpha = 0.5 + Math.sin(animationTime * 5 + i) * 0.3;
                ctx.beginPath();
                ctx.arc(x, y, 4, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(0, 217, 255, ${alpha})`;
                ctx.fill();
            }
        }
    }
    
    function drawHexagonArrows(ctx) {
        const tp = TRACK_POINTS;
        const hexPoints = tp.hexPoints;
        if (!hexPoints || hexPoints.length < 6) return;
        
        ctx.fillStyle = 'rgba(0, 217, 255, 0.6)';
        
        // 在每条边中点画箭头
        for (let i = 0; i < 6; i++) {
            const next = (i + 1) % 6;
            const midX = (hexPoints[i].x + hexPoints[next].x) / 2;
            const midY = (hexPoints[i].y + hexPoints[next].y) / 2;
            
            // 计算箭头方向（沿着边的方向）
            const angle = Math.atan2(
                hexPoints[next].y - hexPoints[i].y,
                hexPoints[next].x - hexPoints[i].x
            );
            
            ctx.save();
            ctx.translate(midX, midY);
            ctx.rotate(angle);
            
            // 绘制箭头
            ctx.beginPath();
            ctx.moveTo(6, 0);
            ctx.lineTo(-4, -5);
            ctx.lineTo(-4, 5);
            ctx.closePath();
            ctx.fill();
            
            ctx.restore();
        }
    }
    
    function drawCircleTrack(ctx) {
        const tp = TRACK_POINTS;
        const railOffset = 12;
        
        const cx = tp.center.x;
        const cy = tp.center.y + tp.baseOffset;
        const outerRadiusX = tp.radius + railOffset;
        const outerRadiusY = tp.radiusY + railOffset * 0.5;  // Y方向偏移量小一些，保持等距视觉效果
        const innerRadiusX = tp.radius - railOffset;
        const innerRadiusY = tp.radiusY - railOffset * 0.5;
        
        // 绘制轨道底色
        ctx.fillStyle = 'rgba(20, 35, 60, 0.85)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, outerRadiusX, outerRadiusY, 0, 0, Math.PI * 2);
        ctx.moveTo(cx + innerRadiusX, cy);
        ctx.ellipse(cx, cy, innerRadiusX, innerRadiusY, 0, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        
        // 中心虚线
        ctx.setLineDash([15, 10]);
        ctx.strokeStyle = 'rgba(50, 80, 120, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, tp.radius, tp.radiusY, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // 外轨道边线
        ctx.shadowColor = 'rgba(0, 200, 255, 0.6)';
        ctx.shadowBlur = 15;
        ctx.strokeStyle = '#00d9ff';
        ctx.lineWidth = 3;
        
        ctx.beginPath();
        ctx.ellipse(cx, cy, outerRadiusX, outerRadiusY, 0, 0, Math.PI * 2);
        ctx.stroke();
        
        // 内轨道边线
        ctx.beginPath();
        ctx.ellipse(cx, cy, innerRadiusX, innerRadiusY, 0, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        
        // 装饰点（四个方向）
        const decorPoints = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
        decorPoints.forEach((angle, i) => {
            const px = cx + Math.cos(angle) * tp.radius;
            const py = cy + Math.sin(angle) * tp.radiusY;
            const pulse = 0.6 + Math.sin(animationTime * 3 + i * Math.PI / 2) * 0.4;
            
            ctx.beginPath();
            ctx.arc(px, py, 8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0, 217, 255, ${0.3 * pulse})`;
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(px, py, 4, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0, 217, 255, ${0.8 * pulse})`;
            ctx.fill();
        });
        
        drawCircleFlowingLights(ctx);
    }
    
    function drawTrackFlowingLights(ctx) {
        const tp = TRACK_POINTS;
        const numLights = 12;
        const speed = 0.3;
        
        for (let i = 0; i < numLights; i++) {
            const t = ((animationTime * speed + i / numLights) % 1);
            let x, y;
            
            // 沿轨道四边计算位置
            if (t < 0.25) {
                const lt = t / 0.25;
                x = tp.left.x + (tp.bottom.x - tp.left.x) * lt;
                y = tp.left.y + (tp.bottom.y - tp.left.y) * lt;
            } else if (t < 0.5) {
                const lt = (t - 0.25) / 0.25;
                x = tp.bottom.x + (tp.right.x - tp.bottom.x) * lt;
                y = tp.bottom.y + (tp.right.y - tp.bottom.y) * lt;
            } else if (t < 0.75) {
                const lt = (t - 0.5) / 0.25;
                x = tp.right.x + (tp.top.x - tp.right.x) * lt;
                y = tp.right.y + (tp.top.y - tp.right.y) * lt;
            } else {
                const lt = (t - 0.75) / 0.25;
                x = tp.top.x + (tp.left.x - tp.top.x) * lt;
                y = tp.top.y + (tp.left.y - tp.top.y) * lt;
            }
            
            // 渐变光点
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, 6);
            gradient.addColorStop(0, 'rgba(0, 217, 255, 0.8)');
            gradient.addColorStop(1, 'transparent');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    function drawTrackArrows(ctx) {
        const tp = TRACK_POINTS;
        
        const segments = [
            { from: tp.left, to: tp.bottom, angle: Math.PI * 0.75 },
            { from: tp.bottom, to: tp.right, angle: Math.PI * 0.25 },
            { from: tp.right, to: tp.top, angle: -Math.PI * 0.25 },
            { from: tp.top, to: tp.left, angle: -Math.PI * 0.75 }
        ];
        
        segments.forEach((seg, i) => {
            const midX = (seg.from.x + seg.to.x) / 2;
            const midY = (seg.from.y + seg.to.y) / 2;
            
            const pulseOffset = i * 0.25;
            const alpha = 0.4 + Math.sin(animationTime * 3 + pulseOffset * Math.PI * 2) * 0.3;
            
            ctx.save();
            ctx.translate(midX, midY);
            ctx.rotate(seg.angle);
            
            ctx.shadowColor = CONFIG.UI.accentColor;
            ctx.shadowBlur = 8;
            ctx.fillStyle = `rgba(0, 217, 255, ${alpha})`;
            
            ctx.beginPath();
            ctx.moveTo(12, 0);
            ctx.lineTo(-6, -7);
            ctx.lineTo(-3, 0);
            ctx.lineTo(-6, 7);
            ctx.closePath();
            ctx.fill();
            
            ctx.shadowBlur = 0;
            ctx.restore();
        });
    }
    
    // 三角形轨道流动光点
    function drawTriangleFlowingLights(ctx) {
        const tp = TRACK_POINTS;
        const numLights = 9;
        const speed = 0.3;
        
        for (let i = 0; i < numLights; i++) {
            const t = ((animationTime * speed + i / numLights) % 1);
            let x, y;
            
            // 沿三角形三边计算位置
            if (t < 1/3) {
                const lt = t / (1/3);
                x = tp.bottomLeft.x + (tp.bottomRight.x - tp.bottomLeft.x) * lt;
                y = tp.bottomLeft.y + (tp.bottomRight.y - tp.bottomLeft.y) * lt;
            } else if (t < 2/3) {
                const lt = (t - 1/3) / (1/3);
                x = tp.bottomRight.x + (tp.top.x - tp.bottomRight.x) * lt;
                y = tp.bottomRight.y + (tp.top.y - tp.bottomRight.y) * lt;
            } else {
                const lt = (t - 2/3) / (1/3);
                x = tp.top.x + (tp.bottomLeft.x - tp.top.x) * lt;
                y = tp.top.y + (tp.bottomLeft.y - tp.top.y) * lt;
            }
            
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, 6);
            gradient.addColorStop(0, 'rgba(0, 217, 255, 0.8)');
            gradient.addColorStop(1, 'transparent');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // 三角形轨道箭头
    function drawTriangleArrows(ctx) {
        const tp = TRACK_POINTS;
        
        const segments = [
            { from: tp.bottomLeft, to: tp.bottomRight, angle: 0 },
            { from: tp.bottomRight, to: tp.top, angle: -Math.PI * 0.65 },
            { from: tp.top, to: tp.bottomLeft, angle: Math.PI * 0.65 }
        ];
        
        segments.forEach((seg, i) => {
            const midX = (seg.from.x + seg.to.x) / 2;
            const midY = (seg.from.y + seg.to.y) / 2;
            
            const pulseOffset = i / 3;
            const alpha = 0.4 + Math.sin(animationTime * 3 + pulseOffset * Math.PI * 2) * 0.3;
            
            ctx.save();
            ctx.translate(midX, midY);
            ctx.rotate(seg.angle);
            
            ctx.shadowColor = CONFIG.UI.accentColor;
            ctx.shadowBlur = 8;
            ctx.fillStyle = `rgba(0, 217, 255, ${alpha})`;
            
            ctx.beginPath();
            ctx.moveTo(12, 0);
            ctx.lineTo(-6, -7);
            ctx.lineTo(-3, 0);
            ctx.lineTo(-6, 7);
            ctx.closePath();
            ctx.fill();
            
            ctx.shadowBlur = 0;
            ctx.restore();
        });
    }
    
    // 圆形轨道流动光点
    function drawCircleFlowingLights(ctx) {
        const tp = TRACK_POINTS;
        const numLights = 12;
        const speed = 0.2;
        
        for (let i = 0; i < numLights; i++) {
            const t = ((animationTime * speed + i / numLights) % 1);
            const angle = t * Math.PI * 2 - Math.PI / 2;
            
            const x = tp.center.x + Math.cos(angle) * tp.radius;
            const y = tp.center.y + tp.baseOffset + Math.sin(angle) * tp.radiusY;
            
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, 6);
            gradient.addColorStop(0, 'rgba(0, 217, 255, 0.8)');
            gradient.addColorStop(1, 'transparent');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function drawSlots3D(ctx) {
        // 战备席标题
        ctx.fillStyle = CONFIG.UI.secondaryColor;
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('⬇ 战备席 ⬇', canvas.width / 2, CONFIG.Layout.waitingSlotY - 45);
        
        SLOT_POSITIONS.forEach((pos, i) => {
            const hasOccupant = waitingSlots[i] !== null;
            
            // 脉冲光环（空槽位时更明显）
            if (!hasOccupant) {
                const pulseAlpha = 0.15 + Math.sin(slotPulsePhase + i * 0.5) * 0.1;
                const pulseSize = CONFIG.Pig.radius + 12 + Math.sin(slotPulsePhase + i * 0.5) * 3;
                
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, pulseSize, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(0, 217, 255, ${pulseAlpha})`;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            
            // 底座
            const baseColor = hasOccupant ? '#303060' : '#252550';
            Render3D.drawCylinder(ctx, pos.x, pos.y, CONFIG.Pig.radius + 8, 10, baseColor);
            
            // 槽位编号
            ctx.fillStyle = hasOccupant ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.3)';
            ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(i + 1, pos.x, pos.y + 2);
        });
    }
    
    function drawFeederArea(ctx) {
        const areaY = CONFIG.Layout.feederY - 25;
        const areaHeight = 200;
        
        // 区域背景
        const bgGradient = ctx.createLinearGradient(0, areaY, 0, areaY + areaHeight);
        bgGradient.addColorStop(0, 'rgba(0, 0, 0, 0.3)');
        bgGradient.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
        Utils.drawRoundRect(ctx, 50, areaY, canvas.width - 100, areaHeight, 20, bgGradient, false);
        
        // 边框
        ctx.strokeStyle = 'rgba(0, 217, 255, 0.15)';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, 50, areaY, canvas.width - 100, areaHeight, 20, null, 'rgba(0, 217, 255, 0.15)');
        
        FEEDER_X.forEach((x, colIndex) => {
            const slotX = x - 30;
            const slotWidth = 60;
            const slotHeight = areaHeight - 30;
            const slotY = areaY + 15;
            
            // 传送带凹槽
            const slotGradient = ctx.createLinearGradient(slotX, 0, slotX + slotWidth, 0);
            slotGradient.addColorStop(0, 'rgba(20, 20, 50, 0.9)');
            slotGradient.addColorStop(0.5, 'rgba(30, 30, 70, 0.9)');
            slotGradient.addColorStop(1, 'rgba(20, 20, 50, 0.9)');
            Utils.drawRoundRect(ctx, slotX, slotY, slotWidth, slotHeight, 12, slotGradient, false);
            
            // 传送带滚动线条动画
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(slotX, slotY, slotWidth, slotHeight, 12);
            ctx.clip();
            
            const scrollOffset = (animationTime * 30) % 20;
            ctx.strokeStyle = 'rgba(0, 217, 255, 0.15)';
            ctx.lineWidth = 1;
            for (let y = slotY - 20 + scrollOffset; y < slotY + slotHeight + 20; y += 20) {
                ctx.beginPath();
                ctx.moveTo(slotX + 10, y);
                ctx.lineTo(slotX + slotWidth - 10, y);
                ctx.stroke();
            }
            ctx.restore();
            
            // 边缘高光
            ctx.strokeStyle = 'rgba(100, 150, 255, 0.25)';
            ctx.lineWidth = 2;
            Utils.drawRoundRect(ctx, slotX, slotY, slotWidth, slotHeight, 12, null, 'rgba(100, 150, 255, 0.25)');
            
            // 顶部指示灯
            const hasStock = feeders[colIndex].length > 0;
            const indicatorColor = hasStock ? CONFIG.UI.successColor : 'rgba(100, 100, 100, 0.5)';
            ctx.fillStyle = indicatorColor;
            ctx.beginPath();
            ctx.arc(x, slotY + 8, 4, 0, Math.PI * 2);
            ctx.fill();
            
            if (hasStock) {
                // 发光效果
                ctx.fillStyle = 'rgba(105, 240, 174, 0.3)';
                ctx.beginPath();
                ctx.arc(x, slotY + 8, 8, 0, Math.PI * 2);
                ctx.fill();
            }
        });
        
        // 操作提示
        const tipAlpha = 0.4 + Math.sin(animationTime * 2) * 0.2;
        ctx.fillStyle = `rgba(255, 255, 255, ${tipAlpha})`;
        ctx.font = '13px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('👆 点击小猪发射到轨道', canvas.width / 2, areaY + areaHeight + 25);
    }
    
    // ==================== 多人模式底部UI ====================
    
    // 玩家标签页按钮区域（已废弃，保留兼容）
    let playerTabButtons = [];
    
    // 绘制多人模式底部UI（只显示玩家1的手牌区）
    function drawMultiPlayerBottomUI(ctx) {
        // 只显示玩家1（当前玩家）的手牌区和战备区
        drawPlayer1HandArea(ctx);
        
        // 绘制其他玩家的3D战备区（在消除区两侧）
        drawOtherPlayersWaitingSlots(ctx);
    }
    
    // 绘制玩家1的手牌区（底部）
    function drawPlayer1HandArea(ctx) {
        const ui = CONFIG.UI;
        const player = Player.getPlayerByIndex(0); // 玩家1
        if (!player) return;
        
        drawMultiPlayerHandArea(ctx, 0);
    }
    
    // ==================== 其他玩家的3D战备区 ====================
    
    /**
     * 绘制其他玩家的战备区
     * 【已优化】：战备区现在在顶部以横向紧凑条状显示
     * 不再在左右两侧绘制3D面板，避免遮挡消除区
     */
    function drawOtherPlayersWaitingSlots(ctx) {
        // 战备区已移到顶部 drawOtherPlayersCompactSlots() 中绘制
        // 此函数保留以维持调用兼容性，不再绘制任何内容
    }
    
    /**
     * 绘制3D立体的战备区面板（垂直于桌面，面向玩家1）
     * @param side 'left' 或 'right'
     */
    function draw3DWaitingSlotPanel(ctx, cx, cy, player, side) {
        const ui = CONFIG.UI;
        const waitingSlots = player.waitingSlots || [];
        const slotSize = CONFIG.MultiPlayer.waitingSlotSize || 3;
        
        // 面板尺寸（更大更清晰）
        const panelWidth = 90;
        const panelHeight = 150;
        const panelDepth = 12;
        
        // 根据侧边调整倾斜方向
        const isLeft = side === 'left';
        const skewX = isLeft ? 12 : -12;
        
        // 面板位置（cx是传入的左边缘位置）
        const panelX = cx;
        const panelY = cy;
        
        ctx.save();
        
        // ===== 绘制3D效果 =====
        
        // 面板侧面（深度效果）
        const sideColor = Render3D.darkenColor(player.baseColor || '#444466', 0.4);
        ctx.fillStyle = sideColor;
        ctx.beginPath();
        if (isLeft) {
            // 左侧面板：右边有厚度
            ctx.moveTo(panelX + panelWidth, panelY);
            ctx.lineTo(panelX + panelWidth + skewX, panelY - panelDepth);
            ctx.lineTo(panelX + panelWidth + skewX, panelY + panelHeight - panelDepth);
            ctx.lineTo(panelX + panelWidth, panelY + panelHeight);
        } else {
            // 右侧面板：左边有厚度
            ctx.moveTo(panelX, panelY);
            ctx.lineTo(panelX + skewX, panelY - panelDepth);
            ctx.lineTo(panelX + skewX, panelY + panelHeight - panelDepth);
            ctx.lineTo(panelX, panelY + panelHeight);
        }
        ctx.closePath();
        ctx.fill();
        
        // 面板顶部（深度效果）
        const topColor = Render3D.darkenColor(player.baseColor || '#444466', 0.6);
        ctx.fillStyle = topColor;
        ctx.beginPath();
        if (isLeft) {
            ctx.moveTo(panelX, panelY);
            ctx.lineTo(panelX + skewX * 0.3, panelY - panelDepth * 0.8);
            ctx.lineTo(panelX + panelWidth + skewX, panelY - panelDepth);
            ctx.lineTo(panelX + panelWidth, panelY);
        } else {
            ctx.moveTo(panelX + panelWidth, panelY);
            ctx.lineTo(panelX + panelWidth + skewX * 0.3, panelY - panelDepth * 0.8);
            ctx.lineTo(panelX + skewX, panelY - panelDepth);
            ctx.lineTo(panelX, panelY);
        }
        ctx.closePath();
        ctx.fill();
        
        // 面板正面（主体）
        const panelGradient = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelHeight);
        panelGradient.addColorStop(0, 'rgba(50, 50, 70, 0.95)');
        panelGradient.addColorStop(0.5, 'rgba(40, 40, 60, 0.95)');
        panelGradient.addColorStop(1, 'rgba(30, 30, 45, 0.95)');
        ctx.fillStyle = panelGradient;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 8, panelGradient, false);
        
        // 面板发光边框
        ctx.shadowColor = player.baseColor || '#6BC5FF';
        ctx.shadowBlur = 8;
        ctx.strokeStyle = player.baseColor || '#6BC5FF';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 8, null, ctx.strokeStyle);
        ctx.shadowBlur = 0;
        
        // ===== 绘制内容 =====
        
        // 玩家图标
        ctx.fillStyle = 'white';
        ctx.font = '22px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(player.icon, panelX + panelWidth / 2, panelY + 20);
        
        // 玩家名字
        ctx.font = 'bold 12px ' + ui.fontFamily;
        ctx.fillStyle = player.baseColor || '#6BC5FF';
        ctx.fillText(player.name, panelX + panelWidth / 2, panelY + 38);
        
        // 分割线
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(panelX + 10, panelY + 50);
        ctx.lineTo(panelX + panelWidth - 10, panelY + 50);
        ctx.stroke();
        
        // 战备席标题
        ctx.font = '10px ' + ui.fontFamily;
        ctx.fillStyle = '#FFD700';
        ctx.fillText('⚔战备', panelX + panelWidth / 2, panelY + 62);
        
        // 战备席状态
        ctx.fillStyle = waitingSlots.length >= slotSize ? '#FF6B6B' : 'rgba(255, 255, 255, 0.7)';
        ctx.font = '9px ' + ui.fontFamily;
        ctx.fillText(waitingSlots.length + '/' + slotSize, panelX + panelWidth / 2, panelY + 75);
        
        // 绘制战备席中的动物（竖向排列的小方块）
        const slotStartY = panelY + 85;
        const slotSpacing = 20;
        const slotBoxWidth = 50;
        const slotBoxHeight = 16;
        
        for (let i = 0; i < slotSize; i++) {
            const slotY = slotStartY + i * slotSpacing;
            const slotX = panelX + (panelWidth - slotBoxWidth) / 2;
            const character = waitingSlots[i];
            
            if (character) {
                // 有动物：绘制带颜色的小方块
                const animalColor = character.color;
                ctx.fillStyle = animalColor;
                Utils.drawRoundRect(ctx, slotX, slotY, slotBoxWidth, slotBoxHeight, 4, animalColor, false);
                
                // 小眼睛
                ctx.fillStyle = 'white';
                ctx.beginPath();
                ctx.arc(slotX + slotBoxWidth / 2 - 6, slotY + slotBoxHeight / 2, 3, 0, Math.PI * 2);
                ctx.arc(slotX + slotBoxWidth / 2 + 6, slotY + slotBoxHeight / 2, 3, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.fillStyle = '#333';
                ctx.beginPath();
                ctx.arc(slotX + slotBoxWidth / 2 - 6, slotY + slotBoxHeight / 2, 1.5, 0, Math.PI * 2);
                ctx.arc(slotX + slotBoxWidth / 2 + 6, slotY + slotBoxHeight / 2, 1.5, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // 空槽位：虚线框
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 3]);
                Utils.drawRoundRect(ctx, slotX, slotY, slotBoxWidth, slotBoxHeight, 4, null, 'rgba(255, 255, 255, 0.25)');
                ctx.setLineDash([]);
            }
        }
        
        ctx.restore();
    }
    
    // 洗牌按钮区域
    let shuffleButton = null;
    // 战备席卡片区域
    let waitingSlotCards = [];
    // 牌库按钮区域
    let deckButton = null;
    // 牌库面板显示状态
    let showingDeckPanel = false;
    // 弃牌区按钮区域
    let discardPileButton = null;
    // 弃牌区面板显示状态
    let showingDiscardPanel = false;
    // 自动抽牌计时器
    let autoDrawTimer = 0;
    let hasAutoDrawn = false;  // 是否已完成初始抽牌
    
    // 发牌动画数组
    let dealingAnimations = [];
    // 自动补牌冷却（避免频繁触发）
    let autoRefillCooldown = 0;
    
    // 卡牌拒绝动画（轨道满时的摇头反馈）
    let cardRejectAnimations = [];
    
    // 卡牌飞行动画数组（用于战备席溢出移入弃牌区等场景）
    let cardFlyAnimations = [];
    
    // ==================== 上阵CD系统 ====================
    const DEPLOY_CD_TIME = 200;  // CD时间（毫秒）
    let waitingSlotCD = 0;       // 战备席共享CD（剩余毫秒）
    let handCardCDs = [0, 0, 0]; // 手牌区各格子独立CD（剩余毫秒）
    
    // 绘制手牌区域（优化紧凑布局：战备席+道具并排，手牌在下）
    function drawMultiPlayerHandArea(ctx, playerIndex) {
        const ui = CONFIG.UI;
        const player = Player.getPlayerByIndex(playerIndex);
        if (!player) return;
        
        const hand = player.hand;
        const waitingSlots = player.waitingSlots || [];
        const baseY = CONFIG.Layout.waitingSlotY;
        
        // 【UI编辑器调整的布局参数】
        const smallSlotWidth = 76;      // 战备席槽位宽度
        const smallSlotHeight = 98;     // 战备席槽位高度
        const cardWidth = 122;          // 手牌宽度（UI编辑器调整）
        const cardHeight = 129;         // 手牌高度（UI编辑器调整）
        const handSize = CONFIG.MultiPlayer.handSize;
        
        // 获取当前有效的战备席大小（考虑增强牌buff）
        const baseSlotSize = CONFIG.MultiPlayer.waitingSlotSize || 3;
        const slotSize = Player.getEffectiveWaitingSlotSize(player.id);
        const isEnhanced = slotSize > baseSlotSize;  // 是否处于增强状态
        
        // ===== 第一行：战备席 + 道具区 并排 =====
        const row1Y = baseY;
        // 根据战备席格数动态调整总宽度
        const slotAreaWidth = smallSlotWidth * slotSize + 10 * (slotSize - 1) + 30;
        const itemAreaWidth = 240;  // 道具区固定宽度
        const totalWidth = slotAreaWidth + 15 + itemAreaWidth;
        const row1X = (canvas.width - totalWidth) / 2;
        
        // --- 战备席区域（左侧） ---
        const slotAreaX = row1X;
        
        // 战备席背景（增强状态时有金色发光效果）
        if (isEnhanced) {
            // 增强状态下的发光效果
            ctx.save();
            ctx.shadowColor = '#FFD700';
            ctx.shadowBlur = 10 + Math.sin(Date.now() / 200) * 3;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
        }
        
        const slotBgGradient = ctx.createLinearGradient(slotAreaX, row1Y, slotAreaX, row1Y + smallSlotHeight + 30);
        if (isEnhanced) {
            slotBgGradient.addColorStop(0, 'rgba(200, 160, 60, 0.4)');
            slotBgGradient.addColorStop(1, 'rgba(150, 110, 40, 0.4)');
        } else {
            slotBgGradient.addColorStop(0, 'rgba(180, 120, 40, 0.3)');
            slotBgGradient.addColorStop(1, 'rgba(120, 80, 30, 0.3)');
        }
        ctx.fillStyle = slotBgGradient;
        Utils.drawRoundRect(ctx, slotAreaX, row1Y, slotAreaWidth, smallSlotHeight + 30, 10, slotBgGradient, false);
        
        // 战备席边框（增强状态时金色更亮）
        ctx.strokeStyle = isEnhanced ? '#FFD700' : 'rgba(255, 200, 100, 0.6)';
        ctx.lineWidth = isEnhanced ? 3 : 2;
        Utils.drawRoundRect(ctx, slotAreaX, row1Y, slotAreaWidth, smallSlotHeight + 30, 10, null, ctx.strokeStyle);
        
        if (isEnhanced) {
            ctx.restore();
        }
        
        // 战备席标题（增强状态显示特殊图标）
        ctx.fillStyle = isEnhanced ? '#FFD700' : '#FFD700';
        ctx.font = 'bold 12px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(isEnhanced ? '⚔ 战备席 ➕' : '⚔ 战备席', slotAreaX + 10, row1Y + 12);
        
        // 槽位状态
        const isFull = waitingSlots.length >= slotSize;
        ctx.fillStyle = isFull ? '#FF6B6B' : 'rgba(255, 215, 0, 0.8)';
        ctx.font = '11px ' + ui.fontFamily;
        ctx.textAlign = 'right';
        ctx.fillText('(' + waitingSlots.length + '/' + slotSize + ')', slotAreaX + slotAreaWidth - 10, row1Y + 12);
        
        waitingSlotCards = [];
        
        // 绘制战备席卡位（横向紧凑）
        const slotStartX = slotAreaX + 15;
        const slotStartY = row1Y + 25;
        
        for (let i = 0; i < slotSize; i++) {
            let slotX = slotStartX + i * (smallSlotWidth + 10);
            let slotY = slotStartY;
            const character = waitingSlots[i];
            
            // 检查是否有拒绝动画
            const rejectOffset = getCardRejectOffset(i, 'waiting');
            if (rejectOffset) {
                slotX += rejectOffset.offsetX;
                slotY += rejectOffset.offsetY;
            }
            
            if (character) {
                // 有角色 - 背景颜色与动物颜色匹配
                const cardBgColor = character.color || 'rgba(100, 70, 30, 0.9)';
                
                // 拒绝动画时添加红色效果
                if (rejectOffset) {
                    ctx.save();
                    const flashIntensity = Math.sin(rejectOffset.progress * Math.PI * 4) * 0.3;
                    ctx.shadowColor = `rgba(255, 100, 100, ${0.5 + flashIntensity})`;
                    ctx.shadowBlur = 12;
                }
                
                ctx.fillStyle = cardBgColor;
                Utils.drawRoundRect(ctx, slotX, slotY, smallSlotWidth, smallSlotHeight, 6, cardBgColor, false);
                
                // 高光渐变覆盖
                const highlightGradient = ctx.createLinearGradient(slotX, slotY, slotX, slotY + smallSlotHeight);
                highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
                highlightGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
                highlightGradient.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
                ctx.fillStyle = highlightGradient;
                Utils.drawRoundRect(ctx, slotX, slotY, smallSlotWidth, smallSlotHeight, 6, highlightGradient, false);
                
                // 边框（拒绝时变红）
                ctx.strokeStyle = rejectOffset ? '#FF6666' : '#FFD700';
                ctx.lineWidth = rejectOffset ? 3 : 2;
                Utils.drawRoundRect(ctx, slotX, slotY, smallSlotWidth, smallSlotHeight, 6, null, ctx.strokeStyle);
                
                if (rejectOffset) {
                    ctx.restore();
                }
                
                // 绘制小动物
                Render3D.draw3DAnimalCard(ctx, slotX + smallSlotWidth / 2, slotY + 32, 16, player.species, character.color);
                
                // 弹药数背景
                ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                Utils.drawRoundRect(ctx, slotX + 8, slotY + smallSlotHeight - 20, smallSlotWidth - 16, 16, 4, ctx.fillStyle, false);
                ctx.fillStyle = rejectOffset ? '#FF6666' : '#FFD700';
                ctx.font = 'bold 10px ' + ui.fontFamily;
                ctx.textAlign = 'center';
                ctx.fillText(rejectOffset ? '❌满' : '×' + character.ammo, slotX + smallSlotWidth / 2, slotY + smallSlotHeight - 10);
                
                // 绘制CD遮罩效果（战备席共享CD）
                const waitingCDProgress = getWaitingSlotCDProgress();
                if (waitingCDProgress > 0) {
                    drawCDOverlay(ctx, slotX, slotY, smallSlotWidth, smallSlotHeight, waitingCDProgress, 6);
                }
                
                // 点击区域保持原位（不受动画影响）
                waitingSlotCards.push({
                    x: slotStartX + i * (smallSlotWidth + 10),
                    y: slotStartY,
                    width: smallSlotWidth,
                    height: smallSlotHeight,
                    slotIndex: i
                });
            } else {
                // 空槽位
                ctx.fillStyle = 'rgba(80, 60, 40, 0.4)';
                Utils.drawRoundRect(ctx, slotX, slotY, smallSlotWidth, smallSlotHeight, 6, 'rgba(80, 60, 40, 0.4)', false);
                ctx.strokeStyle = 'rgba(255, 200, 100, 0.4)';
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 3]);
                Utils.drawRoundRect(ctx, slotX, slotStartY, smallSlotWidth, smallSlotHeight, 6, null, 'rgba(255, 200, 100, 0.4)');
                ctx.setLineDash([]);
            }
        }
        
        // --- 道具区域（右侧） ---
        const itemAreaX = slotAreaX + slotAreaWidth + 15;
        // 道具区宽度固定为240
        
        // 道具背景
        const itemBgGradient = ctx.createLinearGradient(itemAreaX, row1Y, itemAreaX, row1Y + smallSlotHeight + 30);
        itemBgGradient.addColorStop(0, 'rgba(100, 60, 120, 0.3)');
        itemBgGradient.addColorStop(1, 'rgba(70, 40, 90, 0.3)');
        ctx.fillStyle = itemBgGradient;
        Utils.drawRoundRect(ctx, itemAreaX, row1Y, itemAreaWidth, smallSlotHeight + 30, 10, itemBgGradient, false);
        
        // 道具边框
        ctx.strokeStyle = 'rgba(180, 130, 200, 0.6)';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, itemAreaX, row1Y, itemAreaWidth, smallSlotHeight + 30, 10, null, 'rgba(180, 130, 200, 0.6)');
        
        // 道具标题
        ctx.fillStyle = '#DDA0DD';
        ctx.font = 'bold 12px ' + ui.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText('🎁 道具', itemAreaX + 10, row1Y + 12);
        
        // 绘制道具按钮
        drawCompactItemButtons(ctx, itemAreaX + 15, slotStartY, itemAreaWidth - 30, smallSlotHeight);
        
        // ===== 第二行：手牌区 =====
        const row2Y = row1Y + smallSlotHeight + 45;
        const handAreaWidth = cardWidth * handSize + 30;
        const handAreaX = (canvas.width - handAreaWidth) / 2;
        
        // 手牌区背景
        const handBgGradient = ctx.createLinearGradient(handAreaX, row2Y, handAreaX, row2Y + cardHeight + 35);
        handBgGradient.addColorStop(0, 'rgba(40, 80, 140, 0.3)');
        handBgGradient.addColorStop(1, 'rgba(30, 60, 100, 0.3)');
        ctx.fillStyle = handBgGradient;
        Utils.drawRoundRect(ctx, handAreaX, row2Y, handAreaWidth, cardHeight + 35, 10, handBgGradient, false);
        
        // 手牌区边框
        ctx.strokeStyle = 'rgba(100, 180, 255, 0.5)';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, handAreaX, row2Y, handAreaWidth, cardHeight + 35, 10, null, 'rgba(100, 180, 255, 0.5)');
        
        // 手牌标题
        ctx.fillStyle = '#6BC5FF';
        ctx.font = 'bold 12px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('🎴 手牌', canvas.width / 2, row2Y + 12);
        
        // 绘制手牌
        const cardStartX = handAreaX + 15;
        const cardStartY = row2Y + 25;
        
        for (let i = 0; i < handSize; i++) {
            let cardX = cardStartX + i * cardWidth;
            let cardY = cardStartY;
            const character = hand[i];
            
            // 检查是否有拒绝动画
            const rejectOffset = getCardRejectOffset(i, 'hand');
            if (rejectOffset) {
                cardX += rejectOffset.offsetX;
                cardY += rejectOffset.offsetY;
            }
            
            if (character) {
                // 有角色 - 背景颜色与动物颜色匹配
                const cardBgColor = character.color || 'rgba(35, 60, 100, 0.9)';
                
                // 拒绝动画时添加红色叠加
                if (rejectOffset) {
                    ctx.save();
                    // 红色闪烁效果
                    const flashIntensity = Math.sin(rejectOffset.progress * Math.PI * 4) * 0.3;
                    ctx.shadowColor = `rgba(255, 100, 100, ${0.5 + flashIntensity})`;
                    ctx.shadowBlur = 15;
                }
                
                ctx.fillStyle = cardBgColor;
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth - 8, cardHeight, 8, cardBgColor, false);
                
                // 高光渐变覆盖（让卡牌更有质感）
                const highlightGradient = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardHeight);
                highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
                highlightGradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.1)');
                highlightGradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.05)');
                highlightGradient.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
                ctx.fillStyle = highlightGradient;
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth - 8, cardHeight, 8, highlightGradient, false);
                
                // 边框（使用白色半透明，适配所有颜色）
                ctx.strokeStyle = rejectOffset ? 'rgba(255, 150, 150, 0.8)' : 'rgba(255, 255, 255, 0.6)';
                ctx.lineWidth = rejectOffset ? 3 : 2;
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth - 8, cardHeight, 8, null, ctx.strokeStyle);
                
                if (rejectOffset) {
                    ctx.restore();
                }
                
                // 绘制动物
                const previewX = cardX + (cardWidth - 8) / 2;
                Render3D.draw3DAnimalCard(ctx, previewX, cardY + 38, 22, player.species, character.color);
                
                // 弹药数背景
                ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
                Utils.drawRoundRect(ctx, previewX - 22, cardY + 68, 44, 18, 4, 'rgba(0, 0, 0, 0.6)', false);
                ctx.fillStyle = '#FFD54F';
                ctx.font = 'bold 13px ' + ui.fontFamily;
                ctx.textAlign = 'center';
                ctx.fillText('💎' + character.ammo, previewX, cardY + 80);
                
                // 上场提示（拒绝时显示"已满"提示）
                if (rejectOffset) {
                    ctx.fillStyle = 'rgba(255, 100, 100, 0.9)';
                    ctx.font = 'bold 10px ' + ui.fontFamily;
                    ctx.fillText('❌轨道已满', previewX, cardY + cardHeight - 5);
                } else {
                    const tipAlpha = 0.5 + Math.sin(animationTime * 3 + i) * 0.4;
                    ctx.fillStyle = `rgba(255, 255, 255, ${tipAlpha})`;
                    ctx.font = 'bold 9px ' + ui.fontFamily;
                    ctx.fillText('▶上场', previewX, cardY + cardHeight - 5);
                }
                
                // 绘制CD遮罩效果（手牌独立CD）
                const handCDProgress = getHandCardCDProgress(i);
                if (handCDProgress > 0) {
                    drawCDOverlay(ctx, cardX, cardY, cardWidth - 8, cardHeight, handCDProgress, 8);
                }
            } else {
                // 空卡位
                ctx.fillStyle = 'rgba(40, 60, 90, 0.4)';
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth - 8, cardHeight, 8, 'rgba(40, 60, 90, 0.4)', false);
                ctx.strokeStyle = 'rgba(100, 180, 255, 0.3)';
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 3]);
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth - 8, cardHeight, 8, null, 'rgba(100, 180, 255, 0.3)');
                ctx.setLineDash([]);
            }
        }
        
        // ===== 洗牌按钮（手牌区右侧） =====
        const shuffleCost = CONFIG.MultiPlayer.shuffleCost || 20;
        const btnWidth = 90;
        const btnHeight = 28;
        const btnX = canvas.width / 2 - btnWidth / 2;
        const btnY = row2Y + cardHeight + 5;
        
        const canShuffle = player.score >= shuffleCost;
        
        if (canShuffle) {
            // 可用状态：紫色渐变
            const btnGradient = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnHeight);
            btnGradient.addColorStop(0, 'rgba(130, 100, 200, 0.8)');
            btnGradient.addColorStop(1, 'rgba(90, 60, 150, 0.8)');
            ctx.fillStyle = btnGradient;
            Utils.drawRoundRect(ctx, btnX, btnY, btnWidth, btnHeight, 16, btnGradient, false);
            
            // 发光边框
            ctx.strokeStyle = 'rgba(180, 150, 255, 0.9)';
            ctx.lineWidth = 2;
            Utils.drawRoundRect(ctx, btnX, btnY, btnWidth, btnHeight, 16, null, 'rgba(180, 150, 255, 0.9)');
            
            // 按钮文字
            ctx.fillStyle = 'white';
            ctx.font = 'bold 13px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🔄 洗牌 -' + shuffleCost + '分', btnX + btnWidth / 2, btnY + btnHeight / 2);
        } else {
            // 不可用状态：灰色
            ctx.fillStyle = 'rgba(60, 60, 70, 0.5)';
            Utils.drawRoundRect(ctx, btnX, btnY, btnWidth, btnHeight, 16, 'rgba(60, 60, 70, 0.5)', false);
            
            ctx.strokeStyle = 'rgba(100, 100, 100, 0.4)';
            ctx.lineWidth = 1;
            Utils.drawRoundRect(ctx, btnX, btnY, btnWidth, btnHeight, 16, null, 'rgba(100, 100, 100, 0.4)');
            
            // 按钮文字（灰色）
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.font = 'bold 12px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🔄 洗牌 -' + shuffleCost + '分', btnX + btnWidth / 2, btnY + btnHeight / 2);
        }
        
        // 记录按钮位置
        shuffleButton = {
            x: btnX,
            y: btnY,
            width: btnWidth,
            height: btnHeight,
            enabled: canShuffle
        };
        
        // ===== 牌库UI（左下角） =====
        drawDeckUI(ctx, player, baseY);
    }
    
    /**
     * 检测牌库按钮点击
     */
    function checkDeckButtonClick(tx, ty, player) {
        if (!deckButton) return false;
        
        if (tx >= deckButton.x && tx <= deckButton.x + deckButton.width &&
            ty >= deckButton.y && ty <= deckButton.y + deckButton.height) {
            
            // 播放音效
            if (typeof Sound !== 'undefined') Sound.playBubblePop();
            
            // 切换牌库面板显示状态
            showingDeckPanel = !showingDeckPanel;
            console.log('牌库面板:', showingDeckPanel ? '展开' : '收起');
            
            return true;
        }
        return false;
    }
    
    /**
     * 处理牌库面板点击（点击面板外关闭）
     */
    function handleDeckPanelClick(tx, ty) {
        if (!showingDeckPanel) return false;
        
        // 面板区域
        const panelX = 100;
        const panelY = 150;
        const panelWidth = 520;
        const panelHeight = 500;
        
        // 检查是否点击面板外部
        if (tx < panelX || tx > panelX + panelWidth ||
            ty < panelY || ty > panelY + panelHeight) {
            showingDeckPanel = false;
            return true;
        }
        
        // 检查关闭按钮
        if (tx >= panelX + panelWidth - 35 && tx <= panelX + panelWidth - 5 &&
            ty >= panelY + 5 && ty <= panelY + 35) {
            if (typeof Sound !== 'undefined') Sound.playButtonClick();
            showingDeckPanel = false;
            return true;
        }
        
        return true; // 阻止点击穿透
    }
    
    /**
     * 绘制牌库UI（左下角）
     */
    function drawDeckUI(ctx, player, baseY) {
        const deckConfig = CONFIG.MultiPlayer.deck || {};
        if (!deckConfig.enabled) {
            deckButton = null;
            return;
        }
        
        const ui = CONFIG.UI;
        const deckCount = Player.getDeckCount(player.id);
        const isEmpty = deckCount === 0;
        
        // 牌库位置：左下角（下移以给战备席更多空间）
        const deckX = 15;
        const deckY = baseY + 160;  // 从80改为160，下移80像素
        const deckWidth = 75;
        const deckHeight = 80;      // 稍微缩小高度
        
        // 绘制牌库堆叠效果（多张牌叠加）
        const stackCount = Math.min(5, Math.ceil(deckCount / 5));
        for (let i = stackCount - 1; i >= 0; i--) {
            const offsetX = i * 2;
            const offsetY = i * 2;
            
            if (i > 0) {
                // 底层牌
                ctx.fillStyle = 'rgba(60, 50, 80, 0.6)';
                Utils.drawRoundRect(ctx, deckX + offsetX, deckY - offsetY, deckWidth - 4, deckHeight - 4, 8, ctx.fillStyle, false);
                ctx.strokeStyle = 'rgba(120, 100, 160, 0.4)';
                ctx.lineWidth = 1;
                Utils.drawRoundRect(ctx, deckX + offsetX, deckY - offsetY, deckWidth - 4, deckHeight - 4, 8, null, ctx.strokeStyle);
            }
        }
        
        // 最顶层牌（主牌库）
        if (!isEmpty) {
            // 有牌：显示彩色渐变背景
            const deckGradient = ctx.createLinearGradient(deckX, deckY, deckX, deckY + deckHeight);
            deckGradient.addColorStop(0, 'rgba(80, 60, 120, 0.9)');
            deckGradient.addColorStop(0.5, 'rgba(100, 80, 160, 0.9)');
            deckGradient.addColorStop(1, 'rgba(70, 50, 110, 0.9)');
            ctx.fillStyle = deckGradient;
            Utils.drawRoundRect(ctx, deckX, deckY, deckWidth, deckHeight, 8, deckGradient, false);
            
            // 发光边框
            ctx.strokeStyle = '#B388FF';
            ctx.lineWidth = 2;
            Utils.drawRoundRect(ctx, deckX, deckY, deckWidth, deckHeight, 8, null, '#B388FF');
            
            // 牌库图标（显示玩家对应的动物）
            ctx.fillStyle = 'white';
            ctx.font = '28px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const playerEmoji = getAnimalEmojiBySpecies(player.species);
            ctx.fillText(playerEmoji, deckX + deckWidth / 2, deckY + 35);
            
            // 牌库标题
            ctx.fillStyle = '#E1BEE7';
            ctx.font = 'bold 11px ' + ui.fontFamily;
            ctx.fillText('牌库', deckX + deckWidth / 2, deckY + 60);
            
            // 剩余数量
            ctx.fillStyle = '#B388FF';
            ctx.font = 'bold 14px ' + ui.fontFamily;
            ctx.fillText('×' + deckCount, deckX + deckWidth / 2, deckY + 80);
        } else {
            // 无牌：显示灰色
            ctx.fillStyle = 'rgba(50, 50, 60, 0.7)';
            Utils.drawRoundRect(ctx, deckX, deckY, deckWidth, deckHeight, 8, ctx.fillStyle, false);
            
            ctx.strokeStyle = 'rgba(100, 100, 120, 0.5)';
            ctx.lineWidth = 1;
            Utils.drawRoundRect(ctx, deckX, deckY, deckWidth, deckHeight, 8, null, ctx.strokeStyle);
            
            // 空牌库图标
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.font = '24px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('📭', deckX + deckWidth / 2, deckY + 40);
            
            // 空提示
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.font = '11px ' + ui.fontFamily;
            ctx.fillText('牌库已空', deckX + deckWidth / 2, deckY + 70);
        }
        
        // 记录牌库按钮位置（用于点击检测）
        deckButton = {
            x: deckX,
            y: deckY,
            width: deckWidth,
            height: deckHeight,
            enabled: !isEmpty
        };
        
        // 绘制弃牌区（在牌库下方）
        drawDiscardPileUI(ctx, player, deckY + deckHeight + 10);
    }
    
    /**
     * 绘制弃牌区UI
     */
    function drawDiscardPileUI(ctx, player, baseY) {
        const ui = CONFIG.UI;
        const discardPile = Player.getDiscardPile(player.id);
        const discardCount = discardPile.length;
        
        // 弃牌区位置：牌库下方
        const discardX = 15;
        const discardY = baseY;
        const discardWidth = 75;
        const discardHeight = 45;  // 稍微缩小高度
        
        // 绘制弃牌区背景
        if (discardCount > 0) {
            // 有弃牌：显示堆叠效果
            const stackCount = Math.min(3, discardCount);
            for (let i = stackCount - 1; i >= 0; i--) {
                const offsetX = i * 1;
                const offsetY = -i * 1;
                
                // 获取对应弃牌的颜色
                const cardIndex = discardCount - 1 - i;
                const card = discardPile[cardIndex];
                const isGrayed = card && card.isGrayed;
                
                if (isGrayed) {
                    // 灰色（子弹用完）
                    ctx.fillStyle = 'rgba(80, 80, 90, 0.8)';
                } else {
                    // 保持原色但半透明（战备区溢出）
                    const cardColor = card ? card.color : '#888888';
                    ctx.fillStyle = cardColor;
                    ctx.globalAlpha = 0.6;
                }
                
                Utils.drawRoundRect(ctx, discardX + offsetX, discardY + offsetY, discardWidth - 4, discardHeight - 4, 6, ctx.fillStyle, false);
                ctx.globalAlpha = 1.0;
                
                // 边框
                ctx.strokeStyle = isGrayed ? 'rgba(100, 100, 110, 0.5)' : 'rgba(150, 150, 160, 0.6)';
                ctx.lineWidth = 1;
                Utils.drawRoundRect(ctx, discardX + offsetX, discardY + offsetY, discardWidth - 4, discardHeight - 4, 6, null, ctx.strokeStyle);
            }
            
            // 弃牌区标签
            ctx.fillStyle = 'rgba(150, 150, 160, 0.9)';
            ctx.font = 'bold 10px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('弃牌区', discardX + discardWidth / 2, discardY + 18);
            
            // 数量显示
            ctx.fillStyle = 'rgba(200, 200, 210, 0.9)';
            ctx.font = 'bold 12px ' + ui.fontFamily;
            ctx.fillText('×' + discardCount, discardX + discardWidth / 2, discardY + 38);
        } else {
            // 无弃牌：显示空状态
            ctx.fillStyle = 'rgba(40, 40, 50, 0.5)';
            Utils.drawRoundRect(ctx, discardX, discardY, discardWidth, discardHeight, 6, ctx.fillStyle, false);
            
            ctx.strokeStyle = 'rgba(80, 80, 90, 0.3)';
            ctx.lineWidth = 1;
            Utils.drawRoundRect(ctx, discardX, discardY, discardWidth, discardHeight, 6, null, ctx.strokeStyle);
            
            // 空弃牌区标签
            ctx.fillStyle = 'rgba(100, 100, 110, 0.6)';
            ctx.font = '10px ' + ui.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('弃牌区', discardX + discardWidth / 2, discardY + discardHeight / 2);
        }
        
        // 记录弃牌区按钮位置（用于点击检测）
        discardPileButton = {
            x: discardX,
            y: discardY,
            width: discardWidth,
            height: discardHeight
        };
    }
    
    /**
     * 绘制弃牌区详情面板
     */
    function drawDiscardPanel(ctx, player) {
        if (!showingDiscardPanel) return;
        
        const ui = CONFIG.UI;
        const discardPile = Player.getDiscardPile(player.id);
        const discardCount = discardPile.length;
        
        // 面板尺寸和位置（居中显示）
        const panelWidth = 520;
        const panelHeight = 450;
        const panelX = (canvas.width - panelWidth) / 2;
        const panelY = (canvas.height - panelHeight) / 2;
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 面板背景（灰色调）
        const panelGradient = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelHeight);
        panelGradient.addColorStop(0, 'rgba(60, 60, 70, 0.95)');
        panelGradient.addColorStop(0.5, 'rgba(50, 50, 60, 0.95)');
        panelGradient.addColorStop(1, 'rgba(40, 40, 50, 0.95)');
        ctx.fillStyle = panelGradient;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 15, panelGradient, false);
        
        // 面板边框（灰色）
        ctx.strokeStyle = '#888899';
        ctx.lineWidth = 3;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 15, null, '#888899');
        
        // 面板标题
        ctx.fillStyle = '#CCCCDD';
        ctx.font = 'bold 22px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🗑️ 弃牌区 (' + discardCount + '张)', panelX + panelWidth / 2, panelY + 35);
        
        // 关闭按钮
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        Utils.drawRoundRect(ctx, panelX + panelWidth - 40, panelY + 10, 30, 30, 6, ctx.fillStyle, false);
        ctx.fillStyle = 'white';
        ctx.font = '18px Arial';
        ctx.fillText('✖', panelX + panelWidth - 25, panelY + 25);
        
        if (discardCount === 0) {
            // 空弃牌区提示
            ctx.fillStyle = 'rgba(150, 150, 160, 0.7)';
            ctx.font = '18px ' + ui.fontFamily;
            ctx.fillText('弃牌区为空', panelX + panelWidth / 2, panelY + panelHeight / 2);
            ctx.font = '14px ' + ui.fontFamily;
            ctx.fillText('用完子弹或战备区溢出的卡牌会进入这里', panelX + panelWidth / 2, panelY + panelHeight / 2 + 30);
        } else {
            // 卡牌网格布局
            const cardWidth = 85;
            const cardHeight = 110;
            const cardGap = 12;
            const cardsPerRow = 5;
            const startX = panelX + (panelWidth - cardsPerRow * (cardWidth + cardGap) + cardGap) / 2;
            const startY = panelY + 70;
            
            // 显示所有弃牌
            const maxVisibleCards = 20;
            const displayCards = discardPile.slice(0, maxVisibleCards);
            
            displayCards.forEach(function(card, index) {
                const row = Math.floor(index / cardsPerRow);
                const col = index % cardsPerRow;
                const cardX = startX + col * (cardWidth + cardGap);
                const cardY = startY + row * (cardHeight + cardGap);
                
                const isGrayed = card.isGrayed;
                const reason = card.discardReason;
                
                // 卡牌背景
                if (isGrayed) {
                    // 灰色（子弹用完）
                    ctx.fillStyle = 'rgba(80, 80, 90, 0.9)';
                } else {
                    // 保持原色（战备区溢出）
                    ctx.fillStyle = card.color || '#888888';
                }
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth, cardHeight, 10, ctx.fillStyle, false);
                
                // 卡牌边框
                ctx.strokeStyle = isGrayed ? 'rgba(100, 100, 110, 0.8)' : 'rgba(200, 200, 210, 0.6)';
                ctx.lineWidth = 2;
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth, cardHeight, 10, null, ctx.strokeStyle);
                
                // 动物图标
                ctx.fillStyle = isGrayed ? 'rgba(150, 150, 160, 0.7)' : '#FFFFFF';
                ctx.font = '32px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(getAnimalEmojiBySpecies(player.species), cardX + cardWidth / 2, cardY + 35);
                
                // 弃牌原因标签
                const reasonLabel = reason === 'empty' ? '💀 已耗尽' : '📦 溢出';
                const reasonBgColor = reason === 'empty' ? 'rgba(100, 50, 50, 0.8)' : 'rgba(80, 80, 50, 0.8)';
                ctx.fillStyle = reasonBgColor;
                Utils.drawRoundRect(ctx, cardX + 5, cardY + 55, cardWidth - 10, 22, 4, ctx.fillStyle, false);
                ctx.fillStyle = reason === 'empty' ? '#FF9999' : '#FFDD88';
                ctx.font = 'bold 11px ' + ui.fontFamily;
                ctx.fillText(reasonLabel, cardX + cardWidth / 2, cardY + 66);
                
                // 剩余弹药显示（如果有）
                const ammoLeft = card.ammo || 0;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
                Utils.drawRoundRect(ctx, cardX + 5, cardY + cardHeight - 28, cardWidth - 10, 22, 4, ctx.fillStyle, false);
                ctx.fillStyle = ammoLeft > 0 ? '#FFD54F' : '#888888';
                ctx.font = 'bold 12px ' + ui.fontFamily;
                ctx.fillText('💎 ' + ammoLeft, cardX + cardWidth / 2, cardY + cardHeight - 17);
            });
            
            // 如果有更多弃牌
            if (discardCount > maxVisibleCards) {
                ctx.fillStyle = 'rgba(150, 150, 160, 0.7)';
                ctx.font = '14px ' + ui.fontFamily;
                ctx.fillText('... 还有 ' + (discardCount - maxVisibleCards) + ' 张弃牌',
                    panelX + panelWidth / 2, startY + Math.ceil(maxVisibleCards / cardsPerRow) * (cardHeight + cardGap) + 15);
            }
        }
    }
    
    /**
     * 检测弃牌区按钮点击
     */
    function checkDiscardPileButtonClick(tx, ty) {
        if (!discardPileButton) return false;
        
        if (tx >= discardPileButton.x && tx <= discardPileButton.x + discardPileButton.width &&
            ty >= discardPileButton.y && ty <= discardPileButton.y + discardPileButton.height) {
            if (typeof Sound !== 'undefined') Sound.playBubblePop();
            showingDiscardPanel = !showingDiscardPanel;
            console.log('弃牌区面板:', showingDiscardPanel ? '展开' : '收起');
            return true;
        }
        return false;
    }
    
    /**
     * 处理弃牌区面板点击（关闭按钮）
     */
    function handleDiscardPanelClick(tx, ty) {
        if (!showingDiscardPanel) return false;
        
        const panelWidth = 520;
        const panelHeight = 450;
        const panelX = (canvas.width - panelWidth) / 2;
        const panelY = (canvas.height - panelHeight) / 2;
        
        // 检查关闭按钮
        const closeX = panelX + panelWidth - 40;
        const closeY = panelY + 10;
        if (tx >= closeX && tx <= closeX + 30 && ty >= closeY && ty <= closeY + 30) {
            showingDiscardPanel = false;
            if (typeof Sound !== 'undefined') Sound.playBubblePop();
            return true;
        }
        
        // 点击面板外部关闭
        if (tx < panelX || tx > panelX + panelWidth || ty < panelY || ty > panelY + panelHeight) {
            showingDiscardPanel = false;
            return true;
        }
        
        return true;  // 点击面板内部，阻止其他操作
    }
    
    /**
     * 根据玩家物种获取动物emoji
     * @param species 玩家物种（pig/sheep/horse）
     */
    function getAnimalEmojiBySpecies(species) {
        const speciesMap = {
            'pig': '🐷',
            'sheep': '🐑',
            'horse': '🐴'
        };
        return speciesMap[species] || '🐾';
    }
    
    /**
     * 根据十六进制颜色获取动物emoji（备用）
     */
    function getAnimalEmojiByColor(hexColor) {
        if (!hexColor) return '🐾';
        
        // 根据十六进制颜色映射到动物
        const colorLower = hexColor.toLowerCase();
        
        // 红色系
        if (colorLower.includes('f74') || colorLower.includes('ff4') || colorLower === '#ff4757') {
            return '🐷';
        }
        // 绿色系
        if (colorLower.includes('2ed') || colorLower.includes('573') || colorLower === '#2ed573') {
            return '🐸';
        }
        // 蓝色系
        if (colorLower.includes('1e9') || colorLower.includes('90f') || colorLower === '#1e90ff') {
            return '🐰';
        }
        // 黄色系
        if (colorLower.includes('ffd') || colorLower.includes('93d') || colorLower === '#ffd93d') {
            return '🐥';
        }
        // 粉色系
        if (colorLower.includes('ff6') || colorLower.includes('b9d') || colorLower === '#ff6b9d') {
            return '🐱';
        }
        // 紫色系
        if (colorLower.includes('a85') || colorLower.includes('5f7') || colorLower === '#a855f7') {
            return '🦄';
        }
        // 橙色系
        if (colorLower.includes('ff8') || colorLower.includes('c42') || colorLower === '#ff8c42') {
            return '🦊';
        }
        
        return '🐾';
    }
    
    /**
     * 绘制牌库面板（展开显示所有牌）
     */
    function drawDeckPanel(ctx, player) {
        if (!showingDeckPanel) return;
        
        const ui = CONFIG.UI;
        const deck = Player.getDeck(player.id);
        const deckCount = deck ? deck.length : 0;
        
        // 面板尺寸和位置（居中显示）
        const panelWidth = 520;
        const panelHeight = 500;
        const panelX = (CONFIG.Screen.width - panelWidth) / 2;
        const panelY = 150;
        
        // 半透明遮罩
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);
        
        // 面板背景
        const gradient = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelHeight);
        gradient.addColorStop(0, 'rgba(40, 30, 70, 0.95)');
        gradient.addColorStop(1, 'rgba(25, 20, 45, 0.95)');
        ctx.fillStyle = gradient;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 16, ctx.fillStyle, false);
        
        // 面板边框
        ctx.strokeStyle = '#B388FF';
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 16, null, ctx.strokeStyle);
        
        // 标题栏
        ctx.fillStyle = 'rgba(179, 136, 255, 0.2)';
        Utils.drawRoundRect(ctx, panelX, panelY, panelWidth, 50, 16, ctx.fillStyle, false);
        
        // 标题
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 22px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📚 牌库 (' + deckCount + '张)', panelX + panelWidth / 2, panelY + 25);
        
        // 关闭按钮
        ctx.fillStyle = 'rgba(255, 100, 100, 0.8)';
        Utils.drawRoundRect(ctx, panelX + panelWidth - 40, panelY + 10, 30, 30, 6, ctx.fillStyle, false);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 18px Arial';
        ctx.fillText('✕', panelX + panelWidth - 25, panelY + 25);
        
        // 卡牌展示区域
        if (deckCount === 0) {
            // 空牌库提示
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.font = '48px Arial';
            ctx.fillText('📭', panelX + panelWidth / 2, panelY + panelHeight / 2 - 20);
            ctx.font = '18px ' + ui.fontFamily;
            ctx.fillText('牌库已空', panelX + panelWidth / 2, panelY + panelHeight / 2 + 30);
        } else {
            // 卡牌网格布局
            const cardWidth = 70;
            const cardHeight = 90;
            const cardGap = 10;
            const cardsPerRow = 6;
            const startX = panelX + (panelWidth - cardsPerRow * (cardWidth + cardGap) + cardGap) / 2;
            const startY = panelY + 70;
            
            // 绘制所有卡牌
            const maxVisibleCards = 24;
            const displayDeck = deck.slice(0, maxVisibleCards);
            
            displayDeck.forEach(function(card, index) {
                const row = Math.floor(index / cardsPerRow);
                const col = index % cardsPerRow;
                const cardX = startX + col * (cardWidth + cardGap);
                const cardY = startY + row * (cardHeight + cardGap);
                
                // 卡牌背景 (card.color 已经是十六进制颜色值)
                const cardColor = card.color || '#888888';
                ctx.fillStyle = cardColor;
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth, cardHeight, 8, ctx.fillStyle, false);
                
                // 卡牌边框
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
                ctx.lineWidth = 2;
                Utils.drawRoundRect(ctx, cardX, cardY, cardWidth, cardHeight, 8, null, ctx.strokeStyle);
                
                // 动物图标（根据玩家物种统一显示）
                ctx.fillStyle = '#FFFFFF';
                ctx.font = '28px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const animalEmoji = getAnimalEmojiBySpecies(player.species);
                ctx.fillText(animalEmoji, cardX + cardWidth / 2, cardY + cardHeight / 2 - 10);
                
                // 弹药数量
                ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                Utils.drawRoundRect(ctx, cardX + 5, cardY + cardHeight - 25, cardWidth - 10, 20, 4, ctx.fillStyle, false);
                ctx.fillStyle = '#FFD54F';
                ctx.font = 'bold 12px ' + ui.fontFamily;
                ctx.fillText('💎' + (card.ammo || 0), cardX + cardWidth / 2, cardY + cardHeight - 15);
            });
            
            // 如果还有更多卡牌未显示
            if (deckCount > maxVisibleCards) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.font = '14px ' + ui.fontFamily;
                ctx.textAlign = 'center';
                ctx.fillText('... 还有 ' + (deckCount - maxVisibleCards) + ' 张牌', 
                    panelX + panelWidth / 2, panelY + panelHeight - 25);
            }
        }
        
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
    }
    
    /**
     * 绘制紧凑版道具按钮（嵌入到战备席右侧区域）
     */
    function drawCompactItemButtons(ctx, x, y, width, height) {
        const currentPlayer = Player.getCurrent();
        if (!currentPlayer) return;
        
        const items = currentPlayer.items || {};
        const buffs = Player.getBuffs(currentPlayer.id) || {};
        const ui = CONFIG.UI;
        
        // 清空按钮列表
        itemButtons = [];
        
        // 横向排列三个道具按钮
        const btnWidth = 70;
        const btnHeight = 92;
        const btnGap = 6;
        const totalBtnWidth = btnWidth * 3 + btnGap * 2;
        const btnStartX = x + (width - totalBtnWidth) / 2;
        
        // 万能牌按钮
        const wildCount = items.wildCard || 0;
        drawCompactItemButton(ctx, btnStartX, y, btnWidth, btnHeight, 
            '🌈', wildCount, 'wildCard', wildCount > 0, '万能');
        
        // 增强牌按钮
        const enhanceCount = items.enhanceCard || 0;
        const enhanceActive = buffs.enhanceSlot && buffs.enhanceSlot.active;
        // 计算增强牌剩余时间（用于最后5秒闪烁）
        let enhanceExpiring = false;
        let enhanceRemainingTime = 0;
        if (enhanceActive && buffs.enhanceSlot.endTime) {
            enhanceRemainingTime = (buffs.enhanceSlot.endTime - Date.now()) / 1000;
            enhanceExpiring = enhanceRemainingTime <= 5 && enhanceRemainingTime > 0;
        }
        drawCompactItemButton(ctx, btnStartX + btnWidth + btnGap, y, btnWidth, btnHeight, 
            '➕', enhanceCount, 'enhanceCard', enhanceCount > 0, '增强', enhanceActive, enhanceExpiring, enhanceRemainingTime);
        
        // 加速牌按钮
        const speedCount = items.speedCard || 0;
        const speedActive = buffs.speedBoost && buffs.speedBoost.active;
        // 计算加速牌剩余时间（用于最后5秒闪烁）
        let speedExpiring = false;
        let speedRemainingTime = 0;
        if (speedActive && buffs.speedBoost.endTime) {
            speedRemainingTime = (buffs.speedBoost.endTime - Date.now()) / 1000;
            speedExpiring = speedRemainingTime <= 5 && speedRemainingTime > 0;
        }
        drawCompactItemButton(ctx, btnStartX + (btnWidth + btnGap) * 2, y, btnWidth, btnHeight, 
            '⚡', speedCount, 'speedCard', speedCount > 0, '加速', speedActive, speedExpiring, speedRemainingTime);
    }
    
    /**
     * 绘制单个紧凑道具按钮
     * @param isExpiring 是否即将到期（最后5秒）
     * @param remainingTime 剩余时间（秒）
     */
    function drawCompactItemButton(ctx, x, y, w, h, icon, count, itemId, enabled, label, isActive, isExpiring, remainingTime) {
        const ui = CONFIG.UI;
        
        // 计算闪烁效果（最后5秒时以1秒为周期闪烁红光）
        let flashRed = false;
        if (isExpiring && remainingTime !== undefined) {
            // 以1秒为周期闪烁（0.5秒红，0.5秒正常）
            flashRed = Math.floor(remainingTime * 2) % 2 === 0;
        }
        
        // 按钮背景
        if (flashRed) {
            // 即将到期闪烁红光
            ctx.fillStyle = 'rgba(255, 80, 80, 0.7)';
        } else if (isActive) {
            // buff 激活中，显示金色
            ctx.fillStyle = 'rgba(200, 160, 60, 0.6)';
        } else if (enabled) {
            ctx.fillStyle = 'rgba(140, 80, 160, 0.5)';
        } else {
            ctx.fillStyle = 'rgba(80, 80, 80, 0.4)';
        }
        Utils.drawRoundRect(ctx, x, y, w, h, 6, ctx.fillStyle, false);
        
        // 边框（闪烁时显示红色边框）
        if (flashRed) {
            ctx.strokeStyle = '#FF4444';  // 红色边框表示即将到期
            ctx.lineWidth = 3;
        } else if (isActive) {
            ctx.strokeStyle = '#FFD700';  // 金色边框表示激活中
            ctx.lineWidth = 2;
        } else {
            ctx.strokeStyle = enabled ? '#DDA0DD' : 'rgba(120, 120, 120, 0.5)';
            ctx.lineWidth = 1.5;
        }
        Utils.drawRoundRect(ctx, x, y, w, h, 6, null, ctx.strokeStyle);
        
        // 标签文字（顶部）- 闪烁时显示倒计时
        if (label) {
            if (isExpiring && remainingTime !== undefined) {
                // 即将到期时显示倒计时
                ctx.fillStyle = flashRed ? '#FF4444' : '#FFD700';
                ctx.font = 'bold 10px ' + ui.fontFamily;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(Math.ceil(remainingTime) + 's', x + w/2, y + 12);
            } else {
                ctx.fillStyle = isActive ? '#FFD700' : (enabled ? '#DDA0DD' : 'rgba(180, 180, 180, 0.5)');
                ctx.font = 'bold 10px ' + ui.fontFamily;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, x + w/2, y + 12);
            }
        }
        
        // 图标
        ctx.font = '22px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = enabled ? 'white' : 'rgba(200, 200, 200, 0.5)';
        ctx.fillText(icon, x + w/2, y + h/2 + 2);
        
        // 数量
        ctx.fillStyle = enabled ? '#DDA0DD' : 'rgba(180, 180, 180, 0.5)';
        ctx.font = 'bold 11px ' + ui.fontFamily;
        ctx.fillText('×' + count, x + w/2, y + h - 10);
        
        // 激活状态指示
        if (isActive) {
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 9px ' + ui.fontFamily;
            ctx.fillText('激活中', x + w/2, y + h - 22);
        }
        
        // 记录按钮位置
        itemButtons.push({
            x: x,
            y: y,
            width: w,
            height: h,
            itemId: itemId,
            enabled: enabled
        });
    }
    
    // 绘制多人模式的场上角色
    function drawMultiPlayerCharacters(ctx) {
        // 收集所有场上角色
        const allCharacters = Player.getAllTrackCharacters();
        
        // 按Y坐标排序
        allCharacters.sort((a, b) => a.y - b.y);
        
        // 绘制所有角色
        allCharacters.forEach(c => c.draw(ctx));
    }
    
    // ==================== 道具系统函数 ====================
    
    /**
     * 更新门的状态
     */
    function updateGates(dt) {
        for (let i = activeGates.length - 1; i >= 0; i--) {
            const gate = activeGates[i];
            gate.timer -= dt / 1000;  // 转换为秒
            
            if (gate.timer <= 0) {
                // 门消失
                console.log('门消失:', gate.type);
                activeGates.splice(i, 1);
            }
        }
    }
    
    /**
     * 检测门与角色的碰撞
     */
    function checkGateCollisions() {
        const allCharacters = Player.getAllTrackCharacters();
        
        for (const gate of activeGates) {
            for (const character of allCharacters) {
                // 只检测轨道上的角色
                if (character.state !== 'track') continue;
                
                // 己方角色不受影响
                if (character.ownerId === gate.ownerId) continue;
                
                // 已经触发过的角色不再触发
                if (gate.triggeredCharacters.has(character)) continue;
                
                // 计算距离（简化为2D距离检测）
                const dx = character.x - gate.x;
                const dy = character.y - gate.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                // 碰撞检测（使用门的宽度作为触发范围）
                const triggerRange = gate.width / 2 + CONFIG.Pig.radius;
                
                if (dist < triggerRange) {
                    // 标记已触发
                    gate.triggeredCharacters.add(character);
                    
                    // 根据门的类型执行效果
                    if (gate.type === 'freezeGate') {
                        // 冻结门：冻结角色
                        character.freeze(CONFIG.Items.freezeGate.freezeDuration);
                    } else if (gate.type === 'colorGate') {
                        // 变色门：检查颜色是否匹配
                        if (character.color !== gate.color) {
                            // 颜色不匹配，踢出轨道
                            character.kickOut();
                            console.log('颜色不匹配，踢出轨道！', character.color, '!=', gate.color);
                        } else {
                            console.log('颜色匹配，通过！', character.color);
                        }
                    }
                }
            }
        }
    }
    
    /**
     * 绘制门
     */
    function drawGates(ctx) {
        for (const gate of activeGates) {
            const pulse = Math.sin(animationTime * 6) * 0.2 + 0.8;
            
            if (gate.type === 'freezeGate') {
                // 冻结门：红色激光门效果
                drawFreezeGate(ctx, gate, pulse);
            } else if (gate.type === 'colorGate') {
                // 变色门：彩虹门效果
                drawColorGate(ctx, gate, pulse);
            }
        }
    }
    
    /**
     * 绘制冻结门（3D立体效果，门框贴合轨道边界）
     */
    function drawFreezeGate(ctx, gate, pulse) {
        const innerPos = gate.innerPos || { x: gate.x, y: gate.y - 14 };
        const outerPos = gate.outerPos || { x: gate.x, y: gate.y + 14 };
        const h = gate.height;
        const pillarWidth = 14;
        const pillarDepth = 8;  // 立体深度
        
        // 颜色定义
        const baseColor = '#4a4a5a';
        const lightColor = '#6a6a7a';
        const darkColor = '#2a2a3a';
        const accentColor = '#FF4444';
        
        // === 绘制外侧门柱（3D效果）===
        draw3DPillar(ctx, outerPos.x, outerPos.y, pillarWidth, h, pillarDepth, baseColor, lightColor, darkColor);
        
        // === 绘制内侧门柱（3D效果）===
        draw3DPillar(ctx, innerPos.x, innerPos.y, pillarWidth, h, pillarDepth, baseColor, lightColor, darkColor);
        
        // === 绘制顶部横梁（连接两个门柱）===
        draw3DBeam(ctx, innerPos, outerPos, h, pillarDepth, baseColor, lightColor, darkColor);
        
        // === 绘制激光平面（立体效果）===
        drawLaserPlane(ctx, innerPos, outerPos, h, pulse, accentColor);
        
        // === 绘制门柱顶部装饰灯 ===
        drawPillarLight(ctx, innerPos.x, innerPos.y - h, pulse, accentColor);
        drawPillarLight(ctx, outerPos.x, outerPos.y - h, pulse, accentColor);
        
        // 图标和时间
        const centerX = (innerPos.x + outerPos.x) / 2;
        const centerY = (innerPos.y + outerPos.y) / 2;
        
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🚫', centerX, centerY - h - 12);
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 11px Arial';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 3;
        ctx.fillText(Math.ceil(gate.timer) + 's', centerX, centerY + 18);
        ctx.shadowBlur = 0;
    }
    
    /**
     * 绘制3D门柱
     */
    function draw3DPillar(ctx, x, y, width, height, depth, baseColor, lightColor, darkColor) {
        const hw = width / 2;
        
        // 门柱底面（阴影）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, hw + 2, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 门柱主体（正面）
        ctx.fillStyle = baseColor;
        ctx.fillRect(x - hw, y - height, width, height);
        
        // 左侧面（深色，模拟阴影）
        ctx.fillStyle = darkColor;
        ctx.beginPath();
        ctx.moveTo(x - hw, y - height);
        ctx.lineTo(x - hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x - hw - depth, y - depth * 0.5);
        ctx.lineTo(x - hw, y);
        ctx.closePath();
        ctx.fill();
        
        // 顶面（浅色，模拟高光）
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(x - hw, y - height);
        ctx.lineTo(x - hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x + hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x + hw, y - height);
        ctx.closePath();
        ctx.fill();
        
        // 右侧面（稍浅）
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(x + hw, y - height);
        ctx.lineTo(x + hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x + hw - depth, y - depth * 0.5);
        ctx.lineTo(x + hw, y);
        ctx.closePath();
        ctx.fill();
        
        // 门柱装饰条
        ctx.fillStyle = darkColor;
        ctx.fillRect(x - 2, y - height + 5, 4, height - 10);
    }
    
    /**
     * 绘制3D横梁
     */
    function draw3DBeam(ctx, innerPos, outerPos, height, depth, baseColor, lightColor, darkColor) {
        const beamHeight = 10;
        const topY = Math.min(innerPos.y, outerPos.y) - height;
        
        // 横梁主体
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height);
        ctx.lineTo(outerPos.x, outerPos.y - height);
        ctx.lineTo(outerPos.x, outerPos.y - height - beamHeight);
        ctx.lineTo(innerPos.x, innerPos.y - height - beamHeight);
        ctx.closePath();
        ctx.fill();
        
        // 横梁顶面
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height - beamHeight);
        ctx.lineTo(innerPos.x - depth, innerPos.y - height - beamHeight - depth * 0.5);
        ctx.lineTo(outerPos.x - depth, outerPos.y - height - beamHeight - depth * 0.5);
        ctx.lineTo(outerPos.x, outerPos.y - height - beamHeight);
        ctx.closePath();
        ctx.fill();
    }
    
    /**
     * 绘制激光平面（立体效果）
     */
    function drawLaserPlane(ctx, innerPos, outerPos, height, pulse, accentColor) {
        const margin = 8;
        const laserTop = Math.min(innerPos.y, outerPos.y) - height + margin;
        const laserBottom = Math.max(innerPos.y, outerPos.y) - margin;
        const laserHeight = Math.abs(laserBottom - laserTop);
        
        // 多层发光效果
        for (let i = 3; i >= 0; i--) {
            const alpha = (0.08 + i * 0.08) * pulse;
            const expand = i * 3;
            
            ctx.fillStyle = `rgba(255, ${80 + i * 40}, ${80 + i * 30}, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(innerPos.x, innerPos.y - height + margin - expand);
            ctx.lineTo(outerPos.x, outerPos.y - height + margin - expand);
            ctx.lineTo(outerPos.x, outerPos.y - margin + expand);
            ctx.lineTo(innerPos.x, innerPos.y - margin + expand);
            ctx.closePath();
            ctx.fill();
        }
        
        // 激光核心
        const gradient = ctx.createLinearGradient(innerPos.x, 0, outerPos.x, 0);
        gradient.addColorStop(0, `rgba(255, 100, 100, ${0.2 * pulse})`);
        gradient.addColorStop(0.5, `rgba(255, 200, 200, ${0.7 * pulse})`);
        gradient.addColorStop(1, `rgba(255, 100, 100, ${0.2 * pulse})`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height + margin + 5);
        ctx.lineTo(outerPos.x, outerPos.y - height + margin + 5);
        ctx.lineTo(outerPos.x, outerPos.y - margin - 5);
        ctx.lineTo(innerPos.x, innerPos.y - margin - 5);
        ctx.closePath();
        ctx.fill();
        
        // 边缘发光线
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 10 * pulse;
        ctx.strokeStyle = `rgba(255, 150, 150, ${0.8 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height + margin + 3);
        ctx.lineTo(outerPos.x, outerPos.y - height + margin + 3);
        ctx.lineTo(outerPos.x, outerPos.y - margin - 3);
        ctx.lineTo(innerPos.x, innerPos.y - margin - 3);
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
    
    /**
     * 绘制门柱顶部装饰灯
     */
    function drawPillarLight(ctx, x, y, pulse, color) {
        // 发光效果
        ctx.shadowColor = color;
        ctx.shadowBlur = 15 * pulse;
        
        ctx.beginPath();
        ctx.arc(x, y - 5, 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, ${100 + 100 * pulse}, ${100 + 100 * pulse}, ${0.9})`;
        ctx.fill();
        
        // 内核
        ctx.beginPath();
        ctx.arc(x, y - 5, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'white';
        ctx.fill();
        
        ctx.shadowBlur = 0;
    }
    
    /**
     * 绘制变色门（3D立体效果，门框贴合轨道边界）
     */
    function drawColorGate(ctx, gate, pulse) {
        const innerPos = gate.innerPos || { x: gate.x, y: gate.y - 14 };
        const outerPos = gate.outerPos || { x: gate.x, y: gate.y + 14 };
        const h = gate.height;
        const gateColor = gate.color;
        const pillarWidth = 14;
        const pillarDepth = 8;
        
        // 从门颜色生成门柱颜色
        const rgb = hexToRgb(gateColor);
        const baseColor = `rgb(${Math.floor(parseInt(rgb.split(',')[0]) * 0.4)}, ${Math.floor(parseInt(rgb.split(',')[1]) * 0.4)}, ${Math.floor(parseInt(rgb.split(',')[2]) * 0.4)})`;
        const lightColor = `rgb(${Math.floor(parseInt(rgb.split(',')[0]) * 0.6)}, ${Math.floor(parseInt(rgb.split(',')[1]) * 0.6)}, ${Math.floor(parseInt(rgb.split(',')[2]) * 0.6)})`;
        const darkColor = `rgb(${Math.floor(parseInt(rgb.split(',')[0]) * 0.25)}, ${Math.floor(parseInt(rgb.split(',')[1]) * 0.25)}, ${Math.floor(parseInt(rgb.split(',')[2]) * 0.25)})`;
        
        // === 绘制外侧门柱 ===
        draw3DColorPillar(ctx, outerPos.x, outerPos.y, pillarWidth, h, pillarDepth, gateColor);
        
        // === 绘制内侧门柱 ===
        draw3DColorPillar(ctx, innerPos.x, innerPos.y, pillarWidth, h, pillarDepth, gateColor);
        
        // === 绘制顶部横梁 ===
        draw3DColorBeam(ctx, innerPos, outerPos, h, pillarDepth, gateColor);
        
        // === 绘制颜色光束平面 ===
        drawColorLaserPlane(ctx, innerPos, outerPos, h, pulse, gateColor);
        
        // === 绘制门柱顶部装饰灯 ===
        drawPillarLight(ctx, innerPos.x, innerPos.y - h, pulse, gateColor);
        drawPillarLight(ctx, outerPos.x, outerPos.y - h, pulse, gateColor);
        
        // 颜色指示圆（中央）
        const centerX = (innerPos.x + outerPos.x) / 2;
        const centerY = (innerPos.y + outerPos.y) / 2;
        const indicatorY = centerY - h / 2;
        
        ctx.shadowColor = gateColor;
        ctx.shadowBlur = 15 * pulse;
        ctx.beginPath();
        ctx.arc(centerX, indicatorY, 14, 0, Math.PI * 2);
        ctx.fillStyle = gateColor;
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        // 内圆高光
        ctx.beginPath();
        ctx.arc(centerX - 3, indicatorY - 3, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fill();
        
        // 图标和时间
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🌈', centerX, centerY - h - 12);
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 11px Arial';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 3;
        ctx.fillText(Math.ceil(gate.timer) + 's', centerX, centerY + 18);
        ctx.shadowBlur = 0;
    }
    
    /**
     * 绘制带颜色的3D门柱
     */
    function draw3DColorPillar(ctx, x, y, width, height, depth, accentColor) {
        const hw = width / 2;
        const rgb = hexToRgb(accentColor);
        const r = parseInt(rgb.split(',')[0]);
        const g = parseInt(rgb.split(',')[1]);
        const b = parseInt(rgb.split(',')[2]);
        
        const baseColor = `rgb(${Math.floor(r * 0.3 + 50)}, ${Math.floor(g * 0.3 + 50)}, ${Math.floor(b * 0.3 + 50)})`;
        const lightColor = `rgb(${Math.floor(r * 0.5 + 80)}, ${Math.floor(g * 0.5 + 80)}, ${Math.floor(b * 0.5 + 80)})`;
        const darkColor = `rgb(${Math.floor(r * 0.15 + 20)}, ${Math.floor(g * 0.15 + 20)}, ${Math.floor(b * 0.15 + 20)})`;
        
        // 底部阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, hw + 2, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 主体
        ctx.fillStyle = baseColor;
        ctx.fillRect(x - hw, y - height, width, height);
        
        // 左侧面
        ctx.fillStyle = darkColor;
        ctx.beginPath();
        ctx.moveTo(x - hw, y - height);
        ctx.lineTo(x - hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x - hw - depth, y - depth * 0.5);
        ctx.lineTo(x - hw, y);
        ctx.closePath();
        ctx.fill();
        
        // 顶面
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(x - hw, y - height);
        ctx.lineTo(x - hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x + hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x + hw, y - height);
        ctx.closePath();
        ctx.fill();
        
        // 右侧面
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(x + hw, y - height);
        ctx.lineTo(x + hw - depth, y - height - depth * 0.5);
        ctx.lineTo(x + hw - depth, y - depth * 0.5);
        ctx.lineTo(x + hw, y);
        ctx.closePath();
        ctx.fill();
        
        // 颜色装饰条
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 2, y - height + 8, 4, height - 16);
    }
    
    /**
     * 绘制带颜色的3D横梁
     */
    function draw3DColorBeam(ctx, innerPos, outerPos, height, depth, accentColor) {
        const beamHeight = 10;
        const rgb = hexToRgb(accentColor);
        const r = parseInt(rgb.split(',')[0]);
        const g = parseInt(rgb.split(',')[1]);
        const b = parseInt(rgb.split(',')[2]);
        
        const baseColor = `rgb(${Math.floor(r * 0.3 + 50)}, ${Math.floor(g * 0.3 + 50)}, ${Math.floor(b * 0.3 + 50)})`;
        const lightColor = `rgb(${Math.floor(r * 0.5 + 80)}, ${Math.floor(g * 0.5 + 80)}, ${Math.floor(b * 0.5 + 80)})`;
        
        // 横梁主体
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height);
        ctx.lineTo(outerPos.x, outerPos.y - height);
        ctx.lineTo(outerPos.x, outerPos.y - height - beamHeight);
        ctx.lineTo(innerPos.x, innerPos.y - height - beamHeight);
        ctx.closePath();
        ctx.fill();
        
        // 横梁顶面
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height - beamHeight);
        ctx.lineTo(innerPos.x - depth, innerPos.y - height - beamHeight - depth * 0.5);
        ctx.lineTo(outerPos.x - depth, outerPos.y - height - beamHeight - depth * 0.5);
        ctx.lineTo(outerPos.x, outerPos.y - height - beamHeight);
        ctx.closePath();
        ctx.fill();
        
        // 颜色装饰条
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height - 2);
        ctx.lineTo(outerPos.x, outerPos.y - height - 2);
        ctx.lineTo(outerPos.x, outerPos.y - height - 5);
        ctx.lineTo(innerPos.x, innerPos.y - height - 5);
        ctx.closePath();
        ctx.fill();
    }
    
    /**
     * 绘制颜色光束平面（立体效果）
     */
    function drawColorLaserPlane(ctx, innerPos, outerPos, height, pulse, gateColor) {
        const margin = 8;
        const rgb = hexToRgb(gateColor);
        
        // 多层发光效果
        for (let i = 3; i >= 0; i--) {
            const alpha = (0.06 + i * 0.06) * pulse;
            const expand = i * 3;
            
            ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(innerPos.x, innerPos.y - height + margin - expand);
            ctx.lineTo(outerPos.x, outerPos.y - height + margin - expand);
            ctx.lineTo(outerPos.x, outerPos.y - margin + expand);
            ctx.lineTo(innerPos.x, innerPos.y - margin + expand);
            ctx.closePath();
            ctx.fill();
        }
        
        // 光束核心
        const gradient = ctx.createLinearGradient(innerPos.x, 0, outerPos.x, 0);
        gradient.addColorStop(0, `rgba(${rgb}, ${0.15 * pulse})`);
        gradient.addColorStop(0.5, `rgba(${rgb}, ${0.6 * pulse})`);
        gradient.addColorStop(1, `rgba(${rgb}, ${0.15 * pulse})`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height + margin + 5);
        ctx.lineTo(outerPos.x, outerPos.y - height + margin + 5);
        ctx.lineTo(outerPos.x, outerPos.y - margin - 5);
        ctx.lineTo(innerPos.x, innerPos.y - margin - 5);
        ctx.closePath();
        ctx.fill();
        
        // 边缘发光线
        ctx.shadowColor = gateColor;
        ctx.shadowBlur = 12 * pulse;
        ctx.strokeStyle = `rgba(${rgb}, ${0.7 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(innerPos.x, innerPos.y - height + margin + 3);
        ctx.lineTo(outerPos.x, outerPos.y - height + margin + 3);
        ctx.lineTo(outerPos.x, outerPos.y - margin - 3);
        ctx.lineTo(innerPos.x, innerPos.y - margin - 3);
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
    
    /**
     * 辅助函数：16进制颜色转RGB字符串
     */
    function hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        if (result) {
            return parseInt(result[1], 16) + ',' + parseInt(result[2], 16) + ',' + parseInt(result[3], 16);
        }
        return '255,255,255';
    }
    
    /**
     * 绘制道具UI（优化版：放在底部操作区右侧，横向排列）
     */
    function drawItemsUI(ctx) {
        const currentPlayer = Player.getCurrent();
        if (!currentPlayer) return;
        
        const items = currentPlayer.items || {};
        const ui = CONFIG.UI;
        
        // 道具区域放在底部右侧
        const areaX = canvas.width - 130;
        const areaY = CONFIG.Layout.waitingSlotY + 20;
        const areaWidth = 115;
        const areaHeight = 95;
        
        // 背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        Utils.drawRoundRect(ctx, areaX, areaY, areaWidth, areaHeight, 10, 'rgba(0, 0, 0, 0.35)', false);
        
        // 边框
        ctx.strokeStyle = 'rgba(0, 200, 255, 0.4)';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, areaX, areaY, areaWidth, areaHeight, 10, null, 'rgba(0, 200, 255, 0.4)');
        
        // 标题
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = 'bold 11px ' + ui.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('🎯 道具', areaX + areaWidth/2, areaY + 14);
        
        // 清空按钮列表
        itemButtons = [];
        
        // 横向排列两个道具按钮
        const btnWidth = 48;
        const btnHeight = 58;
        const btnGap = 8;
        const btnStartX = areaX + (areaWidth - btnWidth * 2 - btnGap) / 2;
        const btnY = areaY + 25;
        
        // 冻结门按钮
        const freezeCount = items.freezeGate || 0;
        drawItemButton(ctx, btnStartX, btnY, btnWidth, btnHeight, 
            '🚪', '木头人', freezeCount, 'freezeGate', freezeCount > 0);
        
        // 变色门按钮
        const colorCount = items.colorGate || 0;
        drawItemButton(ctx, btnStartX + btnWidth + btnGap, btnY, btnWidth, btnHeight,
            '🌈', '变色', colorCount, 'colorGate', colorCount > 0);
    }
    
    /**
     * 绘制单个道具按钮
     */
    function drawItemButton(ctx, x, y, w, h, icon, name, count, itemId, enabled) {
        const ui = CONFIG.UI;
        
        // 按钮背景
        if (enabled) {
            ctx.fillStyle = 'rgba(0, 150, 200, 0.3)';
        } else {
            ctx.fillStyle = 'rgba(100, 100, 100, 0.3)';
        }
        Utils.drawRoundRect(ctx, x, y, w, h, 8, ctx.fillStyle, false);
        
        // 边框
        ctx.strokeStyle = enabled ? ui.accentColor : 'rgba(150, 150, 150, 0.5)';
        ctx.lineWidth = 1;
        Utils.drawRoundRect(ctx, x, y, w, h, 8, null, ctx.strokeStyle);
        
        // 图标
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(icon, x + w/2, y + 25);
        
        // 数量
        ctx.fillStyle = enabled ? 'white' : 'rgba(200, 200, 200, 0.6)';
        ctx.font = 'bold 14px ' + ui.fontFamily;
        ctx.fillText('×' + count, x + w/2, y + 45);
        
        // 记录按钮位置
        itemButtons.push({
            x: x,
            y: y,
            width: w,
            height: h,
            itemId: itemId,
            enabled: enabled
        });
    }
    
    /**
     * 绘制拖拽预览（带轨道边界门框）
     */
    function drawDragPreview(ctx) {
        if (!isDraggingItem) return;
        
        const x = dragPosition.x;
        const y = dragPosition.y;
        const h = 70;
        
        // 计算预览位置信息
        const gateInfo = calculateGatePositionOnTrack(x, y);
        const innerPos = gateInfo.innerPos;
        const outerPos = gateInfo.outerPos;
        
        ctx.globalAlpha = 0.7;
        
        const pillarWidth = 12;
        const pillarDepth = 6;
        
        if (draggedItem === 'freezeGate') {
            // 预览冻结门 - 简化的3D效果
            const accentColor = '#FF4444';
            
            // 绘制简化的门柱
            drawPreviewPillar(ctx, innerPos.x, innerPos.y, pillarWidth, h, '#555');
            drawPreviewPillar(ctx, outerPos.x, outerPos.y, pillarWidth, h, '#555');
            
            // 光束
            ctx.fillStyle = 'rgba(255, 100, 100, 0.4)';
            ctx.beginPath();
            ctx.moveTo(innerPos.x, innerPos.y - h + 8);
            ctx.lineTo(outerPos.x, outerPos.y - h + 8);
            ctx.lineTo(outerPos.x, outerPos.y - 8);
            ctx.lineTo(innerPos.x, innerPos.y - 8);
            ctx.closePath();
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 2;
            ctx.stroke();
            
        } else if (draggedItem === 'colorGate') {
            // 预览变色门
            const color = draggedItemColor || '#FFFFFF';
            const rgb = hexToRgb(color);
            
            // 绘制简化的门柱（带颜色）
            drawPreviewPillar(ctx, innerPos.x, innerPos.y, pillarWidth, h, color);
            drawPreviewPillar(ctx, outerPos.x, outerPos.y, pillarWidth, h, color);
            
            // 光束
            ctx.fillStyle = `rgba(${rgb}, 0.4)`;
            ctx.beginPath();
            ctx.moveTo(innerPos.x, innerPos.y - h + 8);
            ctx.lineTo(outerPos.x, outerPos.y - h + 8);
            ctx.lineTo(outerPos.x, outerPos.y - 8);
            ctx.lineTo(innerPos.x, innerPos.y - 8);
            ctx.closePath();
            ctx.fill();
            
            // 边框
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 颜色指示圆
            const centerX = (innerPos.x + outerPos.x) / 2;
            const centerY = (innerPos.y + outerPos.y) / 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY - h/2, 10, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        
        ctx.globalAlpha = 1.0;
        
        // 图标和提示文字
        const centerX = (innerPos.x + outerPos.x) / 2;
        const centerY = (innerPos.y + outerPos.y) / 2;
        
        ctx.font = '18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(draggedItem === 'freezeGate' ? '🚫' : '🌈', centerX, centerY - h - 8);
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 12px Arial';
        ctx.shadowColor = 'black';
        ctx.shadowBlur = 3;
        ctx.fillText('松开放置', centerX, centerY + 20);
        ctx.shadowBlur = 0;
    }
    
    /**
     * 绘制预览门柱
     */
    function drawPreviewPillar(ctx, x, y, width, height, color) {
        const hw = width / 2;
        
        // 简化的3D门柱
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, hw + 1, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 主体
        const gradient = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
        gradient.addColorStop(0, 'rgba(60, 60, 70, 0.9)');
        gradient.addColorStop(0.5, 'rgba(90, 90, 100, 0.9)');
        gradient.addColorStop(1, 'rgba(60, 60, 70, 0.9)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - hw, y - height, width, height);
        
        // 颜色装饰条
        ctx.fillStyle = color;
        ctx.fillRect(x - 1.5, y - height + 5, 3, height - 10);
    }
    
    /**
     * 检测道具按钮点击
     */
    function checkItemButtonClick(tx, ty) {
        for (const btn of itemButtons) {
            if (btn.enabled &&
                tx >= btn.x && tx <= btn.x + btn.width &&
                ty >= btn.y && ty <= btn.y + btn.height) {
                
                const currentPlayer = Player.getCurrent();
                if (!currentPlayer) return false;
                
                // 播放按钮音效
                if (typeof Sound !== 'undefined') Sound.playButtonClick();
                
                // 根据道具类型执行不同效果
                if (btn.itemId === 'wildCard') {
                    // 万能牌：生成彩色动物
                    useWildCard(currentPlayer.id);
                } else if (btn.itemId === 'enhanceCard') {
                    // 增强牌：增加战备席
                    useEnhanceCard(currentPlayer.id);
                } else if (btn.itemId === 'speedCard') {
                    // 加速牌：动物速度翻倍
                    useSpeedCard(currentPlayer.id);
                }
                
                return true;
            }
        }
        return false;
    }
    
    /**
     * 使用万能牌：生成彩色动物
     */
    function useWildCard(playerId) {
        const player = Player.getPlayer(playerId);
        if (!player) return;
        
        // 检查道具数量
        if (!Player.useItem(playerId, 'wildCard')) {
            console.log('万能牌数量不足');
            return;
        }
        
        // 检查轨道是否已满
        if (!canDeployToTrack()) {
            console.log('轨道已满，无法使用万能牌');
            // 退还道具
            player.items.wildCard = (player.items.wildCard || 0) + 1;
            if (typeof Sound !== 'undefined') Sound.playError();
            return;
        }
        
        // 创建彩色动物
        const wildConfig = CONFIG.Items.wildCard;
        const character = new Pig(0, 0, 'rainbow', wildConfig.ammo || 20);
        character.setSpecies(player.species);
        character.ownerId = playerId;
        character.isRainbow = true;  // 标记为彩虹动物
        
        // 设置跳跃起始位置（从屏幕中央）
        character.jumpStartX = canvas.width / 2;
        character.jumpStartY = CONFIG.Layout.waitingSlotY;
        
        // 设置轨道起点作为跳跃终点
        const trackType = TRACK_POINTS.type || 'diamond';
        if (trackType === 'triangle') {
            character.targetX = TRACK_POINTS.bottomLeft.x;
            character.targetY = TRACK_POINTS.bottomLeft.y;
        } else if (trackType === 'circle') {
            const startAngle = Math.PI / 2;
            character.targetX = TRACK_POINTS.center.x + Math.cos(startAngle) * TRACK_POINTS.radius;
            character.targetY = TRACK_POINTS.center.y + TRACK_POINTS.baseOffset + Math.sin(startAngle) * TRACK_POINTS.radiusY;
        } else if (trackType === 'hexagon') {
            character.targetX = TRACK_POINTS.hexPoints[0].x;
            character.targetY = TRACK_POINTS.hexPoints[0].y;
        } else {
            character.targetX = TRACK_POINTS.left.x;
            character.targetY = TRACK_POINTS.left.y;
        }
        
        character.x = character.jumpStartX;
        character.y = character.jumpStartY;
        character.state = 'jumping_to_track';
        character.jumpProgress = 0;
        character.jumpStartTime = Date.now();
        character.jumpDuration = 300;
        character.jumpHeight = 100;
        character.trackSegment = 0;
        character.segmentProgress = 0;
        character.lastShootPosition = -999;
        
        // 分配唯一动物ID
        character.animalId = ++animalIdCounter;
        animalScoreTrackers[character.animalId] = {
            score: 0,
            bounceTime: 0,
            displayTime: 0,
            playerId: playerId
        };
        
        Player.addToTrack(playerId, character);
        
        console.log(player.name + ' 使用万能牌，生成彩色动物');
        if (typeof Sound !== 'undefined') Sound.playDeploy();
    }
    
    /**
     * 使用增强牌：增加战备席栏位
     */
    function useEnhanceCard(playerId) {
        const player = Player.getPlayer(playerId);
        if (!player) return;
        
        // 检查是否已经激活
        const buffs = Player.getBuffs(playerId);
        if (buffs && buffs.enhanceSlot && buffs.enhanceSlot.active) {
            console.log('增强牌效果已激活中');
            if (typeof Sound !== 'undefined') Sound.playError();
            return;
        }
        
        // 检查道具数量
        if (!Player.useItem(playerId, 'enhanceCard')) {
            console.log('增强牌数量不足');
            return;
        }
        
        const enhanceConfig = CONFIG.Items.enhanceCard;
        Player.activateEnhanceSlot(playerId, enhanceConfig.duration || 40, enhanceConfig.slotIncrease || 1);
        
        console.log(player.name + ' 使用增强牌，战备席+1');
        if (typeof Sound !== 'undefined') Sound.playScore();
    }
    
    /**
     * 使用加速牌：动物速度翻倍
     */
    function useSpeedCard(playerId) {
        const player = Player.getPlayer(playerId);
        if (!player) return;
        
        // 检查是否已经激活
        const buffs = Player.getBuffs(playerId);
        if (buffs && buffs.speedBoost && buffs.speedBoost.active) {
            console.log('加速牌效果已激活中');
            if (typeof Sound !== 'undefined') Sound.playError();
            return;
        }
        
        // 检查道具数量
        if (!Player.useItem(playerId, 'speedCard')) {
            console.log('加速牌数量不足');
            return;
        }
        
        const speedConfig = CONFIG.Items.speedCard;
        Player.activateSpeedBoost(playerId, speedConfig.duration || 15, speedConfig.speedMultiplier || 2);
        
        console.log(player.name + ' 使用加速牌，速度×2');
        if (typeof Sound !== 'undefined') Sound.playScore();
    }
    
    /**
     * 处理道具拖拽移动
     */
    function handleItemDrag(tx, ty) {
        if (isDraggingItem) {
            dragPosition = { x: tx, y: ty };
        }
    }
    
    /**
     * 计算门在轨道上的位置信息（包括内外边界点）
     * @param x 放置位置X
     * @param y 放置位置Y
     * @returns { angle, innerPos, outerPos }
     */
    function calculateGatePositionOnTrack(x, y) {
        const trackType = TRACK_POINTS.type || 'diamond';
        const tp = TRACK_POINTS;
        const railOffset = 14;  // 轨道边界偏移量
        
        if (trackType === 'diamond') {
            // 计算中心
            const centerX = (tp.top.x + tp.bottom.x) / 2;
            const centerY = (tp.top.y + tp.bottom.y) / 2;
            
            // 菱形轨道：计算最近的边
            const segments = [
                { from: tp.left, to: tp.bottom, angle: Math.PI / 4 },
                { from: tp.bottom, to: tp.right, angle: -Math.PI / 4 },
                { from: tp.right, to: tp.top, angle: Math.PI / 4 },
                { from: tp.top, to: tp.left, angle: -Math.PI / 4 }
            ];
            
            let minDist = Infinity;
            let bestAngle = 0;
            let bestSeg = segments[0];
            
            for (const seg of segments) {
                const dist = pointToSegmentDistance(x, y, seg.from.x, seg.from.y, seg.to.x, seg.to.y);
                if (dist < minDist) {
                    minDist = dist;
                    bestAngle = seg.angle;
                    bestSeg = seg;
                }
            }
            
            // 计算该点到轨道中心的方向（用于确定内外）
            const toCenterX = centerX - x;
            const toCenterY = centerY - y;
            const toCenterLen = Math.sqrt(toCenterX * toCenterX + toCenterY * toCenterY);
            const normalizedToCenterX = toCenterX / toCenterLen;
            const normalizedToCenterY = toCenterY / toCenterLen;
            
            // 计算内外边界点
            const innerPos = {
                x: x + normalizedToCenterX * railOffset,
                y: y + normalizedToCenterY * railOffset
            };
            const outerPos = {
                x: x - normalizedToCenterX * railOffset,
                y: y - normalizedToCenterY * railOffset
            };
            
            return { angle: bestAngle, innerPos, outerPos };
            
        } else if (trackType === 'triangle') {
            // 三角形轨道
            const centerX = (tp.top.x + tp.bottomRight.x + tp.bottomLeft.x) / 3;
            const centerY = (tp.top.y + tp.bottomRight.y + tp.bottomLeft.y) / 3;
            
            const segments = [
                { from: tp.bottomLeft, to: tp.bottomRight, angle: 0 },
                { from: tp.bottomRight, to: tp.top, angle: -Math.PI / 3 },
                { from: tp.top, to: tp.bottomLeft, angle: Math.PI / 3 }
            ];
            
            let minDist = Infinity;
            let bestAngle = 0;
            
            for (const seg of segments) {
                const dist = pointToSegmentDistance(x, y, seg.from.x, seg.from.y, seg.to.x, seg.to.y);
                if (dist < minDist) {
                    minDist = dist;
                    bestAngle = seg.angle;
                }
            }
            
            const toCenterX = centerX - x;
            const toCenterY = centerY - y;
            const toCenterLen = Math.sqrt(toCenterX * toCenterX + toCenterY * toCenterY);
            const normalizedToCenterX = toCenterX / toCenterLen;
            const normalizedToCenterY = toCenterY / toCenterLen;
            
            const innerPos = {
                x: x + normalizedToCenterX * railOffset,
                y: y + normalizedToCenterY * railOffset
            };
            const outerPos = {
                x: x - normalizedToCenterX * railOffset,
                y: y - normalizedToCenterY * railOffset
            };
            
            return { angle: bestAngle, innerPos, outerPos };
            
        } else if (trackType === 'circle' || trackType === 'hexagon') {
            // 圆形/六边形轨道
            const centerX = tp.center ? tp.center.x : CONFIG.Isometric.centerX;
            const centerY = tp.center ? tp.center.y : CONFIG.Isometric.centerY;
            
            const angleToCenter = Math.atan2(centerY - y, centerX - x);
            const gateAngle = angleToCenter + Math.PI / 2;
            
            const toCenterX = centerX - x;
            const toCenterY = centerY - y;
            const toCenterLen = Math.sqrt(toCenterX * toCenterX + toCenterY * toCenterY);
            const normalizedToCenterX = toCenterX / toCenterLen;
            const normalizedToCenterY = toCenterY / toCenterLen;
            
            const innerPos = {
                x: x + normalizedToCenterX * railOffset,
                y: y + normalizedToCenterY * railOffset
            };
            const outerPos = {
                x: x - normalizedToCenterX * railOffset,
                y: y - normalizedToCenterY * railOffset
            };
            
            return { angle: gateAngle, innerPos, outerPos };
        }
        
        // 默认
        return {
            angle: 0,
            innerPos: { x: x, y: y - railOffset },
            outerPos: { x: x, y: y + railOffset }
        };
    }
    
    /**
     * 旧的简化版本，保留兼容性
     */
    function calculateGateAngle(x, y) {
        return calculateGatePositionOnTrack(x, y).angle;
    }
    
    /**
     * 计算点到线段的距离
     */
    function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lengthSq = dx * dx + dy * dy;
        
        if (lengthSq === 0) {
            // 线段退化为点
            return Math.sqrt((px - x1) * (px - x1) + (py - y1) * (py - y1));
        }
        
        // 计算投影参数 t
        let t = ((px - x1) * dx + (py - y1) * dy) / lengthSq;
        t = Math.max(0, Math.min(1, t));
        
        // 计算最近点
        const nearestX = x1 + t * dx;
        const nearestY = y1 + t * dy;
        
        return Math.sqrt((px - nearestX) * (px - nearestX) + (py - nearestY) * (py - nearestY));
    }
    
    /**
     * 处理道具拖拽释放（放置门）
     */
    function handleItemRelease(tx, ty) {
        if (!isDraggingItem) return false;
        
        isDraggingItem = false;
        
        // 检查是否在有效的轨道区域
        const trackBounds = CONFIG.Derived.track;
        const trackType = TRACK_POINTS.type || 'diamond';
        
        // 简化的轨道区域检测
        const inTrackArea = ty > 150 && ty < 700 && tx > 100 && tx < 620;
        
        if (inTrackArea) {
            const currentPlayer = Player.getCurrent();
            
            // 尝试使用道具
            if (Player.useItem(currentPlayer.id, draggedItem)) {
                // 计算门的朝向角度和边界位置
                const gateInfo = calculateGatePositionOnTrack(tx, ty);
                
                // 创建门
                const gate = {
                    type: draggedItem,
                    x: tx,
                    y: ty,
                    width: CONFIG.Items[draggedItem].gateWidth,
                    height: CONFIG.Items[draggedItem].gateHeight,
                    timer: CONFIG.Items[draggedItem].duration,
                    ownerId: currentPlayer.id,
                    angle: gateInfo.angle,           // 门的朝向角度
                    innerPos: gateInfo.innerPos,     // 内侧门框位置
                    outerPos: gateInfo.outerPos,     // 外侧门框位置
                    triggeredCharacters: new Set()   // 记录已触发的角色
                };
                
                // 如果是变色门，记录颜色
                if (draggedItem === 'colorGate') {
                    gate.color = draggedItemColor;
                }
                
                activeGates.push(gate);
                console.log('放置道具门:', draggedItem, '位置:', tx, ty, '角度:', (gateInfo.angle * 180 / Math.PI).toFixed(1) + '°');
                return true;
            }
        } else {
            console.log('放置位置无效，道具未使用');
        }
        
        // 清理拖拽状态
        draggedItem = null;
        draggedItemColor = null;
        return false;
    }
    
    // 绘制加速模式提示
    function drawSpeedUpIndicator(ctx) {
        const centerX = canvas.width / 2;
        const indicatorY = CONFIG.Layout.waitingSlotY - 85;
        
        // 闪烁的背景光效
        const pulse = Math.sin(animationTime * 4) * 0.3 + 0.7;
        
        // 背景条
        const barWidth = 180;
        const barHeight = 36;
        const barX = centerX - barWidth / 2;
        const barY = indicatorY - barHeight / 2;
        
        const gradient = ctx.createLinearGradient(barX, barY, barX + barWidth, barY);
        gradient.addColorStop(0, `rgba(255, 215, 0, ${0.1 * pulse})`);
        gradient.addColorStop(0.5, `rgba(255, 215, 0, ${0.25 * pulse})`);
        gradient.addColorStop(1, `rgba(255, 215, 0, ${0.1 * pulse})`);
        
        ctx.fillStyle = gradient;
        Utils.drawRoundRect(ctx, barX, barY, barWidth, barHeight, 18, gradient, false);
        
        // 边框
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.6 * pulse})`;
        ctx.lineWidth = 2;
        Utils.drawRoundRect(ctx, barX, barY, barWidth, barHeight, 18, null, `rgba(255, 215, 0, ${0.6 * pulse})`);
        
        // 文字
        ctx.fillStyle = CONFIG.UI.warningColor;
        ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡ x2 ⚡', centerX, indicatorY);
    }
    
    // drawProgressUI 已整合到 drawTopUI 中，此函数保留为空以防调用
    function drawProgressUI(ctx) {
        // 已移至 drawTopUI
    }
    
    function drawEndScreen(ctx) {
        // 半透明背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        const isLastLevel = currentLevelIndex === CONFIG.Levels.length - 1;
        const isMultiPlayer = CONFIG.MultiPlayer.enabled && currentLevel.multiPlayer;
        
        // 多人模式结束界面
        if (isMultiPlayer && isVictory) {
            drawMultiPlayerEndScreen(ctx, centerX, centerY);
            return;
        }
        
        if (isVictory) {
            // 胜利光效
            const glowGradient = ctx.createRadialGradient(
                centerX, centerY - 80, 0,
                centerX, centerY - 80, 250
            );
            glowGradient.addColorStop(0, 'rgba(105, 240, 174, 0.35)');
            glowGradient.addColorStop(1, 'transparent');
            ctx.fillStyle = glowGradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // 关卡标签
            ctx.fillStyle = CONFIG.UI.accentColor;
            ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`第 ${currentLevel.id} 关 - ${currentLevel.name}`, centerX, centerY - 130);
            
            // 胜利文字
            ctx.fillStyle = CONFIG.UI.successColor;
            ctx.font = 'bold 48px ' + CONFIG.UI.fontFamily;
            
            if (isLastLevel) {
                ctx.fillText('🏆 全部通关! 🏆', centerX, centerY - 70);
                ctx.fillStyle = 'rgba(255, 215, 64, 0.9)';
                ctx.font = '20px ' + CONFIG.UI.fontFamily;
                ctx.fillText('恭喜你完成了所有关卡！', centerX, centerY - 20);
            } else {
                ctx.fillText('🎉 关卡完成! 🎉', centerX, centerY - 70);
                ctx.fillStyle = 'rgba(105, 240, 174, 0.8)';
                ctx.font = '20px ' + CONFIG.UI.fontFamily;
                ctx.fillText('所有方块已消除，小猪全部归队', centerX, centerY - 20);
                
                // 下一关预告
                if (currentLevelIndex < CONFIG.Levels.length - 1) {
                    const nextLevel = CONFIG.Levels[currentLevelIndex + 1];
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
                    ctx.font = '16px ' + CONFIG.UI.fontFamily;
                    ctx.fillText(`下一关: ${nextLevel.name} - ${nextLevel.description}`, centerX, centerY + 20);
                }
            }
        } else {
            // 失败光效
            const glowGradient = ctx.createRadialGradient(
                centerX, centerY - 80, 0,
                centerX, centerY - 80, 200
            );
            glowGradient.addColorStop(0, 'rgba(255, 82, 82, 0.25)');
            glowGradient.addColorStop(1, 'transparent');
            ctx.fillStyle = glowGradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // 关卡标签
            ctx.fillStyle = CONFIG.UI.secondaryColor;
            ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`第 ${currentLevel.id} 关 - ${currentLevel.name}`, centerX, centerY - 130);
            
            // 失败文字
            ctx.fillStyle = CONFIG.UI.dangerColor;
            ctx.font = 'bold 48px ' + CONFIG.UI.fontFamily;
            ctx.fillText('💔 挑战失败', centerX, centerY - 70);
            
            // 副标题 - 唯一的失败方式是战备席已满
            ctx.fillStyle = 'rgba(255, 82, 82, 0.8)';
            ctx.font = '20px ' + CONFIG.UI.fontFamily;
            ctx.fillText('战备席已满，小猪无处可去！', centerX, centerY - 20);
        }
        
        // 绘制按钮
        victoryDialogButtons.forEach((btn, index) => {
            const isHovered = checkButtonHover(btn);
            const btnPulse = 0.8 + Math.sin(animationTime * 3 + index * 0.5) * 0.2;
            
            // 按钮背景
            const bgAlpha = isHovered ? 0.4 : 0.2 * btnPulse;
            ctx.fillStyle = hexToRgba(btn.color, bgAlpha);
            Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25, hexToRgba(btn.color, bgAlpha), false);
            
            // 按钮边框
            ctx.strokeStyle = btn.color;
            ctx.lineWidth = isHovered ? 3 : 2;
            Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25, null, btn.color);
            
            // 按钮文字
            ctx.fillStyle = 'white';
            ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btn.text, btn.x + btn.width / 2, btn.y + btn.height / 2);
        });
    }
    
    // 绘制多人模式结束界面
    function drawMultiPlayerEndScreen(ctx, centerX, centerY) {
        const result = Player.getWinner();
        const scores = Player.getScores();
        const currentLevel = CONFIG.Levels[currentLevelIndex];
        
        // 胜利光效
        const glowGradient = ctx.createRadialGradient(
            centerX, centerY - 100, 0,
            centerX, centerY - 100, 300
        );
        glowGradient.addColorStop(0, 'rgba(255, 215, 64, 0.35)');
        glowGradient.addColorStop(1, 'transparent');
        ctx.fillStyle = glowGradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 关卡标签
        ctx.fillStyle = CONFIG.UI.accentColor;
        ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(currentLevel.name + ' - 对战结束', centerX, centerY - 180);
        
        // 胜利/平局标题
        if (result.tie) {
            ctx.fillStyle = CONFIG.UI.warningColor;
            ctx.font = 'bold 42px ' + CONFIG.UI.fontFamily;
            ctx.fillText('🤝 平局! 🤝', centerX, centerY - 130);
        } else {
            ctx.fillStyle = CONFIG.UI.successColor;
            ctx.font = 'bold 42px ' + CONFIG.UI.fontFamily;
            ctx.fillText('🏆 ' + result.winner.icon + ' 获胜! 🏆', centerX, centerY - 130);
        }
        
        // 得分排名
        ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
        ctx.fillStyle = CONFIG.UI.secondaryColor;
        ctx.fillText('最终排名', centerX, centerY - 80);
        
        const rankStartY = centerY - 50;
        const rankHeight = 45;
        
        for (let i = 0; i < scores.length; i++) {
            const player = scores[i];
            const y = rankStartY + i * rankHeight;
            
            // 排名背景
            const isWinner = i === 0 && !result.tie;
            const bgColor = isWinner ? 'rgba(255, 215, 64, 0.2)' : 'rgba(255, 255, 255, 0.1)';
            Utils.drawRoundRect(ctx, centerX - 150, y - 15, 300, 40, 10, bgColor, false);
            
            // 排名
            ctx.fillStyle = isWinner ? CONFIG.UI.warningColor : CONFIG.UI.secondaryColor;
            ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'left';
            ctx.fillText((i + 1) + '.', centerX - 130, y + 5);
            
            // 玩家图标和名字
            ctx.font = '24px ' + CONFIG.UI.fontFamily;
            ctx.fillText(player.icon, centerX - 100, y + 5);
            ctx.fillStyle = isWinner ? 'white' : CONFIG.UI.secondaryColor;
            ctx.font = '18px ' + CONFIG.UI.fontFamily;
            ctx.fillText(player.name, centerX - 65, y + 5);
            
            // 得分
            ctx.fillStyle = isWinner ? CONFIG.UI.successColor : 'white';
            ctx.font = 'bold 22px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'right';
            ctx.fillText(player.score + '分', centerX + 130, y + 5);
        }
        
        // 重置对齐
        ctx.textAlign = 'center';
        
        // 绘制按钮
        victoryDialogButtons.forEach((btn, index) => {
            const isHovered = checkButtonHover(btn);
            const btnPulse = 0.8 + Math.sin(animationTime * 3 + index * 0.5) * 0.2;
            
            const bgAlpha = isHovered ? 0.4 : 0.2 * btnPulse;
            ctx.fillStyle = hexToRgba(btn.color, bgAlpha);
            Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25, hexToRgba(btn.color, bgAlpha), false);
            
            ctx.strokeStyle = btn.color;
            ctx.lineWidth = isHovered ? 3 : 2;
            Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25, null, btn.color);
            
            ctx.fillStyle = 'white';
            ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(btn.text, btn.x + btn.width / 2, btn.y + btn.height / 2);
        });
    }
    
    // 检查按钮悬停
    function checkButtonHover(btn) {
        const mx = Input.mouseX;
        const my = Input.mouseY;
        return mx >= btn.x && mx <= btn.x + btn.width &&
               my >= btn.y && my <= btn.y + btn.height;
    }
    
    // 颜色转换辅助函数
    function hexToRgba(hex, alpha) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        if (result) {
            return `rgba(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}, ${alpha})`;
        }
        return `rgba(100, 100, 100, ${alpha})`;
    }
    
    /**
     * 混合两个十六进制颜色
     * @param color1 第一个颜色（如 '#5a5060'）
     * @param color2 第二个颜色（如 '#3a3040'）
     * @param ratio 混合比例（0-1，0=全color1，1=全color2）
     */
    function blendColors(color1, color2, ratio) {
        const hex1 = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color1);
        const hex2 = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color2);
        
        if (!hex1 || !hex2) return color1;
        
        const r1 = parseInt(hex1[1], 16), g1 = parseInt(hex1[2], 16), b1 = parseInt(hex1[3], 16);
        const r2 = parseInt(hex2[1], 16), g2 = parseInt(hex2[2], 16), b2 = parseInt(hex2[3], 16);
        
        const r = Math.round(r1 + (r2 - r1) * ratio);
        const g = Math.round(g1 + (g2 - g1) * ratio);
        const b = Math.round(b1 + (b2 - b1) * ratio);
        
        return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    
    // 绘制关卡选择页面
    function drawLevelSelectScreen(ctx) {
        // 全屏背景
        ctx.fillStyle = 'rgba(5, 5, 20, 0.98)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 标题
        ctx.fillStyle = CONFIG.UI.accentColor;
        ctx.font = 'bold 36px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📋 关卡选择', canvas.width / 2, 80);
        
        // 副标题
        ctx.fillStyle = CONFIG.UI.secondaryColor;
        ctx.font = '16px ' + CONFIG.UI.fontFamily;
        ctx.fillText(`共 ${CONFIG.Levels.length} 个关卡`, canvas.width / 2, 120);
        
        // 绘制关卡按钮
        levelSelectButtons.forEach((btn, index) => {
            if (btn.action === 'back') {
                // 返回按钮
                const isHovered = checkButtonHover(btn);
                const btnPulse = 0.8 + Math.sin(animationTime * 3) * 0.2;
                
                const bgAlpha = isHovered ? 0.4 : 0.2 * btnPulse;
                ctx.fillStyle = hexToRgba(btn.color, bgAlpha);
                Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25, hexToRgba(btn.color, bgAlpha), false);
                
                ctx.strokeStyle = btn.color;
                ctx.lineWidth = isHovered ? 3 : 2;
                Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 25, null, btn.color);
                
                ctx.fillStyle = 'white';
                ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(btn.text, btn.x + btn.width / 2, btn.y + btn.height / 2);
            } else {
                // 关卡按钮
                drawLevelButton(ctx, btn, index);
            }
        });
    }
    
    // 绘制单个关卡按钮
    function drawLevelButton(ctx, btn, index) {
        const isHovered = checkButtonHover(btn);
        const level = btn.level;
        const btnPulse = 0.8 + Math.sin(animationTime * 2 + index * 0.3) * 0.2;
        
        // 按钮背景
        const bgAlpha = isHovered ? 0.35 : 0.15 * btnPulse;
        ctx.fillStyle = hexToRgba(btn.color, bgAlpha);
        Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 15, hexToRgba(btn.color, bgAlpha), false);
        
        // 按钮边框
        ctx.strokeStyle = isHovered ? btn.color : hexToRgba(btn.color, 0.6);
        ctx.lineWidth = isHovered ? 3 : 2;
        Utils.drawRoundRect(ctx, btn.x, btn.y, btn.width, btn.height, 15, null, ctx.strokeStyle);
        
        // 关卡编号
        ctx.fillStyle = btn.color;
        ctx.font = 'bold 28px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(level.id, btn.x + 20, btn.y + btn.height / 2);
        
        // 关卡名称
        ctx.fillStyle = 'white';
        ctx.font = 'bold 18px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText(level.name, btn.x + 60, btn.y + 25);
        
        // 关卡描述
        ctx.fillStyle = CONFIG.UI.secondaryColor;
        ctx.font = '13px ' + CONFIG.UI.fontFamily;
        ctx.fillText(level.description, btn.x + 60, btn.y + 50);
        
        // 轨道类型图标
        let trackIcon = '◇';
        if (level.trackType === 'triangle') {
            trackIcon = '△';
        } else if (level.trackType === 'circle') {
            trackIcon = '○';
        }
        
        ctx.fillStyle = hexToRgba(btn.color, 0.8);
        ctx.font = '24px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'right';
        ctx.fillText(trackIcon, btn.x + btn.width - 15, btn.y + btn.height / 2);
    }

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = timestamp - lastTime;
        lastTime = timestamp;

        // 设置页面和关卡选择页面不更新游戏逻辑
        if (!showingLevelSelect && !showingSettings) {
            update(dt);
        }
        
        draw();
        
        // 处理弹窗/设置页面点击
        if (Input.justPressed) {
            if (showingSettings) {
                handleSettingsClick();
                Input.reset();
            } else if (showingLevelSelect) {
                handleLevelSelectClick();
                Input.reset();
            } else if (showingVictoryDialog) {
                handleDialogClick();
                Input.reset();
            }
            // 游戏中的点击（包括设置按钮）已在 update() 中处理
        }

        requestAnimationFrame(loop);
    }
    
    // 处理弹窗按钮点击
    function handleDialogClick() {
        const mx = Input.clickX;
        const my = Input.clickY;
        
        for (let i = 0; i < victoryDialogButtons.length; i++) {
            const btn = victoryDialogButtons[i];
            if (mx >= btn.x && mx <= btn.x + btn.width &&
                my >= btn.y && my <= btn.y + btn.height) {
                
                switch(btn.action) {
                    case 'next':
                        nextLevel();
                        break;
                    case 'restart':
                        restartLevel();
                        break;
                    case 'restart_all':
                        startLevel(0);
                        break;
                    case 'level_select':
                        showLevelSelect();
                        break;
                }
                return;
            }
        }
    }
    
    // 处理关卡选择页面点击
    function handleLevelSelectClick() {
        const mx = Input.clickX;
        const my = Input.clickY;
        
        for (let i = 0; i < levelSelectButtons.length; i++) {
            const btn = levelSelectButtons[i];
            if (mx >= btn.x && mx <= btn.x + btn.width &&
                my >= btn.y && my <= btn.y + btn.height) {
                
                if (btn.action === 'back') {
                    // 返回上一个状态
                    showingLevelSelect = false;
                    
                    if (levelSelectPreviousState === 'settings') {
                        showingSettings = true;
                    } else if (levelSelectPreviousState === 'victory' && (isGameOver || isVictory)) {
                        showingVictoryDialog = true;
                    }
                    // 如果是从游戏中进入的，直接返回游戏
                } else if (btn.levelIndex !== undefined) {
                    // 选择关卡
                    showingLevelSelect = false;
                    startLevel(btn.levelIndex);
                }
                return;
            }
        }
    }

    /**
     * 获取战备席卡牌的UI位置
     * @param playerId 玩家ID
     * @param slotIndex 槽位索引
     */
    function getWaitingSlotPosition(playerId, slotIndex) {
        const baseY = CONFIG.Layout.waitingSlotY;
        const smallSlotWidth = 76;
        const smallSlotHeight = 98;
        const slotSize = Player.getEffectiveWaitingSlotSize(playerId);
        const slotAreaWidth = smallSlotWidth * slotSize + 10 * (slotSize - 1) + 30;
        const itemAreaWidth = 240;
        const totalWidth = slotAreaWidth + 15 + itemAreaWidth;
        const row1X = (canvas.width - totalWidth) / 2;
        const slotAreaX = row1X;
        const slotStartX = slotAreaX + 15;
        const slotStartY = baseY + 25;
        
        return {
            x: slotStartX + slotIndex * (smallSlotWidth + 10) + smallSlotWidth / 2,
            y: slotStartY + smallSlotHeight / 2
        };
    }
    
    /**
     * 获取弃牌区UI位置
     */
    function getDiscardPilePosition() {
        const baseY = CONFIG.Layout.waitingSlotY;
        return {
            x: 15 + 75 / 2,  // 弃牌区中心X
            y: baseY + 160 + 80 + 10 + 45 / 2  // 弃牌区中心Y
        };
    }
    
    /**
     * 触发战备席卡牌飞向弃牌区的动画
     * @param playerId 玩家ID
     * @param slotIndex 槽位索引（从最后一个开始）
     * @param cardData 卡牌数据
     * @param onComplete 完成回调
     * @param delay 延迟时间
     */
    function triggerCardFlyToDiscard(playerId, slotIndex, cardData, onComplete, delay) {
        const startPos = getWaitingSlotPosition(playerId, slotIndex);
        const endPos = getDiscardPilePosition();
        
        // 获取玩家的species
        const player = Player.getPlayer(playerId);
        if (player) {
            cardData.species = player.species;
        }
        
        startCardFlyAnimation(
            startPos.x, startPos.y,
            endPos.x, endPos.y,
            cardData,
            'toDiscard',
            onComplete,
            delay || 0
        );
    }
    
    return {
        init: init,
        spawnBullet: spawnBullet,
        spawnBulletWithDirection: spawnBulletWithDirection,
        tryReturnToWaiting: tryReturnToWaiting,
        gameOver: function() { 
            isGameOver = true;
            showingVictoryDialog = true;
            setupDialogButtons(false);
        },
        getCurrentLevel: function() { return currentLevelIndex; },
        getSpeedMultiplier: getSpeedMultiplier,
        isInSpeedUpMode: isInSpeedUpMode,
        onBlockDestroyed: onBlockDestroyedMultiPlayer,
        createShootEffect: createShootParticles,
        triggerCardFlyToDiscard: triggerCardFlyToDiscard
    };
})();

window.Game = Game;

window.onload = function() {
    Loader.loadAll(function() {
        Game.init();
    });
};


