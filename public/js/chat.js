// The chat: a corner of the screen while you walk around or watch, and the same messages in the Socials app.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const EMOJI = ['😂', '😱', '😭', '❤️', '👏', '👍', '🔥', '👀', '🤫', '🍿'], STAY = 30, KEEP = 200;

/** Text with its web addresses clickable. Nothing else in a message is more than text. */
const linked = text => text.split(/(https?:\/\/[^\s<>"]+)/).map((s, i) => i % 2 ? make('a', { href: s, textContent: s, target: '_blank', rel: 'noopener noreferrer' }) : s);
const onlyEmoji = t => t.length < 24 && /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\s]+$/u.test(t);

/** A list that follows the newest message, unless you scrolled back to read: then a button says there is more. */
function view(root) {
  const list = root.querySelector('.log'), down = root.querySelector('.down'), low = () => list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  const end = () => { list.scrollTop = list.scrollHeight; down.hidden = true; }; list.addEventListener('scroll', () => { if (low()) down.hidden = true; }); down.onclick = end;
  return { list, end, add(li, jump) { const was = low(); list.append(li); while (list.children.length > KEEP) list.firstChild.remove(); if (was || jump) end(); else down.hidden = false; } };
}

/** `corner` and `app` each hold a list and a form. `place(zone)` names a room, `zone()` is yours, `time(at)` writes a clock time,
    `seen()` tells whether messages are in sight right now, `leave()` closes the corner, `changed(n, last)` hears what is unread. */
export function chat({ corner, app, send, place, zone, time, seen, leave, changed }) {
  const small = view(corner), big = view(app), forms = [corner, app].map(r => r.querySelector('.say')); let unread = 0, last = 0, before = null, near = false, missed = [];
  const tell = m => changed(unread, m), clear = () => { if (unread) { unread = 0; tell(); } };
  function aim() { for (const f of forms) { const b = f.querySelector('.to'); b.textContent = near ? 'Only this room' : 'To everybody'; b.setAttribute('aria-pressed', near); } }
  for (const f of forms) {
    const box = f.querySelector('input');
    f.addEventListener('submit', e => { e.preventDefault(); if (corner.classList.contains('asking')) return; const text = box.value.trim(); box.value = ''; if (text) send(text, near); else if (f === forms[0]) leave(); });
    f.querySelector('.to').onclick = () => { near = !near; aim(); box.focus(); };
    f.querySelector('.quick').append(...EMOJI.map(t => make('button', { type: 'button', textContent: t, ariaLabel: `Add ${t}`, onclick: () => { box.setRangeText(t, box.selectionStart, box.selectionEnd, 'end'); box.focus(); } })));
    // The box keeps the keyboard, so Page Up and Page Down leaf through the messages from there.
    box.addEventListener('keydown', e => { const by = { PageUp: -1, PageDown: 1 }[e.key]; if (by) { e.preventDefault(); const l = (f === forms[0] ? small : big).list; l.scrollTop += by * l.clientHeight * .8; } });
  }
  aim();
  /** Shows a line in the corner for a while, also when the box is closed. */
  function fresh(li) { clearTimeout(li.timer); li.classList.remove('going'); li.classList.add('fresh'); li.timer = setTimeout(() => { li.classList.add('going'); li.timer = setTimeout(() => li.classList.remove('fresh', 'going'), 900); }, STAY * 1000); if (!corner.classList.contains('open')) small.end(); }
  function add(m, mine, quietly) {
    const where = m.room ? `only in ${place(m.zone)}` : place(m.zone), by = make('b', { textContent: m.name }), line = make('li', { className: mine ? 'mine' : '' }, by); line.style.setProperty('--c', m.color);
    if (m.room || m.zone !== zone()) line.append(make('small', { textContent: where })); line.append(make('span', {}, ...linked(m.text))); small.add(line, mine || !corner.classList.contains('open'));
    const head = !(before && before.name === m.name && before.color === m.color && before.zone === m.zone && before.room === m.room && m.at - before.at < 180); before = m;
    const li = make('li', { className: head ? 'head' : '' }); li.style.setProperty('--c', m.color);
    if (head) li.append(make('b', { textContent: m.name }), make('small', { textContent: `${time(m.at)}, ${where}` })); li.append(make('p', { className: onlyEmoji(m.text) ? 'large' : '' }, ...linked(m.text))); big.add(li, mine);
    if (quietly) return; fresh(line); if (!mine && !seen()) { unread++; missed.push(line); tell(m); }
  }
  return {
    get unread() { return unread; },
    heard(m, mine) { last = Math.max(last, m.at); add(m, mine); },
    /** What was said before you came in, or while your connection was gone. */
    earlier(list, name) { const first = !last; for (const m of list) if (m.at > last) { last = m.at; add(m, m.name === name, first); } },
    /** Somebody came or went. */
    event(text, at) { before = null; for (const v of [small, big]) v.add(make('li', { className: 'event', textContent: v === big ? `${time(at)}  ${text}` : text }), v === small && !corner.classList.contains('open')); },
    /** You are looking at the app now. */
    show() { missed = []; clear(); big.end(); },
    /** The corner is in sight again: what you missed shows there once more. */
    back() { for (const li of missed.slice(-6)) fresh(li); missed = []; clear(); },
    open() { corner.classList.add('open'); small.end(); }, close() { corner.classList.remove('open', 'asking'); small.end(); },
  };
}
