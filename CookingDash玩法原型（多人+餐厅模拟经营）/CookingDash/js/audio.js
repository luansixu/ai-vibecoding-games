/**
 * CookingDash 音效模块
 * 使用 Web Audio API 生成简单电子音效
 */

var AudioManager = (function() {
    var self = {};
    
    // Web Audio API 上下文
    var audioCtx = null;
    var masterVolume = 0.3;  // 主音量
    
    /**
     * 初始化音频上下文
     */
    self.init = function() {
        try {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            console.log('音频系统初始化成功');
        } catch (e) {
            console.warn('Web Audio API 不支持:', e);
        }
    };
    
    /**
     * 确保音频上下文已启动（需要用户交互后调用）
     */
    self.resume = function() {
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    };
    
    /**
     * 播放音符
     * @param {number} frequency 频率(Hz)
     * @param {number} duration 持续时间(秒)
     * @param {string} type 波形类型: sine, square, sawtooth, triangle
     * @param {number} volume 音量(0-1)
     */
    function playTone(frequency, duration, type, volume) {
        if (!audioCtx) return;
        
        var oscillator = audioCtx.createOscillator();
        var gainNode = audioCtx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.type = type || 'sine';
        oscillator.frequency.value = frequency;
        
        var vol = (volume || 1) * masterVolume;
        gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + duration);
    }
    
    /**
     * 播放多音符序列
     */
    function playSequence(notes) {
        if (!audioCtx) return;
        
        var time = audioCtx.currentTime;
        notes.forEach(function(note) {
            var oscillator = audioCtx.createOscillator();
            var gainNode = audioCtx.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            oscillator.type = note.type || 'sine';
            oscillator.frequency.value = note.freq;
            
            var vol = (note.volume || 1) * masterVolume;
            gainNode.gain.setValueAtTime(vol, time + note.start);
            gainNode.gain.exponentialRampToValueAtTime(0.01, time + note.start + note.duration);
            
            oscillator.start(time + note.start);
            oscillator.stop(time + note.start + note.duration);
        });
    }
    
    // ==================== 具体音效 ====================
    
    /**
     * 拿取物品音效 - 短促上升音
     */
    self.playPickup = function() {
        playSequence([
            { freq: 400, start: 0, duration: 0.08, type: 'square', volume: 0.5 },
            { freq: 600, start: 0.05, duration: 0.1, type: 'square', volume: 0.4 }
        ]);
    };
    
    /**
     * 放下物品音效 - 短促下降音
     */
    self.playPutDown = function() {
        playSequence([
            { freq: 500, start: 0, duration: 0.08, type: 'square', volume: 0.4 },
            { freq: 350, start: 0.05, duration: 0.1, type: 'square', volume: 0.3 }
        ]);
    };
    
    /**
     * 加工完成音效 - 叮铃声
     */
    self.playProcessComplete = function() {
        playSequence([
            { freq: 880, start: 0, duration: 0.15, type: 'sine', volume: 0.6 },
            { freq: 1100, start: 0.1, duration: 0.2, type: 'sine', volume: 0.5 }
        ]);
    };
    
    /**
     * 上菜成功音效 - 愉快的上升音阶
     */
    self.playServeSuccess = function() {
        playSequence([
            { freq: 523, start: 0, duration: 0.12, type: 'sine', volume: 0.5 },     // C5
            { freq: 659, start: 0.08, duration: 0.12, type: 'sine', volume: 0.5 },  // E5
            { freq: 784, start: 0.16, duration: 0.2, type: 'sine', volume: 0.6 }    // G5
        ]);
    };
    
    /**
     * 收取金币音效 - 金币叮当
     */
    self.playCoinCollect = function() {
        playSequence([
            { freq: 1200, start: 0, duration: 0.08, type: 'square', volume: 0.4 },
            { freq: 1500, start: 0.06, duration: 0.1, type: 'square', volume: 0.3 },
            { freq: 1800, start: 0.12, duration: 0.15, type: 'square', volume: 0.25 }
        ]);
    };
    
    /**
     * 烧焦警告音效 - 急促警报
     */
    self.playBurnWarning = function() {
        playSequence([
            { freq: 800, start: 0, duration: 0.1, type: 'sawtooth', volume: 0.5 },
            { freq: 600, start: 0.12, duration: 0.1, type: 'sawtooth', volume: 0.5 },
            { freq: 800, start: 0.24, duration: 0.1, type: 'sawtooth', volume: 0.5 }
        ]);
    };
    
    /**
     * 顾客离开警告音效
     */
    self.playCustomerWarning = function() {
        playSequence([
            { freq: 400, start: 0, duration: 0.15, type: 'triangle', volume: 0.4 },
            { freq: 300, start: 0.12, duration: 0.2, type: 'triangle', volume: 0.3 }
        ]);
    };
    
    /**
     * 丢垃圾音效
     */
    self.playTrash = function() {
        playTone(200, 0.15, 'sawtooth', 0.3);
    };
    
    /**
     * 错误/拒绝音效 - 手已满
     */
    self.playError = function() {
        playSequence([
            { freq: 200, start: 0, duration: 0.15, type: 'square', volume: 0.5 },
            { freq: 150, start: 0.1, duration: 0.2, type: 'square', volume: 0.4 }
        ]);
    };
    
    /**
     * 烧焦音效
     */
    self.playBurnt = function() {
        playSequence([
            { freq: 150, start: 0, duration: 0.3, type: 'sawtooth', volume: 0.4 },
            { freq: 100, start: 0.2, duration: 0.3, type: 'sawtooth', volume: 0.3 }
        ]);
    };
    
    // ==================== 共享订单专属音效 ====================
    
    /**
     * 共享订单出现 - 超级震撼史诗级提示音
     */
    self.playSharedOrderAppear = function() {
        // ===== 第一部分：冲击波低音 =====
        playSequence([
            { freq: 80, start: 0, duration: 0.3, type: 'sine', volume: 0.8 },
            { freq: 100, start: 0.05, duration: 0.25, type: 'sine', volume: 0.6 }
        ]);
        
        // ===== 第二部分：快速上升音阶（警报感）=====
        playSequence([
            { freq: 400, start: 0.1, duration: 0.1, type: 'square', volume: 0.5 },
            { freq: 500, start: 0.15, duration: 0.1, type: 'square', volume: 0.5 },
            { freq: 600, start: 0.2, duration: 0.1, type: 'square', volume: 0.5 },
            { freq: 800, start: 0.25, duration: 0.1, type: 'square', volume: 0.6 },
            { freq: 1000, start: 0.3, duration: 0.15, type: 'square', volume: 0.7 },
            { freq: 1200, start: 0.35, duration: 0.2, type: 'square', volume: 0.8 }
        ]);
        
        // ===== 第三部分：胜利号角（高潮）=====
        playSequence([
            { freq: 523, start: 0.5, duration: 0.2, type: 'sawtooth', volume: 0.5 },   // C5
            { freq: 659, start: 0.55, duration: 0.2, type: 'sawtooth', volume: 0.5 },  // E5
            { freq: 784, start: 0.6, duration: 0.25, type: 'sawtooth', volume: 0.6 },  // G5
            { freq: 1047, start: 0.7, duration: 0.4, type: 'sawtooth', volume: 0.7 }   // C6
        ]);
        
        // ===== 第四部分：持续和弦（余韵）=====
        playSequence([
            { freq: 523, start: 1.0, duration: 0.6, type: 'sine', volume: 0.3 },
            { freq: 659, start: 1.0, duration: 0.6, type: 'sine', volume: 0.25 },
            { freq: 784, start: 1.0, duration: 0.6, type: 'sine', volume: 0.25 },
            { freq: 1047, start: 1.0, duration: 0.8, type: 'sine', volume: 0.35 }
        ]);
    };
    
    /**
     * 共享订单单人完成 - 确认音
     */
    self.playSharedOrderPartComplete = function() {
        playSequence([
            { freq: 600, start: 0, duration: 0.1, type: 'sine', volume: 0.5 },
            { freq: 800, start: 0.08, duration: 0.15, type: 'sine', volume: 0.6 },
            { freq: 1000, start: 0.18, duration: 0.2, type: 'sine', volume: 0.5 }
        ]);
    };
    
    /**
     * 共享订单全部完成 - 胜利凯旋
     */
    self.playSharedOrderComplete = function() {
        // 胜利号角音效
        playSequence([
            { freq: 523, start: 0, duration: 0.15, type: 'square', volume: 0.4 },    // C5
            { freq: 659, start: 0.1, duration: 0.15, type: 'square', volume: 0.4 },   // E5
            { freq: 784, start: 0.2, duration: 0.15, type: 'square', volume: 0.4 },   // G5
            { freq: 1047, start: 0.3, duration: 0.3, type: 'square', volume: 0.5 },   // C6
            // 和弦
            { freq: 523, start: 0.5, duration: 0.4, type: 'sine', volume: 0.3 },
            { freq: 659, start: 0.5, duration: 0.4, type: 'sine', volume: 0.3 },
            { freq: 784, start: 0.5, duration: 0.4, type: 'sine', volume: 0.3 },
            { freq: 1047, start: 0.5, duration: 0.5, type: 'sine', volume: 0.4 }
        ]);
    };
    
    /**
     * 共享订单失败/超时 - 低沉失败音
     */
    self.playSharedOrderFail = function() {
        playSequence([
            { freq: 300, start: 0, duration: 0.2, type: 'sawtooth', volume: 0.4 },
            { freq: 250, start: 0.15, duration: 0.2, type: 'sawtooth', volume: 0.3 },
            { freq: 200, start: 0.3, duration: 0.3, type: 'sawtooth', volume: 0.3 },
            { freq: 150, start: 0.5, duration: 0.4, type: 'sawtooth', volume: 0.2 }
        ]);
    };
    
    return self;
})();

