/* SKYFORGE YARD — verlet physics engine.
 * One job: move points, solve distance links, and collide circles with the
 * static world. No rendering, no input, no game rules live here. */
'use strict';

const YARD_GRAVITY = 980;      /* px per second squared */
const YARD_SUBSTEPS = 4;       /* physics substeps per fixed tick */
const YARD_ITERATIONS = 4;     /* constraint relaxation passes per substep */
const YARD_DAMPING = 0.999;    /* per-substep velocity retention */
const YARD_FRICTION = 0.99;    /* tangential velocity kept on ground contact */
const BALLOON_LIFT = 6000;     /* balloon lift accel, px per second squared */

function createWorld(width, height) {
  return {
    width: width, height: height,
    gravity: YARD_GRAVITY,
    points: [], links: [], segments: [], particles: [],
    wind: 0, quake: 0, quakeTime: 0, time: 0,
    driving: false, driveDir: 1,
    onBreak: null, onLand: null
  };
}

function addPoint(world, x, y, opts) {
  opts = opts || {};
  const p = {
    x: x, y: y, px: x, py: y,
    invMass: opts.pinned ? 0 : 1 / (opts.mass || 1),
    r: opts.r || 4,
    kind: opts.kind || 'joint',
    angle: opts.angle || 0, spin: 0,
    grounded: false, groundNx: 0, groundNy: -1,
    fuel: opts.fuel || 0,
    lift: opts.lift || 0,
    thrust: opts.thrust || 0,
    on: false,
    id: world.points.length
  };
  world.points.push(p);
  return p;
}

function addLink(world, a, b, opts) {
  opts = opts || {};
  const dx = b.x - a.x, dy = b.y - a.y;
  const l = {
    a: a, b: b,
    rest: Math.sqrt(dx * dx + dy * dy) || 1,
    stiff: (opts.stiff === undefined) ? 0.9 : opts.stiff,
    breakStrain: (opts.breakStrain === undefined) ? 0.6 : opts.breakStrain,
    material: opts.material || 'wood',
    broken: false, strain: 0
  };
  world.links.push(l);
  return l;
}

function addSegment(world, x1, y1, x2, y2, opts) {
  opts = opts || {};
  const s = {
    x1: x1, y1: y1, x2: x2, y2: y2,
    kind: opts.kind || 'ground',
    color: opts.color || '#5d7a4a'
  };
  world.segments.push(s);
  return s;
}

function spawnParticles(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const a = YardRandom.range(0, Math.PI * 2);
    const v = YardRandom.range(speed * 0.3, speed);
    world.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4,
      life: YardRandom.range(0.4, 0.9), maxLife: 0.9,
      size: YardRandom.range(2, 5), color: color
    });
  }
  if (world.particles.length > 420) {
    world.particles.splice(0, world.particles.length - 420);
  }
}

function integratePoint(world, p, dt) {
  if (p.invMass === 0) return;
  const vx = (p.x - p.px) * YARD_DAMPING;
  const vy = (p.y - p.py) * YARD_DAMPING;
  let ax = world.wind;
  let ay = world.gravity;
  const boost = world._driveBoost ? (world._driveBoost.get(p) || 0) : 0;
  ay -= boost;
  if (p.kind === 'balloon') ay -= BALLOON_LIFT; /* helium lift beats gravity hard */
  if (p.kind === 'rocket' && p.on && p.fuel > 0) {
    ay -= p.thrust;
    p.fuel -= dt * 26;
    if (p.fuel <= 0) { p.fuel = 0; p.on = false; }
  }
  if (world.quake > 0) {
    ax += Math.sin(world.time * 29 + p.y * 0.045) * 3200 * world.quake;
  }
  if (world.driving && p.kind === 'wheel' && p.grounded) {
    ax += 700 * world.driveDir; /* cart motor pushes its wheels */
  }
  p.px = p.x; p.py = p.y;
  p.x += vx + ax * dt * dt;
  p.y += vy + ay * dt * dt;
  p.grounded = false;
}

