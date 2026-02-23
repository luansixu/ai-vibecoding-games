/**
 * 角色实体类
 * 支持多种动物类型：小猪、小羊、小马
 * 支持多种轨道形状：菱形、三角形、圆形
 */
class Pig {
    constructor(x, y, color, ammo) {
        this.x = x;
        this.y = y;
        this.color = color;       // 方块匹配颜色
        this.ammo = ammo;
        this.maxAmmo = ammo;
        
        // 多人模式属性
        this.species = 'pig';     // 物种：pig/sheep/horse
        this.ownerId = null;      // 所属玩家ID
        this.bodyColor = color;   // 身体颜色（用于子弹，默认与方块颜色相同）
        
        this.state = 'feeder';
        
        // 轨道移动状态
        this.trackSegment = 0;
        this.segmentProgress = 0;
        this.trackAngle = Math.PI / 2; // 圆形轨道用的角度（从底部开始）
        
        this.targetX = 0;
        this.targetY = 0;
        
        this.lastShootPosition = -999;
        this.deathTimer = 0;
        this.bobOffset = Math.random() * Math.PI * 2;
        
        // 后坐力效果
        this.recoilX = 0;
        this.recoilY = 0;
        this.recoilDecay = 0.7;
        
        // 道具效果状态
        this.isFrozen = false;        // 是否被冻结
        this.freezeTimer = 0;         // 冻结剩余时间（帧）
        this.isKickedOut = false;     // 是否被踢出轨道
        this.kickOutTimer = 0;        // 踢出动画计时
        this.kickOutVelocity = { x: 0, y: 0 };  // 踢出速度
        
        // 跳跃上场状态
        this.jumpStartX = 0;          // 跳跃起点X
        this.jumpStartY = 0;          // 跳跃起点Y
        this.jumpProgress = 0;        // 跳跃进度 (0-1)
        this.jumpStartTime = 0;       // 跳跃开始时间（毫秒）
        this.jumpDuration = 300;      // 跳跃持续时间（毫秒）
        this.jumpHeight = 100;        // 跳跃高度
    }
    
    /**
     * 设置物种并更新身体颜色
     * @param {string} species - 物种类型: 'pig', 'sheep', 'horse'
     */
    setSpecies(species) {
        this.species = species;
        // 所有动物都使用卡牌颜色（方块匹配颜色）作为身体颜色和子弹颜色
        // 彩虹动物使用动态颜色
        if (this.color === 'rainbow') {
            this.bodyColor = '#FF69B4';  // 初始颜色（粉色）
            this.isRainbow = true;
        } else {
            this.bodyColor = this.color;
        }
    }
    
    // 获取彩虹动物的当前颜色（随时间变化）
    getRainbowColor() {
        if (!this.isRainbow) return this.color;
        const time = Date.now() / 1000;
        const hue = (time * 60) % 360;  // 每6秒一个完整周期
        return `hsl(${hue}, 80%, 60%)`;
    }
    
    getSpeedMultiplier() {
        let mult = 1.0;
        
        // 全局加速模式
        if (window.Game && window.Game.getSpeedMultiplier) {
            mult *= window.Game.getSpeedMultiplier();
        }
        
        // 玩家个人加速buff
        if (this.ownerId && window.Player && window.Player.getSpeedMultiplier) {
            const playerSpeedMult = window.Player.getSpeedMultiplier(this.ownerId);
            mult *= playerSpeedMult;
        }
        
        return mult;
    }
    
    // 检查是否有加速buff
    hasSpeedBoost() {
        if (this.ownerId && window.Player && window.Player.getSpeedMultiplier) {
            return window.Player.getSpeedMultiplier(this.ownerId) > 1;
        }
        return false;
    }
    
    isInSpeedUpMode() {
        if (window.Game && window.Game.isInSpeedUpMode) {
            return window.Game.isInSpeedUpMode();
        }
        return false;
    }
    
    getTrackType() {
        const track = CONFIG.Derived.track;
        return track ? (track.type || 'diamond') : 'diamond';
    }

