// Lobbies: the choice on the front page, the votes, and who decides in the lobby you are in.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const OPEN = { matinee: 'Matinee', lateshow: 'Late Show' };
const REFUSED = {
  missing: 'There is no lobby with that code. Check it with whoever sent it, or make a new lobby.', full: 'That lobby is full. Try again later, or make a lobby of your own.',
  removed: 'You were removed from that lobby.', busy: 'RowSix has too many lobbies right now. Try again in a minute.', away: 'RowSix did not answer. Try again in a moment.',
};
export const RULES = {
  all: ['Everybody', 'Everybody can pause, skip and change the queue.'], vote: ['By vote', 'Pausing, skipping and changing the queue go by vote. Everybody can add films to the end.'], host: ['Only the host', 'Only the host pauses, skips and changes the queue. Everybody can add films to the end.'],
};
/** A code however somebody typed it. */
const tidyCode = t => { t = t.replace(/[\s-]/g, ''); return Object.hasOwn(OPEN, t.toLowerCase()) ? t.toLowerCase() : t.toUpperCase().slice(0, 24); };

/** This browser, so that a host stays host after a reload and nobody votes twice. */
export function browserToken(store) {
  let t = store.get('browser', ''); if (/^[\w-]{16,64}$/.test(t)) return t;
  t = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('browser', t); return t;
}

/** The address of a lobby, or of the front page. Other settings in the address stay. */
export function address(code) { const u = new URL(location.href); u.searchParams.delete('party'); if (code) u.searchParams.set('lobby', code); else u.searchParams.delete('lobby'); return u.pathname + u.search; }
/** Back to the front page, with a reason if there is one. */
export function leave(why = '') { try { sessionStorage.setItem('rowsix.why', why); } catch { /* private mode */ } location.replace(address(null)); }

/** The front page. `go(wish)` goes into a lobby: a code, or "new" to make one. */
export function entrance(root, go) {
  const $ = q => root.querySelector(q), main = $('#go'), code = $('#code'), error = $('#start-error'), list = $('#open-lobbies'); let ready = false, busy = false, invited = tidyCode(new URLSearchParams(location.search).get('lobby') || '');
  const say = why => { error.textContent = REFUSED[why] || why; };
  function draw() {
    const off = !ready || busy; for (const b of root.querySelectorAll('button')) b.disabled = off;
    $('#invited').hidden = !invited; $('#own').hidden = !invited; $('#choose').hidden = !!invited; $('#invited b').textContent = OPEN[invited] || invited;
    main.textContent = !ready ? 'Opening the doors…' : busy ? 'Going in…' : invited ? 'Go in' : main.dataset.say || 'Go in with a new private lobby';
  }
  function enter(wish) { if (!ready || busy) return; busy = true; error.textContent = ''; draw(); go(wish); }
  const join = () => { const c = tidyCode(code.value); if (c) enter(c); else code.focus(); };
  root.onsubmit = e => { e.preventDefault(); enter(invited || 'new'); };
  $('#join').onclick = join; code.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); join(); } };
  $('#own').onclick = () => { invited = ''; history.replaceState(null, '', address(null)); error.textContent = ''; draw(); };
  async function look() {
    if (!root.offsetParent || document.hidden) return;
    try { const r = await fetch('/api/lobbies'); if (!r.ok) return; const { open, most } = await r.json();
      list.replaceChildren(...open.map(l => make('button', { type: 'button', disabled: !ready || busy || l.people >= most, onclick: () => enter(l.code) }, make('b', { textContent: l.title }), make('small', { textContent: l.people >= most ? 'Full' : l.people ? `${l.people} inside` : 'Empty' }))));
    } catch { /* the next look may work */ }
  }
  setInterval(look, 6000); look(); draw();
  try { const why = sessionStorage.getItem('rowsix.why'); sessionStorage.removeItem('rowsix.why'); if (why) say(why); } catch { /* private mode */ }
  return { ready() { ready = true; draw(); look(); }, refused(why) { busy = false; if (why === 'missing' && invited) invited = ''; draw(); say(why); look(); } };
}

/** Votes, at the top of the screen and on the tablet. `title(id)` names a film, `clock(t)` writes a place in it. */
export function voting(spots, { send, title, clock, now, note, sound }) {
  const votes = new Map(); let shown = null;
  const WHAT = {
    pause: () => 'pause the film', play: () => 'end the break', seek: a => `go to ${clock(a.t)}`, reset: () => 'put the house programme back', rest: a => a.seconds < 5 ? 'cancel the break' : `take a break of ${Math.max(1, Math.round(a.seconds / 60))} min`,
    jump: (a, t) => a.skip ? `skip to ${t}` : `play ${t}`, next: (a, t) => `play ${t} next`, remove: (a, t) => `take ${t} out of the queue`, add: (a, t) => `play ${t} ${a.when}`, load: (a, t) => `replace the queue with ${a.count} videos, starting with ${t}`, kick: a => `remove ${a.name} from this lobby`,
  };
  const words = async a => WHAT[a.op]?.(a, a.id ? `“${await title(a.id)}”` : '') || 'change something';
  const answer = yes => { if (!shown || shown.mine !== undefined) return false; shown.mine = yes; send({ type: 'ballot', key: shown.key, yes }); draw(); return true; };
  for (const s of spots) { const [y, n] = s.querySelectorAll('button'); if (y) { y.onclick = () => answer(true); n.onclick = () => answer(false); } }
  function draw() {
    shown = votes.get('*') || [...votes.values()][0] || null;
    for (const s of spots) {
      s.hidden = !shown; if (!shown) continue;
      s.querySelector('.what').textContent = `${shown.own ? 'You want' : shown.by + ' wants'} to ${shown.text || '…'}`; s.querySelector('.tally').textContent = `${shown.yes} yes, ${shown.no} no, ${shown.all} here`;
      s.classList.toggle('voted', shown.mine !== undefined); s.querySelector('.time').style.width = Math.max(0, Math.min(100, (shown.until - now()) / 20 * 100)) + '%';
    }
  }
  setInterval(() => { for (const [k, v] of votes) if (now() > v.until + 3) votes.delete(k); if (shown || votes.size) draw(); }, 250);
  return {
    answer,
    heard(m, me) {
      if ('done' in m) { const had = votes.get(m.key); votes.delete(m.key); draw(); if (had && m.done !== null) note(m.done ? 'The vote passed.' : 'The vote did not pass.'); return; }
      const v = votes.get(m.key) || {}, fresh = !v.key; Object.assign(v, m); votes.set(m.key, v);
      if (fresh) { v.own = m.by === me; if (v.own) v.mine = true; sound(); words(m.ask).then(t => { v.text = t; draw(); }); } draw();
    },
    /** A vote about a room you have left is no longer yours. */
    moved(zone) { for (const k of votes.keys()) if (k !== '*' && k !== zone) votes.delete(k); draw(); },
    clear() { votes.clear(); draw(); },
  };
}
