"use strict";
/* =====================================================
   ころころキャノン アドベンチャー v2
   - たてスクロール カジュアルシューティング（全20ステージ）
   - HTML + CSS + Canvas のみ（外部ライブラリなし）
   - v2: ゲート左右排他・敵5種・とげとげブロック・
         ボスほんきモード・コンボ倍率・20ステージ化
   =====================================================*/

/* =====================================================
   設定（ここを変えるとゲーム全体が変わる）
   ===================================================== */
const CONFIG = {
  title: "ころころキャノン アドベンチャー",
  canvasW: 720,
  canvasH: 960,
  roadLeft: 60,
  roadRight: 660,
  player: {
    hearts: 3, maxHearts: 5,
    bulletCount: 1, maxBullets: 10,
    damage: 1, maxDamage: 5,
    fireInterval: 350, minFireInterval: 120, maxFireInterval: 480,
    keySpeed: 560,        // キーボードの移動スピード(px/秒)
    mouseLerp: 0.22,      // マウス追従のなめらかさ
    radius: 30,           // 見た目の大きさ
    hitRadius: 18,        // 当たり判定（見た目より小さめ）
    magnetRadius: 120,    // スターを吸いよせる距離
    y: 840,
  },
  bullet: { speed: 640, radius: 9 },
  score: { block: 10, enemy: 30, coin: 5, boss: 100, noDamage: 100 },
  invincibleMs: 1500,     // ダメージ後の無敵時間
  saveKey: "korokoroCannonSaveV1",
};

/* キャラの色（3種類からえらべる） */
const SKINS = [
  { name: "そらいろ", body: "#5fb2ff", dark: "#3d8fe0" },
  { name: "ももいろ", body: "#ff9ec9", dark: "#e377a8" },
  { name: "わかくさ", body: "#7ddc8e", dark: "#55b96d" },
];

/* ゲートの種類 */
const GATE_TYPES = {
  add1:   { label: "たま +1",    good: true,  color: "#43c6ff", msg: "たまが ふえた！" },
  add2:   { label: "たま +2",    good: true,  color: "#37d67a", msg: "たまが 2つ ふえた！" },
  add3:   { label: "たま +3",    good: true,  color: "#26c6da", msg: "たまが 3つ ふえた！" },
  mul2:   { label: "たま ×2",    good: true,  color: "#ffa726", msg: "たまが 2ばいに なった！" },
  speed:  { label: "はやうち",   good: true,  color: "#ab7bff", msg: "はやく なった！" },
  power:  { label: "パワーアップ", good: true, color: "#ff7eb0", msg: "つよく なった！" },
  heart:  { label: "ハート+1",   good: true,  color: "#ff6b81", msg: "ハートが ふえた！" },
  minus1: { label: "たま -1",    good: false, color: "#9aa3b5", msg: "たまが へっちゃった…" },
  half:   { label: "たま ÷2",    good: false, color: "#90a4ae", msg: "たまが はんぶんに…" },
  slow:   { label: "ゆっくり",   good: false, color: "#8d99ae", msg: "ちょっと おそく なった…" },
};

/* おたすけカード（8種から毎回4まい表示） */
const BOOSTER_CARDS = [
  { id: "bullets2", icon: "🎯", name: "たま +2",     desc: "さいしょから たまが 2つ おおい" },
  { id: "rapid",    icon: "💨", name: "はやうち",    desc: "たまを はやく うてる" },
  { id: "strong",   icon: "💪", name: "つよいたま",  desc: "たまの パワーが あがる" },
  { id: "heart",    icon: "❤️", name: "ハート +1",   desc: "ハートが 1つ ふえる" },
  { id: "star2",    icon: "⭐", name: "スター 2ばい", desc: "スコアが 2ばいに なる" },
  { id: "barrier",  icon: "🛡️", name: "バリア",      desc: "1かいだけ ダメージを ふせぐ" },
  { id: "magnet",   icon: "🧲", name: "じしゃく",    desc: "スターを とおくから あつめる" },
  { id: "revive",   icon: "🌈", name: "ふっかつ",    desc: "ハートが 0でも 1かい ふっかつ" },
];

/* おうえんパワー（同じステージで負けるほど やさしくなる）
   まけた回数: 0-1回 → Lv0（ふつう） / 2回 → Lv1 / 3回 → Lv2 / 4回 → Lv3 / 5回〜 → Lv4
   クリアすると そのステージの記録はリセットされる */
const ASSIST = [
  { hearts: 0, bullets: 0, enemySpd: 1.00, bossHp: 1.00, bad: 1.0, shotSpd: 1.00, scroll: 1.00, atkInt: 0 },
  { hearts: 1, bullets: 0, enemySpd: 1.00, bossHp: 1.00, bad: 1.0, shotSpd: 1.00, scroll: 1.00, atkInt: 0 },
  { hearts: 1, bullets: 1, enemySpd: 0.92, bossHp: 0.95, bad: 0.8, shotSpd: 0.95, scroll: 1.00, atkInt: 0.1 },
  { hearts: 1, bullets: 1, enemySpd: 0.85, bossHp: 0.88, bad: 0.5, shotSpd: 0.90, scroll: 0.97, atkInt: 0.25 },
  { hearts: 2, bullets: 2, enemySpd: 0.80, bossHp: 0.80, bad: 0.0, shotSpd: 0.85, scroll: 0.94, atkInt: 0.4 },
];

/* 敵の種類 */
const ENEMY_DEFS = {
  patrol:  { color: "#8fa3e8", r: 30, hpMul: 1.0 },  // ふつうロボ（左右にうごく）
  zigzag:  { color: "#ffb74d", r: 28, hpMul: 1.0 },  // ジグザグロボ（はやく左右にゆれる）
  chaser:  { color: "#f48fb1", r: 28, hpMul: 1.2 },  // おいかけロボ（プレイヤーをねらう）
  shooter: { color: "#ab7bff", r: 30, hpMul: 1.2 },  // うちロボ（たまを うってくる）
  tank:    { color: "#90a4ae", r: 40, hpMul: 2.6 },  // タンクロボ（かたい・大きい）
};

/* 背景テーマの色 */
const THEMES = {
  meadow:    { top: "#aee8b6", bottom: "#e7ffd8", road: "#fff8e1", line: "#ffd54f", deco: "flower" },
  toy:       { top: "#ffd9e8", bottom: "#fff3c4", road: "#fffde7", line: "#4fc3f7", deco: "dot" },
  meadow2:   { top: "#b7ecc6", bottom: "#ffeef5", road: "#fff8e1", line: "#f48fb1", deco: "flower" },
  sky:       { top: "#9ed5ff", bottom: "#e3f6ff", road: "#f2fbff", line: "#90caf9", deco: "cloud" },
  sea:       { top: "#9be3f0", bottom: "#d8f7ff", road: "#eafcff", line: "#4dd0e1", deco: "bubble" },
  sunset:    { top: "#ffc98a", bottom: "#ffd6e0", road: "#fff3df", line: "#ff8a65", deco: "cloud" },
  jungle:    { top: "#a8d8a0", bottom: "#e2f5d3", road: "#f3ffe0", line: "#8bc34a", deco: "flower" },
  night:     { top: "#5b6bb0", bottom: "#8e9ad6", road: "#c5cdf0", line: "#fff59d", deco: "star" },
  candy:     { top: "#ffd9ec", bottom: "#fff2d8", road: "#fff8ef", line: "#f48fb1", deco: "dot" },
  starry:    { top: "#4a5494", bottom: "#7b86c8", road: "#b9c2ee", line: "#fff59d", deco: "star" },
  ice:       { top: "#c8e9ff", bottom: "#eef9ff", road: "#f4fcff", line: "#90caf9", deco: "snow" },
  space:     { top: "#46396b", bottom: "#6e5fa3", road: "#a99cd6", line: "#ffe082", deco: "star" },
  volcano:   { top: "#ffb591", bottom: "#ffe0b2", road: "#fff1de", line: "#ff7043", deco: "ember" },
  galaxy:    { top: "#3f3370", bottom: "#8a6fc0", road: "#b7a6e3", line: "#ffd180", deco: "star" },
  rainbow:   { top: "#ffd3e0", bottom: "#d3f6ff", road: "#fffde7", line: "#ffab91", deco: "dot" },
  aurora:    { top: "#7fd0c9", bottom: "#cdb9ee", road: "#e8f4f1", line: "#80cbc4", deco: "star" },
  deepspace: { top: "#2e2750", bottom: "#544a85", road: "#9a8fc7", line: "#b39ddb", deco: "star" },
};

/* =====================================================
   レベルデータ（全20ステージ）
   ステージを増やすときは LEVELS の最後に L(...) を1行追加。
   細かく変えたいときは 6番目の引数で上書きできる。
   例: L(21, "なまえ", "rainbow", "ボスのなまえ", "#ff7eb0", { bossHp: 1200 })
   ===================================================== */
function gateSetFor(id) {
  const g = ["add1", "add2", "heart"];
  if (id >= 2) g.push("mul2");
  if (id >= 3) g.push("speed");
  if (id >= 4) g.push("power");
  if (id >= 9) g.push("add3");
  return g;
}
function badSetFor(id) {
  if (id < 3) return [];
  const b = ["minus1", "slow"];
  if (id >= 8) b.push("half");
  return b;
}
function enemySetFor(id) {
  const t = ["patrol"];
  if (id >= 4) t.push("zigzag");
  if (id >= 7) t.push("chaser");
  if (id >= 8) t.push("shooter");
  if (id >= 12) t.push("tank");
  return t;
}
function patternsFor(id) {
  const p = ["aim"];
  if (id >= 5) p.push("fan");
  if (id >= 9) p.push("rain");
  if (id >= 12) p.push("summon");
  return p;
}
function L(id, name, theme, bossName, bossColor, over = {}) {
  const d = Math.min(5, 1 + Math.floor((id - 1) / 4));
  return Object.assign({
    id, name, backgroundTheme: theme, difficulty: d,
    scrollSpeed: 160 + id * 5,
    length: 2800 + id * 220,
    enemyRate: Math.min(0.52, 0.20 + id * 0.016),
    blockRate: Math.min(0.68, 0.40 + id * 0.014),
    coinRate: 0.55,
    gateTypes: gateSetFor(id),
    badGates: badSetFor(id),
    badGateRate: id < 3 ? 0 : Math.min(0.36, 0.10 + id * 0.013),
    blockHp: 2 + Math.floor(id * 0.7),
    enemyHp: 3 + Math.floor(id * 0.9),
    enemyTypes: enemySetFor(id),
    spikeRate: id >= 6 ? Math.min(0.30, 0.10 + id * 0.012) : 0,
    moveBlockRate: id >= 9 ? Math.min(0.40, id * 0.025) : 0,
    movingGates: id >= 13,
    bossHp: Math.round(20 + id * 20 + id * id * 1.2),
    bossName, bossColor,
    bossPatterns: patternsFor(id),
    targetScore: 220 + id * 60,
  }, over);
}

