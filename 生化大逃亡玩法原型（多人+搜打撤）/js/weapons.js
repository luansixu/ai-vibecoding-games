/**
 * ============================================
 * 生化大逃杀 - 武器系统
 * Bio-Escape Weapon System
 * ============================================
 * 处理射击、近战攻击
 */

var Weapons = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 子弹管理（视觉效果）
    // ========================================

    // 子弹特效列表
    self.bullets = [];

    // 伤害数字特效
    self.damageNumbers = [];

    // ========================================
    // 人类射击
    // ========================================

    /**
     * 处理人类射击逻辑
     * @param {Object} human - 人类实体
     * @param {number} dt - 帧时间
     */
    self.updateHumanShooting = function(human, dt) {
        var weapon = human.weapon;

        // 更新射击动画计时器
        if (human.shootingTimer > 0) {
            human.shootingTimer -= dt;
            if (human.shootingTimer <= 0) {
                human.isShooting = false;
            }
        }

        // 如果正在换弹，不能射击
        if (weapon.isReloading) {
            return;
        }

        // 如果正在修复掩体，不能射击
        if (human.isRepairing) {
            weapon.target = null;
            return;
        }

        // 如果弹夹空了，自动换弹
        if (weapon.currentAmmo <= 0) {
            weapon.isReloading = true;
            weapon.reloadProgress = 0;
            console.log('[Weapons]', human.id, '开始换弹');
            return;
        }

        // 检查是否可以射击（玩家停止移动时）
        var canShoot = false;
        if (human.isPlayerControlled) {
            // 玩家控制：停止移动时射击
            canShoot = !Input.hasInput();
        } else {
            // AI控制：由AI决定是否射击
            canShoot = human.isShooting;
        }

        if (!canShoot) {
            weapon.target = null;
            // 玩家移动时清除自动镜头偏移
            if (human.isPlayerControlled && Camera.isAutoCameraActive && Camera.isAutoCameraActive()) {
                Camera.clearAutoCameraOffset();
            }
            return;
        }

        // 索敌
        var target = Entities.findNearestEnemy(human, weapon.range);
        weapon.target = target;

        // 处理玩家控制时的自动镜头偏移（检查开关）
        if (human.isPlayerControlled && CONFIG.Camera.autoOffsetEnabled) {
            if (target) {
                // 有锁定敌人：固定最大偏移距离朝敌人方向
                var dx = target.x - human.x;
                var dy = target.y - human.y;
                var distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance > 0.1) {
                    var maxOffset = 3.5;  // 固定最大偏移3.5米
                    
                    // 计算偏移量（朝敌人方向，固定距离）
                    var autoOffsetX = (dx / distance) * maxOffset;
                    var autoOffsetY = (dy / distance) * maxOffset;
                    
                    Camera.setAutoCameraOffset(autoOffsetX, autoOffsetY);
                }
            } else {
                // 射程内无敌人：清除自动镜头偏移
                if (Camera.isAutoCameraActive && Camera.isAutoCameraActive()) {
                    Camera.clearAutoCameraOffset();
                }
            }
        } else if (human.isPlayerControlled && !CONFIG.Camera.autoOffsetEnabled) {
            // 自动控制关闭时，确保清除任何残留的自动偏移
            if (Camera.isAutoCameraActive && Camera.isAutoCameraActive()) {
                Camera.clearAutoCameraOffset();
            }
        }

        if (!target) {
            return;
        }

        // 更新朝向
        if (target.x > human.x) {
            human.facingDirection = 1;
        } else {
            human.facingDirection = -1;
        }

        // 检查射击冷却
        if (weapon.fireCooldown <= 0) {
            // 开火！
            self.fireAtTarget(human, target);
            
            // 设置射击状态（用于动画）
            human.isShooting = true;
            human.shootingTimer = 0.2;  // 射击动画持续时间
            
            // [H. 连射节奏感] 射击间隔加入微小随机变化
            var baseCooldown = weapon.fireRate;
            if (CONFIG.Effects.fireRateVariation && CONFIG.Effects.fireRateVariation.enabled) {
                var variance = CONFIG.Effects.fireRateVariation.variance;
                baseCooldown *= (1 + (Math.random() - 0.5) * 2 * variance);
            }
            weapon.fireCooldown = baseCooldown;
            weapon.currentAmmo--;
        }
    };

    /**
     * 向目标开火
     * @param {Object} shooter - 射击者
     * @param {Object} target - 目标
     */
    self.fireAtTarget = function(shooter, target) {
        // 判断是否为玩家射击
        var isPlayerShooting = shooter.isPlayerControlled;
        
        // ========== 统一计算枪口位置 ==========
        // 坐标系说明：
        // - 世界坐标：Y 向上为正，shooter.y 是脚底 Y
        // - 画布/动画坐标：Y 向下为正，muzzleOffset.y 是相对脚底的偏移（向上为负）
        var muzzleX, muzzleY;
        var ppm = CONFIG.Screen.pixelsPerMeter || 32;
        var dir = shooter.facingDirection || 1;  // 使用实体的朝向
        
        if (typeof StickFigure !== 'undefined' && shooter.animState) {
            // 确保 animState.direction 同步（可能还没更新）
            shooter.animState.direction = dir;
            
            // 火柴人模式：从动画系统获取枪口偏移
            var muzzleOffset = StickFigure.getGunMuzzleOffset(shooter.animState);
            
            // X 偏移：muzzleOffset.x 已经考虑了方向
            muzzleX = shooter.x + (muzzleOffset.x / ppm);
            
            // Y 偏移：画布坐标转世界坐标需要取反
            // muzzleOffset.y 是负值（枪口在脚底上方），取反后变正（向上偏移）
            muzzleY = shooter.y - (muzzleOffset.y / ppm);
        } else {
            // 方块模式
            muzzleX = shooter.x + dir * (shooter.width / 2 + 0.2);
            muzzleY = shooter.y + shooter.height * 0.6;
        }
        
        // ========== 统一计算目标位置 ==========
        var targetX = target.x;
        var targetY = target.y + target.height * 0.5;
        
        // 检查战争迷雾：玩家无法对未探索区域内的敌人造成伤害
        var canDealDamage = true;
        if (typeof FogOfWar !== 'undefined' && FogOfWar.isEnabled()) {
            if (shooter.faction === 'human' && !FogOfWar.isPositionExplored(target.x, target.y)) {
                canDealDamage = false;
                console.log('[Weapons] 目标在未探索区域，无法造成伤害');
            }
        }
        
        // 造成伤害（必中，除非被迷雾阻挡）
        if (canDealDamage) {
            Entities.dealDamage(target, shooter.weapon.damage, shooter);
        }

        // 创建子弹视觉特效（无论是否造成伤害都显示）
        self.createBulletEffect(muzzleX, muzzleY, targetX, targetY);

        // 创建伤害数字（仅在造成伤害时显示）
        if (canDealDamage) {
            self.createDamageNumber(target.x, target.y + target.height, shooter.weapon.damage);
        }

        // 创建枪口闪光和弹道线
        if (typeof Effects !== 'undefined') {
            // 传递是否为玩家射击（用于屏幕震动）
            Effects.createMuzzleFlash(muzzleX, muzzleY, shooter.facingDirection, isPlayerShooting);
            
            // 弹道线（使用统一的起点和终点）
            Effects.createBulletTrail(muzzleX, muzzleY, targetX, targetY);
            
            // 创建完整命中特效（传递是否为玩家射击，用于hitlag）
            Effects.createHitEffect(target, shooter, isPlayerShooting);
            
            // [F. 射手后座表现] 应用后座效果（仅玩家）
            if (isPlayerShooting) {
                Effects.applyShooterRecoil(shooter);
            }
        }

        console.log('[Weapons]', shooter.id, '射击', target.id, '造成', shooter.weapon.damage, '伤害');
    };

    /**
     * 创建子弹视觉特效（核心弹道线）
     * @param {number} startX - 起点X（枪口世界坐标）
     * @param {number} startY - 起点Y（枪口世界坐标）
     * @param {number} endX - 终点X（目标世界坐标）
     * @param {number} endY - 终点Y（目标世界坐标）
     */
    self.createBulletEffect = function(startX, startY, endX, endY) {
        self.bullets.push({
            startX: startX,
            startY: startY,
            endX: endX,
            endY: endY,
            progress: 0,
            duration: 0.15  // 子弹飞行时间
        });
    };

    // ========================================
    // 怪物近战
    // ========================================

    /**
     * 处理怪物近战攻击
     * @param {Object} monster - 怪物实体
     * @param {number} dt - 帧时间
     */
    self.updateMonsterMelee = function(monster, dt) {
        var melee = monster.melee;

        // 检查攻击冷却
        if (melee.attackCooldown > 0) {
            return;
        }

        // 查找攻击目标
        var target = null;
        var targetDoor = null;

        // 优先攻击人类
        var aliveHumans = Entities.getAliveHumans();
        for (var i = 0; i < aliveHumans.length; i++) {
            var human = aliveHumans[i];
            var dist = Utils.distance(monster.x, monster.y, human.x, human.y);
            if (dist <= melee.range) {
                target = human;
                break;
            }
        }

        // 如果没有人类在范围内，检查门（攻击任何未被摧毁的门）
        if (!target) {
            for (var j = 0; j < Objects.doors.length; j++) {
                var door = Objects.doors[j];
                // 只要门没被摧毁就攻击（无论开关状态）
                if (door.state !== CONFIG.DoorState.BROKEN) {
                    // 【修复】门是垂直物体，使用水平距离+Y轴门高度范围内判断
                    // 检查怪物是否在门的高度范围内（门底部到门顶部）
                    var doorBottom = door.y;
                    var doorTop = door.y + door.height;
                    var monsterTop = monster.y + (monster.height || 1.5);
                    
                    // Y轴：怪物必须在门的高度范围内（有重叠）
                    var yOverlap = monster.y < doorTop && monsterTop > doorBottom;
                    
                    // X轴：使用水平距离
                    var xDist = Math.abs(monster.x - door.x);
                    
                    if (yOverlap && xDist <= melee.range + 0.5) {
                        targetDoor = door;
                        break;
                    }
                }
            }
        }

        // 如果没有人类和门在范围内，检查掩体
        var targetCover = null;
        if (!target && !targetDoor) {
            for (var k = 0; k < Objects.covers.length; k++) {
                var cover = Objects.covers[k];
                if (!cover.isDebris) {  // 只攻击完好的掩体
                    // 【修复】掩体也使用水平距离+Y轴范围判断
                    var coverBottom = cover.y;
                    var coverTop = cover.y + cover.height;
                    var monsterTopCover = monster.y + (monster.height || 1.5);
                    
                    // Y轴：怪物必须在掩体的高度范围内（有重叠）
                    var yOverlapCover = monster.y < coverTop && monsterTopCover > coverBottom;
                    
                    // X轴：使用水平距离
                    var xDistCover = Math.abs(monster.x - cover.x);
                    
                    if (yOverlapCover && xDistCover <= melee.range + 0.5) {
                        targetCover = cover;
                        break;
                    }
                }
            }
        }

        // 执行攻击
        if (target) {
            self.meleeAttack(monster, target);
            melee.attackCooldown = melee.attackRate;
            
            // 设置攻击动画标志
            monster.isAttacking = true;
            monster.attackAnimTimer = 0.30;  // 攻击动画时长
            
            // 僵尸玩家攻击后摇（无法行动）
            if (monster.type === 'monsterPlayer' && melee.recoveryTime) {
                monster.isInRecovery = true;
                monster.recoveryTimer = melee.recoveryTime;
            }
        } else if (targetDoor) {
            self.attackDoor(monster, targetDoor);
            melee.attackCooldown = melee.attackRate;
            
            // 设置攻击动画标志
            monster.isAttacking = true;
            monster.attackAnimTimer = 0.30;
            
            // 僵尸玩家攻击后摇（无法行动）
            if (monster.type === 'monsterPlayer' && melee.recoveryTime) {
                monster.isInRecovery = true;
                monster.recoveryTimer = melee.recoveryTime;
            }
        } else if (targetCover) {
            self.attackCover(monster, targetCover);
            melee.attackCooldown = melee.attackRate;
            
            // 设置攻击动画标志
            monster.isAttacking = true;
            monster.attackAnimTimer = 0.30;
            
            // 僵尸玩家攻击后摇（无法行动）
            if (monster.type === 'monsterPlayer' && melee.recoveryTime) {
                monster.isInRecovery = true;
                monster.recoveryTimer = melee.recoveryTime;
            }
        }
    };

    /**
     * 近战攻击目标
     */
    self.meleeAttack = function(attacker, target) {
        var isMonsterPlayer = attacker.type === 'monsterPlayer';
        var isMinion = attacker.type === 'minion';
        var isMonster = isMonsterPlayer || isMinion;
        var isTargetPlayer = target.isPlayerControlled;
        
        Entities.dealDamage(target, attacker.melee.damage, attacker);
        
        // [G. 伤害数字强调] 怪物伤害使用不同颜色/大小
        self.createDamageNumber(target.x, target.y + target.height, attacker.melee.damage, isMonster ? 'monster' : 'normal');
        
        // 近战攻击视觉效果
        if (typeof Effects !== 'undefined') {
            var direction = target.x > attacker.x ? 1 : -1;
            
            // 传递攻击者类型以区分效果
            Effects.createMeleeEffect(attacker.x, attacker.y, direction, isMonster, attacker.type);
            Effects.createHitFlash(target.id);
            
            // [C. 命中冲击波]
            Effects.createMeleeImpactWave(target.x, target.y + target.height * 0.5, attacker.type);
            
            // [F. 命中血液飞溅] 增强血液效果
            var bloodX = target.x;
            var bloodY = target.y + target.height * 0.5;
            var bloodDir = target.x > attacker.x ? 1 : -1;
            Effects.createBloodParticles(bloodX, bloodY, bloodDir, target.faction === 'monster');
            
            // [I. 肉击命中声]
            if (typeof Audio !== 'undefined' && Audio.play) {
                Audio.play('meleeImpact');
            }
            
            // [D. 被攻击屏幕震动] 只有玩家被攻击时才震动
            if (isTargetPlayer && CONFIG.Effects.monsterMelee && CONFIG.Effects.monsterMelee.hitShake) {
                var shakeConfig = CONFIG.Effects.monsterMelee.hitShake;
                var intensity = isMonsterPlayer ? shakeConfig.playerIntensity : shakeConfig.minionIntensity;
                Camera.shake(intensity, shakeConfig.duration);
            }
            
            // 应用击退效果
            var knockbackDir = target.x > attacker.x ? 1 : -1;
            Effects.applyKnockback(target, knockbackDir, attacker);
        }
        
        console.log('[Weapons]', attacker.id, '近战攻击', target.id);
    };

    /**
     * 攻击门
     */
    self.attackDoor = function(attacker, door) {
        var damage = attacker.melee.damage;
        var isMonsterPlayer = attacker.type === 'monsterPlayer';
        
        // 杂兵对门有特殊伤害
        if (attacker.type === 'minion' && attacker.melee.doorDamage) {
            damage = attacker.melee.doorDamage;
        }
        Objects.damageDoor(door, damage);
        
        // 门攻击视觉效果
        if (typeof Effects !== 'undefined') {
            var direction = door.x > attacker.x ? 1 : -1;
            Effects.createMeleeEffect(attacker.x, attacker.y, direction, true, isMonsterPlayer ? 'monsterPlayer' : 'minion');
            
            // 【新增】击中火花效果
            Effects.createMeleeImpactWave(door.x, door.y + door.height * 0.5, isMonsterPlayer ? 'monsterPlayer' : 'minion');
        }
        
        // 【新增】门框震动效果（怪物玩家攻击更剧烈）
        if (isMonsterPlayer) {
            // 怪物玩家攻击 - 强烈震动
            door.shakeTimer = 0.4;
            door.shakeIntensity = 6;  // 较大的震动幅度
            
            // 轻微屏幕震动，体现怪物玩家的力量感
            if (typeof Camera !== 'undefined' && Camera.shake) {
                Camera.shake(0.03, 0.15);
            }
        } else {
            // 杂兵攻击 - 轻微震动
            door.shakeTimer = 0.25;
            door.shakeIntensity = 3;
        }
        
        // 【新增】受击音效
        if (typeof Audio !== 'undefined' && Audio.play) {
            Audio.play('impactDoor');
        }
        
        // 【新增】伤害数字
        self.createDamageNumber(door.x, door.y + door.height, damage, 'door');
        
        console.log('[Weapons]', attacker.id, '攻击门', door.id, '伤害:', damage);
    };

    /**
     * 攻击掩体
     */
    self.attackCover = function(attacker, cover) {
        var damage = attacker.melee.damage;
        
        // 对掩体造成伤害
        Objects.damageCover(cover, damage);
        
        // 掩体攻击视觉效果
        if (typeof Effects !== 'undefined') {
            var direction = cover.x > attacker.x ? 1 : -1;
            Effects.createMeleeEffect(attacker.x, attacker.y, direction, true);
        }
        
        // 伤害数字
        self.createDamageNumber(cover.x, cover.y + cover.height, damage, 'cover');
        
        console.log('[Weapons]', attacker.id, '攻击掩体', cover.id, '剩余HP:', cover.hp);
    };

    // ========================================
    // 杂兵攻击
    // ========================================

    /**
     * 处理杂兵攻击
     * @param {Object} minion - 杂兵实体
     * @param {number} dt - 帧时间
     */
    self.updateMinionAttack = function(minion, dt) {
        var melee = minion.melee;

        // 检查攻击冷却
        if (melee.attackCooldown > 0) {
            return;
        }

        // 根据AI状态攻击
        if (minion.aiState === 'attack') {
            // 攻击人类
            var target = Entities.findNearestHuman(minion.x, minion.y, melee.range);
            if (target) {
                var isTargetPlayer = target.isPlayerControlled;
                
                Entities.dealDamage(target, melee.damage, minion);
                self.createDamageNumber(target.x, target.y + target.height, melee.damage, 'monster');
                melee.attackCooldown = melee.attackRate;
                
                // 设置攻击动画标志
                minion.isAttacking = true;
                minion.attackAnimTimer = 0.30;
                
                // 近战视觉效果（增强版）
                if (typeof Effects !== 'undefined') {
                    var direction = target.x > minion.x ? 1 : -1;
                    
                    // 传递杂兵类型
                    Effects.createMeleeEffect(minion.x, minion.y, direction, true, 'minion');
                    Effects.createHitFlash(target.id);
                    
                    // 命中冲击波
                    Effects.createMeleeImpactWave(target.x, target.y + target.height * 0.5, 'minion');
                    
                    // 血液飞溅
                    Effects.createBloodParticles(target.x, target.y + target.height * 0.5, direction, false);
                    
                    // 肉击命中声
                    if (typeof Audio !== 'undefined' && Audio.play) {
                        Audio.play('meleeImpact');
                    }
                    
                    // 被攻击屏幕震动（玩家被攻击时）
                    if (isTargetPlayer && CONFIG.Effects.monsterMelee && CONFIG.Effects.monsterMelee.hitShake) {
                        var shakeConfig = CONFIG.Effects.monsterMelee.hitShake;
                        Camera.shake(shakeConfig.minionIntensity, shakeConfig.duration);
                    }
                    
                    // 杂兵攻击不击退人类
                    Effects.applyKnockback(target, direction, minion);
                }
            }
        } else if (minion.aiState === 'attackDoor') {
            // 攻击门（只要门没被摧毁就继续攻击）
            if (melee.attackingDoor && melee.attackingDoor.state !== CONFIG.DoorState.BROKEN) {
                Objects.damageDoor(melee.attackingDoor, melee.doorDamage);
                melee.attackCooldown = melee.attackRate;
                
                // 设置攻击动画标志
                minion.isAttacking = true;
                minion.attackAnimTimer = 0.30;
                
                // 门攻击视觉效果
                if (typeof Effects !== 'undefined') {
                    var doorDir = melee.attackingDoor.x > minion.x ? 1 : -1;
                    Effects.createMeleeEffect(minion.x, minion.y, doorDir, true);
                }
            }
        } else {
            // 如果不在攻击状态，检查是否有掩体阻挡
            var blockingCover = Objects.checkCoverCollision(minion, minion.x + minion.facingDirection * 0.5);
            if (blockingCover) {
                // 攻击阻挡的掩体
                self.attackCover(minion, blockingCover);
                melee.attackCooldown = melee.attackRate;
                
                // 设置攻击动画标志
                minion.isAttacking = true;
                minion.attackAnimTimer = 0.30;
            }
        }
    };

    // ========================================
    // 视觉特效
    // ========================================

    /**
     * 创建伤害数字特效 [G. 伤害数字强调]
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} damage - 伤害值
     * @param {string} style - 样式: 'normal' | 'monster'
     */
    self.createDamageNumber = function(x, y, damage, style) {
        // 根据样式设置不同的效果参数
        var duration, velocityY, scale;
        switch (style) {
            case 'monster':
                duration = 1.2;
                velocityY = 3.0;
                scale = 2.0;
                break;
            case 'door':
                duration = 0.8;    // 门伤害数字显示较短
                velocityY = 2.0;   // 上飘较慢
                scale = 1.8;       // 稍大一点
                break;
            case 'cover':
                duration = 0.8;
                velocityY = 2.0;
                scale = 1.5;
                break;
            default:
                duration = 1.0;
                velocityY = 2.5;
                scale = 1.5;
        }
        
        self.damageNumbers.push({
            x: x,
            y: y,
            damage: damage,
            timer: 0,
            duration: duration,
            velocityY: velocityY,
            style: style || 'normal',
            scale: scale
        });
    };

    /**
     * 更新视觉特效
     * @param {number} dt - 帧时间
     */
    self.updateEffects = function(dt) {
        // 更新子弹特效
        for (var i = self.bullets.length - 1; i >= 0; i--) {
            var bullet = self.bullets[i];
            bullet.progress += dt / bullet.duration;
            if (bullet.progress >= 1) {
                self.bullets.splice(i, 1);
            }
        }

        // 更新伤害数字
        for (var j = self.damageNumbers.length - 1; j >= 0; j--) {
            var dmgNum = self.damageNumbers[j];
            dmgNum.timer += dt;
            dmgNum.y += dmgNum.velocityY * dt;
            if (dmgNum.timer >= dmgNum.duration) {
                self.damageNumbers.splice(j, 1);
            }
        }
    };

    // ========================================
    // 渲染
    // ========================================

    /**
     * 渲染所有武器特效
     * @param {CanvasRenderingContext2D} ctx - Canvas上下文
     */
    self.render = function(ctx) {
        // 渲染子弹轨迹
        self.bullets.forEach(function(bullet) {
            var startScreen = Camera.worldToScreen(bullet.startX, bullet.startY);
            var endScreen = Camera.worldToScreen(bullet.endX, bullet.endY);
            
            var currentX = startScreen.x + (endScreen.x - startScreen.x) * bullet.progress;
            var currentY = startScreen.y + (endScreen.y - startScreen.y) * bullet.progress;

            ctx.beginPath();
            ctx.moveTo(startScreen.x, startScreen.y);
            ctx.lineTo(currentX, currentY);
            ctx.strokeStyle = '#ffeb3b';
            ctx.lineWidth = 2;
            ctx.stroke();

            // 子弹头
            ctx.beginPath();
            ctx.arc(currentX, currentY, 3, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
        });

        // 渲染伤害数字 [G. 伤害数字强调] - 更大更显眼
        self.damageNumbers.forEach(function(dmgNum) {
            var screen = Camera.worldToScreen(dmgNum.x, dmgNum.y);
            var alpha = 1 - (dmgNum.timer / dmgNum.duration) * 0.7;  // 淡出更慢
            var scale = dmgNum.scale || 1.0;
            var fontSize = Math.floor(24 * scale);  // 基础字体增大到24px
            
            // 赛博风格颜色（根据样式区分）
            var color, glowColor;
            switch (dmgNum.style) {
                case 'monster':
                color = 'rgba(255, 50, 100, ' + alpha + ')';   // 霓虹品红
                glowColor = '#ff0066';
                    break;
                case 'door':
                    color = 'rgba(255, 150, 50, ' + alpha + ')';   // 橙黄色（金属感）
                    glowColor = '#ff8800';
                    break;
                case 'cover':
                    color = 'rgba(150, 200, 255, ' + alpha + ')';  // 淡蓝色
                    glowColor = '#66aaff';
                    break;
                default:
                color = 'rgba(255, 200, 0, ' + alpha + ')';    // 霓虹金黄
                glowColor = '#ffaa00';
            }
            
            ctx.save();
            ctx.font = 'bold ' + fontSize + 'px Arial';
            ctx.textAlign = 'center';
            
            // 发光效果
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 15;
            
            // 黑色描边（所有伤害数字都有）
            ctx.strokeStyle = 'rgba(0, 0, 0, ' + alpha + ')';
            ctx.lineWidth = 4;
            ctx.strokeText('-' + dmgNum.damage, screen.x, screen.y);
            
            // 填充颜色
            ctx.fillStyle = color;
            ctx.fillText('-' + dmgNum.damage, screen.x, screen.y);
            
            ctx.restore();
        });
    };

    /**
     * 清除所有特效
     */
    self.clear = function() {
        self.bullets = [];
        self.damageNumbers = [];
    };

    console.log('[Weapons] 武器模块加载完成');
    return self;
})();

