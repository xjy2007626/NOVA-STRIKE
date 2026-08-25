// ===== 本地排行榜（localStorage）=====
// 静态托管版：无后端服务器，数据保存在「本机浏览器」。接口对齐原 Net.* ，game.js 无需改动。
// 注意：换电脑/清缓存会清空自己的榜单，属于纯静态版本固有取舍。
window.Net = (function () {
  const BEST_KEY = 'nova_bests';   // { 昵称: { timed: 最高分, endless: 最高分 } }
  const ROWS_KEY = 'nova_rows';    // 得分流水（备用，控制存储上限）
  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const bests = () => load(BEST_KEY);

  // 生成某一模式的榜单（数组：{nickname, score, rank}）
  const buildList = (mode, limit) => {
    const b = bests();
    return Object.keys(b)
      .filter(n => b[n] && b[n][mode] != null)
      .map(n => ({ nickname: n, score: b[n][mode] }))
      .sort((x, y) => y.score - x.score)
      .slice(0, limit)
      .map((r, i) => Object.assign(r, { rank: i + 1 }));
  };

  const rankOf = (nickname, mode) => {
    const idx = buildList(mode, 1e6).findIndex(r => r.nickname === nickname);
    return idx === -1 ? null : idx + 1;
  };

  // 登录/取名：返回 { player_id, nickname, best, rank }
  const login = (nickname) => {
    const n = String(nickname || '').trim().slice(0, 20) || 'nova_' + Math.floor(1000 + Math.random() * 9000);
    const b = bests();
    if (!b[n]) b[n] = {};
    save(BEST_KEY, b);
    return { player_id: n, nickname: n, best: b[n].endless || 0, rank: rankOf(n, 'endless') };
  };

  // 提交得分：取该模式个人最高分 + 当前排名
  const submitScore = (playerId, mode, score, duration) => {
    const n = String(playerId || '');
    const b = bests();
    if (!b[n]) b[n] = {};
    b[n][mode] = Math.max(b[n][mode] || 0, Number(score) || 0);
    save(BEST_KEY, b);
    let r = load(ROWS_KEY); if (!Array.isArray(r)) r = [];
    r.push({ nickname: n, mode, score: Number(score) || 0, ts: Date.now() });
    if (r.length > 2000) r.splice(0, r.length - 2000);
    save(ROWS_KEY, r);
    return { best: b[n][mode], rank: rankOf(n, mode) };
  };

  // 排行榜列表
  const leaderboard = (mode, limit = 10) => ({ list: buildList(mode, limit) });

  // 我的无尽最佳/排名
  const myBest = (nickname) => {
    const b = bests()[String(nickname || '')] || {};
    return { best: b.endless != null ? b.endless : null, rank: rankOf(nickname, 'endless') };
  };

  return { login, submitScore, leaderboard, myBest };
})();