const LEVELS = [
  L(1,  "はじまりの みち",         "meadow",    "ちびロボ",           "#a5b4d4"),
  L(2,  "おもちゃタウン",           "toy",       "つみきゴーレム",     "#ffb74d"),
  L(3,  "はなばたけ",              "meadow2",   "はなまるロボ",       "#f06292"),
  L(4,  "くもの うえ",             "sky",       "くもくもさん",       "#b3e5fc"),
  L(5,  "うみの トンネル",         "sea",       "ぶくぶくロボ",       "#4dd0e1"),
  L(6,  "ゆうやけ ロード",         "sunset",    "ゆうひロボ",         "#ff8a65"),
  L(7,  "ジャングルの おく",       "jungle",    "ジャングルキング",   "#66bb6a"),
  L(8,  "よるの まち",             "night",     "よふかしロボ",       "#7986cb"),
  L(9,  "おかしの くに",           "candy",     "あめだまモンスター", "#f48fb1"),
  L(10, "ほしぞら ライン",         "starry",    "ながれぼしロボ",     "#fff176"),
  L(11, "こおりの せかい",         "ice",       "こおりのきょじん",   "#81d4fa"),
  L(12, "うちゅうステーション",    "space",     "メカキャプテン",     "#9575cd"),
  L(13, "あつあつ かざん",         "volcano",   "マグマゴーレム",     "#ff7043"),
  L(14, "ぎんが ハイウェイ",       "galaxy",    "ぎんがロボ",         "#4dd0e1"),
  L(15, "にじの さか",             "rainbow",   "にじいろナイト",     "#ba68c8"),
  L(16, "オーロラの そら",         "aurora",    "オーロラドラゴン",   "#80deea"),
  L(17, "ながれぼし ロード",       "starry",    "ほうきぼしロボ",     "#ffee58"),
  L(18, "ブラックホールの ちかく", "deepspace", "ダークスター",       "#7e57c2"),
  L(19, "さいごの ぎんが",         "galaxy",    "ぎんがのおうさま",   "#26c6da"),
  L(20, "にじいろ キャッスル",     "rainbow",   "でんせつのキング",   "#ff7eb0",
        { length: 7400, bossHp: 950, targetScore: 1500 }),
];

/* =====================================================
   べんりな関数
   ===================================================== */
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function hitCircle(a, b, ra, rb) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const r = ra + rb;
  return dx * dx + dy * dy < r * r;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* =====================================================
   StorageManager：セーブデータの保存・読込
   ===================================================== */
class StorageManager {
  constructor(key) {
    this.key = key;
    this.data = this.load();
  }
  defaults() {
    return { bestStage: 1, stars: {}, highScore: 0, sound: true, easy: false, skin: 0, failsByStage: {} };
  }
  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) return this.validate(Object.assign(this.defaults(), JSON.parse(raw)));
    } catch (e) { /* 保存が使えないときは初期値で動かす */ }
    return this.defaults();
  }
  // こわれた値が入っていても ゲームが止まらないように直す
  validate(d) {
    d.bestStage = clamp(Math.round(Number(d.bestStage)) || 1, 1, LEVELS.length);
    d.highScore = Math.max(0, Math.round(Number(d.highScore)) || 0);
    const sk = Math.round(Number(d.skin));
    d.skin = SKINS[sk] ? sk : 0;
    d.sound = !!d.sound;
    d.easy = !!d.easy;
    if (!d.stars || typeof d.stars !== "object") d.stars = {};
    for (const k of Object.keys(d.stars)) {
      d.stars[k] = clamp(Math.round(Number(d.stars[k])) || 0, 0, 3);
    }
    if (!d.failsByStage || typeof d.failsByStage !== "object") d.failsByStage = {};
    for (const k of Object.keys(d.failsByStage)) {
      d.failsByStage[k] = clamp(Math.round(Number(d.failsByStage[k])) || 0, 0, 99);
    }
    return d;
  }
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* 無視 */ }
  }
}

/* =====================================================
   SoundManager：Web Audio で作る効果音（控えめ音量）
   ===================================================== */
class SoundManager {
  constructor(storage) {
    this.storage = storage;
    this.ctx = null;
    this.master = null;
  }
  get enabled() { return this.storage.data.sound; }
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.12; // はじめは小さめの音
    this.master.connect(this.ctx.destination);
  }
  beep(freq, dur = 0.1, type = "sine", vol = 1, slideTo = null, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  shoot()      { this.beep(700, 0.05, "triangle", 0.18, 500); }
  coin()       { this.beep(880, 0.09, "sine", 0.5, 1320); }
  gate()       { this.beep(523, 0.08, "sine", 0.55); this.beep(784, 0.12, "sine", 0.55, null, 0.08); }
  bad()        { this.beep(300, 0.16, "sine", 0.5, 200); }
  hitEnemy()   { this.beep(420, 0.07, "square", 0.22, 300); }
  enemyShoot() { this.beep(520, 0.08, "triangle", 0.3, 300); }
  damage()     { this.beep(180, 0.25, "square", 0.45, 120); }
  barrier()    { this.beep(900, 0.2, "sine", 0.5, 600); }
  clear()      { [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.18, "sine", 0.55, null, i * 0.13)); }
  gameover()   { [392, 330, 262].forEach((f, i) => this.beep(f, 0.25, "sine", 0.45, null, i * 0.2)); }
  click()      { this.beep(600, 0.05, "sine", 0.35); }
}

/* =====================================================
   登場するもの（プレイヤー・たま・てき など）
   ===================================================== */
class Player {
  constructor(game) {
    this.game = game;
    this.reset(0);
  }
  reset(skinIdx) {
    const c = CONFIG.player;
    this.x = CONFIG.canvasW / 2;
    this.y = c.y;
    this.hearts = c.hearts;
    this.bulletCount = c.bulletCount;
    this.damage = c.damage;
    this.fireInterval = c.fireInterval;
    this.fireTimer = 400;
    this.invincible = 0;
    this.muzzle = 0;
    this.barrier = false;
    this.revive = false;
    this.scoreMul = 1;
    this.magnetR = c.magnetRadius;
    this.skin = SKINS[skinIdx] || SKINS[0];
  }
  update(dt) {
    const inp = this.game.input;
    let dir = 0;
    if (inp.keys["ArrowLeft"] || inp.keys["KeyA"]) dir -= 1;
    if (inp.keys["ArrowRight"] || inp.keys["KeyD"]) dir += 1;
    if (dir !== 0) {
      this.x += dir * CONFIG.player.keySpeed * dt;
      inp.mode = "key";
    } else if (inp.mode === "mouse" && inp.mouseX !== null) {
      // マウスへなめらかに追従（補正つき）
      this.x += (inp.mouseX - this.x) * Math.min(1, CONFIG.player.mouseLerp * dt * 60);
    }
    this.x = clamp(this.x, CONFIG.roadLeft + 30, CONFIG.roadRight - 30);

    this.fireTimer -= dt * 1000;
    if (this.fireTimer <= 0) {
      this.fire();
      this.fireTimer = this.fireInterval;
    }
    this.invincible = Math.max(0, this.invincible - dt * 1000);
    this.muzzle = Math.max(0, this.muzzle - dt);
  }
  fire() {
    const n = this.bulletCount;
    const gap = 22;
    const w = (n - 1) * gap;
    for (let i = 0; i < n; i++) {
      this.game.bullets.push(new Bullet(this.x - w / 2 + i * gap, this.y - 44, this.damage));
    }
    this.muzzle = 0.08;
    this.game.sound.shoot();
  }
}

class Bullet {
  constructor(x, y, dmg) {
    this.x = x; this.y = y;
    this.dmg = dmg;
    this.dead = false;
  }
  update(dt) {
    this.y -= CONFIG.bullet.speed * dt;
    if (this.y < -40) this.dead = true;
  }
}

class Block {
  constructor(game, x, y, hp, opts = {}) {
    this.game = game;
    this.x = x; this.y = y;
    this.spiky = !!opts.spiky;          // とげとげ＝こわせない
    this.hp = hp; this.maxHp = hp;
    this.vx = opts.moving
      ? (Math.random() < 0.5 ? -1 : 1) * (40 + game.level.difficulty * 5)
      : 0;
    this.size = 74;
    this.dead = false;
  }
  update(dt) {
    this.y += this.game.roadSpeed * dt;
    if (this.vx) {
      this.x += this.vx * dt;
      if (this.x < 110) { this.x = 110; this.vx = Math.abs(this.vx); }
      if (this.x > 610) { this.x = 610; this.vx = -Math.abs(this.vx); }
    }
    if (this.y > 1040) this.dead = true;
  }
}

