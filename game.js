// ===== NOVA STRIKE · 横屏飞机大战（限时 + 无尽 + 在线排行榜） =====
(function () {
const cvs = document.getElementById('game'), ctx = cvs.getContext('2d');
const W = CFG.W, H = CFG.H;
cvs.width = W; cvs.height = H;
function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  cvs.style.width = (W * s) + 'px'; cvs.style.height = (H * s) + 'px';
}
fit(); window.addEventListener('resize', fit);

// ---------- 状态 ----------
let state = 'menu';              // menu | play | over
let mode = null;                 // timed | endless
let score = 0, combo = 0, comboT = 0, wlv = 1, energy = 0, hp = CFG.PLAYER.hp;
let playTime = 0, remain = CFG.TIMED.limit, spawnT = 1.5, prevLb = 0, time = 0;
let bullets = [], ebullets = [], enemies = [], parts = [], powerups = [], shake = 0;
let boss = null, bossCd = 0;      // bossCd：无尽模式 Boss 死亡后的重生倒计时
const player = { x: 140, y: H / 2, r: CFG.PLAYER.r, fire: 0, flash: 0 };

// 星空（向左滚动）
const stars = [];
for (let i = 0; i < 110; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.4, v: Math.random() * 120 + 40, a: Math.random() * 0.6 + 0.25 });

// ---------- DOM ----------
const $ = id => document.getElementById(id);
const scoreEl = $('score'), timerEl = $('timer'), wlvEl = $('wlv'), hpEl = $('hp'), nickEl = $('nick'),
 energybar = $('energybar'), timedBox = $('timedBox'), lbBox = $('lbBox'), lbList = $('lbList'),
 bossstrip = $('bossstrip'), bossbar = $('bossbar'), hpbar = $('hpbar'), homeBtn = $('home-btn'), hud = $('hud'),
 nickModal = $('nick-modal'), nickInput = $('nick-input'), nickBtn = $('nick-btn'),
 menu = $('menu'), overlay = $('overlay'), gresult = $('gresult'), resScore = $('res-score'), resBest = $('res-best'),
 againBtn = $('again-btn'), backBtn = $('back-btn'), rankBtn = $('rank-btn'),
 ranklist = $('ranklist'), rankBody = $('ranklist-body'), rankClose = $('rank-close'), volEl = $('vol');

// ---------- 素材：贴图 ----------
const imgs = {};
['plane', 'boss', 'bean', 'enemy'].forEach(k => { imgs[k] = new Image(); imgs[k].src = 'assets/' + k + '.png'; });

// ---------- 素材：音频 ----------
const bgm = new Audio('assets/background_music.mp3'); bgm.loop = true;
const sfx = new Audio('assets/stronger.mp3'); sfx.volume = 0.7;
let volume = Number(localStorage.getItem('nova_vol'));
if (isNaN(volume) || volume < 0) volume = 0.5;
volume = Math.min(1, Math.max(0, volume));
bgm.volume = volume; volEl.value = volume;
volEl.oninput = () => { volume = Number(volEl.value); bgm.volume = volume; localStorage.setItem('nova_vol', String(volume)); };
// 浏览器自动播放限制：首次用户点击后解锁背景音乐
const unlockAudio = () => { try { bgm.play().catch(() => {}); } catch (e) {} document.removeEventListener('pointerdown', unlockAudio); };
document.addEventListener('pointerdown', unlockAudio);

// ---------- 工具 ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const fmt = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function explode(x, y, color, n) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(50, 260); parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, ttl: rnd(.3, .7), s: rnd(2, 5), color }); }
  shake = Math.max(shake, 7);
}
function addScore(base) { score += base * (1 + Math.min(combo, 20) * 0.1); }

