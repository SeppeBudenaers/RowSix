// The Socials app on the tablet: who is where, going there, and asking others along. The messages in it come from chat.js.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/** `people()` lists everybody else, `rooms()` every room; `join` and `enter` take you there. */
export function socialsApp(root, { people, rooms, join, enter }) {
  const $ = q => root.querySelector(q), open = () => !!root.offsetParent; let key = '';
  return {
    show() { key = ''; this.refresh(); },
    refresh() {
      if (!open()) return; const who = people(), where = rooms(), k = JSON.stringify([who.map(p => [p.id, p.name, p.color, p.place]), where]); if (k === key) return; key = k;
      $('.who').replaceChildren(...who.map(p => {
        const dot = make('i'); dot.style.background = p.color;
        return make('li', {}, dot, make('span', {}, make('b', { textContent: p.name }), make('small', { textContent: p.place })), make('button', { type: 'button', textContent: p.sits ? 'Sit with them' : 'Go to them', onclick: () => join(p.id) }));
      })); $('.alone').hidden = !!who.length; $('.count').textContent = who.length ? `${who.length + 1} here` : '';
      $('.places').replaceChildren(...where.map(r => make('li', {}, make('span', {}, make('b', { textContent: r.title }), make('small', { textContent: r.on })), make('button', { type: 'button', disabled: r.here, textContent: r.here ? 'You are here' : 'Go in', onclick: () => enter(r.id) }))));
    },
  };
}