class Enemy {
  constructor(game, x, y, baseHp, type, level) {
    this.game = game;
    this.type = ENEMY_DEFS[type] ? type : "patrol";
    const def = ENEMY_DEFS[this.type];
    this.color = def.color;
    this.r = def.r;
    this.hp = Math.max(1, Math.round(baseHp * def.hpMul));
    this.maxHp = this.hp;
    this.x = x; this.y = y;
    const d = level ? level.difficulty : 1;
    const asst = ASSIST[game.assist || 0];
    const easyMul = (game.easy ? 0.8 : 1) * asst.enemySpd;
    let vMul = 1;
    if (this.type === "tank") vMul = 0.5;
    if (this.type === "shooter") vMul = 0.6;
    this.vx = (Math.random() < 0.5 ? -1 : 1) * (55 + d * 8) * easyMul * vMul;
    this.chaseSpd = (70 + d * 9) * easyMul;
    this.baseX = clamp(x, 175, 545);
    this.amp = 110;
    this.freq = 2.0 + Math.random() * 0.8;
    this.shootTimer = 1.4 + Math.random() * 1.4;
    this.bulletSpeed = (170 + d * 8) * (game.easy ? 0.85 : 1) * asst.shotSpd;
    this.stunned = false;
    this.stunT = 0;
    this.dead = false;
    this.t = Math.random() * 6;
  }
  update(dt) {
    this.t += dt;
    this.y += this.game.roadSpeed * dt * (this.type === "tank" ? 0.85 : 0.92);
    if (!this.stunned) {
      if (this.type === "zigzag") {
        this.x = this.baseX + Math.sin(this.t * this.freq) * this.amp;
      } else if (this.type === "chaser") {
        const px = this.game.player.x;
        if (Math.abs(px - this.x) > 6) this.x += Math.sign(px - this.x) * this.chaseSpd * dt;
      } else {
        this.x += this.vx * dt;
        if (this.x < 100) { this.x = 100; this.vx = Math.abs(this.vx); }
        if (this.x > 620) { this.x = 620; this.vx = -Math.abs(this.vx); }
      }
      // うちロボ：がめんの上のほうにいる間、たまを うってくる
      if (this.type === "shooter" && this.y > 40 && this.y < 560) {
        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
          this.shootTimer = 2.2 + Math.random() * 0.8;
          this.shoot();
        }
      }
    } else {
      this.stunT -= dt;
      if (this.stunT <= 0) this.dead = true;
    }
    this.x = clamp(this.x, 95, 625);
    if (this.y > 1040) this.dead = true;
  }
  shoot() {
    const p = this.game.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const len = Math.hypot(dx, dy) || 1;
    this.game.bossBullets.push({
      x: this.x, y: this.y + this.r * 0.5,
      vx: dx / len * this.bulletSpeed,
      vy: Math.max(60, dy / len * this.bulletSpeed),
      r: 12, t: 0, dead: false,
    });
    this.game.sound.enemyShoot();
  }
}

class Coin {
  constructor(game, x, y) {
    this.game = game;
    this.x = x; this.y = y;
    this.t = Math.random() * 6;
    this.dead = false;
  }
  update(dt) {
    this.t += dt;
    this.y += this.game.roadSpeed * dt;
    // ちかくに来たらプレイヤーへ吸いよせ（じしゃくカードで範囲アップ）
    const p = this.game.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d < p.magnetR && d > 1) {
      this.x += dx / d * 360 * dt;
      this.y += dy / d * 360 * dt;
    }
    if (this.y > 1040) this.dead = true;
  }
}

class Gate {
  constructor(game, x, y, type, opts = {}) {
    this.game = game;
    this.baseX = x;
    this.x = x; this.y = y;
    this.w = 280; this.h = 92;
    this.type = type;
    this.pairId = opts.pairId || null;   // 2まいで1くみ。かたほうを取るともう1まいは✕
    this.moving = !!opts.moving;         // 左右にゆれるゲート（ステージ13〜）
    this.phase = opts.phase || 0;
    this.used = false;
    this.lockT = 0;                      // ✕になって消えるまでの時間
    this.dead = false;
  }
  update(dt) {
    this.y += this.game.roadSpeed * dt;
    if (this.moving) this.x = this.baseX + Math.sin(this.game.time * 1.2 + this.phase) * 38;
    if (this.used && this.lockT > 0) {
      this.lockT -= dt;
      if (this.lockT <= 0) this.dead = true;
    }
    if (this.y > 1040) this.dead = true;
  }
}

class Boss {
  constructor(game, level, easy) {
    this.game = game;
    this.name = level.bossName;
    this.color = level.bossColor;
    this.level = level;
    const asst = ASSIST[game.assist || 0];
    this.maxHp = Math.max(10, Math.round(level.bossHp * (easy ? 0.8 : 1) * asst.bossHp));
    this.hp = this.maxHp;
    this.r = 66 + level.difficulty * 4;
    this.x = CONFIG.canvasW / 2;
    this.y = -130;
    this.t = 0;
    this.entered = false;
    this.hitFlash = 0;
    this.phase2 = false;                 // HPはんぶんで「ほんき」モード
    this.patterns = level.bossPatterns;
    this.patIndex = 0;
    this.moveSpd = 0.7 + level.difficulty * 0.08;
    this.amp = 200;
    this.attackInterval = Math.max(1.5, 2.8 - level.difficulty * 0.2) + (easy ? 0.6 : 0) + asst.atkInt;
    this.attackTimer = this.attackInterval + 0.8;
    this.bulletSpeed = (185 + level.difficulty * 16) * (easy ? 0.85 : 1) * asst.shotSpd;
    this.aimCount = 1 + (level.difficulty >= 3 ? 1 : 0) + (level.difficulty >= 5 ? 1 : 0);
    if (easy) this.aimCount = Math.max(1, this.aimCount - 1);
  }
  update(dt) {
    this.t += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (!this.entered) {
      this.y += 130 * dt;
      if (this.y >= 190) { this.y = 190; this.entered = true; }
      return;
    }
    // ほんきモード（HPが はんぶんに なったら）
    if (!this.phase2 && this.hp <= this.maxHp / 2) {
      this.phase2 = true;
      this.moveSpd *= 1.4;
      this.attackInterval *= this.game.easy ? 0.85 : 0.72;
      this.bulletSpeed *= 1.12;
      this.game.floatText("ボスが ほんきを だした！", { color: "#e57373", size: 38 });
      this.game.sound.bad();
      this.game.burst(this.x, this.y, "#ffffff", 18, 280, 6);
    }
    this.x = CONFIG.canvasW / 2 + Math.sin(this.t * this.moveSpd) * this.amp;
    this.y = 190 + Math.sin(this.t * 1.7) * 14;
    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      this.attackTimer = this.attackInterval;
      this.attack();
    }
  }
  attack() {
    const pat = this.patterns[this.patIndex % this.patterns.length];
    this.patIndex++;
    if (pat === "aim") this.atkAim();
    else if (pat === "fan") this.atkFan();
    else if (pat === "rain") this.atkRain();
    else if (pat === "summon") this.atkSummon();
  }
  // ねらいうち（プレイヤーのほうへ）
  atkAim() {
    const p = this.game.player;
    const n = this.aimCount + (this.phase2 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * 0.3;
      const dx = p.x - this.x, dy = p.y - this.y;
      const len = Math.hypot(dx, dy) || 1;
      const vx = dx / len * this.bulletSpeed;
      const vy = dy / len * this.bulletSpeed;
      const cos = Math.cos(spread), sin = Math.sin(spread);
      this.game.bossBullets.push({
        x: this.x, y: this.y + this.r * 0.6,
        vx: vx * cos - vy * sin,
        vy: Math.max(80, vx * sin + vy * cos),
        r: 15, t: 0, dead: false,
      });
    }
  }
  // おうぎ形に ばらまく
  atkFan() {
    const d = this.level.difficulty;
    const k = Math.max(3, 4 + d - (this.game.easy ? 1 : 0) + (this.phase2 ? 1 : 0));
    for (let i = 0; i < k; i++) {
      const ang = -0.95 + (1.9 * i) / (k - 1);
      this.game.bossBullets.push({
        x: this.x, y: this.y + this.r * 0.6,
        vx: Math.sin(ang) * this.bulletSpeed * 0.9,
        vy: Math.cos(ang) * this.bulletSpeed * 0.9,
        r: 13, t: 0, dead: false,
      });
    }
  }
  // 空から あめのように ふらせる
  atkRain() {
    const d = this.level.difficulty;
    let k = 3 + Math.ceil(d / 2) + (this.phase2 ? 1 : 0);
    if (this.game.easy) k = Math.max(2, k - 1);
    for (let i = 0; i < k; i++) {
      this.game.bossBullets.push({
        x: rand(100, 620), y: -15,
        vx: rand(-15, 15),
        vy: this.bulletSpeed * 0.75,
        r: 13, t: 0, dead: false,
      });
    }
  }
  // 子分のロボを よぶ
  atkSummon() {
    if (this.game.enemies.length >= 4) { this.atkAim(); return; }
    for (const off of [-90, 90]) {
      const x = clamp(this.x + off, 110, 610);
      this.game.enemies.push(new Enemy(this.game, x, this.y + 50, this.level.enemyHp, pick(["patrol", "zigzag"]), this.level));
    }
    this.game.floatText("子ぶんロボが きた！", { color: "#ab7bff", size: 30, y: 320 });
  }
}

class Particle {
  constructor(x, y, color, speed, size) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(speed * 0.3, speed);
    this.x = x; this.y = y;
    this.vx = Math.cos(a) * v;
    this.vy = Math.sin(a) * v;
    this.life = rand(0.35, 0.7);
    this.max = this.life;
    this.size = rand(size * 0.5, size);
    this.color = color;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 260 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life / this.max);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/* =====================================================
   ステージの中身を作る（出てくる場所のタイムライン）
   ===================================================== */
