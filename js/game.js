// ═══════════════════════════════════════════════
// BUBBLE SHOOTER — Eros Play by immerso.ai
// ═══════════════════════════════════════════════

const GW = 720, GH = 1280;

// ── COLORS (Eros Play dark palette) ──
const C = {
  bg:       0x0a0b14,
  surface:  0x111522,
  board:    0x0d0f1c,
  cell:     0x161928,
  border:   0x1e2235,
  borderLt: 0x2d3348,
  primary:  0x5865f2,
  primaryD: 0x3d48c4,
  accent:   0xe91e8c,
  accentD:  0xa01060,
  gold:     0xf5c518,
  success:  0x23d18b,
  danger:   0xed4245,
  text:     0xe8eaf0,
  subtext:  0x64748b,
};

// 6 bubble colors - vivid saturated (Red, Blue, Green, Yellow, Purple, Hot Pink)
const BUBBLE_COLORS = [
  { id: 0, hex: 0xe53935, name: 'red' },
  { id: 1, hex: 0x1e88e5, name: 'blue' },
  { id: 2, hex: 0x43a047, name: 'green' },
  { id: 3, hex: 0xfdd835, name: 'yellow' },
  { id: 4, hex: 0x8e24aa, name: 'purple' },
  { id: 5, hex: 0xd81b60, name: 'hot pink' },
];

// ── GRID CONSTANTS ──
const BUBBLE_R = 22;
const BUBBLE_D = BUBBLE_R * 2;
const BUBBLE_DISP = BUBBLE_D + 12;
const COLS = 15;
const GRID_LEFT = (GW - COLS * BUBBLE_D) / 2;
const ROW_H = BUBBLE_R * Math.sqrt(3); // hex vertical step ~38.1
const GRID_TOP = 110; // below HUD
const DEADLINE_Y = 950; // bubbles past here = lose
const SHOOTER_Y = 1100;
const SHOOTER_X = GW / 2;

// ── GAME PARAMS ──
const PUSH_INTERVAL = 20000; // ms timer push
const MISS_PUSH_COUNT = 4;  // shots without pop → push
const MIN_MATCH = 3;
const SHOOT_SPEED = 1200; // px/s
const MAX_ROWS_INIT = 6; // starting rows for level 1
const COLORS_START = 3; // colors available at level 1
const TARGET_SCORE_BASE = 400; // base score to complete level 1
const TARGET_SCORE_PER_LEVEL = 200; // extra score needed per level

// ── AUDIO ──
const Sfx = {
  ctx: null, muted: false,
  init(){ try{ this.ctx = new(window.AudioContext||window.webkitAudioContext)(); }catch(e){} },
  _p(freq, dur, type='sine', vol=0.22){
    if(this.muted || !this.ctx) return;
    try{
      if(this.ctx.state === 'suspended') this.ctx.resume();
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.connect(g); g.connect(this.ctx.destination);
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.start(); o.stop(this.ctx.currentTime + dur);
    }catch(e){}
  },
  tap()    { this._p(600, 0.05, 'sine', 0.18); },
  shoot()  { this._p(440, 0.06, 'triangle', 0.15); },
  pop()    { this._p(700, 0.08, 'sine', 0.18); },
  popChain(i){ this._p(500 + i*80, 0.1, 'sine', 0.16); },
  fall()   { [300,250,200].forEach((f,i)=> setTimeout(()=>this._p(f,0.08,'triangle',0.12), i*40)); },
  invalid(){ this._p(160, 0.1, 'sawtooth', 0.12); },
  push()   { this._p(200, 0.15, 'sawtooth', 0.1); },
  thunder(){ [120,80,150,200].forEach((f,i)=> setTimeout(()=>this._p(f,0.08,'sawtooth',0.14), i*60)); },
  laser()  { this._p(800, 0.15, 'sine', 0.12); },
  victory(){ [523,659,784,1047,1319].forEach((f,i)=> setTimeout(()=>this._p(f,0.3,'triangle',0.18), i*110)); },
  star()   { [784,988,1175].forEach((f,i)=> setTimeout(()=>this._p(f,0.18,'sine',0.16), i*140)); },
  lose()   { [300,250,200,150].forEach((f,i)=> setTimeout(()=>this._p(f,0.2,'sawtooth',0.14), i*120)); },
};

// ── SAVE ──
const Save = {
  KEY: 'erosplay_bubbleshooter_v1',
  data: null,
  load(){
    try { this.data = JSON.parse(localStorage.getItem(this.KEY)) || this.fresh(); }
    catch(e) { this.data = this.fresh(); }
  },
  fresh(){ return { level:1, highScore:0, totalPops:0, sound:true }; },
  write(){ try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch(e){} },
};

// ═══════════════════════════════════════════════
// BOOT SCENE
// ═══════════════════════════════════════════════
class BootScene extends Phaser.Scene {
  constructor(){ super('Boot'); }

  preload(){
    this.load.on('loaderror', (file) => {
      console.warn('Asset failed to load:', file.key);
    });
    const img = (name) => 'assets/images/' + name;
    this.load.image('bg_menu', img('screen1.png'));
    this.load.image('title_bubble', img('BUBBLE.png'));
    this.load.image('title_shooter', img('SHOOTER.png'));
    this.load.image('bg_game', img('screen2.png'));
    this.load.image('bg_gameover', img('screen3.png'));
    this.load.image('btn_play', img('Play.png'));
    this.load.image('btn_mute', img('Mute.png'));
    this.load.image('btn_volume', img('Volume.png'));
    this.load.image('btn_home', img('Home.png'));
    this.load.image('btn_restart', img('Restart.png'));
    this.load.image('btn_next', img('Next.png'));
    this.load.image('star', img('Level_star.png'));
    this.load.image('title_gameover', img('Game_Over.png'));
    this.load.image('title_level_completed', img('Level_Completed.png'));
    this.load.image('ribbon_green', img('ribbon_green.png'));
    this.load.image('bg_underwater', img('bg_underwater.png'));
    this.load.image('panel_rounded', img('panel_rounded.png'));
  }

  create(){
    Save.load();
    Sfx.init();
    Sfx.muted = !Save.data.sound;
    this._genTextures();
    this.scene.start('Menu');
  }
  _genTextures(){
    // Bubbles - vivid glossy sphere with glow halo
    BUBBLE_COLORS.forEach(bc => {
      const canvas = document.createElement('canvas');
      const pad = 6;
      const s = BUBBLE_R * 2 + pad * 2;
      canvas.width = s; canvas.height = s;
      const ctx = canvas.getContext('2d');
      const cx = s/2, cy = s/2;
      const hex = '#' + bc.hex.toString(16).padStart(6,'0');
      // Outer glow halo
      const glow = ctx.createRadialGradient(cx, cy, BUBBLE_R * 0.7, cx, cy, BUBBLE_R + pad);
      glow.addColorStop(0, 'rgba(0,0,0,0)');
      glow.addColorStop(0.6, this._hexAlpha(hex, 0.15));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, s, s);
      // Main sphere body
      const grad = ctx.createRadialGradient(
        cx - BUBBLE_R*0.3, cy - BUBBLE_R*0.35, BUBBLE_R*0.02,
        cx + BUBBLE_R*0.1, cy + BUBBLE_R*0.15, BUBBLE_R
      );
      grad.addColorStop(0, this._lighten(hex, 50));
      grad.addColorStop(0.3, this._lighten(hex, 15));
      grad.addColorStop(0.6, hex);
      grad.addColorStop(0.85, this._darken(hex, 20));
      grad.addColorStop(1, this._darken(hex, 40));
      ctx.beginPath();
      ctx.arc(cx, cy, BUBBLE_R, 0, Math.PI*2);
      ctx.fillStyle = grad;
      ctx.fill();
      // Sharp white crescent highlight (upper-left)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, BUBBLE_R, 0, Math.PI*2);
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(cx - BUBBLE_R*0.18, cy - BUBBLE_R*0.22, BUBBLE_R*0.42, BUBBLE_R*0.3, -0.35, 0, Math.PI*2);
      const hlG = ctx.createRadialGradient(
        cx - BUBBLE_R*0.22, cy - BUBBLE_R*0.3, 0,
        cx - BUBBLE_R*0.18, cy - BUBBLE_R*0.22, BUBBLE_R*0.45
      );
      hlG.addColorStop(0, 'rgba(255,255,255,0.95)');
      hlG.addColorStop(0.35, 'rgba(255,255,255,0.5)');
      hlG.addColorStop(0.65, 'rgba(255,255,255,0.12)');
      hlG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hlG;
      ctx.fill();
      ctx.restore();
      this.textures.addCanvas('bubble_' + bc.id, canvas);
    });

    // Ghost bubble (white outline)
    {
      const canvas = document.createElement('canvas');
      const s = BUBBLE_R * 2 + 4;
      canvas.width = s; canvas.height = s;
      const ctx = canvas.getContext('2d');
      ctx.beginPath();
      ctx.arc(s/2, s/2, BUBBLE_R - 1, 0, Math.PI*2);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();
      this.textures.addCanvas('bubble_ghost', canvas);
    }

    // Star textures
    this._makeStar('starOn', 56, '#f5c518', '#b8930f');
    this._makeStar('starOff', 56, '#1e2050', '#151838');
    this._makeStar('starBubble', 28, '#facc15', '#eab308');
  }

  _makeStar(key, size, fillCol, shadowCol){
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    const cx = size/2, cy = size/2;
    const outerR = size/2 - 2, innerR = outerR * 0.42;
    const pts = 5, step = Math.PI / pts;
    ctx.fillStyle = shadowCol;
    ctx.beginPath();
    for(let i=0;i<pts*2;i++){
      const R = i%2===0 ? outerR : innerR;
      const a = i * step - Math.PI/2;
      i===0 ? ctx.moveTo(cx+R*Math.cos(a), cy+1+R*Math.sin(a))
             : ctx.lineTo(cx+R*Math.cos(a), cy+1+R*Math.sin(a));
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    for(let i=0;i<pts*2;i++){
      const R = i%2===0 ? outerR : innerR;
      const a = i * step - Math.PI/2;
      i===0 ? ctx.moveTo(cx+R*Math.cos(a), cy+R*Math.sin(a))
             : ctx.lineTo(cx+R*Math.cos(a), cy+R*Math.sin(a));
    }
    ctx.closePath(); ctx.fill();
    this.textures.addCanvas(key, canvas);
  }

  _lighten(hex, pct){
    let r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    r = Math.min(255, r + Math.round((255-r)*pct/100));
    g = Math.min(255, g + Math.round((255-g)*pct/100));
    b = Math.min(255, b + Math.round((255-b)*pct/100));
    return `rgb(${r},${g},${b})`;
  }
  _darken(hex, pct){
    let r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    r = Math.max(0, Math.round(r*(1-pct/100)));
    g = Math.max(0, Math.round(g*(1-pct/100)));
    b = Math.max(0, Math.round(b*(1-pct/100)));
    return `rgb(${r},${g},${b})`;
  }
  _hexAlpha(hex, a){
    let r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return `rgba(${r},${g},${b},${a})`;
  }
}

