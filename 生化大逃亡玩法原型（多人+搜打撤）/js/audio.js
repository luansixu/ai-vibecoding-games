/**
 * ============================================
 * 生化大逃杀 - 音效系统
 * Bio-Escape Audio System (Web Audio API)
 * ============================================
 * 使用Web Audio API合成音效
 */

var Audio = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 状态
    // ========================================

    var audioContext = null;
    var masterGain = null;
    var enabled = true;
    var initialized = false;

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化音频系统
     */
    self.init = function() {
        try {
            var AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) {
                console.warn('[Audio] Web Audio API 不支持');
                return false;
            }

            audioContext = new AudioContext();
            masterGain = audioContext.createGain();
            masterGain.connect(audioContext.destination);
            masterGain.gain.value = CONFIG.Audio.masterVolume;

            enabled = CONFIG.Audio.enabled;
            initialized = true;

            console.log('[Audio] 音效系统初始化完成');
            return true;
        } catch (e) {
            console.warn('[Audio] 初始化失败:', e);
            return false;
        }
    };

    /**
     * 恢复音频上下文（需要用户交互后调用）
     */
    self.resume = function() {
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }
    };

    // ========================================
    // 音效播放
    // ========================================

    /**
     * 播放音效
     * @param {string} soundName - 音效名称
     */
    self.play = function(soundName) {
        if (!initialized || !enabled) return;
        if (!audioContext) return;

        // 确保音频上下文已恢复
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }

        var synthConfig = CONFIG.Audio.synth[soundName];
        if (!synthConfig) {
            console.warn('[Audio] 未知音效:', soundName);
            return;
        }

        try {
            switch (synthConfig.type) {
                case 'noise':
                    playNoise(synthConfig);
                    break;
                case 'sine':
                case 'square':
                case 'sawtooth':
                case 'triangle':
                    playTone(synthConfig);
                    break;
                case 'melody':
                    playMelody(synthConfig);
                    break;
                case 'gunshot':
                    playGunshot(synthConfig);
                    break;
                case 'impact':
                    playImpact(synthConfig);
                    break;
                case 'swoosh':
                    playSwoosh(synthConfig);
                    break;
                case 'roar':
                    playRoar(synthConfig);
                    break;
                default:
                    playTone(synthConfig);
            }
        } catch (e) {
            console.warn('[Audio] 播放失败:', soundName, e);
        }
    };

    /**
     * 播放音调
     */
    function playTone(config) {
        var oscillator = audioContext.createOscillator();
        var gainNode = audioContext.createGain();

        oscillator.type = config.type || 'sine';
        oscillator.frequency.value = config.frequency || 440;

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + config.duration);

        oscillator.connect(gainNode);
        gainNode.connect(masterGain);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + config.duration);
    }

    /**
     * 播放噪音（用于射击、爆炸等）
     */
    function playNoise(config) {
        var bufferSize = audioContext.sampleRate * config.duration;
        var buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        var data = buffer.getChannelData(0);

        // 生成白噪音
        for (var i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        var noise = audioContext.createBufferSource();
        noise.buffer = buffer;

        // 低通滤波器（让声音更沉闷）
        var filter = audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = config.frequency || 1000;

        var gainNode = audioContext.createGain();
        gainNode.gain.setValueAtTime(0.4, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + config.duration);

        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(masterGain);

        noise.start(audioContext.currentTime);
    }

    /**
     * 播放旋律（用于胜利/失败）
     */
    function playMelody(config) {
        var notes = config.notes || [440];
        var noteDuration = 0.2;

        notes.forEach(function(freq, index) {
            var startTime = audioContext.currentTime + index * noteDuration;

            var oscillator = audioContext.createOscillator();
            var gainNode = audioContext.createGain();

            oscillator.type = 'sine';
            oscillator.frequency.value = freq;

            gainNode.gain.setValueAtTime(0.2, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + noteDuration * 0.9);

            oscillator.connect(gainNode);
            gainNode.connect(masterGain);

            oscillator.start(startTime);
            oscillator.stop(startTime + noteDuration);
        });
    }

    /**
     * 播放枪声（多层合成，更有冲击力）[I. 射击音效加强]
     */
    function playGunshot(config) {
        var duration = config.duration || 0.15;
        var baseFreq = config.frequency || 80;
        var layers = config.layers || 3;
        
        // 第1层：低频冲击（砰！）
        var bufferSize = audioContext.sampleRate * duration;
        var buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        var data = buffer.getChannelData(0);
        
        for (var i = 0; i < bufferSize; i++) {
            var t = i / audioContext.sampleRate;
            // 快速衰减的噪音 + 低频振荡
            var envelope = Math.exp(-t * 30);
            data[i] = (Math.random() * 2 - 1) * envelope + 
                      Math.sin(t * baseFreq * Math.PI * 2) * envelope * 0.5;
        }
        
        var noise1 = audioContext.createBufferSource();
        noise1.buffer = buffer;
        
        var filter1 = audioContext.createBiquadFilter();
        filter1.type = 'lowpass';
        filter1.frequency.value = 200;
        
        var gain1 = audioContext.createGain();
        gain1.gain.setValueAtTime(0.6, audioContext.currentTime);
        gain1.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        
        noise1.connect(filter1);
        filter1.connect(gain1);
        gain1.connect(masterGain);
        noise1.start(audioContext.currentTime);
        
        // 第2层：中频爆裂（啪！）
        if (layers >= 2) {
            var buffer2 = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
            var data2 = buffer2.getChannelData(0);
            
            for (var j = 0; j < bufferSize; j++) {
                var t2 = j / audioContext.sampleRate;
                var envelope2 = Math.exp(-t2 * 50);
                data2[j] = (Math.random() * 2 - 1) * envelope2;
            }
            
            var noise2 = audioContext.createBufferSource();
            noise2.buffer = buffer2;
            
            var filter2 = audioContext.createBiquadFilter();
            filter2.type = 'bandpass';
            filter2.frequency.value = 400;
            filter2.Q.value = 1;
            
            var gain2 = audioContext.createGain();
            gain2.gain.setValueAtTime(0.4, audioContext.currentTime);
            gain2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration * 0.5);
            
            noise2.connect(filter2);
            filter2.connect(gain2);
            gain2.connect(masterGain);
            noise2.start(audioContext.currentTime);
        }
        
        // 第3层：高频尖锐（嗤！）
        if (layers >= 3) {
            var buffer3 = audioContext.createBuffer(1, Math.floor(bufferSize * 0.3), audioContext.sampleRate);
            var data3 = buffer3.getChannelData(0);
            
            for (var k = 0; k < buffer3.length; k++) {
                var t3 = k / audioContext.sampleRate;
                var envelope3 = Math.exp(-t3 * 100);
                data3[k] = (Math.random() * 2 - 1) * envelope3;
            }
            
            var noise3 = audioContext.createBufferSource();
            noise3.buffer = buffer3;
            
            var filter3 = audioContext.createBiquadFilter();
            filter3.type = 'highpass';
            filter3.frequency.value = 2000;
            
            var gain3 = audioContext.createGain();
            gain3.gain.setValueAtTime(0.2, audioContext.currentTime);
            gain3.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration * 0.3);
            
            noise3.connect(filter3);
            filter3.connect(gain3);
            gain3.connect(masterGain);
            noise3.start(audioContext.currentTime);
        }
    }

    /**
     * 播放肉感冲击音（击中怪物）[J. 命中音效分层]
     */
    function playImpact(config) {
        var duration = config.duration || 0.1;
        var baseFreq = config.frequency || 300;
        
        // 低频"砰"声
        var osc = audioContext.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, audioContext.currentTime + duration);
        
        var gainOsc = audioContext.createGain();
        gainOsc.gain.setValueAtTime(0.4, audioContext.currentTime);
        gainOsc.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        
        osc.connect(gainOsc);
        gainOsc.connect(masterGain);
        osc.start(audioContext.currentTime);
        osc.stop(audioContext.currentTime + duration);
        
        // 噪音层（肉感）
        var bufferSize = audioContext.sampleRate * duration;
        var buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        var data = buffer.getChannelData(0);
        
        for (var i = 0; i < bufferSize; i++) {
            var t = i / audioContext.sampleRate;
            var envelope = Math.exp(-t * 40);
            data[i] = (Math.random() * 2 - 1) * envelope;
        }
        
        var noise = audioContext.createBufferSource();
        noise.buffer = buffer;
        
        var filter = audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        
        var gainNoise = audioContext.createGain();
        gainNoise.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNoise.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        
        noise.connect(filter);
        filter.connect(gainNoise);
        gainNoise.connect(masterGain);
        noise.start(audioContext.currentTime);
    }

    /**
     * [H. 更有力的挥击声] 播放挥击"呼"声
     */
    function playSwoosh(config) {
        var duration = config.duration || 0.15;
        var baseFreq = config.frequency || 200;
        
        var bufferSize = audioContext.sampleRate * duration;
        var buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        var data = buffer.getChannelData(0);
        
        // 生成从低到高再到低的扫频噪音
        for (var i = 0; i < bufferSize; i++) {
            var t = i / audioContext.sampleRate;
            var progress = t / duration;
            // 先升后降的包络
            var envelope = Math.sin(progress * Math.PI) * Math.exp(-t * 5);
            // 频率调制
            var freqMod = Math.sin(progress * Math.PI * 3);
            data[i] = (Math.random() * 2 - 1) * envelope * (0.5 + freqMod * 0.3);
        }
        
        var noise = audioContext.createBufferSource();
        noise.buffer = buffer;
        
        // 带通滤波器
        var filter = audioContext.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = baseFreq;
        filter.Q.value = 2;
        
        var gain = audioContext.createGain();
        gain.gain.setValueAtTime(0.5, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        noise.start(audioContext.currentTime);
    }

    /**
     * [J. 怪物咆哮] 播放低沉咆哮声
     */
    function playRoar(config) {
        var duration = config.duration || 0.3;
        var baseFreq = config.frequency || 80;
        
        // 低频振荡器（咆哮主体）
        var osc = audioContext.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseFreq, audioContext.currentTime);
        osc.frequency.linearRampToValueAtTime(baseFreq * 0.7, audioContext.currentTime + duration);
        
        // 颤音效果
        var vibrato = audioContext.createOscillator();
        vibrato.type = 'sine';
        vibrato.frequency.value = 8;  // 颤音频率
        
        var vibratoGain = audioContext.createGain();
        vibratoGain.gain.value = 10;  // 颤音深度
        
        vibrato.connect(vibratoGain);
        vibratoGain.connect(osc.frequency);
        
        var gainOsc = audioContext.createGain();
        gainOsc.gain.setValueAtTime(0.4, audioContext.currentTime);
        gainOsc.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        
        // 低通滤波器（让声音更沉闷）
        var filter = audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 300;
        
        osc.connect(filter);
        filter.connect(gainOsc);
        gainOsc.connect(masterGain);
        
        vibrato.start(audioContext.currentTime);
        osc.start(audioContext.currentTime);
        vibrato.stop(audioContext.currentTime + duration);
        osc.stop(audioContext.currentTime + duration);
    }

    // ========================================
    // 特殊音效
    // ========================================

    /**
     * 播放心跳声（循环）
     */
    var heartbeatInterval = null;

    self.startHeartbeat = function() {
        if (heartbeatInterval) return;
        
        heartbeatInterval = setInterval(function() {
            if (enabled && initialized) {
                self.play('heartbeat');
            }
        }, 800);
    };

    self.stopHeartbeat = function() {
        if (heartbeatInterval) {
            clearInterval(heartbeatInterval);
            heartbeatInterval = null;
        }
    };

    // ========================================
    // 控制
    // ========================================

    /**
     * 设置音效开关
     * @param {boolean} value
     */
    self.setEnabled = function(value) {
        enabled = value;
        if (!enabled) {
            self.stopHeartbeat();
        }
        console.log('[Audio] 音效', enabled ? '开启' : '关闭');
    };

    /**
     * 获取音效开关状态
     * @returns {boolean}
     */
    self.isEnabled = function() {
        return enabled;
    };

    /**
     * 检查是否已初始化
     * @returns {boolean}
     */
    self.isInitialized = function() {
        return initialized;
    };

    /**
     * 切换音效开关
     */
    self.toggle = function() {
        self.setEnabled(!enabled);
        return enabled;
    };

    /**
     * 设置主音量
     * @param {number} volume - 0-1
     */
    self.setVolume = function(volume) {
        if (masterGain) {
            masterGain.gain.value = Math.max(0, Math.min(1, volume));
        }
    };

    console.log('[Audio] 音效模块加载完成');
    return self;
})();