function generateStage(level, easy, assist) {
  const ev = [];
  const lanes = [150, 255, 360, 465, 570];
  const badRate = level.badGateRate * (easy ? 0.5 : 1) * ASSIST[assist || 0].bad;
  let nextGate = 850;
  let pairSeq = 0;
  let lastSpikeD = -9999;
  let d = 550;

  while (d < level.length - 450) {
    if (d >= nextGate) {
      // ゲートは左右2まいで1くみ。どちらか1まいしか取れない
      const goods = level.gateTypes;
      let typeL = pick(goods);
      const others = goods.filter((t) => t !== typeL);
      let typeR = others.length ? pick(others) : typeL;
      if (level.badGates.length && Math.random() < badRate) {
        if (Math.random() < 0.5) typeL = pick(level.badGates);
        else typeR = pick(level.badGates);
      }
      const pairId = "p" + (pairSeq++);
      const moving = level.movingGates && Math.random() < 0.45;
      const phase = rand(0, Math.PI * 2);
      ev.push({ d, kind: "gate", x: 195, gtype: typeL, pairId, moving, phase });
      ev.push({ d, kind: "gate", x: 525, gtype: typeR, pairId, moving, phase });
      nextGate = d + rand(820, 1050) - level.difficulty * 15;
      d += 320;
      continue;
    }
    const r = Math.random();
    if (r < level.blockRate) {
      // ブロックを1〜3こ（とげとげは1れつに1こまで・間かくをあける）
      let count = 1;
      if (Math.random() < 0.3 + level.difficulty * 0.07) count++;
      if (level.difficulty >= 3 && Math.random() < 0.35) count++;
      const used = new Set();
      let spikeDone = false;
      for (let i = 0; i < count; i++) {
        const li = randInt(0, 4);
        if (used.has(li)) continue;
        used.add(li);
        let spiky = false;
        if (!spikeDone && level.spikeRate > 0 && d - lastSpikeD >= 500 && Math.random() < level.spikeRate) {
          spiky = true; spikeDone = true; lastSpikeD = d;
        }
        const moving = !spiky && Math.random() < level.moveBlockRate;
        ev.push({ d: d + rand(-20, 20), kind: "block", x: lanes[li], spiky, moving });
      }
    } else if (r < level.blockRate + level.enemyRate) {
      ev.push({ d, kind: "enemy", x: rand(170, 550), etype: pick(level.enemyTypes) });
    }
    if (Math.random() < level.coinRate) {
      const cx = rand(120, 600);
      const n = randInt(2, 3);
      for (let i = 0; i < n; i++) ev.push({ d: d + i * 55, kind: "coin", x: cx });
    }
    d += rand(190, 270) - (level.difficulty - 1) * 10;
  }
  ev.sort((a, b) => a.d - b.d);
  return ev;
}

/* =====================================================
   絵をかく関数たち（あとで画像にさしかえやすい形）
   ===================================================== */
function drawBackground(ctx, g) {
  const themeName = (g.level && g.state !== "title") ? g.level.backgroundTheme : "meadow";
  const th = THEMES[themeName] || THEMES.meadow;

  // そら（グラデーション）
  const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.canvasH);
  grad.addColorStop(0, th.top);
  grad.addColorStop(1, th.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.canvasW, CONFIG.canvasH);

  // とおくの かざり（ゆっくり・うすく）
  for (const dItem of g.decor) {
    if (!dItem.far) continue;
    const y = ((dItem.y0 + g.bgScroll * dItem.sp) % 1140) - 80;
    drawDeco(ctx, th.deco, dItem.x, y, dItem.s, dItem.c, 0.45);
  }

  // みち
  ctx.fillStyle = th.road;
  ctx.fillRect(CONFIG.roadLeft - 14, 0, CONFIG.roadRight - CONFIG.roadLeft + 28, CONFIG.canvasH);

  // みちの よこせん（うすく流れる）
  ctx.strokeStyle = "rgba(0,0,0,0.05)";
  ctx.lineWidth = 4;
  const stripeGap = 130;
  const off = g.bgScroll % stripeGap;
  for (let y = -stripeGap + off; y < CONFIG.canvasH + stripeGap; y += stripeGap) {
    ctx.beginPath();
    ctx.moveTo(CONFIG.roadLeft - 14, y);
    ctx.lineTo(CONFIG.roadRight + 14, y);
    ctx.stroke();
  }

  // みちの りょうはしの せん（てんせん）
  ctx.strokeStyle = th.line;
  ctx.lineWidth = 8;
  ctx.setLineDash([34, 30]);
  ctx.lineDashOffset = -(g.bgScroll % 64);
  ctx.beginPath();
  ctx.moveTo(CONFIG.roadLeft, -10);
  ctx.lineTo(CONFIG.roadLeft, CONFIG.canvasH + 10);
  ctx.moveTo(CONFIG.roadRight, -10);
  ctx.lineTo(CONFIG.roadRight, CONFIG.canvasH + 10);
  ctx.stroke();
  ctx.setLineDash([]);

  // ちかくの かざり（はやく・はっきり）
  for (const dItem of g.decor) {
    if (dItem.far) continue;
    const y = ((dItem.y0 + g.bgScroll * dItem.sp) % 1140) - 80;
    drawDeco(ctx, th.deco, dItem.x, y, dItem.s, dItem.c, 0.8);
  }
}

const PASTELS = ["#ffd1dc", "#c5e8ff", "#fff3b0", "#d8f8c4", "#e7d6ff"];

