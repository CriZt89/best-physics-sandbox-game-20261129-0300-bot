/* SKYFORGE YARD — game state and main loop.
 * One job: own the state object, load levels, run the frame loop, judge
 * wins, and drive the deterministic demo shots. Physics, drawing and input
 * live in their own files. */
'use strict';

function createGameState(canvas) {
  return {
    canvas: canvas,
    ctx: canvas.getContext('2d'),
    world: null,
    level: LEVELS[0],
    levelIndex: 0,
    flag: null,
    completed: {},
    tool: 'beam',
    drag: null,
    hoverJoint: null,
    spent: 0,
    partsUsed: 0,
    elapsed: 0,
    score: 0,
    won: false,
    quakeActive: false,
    quakeSurvived: false,
    clouds: [],
    heightLine: null,
    demoShot: null,
    demoDone: false
  };
}

function makeClouds(state) {
  YardRandom.reseed(20261129 + state.levelIndex * 7919);
  state.clouds = [];
  for (let i = 0; i < 6; i++) {
    state.clouds.push({
      x: YardRandom.range(40, 1200),
      y: YardRandom.range(36, 210),
      w: YardRandom.range(46, 110),
      h: YardRandom.range(16, 30)
    });
  }
}

function markLevelOwned(world) {
  for (const p of world.points) p.levelOwned = true;
  for (const l of world.links) l.levelOwned = true;
}

function loadLevel(state, index) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.world = createWorld(YARD_WIDTH, YARD_HEIGHT);
  state.world.onBreak = function onBreak() { YardAudio.snap(); };
  state.world.onLand = function onLand(p, strength) { YardAudio.thud(strength); };
  state.flag = null;
  state.spent = 0;
  state.partsUsed = 0;
  state.elapsed = 0;
  state.score = 0;
  state.won = false;
  state.quakeActive = false;
  state.quakeSurvived = false;
  state.drag = null;
  makeClouds(state);
  const built = state.level.build(state.world);
  state.flag = built.flag || null;
  state.heightLine = built.heightLine || null;
  markLevelOwned(state.world);
  setDriving(state, false);
  document.getElementById('win-banner').classList.add('hidden');
  document.getElementById('goal-title').textContent = state.level.goalTitle;
  document.getElementById('goal-text').textContent = state.level.goalText;
  document.getElementById('goal-sub').textContent = state.level.goalSub;
  document.getElementById('goal-banner').classList.remove('hidden');
  buildLevelTabs(state);
  applyAllowedParts(state);
  updateStatusBar(state);
  updateHud(state);
}

function clearPlayerBuild(state) {
  const world = state.world;
  world.links = world.links.filter(function (l) { return !l.playerMade; });
  world.points = world.points.filter(function (p) {
    if (!p.playerMade) return true;
    return world.links.some(function (l) { return l.a === p || l.b === p; });
  });
  state.spent = 0;
  state.partsUsed = 0;
  setDriving(state, false);
  updateStatusBar(state);
  showToast(state, 'Yard cleared. Build something new!');
}

function startQuake(state) {
  if (!state.world || state.world.quake > 0) return;
  state.world.quake = 1;
  state.world.quakeTime = 0;
  state.quakeActive = true;
  YardAudio.quake();
  showToast(state, '〰 QUAKE! Hold it together!');
}

function computeScore(state) {
  const s = 1000 - state.partsUsed * 10 - Math.floor(state.elapsed) * 5;
  return Math.max(100, s);
}

function starsFor(score) {
  if (score >= 800) return '★★★';
  if (score >= 500) return '★★☆';
  return '★☆☆';
}

function celebrateWin(state) {
  state.won = true;
  state.score = computeScore(state);
  state.completed[state.level.id] = true;
  setDriving(state, false);
  YardAudio.win();
  if (state.flag) {
    spawnParticles(state.world, state.flag.x, state.flag.y - 60, 60, '#ffd94d', 260);
    spawnParticles(state.world, state.flag.x, state.flag.y - 60, 40, '#7ddb9a', 220);
    spawnParticles(state.world, state.flag.x, state.flag.y - 60, 40, '#ff8c42', 240);
  }
  document.getElementById('win-score').textContent =
    'Score ' + state.score + ' · ' + state.partsUsed + ' parts · ' +
    Math.floor(state.elapsed) + 's';
  document.getElementById('win-stars').textContent = starsFor(state.score);
  document.getElementById('btn-next').textContent =
    state.levelIndex + 1 < LEVELS.length ? 'NEXT LEVEL ▶' : 'PLAY AGAIN ↺';
  document.getElementById('win-banner').classList.remove('hidden');
  buildLevelTabs(state);
}

function updateHud(state) {
  const projected = state.won ? state.score : computeScore(state);
  document.getElementById('score-value').textContent = String(projected);
  const m = Math.floor(state.elapsed / 60);
  const s = Math.floor(state.elapsed % 60);
  document.getElementById('timer-value').textContent = m + ':' + (s < 10 ? '0' : '') + s;
}

function frameLoop(state) {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!state.won) state.elapsed += dt;
    stepWorld(state.world, dt);
    if (state.quakeActive && state.world.quake === 0) {
      state.quakeActive = false;
      state.quakeSurvived = true;
      showToast(state, 'Quake over! Tower still standing — reach the gold line!');
    }
    if (!state.won && state.level.checkWin(state)) celebrateWin(state);
    updateHud(state);
    renderGame(state.ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function bootGame() {
  const canvas = document.getElementById('stage');
  const state = createGameState(canvas);
  setupInterface(state, canvas);
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo');
  const demoLevels = { bridge: 0, collapse: 1, flight: 2, build: 3 };
  loadLevel(state, demo && demoLevels[demo] !== undefined ? demoLevels[demo] : 0);
  if (demo && demoLevels[demo] !== undefined) {
    runDemoShot(state, demo);
    renderGame(state.ctx, state);
    updateHud(state);
  } else {
    frameLoop(state);
  }
  /* test hook: lets automated playtests read and drive the game */
  window.SKYFORGE = {
    state: state,
    loadLevel: function loadLevelHook(i) { loadLevel(state, i); },
    startQuake: function startQuakeHook() { startQuake(state); },
    setDriving: function setDrivingHook(on) { setDriving(state, on); },
    selectTool: function selectToolHook(t) { selectTool(state, t); }
  };
  return state;
}

document.addEventListener('DOMContentLoaded', bootGame);
