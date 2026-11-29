/* SKYFORGE YARD — canvas renderer.
 * One job: draw the world, the parts, the effects and the in-canvas
 * overlays. It reads state; it never changes physics or game rules. */
'use strict';

function drawSky(ctx, world, state) {
  const g = ctx.createLinearGradient(0, 0, 0, YARD_HEIGHT);
  g.addColorStop(0, '#7ec3e8');
  g.addColorStop(0.55, '#a8d8ef');
  g.addColorStop(1, '#e8f3d8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, YARD_WIDTH, YARD_HEIGHT);
  /* sun */
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(1120, 90, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
  ctx.beginPath(); ctx.arc(1120, 90, 62, 0, Math.PI * 2); ctx.fill();
  /* clouds: seeded positions, same every level load */
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const c of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.w, c.h, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.6, c.y + 6, c.w * 0.7, c.h * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  /* distant hills */
  ctx.fillStyle = '#8fb573';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(220, 540, 480, 628);
  ctx.quadraticCurveTo(760, 700, 1000, 600);
  ctx.quadraticCurveTo(1160, 560, 1280, 620);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
  ctx.closePath(); ctx.fill();
}

function drawSegments(ctx, world, state) {
  for (const s of world.segments) {
    ctx.strokeStyle = s.color;
    ctx.lineCap = 'round';
    if (s.kind === 'ground') {
      ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      ctx.strokeStyle = '#6da34f';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1 - 8); ctx.lineTo(s.x2, s.y2 - 8); ctx.stroke();
      /* grass tufts */
      ctx.strokeStyle = '#4e7d33';
      ctx.lineWidth = 2;
      for (let x = Math.min(s.x1, s.x2) + 14; x < Math.max(s.x1, s.x2); x += 46) {
        ctx.beginPath();
        ctx.moveTo(x, s.y1 - 8); ctx.lineTo(x - 3, s.y1 - 18);
        ctx.moveTo(x + 6, s.y1 - 8); ctx.lineTo(x + 9, s.y1 - 17);
        ctx.stroke();
      }
    } else if (s.kind === 'beamline') {
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      ctx.fillStyle = '#5a3d08';
      for (let x = s.x1 + 40; x < s.x2; x += 80) {
        ctx.beginPath(); ctx.arc(x, s.y1, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    }
  }
}

function drawHeightLine(ctx, state) {
  if (!state.heightLine) return;
  const y = state.heightLine;
  ctx.save();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 10]);
  ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(1220, y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7a5a00';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('★ BUILD PAST THIS GOLD LINE ★', 420, y - 12);
  ctx.restore();
}

function drawFlag(ctx, state) {
  const f = state.flag;
  if (!f) return;
  const wave = Math.sin(state.world.time * 5) * 6;
  ctx.strokeStyle = '#5a3d08';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x, f.y - 74); ctx.stroke();
  ctx.fillStyle = '#e8483f';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 74);
  ctx.quadraticCurveTo(f.x + 26, f.y - 68 + wave, f.x + 48, f.y - 62 + wave);
  ctx.lineTo(f.x, f.y - 48);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('FLAG', f.x + 6, f.y - 52 + wave * 0.4);
}

