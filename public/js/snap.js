// Lining things up in the level editor. Only sums, in metres of the room: boxes are { min, max, straight }, with three numbers
// each; `straight` is false for a thing at an angle, of which only the middle says something.
const FAR = 4, mid = (b, k) => (b.min[k] + b.max[k]) / 2, gap = (a, b, k) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k]);

/** How far to shift `me` so that it lines up with something in `others`: a list of { axis, d, lines }, at most one for each of
 *  `axes`. `plane` holds the two directions of the floor or the wall it is on. `reach` is how near it has to be already. */
export function snaps(me, others, axes, plane, reach) {
  const found = [];
  for (const axis of axes) {
    const cross = plane.filter(k => k !== axis), away = b => Math.max(...cross.map(k => gap(me, b, k))), size = me.max[axis] - me.min[axis]; let best = null;
    const offer = (d, far, mark) => { const score = Math.abs(d) + Math.max(0, far) * .01; if (Math.abs(d) <= reach && (!best || score < best.score - 1e-6)) best = { axis, d, score, mark }; };
    for (const b of others) {
      const far = away(b); if (far > FAR) continue; offer(mid(b, axis) - mid(me, axis), far, { to: b, at: mid(b, axis) }); if (!me.straight || !b.straight) continue;
      for (const e of ['min', 'max']) offer(b[e][axis] - me[e][axis], far, { to: b, at: b[e][axis] });
      if (far < .05) { offer(b.max[axis] - me.min[axis], far, { to: b, at: b.max[axis] }); offer(b.min[axis] - me.max[axis], far, { to: b, at: b.min[axis] }); }
    }
    // The same distance as between two neighbours in the same row, or exactly halfway between them.
    if (me.straight) {
      const row = others.filter(b => b.straight && away(b) < 0).sort((a, b) => a.min[axis] - b.min[axis]);
      for (let i = 1; i < row.length; i++) {
        const a = row[i - 1], b = row[i], open = b.min[axis] - a.max[axis]; if (open < .02 || open > FAR) continue; const [x0, x1, y0, y1] = [a.min[axis], a.max[axis], b.min[axis], b.max[axis]];
        offer(y1 + open - me.min[axis], 0, { spans: [[x1, y0], [y1, y1 + open]] }); offer(x0 - open - me.max[axis], 0, { spans: [[x0 - open, x0], [x1, y0]] });
        if (size < open) { const free = (open - size) / 2; offer((x1 + y0) / 2 - mid(me, axis), 0, { spans: [[x1, x1 + free], [y0 - free, y0]] }); }
      }
    }
    if (best) found.push(best);
  }
  // The lines to draw, from where it ends up.
  const here = [0, 1, 2].map(k => mid(me, k) + (found.find(f => f.axis === k)?.d || 0)); if (!plane.includes(1)) here[1] = me.min[1] + (found.find(f => f.axis === 1)?.d || 0) + .02;
  return found.map(({ axis, d, mark }) => {
    const put = (p, v) => { const q = [...p]; q[axis] = v; return q; }; if (mark.spans) return { axis, d, lines: mark.spans.map(s => s.map(v => put(here, v))) };
    const there = here.map((v, k) => k !== axis && (plane.includes(k) || axis === 1) ? mid(mark.to, k) : v); return { axis, d, lines: [[put(here, mark.at), put(there, mark.at)]] };
  });
}
