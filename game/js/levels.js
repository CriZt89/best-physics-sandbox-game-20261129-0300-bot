/* SKYFORGE YARD — levels and goals.
 * One job: describe each level's terrain, flag, budget, allowed parts and
 * win condition. The engine and the renderer never hard-code a level. */
'use strict';

const YARD_WIDTH = 1280;
const YARD_HEIGHT = 720;

const LEVELS = [
  {
    id: 'gap',
    name: '1 · CROSS THE GAP',
    short: 'Gap',
    goalTitle: 'CROSS THE GAP',
    goalText: 'Build a bridge, then drive the cart to the flag!',
    goalSub: 'Bridge the 260px chasm. The cart rolls when you press TEST / DRIVE.',
    budget: 40,
    allowed: ['beam', 'plank', 'rope', 'wheel', 'balloon', 'rocket', 'crate', 'cart', 'pin', 'eraser', 'hand'],
    build: function buildGap(world) {
      /* left cliff, right cliff, chasm between them */
      addSegment(world, -20, 620, 470, 620, { kind: 'ground' });
      addSegment(world, 730, 620, 1300, 620, { kind: 'ground' });
      addSegment(world, -20, 620, -20, 740, { kind: 'wall' });
      addSegment(world, 1300, 620, 1300, 740, { kind: 'wall' });
      /* a starter cart on the left cliff, and the flag on the right */
      buildCart(world, 300, 596);
      return { flag: { x: 1120, y: 620 }, cartStart: { x: 300, y: 596 } };
    },
    checkWin: function checkGap(state) {
      /* the cart counts as arrived when either wheel is near the flag */
      for (const p of state.world.points) {
        if (p.kind === 'wheel' && p.partId === 'cart' && Math.hypot(p.x - state.flag.x, p.y - state.flag.y) < 95) return true;
      }
      return false;
    }
  },
  {
    id: 'tower',
    name: '2 · QUAKE TOWER',
    short: 'Tower',
    goalTitle: 'QUAKE TOWER',
    goalText: 'Build a tower past the GOLD LINE, then survive the quake!',
    goalSub: 'Press QUAKE when your tower is tall enough. Survive 8 seconds.',
    budget: 46,
    allowed: ['beam', 'plank', 'rope', 'wheel', 'balloon', 'rocket', 'crate', 'cart', 'pin', 'eraser', 'hand'],
    build: function buildTower(world) {
      addSegment(world, -20, 640, 1300, 640, { kind: 'ground' });
      addSegment(world, -20, 640, -20, 740, { kind: 'wall' });
      addSegment(world, 1300, 640, 1300, 740, { kind: 'wall' });
      /* a seed platform to build on */
      buildSpan(world, 'plank', 560, 636, 720, 636);
      return { flag: { x: 640, y: 300 }, heightLine: 300, cartStart: null };
    },
    checkWin: function checkTower(state) {
      if (!state.quakeSurvived) return false;
      /* some built joint must stand above the gold line after the quake */
      for (const p of state.world.points) {
        if (p.y < 300 && p.x > 480 && p.x < 800 && p.partId) return true;
      }
      return false;
    }
  },
  {
    id: 'lift',
    name: '3 · SKY LIFT',
    short: 'Sky Lift',
    goalTitle: 'SKY LIFT',
    goalText: 'Lift the crate up to the sky flag with balloons and rockets!',
    goalSub: 'Tie balloons to the crate, or bolt on rockets — then press TEST.',
    budget: 44,
    allowed: ['beam', 'plank', 'rope', 'wheel', 'balloon', 'rocket', 'crate', 'cart', 'pin', 'eraser', 'hand'],
    build: function buildLift(world) {
      addSegment(world, -20, 660, 1300, 660, { kind: 'ground' });
      addSegment(world, -20, 660, -20, 740, { kind: 'wall' });
      addSegment(world, 1300, 660, 1300, 740, { kind: 'wall' });
      /* the payload crate, sitting on the ground */
      buildCrate(world, 640, 628);
      return { flag: { x: 640, y: 150 }, cartStart: null };
    },
    checkWin: function checkLift(state) {
      /* the crate counts when its centre rises to the flag's height */
      let sx = 0, sy = 0, n = 0;
      for (const p of state.world.points) {
        if (p.partId === 'crate') { sx += p.x; sy += p.y; n++; }
      }
      if (!n) return false;
      return (sy / n) < 190 && Math.abs(sx / n - state.flag.x) < 170;
    }
  },
  {
    id: 'sandbox',
    name: '4 · FREE SANDBOX',
    short: 'Sandbox',
    goalTitle: 'FREE SANDBOX',
    goalText: 'No goal, no budget — build anything and break it!',
    goalSub: 'Try a swing, a catapult, a flying machine. TEST fires rockets.',
    budget: 999,
    allowed: ['beam', 'plank', 'rope', 'wheel', 'balloon', 'rocket', 'crate', 'cart', 'pin', 'eraser', 'hand'],
    build: function buildSandbox(world) {
      addSegment(world, -20, 660, 1300, 660, { kind: 'ground' });
      addSegment(world, -20, 660, -20, 740, { kind: 'wall' });
      addSegment(world, 1300, 660, 1300, 740, { kind: 'wall' });
      /* a high anchor beam to hang things from */
      addSegment(world, 120, 130, 1160, 130, { kind: 'beamline', color: '#7a5a34' });
      return { flag: null, cartStart: null };
    },
    checkWin: function checkSandbox() { return false; }
  }
];

function levelById(id) {
  for (const l of LEVELS) if (l.id === id) return l;
  return LEVELS[0];
}