function solveLink(l) {
  if (l.broken) return;
  const a = l.a, b = l.b;
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
  const wsum = a.invMass + b.invMass;
  if (wsum === 0) return;
  const corr = ((d - l.rest) / d) * l.stiff;
  const wa = a.invMass / wsum, wb = b.invMass / wsum;
  a.x += dx * corr * wa; a.y += dy * corr * wa;
  b.x -= dx * corr * wb; b.y -= dy * corr * wb;
  l.strain = Math.abs(d - l.rest) / l.rest;
}

function collidePointWithSegment(world, p, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
  if (s.kind === 'ground') {
    /* A floor is one-sided: nothing ever rests below it. A link can drag a
     * point under the floor line (a rocket bolted to a sinking crate), and
     * the two-sided push would then trap it underneath forever, anchoring
     * the whole build to the ground. So a point overlapping the floor band
     * is always put back on top of it. */
    if (p.y > cy - p.r && p.y <= cy + p.r && p.x >= Math.min(s.x1, s.x2) && p.x <= Math.max(s.x1, s.x2)) {
      const vy = p.y - p.py;
      p.y = cy - p.r;
      p.py = p.y - Math.min(0, vy); /* stop falling, keep rising */
      p.grounded = true;
      if (vy > 260 && world.onLand) world.onLand(p, vy);
    }
    return;
  }
  let nx = p.x - cx, ny = p.y - cy;
  let d = Math.sqrt(nx * nx + ny * ny);
  if (d >= p.r) return;
  /* side from the previous position: a point pushed below the line by its
   * own links is pushed back up instead of tunnelling through the floor */
  let sx = p.px - cx, sy = p.py - cy;
  const sd = Math.sqrt(sx * sx + sy * sy);
  if (sd > 0.0001) { nx = sx / sd; ny = sy / sd; }
  else if (d < 0.0001) { nx = 0; ny = -1; d = 1; }
  else { nx /= d; ny /= d; }
  const push = p.r - d;
  p.x += nx * push; p.y += ny * push;
  /* move the previous position by the same push: the resolution must not
   * turn into velocity, or a wheel hitting a plank's end launches skyward */
  p.px += nx * push; p.py += ny * push;
  /* friction: kill most of the tangential velocity, keep the normal part.
   * Wheels roll (nearly no grip); everything else grips the ground hard,
   * so a tower bends and snaps in a quake instead of sliding away whole. */
  const grip = (p.kind === 'wheel') ? YARD_FRICTION : 0.72;
  const vx = p.x - p.px, vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  const tx = vx - vn * nx, ty = vy - vn * ny;
  p.px = p.x - (vn * nx + tx * grip);
  p.py = p.y - (vn * ny + ty * grip);
  if (ny < -0.5) {
    p.grounded = true; p.groundNx = nx; p.groundNy = ny;
    if (vn < -260 && world.onLand) world.onLand(p, -vn);
  }
}

/* Wheels, balloons and rockets roll and rest on beams, not just on the
 * static ground: a link is a thin solid bar for any big circle that is not
 * one of its own endpoints. Ropes are too slack to stand on. */
function collidePointWithLink(world, p, l) {
  if (l.broken || l.material === 'rope') return;
  if (l.a === p || l.b === p) return;
  const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - l.a.x) * dx + (p.y - l.a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = l.a.x + dx * t, cy = l.a.y + dy * t;
  let nx = p.x - cx, ny = p.y - cy;
  let d = Math.sqrt(nx * nx + ny * ny);
  const min = p.r + 3; /* link half-thickness */
  if (d >= min) return;
  /* side from the previous position, so a wheel stays on the side of the
   * beam it approached from instead of popping through it */
  let sx = p.px - cx, sy = p.py - cy;
  const sd = Math.sqrt(sx * sx + sy * sy);
  if (sd > 0.0001) { nx = sx / sd; ny = sy / sd; }
  else if (d < 0.0001) { nx = 0; ny = -1; d = 1; }
  else { nx /= d; ny /= d; }
  const push = min - d;
  p.x += nx * push; p.y += ny * push;
  /* move the previous position by the same push, so the resolution does not
   * turn into velocity (see collidePointWithSegment) */
  p.px += nx * push; p.py += ny * push;
  const grip = (p.kind === 'wheel') ? YARD_FRICTION : 0.72;
  const vx = p.x - p.px, vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  const tx = vx - vn * nx, ty = vy - vn * ny;
  p.px = p.x - (vn * nx + tx * grip);
  p.py = p.y - (vn * ny + ty * grip);
  if (ny < -0.5) { p.grounded = true; p.groundNx = nx; p.groundNy = ny; }
}

