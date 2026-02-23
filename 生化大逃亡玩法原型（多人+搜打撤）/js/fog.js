/**
 * 战争迷雾系统 (Fog of War)
 * 仅适用于 Level 2
 * 
 * 功能：
 * - 未探索房间显示半透明黑色遮罩
 * - 玩家/AI进入房间后标记为已探索
 * - 玩家无法对未探索区域内的敌人造成伤害
 */
var FogOfWar = (function() {
    'use strict';
    
    var self = {};
    
    // ========================================
    // 配置
    // ========================================
    var CONFIG_FOG = {
        enabled: true,
        opacity: 0.45,           // 遮罩透明度 (45%)
        edgeFadeWidth: 0.5,      // 边缘渐变宽度（米）
        color: 'rgba(0, 0, 0, '  // 遮罩颜色前缀
    };
    
    // ========================================
    // 状态
    // ========================================
    var exploredRooms = {};      // 已探索房间 { 'r0c0': true, 'r0c1': true, ... }
    var mapConfig = null;
    var roomWidth = 10;
    var roomHeight = 3.5;
    
    // ========================================
    // 初始化
    // ========================================
    
    /**
     * 初始化战争迷雾系统
     * @param {Object} currentMapConfig - 当前关卡的地图配置
     */
    self.init = function(currentMapConfig) {
        // 只在 Level 2 启用
        if (CONFIG.Levels.currentLevel !== 2) {
            CONFIG_FOG.enabled = false;
            console.log('[FogOfWar] 非 Level 2，迷雾系统已禁用');
            return;
        }
        
        CONFIG_FOG.enabled = true;
        mapConfig = currentMapConfig;
        roomWidth = mapConfig.dimensions.roomWidth || 10;
        roomHeight = mapConfig.dimensions.floorHeight || 3.5;
        exploredRooms = {};
        
        // 从玩家出生点开始递归探索
        var spawnX = 5;  // 默认值
        var spawnY = 0.5;
        
        // 尝试从地图配置获取出生点
        if (mapConfig.spawns && mapConfig.spawns.humans && mapConfig.spawns.humans.length > 0) {
            spawnX = mapConfig.spawns.humans[0][0];
            spawnY = mapConfig.spawns.humans[0][1];
        }
        
        var spawnRoom = getRoomAtPosition(spawnX, spawnY);
        
        if (spawnRoom) {
            recursiveExplore(spawnRoom.row, spawnRoom.col, {});
        }
        
        console.log('[FogOfWar] 初始化完成，出生点:', spawnX, spawnY, 
            '已探索房间:', Object.keys(exploredRooms).length);
    };
    
    /**
     * 递归探索算法
     * 从指定房间开始，探索所有可达的房间（不被特殊门阻挡）
     */
    function recursiveExplore(row, col, visited) {
        var roomKey = 'r' + row + 'c' + col;
        
        // 防止重复访问
        if (visited[roomKey]) return;
        visited[roomKey] = true;
        
        // 检查房间是否存在或开放
        if (!isRoomAccessible(row, col)) return;
        
        // 标记为已探索
        exploredRooms[roomKey] = true;
        
        // 检查相邻房间
        var neighbors = [
            { row: row, col: col - 1, dir: 'left' },   // 左
            { row: row, col: col + 1, dir: 'right' },  // 右
            { row: row - 1, col: col, dir: 'down' },   // 下（需要梯子）
            { row: row + 1, col: col, dir: 'up' }      // 上（需要梯子）
        ];
        
        neighbors.forEach(function(neighbor) {
            if (canExploreToRoom(row, col, neighbor.row, neighbor.col, neighbor.dir)) {
                recursiveExplore(neighbor.row, neighbor.col, visited);
            }
        });
    }
    
    /**
     * 检查房间是否可访问（存在或开放）
     */
    function isRoomAccessible(row, col) {
        if (!mapConfig || !mapConfig.rooms) return false;
        if (row < 0 || row >= mapConfig.rooms.length) return false;
        if (col < 0 || col >= mapConfig.rooms[row].length) return false;
        
        var state = mapConfig.rooms[row][col];
        return state === true || state === 'exists' || state === 'open';
    }
    
    /**
     * 检查是否可以从一个房间移动到另一个房间（公开API）
     * 阻挡条件：墙壁、未解锁的特殊门、无梯子、单向梯子方向错误
     * @param {number} fromRow - 起始房间行号（0-based）
     * @param {number} fromCol - 起始房间列号（0-based）
     * @param {number} toRow - 目标房间行号（0-based）
     * @param {number} toCol - 目标房间列号（0-based）
     * @returns {boolean} 是否可以通行
     */
    self.canMoveToRoom = function(fromRow, fromCol, toRow, toCol) {
        return canMoveToRoomInternal(fromRow, fromCol, toRow, toCol);
    };
    
    /**
     * 内部函数：检查是否可以从一个房间移动到另一个房间
     */
    function canMoveToRoomInternal(fromRow, fromCol, toRow, toCol) {
        // 目标房间不存在
        if (!isRoomAccessible(toRow, toCol)) return false;
        
        // 同层移动（左右）
        if (fromRow === toRow) {
            return canMoveHorizontally(fromRow, fromCol, toCol);
        }
        
        // 跨层移动（上下）- 需要梯子
        if (fromRow !== toRow) {
            var goingUp = toRow > fromRow;
            return canMoveVertically(fromRow, fromCol, toRow, toCol, goingUp);
        }
        
        return false;
    }
    
    // 用于初始探索的版本（别名）
    function canExploreToRoom(fromRow, fromCol, toRow, toCol, direction) {
        return canMoveToRoomInternal(fromRow, fromCol, toRow, toCol);
    }
    
    /**
     * 检查同层水平移动是否可行
     * 阻挡条件：墙壁、未解锁的特殊门
     */
    function canMoveHorizontally(row, fromCol, toCol) {
        // 计算边界X坐标（两房间之间的分界线）
        var boundaryX = Math.max(fromCol, toCol) * roomWidth;
        var floorY = row * roomHeight + 0.3;
        
        // 1. 检查是否有墙壁阻挡
        if (hasWallBetweenRooms(row, fromCol, toCol)) {
            return false;
        }
        
        // 2. 检查是否有未解锁的特殊门
        var blockingDoor = findBlockingDoorAt(boundaryX, floorY);
        if (blockingDoor) {
            return false;
        }
        
        // 3. 检查开放区域连通性
        var fromState = mapConfig.rooms[row][fromCol];
        var toState = mapConfig.rooms[row][toCol];
        if (fromState === 'open' || toState === 'open') {
            return true;
        }
        
        return true;
    }
    
    /**
     * 检查垂直移动是否可行（需要梯子）
     * 阻挡条件：无梯子、单向梯子方向错误
     */
    function canMoveVertically(fromRow, fromCol, toRow, toCol, goingUp) {
        // 检查是否有梯子连接
        var ladder = findLadderBetweenRooms(fromRow, fromCol, toRow, toCol);
        
        if (!ladder) {
            return false;
        }
        
        // 检查单向梯子
        if (ladder.oneWay) {
            if (ladder.oneWay === 'up' && !goingUp) {
                // 单向向上的梯子，不能向下走
                return false;
            }
            if (ladder.oneWay === 'down' && goingUp) {
                // 单向向下的梯子，不能向上走
                return false;
            }
        }
        
        return true;
    }
    
    /**
     * 检查两房间之间是否有墙壁
     */
    function hasWallBetweenRooms(row, col1, col2) {
        if (!mapConfig || !mapConfig.walls) return false;
        
        // 计算边界X坐标
        var boundaryX = Math.max(col1, col2) * roomWidth;
        var floorBottom = row * roomHeight;
        var floorTop = (row + 1) * roomHeight;
        
        for (var i = 0; i < mapConfig.walls.length; i++) {
            var wall = mapConfig.walls[i];
            if (wall.type !== 'wall') continue;  // 只检查墙类型
            
            var wallX = wall.rect[0];
            var wallY = wall.rect[1];
            var wallW = wall.rect[2];
            var wallH = wall.rect[3];
            
            // 检查墙是否在边界位置且覆盖该楼层
            // 墙的X范围覆盖边界，且Y范围在该楼层内
            if (wallX <= boundaryX && wallX + wallW >= boundaryX) {
                if (wallY < floorTop && wallY + wallH > floorBottom) {
                    return true;
                }
            }
        }
        
        return false;
    }
    
    /**
     * 查找阻挡通行的门（未解锁的特殊门）
     */
    function findBlockingDoorAt(x, y) {
        if (!mapConfig || !mapConfig.doors) return null;
        
        for (var i = 0; i < mapConfig.doors.length; i++) {
            var door = mapConfig.doors[i];
            var doorX = door.pos[0];
            var doorY = door.pos[1];
            
            // 检查门的位置是否匹配（允许一定误差）
            if (Math.abs(doorX - x) < 1 && Math.abs(doorY - y) < 2) {
                // 检查是否是特殊门
                if (door.doorType === 'key' || door.doorType === 'coin') {
                    // 检查门是否已解锁（需要从 Objects 模块获取门状态）
                    var doorObj = Objects.getDoorById ? Objects.getDoorById(door.id) : null;
                    if (doorObj && doorObj.isUnlocked) {
                        // 门已解锁，不阻挡
                        continue;
                    }
                    // 门未解锁，阻挡通行
                    return door;
                }
            }
        }
        
        return null;
    }
    
    /**
     * 查找连接两个房间的梯子
     */
    function findLadderBetweenRooms(fromRow, fromCol, toRow, toCol) {
        if (!mapConfig || !mapConfig.ladders) return null;
        
        var lowerRow = Math.min(fromRow, toRow);
        var lowerY = lowerRow * roomHeight + 0.3;
        var upperY = (lowerRow + 1) * roomHeight + 0.3;
        
        // 梯子需要在起始房间或目标房间的X范围内
        var col = fromCol;  // 使用起始房间的列
        var xMin = col * roomWidth;
        var xMax = (col + 1) * roomWidth;
        
        for (var i = 0; i < mapConfig.ladders.length; i++) {
            var ladder = mapConfig.ladders[i];
            var ladderX = ladder.pos[0];
            var ladderY = ladder.pos[1];
            var ladderTop = ladderY + ladder.height;
            
            // 检查梯子是否在指定列的X范围内
            if (ladderX >= xMin && ladderX <= xMax) {
                // 检查梯子是否连接这两层（允许一定误差）
                if (Math.abs(ladderY - lowerY) < 1 && Math.abs(ladderTop - upperY) < 1) {
                    return ladder;
                }
            }
        }
        
        return null;
    }
    
    // 保留旧函数名作为别名（向后兼容）
    function findSpecialDoorAt(x, y) {
        return findBlockingDoorAt(x, y);
    }
    
    /**
     * 查找连接两层的梯子
     */
    function findLadderBetweenFloors(fromRow, fromCol, toRow, toCol) {
        if (!mapConfig || !mapConfig.ladders) return false;
        
        var lowerRow = Math.min(fromRow, toRow);
        var lowerY = lowerRow * roomHeight + 0.3;  // 梯子底端Y
        var upperY = (lowerRow + 1) * roomHeight + 0.3;  // 梯子顶端Y
        
        // 梯子需要在两个房间的X范围内
        var colToCheck = (fromRow < toRow) ? fromCol : toCol;  // 使用下层房间的列
        var xMin = colToCheck * roomWidth;
        var xMax = (colToCheck + 1) * roomWidth;
        
        for (var i = 0; i < mapConfig.ladders.length; i++) {
            var ladder = mapConfig.ladders[i];
            var ladderX = ladder.pos[0];
            var ladderY = ladder.pos[1];
            var ladderTop = ladderY + ladder.height;
            
            // 检查梯子是否在指定列的X范围内
            if (ladderX >= xMin && ladderX <= xMax) {
                // 检查梯子是否连接这两层
                if (Math.abs(ladderY - lowerY) < 1 && Math.abs(ladderTop - upperY) < 1) {
                    return true;
                }
            }
        }
        
        return false;
    }
    
    // ========================================
    // 更新
    // ========================================
    
    /**
     * 更新探索状态
     * 检测所有人类（玩家+AI）的位置
     */
    self.update = function(dt) {
        if (!CONFIG_FOG.enabled) return;
        
        // 获取所有人类实体
        var humans = Entities.humans || [];
        
        humans.forEach(function(human) {
            if (human.state !== CONFIG.EntityState.ALIVE) return;
            
            var room = getRoomAtPosition(human.x, human.y);
            if (room) {
                var roomKey = 'r' + room.row + 'c' + room.col;
                if (!exploredRooms[roomKey]) {
                    exploredRooms[roomKey] = true;
                    console.log('[FogOfWar] 新房间已探索:', roomKey, 
                        '(' + (room.row + 1) + 'F ' + (room.col + 1) + 'R)');
                }
            }
        });
    };
    
    // ========================================
    // 渲染
    // ========================================
    
    /**
     * 渲染战争迷雾
     * @param {CanvasRenderingContext2D} ctx - 画布上下文
     */
    self.render = function(ctx) {
        if (!CONFIG_FOG.enabled || !mapConfig || !mapConfig.rooms) return;
        
        var ppm = CONFIG.Game.pixelsPerMeter;
        var camX = Camera.x;
        var camY = Camera.y;
        var screenCenterX = CONFIG.Screen.width / 2;
        var screenCenterY = CONFIG.Screen.height / 2;
        
        ctx.save();
        
        for (var row = 0; row < mapConfig.rooms.length; row++) {
            for (var col = 0; col < mapConfig.rooms[row].length; col++) {
                var roomKey = 'r' + row + 'c' + col;
                var roomState = mapConfig.rooms[row][col];
                
                // 跳过封闭房间和已探索房间
                if (roomState === 'closed' || roomState === false) continue;
                if (exploredRooms[roomKey]) continue;
                
                // 计算房间的世界坐标边界
                var worldLeft = col * roomWidth;
                var worldRight = (col + 1) * roomWidth;
                var worldBottom = row * roomHeight;
                var worldTop = (row + 1) * roomHeight;
                
                // 转换为屏幕坐标
                var screenLeft = screenCenterX + (worldLeft - camX) * ppm;
                var screenRight = screenCenterX + (worldRight - camX) * ppm;
                var screenTop = screenCenterY - (worldTop - camY) * ppm;
                var screenBottom = screenCenterY - (worldBottom - camY) * ppm;
                
                var width = screenRight - screenLeft;
                var height = screenBottom - screenTop;
                
                // 绘制带渐变边缘的遮罩
                renderFogWithGradient(ctx, screenLeft, screenTop, width, height);
            }
        }
        
        ctx.restore();
    };
    
    /**
     * 绘制带渐变边缘的迷雾
     */
    function renderFogWithGradient(ctx, x, y, width, height) {
        var opacity = CONFIG_FOG.opacity;
        var fadePixels = CONFIG_FOG.edgeFadeWidth * CONFIG.Game.pixelsPerMeter;
        
        // 主体区域（完全遮罩）
        var innerX = x + fadePixels;
        var innerY = y + fadePixels;
        var innerWidth = width - fadePixels * 2;
        var innerHeight = height - fadePixels * 2;
        
        if (innerWidth > 0 && innerHeight > 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, ' + opacity + ')';
            ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
        }
        
        // 边缘渐变（四个边）
        // 顶部边缘
        var topGradient = ctx.createLinearGradient(x, y, x, y + fadePixels);
        topGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        topGradient.addColorStop(1, 'rgba(0, 0, 0, ' + opacity + ')');
        ctx.fillStyle = topGradient;
        ctx.fillRect(innerX, y, innerWidth, fadePixels);
        
        // 底部边缘
        var bottomGradient = ctx.createLinearGradient(x, y + height - fadePixels, x, y + height);
        bottomGradient.addColorStop(0, 'rgba(0, 0, 0, ' + opacity + ')');
        bottomGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bottomGradient;
        ctx.fillRect(innerX, y + height - fadePixels, innerWidth, fadePixels);
        
        // 左侧边缘
        var leftGradient = ctx.createLinearGradient(x, y, x + fadePixels, y);
        leftGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        leftGradient.addColorStop(1, 'rgba(0, 0, 0, ' + opacity + ')');
        ctx.fillStyle = leftGradient;
        ctx.fillRect(x, innerY, fadePixels, innerHeight);
        
        // 右侧边缘
        var rightGradient = ctx.createLinearGradient(x + width - fadePixels, y, x + width, y);
        rightGradient.addColorStop(0, 'rgba(0, 0, 0, ' + opacity + ')');
        rightGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rightGradient;
        ctx.fillRect(x + width - fadePixels, innerY, fadePixels, innerHeight);
        
        // 四个角落（径向渐变）
        renderCornerGradient(ctx, x, y, fadePixels, opacity, 'topLeft');
        renderCornerGradient(ctx, x + width - fadePixels, y, fadePixels, opacity, 'topRight');
        renderCornerGradient(ctx, x, y + height - fadePixels, fadePixels, opacity, 'bottomLeft');
        renderCornerGradient(ctx, x + width - fadePixels, y + height - fadePixels, fadePixels, opacity, 'bottomRight');
    }
    
    /**
     * 绘制角落的渐变
     */
    function renderCornerGradient(ctx, x, y, size, opacity, corner) {
        var centerX, centerY;
        
        switch (corner) {
            case 'topLeft':
                centerX = x + size;
                centerY = y + size;
                break;
            case 'topRight':
                centerX = x;
                centerY = y + size;
                break;
            case 'bottomLeft':
                centerX = x + size;
                centerY = y;
                break;
            case 'bottomRight':
                centerX = x;
                centerY = y;
                break;
        }
        
        var gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, size);
        gradient.addColorStop(0, 'rgba(0, 0, 0, ' + opacity + ')');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, size, size);
    }
    
    // ========================================
    // 查询API
    // ========================================
    
    /**
     * 检查指定位置是否已探索
     * @param {number} x - 世界坐标X
     * @param {number} y - 世界坐标Y
     * @returns {boolean}
     */
    self.isPositionExplored = function(x, y) {
        if (!CONFIG_FOG.enabled) return true;  // 迷雾禁用时全部已探索
        
        var room = getRoomAtPosition(x, y);
        if (!room) return true;  // 无法确定房间时默认已探索
        
        var roomKey = 'r' + room.row + 'c' + room.col;
        return exploredRooms[roomKey] === true;
    };
    
    /**
     * 检查指定房间是否已探索
     * @param {number} row - 行号（0开始）
     * @param {number} col - 列号（0开始）
     * @returns {boolean}
     */
    self.isRoomExplored = function(row, col) {
        if (!CONFIG_FOG.enabled) return true;
        
        var roomKey = 'r' + row + 'c' + col;
        return exploredRooms[roomKey] === true;
    };
    
    /**
     * 获取指定位置所在的房间（内部函数）
     * @param {number} x - 世界坐标X
     * @param {number} y - 世界坐标Y
     * @returns {Object|null} { row, col }
     */
    function getRoomAtPosition(x, y) {
        if (!mapConfig) return null;
        
        var col = Math.floor(x / roomWidth);
        var row = Math.floor(y / roomHeight);
        
        // 边界检查
        if (row < 0 || row >= mapConfig.rooms.length) return null;
        if (col < 0 || col >= mapConfig.rooms[row].length) return null;
        
        return { row: row, col: col };
    }
    
    /**
     * 公共接口：获取指定位置所在的房间
     * @param {number} x - 世界坐标X
     * @param {number} y - 世界坐标Y
     * @returns {Object|null} { row, col }
     */
    self.getRoomFromPosition = function(x, y) {
        return getRoomAtPosition(x, y);
    };
    
    /**
     * 检查迷雾是否启用
     */
    self.isEnabled = function() {
        return CONFIG_FOG.enabled;
    };
    
    /**
     * 获取已探索房间数量
     */
    self.getExploredCount = function() {
        return Object.keys(exploredRooms).length;
    };
    
    /**
     * 获取总房间数量（不包括封闭房间）
     */
    self.getTotalRoomCount = function() {
        if (!mapConfig || !mapConfig.rooms) return 0;
        
        var count = 0;
        mapConfig.rooms.forEach(function(row) {
            row.forEach(function(state) {
                if (state === true || state === 'exists' || state === 'open') {
                    count++;
                }
            });
        });
        return count;
    };
    
    console.log('[FogOfWar] 战争迷雾模块加载完成');
    return self;
})();

