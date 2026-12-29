// My list on the tablet: YouTube films you saved, and what you watched with where you stopped.
// It stays in this browser; nobody else sees it.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const DAY = 86400000;

export function myList(root, { store, queue, stamp }) {
  const $ = q => root.querySelector(q), tabs = [...root.querySelectorAll('.chips button')], list = $('.cards'), end = $('.end');
  let saved = store.get('saved', []), seen = store.get('seen', []), tab = 'saved';
  const has = id => saved.some(v => v.id === id), done = v => v.d && v.at > v.d - Math.max(20, Math.min(120, v.d * .05));
  const day = t => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY); return n < 1 ? 'Today' : n === 1 ? 'Yesterday' : new Date(t).toLocaleDateString([], { day: 'numeric', month: 'long' }); };
  for (const b of tabs) b.onclick = () => { tab = b.dataset.tab; draw(); };
  const clear = $('.clear'); clear.onclick = () => { if (!clear.sure) { clear.sure = true; clear.textContent = 'Press again to clear'; clear.timer = setTimeout(() => { clear.sure = false; clear.textContent = 'Clear watched'; }, 3000); return; } clearTimeout(clear.timer); clear.sure = false; clear.textContent = 'Clear watched'; seen = []; store.set('seen', seen); draw(); };
  function toggle(v) { saved = has(v.id) ? saved.filter(k => k.id !== v.id) : [{ id: v.id, title: v.title }, ...saved].slice(0, 300); store.set('saved', saved); if (root.offsetParent) draw(); return has(v.id); }
  function draw() {
    for (const b of tabs) b.setAttribute('aria-pressed', b.dataset.tab === tab); clear.hidden = tab !== 'seen' || !seen.length;
    const all = tab === 'saved' ? saved : seen;
    end.textContent = all.length ? '' : tab === 'saved' ? 'Nothing saved yet. Press Save next to a film in YouTube or on the home screen to keep it here.' : 'Nothing watched yet. Films you watch here show up by themselves, with the place where you stopped.';
    list.replaceChildren(...all.map(v => {
      const thumb = make('span', { className: 'thumb' }, make('img', { src: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, alt: '', loading: 'lazy' })), go = v.at > 30 && !done(v), row = make('div', { className: 'row' });
      if (v.d) { const fill = make('em'); fill.style.width = Math.min(100, v.at / v.d * 100) + '%'; thumb.append(fill); }
      const button = (label, when, t, ok) => { const b = make('button', { type: 'button', textContent: label }); b.onclick = () => { const no = queue([v.id], when, t); b.textContent = no || ok; setTimeout(() => { b.textContent = label; }, 2200); }; row.append(b); };
      if (go) button(`Go on at ${stamp(v.at)}`, 'now', v.at, 'Starting'); else button('Play now', 'now', 0, 'Starting'); button('Queue', 'last', 0, 'Added');
      row.append(make('button', { type: 'button', textContent: 'Remove', onclick: () => { if (tab === 'saved') return toggle(v); seen = seen.filter(k => k !== v); store.set('seen', seen); draw(); } }));
      return make('li', {}, thumb, make('b', { textContent: v.title }), make('small', { textContent: tab === 'saved' ? '' : `${day(v.when)}${done(v) ? ', watched to the end' : ''}` }), row);
    }));
  }
  return {
    has, toggle, show: draw,
    watched(id, title, at, d) { const old = seen.find(v => v.id === id); seen = [{ id, title, at: Math.floor(at), d: Math.floor(d), when: Date.now() }, ...seen.filter(v => v !== old)].slice(0, 100); store.set('seen', seen); },
  };
}
