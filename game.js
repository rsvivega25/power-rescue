(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD Elements
  const hudPhase = document.getElementById('hud-phase');
  const hudScore = document.getElementById('hud-score');
  const hudTimer = document.getElementById('hud-timer');
  const hudLives = document.getElementById('hud-lives');
  const hudCharge = document.getElementById('hud-charge');
  const hudChargeBox = document.getElementById('hud-charge-box');
  const phaseSubtitle = document.getElementById('phase-subtitle');

  // Buttons & Modals
  const btnRestart = document.getElementById('btn-restart');
  const btnSound = document.getElementById('btn-sound');
  const btnPhases = document.getElementById('btn-phases');
  const btnClosePhases = document.getElementById('btn-close-phases');
  const overlay = document.getElementById('overlay');
  const modalTag = document.getElementById('modal-tag');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalPrimaryBtn = document.getElementById('modal-primary-btn');
  const modalSecondaryBtn = document.getElementById('modal-secondary-btn');
  const phaseModal = document.getElementById('phase-modal');
  const phaseGrid = document.getElementById('phase-grid');

  const W = canvas.width;
  const H = canvas.height;

  // Sprite Assets
  const sprites = {};
  const assetList = {
    drone: 'assets/drone.svg',
    generator: 'assets/generator.svg',
    facilityOffline: 'assets/facility-offline.svg',
    facilityOnline: 'assets/facility-online.svg',
    spark: 'assets/spark.svg'
  };
  for (const [key, src] of Object.entries(assetList)) {
    const img = new Image();
    img.src = src;
    sprites[key] = img;
  }

  // Audio Context (synthesized SFX)
  let audioCtx = null;
  let soundEnabled = true;

  function playTone(freq, duration, type = 'sine', vol = 0.12) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  const sfx = {
    charge: () => { playTone(520, 0.12, 'triangle'); setTimeout(() => playTone(780, 0.15, 'triangle'), 70); },
    powerOn: () => { playTone(440, 0.1, 'sine'); setTimeout(() => playTone(660, 0.12, 'sine'), 60); setTimeout(() => playTone(880, 0.18, 'sine'), 130); },
    switch: () => playTone(620, 0.1, 'square', 0.08),
    zap: () => { playTone(140, 0.25, 'sawtooth', 0.16); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.18, 'triangle', 0.12), i * 90)); },
    lose: () => { [300, 240, 180].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'sawtooth', 0.12), i * 120)); }
  };

  // 20 Phases Definition
  const PHASES = [
    // Phase 1: Clear two-step layout with static obstacles
    {
      name: 'Substation Awakening',
      desc: 'Charge at the Generator, then power the Hospital.',
      time: 40,
      player: { x: 90, y: 280 },
      generators: [{ x: 240, y: 280 }],
      facilities: [{ x: 760, y: 280, label: 'HOSPITAL' }],
      obstacles: [
        { x: 420, y: 120, w: 40, h: 140 },
        { x: 420, y: 320, w: 40, h: 140 }
      ],
      hazards: [],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 2: Dual simultaneous targets + dynamic hazard
    {
      name: 'Dual Grid Emergency',
      desc: 'Power both facilities while avoiding the live spark arc.',
      time: 48,
      player: { x: 80, y: 280 },
      generators: [{ x: 230, y: 280 }],
      facilities: [
        { x: 760, y: 130, label: 'HOSPITAL' },
        { x: 760, y: 430, label: 'WATER' }
      ],
      obstacles: [
        { x: 440, y: 210, w: 40, h: 140 }
      ],
      hazards: [
        { x: 560, y: 100, vx: 0, vy: 170, minY: 70, maxY: 490, r: 16 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 3: Introducing Surge Zones
    {
      name: 'Rolling Blackout',
      desc: 'Time your crossing over the pulsing Surge Zones.',
      time: 50,
      player: { x: 80, y: 280 },
      generators: [{ x: 200, y: 120 }, { x: 200, y: 440 }],
      facilities: [
        { x: 770, y: 120, label: 'FIRE STN' },
        { x: 770, y: 440, label: 'POLICE' }
      ],
      obstacles: [
        { x: 350, y: 240, w: 200, h: 80 }
      ],
      hazards: [],
      surges: [
        { x: 410, y: 70, w: 80, h: 140, period: 2.8, activeRatio: 0.45, offset: 0 },
        { x: 410, y: 350, w: 80, h: 140, period: 2.8, activeRatio: 0.45, offset: 1.4 }
      ],
      switches: [],
      gates: []
    },
    // Phase 4: Crossfire Arcs
    {
      name: 'Crossfire Conduits',
      desc: 'Navigate between horizontal and vertical spark patrols.',
      time: 52,
      player: { x: 90, y: 480 },
      generators: [{ x: 90, y: 90 }],
      facilities: [
        { x: 800, y: 90, label: 'ATC' },
        { x: 800, y: 480, label: 'DATA CTR' }
      ],
      obstacles: [
        { x: 260, y: 180, w: 50, h: 200 },
        { x: 580, y: 180, w: 50, h: 200 }
      ],
      hazards: [
        { x: 420, y: 100, vx: 0, vy: 190, minY: 60, maxY: 500, r: 16 },
        { x: 420, y: 280, vx: 190, vy: 0, minX: 340, maxX: 550, r: 15 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 5: Triple Facility Rush
    {
      name: 'Triple Sector Outage',
      desc: 'Three critical facilities need power before backup fails.',
      time: 60,
      player: { x: 450, y: 280 },
      generators: [{ x: 450, y: 110 }],
      facilities: [
        { x: 110, y: 110, label: 'HOSPITAL' },
        { x: 790, y: 110, label: 'WATER' },
        { x: 450, y: 470, label: 'METRO' }
      ],
      obstacles: [
        { x: 230, y: 200, w: 120, h: 36 },
        { x: 550, y: 200, w: 120, h: 36 },
        { x: 380, y: 340, w: 140, h: 36 }
      ],
      hazards: [
        { x: 200, y: 380, vx: 210, vy: 0, minX: 120, maxX: 360, r: 15 },
        { x: 700, y: 380, vx: -210, vy: 0, minX: 540, maxX: 780, r: 15 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 6: Introducing Breaker Switches & High-Voltage Gates
    {
      name: 'Breaker Lockout',
      desc: 'Hit the Breaker Switch to lower the High-Voltage Gate.',
      time: 55,
      player: { x: 90, y: 280 },
      generators: [{ x: 210, y: 460 }],
      facilities: [
        { x: 780, y: 120, label: 'REACTOR' },
        { x: 780, y: 440, label: 'HOSPITAL' }
      ],
      obstacles: [
        { x: 520, y: 40, w: 40, h: 180 },
        { x: 520, y: 340, w: 40, h: 180 }
      ],
      hazards: [
        { x: 360, y: 140, vx: 0, vy: 190, minY: 70, maxY: 490, r: 16 }
      ],
      surges: [],
      switches: [{ x: 210, y: 100, id: 'A' }],
      gates: [{ x: 520, y: 220, w: 40, h: 120, switchId: 'A' }]
    },
    // Phase 7: Surge Corridor
    {
      name: 'Surge Corridor',
      desc: 'Thread the electrified corridor to reach the eastern grid.',
      time: 55,
      player: { x: 80, y: 280 },
      generators: [{ x: 180, y: 280 }],
      facilities: [
        { x: 800, y: 100, label: 'ATC' },
        { x: 800, y: 460, label: 'WATER' }
      ],
      obstacles: [
        { x: 300, y: 40, w: 40, h: 180 },
        { x: 300, y: 340, w: 40, h: 180 }
      ],
      hazards: [
        { x: 640, y: 120, vx: 0, vy: 220, minY: 70, maxY: 490, r: 16 }
      ],
      surges: [
        { x: 380, y: 220, w: 90, h: 120, period: 2.4, activeRatio: 0.45, offset: 0 },
        { x: 490, y: 220, w: 90, h: 120, period: 2.4, activeRatio: 0.45, offset: 1.2 }
      ],
      switches: [],
      gates: []
    },
    // Phase 8: Twin Breakers
    {
      name: 'Twin Breakers',
      desc: 'Two breakers control the inner vault. Watch the patrol!',
      time: 62,
      player: { x: 450, y: 490 },
      generators: [{ x: 450, y: 280 }],
      facilities: [
        { x: 100, y: 100, label: 'HOSPITAL' },
        { x: 800, y: 100, label: 'DATA CTR' }
      ],
      obstacles: [
        { x: 220, y: 40, w: 36, h: 140 },
        { x: 644, y: 40, w: 36, h: 140 },
        { x: 40, y: 180, w: 100, h: 36 },
        { x: 760, y: 180, w: 100, h: 36 }
      ],
      hazards: [
        { x: 450, y: 120, vx: 240, vy: 0, minX: 280, maxX: 620, r: 16 }
      ],
      surges: [],
      switches: [
        { x: 100, y: 470, id: 'A' },
        { x: 800, y: 470, id: 'B' }
      ],
      gates: [
        { x: 140, y: 180, w: 80, h: 36, switchId: 'A' },
        { x: 680, y: 180, w: 80, h: 36, switchId: 'B' }
      ]
    },
    // Phase 9: Substation Maze
    {
      name: 'Substation Maze',
      desc: 'Wind through the concrete barriers with 3 facilities offline.',
      time: 65,
      player: { x: 80, y: 80 },
      generators: [{ x: 80, y: 480 }],
      facilities: [
        { x: 450, y: 80, label: 'FIRE STN' },
        { x: 810, y: 80, label: 'HOSPITAL' },
        { x: 810, y: 480, label: 'METRO' }
      ],
      obstacles: [
        { x: 200, y: 40, w: 36, h: 320 },
        { x: 360, y: 200, w: 36, h: 320 },
        { x: 540, y: 40, w: 36, h: 320 },
        { x: 690, y: 200, w: 36, h: 320 }
      ],
      hazards: [
        { x: 280, y: 150, vx: 0, vy: 200, minY: 70, maxY: 490, r: 14 },
        { x: 615, y: 400, vx: 0, vy: -200, minY: 70, maxY: 490, r: 14 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 10: Mid-Game Boss — Central Core
    {
      name: 'Central Core Overload',
      desc: 'Four facilities surround the core. Keep moving!',
      time: 70,
      player: { x: 450, y: 280 },
      generators: [{ x: 450, y: 280 }],
      facilities: [
        { x: 100, y: 90, label: 'HOSPITAL' },
        { x: 800, y: 90, label: 'ATC' },
        { x: 100, y: 470, label: 'WATER' },
        { x: 800, y: 470, label: 'DATA CTR' }
      ],
      obstacles: [
        { x: 260, y: 180, w: 36, h: 200 },
        { x: 604, y: 180, w: 36, h: 200 }
      ],
      hazards: [
        { x: 180, y: 280, vx: 0, vy: 230, minY: 70, maxY: 490, r: 16 },
        { x: 720, y: 280, vx: 0, vy: -230, minY: 70, maxY: 490, r: 16 }
      ],
      surges: [
        { x: 390, y: 70, w: 120, h: 70, period: 2.5, activeRatio: 0.45, offset: 0 },
        { x: 390, y: 420, w: 120, h: 70, period: 2.5, activeRatio: 0.45, offset: 1.25 }
      ],
      switches: [],
      gates: []
    },
    // Phase 11: Dual Generator Split
    {
      name: 'Split Grid',
      desc: 'Use both generators efficiently to clear 3 sectors.',
      time: 60,
      player: { x: 450, y: 490 },
      generators: [{ x: 120, y: 280 }, { x: 780, y: 280 }],
      facilities: [
        { x: 120, y: 90, label: 'HOSPITAL' },
        { x: 450, y: 90, label: 'FIRE STN' },
        { x: 780, y: 90, label: 'POLICE' }
      ],
      obstacles: [
        { x: 280, y: 160, w: 36, h: 240 },
        { x: 584, y: 160, w: 36, h: 240 }
      ],
      hazards: [
        { x: 450, y: 200, vx: 210, vy: 0, minX: 340, maxX: 560, r: 15 },
        { x: 450, y: 360, vx: -210, vy: 0, minX: 340, maxX: 560, r: 15 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 12: High-Voltage Gauntlet
    {
      name: 'Voltage Gauntlet',
      desc: 'Flip the breaker, dodge the surges, and restore power.',
      time: 62,
      player: { x: 80, y: 280 },
      generators: [{ x: 220, y: 280 }],
      facilities: [
        { x: 800, y: 110, label: 'REACTOR' },
        { x: 800, y: 450, label: 'HOSPITAL' }
      ],
      obstacles: [
        { x: 560, y: 40, w: 36, h: 190 },
        { x: 560, y: 330, w: 36, h: 190 }
      ],
      hazards: [
        { x: 680, y: 280, vx: 0, vy: 240, minY: 70, maxY: 490, r: 16 }
      ],
      surges: [
        { x: 350, y: 80, w: 120, h: 120, period: 2.2, activeRatio: 0.5, offset: 0 },
        { x: 350, y: 360, w: 120, h: 120, period: 2.2, activeRatio: 0.5, offset: 1.1 }
      ],
      switches: [{ x: 410, y: 280, id: 'A' }],
      gates: [{ x: 560, y: 230, w: 36, h: 100, switchId: 'A' }]
    },
    // Phase 13: Four Corners
    {
      name: 'Four Corners Blackout',
      desc: 'Four corner facilities, fast cross-patrols.',
      time: 68,
      player: { x: 450, y: 280 },
      generators: [{ x: 450, y: 280 }],
      facilities: [
        { x: 90, y: 90, label: 'HOSPITAL' },
        { x: 810, y: 90, label: 'WATER' },
        { x: 90, y: 470, label: 'METRO' },
        { x: 810, y: 470, label: 'ATC' }
      ],
      obstacles: [],
      hazards: [
        { x: 250, y: 120, vx: 0, vy: 250, minY: 60, maxY: 500, r: 16 },
        { x: 650, y: 440, vx: 0, vy: -250, minY: 60, maxY: 500, r: 16 },
        { x: 200, y: 180, vx: 250, vy: 0, minX: 80, maxX: 820, r: 15 },
        { x: 700, y: 380, vx: -250, vy: 0, minX: 80, maxX: 820, r: 15 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 14: Lockdown Sector
    {
      name: 'Lockdown Sector',
      desc: 'Unlock both security gates to reach the 3 facilities.',
      time: 70,
      player: { x: 90, y: 280 },
      generators: [{ x: 200, y: 280 }],
      facilities: [
        { x: 790, y: 90, label: 'DATA CTR' },
        { x: 790, y: 280, label: 'HOSPITAL' },
        { x: 790, y: 470, label: 'FIRE STN' }
      ],
      obstacles: [
        { x: 480, y: 40, w: 36, h: 120 },
        { x: 480, y: 240, w: 36, h: 80 },
        { x: 480, y: 400, w: 36, h: 120 }
      ],
      hazards: [
        { x: 640, y: 100, vx: 0, vy: 240, minY: 60, maxY: 500, r: 16 },
        { x: 340, y: 460, vx: 0, vy: -240, minY: 60, maxY: 500, r: 16 }
      ],
      surges: [],
      switches: [
        { x: 200, y: 90, id: 'A' },
        { x: 200, y: 470, id: 'B' }
      ],
      gates: [
        { x: 480, y: 160, w: 36, h: 80, switchId: 'A' },
        { x: 480, y: 320, w: 36, h: 80, switchId: 'B' }
      ]
    },
    // Phase 15: Surge Matrix
    {
      name: 'Surge Matrix',
      desc: 'A grid of alternating surge tiles blocks the path.',
      time: 65,
      player: { x: 80, y: 280 },
      generators: [{ x: 180, y: 100 }, { x: 180, y: 460 }],
      facilities: [
        { x: 800, y: 100, label: 'HOSPITAL' },
        { x: 800, y: 280, label: 'WATER' },
        { x: 800, y: 460, label: 'METRO' }
      ],
      obstacles: [],
      hazards: [
        { x: 680, y: 280, vx: 0, vy: 260, minY: 60, maxY: 500, r: 16 }
      ],
      surges: [
        { x: 320, y: 70, w: 100, h: 120, period: 2.0, activeRatio: 0.45, offset: 0 },
        { x: 460, y: 70, w: 100, h: 120, period: 2.0, activeRatio: 0.45, offset: 1.0 },
        { x: 320, y: 220, w: 100, h: 120, period: 2.0, activeRatio: 0.45, offset: 1.0 },
        { x: 460, y: 220, w: 100, h: 120, period: 2.0, activeRatio: 0.45, offset: 0 },
        { x: 320, y: 370, w: 100, h: 120, period: 2.0, activeRatio: 0.45, offset: 0 },
        { x: 460, y: 370, w: 100, h: 120, period: 2.0, activeRatio: 0.45, offset: 1.0 }
      ],
      switches: [],
      gates: []
    },
    // Phase 16: Reactor Perimeter
    {
      name: 'Reactor Perimeter',
      desc: '4 facilities, 2 breakers, and high-speed arcs.',
      time: 75,
      player: { x: 450, y: 280 },
      generators: [{ x: 450, y: 280 }],
      facilities: [
        { x: 100, y: 90, label: 'HOSPITAL' },
        { x: 800, y: 90, label: 'REACTOR' },
        { x: 100, y: 470, label: 'WATER' },
        { x: 800, y: 470, label: 'ATC' }
      ],
      obstacles: [
        { x: 240, y: 40, w: 36, h: 160 },
        { x: 624, y: 360, w: 36, h: 160 }
      ],
      hazards: [
        { x: 330, y: 120, vx: 0, vy: 260, minY: 60, maxY: 500, r: 16 },
        { x: 570, y: 440, vx: 0, vy: -260, minY: 60, maxY: 500, r: 16 }
      ],
      surges: [],
      switches: [
        { x: 100, y: 280, id: 'A' },
        { x: 800, y: 280, id: 'B' }
      ],
      gates: [
        { x: 240, y: 200, w: 36, h: 100, switchId: 'A' },
        { x: 624, y: 260, w: 36, h: 100, switchId: 'B' }
      ]
    },
    // Phase 17: Arc Storm
    {
      name: 'Arc Storm',
      desc: 'Five patrolling arcs guard the city grid.',
      time: 72,
      player: { x: 80, y: 280 },
      generators: [{ x: 180, y: 280 }],
      facilities: [
        { x: 800, y: 90, label: 'HOSPITAL' },
        { x: 800, y: 280, label: 'FIRE STN' },
        { x: 800, y: 470, label: 'DATA CTR' }
      ],
      obstacles: [
        { x: 440, y: 140, w: 36, h: 100 },
        { x: 440, y: 320, w: 36, h: 100 }
      ],
      hazards: [
        { x: 300, y: 100, vx: 0, vy: 260, minY: 60, maxY: 500, r: 15 },
        { x: 380, y: 460, vx: 0, vy: -260, minY: 60, maxY: 500, r: 15 },
        { x: 540, y: 100, vx: 0, vy: 280, minY: 60, maxY: 500, r: 15 },
        { x: 630, y: 460, vx: 0, vy: -280, minY: 60, maxY: 500, r: 15 },
        { x: 710, y: 280, vx: 0, vy: 260, minY: 60, maxY: 500, r: 15 }
      ],
      surges: [],
      switches: [],
      gates: []
    },
    // Phase 18: Cascade Failure
    {
      name: 'Cascade Failure',
      desc: '4 facilities, surge zones, and tight corridors.',
      time: 78,
      player: { x: 80, y: 80 },
      generators: [{ x: 80, y: 480 }, { x: 820, y: 80 }],
      facilities: [
        { x: 450, y: 80, label: 'HOSPITAL' },
        { x: 450, y: 480, label: 'WATER' },
        { x: 820, y: 480, label: 'METRO' },
        { x: 260, y: 280, label: 'FIRE STN' }
      ],
      obstacles: [
        { x: 180, y: 160, w: 160, h: 36 },
        { x: 560, y: 360, w: 160, h: 36 }
      ],
      hazards: [
        { x: 450, y: 280, vx: 260, vy: 0, minX: 120, maxX: 780, r: 16 },
        { x: 640, y: 140, vx: 0, vy: 250, minY: 60, maxY: 500, r: 16 }
      ],
      surges: [
        { x: 390, y: 160, w: 120, h: 80, period: 2.0, activeRatio: 0.45, offset: 0 },
        { x: 390, y: 320, w: 120, h: 80, period: 2.0, activeRatio: 0.45, offset: 1.0 }
      ],
      switches: [],
      gates: []
    },
    // Phase 19: Grid Collapse
    {
      name: 'Grid Collapse',
      desc: 'Penultimate emergency! 4 facilities, 2 gates, 4 arcs.',
      time: 85,
      player: { x: 450, y: 490 },
      generators: [{ x: 450, y: 280 }],
      facilities: [
        { x: 90, y: 90, label: 'HOSPITAL' },
        { x: 810, y: 90, label: 'REACTOR' },
        { x: 90, y: 470, label: 'WATER' },
        { x: 810, y: 470, label: 'ATC' }
      ],
      obstacles: [
        { x: 220, y: 40, w: 36, h: 150 },
        { x: 644, y: 40, w: 36, h: 150 }
      ],
      hazards: [
        { x: 310, y: 120, vx: 0, vy: 280, minY: 60, maxY: 500, r: 16 },
        { x: 590, y: 440, vx: 0, vy: -280, minY: 60, maxY: 500, r: 16 },
        { x: 450, y: 140, vx: 270, vy: 0, minX: 280, maxX: 620, r: 15 },
        { x: 450, y: 400, vx: -270, vy: 0, minX: 140, maxX: 760, r: 15 }
      ],
      surges: [],
      switches: [
        { x: 320, y: 280, id: 'A' },
        { x: 580, y: 280, id: 'B' }
      ],
      gates: [
        { x: 220, y: 190, w: 36, h: 100, switchId: 'A' },
        { x: 644, y: 190, w: 36, h: 100, switchId: 'B' }
      ]
    },
    // Phase 20: Final Phase — Mega Blackout
    {
      name: 'FINAL: Mega Blackout',
      desc: 'Restore all 5 critical facilities to save the city!',
      time: 95,
      player: { x: 450, y: 280 },
      generators: [{ x: 220, y: 280 }, { x: 680, y: 280 }],
      facilities: [
        { x: 90, y: 90, label: 'HOSPITAL' },
        { x: 450, y: 80, label: 'CORE' },
        { x: 810, y: 90, label: 'REACTOR' },
        { x: 90, y: 470, label: 'WATER' },
        { x: 810, y: 470, label: 'ATC' }
      ],
      obstacles: [
        { x: 330, y: 160, w: 36, h: 240 },
        { x: 534, y: 160, w: 36, h: 240 }
      ],
      hazards: [
        { x: 150, y: 120, vx: 0, vy: 280, minY: 60, maxY: 500, r: 15 },
        { x: 750, y: 440, vx: 0, vy: -280, minY: 60, maxY: 500, r: 15 },
        { x: 450, y: 190, vx: 260, vy: 0, minX: 380, maxX: 520, r: 14 },
        { x: 450, y: 370, vx: -260, vy: 0, minX: 380, maxX: 520, r: 14 }
      ],
      surges: [
        { x: 220, y: 70, w: 90, h: 70, period: 2.0, activeRatio: 0.45, offset: 0 },
        { x: 590, y: 70, w: 90, h: 70, period: 2.0, activeRatio: 0.45, offset: 1.0 },
        { x: 220, y: 420, w: 90, h: 70, period: 2.0, activeRatio: 0.45, offset: 1.0 },
        { x: 590, y: 420, w: 90, h: 70, period: 2.0, activeRatio: 0.45, offset: 0 }
      ],
      switches: [],
      gates: []
    }
  ];

  // Game State
  let currentPhaseIdx = 0;
  let score = 0;
  let lives = 3;
  let timeLeft = 40;
  let elapsed = 0;
  let gameState = 'menu'; // 'menu', 'playing', 'won', 'lost', 'victory'
  let completedPhases = new Set();
  let invulnTimer = 0;
  let particles = [];

  const player = {
    x: 90,
    y: 280,
    r: 15,
    speed: 260,
    charged: false
  };

  let activePhase = null;
  const keys = {};

  // Input Handling
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key.toLowerCase() === 'r' && gameState === 'playing') {
      loadPhase(currentPhaseIdx);
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        color,
        r: 2 + Math.random() * 3
      });
    }
  }

  function loadPhase(idx) {
    currentPhaseIdx = idx;
    const def = PHASES[idx];
    activePhase = {
      ...def,
      facilities: def.facilities.map(f => ({ ...f, powered: false })),
      hazards: def.hazards.map(h => ({ ...h })),
      switches: def.switches.map(s => ({ ...s, active: false })),
      gates: def.gates.map(g => ({ ...g }))
    };
    player.x = def.player.x;
    player.y = def.player.y;
    player.charged = false;
    lives = 3;
    timeLeft = def.time;
    elapsed = 0;
    invulnTimer = 0;
    particles = [];
    gameState = 'playing';
    overlay.classList.add('hidden');
    phaseModal.classList.add('hidden');
    updateHUD();
  }

  function updateHUD() {
    const pNum = String(currentPhaseIdx + 1).padStart(2, '0');
    hudPhase.textContent = `${pNum} / ${PHASES.length}`;
    hudScore.textContent = score;
    hudTimer.textContent = `${Math.max(0, timeLeft).toFixed(1)}s`;
    hudTimer.style.color = timeLeft <= 10 ? '#ef4444' : '#e6edf7';
    hudLives.textContent = '⚡'.repeat(Math.max(0, lives)) + '·'.repeat(Math.max(0, 3 - lives));
    hudCharge.textContent = player.charged ? 'CHARGED' : 'EMPTY';
    hudChargeBox.classList.toggle('charged', player.charged);
    phaseSubtitle.textContent = `Phase ${currentPhaseIdx + 1}: ${PHASES[currentPhaseIdx].name} — ${PHASES[currentPhaseIdx].desc}`;
  }

  function showModal(tag, title, desc, primaryText, onPrimary, showSecondary = false) {
    modalTag.textContent = tag;
    modalTitle.textContent = title;
    modalDesc.textContent = desc;
    modalPrimaryBtn.textContent = primaryText;
    modalPrimaryBtn.onclick = onPrimary;
    modalSecondaryBtn.classList.toggle('hidden', !showSecondary);
    modalSecondaryBtn.onclick = openPhaseSelect;
    overlay.classList.remove('hidden');
  }

  function openPhaseSelect() {
    phaseGrid.innerHTML = '';
    PHASES.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.className = 'phase-btn';
      if (completedPhases.has(idx)) btn.classList.add('completed');
      if (idx === currentPhaseIdx) btn.classList.add('current');
      btn.innerHTML = `<span>Phase ${idx + 1}</span><span class="sub">${p.name.slice(0, 14)}</span>`;
      btn.onclick = () => loadPhase(idx);
      phaseGrid.appendChild(btn);
    });
    phaseModal.classList.remove('hidden');
  }

  btnRestart.onclick = () => loadPhase(currentPhaseIdx);
  btnPhases.onclick = openPhaseSelect;
  btnClosePhases.onclick = () => phaseModal.classList.add('hidden');
  btnSound.onclick = () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
  };

  // Collision Helpers
  function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function isGateOpen(gate) {
    const sw = activePhase.switches.find(s => s.id === gate.switchId);
    return sw ? sw.active : false;
  }

  function hitPlayer() {
    if (invulnTimer > 0) return;
    lives -= 1;
    player.charged = false;
    invulnTimer = 1.2;
    sfx.zap();
    spawnParticles(player.x, player.y, '#ef4444', 20);
    if (lives <= 0) {
      gameState = 'lost';
      sfx.lose();
      showModal(
        'BLACKOUT',
        'UNIT DESTROYED',
        `Grid integrity failed on Phase ${currentPhaseIdx + 1}: ${activePhase.name}.`,
        'Retry Phase',
        () => loadPhase(currentPhaseIdx),
        true
      );
    }
    updateHUD();
  }

  // Main Update Loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (gameState === 'playing') {
      update(dt);
    }
    render();
    requestAnimationFrame(loop);
  }

  function update(dt) {
    elapsed += dt;
    timeLeft -= dt;
    if (invulnTimer > 0) invulnTimer -= dt;

    if (timeLeft <= 0) {
      timeLeft = 0;
      gameState = 'lost';
      sfx.lose();
      updateHUD();
      showModal(
        'TIME EXPIRED',
        'CITY BLACKOUT',
        `Backup batteries depleted on Phase ${currentPhaseIdx + 1}.`,
        'Retry Phase',
        () => loadPhase(currentPhaseIdx),
        true
      );
      return;
    }

    // Player Movement
    let dx = 0;
    let dy = 0;
    if (keys['w'] || keys['arrowup']) dy -= 1;
    if (keys['s'] || keys['arrowdown']) dy += 1;
    if (keys['a'] || keys['arrowleft']) dx -= 1;
    if (keys['d'] || keys['arrowright']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    const solidRects = [
      ...activePhase.obstacles,
      ...activePhase.gates.filter(g => !isGateOpen(g))
    ];

    // Move X
    player.x += dx * player.speed * dt;
    player.x = Math.max(player.r + 10, Math.min(W - player.r - 10, player.x));
    for (const r of solidRects) {
      if (circleRectCollide(player.x, player.y, player.r, r.x, r.y, r.w, r.h)) {
        player.x -= dx * player.speed * dt;
        break;
      }
    }

    // Move Y
    player.y += dy * player.speed * dt;
    player.y = Math.max(player.r + 10, Math.min(H - player.r - 10, player.y));
    for (const r of solidRects) {
      if (circleRectCollide(player.x, player.y, player.r, r.x, r.y, r.w, r.h)) {
        player.y -= dy * player.speed * dt;
        break;
      }
    }

    // Generators
    if (!player.charged) {
      for (const g of activePhase.generators) {
        if (Math.hypot(player.x - g.x, player.y - g.y) < player.r + 22) {
          player.charged = true;
          sfx.charge();
          spawnParticles(g.x, g.y, '#22d3ee', 16);
          break;
        }
      }
    }

    // Switches
    for (const sw of activePhase.switches) {
      if (!sw.active && Math.hypot(player.x - sw.x, player.y - sw.y) < player.r + 16) {
        sw.active = true;
        sfx.switch();
        spawnParticles(sw.x, sw.y, '#f59e0b', 14);
      }
    }

    // Facilities
    if (player.charged) {
      for (const f of activePhase.facilities) {
        if (!f.powered && Math.hypot(player.x - f.x, player.y - f.y) < player.r + 24) {
          f.powered = true;
          player.charged = false;
          score += 100;
          sfx.powerOn();
          spawnParticles(f.x, f.y, '#10b981', 22);
          break;
        }
      }
    }

    // Check Phase Clear
    if (activePhase.facilities.every(f => f.powered)) {
      const timeBonus = Math.round(timeLeft * 10);
      score += timeBonus;
      completedPhases.add(currentPhaseIdx);
      sfx.win();
      updateHUD();

      if (currentPhaseIdx === PHASES.length - 1) {
        gameState = 'victory';
        showModal(
          'ALL 20 PHASES COMPLETE',
          'CITY POWER RESTORED!',
          `Incredible work! You completed all 20 phases of Power Rescue with a final score of ${score}.`,
          'Play Again (Phase 1)',
          () => { score = 0; loadPhase(0); },
          true
        );
      } else {
        gameState = 'won';
        showModal(
          `PHASE ${currentPhaseIdx + 1} CLEAR`,
          activePhase.name,
          `Power restored! Time Bonus: +${timeBonus} pts. Total Score: ${score}.`,
          `Next: Phase ${currentPhaseIdx + 2}`,
          () => loadPhase(currentPhaseIdx + 1),
          true
        );
      }
      return;
    }

    // Update Hazards
    for (const h of activePhase.hazards) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.minX !== undefined && h.x < h.minX) { h.x = h.minX; h.vx *= -1; }
      if (h.maxX !== undefined && h.x > h.maxX) { h.x = h.maxX; h.vx *= -1; }
      if (h.minY !== undefined && h.y < h.minY) { h.y = h.minY; h.vy *= -1; }
      if (h.maxY !== undefined && h.y > h.maxY) { h.y = h.maxY; h.vy *= -1; }

      if (Math.hypot(player.x - h.x, player.y - h.y) < player.r + h.r - 3) {
        hitPlayer();
      }
    }

    // Check Surge Zones
    for (const s of activePhase.surges) {
      const phaseTime = (elapsed + s.offset) % s.period;
      const isActive = phaseTime < s.period * s.activeRatio;
      if (isActive && circleRectCollide(player.x, player.y, player.r - 3, s.x, s.y, s.w, s.h)) {
        hitPlayer();
      }
    }

    // Update Particles
    particles = particles.filter(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });

    updateHUD();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    // Background Grid
    ctx.strokeStyle = '#131d2e';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    if (!activePhase) return;

    // Surge Zones
    for (const s of activePhase.surges) {
      const phaseTime = (elapsed + s.offset) % s.period;
      const isActive = phaseTime < s.period * s.activeRatio;
      const warning = !isActive && phaseTime > s.period * 0.85;

      ctx.fillStyle = isActive
        ? 'rgba(239, 68, 68, 0.35)'
        : warning
          ? 'rgba(245, 158, 11, 0.22)'
          : 'rgba(30, 41, 59, 0.45)';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = isActive ? '#ef4444' : warning ? '#f59e0b' : '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
    }

    // Obstacles
    for (const r of activePhase.obstacles) {
      ctx.fillStyle = '#243247';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = '#3b4f6e';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    // Gates
    for (const g of activePhase.gates) {
      if (isGateOpen(g)) {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x, g.y, g.w, g.h);
      }
    }

    // Switches
    for (const sw of activePhase.switches) {
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = sw.active ? '#10b981' : '#f59e0b';
      ctx.fill();
      ctx.fillStyle = '#0b0f17';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sw.id, sw.x, sw.y);
    }

    // Generators
    for (const g of activePhase.generators) {
      const pulse = 22 + Math.sin(elapsed * 5) * 3;
      ctx.beginPath();
      ctx.arc(g.x, g.y, pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.15)';
      ctx.fill();

      if (sprites.generator.complete && sprites.generator.naturalWidth > 0) {
        ctx.drawImage(sprites.generator, g.x - 20, g.y - 20, 40, 40);
      } else {
        ctx.beginPath();
        ctx.arc(g.x, g.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#0891b2';
        ctx.fill();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }

    // Facilities
    for (const f of activePhase.facilities) {
      const spr = f.powered ? sprites.facilityOnline : sprites.facilityOffline;
      if (spr.complete && spr.naturalWidth > 0) {
        ctx.drawImage(spr, f.x - 24, f.y - 24, 48, 48);
      } else {
        ctx.beginPath();
        ctx.roundRect(f.x - 24, f.y - 24, 48, 48, 10);
        ctx.fillStyle = f.powered ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.15)';
        ctx.fill();
        ctx.strokeStyle = f.powered ? '#10b981' : '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      ctx.fillStyle = f.powered ? '#34d399' : '#fbbf24';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.powered ? 'ONLINE' : 'OFFLINE', f.x, f.y + 32);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(f.label, f.x, f.y - 31);
    }

    // Hazards (Spark Arcs)
    for (const h of activePhase.hazards) {
      const size = (h.r + Math.sin(elapsed * 18) * 2) * 2.2;
      if (sprites.spark.complete && sprites.spark.naturalWidth > 0) {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(elapsed * 5);
        ctx.drawImage(sprites.spark, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r + Math.sin(elapsed * 18) * 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.fill();
      }
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Player Drone
    if (invulnTimer <= 0 || Math.floor(elapsed * 16) % 2 === 0) {
      if (player.charged) {
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.r + 7, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (sprites.drone.complete && sprites.drone.naturalWidth > 0) {
        ctx.drawImage(sprites.drone, player.x - 18, player.y - 18, 36, 36);
      } else {
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
        ctx.fillStyle = player.charged ? '#22d3ee' : '#e2e8f0';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
  }

  // Initialize
  showModal(
    'EMERGENCY G0988',
    'POWER RESCUE — 20 PHASES',
    'Methodically restore electricity to critical facilities. Charge at a Generator (⚡), then deliver power to each OFFLINE facility before the timer expires.',
    'Start Phase 1',
    () => loadPhase(0),
    true
  );
  requestAnimationFrame(loop);
})();