function drawDeco(ctx, kind, x, y, s, c, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;
  if (kind === "cloud") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-16, 0, 14, 0, 7);
    ctx.arc(0, -7, 17, 0, 7);
    ctx.arc(17, 0, 13, 0, 7);
    ctx.fill();
  } else if (kind === "flower") {
    ctx.fillStyle = PASTELS[c % PASTELS.length];
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 6, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "#ffd54f";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, 7);
    ctx.fill();
  } else if (kind === "star") {
    ctx.fillStyle = "#fff9c4";
    starPath(ctx, 0, 0, 9);
    ctx.fill();
  } else if (kind === "bubble") {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, 7);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath();
    ctx.arc(-4, -4, 3, 0, 7);
    ctx.fill();
  } else if (kind === "snow") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, 7);
    ctx.fill();
  } else if (kind === "ember") {
    ctx.fillStyle = "#ffab91";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, 7);
    ctx.fill();
  } else {
    // dot（みずたまもよう）
    ctx.fillStyle = PASTELS[c % PASTELS.length];
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, g) {
  const p = g.player;
  ctx.save();
  // ダメージ後はチカチカ点滅
  if (p.invincible > 0 && Math.floor(g.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;

  // かげ
  ctx.fillStyle = "rgba(60,80,120,.15)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 36, 36, 8, 0, 0, 7);
  ctx.fill();

  // タイヤ
  ctx.fillStyle = "#5a6480";
  ctx.beginPath(); ctx.arc(p.x - 20, p.y + 26, 11, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 20, p.y + 26, 11, 0, 7); ctx.fill();

  // ほうしんのつつ
  ctx.fillStyle = "#7d8aa5";
  roundRect(ctx, p.x - 13, p.y - 66, 26, 42, 11);
  ctx.fill();

  // はっしゃのひかり
  if (p.muzzle > 0) {
    ctx.fillStyle = "#fff59d";
    starPath(ctx, p.x, p.y - 72, 16);
    ctx.fill();
  }

  // からだ
  ctx.fillStyle = p.skin.body;
  ctx.beginPath(); ctx.arc(p.x, p.y, CONFIG.player.radius, 0, 7); ctx.fill();
  ctx.strokeStyle = p.skin.dark;
  ctx.lineWidth = 3;
  ctx.stroke();

  // かお
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(p.x - 10, p.y - 5, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 10, p.y - 5, 6, 0, 7); ctx.fill();
  ctx.fillStyle = "#333a56";
  ctx.beginPath(); ctx.arc(p.x - 9, p.y - 4, 3, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 11, p.y - 4, 3, 0, 7); ctx.fill();
  ctx.strokeStyle = "#333a56";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 6, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,140,170,.5)";
  ctx.beginPath(); ctx.arc(p.x - 19, p.y + 5, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 19, p.y + 5, 4, 0, 7); ctx.fill();

  // バリアのまく
  if (p.barrier) {
    ctx.globalAlpha = 0.55 + Math.sin(g.time * 5) * 0.15;
    ctx.strokeStyle = "#6fd2ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 8, 46, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // ふっかつのオーラ
  if (p.revive) {
    ctx.globalAlpha = 0.4 + Math.sin(g.time * 3) * 0.15;
    ctx.strokeStyle = "#80deea";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y - 8, 52, 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

const BULLET_COLORS = ["#ffd54f", "#ffb74d", "#ff8a65", "#f06292", "#ba68c8"];

function drawBullet(ctx, b) {
  const color = BULLET_COLORS[clamp(b.dmg, 1, 5) - 1];
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(b.x, b.y, CONFIG.bullet.radius * 2, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  starPath(ctx, b.x, b.y, CONFIG.bullet.radius + 2);
  ctx.fill();
}

function drawBlock(ctx, bl) {
  const s = bl.size;
  if (bl.spiky) {
    // とげとげブロック（こわせない）
    ctx.fillStyle = "#90a4ae";
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(bl.x, bl.y);
      ctx.rotate(i * Math.PI / 2);
      for (const off of [-s / 5, s / 5]) {
        ctx.beginPath();
        ctx.moveTo(off - 9, -s / 2 + 3);
        ctx.lineTo(off, -s / 2 - 13);
        ctx.lineTo(off + 9, -s / 2 + 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = "#b0bec5";
    roundRect(ctx, bl.x - s / 2, bl.y - s / 2, s, s, 14);
    ctx.fill();
    ctx.strokeStyle = "#78909c";
    ctx.lineWidth = 4;
    ctx.stroke();
    // こまったかお（あぶないよ のサイン）
    ctx.fillStyle = "#546e7a";
    ctx.beginPath(); ctx.arc(bl.x - 11, bl.y - 6, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(bl.x + 11, bl.y - 6, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = "#546e7a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bl.x, bl.y + 14, 7, Math.PI + 0.4, -0.4);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = "#e8a45e";
  roundRect(ctx, bl.x - s / 2, bl.y - s / 2, s, s, 14);
  ctx.fill();
  ctx.strokeStyle = "#c9854a";
  ctx.lineWidth = 4;
  ctx.stroke();
  // うごくブロックは 下に ちいさなタイヤ
  if (bl.vx) {
    ctx.fillStyle = "#9a6b35";
    ctx.beginPath(); ctx.arc(bl.x - 20, bl.y + s / 2 + 4, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(bl.x + 20, bl.y + s / 2 + 4, 7, 0, 7); ctx.fill();
  }
  // ヒビ（よわってきたら）
  if (bl.hp <= bl.maxHp / 2) {
    ctx.strokeStyle = "rgba(120,70,20,.5)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bl.x - 14, bl.y - 20); ctx.lineTo(bl.x - 2, bl.y - 4); ctx.lineTo(bl.x - 16, bl.y + 12);
    ctx.moveTo(bl.x + 16, bl.y - 10); ctx.lineTo(bl.x + 6, bl.y + 4);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px 'Yu Gothic UI', 'Meiryo', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.max(0, bl.hp)), bl.x, bl.y + 2);
}

function drawEnemy(ctx, en, time) {
  ctx.save();
  if (en.stunned) ctx.globalAlpha = clamp(en.stunT / 0.9, 0, 1);
  ctx.translate(en.x, en.y);
  const k = en.r / 30; // 大きさのちがいは ここで拡大縮小
  ctx.scale(k, k);

  // タンクロボは キャタピラつき
  if (en.type === "tank") {
    ctx.fillStyle = "#62757f";
    roundRect(ctx, -34, 10, 14, 22, 6); ctx.fill();
    roundRect(ctx, 20, 10, 14, 22, 6); ctx.fill();
  }

  // からだ（まるいロボ）
  ctx.fillStyle = en.color;
  roundRect(ctx, -28, -26, 56, 52, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.22)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // アンテナ
  ctx.strokeStyle = "rgba(0,0,0,.25)";
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, -38);
  ctx.stroke();
  ctx.fillStyle = "#ff8a80";
  ctx.beginPath(); ctx.arc(0, -41, 5, 0, 7); ctx.fill();

  // うちロボは したに ちいさな つつ
  if (en.type === "shooter") {
    ctx.fillStyle = "#5e4a8a";
    ctx.beginPath(); ctx.arc(0, 27, 8, 0, 7); ctx.fill();
  }

  if (en.stunned) {
    // 気ぜつしたかお（バツの目）
    ctx.strokeStyle = "#333a56";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -10); ctx.lineTo(-4, 0);
    ctx.moveTo(-4, -10); ctx.lineTo(-14, 0);
    ctx.moveTo(4, -10); ctx.lineTo(14, 0);
    ctx.moveTo(14, -10); ctx.lineTo(4, 0);
    ctx.stroke();
    for (let i = 0; i < 2; i++) {
      const a = time * 5 + i * Math.PI;
      ctx.fillStyle = "#ffd54f";
      starPath(ctx, Math.cos(a) * 30, -34 + Math.sin(a) * 7, 7);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "#fff";
    roundRect(ctx, -18, -14, 36, 18, 8);
    ctx.fill();
    const look = Math.sin(time * 2 + en.t) * 4;
    ctx.fillStyle = "#333a56";
    ctx.beginPath(); ctx.arc(-8 + look, -5, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(8 + look, -5, 4, 0, 7); ctx.fill();
    // おいかけロボは まゆげ（やるき顔）
    if (en.type === "chaser") {
      ctx.strokeStyle = "#333a56";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-15, -18); ctx.lineTo(-4, -14);
      ctx.moveTo(15, -18); ctx.lineTo(4, -14);
      ctx.stroke();
    }
    // くち
    ctx.strokeStyle = "#333a56";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, 13);
    ctx.lineTo(7, 13);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGate(ctx, gate, time) {
  const def = GATE_TYPES[gate.type];
  // 取ったゲートはすぐ消える。とられなかった方は✕になって消える
  if (gate.used && gate.lockT <= 0) return;
  ctx.save();
  ctx.translate(gate.x, gate.y + gate.h / 2);
  if (gate.used) {
    // ロックされた側（✕じるし）
    ctx.globalAlpha = clamp(gate.lockT / 0.45, 0, 1) * 0.7;
    ctx.fillStyle = "#aab2c0";
    roundRect(ctx, -gate.w / 2, -gate.h / 2, gate.w, gate.h, 18);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-26, -26); ctx.lineTo(26, 26);
    ctx.moveTo(26, -26); ctx.lineTo(-26, 26);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const pulse = 1 + Math.sin(time * 4) * 0.025;
  ctx.scale(pulse, pulse);
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = def.color;
  roundRect(ctx, -gate.w / 2, -gate.h / 2, gate.w, gate.h, 18);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 5;
  roundRect(ctx, -gate.w / 2, -gate.h / 2, gate.w, gate.h, 18);
  ctx.stroke();
  // りょうはしの はしら
  ctx.fillStyle = "rgba(255,255,255,.9)";
  roundRect(ctx, -gate.w / 2 - 8, -gate.h / 2 - 6, 16, gate.h + 12, 8); ctx.fill();
  roundRect(ctx, gate.w / 2 - 8, -gate.h / 2 - 6, 16, gate.h + 12, 8); ctx.fill();
  // もじ
  ctx.fillStyle = "#fff";
  ctx.font = "bold 36px 'Yu Gothic UI', 'Meiryo', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,.25)";
  ctx.shadowBlur = 6;
  ctx.fillText(def.label, 0, 2);
  ctx.restore();
}

function drawCoin(ctx, c) {
  const sx = Math.abs(Math.sin(c.t * 3)) * 0.7 + 0.3;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(sx, 1);
  ctx.fillStyle = "#ffd54f";
  starPath(ctx, 0, 0, 15);
  ctx.fill();
  ctx.strokeStyle = "#f9a825";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawBoss(ctx, boss, g) {
  ctx.save();
  // かげ
  ctx.fillStyle = "rgba(60,80,120,.12)";
  ctx.beginPath();
  ctx.ellipse(boss.x, boss.y + boss.r + 14, boss.r * 0.9, 12, 0, 0, 7);
  ctx.fill();
  // からだ
  ctx.fillStyle = boss.color;
  ctx.beginPath(); ctx.arc(boss.x, boss.y, boss.r, 0, 7); ctx.fill();
  ctx.strokeStyle = boss.phase2 ? "rgba(229,57,53,.45)" : "rgba(0,0,0,.18)";
  ctx.lineWidth = boss.phase2 ? 6 : 4;
  ctx.stroke();
  // かんむり
  ctx.fillStyle = "#ffd54f";
  ctx.beginPath();
  const cw = boss.r * 0.7;
  const cy = boss.y - boss.r - 4;
  ctx.moveTo(boss.x - cw / 2, cy);
  ctx.lineTo(boss.x - cw / 2, cy - 26);
  ctx.lineTo(boss.x - cw / 6, cy - 10);
  ctx.lineTo(boss.x, cy - 30);
  ctx.lineTo(boss.x + cw / 6, cy - 10);
  ctx.lineTo(boss.x + cw / 2, cy - 26);
  ctx.lineTo(boss.x + cw / 2, cy);
  ctx.closePath();
  ctx.fill();
  // め（プレイヤーのほうを ちょっと見る）
  const p = g.player;
  const look = clamp((p.x - boss.x) / 300, -1, 1) * 6;
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(boss.x - boss.r * 0.32, boss.y - boss.r * 0.15, boss.r * 0.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(boss.x + boss.r * 0.32, boss.y - boss.r * 0.15, boss.r * 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = "#333a56";
  ctx.beginPath(); ctx.arc(boss.x - boss.r * 0.32 + look, boss.y - boss.r * 0.13, boss.r * 0.09, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(boss.x + boss.r * 0.32 + look, boss.y - boss.r * 0.13, boss.r * 0.09, 0, 7); ctx.fill();
  // ほんきモードは まゆげ
  if (boss.phase2) {
    ctx.strokeStyle = "#333a56";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(boss.x - boss.r * 0.5, boss.y - boss.r * 0.42);
    ctx.lineTo(boss.x - boss.r * 0.15, boss.y - boss.r * 0.3);
    ctx.moveTo(boss.x + boss.r * 0.5, boss.y - boss.r * 0.42);
    ctx.lineTo(boss.x + boss.r * 0.15, boss.y - boss.r * 0.3);
    ctx.stroke();
  }
  // くち（こまったかお）
  ctx.strokeStyle = "#333a56";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(boss.x, boss.y + boss.r * 0.42, boss.r * 0.18, Math.PI + 0.4, -0.4);
  ctx.stroke();
  // ダメージのひかり
  if (boss.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.7, boss.hitFlash * 7);
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(boss.x, boss.y, boss.r, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawBossBullet(ctx, bb) {
  const wob = 1 + Math.sin(bb.t * 8) * 0.1;
  ctx.save();
  ctx.translate(bb.x, bb.y);
  ctx.scale(wob, 2 - wob);
  ctx.fillStyle = "rgba(255,160,200,.7)";
  ctx.beginPath(); ctx.arc(0, 0, bb.r, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.beginPath(); ctx.arc(-bb.r * 0.3, -bb.r * 0.35, bb.r * 0.22, 0, 7); ctx.fill();
  ctx.restore();
}

function drawUI(ctx, g) {
  // とんでいく もじ（「+10」「すごい！」など）
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const ft of g.texts) {
    if (ft.delay > 0) continue;
    const alpha = clamp(ft.life / ft.max * 2, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${ft.size}px 'Yu Gothic UI', 'Meiryo', sans-serif`;
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.lineWidth = 6;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  // ステージはじまりの おしらせバナー
  if (g.banner && g.banner.t > 0) {
    const elapsed = g.banner.max - g.banner.t;
    const alpha = Math.min(1, elapsed * 3, g.banner.t * 2);
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = "#fff";
    roundRect(ctx, 80, 360, 560, 150, 26);
    ctx.fill();
    ctx.strokeStyle = "#ffb1d0";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ff7eb0";
    ctx.font = "bold 46px 'Yu Gothic UI', 'Meiryo', sans-serif";
    ctx.fillText(g.banner.l1, 360, 412);
    ctx.fillStyle = "#5a5a72";
    ctx.font = "bold 30px 'Yu Gothic UI', 'Meiryo', sans-serif";
    ctx.fillText(g.banner.l2, 360, 466);
    ctx.globalAlpha = 1;
  }
}

/* =====================================================
   Game：ぜんたいの管理（状態・ループ・がめん）
   ===================================================== */
class Game {
  constructor() {
    this.canvas = $("#game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.storage = new StorageManager(CONFIG.saveKey);
    this.sound = new SoundManager(this.storage);
    this.player = new Player(this);

    this.state = "title";
    this.level = null;
    this.stageId = 1;
    this.pendingStage = 1;
    this.time = 0;
    this.bgScroll = 0;
    this.roadSpeed = 160;
    this.shake = 0;
    this.easy = false;
    this.clearTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;

    this.bullets = [];
    this.blocks = [];
    this.enemies = [];
    this.coins = [];
    this.gates = [];
    this.bossBullets = [];
    this.particles = [];
    this.texts = [];
    this.boss = null;
    this.banner = null;

    // 背景のかざり（とおく9こ＋ちかく9こ で おくゆきを出す）
    this.decor = [];
    for (let i = 0; i < 9; i++) {
      this.decor.push({ far: true, x: rand(0, 720), y0: rand(0, 1100), s: rand(0.5, 0.9), sp: rand(0.3, 0.5), c: randInt(0, 4) });
    }
    for (let i = 0; i < 9; i++) {
      this.decor.push({ far: false, x: rand(0, 720), y0: rand(0, 1100), s: rand(1.0, 1.6), sp: rand(0.85, 1.15), c: randInt(0, 4) });
    }

    this.input = { keys: {}, mouseX: null, mode: "mouse" };

    document.title = CONFIG.title;
    $("#title-text").innerHTML = CONFIG.title.replace(" ", "<br>");

    this.bindUI();
    this.bindInput();
    this.refreshToggles();

    this.last = performance.now();
    this.loopBound = (t) => this.loop(t);
    requestAnimationFrame(this.loopBound);
  }

  /* ---------- ボタンなどの設定 ---------- */
  bindUI() {
    $("#btn-start").onclick = () => this.openStageSelect();
    $("#btn-howto").onclick = () => this.setState("howToPlay");
    $("#btn-records").onclick = () => this.openRecords();
    $("#btn-howto-back").onclick = () => this.setState("title");
    $("#btn-records-back").onclick = () => this.setState("title");
    $("#btn-stage-back").onclick = () => this.setState("title");
    $("#btn-booster-skip").onclick = () => this.startStage(this.pendingStage, null);
    $("#btn-booster-back").onclick = () => this.openStageSelect();
    $("#btn-pause").onclick = () => this.pauseGame();
    $("#btn-resume").onclick = () => this.resumeGame();
    $("#btn-pause-retry").onclick = () => this.openBoosterSelect(this.stageId);
    $("#btn-pause-title").onclick = () => this.setState("title");
    $("#btn-next").onclick = () => this.openBoosterSelect(Math.min(LEVELS.length, this.stageId + 1));
    $("#btn-clear-retry").onclick = () => this.openBoosterSelect(this.stageId);
    $("#btn-clear-title").onclick = () => this.setState("title");
    $("#btn-retry").onclick = () => this.openBoosterSelect(this.stageId);
    $("#btn-go-title").onclick = () => this.setState("title");
    $("#btn-go-easy").onclick = () => {
      this.storage.data.easy = true;
      this.storage.save();
      this.refreshToggles();
      this.openBoosterSelect(this.stageId);
    };

    $("#btn-sound").onclick = () => {
      this.storage.data.sound = !this.storage.data.sound;
      this.storage.save();
      this.refreshToggles();
    };
    $("#btn-easy").onclick = () => {
      this.storage.data.easy = !this.storage.data.easy;
      this.storage.save();
      this.refreshToggles();
    };
    document.querySelectorAll(".skin-btn").forEach((b) => {
      b.style.background = SKINS[+b.dataset.skin].body;
      b.onclick = () => {
        this.storage.data.skin = +b.dataset.skin;
        this.storage.save();
        this.refreshToggles();
      };
    });

    // ボタンを押したら カチッと音
    document.addEventListener("click", (e) => {
      if (e.target.closest("button")) this.sound.click();
    });
  }

  refreshToggles() {
    const d = this.storage.data;
    $("#btn-sound").textContent = d.sound ? "🔊 おと：オン" : "🔇 おと：オフ";
    $("#btn-easy").textContent = d.easy ? "😊 かんたんモード：オン" : "⭐ かんたんモード：オフ";
    document.querySelectorAll(".skin-btn").forEach((b) => {
      b.classList.toggle("sel", +b.dataset.skin === d.skin);
    });
    $("#mascot-body").setAttribute("fill", SKINS[d.skin].body);
  }

  /* ---------- マウス・キーボード ---------- */
  bindInput() {
    const wrap = $("#game-wrap");
    wrap.addEventListener("pointermove", (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.input.mouseX = (e.clientX - r.left) * CONFIG.canvasW / r.width;
      this.input.mode = "mouse";
    });
    window.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
      this.sound.init(); // キーボードだけで遊ぶ子も音が出るように
      this.input.keys[e.code] = true;
      if (e.code === "Escape") {
        if (this.state === "playing") this.pauseGame();
        else if (this.state === "paused") this.resumeGame();
      }
      if (e.code === "Space" && !e.repeat) this.onSpace();
    });
    window.addEventListener("keyup", (e) => { this.input.keys[e.code] = false; });

    // 音はさいしょのクリックで動き出す（ブラウザのきまり）
    document.addEventListener("pointerdown", () => this.sound.init());

    // べつのタブ・べつのウィンドウへ行ったら じどうで ひとやすみ
    // （キーのおしっぱなし状態もリセットする）
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.input.keys = {};
        this.pauseGame();
      }
    });
    window.addEventListener("blur", () => {
      this.input.keys = {};
      this.pauseGame();
    });
  }

  onSpace() {
    const map = {
      title: "#btn-start",
      howToPlay: "#btn-howto-back",
      records: "#btn-records-back",
      boosterSelect: "#btn-booster-skip",
      paused: "#btn-resume",
      gameOver: "#btn-retry",
    };
    if (this.state === "stageClear") {
      const n = $("#btn-next");
      (n.classList.contains("hidden") ? $("#btn-clear-title") : n).click();
      return;
    }
    const sel = map[this.state];
    if (sel) $(sel).click();
  }

  /* ---------- がめんの切りかえ ---------- */
  setState(s) {
    this.state = s;
    const map = {
      title: "screen-title", howToPlay: "screen-howto", stageSelect: "screen-stage",
      boosterSelect: "screen-booster", paused: "screen-pause", stageClear: "screen-clear",
      gameOver: "screen-gameover", records: "screen-records",
    };
    document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
    if (map[s]) $("#" + map[s]).classList.add("active");
    $("#hud").classList.toggle("hidden", !(s === "playing" || s === "paused"));
    if (!(s === "playing" || s === "paused")) $("#boss-bar-wrap").classList.add("hidden");
  }

  openStageSelect() {
    const grid = $("#stage-grid");
    grid.innerHTML = "";
    const best = this.storage.data.bestStage;
    LEVELS.forEach((lv) => {
      const b = document.createElement("button");
      const unlocked = lv.id <= best;
      b.className = "stage-btn" + (unlocked ? "" : " locked");
      if (unlocked) {
        const stars = this.storage.data.stars[lv.id] || 0;
        b.innerHTML = `<span>${lv.id}</span><span class="stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>`;
        b.onclick = () => this.openBoosterSelect(lv.id);
      } else {
        b.textContent = "🔒";
        b.disabled = true;
      }
      grid.appendChild(b);
    });
    this.setState("stageSelect");
  }

  openBoosterSelect(id) {
    const level = LEVELS[id - 1];
    if (!level) return;
    this.pendingStage = id;
    const wrap = $("#booster-cards");
    wrap.innerHTML = "";
    shuffle(BOOSTER_CARDS).slice(0, 4).forEach((c) => {
      const el = document.createElement("button");
      el.className = "card";
      el.innerHTML = `<span class="card-icon">${c.icon}</span><span class="card-name">${c.name}</span><span class="card-desc">${c.desc}</span>`;
      el.onclick = () => this.startStage(id, c.id);
      wrap.appendChild(el);
    });
    $("#booster-stage-label").textContent = `ステージ ${id}：${level.name}`;
    $("#booster-target").textContent = `めあて：スコア ${level.targetScore}＋ハート2つで ほし3つ！`;
    this.setState("boosterSelect");
  }

  openRecords() {
    const d = this.storage.data;
    $("#records-best").textContent = `さいこうスコア：${d.highScore}`;
    let total = 0;
    Object.values(d.stars).forEach((v) => { total += v; });
    $("#records-stars").textContent = `あつめた スター：${total}こ ／ ${LEVELS.length * 3}こ`;
    const list = $("#records-list");
    list.innerHTML = "";
    LEVELS.forEach((lv) => {
      const row = document.createElement("div");
      const unlocked = lv.id <= d.bestStage;
      row.className = "rec-row" + (unlocked ? "" : " locked");
      const stars = d.stars[lv.id] || 0;
      row.innerHTML = unlocked
        ? `<span>${lv.id}. ${lv.name}</span><span class="rstars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>`
        : `<span>${lv.id}. ？？？</span><span>🔒</span>`;
      list.appendChild(row);
    });
    this.setState("records");
  }

  /* ---------- ステージ開始 ---------- */
  startStage(id, boosterId) {
    const level = LEVELS[id - 1];
    if (!level) return;
    this.level = level;
    this.stageId = id;
    this.easy = this.storage.data.easy;

    // おうえんパワー：同じステージで まけた回数だけ やさしくなる
    const fails = this.storage.data.failsByStage[id] || 0;
    this.assist = clamp(fails - 1, 0, ASSIST.length - 1);
    const asst = ASSIST[this.assist];
    this.roadSpeed = level.scrollSpeed * (this.easy ? 0.9 : 1) * asst.scroll;

    this.player.reset(this.storage.data.skin);
    if (boosterId) this.applyBooster(boosterId);
    if (this.easy) this.player.hearts = Math.min(CONFIG.player.maxHearts, this.player.hearts + 1);

    for (let i = 0; i < asst.hearts; i++) this.addHeart(true);
    this.player.bulletCount = Math.min(CONFIG.player.maxBullets, this.player.bulletCount + asst.bullets);
    if (this.assist > 0) {
      this.floatText(`おうえんパワー Lv${this.assist}！`, { delay: 1.0, color: "#ff9800", size: 36 });
      this.floatText("すこし やさしく なったよ", { delay: 1.5, color: "#ff9800", size: 26, y: 500 });
    }

    this.score = 0;
    this.distance = 0;
    this.events = generateStage(level, this.easy, this.assist);
    this.eventIndex = 0;
    this.bullets = []; this.blocks = []; this.enemies = []; this.coins = [];
    this.gates = []; this.bossBullets = []; this.particles = [];
    this.texts = this.texts.filter((t) => t.delay > 0);
    this.boss = null;
    this.bossPhase = false;
    this.tookDamage = false;
    this.clearTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.cheeredLow = false;
    this.shake = 0;
    this.banner = { l1: `ステージ ${id}`, l2: level.name, t: 2.0, max: 2.0 };

    $("#hud-stage").textContent = `ステージ ${id}`;
    $("#boss-bar-wrap").classList.add("hidden");
    this.setState("playing");
    this.updateHUD(true);
  }

  applyBooster(id) {
    const p = this.player;
    switch (id) {
      case "bullets2": p.bulletCount = Math.min(CONFIG.player.maxBullets, p.bulletCount + 2); break;
      case "rapid":    p.fireInterval = Math.max(CONFIG.player.minFireInterval, Math.round(p.fireInterval * 0.72)); break;
      case "strong":   p.damage = Math.min(CONFIG.player.maxDamage, p.damage + 1); break;
      case "heart":    this.addHeart(true); break;
      case "star2":    p.scoreMul = 2; break;
      case "barrier":  p.barrier = true; break;
      case "magnet":   p.magnetR = 260; break;
      case "revive":   p.revive = true; break;
    }
  }

  addHeart(silent) {
    if (this.player.hearts < CONFIG.player.maxHearts) {
      this.player.hearts++;
      if (!silent) this.floatText("ハートが ふえた！", { color: "#ff6b81" });
      return true;
    }
    return false;
  }

  // スコアを加算（スター2ばいカード × コンボボーナス）。とんでいく数字も出す
  gainScore(base, x, y, color = "#5a5a72") {
    const mult = this.player.scoreMul * (1 + Math.min(this.combo, 10) * 0.06);
    const v = Math.max(1, Math.round(base * mult));
    this.score += v;
    if (x !== undefined) this.floatSmall("+" + v, x, y, color);
    return v;
  }

  /* ---------- メインループ ---------- */
  loop(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000) || 0;
    this.last = t;
    this.time += dt;

    if (this.state === "playing") {
      this.update(dt);
    } else if (["title", "howToPlay", "stageSelect", "boosterSelect", "records"].includes(this.state)) {
      // メニューでは背景だけ ゆっくり流す
      this.bgScroll += 40 * dt;
      this.updateEffects(dt);
    } else if (this.state === "stageClear" || this.state === "gameOver") {
      // けっかがめんのうしろでも エフェクトはさいごまで動かす
      this.updateEffects(dt);
    }

    this.render();
    requestAnimationFrame(this.loopBound);
  }

  update(dt) {
    this.bgScroll += this.roadSpeed * dt;

    if (!this.bossPhase) {
      this.distance += this.roadSpeed * dt;
      while (this.eventIndex < this.events.length && this.events[this.eventIndex].d <= this.distance) {
        this.spawnEvent(this.events[this.eventIndex++]);
      }
      if (this.distance >= this.level.length) this.startBossPhase();
    }

    this.player.update(dt);
    for (const b of this.bullets) b.update(dt);
    for (const bl of this.blocks) bl.update(dt);
    for (const en of this.enemies) en.update(dt);
    for (const c of this.coins) c.update(dt);
    for (const gt of this.gates) gt.update(dt);
    for (const bb of this.bossBullets) {
      bb.x += bb.vx * dt;
      bb.y += bb.vy * dt;
      bb.t += dt;
      if (bb.y > 1020 || bb.x < -40 || bb.x > 760) bb.dead = true;
    }
    if (this.boss) this.boss.update(dt);

    this.collisions();
    this.updateEffects(dt);

    // コンボは時間がたつと とぎれる
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.clearTimer > 0) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) {
        this.doStageClear();
        return;
      }
    }

    if (this.banner && this.banner.t > 0) this.banner.t -= dt;
    this.shake = Math.max(0, this.shake - dt);

    // つかいおわったものを かたづける
    this.bullets = this.bullets.filter((o) => !o.dead);
    this.blocks = this.blocks.filter((o) => !o.dead);
    this.enemies = this.enemies.filter((o) => !o.dead);
    this.coins = this.coins.filter((o) => !o.dead);
    this.gates = this.gates.filter((o) => !o.dead);
    this.bossBullets = this.bossBullets.filter((o) => !o.dead);

    this.updateHUD(false);
  }

  updateEffects(dt) {
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => !p.dead);
    for (const ft of this.texts) {
      if (ft.delay > 0) { ft.delay -= dt; continue; }
      ft.life -= dt;
      ft.y += ft.vy * dt;
    }
    this.texts = this.texts.filter((ft) => ft.life > 0);
  }

  spawnEvent(e) {
    const y = -90;
    switch (e.kind) {
      case "block": {
        const hp = this.level.blockHp + (Math.random() < 0.3 ? 1 : 0);
        this.blocks.push(new Block(this, e.x, y, hp, { spiky: e.spiky, moving: e.moving }));
        break;
      }
      case "enemy":
        this.enemies.push(new Enemy(this, e.x, y, this.level.enemyHp, e.etype, this.level));
        break;
      case "coin":
        this.coins.push(new Coin(this, e.x, y));
        break;
      case "gate":
        this.gates.push(new Gate(this, e.x, y, e.gtype, { pairId: e.pairId, moving: e.moving, phase: e.phase }));
        break;
    }
  }

  startBossPhase() {
    this.bossPhase = true;
    this.boss = new Boss(this, this.level, this.easy);
    this.banner = { l1: "ボスが でてきた！", l2: this.boss.name, t: 1.8, max: 1.8 };
    this.sound.gate();
    $("#boss-bar-wrap").classList.remove("hidden");
    $("#boss-name").textContent = this.boss.name;
    this._bw = "";
  }

  /* ---------- あたりはんてい ---------- */
  collisions() {
    const p = this.player;

    // たま → ブロック・ロボ・ボス
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const bl of this.blocks) {
        if (bl.dead) continue;
        const half = bl.size / 2 + CONFIG.bullet.radius;
        if (Math.abs(b.x - bl.x) < half && Math.abs(b.y - bl.y) < half) {
          b.dead = true;
          if (bl.spiky) {
            // とげとげブロックは こわせない（たまが はじかれる）
            this.burst(b.x, b.y, "#b0bec5", 3, 100, 3);
            break;
          }
          bl.hp -= b.dmg;
          this.burst(b.x, b.y, "#ffd54f", 4, 120, 3);
          if (bl.hp <= 0) {
            bl.dead = true;
            this.gainScore(CONFIG.score.block, bl.x, bl.y);
            this.burst(bl.x, bl.y, "#ffb74d", 14, 220, 5);
            this.sound.hitEnemy();
            if (Math.random() < 0.25) this.coins.push(new Coin(this, bl.x, bl.y));
          }
          break;
        }
      }
      if (b.dead) continue;
      for (const en of this.enemies) {
        if (en.dead || en.stunned) continue;
        if (hitCircle(b, en, CONFIG.bullet.radius, en.r)) {
          b.dead = true;
          en.hp -= b.dmg;
          this.burst(b.x, b.y, "#b3c7ff", 4, 120, 3);
          if (en.hp <= 0) {
            en.stunned = true;
            en.stunT = 0.9;
            this.bumpCombo();
            this.gainScore(CONFIG.score.enemy, en.x, en.y);
            this.burst(en.x, en.y, en.color, 14, 220, 5);
            this.sound.hitEnemy();
          }
          break;
        }
      }
      if (b.dead) continue;
      if (this.boss && hitCircle(b, this.boss, CONFIG.bullet.radius, this.boss.r)) {
        b.dead = true;
        this.boss.hp -= b.dmg;
        this.boss.hitFlash = 0.1;
        this.burst(b.x, b.y, "#ffffff", 3, 140, 3);
        if (this.boss.hp <= 0) this.defeatBoss();
      }
    }

    if (this.clearTimer > 0) return; // クリアえんしゅつ中は あたらない

    // プレイヤー → ゲート（2まいで1くみ。取ったら もう1まいは✕）
    for (const gt of this.gates) {
      if (gt.used) continue;
      if (p.y > gt.y && p.y < gt.y + gt.h && Math.abs(p.x - gt.x) < gt.w / 2) {
        gt.used = true;
        if (gt.pairId) {
          const sib = this.gates.find((g) => g.pairId === gt.pairId && g !== gt && !g.used);
          if (sib) { sib.used = true; sib.lockT = 0.45; }
        }
        this.applyGate(gt);
      }
    }

    // プレイヤー → スターコイン（取りやすく大きめ判定）
    for (const c of this.coins) {
      if (c.dead) continue;
      if (hitCircle(p, c, CONFIG.player.radius + 16, 14)) {
        c.dead = true;
        this.bumpCombo();
        this.gainScore(CONFIG.score.coin, c.x, c.y);
        this.sound.coin();
        this.burst(c.x, c.y, "#ffe082", 6, 160, 3);
      }
    }

    // プレイヤー → ブロック・ロボ・とんでくるたま
    if (p.invincible <= 0) {
      for (const bl of this.blocks) {
        if (bl.dead) continue;
        if (hitCircle(p, bl, CONFIG.player.hitRadius, 38)) {
          if (!bl.spiky) {
            bl.dead = true;
            this.burst(bl.x, bl.y, "#ffb74d", 10, 200, 4);
          }
          this.damagePlayer();
          break;
        }
      }
    }
    if (p.invincible <= 0) {
      for (const en of this.enemies) {
        if (en.dead || en.stunned) continue;
        if (hitCircle(p, en, CONFIG.player.hitRadius, en.r)) {
          en.stunned = true;
          en.stunT = 0.6;
          this.damagePlayer();
          break;
        }
      }
    }
    if (p.invincible <= 0) {
      for (const bb of this.bossBullets) {
        if (bb.dead) continue;
        if (hitCircle(p, bb, CONFIG.player.hitRadius, bb.r)) {
          bb.dead = true;
          this.damagePlayer();
          break;
        }
      }
    }
  }

  applyGate(gate) {
    const def = GATE_TYPES[gate.type];
    const p = this.player;
    let msg = def.msg;
    switch (gate.type) {
      case "add1":  p.bulletCount = Math.min(CONFIG.player.maxBullets, p.bulletCount + 1); break;
      case "add2":  p.bulletCount = Math.min(CONFIG.player.maxBullets, p.bulletCount + 2); break;
      case "add3":  p.bulletCount = Math.min(CONFIG.player.maxBullets, p.bulletCount + 3); break;
      case "mul2":  p.bulletCount = Math.min(CONFIG.player.maxBullets, p.bulletCount * 2); break;
      case "speed": p.fireInterval = Math.max(CONFIG.player.minFireInterval, Math.round(p.fireInterval * 0.82)); break;
      case "power": p.damage = Math.min(CONFIG.player.maxDamage, p.damage + 1); break;
      case "heart": if (!this.addHeart(true)) msg = "ハートは もう いっぱい！"; break;
      case "minus1": p.bulletCount = Math.max(1, p.bulletCount - 1); break;
      case "half":   p.bulletCount = Math.max(1, Math.floor(p.bulletCount / 2)); break;
      case "slow":   p.fireInterval = Math.min(CONFIG.player.maxFireInterval, Math.round(p.fireInterval * 1.25)); break;
    }
    this.floatText(msg, { color: def.good ? "#2bb673" : "#7a86a0", y: 520 });
    if (def.good) { this.sound.gate(); this.bumpCombo(); }
    else this.sound.bad();
    this.burst(gate.x, gate.y + gate.h / 2, def.color, 12, 220, 5);
  }

  bumpCombo() {
    this.combo++;
    this.comboTimer = 2.5;
    if (this.combo === 4) this.floatText("いいね！", { color: "#42a5f5" });
    if (this.combo === 7) this.floatText("すごい！", { color: "#ff7eb0" });
    if (this.combo === 10) this.floatText("てんさい！", { color: "#ffa726", size: 48 });
  }

  damagePlayer() {
    if (this.clearTimer > 0) return;
    const p = this.player;
    if (p.barrier) {
      p.barrier = false;
      p.invincible = 1200;
      this.floatText("バリアが まもった！", { color: "#42a5f5" });
      this.sound.barrier();
      this.burst(p.x, p.y, "#6fd2ff", 14, 240, 5);
      return;
    }
    p.hearts--;
    this.tookDamage = true;
    this.combo = 0;
    p.invincible = CONFIG.invincibleMs;
    this.shake = 0.35;
    this.sound.damage();
    this.floatSmall("いたっ！", p.x, p.y - 70, "#e57373");
    if (p.hearts <= 0) {
      if (p.revive) {
        // ふっかつカード！
        p.revive = false;
        p.hearts = 1;
        p.invincible = 2500;
        this.floatText("ふっかつ！", { color: "#26c6da", size: 46 });
        this.sound.barrier();
        this.burst(p.x, p.y, "#80deea", 20, 280, 6);
      } else {
        this.doGameOver();
      }
    } else if (p.hearts === 1 && !this.cheeredLow) {
      this.cheeredLow = true;
      this.floatText("がんばれ！", { color: "#ff6b81" });
    }
  }

  defeatBoss() {
    if (!this.boss) return;
    const bx = this.boss.x, by = this.boss.y;
    this.gainScore(CONFIG.score.boss, bx, by, "#ff9800");
    if (!this.tookDamage) {
      const v = this.gainScore(CONFIG.score.noDamage);
      this.floatText(`いちども あたらなかった！ +${v}`, { color: "#ffa726", size: 34 });
    }
    this.floatText("やったー！", { color: "#ff7eb0", size: 46 });
    // ほしが とびちる えんしゅつ
    this.burst(bx, by, "#ffd54f", 24, 320, 7);
    this.burst(bx, by, "#ff8a80", 18, 260, 6);
    this.burst(bx, by, "#81d4fa", 18, 260, 6);
    this.sound.clear();
    this.boss = null;
    this.bossBullets.length = 0;
    $("#boss-bar-wrap").classList.add("hidden");
    this.clearTimer = 1.3;
  }

  /* ---------- クリアと ゲームオーバー ---------- */
  doStageClear() {
    const d = this.storage.data;
    let stars = 1;
    if (this.player.hearts >= 2) stars++;
    if (this.score >= this.level.targetScore) stars++;

    const prev = d.stars[this.stageId] || 0;
    if (stars > prev) d.stars[this.stageId] = stars;
    if (this.stageId < LEVELS.length) d.bestStage = Math.max(d.bestStage, this.stageId + 1);
    d.highScore = Math.max(d.highScore, this.score);
    d.failsByStage[this.stageId] = 0; // クリアしたら おうえんパワーはリセット
    this.storage.save();

    $("#clear-score").textContent = `スコア：${this.score}`;
    $("#clear-msg").textContent =
      stars === 3 ? "パーフェクト！すごい！" : stars === 2 ? "がんばったね！" : "クリア！やったね！";
    const starWrap = $("#clear-stars");
    starWrap.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const s = document.createElement("span");
      s.className = "star";
      s.textContent = "★";
      if (i < stars) {
        s.classList.add("pop");
        s.style.animationDelay = (0.3 + i * 0.35) + "s";
      } else {
        s.classList.add("dim");
      }
      starWrap.appendChild(s);
    }
    const isLast = this.stageId >= LEVELS.length;
    $("#btn-next").classList.toggle("hidden", isLast);
    $("#clear-all").classList.toggle("hidden", !isLast);
    this.setState("stageClear");
  }

  doGameOver() {
    const d = this.storage.data;
    d.failsByStage[this.stageId] = (d.failsByStage[this.stageId] || 0) + 1;
    d.highScore = Math.max(d.highScore, this.score);
    this.storage.save();
    const fails = d.failsByStage[this.stageId];
    const nextLv = clamp(fails - 1, 0, ASSIST.length - 1);
    $("#go-score").textContent = `スコア：${this.score}`;
    $("#go-msg").textContent =
      nextLv >= 2 ? `つぎは おうえんパワー Lv${nextLv}！ もっと やさしくなるよ`
      : nextLv === 1 ? "つぎは おうえんパワーが つくよ！"
      : "おしい！つぎは きっと できる！";
    // 3回まけたら かんたんモードも おすすめする
    $("#btn-go-easy").classList.toggle("hidden", !(fails >= 3 && !d.easy));
    this.sound.gameover();
    this.setState("gameOver");
  }

  pauseGame() {
    // クリアえんしゅつ中はポーズしない（クリアの保存が消えないように）
    if (this.state === "playing" && this.clearTimer <= 0) this.setState("paused");
  }

  resumeGame() {
    if (this.state === "paused") {
      this.setState("playing");
      this.last = performance.now();
    }
  }

  /* ---------- エフェクト ---------- */
  burst(x, y, color, n, speed, size) {
    for (let i = 0; i < n; i++) this.particles.push(new Particle(x, y, color, speed, size));
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  floatText(text, opts = {}) {
    this.texts.push(Object.assign(
      { text, x: 360, y: 440, vy: -35, life: 1.3, max: 1.3, size: 40, color: "#ff7eb0", delay: 0 },
      opts
    ));
  }

  floatSmall(text, x, y, color = "#5a5a72") {
    this.texts.push({ text, x, y, vy: -60, life: 0.7, max: 0.7, size: 24, color, delay: 0 });
  }

  /* ---------- HUDの更新 ---------- */
  updateHUD(force) {
    const p = this.player;
    const hearts = p.hearts > 0 ? "❤️".repeat(p.hearts) : "💔";
    if (force || hearts !== this._h) { this._h = hearts; $("#hud-hearts").textContent = hearts; }
    const sc = `⭐ ${this.score}`;
    if (force || sc !== this._s) { this._s = sc; $("#hud-score").textContent = sc; }
    const bl = `たま×${p.bulletCount}・つよさ${p.damage}`;
    if (force || bl !== this._b) { this._b = bl; $("#hud-bullets").textContent = bl; }
    const cb = this.combo >= 2 ? `コンボ ×${this.combo}` : "";
    if (force || cb !== this._c) {
      this._c = cb;
      const el = $("#hud-combo");
      el.textContent = cb;
      el.classList.toggle("hidden", !cb);
    }
    if (this.boss) {
      const w = clamp(this.boss.hp / this.boss.maxHp * 100, 0, 100).toFixed(1) + "%";
      if (w !== this._bw) { this._bw = w; $("#boss-bar-fill").style.width = w; }
    }
  }

  /* ---------- 絵をかく ---------- */
  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0 && this.state === "playing") {
      ctx.translate(rand(-6, 6) * this.shake, rand(-6, 6) * this.shake);
    }
    drawBackground(ctx, this);

    if (["playing", "paused", "stageClear", "gameOver"].includes(this.state)) {
      for (const c of this.coins) drawCoin(ctx, c);
      for (const gt of this.gates) drawGate(ctx, gt, this.time);
      for (const bl of this.blocks) drawBlock(ctx, bl);
      for (const en of this.enemies) drawEnemy(ctx, en, this.time);
      if (this.boss) drawBoss(ctx, this.boss, this);
      for (const bb of this.bossBullets) drawBossBullet(ctx, bb);
      drawPlayer(ctx, this);
      for (const b of this.bullets) drawBullet(ctx, b);
    }

    for (const p of this.particles) p.draw(ctx);
    drawUI(ctx, this);
    ctx.restore();
  }
}

/* ゲームスタート！ */
const game = new Game();
