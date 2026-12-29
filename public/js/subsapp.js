// Subtitles between the controls of the film: language and size, a little earlier or later, and one step deeper the lines, to click the one you hear.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const signed = n => `${Math.abs(n).toFixed(1)} s ${n > 0 ? 'earlier' : 'later'}`;

/** `root` is the Queue app, `quick` the short version on the home screen. `subs` does the work, `say(f)` tells what the search found,
    `ask()` opens the search by title, `closed()` hears that the queue is back in sight. */
export function subtitleControls(root, quick, { subs, say, stamp, ask, closed }) {
  const $ = q => root.querySelector(q), picks = [$('.track'), quick.querySelector('.track')], size = $('.size'), list = $('.lines'); let key = '', shown = null, free = 0;
  const deep = () => root.classList.contains('fitting'), open = on => { if (deep() === on) return; root.classList.toggle('fitting', on); free = 0; if (!on) closed(); };
  for (const p of picks) p.onchange = () => { subs.choose(p.value); draw(); };
  $('.more').onclick = () => { open(!deep()); draw(); }; size.onchange = () => subs.resize(size.value);
  $('.other').onclick = () => subs.another(); $('.auto').onclick = () => { subs.lineUp(); draw(); }; $('.title').onclick = ask; $('.undo').onclick = () => subs.sync({ rate: 1, shift: 0, anchor: null });
  for (const b of root.querySelectorAll('[data-by]')) b.onclick = () => { subs.nudge(+b.dataset.by); free = 0; };
  // Looking for a line further away: the list stops following for a while.
  for (const e of ['wheel', 'touchmove', 'pointerdown']) list.addEventListener(e, () => { free = performance.now() + 8000; }, { passive: true });
  function draw() {
    if (!root.offsetParent && !quick.parentElement.offsetParent) return; const f = subs.finds, t = subs.track, cues = subs.current, s = subs.timing, own = subs.isOwn;
    const news = !own ? '' : subs.trouble || (t?.online ? 'Fetching them…' : t?.lang ? `From OpenSubtitles.com, for ${f.title}` : say(f)), any = subs.tracks.length > 0, lines = !!cues?.length;
    quick.hidden = !any; quick.querySelector('button').hidden = !lines; for (const p of picks) p.hidden = !any; size.hidden = !any; if (!any || !own) open(false); const inside = deep();
    $('.more').hidden = !lines && !inside; $('.more').textContent = inside ? 'Back to the queue' : subs.busy !== null ? `Lining up, ${Math.round(subs.busy * 100)}%` : 'Line up'; for (const b of root.querySelectorAll('.choice [data-by]')) b.hidden = !lines;
    $('.none').hidden = any || !!news; $('.none').textContent = own ? 'None for this film yet.' : 'YouTube has none for this video, or it is not playing yet.'; $('.title').hidden = !own;
    const k = JSON.stringify([subs.tracks.map(q => [q.label, !!q.online]), subs.chosen]); if (k !== key) { key = k; for (const p of picks) { p.replaceChildren(new Option('Off', ''), ...subs.tracks.map(q => new Option(q.online ? `${q.label}, found online` : q.label, q.label))); p.value = subs.chosen; } }
    size.value = subs.size; $('.other').hidden = !(t?.count > 1) || !!t.online;
    $('.say').textContent = news; $('.extra').hidden = lines && !inside && !subs.trouble && !t?.online || !news && $('.other').hidden && !own; if (!lines) { shown = null; list.replaceChildren(); } if (!inside) return;
    for (const e of root.querySelectorAll('.fit .line > *')) e.hidden = !lines; if (!lines) return;
    $('.auto').hidden = !subs.canListen; $('.auto').disabled = subs.busy !== null; $('.undo').hidden = !s.by;
    $('.state').textContent = subs.busy !== null ? `Listening to the film to line them up: ${Math.round(subs.busy * 100)}%` : subs.unsure ? 'Listening did not give a clear answer. Click the line you hear.'
      : s.by ? `${s.by === 'auto' ? 'Lined up by listening to the film' : `Lined up by ${s.by}`}${Math.abs(subs.moved) >= .05 ? `, now ${signed(subs.moved)}` : ''}` : t?.exact && !s.by && !t.taken ? 'Made for this very file, so they should fit.' : 'Not lined up yet.';
    if (shown !== cues) { shown = cues; list.replaceChildren(...cues.map(c => make('li', {}, make('button', { type: 'button', onclick: () => { subs.heard(c); free = 0; draw(); } }, make('time'), make('span', { textContent: c[2].replace(/\n/g, ' ') }))))); list.stamped = null; }
    const id = `${s.rate} ${s.shift}`; if (list.stamped !== id) { list.stamped = id; [...list.children].forEach((li, i) => { li.querySelector('time').textContent = stamp(Math.max(0, (cues[i][0] - s.shift) / s.rate)); }); }
    const at = subs.time; let i = cues.findIndex(c => c[1] > at); if (i < 0) i = cues.length - 1; const li = list.children[i], old = list.querySelector('.now');
    if (old !== li) { old?.classList.remove('now', 'on'); li.classList.add('now'); } li.classList.toggle('on', cues[i][0] <= at);
    if (performance.now() > free) { const top = li.offsetTop - list.offsetTop - list.clientHeight / 2 + li.offsetHeight / 2; if (Math.abs(list.scrollTop - top) > 3) list.scrollTop = top; }
  }
  setInterval(draw, 150);
  return { show(fit) { open(!!fit); free = 0; draw(); } };
}