// ═══════════════════════════════════════════════
// MENU SCENE
// ═══════════════════════════════════════════════
class MenuScene extends Phaser.Scene {
  constructor(){ super('Menu'); }
  create(){
    this.cameras.main.fadeIn(320);

    // Background - underwater theme image (dark teal with bubbles)
    this.add.image(GW/2, GH/2, 'bg_underwater')
      .setDisplaySize(GW, GH).setOrigin(0.5).setDepth(-1);
    this._addMenuAmbientAnimation();

    // Central panel - rounded cyan/blue gradient asset
    this.add.image(GW/2, GH/2, 'panel_rounded')
      .setOrigin(0.5).setDisplaySize(620, 540);

    // Title - BUBBLE + SHOOTER (yellow, soft dark grey drop shadow)
    const bubbleImg = this.add.image(GW/2, 295, 'title_bubble')
      .setOrigin(0.5).setDisplaySize(360, 68).setAlpha(0);
    const shooterImg = this.add.image(GW/2, 375, 'title_shooter')
      .setOrigin(0.5).setDisplaySize(380, 74).setAlpha(0);
    this.tweens.add({ targets: bubbleImg, alpha: 1, y: { from: 270, to: 295 }, duration: 500, ease: 'Back.easeOut' });
    this.tweens.add({ targets: shooterImg, alpha: 1, y: { from: 350, to: 375 }, duration: 500, delay: 80, ease: 'Back.easeOut' });

    // Stats - dark blue, bold, centered
    const lvlTxt = this.add.text(GW/2, 480, `HIGHEST WAVE : ${String(Save.data.level).padStart(2,'0')}`, {
      fontSize: 24, fontFamily: 'Arial',
      fontStyle: 'bold', color: '#0d1b2a',
    }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: lvlTxt, alpha: 1, duration: 400, delay: 350 });

    const hs = this.add.text(GW/2, 525, `BEST SCORE : ${Save.data.highScore}`, {
      fontSize: 24, fontFamily: 'Arial',
      fontStyle: 'bold', color: '#0d1b2a',
    }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: hs, alpha: 1, duration: 400, delay: 450 });

    // Play button - bottom center, overlapping panel edge
    this._makePlayButton(GW/2, 695, () => {
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('Game', { level: Save.data.level });
      });
    }, 600);

    // Sound toggle - using Volume/Mute icons
    this._makeSoundBtn(660, 60);
  }

  _addMenuAmbientAnimation(){
    // Slow floating bubbles behind menu panel
    this.menuAmbient = this.add.group();
    for(let i = 0; i < 16; i++){
      const colorId = Phaser.Math.Between(0, BUBBLE_COLORS.length - 1);
      const b = this.add.image(
        Phaser.Math.Between(40, GW - 40),
        Phaser.Math.Between(120, GH + 120),
        'bubble_' + colorId
      )
        .setDisplaySize(Phaser.Math.Between(24, 50), Phaser.Math.Between(24, 50))
        .setAlpha(Phaser.Math.FloatBetween(0.08, 0.2))
        .setDepth(-0.5);
      this.menuAmbient.add(b);
      this.tweens.add({
        targets: b,
        y: -120,
        x: b.x + Phaser.Math.Between(-35, 35),
        duration: Phaser.Math.Between(7000, 13000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 3000),
        ease: 'Sine.easeInOut',
        onRepeat: () => {
          b.y = GH + Phaser.Math.Between(20, 160);
          b.x = Phaser.Math.Between(40, GW - 40);
        },
      });
    }
  }

  _makePlayButton(x, y, cb, delay=0){
    const btn = this.add.image(x, y, 'btn_play')
      .setDisplaySize(120, 120).setInteractive({ useHandCursor: true })
      .setAlpha(0).setScale(0.9);
    btn.on('pointerover', () => this.tweens.add({ targets: btn, scale: 1.08, duration: 100 }));
    btn.on('pointerout', () => this.tweens.add({ targets: btn, scale: 1, duration: 100 }));
    btn.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.95, duration: 50 }));
    btn.on('pointerup', () => {
      this.tweens.add({ targets: btn, scale: 1, duration: 100 });
      Sfx.tap();
      cb();
    });
    this.tweens.add({ targets: btn, alpha: 1, scale: 1, duration: 500, ease: 'Back.easeOut', delay });
    return btn;
  }

  _makeButton(x, y, w, h, color, label, cb, delay=0){
    const cont = this.add.container(x, y).setAlpha(0).setScale(0.9);
    const gfx = this.add.graphics();
    // Shadow
    gfx.fillStyle(0x000000, 0.28);
    gfx.fillRect(-w/2+3, -h/2+3, w, h);
    // Body
    gfx.fillStyle(color, 1);
    gfx.fillRect(-w/2, -h/2, w, h);
    // Sheen
    gfx.fillStyle(0xffffff, 0.10);
    gfx.fillRect(-w/2+2, -h/2+2, w-4, h*0.45);
    const txt = this.add.text(0, 0, label, {
      fontSize: '30px', fontFamily: '"Segoe UI", Arial, sans-serif',
      fontStyle: 'bold', color: '#ffffff',
      stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5);
    cont.add([gfx, txt]);
    gfx.setInteractive(new Phaser.Geom.Rectangle(-w/2, -h/2, w, h), Phaser.Geom.Rectangle.Contains);
    gfx.on('pointerover', ()=> this.tweens.add({ targets: cont, scale: 1.05, duration: 100 }));
    gfx.on('pointerout', ()=> this.tweens.add({ targets: cont, scale: 1.0, duration: 100 }));
    gfx.on('pointerdown', ()=> this.tweens.add({ targets: cont, scale: 0.92, duration: 50 }));
    gfx.on('pointerup', ()=> { this.tweens.add({ targets: cont, scale: 1.0, duration: 100 }); cb(); });
    this.tweens.add({ targets: cont, alpha: 1, scale: 1, duration: 500, ease: 'Back.easeOut', delay });
    return cont;
  }

  _makeSoundBtn(x, y){
    const key = Sfx.muted ? 'btn_mute' : 'btn_volume';
    const btn = this.add.image(x, y, key)
      .setDisplaySize(56, 56).setOrigin(0.5).setInteractive({ useHandCursor: true });
    btn.on('pointerup', () => {
      Sfx.muted = !Sfx.muted;
      Save.data.sound = !Sfx.muted;
      Save.write();
      btn.setTexture(Sfx.muted ? 'btn_mute' : 'btn_volume');
      Sfx.tap();
    });
  }
}

// ═══════════════════════════════════════════════
// GAME SCENE — Core Bubble Shooter
// ═══════════════════════════════════════════════
class GameScene extends Phaser.Scene {
  constructor(){ super('Game'); }

  init(data){
    this.level = data.level || 1;
    this.score = 0;
    this.shotsFired = 0;
    this.missStreak = 0;
    this.pushCount = 0;
    this.totalPopped = 0;
    this.grid = [];
    this.bubbleSprites = [];
    this.starSprites = [];
    this.shooting = false;
    this.gameOver = false;
    this.activeBubble = null;
    this.pushTimer = null;
    this.thunderCharges = 1;
    this.laserCharges = 1;
    this.powerActive = false;
    this.lastPowerChargeAt = 0;
  }

  create(){
    this.cameras.main.fadeIn(320);

    // Game background (screen2 - underwater gameplay)
    const bg = this.add.image(GW/2, GH/2, 'bg_game')
      .setDisplaySize(GW, GH).setOrigin(0.5).setDepth(-1);
    this._addGameAmbientAnimation();

    // Determine level params
    this.numColors = Math.min(6, COLORS_START + Math.floor((this.level - 1) / 5));
    this.startRows = Math.min(12, MAX_ROWS_INIT + Math.floor((this.level - 1) / 3));
    this.rowOffset = 0; // tracks how many push-downs have happened (for hex offset)
    this.targetScore = TARGET_SCORE_BASE + (this.level - 1) * TARGET_SCORE_PER_LEVEL;

    // Generate grid
    this._generateGrid();

    // Board area - subtle overlay to improve bubble visibility on underwater bg
    this.boardGfx = this.add.graphics().setDepth(0);
    this.boardGfx.fillStyle(0x004d61, 0.12);
    this.boardGfx.fillRect(20, GRID_TOP - 10, GW - 40, DEADLINE_Y - GRID_TOP + 20);

    // Deadline line
    this.add.graphics().setDepth(1)
      .lineStyle(2, C.danger, 0.4)
      .lineBetween(40, DEADLINE_Y, GW - 40, DEADLINE_Y);

    // Render grid
    this.bubbleGroup = this.add.group();
    this._renderGrid();

    // Shooter platform (curved purple footer)
    const platGfx = this.add.graphics().setDepth(11);
    platGfx.fillStyle(0xce93d8, 0.45);
    platGfx.fillRect(0, SHOOTER_Y - 55, GW, GH - SHOOTER_Y + 55);
    platGfx.fillStyle(0xba68c8, 0.35);
    platGfx.fillEllipse(GW / 2, SHOOTER_Y - 55, GW + 80, 100);
    // Soft white glow behind shooter position
    platGfx.fillStyle(0xffffff, 0.12);
    platGfx.fillEllipse(SHOOTER_X, SHOOTER_Y - 10, 280, 150);

    // Shooter
    this.currentColor = this._pickColor();
    this.nextColor = this._pickColor();
    this._drawShooter();

    // Aim line
    this.aimGfx = this.add.graphics().setDepth(10);
    this.ghostBubble = this.add.image(-100, -100, 'bubble_ghost')
      .setDisplaySize(BUBBLE_D, BUBBLE_D).setDepth(9).setAlpha(0);
    // Trail effect for flying bubble
    this.trailGfx = this.add.graphics().setDepth(14);
    this.trailPositions = [];

    // Power buttons (left of shooter)
    this._drawPowerButtons();

    // Input
    this.input.on('pointermove', this._onAim, this);
    this.input.on('pointerup', this._onShoot, this);

    // Push timer
    this.pushTimer = this.time.addEvent({
      delay: PUSH_INTERVAL,
      callback: this._pushDown.bind(this),
      loop: true,
    });

    // Launch UI scene
    this.scene.launch('UI', { level: this.level, scene: this, targetScore: this.targetScore });
    this.time.delayedCall(50, () => this.events.emit('scoreChanged', 0));

    erosPlay.gameplayStart();
  }

