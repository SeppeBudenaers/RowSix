// The Friends app on the tablet: who is where, going there, and what was said.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/** `people()` lists everybody else, `rooms()` every room; `join` and `enter` take you there. */
export function friendsApp(root, { people, rooms, join, enter, say, changed }) {
  const $ = q => root.querySelector(q), log = $('.log'), box = $('.say input'); let unread = 0, key = '';
  $('.say').onsubmit = e => { e.preventDefault(); const t = box.value.trim(); if (t) say(t); box.value = ''; };
  const open = () => !!root.offsetParent;
  return {
    get unread() { return unread; },
    heard(name, color, text, mine) {
      const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60, time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), who = make('b', { textContent: name }); who.style.setProperty('--c', color);
      log.append(make('li', { className: mine ? 'mine' : '' }, who, make('time', { textContent: time }), make('p', { textContent: text }))); while (log.children.length > 200) log.firstChild.remove();
      if (low) log.scrollTop = log.scrollHeight; if (!open() && !mine) { unread++; changed(); } $('.quiet').hidden = true;
    },
    show() { if (unread) { unread = 0; changed(); } key = ''; this.refresh(); log.scrollTop = log.scrollHeight; },
    refresh() {
      if (!open()) return; const who = people(), where = rooms(), k = JSON.stringify([who.map(p => [p.id, p.name, p.color, p.place]), where]); if (k === key) return; key = k;
      $('.who').replaceChildren(...who.map(p => {
        const dot = make('i'); dot.style.background = p.color;
        return make('li', {}, dot, make('span', {}, make('b', { textContent: p.name }), make('small', { textContent: p.place })), make('button', { type: 'button', textContent: p.sits ? 'Sit with them' : 'Go to them', onclick: () => join(p.id) }));
      })); $('.alone').hidden = !!who.length;
      $('.places').replaceChildren(...where.map(r => make('li', {}, make('span', {}, make('b', { textContent: r.title }), make('small', { textContent: r.on })), make('button', { type: 'button', disabled: r.here, textContent: r.here ? 'You are here' : 'Go in', onclick: () => enter(r.id) }))));
    },
  };
}
