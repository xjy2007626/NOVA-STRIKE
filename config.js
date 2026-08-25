// ===== 全局配置 / 平衡数值（调整此处即可调难度，无需该各处逻辑） =====
window.CFG = {
  // 横屏逻辑分辨率
  W: 960, H: 540,
  // 两种模式
  TIMED:   { limit: 180, bossAt: 120 },   // 限时：限 3 分钟，前 2 分钟小怪，后 1 分钟 Boss
  ENDLESS: { bossAt: 180 },               // 无尽：打满 3 分钟出 Boss，清灭后继续
  PLAYER: {
    speed: 320,
    r: 14,
    hp: 100,
    flash: 0.9                 // 受击无敌帧(秒)
  },
  FIRE: {
    baseInterval: 0.13,        // 开火间隔
    fastInterval: 0.09,        // Lv5+ 连发间隔
    dmg: 18
  },
  WEAPON_MAX: 7,
  ULTRA_GAIN: 8,               // 每击落一颗能量
  ULTRA_DMG: 20,
  LB_REFRESH: 8,               // 无尽模式每 8 秒刷新一次榜单
  MAX_LB: 5
};