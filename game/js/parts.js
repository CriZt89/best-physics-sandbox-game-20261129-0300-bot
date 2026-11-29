/* SKYFORGE YARD — buildable parts.
 * One job: turn a toolbar choice into points and links in the world, and
 * know each part's price, icon and label. Nothing here steps physics. */
'use strict';

/* The build catalogue, in toolbar order. `drag` parts are drawn with a
 * mouse drag (start point to end point); `click` parts spawn at the click. */
const PART_CATALOG = [
  { id: 'beam',    label: 'Beam',    icon: '▬', cost: 1, mode: 'drag', hint: 'Drag to draw a wooden beam. It snaps to glowing joints.' },
  { id: 'plank',   label: 'Plank',   icon: '▭', cost: 2, mode: 'drag', hint: 'Drag to draw a long steel plank. Strong, heavy, pricey.' },
  { id: 'rope',    label: 'Rope',    icon: '∿', cost: 1, mode: 'drag', hint: 'Drag to hang a rope. Flexible — it only pulls, never pushes.' },
  { id: 'wheel',   label: 'Wheel',   icon: '◉', cost: 2, mode: 'click', hint: 'Click to drop a wheel. Wheels roll and carry weight.' },
  { id: 'balloon', label: 'Balloon', icon: '🎈', cost: 3, mode: 'click', hint: 'Click to tie on a balloon. It lifts whatever it is tied to.' },
  { id: 'rocket',  label: 'Rocket',  icon: '🚀', cost: 3, mode: 'click', hint: 'Click to bolt on a rocket. It fires when you press TEST.' },
  { id: 'crate',   label: 'Crate',   icon: '▣', cost: 2, mode: 'click', hint: 'Click to drop a heavy crate. Ballast, cargo, or a wrecking ball.' },
  { id: 'cart',    label: 'Cart',    icon: '🛒', cost: 5, mode: 'click', hint: 'Click to spawn a drive cart. Press TEST to roll it.' },
  { id: 'pin',     label: 'Pin',     icon: '📌', cost: 0, mode: 'click', hint: 'Click a joint to pin it to the sky. Click again to unpin.' },
  { id: 'eraser',  label: 'Eraser',  icon: '⌫', cost: 0, mode: 'click', hint: 'Click a part to remove it. Your budget comes back.' },
  { id: 'hand',    label: 'Hand',    icon: '✋', cost: 0, mode: 'drag', hint: 'Drag a joint to shove your build around. Great for testing.' }
];

const PART_BY_ID = {};
for (const p of PART_CATALOG) PART_BY_ID[p.id] = p;

/* Find an existing free joint near (x, y) so new parts connect to the build
 * instead of floating beside it. Returns null when nothing is close. */