function collideCircles(world) {
  const pts = world.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (a.r < 9 || a.invMass === 0) continue;
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (b.r < 9) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 0.0001) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      const wsum = a.invMass + b.invMass;
      if (wsum === 0) continue;
      a.x -= nx * push * (a.invMass / wsum);
      a.y -= ny * push * (a.invMass / wsum);
      b.x += nx * push * (b.invMass / wsum);
      b.y += ny * push * (b.invMass / wsum);
    }
  }
}

/* One full collision pass: points against the static segments and the
 * built links, the world bounds, and each other. */
function collideAll(world) {
  for (const p of world.points) {
    for (const seg of world.segments) collidePointWithSegment(world, p, seg);
    if (p.r >= 9) {
      for (const l of world.links) collidePointWithLink(world, p, l);
    }
    if (p.x < p.r) p.x = p.r;
    if (p.x > world.width - p.r) p.x = world.width - p.r;
    if (p.y < p.r) p.y = p.r;
    if (p.y > world.height - p.r) { p.y = world.height - p.r; p.grounded = true; }
  }
  collideCircles(world);
}

function stepWorld(world, dt) {
  /* buoyancy / thrust transfer: a balloon's lift and a rocket's thrust act
   * on the part they are tied to, not just on their own point. A verlet
   * rope only passes along position corrections, so a balloon tied to a
   * heavy crate on the ground would hover at the taut point forever and
   * never lift it; passing most of the force straight to the anchor fixes
   * that, and the rope still carries the rest. */
  const driveBoost = new Map();
  for (const l of world.links) {
    if (l.broken) continue;
    for (let e = 0; e < 2; e++) {
      const drv = e === 0 ? l.a : l.b;
      const anchor = e === 0 ? l.b : l.a;
      let accel = 0;
      if (drv.kind === 'balloon') accel = BALLOON_LIFT;
      else if (drv.kind === 'rocket' && drv.on && drv.fuel > 0) accel = drv.thrust;
      if (!accel || anchor.invMass === 0) continue;
      const force = accel * (1 / drv.invMass);
      const boost = (force / (1 / anchor.invMass)) * 0.6;
      driveBoost.set(anchor, (driveBoost.get(anchor) || 0) + boost);
    }
  }
  world._driveBoost = driveBoost;
  const sub = dt / YARD_SUBSTEPS;
  for (let s = 0; s < YARD_SUBSTEPS; s++) {
    world.time += sub;
    if (world.quake > 0) {
      world.quakeTime += sub;
      if (world.quakeTime > 3.2) { world.quake = 0; world.quakeTime = 0; }
    }
    for (const p of world.points) integratePoint(world, p, sub);
    /* collide twice per substep: once after integration, once after the
     * constraints. A link can drag a point through the floor during the
     * solve, and a single pass afterwards cannot tell which side of the
     * floor it started on — the first pass makes sure no point ever starts
     * a substep on the wrong side. */
    collideAll(world);
    for (let it = 0; it < YARD_ITERATIONS; it++) {
      for (const l of world.links) solveLink(l);
    }
    /* snap check after solving */
    for (const l of world.links) {
      if (!l.broken && l.strain > l.breakStrain) {
        l.broken = true;
        const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
        spawnParticles(world, mx, my, 10, l.material === 'steel' ? '#c8d4de' : '#c98a2e', 160);
        if (world.onBreak) world.onBreak(l, mx, my);
      }
    }
    collideAll(world);
  }
  /* wheel rolling angle + rocket flame + particle ageing */
  for (const p of world.points) {
    if (p.kind === 'wheel') {
      const vx = p.x - p.px;
      p.angle += (vx / Math.max(p.r, 1)) * 0.9;
    }
    if (p.kind === 'rocket' && p.on && p.fuel > 0) {
      spawnParticles(world, p.x, p.y + p.r + 2, 2, '#ff8c42', 120);
    }
  }
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 500 * dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
}
