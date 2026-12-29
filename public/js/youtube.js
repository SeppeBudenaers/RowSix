// The YouTube app on the tablet: search, endless scrolling, a preview, and into the queue.
import { resolveLink, title } from './show.js';

const TOPICS = ['Trailers', 'Short films', 'Documentaries', 'Animation', 'Comedy', 'Music videos', 'Live concerts', 'Science', 'Nature 4K', 'Gaming', 'Sports highlights', 'Cooking'];
const QUERY = { Trailers: 'official movie trailer', 'Short films': 'award winning short film', Documentaries: 'full documentary', Animation: 'animated short film', Comedy: 'comedy sketch' };
const LENGTHS = [['', 'Any length'], ['short', 'Under 4 minutes'], ['medium', '4 to 20 minutes'], ['long', 'Over 20 minutes']];
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/** `playing()` is the YouTube id on screen, `queue(ids, when)` returns why it cannot, or nothing. */
export function youtubeApp(root, { playing, queue, replace, duck, saved, save }) {
  const $ = q => root.querySelector(q), feed = $('.feed'), list = $('.cards'), end = $('.end'), chips = $('.chips'), box = $('input[type=search]'), length = $('select'), look = $('.preview'), bar = $('.found');
  let ask = null, more = null, busy = false, run = 0, seen = new Set(), current = null;
  length.append(...LENGTHS.map(([value, text]) => make('option', { value, textContent: text })));

  const card = v => {
    const thumb = make('span', { className: 'thumb' }, make('img', { src: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, alt: '', loading: 'lazy' })); if (v.length) thumb.append(make('i', { textContent: v.length }));
    const facts = [v.views && (/view/.test(v.views) ? v.views : v.views + ' views'), v.age].filter(Boolean).join(', ');
    const open = make('button', { type: 'button', className: 'open', onclick: () => preview(v) }, thumb, make('b', { textContent: v.title }), make('small', { textContent: v.channel }), make('small', { textContent: facts }));
    const add = make('button', { type: 'button', className: 'add', textContent: 'Add to queue' }); add.onclick = () => send(v, 'last', add);
    return make('li', {}, open, add);
  };
  const send = (v, when, button) => {
    const no = queue([v.id], when), old = button.dataset.label ??= button.textContent; button.textContent = no || { last: 'Added', next: 'Plays next', now: 'Starting' }[when]; button.classList.toggle('done', !no);
    clearTimeout(button.timer); button.timer = setTimeout(() => { button.textContent = old; button.classList.remove('done'); }, 2200);
  };
  const skeleton = n => Array.from({ length: n }, () => make('li', { className: 'ghost' }, make('span', { className: 'thumb' }), make('b'), make('small')));

  async function fetchMore() {
    if (busy || !ask) return; busy = true; const mine = run, first = !more, ghosts = skeleton(first ? 12 : 4); list.append(...ghosts); end.textContent = '';
    let data = null; try { const r = await fetch('/api/youtube?' + new URLSearchParams({ ...ask, ...(more && { more }) })); if (r.ok) data = await r.json(); } catch { /* told below */ }
    for (const g of ghosts) g.remove(); if (mine !== run) return; busy = false;
    if (!data) { end.replaceChildren('YouTube did not answer. ', make('button', { type: 'button', textContent: 'Try again', onclick: fetchMore })); return; }
    const fresh = data.videos.filter(v => !seen.has(v.id) && seen.add(v.id)); list.append(...fresh.map(card)); more = data.more;
    if (!more) end.textContent = seen.size ? 'That is everything.' : 'Nothing found. Try other words.'; else if (fresh.length < 6) fetchMore(); else check();
  }
  // Load the next page well before the bottom comes into view.
  const check = () => { if (more && !busy && root.offsetParent && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 900) fetchMore(); };
  feed.addEventListener('scroll', check, { passive: true });
  function start(next, chip) {
    run++; busy = false; ask = next; more = null; seen = new Set(); list.replaceChildren(); bar.hidden = true; feed.scrollTop = 0; closePreview();
    for (const c of chips.children) c.setAttribute('aria-pressed', c === chip); fetchMore();
  }
  const words = q => ({ q, ...(length.value && { length: length.value }) });
  const topic = (name, chip) => { box.value = ''; start(words(QUERY[name] || name), chip); };
  const alike = make('button', { type: 'button', textContent: 'Like this film', onclick: () => { box.value = ''; start({ like: playing() }, alike); } });
  chips.append(alike, ...TOPICS.map(t => { const c = make('button', { type: 'button', textContent: t }); c.onclick = () => topic(t, c); return c; }));

  /** A pasted link shows what is behind it instead of searching for the address. */
  async function openLink(text) {
    run++; busy = false; const mine = run; ask = more = null; seen = new Set(); list.replaceChildren(...skeleton(4)); end.textContent = ''; closePreview(); for (const c of chips.children) c.setAttribute('aria-pressed', false);
    try {
      const r = await resolveLink(text); if (mine !== run) return; const all = r.ids, n = all.length;
      list.replaceChildren(...all.map(id => { const li = card({ id, title: '…', channel: '', views: '', age: '' }); title(id).then(t => { li.querySelector('b').textContent = t; }); return li; }));
      const say = make('span', { textContent: r.partial === 'private' ? 'The playlist is private, so this is only the video.' : n > 1 ? `Playlist with ${n} videos` : 'This is the video in your link.' }), tell = no => { say.textContent = no || 'Done. It is in the queue.'; };
      bar.replaceChildren(say, make('button', { type: 'button', className: 'main', textContent: n > 1 ? `Add all ${n}` : 'Add to queue', onclick: () => tell(queue(all, 'last')) }), make('button', { type: 'button', textContent: 'Replace the programme', onclick: () => tell(replace(all, r.index)) })); bar.hidden = false;
    } catch (e) { if (mine !== run) return; list.replaceChildren(); end.textContent = e.message === 'offline' ? 'YouTube is out of reach. Check the internet connection.' : e.message; }
  }
  $('form').onsubmit = e => { e.preventDefault(); const q = box.value.trim(); if (!q) return; box.blur(); if (/^(https?:\/\/|www\.|youtu\.?be)/i.test(q)) openLink(q); else start(words(q)); };
  length.onchange = () => { if (ask?.q) start(words(ask.q), [...chips.children].find(c => c.getAttribute('aria-pressed') === 'true')); };

  const keep = v => { const b = make('button', { type: 'button', textContent: saved(v.id) ? 'Saved' : 'Save' }); b.onclick = () => { b.textContent = save(v) ? 'Saved' : 'Save'; }; return b; };
  /** Try a video on the tablet; the film on the big screen turns down meanwhile. */
  function preview(v) {
    current = v; duck(true); const go = (label, when, cls = '') => { const b = make('button', { type: 'button', className: cls, textContent: label }); b.onclick = () => { send(v, when, b); if (when === 'now') closePreview(); }; return b; };
    look.replaceChildren(make('iframe', { src: `https://www.youtube.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0`, allow: 'autoplay; encrypted-media', title: v.title, referrerPolicy: 'strict-origin-when-cross-origin' }),
      make('div', { className: 'about' }, make('h3', { textContent: v.title }), make('p', { textContent: [v.channel, v.views && (/view/.test(v.views) ? v.views : v.views + ' views'), v.age].filter(Boolean).join(', ') }),
        make('div', { className: 'row' }, go('Add to queue', 'last', 'main'), go('Play next', 'next'), go('Play now for everyone', 'now'), keep(v)),
        make('div', { className: 'row' }, make('button', { type: 'button', textContent: 'More like this', onclick: () => { box.value = ''; start({ like: v.id }); } }), make('button', { type: 'button', textContent: 'Back to the list', onclick: closePreview }))));
    look.hidden = false; feed.hidden = true;
  }
  function closePreview() { if (!current) return false; current = null; look.hidden = true; look.replaceChildren(); feed.hidden = false; duck(false); return true; }
  return {
    show() { alike.hidden = !playing(); if (!ask && !list.children.length) { if (playing()) alike.click(); else topic('Trailers', chips.children[1]); } check(); },
    closePreview,
  };
}