// ---------- 输入 ----------
const keys = {};
window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.key === 'e' || e.key === 'E') ultra(); });
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// ---------- 移动端支持：虚拟摇杆 + 大招按钮 + 横屏提示 ----------
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const virt = { dx: 0, dy: 0, ox: 0, oy: 0, active: false, id: null };
const cvsEl = $('game');
const touchPoint = e => { const r = cvsEl.getBoundingClientRect(), t = e.touches[0]; return { x: t.clientX - r.left, y: t.clientY - r.top }; };
cvsEl.addEventListener('touchstart', e => {
  if (!isTouch) return; e.preventDefault();
  const p = touchPoint(e); virt.active = true; virt.id = e.touches[0].identifier; virt.ox = p.x; virt.oy = p.y; virt.dx = 0; virt.dy = 0;
}, { passive: false });
cvsEl.addEventListener('touchmove', e => {
  if (!virt.active) return; e.preventDefault();
  const p = touchPoint(e), R = 46;
  let dx = (p.x - virt.ox) / R, dy = (p.y - virt.oy) / R, L = Math.hypot(dx, dy);
  if (L > 1) { dx /= L; dy /= L; }
  virt.dx = dx; virt.dy = dy;
}, { passive: false });
const endTouch = () => { virt.active = false; virt.dx = 0; virt.dy = 0; };
cvsEl.addEventListener('touchend', endTouch); cvsEl.addEventListener('touchcancel', endTouch);

const ultraBtn = $('ultra-btn');
ultraBtn.addEventListener('touchstart', e => { e.preventDefault(); ultra(); }, { passive: false });
ultraBtn.addEventListener('click', () => ultra());

const rotHint = $('rotate-hint');
const updRotate = () => { if (isTouch) rotHint.classList.toggle('hidden', window.innerWidth >= window.innerHeight); };
window.addEventListener('resize', updRotate); updRotate();

function readMove() {
  const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  return { dx: Math.max(-1, Math.min(1, kx + virt.dx)), dy: Math.max(-1, Math.min(1, ky + virt.dy)) };
}

// ---------- 昵称登录 ----------
let profile = { player_id: null, nickname: null };
try { const s = localStorage.getItem('nova_profile'); if (s) profile = JSON.parse(s); } catch (e) {}
if (profile.nickname) { nickEl.textContent = profile.nickname; nickModal.classList.add('hidden'); }
else nickInput.value = 'nova_' + Math.floor(1000 + Math.random() * 9000);
nickBtn.onclick = async () => {
  const n = nickInput.value.trim();
  if (!n) return;
  nickInput.value = n;
  try { const d = await Net.login(n); profile = d; }
  catch (e) { profile = { player_id: null, nickname: n }; }
  localStorage.setItem('nova_profile', JSON.stringify(profile));
  nickEl.textContent = n;
  nickModal.classList.add('hidden');
};

// ---------- 开火（向右） ----------
const FIRE_ROWS = [[0, 420], [-10, 400, 10, 400], [-18, 360, 0, 440, 18, 360], [-22, 330, -8, 420, 8, 420, 22, 330], [-26, 300, -12, 390, 0, 460, 12, 390, 26, 300]];
function playerFire(dt) {
  player.fire -= dt;
  const interval = wlv >= 5 ? CFG.FIRE.fastInterval : CFG.FIRE.baseInterval;
  if (player.fire > 0) return;
  player.fire = interval;
  const rows = FIRE_ROWS[Math.min(wlv, FIRE_ROWS.length) - 1];
  for (let i = 0; i < rows.length; i += 2) bullets.push({ x: player.x + 14, y: player.y + rows[i], vx: rows[i + 1], vy: 0, r: 3.5, dmg: CFG.FIRE.dmg, color: '#00e5ff' });
  if (wlv >= 6) { bullets.push({ x: player.x - 6, y: player.y - 6, vx: 150, vy: -110, r: 3, dmg: 9, color: '#ff2d78' }); bullets.push({ x: player.x - 6, y: player.y + 6, vx: 150, vy: 110, r: 3, dmg: 9, color: '#ff2d78' }); }
}

// ---------- 敌人（从右进入，向左） ----------
function spawnEnemy() {
  const r = Math.random(), y = rnd(40, H - 40);
  if (r < 0.5) enemies.push({ type: 'drone', x: W + 30, y, vx: -rnd(120, 200), vy: rnd(-20, 20), r: 13, hp: 2, max: 2, pts: 100, color: '#00c8d8' });
  else if (r < 0.8) enemies.push({ type: 'snake', x: W + 30, y, vx: -rnd(90, 120), vy: 0, r: 12, hp: 1, max: 1, pts: 80, t: rnd(0, 6), color: '#00e5ff' });
  else enemies.push({ type: 'heavy', x: W + 40, y, vx: -60, vy: 0, r: 20, hp: 6, max: 6, pts: 250, fireT: rnd(.5, 1.5), color: '#ff5b8f' });
}
function enemyUpdate(e, dt) { if (e.type === 'snake') e.y += Math.cos(e.t += dt * 3) * 40 * dt; e.x += e.vx * dt; e.y += e.vy * dt; }
function enemyFire(e, dt) {
  if (e.type !== 'heavy') return;
  e.fireT -= dt;
  if (e.fireT <= 0 && e.x < W - 60 && e.x > 40) { e.fireT = 1.3; for (const dy of [-.4, 0, .4]) ebullets.push({ x: e.x - e.r, y: e.y + dy * 80, vx: -260, vy: dy * 60, r: 5, color: '#ff5b8f' }); }
}

