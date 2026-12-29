// The Subtitles app on the tablet: language, size, and lining them up by clicking the line you hear.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const signed = n => `${Math.abs(n).toFixed(1)} s ${n > 0 ? 'earlier' : 'later'}`;

/** `subs` does the work, `say(f)` tells what the search found, `ask()` opens the search by title. */
export function subtitlesApp(root, { subs, say, stamp, ask }) {
  const $ = q => root.querySelector(q), pick = $('.track'), size = $('.size'), list = $('.lines'); let key = '', shown = null, free = 0;
  pick.onchange = () => { subs.choose(pick.value); draw(); }; size.onchange = () => subs.resize(size.value);
  $('.other').onclick = () => subs.another(); $('.auto').onclick = () => { subs.lineUp(); draw(); }; $('.title').onclick = ask; $('.undo').onclick = () => subs.sync({ rate: 1, shift: 0, anchor: null });
  for (const b of root.querySelectorAll('[data-by]')) b.onclick = () => { subs.nudge(+b.dataset.by); free = 0; };
  // Looking for a line further away: the list stops following for a while.
  for (const e of ['wheel', 'touchmove', 'pointerdown']) list.addEventListener(e, () => { free = performance.now() + 8000; }, { passive: true });
  function draw() {
    if (!root.offsetParent) return; const f = subs.finds, t = subs.track, cues = subs.current, s = subs.timing, own = subs.isOwn;
    $('.none').hidden = !!(subs.tracks.length || f?.status); $('.none').textContent = !subs.id ? 'Walk into a room first.' : own ? 'No subtitles for this film yet.' : 'YouTube has no captions for this video, or it is not playing yet.';
    $('.choice').hidden = !subs.tracks.length; $('.title').hidden = !own;
    const k = JSON.stringify([subs.tracks.map(q => [q.label, !!q.online]), subs.chosen]); if (k !== key) { key = k; pick.replaceChildren(new Option('Off', ''), ...subs.tracks.map(q => new Option(q.online ? `${q.label}, found online` : q.label, q.label))); pick.value = subs.chosen; }
    size.value = subs.size; $('.other').hidden = !(t?.count > 1) || !!t.online;
    $('.say').textContent = !own ? '' : subs.trouble || (t?.online ? 'Fetching them…' : t?.lang ? `From OpenSubtitles.com, for ${f.title}` : say(f));
    $('.fit').hidden = !cues?.length; if (!cues?.length) { shown = null; return; }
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
  return { show() { free = 0; draw(); } };
}
