/* SKYFORGE YARD — input and interface.
 * One job: build the toolbar and level tabs, translate mouse/keyboard into
 * build actions, and keep the status bar honest. No physics lives here. */
'use strict';

const SNAP_GRID = 12;

function snapToGrid(v) {
  return Math.round(v / SNAP_GRID) * SNAP_GRID;
}

function canvasPoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (YARD_WIDTH / rect.width),
    y: (clientY - rect.top) * (YARD_HEIGHT / rect.height)
  };
}

function showToast(state, msg, ms) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () { el.classList.add('hidden'); }, ms || 2600);
}

function updateStatusBar(state) {
  document.getElementById('status-tool').textContent = 'Tool: ' + PART_BY_ID[state.tool].label;
  document.getElementById('status-parts').textContent =
    'Parts: ' + state.partsUsed + ' · Cost: ' + state.spent + ' / ' + state.level.budget;
  document.getElementById('status-hint').textContent = PART_BY_ID[state.tool].hint;
}

function selectTool(state, toolId) {
  if (!PART_BY_ID[toolId]) return;
  state.tool = toolId;
  const btns = document.querySelectorAll('#part-tools .tool-btn');
  for (const b of btns) b.classList.toggle('active', b.dataset.tool === toolId);
  updateStatusBar(state);
  YardAudio.click();
}

function buildPartTools(state) {
  const wrap = document.getElementById('part-tools');
  wrap.innerHTML = '';
  PART_CATALOG.forEach(function (part, idx) {
    const b = document.createElement('button');
    b.className = 'tool-btn';
    b.dataset.tool = part.id;
    b.title = part.hint + '  [key ' + ((idx + 1) % 10) + ']';
    b.innerHTML = '<span class="ico">' + part.icon + '</span>' +
      '<span class="lbl">' + part.label + '</span>' +
      '<span class="cost">' + (part.cost ? 'cost ' + part.cost : 'free') + '</span>';
    b.addEventListener('click', function () { selectTool(state, part.id); });
    wrap.appendChild(b);
  });
}

function buildLevelTabs(state) {
  const wrap = document.getElementById('level-tabs');
  wrap.innerHTML = '';
  LEVELS.forEach(function (level, idx) {
    const b = document.createElement('button');
    b.className = 'level-tab' + (idx === state.levelIndex ? ' active' : '') +
      (state.completed[level.id] ? ' done' : '');
    b.textContent = level.name;
    b.addEventListener('click', function () { loadLevel(state, idx); });
    wrap.appendChild(b);
  });
}

function applyAllowedParts(state) {
  const allowed = state.level.allowed;
  const btns = document.querySelectorAll('#part-tools .tool-btn');
  for (const b of btns) b.disabled = allowed.indexOf(b.dataset.tool) === -1;
  if (allowed.indexOf(state.tool) === -1) selectTool(state, allowed[0]);
}

function chargeFor(state, partId) {
  const cost = PART_BY_ID[partId].cost;
  if (state.spent + cost > state.level.budget) {
    showToast(state, 'Not enough budget! Erase something or pick a cheaper part.');
    return false;
  }
  state.spent += cost;
  state.partsUsed += 1;
  updateStatusBar(state);
  return true;
}

function placeClickPart(state, x, y) {
  const tool = state.tool;
  if (tool === 'pin') {
    const r = togglePin(state.world, x, y);
    if (r) { YardAudio.click(); showToast(state, r.pinned ? 'Joint pinned to the sky.' : 'Joint unpinned.'); }
    return;
  }
  if (tool === 'eraser') {
    const before = state.world.points.length;
    const r = eraseAt(state.world, x, y);
    if (r) {
      state.partsUsed = Math.max(0, state.partsUsed - 1);
      updateStatusBar(state);
      YardAudio.click();
    }
    return;
  }
  if (!chargeFor(state, tool)) return;
  let made = null;
  if (tool === 'wheel') made = buildWheel(state.world, x, y);
  else if (tool === 'balloon') made = buildBalloon(state.world, x, y);
  else if (tool === 'rocket') made = buildRocket(state.world, x, y);
  else if (tool === 'crate') made = buildCrate(state.world, x, y);
  else if (tool === 'cart') made = buildCart(state.world, x, y);
  if (made) {
    for (const p of made.points) p.playerMade = true;
    for (const l of made.links) l.playerMade = true;
    YardAudio.place();
  }
}