// ---------- Boss ----------
function startBoss() {
  boss = { x: W + 110, y: H / 2, hw: 90, hh: 60, hp: 300, max: 300, phase: 1, atkT: 1.2, color: '#7c3aed' };
  bossstrip.classList.remove('hidden');
}
function bossShoot() {
  for (let k = -3; k <= 3; k++) ebullets.push({ x: boss.x - 50, y: boss.y + k * 8, vx: -60 - k * 30, vy: k * 30, r: 6, color: '#ff2d78' });
  if (boss.phase >= 2) for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28 + playTime; ebullets.push({ x: boss.x, y: boss.y, vx: -Math.cos(a) * 130, vy: Math.sin(a) * 130, r: 5, color: '#7c3aed' }); }
  if (boss.phase >= 3) ebullets.push({ x: boss.x - 40, y: boss.y - 20, vx: -380, vy: 0, r: 7, color: '#ffd54a' });
}
function updateBoss(dt) {
  bossstrip.classList.remove('hidden');
  if (boss.x > W - 130) { boss.x -= 80 * dt; return; }
  boss.y = H / 2 + Math.sin(playTime * 0.8) * 90;
  boss.atkT -= dt;
  const ph = boss.hp > 200 ? 1 : (boss.hp > 100 ? 2 : 3);
  if (ph > boss.phase) { boss.phase = ph; explode(boss.x, boss.y, boss.color, 26); }
  if (boss.atkT <= 0) { bossShoot(); boss.atkT = boss.phase === 1 ? 1.2 : (boss.phase === 2 ? 0.85 : 0.55); }
  bossbar.style.width = (boss.hp / boss.max * 100) + '%';
}
function onBossDeath() {
  explode(boss.x, boss.y, '#ffd54a', 60);
  combo += 20; addScore(10000);
  boss = null;
  bossstrip.classList.add('hidden');
  if (mode === 'timed') endGame();       // 限时：打完 Boss 即结算
  else { bossCd = 6; shake = Math.max(shake, 12); } // 无尽：6 秒后重生下一个 Boss
}

// ---------- 大招 ----------
function ultra() {
  if (state !== 'play' || energy < 100) return;
  energy = 0;
  for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), sp = rnd(120, 480); parts.push({ x: player.x, y: player.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: .6, ttl: .6, s: rnd(3, 8), color: '#ffd54a' }); }
  enemies.forEach(e => { e.hp -= CFG.ULTRA_DMG; explode(e.x, e.y, '#00e5ff', 8); });
  ebullets.length = 0;
  if (boss) { boss.hp -= 40; explode(boss.x, boss.y, '#ff2d78', 16); }
  shake = Math.max(shake, 12);
}

// ---------- 命中 ----------
function hitPlayer(d) {
  if (player.flash > 0) return;
  hp -= d; player.flash = CFG.PLAYER.flash; shake = 8; explode(player.x, player.y, '#ff2d78', 8);
  if (hp <= 0) { hp = 0; explode(player.x, player.y, '#fff', 40); endGame(); }
}

