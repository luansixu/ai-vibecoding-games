/**
 * ============================================
 * 生化大逃杀 - 游戏主循环
 * Bio-Escape Game Core
 * ============================================
 * 管理游戏状态、主循环、初始化
 */

var Game = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 游戏状态
    // ========================================

    self.state = CONFIG.GameState.MENU;
    self.timeRemaining = CONFIG.Game.matchDuration;
    self.minionSpawnTimer = 0;
    self.isPaused = false;  // 游戏暂停状态
    self.showGrid = false;  // 坐标网格显示状态（默认隐藏）
    
    // 撤离事件状态 (Level 2)
    self.evacuationEvent = {
        active: false,           // 撤离事件是否激活
        spawnTimer: 0,           // 刷怪计时器
        spawnInterval: 1.0,      // 刷怪间隔（秒）- 每秒1个
        spawnPointId: 'sp_6f_2r_l',  // 刷怪点ID: 6F 2R 左侧
        spawnPoint: null,        // 刷怪点坐标
        shown10sWarning: false   // 是否已显示10秒警告
    };

    // Canvas 相关
    var canvas = null;
    var ctx = null;

    // 帧时间
    var lastTime = 0;
    var deltaTime = 0;

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化游戏
     * @param {HTMLCanvasElement} canvasElement 
     */
    self.init = function(canvasElement) {
        canvas = canvasElement;
        ctx = canvas.getContext('2d');

        // 设置Canvas尺寸
        canvas.width = CONFIG.Screen.width;
        canvas.height = CONFIG.Screen.height;

        // 初始化各模块
        Camera.init(CONFIG.Map);
        Physics.init(CONFIG.Map);
        
        // 初始化霓虹赛博效果
        if (typeof CyberEffects !== 'undefined') {
            CyberEffects.init();
        }
        
        // 初始化数值编辑器
        if (typeof ConfigEditor !== 'undefined') {
            ConfigEditor.init();
        }

        // 绑定点击事件
        canvas.addEventListener('click', handleClick);
        canvas.addEventListener('touchstart', handleTouch, { passive: false });
        
        // 绑定鼠标移动事件（用于调试坐标显示和编辑器交互）
        canvas.addEventListener('mousemove', handleMouseMove);
        
        // 绑定鼠标按下/释放事件（编辑器滑动条拖拽）
        canvas.addEventListener('mousedown', handleMouseDown);
        canvas.addEventListener('mouseup', handleMouseUp);
        
        // 绑定滚轮事件（编辑器滚动）
        canvas.addEventListener('wheel', handleWheel, { passive: false });

        console.log('[Game] 游戏初始化完成');

        // 开始游戏循环
        requestAnimationFrame(gameLoop);
    };

    // ========================================
    // 游戏循环
    // ========================================

    function gameLoop(timestamp) {
        // 计算帧时间
        if (lastTime === 0) lastTime = timestamp;
        deltaTime = (timestamp - lastTime) / 1000;
        lastTime = timestamp;

        // 限制最大帧时间（防止切换标签页后的大跳跃）
        deltaTime = Math.min(deltaTime, 0.1);

        // 更新
        update(deltaTime);

        // 渲染
        render();

        // 继续循环
        requestAnimationFrame(gameLoop);
    }

    // ========================================
    // 更新逻辑
    // ========================================

    function update(dt) {
        switch (self.state) {
            case CONFIG.GameState.MENU:
                // 菜单状态，无需更新
                break;

            case CONFIG.GameState.LEVEL_SELECT:
                // 关卡选择，无需更新
                break;

            case CONFIG.GameState.FACTION_SELECT:
                // 阵营选择，无需更新
                break;

            case CONFIG.GameState.PLAYING:
                updatePlaying(dt);
                break;

            case CONFIG.GameState.VICTORY:
            case CONFIG.GameState.DEFEAT:
                // 结果状态，无需更新
                break;
        }

        // 更新Toast
        UI.updateToast(dt);
    }

    /**
     * 游戏进行中的更新
     */
    function updatePlaying(dt) {
        // 游戏暂停时跳过所有更新
        if (self.isPaused) {
            return;
        }
        
        // 检查hitlag（命中停顿）- 只暂停游戏逻辑，特效继续更新
        var inHitlag = typeof Effects !== 'undefined' && Effects.isInHitlag && Effects.isInHitlag();
        
        // 更新倒计时（hitlag时也更新）
        self.timeRemaining -= dt;
        if (self.timeRemaining <= 0) {
            self.timeRemaining = 0;
            // 时间耗尽，怪物方胜利
            endGame(false, '时间耗尽，未能成功撤离');
            return;
        }
        
        // hitlag期间暂停游戏逻辑
        if (inHitlag) {
            // 只更新特效
            if (typeof Effects !== 'undefined') {
                Effects.update(dt);
            }
            return;
        }

        // 更新玩家控制
        updatePlayerControl(dt);

        // 更新AI
        AI.update(dt);

        // 更新所有实体的移动
        updateEntityMovement(dt);

        // 更新实体
        Entities.update(dt);

        // 更新物体
        Objects.update(dt);
        
        // 更新梯子抖动计时器
        updateLadderShake(dt);
        
        // 更新回合刷怪系统
        if (typeof WaveSpawn !== 'undefined' && WaveSpawn.enabled) {
            WaveSpawn.update(dt);
        }

        // 更新武器系统
        updateCombat(dt);
        Weapons.updateEffects(dt);

        // 更新视觉特效
        if (typeof Effects !== 'undefined') {
            Effects.update(dt);
        }
        
        // 更新霓虹赛博效果
        if (typeof CyberEffects !== 'undefined') {
            CyberEffects.update(dt);
        }
        
        // 更新掉落物和宝箱系统
        if (typeof Loot !== 'undefined') {
            Loot.update(dt);
        }
        
        // Level 2: 检查撤离区激活条件
        if (CONFIG.Levels.currentLevel === 2) {
            checkEvacuationActivation();
        }
        
        // 更新掩体动画
        updateCovers(dt);
        
        // 更新战争迷雾探索状态
        if (typeof FogOfWar !== 'undefined') {
            FogOfWar.update(dt);
        }

        // 检查相机目标是否存活，死亡则转移
        updateCameraTarget();

        // 更新摄像机
        Camera.update(dt);
        Camera.updateShake(dt);

        // 生成杂兵
        updateMinionSpawn(dt);

        // 检查胜利条件（包括撤离倒计时）
        checkVictoryCondition(dt);
    }

    /**
     * 更新掩体系统
     */
    function updateCovers(dt) {
        // 更新掩体动画计时器
        Objects.covers.forEach(function(cover) {
            cover.animTimer += dt;
            cover.isBeingRepaired = false;  // 重置修复状态
        });
        
        // 重置所有人类的修复状态
        Entities.humans.forEach(function(human) {
            human.isRepairing = false;
        });
        
        // 检查玩家是否可以修复掩体
        var player = Entities.playerEntity;
        if (player && player.state === CONFIG.EntityState.ALIVE) {
            // 检查玩家是否静止（可以修复）
            var isStationary = Math.abs(player.velocityX) < 0.1 && Math.abs(player.velocityY) < 0.1;
            
            if (isStationary && !player.isShooting) {
                var repairableCover = Objects.getRepairableCover(player);
                if (repairableCover) {
                    // 执行修复
                    Objects.repairCover(repairableCover, dt);
                    repairableCover.isBeingRepaired = true;
                    repairableCover.repairer = player;
                    player.isRepairing = true;  // 标记玩家正在修复
                }
            }
        }
        
        // AI 队友也可以修复掩体（如果他们静止在掩体附近）
        Entities.humans.forEach(function(human) {
            if (!human.isAI || human.state !== CONFIG.EntityState.ALIVE) return;
            
            var isStationary = Math.abs(human.velocityX) < 0.1;
            if (isStationary && !human.isShooting) {
                var repairableCover = Objects.getRepairableCover(human);
                if (repairableCover && !repairableCover.isBeingRepaired) {
                    // AI 修复掩体
                    Objects.repairCover(repairableCover, dt);
                    repairableCover.isBeingRepaired = true;
                    repairableCover.repairer = human;
                }
            }
        });
    }

    // 标记是否已经触发了死亡过渡（防止重复触发）
    var deathTransitionTriggered = false;
    
    /**
     * 检查并更新相机跟随目标
     * 当当前目标死亡时，先停留展示死亡动画，再平滑过渡到新目标
     */
    function updateCameraTarget() {
        var currentTarget = Camera.getFollowTarget();
        
        // 如果当前目标存活，不需要转移
        if (currentTarget && currentTarget.state === CONFIG.EntityState.ALIVE) {
            deathTransitionTriggered = false;  // 重置标记
            return;
        }
        
        // 防止重复触发死亡过渡
        if (deathTransitionTriggered) {
            return;
        }
        
        // 当前目标死亡或不存在，寻找新的存活人类
        var aliveHumans = Entities.getAliveHumans();
        
        if (aliveHumans.length > 0) {
            // 随机选择一个存活的人类作为新目标
            var randomIndex = Math.floor(Math.random() * aliveHumans.length);
            var newTarget = aliveHumans[randomIndex];
            
            // 使用死亡停留 + 平滑过渡
            Camera.startDeathLinger(newTarget);
            deathTransitionTriggered = true;
            console.log('[Game] 相机将在停留后转移到:', newTarget.id, newTarget.isAI ? '(AI)' : '(玩家)');
        } else {
            // 没有存活的人类，触发拉远展示全局
            Camera.startDeathLinger(null);
            deathTransitionTriggered = true;
            console.log('[Game] 所有人类死亡，相机将拉远展示全局');
        }
    }

    /**
     * 更新玩家控制
     */
    function updatePlayerControl(dt) {
        var player = Entities.playerEntity;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) return;

        var inputX = Input.getHorizontal();
        var inputY = Input.getVertical();

        // 更新梯子离开冷却时间
        if (player.ladderExitCooldown && player.ladderExitCooldown > 0) {
            player.ladderExitCooldown -= dt;
        }

        // ========================================
        // 梯子系统处理（优先级最高）
        // ========================================
        
        // 如果在梯子上
        if (LadderSystem.isOnLadder(player)) {
            // 在梯子上时，忽略水平输入
            player.velocityX = 0;
            
            // 尝试从顶部离开
            if (LadderSystem.tryExitAtTop(player, inputY)) {
                // 成功离开梯子
                return;
            }
            
            // 更新攀爬
            LadderSystem.updateClimbing(player, inputY, dt);
            return;  // 在梯子上时，跳过其他控制逻辑
        }
        
        // 检测是否可以进入梯子
        var nearLadder = Physics.getLadderAt(player.x, player.y);
        player.canClimb = nearLadder !== null;
        
        // 尝试进入梯子
        if (nearLadder && inputY !== 0) {
            if (LadderSystem.tryEnterLadder(player, inputY)) {
                // 成功进入梯子，本帧不处理其他控制
                return;
            }
        }

        // ========================================
        // 正常移动控制（不在梯子上时）
        // ========================================
        
        // 水平移动
        player.velocityX = inputX * player.speed;

        // 更新朝向
        if (inputX !== 0) {
            player.facingDirection = inputX > 0 ? 1 : -1;
        }

        // 下落穿透（在单向平台或活板门上向下按）
        if (Input.isPressingDown() && !player.isDropping) {
            // 检测脚下的活板门
            var trapdoor = Objects.getTrapdoorBelow(player);
            if (trapdoor) {
                // 打开活板门
                Objects.openTrapdoor(trapdoor);
            }
            
            // 设置下落穿透状态
            player.isDropping = true;
            player.dropTimer = 0.3;
        }

        // ========================================
        // 新的解锁区域系统（仅人类玩家）
        // ========================================
        if (player.type === 'human') {
            var unlockZoneDoor = Objects.getUnlockZoneDoor(player);
            
            if (player.isUnlocking && player.unlockingDoor) {
                // 玩家正在解锁状态
                var currentDoor = player.unlockingDoor;
                
                // 检查玩家是否想要离开（按移动键）
                var wantsToLeave = Math.abs(inputX) > 0.5;
                
                if (wantsToLeave) {
                    // 玩家主动退出解锁
                    Objects.exitUnlockZone(player, currentDoor);
                    console.log('[Game] 玩家主动退出解锁');
                } else {
                    // 继续解锁：锁定位置，只能射击
                    player.velocityX = 0;
                    // 解锁进度在 Objects.update 中更新
                }
            } else if (unlockZoneDoor) {
                // 玩家进入了解锁区域，自动开始解锁
                Objects.enterUnlockZone(player, unlockZoneDoor);
                player.velocityX = 0;  // 立即锁定位置
                console.log('[Game] 玩家进入解锁区域');
            }

            // 已解锁的门：靠近自动打开
            var nearbyDoor = Objects.getNearbyDoor(player);
            if (nearbyDoor && !nearbyDoor.isLocked) {
                Objects.openDoor(nearbyDoor);
            }
        }
        // 怪物玩家的攻击由 Weapons.updateMonsterMelee 自动处理
    }

    /**
     * 更新梯子抖动效果
     */
    function updateLadderShake(dt) {
        if (typeof Physics === 'undefined' || !Physics.getLadderZones) return;
        
        Physics.getLadderZones().forEach(function(ladder) {
            if (ladder.shakeTimer && ladder.shakeTimer > 0) {
                ladder.shakeTimer -= dt;
                if (ladder.shakeTimer <= 0) {
                    ladder.shakeTimer = 0;
                    ladder.shakeIntensity = 0;
                }
            }
        });
    }

    /**
     * 更新所有实体的移动
     */
    function updateEntityMovement(dt) {
        // 更新人类
        Entities.humans.forEach(function(human) {
            if (human.state === CONFIG.EntityState.ALIVE) {
                moveEntity(human, dt);
            }
        });

        // 更新怪物玩家
        Entities.monsterPlayers.forEach(function(monster) {
            if (monster.state === CONFIG.EntityState.ALIVE) {
                moveEntity(monster, dt);
            }
        });

        // 更新杂兵
        Entities.minions.forEach(function(minion) {
            if (minion.state === CONFIG.EntityState.ALIVE) {
                moveEntity(minion, dt);
            }
        });
    }

    /**
     * 移动单个实体
     */
    function moveEntity(entity, dt) {
        // 如果在梯子上，由梯子系统控制，跳过常规物理处理
        if (LadderSystem.isOnLadder(entity)) {
            // 梯子系统已经处理了位置，这里只处理x轴（应该是0）
            entity.velocityY = 0;
            entity.onGround = false;
            return;
        }
        
        // 应用重力
        entity.velocityY = Physics.applyGravity(entity, dt);

        // 掩体速度修改器（玩家在掩体内速度降低）
        var speedMultiplier = Objects.getCoverSpeedMultiplier(entity);
        var adjustedVelocityX = entity.velocityX * speedMultiplier;

        // 计算新位置
        var newX = entity.x + adjustedVelocityX * dt;
        var newY = entity.y + entity.velocityY * dt;

        // 碰撞检测
        var collision = Physics.resolveCollision(entity, newX, newY, entity.isDropping);

        // 门碰撞检测
        // 怪物：被所有非破损门阻挡
        // 人类：被锁着的门阻挡
        var doorCollision = Objects.checkDoorCollision(entity, collision.x, collision.y);
        if (doorCollision) {
            var shouldBlock = false;
            if (entity.faction === 'monster') {
                shouldBlock = true;
            } else if (doorCollision.isLocked) {
                shouldBlock = true;
            }
            
            if (shouldBlock) {
                // 计算应该推到门的哪一侧
                var doorLeft = doorCollision.x - doorCollision.width / 2;
                var doorRight = doorCollision.x + doorCollision.width / 2;
                var entityHalfWidth = entity.width / 2;
                
                // 根据实体原始位置决定推到哪一侧
                if (entity.x < doorCollision.x) {
                    // 实体在门左边，推到门左侧外
                    collision.x = doorLeft - entityHalfWidth - 0.01;
                } else {
                    // 实体在门右边，推到门右侧外
                    collision.x = doorRight + entityHalfWidth + 0.01;
                }
            }
        }

        // 掩体碰撞检测（僵尸被掩体阻挡）
        var coverCollision = Objects.checkCoverCollision(entity, collision.x);
        if (coverCollision) {
            // 计算应该推到掩体的哪一侧
            var coverLeft = coverCollision.x - coverCollision.width / 2;
            var coverRight = coverCollision.x + coverCollision.width / 2;
            var entityHalfWidth = entity.width / 2;
            
            // 根据实体原始位置决定推到哪一侧
            if (entity.x < coverCollision.x) {
                // 实体在掩体左边，推到掩体左侧外
                collision.x = coverLeft - entityHalfWidth - 0.01;
            } else {
                // 实体在掩体右边，推到掩体右侧外
                collision.x = coverRight + entityHalfWidth + 0.01;
            }
        }

        // 更新位置
        entity.x = collision.x;
        entity.y = collision.y;

        // 着地时重置垂直速度
        if (collision.onGround && entity.velocityY < 0) {
            entity.velocityY = 0;
        }

        // 更新状态
        entity.onGround = collision.onGround;

        // 脚步尘土效果（在地面快速移动时）
        if (collision.onGround && Math.abs(entity.velocityX) > 1) {
            if (!entity.dustTimer) entity.dustTimer = 0;
            entity.dustTimer += dt;
            if (entity.dustTimer > 0.15) {
                entity.dustTimer = 0;
                if (typeof Effects !== 'undefined') {
                    Effects.createFootDust(entity.x, entity.y, entity.facingDirection);
                    // 播放地板脚步声
                    Effects.playFootstepSound(entity.id, false);
                }
            }
        }
        
        // 梯子上移动时的脚步声
        if (entity.isClimbing && Math.abs(entity.velocityY) > 0.5) {
            if (typeof Effects !== 'undefined') {
                Effects.playFootstepSound(entity.id, true);
            }
        }
    }

    /**
     * 更新战斗系统
     */
    function updateCombat(dt) {
        // 人类射击
        Entities.humans.forEach(function(human) {
            if (human.state === CONFIG.EntityState.ALIVE) {
                Weapons.updateHumanShooting(human, dt);
                
                // [F. 射手后座表现] 更新后座效果
                if (typeof Effects !== 'undefined' && Effects.updateShooterRecoil) {
                    Effects.updateShooterRecoil(human, dt);
                }
            }
        });

        // 怪物近战
        Entities.monsterPlayers.forEach(function(monster) {
            if (monster.state === CONFIG.EntityState.ALIVE) {
                Weapons.updateMonsterMelee(monster, dt);
            }
        });

        // 杂兵攻击
        Entities.minions.forEach(function(minion) {
            if (minion.state === CONFIG.EntityState.ALIVE) {
                Weapons.updateMinionAttack(minion, dt);
            }
        });
    }

    /**
     * 处理杂兵复活（固定数量，死亡后在上一层复活）
     * 仅用于 Level 1，Level 2 使用回合刷怪系统
     */
    function updateMinionSpawn(dt) {
        // Level 2 使用回合系统，不使用复活逻辑
        if (CONFIG.Levels.currentLevel === 2) {
            return;
        }
        
        var mapConfig = getCurrentMapConfig();
        var floorHeight = mapConfig.dimensions.floorHeight;
        var floorOffset = CONFIG.Game.respawnFloorOffset || 1;
        var maxFloor = 8;
        
        // 检查每只杂兵的状态
        Entities.minions.forEach(function(minion) {
            // 复活状态处理
            if (minion.state === CONFIG.EntityState.RESPAWNING || minion.state === CONFIG.EntityState.DEAD) {
                // 初始化复活计时器
                if (minion.respawnTimer === undefined || minion.respawnTimer <= 0) {
                    minion.respawnTimer = CONFIG.Game.minionRespawnTime;
                }
                
                minion.respawnTimer -= dt;
                
                // 复活时间到
                if (minion.respawnTimer <= 0) {
                    // 计算复活位置（死亡楼层下一层的最左侧）
                    var deathFloor = minion.deathFloor !== undefined ? minion.deathFloor : 0;
                    var respawnFloor = Math.max(deathFloor - floorOffset, 0);  // 向下复活，但不低于1楼
                    
                    // 复活位置
                    minion.x = 2;  // 左侧墙壁后的位置
                    minion.y = respawnFloor * floorHeight + 0.5;  // 地板上方
                    
                    // 重置状态
                    minion.hp = CONFIG.MonsterMinion.hp;
                    minion.state = CONFIG.EntityState.ALIVE;
                    minion.respawnTimer = 0;
                    minion.aiState = 'move';
                    minion.velocityX = 0;
                    minion.velocityY = 0;
                    minion.isClimbing = false;
                    minion.climbingLadder = null;
                    
                    // 设置无敌保护
                    minion.invincibleTimer = CONFIG.Game.respawnInvincibleTime;
                    minion.respawnFlash = 1.0;  // 闪烁强度
                    
                    // 复活光柱效果
                    if (typeof Effects !== 'undefined' && Effects.createRespawnBeam) {
                        Effects.createRespawnBeam(minion.x, minion.y);
                    }
                    
                    console.log('[Game] 杂兵复活:', minion.id, '楼层:', respawnFloor + 1, 'F');
                }
            } else if (minion.state === CONFIG.EntityState.ALIVE) {
                // 更新无敌保护计时
                if (minion.invincibleTimer && minion.invincibleTimer > 0) {
                    minion.invincibleTimer -= dt;
                    // 无敌期间持续闪烁
                    minion.respawnFlash = 0.5 + Math.sin(Date.now() / 100) * 0.5;
                    
                    if (minion.invincibleTimer <= 0) {
                        minion.invincibleTimer = 0;
                        minion.respawnFlash = 0;
                    }
                } else if (minion.respawnFlash && minion.respawnFlash > 0) {
                    // 非无敌期的闪烁淡出
                    minion.respawnFlash -= dt * 2;
                    if (minion.respawnFlash < 0) {
                        minion.respawnFlash = 0;
                    }
                }
            }
        });
    }

    /**
     * 开门触发波次（已取消）
     */
    self.triggerDoorWave = function() {
        // 功能已取消：固定4只杂兵，不再生成额外波次
        console.log('[Game] 开门波次已取消');
    };

    /**
     * Level 2: 检查撤离区激活条件
     */
    function checkEvacuationActivation() {
        // 如果撤离区已激活，无需检查
        if (Objects.isEvacuationActive()) return;
        
        var aliveHumans = Entities.getAliveHumans();
        
        // 条件2：只剩一个人类存活，强制开启撤离区
        if (aliveHumans.length === 1) {
            Objects.activateEvacuation('last_survivor');
            UI.showToast('仅剩一名幸存者！撤离区已紧急开启！', 3);
            return;
        }
        
        // 条件1：所有信号发射器激活（在 Loot 模块中处理）
        // checkAllTransmittersActive() 会调用 Objects.activateEvacuation('signal')
    }

    /**
     * 检查胜利条件（包含撤离倒计时）
     */
    function checkVictoryCondition(dt) {
        var aliveHumans = Entities.getAliveHumans();

        // 人类全灭
        if (aliveHumans.length === 0) {
            // 重置撤离倒计时
            if (typeof Effects !== 'undefined') {
                Effects.resetEvacuationCountdown();
            }
            endGame(false, '所有人类已被消灭');
            return;
        }

        // 检查撤离状态
        var allInEvacZone = Objects.areAllHumansEvacuated();

        if (typeof Effects !== 'undefined') {
            // Level 2 撤离事件模式：倒计时不暂停
            if (CONFIG.Levels.currentLevel === 2 && self.evacuationEvent.active) {
                // 撤离事件已激活，使用新逻辑
                var timeRemaining = Effects.evacuationCountdown.timeRemaining;
                
                // 检查 10 秒警告
                if (timeRemaining <= 10 && timeRemaining > 0 && !self.evacuationEvent.shown10sWarning) {
                    self.evacuationEvent.shown10sWarning = true;
                    UI.showToast('🚁 直升机即将到达，快到撤离区！', 3);
                }
                
                // 检查倒计时是否结束
                if (Effects.isEvacuationComplete()) {
                    // 统计撤离结果
                    var evacuatedCount = 0;
                    var failedCount = 0;
                    
                    for (var i = 0; i < aliveHumans.length; i++) {
                        if (Objects.isInEvacuationZone(aliveHumans[i])) {
                            evacuatedCount++;
                        } else {
                            failedCount++;
                        }
                    }
                    
                    // 判定结果
                    if (evacuatedCount > 0) {
                        Effects.createVictoryParticles();
                        if (typeof Audio !== 'undefined') {
                            Audio.play('victory');
                        }
                        if (failedCount > 0) {
                            endGame(true, evacuatedCount + '人成功撤离，' + failedCount + '人未能撤离');
                        } else {
                            endGame(true, '全员成功撤离！');
                        }
                    } else {
                        endGame(false, '无人成功撤离...');
                    }
                    return;
                }
                
                // 更新撤离事件刷怪
                updateEvacuationEvent(dt);
            } else {
                // Level 1 或撤离事件未激活：原有逻辑
                if (allInEvacZone) {
                    // 所有人都在撤离区
                    if (!Effects.evacuationCountdown.active) {
                        // 开始倒计时
                        Effects.startEvacuationCountdown();
                        
                        // Level 2: 触发撤离事件
                        if (CONFIG.Levels.currentLevel === 2 && !self.evacuationEvent.active) {
                            triggerEvacuationEvent();
                        }
                    } else if (Effects.isEvacuationComplete()) {
                        // 倒计时完成，胜利！
                        Effects.createVictoryParticles();
                        if (typeof Audio !== 'undefined') {
                            Audio.play('victory');
                        }
                        endGame(true, '成功撤离！');
                        return;
                    }
                } else {
                    // 有人离开撤离区
                    if (Effects.evacuationCountdown.active) {
                        // Level 2 撤离事件激活后不暂停（上面已处理）
                        // Level 1 或撤离事件未激活：重置倒计时
                        if (CONFIG.Levels.currentLevel !== 2 || !self.evacuationEvent.active) {
                            Effects.resetEvacuationCountdown();
                            UI.showToast('有人离开撤离区！', 1);
                        }
                    }
                }
            }
        } else {
            // 无特效系统，直接判定
            if (allInEvacZone) {
                endGame(true, '成功撤离！');
                return;
            }
        }
    }
    
    /**
     * Level 2: 触发撤离事件
     */
    function triggerEvacuationEvent() {
        self.evacuationEvent.active = true;
        self.evacuationEvent.spawnTimer = 0;
        
        // 直接使用配置中的刷怪点坐标，不依赖 WaveSpawn
        // sp_6f_2r_l = 6F 2R 左侧 = [11, 17.8]
        var targetSpawnId = self.evacuationEvent.spawnPointId;
        var spawnPointConfig = null;
        
        // 从配置中查找刷怪点
        if (CONFIG.Map_Level2 && CONFIG.Map_Level2.monsterSpawnPoints) {
            for (var i = 0; i < CONFIG.Map_Level2.monsterSpawnPoints.length; i++) {
                var sp = CONFIG.Map_Level2.monsterSpawnPoints[i];
                if (sp.id === targetSpawnId) {
                    spawnPointConfig = sp;
                    break;
                }
            }
        }
        
        if (spawnPointConfig) {
            self.evacuationEvent.spawnPoint = {
                x: spawnPointConfig.pos[0],
                y: spawnPointConfig.pos[1]
            };
            console.log('[Game] 撤离事件刷怪点:', targetSpawnId, '坐标:', self.evacuationEvent.spawnPoint);
        } else {
            // 如果没找到刷怪点，使用默认坐标 (6F 2R 左侧，Y=17.8 地板顶部)
            self.evacuationEvent.spawnPoint = { x: 11, y: 17.8 };
            console.log('[Game] 撤离事件使用默认刷怪点坐标:', self.evacuationEvent.spawnPoint);
        }
        
        // 停止回合系统
        if (typeof WaveSpawn !== 'undefined') {
            WaveSpawn.pause();
        }
        
        // 怪物玩家进入狂暴模式（速度 x1.3）
        activateMonsterRage();
        
        console.log('[Game] 撤离事件触发！怪物狂暴模式启动！');
        UI.showToast('⚠️ 警报！大量怪物涌入！', 3);
    }
    
    /**
     * Level 2: 更新撤离事件
     */
    function updateEvacuationEvent(dt) {
        // 刷怪逻辑
        self.evacuationEvent.spawnTimer += dt;
        
        if (self.evacuationEvent.spawnTimer >= self.evacuationEvent.spawnInterval) {
            self.evacuationEvent.spawnTimer = 0;
            
            // 检查杂兵开关
            if (!CONFIG.Game.minionEnabled) return;
            
            // 在 6F 1R 左侧刷怪点生成杂兵
            var sp = self.evacuationEvent.spawnPoint;
            if (sp) {
                var minion = Entities.createMinion(sp.x, sp.y, false);
                if (minion) {
                    minion.canRespawn = false;
                    
                    // 撤离事件期间的杂兵也是狂暴状态
                    minion.speed *= 1.3;
                    minion.isRaging = true;
                    
                    // 添加生成特效
                    if (typeof Effects !== 'undefined' && Effects.createSpawnEffect) {
                        Effects.createSpawnEffect(sp.x, sp.y);
                    }
                }
            }
        }
    }
    
    /**
     * Level 2: 激活怪物狂暴模式
     */
    function activateMonsterRage() {
        var rageMultiplier = 1.3;
        
        // 怪物玩家狂暴
        Entities.monsterPlayers.forEach(function(monster) {
            if (monster.state === CONFIG.EntityState.ALIVE) {
                monster.speed *= rageMultiplier;
                monster.isRaging = true;
                console.log('[Game] 怪物玩家', monster.id, '进入狂暴模式，速度:', monster.speed.toFixed(2));
            }
        });
        
        // 现有杂兵也进入狂暴
        Entities.minions.forEach(function(minion) {
            if (minion.state === CONFIG.EntityState.ALIVE) {
                minion.speed *= rageMultiplier;
                minion.isRaging = true;
            }
        });
    }

    // ========================================
    // 渲染逻辑
    // ========================================

    function render() {
        // 清空画布
        ctx.fillStyle = CONFIG.Screen.backgroundColor;
        ctx.fillRect(0, 0, CONFIG.Screen.width, CONFIG.Screen.height);

        // 数值编辑器打开时渲染编辑器
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen()) {
            ConfigEditor.render(ctx);
            return;
        }

        switch (self.state) {
            case CONFIG.GameState.MENU:
                UI.renderMenu(ctx);
                break;

            case CONFIG.GameState.LEVEL_SELECT:
                UI.renderLevelSelect(ctx);
                break;

            case CONFIG.GameState.FACTION_SELECT:
                UI.renderFactionSelect(ctx);
                break;

            case CONFIG.GameState.PLAYING:
                renderGame();
                // 暂停时不显示覆盖层，保持视野清晰
                break;

            case CONFIG.GameState.VICTORY:
            case CONFIG.GameState.DEFEAT:
                renderGame();
                UI.renderResult(ctx);
                break;
        }

        // 渲染Toast
        UI.renderToast(ctx);
        
        // 渲染闪烁警告
        if (UI.renderFlashAlert) {
            UI.renderFlashAlert(ctx);
        }
    }

    /**
     * 渲染游戏场景
     */
    function renderGame() {
        // 开发者模式：应用缩放变换
        var isDevMode = Camera.devMode;
        if (isDevMode) {
            ctx.save();
            // 缩放到能看到整个地图
            var zoom = Camera.devZoom;
            var centerX = CONFIG.Screen.width / 2;
            var centerY = CONFIG.Screen.height / 2;
            ctx.translate(centerX, centerY);
            ctx.scale(zoom, zoom);
            ctx.translate(-centerX, -centerY);
        }
        
        // [霓虹赛博] 渲染背景效果（渐变、网格）
        if (typeof CyberEffects !== 'undefined') {
            CyberEffects.renderBackground(ctx);
        }
        
        // 渲染地图
        renderMap();
        
        // 渲染坐标网格（如果启用）
        renderCoordinateGrid();
        
        // [霓虹赛博] 渲染地板刻度标记和管道装饰
        if (typeof CyberEffects !== 'undefined') {
            CyberEffects.renderFloorMarkers(ctx);
            CyberEffects.renderPipeDecoration(ctx);
        }

        // 渲染交互物体
        renderObjects();

        // 渲染实体
        renderEntities();

        // 渲染武器特效
        Weapons.render(ctx);

        // 渲染视觉特效
        if (typeof Effects !== 'undefined') {
            Effects.render(ctx);
        }
        
        // 渲染战争迷雾（在实体之后、UI之前）
        if (typeof FogOfWar !== 'undefined' && !isDevMode) {
            FogOfWar.render(ctx);
        }
        
        // 开发者模式：恢复变换后渲染UI
        if (isDevMode) {
            ctx.restore();
            // 渲染开发者辅助信息
            renderDevModeOverlay();
        }

        // 渲染HUD
        UI.renderHUD(ctx, {
            timeRemaining: self.timeRemaining,
            aliveHumans: Entities.getAliveHumans().length,
            aliveMonsters: Entities.monsterPlayers.filter(function(m) {
                return m.state === CONFIG.EntityState.ALIVE;
            }).length,
            minionCount: Entities.minions.filter(function(m) {
                return m.state === CONFIG.EntityState.ALIVE;
            }).length
        });
        
        // 渲染屏幕外方位提示（开发者模式下不显示）
        if (!isDevMode) {
            renderOffscreenEnemyIndicators();
            renderOffscreenTeammateIndicators();
        }
        
        // 渲染调试信息（鼠标世界坐标）
        renderDebugInfo();
        
        // 渲染物体悬浮提示（tooltip）
        renderObjectTooltip();

        // 渲染撤离倒计时
        if (typeof Effects !== 'undefined') {
            Effects.renderEvacuationCountdown(ctx);
        }

        // 渲染倒计时警告闪烁（最后60秒）
        if (self.timeRemaining <= CONFIG.Effects.countdown.flashThreshold) {
            renderCountdownWarning();
        }
        
        // [霓虹赛博] 渲染后处理效果（粒子、暗角、低血量、警示）- 开发者模式下不渲染
        if (typeof CyberEffects !== 'undefined' && !isDevMode) {
            var playerEntity = Entities.playerEntity;
            CyberEffects.renderPostProcess(ctx, playerEntity);
        }
    }
    
    /**
     * 渲染开发者模式叠加信息
     */
    function renderDevModeOverlay() {
        var zoom = Camera.devZoom;
        var ppm = CONFIG.Game.pixelsPerMeter * zoom;
        var mapConfig = getCurrentMapConfig();
        var mapWidth = mapConfig.dimensions.width;
        var mapHeight = mapConfig.dimensions.height;
        var floorHeight = mapConfig.dimensions.floorHeight;
        
        // 标题
        ctx.save();
        ctx.fillStyle = 'rgba(0, 255, 170, 0.9)';
        ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText('🔧 开发者视角 - 点击 DEV 按钮退出', CONFIG.Screen.width / 2, 30);
        ctx.restore();
        
        // 楼层标签（右侧）
        ctx.save();
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'right';
        
        for (var floor = 0; floor < 8; floor++) {
            var worldY = floor * floorHeight + floorHeight / 2;
            var screen = Camera.worldToScreenDev(mapWidth - 1, worldY);
            
            // 楼层背景
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(CONFIG.Screen.width - 50, screen.y - 10, 45, 20);
            
            // 楼层文字
            ctx.fillStyle = '#00ffaa';
            ctx.fillText((floor + 1) + 'F', CONFIG.Screen.width - 10, screen.y + 5);
        }
        ctx.restore();
        
        // 实体位置标签
        ctx.save();
        ctx.font = '10px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        
        // 显示人类位置
        Entities.humans.forEach(function(human) {
            if (human.state !== CONFIG.EntityState.ALIVE) return;
            var screen = Camera.worldToScreenDev(human.x, human.y + human.height);
            ctx.fillStyle = '#00ffcc';
            ctx.fillText('H' + human.id.split('_')[1], screen.x, screen.y - 5);
        });
        
        // 显示怪物玩家位置
        Entities.monsterPlayers.forEach(function(monster) {
            var screen = Camera.worldToScreenDev(monster.x, monster.y + monster.height);
            ctx.fillStyle = monster.state === CONFIG.EntityState.ALIVE ? '#ff0066' : '#666666';
            ctx.fillText('M' + monster.id.split('_')[1], screen.x, screen.y - 5);
        });
        
        // 显示杂兵位置
        Entities.minions.forEach(function(minion) {
            var screen = Camera.worldToScreenDev(minion.x, minion.y + minion.height);
            ctx.fillStyle = minion.state === CONFIG.EntityState.ALIVE ? '#9933ff' : '#666666';
            ctx.fillText('Z' + minion.id.split('_')[1], screen.x, screen.y - 5);
        });
        
        ctx.restore();
        
        // ========================================
        // 显示门编号（使用固定屏幕坐标，不受缩放影响）
        // ========================================
        ctx.save();
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        var ppm = Camera.getEffectivePPM();
        var camX = Camera.x;
        var camY = Camera.y;
        var screenCenterX = CONFIG.Screen.width / 2;
        var screenCenterY = CONFIG.Screen.height / 2;
        
        // 门编号
        if (typeof Objects !== 'undefined' && Objects.doors) {
            Objects.doors.forEach(function(door, index) {
                // 手动计算屏幕坐标
                var screenX = screenCenterX + (door.x - camX) * ppm;
                var screenY = screenCenterY - (door.y + door.height / 2 - camY) * ppm;
                
                // 门编号
                var label = 'D' + (index + 1);
                var stateText = '';
                var textColor = '#ffcc00';
                
                if (door.state === CONFIG.DoorState.BROKEN) {
                    stateText = '破';
                    textColor = '#666666';
                } else if (door.state === CONFIG.DoorState.OPEN) {
                    stateText = '开';
                    textColor = '#00ff00';
                } else if (door.isLocked) {
                    stateText = '锁';
                    textColor = '#ff6600';
                } else {
                    stateText = '关';
                    textColor = '#ffcc00';
                }
                
                var fullLabel = label + '(' + stateText + ')';
                
                // 绘制背景（带边框）
                ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
                ctx.strokeStyle = textColor;
                ctx.lineWidth = 2;
                ctx.fillRect(screenX - 30, screenY - 12, 60, 24);
                ctx.strokeRect(screenX - 30, screenY - 12, 60, 24);
                
                // 绘制编号文字
                ctx.fillStyle = textColor;
                ctx.fillText(fullLabel, screenX, screenY);
            });
        }
        
        // 活板门编号
        if (typeof Objects !== 'undefined' && Objects.trapdoors) {
            Objects.trapdoors.forEach(function(trap, index) {
                var screenX = screenCenterX + (trap.x + trap.width / 2 - camX) * ppm;
                var screenY = screenCenterY - (trap.y + trap.height / 2 - camY) * ppm;
                
                var label = 'T' + (index + 1);
                var stateText = trap.state === CONFIG.DoorState.BROKEN ? '破' : '关';
                var textColor = trap.state === CONFIG.DoorState.BROKEN ? '#666666' : '#ff3399';
                var fullLabel = label + '(' + stateText + ')';
                
                // 绘制背景
                ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
                ctx.strokeStyle = textColor;
                ctx.lineWidth = 2;
                ctx.fillRect(screenX - 30, screenY - 12, 60, 24);
                ctx.strokeRect(screenX - 30, screenY - 12, 60, 24);
                
                // 绘制编号文字
                ctx.fillStyle = textColor;
                ctx.fillText(fullLabel, screenX, screenY);
            });
        }
        
        // 梯子编号
        if (typeof Physics !== 'undefined' && Physics.getLadderZones) {
            var ladders = Physics.getLadderZones();
            ladders.forEach(function(ladder, index) {
                // 梯子中心位置
                var ladderCenterX = ladder.x + ladder.width / 2;
                var ladderCenterY = ladder.y + ladder.height / 2;
                
                var screenX = screenCenterX + (ladderCenterX - camX) * ppm;
                var screenY = screenCenterY - (ladderCenterY - camY) * ppm;
                
                var label = 'L' + (index + 1);
                var textColor = '#ffd700';  // 金色
                
                // 显示梯子高度信息
                var heightInfo = ladder.height.toFixed(1) + 'm';
                var fullLabel = label + ' (' + heightInfo + ')';
                
                // 绘制背景（带边框）
                ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
                ctx.strokeStyle = textColor;
                ctx.lineWidth = 2;
                ctx.fillRect(screenX - 40, screenY - 12, 80, 24);
                ctx.strokeRect(screenX - 40, screenY - 12, 80, 24);
                
                // 绘制编号文字
                ctx.fillStyle = textColor;
                ctx.fillText(fullLabel, screenX, screenY);
                
                // 在梯子顶部和底部绘制小标记
                var topY = screenCenterY - (ladder.y + ladder.height - camY) * ppm;
                var bottomY = screenCenterY - (ladder.y - camY) * ppm;
                
                // 顶部标记
                ctx.fillStyle = '#00ff00';
                ctx.font = '10px ' + CONFIG.UI.fontFamily;
                ctx.fillText('▲', screenX, topY + 5);
                
                // 底部标记
                ctx.fillStyle = '#ff6600';
                ctx.fillText('▼', screenX, bottomY - 5);
            });
        }
        
        // ========================================
        // 房间标号 (XF YR 格式) - 使用虚拟房间号系统
        // ========================================
        if (mapConfig.rooms) {
            var roomWidth = mapConfig.dimensions.roomWidth || 10;
            var roomHeight = mapConfig.dimensions.floorHeight || 3.5;
            
            ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'center';
            
            for (var row = 0; row < mapConfig.rooms.length; row++) {
                var floor = row + 1;  // 楼层从 1 开始
                
                for (var col = 0; col < mapConfig.rooms[row].length; col++) {
                    var roomState = mapConfig.rooms[row][col];
                    var virtualRoomNum = col + 1;  // 虚拟房间号：1R, 2R, 3R, 4R
                    
                    // 计算房间中心的世界坐标
                    var centerX = col * roomWidth + roomWidth / 2;
                    var centerY = row * roomHeight + roomHeight / 2;
                    
                    // 转换为屏幕坐标
                    var screenX = screenCenterX + (centerX - camX) * ppm;
                    var screenY = screenCenterY - (centerY - camY) * ppm;
                    
                    // 房间标号文字
                    var roomLabel = floor + 'F ' + virtualRoomNum + 'R';
                    var textColor, bgColor, borderStyle;
                    
                    if (roomState === true || roomState === 'exists') {
                        // 存在的房间 - 青色
                        textColor = '#00ccff';
                        bgColor = 'rgba(0, 0, 0, 0.7)';
                    } else if (roomState === 'open') {
                        // 开放区域 - 绿色
                        textColor = '#00ff88';
                        bgColor = 'rgba(0, 50, 0, 0.7)';
                        roomLabel = floor + 'F ' + virtualRoomNum + 'R (开放)';
                    } else if (roomState === 'closed' || roomState === false) {
                        // 封闭区域 - 灰色
                        textColor = '#888888';
                        bgColor = 'rgba(50, 50, 50, 0.7)';
                        roomLabel = floor + 'F ' + virtualRoomNum + 'R (封闭)';
                    } else {
                        // 未知状态 - 跳过
                        continue;
                    }
                    
                    // 绘制背景
                    var labelWidth = roomState === true ? 60 : 90;
                    ctx.fillStyle = bgColor;
                    ctx.strokeStyle = textColor;
                    ctx.lineWidth = 1;
                    ctx.fillRect(screenX - labelWidth/2, screenY - 10, labelWidth, 20);
                    ctx.strokeRect(screenX - labelWidth/2, screenY - 10, labelWidth, 20);
                    
                    // 绘制标号文字
                    ctx.fillStyle = textColor;
                    ctx.fillText(roomLabel, screenX, screenY + 5);
                }
            }
        }
        
        ctx.restore();
        
        // ========================================
        // 显示怪物出生点（仅 Level 2）
        // ========================================
        if (typeof WaveSpawn !== 'undefined' && WaveSpawn.enabled) {
            ctx.save();
            
            var spawnPoints = WaveSpawn.getSpawnPoints();
            var selectedPoints = WaveSpawn.getSelectedSpawnPoints();
            var hoveredPoint = WaveSpawn.getSpawnPointAtPosition(debugMouseWorld.x, debugMouseWorld.y);
            
            spawnPoints.forEach(function(sp, index) {
                var screen = Camera.worldToScreenDev(sp.x, sp.y);
                var isSelected = selectedPoints.some(function(sel) { return sel.id === sp.id; });
                var isHovered = hoveredPoint && hoveredPoint.id === sp.id;
                
                // 绘制出生点标记
                var radius = isHovered ? 12 : 8;
                var color = isSelected ? '#ff4444' : '#44ff44';
                var alpha = isHovered ? 1 : 0.7;
                
                ctx.globalAlpha = alpha;
                
                // 外圈
                ctx.beginPath();
                ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
                ctx.strokeStyle = color;
                ctx.lineWidth = 2;
                ctx.stroke();
                
                // 内部十字
                ctx.beginPath();
                ctx.moveTo(screen.x - radius * 0.5, screen.y);
                ctx.lineTo(screen.x + radius * 0.5, screen.y);
                ctx.moveTo(screen.x, screen.y - radius * 0.5);
                ctx.lineTo(screen.x, screen.y + radius * 0.5);
                ctx.stroke();
                
                // 鼠标悬浮时显示标号
                if (isHovered) {
                    ctx.globalAlpha = 1;
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
                    ctx.fillRect(screen.x + 15, screen.y - 12, 80, 24);
                    
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1;
                    ctx.strokeRect(screen.x + 15, screen.y - 12, 80, 24);
                    
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 11px ' + CONFIG.UI.fontFamily;
                    ctx.textAlign = 'left';
                    ctx.fillText('SP' + (index + 1), screen.x + 20, screen.y + 3);
                    
                    // 显示房间信息
                    ctx.fillStyle = '#aaaaaa';
                    ctx.font = '9px ' + CONFIG.UI.fontFamily;
                    ctx.fillText(sp.floor + 'F ' + (sp.col + 1) + 'R', screen.x + 50, screen.y + 3);
                }
            });
            
            ctx.globalAlpha = 1;
            ctx.restore();
        }
        
        // 底部信息
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, CONFIG.Screen.height - 40, CONFIG.Screen.width, 40);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText('地图: ' + mapWidth + 'm x ' + mapHeight + 'm | 楼层: 8层 | 缩放: ' + (zoom * 100).toFixed(0) + '%', 10, CONFIG.Screen.height - 20);
        
        // 实体统计
        var aliveHumans = Entities.getAliveHumans().length;
        var aliveMonsters = Entities.monsterPlayers.filter(function(m) { return m.state === CONFIG.EntityState.ALIVE; }).length;
        var aliveMinions = Entities.minions.filter(function(m) { return m.state === CONFIG.EntityState.ALIVE; }).length;
        
        ctx.textAlign = 'right';
        ctx.fillStyle = '#00ffcc';
        ctx.fillText('人类: ' + aliveHumans + '/4', CONFIG.Screen.width - 200, CONFIG.Screen.height - 20);
        ctx.fillStyle = '#ff0066';
        ctx.fillText('怪物: ' + aliveMonsters + '/2', CONFIG.Screen.width - 120, CONFIG.Screen.height - 20);
        ctx.fillStyle = '#9933ff';
        ctx.fillText('杂兵: ' + aliveMinions + '/4', CONFIG.Screen.width - 40, CONFIG.Screen.height - 20);
        
        ctx.restore();
    }

    /**
     * 渲染倒计时警告
     */
    function renderCountdownWarning() {
        var flashSpeed = CONFIG.Effects.countdown.flashSpeed;
        var alpha = (Math.sin(Date.now() / 1000 * flashSpeed * Math.PI) + 1) / 2 * 0.3;
        
        // 最后30秒更强烈
        if (self.timeRemaining <= 30) {
            alpha *= 2;
        }
        
        // 倒计时数字放大闪烁效果在UI中处理
    }

    /**
     * 渲染屏幕外怪物方位提示
     * 在屏幕边缘显示箭头指向屏幕外的怪物
     */
    function renderOffscreenEnemyIndicators() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var margin = 40;  // 指示器距离屏幕边缘的距离
        var indicatorSize = 20;  // 箭头大小
        
        // 获取相机跟随的目标（玩家/观战目标）
        var followTarget = Camera.getFollowTarget();
        if (!followTarget) return;
        
        // 收集所有需要显示指示器的怪物
        var enemies = [];
        
        // 怪物玩家（红色，大箭头）
        Entities.monsterPlayers.forEach(function(monster) {
            if (monster.state === CONFIG.EntityState.ALIVE) {
                enemies.push({
                    entity: monster,
                    color: '#e53935',     // 红色
                    outlineColor: '#b71c1c',
                    size: indicatorSize,
                    type: 'monster'
                });
            }
        });
        
        // 杂兵（橙色，小箭头）
        Entities.minions.forEach(function(minion) {
            if (minion.state === CONFIG.EntityState.ALIVE) {
                enemies.push({
                    entity: minion,
                    color: '#ff9800',     // 橙色
                    outlineColor: '#e65100',
                    size: indicatorSize * 0.7,
                    type: 'minion'
                });
            }
        });
        
        // 为每个屏幕外的怪物绘制指示器
        enemies.forEach(function(enemy) {
            var screen = Camera.worldToScreen(enemy.entity.x, enemy.entity.y + enemy.entity.height / 2);
            
            // 检查是否在屏幕外
            var isOffscreen = screen.x < 0 || screen.x > screenWidth ||
                              screen.y < 0 || screen.y > screenHeight;
            
            if (!isOffscreen) return;  // 在屏幕内，不需要指示器
            
            // 计算指示器位置（限制在屏幕边缘）
            var indicatorX = Math.max(margin, Math.min(screenWidth - margin, screen.x));
            var indicatorY = Math.max(margin + 60, Math.min(screenHeight - margin - 100, screen.y));  // 避开HUD区域
            
            // 计算箭头方向（指向怪物）
            var angle = Math.atan2(screen.y - indicatorY, screen.x - indicatorX);
            
            // 绘制箭头
            ctx.save();
            ctx.translate(indicatorX, indicatorY);
            ctx.rotate(angle);
            
            // 箭头背景光晕
            ctx.fillStyle = enemy.color;
            ctx.globalAlpha = 0.3;
            ctx.beginPath();
            ctx.arc(0, 0, enemy.size * 1.5, 0, Math.PI * 2);
            ctx.fill();
            
            // 箭头本体
            ctx.globalAlpha = 1;
            ctx.fillStyle = enemy.color;
            ctx.strokeStyle = enemy.outlineColor;
            ctx.lineWidth = 2;
            
            ctx.beginPath();
            ctx.moveTo(enemy.size, 0);  // 箭头尖端
            ctx.lineTo(-enemy.size * 0.5, -enemy.size * 0.6);
            ctx.lineTo(-enemy.size * 0.2, 0);
            ctx.lineTo(-enemy.size * 0.5, enemy.size * 0.6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            
            // 怪物玩家显示感叹号
            if (enemy.type === 'monster') {
                ctx.rotate(-angle);  // 取消旋转让文字正常显示
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold ' + (enemy.size * 0.8) + 'px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('!', 0, 0);
            }
            
            ctx.restore();
        });
    }
    
    /**
     * 渲染屏幕外队友方位提示
     * 在屏幕边缘显示图标指向屏幕外的人类队友
     */
    function renderOffscreenTeammateIndicators() {
        var screenWidth = CONFIG.Screen.width;
        var screenHeight = CONFIG.Screen.height;
        var margin = 40;  // 指示器距离屏幕边缘的距离
        var indicatorSize = 18;  // 图标大小
        
        // 获取相机跟随的目标（玩家/观战目标）
        var followTarget = Camera.getFollowTarget();
        if (!followTarget) return;
        
        // 收集所有需要显示指示器的队友（排除当前跟随的目标）
        var teammates = [];
        
        Entities.humans.forEach(function(human) {
            // 排除死亡的和当前跟随的目标
            if (human.state !== CONFIG.EntityState.ALIVE) return;
            if (human.id === followTarget.id) return;
            
            // 根据是否是AI决定颜色
            var isAI = human.isAI;
            teammates.push({
                entity: human,
                color: isAI ? '#4fc3f7' : '#69f0ae',     // AI队友蓝色，玩家队友绿色
                outlineColor: isAI ? '#0288d1' : '#00c853',
                size: indicatorSize,
                isAI: isAI
            });
        });
        
        // 为每个屏幕外的队友绘制指示器
        teammates.forEach(function(teammate) {
            var screen = Camera.worldToScreen(teammate.entity.x, teammate.entity.y + teammate.entity.height / 2);
            
            // 检查是否在屏幕外
            var isOffscreen = screen.x < 0 || screen.x > screenWidth ||
                              screen.y < 0 || screen.y > screenHeight;
            
            if (!isOffscreen) return;  // 在屏幕内，不需要指示器
            
            // 计算指示器位置（限制在屏幕边缘）
            var indicatorX = Math.max(margin, Math.min(screenWidth - margin, screen.x));
            var indicatorY = Math.max(margin + 60, Math.min(screenHeight - margin - 100, screen.y));  // 避开HUD区域
            
            // 计算箭头方向（指向队友）
            var angle = Math.atan2(screen.y - indicatorY, screen.x - indicatorX);
            
            // 绘制指示器
            ctx.save();
            ctx.translate(indicatorX, indicatorY);
            
            // 背景光晕（脉动效果）
            var pulse = (Math.sin(Date.now() * 0.003) + 1) / 2 * 0.3 + 0.2;
            ctx.fillStyle = teammate.color;
            ctx.globalAlpha = pulse;
            ctx.beginPath();
            ctx.arc(0, 0, teammate.size * 1.8, 0, Math.PI * 2);
            ctx.fill();
            
            // 外圈
            ctx.globalAlpha = 0.8;
            ctx.strokeStyle = teammate.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, teammate.size, 0, Math.PI * 2);
            ctx.stroke();
            
            // 内圈填充
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = teammate.color;
            ctx.beginPath();
            ctx.arc(0, 0, teammate.size - 2, 0, Math.PI * 2);
            ctx.fill();
            
            // 方向箭头（指向队友）
            ctx.globalAlpha = 1;
            ctx.rotate(angle);
            ctx.fillStyle = teammate.color;
            ctx.beginPath();
            ctx.moveTo(teammate.size + 8, 0);  // 箭头尖端
            ctx.lineTo(teammate.size + 2, -5);
            ctx.lineTo(teammate.size + 2, 5);
            ctx.closePath();
            ctx.fill();
            ctx.rotate(-angle);
            
            // 队友图标（简化的人形）
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 1;
            
            // 头部
            ctx.beginPath();
            ctx.arc(0, -teammate.size * 0.25, teammate.size * 0.25, 0, Math.PI * 2);
            ctx.fill();
            
            // 身体
            ctx.fillRect(-teammate.size * 0.2, 0, teammate.size * 0.4, teammate.size * 0.5);
            
            ctx.restore();
        });
    }
    
    /**
     * 渲染调试信息（右上角显示鼠标世界坐标）
     */
    function renderDebugInfo() {
        var w = CONFIG.Screen.width;
        
        // ========================================
        // 右上角：鼠标坐标调试
        // ========================================
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(w - 160, 50, 150, 50);
        
        ctx.strokeStyle = '#4fc3f7';
        ctx.lineWidth = 1;
        ctx.strokeRect(w - 160, 50, 150, 50);
        
        ctx.fillStyle = '#4fc3f7';
        ctx.font = 'bold 11px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.fillText('🛠 开发调试', w - 155, 65);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px ' + CONFIG.UI.fontFamily;
        ctx.fillText('X: ' + debugMouseWorld.x.toFixed(1) + ' 米', w - 155, 82);
        ctx.fillText('Z: ' + debugMouseWorld.y.toFixed(1) + ' 米', w - 155, 96);
        
        // ========================================
        // 左上角：玩家楼层信息
        // ========================================
        var target = Camera.getFollowTarget();
        if (target) {
            var mapConfig = getCurrentMapConfig();
            var floorHeight = mapConfig.dimensions.floorHeight || 4.0;  // 从地图配置读取层高
            var currentFloor = Math.floor(target.y / floorHeight) + 1;  // 1F, 2F, 3F...
            var floorProgress = ((target.y % floorHeight) / floorHeight * 100).toFixed(0);
            
            // 背景框（下移140像素）
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(10, 210, 120, 70);
            
            // 边框
            ctx.strokeStyle = '#81c784';
            ctx.lineWidth = 1;
            ctx.strokeRect(10, 210, 120, 70);
            
            // 标题
            ctx.fillStyle = '#81c784';
            ctx.font = 'bold 11px ' + CONFIG.UI.fontFamily;
            ctx.textAlign = 'left';
            ctx.fillText('📍 位置信息', 15, 225);
            
            // 楼层显示（大字）
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 24px ' + CONFIG.UI.fontFamily;
            ctx.fillText(currentFloor + 'F', 15, 255);
            
            // 详细坐标
            ctx.fillStyle = '#aaaaaa';
            ctx.font = '10px ' + CONFIG.UI.fontFamily;
            ctx.fillText('X:' + target.x.toFixed(1) + ' Y:' + target.y.toFixed(1), 15, 272);
            
            // 如果是AI在观战，显示标记
            if (target.isAI) {
                ctx.fillStyle = '#ffeb3b';
                ctx.font = 'bold 10px ' + CONFIG.UI.fontFamily;
                ctx.fillText('👁 观战中', 70, 255);
            }
        }
    }
    
    /**
     * 检测鼠标位置下的所有物体
     * @returns {Array} 物体列表，包含简化名称
     */
    function getObjectsUnderMouse() {
        var mx = debugMouseWorld.x;
        var my = debugMouseWorld.y;
        var objects = [];
        var ppm = CONFIG.Game.pixelsPerMeter || 32;
        
        // 1. 检测门
        if (typeof Objects !== 'undefined' && Objects.doors) {
            Objects.doors.forEach(function(door, index) {
                var doorLeft = door.x - door.width / 2;
                var doorRight = door.x + door.width / 2;
                var doorBottom = door.y;
                var doorTop = door.y + door.height;
                
                if (mx >= doorLeft && mx <= doorRight && my >= doorBottom && my <= doorTop) {
                    // 显示程序中的实际 ID
                    var displayName = door.id || ('door_' + index);
                    if (door.doorType === 'coin') {
                        displayName += ' (金币门)';
                    } else if (door.doorType === 'key') {
                        var keyColorNames = { red: '红', yellow: '黄', blue: '蓝' };
                        displayName += ' (' + (keyColorNames[door.keyType] || door.keyType) + '钥匙门)';
                    }
                    objects.push({ type: 'door', name: displayName, id: door.id, x: door.x, y: door.y });
                }
            });
        }
        
        // 2. 检测宝箱
        if (typeof Loot !== 'undefined' && Loot.chests) {
            Loot.chests.forEach(function(chest, index) {
                var chestLeft = chest.x - chest.width / 2;
                var chestRight = chest.x + chest.width / 2;
                var chestBottom = chest.y;
                var chestTop = chest.y + chest.height;
                
                if (mx >= chestLeft && mx <= chestRight && my >= chestBottom && my <= chestTop) {
                    // 显示程序中的实际 ID
                    var displayName = chest.id || ('chest_' + index);
                    if (chest.searchCount >= chest.maxSearches) {
                        displayName += ' (已空)';
                    }
                    objects.push({ type: 'chest', name: displayName, id: chest.id, x: chest.x, y: chest.y });
                }
            });
        }
        
        // 3. 检测钥匙
        if (typeof Loot !== 'undefined' && Loot.keys) {
            Loot.keys.forEach(function(key, index) {
                if (key.collected) return;
                
                var keySize = (CONFIG.Loot.key.size || 40) / ppm;  // 转换为米
                var keyLeft = key.x - keySize / 2;
                var keyRight = key.x + keySize / 2;
                var keyBottom = key.y - keySize / 2;
                var keyTop = key.y + keySize / 2;
                
                if (mx >= keyLeft && mx <= keyRight && my >= keyBottom && my <= keyTop) {
                    var keyColorNames = { red: '红色', yellow: '黄色', blue: '蓝色' };
                    var displayName = keyColorNames[key.type] + '钥匙';
                    objects.push({ type: 'key', name: displayName, id: key.id, x: key.x, y: key.y });
                }
            });
        }
        
        // 4. 检测掩体
        if (typeof Objects !== 'undefined' && Objects.covers) {
            Objects.covers.forEach(function(cover, index) {
                var coverLeft = cover.x - cover.width / 2;
                var coverRight = cover.x + cover.width / 2;
                var coverBottom = cover.y;
                var coverTop = cover.y + cover.height;
                
                if (mx >= coverLeft && mx <= coverRight && my >= coverBottom && my <= coverTop) {
                    // 显示程序中的实际 ID
                    var displayName = cover.id || ('cover_' + index);
                    if (cover.isDebris) {
                        displayName += ' (残骸)';
                    }
                    objects.push({ type: 'cover', name: displayName, id: cover.id, x: cover.x, y: cover.y });
                }
            });
        }
        
        // 5. 检测梯子
        if (typeof Physics !== 'undefined' && Physics.getLadderZones) {
            var ladders = Physics.getLadderZones();
            ladders.forEach(function(ladder, index) {
                var ladderLeft = ladder.x - ladder.width / 2;
                var ladderRight = ladder.x + ladder.width / 2;
                var ladderBottom = ladder.y;
                var ladderTop = ladder.y + ladder.height;
                
                if (mx >= ladderLeft && mx <= ladderRight && my >= ladderBottom && my <= ladderTop) {
                    // 显示程序中的实际 ID
                    var displayName = ladder.id || ('ladder_' + index);
                    if (ladder.oneWay === 'up') {
                        displayName += ' (单向↑)';
                    } else if (ladder.oneWay === 'down') {
                        displayName += ' (单向↓)';
                    }
                    objects.push({ type: 'ladder', name: displayName, id: ladder.id, x: ladder.x, y: ladder.y });
                }
            });
        }
        
        // 6. 检测撤离区
        if (typeof Objects !== 'undefined' && Objects.evacuationZone) {
            var evac = Objects.evacuationZone;
            if (mx >= evac.x && mx <= evac.x + evac.width &&
                my >= evac.y && my <= evac.y + evac.height) {
                objects.push({ type: 'evacuation', name: 'Evacuation Zone', id: 'evacuation', x: evac.x + evac.width / 2, y: evac.y });
            }
        }
        
        // 7. 检测信号发射器
        if (typeof Loot !== 'undefined' && Loot.signalTransmitters) {
            Loot.signalTransmitters.forEach(function(transmitter, index) {
                var tWidth = CONFIG.SignalTransmitter.width / ppm;
                var tHeight = CONFIG.SignalTransmitter.height / ppm;
                var tLeft = transmitter.x - tWidth / 2;
                var tRight = transmitter.x + tWidth / 2;
                var tBottom = transmitter.y;
                var tTop = transmitter.y + tHeight;
                
                if (mx >= tLeft && mx <= tRight && my >= tBottom && my <= tTop) {
                    var displayName = '信号发射器 S' + (index + 1);
                    if (transmitter.isActive) {
                        displayName += ' (已激活)';
                    } else if (transmitter.activationProgress > 0) {
                        displayName += ' (' + Math.floor(transmitter.activationProgress / CONFIG.SignalTransmitter.activationTime * 100) + '%)';
                    }
                    objects.push({ type: 'signal', name: displayName, id: transmitter.id, x: transmitter.x, y: transmitter.y });
                }
            });
        }
        
        return objects;
    }
    
    /**
     * Dev模式：传送玩家到物体所在房间的中心
     * @param {Object} targetObject - 目标物体，包含 x, y 坐标
     */
    function teleportPlayerToObject(targetObject) {
        var player = Entities.playerEntity;
        if (!player || player.state !== CONFIG.EntityState.ALIVE) {
            console.log('[Dev] 无法传送：玩家不存在或已死亡');
            return;
        }
        
        if (targetObject.x === undefined || targetObject.y === undefined) {
            console.log('[Dev] 无法传送：物体没有坐标信息');
            return;
        }
        
        // 获取当前地图配置
        var mapConfig = getCurrentMapConfig();
        var floorHeight = mapConfig.dimensions.floorHeight || 4;
        var roomWidth = mapConfig.dimensions.roomWidth || 10;
        
        // 计算物体所在的房间
        var floor = Math.floor(targetObject.y / floorHeight);
        var col = Math.floor(targetObject.x / roomWidth);
        
        // 计算房间中心点
        var roomCenterX = col * roomWidth + roomWidth / 2;
        var floorTop = floor * floorHeight + (floorHeight === 3.5 ? 0.3 : 0);  // Level 2 地板顶部偏移 0.3
        
        // 传送玩家
        player.x = roomCenterX;
        player.y = floorTop;
        player.velocityX = 0;
        player.velocityY = 0;
        
        // 清除可能的状态
        if (player.climbingLadder) {
            player.climbingLadder = null;
            player.isClimbing = false;
        }
        player.isUnlocking = false;
        player.unlockingDoor = null;
        
        console.log('[Dev] 玩家传送到:', targetObject.name, 
                    '房间:', (floor + 1) + 'F ' + (col + 1) + 'R',
                    '坐标: x=' + roomCenterX.toFixed(1) + ', y=' + floorTop.toFixed(1));
    }

    /**
     * 渲染物体悬浮提示（tooltip）
     */
    function renderObjectTooltip() {
        // 只在游戏进行中显示
        if (self.state !== CONFIG.GameState.PLAYING) return;
        
        var objects = getObjectsUnderMouse();
        if (objects.length === 0) return;
        
        // 构建显示文本
        var text = '当前选中: ' + objects.map(function(o) { return o.name; }).join(', ');
        
        // 计算文本宽度
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        var textWidth = ctx.measureText(text).width;
        
        // tooltip 位置（鼠标右下方偏移）
        var tooltipX = debugMouseScreen.x + 15;
        var tooltipY = debugMouseScreen.y + 15;
        var padding = 8;
        var boxWidth = textWidth + padding * 2;
        var boxHeight = 24;
        
        // 防止超出屏幕右边
        if (tooltipX + boxWidth > CONFIG.Screen.width - 10) {
            tooltipX = debugMouseScreen.x - boxWidth - 10;
        }
        // 防止超出屏幕下边
        if (tooltipY + boxHeight > CONFIG.Screen.height - 10) {
            tooltipY = debugMouseScreen.y - boxHeight - 10;
        }
        
        ctx.save();
        
        // 背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(tooltipX, tooltipY, boxWidth, boxHeight);
        
        // 边框（根据物体类型选择颜色）
        var borderColor = '#00ffaa';  // 默认青色
        if (objects[0].type === 'door') borderColor = '#ff9900';
        else if (objects[0].type === 'chest') borderColor = '#ffd700';
        else if (objects[0].type === 'key') borderColor = '#ffcc00';
        else if (objects[0].type === 'cover') borderColor = '#ff6600';
        else if (objects[0].type === 'ladder') borderColor = '#4fc3f7';
        else if (objects[0].type === 'evacuation') borderColor = '#00ff00';
        else if (objects[0].type === 'signal') borderColor = '#00ffff';  // 信号发射器：青色
        
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(tooltipX, tooltipY, boxWidth, boxHeight);
        
        // 发光效果
        ctx.shadowColor = borderColor;
        ctx.shadowBlur = 8;
        ctx.strokeRect(tooltipX, tooltipY, boxWidth, boxHeight);
        
        // 文字
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, tooltipX + padding, tooltipY + boxHeight / 2);
        
        ctx.restore();
    }

    /**
     * 渲染地图
     */
    function renderMap() {
        var ppm = CONFIG.Game.pixelsPerMeter;

        // 渲染静态碰撞体（墙壁、地板）
        Physics.getStaticColliders().forEach(function(collider) {
            if (!Camera.isRectInView(collider.x, collider.y, collider.width, collider.height)) {
                return;
            }

            var screen = Camera.worldToScreen(collider.x, collider.y + collider.height);
            var w = collider.width * ppm;
            var h = collider.height * ppm;

            // [霓虹赛博] 墙壁和地板颜色
            var mapColors = CONFIG.CyberStyle && CONFIG.CyberStyle.mapElements;
            if (mapColors && mapColors.enabled) {
                // 使用配置的地图元素颜色
                var elementConfig;
                if (collider.type === 'ground') {
                    elementConfig = mapColors.ground;
                } else if (collider.type === 'wall') {
                    elementConfig = mapColors.wall;
                } else if (collider.type === 'roof') {
                    elementConfig = mapColors.roof;
                } else {
                    elementConfig = mapColors.floor;  // floor 类型
                }
                
                ctx.fillStyle = elementConfig.fill;
                ctx.fillRect(screen.x, screen.y, w, h);
                
                // 边框
                ctx.strokeStyle = elementConfig.stroke;
                ctx.lineWidth = elementConfig.strokeWidth || 2;
                ctx.strokeRect(screen.x, screen.y, w, h);
                
                // 发光效果
                if (mapColors.glowEnabled) {
                    ctx.save();
                    ctx.strokeStyle = mapColors.glowColor;
                    ctx.lineWidth = 1;
                    ctx.shadowColor = mapColors.glowColor;
                    ctx.shadowBlur = mapColors.glowBlur || 5;
                    ctx.strokeRect(screen.x + 1, screen.y + 1, w - 2, h - 2);
                    ctx.restore();
                }
            } else if (CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                // 旧的赛博风格（兼容）
                if (collider.type === 'ground') {
                    ctx.fillStyle = '#1a1a2e';
                } else if (collider.type === 'wall') {
                    ctx.fillStyle = '#12121a';
                } else {
                    ctx.fillStyle = '#16162a';
                }
                ctx.fillRect(screen.x, screen.y, w, h);
                
                ctx.save();
                ctx.strokeStyle = 'rgba(0, 255, 170, 0.3)';
                ctx.lineWidth = 1;
                ctx.shadowColor = '#00ffaa';
                ctx.shadowBlur = 3;
                ctx.strokeRect(screen.x, screen.y, w, h);
                ctx.restore();
            } else {
                // 非赛博风格
                ctx.fillStyle = '#3d3d3d';
                if (collider.type === 'ground') {
                    ctx.fillStyle = '#5d4037';
                } else if (collider.type === 'wall') {
                    ctx.fillStyle = '#424242';
                }
                ctx.fillRect(screen.x, screen.y, w, h);
                
                ctx.strokeStyle = '#222222';
                ctx.lineWidth = 1;
                ctx.strokeRect(screen.x, screen.y, w, h);
            }
        });

        // 渲染梯子
        Physics.getLadderZones().forEach(function(ladder) {
            // 计算抖动偏移（单向梯子被阻止时抖动）
            var shakeOffsetX = 0;
            if (ladder.shakeTimer && ladder.shakeTimer > 0) {
                shakeOffsetX = Math.sin(ladder.shakeTimer * 30) * (ladder.shakeIntensity || 3);
            }
            
            var screen = Camera.worldToScreen(ladder.x - ladder.width / 2, ladder.y + ladder.height);
            var w = ladder.width * ppm;
            var h = ladder.height * ppm;
            
            // 应用抖动偏移
            screen.x += shakeOffsetX;

            // [霓虹赛博] 梯子背景
            var isOneWayUp = ladder.oneWay === 'up';
            var isOneWayDown = ladder.oneWay === 'down';
            if (CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                // 单向向上梯子使用浅红色背景，单向向下使用绿色背景
                if (isOneWayUp) {
                    ctx.fillStyle = 'rgba(255, 100, 100, 0.2)';  // 浅红色
                } else if (isOneWayDown) {
                    ctx.fillStyle = 'rgba(0, 255, 100, 0.15)';   // 绿色
                } else {
                    ctx.fillStyle = 'rgba(255, 170, 0, 0.15)';   // 普通梯子橙色
                }
            } else {
                ctx.fillStyle = CONFIG.Ladder.color;
            }
            ctx.globalAlpha = 0.5;
            ctx.fillRect(screen.x, screen.y, w, h);
            ctx.globalAlpha = 1;

            // [霓虹赛博] 梯子横杆
            ctx.save();
            if (CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                // 单向向上用浅红色，单向向下用绿色，普通用橙色
                var ladderColor;
                if (isOneWayUp) {
                    ladderColor = '#ff6666';  // 浅红色
                } else if (isOneWayDown) {
                    ladderColor = '#00ff66';  // 绿色
                } else {
                    ladderColor = '#ffaa00';  // 橙色
                }
                ctx.strokeStyle = ladderColor;
                ctx.shadowColor = ladderColor;
                ctx.shadowBlur = 5;
            } else {
                ctx.strokeStyle = CONFIG.Ladder.outlineColor;
            }
            ctx.lineWidth = 2;
            var rungs = Math.floor(ladder.height);
            for (var i = 0; i <= rungs; i++) {
                var y = screen.y + (i / rungs) * h;
                ctx.beginPath();
                ctx.moveTo(screen.x, y);
                ctx.lineTo(screen.x + w, y);
                ctx.stroke();
            }

            // 侧边
            ctx.beginPath();
            ctx.moveTo(screen.x, screen.y);
            ctx.lineTo(screen.x, screen.y + h);
            ctx.moveTo(screen.x + w, screen.y);
            ctx.lineTo(screen.x + w, screen.y + h);
            ctx.stroke();
            ctx.restore();
            
            // 单向梯子：渲染箭头标记
            if (isOneWayUp || isOneWayDown) {
                ctx.save();
                var arrowX = screen.x + w / 2;
                var arrowY = screen.y + h / 2;
                var arrowSize = 12;
                
                // 箭头颜色：向上用红色，向下用绿色
                var arrowColor = isOneWayUp ? '#ff6666' : '#00ff66';
                
                // 箭头发光效果
                if (CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                    ctx.shadowColor = arrowColor;
                    ctx.shadowBlur = 8;
                }
                
                ctx.fillStyle = arrowColor;
                ctx.strokeStyle = arrowColor;
                ctx.lineWidth = 3;
                
                if (isOneWayUp) {
                    // 绘制向上箭头 ↑
                    // 箭头主体（三角形）
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY - arrowSize);      // 顶点
                    ctx.lineTo(arrowX - arrowSize * 0.7, arrowY + arrowSize * 0.3);  // 左下
                    ctx.lineTo(arrowX + arrowSize * 0.7, arrowY + arrowSize * 0.3);  // 右下
                    ctx.closePath();
                    ctx.fill();
                    
                    // 箭头杆
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY + arrowSize * 0.3);
                    ctx.lineTo(arrowX, arrowY + arrowSize);
                    ctx.stroke();
                    
                    // 再画一个小箭头在上方增强效果
                    var arrowY2 = arrowY - arrowSize * 1.5;
                    ctx.globalAlpha = 0.6;
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY2 - arrowSize * 0.6);
                    ctx.lineTo(arrowX - arrowSize * 0.5, arrowY2 + arrowSize * 0.2);
                    ctx.lineTo(arrowX + arrowSize * 0.5, arrowY2 + arrowSize * 0.2);
                    ctx.closePath();
                    ctx.fill();
                    ctx.globalAlpha = 1;
                } else {
                    // 绘制向下箭头 ↓
                    // 箭头主体（三角形，指向下）
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY + arrowSize);      // 底点
                    ctx.lineTo(arrowX - arrowSize * 0.7, arrowY - arrowSize * 0.3);  // 左上
                    ctx.lineTo(arrowX + arrowSize * 0.7, arrowY - arrowSize * 0.3);  // 右上
                    ctx.closePath();
                    ctx.fill();
                    
                    // 箭头杆
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY - arrowSize * 0.3);
                    ctx.lineTo(arrowX, arrowY - arrowSize);
                    ctx.stroke();
                    
                    // 再画一个小箭头在下方增强效果
                    var arrowY2Down = arrowY + arrowSize * 1.5;
                    ctx.globalAlpha = 0.6;
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY2Down + arrowSize * 0.6);
                    ctx.lineTo(arrowX - arrowSize * 0.5, arrowY2Down - arrowSize * 0.2);
                    ctx.lineTo(arrowX + arrowSize * 0.5, arrowY2Down - arrowSize * 0.2);
                    ctx.closePath();
                    ctx.fill();
                    ctx.globalAlpha = 1;
                }
                
                ctx.restore();
            }
            
            // ========================================
            // ✅ 锁定梯子：渲染锁图标
            // ========================================
            if (ladder.lockedBy && typeof LadderSystem !== 'undefined' && LadderSystem.isLadderLocked(ladder)) {
                ctx.save();
                var lockX = screen.x + w / 2;
                var lockY = screen.y + h / 2;
                var lockSize = 16;
                
                // 锁的颜色（金色）
                var lockColor = '#ffd700';
                var lockBodyColor = '#b8860b';
                
                // 发光效果
                if (CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                    ctx.shadowColor = lockColor;
                    ctx.shadowBlur = 10;
                }
                
                // 绘制锁身（矩形）
                ctx.fillStyle = lockBodyColor;
                ctx.fillRect(lockX - lockSize * 0.5, lockY, lockSize, lockSize * 0.8);
                
                // 绘制锁身边框
                ctx.strokeStyle = lockColor;
                ctx.lineWidth = 2;
                ctx.strokeRect(lockX - lockSize * 0.5, lockY, lockSize, lockSize * 0.8);
                
                // 绘制锁环（半圆弧）
                ctx.beginPath();
                ctx.arc(lockX, lockY, lockSize * 0.4, Math.PI, 0, false);
                ctx.stroke();
                
                // 绘制锁孔（小圆）
                ctx.fillStyle = '#333';
                ctx.beginPath();
                ctx.arc(lockX, lockY + lockSize * 0.4, lockSize * 0.12, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.restore();
            }
        });

        // 渲染撤离区
        if (Objects.evacuationZone) {
            var evac = Objects.evacuationZone;
            var evacScreen = Camera.worldToScreen(evac.x, evac.y + evac.height);
            var evacW = evac.width * ppm;
            var evacH = evac.height * ppm;
            
            // 检查撤离区是否激活
            var isActive = evac.isActive !== false;  // 默认激活（Level 1）

            // [霓虹赛博] 撤离区发光效果
            if (CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                // 脉冲动画
                var pulse = (Math.sin(Date.now() / 500) + 1) / 2;
                
                ctx.save();
                
                if (isActive) {
                    // 激活状态：蓝色发光
                    ctx.fillStyle = 'rgba(0, 170, 255, ' + (0.15 + pulse * 0.1) + ')';
                    ctx.shadowColor = '#00aaff';
                    ctx.shadowBlur = 20 + pulse * 10;
                } else {
                    // 未激活状态：灰色/红色
                    ctx.fillStyle = 'rgba(100, 100, 100, ' + (0.1 + pulse * 0.05) + ')';
                    ctx.shadowColor = '#ff4444';
                    ctx.shadowBlur = 10 + pulse * 5;
                }
                ctx.fillRect(evacScreen.x, evacScreen.y, evacW, evacH);
                
                ctx.strokeStyle = isActive ? '#00aaff' : '#666666';
                ctx.lineWidth = 3;
                ctx.setLineDash([10, 5]);
                ctx.strokeRect(evacScreen.x, evacScreen.y, evacW, evacH);
                ctx.setLineDash([]);
                
                // 撤离区文字
                ctx.fillStyle = isActive ? '#00ffff' : '#ff6666';
                ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
                ctx.textAlign = 'center';
                if (isActive) {
                    ctx.fillText('⬆ EXTRACT ⬆', evacScreen.x + evacW / 2, evacScreen.y + evacH / 2);
                } else {
                    // 显示信号发射器状态
                    var signalStatus = Loot.getSignalStatus ? Loot.getSignalStatus() : { total: 0, activated: 0 };
                    ctx.fillText('🔒 LOCKED', evacScreen.x + evacW / 2, evacScreen.y + evacH / 2 - 10);
                    ctx.font = '12px ' + CONFIG.UI.fontFamily;
                    ctx.fillText('信号: ' + signalStatus.activated + '/' + signalStatus.total, evacScreen.x + evacW / 2, evacScreen.y + evacH / 2 + 10);
                }
                ctx.restore();
            } else {
                ctx.fillStyle = isActive ? evac.color : 'rgba(100, 100, 100, 0.3)';
                ctx.fillRect(evacScreen.x, evacScreen.y, evacW, evacH);

                ctx.strokeStyle = isActive ? evac.borderColor : '#666666';
                ctx.lineWidth = 3;
                ctx.setLineDash([10, 5]);
                ctx.strokeRect(evacScreen.x, evacScreen.y, evacW, evacH);
                ctx.setLineDash([]);

                // 撤离区文字
                ctx.fillStyle = isActive ? '#ffffff' : '#ff6666';
                ctx.font = 'bold 16px ' + CONFIG.UI.fontFamily;
                ctx.textAlign = 'center';
                if (isActive) {
                    ctx.fillText('🚁 撤离区', evacScreen.x + evacW / 2, evacScreen.y + evacH / 2);
                } else {
                    var signalStatus = Loot.getSignalStatus ? Loot.getSignalStatus() : { total: 0, activated: 0 };
                    ctx.fillText('🔒 撤离区未开启', evacScreen.x + evacW / 2, evacScreen.y + evacH / 2 - 10);
                    ctx.font = '12px ' + CONFIG.UI.fontFamily;
                    ctx.fillText('信号: ' + signalStatus.activated + '/' + signalStatus.total, evacScreen.x + evacW / 2, evacScreen.y + evacH / 2 + 10);
                }
            }
        }

        // 渲染单向平台
        Physics.getOneWayPlatforms().forEach(function(platform) {
            var screen = Camera.worldToScreen(platform.x, platform.y + platform.height);
            var w = platform.width * ppm;
            var h = Math.max(platform.height * ppm, 4);

            ctx.fillStyle = CONFIG.Zones.platform.color;
            ctx.fillRect(screen.x, screen.y, w, h);

            ctx.strokeStyle = CONFIG.Zones.platform.outlineColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(screen.x, screen.y, w, h);
        });

        // 渲染斜坡
        Physics.getSlopeZones().forEach(function(slope) {
            var startScreen = Camera.worldToScreen(slope.startX, slope.startY);
            var endScreen = Camera.worldToScreen(slope.endX, slope.endY);

            ctx.beginPath();
            ctx.moveTo(startScreen.x, startScreen.y);
            ctx.lineTo(endScreen.x, endScreen.y);
            ctx.lineTo(endScreen.x, startScreen.y);
            ctx.closePath();

            ctx.fillStyle = CONFIG.Zones.slope.color;
            ctx.fill();

            ctx.strokeStyle = CONFIG.Zones.slope.outlineColor;
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    }
    
    /**
     * 渲染坐标网格
     * 每1m绘制一条线，每5m标注坐标数字
     */
    function renderCoordinateGrid() {
        if (!self.showGrid) return;
        
        var ppm = CONFIG.Game.pixelsPerMeter;
        var mapConfig = getCurrentMapConfig();
        var mapWidth = mapConfig.dimensions.width;
        var mapHeight = mapConfig.dimensions.height;
        
        var gridConfig = CONFIG.CyberStyle.coordinateGrid;
        var lineColor = gridConfig.lineColor;
        var majorLineColor = gridConfig.majorLineColor;  // 主线颜色（每5m）
        var labelColor = gridConfig.labelColor;
        var labelInterval = gridConfig.labelInterval;
        var labelFont = gridConfig.labelFont;
        
        // 获取摄像机可见区域（只在可见区域内绘制）
        var viewBounds = Camera.getViewBounds();
        
        // 计算可见区域内的网格范围
        var startX = Math.max(0, Math.floor(viewBounds.left));
        var endX = Math.min(mapWidth, Math.ceil(viewBounds.right));
        var startY = Math.max(0, Math.floor(viewBounds.bottom));
        var endY = Math.min(mapHeight, Math.ceil(viewBounds.top));
        
        ctx.save();
        ctx.fillStyle = labelColor;
        ctx.font = labelFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 绘制垂直线（X轴方向，每1m一条）
        for (var x = startX; x <= endX; x++) {
            var screenStart = Camera.worldToScreen(x, startY);
            var screenEnd = Camera.worldToScreen(x, endY);
            
            // 每5m使用主线颜色，其他使用普通颜色
            var isMajor = (x % labelInterval === 0);
            ctx.strokeStyle = isMajor ? majorLineColor : lineColor;
            ctx.lineWidth = isMajor ? 2 : 1;
            
            ctx.beginPath();
            ctx.moveTo(screenStart.x, screenStart.y);
            ctx.lineTo(screenEnd.x, screenEnd.y);
            ctx.stroke();
            
            // 每隔 labelInterval 米标注坐标
            if (isMajor) {
                var labelScreen = Camera.worldToScreen(x, startY);
                ctx.fillText(x + 'm', labelScreen.x, labelScreen.y + 12);
            }
        }
        
        // 绘制水平线（Y轴方向，每1m一条）
        for (var y = startY; y <= endY; y++) {
            var screenStart = Camera.worldToScreen(startX, y);
            var screenEnd = Camera.worldToScreen(endX, y);
            
            // 每5m使用主线颜色，其他使用普通颜色
            var isMajorY = (y % labelInterval === 0);
            ctx.strokeStyle = isMajorY ? majorLineColor : lineColor;
            ctx.lineWidth = isMajorY ? 2 : 1;
            
            ctx.beginPath();
            ctx.moveTo(screenStart.x, screenStart.y);
            ctx.lineTo(screenEnd.x, screenEnd.y);
            ctx.stroke();
            
            // 每隔 labelInterval 米标注坐标
            if (isMajorY) {
                var labelScreen = Camera.worldToScreen(startX, y);
                ctx.fillText(y + 'm', labelScreen.x - 15, labelScreen.y);
            }
        }
        
        ctx.restore();
    }

    /**
     * 渲染钥匙门的像素锁
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} door - 门对象
     * @param {number} x - 门左上角X
     * @param {number} y - 门左上角Y
     * @param {number} w - 门宽度
     * @param {number} h - 门高度
     */
    function renderKeyDoorLock(ctx, door, x, y, w, h) {
        var keyType = door.keyType;
        var keyColors = CONFIG.Loot.key.colors[keyType] || CONFIG.Loot.key.colors.yellow;
        
        // 锁的位置（门的上半部分中央）
        var lockCenterX = x + w / 2;
        var lockCenterY = y + h * 0.35;
        var lockSize = 32;  // 锁的大小
        var pixelSize = lockSize / 8;  // 8x8 像素网格
        
        // 像素锁图案（基于用户参考图）
        // 0=透明, 1=主色(锁体), 2=深色(阴影), 3=高光
        var pattern = [
            [0, 0, 2, 1, 1, 2, 0, 0],
            [0, 2, 1, 0, 0, 1, 2, 0],
            [0, 2, 1, 0, 0, 1, 2, 0],
            [2, 1, 1, 1, 1, 1, 1, 2],
            [2, 1, 1, 1, 1, 1, 1, 2],
            [2, 1, 3, 3, 1, 1, 1, 2],
            [2, 1, 3, 3, 1, 1, 1, 2],
            [2, 2, 2, 2, 2, 2, 2, 2]
        ];
        
        var colorMap = {
            1: keyColors.main,
            2: keyColors.shadow,
            3: keyColors.highlight
        };
        
        ctx.save();
        
        // 发光效果
        ctx.shadowColor = keyColors.glow;
        ctx.shadowBlur = 8 + Math.sin(Date.now() * 0.005) * 3;
        
        // 绘制每个像素
        for (var row = 0; row < 8; row++) {
            for (var col = 0; col < 8; col++) {
                var pixel = pattern[row][col];
                if (pixel === 0) continue;
                
                ctx.fillStyle = colorMap[pixel];
                ctx.fillRect(
                    lockCenterX - lockSize / 2 + col * pixelSize,
                    lockCenterY - lockSize / 2 + row * pixelSize,
                    pixelSize + 0.5,
                    pixelSize + 0.5
                );
            }
        }
        
        // 钥匙孔
        ctx.fillStyle = '#111111';
        ctx.fillRect(
            lockCenterX - pixelSize,
            lockCenterY + pixelSize,
            pixelSize * 2,
            pixelSize * 2
        );
        
        ctx.restore();
        
        // 解锁进度显示（如果正在解锁）
        if (door.keyUnlockProgress > 0) {
            ctx.save();
            
            var progress = door.keyUnlockProgress / door.keyUnlockTime;
            var barWidth = w * 0.8;
            var barHeight = 6;
            var barX = x + w * 0.1;
            var barY = y + h * 0.7;
            
            // 进度条背景
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(barX, barY, barWidth, barHeight);
            
            // 进度条
            ctx.fillStyle = keyColors.main;
            ctx.shadowColor = keyColors.glow;
            ctx.shadowBlur = 5;
            ctx.fillRect(barX, barY, barWidth * progress, barHeight);
            
            // 进度条边框
            ctx.shadowBlur = 0;  // 清除阴影
            ctx.strokeStyle = keyColors.highlight;
            ctx.lineWidth = 1;
            ctx.strokeRect(barX, barY, barWidth, barHeight);
            
            ctx.restore();
        }
    }

    /**
     * 渲染交互物体
     */
    function renderObjects() {
        var ppm = CONFIG.Game.pixelsPerMeter;
        var doorConfig = CONFIG.Door;

        // 渲染门
        Objects.doors.forEach(function(door) {
            if (door.state === CONFIG.DoorState.BROKEN) return;

            var screen = Camera.worldToScreen(door.x - door.width / 2, door.y + door.height);
            var fullW = door.width * ppm;
            var h = door.height * ppm;

            // 获取动画状态
            var anim = null;
            if (typeof Effects !== 'undefined') {
                anim = Effects.getDoorAnimation(door.id);
            }

            // 计算门的显示宽度（旋转动画：开门时变窄）
            var openProgress = 0;
            if (door.state === CONFIG.DoorState.OPEN) {
                openProgress = 1;
            }
            if (anim) {
                if (anim.type === 'opening') {
                    openProgress = anim.progress;
                } else if (anim.type === 'closing') {
                    openProgress = 1 - anim.progress;
                } else if (anim.type === 'open') {
                    openProgress = 1;
                }
            }

            // 旋转门效果：宽度从100%变到20%
            var displayW = fullW * (1 - openProgress * 0.8);
            var offsetX = (fullW - displayW) / 2; // 居中

            // [霓虹赛博] 门框立体效果
            if (typeof CyberEffects !== 'undefined') {
                CyberEffects.renderDoorFrame(ctx, door, screen.x, screen.y, fullW, h);
            } else {
                // 默认门框
                ctx.strokeStyle = doorConfig.frameColor;
                ctx.lineWidth = 3;
                ctx.strokeRect(screen.x - 2, screen.y - 2, fullW + 4, h + 4);
            }

            // 应用门抖动效果
            var shakeOffsetX = 0;
            if (door.shakeTimer > 0) {
                shakeOffsetX = Math.sin(door.shakeTimer * 40) * door.shakeIntensity;
            }
            
            // 门本体颜色
            var doorColor = doorConfig.colors.closed;
            var isCoinDoor = door.doorType === 'coin';
            var isKeyDoor = door.doorType === 'key';
            
            // 金币门使用金色
            if (isCoinDoor && door.isLocked) {
                doorColor = doorConfig.colors.coinDoor;
            }
            // 钥匙门使用对应颜色
            else if (isKeyDoor && door.isLocked) {
                var keyColors = {
                    red: '#8b2222',
                    yellow: '#8b7722',
                    blue: '#22558b'
                };
                doorColor = keyColors[door.keyType] || doorConfig.colors.locked;
            }
            // 普通锁定状态：更深的颜色
            else if (door.isLocked && door.state === CONFIG.DoorState.CLOSED) {
                doorColor = doorConfig.colors.locked;
                
                // 正在解锁时：高亮颜色
                if (door.unlocker || door.unlockProgress > 0) {
                    doorColor = doorConfig.colors.unlocking;
                }
            }
            
            if (openProgress > 0.5) {
                doorColor = doorConfig.colors.open;
            } else if (openProgress > 0) {
                doorColor = doorConfig.colors.opening;
            }

            // 受击闪烁
            if (anim && anim.hitFlash && anim.hitFlash > 0) {
                doorColor = doorConfig.colors.damaged;
            }

            ctx.fillStyle = doorColor;
            ctx.fillRect(screen.x + offsetX + shakeOffsetX, screen.y, displayW, h);
            
            // 钥匙门特殊渲染（像素锁）
            if (isKeyDoor && door.isLocked && openProgress < 0.5) {
                renderKeyDoorLock(ctx, door, screen.x + shakeOffsetX, screen.y, fullW, h);
            }
            
            // 金币门特殊渲染
            if (isCoinDoor && door.isLocked && openProgress < 0.5) {
                // 金色发光边框
                ctx.save();
                ctx.strokeStyle = doorConfig.colors.coinDoorGlow;
                ctx.shadowColor = doorConfig.colors.coinDoorGlow;
                ctx.shadowBlur = 10;
                ctx.lineWidth = 3;
                ctx.strokeRect(screen.x + offsetX + 2, screen.y + 2, displayW - 4, h - 4);
                ctx.restore();
                
                // 显示剩余金币数（门的上半部分）
                ctx.save();
                ctx.fillStyle = doorConfig.colors.coinText;
                ctx.shadowColor = doorConfig.colors.coinDoorGlow;
                ctx.shadowBlur = 8;
                ctx.font = 'bold 28px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(door.coinRemaining + '', screen.x + fullW / 2, screen.y + h * 0.35);
                ctx.restore();
                
                // 金币图标
                ctx.save();
                ctx.fillStyle = '#ffd700';
                ctx.shadowColor = '#ffee00';
                ctx.shadowBlur = 5;
                ctx.beginPath();
                ctx.arc(screen.x + fullW / 2, screen.y + h * 0.65, 8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffff88';
                ctx.beginPath();
                ctx.arc(screen.x + fullW / 2 - 2, screen.y + h * 0.65 - 2, 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            // 普通锁门显示X形封条（排除金币门和钥匙门）
            else if (door.isLocked && openProgress < 0.5 && !isCoinDoor && !isKeyDoor) {
                // X形金属封条
                ctx.save();
                ctx.strokeStyle = doorConfig.sealColor;
                ctx.shadowColor = doorConfig.sealGlow;
                ctx.shadowBlur = 3;
                ctx.lineWidth = 4;
                ctx.lineCap = 'round';
                
                // 封条1：左上到右下
                ctx.beginPath();
                ctx.moveTo(screen.x + offsetX + 5, screen.y + 10);
                ctx.lineTo(screen.x + offsetX + displayW - 5, screen.y + h - 10);
                ctx.stroke();
                
                // 封条2：右上到左下
                ctx.beginPath();
                ctx.moveTo(screen.x + offsetX + displayW - 5, screen.y + 10);
                ctx.lineTo(screen.x + offsetX + 5, screen.y + h - 10);
                ctx.stroke();
                
                // 封条交叉点的铆钉
                ctx.fillStyle = '#666666';
                ctx.beginPath();
                ctx.arc(screen.x + fullW / 2, screen.y + h / 2, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#888888';
                ctx.beginPath();
                ctx.arc(screen.x + fullW / 2 - 1, screen.y + h / 2 - 1, 2, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.restore();
            }

            // 锁图标（仅非金币门且非封条显示时）- 现在用封条代替，所以这里跳过
            // if (door.isLocked && openProgress < 0.5) { ... }

            // 门把手（未锁定且关闭时显示）
            if (!door.isLocked && openProgress < 0.5) {
                ctx.fillStyle = '#ffd54f';
                ctx.beginPath();
                ctx.arc(screen.x + fullW * 0.75, screen.y + h * 0.5, 4, 0, Math.PI * 2);
                ctx.fill();
            }

            // 边框
            ctx.strokeStyle = door.isLocked ? '#ff5722' : '#3e2723';
            ctx.lineWidth = door.isLocked ? 3 : 2;
            ctx.strokeRect(screen.x + offsetX + shakeOffsetX, screen.y, displayW, h);

            // 解锁进度条（正在解锁时或有人在解锁区域）
            // 注意：玩家的解锁状态显示在屏幕上方，这里只显示AI队友的
            var unlockerCount = door.unlockers ? door.unlockers.length : 0;
            var isUnlocking = unlockerCount > 0 || door.unlockProgress > 0;
            
            // 检查解锁者中是否只有AI（不包含玩家）
            var player = Entities.playerEntity;
            var hasPlayerUnlocker = false;
            var aiUnlockerCount = 0;
            if (door.unlockers) {
                for (var ui = 0; ui < door.unlockers.length; ui++) {
                    if (door.unlockers[ui].id === (player ? player.id : '')) {
                        hasPlayerUnlocker = true;
                    } else {
                        aiUnlockerCount++;
                    }
                }
            }
            
            // 只有AI在解锁时才显示门上的进度条（玩家的显示在屏幕上方）
            var showDoorProgress = door.isLocked && isUnlocking && (aiUnlockerCount > 0 || !hasPlayerUnlocker);
            
            if (showDoorProgress) {
                var progressPercent = door.unlockProgress / door.unlockTime;
                var barWidth = fullW + 40;
                var barHeight = 10;
                var barX = screen.x - 20;
                var barY = screen.y - 30;

                // 进度条背景
                ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
                ctx.fillRect(barX, barY, barWidth, barHeight);

                // 进度条
                ctx.fillStyle = unlockerCount > 1 ? '#4caf50' : '#ffc107';  // 多人时显示绿色
                ctx.fillRect(barX, barY, barWidth * progressPercent, barHeight);

                // 进度条边框
                ctx.strokeStyle = unlockerCount > 1 ? '#81c784' : '#ff9800';
                ctx.lineWidth = 2;
                ctx.strokeRect(barX, barY, barWidth, barHeight);

                // 解锁文字
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 12px Arial';
                ctx.textAlign = 'center';
                
                var remainTime = Math.ceil((door.unlockTime - door.unlockProgress) / Math.max(1, unlockerCount));
                var statusText = '解锁中';
                
                if (unlockerCount > 1) {
                    statusText = '协力解锁 x' + unlockerCount;
                }
                
                ctx.fillText(statusText + ' ' + remainTime + 's', screen.x + fullW / 2, barY - 5);
                
                // 显示解锁区域（半透明矩形，门两侧）
                ctx.save();
                ctx.globalAlpha = 0.15;
                ctx.fillStyle = '#ffc107';
                var zoneRadius = door.unlockZoneRadius * ppm;
                // 矩形区域：门两侧各 zoneRadius 宽度
                ctx.fillRect(screen.x - zoneRadius, screen.y - 10, fullW + zoneRadius * 2, h + 20);
                ctx.restore();
            }

            // HP条（如果受损）
            if (door.hp < door.maxHp) {
                var hpPercent = door.hp / door.maxHp;
                var hpBarY = door.isLocked && door.unlockProgress > 0 ? screen.y - 40 : screen.y - 12;
                ctx.fillStyle = '#333333';
                ctx.fillRect(screen.x, hpBarY, fullW, 6);
                ctx.fillStyle = Utils.getHpColor(hpPercent);
                ctx.fillRect(screen.x, hpBarY, fullW * hpPercent, 6);
            }

            // 开启状态指示（门开时显示虚线通道）
            if (openProgress > 0.7) {
                ctx.setLineDash([4, 4]);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.lineWidth = 1;
                ctx.strokeRect(screen.x, screen.y, fullW, h);
                ctx.setLineDash([]);
            }
        });

        // 渲染活板门
        Objects.trapdoors.forEach(function(trapdoor) {
            if (trapdoor.state === CONFIG.DoorState.BROKEN) return;

            var screen = Camera.worldToScreen(trapdoor.x, trapdoor.y + trapdoor.height);
            var w = trapdoor.width * ppm;
            var h = trapdoor.height * ppm;

            var color = trapdoor.state === CONFIG.DoorState.OPEN ?
                trapdoor.colors.open : trapdoor.colors.closed;

            ctx.fillStyle = color;
            ctx.fillRect(screen.x, screen.y, w, h);

            // HP条（如果受损）
            if (trapdoor.hp < trapdoor.maxHp) {
                var hpPercent = trapdoor.hp / trapdoor.maxHp;
                ctx.fillStyle = '#333333';
                ctx.fillRect(screen.x, screen.y - 8, w, 5);
                ctx.fillStyle = Utils.getHpColor(hpPercent);
                ctx.fillRect(screen.x, screen.y - 8, w * hpPercent, 5);
            }

            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
            ctx.strokeRect(screen.x, screen.y, w, h);
        });

        // 渲染掩体
        Objects.covers.forEach(function(cover) {
            renderCover(ctx, cover, ppm);
        });
        
        // 渲染掉落物和宝箱
        if (typeof Loot !== 'undefined') {
            Loot.render(ctx);
        }
    }

    /**
     * 渲染掩体（科幻能量盾风格）
     */
    function renderCover(ctx, cover, ppm) {
        var screen = Camera.worldToScreen(cover.x - cover.width / 2, cover.y + cover.height);
        var w = cover.width * ppm;
        var h = cover.height * ppm;
        var colors = cover.colors;
        
        ctx.save();
        
        // 根据状态选择颜色
        var mainColor = colors.healthy;
        var glowIntensity = 15;
        
        if (cover.isDebris) {
            mainColor = colors.debris;
            glowIntensity = 0;
        } else if (cover.state === 'critical') {
            mainColor = colors.critical;
            glowIntensity = 20;
        } else if (cover.state === 'damaged') {
            mainColor = colors.damaged;
            glowIntensity = 12;
        }
        
        // 发光效果（非残骸状态）
        if (!cover.isDebris) {
            ctx.shadowColor = colors.glow;
            ctx.shadowBlur = glowIntensity + Math.sin(cover.animTimer * 3) * 5;
        }
        
        // 主体
        if (cover.isDebris) {
            // 残骸：虚线轮廓
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = mainColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(screen.x, screen.y, w, h);
            ctx.setLineDash([]);
            
            // 残骸碎片效果
            ctx.fillStyle = 'rgba(100, 80, 60, 0.3)';
            ctx.fillRect(screen.x + 5, screen.y + h * 0.3, w * 0.3, h * 0.4);
            ctx.fillRect(screen.x + w * 0.5, screen.y + h * 0.2, w * 0.4, h * 0.5);
        } else {
            // 能量盾效果
            // 底层：半透明填充
            ctx.fillStyle = colors.shield;
            ctx.fillRect(screen.x, screen.y, w, h);
            
            // 能量波纹
            var waveOffset = (Date.now() / 500) % 1;
            ctx.strokeStyle = 'rgba(255, 200, 100, 0.5)';
            ctx.lineWidth = 2;
            for (var i = 0; i < 3; i++) {
                var waveY = screen.y + h * ((waveOffset + i * 0.33) % 1);
                ctx.beginPath();
                ctx.moveTo(screen.x, waveY);
                ctx.lineTo(screen.x + w, waveY);
                ctx.stroke();
            }
            
            // 边框
            ctx.strokeStyle = mainColor;
            ctx.lineWidth = 3;
            ctx.strokeRect(screen.x, screen.y, w, h);
            
            // 顶部装饰（能量发射器）
            ctx.fillStyle = mainColor;
            ctx.fillRect(screen.x + w * 0.4, screen.y - 5, w * 0.2, 8);
        }
        
        // HP条（如果受损且非残骸）
        if (cover.hp < cover.maxHp) {
            var hpPercent = cover.hp / cover.maxHp;
            var barY = screen.y - 15;
            
            // 背景
            ctx.fillStyle = '#333333';
            ctx.fillRect(screen.x, barY, w, 6);
            
            // HP
            ctx.fillStyle = Utils.getHpColor(hpPercent);
            ctx.fillRect(screen.x, barY, w * hpPercent, 6);
            
            // 边框
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
            ctx.strokeRect(screen.x, barY, w, 6);
        }
        
        // 修复指示（如果正在被修复）
        if (cover.isBeingRepaired) {
            ctx.fillStyle = '#00ff00';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('修复中...', screen.x + w / 2, screen.y - 25);
        }
        
        ctx.restore();
    }

    // ========================================
    // 角色外观渲染函数
    // ========================================
    
    /**
     * 渲染人类角色：玩家金黄色 + 队友青绿色 + 头盔 + 醒目倒三角
     */
    function renderHumanEntity(ctx, x, y, w, h, entity, glowColor, isFlashing, flashAlpha) {
        var leftX = x - w / 2;
        var pulse = (Math.sin(Date.now() / 200) + 1) / 2;  // 脉动效果
        var isPlayer = entity.isPlayerControlled;
        
        // 玩家用金黄色，队友用青绿色
        var bodyColor = isPlayer ? '#ffdd00' : '#00ffcc';
        var helmetColor = isPlayer ? '#ffaa00' : '#00aa88';
        var outlineColor = isPlayer ? '#cc9900' : '#00aa88';
        var currentGlowColor = isPlayer ? '#ffdd00' : '#00ffaa';
        
        ctx.save();
        
        // 发光效果
        ctx.shadowColor = currentGlowColor;
        ctx.shadowBlur = 15;
        
        // 身体（圆角矩形）
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        var radius = 5;
        ctx.roundRect(leftX, y, w, h, radius);
        ctx.fill();
        
        // 头盔轮廓（顶部弧形）
        ctx.fillStyle = helmetColor;
        ctx.beginPath();
        ctx.ellipse(x, y + 5, w / 2 + 2, 8, 0, Math.PI, 0);
        ctx.fill();
        
        // 描边
        ctx.strokeStyle = isFlashing ? '#ffffff' : outlineColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(leftX, y, w, h, radius);
        ctx.stroke();
        
        // 命中闪白
        if (isFlashing) {
            ctx.fillStyle = 'rgba(255, 255, 255, ' + flashAlpha + ')';
            ctx.beginPath();
            ctx.roundRect(leftX, y, w, h, radius);
            ctx.fill();
        }
        
        // 眼睛（白色方形）
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 8, y + h * 0.2, 5, 5);
        ctx.fillRect(x + 3, y + h * 0.2, 5, 5);
        
        ctx.restore();
    }
    
    /**
     * 渲染怪物玩家：品红渐变 + 双角 + 利爪 + 脉动
     */
    function renderMonsterPlayerEntity(ctx, x, y, w, h, entity, glowColor, isFlashing, flashAlpha) {
        var leftX = x - w / 2;
        var pulse = (Math.sin(Date.now() / 300) + 1) / 2;
        
        ctx.save();
        
        // 脉动发光效果
        if (glowColor) {
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 15 + pulse * 10;
        }
        
        // 渐变填充
        var gradient = ctx.createLinearGradient(leftX, y, leftX, y + h);
        gradient.addColorStop(0, '#ff0066');
        gradient.addColorStop(0.5, '#cc0055');
        gradient.addColorStop(1, '#990044');
        ctx.fillStyle = gradient;
        ctx.fillRect(leftX, y, w, h);
        
        // 头顶双角
        ctx.fillStyle = '#ff3366';
        // 左角
        ctx.beginPath();
        ctx.moveTo(leftX + 5, y);
        ctx.lineTo(leftX - 5, y - 15);
        ctx.lineTo(leftX + 15, y);
        ctx.closePath();
        ctx.fill();
        // 右角
        ctx.beginPath();
        ctx.moveTo(leftX + w - 5, y);
        ctx.lineTo(leftX + w + 5, y - 15);
        ctx.lineTo(leftX + w - 15, y);
        ctx.closePath();
        ctx.fill();
        
        // 利爪（底部两侧）
        ctx.fillStyle = '#ff6688';
        // 左爪
        ctx.beginPath();
        ctx.moveTo(leftX, y + h);
        ctx.lineTo(leftX - 8, y + h + 10);
        ctx.lineTo(leftX + 5, y + h);
        ctx.closePath();
        ctx.fill();
        // 右爪
        ctx.beginPath();
        ctx.moveTo(leftX + w, y + h);
        ctx.lineTo(leftX + w + 8, y + h + 10);
        ctx.lineTo(leftX + w - 5, y + h);
        ctx.closePath();
        ctx.fill();
        
        // 描边
        ctx.strokeStyle = isFlashing ? '#ffffff' : entity.outlineColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(leftX, y, w, h);
        
        // 命中闪白
        if (isFlashing) {
            ctx.fillStyle = 'rgba(255, 255, 255, ' + flashAlpha + ')';
            ctx.fillRect(leftX, y, w, h);
        }
        
        // 红色发光眼睛
        ctx.fillStyle = '#ff0000';
        ctx.shadowColor = '#ff0000';
        ctx.shadowBlur = 8;
        ctx.fillRect(x - 10, y + h * 0.2, 6, 6);
        ctx.fillRect(x + 4, y + h * 0.2, 6, 6);
        
        ctx.restore();
    }
    
    /**
     * 渲染杂兵：深紫条纹 + 单角 + 残破边缘
     * 转化僵尸有特殊效果：保留原色但变暗 + 污染效果 + 红色倒三角眼睛
     */
    function renderMinionEntity(ctx, x, y, w, h, entity, glowColor, isFlashing, flashAlpha) {
        var leftX = x - w / 2;
        var isTransformed = entity.isTransformed;  // 是否为转化僵尸
        
        ctx.save();
        
        // 发光效果
        if (glowColor) {
            ctx.shadowColor = isTransformed ? '#ff3333' : glowColor;  // 转化僵尸用红色发光
            ctx.shadowBlur = 10;
        }
        
        // 基础填充（转化僵尸使用原色但变暗）
        if (isTransformed && entity.originalHumanColor) {
            // 将原色变暗（混合黑色）
            ctx.fillStyle = darkenColor(entity.originalHumanColor, 0.4);
        } else {
            ctx.fillStyle = entity.color;
        }
        ctx.fillRect(leftX, y, w, h);
        
        // 条纹效果
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        var stripeWidth = 4;
        for (var sy = 0; sy < h; sy += stripeWidth * 2) {
            ctx.fillRect(leftX, y + sy, w, stripeWidth);
        }
        
        // 转化僵尸：污染效果（紫绿色斑点）
        if (isTransformed) {
            ctx.fillStyle = 'rgba(128, 0, 255, 0.3)';  // 紫色污染
            ctx.fillRect(leftX + 2, y + h * 0.3, w * 0.4, h * 0.2);
            ctx.fillStyle = 'rgba(0, 255, 128, 0.2)';  // 绿色污染
            ctx.fillRect(leftX + w * 0.5, y + h * 0.5, w * 0.4, h * 0.3);
        }
        
        // 单角（头顶中央）- 转化僵尸用红色
        ctx.fillStyle = isTransformed ? '#ff3333' : '#aa44ff';
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x, y - 12);
        ctx.lineTo(x + 5, y);
        ctx.closePath();
        ctx.fill();
        
        // 残破边缘效果（右侧锯齿）
        ctx.fillStyle = '#1a1a2e';  // 背景色模拟缺口
        var jaggedSize = 4;
        for (var jy = y + 10; jy < y + h - 10; jy += 15) {
            ctx.beginPath();
            ctx.moveTo(leftX + w, jy);
            ctx.lineTo(leftX + w + jaggedSize, jy + 5);
            ctx.lineTo(leftX + w, jy + 10);
            ctx.closePath();
            ctx.fill();
        }
        
        // 描边
        ctx.strokeStyle = isFlashing ? '#ffffff' : (isTransformed ? '#aa2222' : entity.outlineColor);
        ctx.lineWidth = 2;
        ctx.strokeRect(leftX, y, w, h);
        
        // 命中闪白
        if (isFlashing) {
            ctx.fillStyle = 'rgba(255, 255, 255, ' + flashAlpha + ')';
            ctx.fillRect(leftX, y, w, h);
        }
        
        // 眼睛
        if (isTransformed) {
            // 转化僵尸：红色倒三角眼睛 + 发光
            ctx.fillStyle = '#ff3333';
            ctx.shadowColor = '#ff3333';
            ctx.shadowBlur = 8;
            // 左眼（倒三角）
            ctx.beginPath();
            ctx.moveTo(x - 8, y + h * 0.2);
            ctx.lineTo(x - 4, y + h * 0.2);
            ctx.lineTo(x - 6, y + h * 0.3);
            ctx.closePath();
            ctx.fill();
            // 右眼（倒三角）
            ctx.beginPath();
            ctx.moveTo(x + 4, y + h * 0.2);
            ctx.lineTo(x + 8, y + h * 0.2);
            ctx.lineTo(x + 6, y + h * 0.3);
            ctx.closePath();
            ctx.fill();
        } else {
            // 普通杂兵：紫色方形眼睛
            ctx.fillStyle = '#ff00ff';
            ctx.shadowColor = '#ff00ff';
            ctx.shadowBlur = 5;
            ctx.fillRect(x - 6, y + h * 0.25, 4, 4);
            ctx.fillRect(x + 2, y + h * 0.25, 4, 4);
        }
        
        ctx.restore();
    }
    
    /**
     * 将颜色变暗
     * @param {string} color - 十六进制颜色
     * @param {number} factor - 变暗系数 (0-1, 越小越暗)
     */
    function darkenColor(color, factor) {
        // 解析十六进制颜色
        var hex = color.replace('#', '');
        var r = parseInt(hex.substring(0, 2), 16);
        var g = parseInt(hex.substring(2, 4), 16);
        var b = parseInt(hex.substring(4, 6), 16);
        
        // 变暗
        r = Math.floor(r * factor);
        g = Math.floor(g * factor);
        b = Math.floor(b * factor);
        
        // 转回十六进制
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    /**
     * 渲染实体
     */
    function renderEntities() {
        var ppm = CONFIG.Game.pixelsPerMeter;
        
        // 计算人类的视觉偏移（仅用于渲染，不影响逻辑位置）
        var humanVisualOffsets = calculateHumanVisualOffsets();

        // 渲染函数
        function renderEntity(entity, visualOffsetX) {
            // 允许渲染存活和转化中的实体
            if (entity.state !== CONFIG.EntityState.ALIVE && 
                entity.state !== CONFIG.EntityState.TRANSFORMING) return;
            
            // 应用视觉偏移（默认为0）
            visualOffsetX = visualOffsetX || 0;
            
            // [F. 射手后座表现] 应用后座偏移
            var recoilOffset = (entity.recoilOffset || 0) * ppm;

            var screen = Camera.worldToScreen(entity.x, entity.y + entity.height);
            screen.x += visualOffsetX + recoilOffset;  // 应用视觉偏移和后座偏移
            var w = entity.width * ppm;
            var h = entity.height * ppm;

            // 检查命中闪白
            var isFlashing = false;
            var flashAlpha = 0;
            if (typeof Effects !== 'undefined') {
                flashAlpha = Effects.getHitFlashAlpha(entity.id);
                isFlashing = flashAlpha > 0;
            }
            
            // 检查复活闪烁效果
            var isRespawnFlashing = entity.respawnFlash && entity.respawnFlash > 0;

            // [霓虹赛博] 获取发光颜色
            var glowColor = null;
            if (typeof CyberEffects !== 'undefined' && CONFIG.CyberStyle && CONFIG.CyberStyle.enabled) {
                glowColor = CyberEffects.getEntityGlowColor(entity);
            }

            // 复活闪烁：半透明效果
            if (isRespawnFlashing) {
                ctx.globalAlpha = 0.3 + Math.sin(entity.respawnFlash * 20) * 0.3 + 0.4;
            }
            
            // ========================================
            // 根据实体类型绘制不同的外观
            // ========================================
            
            // 使用火柴人渲染（如果可用）
            if (typeof StickFigure !== 'undefined' && entity.animState) {
                // 计算脚底屏幕位置
                var footScreenY = screen.y + h;  // 脚底Y坐标
                
                // 确定渲染颜色：人类区分玩家（金黄）和队友AI（青绿）
                var renderColor = entity.color;
                if (entity.type === 'human') {
                    renderColor = entity.isPlayerControlled ? '#ffdd00' : '#00ffcc';
                }
                
                StickFigure.render(ctx, screen.x, footScreenY, entity.animState, {
                    color: renderColor,
                    glowColor: glowColor,
                    type: entity.type,
                    hasGun: entity.type === 'human',
                    flashWhite: isFlashing,
                    glow: glowColor !== null,
                    isPlayer: entity.isPlayerControlled
                });
            } else {
                // 降级到方块渲染
                if (entity.type === 'human') {
                    renderHumanEntity(ctx, screen.x, screen.y, w, h, entity, glowColor, isFlashing, flashAlpha);
                } else if (entity.type === 'monsterPlayer') {
                    renderMonsterPlayerEntity(ctx, screen.x, screen.y, w, h, entity, glowColor, isFlashing, flashAlpha);
                } else if (entity.type === 'minion') {
                    renderMinionEntity(ctx, screen.x, screen.y, w, h, entity, glowColor, isFlashing, flashAlpha);
                }
            }
            
            // 复活闪烁：白色叠加
            if (isRespawnFlashing) {
                ctx.fillStyle = 'rgba(255, 255, 255, ' + (entity.respawnFlash * 0.5) + ')';
                ctx.fillRect(screen.x - w / 2, screen.y, w, h);
            }
            
            // 转化中特效（紫绿色光芒 + 抖动）
            if (entity.state === CONFIG.EntityState.TRANSFORMING) {
                var transformProgress = 1 - (entity.transformTimer || 0);  // 0 到 1
                var pulse = Math.sin(Date.now() / 100) * 0.3 + 0.7;
                
                // 紫色光芒
                ctx.fillStyle = 'rgba(128, 0, 255, ' + (0.3 * pulse * transformProgress) + ')';
                ctx.fillRect(screen.x - w / 2 - 5, screen.y - 5, w + 10, h + 10);
                
                // 绿色光芒
                ctx.fillStyle = 'rgba(0, 255, 128, ' + (0.2 * pulse * transformProgress) + ')';
                ctx.fillRect(screen.x - w / 2 - 3, screen.y - 3, w + 6, h + 6);
                
                // 上升的粒子效果（简单模拟）
                ctx.fillStyle = 'rgba(255, 0, 128, ' + (0.5 * pulse) + ')';
                for (var pi = 0; pi < 3; pi++) {
                    var particleY = screen.y + h - (transformProgress * h * 1.5) - pi * 15;
                    var particleX = screen.x + Math.sin(Date.now() / 200 + pi) * 10;
                    ctx.beginPath();
                    ctx.arc(particleX, particleY, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            
            // 确保透明度恢复
            ctx.globalAlpha = 1.0;

            // 朝向/视线指示（小三角）
            var lookDir = entity.lookDirection || entity.facingDirection;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            if (lookDir > 0) {
                ctx.moveTo(screen.x + w / 2, screen.y + h * 0.4);
                ctx.lineTo(screen.x + w / 2 + 8, screen.y + h * 0.5);
                ctx.lineTo(screen.x + w / 2, screen.y + h * 0.6);
            } else {
                ctx.moveTo(screen.x - w / 2, screen.y + h * 0.4);
                ctx.lineTo(screen.x - w / 2 - 8, screen.y + h * 0.5);
                ctx.lineTo(screen.x - w / 2, screen.y + h * 0.6);
            }
            ctx.fill();

            // 玩家控制标识（仅玩家控制的角色显示额外标记）
            if (entity.isPlayerControlled && entity.type !== 'human') {
                ctx.save();
                ctx.fillStyle = '#00ffaa';
                ctx.shadowColor = '#00ffaa';
                ctx.shadowBlur = 10;
                ctx.font = 'bold 12px ' + CONFIG.UI.fontFamily;
                ctx.textAlign = 'center';
                ctx.fillText('▼ YOU', screen.x, screen.y - 5);
                ctx.restore();
            }

            // 玩家编号标签（仅AI人类显示，赛博风格）
            if (entity.isAI && entity.type === 'human') {
                // 计算玩家编号（根据在humans数组中的位置）
                var playerIndex = Entities.humans.indexOf(entity) + 1;
                renderPlayerLabel(ctx, screen.x, screen.y - 35, entity, playerIndex);
            }

            // HP条
            UI.renderEntityHP(ctx, entity);
        }

        // 渲染杂兵
        Entities.minions.forEach(function(entity) {
            renderEntity(entity, 0);
        });

        // 渲染怪物玩家
        Entities.monsterPlayers.forEach(function(entity) {
            renderEntity(entity, 0);
        });

        // 渲染人类（应用视觉偏移）
        Entities.humans.forEach(function(entity) {
            var offsetX = humanVisualOffsets[entity.id] || 0;
            renderEntity(entity, offsetX);
        });
    }
    
    /**
     * 计算人类的视觉偏移
     * 当多个人类在同一位置时，在视觉上错开显示
     */
    function calculateHumanVisualOffsets() {
        var offsets = {};
        var ppm = CONFIG.Game.pixelsPerMeter;
        var overlapThreshold = 1.0;  // 重叠检测阈值（米）
        var offsetStep = 15;         // 视觉偏移步长（像素）
        
        var aliveHumans = Entities.getAliveHumans();
        
        // 按X坐标排序
        aliveHumans.sort(function(a, b) {
            return a.x - b.x;
        });
        
        // 检测重叠并分配偏移
        for (var i = 0; i < aliveHumans.length; i++) {
            var human = aliveHumans[i];
            offsets[human.id] = 0;
            
            // 统计在同一位置的人类数量和当前索引
            var overlapCount = 0;
            var myIndex = 0;
            
            for (var j = 0; j < aliveHumans.length; j++) {
                var other = aliveHumans[j];
                var dx = Math.abs(human.x - other.x);
                var dy = Math.abs(human.y - other.y);
                
                // 同一层且位置接近
                if (dx < overlapThreshold && dy < 1.5) {
                    if (j < i) myIndex++;
                    overlapCount++;
                }
            }
            
            // 如果有重叠，计算偏移
            if (overlapCount > 1) {
                // 让重叠的人类在视觉上左右错开
                var centerOffset = (overlapCount - 1) / 2;
                offsets[human.id] = (myIndex - centerOffset) * offsetStep;
            }
        }
        
        return offsets;
    }

    /**
     * 渲染玩家编号标签（赛博霓虹风格）
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} x - 屏幕X坐标
     * @param {number} y - 屏幕Y坐标（角色顶部）
     * @param {Object} entity - 实体对象
     * @param {number} playerIndex - 玩家编号（从1开始）
     */
    function renderPlayerLabel(ctx, x, y, entity, playerIndex) {
        // 玩家自己（P-01）不显示标签
        if (entity.isPlayerControlled) return;
        
        // 位置：下降0.25米（8像素）
        var ppm = CONFIG.Game.pixelsPerMeter || 32;
        var labelY = y - 12 + (0.25 * ppm);  // 向下偏移0.25米
        var time = Date.now() / 1000;
        
        // 编号文字
        var indexStr = playerIndex < 10 ? '0' + playerIndex : '' + playerIndex;
        var labelText = 'P-' + indexStr;
        
        // 状态文字映射
        var stateTextMap = {
            aiming: { text: '攻击中', color: '#ff6666' },
            covering: { text: '掩护中', color: '#66ccff' },
            fleeing: { text: '撤退中', color: '#cc99ff' },
            waiting: { text: '等待中', color: '#ffcc66' },
            climbing: { text: '攀爬中', color: '#99ff99' },
            unlocking: { text: '开门中', color: '#ffff66' },
            alert: { text: '警戒中', color: '#ffcc66' }
            // safe 状态不显示文字
        };
        
        var stateInfo = entity.aiStateIcon ? stateTextMap[entity.aiState] : null;
        
        ctx.save();
        
        // === 故障效果计算 ===
        var glitchOffset = 0;
        var showGlitch = false;
        var glitchIntensity = Math.sin(time * 3 + playerIndex) * 0.5 + 0.5;
        
        // 中等概率出现故障效果
        if (Math.random() < 0.03 * glitchIntensity) {
            showGlitch = true;
            glitchOffset = (Math.random() - 0.5) * 4;
        }
        
        // === 扫描线效果 ===
        var scanlineAlpha = 0;
        var scanlineY = (time * 50) % 30;
        if (Math.abs(scanlineY - 15) < 3) {
            scanlineAlpha = 0.3;
        }
        
        // === 绘制编号（霓虹青色） ===
        ctx.font = 'bold 20px ' + CONFIG.UI.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 发光效果
        ctx.shadowColor = '#00ffcc';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#00ffcc';
        
        // X轴偏移量（0.15米 ≈ 5像素）
        var labelOffsetX = -0.15 * ppm;  // 编号向左
        var stateOffsetX = 0.15 * ppm;   // 状态向右
        
        // 故障偏移层（红色）
        if (showGlitch) {
            ctx.fillStyle = 'rgba(255, 0, 100, 0.7)';
            ctx.fillText(labelText, x + glitchOffset + labelOffsetX + 1, labelY);
            ctx.fillStyle = '#00ffcc';
        }
        
        // 主文字
        ctx.fillText(labelText, x + glitchOffset + labelOffsetX, labelY);
        
        // === 绘制状态文字 ===
        if (stateInfo) {
            var labelWidth = ctx.measureText(labelText).width;
            var stateX = x + labelWidth / 2 + 4 + glitchOffset + stateOffsetX;
            
            ctx.font = '18px ' + CONFIG.UI.fontFamily;
            ctx.fillStyle = stateInfo.color;
            ctx.shadowColor = stateInfo.color;
            ctx.shadowBlur = 6;
            
            // 状态文字也有轻微故障
            if (showGlitch) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.fillText(stateInfo.text, stateX + 1, labelY);
                ctx.fillStyle = stateInfo.color;
            }
            
            ctx.fillText(stateInfo.text, stateX, labelY);
        }
        
        // === 扫描线叠加 ===
        if (scanlineAlpha > 0) {
            ctx.fillStyle = 'rgba(0, 255, 204, ' + scanlineAlpha + ')';
            ctx.fillRect(x - 30, labelY - 5 + scanlineY - 15, 60, 1);
        }
        
        ctx.restore();
    }

    // ========================================
    // 事件处理
    // ========================================

    // 调试用：鼠标世界坐标和屏幕坐标
    var debugMouseWorld = { x: 0, y: 0 };
    var debugMouseScreen = { x: 0, y: 0 };
    
    function handleClick(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleX = CONFIG.Screen.width / rect.width;
        var scaleY = CONFIG.Screen.height / rect.height;
        var x = (e.clientX - rect.left) * scaleX;
        var y = (e.clientY - rect.top) * scaleY;

        processClick(x, y);
    }

    function handleTouch(e) {
        e.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var scaleX = CONFIG.Screen.width / rect.width;
        var scaleY = CONFIG.Screen.height / rect.height;
        var touch = e.touches[0];
        var x = (touch.clientX - rect.left) * scaleX;
        var y = (touch.clientY - rect.top) * scaleY;

        processClick(x, y);
    }
    
    function handleMouseMove(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleX = CONFIG.Screen.width / rect.width;
        var scaleY = CONFIG.Screen.height / rect.height;
        var screenX = (e.clientX - rect.left) * scaleX;
        var screenY = (e.clientY - rect.top) * scaleY;
        
        // 始终保存屏幕坐标（用于 tooltip）
        debugMouseScreen.x = screenX;
        debugMouseScreen.y = screenY;
        
        // 始终转换为世界坐标（用于 tooltip）
        var world;
        if (Camera.devMode) {
            // Dev模式下：考虑缩放
            var zoom = Camera.devZoom;
            var centerX = CONFIG.Screen.width / 2;
            var centerY = CONFIG.Screen.height / 2;
            
            // 反向计算：先去除缩放变换
            var unscaledX = centerX + (screenX - centerX) / zoom;
            var unscaledY = centerY + (screenY - centerY) / zoom;
            
            world = Camera.screenToWorld(unscaledX, unscaledY);
        } else {
            world = Camera.screenToWorld(screenX, screenY);
        }
        debugMouseWorld.x = world.x;
        debugMouseWorld.y = world.y;
        
        // 数值编辑器鼠标移动
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen()) {
            ConfigEditor.handleMouseMove(screenX, screenY);
            return;
        }
        
        // Dev模式拖动
        if (Camera.isDevDragging()) {
            Camera.updateDevDrag(screenX, screenY);
            return;
        }
    }
    
    function handleMouseDown(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleX = CONFIG.Screen.width / rect.width;
        var scaleY = CONFIG.Screen.height / rect.height;
        var screenX = (e.clientX - rect.left) * scaleX;
        var screenY = (e.clientY - rect.top) * scaleY;
        
        // 数值编辑器鼠标按下
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen()) {
            ConfigEditor.handleMouseDown(screenX, screenY);
            return;
        }
        
        // Dev模式开始拖动
        if (Camera.devMode) {
            Camera.startDevDrag(screenX, screenY);
        }
    }
    
    function handleMouseUp(e) {
        var rect = canvas.getBoundingClientRect();
        var scaleX = CONFIG.Screen.width / rect.width;
        var scaleY = CONFIG.Screen.height / rect.height;
        var screenX = (e.clientX - rect.left) * scaleX;
        var screenY = (e.clientY - rect.top) * scaleY;
        
        // Dev模式结束拖动
        if (Camera.isDevDragging()) {
            Camera.endDevDrag();
        }
        
        // 数值编辑器鼠标释放
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen()) {
            ConfigEditor.handleMouseUp(screenX, screenY);
        }
    }
    
    function handleWheel(e) {
        // 数值编辑器滚轮滚动
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen()) {
            e.preventDefault();
            ConfigEditor.handleWheel(e.deltaY);
            return;
        }
        
        // Dev模式下滚轮缩放视角
        if (Camera.devMode) {
            e.preventDefault();
            // deltaY > 0 表示向下滚动（缩小），< 0 表示向上滚动（放大）
            var delta = e.deltaY > 0 ? -1 : 1;
            Camera.handleDevZoom(delta);
        }
    }

    function processClick(x, y) {
        // 数值编辑器处于打开状态时，由编辑器处理所有点击
        if (typeof ConfigEditor !== 'undefined' && ConfigEditor.isOpen()) {
            // 点击已经在 handleMouseDown 中处理
            return;
        }
        
        // 游戏进行中检测开发者按钮点击
        if (self.state === CONFIG.GameState.PLAYING) {
            // 检测暂停按钮
            if (UI.checkPauseButtonClick(x, y)) {
                self.togglePause();
                return;
            }
            // 检测网格按钮
            if (UI.checkGridButtonClick(x, y)) {
                self.toggleGrid();
                return;
            }
            // 检测DEV按钮 - 进入Dev模式自动暂停，退出时自动恢复
            if (UI.checkDevButtonClick(x, y)) {
                var wasDevMode = Camera.devMode;
                Camera.toggleDevMode();
                // 进入Dev模式时自动暂停
                if (!wasDevMode && Camera.devMode) {
                    self.isPaused = true;
                }
                // 退出Dev模式时自动恢复
                if (wasDevMode && !Camera.devMode) {
                    self.isPaused = false;
                }
                return;
            }
            
            // Dev模式下：点击物体传送玩家到该物体所在房间
            if (Camera.devMode) {
                var objectsUnderMouse = getObjectsUnderMouse();
                if (objectsUnderMouse.length > 0) {
                    var targetObject = objectsUnderMouse[0];
                    teleportPlayerToObject(targetObject);
                    return;
                }
            }
        }
        
        switch (self.state) {
            case CONFIG.GameState.MENU:
                var menuBtn = UI.checkMenuClick(x, y);
                if (menuBtn === 'start') {
                    // 开始游戏 → 直接进入关卡2（主关卡）
                    CONFIG.Levels.currentLevel = 2;
                    // 直接进入病毒大逃杀（Level 2）的阵营选择
                    CONFIG.Levels.currentLevel = 2;
                    console.log('[Game] 开始游戏 - 进入阵营选择（病毒大逃杀）');
                    self.state = CONFIG.GameState.FACTION_SELECT;
                } else if (menuBtn === 'config_editor') {
                    // 数值编辑器
                    if (typeof ConfigEditor !== 'undefined') {
                        ConfigEditor.open();
                        console.log('[Game] 打开数值编辑器');
                    }
                }
                break;

            case CONFIG.GameState.LEVEL_SELECT:
                var levelResult = UI.checkLevelSelectClick(x, y);
                if (levelResult) {
                    if (levelResult.type === 'level') {
                        CONFIG.Levels.currentLevel = levelResult.id;
                        console.log('[Game] 选择关卡:', levelResult.id);
                        self.state = CONFIG.GameState.FACTION_SELECT;
                    } else if (levelResult.type === 'back') {
                        self.state = CONFIG.GameState.MENU;
                    }
                }
                break;

            case CONFIG.GameState.FACTION_SELECT:
                var factionBtn = UI.checkFactionClick(x, y);
                if (factionBtn === 'human') {
                    startGame('human');
                } else if (factionBtn === 'monster') {
                    startGame('monster');
                } else if (factionBtn === 'back') {
                    self.state = CONFIG.GameState.MENU;  // 返回主菜单
                }
                break;

            case CONFIG.GameState.VICTORY:
            case CONFIG.GameState.DEFEAT:
                var resultBtn = UI.checkResultClick(x, y);
                if (resultBtn === 'menu') {
                    resetGame();
                }
                break;
        }
    }

    // ========================================
    // 游戏流程控制
    // ========================================

    /**
     * 获取当前关卡的地图配置
     */
    function getCurrentMapConfig() {
        var levelId = CONFIG.Levels.currentLevel;
        if (levelId === 2) {
            return CONFIG.Map_Level2;
        }
        return CONFIG.Map;  // 默认返回 Level 1 地图
    }

    /**
     * 开始游戏
     * @param {string} faction - 选择的阵营 ('human' 或 'monster')
     */
    function startGame(faction) {
        console.log('[Game] 开始游戏，阵营:', faction, '关卡:', CONFIG.Levels.currentLevel);

        // 记录玩家选择的阵营
        self.playerFaction = faction;

        // 应用自定义配置
        if (typeof ConfigEditor !== 'undefined') {
            ConfigEditor.applyConfig();
        }

        // 获取当前关卡的地图配置
        var mapConfig = getCurrentMapConfig();
        
        // 设置当前关卡的楼层高度（供 AI 等模块使用）
        CONFIG.Levels.currentFloorHeight = mapConfig.dimensions.floorHeight;
        console.log('[Game] 当前关卡楼层高度:', CONFIG.Levels.currentFloorHeight);
        
        // 初始化音效系统（需要用户交互后才能初始化）
        if (typeof Audio !== 'undefined') {
            if (!Audio.isInitialized()) {
                Audio.init();
            }
            Audio.resume();
        }

        // 重置状态
        self.timeRemaining = CONFIG.Game.matchDuration;
        self.minionSpawnTimer = 0;
        self.isPaused = false;  // 重置暂停状态
        deathTransitionTriggered = false;  // 重置镜头过渡标记
        
        // 重置撤离事件状态 (Level 2)
        self.evacuationEvent = {
            active: false,
            spawnTimer: 0,
            spawnInterval: 1.0,      // 每秒1个
            spawnPointId: 'sp_6f_2r_l',  // 6F 2R 左侧
            spawnPoint: null,
            shown10sWarning: false   // 是否已显示10秒警告
        };

        // 清理
        Entities.clear();
        Objects.clear();
        Weapons.clear();
        if (typeof Effects !== 'undefined') {
            Effects.clear();
        }

        // 使用当前关卡地图初始化摄像机和物理系统
        Camera.init(mapConfig);
        Physics.init(mapConfig);

        // 初始化物体（使用当前关卡地图）
        Objects.init(mapConfig);

        // 初始化掉落物系统
        if (typeof Loot !== 'undefined') {
            Loot.init();
        }

        // 创建人类（根据阵营决定玩家控制）
        var humanSpawns = mapConfig.spawns.humans.slice();
        Utils.shuffleArray(humanSpawns);
        var humanCount = CONFIG.Game.humanCount;

        if (faction === 'human') {
            // 人类阵营：第一个人类由玩家控制
            var playerSpawn = humanSpawns[0];
            Entities.createHuman(playerSpawn[0], playerSpawn[1], true);  // 玩家控制

            // 其余人类由AI控制
            for (var i = 1; i < humanCount && i < humanSpawns.length; i++) {
                var spawn = humanSpawns[i];
                Entities.createHuman(spawn[0], spawn[1], false);  // AI控制
            }
        } else {
            // 怪物阵营：所有人类都由AI控制
            for (var i = 0; i < humanCount && i < humanSpawns.length; i++) {
                var spawn = humanSpawns[i];
                Entities.createHuman(spawn[0], spawn[1], false);  // 全部AI控制
            }
            console.log('[Game] 怪物阵营：所有人类由AI控制');
        }

        // 怪物玩家（生化母体）：仅在 Level 2 且启用回合系统时，由 WaveSpawn 在第一波时生成
        // Level 1 或非怪物阵营时，如果地图有怪物玩家出生点，也在此处生成（AI控制）
        if (CONFIG.Levels.currentLevel === 1 || !CONFIG.WaveSystem.enabled) {
            var monsterPlayerCount = CONFIG.Game.monsterPlayerCount;
            var monsterSpawns = mapConfig.spawns.monsterPlayers || [];
            for (var m = 0; m < monsterPlayerCount && m < monsterSpawns.length; m++) {
                Entities.createMonsterPlayer(monsterSpawns[m][0], monsterSpawns[m][1]);
            }
        }
        // Level 2 的怪物玩家将由 WaveSpawn.spawnMonsterPlayers() 在第一波开始时生成

        // 创建固定数量的杂兵（游戏开始时生成，仅在有出生点时）
        // 检查杂兵开关
        if (CONFIG.Game.minionEnabled) {
            var minionCount = CONFIG.Game.minionCount;
            var minionBasePos = mapConfig.spawns.monsterMinions;
            var spawnRadius = CONFIG.Game.minionSpawnRadius;
            
            // 只有在有杂兵出生点时才生成杂兵
            if (minionBasePos && minionBasePos.length >= 2) {
                for (var j = 0; j < minionCount; j++) {
                    // 随机偏移避免重叠
                    var offsetX = (Math.random() - 0.5) * spawnRadius * 2;
                    var spawnX = minionBasePos[0] + offsetX;
                    var spawnY = minionBasePos[1];
                    Entities.createMinion(spawnX, spawnY, false);  // 普通杂兵，可复活
                }
                console.log('[Game] 生成', minionCount, '只初始杂兵');
            } else {
                console.log('[Game] 当前关卡无杂兵出生点，跳过杂兵生成');
            }
        } else {
            console.log('[Game] 杂兵已关闭，跳过杂兵生成');
        }
        
        // 创建静态僵尸（关卡固定僵尸，不可复活）- 仅Level 1
        if (CONFIG.Levels.currentLevel === 1) {
            var staticSpawns = CONFIG.StaticMinion.spawnPoints;
            for (var s = 0; s < staticSpawns.length; s++) {
                var spawn = staticSpawns[s];
                Entities.createMinion(spawn.pos[0], spawn.pos[1], true);  // 静态僵尸
            }
            console.log('[Game] 生成', staticSpawns.length, '只静态僵尸');
        }
        
        // 初始化回合刷怪系统（仅 Level 2）
        if (typeof WaveSpawn !== 'undefined') {
            WaveSpawn.init(mapConfig);
            if (WaveSpawn.enabled) {
                WaveSpawn.start();
                console.log('[Game] 回合刷怪系统已启动');
            }
        }
        
        // 初始化战争迷雾系统（仅 Level 2）
        if (typeof FogOfWar !== 'undefined') {
            FogOfWar.init(mapConfig);
        }

        // 设置摄像机跟随目标
        if (faction === 'human') {
            // 人类阵营：跟随人类玩家
            Camera.setFollowTarget(Entities.playerEntity);
        } else {
            // 怪物阵营：暂时跟随第一个人类AI，等怪物玩家生成后再切换
            // WaveSpawn 会在生成怪物玩家后调用 Camera.setFollowTarget
            if (Entities.humans.length > 0) {
                Camera.setFollowTarget(Entities.humans[0]);
            }
        }

        // 初始化输入
        var container = canvas.parentElement;
        Input.init(container);
        Input.setAllJoysticksVisible(true);

        // 切换状态
        self.state = CONFIG.GameState.PLAYING;

        // 显示开始提示
        if (faction === 'human') {
            UI.showToast('游戏开始！前往撤离区！', 3);
        } else {
            UI.showToast('游戏开始！等待第一波刷新后开始狩猎！', 3);
        }
    }

    /**
     * 结束游戏
     * @param {boolean} isVictory 
     * @param {string} message 
     */
    function endGame(isVictory, message) {
        console.log('[Game] 游戏结束:', isVictory ? '胜利' : '失败', message);
        
        self.state = isVictory ? CONFIG.GameState.VICTORY : CONFIG.GameState.DEFEAT;
        UI.setResult(isVictory, message);
        
        Input.setAllJoysticksVisible(false);

        // 播放结果音效
        if (typeof Audio !== 'undefined') {
            Audio.stopHeartbeat();
            Audio.play(isVictory ? 'victory' : 'defeat');
        }
    }

    /**
     * 切换游戏暂停状态
     */
    self.togglePause = function() {
        if (self.state !== CONFIG.GameState.PLAYING) return;
        
        self.isPaused = !self.isPaused;
        console.log('[Game] 游戏' + (self.isPaused ? '暂停' : '继续'));
        
        // 暂停/恢复音频
        if (typeof Audio !== 'undefined') {
            if (self.isPaused) {
                Audio.stopHeartbeat();
            }
        }
    };
    
    /**
     * 切换坐标网格显示状态
     */
    self.toggleGrid = function() {
        self.showGrid = !self.showGrid;
        console.log('[Game] 坐标网格' + (self.showGrid ? '显示' : '隐藏'));
    };

    /**
     * 重置游戏到菜单
     */
    function resetGame() {
        console.log('[Game] 重置游戏');
        
        Entities.clear();
        Objects.clear();
        Weapons.clear();
        
        // 清理特效
        if (typeof Effects !== 'undefined') {
            Effects.clear();
        }
        
        Input.setAllJoysticksVisible(false);
        
        self.state = CONFIG.GameState.MENU;
    }

    /**
     * 暴露获取当前地图配置的公共方法
     */
    self.getCurrentMapConfig = getCurrentMapConfig;

    /**
     * 暴露开始游戏方法（用于自动化测试）
     * @param {string} faction - 'human' 或 'monster'
     */
    self.startGameWithFaction = function(faction) {
        startGame(faction);
    };

    /**
     * 暴露重置游戏方法（用于自动化测试）
     */
    self.resetGame = function() {
        resetGame();
    };

    console.log('[Game] 游戏模块加载完成');
    return self;
})();