function setDriving(state, on) {
  state.world.driving = on;
  for (const p of state.world.points) {
    if (p.kind === 'rocket') p.on = on;
  }
  document.getElementById('btn-drive').classList.toggle('armed', on);
  document.getElementById('btn-drive').textContent = on ? '■ STOP TEST' : '▶ TEST / DRIVE';
  if (on) YardAudio.rocket();
}

function bindPointer(state, canvas) {
  let dragging = null;

  canvas.addEventListener('pointerdown', function (e) {
    YardAudio.unlock();
    const pt = canvasPoint(canvas, e.clientX, e.clientY);
    const tool = PART_BY_ID[state.tool];
    canvas.setPointerCapture(e.pointerId);
    if (tool.mode === 'drag' && (state.tool === 'beam' || state.tool === 'plank' || state.tool === 'rope')) {
      state.drag = { active: true, x1: snapToGrid(pt.x), y1: snapToGrid(pt.y), x2: snapToGrid(pt.x), y2: snapToGrid(pt.y) };
    } else if (state.tool === 'hand') {
      let best = null, bestD = 26;
      for (const p of state.world.points) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < bestD) { best = p; bestD = d; }
      }
      if (best) dragging = best;
    } else {
      placeClickPart(state, snapToGrid(pt.x), snapToGrid(pt.y));
    }
  });

  canvas.addEventListener('pointermove', function (e) {
    const pt = canvasPoint(canvas, e.clientX, e.clientY);
    state.hoverJoint = findNearbyJoint(state.world, pt.x, pt.y, 18);
    if (state.drag && state.drag.active) {
      state.drag.x2 = snapToGrid(pt.x);
      state.drag.y2 = snapToGrid(pt.y);
    }
    if (dragging) {
      dragging.x = pt.x; dragging.y = pt.y;
      dragging.px = pt.x; dragging.py = pt.y;
    }
  });

  canvas.addEventListener('pointerup', function (e) {
    if (state.drag && state.drag.active) {
      const d = state.drag;
      state.drag = null;
      const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (len >= 18) {
        if (chargeFor(state, state.tool)) {
          const made = buildSpan(state.world, state.tool, d.x1, d.y1, d.x2, d.y2);
          if (made) {
            for (const p of made.points) p.playerMade = true;
            for (const l of made.links) l.playerMade = true;
            YardAudio.place();
          } else { state.spent -= PART_BY_ID[state.tool].cost; state.partsUsed -= 1; updateStatusBar(state); }
        }
      }
    }
    dragging = null;
  });

  canvas.addEventListener('pointerleave', function () {
    state.hoverJoint = null;
    if (state.drag) state.drag.active = false;
  });
}

function bindKeyboard(state) {
  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '9') {
      const part = PART_CATALOG[Number(k) - 1];
      if (part) selectTool(state, part.id);
    } else if (k === '0') {
      selectTool(state, PART_CATALOG[9].id);
    } else if (k === ' ') {
      e.preventDefault();
      setDriving(state, !state.world.driving);
    } else if (k === 'q') {
      startQuake(state);
    } else if (k === 'r') {
      loadLevel(state, state.levelIndex);
    } else if (k === 'delete' || k === 'backspace') {
      clearPlayerBuild(state);
    } else if (k === 'h') {
      document.getElementById('help-overlay').classList.toggle('hidden');
    }
  });
}

function bindButtons(state) {
  document.getElementById('btn-drive').addEventListener('click', function () {
    YardAudio.unlock();
    setDriving(state, !state.world.driving);
  });
  document.getElementById('btn-quake').addEventListener('click', function () { startQuake(state); });
  document.getElementById('btn-reset').addEventListener('click', function () { loadLevel(state, state.levelIndex); });
  document.getElementById('btn-clear').addEventListener('click', function () { clearPlayerBuild(state); });
  document.getElementById('btn-sound').addEventListener('click', function () {
    YardAudio.setEnabled(!YardAudio.isEnabled());
    this.classList.toggle('off', !YardAudio.isEnabled());
  });
  document.getElementById('btn-help').addEventListener('click', function () {
    document.getElementById('help-overlay').classList.remove('hidden');
  });
  document.getElementById('btn-close-help').addEventListener('click', function () {
    document.getElementById('help-overlay').classList.add('hidden');
  });
  document.getElementById('btn-next').addEventListener('click', function () {
    const next = (state.levelIndex + 1) % LEVELS.length;
    loadLevel(state, next);
  });
}

function setupInterface(state, canvas) {
  buildPartTools(state);
  buildLevelTabs(state);
  bindPointer(state, canvas);
  bindKeyboard(state);
  bindButtons(state);
  applyAllowedParts(state);
  selectTool(state, 'beam');
}
