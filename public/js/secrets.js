// The Achievements app on the tablet: one for every secret in the building. What is still locked only says where to look.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export const SECRETS = [
  ['jockey', '🐔', 'Flock together', 'Somebody said the words, and the whole room threw its popcorn.', 'In the chat'],
  ['snap', '🫰', 'Half off', 'Half of everything turned to dust. It came back.', 'In the chat'],
  ['banana', '🍌', 'Fruit of the loot', 'Barry ran off with the popcorn.', 'In the chat'],
  ['father', '⚔️', 'Family reunion', 'The lights went red and everybody got a sword of light.', 'In the chat'],
  ['gus', '🚪', 'Night shift', 'You met Gus behind the closet door.', 'In the lobby'],
  ['pill', '💊', 'Down the line', 'You answered, took the red one and saw the code.', 'In the lobby'],
  ['shark', '🦈', 'No lifeguard on duty', 'Something swam under the lobby floor.', 'In the lobby'],
  ['shelf', '📚', 'Between the lines', 'The bookshelf had something to tell you.', 'In the lobby'],
  ['bike', '🚲', 'Late delivery', 'A bike rode past the moon.', 'In the lobby'],
  ['dance', '🕺', 'You pressed it', 'The poster told you not to.', 'In the lobby'],
  ['arcade', '🕹️', 'Extra butter', 'You put the old code into Popcorn Panic.', 'In the lobby'],
  ['flux', '⚡', 'Home by yesterday', 'The Overtime reached 88 and took the drive-in to 1955.', 'At Starlite, in a car that is not always there'],
  ['ghost', '👻', 'Bad for business', 'A good honk chased the slime away from the snacks.', 'At Starlite'],
  ['duck', '🦆', 'The seventh stop', 'The ship took everybody to a planet that is not on the chart.', 'On Deck Nine'],
  ['below', '🕳️', 'Not on the floor plan', 'You fell out of the building, followed the popcorn and found the way back.', 'In a cinema room'],
  ['duo', '💖', 'Double bill', 'Pink on one side, black and white on the other.', 'It takes two'],
];
const KNOWN = new Set(SECRETS.map(s => s[0]));

/** `found(id)` unlocks one; `merge(list)` adds what the server remembers for your name. */
export function achievements(root, { store, toast, send, all }) {
  const mine = new Set(store.get('secrets', []).filter(k => KNOWN.has(k))), list = root.querySelector('.awards'), count = root.querySelector('.count'), bar = root.querySelector('.bar i'), end = root.querySelector('.finale');
  const complete = () => mine.size === SECRETS.length, keep = () => store.set('secrets', [...mine]);
  function draw() {
    count.textContent = `${mine.size} of ${SECRETS.length} found`; bar.style.width = mine.size / SECRETS.length * 100 + '%'; end.hidden = !complete();
    list.replaceChildren(...SECRETS.map(([id, icon, name, text, where]) => { const got = mine.has(id); return make('li', { className: got ? 'got' : '' }, make('i', { textContent: got ? icon : '?', ariaHidden: 'true' }), make('span', {}, make('b', { textContent: got ? name : 'Not found yet' }), make('small', { textContent: got ? text : where }))); }));
  }
  return {
    show: draw, has: id => mine.has(id), get complete() { return complete(); }, get list() { return [...mine]; },
    found(id) {
      if (!KNOWN.has(id) || mine.has(id)) return; mine.add(id); keep(); send([...mine]); const s = SECRETS.find(k => k[0] === id);
      toast(s[1], s[2], `Achievement ${mine.size} of ${SECRETS.length}`); if (complete()) setTimeout(all, 6500); if (root.offsetParent) draw();
    },
    merge(ids) { const before = mine.size; for (const k of ids || []) if (KNOWN.has(k)) mine.add(k); if (mine.size > before) { keep(); if (root.offsetParent) draw(); } if (mine.size > (ids?.length || 0)) send([...mine]); },
  };
}