function findNearbyJoint(world, x, y, radius) {
  let best = null, bestD = radius;
  for (const p of world.points) {
    if (p.kind !== 'joint' && p.kind !== 'wheel') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/* A beam/plank/rope between two points. Reuses nearby joints at both ends,
 * so structures join up instead of overlapping. */
function buildSpan(world, partId, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 18) return null;
  const a = findNearbyJoint(world, x1, y1, 16) || addPoint(world, x1, y1, { kind: 'joint', r: 5, mass: 1 });
  const b = findNearbyJoint(world, x2, y2, 16) || addPoint(world, x2, y2, { kind: 'joint', r: 5, mass: 1 });
  if (a === b) return null;
  let opts;
  if (partId === 'plank') opts = { material: 'steel', stiff: 0.97, breakStrain: 0.3 };
  else if (partId === 'rope') opts = { material: 'rope', stiff: 0.55, breakStrain: 0.9 };
  else opts = { material: 'wood', stiff: 0.92, breakStrain: 0.18 };
  const link = addLink(world, a, b, opts);
  link.partId = partId;
  return { points: [a, b], links: [link] };
}

function buildWheel(world, x, y) {
  const w = addPoint(world, x, y, { kind: 'wheel', r: 17, mass: 2.2 });
  w.partId = 'wheel';
  return { points: [w], links: [] };
}

function buildBalloon(world, x, y) {
  const anchor = findNearbyJoint(world, x, y + 46, 20);
  const b = addPoint(world, x, y, { kind: 'balloon', r: 15, mass: 0.55, lift: 1 });
  b.partId = 'balloon';
  const links = [];
  if (anchor) {
    const l = addLink(world, anchor, b, { material: 'rope', stiff: 0.8, breakStrain: 0.8 });
    l.partId = 'rope';
    links.push(l);
  }
  return { points: [b], links: links };
}

function buildRocket(world, x, y) {
  const anchor = findNearbyJoint(world, x, y, 20);
  const r = addPoint(world, x, y, { kind: 'rocket', r: 11, mass: 1.4, fuel: 100, thrust: 2600 });
  r.partId = 'rocket';
  const links = [];
  if (anchor && anchor !== r) {
    const l = addLink(world, anchor, r, { material: 'steel', stiff: 0.95, breakStrain: 0.3 });
    l.partId = 'plank';
    links.push(l);
  }
  return { points: [r], links: links };
}

function buildCrate(world, x, y) {
  const s = 15;
  const pts = [
    addPoint(world, x - s, y - s, { kind: 'joint', r: 4, mass: 0.8 }),
    addPoint(world, x + s, y - s, { kind: 'joint', r: 4, mass: 0.8 }),
    addPoint(world, x + s, y + s, { kind: 'joint', r: 4, mass: 0.8 }),
    addPoint(world, x - s, y + s, { kind: 'joint', r: 4, mass: 0.8 })
  ];
  for (const p of pts) p.partId = 'crate';
  const links = [
    addLink(world, pts[0], pts[1], { material: 'steel', stiff: 0.98, breakStrain: 0.5 }),
    addLink(world, pts[1], pts[2], { material: 'steel', stiff: 0.98, breakStrain: 0.5 }),
    addLink(world, pts[2], pts[3], { material: 'steel', stiff: 0.98, breakStrain: 0.5 }),
    addLink(world, pts[3], pts[0], { material: 'steel', stiff: 0.98, breakStrain: 0.5 }),
    addLink(world, pts[0], pts[2], { material: 'steel', stiff: 0.98, breakStrain: 0.5 }),
    addLink(world, pts[1], pts[3], { material: 'steel', stiff: 0.98, breakStrain: 0.5 })
  ];
  for (const l of links) l.partId = 'crate';
  return { points: pts, links: links };
}

/* A drive cart: two wheels joined to a chassis. Its wheels are the only
 * points the engine's motor pushes, so the cart rolls when TEST is held. */
function buildCart(world, x, y) {
  const w1 = addPoint(world, x - 26, y, { kind: 'wheel', r: 17, mass: 2.2 });
  const w2 = addPoint(world, x + 26, y, { kind: 'wheel', r: 17, mass: 2.2 });
  const c1 = addPoint(world, x - 26, y - 26, { kind: 'joint', r: 5, mass: 1.2 });
  const c2 = addPoint(world, x + 26, y - 26, { kind: 'joint', r: 5, mass: 1.2 });
  for (const p of [w1, w2, c1, c2]) p.partId = 'cart';
  const links = [
    addLink(world, w1, c1, { material: 'steel', stiff: 0.95, breakStrain: 0.35 }),
    addLink(world, w2, c2, { material: 'steel', stiff: 0.95, breakStrain: 0.35 }),
    addLink(world, c1, c2, { material: 'steel', stiff: 0.97, breakStrain: 0.35 }),
    addLink(world, w1, c2, { material: 'steel', stiff: 0.9, breakStrain: 0.35 }),
    addLink(world, w2, c1, { material: 'steel', stiff: 0.9, breakStrain: 0.35 })
  ];
  for (const l of links) l.partId = 'cart';
  return { points: [w1, w2, c1, c2], links: links, cart: true };
}

/* Pin (or unpin) the nearest joint: a pinned point has infinite mass and
 * never moves, so it anchors a whole structure to the sky. */
function togglePin(world, x, y) {
  const p = findNearbyJoint(world, x, y, 22);
  if (!p) return null;
  if (p.invMass === 0) { p.invMass = 1; p.pinned = false; return { points: [p], links: [], unpinned: true }; }
  p.invMass = 0; p.pinned = true;
  return { points: [p], links: [], pinned: true };
}

/* Remove the part under the cursor: the nearest point and every link that
 * touches it, plus whole carts/crates that share its part group. */
function eraseAt(world, x, y) {
  let best = null, bestD = 26;
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD + p.r) { best = p; bestD = d; }
  }
  if (!best) return null;
  const group = best.partId;
  const doomed = new Set();
  if (group === 'cart' || group === 'crate') {
    for (const p of world.points) if (p.partId === group) doomed.add(p);
  } else {
    doomed.add(best);
  }
  /* joints shared by other links survive unless they belong to the group */
  world.links = world.links.filter(function (l) {
    if (doomed.has(l.a) || doomed.has(l.b)) return false;
    return true;
  });
  world.points = world.points.filter(function (p) {
    if (!doomed.has(p)) return true;
    const stillUsed = world.links.some(function (l) { return l.a === p || l.b === p; });
    return stillUsed;
  });
  return { points: Array.from(doomed), links: [] };
}
