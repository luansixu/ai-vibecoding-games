/**
 * CookingDash 工具函数库
 * 包含寻路算法、碰撞检测、数学工具等通用功能
 */

var Utils = (function() {
    var self = {};

    // ==================== 数学工具 ====================
    
    /**
     * 生成指定范围内的随机整数
     * @param {number} min 最小值（包含）
     * @param {number} max 最大值（包含）
     * @returns {number} 随机整数
     */
    self.randomInt = function(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    };

    /**
     * 生成0-1之间的随机数
     * @returns {number} 随机数
     */
    self.random = function() {
        return Math.random();
    };

    /**
     * 限制数值在指定范围内
     * @param {number} value 输入值
     * @param {number} min 最小值
     * @param {number} max 最大值
     * @returns {number} 限制后的值
     */
    self.clamp = function(value, min, max) {
        return Math.max(min, Math.min(max, value));
    };

    /**
     * 线性插值
     * @param {number} start 起始值
     * @param {number} end 结束值
     * @param {number} t 插值因子(0-1)
     * @returns {number} 插值结果
     */
    self.lerp = function(start, end, t) {
        return start + (end - start) * t;
    };

    /**
     * 计算两点之间的距离
     * @param {number} x1 点1的X坐标
     * @param {number} y1 点1的Y坐标
     * @param {number} x2 点2的X坐标
     * @param {number} y2 点2的Y坐标
     * @returns {number} 距离
     */
    self.distance = function(x1, y1, x2, y2) {
        var dx = x2 - x1;
        var dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    };

    /**
     * 计算曼哈顿距离（格子距离）
     * @param {number} x1 点1的X坐标
     * @param {number} y1 点1的Y坐标
     * @param {number} x2 点2的X坐标
     * @param {number} y2 点2的Y坐标
     * @returns {number} 曼哈顿距离
     */
    self.manhattanDistance = function(x1, y1, x2, y2) {
        return Math.abs(x2 - x1) + Math.abs(y2 - y1);
    };

    // ==================== 网格/地图工具 ====================

    /**
     * 检查格子是否可行走
     * @param {number} col 列号（1-5）
     * @param {number} row 行号（1-5）
     * @returns {boolean} 是否可行走
     */
    self.isWalkable = function(col, row) {
        var walkable = CONFIG.Map.walkableCells;
        for (var i = 0; i < walkable.length; i++) {
            if (walkable[i][0] === col && walkable[i][1] === row) {
                return true;
            }
        }
        return false;
    };

    /**
     * 获取格子的像素中心坐标
     * @param {number} col 列号（1-5）
     * @param {number} row 行号（1-5）
     * @returns {object} {x, y} 像素坐标
     */
    self.gridToPixel = function(col, row) {
        var cellSize = CONFIG.Map.cellSize;
        var offsetX = CONFIG.Map.offsetX;
        var offsetY = CONFIG.Map.offsetY;
        return {
            x: offsetX + (col - 1) * cellSize + cellSize / 2,
            y: offsetY + (row - 1) * cellSize + cellSize / 2
        };
    };

    /**
     * 像素坐标转换为格子坐标
     * @param {number} x 像素X坐标
     * @param {number} y 像素Y坐标
     * @returns {object} {col, row} 格子坐标
     */
    self.pixelToGrid = function(x, y) {
        var cellSize = CONFIG.Map.cellSize;
        var offsetX = CONFIG.Map.offsetX;
        var offsetY = CONFIG.Map.offsetY;
        var col = Math.floor((x - offsetX) / cellSize) + 1;
        var row = Math.floor((y - offsetY) / cellSize) + 1;
        return { col: col, row: row };
    };

    /**
     * 检查两个格子是否相邻（四方向）
     * @param {number} col1 格子1列号
     * @param {number} row1 格子1行号
     * @param {number} col2 格子2列号
     * @param {number} row2 格子2行号
     * @returns {boolean} 是否相邻
     */
    self.isAdjacent = function(col1, row1, col2, row2) {
        var dx = Math.abs(col2 - col1);
        var dy = Math.abs(row2 - row1);
        // 四方向相邻：dx+dy === 1
        return (dx + dy === 1);
    };

    /**
     * 检查两个格子是否对角相邻
     * @param {number} col1 格子1列号
     * @param {number} row1 格子1行号
     * @param {number} col2 格子2列号
     * @param {number} row2 格子2行号
     * @returns {boolean} 是否对角相邻
     */
    self.isDiagonalAdjacent = function(col1, row1, col2, row2) {
        var dx = Math.abs(col2 - col1);
        var dy = Math.abs(row2 - row1);
        // 对角相邻：dx === 1 && dy === 1
        return (dx === 1 && dy === 1);
    };

    /**
     * 检查是否可以与目标格子交互
     * 普通情况：四方向相邻
     * 角落格子(1,1)(1,5)(5,1)(5,5)：允许对角线
     * @param {number} playerCol 玩家列号
     * @param {number} playerRow 玩家行号
     * @param {number} targetCol 目标列号
     * @param {number} targetRow 目标行号
     * @returns {boolean} 是否可交互
     */
    self.canInteract = function(playerCol, playerRow, targetCol, targetRow) {
        // 先检查四方向相邻
        if (self.isAdjacent(playerCol, playerRow, targetCol, targetRow)) {
            return true;
        }
        
        // 检查目标是否是角落格子，允许对角线交互
        var diagonalCells = CONFIG.Map.diagonalInteractCells;
        for (var i = 0; i < diagonalCells.length; i++) {
            if (diagonalCells[i][0] === targetCol && diagonalCells[i][1] === targetRow) {
                // 目标是角落格子，检查对角相邻
                if (self.isDiagonalAdjacent(playerCol, playerRow, targetCol, targetRow)) {
                    return true;
                }
            }
        }
        
        return false;
    };

    /**
     * 获取设施的可交互位置（玩家应该站的格子）
     * @param {number} stationCol 设施列号
     * @param {number} stationRow 设施行号
     * @returns {array} 可交互的格子列表 [{col, row}, ...]
     */
    self.getInteractPositions = function(stationCol, stationRow) {
        var positions = [];
        var directions = [
            [0, -1],  // 上
            [0, 1],   // 下
            [-1, 0],  // 左
            [1, 0]    // 右
        ];
        
        // 检查四方向
        for (var i = 0; i < directions.length; i++) {
            var newCol = stationCol + directions[i][0];
            var newRow = stationRow + directions[i][1];
            if (self.isWalkable(newCol, newRow)) {
                positions.push({ col: newCol, row: newRow });
            }
        }
        
        // 如果是角落格子，增加对角方向
        var diagonalCells = CONFIG.Map.diagonalInteractCells;
        for (var j = 0; j < diagonalCells.length; j++) {
            if (diagonalCells[j][0] === stationCol && diagonalCells[j][1] === stationRow) {
                var diagonalDirs = [
                    [-1, -1], [-1, 1], [1, -1], [1, 1]
                ];
                for (var k = 0; k < diagonalDirs.length; k++) {
                    var dCol = stationCol + diagonalDirs[k][0];
                    var dRow = stationRow + diagonalDirs[k][1];
                    if (self.isWalkable(dCol, dRow)) {
                        positions.push({ col: dCol, row: dRow });
                    }
                }
            }
        }
        
        return positions;
    };

    // ==================== A*寻路算法 ====================

    /**
     * A*寻路算法
     * @param {number} startCol 起始列
     * @param {number} startRow 起始行
     * @param {number} endCol 目标列
     * @param {number} endRow 目标行
     * @returns {array} 路径数组 [{col, row}, ...] 或 null（无路径）
     */
    self.findPath = function(startCol, startRow, endCol, endRow) {
        // 如果起点就是终点
        if (startCol === endCol && startRow === endRow) {
            return [{ col: endCol, row: endRow }];
        }

        // 如果终点不可行走，找最近的可交互位置
        if (!self.isWalkable(endCol, endRow)) {
            var interactPos = self.getInteractPositions(endCol, endRow);
            if (interactPos.length === 0) {
                return null;
            }
            // 找最近的可交互位置
            var nearestPos = null;
            var nearestDist = Infinity;
            for (var i = 0; i < interactPos.length; i++) {
                var dist = self.manhattanDistance(startCol, startRow, interactPos[i].col, interactPos[i].row);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestPos = interactPos[i];
                }
            }
            if (nearestPos) {
                endCol = nearestPos.col;
                endRow = nearestPos.row;
            }
        }

        // 开放列表和关闭列表
        var openList = [];
        var closedList = {};
        var cameFrom = {};

        // 启发函数（曼哈顿距离）
        function heuristic(col, row) {
            return self.manhattanDistance(col, row, endCol, endRow);
        }

        // 生成节点key
        function nodeKey(col, row) {
            return col + ',' + row;
        }

        // 起始节点
        var startNode = {
            col: startCol,
            row: startRow,
            g: 0,
            h: heuristic(startCol, startRow),
            f: heuristic(startCol, startRow)
        };
        openList.push(startNode);

        // 四方向移动
        var directions = [
            [0, -1],  // 上
            [0, 1],   // 下
            [-1, 0],  // 左
            [1, 0]    // 右
        ];

        while (openList.length > 0) {
            // 找f值最小的节点
            openList.sort(function(a, b) { return a.f - b.f; });
            var current = openList.shift();
            var currentKey = nodeKey(current.col, current.row);

            // 到达目标
            if (current.col === endCol && current.row === endRow) {
                // 重建路径
                var path = [];
                var key = currentKey;
                while (key) {
                    var parts = key.split(',');
                    path.unshift({ col: parseInt(parts[0]), row: parseInt(parts[1]) });
                    key = cameFrom[key];
                }
                return path;
            }

            // 加入关闭列表
            closedList[currentKey] = true;

            // 遍历相邻节点
            for (var d = 0; d < directions.length; d++) {
                var newCol = current.col + directions[d][0];
                var newRow = current.row + directions[d][1];
                var neighborKey = nodeKey(newCol, newRow);

                // 跳过不可行走或已关闭的节点
                if (!self.isWalkable(newCol, newRow) || closedList[neighborKey]) {
                    continue;
                }

                var tentativeG = current.g + 1;

                // 检查是否在开放列表中
                var inOpen = false;
                var existingNode = null;
                for (var o = 0; o < openList.length; o++) {
                    if (openList[o].col === newCol && openList[o].row === newRow) {
                        inOpen = true;
                        existingNode = openList[o];
                        break;
                    }
                }

                if (!inOpen) {
                    // 新节点
                    var newNode = {
                        col: newCol,
                        row: newRow,
                        g: tentativeG,
                        h: heuristic(newCol, newRow),
                        f: tentativeG + heuristic(newCol, newRow)
                    };
                    openList.push(newNode);
                    cameFrom[neighborKey] = currentKey;
                } else if (tentativeG < existingNode.g) {
                    // 更新已有节点
                    existingNode.g = tentativeG;
                    existingNode.f = tentativeG + existingNode.h;
                    cameFrom[neighborKey] = currentKey;
                }
            }
        }

        // 无路径
        return null;
    };

    // ==================== 数组工具 ====================

    /**
     * 从数组中随机选择一个元素
     * @param {array} arr 数组
     * @returns {*} 随机元素
     */
    self.randomChoice = function(arr) {
        if (!arr || arr.length === 0) return null;
        return arr[Math.floor(Math.random() * arr.length)];
    };

    /**
     * 打乱数组顺序
     * @param {array} arr 数组
     * @returns {array} 打乱后的数组
     */
    self.shuffle = function(arr) {
        var result = arr.slice();
        for (var i = result.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var temp = result[i];
            result[i] = result[j];
            result[j] = temp;
        }
        return result;
    };

    // ==================== 时间格式化 ====================

    /**
     * 格式化秒数为 MM:SS 格式
     * @param {number} seconds 秒数
     * @returns {string} 格式化后的时间字符串
     */
    self.formatTime = function(seconds) {
        var mins = Math.floor(seconds / 60);
        var secs = Math.floor(seconds % 60);
        return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    };

    // ==================== 颜色工具 ====================

    /**
     * 将十六进制颜色转换为RGBA
     * @param {string} hex 十六进制颜色
     * @param {number} alpha 透明度(0-1)
     * @returns {string} RGBA颜色字符串
     */
    self.hexToRgba = function(hex, alpha) {
        var r = parseInt(hex.slice(1, 3), 16);
        var g = parseInt(hex.slice(3, 5), 16);
        var b = parseInt(hex.slice(5, 7), 16);
        return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
    };

    return self;
})();

