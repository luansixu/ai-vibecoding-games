/**
 * ============================================
 * 生化大逃杀 - 回合刷怪系统
 * Bio-Escape Wave Spawn System
 * ============================================
 * 管理怪物出生点和回合制刷怪逻辑
 * 仅在 Level 2 启用
 */

var WaveSpawn = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 状态变量
    // ========================================
    
    // 系统状态
    self.enabled = false;           // 是否启用
    self.initialized = false;       // 是否已初始化
    
    // 回合状态
    self.currentWave = 0;           // 当前回合数（0=准备阶段）
    self.waveState = 'idle';        // 状态：'idle'|'prepare'|'countdown'|'spawning'|'fighting'
    self.timer = 0;                 // 当前计时器
    self.maxTimer = 0;              // 计时器最大值（用于进度条）
    
    // 刷怪状态
    self.spawnQueue = [];           // 待生成的怪物队列
    self.spawnTimer = 0;            // 生成间隔计时器
    self.waveMonsters = [];         // 本回合生成的怪物ID列表
    self.selectedSpawnPoints = [];  // 本回合选中的出生点
    self.roundStartTotal = 0;       // 本回合开始时的怪物总量（用于判断回合结束）
    
    // 出生点数据
    self.spawnPoints = [];          // 所有出生点
    
    // ========================================
    // 初始化
    // ========================================
    
    /**
     * 初始化回合系统
     * @param {Object} mapConfig - 地图配置
     */
    self.init = function(mapConfig) {
        // 只在 Level 2 启用
        if (CONFIG.Levels.currentLevel !== 2) {
            self.enabled = false;
            self.initialized = false;
            console.log('[WaveSpawn] 非 Level 2，回合系统未启用');
            return;
        }
        
        if (!CONFIG.WaveSystem || !CONFIG.WaveSystem.enabled) {
            self.enabled = false;
            self.initialized = false;
            console.log('[WaveSpawn] 回合系统配置未启用');
            return;
        }
        
        // 加载出生点
        if (mapConfig && mapConfig.monsterSpawnPoints) {
            self.spawnPoints = mapConfig.monsterSpawnPoints.map(function(sp) {
                return {
                    id: sp.id,
                    x: sp.pos[0],
                    y: sp.pos[1],
                    floor: sp.room.floor,
                    col: sp.room.col,
                    // 用于DEV模式显示
                    hovered: false
                };
            });
            console.log('[WaveSpawn] 加载了', self.spawnPoints.length, '个出生点');
        }
        
        // 重置状态
        self.currentWave = 0;
        self.waveState = 'idle';
        self.timer = 0;
        self.spawnQueue = [];
        self.waveMonsters = [];
        self.selectedSpawnPoints = [];
        
        self.enabled = true;
        self.initialized = true;
        
        console.log('[WaveSpawn] 回合系统初始化完成');
    };
    
    /**
     * 开始回合系统（游戏开始时调用）
     */
    self.start = function() {
        if (!self.enabled) return;
        
        // 进入准备阶段
        self.waveState = 'prepare';
        self.timer = CONFIG.WaveSystem.prepareTime;
        self.maxTimer = CONFIG.WaveSystem.prepareTime;
        
        console.log('[WaveSpawn] 开始准备阶段，倒计时:', self.timer, '秒');
    };
    
    /**
     * 清理回合系统
     */
    self.clear = function() {
        self.enabled = false;
        self.initialized = false;
        self.currentWave = 0;
        self.waveState = 'idle';
        self.timer = 0;
        self.spawnQueue = [];
        self.waveMonsters = [];
        self.selectedSpawnPoints = [];
        self.spawnPoints = [];
    };
    
    /**
     * 暂停回合系统（撤离事件触发时调用）
     */
    self.pause = function() {
        if (!self.enabled) return;
        
        self.waveState = 'paused';
        console.log('[WaveSpawn] 回合系统已暂停');
    };
    
    /**
     * 检查回合系统是否暂停
     */
    self.isPaused = function() {
        return self.waveState === 'paused';
    };
    
    // ========================================
    // 更新逻辑
    // ========================================
    
    /**
     * 更新回合系统
     * @param {number} dt - 帧时间
     */
    self.update = function(dt) {
        if (!self.enabled || self.waveState === 'idle') return;
        
        switch (self.waveState) {
            case 'prepare':
                updatePrepare(dt);
                break;
            case 'countdown':
                updateCountdown(dt);
                break;
            case 'spawning':
                updateSpawning(dt);
                break;
            case 'fighting':
                updateFighting(dt);
                break;
        }
    };
    
    /**
     * 准备阶段更新
     */
    function updatePrepare(dt) {
        self.timer -= dt;
        
        if (self.timer <= 0) {
            // 准备阶段结束，开始第一回合倒计时
            startWaveCountdown();
        }
    }
    
    /**
     * 回合倒计时更新
     */
    function updateCountdown(dt) {
        self.timer -= dt;
        
        if (self.timer <= 0) {
            // 倒计时结束，开始刷怪
            startSpawning();
        }
    }
    
    /**
     * 刷怪阶段更新
     */
    function updateSpawning(dt) {
        self.spawnTimer -= dt;
        
        if (self.spawnTimer <= 0 && self.spawnQueue.length > 0) {
            // 生成一只怪物
            spawnNextMonster();
            self.spawnTimer = CONFIG.WaveSystem.spawnInterval;
        }
        
        // 检查是否所有怪物都已生成
        if (self.spawnQueue.length === 0) {
            // 进入战斗阶段
            self.waveState = 'fighting';
            console.log('[WaveSpawn] 第', self.currentWave, '回合怪物全部生成，进入战斗阶段');
        }
    }
    
    /**
     * 战斗阶段更新
     */
    function updateFighting(dt) {
        // 计算当前存活的怪物数量
        var aliveMonsters = 0;
        for (var i = 0; i < Entities.minions.length; i++) {
            if (Entities.minions[i].state === CONFIG.EntityState.ALIVE) {
                aliveMonsters++;
            }
        }
        
        // 新的回合结束条件：当前存活怪物 < 本轮开始时怪物总量的 1/2
        var threshold = Math.floor(self.roundStartTotal / 2);
        
        if (aliveMonsters < threshold) {
            // 本回合条件达成，开始下一回合倒计时
            console.log('[WaveSpawn] 第', self.currentWave, '回合结束');
            console.log('  - 存活怪物:', aliveMonsters, '< 阈值:', threshold);
            self.waveMonsters = [];
            startWaveCountdown();
        }
    }
    
    // ========================================
    // 回合控制
    // ========================================
    
    /**
     * 开始回合倒计时
     */
    function startWaveCountdown() {
        self.currentWave++;
        self.waveState = 'countdown';
        self.timer = CONFIG.WaveSystem.waveCountdown;
        self.maxTimer = CONFIG.WaveSystem.waveCountdown;
        
        console.log('[WaveSpawn] 第', self.currentWave, '回合倒计时开始:', self.timer, '秒');
    }
    
    /**
     * 开始刷怪
     */
    function startSpawning() {
        self.waveState = 'spawning';
        self.spawnTimer = 0;  // 立即开始生成
        
        // 第一波时生成怪物玩家（生化母体）
        if (self.currentWave === 1 && CONFIG.Levels.currentLevel === 2) {
            spawnMonsterPlayers();
        }
        
        // 计算需要生成的怪物数量（方案B：平方根增长，曲线更平滑）
        // 公式：存活玩家 × √回合数 × 倍率
        var aliveHumans = Entities.getAliveHumans().length;
        var newMonsterCount = Math.ceil(aliveHumans * Math.sqrt(self.currentWave) * CONFIG.WaveSystem.monsterMultiplier);
        
        // 计算当前存活的怪物数量
        var currentAliveMonsters = 0;
        for (var i = 0; i < Entities.minions.length; i++) {
            if (Entities.minions[i].state === CONFIG.EntityState.ALIVE) {
                currentAliveMonsters++;
            }
        }
        
        // 记录本回合开始时的怪物总量（当前存活 + 即将生成）
        self.roundStartTotal = currentAliveMonsters + newMonsterCount;
        
        console.log('[WaveSpawn] 第', self.currentWave, '回合开始刷怪');
        console.log('  - 当前存活怪物:', currentAliveMonsters);
        console.log('  - 本轮生成怪物:', newMonsterCount);
        console.log('  - 本轮怪物总量:', self.roundStartTotal);
        console.log('  - 回合结束条件: 存活怪物 <', Math.floor(self.roundStartTotal / 2));
        
        // 选择出生点
        selectSpawnPoints();
        
        // 创建生成队列
        createSpawnQueue(newMonsterCount);
    }
    
    /**
     * 生成怪物玩家（生化母体）
     * 仅在第一波开始时调用
     */
    function spawnMonsterPlayers() {
        var config = CONFIG.MonsterPlayer.respawn;
        var monsterPlayerCount = CONFIG.Game.monsterPlayerCount;
        
        console.log('[WaveSpawn] 生成怪物玩家（生化母体）');
        
        for (var i = 0; i < monsterPlayerCount; i++) {
            // 首次生成位置：1F1R 左侧，稍微错开避免重叠
            var spawnX = config.spawnX + i * 1.5;  // 每个怪物玩家错开1.5米
            var spawnY = config.spawnY;
            
            var monsterPlayer = Entities.createMonsterPlayer(spawnX, spawnY);
            
            if (monsterPlayer) {
                // 标记是否由玩家控制（第一个怪物玩家由玩家控制，如果玩家选择了怪物阵营）
                if (i === 0 && Game.playerFaction === 'monster') {
                    monsterPlayer.isPlayerControlled = true;
                    monsterPlayer.isAI = false;
                    
                    // 设置为玩家实体
                    Entities.playerEntity = monsterPlayer;
                    
                    // 切换摄像机跟随
                    Camera.setFollowTarget(monsterPlayer);
                    
                    console.log('[WaveSpawn] 怪物玩家 #1 由玩家控制');
                } else {
                    monsterPlayer.isPlayerControlled = false;
                    monsterPlayer.isAI = true;
                    console.log('[WaveSpawn] 怪物玩家 #' + (i + 1) + ' 由AI控制');
                }
            }
        }
        
        // 显示提示
        if (Game.playerFaction === 'monster') {
            UI.showToast('生化母体已生成！开始狩猎！', 2);
        }
    }
    
    /**
     * 选择出生点（方案C：同楼层优先 + 权重随机）
     * 规则：
     * 1. 排除玩家所在房间（至少隔一个房间）
     * 2. 只选择玩家楼层 ±N 层内的出生点
     * 3. 按楼层权重随机选择（同楼层50%，±1层35%，±2层15%）
     */
    function selectSpawnPoints() {
        self.selectedSpawnPoints = [];
        
        // 获取玩家位置和房间
        var player = Entities.playerEntity;
        if (!player) {
            console.warn('[WaveSpawn] 无法获取玩家位置');
            return;
        }
        
        var playerRoom = getPlayerRoom(player);
        var playerFloor = playerRoom.floor;  // 1-based
        var floorRange = CONFIG.WaveSystem.spawnFloorRange || 2;
        var weights = CONFIG.WaveSystem.spawnWeights || { sameFloor: 50, adjacentFloor: 35, fartherFloor: 15 };
        
        console.log('[WaveSpawn] 玩家当前房间:', playerFloor + 'F ' + (playerRoom.col + 1) + 'R');
        console.log('[WaveSpawn] 出生点楼层范围: ' + (playerFloor - floorRange) + 'F ~ ' + (playerFloor + floorRange) + 'F');
        
        // 按楼层分组收集出生点
        var sameFloorPoints = [];      // 同楼层
        var adjacentFloorPoints = [];  // ±1层
        var fartherFloorPoints = [];   // ±2层
        
        for (var i = 0; i < self.spawnPoints.length; i++) {
            var sp = self.spawnPoints[i];
            var floorDiff = Math.abs(sp.floor - playerFloor);
            
            // 排除超过楼层范围的出生点
            if (floorDiff > floorRange) {
                continue;
            }
            
            // 排除玩家所在房间（至少隔一个房间）
            if (sp.floor === playerFloor && sp.col === playerRoom.col) {
                continue;
            }
            
            // 检查是否在已探索房间
            if (typeof FogOfWar !== 'undefined' && FogOfWar.isEnabled()) {
                var row = sp.floor - 1;  // 转为 0-based
                if (!FogOfWar.isRoomExplored(row, sp.col)) {
                    continue;
                }
            }
            
            // 按楼层差距分组
            if (floorDiff === 0) {
                sameFloorPoints.push(sp);
            } else if (floorDiff === 1) {
                adjacentFloorPoints.push(sp);
            } else {
                fartherFloorPoints.push(sp);
            }
        }
        
        console.log('[WaveSpawn] 出生点分组: 同楼层=' + sameFloorPoints.length + 
            ', ±1层=' + adjacentFloorPoints.length + 
            ', ±2层=' + fartherFloorPoints.length);
        
        // 如果所有组都为空，创建备用出生点
        if (sameFloorPoints.length === 0 && adjacentFloorPoints.length === 0 && fartherFloorPoints.length === 0) {
            console.log('[WaveSpawn] 无可用出生点，创建临时出生点');
            var tempPoint = createFallbackSpawnPoint(player, playerRoom);
            if (tempPoint) {
                sameFloorPoints.push(tempPoint);
            }
        }
        
        // 根据权重选择出生点
        var count = CONFIG.WaveSystem.spawnPointCount || 2;
        for (var j = 0; j < count; j++) {
            var selected = selectByWeight(sameFloorPoints, adjacentFloorPoints, fartherFloorPoints, weights);
            if (selected) {
                self.selectedSpawnPoints.push(selected);
            }
        }
        
        console.log('[WaveSpawn] 选中出生点:');
        self.selectedSpawnPoints.forEach(function(sp) {
            var floorDiff = Math.abs(sp.floor - playerFloor);
            var category = floorDiff === 0 ? '同楼层' : (floorDiff === 1 ? '±1层' : '±2层');
            console.log('  -', sp.id, category, '距离:', Utils.distance(player.x, player.y, sp.x, sp.y).toFixed(1) + 'm');
        });
    }
    
    /**
     * 根据权重从三个组中随机选择一个出生点
     * @param {Array} sameFloor - 同楼层出生点
     * @param {Array} adjacent - ±1层出生点
     * @param {Array} farther - ±2层出生点
     * @param {Object} weights - 权重配置
     * @returns {Object|null} 选中的出生点
     */
    function selectByWeight(sameFloor, adjacent, farther, weights) {
        // 计算有效权重（空组权重为0）
        var w1 = sameFloor.length > 0 ? weights.sameFloor : 0;
        var w2 = adjacent.length > 0 ? weights.adjacentFloor : 0;
        var w3 = farther.length > 0 ? weights.fartherFloor : 0;
        var totalWeight = w1 + w2 + w3;
        
        if (totalWeight === 0) return null;
        
        // 权重随机选择组
        var rand = Math.random() * totalWeight;
        var selectedGroup;
        
        if (rand < w1) {
            selectedGroup = sameFloor;
        } else if (rand < w1 + w2) {
            selectedGroup = adjacent;
        } else {
            selectedGroup = farther;
        }
        
        // 从选中的组中随机选择一个出生点
        if (selectedGroup.length === 0) return null;
        var index = Math.floor(Math.random() * selectedGroup.length);
        return selectedGroup[index];
    }
    
    /**
     * 创建备用出生点（当没有可用出生点时）
     * 在玩家房间外的随机位置生成
     */
    function createFallbackSpawnPoint(player, playerRoom) {
        var floorHeight = CONFIG.Levels.currentFloorHeight || 3.5;
        var roomWidth = 10;
        
        // 尝试在玩家房间的左边或右边生成
        var targetCol = playerRoom.col > 0 ? playerRoom.col - 1 : playerRoom.col + 1;
        
        // 确保不超出地图边界
        if (targetCol < 0) targetCol = 0;
        if (targetCol > 3) targetCol = 3;  // Level 2 有 4 列
        
        // 如果目标列和玩家列相同，尝试上下层
        var targetFloor = playerRoom.floor;  // 1-based
        if (targetCol === playerRoom.col) {
            targetFloor = playerRoom.floor > 1 ? playerRoom.floor - 1 : playerRoom.floor + 1;
        }
        
        // 计算出生点坐标（floor 是 1-based，需要转换为 0-based 来计算Y坐标）
        var spawnX = targetCol * roomWidth + roomWidth / 2;  // 房间中心
        var spawnY = (targetFloor - 1) * floorHeight + 0.3;  // 地板上方（0-based计算）
        
        console.log('[WaveSpawn] 创建临时出生点: (' + spawnX.toFixed(1) + ', ' + spawnY.toFixed(1) + ')');
        
        return {
            id: 'temp_spawn',
            x: spawnX,
            y: spawnY,
            floor: targetFloor,
            col: targetCol
        };
    }
    
    /**
     * 创建生成队列
     * @param {number} totalCount - 总怪物数量
     */
    function createSpawnQueue(totalCount) {
        self.spawnQueue = [];
        
        if (self.selectedSpawnPoints.length === 0) {
            console.warn('[WaveSpawn] 无可用出生点');
            return;
        }
        
        // 平均分配到各出生点
        for (var i = 0; i < totalCount; i++) {
            var spIndex = i % self.selectedSpawnPoints.length;
            self.spawnQueue.push({
                spawnPoint: self.selectedSpawnPoints[spIndex],
                index: i
            });
        }
    }
    
    /**
     * 生成下一只怪物
     */
    function spawnNextMonster() {
        if (self.spawnQueue.length === 0) return;
        
        // 检查杂兵开关
        if (!CONFIG.Game.minionEnabled) {
            self.spawnQueue = [];  // 清空队列
            return;
        }
        
        var spawnData = self.spawnQueue.shift();
        var sp = spawnData.spawnPoint;
        
        // 创建怪物（Level 2 的杂兵不复活）
        var minion = Entities.createMinion(sp.x, sp.y, false);  // isStatic = false
        if (minion) {
            // Level 2 的杂兵不复活，由回合系统控制
            minion.canRespawn = false;
            
            self.waveMonsters.push(minion.id);
            
            // 添加生成特效
            if (typeof Effects !== 'undefined' && Effects.createSpawnEffect) {
                Effects.createSpawnEffect(sp.x, sp.y);
            }
        }
    }
    
    // ========================================
    // 辅助函数
    // ========================================
    
    /**
     * 获取玩家所在房间
     * @param {Object} player - 玩家实体
     * @returns {Object} { floor, col }
     */
    function getPlayerRoom(player) {
        var floorHeight = CONFIG.Map_Level2.dimensions.floorHeight;
        var roomWidth = CONFIG.Map_Level2.dimensions.roomWidth;
        
        var floor = Math.floor(player.y / floorHeight) + 1;  // 1-based
        var col = Math.floor(player.x / roomWidth);          // 0-based
        
        return { floor: floor, col: col };
    }
    
    /**
     * 获取相邻且连通的房间（上下左右）
     * 使用 Fog.canMoveToRoom 检查连通性（墙壁、特殊门、单向梯子）
     * @param {Object} room - { floor, col }  (floor 是 1-based: 1F, 2F...)
     * @returns {Array} 相邻且连通的房间列表
     */
    function getAdjacentRooms(room) {
        var adjacent = [];
        var rooms = CONFIG.Map_Level2.rooms;
        
        // 将 1-based floor 转换为 0-based row
        var currentRow = room.floor - 1;
        var currentCol = room.col;
        
        // 检查上方房间（floor + 1 = row + 1）
        var upRow = currentRow + 1;
        if (upRow < rooms.length && rooms[upRow] && rooms[upRow][currentCol]) {
            // 使用 Fog 模块检查连通性（向上移动需要梯子，单向梯子方向）
            if (typeof Fog !== 'undefined' && Fog.canMoveToRoom) {
                if (Fog.canMoveToRoom(currentRow, currentCol, upRow, currentCol)) {
                    adjacent.push({ floor: room.floor + 1, col: currentCol });
                }
            } else {
                adjacent.push({ floor: room.floor + 1, col: currentCol });
            }
        }
        
        // 检查下方房间（floor - 1 = row - 1）
        var downRow = currentRow - 1;
        if (downRow >= 0 && rooms[downRow] && rooms[downRow][currentCol]) {
            if (typeof Fog !== 'undefined' && Fog.canMoveToRoom) {
                if (Fog.canMoveToRoom(currentRow, currentCol, downRow, currentCol)) {
                    adjacent.push({ floor: room.floor - 1, col: currentCol });
                }
            } else {
                adjacent.push({ floor: room.floor - 1, col: currentCol });
            }
        }
        
        // 检查左侧房间
        var leftCol = currentCol - 1;
        if (leftCol >= 0 && rooms[currentRow] && rooms[currentRow][leftCol]) {
            if (typeof Fog !== 'undefined' && Fog.canMoveToRoom) {
                if (Fog.canMoveToRoom(currentRow, currentCol, currentRow, leftCol)) {
                    adjacent.push({ floor: room.floor, col: leftCol });
                }
            } else {
                adjacent.push({ floor: room.floor, col: leftCol });
            }
        }
        
        // 检查右侧房间
        var rightCol = currentCol + 1;
        if (rightCol < 4 && rooms[currentRow] && rooms[currentRow][rightCol]) {
            if (typeof Fog !== 'undefined' && Fog.canMoveToRoom) {
                if (Fog.canMoveToRoom(currentRow, currentCol, currentRow, rightCol)) {
                    adjacent.push({ floor: room.floor, col: rightCol });
                }
            } else {
                adjacent.push({ floor: room.floor, col: rightCol });
            }
        }
        
        return adjacent;
    }
    
    /**
     * 检查点是否在视野内
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {Object} viewBounds - 视野边界
     * @returns {boolean}
     */
    function isPointInView(x, y, viewBounds) {
        return x >= viewBounds.left && x <= viewBounds.right &&
               y >= viewBounds.bottom && y <= viewBounds.top;
    }
    
    /**
     * 通过ID查找杂兵
     * @param {string} id - 杂兵ID
     * @returns {Object|null}
     */
    function findMinionById(id) {
        for (var i = 0; i < Entities.minions.length; i++) {
            if (Entities.minions[i].id === id) {
                return Entities.minions[i];
            }
        }
        return null;
    }
    
    // ========================================
    // 公共API
    // ========================================
    
    /**
     * 获取当前回合数
     * @returns {number}
     */
    self.getCurrentWave = function() {
        return self.currentWave;
    };
    
    /**
     * 获取当前状态
     * @returns {string}
     */
    self.getState = function() {
        return self.waveState;
    };
    
    /**
     * 获取计时器进度（0-1）
     * @returns {number}
     */
    self.getTimerProgress = function() {
        if (self.maxTimer <= 0) return 0;
        return self.timer / self.maxTimer;
    };
    
    /**
     * 获取剩余时间
     * @returns {number}
     */
    self.getRemainingTime = function() {
        return Math.ceil(self.timer);
    };
    
    /**
     * 获取所有出生点（用于DEV模式显示）
     * @returns {Array}
     */
    self.getSpawnPoints = function() {
        return self.spawnPoints;
    };
    
    /**
     * 获取选中的出生点（用于DEV模式高亮）
     * @returns {Array}
     */
    self.getSelectedSpawnPoints = function() {
        return self.selectedSpawnPoints;
    };
    
    /**
     * 检查鼠标是否悬浮在出生点上
     * @param {number} worldX - 鼠标世界X坐标
     * @param {number} worldY - 鼠标世界Y坐标
     * @returns {Object|null} 悬浮的出生点
     */
    self.getSpawnPointAtPosition = function(worldX, worldY) {
        var hitRadius = 0.5;  // 点击检测半径（米）
        
        for (var i = 0; i < self.spawnPoints.length; i++) {
            var sp = self.spawnPoints[i];
            var dist = Utils.distance(worldX, worldY, sp.x, sp.y);
            
            if (dist <= hitRadius) {
                return sp;
            }
        }
        
        return null;
    };
    
    console.log('[WaveSpawn] 回合刷怪系统模块加载完成');
    return self;
})();