    update() {
        const speedMult = this.getSpeedMultiplier();
        
        // 处理被踢出状态
        if (this.isKickedOut) {
            this.updateKickedOut();
            return;
        }
        
        // 处理冻结状态
        if (this.isFrozen) {
            this.freezeTimer--;
            if (this.freezeTimer <= 0) {
                this.isFrozen = false;
                console.log('角色解冻');
            }
            // 冻结时只更新浮动效果，不移动
            this.bobOffset += 0.02;  // 缓慢浮动
            return;
        }
        
        if (this.state === 'track') {
            this.updateTrackMovement();
        } else if (this.state === 'jumping_to_track') {
            // 跳跃上场动画
            this.updateJumpToTrack();
        } else if (this.state === 'moving_to_track') {
            this.moveToTarget(CONFIG.Pig.speed * 2 * speedMult, () => {
                this.state = 'track';
                this.trackSegment = 0;
                this.segmentProgress = 0;
                this.trackAngle = Math.PI / 2; // 圆形轨道起点
                this.initTrackPosition();
            });
        } else if (this.state === 'returning') {
            this.moveToTarget(CONFIG.Pig.speed * 5 * speedMult, () => {
                this.state = 'waiting_slot';
            });
        } else if (this.state === 'dying') {
            this.deathTimer--;
            if (this.deathTimer <= 0) {
                this.state = 'dead';
            }
        }
        
        this.bobOffset += 0.08 * speedMult;
        
        this.recoilX *= this.recoilDecay;
        this.recoilY *= this.recoilDecay;
        if (Math.abs(this.recoilX) < 0.1) this.recoilX = 0;
        if (Math.abs(this.recoilY) < 0.1) this.recoilY = 0;
    }
    
    /**
     * 冻结角色
     * @param duration 冻结时长（秒）
     */
    freeze(duration) {
        this.isFrozen = true;
        this.freezeTimer = duration * 60;  // 转换为帧数（假设60fps）
        console.log('角色被冻结 ' + duration + ' 秒');
    }
    
    /**
     * 踢出轨道
     */
    kickOut() {
        this.isKickedOut = true;
        this.kickOutTimer = 60;  // 1秒动画
        
        // 计算踢出方向（向外飞出）
        const centerX = CONFIG.Isometric.centerX;
        const centerY = CONFIG.Isometric.centerY;
        const dx = this.x - centerX;
        const dy = this.y - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        
        this.kickOutVelocity = {
            x: (dx / dist) * 15,
            y: (dy / dist) * 10 - 8  // 向上向外飞
        };
        
        console.log('角色被踢出轨道');
    }
    
    /**
     * 更新被踢出状态
     */
    updateKickedOut() {
        this.kickOutTimer--;
        
        // 应用速度
        this.x += this.kickOutVelocity.x;
        this.y += this.kickOutVelocity.y;
        
        // 重力效果
        this.kickOutVelocity.y += 0.5;
        
        // 旋转效果
        this.bobOffset += 0.3;
        
        // 动画结束后标记为死亡
        if (this.kickOutTimer <= 0) {
            this.state = 'dead';
            this.isKickedOut = false;
        }
    }
    
    initTrackPosition() {
        const tp = CONFIG.Derived.track.points;
        const trackType = this.getTrackType();
        
        if (trackType === 'triangle') {
            this.x = tp.bottomLeft.x;
            this.y = tp.bottomLeft.y;
        } else if (trackType === 'hexagon') {
            // 六边形轨道从第一个顶点开始
            this.x = tp.hexPoints[0].x;
            this.y = tp.hexPoints[0].y;
        } else if (trackType === 'circle') {
            this.x = tp.center.x + Math.cos(this.trackAngle) * tp.radius;
            this.y = tp.center.y + tp.baseOffset + Math.sin(this.trackAngle) * tp.radiusY;
        } else {
            this.x = tp.left.x;
            this.y = tp.bottom.y;
        }
    }

