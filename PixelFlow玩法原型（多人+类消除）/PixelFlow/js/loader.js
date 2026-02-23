/**
 * 资源加载器
 * 负责加载图片和音频，提供兜底逻辑
 */
const Loader = (function() {
    const assets = {
        images: {},
        audio: {}
    };
    
    let totalAssets = 0;
    let loadedAssets = 0;
    
    const self = {
        // 预加载所有资源
        loadAll: function(callback) {
            // 目前没有实际资源，直接回调
            // 实际项目中会在这里遍历 CONFIG.Resources 并加载
            setTimeout(callback, 100); 
        },

        // 获取图片，如果不存在则返回 null（由渲染层处理兜底）
        getImage: function(name) {
            return assets.images[name] || null;
        },

        // 播放音效
        playSound: function(name) {
            if (assets.audio[name]) {
                // 克隆节点以支持并发播放
                const sound = assets.audio[name].cloneNode();
                sound.play().catch(e => console.log('Audio play failed', e));
            }
        }
    };

    return self;
})();

