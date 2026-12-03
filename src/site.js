/* Believers Assembly of South Florida — site behaviour */
(() => {
  'use strict';
  const TZ = 'America/New_York';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // Meeting times come from content/site.json (via data.js); these are only a fallback.
  const SCHEDULE = window.BASF_SCHEDULE || [
    { name: 'Breaking of Bread', days: [0], h: 10, m: 0, len: 80 }
  ];
  const WEEK = 7 * 1440;
  const MESSAGES = window.BASF_MESSAGES || [];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5l15 8.5-15 8.5z" fill="currentColor"/></svg>'
  };

  // Images that fail quietly fall back to their container colour
  document.addEventListener('error', e => {
    const t = e.target;
    if (t && t.tagName === 'IMG') {
      if (t.src.includes('maxresdefault')) { t.src = t.src.replace('maxresdefault', 'hqdefault'); return; }
      t.classList.add('img-fail');
    }
  }, true);

  // ---------- Time helpers (always Eastern) ----------
  function nyNow() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date());
    const get = t => parts.find(p => p.type === t).value;
    return {
      wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')),
      y: +get('year'), mo: +get('month'), d: +get('day'), h: (+get('hour')) % 24, mi: +get('minute')
    };
  }
  const fmtTime = (h, m) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  function rel(mins) {
    if (mins < 60) return `Starts in ${mins} min`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `Starts in ${hrs} hour${hrs === 1 ? '' : 's'}`;
    const days = Math.round(mins / 1440);
    return `In ${days} day${days === 1 ? '' : 's'}`;
  }
  function paintNext() {
    const n = nyNow();
    const nowMin = n.wd * 1440 + n.h * 60 + n.mi;
    let next = null, live = null;
    SCHEDULE.forEach(ev => ev.days.forEach(d => {
      const t = d * 1440 + ev.h * 60 + ev.m;
      if ((nowMin - t + WEEK) % WEEK < ev.len) live = ev;
      const delta = (t - nowMin + WEEK) % WEEK || WEEK;
      if (!next || delta < next.delta) next = { ev, d, delta };
    }));
    const dayWord = next.d === n.wd && next.delta < 1440 ? 'Today'
      : next.d === (n.wd + 1) % 7 && next.delta < 2880 ? 'Tomorrow' : DAYS[next.d];
    $$('[data-next-name]').forEach(el => { el.textContent = next.ev.name; });
    $$('[data-next-when]').forEach(el => { el.textContent = `${dayWord}, ${fmtTime(next.ev.h, next.ev.m)}`; });
    $$('[data-next-rel]').forEach(el => { el.textContent = rel(next.delta); el.hidden = false; });
    $$('[data-next-now]').forEach(el => {
      el.hidden = !live;
      if (live) el.textContent = `${live.name} is happening now.`;
    });
    // Today in the weekly timetable
    $$('.is-today').forEach(el => el.classList.remove('is-today'));
    $$('.today-tag').forEach(el => el.remove());
    $$(`.tt-col[data-day="${n.wd}"], .tt-day[data-day="${n.wd}"]`).forEach(el => el.classList.add('is-today'));
    const head = $(`.tt-day[data-day="${n.wd}"]`);
    if (head) head.insertAdjacentHTML('beforeend', '<span class="today-tag">Today</span>');
    $$('.ev[data-days]').forEach(el => {
      if (el.dataset.days.split(',').map(Number).includes(n.wd)) el.classList.add('is-today');
    });
  }
  setInterval(paintNext, 60000);

  // ---------- Calendar file for Sunday mornings ----------
  const pad2 = x => String(x).padStart(2, '0');
  function buildICS() {
    const n = nyNow();
    const dt = new Date(Date.UTC(n.y, n.mo - 1, n.d + ((7 - n.wd) % 7)));
    const ymd = `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}`;
    const s = new Date();
    const stamp = `${s.getUTCFullYear()}${pad2(s.getUTCMonth() + 1)}${pad2(s.getUTCDate())}T${pad2(s.getUTCHours())}${pad2(s.getUTCMinutes())}00Z`;
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Believers Assembly of South Florida//Sundays//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VTIMEZONE', 'TZID:America/New_York',
      'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'TZNAME:EDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
      'BEGIN:STANDARD', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'TZNAME:EST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD',
      'END:VTIMEZONE', 'BEGIN:VEVENT', `UID:sundays-${ymd}@believersassemblysf.org`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=America/New_York:${ymd}T090000`, `DTEND;TZID=America/New_York:${ymd}T123000`,
      'RRULE:FREQ=WEEKLY;BYDAY=SU', 'SUMMARY:Sunday at Believers Assembly',
      'LOCATION:6565 Stirling Rd\\, Davie\\, FL 33314',
      'DESCRIPTION:9:00 AM Sunday School\\n10:00 AM Breaking of Bread\\n11:30 AM Family Bible Hour',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-ics]');
    if (!a) return;
    e.preventDefault();
    const url = URL.createObjectURL(new Blob([buildICS()], { type: 'text/calendar' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'believers-assembly-sundays.ics' });
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  // ---------- Header, dropdowns, full-screen menu ----------
  const header = $('.hdr');
  // BASF wordmark: measure each hidden word so it can unfold to exactly its own width
  const sizeWordmarks = () => $$('.lw .r').forEach(r => r.style.setProperty('--w', (r.scrollWidth / parseFloat(getComputedStyle(r).fontSize) + .06).toFixed(3) + 'em'));
  sizeWordmarks();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeWordmarks);
  window.addEventListener('resize', sizeWordmarks);

  const onScroll = () => header && header.classList.toggle('solid', window.scrollY > 40 || document.body.classList.contains('menu-open'));
  window.addEventListener('scroll', onScroll, { passive: true });

  const items = $$('.nav-item.has-mega');
  const closeMegas = except => items.forEach(it => {
    if (it === except) return;
    it.classList.remove('open');
    const b = $('.nav-link', it); if (b) b.setAttribute('aria-expanded', 'false');
  });
  items.forEach(it => {
    const btn = $('.nav-link', it);
    let t;
    const open = () => { clearTimeout(t); closeMegas(it); it.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
    const close = () => { t = setTimeout(() => { it.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }, 120); };
    it.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(); });
    it.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') close(); });
    btn.addEventListener('click', () => it.classList.contains('open') ? (it.classList.remove('open'), btn.setAttribute('aria-expanded', 'false')) : open());
    it.addEventListener('focusout', e => { if (!it.contains(e.relatedTarget)) { it.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  });
  document.addEventListener('click', e => { if (!e.target.closest('.nav-item.has-mega')) closeMegas(); });

  const mnav = $('.mnav');
  const burger = $('.burger');
  function setMenu(open) {
    if (!mnav) return;
    mnav.classList.toggle('open', open);
    document.body.classList.toggle('lock', open);
    document.body.classList.toggle('menu-open', open);
    if (burger) burger.setAttribute('aria-expanded', String(open));
    mnav.setAttribute('aria-hidden', String(!open));
    if (open) { const x = $('.mnav-x', mnav); x && x.focus(); } else if (burger && mnav.contains(document.activeElement)) burger.focus();
    onScroll();
  }
  burger && burger.addEventListener('click', () => setMenu(true));
  mnav && $('.mnav-x', mnav).addEventListener('click', () => setMenu(false));
  mnav && $$('a', mnav).forEach(a => a.addEventListener('click', () => setMenu(false)));

  // ---------- Video lightbox ----------
  const lb = $('.lb');
  let lbReturn = null;
  function openVideo(id, title) {
    if (!lb) { window.open(`https://www.youtube.com/watch?v=${id}`, '_blank', 'noopener'); return; }
    lbReturn = document.activeElement;
    $('.lb-box', lb).innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0" title="${esc(title || 'Message video')}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    $('.lb-t', lb).textContent = title || '';
    lb.classList.add('open'); document.body.classList.add('lock');
    $('.lb-x', lb).focus();
  }
  function closeVideo() {
    if (!lb || !lb.classList.contains('open')) return;
    lb.classList.remove('open'); $('.lb-box', lb).innerHTML = '';
    document.body.classList.remove('lock');
    lbReturn && lbReturn.focus();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-yt-open]');
    if (b) { e.preventDefault(); openVideo(b.dataset.ytOpen, b.dataset.ytTitle); return; }
    if (lb && (e.target === lb || e.target.closest('.lb-x'))) closeVideo();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closeVideo(); setMenu(false); closeMegas();
  });

  // ---------- Message cards ----------
  function card(m) {
    return `<button class="mcard" type="button" data-yt-open="${esc(m.id)}" data-yt-title="${esc(m.title)}">
      <span class="thumb"><img src="https://i.ytimg.com/vi/${esc(m.id)}/mqdefault.jpg" alt="" loading="lazy" width="320" height="180"><span class="tag">${esc(m.day)}</span>${m.dur ? `<span class="dur">${esc(m.dur)}</span>` : ''}</span>
      <h3>${esc(m.title)}</h3>
      <p>${[m.speaker, m.date].filter(Boolean).map(esc).join(', ')}</p>
    </button>`;
  }

  // ---------- Home hero: one looping clip, with Scripture appearing word by word ----------
  // Two copies of the clip cross-fade at the end of each loop, so the loop never jumps, and each
  // new loop brings the next line. If video is blocked (Low Power Mode, data saver), the still
  // frame shows, the lines keep changing on a timer, and the video tries again after the first tap.
  function prepVideo(v) {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
  }
  function initHero(root) {
    const box = $('[data-hero-loop]', root), words = $('[data-hero-words]', root);
    if (!box || !words) return () => {};
    const vids = $$('video', box), toggle = $('[data-hero-toggle]', root), html = document.documentElement;
    const phrases = JSON.parse(words.dataset.phrases || '[]');
    let cur = 0, fading = false, playing = false, started = false, alive = true, inView = true;
    let paused = reduce || saveData, pi = -1, outT = 0, cycleT = 0, fadeT = 0;
    vids.forEach(v => { prepVideo(v); v.loop = false; });

    const render = i => {
      const [text, ref] = phrases[i], list = text.split(' ');
      words.classList.remove('out');
      words.style.setProperty('--n', list.length);
      words.innerHTML = list.map((w, k) => `<span class="w" style="--i:${k}">${w}</span>`).join(' ') + ` <cite>${ref}</cite>`;
    };
    const show = () => {
      if (!alive || !phrases.length) return;
      clearTimeout(outT); clearTimeout(cycleT);
      pi = (pi + 1) % phrases.length; render(pi);
      if (paused) return;
      const v = vids[cur], len = playing && isFinite(v.duration) && v.duration > 4 ? v.duration : 9;
      outT = setTimeout(() => words.classList.add('out'), Math.max(3800, (len - 1.8) * 1000));
      if (!playing) cycleT = setTimeout(show, len * 1000);
    };
    const begin = () => {
      if (!alive || started) return;
      if (html.classList.contains('intro-on')) { cycleT = setTimeout(begin, 250); return; }
      started = true; show();
    };
    const crossfade = () => {
      if (fading || !alive || paused) return;
      fading = true;
      const from = vids[cur], to = vids[1 - cur];
      try { to.currentTime = 0; } catch (e) {}
      const swap = () => {
        to.classList.add('on'); from.classList.remove('on'); cur = 1 - cur; show();
        fadeT = setTimeout(() => { from.pause(); fading = false; }, 1300);
      };
      const p = to.play();
      if (p) p.then(swap).catch(() => { try { from.currentTime = 0; from.play().catch(() => {}); } catch (e) {} fading = false; show(); });
      else swap();
    };
    vids.forEach(v => {
      v.addEventListener('timeupdate', () => {
        if (v !== vids[cur] || !isFinite(v.duration)) return;
        if (v.duration - v.currentTime < 1.25) crossfade();
      });
      v.addEventListener('ended', () => { if (v === vids[cur]) crossfade(); });
    });
    vids[0].addEventListener('playing', () => {
      if (playing) return;
      playing = true; clearTimeout(cycleT);
      if (!started) begin();
    });
    const play = () => { const p = vids[cur].play(); if (p) p.catch(err => { if (err && err.name === 'NotAllowedError') retryOnTap(); }); };
    const retryOnTap = () => document.addEventListener('pointerdown', () => { if (alive && !paused) play(); }, { capture: true, once: true });
    const setPaused = p => {
      paused = p;
      if (toggle) { toggle.setAttribute('aria-pressed', p ? 'true' : 'false'); toggle.setAttribute('aria-label', p ? 'Play background video' : 'Pause background video'); }
      if (p) { vids.forEach(v => v.pause()); clearTimeout(outT); clearTimeout(cycleT); words.classList.remove('out'); }
      else { play(); if (!playing) cycleT = setTimeout(show, 4000); }
    };

    const watchdog = setTimeout(begin, 3000);   // nothing playing yet: start the lines anyway
    if (paused) { setPaused(true); if (phrases.length) render(0); }
    else play();
    const onToggle = () => setPaused(!paused);
    toggle && toggle.addEventListener('click', onToggle);
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (!paused) inView ? vids[cur].play().catch(() => {}) : vids.forEach(v => v.pause()); }, { threshold: .05 });
      io.observe(box);
    }
    return () => {
      alive = false; [outT, cycleT, fadeT, watchdog].forEach(clearTimeout);
      io && io.disconnect(); toggle && toggle.removeEventListener('click', onToggle);
      vids.forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
    };
  }

  // ---------- Per-page setup (runs on load, and on every route in the preview) ----------
  function initPage(root) {
    const cleanups = [];

    cleanups.push(initHero(root));

    // Background verse video: plays only while on screen
    $$('[data-bgvideo]', root).forEach(v => {
      prepVideo(v); v.loop = true;
      const btn = v.parentElement.querySelector('.vid-toggle');
      const retry = () => { if (!userPaused && !v.paused) return; if (!userPaused) v.play().catch(() => {}); };
      document.addEventListener('pointerdown', retry, { capture: true, once: true });
      cleanups.push(() => document.removeEventListener('pointerdown', retry, true));
      let userPaused = reduce;
      const set = p => { btn && (btn.setAttribute('aria-pressed', p ? 'true' : 'false'), btn.setAttribute('aria-label', p ? 'Play background video' : 'Pause background video')); };
      set(userPaused);
      if (btn) btn.addEventListener('click', () => { userPaused = !userPaused; set(userPaused); userPaused ? v.pause() : v.play().catch(() => {}); });
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(([en]) => {
          if (userPaused) return;
          if (en.isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
        }, { threshold: .15 });
        io.observe(v);
        cleanups.push(() => { io.disconnect(); v.pause(); });
      }
    });

    // Toast
    const toast = $('[data-toast]', root);
    if (toast) {
      if (store.get('basf-toast') === 'closed') toast.hidden = true;
      $('[data-toast-close]', toast).addEventListener('click', () => { toast.hidden = true; store.set('basf-toast', 'closed'); });
    }

    // Sunday rows: image follows the pointer
    const peek = $('.peek', root);
    if (peek && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const img = $('img', peek);
      let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
      const loop = () => { x += (tx - x) * .18; y += (ty - y) * .18; peek.style.left = x + 'px'; peek.style.top = y + 'px'; raf = requestAnimationFrame(loop); };
      $$('.row[data-img]', root).forEach(row => {
        row.addEventListener('pointerenter', e => {
          img.src = row.dataset.img; tx = x = e.clientX; ty = y = e.clientY;
          peek.classList.add('on'); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
        });
        row.addEventListener('pointermove', e => { tx = e.clientX + 40; ty = e.clientY; });
        row.addEventListener('pointerleave', () => { peek.classList.remove('on'); cancelAnimationFrame(raf); });
      });
      cleanups.push(() => cancelAnimationFrame(raf));
    }

    // Recent messages
    $$('[data-msg-recent]', root).forEach(el => {
      const skip = el.dataset.skip;
      el.innerHTML = MESSAGES.filter(m => m.id !== skip).slice(0, +el.dataset.msgRecent).map(card).join('');
    });

    // Message library: filter, search, load more
    const lib = $('[data-msg-grid]', root);
    if (lib) {
      const chips = $$('[data-filter]', root);
      const search = $('[data-msg-search]', root);
      const more = $('[data-more]', root);
      const count = $('[data-msg-count]', root);
      const PAGE = 9;
      let filter = 'all', q = '', shown = PAGE;
      const render = () => {
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        const list = MESSAGES.filter(m => (filter === 'all' || m.day.toLowerCase() === filter)
          && words.every(w => (m.title + ' ' + m.speaker).toLowerCase().includes(w)));
        lib.innerHTML = list.slice(0, shown).map(card).join('') || '<p class="empty">No messages match that search. Try a speaker’s name or a different word.</p>';
        if (count) count.textContent = `${list.length} message${list.length === 1 ? '' : 's'}`;
        if (more) more.hidden = list.length <= shown;
      };
      chips.forEach(c => c.addEventListener('click', () => {
        filter = c.dataset.filter; shown = PAGE;
        chips.forEach(x => x.setAttribute('aria-pressed', String(x === c)));
        render();
      }));
      search && search.addEventListener('input', () => { q = search.value; shown = PAGE; render(); });
      more && more.addEventListener('click', () => { shown += PAGE; render(); });
      render();
    }

    // Contact form: sends through the website (worker/index.js) to the church inbox.
    // If that isn't available (local file, outage), it falls back to the visitor's email app.
    const form = $('[data-note-form]', root);
    if (form) {
      const loadedAt = Date.now();
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const f = form.elements, out = $('.form-msg', form), btn = $('button[type=submit]', form);
        const data = { name: f.name.value.trim(), email: f.email.value.trim(), topic: f.topic.value, message: f.message.value.trim(), company: f.company.value, t: loadedAt };
        if (!data.name || !data.email || !data.message) {
          out.textContent = 'Add your name, your email and a message, then send again.';
          (!data.name ? f.name : !data.email ? f.email : f.message).focus(); return;
        }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) { out.textContent = 'That email address doesn’t look right. Check it and send again.'; f.email.focus(); return; }
        btn.disabled = true; btn.textContent = 'Sending…'; out.textContent = '';
        const mailto = () => {
          window.location.href = `mailto:${form.dataset.fallback || 'southfloridabelieversassembly@gmail.com'}?subject=${encodeURIComponent(data.topic + ' (from the website)')}&body=${encodeURIComponent(data.message + '\n\n' + data.name + '\n' + data.email)}`;
          out.textContent = 'We couldn’t send it from the website, so your email app should open with the message ready to send.';
        };
        if (!form.dataset.endpoint) {        // github.io copy: no server, so hand it to the email app
          mailto(); out.textContent = 'Your email app should open with your message ready. Press send there to reach us.';
          btn.disabled = false; btn.textContent = 'Send message'; return;
        }
        try {
          const res = await fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.ok) { form.reset(); out.textContent = `Thank you, ${data.name.split(' ')[0]}. Your message was sent, and we’ll reply to ${data.email}.`; }
          else if (res.status === 400 && json.error) out.textContent = json.error;
          else mailto();
        } catch (err) { mailto(); }
        btn.disabled = false; btn.textContent = 'Send message';
      });
    }

    // Contact form: links like /contact?topic=gospel pick the topic
    if (form) {
      const key = new URLSearchParams(location.search || location.hash.split('?')[1] || '').get('topic');
      const opt = key && $$('option[data-key]', form).find(o => o.dataset.key === key);
      if (opt) form.elements.topic.value = opt.value;
    }

    // Opening flipbook (Home, once per visit). The <head> decides whether it runs, so nothing flashes.
    const html = document.documentElement;
    const intro = $('[data-intro]', root);
    if (intro && html.classList.contains('intro-on')) {
      store.set('basf-intro', '1');
      const frames = $$('.intro-f', intro);
      let i = 0, timer = 0, done = false;
      const skipEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
      const finish = () => {
        if (done) return; done = true; clearTimeout(timer);
        skipEvents.forEach(ev => window.removeEventListener(ev, finish, true));
        html.classList.add('intro-lift'); intro.classList.add('lift');
        setTimeout(() => { html.classList.remove('intro-on', 'intro-lift'); intro.remove(); }, 820);
      };
      const step = () => {
        frames.forEach((f, n) => f.classList.toggle('on', n === i));
        i++;
        timer = setTimeout(i < frames.length ? step : finish, i < frames.length ? 300 : 380);
      };
      skipEvents.forEach(ev => window.addEventListener(ev, finish, { capture: true, passive: true }));
      if (document.hidden) finish(); else step();
      cleanups.push(finish);
    } else {
      html.classList.remove('intro-on');
      if (intro) intro.remove();
    }

    // Sections whose shared background shifts colour as each one reaches the middle of the screen
    $$('[data-tones]', root).forEach(wrap => {
      if (!('IntersectionObserver' in window)) return;
      const io = new IntersectionObserver(ens => ens.forEach(en => {
        if (en.isIntersecting) wrap.style.setProperty('--tone-now', `var(--tone-${en.target.dataset.tone})`);
      }), { rootMargin: '-50% 0px -50% 0px' });
      $$('[data-tone]', wrap).forEach(sec => io.observe(sec));
      cleanups.push(() => io.disconnect());
    });

    paintNext();
    return () => cleanups.forEach(fn => { try { fn(); } catch (e) {} });
  }

  // ---------- Colour picker (preview build only) ----------
  const themer = $('.themer');
  if (themer) {
    const btn = $('.themer-btn', themer);
    const opts = $$('.themer-opt', themer);
    const label = $('[data-theme-name]', themer);
    const meta = $('meta[name="theme-color"]');
    const apply = t => {
      document.documentElement.dataset.theme = t;
      opts.forEach(o => o.setAttribute('aria-pressed', String(o.dataset.theme === t)));
      const cur = opts.find(o => o.dataset.theme === t);
      if (label && cur) label.textContent = $('b', cur).textContent;
      if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--dark').trim();
      try { localStorage.setItem('basf-theme', t); } catch (e) {}
    };
    let saved = null; try { saved = localStorage.getItem('basf-theme'); } catch (e) {}
    apply(opts.some(o => o.dataset.theme === saved) ? saved : 'gold');
    btn.addEventListener('click', () => { const o = !themer.classList.contains('open'); themer.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); });
    opts.forEach(o => o.addEventListener('click', () => apply(o.dataset.theme)));
    document.addEventListener('click', e => { if (!themer.contains(e.target)) { themer.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  }

  // ---------- Preview build: every page lives in this one file ----------
  const templates = $$('template[data-page]');
  if (templates.length) {
    const routes = Object.fromEntries(templates.map(t => [t.dataset.page, t]));
    const main = $('#main');
    let cleanup = null;
    const go = () => {
      const h = location.hash;
      if (h && !h.startsWith('#/')) {                 // in-page anchor
        const el = document.getElementById(decodeURIComponent(h.slice(1)));
        if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        return;
      }
      const name = (h.slice(2) || 'home').split(/[?#]/)[0];
      const t = routes[name] || routes.home;
      if (cleanup) cleanup();
      closeVideo(); setMenu(false); closeMegas();
      main.replaceChildren(t.content.cloneNode(true));
      document.title = t.dataset.title;
      document.body.dataset.page = t.dataset.page;
      $$('[data-nav]').forEach(a => {
        if (a.dataset.nav === t.dataset.page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      $$('[data-group]').forEach(b => b.classList.toggle('active', b.dataset.group === t.dataset.group));
      window.scrollTo(0, 0);
      cleanup = initPage(main);
      onScroll();
    };
    window.addEventListener('hashchange', go);
    go();
  } else {
    initPage(document);
    onScroll();
  }
})();
