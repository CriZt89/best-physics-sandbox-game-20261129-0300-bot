/* SKYFORGE YARD — deterministic demo scenes for screenshots.
 * One job: build a fixed, good-looking scene for a named shot and step it a
 * fixed number of ticks, so the same URL always renders the same picture.
 * Used only when the page loads with ?demo=<name>. No clocks, no Math.random:
 * every jitter comes from YardRandom, reseeded by the level load. */
'use strict';

/* Build the scene, then advance it `steps` fixed ticks of 1/60 s.
 * `drive` holds the TEST button down for the whole run (cart rolls,
 * rockets fire). Returns nothing; the game renders once afterwards. */
function runDemoShot(state, name) {
  const world = state.world;
  const step = function stepOnce() { stepWorld(world, 1 / 60); };

  if (name === 'bridge') {
    /* Level 1: one long steel deck plank pinned to both cliffs (a single
     * rigid span — no middle joints to sag), with a triangular truss hung
     * below it. The cart rolls straight across the plank. */
    const deck = buildSpan(world, 'plank', 470, 620, 730, 620);
    deck.points[0].invMass = 0; deck.points[0].pinned = true;
    deck.points[1].invMass = 0; deck.points[1].pinned = true;
    buildSpan(world, 'beam', 470, 620, 520, 664);
    buildSpan(world, 'beam', 520, 664, 680, 664);
    buildSpan(world, 'beam', 680, 664, 730, 620);
    setDriving(state, true);
    for (let i = 0; i < 205; i++) step();
    /* leave TEST on so the shot shows the cart mid-crossing, testing */
    state.partsUsed = 4; state.spent = 5;
  } else if (name === 'collapse') {
    /* Level 2: a tall tower with NO diagonal bracing — a stack of open
     * rectangles — then the quake racks it and it topples. */
    let y = 636;
    for (let storey = 0; storey < 7; storey++) {
      const w = 46 - storey * 4;
      buildSpan(world, 'beam', 640 - w, y, 640 + w, y);
      buildSpan(world, 'beam', 640 - w, y, 640 - w + 10, y - 62);
      buildSpan(world, 'beam', 640 + w, y, 640 + w - 10, y - 62);
      buildSpan(world, 'beam', 640 - w + 10, y - 62, 640 + w - 10, y - 62);
      y -= 62;
    }
    buildCrate(world, 640, y - 10);
    for (let i = 0; i < 40; i++) step();
    startQuake(state);
    for (let i = 0; i < 150; i++) step();
    state.partsUsed = 29; state.spent = 30;
  } else if (name === 'flight') {
    /* Level 3: crate lifted by two balloons and a rocket, mid-flight. */
    buildBalloon(world, 625, 555);
    buildBalloon(world, 655, 555);
    buildRocket(world, 640, 650);
    setDriving(state, true);
    for (let i = 0; i < 62; i++) step();
    /* leave TEST on: rockets still firing, crate mid-flight near the flag */
    state.partsUsed = 3; state.spent = 9;
  } else if (name === 'build') {
    /* Sandbox: a swing pinned to the high beam, a cart, and a balloon rig
     * lifting a crate — all built, mid-motion. */
    const hang1 = buildSpan(world, 'beam', 300, 132, 300, 300);
    const hang2 = buildSpan(world, 'beam', 420, 132, 420, 300);
    hang1.points[0].invMass = 0; hang1.points[0].pinned = true;
    hang2.points[0].invMass = 0; hang2.points[0].pinned = true;
    buildSpan(world, 'plank', 300, 300, 420, 300);
    buildCrate(world, 360, 272);
    buildCart(world, 820, 636);
    buildBalloon(world, 980, 560);
    buildBalloon(world, 1030, 560);
    buildCrate(world, 1005, 620);
    for (let i = 0; i < 55; i++) step();
    state.partsUsed = 7; state.spent = 17;
  }
  state.demoShot = name;
  state.demoDone = true;
  updateStatusBar(state);
}
