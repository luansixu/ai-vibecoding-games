/**
 * ============================================
 * 生化大逃杀 - 视觉特效系统
 * Bio-Escape Visual Effects System
 * ============================================
 * 管理所有视觉特效：枪口闪光、命中闪白、粒子等
 */

var Effects = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 特效列表
    // ========================================

    // 枪口闪光
    var muzzleFlashes = [];

    // 命中闪白（实体ID -> 闪白剩余时间）
    var hitFlashes = {};

    // 粒子系统
    var particles = [];

    // 门动画状态（门ID -> 动画状态）
    var doorAnimations = {};

    // 弹道线
    var bulletTrails = [];

    // 脚步尘土
    var dustParticles = [];

    // 近战攻击效果
    var meleeEffects = [];

    // 弹壳
    var shellCasings = [];
    
    // 命中火花
    var hitSparks = [];
    
    // 命中点闪光 [D. 命中点闪光]
    var impactFlashes = [];
    
    // 血液粒子
    var bloodParticles = [];
    
    // 死亡爆散粒子
    var deathParticles = [];
    
    // 枪口火焰粒子
    var muzzleParticles = [];
    
    // 复活光柱
    var respawnBeams = [];
    
    // 换弹特效
    var reloadEffects = [];
    
    // Hitlag（命中停顿）
    self.hitlagTimer = 0;

    // 撤离倒计时
    self.evacuationCountdown = {
        active: false,
        timeRemaining: 0,
        totalTime: 0
    };

    // ========================================
    // 枪口闪光
    // ========================================

    /**
     * 创建枪口闪光
     * @param {number} x - 世界X坐标
     * @param {number} y - 世界Y坐标
     * @param {number} direction - 方向 (1/-1)
     */
    self.createMuzzleFlash = function(x, y, direction, isPlayerShooting) {
        direction = direction || 1;
        var config = CONFIG.Effects.muzzleFlash;
        
        muzzleFlashes.push({
            x: x,
            y: y,
            timer: config.duration,
            radius: config.radius,
            innerRadius: config.innerRadius || config.radius * 0.5,
            glowRadius: config.glowRadius || config.radius * 2,
            phase: 0  // 用于闪烁效果
        });

        // 创建枪口火焰粒子（更多！）
        self.createMuzzleParticles(x, y, direction);
        
        // 创建弹壳
        self.createShellCasing(x, y, direction);
        
        // [A. 射击屏幕震动] - 仅玩家射击时生效
        if (isPlayerShooting && CONFIG.Effects.shootShake && CONFIG.Effects.shootShake.intensity > 0) {
            Camera.shake(
                CONFIG.Effects.shootShake.intensity,
                CONFIG.Effects.shootShake.duration
            );
        }

        // 播放射击音效 [I. 射击音效加强]
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('shoot');
            
            // [K. 环境回响] - 延迟播放回响（仅玩家）
            if (isPlayerShooting) {
                setTimeout(function() {
                    Audio.play('shootEcho');
                }, 50);
            }
        }
    };
    
    /**
     * 创建枪口火焰粒子 [C. 更多粒子]
     */
    self.createMuzzleParticles = function(x, y, direction) {
        var config = CONFIG.Effects.muzzleParticles;
        var colors = config.colors;
        
        for (var i = 0; i < config.count; i++) {
            // 更宽的扩散角度
            var spreadAngle = (Math.random() - 0.5) * 1.2;
            var angle = (direction > 0 ? 0 : Math.PI) + spreadAngle;
            var speed = config.speed * (0.4 + Math.random() * 0.6);
            
            muzzleParticles.push({
                x: x + (Math.random() - 0.5) * 0.1,  // 轻微位置随机
                y: y + (Math.random() - 0.5) * 0.1,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed + (Math.random() - 0.5) * 50,
                size: 4 + Math.random() * 6,  // 更大的粒子
                color: colors[Math.floor(Math.random() * colors.length)],
                timer: config.duration * (0.5 + Math.random() * 0.5),
                alpha: 1
            });
        }
    };

    /**
     * [E. 子弹拖尾增强] 创建增强版弹道线
     */
    self.createBulletTrail = function(startX, startY, endX, endY) {
        var config = CONFIG.Effects.bulletTrail || {};
        bulletTrails.push({
            startX: startX,
            startY: startY,
            endX: endX,
            endY: endY,
            timer: 0.2,  // 稍长一点
            maxTimer: 0.2,
            alpha: 1,
            width: config.width || 4,
            glowWidth: config.glowWidth || 8,
            color: config.color || '#ffeb3b',
            glowColor: config.glowColor || '#fff59d'
        });
    };

    /**
     * 创建弹壳
     */
    self.createShellCasing = function(x, y, direction) {
        shellCasings.push({
            x: x,
            y: y,
            vx: -direction * (30 + Math.random() * 20),
            vy: 50 + Math.random() * 30,
            rotation: 0,
            rotationSpeed: (Math.random() - 0.5) * 20,
            timer: 0.6,
            size: 3
        });
    };

    /**
     * 创建脚步尘土
     */
    self.createFootDust = function(x, y, direction) {
        for (var i = 0; i < 3; i++) {
            dustParticles.push({
                x: x,
                y: y,
                vx: -direction * (20 + Math.random() * 15),
                vy: 10 + Math.random() * 10,
                size: 2 + Math.random() * 3,
                timer: 0.3 + Math.random() * 0.2,
                alpha: 0.5
            });
        }
    };
    
    // 脚步声计时器（防止过于频繁）
    var footstepTimers = {};
    
    /**
     * 播放脚步声
     * @param {string} entityId - 实体ID
     * @param {boolean} isOnLadder - 是否在梯子上
     */
    self.playFootstepSound = function(entityId, isOnLadder) {
        if (!footstepTimers[entityId]) {
            footstepTimers[entityId] = 0;
        }
        
        // 脚步声间隔（梯子上更快）
        var interval = isOnLadder ? 0.25 : 0.35;
        
        if (footstepTimers[entityId] <= 0) {
            if (typeof Audio !== 'undefined' && Audio.play) {
                Audio.play(isOnLadder ? 'footstepLadder' : 'footstepFloor');
            }
            footstepTimers[entityId] = interval;
        }
    };
    
    /**
     * 更新脚步声计时器
     */
    self.updateFootstepTimers = function(dt) {
        for (var id in footstepTimers) {
            if (footstepTimers[id] > 0) {
                footstepTimers[id] -= dt;
            }
        }
    };

    /**
     * 创建近战攻击效果（增强版）
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} direction - 方向
     * @param {boolean} isMonster - 是否为怪物
     * @param {string} attackerType - 攻击者类型: 'monsterPlayer' | 'minion' | 其他
     */
    self.createMeleeEffect = function(x, y, direction, isMonster, attackerType) {
        // 获取配置（区分怪物玩家和杂兵）
        var config;
        if (attackerType === 'monsterPlayer') {
            config = CONFIG.Effects.monsterMelee.player;
        } else if (attackerType === 'minion') {
            config = CONFIG.Effects.monsterMelee.minion;
        } else {
            // 默认/人类攻击
            config = { arcRadius: 25, arcColor: '#ffaa00', trailCount: 1, duration: 0.2 };
        }
        
        var baseRotation = direction > 0 ? -Math.PI / 4 : Math.PI + Math.PI / 4;
        
        // [B. 残影效果] 创建多层残影
        for (var i = 0; i < config.trailCount; i++) {
            var delay = i * 0.03;  // 残影延迟
            var alphaMultiplier = 1 - (i * 0.3);  // 残影逐渐变淡
            
            meleeEffects.push({
                x: x + direction * 0.5,
                y: y + 0.8,
                direction: direction,
                timer: config.duration - delay,
                maxTimer: config.duration - delay,
                radius: config.arcRadius - (i * 5),  // 残影略小
                color: config.arcColor,
                rotation: baseRotation,
                alphaMultiplier: alphaMultiplier,
                isTrail: i > 0  // 标记是否为残影
            });
        }

        // 播放近战挥击声 [H. 更有力的挥击声]
        if (typeof Audio !== 'undefined' && Audio.play) {
            if (attackerType === 'monsterPlayer') {
                Audio.play('meleeSwooshHeavy');
                // [J. 怪物咆哮] 随机播放
                if (Math.random() < 0.3) {
                    setTimeout(function() {
                        Audio.play('monsterRoar');
                    }, 50);
                }
            } else if (attackerType === 'minion') {
                Audio.play('meleeSwoosh');
            } else {
                Audio.play('meleeSwoosh');
            }
        }
    };
    
    /**
     * [C. 命中冲击波] 创建近战命中冲击波效果
     */
    self.createMeleeImpactWave = function(x, y, attackerType) {
        var config = CONFIG.Effects.monsterMelee.impactWave;
        if (!config || !config.enabled) return;
        
        // 冲击波半径根据攻击者类型调整
        var radiusMultiplier = attackerType === 'monsterPlayer' ? 1.3 : 1.0;
        
        impactFlashes.push({
            x: x,
            y: y,
            timer: config.duration,
            maxTimer: config.duration,
            radius: config.radius * radiusMultiplier,
            ringCount: 1,
            color: config.color,
            isMeleeImpact: true  // 标记为近战冲击波
        });
    };

    // ========================================
    // 命中闪白
    // ========================================

    /**
     * 创建命中闪白效果
     * @param {string} entityId - 实体ID
     */
    self.createHitFlash = function(entityId) {
        hitFlashes[entityId] = CONFIG.Effects.hitFlash.duration;
    };
    
    /**
     * 创建完整的命中特效（闪白+火花+血液+音效+击退+hitlag）
     * @param {Object} target - 被击中的目标
     * @param {Object} shooter - 射击者
     */
    self.createHitEffect = function(target, shooter, isPlayerShooting) {
        // 命中闪白
        hitFlashes[target.id] = CONFIG.Effects.hitFlash.duration;
        
        // 计算命中位置
        var hitX = target.x;
        var hitY = target.y + target.height * 0.5;
        
        // 计算击退方向
        var knockbackDir = shooter ? (target.x > shooter.x ? 1 : -1) : 1;
        
        // [D. 命中点闪光] - 在命中位置创建明亮光点
        self.createImpactFlash(hitX, hitY);
        
        // 命中火花（更多！）
        self.createHitSparks(hitX, hitY, knockbackDir);
        
        // 血液粒子（更多！）
        var isMonster = target.faction === 'monster';
        self.createBloodParticles(hitX, hitY, knockbackDir, isMonster);
        
        // [J. 命中音效分层] - 根据目标类型播放不同音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            if (isMonster) {
                // 怪物：肉感冲击音
                Audio.play('hitMonster');
                // 随机播放重击音
                if (Math.random() < 0.3) {
                    Audio.play('hitMonsterHeavy');
                }
                // 怪物受伤叫声（提高概率）
                if (Math.random() < 0.5) {
                    setTimeout(function() {
                        Audio.play('monsterHurt');
                    }, 30);
                }
            } else {
                // 人类：普通命中音
                Audio.play('hit');
            }
        }
        
        // 应用击退（传递攻击者信息）
        self.applyKnockback(target, knockbackDir, shooter);
        
        // Hitlag - 仅玩家射击时生效
        if (isPlayerShooting && CONFIG.Effects.hitlag.enabled) {
            self.hitlagTimer = CONFIG.Effects.hitlag.duration;
        }
    };
    
    /**
     * [D. 命中点闪光] 创建命中位置的明亮闪光
     */
    self.createImpactFlash = function(x, y) {
        var config = CONFIG.Effects.impactFlash;
        if (!config) return;
        
        impactFlashes.push({
            x: x,
            y: y,
            timer: config.duration,
            maxTimer: config.duration,
            radius: config.radius,
            ringCount: config.ringCount || 2
        });
    };
    
    /**
     * 创建命中火花
     */
    self.createHitSparks = function(x, y, direction) {
        var config = CONFIG.Effects.hitSparks;
        
        for (var i = 0; i < config.count; i++) {
            var angle = (direction > 0 ? Math.PI : 0) + (Math.random() - 0.5) * 1.5;
            var speed = config.speed * (0.3 + Math.random() * 0.7);
            
            hitSparks.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 20,
                size: 2 + Math.random() * 3,
                color: config.color,
                timer: config.duration * (0.5 + Math.random() * 0.5),
                alpha: 1
            });
        }
    };
    
    /**
     * 创建血液粒子
     */
    self.createBloodParticles = function(x, y, direction, isMonster) {
        var config = CONFIG.Effects.bloodParticles;
        var color = isMonster ? config.colorMonster : config.colorHuman;
        
        for (var i = 0; i < config.count; i++) {
            var angle = (direction > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 2;
            var speed = config.speed * (0.3 + Math.random() * 0.7);
            
            bloodParticles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed + 20,
                size: 2 + Math.random() * 4,
                color: color,
                timer: config.duration * (0.5 + Math.random() * 0.5),
                alpha: 1,
                gravity: 150
            });
        }
    };

    /**
     * 创建死亡爆散粒子特效
     * @param {Object} entity - 死亡的实体
     */
    self.createDeathExplosion = function(entity) {
        var config = CONFIG.Effects.deathExplosion;
        var isMonster = entity.faction === 'monster';
        var colors = isMonster ? config.colorMonster : config.colorHuman;
        
        var centerX = entity.x;
        var centerY = entity.y + entity.height * 0.5;
        
        // 创建爆散粒子
        for (var i = 0; i < config.particleCount; i++) {
            var angle = (Math.PI * 2 / config.particleCount) * i + (Math.random() - 0.5) * 0.5;
            var speed = config.speed * (0.5 + Math.random() * 0.5);
            var color = colors[Math.floor(Math.random() * colors.length)];
            
            deathParticles.push({
                x: centerX + (Math.random() - 0.5) * entity.width,
                y: centerY + (Math.random() - 0.5) * entity.height,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 50, // 稍微向上
                size: 4 + Math.random() * 6,
                color: color,
                timer: config.duration * (0.7 + Math.random() * 0.3),
                alpha: 1,
                gravity: config.gravity,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 10
            });
        }
        
        // 播放死亡音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            if (isMonster) {
                Audio.play('deathMonster');
            } else {
                Audio.play('deathHuman');
            }
        }
        
        // 应用更长的死亡hitlag
        if (CONFIG.Effects.hitlag.enabled) {
            self.hitlagTimer = CONFIG.Effects.hitlag.deathDuration;
        }
    };
    
    /**
     * [F. 射手后座表现] 应用射击后座效果
     * @param {Object} shooter - 射击者
     */
    self.applyShooterRecoil = function(shooter) {
        var config = CONFIG.Effects.shooterRecoil;
        if (!config || !config.distance) return;
        
        // 设置后座状态
        shooter.recoilTimer = config.duration + config.recovery;
        shooter.recoilPhase = 'recoil';  // 'recoil' -> 'recovery'
        shooter.recoilDistance = config.distance;
        shooter.recoilDuration = config.duration;
        shooter.recoilRecovery = config.recovery;
        shooter.recoilDirection = -shooter.facingDirection;  // 向后
        shooter.recoilOffset = 0;  // 当前偏移量
    };
    
    /**
     * [F. 射手后座表现] 更新射手后座效果
     * @param {Object} entity - 实体
     * @param {number} dt - 帧时间
     */
    self.updateShooterRecoil = function(entity, dt) {
        if (!entity.recoilTimer || entity.recoilTimer <= 0) {
            entity.recoilOffset = 0;
            return;
        }
        
        entity.recoilTimer -= dt;
        
        if (entity.recoilPhase === 'recoil') {
            // 后座阶段：快速向后
            var recoilProgress = 1 - (entity.recoilTimer - entity.recoilRecovery) / entity.recoilDuration;
            recoilProgress = Math.min(1, Math.max(0, recoilProgress));
            entity.recoilOffset = entity.recoilDistance * recoilProgress * entity.recoilDirection;
            
            if (entity.recoilTimer <= entity.recoilRecovery) {
                entity.recoilPhase = 'recovery';
            }
        } else {
            // 恢复阶段：缓慢归位
            var recoveryProgress = 1 - entity.recoilTimer / entity.recoilRecovery;
            recoveryProgress = Math.min(1, Math.max(0, recoveryProgress));
            entity.recoilOffset = entity.recoilDistance * (1 - recoveryProgress) * entity.recoilDirection;
        }
        
        if (entity.recoilTimer <= 0) {
            entity.recoilOffset = 0;
            entity.recoilTimer = 0;
        }
    };
    
    /**
     * 应用击退效果
     * @param {Object} target - 被击退的目标
     * @param {number} direction - 击退方向 (1/-1)
     * @param {Object} attacker - 攻击者（用于判断人类是否被击退）
     */
    self.applyKnockback = function(target, direction, attacker) {
        var config;
        
        if (target.type === 'minion') {
            // 杂兵被子弹击退
            config = CONFIG.Effects.knockback.minion;
        } else if (target.type === 'monsterPlayer') {
            // 怪物玩家被子弹击退
            config = CONFIG.Effects.knockback.monsterPlayer;
        } else if (target.type === 'human') {
            // 人类只被怪物玩家攻击时击退（杂兵攻击不击退）
            if (attacker && attacker.type === 'monsterPlayer') {
                config = CONFIG.Effects.knockback.human;
            } else {
                return;  // 杂兵攻击不击退人类
            }
        } else {
            return;
        }
        
        // 检查目标是否在梯子上
        if (typeof LadderSystem !== 'undefined' && LadderSystem.isOnLadder(target)) {
            // 在梯子上被击中：不击退，改为眩晕（暂停移动）
            target.ladderStunTimer = CONFIG.Ladder.ladderStunDuration || 0.5;
            console.log('[Effects] 梯子上的目标被击中，眩晕', target.ladderStunTimer, '秒');
            return;
        }
        
        // 设置击退状态
        target.knockbackVelocity = direction * (config.distance / config.duration);
        target.knockbackTimer = config.duration;
        
        // 记录原始击退方向，用于碰撞反弹
        target.knockbackDirection = direction;
    };
    
    /**
     * 创建撞击效果（击退时碰到障碍物）
     * @param {number} x - 撞击点X坐标（世界坐标）
     * @param {number} y - 撞击点Y坐标（世界坐标）
     * @param {string} obstacleType - 障碍物类型：'door' 或 'wall'
     * @param {number} direction - 撞击方向 (1/-1)
     */
    self.createImpactEffect = function(x, y, obstacleType, direction) {
        var config = CONFIG.Effects.knockback.collision;
        if (!config) return;
        
        var isDoor = obstacleType === 'door';
        var sparkColor = isDoor ? config.sparks.colorDoor : config.sparks.colorWall;
        var waveColor = isDoor ? config.shockwave.colorDoor : config.shockwave.colorWall;
        
        // 创建撞击火花
        for (var i = 0; i < config.sparks.count; i++) {
            // 火花向撞击反方向散射
            var baseAngle = direction > 0 ? Math.PI : 0;  // 向撞击方向的反向
            var spreadAngle = (Math.random() - 0.5) * Math.PI * 0.8;  // 扩散角度
            var angle = baseAngle + spreadAngle;
            var speed = config.sparks.speed * (0.5 + Math.random() * 0.5);
            
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 50,  // 稍微向上
                size: 2 + Math.random() * 3,
                color: sparkColor,
                lifetime: config.sparks.duration,
                maxLifetime: config.sparks.duration,
                type: 'spark'
            });
        }
        
        // 创建冲击波
        if (config.shockwave) {
            impactWaves.push({
                x: x,
                y: y,
                radius: 0,
                maxRadius: config.shockwave.radius,
                lifetime: config.shockwave.duration,
                maxLifetime: config.shockwave.duration,
                color: waveColor
            });
        }
        
        // 屏幕震动
        if (config.screenShake && typeof Camera !== 'undefined') {
            Camera.shake(config.screenShake.intensity, config.screenShake.duration);
        }
        
        // 播放撞击音效
        if (typeof Audio !== 'undefined') {
            if (isDoor) {
                Audio.play('impactDoor');
            } else {
                Audio.play('impactWall');
            }
        }
    };
    
    /**
     * 应用撞击反弹
     * @param {Object} entity - 被反弹的实体
     * @param {number} bounceDirection - 反弹方向 (1/-1)
     */
    self.applyImpactBounce = function(entity, bounceDirection) {
        var config = CONFIG.Effects.knockback.collision;
        if (!config) return;
        
        // 获取当前实体的击退配置
        var knockbackConfig;
        if (entity.type === 'minion') {
            knockbackConfig = CONFIG.Effects.knockback.minion;
        } else if (entity.type === 'monsterPlayer') {
            knockbackConfig = CONFIG.Effects.knockback.monsterPlayer;
        } else if (entity.type === 'human') {
            knockbackConfig = CONFIG.Effects.knockback.human;
        } else {
            return;
        }
        
        // 计算反弹速度和时间
        var bounceDistance = knockbackConfig.distance * config.bounceRatio;
        var bounceDuration = config.bounceDuration;
        
        // 设置反弹状态
        entity.knockbackVelocity = bounceDirection * (bounceDistance / bounceDuration);
        entity.knockbackTimer = bounceDuration;
        entity.knockbackDirection = bounceDirection;
        entity.isBouncingBack = true;  // 标记为反弹状态，避免重复触发
    };
    
    // 撞击冲击波数组
    var impactWaves = [];
    
    /**
     * 检查是否在hitlag中
     */
    self.isInHitlag = function() {
        return self.hitlagTimer > 0;
    };

    /**
     * 检查实体是否在闪白状态
     * @param {string} entityId - 实体ID
     * @returns {boolean}
     */
    self.isFlashing = function(entityId) {
        return hitFlashes[entityId] && hitFlashes[entityId] > 0;
    };

    // ========================================
    // 粒子系统
    // ========================================

    /**
     * 创建门破坏粒子
     * @param {number} x - 世界X坐标
     * @param {number} y - 世界Y坐标
     * @param {number} width - 门宽度
     * @param {number} height - 门高度
     */
    self.createDoorBreakParticles = function(x, y, width, height) {
        var config = CONFIG.Effects.doorBreak;
        var ppm = CONFIG.Game.pixelsPerMeter;

        for (var i = 0; i < config.particleCount; i++) {
            var angle = (Math.PI * 2 * i) / config.particleCount + Math.random() * 0.5;
            var speed = config.speed * (0.5 + Math.random() * 0.5);

            particles.push({
                x: x,
                y: y + height / 2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 50, // 向上偏移
                size: 4 + Math.random() * 6,
                color: config.color,
                timer: config.duration,
                gravity: 300,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 10
            });
        }

        // 播放门破坏音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('doorBreak');
        }
    };

    /**
     * 创建击杀粒子
     * @param {number} x - 世界X坐标
     * @param {number} y - 世界Y坐标
     * @param {string} color - 粒子颜色
     */
    self.createDeathParticles = function(x, y, color) {
        for (var i = 0; i < 8; i++) {
            var angle = (Math.PI * 2 * i) / 8;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * 80,
                vy: Math.sin(angle) * 80 - 30,
                size: 3 + Math.random() * 4,
                color: color,
                timer: 0.4,
                gravity: 200,
                rotation: 0,
                rotationSpeed: 0
            });
        }
    };
    
    /**
     * 创建复活光柱效果
     */
    self.createRespawnBeam = function(x, y) {
        var config = CONFIG.Effects.respawnBeam;
        
        respawnBeams.push({
            x: x,
            y: y,
            timer: config.duration,
            maxTimer: config.duration,
            width: config.width,
            color: config.color
        });
        
        // 播放复活音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('respawn');
        }
    };
    
    /**
     * 创建换弹特效
     */
    self.createReloadEffect = function(x, y) {
        var config = CONFIG.Effects.reload;
        
        // 创建弹匣掉落效果
        reloadEffects.push({
            x: x,
            y: y + 0.5,
            vy: 0,
            timer: config.duration,
            alpha: 1
        });
        
        // 创建小粒子
        for (var i = 0; i < config.particleCount; i++) {
            particles.push({
                x: x + (Math.random() - 0.5) * 0.3,
                y: y + 0.5,
                vx: (Math.random() - 0.5) * 30,
                vy: 20 + Math.random() * 20,
                size: 2 + Math.random() * 2,
                color: '#ffeb3b',
                timer: config.duration,
                gravity: 100,
                rotation: 0,
                rotationSpeed: 0
            });
        }
        
        // 播放换弹音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('reload');
        }
    };

    /**
     * 创建胜利粒子
     */
    self.createVictoryParticles = function() {
        var colors = ['#ffd700', '#ffeb3b', '#fff176', '#ffffff'];
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;

        for (var i = 0; i < 30; i++) {
            var angle = Math.random() * Math.PI * 2;
            var speed = 100 + Math.random() * 150;
            particles.push({
                x: centerX / CONFIG.Game.pixelsPerMeter,
                y: centerY / CONFIG.Game.pixelsPerMeter,
                vx: Math.cos(angle) * speed,
                vy: -Math.abs(Math.sin(angle) * speed) - 50,
                size: 4 + Math.random() * 6,
                color: colors[Math.floor(Math.random() * colors.length)],
                timer: 1.5 + Math.random(),
                gravity: 100,
                rotation: 0,
                rotationSpeed: (Math.random() - 0.5) * 5,
                isScreenSpace: true // 屏幕坐标而非世界坐标
            });
        }
    };

    // ========================================
    // 门动画
    // ========================================

    /**
     * 开始门开启动画
     * @param {string} doorId - 门ID
     */
    self.startDoorOpenAnimation = function(doorId) {
        doorAnimations[doorId] = {
            type: 'opening',
            progress: 0,
            duration: CONFIG.Door.animationDuration
        };

        // 播放开门音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('doorOpen');
        }
    };

    /**
     * 开始门关闭动画
     * @param {string} doorId - 门ID
     */
    self.startDoorCloseAnimation = function(doorId) {
        doorAnimations[doorId] = {
            type: 'closing',
            progress: 0,
            duration: CONFIG.Door.animationDuration
        };

        // 播放关门音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('doorClose');
        }
    };

    /**
     * 获取门动画状态
     * @param {string} doorId - 门ID
     * @returns {Object|null}
     */
    self.getDoorAnimation = function(doorId) {
        return doorAnimations[doorId] || null;
    };

    /**
     * 门受击闪烁
     * @param {string} doorId - 门ID
     */
    self.doorHitFlash = function(doorId) {
        if (!doorAnimations[doorId]) {
            doorAnimations[doorId] = {};
        }
        doorAnimations[doorId].hitFlash = 0.15;
    };

    // ========================================
    // 撤离倒计时
    // ========================================

    /**
     * 开始撤离倒计时
     */
    self.startEvacuationCountdown = function() {
        if (self.evacuationCountdown.active) return;
        
        self.evacuationCountdown.active = true;
        self.evacuationCountdown.timeRemaining = CONFIG.Evacuation.countdownDuration;
        self.evacuationCountdown.totalTime = CONFIG.Evacuation.countdownDuration;

        console.log('[Effects] 撤离倒计时开始');
        
        // 传送所有存活怪物到6F出生点
        teleportAllMonstersTo6F();
    };
    
    /**
     * 传送所有存活怪物到6F出生点
     */
    function teleportAllMonstersTo6F() {
        // 6F怪物出生点坐标 (sp_6f_2r_r)
        var targetX = 19;
        var targetY = 17.8;
        
        var teleportedCount = 0;
        
        // 传送所有存活的杂兵
        if (typeof Entities !== 'undefined' && Entities.minions) {
            Entities.minions.forEach(function(minion) {
                if (minion.state === CONFIG.EntityState.ALIVE) {
                    // 添加一些随机偏移，避免重叠
                    var offsetX = (Math.random() - 0.5) * 4;  // -2 到 +2 米
                    minion.x = targetX + offsetX;
                    minion.y = targetY;
                    minion.velocityX = 0;
                    minion.velocityY = 0;
                    teleportedCount++;
                }
            });
        }
        
        // 传送所有存活的怪物玩家
        if (typeof Entities !== 'undefined' && Entities.monsterPlayers) {
            Entities.monsterPlayers.forEach(function(monster) {
                if (monster.state === CONFIG.EntityState.ALIVE) {
                    var offsetX = (Math.random() - 0.5) * 4;
                    monster.x = targetX + offsetX;
                    monster.y = targetY;
                    monster.velocityX = 0;
                    monster.velocityY = 0;
                    teleportedCount++;
                }
            });
        }
        
        if (teleportedCount > 0) {
            console.log('[Effects] 传送', teleportedCount, '个怪物到6F出生点');
            
            // 显示提示
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast('⚠️ 怪物已传送至撤离区！', 3);
            }
        }
    }

    /**
     * 重置撤离倒计时
     */
    self.resetEvacuationCountdown = function() {
        if (!self.evacuationCountdown.active) return;
        
        self.evacuationCountdown.active = false;
        self.evacuationCountdown.timeRemaining = 0;
        
        console.log('[Effects] 撤离倒计时重置');
    };

    /**
     * 检查撤离倒计时是否完成
     * @returns {boolean}
     */
    self.isEvacuationComplete = function() {
        return self.evacuationCountdown.active && 
               self.evacuationCountdown.timeRemaining <= 0;
    };

    // ========================================
    // 更新
    // ========================================

    /**
     * 更新所有特效
     * @param {number} dt - 帧时间
     */
    self.update = function(dt) {
        // 更新hitlag计时器
        if (self.hitlagTimer > 0) {
            self.hitlagTimer -= dt;
        }
        
        // 更新脚步声计时器
        self.updateFootstepTimers(dt);
        
        // 更新枪口闪光
        for (var i = muzzleFlashes.length - 1; i >= 0; i--) {
            muzzleFlashes[i].timer -= dt;
            if (muzzleFlashes[i].timer <= 0) {
                muzzleFlashes.splice(i, 1);
            }
        }
        
        // 更新枪口火焰粒子
        for (var mp = muzzleParticles.length - 1; mp >= 0; mp--) {
            var mpart = muzzleParticles[mp];
            mpart.timer -= dt;
            if (mpart.timer <= 0) {
                muzzleParticles.splice(mp, 1);
                continue;
            }
            mpart.alpha = mpart.timer / CONFIG.Effects.muzzleParticles.duration;
            mpart.x += mpart.vx * dt / CONFIG.Game.pixelsPerMeter;
            mpart.y += mpart.vy * dt / CONFIG.Game.pixelsPerMeter;
            mpart.size *= 0.95;  // 缩小
        }
        
        // 更新命中火花
        for (var hs = hitSparks.length - 1; hs >= 0; hs--) {
            var spark = hitSparks[hs];
            spark.timer -= dt;
            if (spark.timer <= 0) {
                hitSparks.splice(hs, 1);
                continue;
            }
            spark.alpha = spark.timer / CONFIG.Effects.hitSparks.duration;
            spark.x += spark.vx * dt / CONFIG.Game.pixelsPerMeter;
            spark.y += spark.vy * dt / CONFIG.Game.pixelsPerMeter;
        }
        
        // [D. 命中点闪光] 更新命中闪光
        for (var ifl = impactFlashes.length - 1; ifl >= 0; ifl--) {
            var flash = impactFlashes[ifl];
            flash.timer -= dt;
            if (flash.timer <= 0) {
                impactFlashes.splice(ifl, 1);
            }
        }
        
        // 更新血液粒子
        for (var bp = bloodParticles.length - 1; bp >= 0; bp--) {
            var blood = bloodParticles[bp];
            blood.timer -= dt;
            if (blood.timer <= 0) {
                bloodParticles.splice(bp, 1);
                continue;
            }
            blood.alpha = blood.timer / CONFIG.Effects.bloodParticles.duration;
            blood.vy -= blood.gravity * dt;
            blood.x += blood.vx * dt / CONFIG.Game.pixelsPerMeter;
            blood.y += blood.vy * dt / CONFIG.Game.pixelsPerMeter;
        }
        
        // 更新死亡爆散粒子
        for (var dp = deathParticles.length - 1; dp >= 0; dp--) {
            var death = deathParticles[dp];
            death.timer -= dt;
            if (death.timer <= 0) {
                deathParticles.splice(dp, 1);
                continue;
            }
            death.alpha = death.timer / CONFIG.Effects.deathExplosion.duration;
            death.vy += death.gravity * dt;  // 重力向下
            death.x += death.vx * dt / CONFIG.Game.pixelsPerMeter;
            death.y -= death.vy * dt / CONFIG.Game.pixelsPerMeter;  // y轴向上为正
            death.rotation += death.rotationSpeed * dt;
            // 速度衰减
            death.vx *= 0.98;
            death.vy *= 0.98;
        }
        
        // 更新复活光柱
        for (var rb = respawnBeams.length - 1; rb >= 0; rb--) {
            respawnBeams[rb].timer -= dt;
            if (respawnBeams[rb].timer <= 0) {
                respawnBeams.splice(rb, 1);
            }
        }
        
        // 更新换弹特效
        for (var re = reloadEffects.length - 1; re >= 0; re--) {
            var reload = reloadEffects[re];
            reload.timer -= dt;
            if (reload.timer <= 0) {
                reloadEffects.splice(re, 1);
                continue;
            }
            reload.vy -= 100 * dt;
            reload.y += reload.vy * dt / CONFIG.Game.pixelsPerMeter;
            reload.alpha = reload.timer / CONFIG.Effects.reload.duration;
        }

        // 更新命中闪白
        for (var entityId in hitFlashes) {
            hitFlashes[entityId] -= dt;
            if (hitFlashes[entityId] <= 0) {
                delete hitFlashes[entityId];
            }
        }

        // 更新粒子
        for (var j = particles.length - 1; j >= 0; j--) {
            var p = particles[j];
            // 支持 timer 或 lifetime 格式
            if (p.lifetime !== undefined) {
                p.lifetime -= dt;
                if (p.lifetime <= 0) {
                    particles.splice(j, 1);
                    continue;
                }
                // 更新位置
                p.x += p.vx * dt / CONFIG.Game.pixelsPerMeter;
                p.y += p.vy * dt / CONFIG.Game.pixelsPerMeter;
                if (p.vy !== undefined) {
                    p.vy += 200 * dt;  // 重力效果
                }
            } else {
                p.timer -= dt;
                if (p.timer <= 0) {
                    particles.splice(j, 1);
                    continue;
                }
                // 物理更新
                p.vy += p.gravity * dt;
                p.x += p.vx * dt / CONFIG.Game.pixelsPerMeter;
                p.y += p.vy * dt / CONFIG.Game.pixelsPerMeter;
                p.rotation += p.rotationSpeed * dt;
            }
        }
        
        // 更新撞击冲击波
        for (var iw = impactWaves.length - 1; iw >= 0; iw--) {
            var wave = impactWaves[iw];
            wave.lifetime -= dt;
            if (wave.lifetime <= 0) {
                impactWaves.splice(iw, 1);
                continue;
            }
            // 扩展半径
            var progress = 1 - (wave.lifetime / wave.maxLifetime);
            wave.radius = wave.maxRadius * progress;
        }

        // 更新弹道线
        for (var k = bulletTrails.length - 1; k >= 0; k--) {
            bulletTrails[k].timer -= dt;
            bulletTrails[k].alpha = bulletTrails[k].timer / 0.15;
            if (bulletTrails[k].timer <= 0) {
                bulletTrails.splice(k, 1);
            }
        }

        // 更新弹壳
        for (var m = shellCasings.length - 1; m >= 0; m--) {
            var shell = shellCasings[m];
            shell.timer -= dt;
            if (shell.timer <= 0) {
                shellCasings.splice(m, 1);
                continue;
            }
            shell.vy -= 200 * dt; // 重力
            shell.x += shell.vx * dt / CONFIG.Game.pixelsPerMeter;
            shell.y += shell.vy * dt / CONFIG.Game.pixelsPerMeter;
            shell.rotation += shell.rotationSpeed * dt;
        }

        // 更新尘土
        for (var n = dustParticles.length - 1; n >= 0; n--) {
            var dust = dustParticles[n];
            dust.timer -= dt;
            if (dust.timer <= 0) {
                dustParticles.splice(n, 1);
                continue;
            }
            dust.alpha = dust.timer / 0.5;
            dust.x += dust.vx * dt / CONFIG.Game.pixelsPerMeter;
            dust.y += dust.vy * dt / CONFIG.Game.pixelsPerMeter;
            dust.vy -= 30 * dt;
        }

        // 更新近战效果
        for (var q = meleeEffects.length - 1; q >= 0; q--) {
            meleeEffects[q].timer -= dt;
            if (meleeEffects[q].timer <= 0) {
                meleeEffects.splice(q, 1);
            }
        }

        // 更新门动画
        for (var doorId in doorAnimations) {
            var anim = doorAnimations[doorId];
            if (anim.type === 'opening' || anim.type === 'closing') {
                anim.progress += dt / anim.duration;
                if (anim.progress >= 1) {
                    anim.progress = 1;
                    anim.type = anim.type === 'opening' ? 'open' : 'closed';
                }
            }
            if (anim.hitFlash) {
                anim.hitFlash -= dt;
                if (anim.hitFlash <= 0) {
                    anim.hitFlash = 0;
                }
            }
        }

        // 更新撤离倒计时
        if (self.evacuationCountdown.active) {
            var prevSecond = Math.ceil(self.evacuationCountdown.timeRemaining);
            self.evacuationCountdown.timeRemaining -= dt;
            var currentSecond = Math.ceil(self.evacuationCountdown.timeRemaining);

            // 每秒播放提示音
            if (currentSecond !== prevSecond && currentSecond > 0) {
                if (typeof Audio !== 'undefined' && Audio.play) {
                    Audio.play('evacuateBeep');
                }
            }
        }
    };

    // ========================================
    // 渲染
    // ========================================

    /**
     * 渲染所有特效
     * @param {CanvasRenderingContext2D} ctx - Canvas上下文
     */
    self.render = function(ctx) {
        // [E. 子弹拖尾增强] 渲染增强版弹道线
        bulletTrails.forEach(function(trail) {
            var start = Camera.worldToScreen(trail.startX, trail.startY);
            var end = Camera.worldToScreen(trail.endX, trail.endY);
            var progress = 1 - (trail.timer / trail.maxTimer);
            
            // 计算淡出效果（从起点开始淡出）
            var fadeStart = {
                x: start.x + (end.x - start.x) * progress * 0.5,
                y: start.y + (end.y - start.y) * progress * 0.5
            };

            // 最外层发光（柔和）
            ctx.beginPath();
            ctx.moveTo(fadeStart.x, fadeStart.y);
            ctx.lineTo(end.x, end.y);
            ctx.strokeStyle = 'rgba(255, 249, 157, ' + (trail.alpha * 0.2) + ')';
            ctx.lineWidth = trail.glowWidth * 2;
            ctx.lineCap = 'round';
            ctx.stroke();

            // 中层发光
            ctx.beginPath();
            ctx.moveTo(fadeStart.x, fadeStart.y);
            ctx.lineTo(end.x, end.y);
            ctx.strokeStyle = 'rgba(255, 235, 59, ' + (trail.alpha * 0.5) + ')';
            ctx.lineWidth = trail.glowWidth;
            ctx.stroke();

            // 核心线条（明亮）
            ctx.beginPath();
            ctx.moveTo(fadeStart.x, fadeStart.y);
            ctx.lineTo(end.x, end.y);
            ctx.strokeStyle = 'rgba(255, 255, 220, ' + trail.alpha + ')';
            ctx.lineWidth = trail.width;
            ctx.stroke();
            
            // 弹头亮点（3倍大）
            var bulletSize = CONFIG.Effects.bulletTrail.bulletHeadSize || 18;
            ctx.beginPath();
            ctx.arc(end.x, end.y, bulletSize, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, ' + trail.alpha + ')';
            ctx.fill();
            
            // 弹头外发光
            ctx.beginPath();
            ctx.arc(end.x, end.y, bulletSize * 1.3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 235, 59, ' + (trail.alpha * 0.5) + ')';
            ctx.fill();
        });

        // 渲染尘土（底层）
        dustParticles.forEach(function(dust) {
            var screen = Camera.worldToScreen(dust.x, dust.y);
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, dust.size, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(180, 160, 140, ' + dust.alpha + ')';
            ctx.fill();
        });

        // 渲染弹壳
        shellCasings.forEach(function(shell) {
            var screen = Camera.worldToScreen(shell.x, shell.y);
            var alpha = shell.timer / 0.6;
            ctx.save();
            ctx.translate(screen.x, screen.y);
            ctx.rotate(shell.rotation);
            ctx.fillStyle = 'rgba(218, 165, 32, ' + alpha + ')';
            ctx.fillRect(-shell.size, -shell.size / 2, shell.size * 2, shell.size);
            ctx.restore();
        });

        // 渲染近战效果（增强版）[A. 更大挥击弧形 + B. 残影]
        meleeEffects.forEach(function(melee) {
            var screen = Camera.worldToScreen(melee.x, melee.y);
            var maxTimer = melee.maxTimer || 0.2;
            var progress = 1 - melee.timer / maxTimer;
            var baseAlpha = (1 - progress) * (melee.alphaMultiplier || 1);

            ctx.save();
            ctx.translate(screen.x, screen.y);
            ctx.rotate(melee.rotation + progress * Math.PI / 2 * melee.direction);

            // 外层发光弧形（更大更亮）
            if (!melee.isTrail) {
                ctx.beginPath();
                ctx.arc(0, 0, melee.radius * (0.6 + progress * 0.5), -Math.PI / 2.5, Math.PI / 2.5);
                // 解析颜色并添加alpha
                var r = parseInt(melee.color.slice(1, 3), 16);
                var g = parseInt(melee.color.slice(3, 5), 16);
                var b = parseInt(melee.color.slice(5, 7), 16);
                ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (baseAlpha * 0.3) + ')';
                ctx.lineWidth = 12 * baseAlpha;
                ctx.stroke();
            }

            // 主弧形斩击
            ctx.beginPath();
            ctx.arc(0, 0, melee.radius * (0.5 + progress * 0.5), -Math.PI / 3, Math.PI / 3);
            var r2 = parseInt(melee.color.slice(1, 3), 16);
            var g2 = parseInt(melee.color.slice(3, 5), 16);
            var b2 = parseInt(melee.color.slice(5, 7), 16);
            ctx.strokeStyle = 'rgba(' + r2 + ',' + g2 + ',' + b2 + ',' + baseAlpha + ')';
            ctx.lineWidth = (melee.isTrail ? 3 : 6) * baseAlpha;
            ctx.stroke();

            // 内部白色高光线条
            if (!melee.isTrail) {
                ctx.beginPath();
                ctx.arc(0, 0, melee.radius * (0.35 + progress * 0.35), -Math.PI / 4, Math.PI / 4);
                ctx.strokeStyle = 'rgba(255, 255, 255, ' + (baseAlpha * 0.7) + ')';
                ctx.lineWidth = 3;
                ctx.stroke();
            }

            ctx.restore();
        });

        // [B. 更大枪口闪光] 渲染增强版枪口闪光
        muzzleFlashes.forEach(function(flash) {
            var screen = Camera.worldToScreen(flash.x, flash.y);
            var alpha = flash.timer / CONFIG.Effects.muzzleFlash.duration;
            var glowRadius = (flash.glowRadius || flash.radius * 2) * (1 + (1 - alpha) * 0.3);
            var mainRadius = flash.radius * (1 + (1 - alpha) * 0.5);
            var innerRadius = (flash.innerRadius || flash.radius * 0.5);
            
            // 闪烁效果
            var flicker = 0.8 + Math.sin(flash.phase * 50) * 0.2;
            flash.phase += 0.1;

            // 最外层大光晕（柔和扩散）
            var outerGlow = ctx.createRadialGradient(
                screen.x, screen.y, 0,
                screen.x, screen.y, glowRadius * 1.5
            );
            outerGlow.addColorStop(0, 'rgba(255, 248, 225, ' + (alpha * 0.6 * flicker) + ')');
            outerGlow.addColorStop(0.3, 'rgba(255, 200, 100, ' + (alpha * 0.4 * flicker) + ')');
            outerGlow.addColorStop(0.6, 'rgba(255, 150, 50, ' + (alpha * 0.2 * flicker) + ')');
            outerGlow.addColorStop(1, 'rgba(255, 100, 0, 0)');

            ctx.beginPath();
            ctx.arc(screen.x, screen.y, glowRadius * 1.5, 0, Math.PI * 2);
            ctx.fillStyle = outerGlow;
            ctx.fill();

            // 中层火焰光晕
            var midGlow = ctx.createRadialGradient(
                screen.x, screen.y, 0,
                screen.x, screen.y, mainRadius
            );
            midGlow.addColorStop(0, 'rgba(255, 255, 220, ' + alpha + ')');
            midGlow.addColorStop(0.4, 'rgba(255, 235, 59, ' + (alpha * 0.8) + ')');
            midGlow.addColorStop(0.7, 'rgba(255, 152, 0, ' + (alpha * 0.5) + ')');
            midGlow.addColorStop(1, 'rgba(255, 87, 34, 0)');

            ctx.beginPath();
            ctx.arc(screen.x, screen.y, mainRadius, 0, Math.PI * 2);
            ctx.fillStyle = midGlow;
            ctx.fill();

            // 内圈核心亮点（纯白）
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, innerRadius * flicker, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, ' + (alpha * flicker) + ')';
            ctx.fill();
            
            // 星芒效果
            ctx.save();
            ctx.translate(screen.x, screen.y);
            ctx.strokeStyle = 'rgba(255, 255, 200, ' + (alpha * 0.7) + ')';
            ctx.lineWidth = 2;
            for (var i = 0; i < 4; i++) {
                ctx.rotate(Math.PI / 4);
                ctx.beginPath();
                ctx.moveTo(0, -innerRadius);
                ctx.lineTo(0, -mainRadius * 0.8);
                ctx.stroke();
            }
            ctx.restore();

            // 星芒效果
            ctx.save();
            ctx.translate(screen.x, screen.y);
            ctx.strokeStyle = 'rgba(255, 255, 200, ' + (alpha * 0.7) + ')';
            ctx.lineWidth = 2;
            for (var i = 0; i < 4; i++) {
                ctx.rotate(Math.PI / 4);
                ctx.beginPath();
                ctx.moveTo(0, -innerRadius * 0.8);
                ctx.lineTo(0, -mainRadius * 1.2);
                ctx.stroke();
            }
            ctx.restore();
        });
        
        // 渲染枪口火焰粒子
        muzzleParticles.forEach(function(mp) {
            var screen = Camera.worldToScreen(mp.x, mp.y);
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, mp.size, 0, Math.PI * 2);
            ctx.fillStyle = mp.color.replace(')', ', ' + mp.alpha + ')').replace('#', 'rgba(');
            // 转换十六进制颜色为rgba
            var r = parseInt(mp.color.slice(1, 3), 16);
            var g = parseInt(mp.color.slice(3, 5), 16);
            var b = parseInt(mp.color.slice(5, 7), 16);
            ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + mp.alpha + ')';
            ctx.fill();
        });
        
        // 渲染命中火花（增强版）
        hitSparks.forEach(function(spark) {
            var screen = Camera.worldToScreen(spark.x, spark.y);
            
            // 核心亮点
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, spark.size, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, ' + spark.alpha + ')';
            ctx.fill();
            
            // 中层
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, spark.size * 1.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 235, 59, ' + (spark.alpha * 0.7) + ')';
            ctx.fill();
            
            // 外层光晕
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, spark.size * 2.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 200, 50, ' + (spark.alpha * 0.3) + ')';
            ctx.fill();
        });
        
        // [D. 命中点闪光] 渲染命中位置闪光
        impactFlashes.forEach(function(flash) {
            var screen = Camera.worldToScreen(flash.x, flash.y);
            var progress = 1 - (flash.timer / flash.maxTimer);
            var alpha = 1 - progress;
            var expandScale = 1 + progress * 2;  // 扩散效果
            
            // 中心白色闪光
            var centerGlow = ctx.createRadialGradient(
                screen.x, screen.y, 0,
                screen.x, screen.y, flash.radius * expandScale
            );
            centerGlow.addColorStop(0, 'rgba(255, 255, 255, ' + alpha + ')');
            centerGlow.addColorStop(0.3, 'rgba(255, 255, 200, ' + (alpha * 0.7) + ')');
            centerGlow.addColorStop(0.6, 'rgba(255, 200, 100, ' + (alpha * 0.3) + ')');
            centerGlow.addColorStop(1, 'rgba(255, 150, 50, 0)');
            
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, flash.radius * expandScale, 0, Math.PI * 2);
            ctx.fillStyle = centerGlow;
            ctx.fill();
            
            // 扩散光环
            for (var ring = 0; ring < flash.ringCount; ring++) {
                var ringProgress = progress + ring * 0.15;
                if (ringProgress > 1) continue;
                
                var ringRadius = flash.radius * (0.5 + ringProgress * 2);
                var ringAlpha = (1 - ringProgress) * 0.5;
                
                ctx.beginPath();
                ctx.arc(screen.x, screen.y, ringRadius, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(255, 255, 200, ' + ringAlpha + ')';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        });
        
        // 渲染血液粒子
        bloodParticles.forEach(function(blood) {
            var screen = Camera.worldToScreen(blood.x, blood.y);
            var r = parseInt(blood.color.slice(1, 3), 16);
            var g = parseInt(blood.color.slice(3, 5), 16);
            var b = parseInt(blood.color.slice(5, 7), 16);
            
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, blood.size, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + blood.alpha + ')';
            ctx.fill();
        });
        
        // 渲染死亡爆散粒子
        deathParticles.forEach(function(particle) {
            var screen = Camera.worldToScreen(particle.x, particle.y);
            var r = parseInt(particle.color.slice(1, 3), 16);
            var g = parseInt(particle.color.slice(3, 5), 16);
            var b = parseInt(particle.color.slice(5, 7), 16);
            
            ctx.save();
            ctx.translate(screen.x, screen.y);
            ctx.rotate(particle.rotation);
            
            // 绘制旋转的方块粒子
            var size = particle.size * particle.alpha;
            ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + particle.alpha + ')';
            ctx.fillRect(-size/2, -size/2, size, size);
            
            // 添加发光效果
            ctx.shadowColor = particle.color;
            ctx.shadowBlur = 5 * particle.alpha;
            ctx.fillRect(-size/2, -size/2, size, size);
            
            ctx.restore();
        });
        
        // 渲染复活光柱
        respawnBeams.forEach(function(beam) {
            var screen = Camera.worldToScreen(beam.x, beam.y);
            var progress = 1 - beam.timer / beam.maxTimer;
            var alpha = beam.timer / beam.maxTimer;
            var height = 200 * (1 - progress * 0.5);
            
            // 光柱主体
            var gradient = ctx.createLinearGradient(
                screen.x, screen.y - height,
                screen.x, screen.y
            );
            var r = parseInt(beam.color.slice(1, 3), 16);
            var g = parseInt(beam.color.slice(3, 5), 16);
            var b = parseInt(beam.color.slice(5, 7), 16);
            gradient.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ', 0)');
            gradient.addColorStop(0.5, 'rgba(' + r + ',' + g + ',' + b + ',' + (alpha * 0.7) + ')');
            gradient.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')');
            
            ctx.fillStyle = gradient;
            ctx.fillRect(screen.x - beam.width / 2, screen.y - height, beam.width, height);
            
            // 底部光圈
            ctx.beginPath();
            ctx.ellipse(screen.x, screen.y, beam.width, beam.width * 0.3, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (alpha * 0.5) + ')';
            ctx.fill();
        });
        
        // 渲染换弹特效
        reloadEffects.forEach(function(reload) {
            var screen = Camera.worldToScreen(reload.x, reload.y);
            
            // 弹匣
            ctx.fillStyle = 'rgba(100, 100, 100, ' + reload.alpha + ')';
            ctx.fillRect(screen.x - 4, screen.y - 10, 8, 15);
            
            // 金属光泽
            ctx.fillStyle = 'rgba(200, 200, 200, ' + (reload.alpha * 0.5) + ')';
            ctx.fillRect(screen.x - 3, screen.y - 9, 2, 13);
        });

        // 渲染粒子
        particles.forEach(function(p) {
            var screen;
            if (p.isScreenSpace) {
                screen = { x: p.x * CONFIG.Game.pixelsPerMeter, y: p.y * CONFIG.Game.pixelsPerMeter };
            } else {
                screen = Camera.worldToScreen(p.x, p.y);
            }
            
            // 支持 timer 或 lifetime 格式
            var alpha;
            if (p.lifetime !== undefined) {
                alpha = p.lifetime / p.maxLifetime;
            } else {
                alpha = p.timer / 0.5;
            }
            alpha = Math.min(1, alpha);

            ctx.save();
            ctx.translate(screen.x, screen.y);
            
            // 撞击火花 - 特殊渲染
            if (p.type === 'spark') {
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * alpha, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.rotate(p.rotation || 0);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = alpha;
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            }
            
            ctx.restore();
            ctx.globalAlpha = 1;
        });
        
        // 渲染撞击冲击波
        impactWaves.forEach(function(wave) {
            var screen = Camera.worldToScreen(wave.x, wave.y);
            var alpha = wave.lifetime / wave.maxLifetime;
            
            ctx.save();
            ctx.globalAlpha = alpha * 0.6;
            ctx.strokeStyle = wave.color;
            ctx.lineWidth = 3;
            ctx.shadowColor = wave.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, wave.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });
    };

    /**
     * 渲染撤离倒计时UI
     * @param {CanvasRenderingContext2D} ctx - Canvas上下文
     */
    self.renderEvacuationCountdown = function(ctx) {
        if (!self.evacuationCountdown.active) return;
        if (self.evacuationCountdown.timeRemaining <= 0) return;

        var config = CONFIG.Evacuation;
        var centerX = CONFIG.Screen.width / 2;
        var centerY = CONFIG.Screen.height / 2;
        var progress = 1 - (self.evacuationCountdown.timeRemaining / self.evacuationCountdown.totalTime);
        var secondsLeft = Math.ceil(self.evacuationCountdown.timeRemaining);

        // 半透明背景
        ctx.fillStyle = config.backgroundColor;
        ctx.beginPath();
        ctx.arc(centerX, centerY, config.ringRadius + 30, 0, Math.PI * 2);
        ctx.fill();

        // 进度环背景
        ctx.beginPath();
        ctx.arc(centerX, centerY, config.ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = config.ringWidth;
        ctx.stroke();

        // 进度环
        ctx.beginPath();
        ctx.arc(centerX, centerY, config.ringRadius, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.strokeStyle = config.ringColor;
        ctx.lineWidth = config.ringWidth;
        ctx.lineCap = 'round';
        ctx.stroke();

        // 倒计时数字
        ctx.fillStyle = config.textColor;
        ctx.font = 'bold 48px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(secondsLeft, centerX, centerY);

        // 提示文字
        ctx.font = '16px ' + CONFIG.UI.fontFamily;
        ctx.fillText('撤离中...', centerX, centerY + config.ringRadius + 20);
        ctx.textBaseline = 'alphabetic';
    };

    /**
     * 获取实体的闪白状态用于渲染
     * @param {string} entityId 
     * @returns {number} 闪白透明度 (0-1)
     */
    self.getHitFlashAlpha = function(entityId) {
        if (!hitFlashes[entityId]) return 0;
        return hitFlashes[entityId] / CONFIG.Effects.hitFlash.duration;
    };

    // ========================================
    // 清理
    // ========================================

    /**
     * 清除所有特效
     */
    self.clear = function() {
        muzzleFlashes = [];
        hitFlashes = {};
        particles = [];
        doorAnimations = {};
        bulletTrails = [];
        dustParticles = [];
        meleeEffects = [];
        shellCasings = [];
        bloodParticles = [];
        deathParticles = [];
        hitSparks = [];
        muzzleParticles = [];
        respawnBeams = [];
        impactFlashes = [];
        self.evacuationCountdown = {
            active: false,
            timeRemaining: 0,
            totalTime: 0
        };
    };

    console.log('[Effects] 视觉特效系统加载完成');
    return self;
})();