function linkColor(l) {
  const stress = Math.min(1, l.strain / Math.max(l.breakStrain, 0.01));
  if (stress > 0.55) {
    /* glowing red as it nears the snap point */
    const r = 232, g = Math.round(90 + 90 * (1 - stress)), b = 40;
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  if (l.material === 'steel') return '#8d9aa8';
  if (l.material === 'rope') return '#a9803e';
  if (l.material === 'crate') return '#6b4a1f';
  return '#b07a35';
}

function drawLinks(ctx, world) {
  for (const l of world.links) {
    if (l.broken) continue;
    ctx.strokeStyle = linkColor(l);
    ctx.lineCap = 'round';
    if (l.material === 'rope') {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2 + 7;
      ctx.moveTo(l.a.x, l.a.y);
      ctx.quadraticCurveTo(mx, my, l.b.x, l.b.y);
      ctx.stroke();
    } else if (l.material === 'steel') {
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y - 2); ctx.lineTo(l.b.x, l.b.y - 2); ctx.stroke();
    } else {
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
      /* wood grain */
      ctx.strokeStyle = 'rgba(90, 55, 10, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y + 2); ctx.lineTo(l.b.x, l.b.y + 2); ctx.stroke();
    }
    /* bolts at the joints of rigid links */
    if (l.material !== 'rope') {
      ctx.fillStyle = '#3d2c10';
      ctx.beginPath(); ctx.arc(l.a.x, l.a.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(l.b.x, l.b.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCrateFills(ctx, world) {
  const crates = world.points.filter(function (p) { return p.partId === 'crate'; });
  const seen = new Set();
  for (const p of crates) {
    if (seen.has(p)) continue;
    const group = crates.filter(function (q) {
      return Math.hypot(q.x - p.x, q.y - p.y) < 70;
    });
    for (const q of group) seen.add(q);
    if (group.length < 4) continue;
    let cx = 0, cy = 0;
    for (const q of group) { cx += q.x; cy += q.y; }
    cx /= group.length; cy /= group.length;
    const sorted = group.slice().sort(function (a, b) {
      return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
    });
    ctx.fillStyle = 'rgba(176, 122, 53, 0.85)';
    ctx.strokeStyle = '#5a3d08';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sorted[0].x, sorted[0].y);
    for (let i = 1; i < sorted.length; i++) ctx.lineTo(sorted[i].x, sorted[i].y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90, 61, 8, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sorted[0].x, sorted[0].y); ctx.lineTo(sorted[2].x, sorted[2].y);
    ctx.moveTo(sorted[1].x, sorted[1].y); ctx.lineTo(sorted[3].x, sorted[3].y);
    ctx.stroke();
  }
}

function drawPoints(ctx, world) {
  for (const p of world.points) {
    if (p.kind === 'wheel') {
      ctx.fillStyle = '#22262b';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8d4de';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#22262b';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = p.angle + i * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 3), p.y + Math.sin(a) * (p.r - 3));
        ctx.stroke();
      }
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'balloon') {
      ctx.strokeStyle = '#a9803e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y + 14); ctx.lineTo(p.x, p.y + 34); ctx.stroke();
      const grad = ctx.createRadialGradient(p.x - 5, p.y - 7, 2, p.x, p.y, 17);
      grad.addColorStop(0, '#ff9d9d');
      grad.addColorStop(1, '#d92b2b');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 15, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 16); ctx.lineTo(p.x + 4, p.y + 16); ctx.lineTo(p.x, p.y + 22); ctx.closePath(); ctx.fill();
    } else if (p.kind === 'rocket') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#dfe6ec';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(8, 4); ctx.lineTo(6, 12); ctx.lineTo(-6, 12); ctx.lineTo(-8, 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8483f';
      ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-14, 12); ctx.lineTo(-6, 10); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(14, 12); ctx.lineTo(6, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e7d46';
      ctx.beginPath(); ctx.arc(0, -2, 3.5, 0, Math.PI * 2); ctx.fill();
      if (p.on && p.fuel > 0) {
        const fl = 14 + Math.sin(world.time * 40) * 6;
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.moveTo(-5, 12); ctx.lineTo(0, 12 + fl); ctx.lineTo(5, 12);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.moveTo(-3, 12); ctx.lineTo(0, 12 + fl * 0.6); ctx.lineTo(3, 12);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      if (p.fuel > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(p.x - 12, p.y + 18, 24, 4);
        ctx.fillStyle = '#ffb347';
        ctx.fillRect(p.x - 12, p.y + 18, 24 * (p.fuel / 100), 4);
      }
    } else if (p.kind === 'joint') {
      if (p.invMass === 0) {
        /* pinned joint: brass anchor ring */
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#5a3d08';
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawDragPreview(ctx, state) {
  const d = state.drag;
  if (!d || !d.active) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(d.x1, d.y1); ctx.lineTo(d.x2, d.y2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(d.x1, d.y1, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(d.x2, d.y2, 6, 0, Math.PI * 2); ctx.fill();
  const len = Math.round(Math.hypot(d.x2 - d.x1, d.y2 - d.y1));
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText(len + 'px', (d.x1 + d.x2) / 2 + 10, (d.y1 + d.y2) / 2 - 8);
  ctx.restore();
}

function drawSnapHint(ctx, state) {
  if (!state.hoverJoint) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(state.hoverJoint.x, state.hoverJoint.y, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawOverlays(ctx, state) {
  const world = state.world;
  ctx.save();
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  if (world.driving) {
    ctx.fillStyle = 'rgba(46, 125, 70, 0.9)';
    ctx.fillRect(14, 14, 150, 34);
    ctx.fillStyle = '#fff';
    ctx.fillText('▶ TESTING…', 24, 38);
  }
  if (world.quake > 0) {
    ctx.fillStyle = 'rgba(179, 84, 30, 0.9)';
    ctx.fillRect(14, 56, 150, 34);
    ctx.fillStyle = '#fff';
    ctx.fillText('〰 QUAKE!', 24, 80);
  }
  if (state.level.id !== 'sandbox') {
    ctx.fillStyle = 'rgba(16, 28, 40, 0.75)';
    ctx.fillRect(14, YARD_HEIGHT - 46, 470, 32);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillText(state.level.goalText, 24, YARD_HEIGHT - 24);
  }
  ctx.restore();
}

function renderGame(ctx, state) {
  const world = state.world;
  ctx.clearRect(0, 0, YARD_WIDTH, YARD_HEIGHT);
  drawSky(ctx, world, state);
  drawSegments(ctx, world, state);
  drawHeightLine(ctx, state);
  drawFlag(ctx, state);
  drawLinks(ctx, world);
  drawCrateFills(ctx, world);
  drawPoints(ctx, world);
  drawParticles(ctx, world);
  drawDragPreview(ctx, state);
  drawSnapHint(ctx, state);
  drawOverlays(ctx, state);
}
