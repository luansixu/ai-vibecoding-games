/**
 * ============================================
 * 生化大逃杀 - 物理系统
 * Bio-Escape Physics System
 * ============================================
 * 负责碰撞检测、重力、地形交互
 */

var Physics = (function() {
    'use strict';

    var self = {};

    // ========================================
    // 碰撞体数据
    // ========================================

    // 静态碰撞体（墙壁、地板）
    var staticColliders = [];
    
    // 梯子区域
    var ladderZones = [];
    
    // 单向平台
    var oneWayPlatforms = [];
    
    // 斜坡区域
    var slopeZones = [];

    // 重力
    var gravity = CONFIG.Game.gravity;

    // ========================================
    // 初始化
    // ========================================

    /**
     * 初始化物理系统
     * @param {Object} mapConfig - 地图配置
     */
    self.init = function(mapConfig) {
        staticColliders = [];
        ladderZones = [];
        oneWayPlatforms = [];
        slopeZones = [];

        // 加载墙体碰撞体
        if (mapConfig.walls) {
            mapConfig.walls.forEach(function(wall) {
                staticColliders.push({
                    id: wall.id,
                    x: wall.rect[0],
                    y: wall.rect[1],
                    width: wall.rect[2],
                    height: wall.rect[3],
                    type: wall.type
                });
            });
        }

        // 加载梯子
        if (mapConfig.ladders) {
            mapConfig.ladders.forEach(function(ladder) {
                ladderZones.push({
                    id: ladder.id,
                    x: ladder.pos[0],
                    y: ladder.pos[1],
                    width: CONFIG.Ladder.width,
                    height: ladder.height,
                    oneWay: ladder.oneWay || null,  // 单向属性：'up' = 只能向上
                    lockedBy: ladder.lockedBy || null  // 锁定属性：需要指定信号发射器解锁
                });
            });
        }

        // 加载特殊区域
        if (mapConfig.specialZones) {
            // 单向平台
            if (mapConfig.specialZones.platform) {
                var plat = mapConfig.specialZones.platform;
                oneWayPlatforms.push({
                    x: plat.rect[0],
                    y: plat.rect[1],
                    width: plat.rect[2],
                    height: plat.rect[3]
                });
            }

            // 斜坡
            if (mapConfig.specialZones.slope) {
                var slope = mapConfig.specialZones.slope;
                slopeZones.push({
                    startX: slope.start[0],
                    startY: slope.start[1],
                    endX: slope.end[0],
                    endY: slope.end[1]
                });
            }
        }

        console.log('[Physics] 物理系统初始化完成');
        console.log('[Physics] 静态碰撞体:', staticColliders.length);
        console.log('[Physics] 梯子区域:', ladderZones.length);
    };

    // ========================================
    // 碰撞检测
    // ========================================

    /**
     * 检测实体与静态碰撞体的碰撞
     * @param {Object} entity - 实体对象 {x, y, width, height, velocityY}
     * @param {number} newX - 新X位置
     * @param {number} newY - 新Y位置
     * @param {boolean} isDropping - 是否正在下落穿透
     * @returns {Object} {x, y, onGround, hitWall}
     */
    self.resolveCollision = function(entity, newX, newY, isDropping) {
        var result = {
            x: newX,
            y: newY,
            onGround: false,
            hitWall: false,
            onLadder: false
        };

        var entityRect = {
            x: newX - entity.width / 2,
            y: newY,
            width: entity.width,
            height: entity.height
        };

        // 检测是否在梯子上
        result.onLadder = self.isOnLadder(newX, newY, entity.height);

        // 如果在梯子上且正在攀爬，限制y坐标在梯子范围内
        if (result.onLadder && entity.isClimbing) {
            // 找到当前梯子并限制y坐标
            var currentLadder = self.getLadderAt(newX, newY);
            if (currentLadder) {
                var ladderTop = currentLadder.y + currentLadder.height;
                var ladderBottom = currentLadder.y;
                
                // 限制y坐标不超过梯子范围
                if (result.y > ladderTop) {
                    result.y = ladderTop;
                }
                if (result.y < ladderBottom) {
                    result.y = ladderBottom;
                }
            }
            return result;
        }

        // 检测与静态碰撞体的碰撞
        for (var i = 0; i < staticColliders.length; i++) {
            var collider = staticColliders[i];
            
            if (Utils.rectCollision(entityRect, collider)) {
                // 根据碰撞体类型处理
                if (collider.type === 'ground' || collider.type === 'floor' || collider.type === 'roof') {
                    // 地板/天花板碰撞
                    var entityBottom = entityRect.y;
                    var entityTop = entityRect.y + entity.height;
                    var colliderTop = collider.y + collider.height;
                    var colliderBottom = collider.y;

                    // 从上方落下（增加容差判断）
                    // 条件：正在下落，且实体底部接近或在地板内
                    if (entity.velocityY <= 0 && entityBottom <= colliderTop + 0.1 && entityBottom >= colliderBottom) {
                        result.y = colliderTop;
                        result.onGround = true;
                    }
                    // 从下方撞到天花板
                    else if (entity.velocityY > 0 && entityTop > colliderBottom && entityTop < colliderTop) {
                        result.y = colliderBottom - entity.height;
                    }
                } else if (collider.type === 'wall') {
                    // 墙壁碰撞
                    var entityLeft = entityRect.x;
                    var entityRight = entityRect.x + entity.width;
                    var colliderLeft = collider.x;
                    var colliderRight = collider.x + collider.width;

                    // 从左侧撞墙
                    if (entityRight > colliderLeft && entityLeft < colliderLeft) {
                        result.x = colliderLeft - entity.width / 2;
                        result.hitWall = true;
                    }
                    // 从右侧撞墙
                    else if (entityLeft < colliderRight && entityRight > colliderRight) {
                        result.x = colliderRight + entity.width / 2;
                        result.hitWall = true;
                    }
                }
            }
        }

        // 检测单向平台
        if (!isDropping) {
            for (var j = 0; j < oneWayPlatforms.length; j++) {
                var platform = oneWayPlatforms[j];
                var platRect = {
                    x: platform.x,
                    y: platform.y,
                    width: platform.width,
                    height: platform.height
                };

                // 只有从上方落下时才碰撞
                if (entity.velocityY <= 0) {
                    var newEntityRect = {
                        x: result.x - entity.width / 2,
                        y: result.y,
                        width: entity.width,
                        height: entity.height
                    };

                    if (Utils.rectCollision(newEntityRect, platRect)) {
                        var entityBottom = newEntityRect.y;
                        var platTop = platform.y + platform.height;
                        
                        // 检查之前是否在平台上方
                        if (entity.y >= platTop && entityBottom < platTop) {
                            result.y = platTop;
                            result.onGround = true;
                        }
                    }
                }
            }
        }

        // 检测斜坡
        for (var k = 0; k < slopeZones.length; k++) {
            var slope = slopeZones[k];
            if (result.x >= slope.startX && result.x <= slope.endX) {
                // 计算斜坡上的Y坐标
                var t = (result.x - slope.startX) / (slope.endX - slope.startX);
                var slopeY = slope.startY + t * (slope.endY - slope.startY);
                
                if (result.y < slopeY && entity.velocityY <= 0) {
                    result.y = slopeY;
                    result.onGround = true;
                }
            }
        }

        // ========================================
        // 全局最低边界检查（防止掉出地图）
        // ========================================
        // 1F 地板顶部是 Y=0.3，确保实体不会掉到地板以下
        var groundMinY = 0.3;
        if (result.y < groundMinY) {
            result.y = groundMinY;
            result.onGround = true;
        }

        return result;
    };

    /**
     * 检测是否在梯子上
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} height - 实体高度
     * @returns {boolean}
     */
    self.isOnLadder = function(x, y, height) {
        for (var i = 0; i < ladderZones.length; i++) {
            var ladder = ladderZones[i];
            var ladderRect = {
                x: ladder.x - ladder.width / 2,
                y: ladder.y,
                width: ladder.width,
                height: ladder.height
            };

            // 检查实体中心点是否在梯子范围内
            if (x >= ladderRect.x && x <= ladderRect.x + ladderRect.width) {
                if (y >= ladderRect.y && y <= ladderRect.y + ladderRect.height) {
                    return true;
                }
            }
        }
        return false;
    };

    /**
     * 获取当前所在的梯子
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {Object|null}
     */
    self.getLadderAt = function(x, y) {
        for (var i = 0; i < ladderZones.length; i++) {
            var ladder = ladderZones[i];
            var ladderRect = {
                x: ladder.x - ladder.width / 2,
                y: ladder.y,
                width: ladder.width,
                height: ladder.height
            };

            // 减少顶部检测容差，避免刚离开梯子的角色被误判
            // 底部容差: -0.3，顶部容差: +0.1
            if (x >= ladderRect.x && x <= ladderRect.x + ladderRect.width) {
                if (y >= ladderRect.y - 0.3 && y <= ladderRect.y + ladderRect.height + 0.1) {
                    return ladder;
                }
            }
        }
        return null;
    };

    /**
     * 应用重力
     * @param {Object} entity - 实体对象
     * @param {number} dt - 帧时间
     * @returns {number} 新的垂直速度
     */
    self.applyGravity = function(entity, dt) {
        // 如果在梯子上且正在攀爬，不应用重力
        if (entity.isClimbing) {
            return 0;
        }
        
        return entity.velocityY - gravity * dt;
    };

    // ========================================
    // 活板门相关
    // ========================================

    // 活板门碰撞体（由游戏逻辑动态管理）
    var trapdoorColliders = [];

    /**
     * 添加活板门碰撞体
     * @param {Object} trapdoor - 活板门对象
     */
    self.addTrapdoorCollider = function(trapdoor) {
        trapdoorColliders.push(trapdoor);
    };

    /**
     * 移除活板门碰撞体
     * @param {string} id - 活板门ID
     */
    self.removeTrapdoorCollider = function(id) {
        trapdoorColliders = trapdoorColliders.filter(function(t) {
            return t.id !== id;
        });
    };

    /**
     * 检测与活板门的碰撞
     * @param {Object} entityRect - 实体矩形
     * @returns {Object|null} 碰撞的活板门
     */
    self.checkTrapdoorCollision = function(entityRect) {
        for (var i = 0; i < trapdoorColliders.length; i++) {
            var trapdoor = trapdoorColliders[i];
            if (trapdoor.state === 'closed') {
                var trapRect = {
                    x: trapdoor.x,
                    y: trapdoor.y,
                    width: trapdoor.width,
                    height: trapdoor.height
                };
                if (Utils.rectCollision(entityRect, trapRect)) {
                    return trapdoor;
                }
            }
        }
        return null;
    };

    // ========================================
    // 射线检测
    // ========================================

    /**
     * 简单的射线检测（用于AI视线判断）
     * @param {number} startX 
     * @param {number} startY 
     * @param {number} endX 
     * @param {number} endY 
     * @returns {boolean} 是否有遮挡
     */
    self.raycast = function(startX, startY, endX, endY) {
        // 简化实现：检测射线与墙壁的相交
        // 实际游戏中子弹无视遮挡，所以这主要用于AI
        
        var dx = endX - startX;
        var dy = endY - startY;
        var steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
        
        for (var i = 0; i <= steps; i++) {
            var t = i / steps;
            var checkX = startX + dx * t;
            var checkY = startY + dy * t;
            
            for (var j = 0; j < staticColliders.length; j++) {
                var collider = staticColliders[j];
                if (collider.type === 'wall') {
                    if (Utils.pointInRect(checkX, checkY, collider)) {
                        return true; // 有遮挡
                    }
                }
            }
        }
        
        return false; // 无遮挡
    };

    // ========================================
    // 辅助方法
    // ========================================

    // ========================================
    // 视线检测（Line of Sight）
    // ========================================

    /**
     * 检查两点之间是否有视线（无障碍物阻挡）
     * @param {number} x1 - 起点X
     * @param {number} y1 - 起点Y
     * @param {number} x2 - 终点X
     * @param {number} y2 - 终点Y
     * @returns {boolean} true=有视线，false=被阻挡
     */
    self.hasLineOfSight = function(x1, y1, x2, y2) {
        // 遍历所有静态碰撞体，检查是否与射线相交
        for (var i = 0; i < staticColliders.length; i++) {
            var collider = staticColliders[i];
            
            // 检查所有会阻挡视线的类型
            if (collider.type === 'wall' || 
                collider.type === 'floor' || 
                collider.type === 'ground' || 
                collider.type === 'roof') {
                
                if (lineIntersectsRect(x1, y1, x2, y2, collider)) {
                    return false; // 被阻挡
                }
            }
        }
        
        return true; // 无阻挡，有视线
    };

    /**
     * 检查线段是否与矩形相交
     * 使用参数化线段检测算法
     * @param {number} x1 - 线段起点X
     * @param {number} y1 - 线段起点Y
     * @param {number} x2 - 线段终点X
     * @param {number} y2 - 线段终点Y
     * @param {Object} rect - 矩形 {x, y, width, height}
     * @returns {boolean}
     */
    function lineIntersectsRect(x1, y1, x2, y2, rect) {
        var rectLeft = rect.x;
        var rectRight = rect.x + rect.width;
        var rectBottom = rect.y;
        var rectTop = rect.y + rect.height;

        // 线段方向
        var dx = x2 - x1;
        var dy = y2 - y1;

        // 参数 t 的范围 [tMin, tMax]
        var tMin = 0;
        var tMax = 1;

        // 检查 X 方向
        if (dx === 0) {
            // 垂直线段
            if (x1 < rectLeft || x1 > rectRight) {
                return false;
            }
        } else {
            var t1 = (rectLeft - x1) / dx;
            var t2 = (rectRight - x1) / dx;
            if (t1 > t2) { var temp = t1; t1 = t2; t2 = temp; }
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            if (tMin > tMax) return false;
        }

        // 检查 Y 方向
        if (dy === 0) {
            // 水平线段
            if (y1 < rectBottom || y1 > rectTop) {
                return false;
            }
        } else {
            var t1 = (rectBottom - y1) / dy;
            var t2 = (rectTop - y1) / dy;
            if (t1 > t2) { var temp = t1; t1 = t2; t2 = temp; }
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            if (tMin > tMax) return false;
        }

        return true; // 线段与矩形相交
    }

    /**
     * 获取所有静态碰撞体（调试用）
     * @returns {Array}
     */
    self.getStaticColliders = function() {
        return staticColliders;
    };

    /**
     * 获取所有梯子区域
     * @returns {Array}
     */
    self.getLadderZones = function() {
        return ladderZones;
    };

    /**
     * 获取单向平台
     * @returns {Array}
     */
    self.getOneWayPlatforms = function() {
        return oneWayPlatforms;
    };

    /**
     * 获取斜坡区域
     * @returns {Array}
     */
    self.getSlopeZones = function() {
        return slopeZones;
    };

    console.log('[Physics] 物理模块加载完成');
    return self;
})();

