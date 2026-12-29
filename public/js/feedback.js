// The Bugs & ideas app on the tablet. What you send becomes an issue on GitHub, through the server, so you need no account.
const ISSUES = 'https://github.com/SeppeBudenaers/RowSix/issues';

/** `send` brings a report to the server, `about()` tells what this computer draws with. */
export function feedbackApp(root, { send, about }) {
  const $ = q => root.querySelector(q), form = $('form'), title = $('.subject'), text = $('textarea'), say = $('.told'), go = $('.main'), kinds = [...root.querySelectorAll('[data-kind]')]; let kind = 'bug', ref = 0, busy = false, timer;
  function draw() {
    for (const b of kinds) b.setAttribute('aria-pressed', b.dataset.kind === kind); go.disabled = busy; go.textContent = busy ? 'Sending…' : 'Send';
    title.placeholder = kind === 'bug' ? 'The film stops after a skip' : 'A bowling alley next to the arcade'; text.placeholder = kind === 'bug' ? 'What did you do, and what happened?' : 'What should it do?';
    $('.along').textContent = `Anybody can read this on GitHub, so leave out private things.${kind === 'bug' ? ' The room you are in, your browser and your graphics card go along.' : ''}`;
  }
  for (const b of kinds) b.onclick = () => { kind = b.dataset.kind; draw(); };
  form.onsubmit = e => {
    e.preventDefault(); if (busy) return; if (!title.value.trim()) return title.focus();
    busy = true; say.textContent = ''; draw(); send({ type: 'report', ref: ++ref, kind, title: title.value, text: text.value, named: $('.named').checked, ...about() });
    timer = setTimeout(() => { busy = false; say.textContent = 'RowSix did not answer. Your text is still here, try again in a moment.'; draw(); }, 10000);
  };
  draw();
  return {
    show() { if (!busy) title.focus(); },
    /** First that it is kept, or why not; then its number, once GitHub has it. */
    heard(m) {
      if (m.ref !== ref) return; clearTimeout(timer); busy = false;
      if (m.error) say.textContent = m.error; else if (m.kept) { title.value = text.value = ''; say.textContent = 'Thank you, your report is in.'; }
      else if (m.number) { const a = Object.assign(document.createElement('a'), { href: `${ISSUES}/${+m.number}`, target: '_blank', rel: 'noopener', textContent: `number ${+m.number} on GitHub` }); say.replaceChildren('Thank you. It is ', a, '.'); }
      draw();
    },
  };
}
