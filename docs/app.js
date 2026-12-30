(() => {
  // Everything here is a scripted simulation. It talks to no server.
  const EXAMPLES = [
    {
      ar: 'احجز ملعب التنس من تيليجرام. ما ينفعش اتنين ياخدوا نفس الميعاد.',
      en: 'Let members book the tennis court on Telegram. Two people can never get the same time.',
      plan: [['What is booked', 'The tennis court'], ['Members per time', '1'], ['Cancel', 'Up to 2 hours before'], ['You get', 'A website and a Telegram bot']],
      chat: [['u', 'Sara: Can I have 5 pm today?'], ['', '5 pm is yours.'], ['u', 'Omar: Can I have 5 pm today?'], ['', '5 pm is taken. 6 pm is free.']],
      question: 'Is the answer to Omar right?',
      approved: '“Omar cannot take 5 pm after Sara.”',
      changes: [
        ['Allow two bookings for the same time', false, 'Omar would now get 5 pm too. You said that is wrong.'],
        ['Let members cancel at any time', false, 'Nobody has said yet whether a member may cancel 5 minutes before. Vybe asks you first.'],
        ['Make the greeting friendlier', true, 'Your approved answer still holds.']
      ]
    },
    {
      ar: 'ما تدفعش نفس الفاتورة مرتين.',
      en: 'Never pay the same invoice twice.',
      plan: [['What is checked', 'Every supplier payment'], ['Same invoice again', 'Hold it'], ['Who is told', 'The person who asked'], ['You get', 'A website and a Telegram bot']],
      chat: [['u', 'Pay invoice 1042 from Supplier A'], ['', 'Paid on 3 December.'], ['u', 'Pay invoice 1042 from Supplier A'], ['', 'Held. This invoice was already paid.']],
      question: 'Is holding the second payment right?',
      approved: '“A repeated invoice is held.”',
      changes: [
        ['Pay urgent invoices even if paid before', false, 'An urgent repeat of invoice 1042 would now be paid. You said it must be held.'],
        ['Raise the amount one person can approve', false, 'Nobody has said yet who may approve the larger amount. Vybe asks you first.'],
        ['Show the invoice date in the reply', true, 'Your approved answer still holds.']
      ]
    }
  ];

  const stage = document.getElementById('stage');
  const next = document.getElementById('next');
  const reset = document.getElementById('reset');
  const options = [...document.querySelectorAll('.options button')];
  const steps = [...document.querySelectorAll('.steps li')];
  let pick = 0, step = 0, mark = null, change = null;

  const count = key => { try { localStorage.setItem(key, Number(localStorage.getItem(key)) + 1); } catch {} };
  const say = e => `<div class="say"><p lang="ar" dir="rtl">${e.ar}</p><p>${e.en}</p></div>`;

  function draw() {
    const e = EXAMPLES[pick];
    if (step === 0) stage.innerHTML = `<h3>You say how it should work.</h3>${say(e)}`;
    if (step === 1) stage.innerHTML = `<h3>Vybe turns it into a rule.</h3><ul class="plan">${e.plan.map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('')}</ul>`;
    if (step === 2) {
      stage.innerHTML = `<h3>Vybe shows you real situations. You judge them.</h3>
        <div class="chat">${e.chat.map(([who, t]) => `<p class="${who}">${t}</p>`).join('')}</div>
        <div class="ask"><strong>${e.question}</strong>
        <button type="button" class="choice" data-mark="right" aria-pressed="${mark === 'right'}">Right</button>
        <button type="button" class="choice" data-mark="wrong" aria-pressed="${mark === 'wrong'}">Wrong</button></div>
        ${mark === 'wrong' ? '<p>Then nothing goes live: Vybe would change the rule and ask you again. To carry on with this sample, press Right.</p>' : ''}
        ${mark === 'right' ? `<p>Saved as a test: ${e.approved}</p>` : ''}`;
    }
    if (step === 3) {
      const c = change === null ? null : e.changes[change];
      stage.innerHTML = `<h3>Later, someone asks for a change. Pick one.</h3>
        <div class="changes">${e.changes.map((x, i) => `<button type="button" data-change="${i}" aria-pressed="${change === i}">${x[0]}</button>`).join('')}</div>
        ${c ? `<div class="verdict ${c[1] ? 'ok' : ''}"><b>${c[1] ? 'Published' : 'Not published'}</b>${c[2]}${c[1] ? '' : ' The old version keeps running.'}</div>` : ''}`;
    }
    steps.forEach((li, i) => {
      li.classList.toggle('done', i < step);
      i === step ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current');
    });
    next.hidden = step === 3 || (step === 2 && mark !== 'right');
    next.textContent = ['Show plan', 'Run example', 'Now change something'][step] || '';
    reset.hidden = step === 0;
  }

  const restart = () => { step = 0; mark = change = null; draw(); };
  next.onclick = () => { step++; draw(); stage.focus({ preventScroll: true }); if (step === 3) count('demo_complete_' + pick); };
  reset.onclick = () => { restart(); next.focus({ preventScroll: true }); };
  options.forEach((b, i) => b.onclick = () => {
    pick = i;
    options.forEach((x, n) => x.setAttribute('aria-pressed', n === i));
    restart();
  });
  stage.onclick = ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    const attr = b.dataset.mark ? 'mark' : 'change';
    if (attr === 'mark') mark = b.dataset.mark; else change = Number(b.dataset.change);
    draw();
    stage.querySelector(`[data-${attr}="${b.dataset[attr]}"]`).focus({ preventScroll: true });
  };
  draw();
})();
