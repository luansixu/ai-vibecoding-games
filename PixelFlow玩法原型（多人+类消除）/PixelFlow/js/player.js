/**
 * 玩家系统 - 管理多人对战模式的玩家状态
 */
const Player = (function() {
    // 玩家列表
    let players = [];
    // 当前操作的玩家索引
    let currentIndex = 0;
    // 游戏计时器（秒）
    let gameTimer = 0;
    let timerRunning = false;
    
    /**
     * 初始化玩家系统
     */
    function init() {
        players = [];
        currentIndex = 0;
        gameTimer = CONFIG.MultiPlayer.timeLimit || 120;
        timerRunning = false;
        
        const config = CONFIG.MultiPlayer;
        if (!config || !config.enabled) return;
        
        // 根据配置创建玩家
        config.players.forEach(function(p) {
            // 初始化道具数量
            var items = {};
            if (CONFIG.Items && CONFIG.Items.enabled) {
                items = {
                    wildCard: CONFIG.Items.wildCard ? CONFIG.Items.wildCard.initialCount : 3,
                    enhanceCard: CONFIG.Items.enhanceCard ? CONFIG.Items.enhanceCard.initialCount : 3,
                    speedCard: CONFIG.Items.speedCard ? CONFIG.Items.speedCard.initialCount : 3
                };
            }
            
            players.push({
                id: p.id,
                name: p.name,
                species: p.species,
                icon: p.icon,
                baseColor: p.baseColor,
                score: config.initialScore || 100,  // 开局分数
                hand: [],              // 手牌（角色数组）
                waitingSlots: [],      // 战备席（走完一圈后回来的角色）
                trackCharacters: [],   // 轨道上的角色
                items: items,          // 道具持有数量
                deck: [],              // 牌库（待抽取的角色数据）
                discardPile: [],       // 弃牌区（用完子弹或战备区满时进入）
                // Buff 状态
                buffs: {
                    enhanceSlot: { active: false, endTime: 0, extraSlots: 0 },  // 增强牌效果
                    speedBoost: { active: false, endTime: 0, multiplier: 1 }    // 加速牌效果
                }
            });
        });
        
        console.log('玩家系统初始化完成，玩家数:', players.length, '，初始分数:', config.initialScore);
    }
    
    /**
     * 开始计时
     */
    function startTimer() {
        gameTimer = CONFIG.MultiPlayer.timeLimit || 120;
        timerRunning = true;
    }
    
    /**
     * 更新计时器
     */
    function updateTimer(deltaSeconds) {
        if (timerRunning && gameTimer > 0) {
            gameTimer -= deltaSeconds;
            if (gameTimer < 0) gameTimer = 0;
        }
    }
    
    /**
     * 获取剩余时间
     */
    function getRemainingTime() {
        return Math.max(0, Math.ceil(gameTimer));
    }
    
    /**
     * 获取格式化的剩余时间（分:秒）
     */
    function getFormattedTime() {
        var seconds = getRemainingTime();
        var min = Math.floor(seconds / 60);
        var sec = seconds % 60;
        return min + ':' + (sec < 10 ? '0' : '') + sec;
    }
    
    /**
     * 检查时间是否用完
     */
    function isTimeUp() {
        return timerRunning && gameTimer <= 0;
    }
    
    /**
     * 停止计时
     */
    function stopTimer() {
        timerRunning = false;
    }
    
    /**
     * 暂停计时（别名）
     */
    function pauseTimer() {
        timerRunning = false;
    }
    
    /**
     * 获取所有玩家
     */
    function getPlayers() {
        return players;
    }
    
    /**
     * 根据索引获取玩家
     */
    function getPlayerByIndex(index) {
        return players[index] || null;
    }
    
    /**
     * 获取剩余时间（别名）
     */
    function getTimeRemaining() {
        return getRemainingTime();
    }
    
    /**
     * 获取指定ID的玩家
     */
    function getPlayer(id) {
        return players.find(function(p) { return p.id === id; });
    }
    
    /**
     * 获取当前操作的玩家
     */
    function getCurrent() {
        return players[currentIndex] || null;
    }
    
    /**
     * 获取当前玩家索引
     */
    function getCurrentIndex() {
        return currentIndex;
    }
    
    /**
     * 切换到指定索引的玩家
     */
    function setCurrentIndex(index) {
        if (index >= 0 && index < players.length) {
            currentIndex = index;
        }
    }
    
    /**
     * 切换到指定索引的玩家（别名）
     */
    function switchToPlayer(index) {
        setCurrentIndex(index);
    }
    
    /**
     * 切换到下一个玩家
     */
    function switchPlayer() {
        currentIndex = (currentIndex + 1) % players.length;
        return getCurrent();
    }
    
    /**
     * 增加指定玩家的得分
     */
    function addScore(playerId, points) {
        var player = getPlayer(playerId);
        if (player) {
            player.score += points;
            if (points > 0) {
                console.log(player.name + ' 得分 +' + points + '，当前总分: ' + player.score);
            } else {
                console.log(player.name + ' 扣分 ' + points + '，当前总分: ' + player.score);
            }
        }
    }
    
    /**
     * 扣除指定玩家的分数
     */
    function deductScore(playerId, points) {
        addScore(playerId, -points);
    }
    
    /**
     * 获取所有玩家的得分（排序后）
     */
    function getScores() {
        return players.map(function(p) {
            return {
                id: p.id,
                name: p.name,
                icon: p.icon,
                species: p.species,
                score: p.score
            };
        }).sort(function(a, b) { return b.score - a.score; });
    }
    
    /**
     * 获取所有玩家（不排序）
     */
    function getAllPlayers() {
        return players;
    }
    
    /**
     * 获取玩家数量
     */
    function getPlayerCount() {
        return players.length;
    }
    
    /**
     * 为指定玩家添加手牌
     */
    function addToHand(playerId, character) {
        var player = getPlayer(playerId);
        if (player && player.hand.length < CONFIG.MultiPlayer.handSize) {
            character.ownerId = playerId;
            character.species = player.species;
            player.hand.push(character);
            return true;
        }
        return false;
    }
    
    /**
     * 从指定玩家手牌中移除角色
     */
    function removeFromHand(playerId, characterIndex) {
        var player = getPlayer(playerId);
        if (player && characterIndex >= 0 && characterIndex < player.hand.length) {
            return player.hand.splice(characterIndex, 1)[0];
        }
        return null;
    }
    
    /**
     * 获取指定玩家的手牌
     */
    function getHand(playerId) {
        var player = getPlayer(playerId);
        return player ? player.hand : [];
    }
    
    // ==================== 战备席方法 ====================
    
    /**
     * 将角色添加到战备席
     * 返回: true=成功, false=战备席已满（触发溢出惩罚）
     */
    function addToWaitingSlot(playerId, character) {
        var player = getPlayer(playerId);
        if (!player) return false;
        
        // 使用有效的战备席大小（考虑增强牌buff）
        var maxSlots = getEffectiveWaitingSlotSize(playerId);
        
        if (player.waitingSlots.length < maxSlots) {
            character.state = 'waiting_slot';
            player.waitingSlots.push(character);
            console.log(player.name + ' 的角色进入战备席，当前战备席: ' + player.waitingSlots.length + '/' + maxSlots);
            return true;
        } else {
            // 战备席已满，将角色移入弃牌区（不变灰，因为还有子弹）
            character.state = 'discarded';
            character.discardReason = 'overflow';  // 溢出原因
            player.discardPile.push(character);
            
            // 扣分
            var penalty = CONFIG.MultiPlayer.overflowPenalty || 40;
            deductScore(playerId, penalty);
            console.log(player.name + ' 战备席已满！角色进入弃牌区，扣除 ' + penalty + ' 分');
            return false;
        }
    }
    
    /**
     * 从战备席移除角色
     */
    function removeFromWaitingSlot(playerId, slotIndex) {
        var player = getPlayer(playerId);
        if (player && slotIndex >= 0 && slotIndex < player.waitingSlots.length) {
            return player.waitingSlots.splice(slotIndex, 1)[0];
        }
        return null;
    }
    
    /**
     * 获取指定玩家的战备席
     */
    function getWaitingSlots(playerId) {
        var player = getPlayer(playerId);
        return player ? player.waitingSlots : [];
    }
    
    // ==================== 弃牌区方法 ====================
    
    /**
     * 将角色添加到弃牌区
     * @param playerId 玩家ID
     * @param character 角色对象
     * @param reason 弃牌原因: 'empty'=子弹用完, 'overflow'=战备区满
     */
    function addToDiscardPile(playerId, character, reason) {
        var player = getPlayer(playerId);
        if (!player) return;
        
        character.state = 'discarded';
        character.discardReason = reason || 'empty';
        
        // 如果是子弹用完，标记为灰色
        if (reason === 'empty') {
            character.isGrayed = true;
        }
        
        player.discardPile.push(character);
        console.log(player.name + ' 的角色进入弃牌区，原因: ' + (reason === 'empty' ? '子弹用完' : '战备区满') + '，弃牌区数量: ' + player.discardPile.length);
    }
    
    /**
     * 获取指定玩家的弃牌区
     */
    function getDiscardPile(playerId) {
        var player = getPlayer(playerId);
        return player ? player.discardPile : [];
    }
    
    /**
     * 获取弃牌区数量
     */
    function getDiscardPileCount(playerId) {
        var player = getPlayer(playerId);
        return player && player.discardPile ? player.discardPile.length : 0;
    }
    
    /**
     * 清空弃牌区
     */
    function clearDiscardPile(playerId) {
        var player = getPlayer(playerId);
        if (player) {
            player.discardPile = [];
        }
    }
    
    /**
     * 重新洗牌（消耗分数，重新生成手牌）
     * 返回: true=成功, false=分数不足
     */
    function shuffleHand(playerId, generateNewHand) {
        var player = getPlayer(playerId);
        if (!player) return false;
        
        var cost = CONFIG.MultiPlayer.shuffleCost || 20;
        
        if (player.score < cost) {
            console.log(player.name + ' 分数不足，无法洗牌（需要 ' + cost + ' 分）');
            return false;
        }
        
        // 扣分
        deductScore(playerId, cost);
        
        // 清空当前手牌
        player.hand = [];
        
        // 生成新手牌（由外部函数实现）
        if (generateNewHand) {
            generateNewHand(player);
        }
        
        console.log(player.name + ' 重新洗牌，消耗 ' + cost + ' 分');
        return true;
    }
    
    /**
     * 将角色添加到轨道
     */
    function addToTrack(playerId, character) {
        var player = getPlayer(playerId);
        if (player) {
            player.trackCharacters.push(character);
        }
    }
    
    /**
     * 从轨道移除角色
     */
    function removeFromTrack(playerId, character) {
        var player = getPlayer(playerId);
        if (player) {
            var index = player.trackCharacters.indexOf(character);
            if (index !== -1) {
                player.trackCharacters.splice(index, 1);
            }
        }
    }
    
    /**
     * 获取指定玩家轨道上的角色
     */
    function getTrackCharacters(playerId) {
        var player = getPlayer(playerId);
        return player ? player.trackCharacters : [];
    }
    
    /**
     * 获取所有轨道上的角色
     */
    function getAllTrackCharacters() {
        var all = [];
        players.forEach(function(p) {
            all = all.concat(p.trackCharacters);
        });
        return all;
    }
    
    /**
     * 重置所有玩家状态（新一局）
     */
    function reset() {
        var initialScore = CONFIG.MultiPlayer.initialScore || 100;
        players.forEach(function(p) {
            p.score = initialScore;
            p.hand = [];
            p.waitingSlots = [];
            p.trackCharacters = [];
            p.discardPile = [];  // 清空弃牌区
        });
        currentIndex = 0;
    }
    
    /**
     * 检查是否启用多人模式
     */
    function isMultiPlayerEnabled() {
        return CONFIG.MultiPlayer && CONFIG.MultiPlayer.enabled;
    }
    
    // ==================== 道具方法 ====================
    
    /**
     * 获取玩家的道具数量
     */
    function getItemCount(playerId, itemId) {
        var player = getPlayer(playerId);
        if (player && player.items) {
            return player.items[itemId] || 0;
        }
        return 0;
    }
    
    /**
     * 使用道具（减少数量）
     * 返回: true=成功使用, false=数量不足
     */
    function useItem(playerId, itemId) {
        var player = getPlayer(playerId);
        if (player && player.items && player.items[itemId] > 0) {
            player.items[itemId]--;
            console.log(player.name + ' 使用了道具: ' + itemId + '，剩余: ' + player.items[itemId]);
            return true;
        }
        console.log('道具使用失败：数量不足');
        return false;
    }
    
    /**
     * 获取玩家所有道具
     */
    function getItems(playerId) {
        var player = getPlayer(playerId);
        return player ? player.items : {};
    }
    
    // ==================== Buff 系统方法 ====================
    
    /**
     * 激活增强牌效果（增加战备席栏位）
     */
    function activateEnhanceSlot(playerId, duration, extraSlots) {
        var player = getPlayer(playerId);
        if (!player) return;
        
        var now = Date.now();
        player.buffs.enhanceSlot = {
            active: true,
            endTime: now + duration * 1000,
            extraSlots: extraSlots
        };
        console.log(player.name + ' 激活增强牌，战备席+' + extraSlots + '，持续' + duration + '秒');
    }
    
    /**
     * 激活加速牌效果（动物速度翻倍）
     */
    function activateSpeedBoost(playerId, duration, multiplier) {
        var player = getPlayer(playerId);
        if (!player) return;
        
        var now = Date.now();
        player.buffs.speedBoost = {
            active: true,
            endTime: now + duration * 1000,
            multiplier: multiplier
        };
        console.log(player.name + ' 激活加速牌，速度×' + multiplier + '，持续' + duration + '秒');
    }
    
    /**
     * 更新所有玩家的 buff 状态
     */
    function updateBuffs() {
        var now = Date.now();
        var baseSlotSize = CONFIG.MultiPlayer.waitingSlotSize || 3;
        
        players.forEach(function(player) {
            // 检查增强牌是否到期
            if (player.buffs.enhanceSlot.active && now >= player.buffs.enhanceSlot.endTime) {
                var extraSlots = player.buffs.enhanceSlot.extraSlots;
                player.buffs.enhanceSlot.active = false;
                player.buffs.enhanceSlot.extraSlots = 0;
                console.log(player.name + ' 的增强牌效果已结束');
                
                // 检查战备席是否超出基础限制，如果超出则将多余的卡牌移入弃牌区
                var waitingSlots = player.waitingSlots || [];
                if (waitingSlots.length > baseSlotSize) {
                    // 计算需要移除的数量
                    var removeCount = waitingSlots.length - baseSlotSize;
                    var delay = 0;
                    
                    // 从最后一个开始移除，使用动画
                    for (var i = 0; i < removeCount; i++) {
                        var slotIndex = waitingSlots.length - 1 - i;  // 当前要移除的槽位索引
                        var removedCard = waitingSlots[slotIndex];
                        
                        if (removedCard && window.Game && window.Game.triggerCardFlyToDiscard) {
                            // 使用闭包保存卡牌数据
                            (function(card, index, delayTime) {
                                var cardData = {
                                    color: card.color,
                                    ammo: card.ammo
                                };
                                
                                // 触发飞行动画
                                window.Game.triggerCardFlyToDiscard(
                                    player.id,
                                    index,
                                    cardData,
                                    function(data) {
                                        // 动画完成后添加到弃牌区
                                        player.discardPile.push({
                                            color: data.color,
                                            ammo: data.ammo,
                                            isGrayed: false,
                                            isOverflow: true
                                        });
                                        console.log(player.name + ' 的多余战备席卡牌（' + data.color + ', 子弹:' + data.ammo + '）移入弃牌区');
                                    },
                                    delayTime
                                );
                            })(removedCard, slotIndex, delay);
                            
                            delay += 150;  // 每张卡牌间隔150ms
                        }
                    }
                    
                    // 直接移除战备席中超出的卡牌（动画只是视觉效果）
                    while (waitingSlots.length > baseSlotSize) {
                        waitingSlots.pop();
                    }
                }
            }
            
            // 检查加速牌是否到期
            if (player.buffs.speedBoost.active && now >= player.buffs.speedBoost.endTime) {
                player.buffs.speedBoost.active = false;
                player.buffs.speedBoost.multiplier = 1;
                console.log(player.name + ' 的加速牌效果已结束');
            }
        });
    }
    
    /**
     * 获取玩家当前有效的战备席上限
     */
    function getEffectiveWaitingSlotSize(playerId) {
        var player = getPlayer(playerId);
        if (!player) return CONFIG.MultiPlayer.waitingSlotSize || 3;
        
        var baseSize = CONFIG.MultiPlayer.waitingSlotSize || 3;
        var extra = player.buffs.enhanceSlot.active ? player.buffs.enhanceSlot.extraSlots : 0;
        return baseSize + extra;
    }
    
    /**
     * 获取玩家当前有效的速度倍数
     */
    function getSpeedMultiplier(playerId) {
        var player = getPlayer(playerId);
        if (!player) return 1;
        
        return player.buffs.speedBoost.active ? player.buffs.speedBoost.multiplier : 1;
    }
    
    /**
     * 获取玩家的 buff 状态
     */
    function getBuffs(playerId) {
        var player = getPlayer(playerId);
        return player ? player.buffs : null;
    }
    
    /**
     * 获取获胜者（得分最高的玩家）
     */
    function getWinner() {
        if (players.length === 0) return null;
        
        var sorted = getScores();
        // 检查是否有平局
        if (sorted.length > 1 && sorted[0].score === sorted[1].score) {
            return { winner: sorted[0], tie: true, tied: sorted.filter(function(p) { return p.score === sorted[0].score; }) };
        }
        return { winner: sorted[0], tie: false };
    }
    
    // ==================== 牌库系统方法 ====================
    
    /**
     * 设置玩家的牌库
     * @param playerId 玩家ID
     * @param deckCards 牌库数组（每个元素包含 color 和 ammo）
     */
    function setDeck(playerId, deckCards) {
        var player = getPlayer(playerId);
        if (player) {
            player.deck = deckCards || [];
            console.log(player.name + ' 的牌库已设置，共 ' + player.deck.length + ' 张牌');
        }
    }
    
    /**
     * 获取玩家的牌库
     */
    function getDeck(playerId) {
        var player = getPlayer(playerId);
        return player ? player.deck : [];
    }
    
    /**
     * 获取牌库剩余数量
     */
    function getDeckCount(playerId) {
        var player = getPlayer(playerId);
        return player ? player.deck.length : 0;
    }
    
    /**
     * 从牌库抽取指定数量的牌
     * @param playerId 玩家ID
     * @param count 抽取数量
     * @returns 抽取的牌数据数组
     */
    function drawFromDeck(playerId, count) {
        var player = getPlayer(playerId);
        if (!player || player.deck.length === 0) return [];
        
        var drawn = [];
        var toDraw = Math.min(count, player.deck.length);
        
        for (var i = 0; i < toDraw; i++) {
            // 随机抽取一张
            var randomIndex = Math.floor(Math.random() * player.deck.length);
            drawn.push(player.deck.splice(randomIndex, 1)[0]);
        }
        
        console.log(player.name + ' 从牌库抽取 ' + drawn.length + ' 张牌，剩余 ' + player.deck.length + ' 张');
        return drawn;
    }
    
    /**
     * 将手牌放回牌库
     * @param playerId 玩家ID
     * @returns 放回的牌数量
     */
    function returnHandToDeck(playerId) {
        var player = getPlayer(playerId);
        if (!player) return 0;
        
        var returnedCount = 0;
        
        // 将手牌中的角色转换为牌库格式并放回
        player.hand.forEach(function(character) {
            player.deck.push({
                color: character.color,
                ammo: character.ammo
            });
            returnedCount++;
        });
        
        // 清空手牌
        player.hand = [];
        
        // 打乱牌库顺序
        for (var i = player.deck.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var temp = player.deck[i];
            player.deck[i] = player.deck[j];
            player.deck[j] = temp;
        }
        
        if (returnedCount > 0) {
            console.log(player.name + ' 将 ' + returnedCount + ' 张手牌放回牌库，牌库现有 ' + player.deck.length + ' 张');
        }
        
        return returnedCount;
    }
    
    /**
     * 检查牌库是否为空
     */
    function isDeckEmpty(playerId) {
        var player = getPlayer(playerId);
        return !player || player.deck.length === 0;
    }
    
    /**
     * 清空牌库
     */
    function clearDeck(playerId) {
        var player = getPlayer(playerId);
        if (player) {
            player.deck = [];
        }
    }
    
    // 公开接口
    return {
        init: init,
        getPlayer: getPlayer,
        getPlayerByIndex: getPlayerByIndex,
        getCurrent: getCurrent,
        getCurrentIndex: getCurrentIndex,
        setCurrentIndex: setCurrentIndex,
        switchToPlayer: switchToPlayer,
        switchPlayer: switchPlayer,
        addScore: addScore,
        deductScore: deductScore,
        getScores: getScores,
        getAllPlayers: getAllPlayers,
        getPlayers: getPlayers,
        getPlayerCount: getPlayerCount,
        // 手牌
        addToHand: addToHand,
        removeFromHand: removeFromHand,
        getHand: getHand,
        // 战备席
        addToWaitingSlot: addToWaitingSlot,
        removeFromWaitingSlot: removeFromWaitingSlot,
        getWaitingSlots: getWaitingSlots,
        shuffleHand: shuffleHand,
        // 轨道
        addToTrack: addToTrack,
        removeFromTrack: removeFromTrack,
        getTrackCharacters: getTrackCharacters,
        getAllTrackCharacters: getAllTrackCharacters,
        reset: reset,
        isMultiPlayerEnabled: isMultiPlayerEnabled,
        getWinner: getWinner,
        // 计时器
        startTimer: startTimer,
        updateTimer: updateTimer,
        getRemainingTime: getRemainingTime,
        getTimeRemaining: getTimeRemaining,
        getFormattedTime: getFormattedTime,
        isTimeUp: isTimeUp,
        stopTimer: stopTimer,
        pauseTimer: pauseTimer,
        // 道具
        getItemCount: getItemCount,
        useItem: useItem,
        getItems: getItems,
        // Buff 系统
        activateEnhanceSlot: activateEnhanceSlot,
        activateSpeedBoost: activateSpeedBoost,
        updateBuffs: updateBuffs,
        getEffectiveWaitingSlotSize: getEffectiveWaitingSlotSize,
        getSpeedMultiplier: getSpeedMultiplier,
        getBuffs: getBuffs,
        // 牌库
        setDeck: setDeck,
        getDeck: getDeck,
        getDeckCount: getDeckCount,
        drawFromDeck: drawFromDeck,
        isDeckEmpty: isDeckEmpty,
        clearDeck: clearDeck,
        returnHandToDeck: returnHandToDeck,
        // 弃牌区
        addToDiscardPile: addToDiscardPile,
        getDiscardPile: getDiscardPile,
        getDiscardPileCount: getDiscardPileCount,
        clearDiscardPile: clearDiscardPile
    };
})();

// 暴露到全局window对象，确保Pig类可以访问
window.Player = Player;