// ---------- 排行榜 ----------
function renderLb(list, el) {
  el.innerHTML = '';
  if (!list || !list.length) { el.innerHTML = '<li style="color:#7f8bb3">暂无数据</li>'; return; }
  list.slice(0, CFG.MAX_LB).forEach((r, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${i + 1}. ${r.nickname}</span><span>${r.score}</span>`;
    el.appendChild(li);
  });
}
async function loadLb() { try { const d = await Net.leaderboard('endless', CFG.MAX_LB); renderLb(d.list, lbList); } catch (e) {} }
async function loadRank(m) { try { const d = await Net.leaderboard(m, 10); renderLb(d.list, rankBody); } catch (e) { rankBody.innerHTML = '<li style="color:#7f8bb3">加载失败</li>'; } }
async function showResult() {
  resScore.textContent = score;
  resBest.textContent = '--';
  if (profile.nickname) { try { const b = await Net.myBest(profile.nickname); resBest.textContent = b.best != null ? (b.best + ' · No.' + b.rank) : '暂无'; } catch (e) {} }
}
async function submitScoreNow() {
  if (!profile.player_id) return;
  try { await Net.submitScore(profile.player_id, mode, score, Math.round(mode === 'timed' ? remain : playTime)); } catch (e) {}
}
function endGame() {
  state = 'over';
  submitScoreNow(); showResult();
  overlay.classList.add('on');
  gresult.classList.remove('hidden');
  ranklist.classList.add('hidden');
}

// ---------- 模式切换 ----------
function resetGame() {
  score = 0; combo = 0; comboT = 0; wlv = 1; energy = 0; hp = CFG.PLAYER.hp;
  playTime = 0; remain = CFG.TIMED.limit;
  bullets = []; ebullets = []; enemies = []; parts = []; powerups = [];
  boss = null; bossCd = 0;
  player.x = 150; player.y = H / 2; player.fire = 0; player.flash = 0;
  timerEl.textContent = fmt(remain);
  hpbar.style.width = '100%'; energybar.style.width = '0%';
  bossstrip.classList.add('hidden');
}
function startMode(m) {
  mode = m; resetGame();
  timedBox.classList.toggle('hidden', m !== 'timed');
  lbBox.classList.toggle('hidden', m !== 'endless');
  menu.classList.add('hidden'); overlay.classList.remove('on');
  hud.classList.remove('hidden');
  state = 'play';
  if (m === 'endless') loadLb();
}
function showMenu() {
  state = 'menu';
  hud.classList.add('hidden');
  overlay.classList.remove('on');
  bossstrip.classList.add('hidden');
  menu.classList.remove('hidden');
}
document.querySelectorAll('.mode').forEach(b => b.onclick = () => startMode(b.dataset.mode));
againBtn.onclick = () => startMode(mode);
backBtn.onclick = () => showMenu();
homeBtn.onclick = () => showMenu();
rankBtn.onclick = () => { overlay.classList.add('on'); ranklist.classList.remove('hidden'); gresult.classList.add('hidden'); loadRank('endless'); };
rankClose.onclick = () => overlay.classList.remove('on');
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { document.querySelectorAll('.tab').forEach(x => x.classList.remove('active')); t.classList.add('active'); loadRank(t.dataset.tab); });

// ---------- 主循环 ----------
function update(dt) {
  stars.forEach(s => { s.x -= s.v * dt; if (s.x < 0) { s.x = W; s.y = Math.random() * H; } });
  if (state !== 'play') return;
  playTime += dt;
  if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
  scoreEl.textContent = score; wlvEl.textContent = wlv;
  hpEl.textContent = Math.max(0, hp);
  hpbar.style.width = (Math.max(0, hp) / CFG.PLAYER.hp * 100) + '%';
  energybar.style.width = (energy) + '%';

  // 限时倒计时
  if (mode === 'timed') { remain -= dt; timerEl.textContent = fmt(remain); if (remain <= 0) { remain = 0; timerEl.textContent = '00:00'; endGame(); } }
  // 无尽：定时刷新右侧榜单
  if (mode === 'endless' && playTime - prevLb >= CFG.LB_REFRESH) { prevLb = playTime; loadLb(); }

  // 玩家移动
  const m = readMove();
  player.x += m.dx * CFG.PLAYER.speed * dt; player.y += m.dy * CFG.PLAYER.speed * dt;
  player.x = Math.max(18, Math.min(W - 18, player.x)); player.y = Math.max(20, Math.min(H - 20, player.y));
  player.flash = Math.max(0, player.flash - dt);
  playerFire(dt);

  // 敌人生成 与 Boss 出现时机
  if (boss) {
    updateBoss(dt);
  } else {
    const bossAt = mode === 'timed' ? CFG.TIMED.bossAt : CFG.ENDLESS.bossAt;
    if (playTime >= bossAt && bossCd <= 0) startBoss();
    else { if (bossCd > 0) bossCd -= dt; spawnMinions(dt); }
  }

  enemies.forEach(e => { enemyUpdate(e, dt); enemyFire(e, dt); });
  bullets.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; });
  ebullets.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; });

  // 玩家子弹 vs 敌人 / Boss
  for (const b of bullets) {
    for (const e of enemies) {
      if (e.dead || b.dead) continue;
      const dx = b.x - e.x, dy = b.y - e.y, rr = b.r + e.r;
      if (dx * dx + dy * dy < rr * rr) {
        e.hp -= b.dmg; b.dead = 1; explode(b.x, b.y, '#00e5ff', 5);
        if (e.hp <= 0) {
          e.dead = 1; combo++; comboT = 1.6; addScore(e.pts);
          explode(e.x, e.y, e.type === 'heavy' ? '#ff5b8f' : '#00e5ff', e.type === 'heavy' ? 26 : 14);
          energy = Math.min(100, energy + CFG.ULTRA_GAIN);
          const r = Math.random();
          if (r < 0.12) powerups.push({ x: e.x, y: e.y, kind: 'w', vx: -60, vy: 0, r: 12 });
          else if (r < 0.18) powerups.push({ x: e.x, y: e.y, kind: 'h', vx: -60, vy: 0, r: 12 });
          else if (r < 0.26) powerups.push({ x: e.x, y: e.y, kind: 'e', vx: -60, vy: 0, r: 12 });
        }
        break;
      }
    }
    if (boss && !b.dead) {
      const dx = b.x - boss.x, dy = b.y - boss.y;
      if (dx * dx + dy * dy < (b.r + 36) * (b.r + 36)) {
        b.dead = 1; boss.hp -= b.dmg; explode(b.x, b.y, '#7c3aed', 4);
        if (boss.hp <= 0) onBossDeath();
      }
    }
  }

  // 敌方子弹 / 敌机 vs 玩家
  if (player.flash <= 0) {
    for (const b of ebullets) {
      if (b.dead) continue;
      const dx = b.x - player.x, dy = b.y - player.y, rr = b.r + player.r;
      if (dx * dx + dy * dy < rr * rr) { b.dead = 1; hitPlayer(20); }
    }
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - player.x, dy = e.y - player.y, rr = e.r + player.r;
      if (dx * dx + dy * dy < rr * rr) { e.dead = 1; explode(e.x, e.y, e.color, 12); hitPlayer(15); }
    }
  }

  // 道具
  for (const p of powerups) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    const dx = p.x - player.x, dy = p.y - player.y;
    if (dx * dx + dy * dy < 30 * 30) {
      if (p.kind === 'w') wlv = Math.min(CFG.WEAPON_MAX, wlv + 1);
      if (p.kind === 'h') hp = Math.min(CFG.PLAYER.hp, hp + 25);
      if (p.kind === 'e') energy = Math.min(100, energy + 20);
      p.picked = 1; explode(p.x, p.y, '#ffd54a', 8);
      sfx.currentTime = 0; sfx.play().catch(() => {});
    }
  }

  parts.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; });

  // 清理
  bullets = bullets.filter(b => !b.dead && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);
  ebullets = ebullets.filter(b => !b.dead && b.x > -40 && b.x < W + 40 && b.y > -20 && b.y < H + 20);
  enemies = enemies.filter(e => !e.dead && e.x > -60);
  parts = parts.filter(p => p.life > 0);
  powerups = powerups.filter(p => !p.picked);
}

// 小怪波次生成
function spawnMinions(dt) {
  spawnT -= dt;
  if (spawnT <= 0) { const c = 1 + (parseInt(playTime / 10) % 3); for (let i = 0; i < c; i++) spawnEnemy(); spawnT = Math.max(.6, 1.5 - playTime * 0.004); }
}

// ---------- 绘制 ----------
function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shake > 0) { ctx.translate(rnd(-shake, shake), rnd(-shake, shake)); shake *= .85; if (shake < .4) shake = 0; }
  stars.forEach(s => { ctx.globalAlpha = s.a; ctx.fillStyle = '#bfe9ff'; ctx.fillRect(s.x, s.y, s.s, s.s); });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(0,229,255,0.06)'; ctx.lineWidth = 1;
  for (let gx = -(time * 40 % 80); gx < W; gx += 80) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
  for (let gy = 0; gy < H; gy += 80) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

  if (state !== 'menu') {
    powerups.forEach(p => {
      if (imgs.bean && imgs.bean.complete && imgs.bean.naturalWidth) {
        ctx.shadowColor = '#ffd54a'; ctx.shadowBlur = 12;
        ctx.drawImage(imgs.bean, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        ctx.shadowBlur = 0;
      } else {
        ctx.shadowColor = '#ffd54a'; ctx.shadowBlur = 14; ctx.fillStyle = '#00e5ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      }
    });
    ctx.shadowBlur = 12;
    enemies.forEach(e => {
      if (imgs.enemy && imgs.enemy.complete && imgs.enemy.naturalWidth) {
        ctx.shadowColor = e.color;
        const k = e.r * 2, ew = imgs.enemy.naturalWidth, eh = imgs.enemy.naturalHeight;
        let dw = k, dh = k;
        if (ew && eh) { const a = ew / eh; if (a >= 1) { dw = k; dh = k / a; } else { dh = k; dw = k * a; } }
        ctx.drawImage(imgs.enemy, e.x - dw / 2, e.y - dh / 2, dw, dh);
      } else {
        ctx.fillStyle = e.type === 'heavy' ? '#ff5b8f' : '#00c8d8'; ctx.shadowColor = e.color;
        ctx.beginPath();
        if (e.type === 'heavy') ctx.arc(e.x, e.y, e.r, 0, 7);
        else { ctx.moveTo(e.x - e.r, e.y); ctx.lineTo(e.x + e.r * .7, e.y - e.r); ctx.lineTo(e.x + e.r * .7, e.y + e.r); ctx.closePath(); }
        ctx.fill();
      }
    });
    ctx.shadowBlur = 0;
    if (boss) {
      const b = boss, t = playTime;
      ctx.save(); ctx.translate(b.x, b.y);
      if (imgs.boss && imgs.boss.complete) {
        const bs = 1 + Math.sin(t * 3) * 0.03;
        const bw = 160 * bs, bh = 110 * bs, ew = imgs.boss.naturalWidth, eh = imgs.boss.naturalHeight;
        let dw = bw, dh = bh;
        if (ew && eh) { const a = ew / eh; if (a >= 1) { dw = bw; dh = bw / a; } else { dh = bh; dw = bh * a; } }
        ctx.shadowColor = b.color; ctx.shadowBlur = 26;
        ctx.drawImage(imgs.boss, -dw / 2, -dh / 2, dw, dh);
        ctx.shadowBlur = 0;
      } else {
        ctx.shadowColor = b.color; ctx.shadowBlur = 24; ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(t * 3) * 3, 0, 7); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
        ctx.shadowColor = b.color; ctx.shadowBlur = 14; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, 0, 8 + Math.sin(t * 5) * 2, 0, 7); ctx.fill();
        ctx.strokeStyle = b.color; ctx.lineWidth = 6; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(-30, 0); ctx.moveTo(60, 0); ctx.lineTo(90, 0); ctx.stroke();
      }
      ctx.restore();
    }
    bullets.forEach(b => { ctx.globalAlpha = .9; ctx.fillStyle = b.color; ctx.shadowColor = b.color; ctx.shadowBlur = 10; ctx.fillRect(b.x - 2, b.y - 9, 11, 4); });
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    ebullets.forEach(b => { ctx.fillStyle = b.color; ctx.shadowColor = b.color; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); });
    ctx.shadowBlur = 0;
    ctx.save(); ctx.translate(player.x, player.y);
    if (imgs.plane && imgs.plane.complete && imgs.plane.naturalWidth) {
      ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 20;
      ctx.drawImage(imgs.plane, -15, -26, 30, 52);
      ctx.shadowBlur = 0;
    } else {
      ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 18; ctx.fillStyle = '#00e5ff';
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -12); ctx.lineTo(-5, 0); ctx.lineTo(-14, 12); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
    }
    if (player.flash > 0) { ctx.globalAlpha = .5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, player.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
    parts.forEach(p => { ctx.globalAlpha = Math.max(0, p.life / p.ttl); ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 8; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); });
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }
  ctx.restore();
  time += 1 / 60;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  update(dt); draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();