    draw(ctx) {
        if (this.state === 'dead') return;

        const radius = CONFIG.Pig.radius;
        const isSpeedUp = this.isInSpeedUpMode();
        
        // 被踢出时的特殊渲染
        if (this.isKickedOut) {
            ctx.save();
            ctx.globalAlpha = this.kickOutTimer / 60;  // 渐隐
            ctx.translate(this.x, this.y - CONFIG.Pig.height);
            ctx.rotate(this.bobOffset);  // 旋转
            ctx.translate(-this.x, -(this.y - CONFIG.Pig.height));
        }
        
        if (this.state === 'dying') {
            ctx.globalAlpha = (Math.floor(this.deathTimer / 4) % 2 === 0) ? 0.2 : 1.0;
        }

        let floatHeight = 0;
        if (this.state === 'track' || this.isFrozen) {
            floatHeight = Math.sin(this.bobOffset) * (this.isFrozen ? 1 : 3);
        }
        
        const drawX = this.x + this.recoilX;
        const drawY = this.y + this.recoilY;
        
        // 冻结效果：蓝色冰霜光环
        if (this.isFrozen) {
            const freezePulse = Math.sin(this.bobOffset * 4) * 0.2 + 0.8;
            ctx.beginPath();
            ctx.arc(drawX, drawY - CONFIG.Pig.height - floatHeight, radius + 10, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(100, 200, 255, ${0.4 * freezePulse})`;
            ctx.fill();
            
            // 冰晶效果
            ctx.strokeStyle = `rgba(150, 220, 255, ${0.8 * freezePulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(drawX, drawY - CONFIG.Pig.height - floatHeight, radius + 6, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        if (isSpeedUp && this.state === 'track' && !this.isFrozen) {
            const glowPulse = Math.sin(this.bobOffset * 2) * 0.3 + 0.7;
            ctx.beginPath();
            ctx.arc(drawX, drawY - CONFIG.Pig.height - floatHeight, radius + 8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 215, 0, ${0.3 * glowPulse})`;
            ctx.fill();
        }
        
        // 根据物种选择基础颜色和绘制方式
        let baseColor = this.color;
        if (this.species === 'sheep') {
            this.drawSheep(ctx, drawX, drawY, radius, floatHeight);
        } else if (this.species === 'horse') {
            this.drawHorse(ctx, drawX, drawY, radius, floatHeight);
        } else {
            this.drawPig(ctx, drawX, drawY, radius, floatHeight);
        }
        
        // 冻结时显示冰块图标
        if (this.isFrozen) {
            ctx.font = '16px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('❄️', drawX, drawY - CONFIG.Pig.height - floatHeight - radius - 10);
        }
        
        if (this.state === 'dying') {
            ctx.globalAlpha = 1.0;
        }
        
        if (this.isKickedOut) {
            ctx.restore();
        }
    }
    
    /**
     * 获取动物面朝的角度（朝向发射子弹的方向）
     * 返回值：角度（弧度），0表示朝右，PI/2表示朝下，PI表示朝左，-PI/2表示朝上
     */
    getFacingAngle() {
        if (this.state !== 'track') {
            return Math.PI; // 默认朝向（面朝屏幕下方/前方）
        }
        
        const trackType = this.getTrackType();
        const tp = CONFIG.Derived.track.points;
        
        if (trackType === 'circle' || trackType === 'hexagon') {
            // 圆形和六边形：朝向中心
            return Math.atan2(
                tp.center.y - this.y,
                tp.center.x - this.x
            );
        } else if (trackType === 'triangle') {
            // 三角形：根据当前边朝向内部
            if (this.trackSegment === 0) {
                return Math.PI / 2; // 朝下
            } else if (this.trackSegment === 1) {
                return Math.PI + Math.PI / 6; // 朝左下
            } else {
                return -Math.PI / 6; // 朝右下
            }
        } else {
            // 菱形/正方形：根据当前边朝向内部
            if (this.trackSegment === 0) {
                return Math.PI * 3 / 4; // 右上边，朝左下
            } else if (this.trackSegment === 1) {
                return Math.PI / 4; // 右下边，朝左上方向...实际朝中心
            } else if (this.trackSegment === 2) {
                return -Math.PI / 4; // 左下边，朝右上
            } else {
                return -Math.PI * 3 / 4; // 左上边，朝右下
            }
        }
    }
    
    // 绘制小猪（3D立方体风格）
    drawPig(ctx, drawX, drawY, radius, floatHeight) {
        const facingAngle = this.getFacingAngle();
        const drawColor = this.isRainbow ? this.getRainbowColor() : this.color;
        
        // 加速状态特效（在动物后面绘制）
        if (this.hasSpeedBoost()) {
            this.drawSpeedBoostEffect(ctx, drawX, drawY, radius, facingAngle);
        }
        
        const topY = Render3D.draw3DAnimalOnTrack(ctx, drawX, drawY, radius, 'pig', drawColor, floatHeight, facingAngle);
        this.drawAmmo(ctx, drawX, topY, radius);
        
        // 彩虹动物添加光环效果
        if (this.isRainbow) {
            this.drawRainbowGlow(ctx, drawX, drawY, radius);
        }
    }
    
    // 绘制小羊（3D立方体风格）
    drawSheep(ctx, drawX, drawY, radius, floatHeight) {
        const facingAngle = this.getFacingAngle();
        const drawColor = this.isRainbow ? this.getRainbowColor() : this.color;
        
        // 加速状态特效
        if (this.hasSpeedBoost()) {
            this.drawSpeedBoostEffect(ctx, drawX, drawY, radius, facingAngle);
        }
        
        const topY = Render3D.draw3DAnimalOnTrack(ctx, drawX, drawY, radius, 'sheep', drawColor, floatHeight, facingAngle);
        
        this.drawAmmo(ctx, drawX, topY, radius);
        
        if (this.isRainbow) {
            this.drawRainbowGlow(ctx, drawX, drawY, radius);
        }
    }
    
    // 绘制小马（3D立方体风格）
    drawHorse(ctx, drawX, drawY, radius, floatHeight) {
        const facingAngle = this.getFacingAngle();
        const drawColor = this.isRainbow ? this.getRainbowColor() : this.color;
        
        // 加速状态特效
        if (this.hasSpeedBoost()) {
            this.drawSpeedBoostEffect(ctx, drawX, drawY, radius, facingAngle);
        }
        
        const topY = Render3D.draw3DAnimalOnTrack(ctx, drawX, drawY, radius, 'horse', drawColor, floatHeight, facingAngle);
        
        this.drawAmmo(ctx, drawX, topY, radius);
        
        if (this.isRainbow) {
            this.drawRainbowGlow(ctx, drawX, drawY, radius);
        }
    }
    
    // 绘制加速状态特效（速度线 + 黄色发光）
    drawSpeedBoostEffect(ctx, drawX, drawY, radius, facingAngle) {
        ctx.save();
        const time = Date.now() / 1000;
        
        // 1. 黄色光环脉冲效果
        const pulse = 0.8 + Math.sin(time * 8) * 0.2;
        const glowGradient = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, radius * 2.5 * pulse);
        glowGradient.addColorStop(0, 'rgba(255, 230, 100, 0.4)');
        glowGradient.addColorStop(0.5, 'rgba(255, 200, 50, 0.2)');
        glowGradient.addColorStop(1, 'rgba(255, 180, 0, 0)');
        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius * 2.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // 2. 速度线效果（在移动方向的反方向绘制）
        const moveAngle = facingAngle + Math.PI;  // 移动方向的反向
        const lineCount = 4;
        const lineSpacing = radius * 0.6;
        
        for (let i = 0; i < lineCount; i++) {
            const offset = (time * 3 + i * 0.3) % 1;  // 动画偏移
            const alpha = 0.6 - offset * 0.6;  // 渐隐
            const dist = radius * 1.2 + offset * radius * 2;  // 距离
            
            // 稍微散开的位置
            const spreadAngle = (i - lineCount / 2 + 0.5) * 0.15;
            const lineX = drawX + Math.cos(moveAngle + spreadAngle) * dist;
            const lineY = drawY + Math.sin(moveAngle + spreadAngle) * dist * 0.5;  // Y方向压缩（等距视角）
            
            // 绘制速度线
            ctx.strokeStyle = `rgba(255, 220, 100, ${alpha})`;
            ctx.lineWidth = 3 - offset * 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(lineX, lineY);
            const lineLength = radius * (1.5 - offset);
            ctx.lineTo(
                lineX + Math.cos(moveAngle) * lineLength,
                lineY + Math.sin(moveAngle) * lineLength * 0.5
            );
            ctx.stroke();
        }
        
        // 3. 闪烁的加速图标 ⚡
        const iconPulse = 0.8 + Math.sin(time * 10) * 0.2;
        ctx.font = `bold ${12 * iconPulse}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(255, 230, 100, ${0.7 + Math.sin(time * 6) * 0.3})`;
        ctx.fillText('⚡', drawX, drawY - radius * 2);
        
        ctx.restore();
    }
    
    // 绘制彩虹光环效果
    drawRainbowGlow(ctx, drawX, drawY, radius) {
        ctx.save();
        const time = Date.now() / 1000;
        const pulse = 0.8 + Math.sin(time * 4) * 0.2;
        
        const gradient = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, radius * 2 * pulse);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
        gradient.addColorStop(0.5, 'rgba(255, 200, 100, 0.2)');
        gradient.addColorStop(1, 'rgba(255, 100, 200, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius * 2 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // 彩虹标记
        ctx.font = 'bold 12px Arial';
        ctx.fillStyle = 'white';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;
        ctx.textAlign = 'center';
        ctx.strokeText('🌈', drawX, drawY - radius - 20);
        ctx.fillText('🌈', drawX, drawY - radius - 20);
        
        ctx.restore();
    }
    
    // 绘制弹药数
    drawAmmo(ctx, drawX, topY, radius) {
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px Arial';
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 3;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const textY = topY - radius * 0.5;
        ctx.strokeText(this.ammo, drawX, textY);
        ctx.fillText(this.ammo, drawX, textY);
    }

    moveToTarget(speed, onComplete) {
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist <= speed) {
            this.x = this.targetX;
            this.y = this.targetY;
            if (onComplete) onComplete();
        } else {
            this.x += (dx / dist) * speed;
            this.y += (dy / dist) * speed;
        }
    }
    
    /**
     * 跳跃上场动画更新
     * 角色从战备席跳跃到轨道起点，带抛物线效果
     */
    updateJumpToTrack() {
        // 使用实际时间计算进度
        const elapsed = Date.now() - this.jumpStartTime;
        this.jumpProgress = Math.min(1, elapsed / this.jumpDuration);
        
        if (this.jumpProgress >= 1) {
            // 跳跃完成，到达轨道起点
            this.jumpProgress = 1;
            this.x = this.targetX;
            this.y = this.targetY;
            
            // 切换到轨道移动状态
            this.state = 'track';
            this.trackSegment = 0;
            this.segmentProgress = 0;
            this.trackAngle = Math.PI / 2; // 圆形轨道起点
            this.initTrackPosition();
            
            console.log('角色跳跃完成，开始沿轨道移动');
            return;
        }
        
        // 使用缓动函数（easeInOutQuad）使动画更平滑
        const t = this.jumpProgress;
        let easedT;
        if (t < 0.5) {
            easedT = 2 * t * t;
        } else {
            easedT = 1 - Math.pow(-2 * t + 2, 2) / 2;
        }
        
        // 计算水平和垂直位置（线性插值）
        const startX = this.jumpStartX;
        const startY = this.jumpStartY;
        const endX = this.targetX;
        const endY = this.targetY;
        
        this.x = startX + (endX - startX) * easedT;
        
        // 添加抛物线跳跃高度
        // 使用 sin 曲线模拟跳跃弧度，在中点达到最高
        const jumpArc = Math.sin(t * Math.PI) * this.jumpHeight;
        this.y = startY + (endY - startY) * easedT - jumpArc;
    }

    updateTrackMovement() {
        const trackType = this.getTrackType();
        
        if (trackType === 'triangle') {
            this.updateTriangleMovement();
        } else if (trackType === 'hexagon') {
            this.updateHexagonMovement();
        } else if (trackType === 'circle') {
            this.updateCircleMovement();
        } else {
            this.updateDiamondMovement();
        }
    }
    
    updateDiamondMovement() {
        const speedMult = this.getSpeedMultiplier();
        const speed = CONFIG.Pig.speed * 1.8 * speedMult;
        const tp = CONFIG.Derived.track.points;
        
        const segments = [
            { from: tp.left, to: tp.bottom },
            { from: tp.bottom, to: tp.right },
            { from: tp.right, to: tp.top },
            { from: tp.top, to: tp.left }
        ];
        
        const seg = segments[this.trackSegment];
        const segLength = Math.sqrt(
            Math.pow(seg.to.x - seg.from.x, 2) + 
            Math.pow(seg.to.y - seg.from.y, 2)
        );
        
        this.tryShootDiamond();
        
        if (this.state !== 'track') return;

        this.segmentProgress += speed / segLength;
        
        this.x = seg.from.x + (seg.to.x - seg.from.x) * this.segmentProgress;
        this.y = seg.from.y + (seg.to.y - seg.from.y) * this.segmentProgress;
        
        if (this.segmentProgress >= 1) {
            this.segmentProgress = 0;
            this.trackSegment++;
            
            if (this.trackSegment >= 4) {
                this.trackSegment = 0;
                this.onLapComplete();
            }
        }
    }
    
    updateTriangleMovement() {
        const speedMult = this.getSpeedMultiplier();
        const speed = CONFIG.Pig.speed * 1.8 * speedMult;
        const tp = CONFIG.Derived.track.points;
        
        // 三角形三条边：底边、右边、左边
        const segments = [
            { from: tp.bottomLeft, to: tp.bottomRight },  // 底边：左下 -> 右下
            { from: tp.bottomRight, to: tp.top },         // 右边：右下 -> 顶
            { from: tp.top, to: tp.bottomLeft }           // 左边：顶 -> 左下
        ];
        
        const seg = segments[this.trackSegment];
        const segLength = Math.sqrt(
            Math.pow(seg.to.x - seg.from.x, 2) + 
            Math.pow(seg.to.y - seg.from.y, 2)
        );
        
        this.tryShootTriangle();
        
        if (this.state !== 'track') return;

        this.segmentProgress += speed / segLength;
        
        this.x = seg.from.x + (seg.to.x - seg.from.x) * this.segmentProgress;
        this.y = seg.from.y + (seg.to.y - seg.from.y) * this.segmentProgress;
        
        if (this.segmentProgress >= 1) {
            this.segmentProgress = 0;
            this.trackSegment++;
            
            if (this.trackSegment >= 3) {
                this.trackSegment = 0;
                this.onLapComplete();
            }
        }
    }
    
    updateCircleMovement() {
        const speedMult = this.getSpeedMultiplier();
        const tp = CONFIG.Derived.track.points;
        
        // 角速度
        const circumference = 2 * Math.PI * tp.radius;
        const angularSpeed = (CONFIG.Pig.speed * 1.8 * speedMult) / circumference * Math.PI * 2;
        
        this.tryShootCircle();
        
        if (this.state !== 'track') return;
        
        // 逆时针移动（角度减小）
        this.trackAngle -= angularSpeed;
        
        // 更新位置
        this.x = tp.center.x + Math.cos(this.trackAngle) * tp.radius;
        this.y = tp.center.y + tp.baseOffset + Math.sin(this.trackAngle) * tp.radiusY;
        
        // 检查是否完成一圈
        if (this.trackAngle <= -Math.PI * 1.5) {
            this.trackAngle += Math.PI * 2;
            this.onLapComplete();
        }
    }
    
    updateHexagonMovement() {
        const speedMult = this.getSpeedMultiplier();
        const speed = CONFIG.Pig.speed * 1.8 * speedMult;
        const tp = CONFIG.Derived.track.points;
        
        // 六边形六条边
        const hexPoints = tp.hexPoints;
        const segments = [];
        for (let i = 0; i < 6; i++) {
            segments.push({
                from: hexPoints[i],
                to: hexPoints[(i + 1) % 6]
            });
        }
        
        const seg = segments[this.trackSegment];
        const segLength = Math.sqrt(
            Math.pow(seg.to.x - seg.from.x, 2) + 
            Math.pow(seg.to.y - seg.from.y, 2)
        );
        
        this.tryShootHexagon();
        
        if (this.state !== 'track') return;

        this.segmentProgress += speed / segLength;
        
        this.x = seg.from.x + (seg.to.x - seg.from.x) * this.segmentProgress;
        this.y = seg.from.y + (seg.to.y - seg.from.y) * this.segmentProgress;
        
        if (this.segmentProgress >= 1) {
            this.segmentProgress = 0;
            this.trackSegment++;
            
            if (this.trackSegment >= 6) {
                this.trackSegment = 0;
                this.onLapComplete();
            }
        }
    }
    
    // ==================== 射击逻辑 ====================
    
    tryShootDiamond() {
        if (this.ammo <= 0) return;

        const gridSize = CONFIG.Layout.gridSize;
        
        let index = -1;
        let shootDir = -1;
        
        const progress = this.segmentProgress;
        const estimatedIndex = Math.floor(progress * gridSize);
        
        if (this.trackSegment === 0) {
            index = estimatedIndex;
            shootDir = 0;
        } else if (this.trackSegment === 1) {
            index = gridSize - 1 - estimatedIndex;
            shootDir = 1;
        } else if (this.trackSegment === 2) {
            index = gridSize - 1 - estimatedIndex;
            shootDir = 2;
        } else if (this.trackSegment === 3) {
            index = estimatedIndex;
            shootDir = 3;
        }

        if (index >= 0 && index < gridSize) {
            const shootKey = `${this.trackSegment}_${index}`;
            
            if (this.lastShootPosition !== shootKey) {
                const result = Grid.hit(shootDir, index, this.color);
                
                // 检查是否命中（新格式返回对象）
                if (result && result.result === 'match') {
                    this.fireBullet(shootDir, index);
                    this.ammo--;
                    this.lastShootPosition = shootKey;
                    
                    // 多人模式得分（传入层级分数和坐标）
                    if (this.ownerId && window.Game && window.Game.onBlockDestroyed) {
                        window.Game.onBlockDestroyed(this.ownerId, result.score, result.layer, this.x, this.y);
                    }
                    
                    // 创建射击粒子效果（彩虹动物使用动态颜色）
                    const shootEffectColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
                    if (window.Game && window.Game.createShootEffect) {
                        window.Game.createShootEffect(this.x, this.y, shootEffectColor);
                    }
                    
                    if (this.ammo <= 0) {
                        this.startDying();
                    }
                }
            }
        }
    }
    
    tryShootTriangle() {
        if (this.ammo <= 0) return;

        const gridSize = CONFIG.Layout.gridSize;
        const tp = CONFIG.Derived.track.points;
        
        // 三角形轨道三条边（逆时针）：
        // 段0：底边 bottomLeft → bottomRight（向右）
        // 段1：右边 bottomRight → top（向左上）
        // 段2：左边 top → bottomLeft（向左下）
        
        // 计算当前段的运动方向向量
        const segments = [
            { from: tp.bottomLeft, to: tp.bottomRight },
            { from: tp.bottomRight, to: tp.top },
            { from: tp.top, to: tp.bottomLeft }
        ];
        const seg = segments[this.trackSegment];
        const dx = seg.to.x - seg.from.x;
        const dy = seg.to.y - seg.from.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        
        // 运动方向单位向量
        const dirX = dx / len;
        const dirY = dy / len;
        
        // 左侧90度方向（逆时针旋转90度）：(x, y) → (-y, x)
        // 在屏幕坐标系（Y向下）中，逆时针旋转90度：(x, y) → (y, -x)
        this.shootDirX = dirY;
        this.shootDirY = -dirX;
        
        // 计算射击索引（沿着轨道的位置）
        let index = -1;
        let shootDir = this.trackSegment; // 0, 1, 2 对应三条边
        
        const progress = this.segmentProgress;
        
        if (this.trackSegment === 0) {
            // 底边：从左到右，向上射击
            index = Math.floor(progress * gridSize);
        } else if (this.trackSegment === 1) {
            // 右边：从底到顶
            index = gridSize - 1 - Math.floor(progress * gridSize);
        } else if (this.trackSegment === 2) {
            // 左边：从顶到底
            index = Math.floor(progress * gridSize);
        }

        if (index >= 0 && index < gridSize) {
            const shootKey = `${this.trackSegment}_${index}`;
            
            if (this.lastShootPosition !== shootKey) {
                const result = Grid.hit(shootDir, index, this.color);
                
                // 检查是否命中（新格式返回对象）
                if (result && result.result === 'match') {
                    this.fireBulletTriangle(shootDir);
                    this.ammo--;
                    this.lastShootPosition = shootKey;
                    
                    // 多人模式得分（传入层级分数和坐标）
                    if (this.ownerId && window.Game && window.Game.onBlockDestroyed) {
                        window.Game.onBlockDestroyed(this.ownerId, result.score, result.layer, this.x, this.y);
                    }
                    
                    // 创建射击粒子效果（彩虹动物使用动态颜色）
                    const shootEffectColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
                    if (window.Game && window.Game.createShootEffect) {
                        window.Game.createShootEffect(this.x, this.y, shootEffectColor);
                    }
                    
                    if (this.ammo <= 0) {
                        this.startDying();
                    }
                }
            }
        }
    }
    
    tryShootCircle() {
        if (this.ammo <= 0) return;

        const tp = CONFIG.Derived.track.points;
        const totalSegments = tp.segments || 12;
        
        // 根据当前角度计算索引
        let normalizedAngle = this.trackAngle;
        while (normalizedAngle < 0) normalizedAngle += Math.PI * 2;
        while (normalizedAngle >= Math.PI * 2) normalizedAngle -= Math.PI * 2;
        
        const angleIndex = Math.floor((normalizedAngle / (Math.PI * 2)) * totalSegments);
        const shootKey = `circle_${angleIndex}`;
        
        if (this.lastShootPosition !== shootKey) {
            const result = Grid.hit(0, angleIndex, this.color);
            
            // 检查是否命中（新格式返回对象）
            if (result && result.result === 'match') {
                this.fireBulletCircle();
                this.ammo--;
                this.lastShootPosition = shootKey;
                
                // 多人模式得分（传入层级分数和坐标）
                if (this.ownerId && window.Game && window.Game.onBlockDestroyed) {
                    window.Game.onBlockDestroyed(this.ownerId, result.score, result.layer, this.x, this.y);
                }
                
                // 创建射击粒子效果（彩虹动物使用动态颜色）
                const shootEffectColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
                if (window.Game && window.Game.createShootEffect) {
                    window.Game.createShootEffect(this.x, this.y, shootEffectColor);
                }
                
                if (this.ammo <= 0) {
                    this.startDying();
                }
            }
        }
    }
    
    tryShootHexagon() {
        if (this.ammo <= 0) return;

        const levelConfig = Grid.getCurrentLevel();
        const hexRadius = levelConfig.hexRadius || 3;
        const gridWidth = hexRadius * 2 + 1;
        
        // 六边形有6条边，每条边对应一个射击方向
        // trackSegment 0-5 对应6条边
        const shootDir = this.trackSegment;
        
        // 计算该边上的位置索引
        const index = Math.floor(this.segmentProgress * gridWidth);
        const shootKey = `${this.trackSegment}_${index}`;
        
        if (this.lastShootPosition !== shootKey) {
            const result = Grid.hit(shootDir, index, this.color);
            
            // 检查是否命中（新格式返回对象）
            if (result && result.result === 'match') {
                this.fireBulletHexagon(shootDir);
                this.ammo--;
                this.lastShootPosition = shootKey;
                
                // 多人模式得分（传入层级分数和坐标）
                if (this.ownerId && window.Game && window.Game.onBlockDestroyed) {
                    window.Game.onBlockDestroyed(this.ownerId, result.score, result.layer, this.x, this.y);
                }
                
                // 创建射击粒子效果（彩虹动物使用动态颜色）
                const shootEffectColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
                if (window.Game && window.Game.createShootEffect) {
                    window.Game.createShootEffect(this.x, this.y, shootEffectColor);
                }
                
                if (this.ammo <= 0) {
                    this.startDying();
                }
            }
        }
    }

    startDying() {
        this.state = 'dying';
        this.deathTimer = 20;
    }

    fireBullet(dir, index) {
        const bulletColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
        if (window.Game && window.Game.spawnBullet) {
            window.Game.spawnBullet(this.x, this.y, dir, bulletColor);
        }
        
        const recoilStrength = 8;
        if (dir === 0) {
            this.recoilX = -recoilStrength * 0.5;
            this.recoilY = recoilStrength * 0.25;
        } else if (dir === 1) {
            this.recoilX = recoilStrength * 0.5;
            this.recoilY = recoilStrength * 0.25;
        } else if (dir === 2) {
            this.recoilX = recoilStrength * 0.5;
            this.recoilY = -recoilStrength * 0.25;
        } else if (dir === 3) {
            this.recoilX = -recoilStrength * 0.5;
            this.recoilY = -recoilStrength * 0.25;
        }
    }
    
    fireBulletTriangle(dir) {
        // 传递计算好的射击方向向量
        const bulletColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
        if (window.Game && window.Game.spawnBulletWithDirection) {
            window.Game.spawnBulletWithDirection(this.x, this.y, this.shootDirX, this.shootDirY, bulletColor);
        }
        
        // 后坐力方向与射击方向相反
        const recoilStrength = 8;
        this.recoilX = -this.shootDirX * recoilStrength * 0.5;
        this.recoilY = -this.shootDirY * recoilStrength * 0.3;
    }
    
    fireBulletCircle() {
        const tp = CONFIG.Derived.track.points;
        // 朝向圆心的方向
        const toCenter = Math.atan2(
            tp.center.y - this.y,
            tp.center.x - this.x
        );
        
        const bulletColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
        if (window.Game && window.Game.spawnBullet) {
            window.Game.spawnBullet(this.x, this.y, 20, bulletColor); // 20 表示圆形射击
        }
        
        // 后坐力方向与射击方向相反
        const recoilStrength = 8;
        this.recoilX = -Math.cos(toCenter) * recoilStrength * 0.5;
        this.recoilY = -Math.sin(toCenter) * recoilStrength * 0.25;
    }
    
    fireBulletHexagon(dir) {
        const tp = CONFIG.Derived.track.points;
        // 朝向六边形中心的方向
        const toCenter = Math.atan2(
            tp.center.y - this.y,
            tp.center.x - this.x
        );
        
        const bulletColor = this.isRainbow ? this.getRainbowColor() : this.bodyColor;
        if (window.Game && window.Game.spawnBullet) {
            window.Game.spawnBullet(this.x, this.y, 30 + dir, bulletColor); // 30+ 表示六边形射击
        }
        
        // 后坐力方向与射击方向相反
        const recoilStrength = 8;
        this.recoilX = -Math.cos(toCenter) * recoilStrength * 0.5;
        this.recoilY = -Math.sin(toCenter) * recoilStrength * 0.25;
    }

    onLapComplete() {
        const isSpeedUp = this.isInSpeedUpMode();
        const isMultiPlayer = CONFIG.MultiPlayer && CONFIG.MultiPlayer.enabled;
        
        if (this.ammo <= 0) {
            this.startDying();
        } else if (this.isRainbow) {
            // 彩虹动物（万能牌）：不回战备席，继续在轨道上运动直到子弹用完
            this.lastShootPosition = -999;
            console.log('彩虹动物完成一圈，继续运动，剩余子弹:', this.ammo);
        } else if (isMultiPlayer) {
            // 多人模式：有弹药则进入返回状态，由 updateMultiPlayerCharacters 处理
            this.state = 'returning';
        } else if (isSpeedUp) {
            // 单人加速模式：继续循环
            this.lastShootPosition = -999;
        } else {
            // 单人普通模式：尝试回到战备席
            if (window.Game && window.Game.tryReturnToWaiting(this)) {
                this.state = 'returning';
            } else {
                window.Game.gameOver();
            }
        }
    }
}
