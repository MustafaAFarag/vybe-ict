// Soft scrolling, and scenes that follow the scroll. People who ask for less motion get the plain page.
(() => {
  if (!document.documentElement.classList.contains('move')) return;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const part = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // 1. The wheel sets where to go; the page glides there. Touch, keyboard and the scroll bar stay as they are.
  let want = scrollY, now = scrollY, gliding = false, pace = 7;
  const end = () => document.documentElement.scrollHeight - innerHeight;
  const glide = (y, speed = 7) => { if (!gliding) now = scrollY; want = clamp(y, 0, end()); pace = speed; gliding = true; wake(); };
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    glide((gliding ? want : scrollY) + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1));
  }, { passive: false });
  addEventListener('keydown', () => { gliding = false; });
  addEventListener('pointerdown', () => { gliding = false; });

  // 2. The film: one picture for each step of the scroll. First a few, then the ones between them.
  const film = { set: '', pics: [], n: 0 };
  const FILMS = { wide: { n: 72, w: 1600, h: 1000, block: [.3784, .1016, .6216, .8984], mark: .53 }, tall: { n: 54, w: 780, h: 1360, block: [.0896, .0119, .9104, .9881], mark: .53 } };
  function load() {
    const set = innerWidth / innerHeight < .8 ? 'tall' : 'wide';
    if (film.set === set) return;
    Object.assign(film, FILMS[set], { set, pics: [] });
    const step = navigator.connection?.saveData ? 4 : 1, order = [], tries = {};
    for (const gap of [8, 4, 2, 1]) for (let i = 0; i < film.n; i += gap) if (gap >= step && !order.includes(i)) order.push(i);
    if (!order.includes(film.n - 1)) order.push(film.n - 1);
    const next = () => { const i = order.shift(); if (i === undefined || film.set !== set) return; const im = new Image(); im.onload = () => { film.pics[i] = im; dirty = true; wake(); next(); }; im.onerror = () => { tries[i] = (tries[i] ?? 0) + 1; if (tries[i] < 5) order.push(i); setTimeout(next, 400 * tries[i]); }; im.src = `./film/${set}/${String(i).padStart(3, '0')}.webp`; };
    for (let k = 0; k < 6; k++) next();
  }
  /** The step to draw: the wanted one, or the closest one that has arrived. On a slow line the film waits, and nothing is drawn out of place. */
  const ready = t => { const i = Math.round(clamp(t) * (film.n - 1)); for (let d = 0; d < film.n; d++) for (const k of [i - d, i + d]) if (film.pics[k]) return d < 3 ? clamp(t) : k / (film.n - 1); return 0; };
  /** Draws step t of the film. The background is one flat colour, so the picture can move and grow without an edge. */
  function show(canvas, t, scale, x, y) {
    const i = Math.round(t * (film.n - 1)), im = film.pics[i] ?? film.pics[i - 1] ?? film.pics[i + 1] ?? film.pics[i - 2] ?? film.pics[i + 2], g = canvas.getContext('2d'), r = canvas.width / canvas.clientWidth;
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, canvas.width, canvas.height);
    if (im) { g.imageSmoothingQuality = 'high'; g.drawImage(im, x * r, y * r, film.w * scale * r, film.h * scale * r); }
  }
  const voice = (W, H, down) => { const s = film.set === 'wide' ? Math.max(W / film.w, H / film.h) : Math.max(W * 1.08 / film.w, Math.min(W / film.w * 1.3, H * .8 / film.h)); return [s, (W - film.w * s) / 2, H - film.h * s + down * H]; };
  const mark = (W, H, size, at) => { const s = H * size / (film.h * .68) * (film.set === 'tall' ? 1.05 : 1), k = Math.min(s, W * .9 / (film.w * (film.set === 'tall' ? .8 : .36))); return [k, (W - film.w * k) / 2, H * at - film.h * film.mark * k]; };
  const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

  // 3. Every sentence that lights up word by word.
  for (const p of $$('.light')) p.innerHTML = p.textContent.split(' ').map(w => `<span>${w}</span>`).join(' ');
  const light = (el, p) => { const w = $$('span', el); w.forEach((s, i) => { s.style.opacity = mix(.16, 1, clamp(p * (w.length + 5) / 5 - i / 5)); }); };
  const put = (el, o, y = 0) => { el.style.opacity = o; el.style.transform = `translate3d(0,${y}px,0)`; el.style.visibility = o < .01 ? 'hidden' : 'visible'; };

  const scenes = {
    hero(el, p, W, H) {
      const phone = $('.phone', el), im = $('img', phone), f = film;
      put($('.opening', el), 1 - part(p, .05, .15), -H * .12 * part(p, .03, .16));
      const t = ready(p / .74), rise = part(t, .3, .54), close = part(t, .62, .95), b = f.block, s = phone.offsetWidth / ((b[2] - b[0]) * f.w);
      const last = [s, phone.offsetLeft + phone.offsetParent.offsetLeft - b[0] * f.w * s, phone.offsetTop + phone.offsetParent.offsetTop - b[1] * f.h * s];
      show($('canvas', el), t, ...between(between(voice(W, H, .13 * (1 - part(t, 0, .2))), mark(W, H, f.set === 'wide' ? .42 : .36, f.set === 'wide' ? .335 : .29), rise), last, close));
      const said = $('.said', el); put(said, part(p, .22, .28) - part(p, .5, .56), 26 * (1 - part(p, .2, .3)) - 40 * part(p, .5, .57)); light($('.light', el), clamp((p - .26) / .19));
      phone.style.opacity = part(p, .72, .78);
      $('canvas', el).style.opacity = 1 - part(p, .78, .82);
      put($('.after', el), part(p, .74, .8), 30 * (1 - part(p, .73, .81))); put($('.real', el), part(p, .78, .84), 30 * (1 - part(p, .77, .85)));
      im.style.transform = `translate3d(0,${-(im.offsetHeight - phone.clientHeight) * .55 * part(p, .82, 1)}px,0)`;
    },
    how(el, p, W) {
      const track = $('.track', el), cards = $$('.card', el), last = cards[3], far = last.offsetLeft + last.offsetWidth - track.clientWidth + cards[0].offsetLeft, x = far * clamp((p - .04) / .9);
      track.style.transform = `translate3d(${-x}px,0,0)`;
      cards.forEach((c, i) => { const d = (c.offsetLeft - x) / W; $('.huge', c).style.transform = `translate3d(${d * 90}px,0,0)`; $('.shot img', c).style.transform = `translate3d(0,${clamp(d, -1, 1) * 46}px,0)`; });
      const i = Math.min(3, Math.round(clamp((p - .04) / .9) * 3)), out = $('output', el), text = `0${i + 1} / 04`; if (out.textContent !== text) out.textContent = text;
      $('u', el).style.transform = `scaleX(${mix(.25, 1, clamp((p - .04) / .9))})`; el.at = i;
    },
    change(el, p) {
      const lines = $$('.beats p', el), im = $('.phone img', el); lines.forEach((l, i) => { l.style.opacity = mix(.28, 1, part(p, .08 + i * .27, .2 + i * .27)); });
      const cover = [.42, .5, 1], k = p < .3 ? mix(cover[0], cover[1], part(p, .2, .3)) : mix(cover[1], cover[2], part(p, .56, .76));
      im.style.clipPath = `inset(0 0 ${(1 - k) * 100}% 0)`; $('.phone', el).style.transform = `translate3d(0,${mix(60, 0, part(p, 0, .3))}px,0) rotate(${mix(5, 0, part(p, 0, .6))}deg)`;
    },
    // Not pinned: each phone straightens as it comes up the screen, and its sentence lights up after it.
    agent(el, y, H, tops) {
      $$('figure', el).forEach((f, i) => { const t = (y + H - tops[i]) / H - i * .1; $('.phone', f).style.transform = `translate3d(0,${mix(60, 0, part(t, 0, .6))}px,0) rotate(${mix(i ? 4 : -4, 0, part(t, 0, .7))}deg)`; $('figcaption', f).style.opacity = mix(.28, 1, part(t, .4, .75)); });
    },
    kinds(el, p, W) {
      const li = $$('.fan li', el), open = part(p, 0, .22), turn = mix(-.15, li.length - 1, clamp((p - .16) / .8)), step = W < 700 ? 17 : 15;
      li.forEach((c, i) => { const d = mix((i - 2) * .12, i - turn, open), near = 1 - Math.min(1, Math.abs(d)); c.style.transform = `translateX(-50%) rotate(${d * step}deg)`; $('figure', c).style.transform = `scale(${mix(.9, 1, near)})`; c.style.zIndex = 10 - Math.round(Math.abs(d) * 2); $('figcaption', c).style.opacity = open * clamp(near * 1.7 - .5); });
    },
    end(el, p, W, H) {
      const small = film.set === 'tall', t = ready(mix(.52, .1, part(p, .1, .95)));
      show($('canvas', el), t, ...between(voice(W, H, .1), mark(W, H, small ? .34 : .4, small ? .62 : .64), part(t, .3, .5)));
    },
  };

  // 4. One loop. It sleeps when nothing moves.
  const list = $$('.pin,.agent').map(el => ({ el, run: scenes[['hero', 'how', 'change', 'agent', 'kinds', 'end'].find(k => el.classList.contains(k))], stage: $('.stage', el) }));
  let dirty = true, awake = false, before = 0, W = 0, H = 0;
  const topOf = el => { let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y; };
  function measure() {
    load(); W = document.documentElement.clientWidth;
    H = list[0].stage.offsetHeight;
    for (const s of list) { s.top = topOf(s.el); s.high = s.el.offsetHeight; s.tops = s.stage ? null : $$('.phone', s.el).map(topOf); s.after = s.el.nextElementSibling?.classList.contains('sheet') ? H : 0; }
    for (const c of $$('canvas')) { const r = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * r); c.height = Math.round(c.clientHeight * r); }
    dirty = true; wake();
  }
  function tick(time) {
    const dt = Math.min(50, time - before); before = time;
    if (gliding) { now = mix(now, want, 1 - Math.exp(-dt * pace / 1000)); if (Math.abs(want - now) < .4) { now = want; gliding = false; } scrollTo(0, now); }
    const y = gliding ? now : scrollY;
    if (y !== tick.y || dirty) {
      tick.y = y; dirty = false; tick.quiet = 0;
      for (const s of list) { if (y < s.top - H * 1.2 || y > s.top + s.high + H * .2) continue; if (s.tops) { s.run(s.el, y, H, s.tops); continue; } const long = s.high - H - s.after; s.run(s.el, clamp((y - s.top) / long), W, H);
        if (s.after) { const c = clamp((y - s.top - long) / H); s.stage.style.transform = c ? `scale(${1 - .06 * c})` : ''; s.stage.style.opacity = 1 - .45 * c; } }
    } else tick.quiet++;
    if (gliding || tick.quiet < 12) requestAnimationFrame(tick); else awake = false;
  }
  function wake() { if (!awake) { awake = true; tick.quiet = 0; before = performance.now(); requestAnimationFrame(tick); } }
  addEventListener('scroll', wake, { passive: true });

  // 5. Links and arrows glide too, and the keyboard focus goes with them.
  const go = y => glide(y, 4.2);
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const to = $(a.hash); if (!to) return; e.preventDefault(); history.replaceState(null, '', a.hash); go(a.hash === '#top' ? 0 : topOf(to)); to.tabIndex = -1; to.focus({ preventScroll: true }); });
  const how = list.find(s => s.el.classList.contains('how')); $$('.count button', how.el).forEach((b, k) => b.onclick = () => { const i = clamp((how.el.at ?? 0) + (k ? 1 : -1), 0, 3); go(how.top + (how.high - H - how.after) * (.04 + .9 * i / 3)); });
  // Someone moving through the page with the keyboard must see the part they are on.
  let narrow = innerWidth; addEventListener('resize', () => { if (matchMedia('(pointer:coarse)').matches && innerWidth === narrow) return; narrow = innerWidth; measure(); });
  addEventListener('load', measure); document.fonts?.ready.then(measure); measure();
})();
