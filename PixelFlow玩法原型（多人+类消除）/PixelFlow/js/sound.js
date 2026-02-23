/**
 * 音效管理器
 * 使用 Web Audio API 合成各种游戏音效
 * 无需加载外部音频文件，纯代码生成
 */
var Sound = (function() {
    // AudioContext 实例
    var audioCtx = null;
    var isInitialized = false;
    var isMuted = false;
    
    /**
     * 初始化音频上下文
     * 需要在用户交互后调用（浏览器策略要求）
     */
    function init() {
        if (isInitialized) return;
        
        try {
            // 创建 AudioContext（兼容不同浏览器）
            var AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                audioCtx = new AudioContext();
                isInitialized = true;
                console.log('🔊 音效系统初始化成功');
            } else {
                console.warn('浏览器不支持 Web Audio API');
            }
        } catch (e) {
            console.error('音效系统初始化失败:', e);
        }
    }
    
    /**
     * 确保 AudioContext 处于运行状态
     */
    function ensureRunning() {
        if (!audioCtx) {
            init();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }
    
    /**
     * 播放泡泡爆炸音效
     * 模拟气泡破裂的 "啵" 声
     */
    function playBubblePop() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.bubblePop;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        // 随机化音调，让每次点击听起来略有不同
        var pitch = cfg.pitch + (Math.random() - 0.5) * cfg.pitchVariation;
        
        // 创建振荡器（产生声音波形）
        var oscillator = audioCtx.createOscillator();
        var gainNode = audioCtx.createGain();
        
        // 泡泡音效：使用正弦波 + 快速频率下降
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(pitch, now);
        oscillator.frequency.exponentialRampToValueAtTime(pitch * 0.3, now + 0.08);
        
        // 音量包络：快速起音，快速衰减
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(volume, now + 0.005);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        
        // 连接节点
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        // 播放
        oscillator.start(now);
        oscillator.stop(now + 0.12);
    }
    
    /**
     * 播放派遣动物音效
     * 模拟发射/弹出的声音
     */
    function playDeploy() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.deploy;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        var oscillator = audioCtx.createOscillator();
        var gainNode = audioCtx.createGain();
        
        // 派遣音效：频率上升，模拟弹射
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(cfg.pitch * 0.5, now);
        oscillator.frequency.exponentialRampToValueAtTime(cfg.pitch * 1.5, now + 0.1);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(volume, now + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start(now);
        oscillator.stop(now + 0.2);
    }
    
    /**
     * 播放方块消除音效
     * 模拟消除/粉碎的声音
     */
    function playBlockDestroy() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.blockDestroy;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        // 使用噪音 + 滤波器创建粉碎感
        var bufferSize = audioCtx.sampleRate * 0.1;
        var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        var data = buffer.getChannelData(0);
        
        // 生成噪音数据
        for (var i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }
        
        var noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        
        // 低通滤波器
        var filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cfg.pitch, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        
        var gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(volume, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        noise.start(now);
    }
    
    /**
     * 播放得分音效
     * 清脆的叮咚声
     */
    function playScore() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.score;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        // 双音叠加，更悦耳
        [1, 1.5].forEach(function(mult, i) {
            var osc = audioCtx.createOscillator();
            var gain = audioCtx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(cfg.pitch * mult, now + i * 0.05);
            
            gain.gain.setValueAtTime(0, now + i * 0.05);
            gain.gain.linearRampToValueAtTime(volume * 0.5, now + i * 0.05 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.2);
            
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            
            osc.start(now + i * 0.05);
            osc.stop(now + i * 0.05 + 0.25);
        });
    }
    
    /**
     * 播放按钮点击音效
     * 轻快的咔哒声
     */
    function playButtonClick() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.buttonClick;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        var oscillator = audioCtx.createOscillator();
        var gainNode = audioCtx.createGain();
        
        // 短促的方波
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(cfg.pitch, now);
        oscillator.frequency.setValueAtTime(cfg.pitch * 0.8, now + 0.02);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(volume * 0.3, now + 0.002);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start(now);
        oscillator.stop(now + 0.06);
    }
    
    /**
     * 播放错误音效
     * 低沉的嗡嗡声
     */
    function playError() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.error;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        var oscillator = audioCtx.createOscillator();
        var gainNode = audioCtx.createGain();
        
        // 低频锯齿波，听起来像警告
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(cfg.pitch, now);
        oscillator.frequency.setValueAtTime(cfg.pitch * 0.8, now + 0.1);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(volume, now + 0.01);
        gainNode.gain.linearRampToValueAtTime(volume * 0.5, now + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start(now);
        oscillator.stop(now + 0.3);
    }
    
    /**
     * 播放胜利音效
     * 欢快的上升音阶
     */
    function playVictory() {
        if (!CONFIG.Sound.enabled || isMuted) return;
        var cfg = CONFIG.Sound.effects.victory;
        if (!cfg.enabled) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = cfg.volume * CONFIG.Sound.masterVolume;
        
        // 播放上升音阶
        var notes = [1, 1.25, 1.5, 2]; // 相对音高
        
        notes.forEach(function(mult, i) {
            var osc = audioCtx.createOscillator();
            var gain = audioCtx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(cfg.pitch * mult, now + i * 0.12);
            
            gain.gain.setValueAtTime(0, now + i * 0.12);
            gain.gain.linearRampToValueAtTime(volume * 0.4, now + i * 0.12 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.3);
            
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            
            osc.start(now + i * 0.12);
            osc.stop(now + i * 0.12 + 0.35);
        });
    }
    
    /**
     * 播放连击音效
     * 基于连击数提高音调
     */
    function playCombo(comboCount) {
        if (!CONFIG.Sound.enabled || isMuted) return;
        
        ensureRunning();
        if (!audioCtx) return;
        
        var now = audioCtx.currentTime;
        var volume = CONFIG.Sound.masterVolume * 0.4;
        
        // 连击数越高，音调越高
        var basePitch = 600;
        var pitch = basePitch + Math.min(comboCount, 10) * 80;
        
        var oscillator = audioCtx.createOscillator();
        var gainNode = audioCtx.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(pitch, now);
        oscillator.frequency.exponentialRampToValueAtTime(pitch * 1.2, now + 0.05);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(volume, now + 0.005);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start(now);
        oscillator.stop(now + 0.2);
    }
    
    /**
     * 设置静音状态
     */
    function setMuted(muted) {
        isMuted = muted;
        console.log('🔊 音效' + (muted ? '已静音' : '已开启'));
    }
    
    /**
     * 切换静音状态
     */
    function toggleMute() {
        setMuted(!isMuted);
        return isMuted;
    }
    
    /**
     * 获取静音状态
     */
    function getMuted() {
        return isMuted;
    }
    
    // 公开 API
    return {
        init: init,
        playBubblePop: playBubblePop,
        playDeploy: playDeploy,
        playBlockDestroy: playBlockDestroy,
        playScore: playScore,
        playButtonClick: playButtonClick,
        playError: playError,
        playVictory: playVictory,
        playCombo: playCombo,
        setMuted: setMuted,
        toggleMute: toggleMute,
        getMuted: getMuted
    };
})();