  _addGameAmbientAnimation(){
    // Underwater light orbs behind board for motion without changing bg art
    this.gameAmbient = this.add.group();
    for(let i = 0; i < 12; i++){
      const orb = this.add.circle(
        Phaser.Math.Between(30, GW - 30),
        Phaser.Math.Between(180, GH - 80),
        Phaser.Math.Between(16, 44),
        0xffffff,
        Phaser.Math.FloatBetween(0.03, 0.08)
      ).setDepth(-0.3);
      this.gameAmbient.add(orb);
      this.tweens.add({
        targets: orb,
        y: orb.y - Phaser.Math.Between(60, 140),
        x: orb.x + Phaser.Math.Between(-25, 25),
        alpha: { from: orb.alpha, to: orb.alpha + 0.03 },
        duration: Phaser.Math.Between(3000, 6000),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Tiny sparkle drift across lower area
    this.sparkleGfx = this.add.graphics().setDepth(2);
    this.sparklePoints = [];
    for(let i = 0; i < 26; i++){
      this.sparklePoints.push({
        x: Phaser.Math.Between(40, GW - 40),
        y: Phaser.Math.Between(760, GH - 40),
        r: Phaser.Math.FloatBetween(1, 2.3),
        v: Phaser.Math.FloatBetween(8, 18),
        a: Phaser.Math.FloatBetween(0.15, 0.35),
      });
    }
    this.time.addEvent({
      delay: 33,
      loop: true,
      callback: () => {
        if(!this.scene.isActive() || !this.sparkleGfx) return;
        this.sparkleGfx.clear();
        for(const p of this.sparklePoints){
          p.y -= p.v * 0.033;
          p.x += Math.sin((this.time.now * 0.002) + p.y * 0.01) * 0.22;
          if(p.y < 730){
            p.y = GH + Phaser.Math.Between(5, 50);
            p.x = Phaser.Math.Between(40, GW - 40);
          }
          this.sparkleGfx.fillStyle(0xffffff, p.a);
          this.sparkleGfx.fillCircle(p.x, p.y, p.r);
        }
      },
    });
  }

  update(time, delta){
    if(this.gameOver) return;
    if(this.activeBubble){
      const b = this.activeBubble;
      // Trail: store position before move
      this.trailPositions.push({ x: b.x, y: b.y });
      if(this.trailPositions.length > 18) this.trailPositions.shift();

      b.x += b.vx * (delta/1000);
      b.y += b.vy * (delta/1000);

      // Pink sparkle trail with white glow around projectile
      this.trailGfx.clear();
      const bc = BUBBLE_COLORS[b.colorId] || BUBBLE_COLORS[0];
      for(let i = 0; i < this.trailPositions.length; i++){
        const p = this.trailPositions[i];
        const t = i / Math.max(1, this.trailPositions.length);
        const alpha = 0.15 + 0.55 * t;
        const r = 3 + 5 * t;
        this.trailGfx.fillStyle(0xffb0d0, alpha * 0.7);
        this.trailGfx.fillCircle(p.x, p.y, r);
        this.trailGfx.fillStyle(0xffffff, alpha * 0.5);
        this.trailGfx.fillCircle(p.x, p.y, r * 0.45);
      }
      // Sparkle dots scattered along trail
      for(let i = 1; i < this.trailPositions.length; i += 3){
        const p = this.trailPositions[i];
        const a = 0.6 * (i / this.trailPositions.length);
        this.trailGfx.fillStyle(0xffffff, a);
        this.trailGfx.fillCircle(p.x + 4, p.y - 3, 1.5);
        this.trailGfx.fillCircle(p.x - 3, p.y + 2, 1);
      }
      // White glow ring around flying bubble
      this.trailGfx.lineStyle(3, 0xffffff, 0.4);
      this.trailGfx.strokeCircle(b.x, b.y, BUBBLE_R + 6);
      this.trailGfx.fillStyle(0xffffff, 0.15);
      this.trailGfx.fillCircle(b.x, b.y, BUBBLE_R + 10);

      // Wall bounce
      if(b.x - BUBBLE_R < GRID_LEFT){
        b.x = GRID_LEFT + BUBBLE_R;
        b.vx = -b.vx;
      }
      if(b.x + BUBBLE_R > GRID_LEFT + COLS * BUBBLE_D){
        b.x = GRID_LEFT + COLS * BUBBLE_D - BUBBLE_R;
        b.vx = -b.vx;
      }
      // Ceiling hit
      if(b.y - BUBBLE_R <= GRID_TOP){
        b.y = GRID_TOP + BUBBLE_R;
        this._snapBubble(b);
        return;
      }
      // Collision with grid bubbles
      if(this._checkCollision(b)){
        this._snapBubble(b);
      }
    } else {
      this.trailPositions = [];
      this.trailGfx.clear();
    }
  }

  // ── GRID GENERATION ──
  _generateGrid(){
    this.grid = [];
    this.bubbleSprites = [];
    this.starCells = new Set();
    for(let r = 0; r < this.startRows; r++){
      const row = [];
      const sprRow = [];
      const cols = this._colsForRow(r);
      for(let c = 0; c < cols; c++){
        if(r < this.startRows / 2 && Math.random() < 0.15){
          row.push(-1);
        } else {
          row.push(Math.floor(Math.random() * this.numColors));
          if(Math.random() < 0.12) this.starCells.add(`${r},${c}`);
        }
        sprRow.push(null);
      }
      this.grid.push(row);
      this.bubbleSprites.push(sprRow);
    }
  }

  _draw4PointSparkle(x, y, size){
    const g = this.trailGfx;
    g.fillCircle(x, y, size * 0.5);
    g.fillCircle(x - size, y, size * 0.4);
    g.fillCircle(x + size, y, size * 0.4);
    g.fillCircle(x, y - size, size * 0.4);
    g.fillCircle(x, y + size, size * 0.4);
  }

  _colsForRow(r){
    return (r + this.rowOffset) % 2 === 0 ? COLS : COLS - 1;
  }

  _gridToXY(r, c){
    const isOffset = (r + this.rowOffset) % 2 === 1;
    const x = GRID_LEFT + c * BUBBLE_D + BUBBLE_R + (isOffset ? BUBBLE_R : 0);
    const y = GRID_TOP + r * ROW_H + BUBBLE_R;
    return { x, y };
  }

  _xyToGrid(x, y){
    // Find closest grid cell
    let bestR = -1, bestC = -1, bestDist = Infinity;
    // Check a range of rows
    const approxR = Math.round((y - GRID_TOP - BUBBLE_R) / ROW_H);
    for(let r = Math.max(0, approxR - 1); r <= approxR + 1; r++){
      const cols = this._colsForRow(r);
      for(let c = 0; c < cols; c++){
        const pos = this._gridToXY(r, c);
        const dist = Math.hypot(pos.x - x, pos.y - y);
        if(dist < bestDist){
          bestDist = dist;
          bestR = r;
          bestC = c;
        }
      }
    }
    return { row: bestR, col: bestC };
  }

  // ── RENDERING ──
  _renderGrid(){
    this.bubbleGroup.clear(true, true);
    this.bubbleSprites = [];
    this.starSprites = [];
    for(let r = 0; r < this.grid.length; r++){
      const sprRow = []; const starRow = [];
      for(let c = 0; c < this.grid[r].length; c++){
        const colorId = this.grid[r][c];
        if(colorId >= 0){
          const pos = this._gridToXY(r, c);
          const spr = this.add.image(pos.x, pos.y, 'bubble_' + colorId)
            .setDisplaySize(BUBBLE_DISP, BUBBLE_DISP).setDepth(5);
          this.bubbleGroup.add(spr);
          let starSpr = null;
          if(this.starCells && this.starCells.has(`${r},${c}`)){
            starSpr = this.add.image(pos.x, pos.y, 'starBubble')
              .setDisplaySize(22, 22).setDepth(5.5);
            this.bubbleGroup.add(starSpr);
          }
          sprRow.push(spr); starRow.push(starSpr);
        } else {
          sprRow.push(null); starRow.push(null);
        }
      }
      this.bubbleSprites.push(sprRow); this.starSprites.push(starRow);
    }
  }

  _refreshSprite(r, c){
    if(this.bubbleSprites[r] && this.bubbleSprites[r][c]){
      this.bubbleSprites[r][c].destroy();
      this.bubbleSprites[r][c] = null;
    }
    if(this.starSprites[r] && this.starSprites[r][c]){
      this.starSprites[r][c].destroy();
      this.starSprites[r][c] = null;
    }
    const colorId = this.grid[r][c];
    if(colorId >= 0){
      const pos = this._gridToXY(r, c);
      const spr = this.add.image(pos.x, pos.y, 'bubble_' + colorId)
        .setDisplaySize(BUBBLE_DISP, BUBBLE_DISP).setDepth(5);
      this.bubbleGroup.add(spr);
      let starSpr = null;
      if(this.starCells && this.starCells.has(`${r},${c}`)){
        starSpr = this.add.image(pos.x, pos.y, 'starBubble')
          .setDisplaySize(22, 22).setDepth(5.5);
        this.bubbleGroup.add(starSpr);
      }
      if(!this.bubbleSprites[r]) this.bubbleSprites[r] = [];
      if(!this.starSprites[r]) this.starSprites[r] = [];
      this.bubbleSprites[r][c] = spr;
      this.starSprites[r][c] = starSpr;
    }
  }

  // ── SHOOTER ──
  _drawShooter(){
    if(this.shooterGfx) this.shooterGfx.destroy();
    this.shooterGfx = null;

    // Metallic ring around the shooter bubble
    if(this.shooterGlowRing) this.shooterGlowRing.destroy();
    this.shooterGlowRing = this.add.graphics().setDepth(12.5);
    const ringR = BUBBLE_R + 18;
    // Outer shadow ring
    this.shooterGlowRing.lineStyle(8, 0x8d6e63, 0.4);
    this.shooterGlowRing.strokeCircle(SHOOTER_X, SHOOTER_Y, ringR + 4);
    // Main metallic ring (bronze/gold gradient effect)
    this.shooterGlowRing.lineStyle(7, 0xd4a056, 0.95);
    this.shooterGlowRing.strokeCircle(SHOOTER_X, SHOOTER_Y, ringR);
    // Inner bright highlight ring
    this.shooterGlowRing.lineStyle(3, 0xf0d58c, 0.8);
    this.shooterGlowRing.strokeCircle(SHOOTER_X, SHOOTER_Y, ringR - 3);
    // Inner dark edge
    this.shooterGlowRing.lineStyle(1.5, 0x6d4c41, 0.6);
    this.shooterGlowRing.strokeCircle(SHOOTER_X, SHOOTER_Y, ringR - 6);
    // White glow halo behind the ring
    this.shooterGlowRing.fillStyle(0xffffff, 0.08);
    this.shooterGlowRing.fillCircle(SHOOTER_X, SHOOTER_Y, ringR + 15);

    // Current bubble on shooter
    if(this.currentBubbleSpr) this.currentBubbleSpr.destroy();
    this.currentBubbleSpr = this.add.image(SHOOTER_X, SHOOTER_Y, 'bubble_' + this.currentColor)
      .setDisplaySize(BUBBLE_DISP, BUBBLE_DISP).setDepth(13);

    // Next bubble preview (below shooter)
    if(this.nextBubbleSpr) this.nextBubbleSpr.destroy();
    const nextPosX = SHOOTER_X;
    const nextPosY = SHOOTER_Y + 65;
    this.nextBubbleSpr = this.add.image(nextPosX, nextPosY, 'bubble_' + this.nextColor)
      .setDisplaySize(BUBBLE_D * 0.6, BUBBLE_D * 0.6).setDepth(13).setAlpha(0.9);
    this._startNextBubbleIdle();

    // Remove old next label if exists
    if(this.nextLabel){ this.nextLabel.destroy(); this.nextLabel = null; }
  }

  _drawPowerButtons(){
    const btnY = SHOOTER_Y;
    const btnR = 40;
    if(this.thunderBtnBg) this.thunderBtnBg.destroy();
    if(this.thunderBtnTxt) this.thunderBtnTxt.destroy();
    if(this.laserBtnBg) this.laserBtnBg.destroy();
    if(this.laserBtnTxt) this.laserBtnTxt.destroy();
    if(this.thunderChargeTxt) this.thunderChargeTxt.destroy();
    if(this.laserChargeTxt) this.laserChargeTxt.destroy();

    // Left power button (Thunder) - large blue circle with starburst
    const leftX = 100;
    this.thunderBtnBg = this.add.graphics().setDepth(15);
    // Outer ring
    this.thunderBtnBg.lineStyle(4, 0x90caf9, 0.5);
    this.thunderBtnBg.strokeCircle(leftX, btnY, btnR + 3);
    // Main circle with gradient-like fill
    this.thunderBtnBg.fillStyle(0x1565c0, 0.95);
    this.thunderBtnBg.fillCircle(leftX, btnY, btnR);
    // Highlight arc
    this.thunderBtnBg.fillStyle(0x42a5f5, 0.4);
    this.thunderBtnBg.fillCircle(leftX - 5, btnY - 8, btnR * 0.65);
    this.thunderBtnTxt = this.add.text(leftX, btnY - 4, '✦', {
      fontSize: '32px', fontFamily: 'Arial', color: '#e3f2fd',
    }).setOrigin(0.5).setDepth(16);
    this.thunderChargeTxt = this.add.text(leftX, btnY + 22, String(this.thunderCharges), {
      fontSize: '14px', fontFamily: 'Arial', fontStyle: 'bold', color: '#bbdefb',
    }).setOrigin(0.5).setDepth(16);
    this.thunderBtnBg.setInteractive(new Phaser.Geom.Circle(leftX, btnY, btnR), Phaser.Geom.Circle.Contains);
    this.thunderBtnBg.on('pointerup', () => this._useThunder());

    // Right power button (Laser/Fire) - large red/orange circle
    const rightX = GW - 100;
    this.laserBtnBg = this.add.graphics().setDepth(15);
    // Outer ring
    this.laserBtnBg.lineStyle(4, 0xef9a9a, 0.5);
    this.laserBtnBg.strokeCircle(rightX, btnY, btnR + 3);
    // Main circle
    this.laserBtnBg.fillStyle(0xc62828, 0.95);
    this.laserBtnBg.fillCircle(rightX, btnY, btnR);
    // Highlight
    this.laserBtnBg.fillStyle(0xef5350, 0.4);
    this.laserBtnBg.fillCircle(rightX - 5, btnY - 8, btnR * 0.65);
    this.laserBtnTxt = this.add.text(rightX, btnY - 4, '🔥', {
      fontSize: '28px', fontFamily: 'Arial',
    }).setOrigin(0.5).setDepth(16);
    this.laserChargeTxt = this.add.text(rightX, btnY + 22, String(this.laserCharges), {
      fontSize: '14px', fontFamily: 'Arial', fontStyle: 'bold', color: '#ffcdd2',
    }).setOrigin(0.5).setDepth(16);
    this.laserBtnBg.setInteractive(new Phaser.Geom.Circle(rightX, btnY, btnR), Phaser.Geom.Circle.Contains);
    this.laserBtnBg.on('pointerup', () => this._useLaser());

    // Shot counter (center, below shooter ring)
    if(this.shotCounterBg) this.shotCounterBg.destroy();
    if(this.shotCounterTxt) this.shotCounterTxt.destroy();
    const ctrY = SHOOTER_Y + 62;
    this.shotCounterBg = this.add.graphics().setDepth(15);
    this.shotCounterBg.fillStyle(0x4e342e, 0.85);
    this.shotCounterBg.fillCircle(SHOOTER_X, ctrY, 18);
    this.shotCounterBg.lineStyle(2, 0xd4a056, 0.7);
    this.shotCounterBg.strokeCircle(SHOOTER_X, ctrY, 18);
    this.shotCounterTxt = this.add.text(SHOOTER_X, ctrY, '0', {
      fontSize: '16px', fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(16);
  }

  _updatePowerLabels(){
    if(this.thunderChargeTxt) this.thunderChargeTxt.setText(String(this.thunderCharges));
    if(this.laserChargeTxt) this.laserChargeTxt.setText(String(this.laserCharges));
    if(this.shotCounterTxt) this.shotCounterTxt.setText(String(this.shotsFired));
  }

  _maybeAddPowerCharges(){
    if(this.score >= this.lastPowerChargeAt + 250){
      this.thunderCharges++;
      this.laserCharges++;
      this.lastPowerChargeAt = this.score;
      if(this.thunderChargeTxt) this._updatePowerLabels();
    }
  }

  _useThunder(){
    if(this.thunderCharges <= 0 || this.shooting || this.gameOver || this.powerActive) return;
    const col = 7;
    let count = 0;
    for(let r = 0; r < this.grid.length; r++){
      const cols = this._colsForRow(r);
      if(col < cols && this.grid[r][col] >= 0) count++;
    }
    if(count === 0) return;
    this.thunderCharges--;
    this.powerActive = true;
    Sfx.thunder();
    this._drawLightningEffect(col);
    this.time.delayedCall(400, () => {
      const toPop = [];
      for(let r = 0; r < this.grid.length; r++){
        const cols = this._colsForRow(r);
        if(col < cols && this.grid[r][col] >= 0) toPop.push({ row: r, col });
      }
      this._destroyByPower(toPop, 'thunder');
    });
  }

  _useLaser(){
    if(this.laserCharges <= 0 || this.shooting || this.gameOver || this.powerActive) return;
    if(this.grid.length === 0) return;
    const midRow = Math.floor(this.grid.length / 2);
    let count = 0;
    for(let c = 0; c < (this.grid[midRow]?.length || 0); c++){
      if(this.grid[midRow][c] >= 0) count++;
    }
    if(count === 0) return;
    this.laserCharges--;
    this.powerActive = true;
    Sfx.laser();
    this._drawLaserEffect(midRow);
    this.time.delayedCall(350, () => {
      const toPop = [];
      for(let c = 0; c < (this.grid[midRow]?.length || 0); c++){
        if(this.grid[midRow][c] >= 0) toPop.push({ row: midRow, col: c });
      }
      this._destroyByPower(toPop, 'laser');
    });
  }

  _drawLightningEffect(col){
    const x = GRID_LEFT + col * BUBBLE_D + BUBBLE_R;
    const g = this.add.graphics().setDepth(18);
    const pts = [];
    let xx = x, yy = GRID_TOP;
    const step = 45;
    while(yy < DEADLINE_Y){
      pts.push({ x: xx, y: yy });
      yy += step;
      xx += Phaser.Math.Between(-25, 25);
    }
    pts.push({ x: xx, y: DEADLINE_Y });
    g.lineStyle(4, 0xfbbf24, 0.95);
    for(let i = 0; i < pts.length - 1; i++){
      g.lineBetween(pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y);
    }
    g.lineStyle(2, 0xffffff, 0.9);
    for(let i = 0; i < pts.length - 1; i++){
      g.lineBetween(pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y);
    }
    this.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
  }

  _drawLaserEffect(row){
    const y = GRID_TOP + row * ROW_H + BUBBLE_R;
    const g = this.add.graphics().setDepth(18);
    g.fillStyle(0x38bdf8, 0.7);
    g.fillRect(GRID_LEFT - 20, y - 8, GW - GRID_LEFT * 2 + 40, 16);
    g.fillStyle(0xffffff, 0.9);
    g.fillRect(GRID_LEFT, y - 3, GW - GRID_LEFT * 2, 6);
    this.tweens.add({ targets: g, alpha: 0, duration: 350, onComplete: () => g.destroy() });
  }

  _destroyByPower(matches, type){
    if(matches.length === 0){ this.powerActive = false; return; }
    for(const {row, col} of matches){
      this.grid[row][col] = -1;
      this.starCells.delete(`${row},${col}`);
      const spr = this.bubbleSprites[row]?.[col];
      const starSpr = this.starSprites?.[row]?.[col];
      if(spr){ this.tweens.add({ targets: spr, scale: 1.3, alpha: 0, duration: 120, onComplete: () => spr.destroy() }); this.bubbleSprites[row][col] = null; }
      if(starSpr){ this.tweens.add({ targets: starSpr, scale: 1.2, alpha: 0, duration: 120, onComplete: () => starSpr.destroy() }); this.starSprites[row][col] = null; }
    }
    const pts = matches.length * 10 + (matches.length > 3 ? (matches.length - 3) * 15 : 0);
    this.score += pts;
    this.totalPopped += matches.length;
    this._maybeAddPowerCharges();
    this.events.emit('scoreChanged', this.score);
    this._checkScoreWin();
    this._updatePowerLabels();
    this.time.delayedCall(250, () => {
      this._dropOrphans();
      if(!this.gameOver) this._checkWin();
      if(!this.gameOver) this._advanceShooter();
      this.powerActive = false;
    });
  }

  _pickColor(){
    // Only pick colors that exist on the board + random from numColors
    const boardColors = new Set();
    for(const row of this.grid){
      for(const c of row){
        if(c >= 0) boardColors.add(c);
      }
    }
    // If board has colors, bias toward those
    if(boardColors.size > 0 && Math.random() < 0.85){
      const arr = [...boardColors];
      return arr[Math.floor(Math.random() * arr.length)];
    }
    return Math.floor(Math.random() * this.numColors);
  }

  // ── AIMING (with wall-bounce reflection) ──
  _onAim(pointer){
    if(this.shooting || this.gameOver) return;
    this.aimGfx.clear();
    this.ghostBubble.setAlpha(0);

    const dx = pointer.x - SHOOTER_X;
    const dy = pointer.y - SHOOTER_Y;
    if(dy >= -20) return;

    const angle = Math.atan2(dy, dx);
    const clampedAngle = Phaser.Math.Clamp(angle, -Math.PI + 0.15, -0.15);

    this.aimGfx.setDepth(8);
    let sx = SHOOTER_X, sy = SHOOTER_Y;
    let vx = Math.cos(clampedAngle), vy = Math.sin(clampedAngle);
    const step = 6;
    // Track previous position (last known empty spot)
    let prevX = sx, prevY = sy;
    let hitType = null; // 'ceiling' or 'grid'

    for(let i = 0; i < 150; i++){
      prevX = sx; prevY = sy;
      sx += vx * step;
      sy += vy * step;
      // Wall bounce
      if(sx - BUBBLE_R < GRID_LEFT){ sx = GRID_LEFT + BUBBLE_R; vx = -vx; }
      if(sx + BUBBLE_R > GRID_LEFT + COLS * BUBBLE_D){ sx = GRID_LEFT + COLS * BUBBLE_D - BUBBLE_R; vx = -vx; }
      // Ceiling
      if(sy - BUBBLE_R <= GRID_TOP){
        sx = sx; sy = GRID_TOP + BUBBLE_R;
        hitType = 'ceiling';
        break;
      }
      // Grid collision
      let gridHit = false;
      for(let r = 0; r < this.grid.length && !gridHit; r++){
        for(let c = 0; c < this.grid[r].length && !gridHit; c++){
          if(this.grid[r][c] < 0) continue;
          const pos = this._gridToXY(r, c);
          if(Math.hypot(pos.x - sx, pos.y - sy) < BUBBLE_D - 2) gridHit = true;
        }
      }
      if(gridHit){ hitType = 'grid'; break; }
      // Pink/purple dotted trajectory (every 2nd step for spacing)
      if(i % 2 === 0){
        const bc = BUBBLE_COLORS[this.currentColor] || BUBBLE_COLORS[0];
        const progress = i / 150;
        const dotR = 4.5 - progress * 2.5;
        const alpha = 0.8 - progress * 0.5;
        this.aimGfx.fillStyle(bc.hex, alpha * 0.8);
        this.aimGfx.fillCircle(sx, sy, dotR);
        this.aimGfx.fillStyle(0xffffff, alpha * 0.4);
        this.aimGfx.fillCircle(sx, sy, dotR * 0.5);
      }
    }

    // Place ghost at the snap position
    if(hitType){
      // Use the position just before collision (prevX/prevY for grid hits)
      // For ceiling hits, use the clamped position
      const useX = hitType === 'ceiling' ? sx : prevX;
      const useY = hitType === 'ceiling' ? sy : prevY;
      const gc = this._xyToGrid(useX, useY);
      if(gc.row >= 0){
        let snapR = gc.row, snapC = gc.col;
        // Ensure row exists in bounds
        const maxC = this._colsForRow(snapR);
        snapC = Phaser.Math.Clamp(snapC, 0, maxC - 1);
        // If cell is occupied (can happen), find nearest empty neighbor
        if(this.grid[snapR] && this.grid[snapR][snapC] >= 0){
          const neighbors = this._getNeighbors(snapR, snapC);
          let bestDist = Infinity, bestN = null;
          for(const n of neighbors){
            if(n.row < 0 || n.row >= this.grid.length) continue;
            if(n.col < 0 || n.col >= this._colsForRow(n.row)) continue;
            if(this.grid[n.row] && this.grid[n.row][n.col] >= 0) continue;
            const nPos = this._gridToXY(n.row, n.col);
            const d = Math.hypot(nPos.x - useX, nPos.y - useY);
            if(d < bestDist){ bestDist = d; bestN = n; }
          }
          if(bestN){ snapR = bestN.row; snapC = bestN.col; }
        }
        const snapPos = this._gridToXY(snapR, snapC);
        this.ghostBubble.setPosition(snapPos.x, snapPos.y).setAlpha(0.3);
        const bc = BUBBLE_COLORS[this.currentColor] || BUBBLE_COLORS[0];
        this.aimGfx.fillStyle(bc.hex, 0.35);
        this.aimGfx.fillCircle(snapPos.x, snapPos.y, BUBBLE_R);
        this.aimGfx.fillStyle(0xffffff, 0.15);
        this.aimGfx.fillCircle(snapPos.x, snapPos.y, BUBBLE_R * 0.6);
      }
    }
  }

  // ── SHOOTING ──
  _onShoot(pointer){
    if(this.shooting || this.gameOver) return;
    const dx = pointer.x - SHOOTER_X;
    const dy = pointer.y - SHOOTER_Y;
    if(dy >= -20) return;

    const angle = Math.atan2(dy, dx);
    const minAngle = -Math.PI + 0.15;
    const maxAngle = -0.15;
    const clampedAngle = Phaser.Math.Clamp(angle, minAngle, maxAngle);

    this.shooting = true;
    this.aimGfx.clear();
    this.ghostBubble.setAlpha(0);
    Sfx.shoot();

    // Create flying bubble
    const flyBub = this.add.image(SHOOTER_X, SHOOTER_Y, 'bubble_' + this.currentColor)
      .setDisplaySize(BUBBLE_DISP, BUBBLE_DISP).setDepth(15);
    flyBub.colorId = this.currentColor;
    flyBub.vx = Math.cos(clampedAngle) * SHOOT_SPEED;
    flyBub.vy = Math.sin(clampedAngle) * SHOOT_SPEED;
    this.activeBubble = flyBub;
    this.currentBubbleSpr.setAlpha(0);
    if(this.shooterGlowRing) this.shooterGlowRing.setAlpha(0);

    this.shotsFired++;
    this.events.emit('shotFired', this.shotsFired);
  }

  _checkCollision(b){
    for(let r = 0; r < this.grid.length; r++){
      for(let c = 0; c < this.grid[r].length; c++){
        if(this.grid[r][c] < 0) continue;
        const pos = this._gridToXY(r, c);
        if(Math.hypot(pos.x - b.x, pos.y - b.y) < BUBBLE_D - 2){
          return true;
        }
      }
    }
    return false;
  }

  _snapBubble(b){
    const gc = this._xyToGrid(b.x, b.y);
    let row = Math.max(0, gc.row);
    let col = gc.col;

    // Ensure grid has enough rows
    while(this.grid.length <= row){
      const newRow = [];
      const cols = this._colsForRow(this.grid.length);
      for(let c = 0; c < cols; c++) newRow.push(-1);
      this.grid.push(newRow);
      this.bubbleSprites.push(new Array(cols).fill(null));
    }

    // Ensure col is valid
    const maxC = this._colsForRow(row);
    col = Phaser.Math.Clamp(col, 0, maxC - 1);

    // If cell already occupied, find nearest empty
    if(this.grid[row][col] >= 0){
      const found = this._findNearestEmpty(row, col, b.x, b.y);
      if(found){ row = found.row; col = found.col; }
      else {
        // Can't place — game over
        b.destroy();
        this.activeBubble = null;
        this.shooting = false;
        this._endGame(false);
        return;
      }
    }

    // Place bubble
    this.grid[row][col] = b.colorId;
    b.destroy();
    this.activeBubble = null;
    this._refreshSprite(row, col);

    // Animate snap
    const pos = this._gridToXY(row, col);
    if(this.bubbleSprites[row] && this.bubbleSprites[row][col]){
      const spr = this.bubbleSprites[row][col];
      spr.setScale(1.2);
      this.tweens.add({ targets: spr, scale: 1, duration: 100, ease: 'Back.easeOut' });
    }

    // Check matches
    const matches = this._findMatches(row, col, b.colorId);
    if(matches.length >= MIN_MATCH){
      this.missStreak = 0;
      this._popBubbles(matches);
    } else {
      this.missStreak++;
      if(this.missStreak >= MISS_PUSH_COUNT){
        this.missStreak = 0;
        this._pushDown();
      }
      this._advanceShooter();
    }

    // Check if bubble placed past deadline
    const placedY = this._gridToXY(row, col).y;
    if(placedY >= DEADLINE_Y){
      this._endGame(false);
    }
  }

  _findNearestEmpty(row, col, wx, wy){
    // Search neighbors for empty cell
    const neighbors = this._getNeighbors(row, col);
    let best = null, bestDist = Infinity;
    for(const n of neighbors){
      if(n.row < 0) continue;
      // Ensure row exists
      while(this.grid.length <= n.row){
        const newRow = [];
        const cols = this._colsForRow(this.grid.length);
        for(let c = 0; c < cols; c++) newRow.push(-1);
        this.grid.push(newRow);
        this.bubbleSprites.push(new Array(cols).fill(null));
      }
      if(n.col < 0 || n.col >= this._colsForRow(n.row)) continue;
      if(this.grid[n.row][n.col] >= 0) continue;
      const pos = this._gridToXY(n.row, n.col);
      const dist = Math.hypot(pos.x - wx, pos.y - wy);
      if(dist < bestDist){ bestDist = dist; best = n; }
    }
    return best;
  }

  _getNeighbors(r, c){
    const isOffset = (r + this.rowOffset) % 2 === 1;
    if(isOffset){
      return [
        {row:r-1, col:c}, {row:r-1, col:c+1},
        {row:r, col:c-1}, {row:r, col:c+1},
        {row:r+1, col:c}, {row:r+1, col:c+1},
      ];
    } else {
      return [
        {row:r-1, col:c-1}, {row:r-1, col:c},
        {row:r, col:c-1}, {row:r, col:c+1},
        {row:r+1, col:c-1}, {row:r+1, col:c},
      ];
    }
  }

  // ── MATCHING ──
  _findMatches(startRow, startCol, colorId){
    const visited = new Set();
    const queue = [{row: startRow, col: startCol}];
    const matches = [];
    visited.add(`${startRow},${startCol}`);

    while(queue.length > 0){
      const {row, col} = queue.shift();
      if(row < 0 || row >= this.grid.length) continue;
      if(col < 0 || col >= (this.grid[row]?.length || 0)) continue;
      if(this.grid[row][col] !== colorId) continue;
      matches.push({row, col});
      const neighbors = this._getNeighbors(row, col);
      for(const n of neighbors){
        const key = `${n.row},${n.col}`;
        if(!visited.has(key)){
          visited.add(key);
          queue.push(n);
        }
      }
    }
    return matches;
  }

  _popBubbles(matches){
    let popDelay = 0;
    for(let i = 0; i < matches.length; i++){
      const {row, col} = matches[i];
      const colorId = this.grid[row][col];
      this.grid[row][col] = -1;
      this.starCells.delete(`${row},${col}`);
      const spr = this.bubbleSprites[row]?.[col];
      const starSpr = this.starSprites?.[row]?.[col];
      const pos = this._gridToXY(row, col);
      if(spr){
        const delay = popDelay;
        this.time.delayedCall(delay, () => {
          this._spawnBurstParticles(pos.x, pos.y, colorId);
          spr.setScale(1);
          this.tweens.add({
            targets: spr, scale: 1.6, alpha: 0, duration: 180,
            ease: 'Cubic.easeOut',
            onComplete: () => spr.destroy(),
          });
        });
        this.bubbleSprites[row][col] = null;
      }
      if(starSpr){
        this.tweens.add({
          targets: starSpr, scale: 1.5, alpha: 0, duration: 180,
          delay: popDelay, ease: 'Cubic.easeOut',
          onComplete: () => starSpr.destroy(),
        });
        this.starSprites[row][col] = null;
      }
      popDelay += 50;
      Sfx.popChain(i);
    }

    const pts = matches.length * 10 + (matches.length > 3 ? (matches.length - 3) * 15 : 0);
    this.score += pts;
    this.totalPopped += matches.length;
    this._maybeAddPowerCharges();
    this.events.emit('scoreChanged', this.score);
    this._checkScoreWin();

    // Floating score text
    const avgX = matches.reduce((s,m) => s + this._gridToXY(m.row, m.col).x, 0) / matches.length;
    const avgY = matches.reduce((s,m) => s + this._gridToXY(m.row, m.col).y, 0) / matches.length;
    const floatTxt = this.add.text(avgX, avgY, `+${pts}`, {
      fontSize: '28px', fontFamily: '"Segoe UI", Arial, sans-serif',
      fontStyle: 'bold', color: '#f5c518', stroke: '#0a0b14', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: floatTxt, y: avgY - 60, alpha: 0, duration: 800,
      ease: 'Cubic.easeOut', onComplete: () => floatTxt.destroy(),
    });

    // After pop, find orphans
    this.time.delayedCall(250, () => {
      if(this.gameOver) return;
      this._dropOrphans();
      if(this.gameOver) return;
      this._checkWin();
      if(this.gameOver) return;
      this._advanceShooter();
    });
  }

  _spawnBurstParticles(x, y, colorId){
    const bc = BUBBLE_COLORS[colorId] || BUBBLE_COLORS[0];
    // White flash
    const flash = this.add.circle(x, y, BUBBLE_R * 1.2, 0xffffff, 0.8).setDepth(18);
    this.tweens.add({ targets: flash, scale: 2, alpha: 0, duration: 200, onComplete: () => flash.destroy() });
    // Colored ring burst
    const ring = this.add.circle(x, y, BUBBLE_R * 0.5, bc.hex, 0).setDepth(17);
    ring.setStrokeStyle(3, bc.hex, 0.9);
    this.tweens.add({ targets: ring, scale: 2.5, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
    // 8 small particles scatter outward
    for(let j = 0; j < 8; j++){
      const angle = (j / 8) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 30 + Math.random() * 25;
      const sz = 3 + Math.random() * 4;
      const isWhite = j % 3 === 0;
      const p = this.add.circle(x, y, sz, isWhite ? 0xffffff : bc.hex, 0.9).setDepth(19);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0, scale: 0.2,
        duration: 280 + Math.random() * 120,
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  _dropOrphans(){
    // BFS from top row to find connected bubbles
    const connected = new Set();
    const queue = [];

    // Start from all bubbles in row 0
    if(this.grid.length > 0){
      for(let c = 0; c < this.grid[0].length; c++){
        if(this.grid[0][c] >= 0){
          const key = `0,${c}`;
          connected.add(key);
          queue.push({row:0, col:c});
        }
      }
    }

    while(queue.length > 0){
      const {row, col} = queue.shift();
      const neighbors = this._getNeighbors(row, col);
      for(const n of neighbors){
        const key = `${n.row},${n.col}`;
        if(connected.has(key)) continue;
        if(n.row < 0 || n.row >= this.grid.length) continue;
        if(n.col < 0 || n.col >= (this.grid[n.row]?.length || 0)) continue;
        if(this.grid[n.row][n.col] < 0) continue;
        connected.add(key);
        queue.push(n);
      }
    }

    // Drop everything not connected
    let orphanCount = 0;
    for(let r = 0; r < this.grid.length; r++){
      for(let c = 0; c < this.grid[r].length; c++){
        if(this.grid[r][c] < 0) continue;
        if(!connected.has(`${r},${c}`)){
          const spr = this.bubbleSprites[r]?.[c];
          const starSpr = this.starSprites?.[r]?.[c];
          if(spr){
            this.tweens.add({
              targets: spr, y: GH + 50,
              alpha: 0, duration: 600 + orphanCount * 30,
              ease: 'Cubic.easeIn',
              onComplete: () => spr.destroy(),
            });
            this.bubbleSprites[r][c] = null;
          }
          if(starSpr){
            this.tweens.add({
              targets: starSpr, y: GH + 50,
              alpha: 0, duration: 600 + orphanCount * 30,
              ease: 'Cubic.easeIn',
              onComplete: () => starSpr.destroy(),
            });
            this.starSprites[r][c] = null;
          }
          this.starCells.delete(`${r},${c}`);
          this.grid[r][c] = -1;
          orphanCount++;
        }
      }
    }

    if(orphanCount > 0){
      Sfx.fall();
      const bonus = orphanCount * 20;
      this.score += bonus;
      this._maybeAddPowerCharges();
      this.events.emit('scoreChanged', this.score);
      this._checkScoreWin();
    }
  }

  _checkScoreWin(){
    if(this.gameOver) return;
    if(this.score >= this.targetScore){
      this._endGame(true);
    }
  }

  _advanceShooter(){
    const newCurrentColor = this.nextColor;
    const newNextColor = this._pickColor();
    const centerX = SHOOTER_X, centerY = SHOOTER_Y;
    const nextPosX = SHOOTER_X, nextPosY = SHOOTER_Y + 65;

    // Update shot counter
    if(this.shotCounterTxt) this.shotCounterTxt.setText(String(this.shotsFired));

    if(this.nextBubbleSpr){
      if(this.nextBubbleIdleTween){ this.nextBubbleIdleTween.remove(); this.nextBubbleIdleTween = null; }
      const movingBubble = this.nextBubbleSpr;
      this.nextBubbleSpr = null;
      if(this.currentBubbleSpr){ this.currentBubbleSpr.destroy(); this.currentBubbleSpr = null; }

      movingBubble.setDepth(13);
      this.tweens.add({
        targets: movingBubble,
        x: centerX, y: centerY,
        displayWidth: BUBBLE_D, displayHeight: BUBBLE_D,
        duration: 320,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.currentBubbleSpr = movingBubble;
          this.currentColor = newCurrentColor;
          this.nextColor = newNextColor;
          this.currentBubbleSpr.setAlpha(1);
          if(this.shooterGlowRing) this.shooterGlowRing.setAlpha(1);
          this.shooting = false;
        },
      });

      this.currentColor = newCurrentColor;
      this.nextColor = newNextColor;
      this._createNextBubble(true);
    } else {
      this.currentColor = newCurrentColor;
      this.nextColor = newNextColor;
      this._drawShooter();
      this.currentBubbleSpr.setAlpha(1);
      if(this.shooterGlowRing) this.shooterGlowRing.setAlpha(1);
      this.shooting = false;
    }
  }

  _createNextBubble(animateIn = false){
    if(this.nextBubbleSpr) return;
    const nextPosX = SHOOTER_X, nextPosY = SHOOTER_Y + 65;
    this.nextBubbleSpr = this.add.image(nextPosX, nextPosY, 'bubble_' + this.nextColor)
      .setDisplaySize(BUBBLE_D * 0.6, BUBBLE_D * 0.6).setDepth(13);
    if(animateIn){
      this.nextBubbleSpr.setScale(0);
      this.tweens.add({
        targets: this.nextBubbleSpr,
        scale: 1,
        displayWidth: BUBBLE_D * 0.6,
        displayHeight: BUBBLE_D * 0.6,
        duration: 280,
        ease: 'Back.easeOut',
        delay: 60,
      });
    } else {
      this.nextBubbleSpr.setAlpha(0.9);
    }
    this._startNextBubbleIdle();
  }

  _startNextBubbleIdle(){
    if(!this.nextBubbleSpr || this.nextBubbleIdleTween) return;
    this.nextBubbleIdleTween = this.tweens.add({
      targets: this.nextBubbleSpr,
      y: { from: SHOOTER_Y + 65, to: SHOOTER_Y + 58 },
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ── PUSH DOWN ──
  _pushDown(){
    if(this.gameOver) return;
    Sfx.push();

    // Add new row at top
    const newCols = this._colsForRow(0); // what row 0 should be after shift
    // Actually we shift rowOffset
    this.rowOffset = (this.rowOffset + 1) % 2;

    const newRow = [];
    const cols = this._colsForRow(0);
    const nextStar = new Set();
    for(const k of this.starCells){ const [r,c]=k.split(',').map(Number); nextStar.add(`${r+1},${c}`); }
    for(let c = 0; c < cols; c++){
      newRow.push(Math.floor(Math.random() * this.numColors));
      if(Math.random() < 0.12) nextStar.add(`0,${c}`);
    }
    this.starCells = nextStar;
    this.grid.unshift(newRow);
    this.bubbleSprites.unshift(new Array(cols).fill(null));
    this.starSprites.unshift(new Array(cols).fill(null));

    // Re-render everything (positions changed)
    this._fullRerender();
    this.pushCount++;
    this.events.emit('pushDown', this.pushCount);

    // Check if any bubble past deadline
    for(let r = 0; r < this.grid.length; r++){
      for(let c = 0; c < this.grid[r].length; c++){
        if(this.grid[r][c] >= 0){
          const pos = this._gridToXY(r, c);
          if(pos.y >= DEADLINE_Y){
            this._endGame(false);
            return;
          }
        }
      }
    }
  }

  _fullRerender(){
    for(const row of this.bubbleSprites || []){
      for(const spr of row) if(spr) spr.destroy();
    }
    for(const row of this.starSprites || []){
      for(const s of row) if(s) s.destroy();
    }
    this.bubbleSprites = [];
    this.starSprites = [];
    for(let r = 0; r < this.grid.length; r++){
      const sprRow = []; const starRow = [];
      const rowCols = this._colsForRow(r);
      while(this.grid[r].length < rowCols) this.grid[r].push(-1);
      while(this.grid[r].length > rowCols) this.grid[r].pop();
      for(let c = 0; c < this.grid[r].length; c++){
        const colorId = this.grid[r][c];
        if(colorId >= 0){
          const pos = this._gridToXY(r, c);
          const spr = this.add.image(pos.x, pos.y, 'bubble_' + colorId)
            .setDisplaySize(BUBBLE_DISP, BUBBLE_DISP).setDepth(5);
          this.bubbleGroup.add(spr);
          let starSpr = null;
          if(this.starCells && this.starCells.has(`${r},${c}`)){
            starSpr = this.add.image(pos.x, pos.y, 'starBubble')
              .setDisplaySize(22, 22).setDepth(5.5);
            this.bubbleGroup.add(starSpr);
          }
          sprRow.push(spr); starRow.push(starSpr);
        } else {
          sprRow.push(null); starRow.push(null);
        }
      }
      this.bubbleSprites.push(sprRow); this.starSprites.push(starRow);
    }
  }

  // ── WIN / LOSE ──
  // Score-based win is in _checkScoreWin; this checks if all bubbles cleared
  _checkWin(){
    let hasBubbles = false;
    for(const row of this.grid){
      for(const c of row){
        if(c >= 0){ hasBubbles = true; break; }
      }
      if(hasBubbles) break;
    }
    if(!hasBubbles){
      this._endGame(true);
    }
  }

  _endGame(won){
    if(this.gameOver) return;
    this.gameOver = true;
    this.shooting = true; // block input
    if(this.pushTimer) this.pushTimer.remove();
    erosPlay.gameplayStop();

    // Star calc — based on shots efficiency
    let stars = 1;
    if(won){
      const efficiency = this.totalPopped / Math.max(1, this.shotsFired);
      if(efficiency >= 2.0) stars = 3;
      else if(efficiency >= 1.2) stars = 2;
      else stars = 1;
    }

    // Update save
    if(won){
      if(this.score > Save.data.highScore) Save.data.highScore = this.score;
      Save.data.level = Math.max(Save.data.level, this.level + 1);
      Save.data.totalPops = (Save.data.totalPops || 0) + this.totalPopped;
    }
    Save.write();
    erosPlay.submitScore(this.score);

    this.time.delayedCall(won ? 500 : 800, () => {
      this.scene.stop('UI');
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('GameOver', {
          won, stars, score: this.score, shots: this.shotsFired,
          popped: this.totalPopped, level: this.level,
        });
      });
    });
  }
}

// ═══════════════════════════════════════════════
// UI SCENE (parallel overlay)
// ═══════════════════════════════════════════════
class UIScene extends Phaser.Scene {
  constructor(){ super('UI'); }

  init(data){
    this.level = data.level;
    this.gameScene = data.scene;
    this.targetScore = data.targetScore || 400;
  }

  create(){
    const H = 90;

    // Purple/pink gradient header bar
    const hdr = this.add.graphics();
    hdr.fillStyle(0x9c27b0, 1);
    hdr.fillRect(0, 0, GW, H);
    hdr.fillStyle(0xab47bc, 0.6);
    hdr.fillRect(0, 0, GW, H / 2);
    hdr.fillStyle(0xce93d8, 0.15);
    hdr.fillRect(0, 0, GW, 8);
    // Bottom edge highlight
    hdr.fillStyle(0x7b1fa2, 1);
    hdr.fillRect(0, H - 3, GW, 3);

    // ── Pause button (left, circular)
    const pauseX = 55, pauseY = H / 2;
    const pauseBg = this.add.graphics();
    pauseBg.fillStyle(0x7b1fa2, 0.9);
    pauseBg.fillCircle(pauseX, pauseY, 28);
    pauseBg.lineStyle(2, 0xce93d8, 0.7);
    pauseBg.strokeCircle(pauseX, pauseY, 28);
    const pauseIcon = this.add.text(pauseX, pauseY, '❚❚', {
      fontSize: '20px', fontFamily: 'Arial', color: '#ffffff',
    }).setOrigin(0.5);
    pauseBg.setInteractive(new Phaser.Geom.Circle(pauseX, pauseY, 28), Phaser.Geom.Circle.Contains);
    pauseBg.on('pointerup', () => { Sfx.tap(); this._togglePause(); });

    // ── Stars progress (center)
    const starsY = pauseY;
    const starSpacing = 50;
    const barW = 200, barH = 14;
    const barX = GW / 2 - barW / 2, barY = starsY + 14;

    // Progress bar background
    const barBg = this.add.graphics();
    barBg.fillStyle(0x4a148c, 0.8);
    barBg.fillRect(barX, barY, barW, barH);
    barBg.fillStyle(0x4a148c, 0.5);
    barBg.fillCircle(barX, barY + barH / 2, barH / 2);
    barBg.fillCircle(barX + barW, barY + barH / 2, barH / 2);

    // Progress bar fill
    this.progressFill = this.add.graphics();
    this._updateProgress(0);

    // Stars
    this.starIcons = [];
    for(let i = 0; i < 3; i++){
      const sx = GW / 2 + (i - 1) * starSpacing;
      const sy = starsY - 10;
      const star = this.add.text(sx, sy, '★', {
        fontSize: i === 1 ? '30px' : '24px', fontFamily: 'Arial',
        color: '#4a148c', stroke: '#ce93d8', strokeThickness: 1,
      }).setOrigin(0.5);
      this.starIcons.push(star);
    }

    // ── Score display (right, purple pill)
    const scoreX = GW - 90, scoreY = pauseY;
    const scoreBg = this.add.graphics();
    scoreBg.fillStyle(0x7b1fa2, 0.9);
    scoreBg.fillRect(scoreX - 55, scoreY - 18, 110, 36);
    scoreBg.fillCircle(scoreX - 55, scoreY, 18);
    scoreBg.fillCircle(scoreX + 55, scoreY, 18);
    scoreBg.lineStyle(1.5, 0xce93d8, 0.5);
    scoreBg.strokeCircle(scoreX - 55, scoreY, 18);
    scoreBg.strokeCircle(scoreX + 55, scoreY, 18);

    this.scoreTxt = this.add.text(scoreX, scoreY, '0', {
      fontSize: '26px', fontFamily: '"Segoe UI", Arial, sans-serif',
      fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);

    // Small "SCORE" label above
    this.add.text(scoreX, scoreY - 30, 'SCORE', {
      fontSize: '10px', fontFamily: 'Arial', color: '#e1bee7',
    }).setOrigin(0.5);

    // ── Sound toggle (small, top-right corner)
    const sndBtn = this.add.image(GW - 30, 20, Sfx.muted ? 'btn_mute' : 'btn_volume')
      .setDisplaySize(32, 32).setOrigin(0.5).setInteractive({ useHandCursor: true });
    sndBtn.on('pointerup', () => {
      Sfx.muted = !Sfx.muted;
      Save.data.sound = !Sfx.muted;
      Save.write();
      sndBtn.setTexture(Sfx.muted ? 'btn_mute' : 'btn_volume');
      Sfx.tap();
    });

    // ── Home button (small, top-right below sound)
    const backBtn = this.add.image(GW - 30, 58, 'btn_home')
      .setDisplaySize(28, 28).setOrigin(0.5).setInteractive({ useHandCursor: true });
    backBtn.on('pointerup', () => {
      Sfx.tap();
      this.gameScene.scene.stop();
      this.scene.stop();
      this.scene.start('Menu');
    });

    // Hidden stat trackers
    this.shotsTxt = null;
    this.pushTxt = null;

    // Listen for events from game scene
    this.gameScene.events.on('scoreChanged', (s) => {
      if(this.scoreTxt && this.scene.isActive()){
        this.scoreTxt.setText(String(s));
        this._updateProgress(s);
        this._updateStars(s);
      }
    });
    this.gameScene.events.on('shotFired', () => {});
    this.gameScene.events.on('pushDown', () => {});
  }

  _updateProgress(score){
    if(!this.progressFill) return;
    this.progressFill.clear();
    const barW = 200, barH = 14;
    const barX = GW / 2 - barW / 2, barY = (90 / 2) + 14;
    const pct = Math.min(1, score / this.targetScore);
    const fillW = barW * pct;
    if(fillW > 0){
      this.progressFill.fillStyle(0x76ff03, 0.9);
      this.progressFill.fillCircle(barX, barY + barH / 2, barH / 2);
      this.progressFill.fillRect(barX, barY, fillW, barH);
      this.progressFill.fillCircle(barX + fillW, barY + barH / 2, barH / 2);
    }
  }

  _updateStars(score){
    if(!this.starIcons) return;
    const thresholds = [0.33, 0.66, 1.0];
    for(let i = 0; i < 3; i++){
      const pct = score / this.targetScore;
      if(pct >= thresholds[i]){
        this.starIcons[i].setColor('#fdd835');
        this.starIcons[i].setStroke('#f9a825', 2);
      }
    }
  }

  _togglePause(){
    if(!this.gameScene) return;
    if(this.gameScene.scene.isPaused()){
      this.gameScene.scene.resume();
      if(this.pauseOverlay) { this.pauseOverlay.destroy(); this.pauseOverlay = null; }
      if(this.pauseText) { this.pauseText.destroy(); this.pauseText = null; }
      if(this.resumeBtn) { this.resumeBtn.destroy(); this.resumeBtn = null; }
    } else {
      this.gameScene.scene.pause();
      this.pauseOverlay = this.add.rectangle(GW/2, GH/2, GW, GH, 0x000000, 0.6).setDepth(50).setInteractive();
      this.pauseText = this.add.text(GW/2, GH/2 - 40, 'PAUSED', {
        fontSize: '48px', fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff',
      }).setOrigin(0.5).setDepth(51);
      this.resumeBtn = this.add.text(GW/2, GH/2 + 40, '▶ RESUME', {
        fontSize: '28px', fontFamily: 'Arial', fontStyle: 'bold', color: '#76ff03',
      }).setOrigin(0.5).setDepth(51).setInteractive({ useHandCursor: true });
      this.resumeBtn.on('pointerup', () => { Sfx.tap(); this._togglePause(); });
    }
  }
}

// ═══════════════════════════════════════════════
// GAME OVER SCENE
// ═══════════════════════════════════════════════
class GameOverScene extends Phaser.Scene {
  constructor(){ super('GameOver'); }

  init(data){
    this._transitioning = false;
    this.won = data.won;
    this.stars = data.stars;
    this.finalScore = data.score;
    this.shots = data.shots;
    this.popped = data.popped;
    this.level = data.level;
  }

  create(){
    this.cameras.main.fadeIn(320);

    if(this.won){
      Sfx.victory();
      this._spawnConfetti();
    } else {
      Sfx.lose();
    }

    const PX = GW/2, PY = GH/2;

    // Background - underwater theme image
    this.add.image(GW/2, GH/2, 'bg_underwater')
      .setDisplaySize(GW, GH).setOrigin(0.5).setDepth(-1);
    this._addGameOverAmbientAnimation();

    // Sound toggle (top right) - depth 50 to stay above confetti
    const sndBtn = this.add.image(660, 55, Sfx.muted ? 'btn_mute' : 'btn_volume')
      .setDisplaySize(56, 56).setOrigin(0.5).setInteractive({ useHandCursor: true }).setDepth(50);
    sndBtn.on('pointerup', () => {
      Sfx.muted = !Sfx.muted;
      Save.data.sound = !Sfx.muted;
      Save.write();
      sndBtn.setTexture(Sfx.muted ? 'btn_mute' : 'btn_volume');
      Sfx.tap();
    });

    // Header: "Game Over" (asset - yellow, bubbly)
    this.add.image(PX, 100, 'title_gameover')
      .setOrigin(0.5).setDisplaySize(380, 70);

    // Main panel - rounded cyan/blue gradient asset
    this.add.image(PX, 530, 'panel_rounded')
      .setOrigin(0.5).setDisplaySize(540, 700);

    // Green ribbon + "Level Completed" (when won only)
    if(this.won){
      const ribbonY = 148;
      this.add.image(PX, ribbonY, 'ribbon_green')
        .setOrigin(0.5).setDisplaySize(380, 55);
      this.add.image(PX, ribbonY, 'title_level_completed')
        .setOrigin(0.5).setDisplaySize(280, 36);
    }

    // Stars (only when won)
    if(this.won){
      const starSize = 58;
      const starGap = 10;
      const totalW = 3 * starSize + 2 * starGap;
      const startX = PX - totalW/2 + starSize/2;
      for(let i = 0; i < 3; i++){
        const isOn = i < this.stars;
        this.add.image(startX + i * (starSize + starGap), 260, 'star')
          .setDisplaySize(starSize, starSize)
          .setAlpha(isOn ? 1 : 0.35);
        if(isOn) this.time.delayedCall(i * 120, () => Sfx.star());
      }
    }

    // Stats - single clean set (no alpha animation = no ghosting)
    const highScore = Save.data?.highScore ?? this.finalScore;
    const bestWave = Save.data?.level ?? this.level;
    const stats = [
      { label: 'WAVE REACHED:', value: String(this.level).padStart(2,'0') },
      { label: 'SCORE:', value: this.finalScore.toString(), highlight: true },
      { label: 'BUBBLES POPPED:', value: this.popped.toString() },
      { label: 'SHOTS FIRED:', value: this.shots.toString() },
      { label: 'HIGH SCORE:', value: highScore.toString(), highlight: true },
      { label: 'BEST WAVE:', value: String(bestWave).padStart(2,'0') },
    ];
    stats.forEach((st, i) => {
      const sy = this.won ? 350 + i * 48 : 280 + i * 48;
      this.add.text(PX - 190, sy, st.label, {
        fontSize: '18px', fontFamily: '"Segoe UI", Arial, sans-serif',
        fontStyle: 'bold', color: '#0d1b2a',
      }).setOrigin(0, 0.5);
      this.add.text(PX + 190, sy, st.value, {
        fontSize: '20px', fontFamily: '"Segoe UI", Arial, sans-serif',
        fontStyle: 'bold',
        color: st.highlight ? '#ffeb3b' : '#0d1b2a',
      }).setOrigin(1, 0.5);
    });

    // Buttons - matching 5th image: Home, Restart, Next (when won) or Home, Restart (when lost)
    const btnY = this.won ? 720 : 680;
    const iconSize = 80;
    if(this.won){
      this._makeIconBtn(PX - 140, btnY, 'btn_home', iconSize, () => {
        Sfx.tap();
        this._transitionTo('Menu');
      }, 300);
      this._makeIconBtn(PX, btnY, 'btn_restart', iconSize, () => {
        Sfx.tap();
        this._transitionTo('Game', { level: this.level });
      }, 400);
      this._makeIconBtn(PX + 140, btnY, 'btn_next', iconSize, () => {
        Sfx.tap();
        this._transitionTo('Game', { level: this.level + 1 });
      }, 500);
    } else {
      this._makeIconBtn(PX - 70, btnY, 'btn_home', iconSize, () => {
        Sfx.tap();
        this._transitionTo('Menu');
      }, 300);
      this._makeIconBtn(PX + 70, btnY, 'btn_restart', iconSize, () => {
        Sfx.tap();
        this._transitionTo('Game', { level: this.level });
      }, 400);
    }
  }

  _addGameOverAmbientAnimation(){
    // Gentle bubble drift plus title shimmer for end screen polish
    this.overAmbient = this.add.group();
    for(let i = 0; i < 18; i++){
      const colorId = Phaser.Math.Between(0, BUBBLE_COLORS.length - 1);
      const b = this.add.image(
        Phaser.Math.Between(30, GW - 30),
        Phaser.Math.Between(140, GH + 140),
        'bubble_' + colorId
      )
        .setDisplaySize(Phaser.Math.Between(18, 42), Phaser.Math.Between(18, 42))
        .setAlpha(Phaser.Math.FloatBetween(0.05, 0.16))
        .setDepth(0.2);
      this.overAmbient.add(b);
      this.tweens.add({
        targets: b,
        y: -130,
        x: b.x + Phaser.Math.Between(-30, 30),
        duration: Phaser.Math.Between(6500, 12000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 2600),
        ease: 'Sine.easeInOut',
        onRepeat: () => {
          b.y = GH + Phaser.Math.Between(20, 180);
          b.x = Phaser.Math.Between(30, GW - 30);
        },
      });
    }

    // Soft cyan shimmer stripe near top
    const shimmer = this.add.rectangle(GW/2, 120, GW + 60, 40, 0x9defff, 0.08).setDepth(0.3);
    this.tweens.add({
      targets: shimmer,
      x: GW/2 + 50,
      alpha: { from: 0.05, to: 0.13 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  _transitionTo(sceneKey, sceneData){
    if(this._transitioning) return;
    this._transitioning = true;
    this.scene.start(sceneKey, sceneData || {});
  }

  _makeIconBtn(x, y, textureKey, size, cb, delay=0){
    const btn = this.add.image(x, y, textureKey)
      .setDisplaySize(size, size).setInteractive({ useHandCursor: true })
      .setAlpha(0).setScale(0.8).setDepth(50);
    btn.on('pointerover', () => this.tweens.add({ targets: btn, scale: 1.1, duration: 100 }));
    btn.on('pointerout', () => this.tweens.add({ targets: btn, scale: 1, duration: 100 }));
    btn.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.9, duration: 50 }));
    btn.on('pointerup', () => {
      this.tweens.add({ targets: btn, scale: 1, duration: 100 });
      cb();
    });
    this.tweens.add({ targets: btn, alpha: 1, scale: 1, duration: 400, ease: 'Back.easeOut', delay });
    return btn;
  }

  _makeBtn(x, y, w, h, color, label, cb, delay=0){
    const cont = this.add.container(x, y).setAlpha(0).setScale(0.9);
    const gfx = this.add.graphics();
    gfx.fillStyle(0x000000, 0.25);
    gfx.fillRect(-w/2+2, -h/2+2, w, h);
    gfx.fillStyle(color, 1);
    gfx.fillRect(-w/2, -h/2, w, h);
    gfx.fillStyle(0xffffff, 0.08);
    gfx.fillRect(-w/2+2, -h/2+2, w-4, h*0.45);
    const txt = this.add.text(0, 0, label, {
      fontSize: '24px', fontFamily: '"Segoe UI", Arial, sans-serif',
      fontStyle: 'bold', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5);
    cont.add([gfx, txt]);
    gfx.setInteractive(new Phaser.Geom.Rectangle(-w/2, -h/2, w, h), Phaser.Geom.Rectangle.Contains);
    gfx.on('pointerover', ()=> this.tweens.add({ targets: cont, scale: 1.05, duration: 100 }));
    gfx.on('pointerout', ()=> this.tweens.add({ targets: cont, scale: 1.0, duration: 100 }));
    gfx.on('pointerdown', ()=> this.tweens.add({ targets: cont, scale: 0.92, duration: 50 }));
    gfx.on('pointerup', ()=> { this.tweens.add({ targets: cont, scale: 1.0, duration: 100 }); cb(); });
    this.tweens.add({ targets: cont, alpha: 1, scale: 1, duration: 400, ease: 'Back.easeOut', delay });
  }

  _spawnConfetti(){
    const colors = [0x5865f2, 0x06b6d4, 0xf59e0b, 0x10b981, 0xf43f5e, 0xa855f7];
    for(let i = 0; i < 70; i++){
      const p = this.add.rectangle(
        Phaser.Math.Between(50, 670), -20,
        Phaser.Math.Between(7, 16), Phaser.Math.Between(7, 16),
        colors[i % colors.length]
      ).setDepth(25).setRotation(Phaser.Math.FloatBetween(0, Math.PI*2));
      this.tweens.add({
        targets: p, y: 1300,
        x: p.x + Phaser.Math.Between(-90, 90),
        angle: Phaser.Math.Between(200, 560),
        duration: Phaser.Math.Between(1300, 2600),
        delay: Phaser.Math.Between(0, 700),
        ease: 'Cubic.easeIn',
        onComplete: () => p.destroy(),
      });
    }
  }
}

// ═══════════════════════════════════════════════
// PHASER CONFIG & LAUNCH
// ═══════════════════════════════════════════════
const config = {
  type: Phaser.AUTO,
  width: GW,
  height: GH,
  parent: 'game',
  backgroundColor: '#004d61',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    expandParent: false,
  },
  scene: [BootScene, MenuScene, GameScene, UIScene, GameOverScene],
  input: { activePointers: 3 },
  render: { antialias: true, pixelArt: false },
};

const game = new Phaser.Game(config);
window.game = game;

// ═══════════════════════════════════════════════
// EROS PLAY SDK
// ═══════════════════════════════════════════════
const erosPlay = {
  init()         { window.parent?.postMessage({ type:'erosplay_init' }, '*'); },
  gameplayStart(){ window.parent?.postMessage({ type:'erosplay_gameplayStart' }, '*'); },
  gameplayStop() { window.parent?.postMessage({ type:'erosplay_gameplayStop' }, '*'); },
  submitScore(s) { window.parent?.postMessage({ type:'erosplay_score', score:s }, '*'); },
};
window.addEventListener('message', e => {
  if(e.data?.type === 'erosplay_mute')   Sfx.muted = true;
  if(e.data?.type === 'erosplay_resume') Sfx.muted = !Save.data?.sound;
});
document.addEventListener('visibilitychange', () => {
  if(!window.game) return;
  document.hidden ? window.game.loop.stop() : window.game.loop.start();
});
erosPlay.init();