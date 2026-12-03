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

  // ---------- Hero montage: B&W fast cuts with glitch transitions ----------
  // Plays stock video when the browser allows it. If video is blocked (Low Power
  // Mode, data saver, a strict preview window) it falls back to the same cut-and-
  // glitch effect over still photos, and tries video again after the first tap.
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#F0B23C';
  function prepVideo(v) {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
  }
  function initMontage(root) {
    const toggle = $('[data-montage-toggle]');
    const vids = $$('.m-vid', root);
    const imgs = $$('.m-img', root);
    const canvas = $('.m-glitch', root);
    const ctx = canvas.getContext('2d');
    const CUT = 3200, GLITCH = 260;
    const pattern = root.dataset.videoPattern || '';   // set once scripts/prepare_videos.sh has run
    const src = (id, q) => pattern ? pattern.replace('{id}', id) : `https://assets.mixkit.co/videos/${id}/${id}-${q}.mp4`;
    let clips = root.dataset.clips ? JSON.parse(root.dataset.clips) : [
      { id: 30307, start: 1.0 },  // light through palm trees
      { id: 49238, start: 0.6 },  // an old Bible, close up
      { id: 5901,  start: 1.5 },  // young people gathering to pray
      { id: 17386, start: 0.5 },  // pages turning
      { id: 44504, start: 1.0 },  // sunset through palm leaves
      { id: 47874, start: 1.0 },  // Bible study together
      { id: 48607, start: 1.0 },  // studying the Bible at night
      { id: 1170,  start: 1.0 }   // sun over palms and water
    ];
    const photos = (root.dataset.photos || '').split('|').filter(Boolean);
    if (saveData) clips = [];
    let mode = 'video', ptr = 0, pptr = 0, active = null, activeImg = null, timer = null, watchdog = null;
    let paused = false, inView = true, alive = true, started = false, waited = 0;
    vids.forEach(v => { prepVideo(v); v.loop = true; });

    const isReady = v => v.dataset.ready === '1' || v.readyState >= 3;
    const warm = v => { if (alive && !paused && inView) { const p = v.play(); if (p) p.catch(() => {}); } };
    function queue(v) {
      if (!clips.length) { if (mode === 'video') toPhoto(false); return; }
      let clip = clips[ptr % clips.length]; ptr++;
      if (active && clips.length > 1 && String(clip.id) === active.dataset.id) { clip = clips[ptr % clips.length]; ptr++; }
      load(v, clip);
    }
    function load(v, clip) {
      v.dataset.q = pattern ? 'local' : '720'; v.dataset.id = clip.id; v.dataset.ready = '';
      v.onloadedmetadata = () => { try { v.currentTime = Math.min(clip.start, Math.max(0, v.duration - 4)); } catch (e) {} };
      v.oncanplay = () => { v.dataset.ready = '1'; };
      v.onplaying = () => { v.dataset.ready = '1'; };
      v.ontimeupdate = () => { if (!v.paused && v.currentTime > 0) started = true; };
      v.onerror = () => {
        if (!alive) return;
        if (v.dataset.q === '720') { v.dataset.q = '360'; v.src = src(clip.id, '360'); v.load(); if (v !== active) warm(v); return; }
        clips = clips.filter(c => c.id !== clip.id);
        ptr = Math.max(0, ptr - 1);
        queue(v);
      };
      v.src = src(clip.id, '720');
      v.load();
      if (v !== active) warm(v);   // iPhones only buffer a video once it is playing
    }
    function showVid(v) {
      vids.forEach(x => x.classList.toggle('on', x === v));
      imgs.forEach(i => i.classList.remove('on'));
      active = v;
      const p = v.play();
      if (p) p.catch(err => { if (err && err.name === 'NotAllowedError') toPhoto(true); });
    }
    // ----- photo fallback -----
    function nextPhoto(img, cb) {
      if (!photos.length) return;
      const url = photos[pptr % photos.length]; pptr++;
      if (img.src === url && img.complete) { cb && cb(); return; }
      img.onload = () => cb && cb();
      img.onerror = () => { cb && cb(); };
      img.src = url;
    }
    function toPhoto(retry) {
      if (!alive || mode === 'photo') return;
      mode = 'photo';
      clearTimeout(watchdog);
      vids.forEach(v => { v.pause(); v.classList.remove('on'); });
      if (!photos.length) return;
      activeImg = imgs[0];
      nextPhoto(activeImg, () => { if (mode === 'photo') { activeImg.classList.add('on'); } });
      nextPhoto(imgs[1]);
      if (!paused) start();
      if (retry) gestureRetry();
    }
    function gestureRetry() {
      const tryVideo = () => {
        removeGesture();
        if (!alive || !clips.length) return;
        const v = vids[0];
        if (!v.src) queue(v);
        const p = v.play();
        if (p) p.then(() => {
          if (!alive) return;
          mode = 'video'; started = true;
          showVid(v);
          queue(vids[1]);
          if (!paused) start();
        }).catch(() => {});
      };
      const removeGesture = () => ['pointerdown', 'keydown', 'touchend'].forEach(t => document.removeEventListener(t, tryVideo, true));
      ['pointerdown', 'keydown', 'touchend'].forEach(t => document.addEventListener(t, tryVideo, { capture: true, once: true }));
      cleanupGesture = removeGesture;
    }
    let cleanupGesture = () => {};
    // ----- glitch transition, drawn from video frames or photos -----
    function drawCover(el, offX = 0, y = 0, h = canvas.height) {
      const vw = el.videoWidth || el.naturalWidth, vh = el.videoHeight || el.naturalHeight; if (!vw) return;
      const cw = canvas.width, ch = canvas.height;
      const s = Math.max(cw / vw, ch / vh), sw = cw / s, sh = ch / s;
      const sx = (vw - sw) / 2, sy = (vh - sh) / 2 + (y / ch) * sh;
      try { ctx.drawImage(el, sx, sy, sw, (h / ch) * sh, offX, y, cw, h); } catch (e) {}
    }
    function glitch(from, to) {
      if (reduce) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(root.clientWidth * dpr);
      canvas.height = Math.round(root.clientHeight * dpr);
      const w = canvas.width, h = canvas.height, bar = accent();
      canvas.classList.add('go'); root.classList.remove('cut'); void root.offsetWidth; root.classList.add('cut');
      const t0 = performance.now();
      (function frame(t) {
        const p = (t - t0) / GLITCH;
        if (p >= 1 || !alive) { canvas.classList.remove('go'); return; }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.filter = 'grayscale(1) contrast(1.3) brightness(.9)';
        drawCover(p < .45 ? from : to);
        ctx.filter = 'none';                     // slices of colour bleed through on the cut
        for (let i = 0; i < 7; i++) {
          const y = Math.random() * h, sh = 4 + Math.random() * h * .07;
          drawCover(Math.random() < .6 ? to : from, (Math.random() - .5) * w * .14, y, sh);
        }
        ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = .3;
        drawCover(to, 12 * (1 - p));
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .9; ctx.fillStyle = bar;
        for (let i = 0; i < 2; i++) if (Math.random() < .6) ctx.fillRect(0, Math.random() * h, w, 2 + Math.random() * 5);
        requestAnimationFrame(frame);
      })(t0);
    }
    function cut() {
      if (!alive || paused || !inView) return;
      if (mode === 'photo') {
        if (photos.length < 2) return;
        const next = activeImg === imgs[0] ? imgs[1] : imgs[0];
        const prev = activeImg;
        if (!next.complete || !next.naturalWidth) { nextPhoto(next); timer = setTimeout(cut, 400); return; }
        glitch(prev, next);
        setTimeout(() => {
          if (!alive || mode !== 'photo') return;
          next.classList.remove('on'); void next.offsetWidth; next.classList.add('on'); prev.classList.remove('on');
          activeImg = next; nextPhoto(prev);
        }, GLITCH * .45);
        timer = setTimeout(cut, CUT);
        return;
      }
      if (clips.length < 2) return;
      const next = active === vids[0] ? vids[1] : vids[0];
      if (!isReady(next)) {
        waited += 300; warm(next);
        if (waited > 2700) { waited = 0; queue(next); timer = setTimeout(cut, CUT); return; }  // skip this cut; current clip keeps looping
        timer = setTimeout(cut, 300); return;
      }
      waited = 0;
      const prev = active;
      glitch(prev, next);
      setTimeout(() => { if (!alive || mode !== 'video') return; showVid(next); prev.pause(); queue(prev); }, GLITCH * .45);
      timer = setTimeout(cut, CUT);
    }
    function start() {
      clearTimeout(timer);
      if (mode === 'video') { if (active) { const p = active.play(); if (p) p.catch(() => {}); } vids.filter(v => v !== active && !isReady(v)).forEach(warm); }
      timer = setTimeout(cut, CUT);
    }
    function stop() { clearTimeout(timer); vids.forEach(v => v.pause()); }
    function setPaused(p) {
      paused = p;
      if (toggle) { toggle.setAttribute('aria-pressed', p ? 'true' : 'false'); toggle.setAttribute('aria-label', p ? 'Play background video' : 'Pause background video'); }
      p ? stop() : start();
    }

    if (!clips.length) toPhoto(false);
    else {
      queue(vids[0]); showVid(vids[0]);
      if (clips.length > 1) queue(vids[1]);
      // If nothing is actually playing after a few seconds, switch to photos
      watchdog = setTimeout(() => { if (mode === 'video' && !started && !paused) toPhoto(true); }, 4500);
    }
    if (reduce) setPaused(true); else start();
    const onToggle = () => setPaused(!paused);
    toggle && toggle.addEventListener('click', onToggle);
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (!paused) inView ? start() : stop(); }, { threshold: .1 });
      io.observe(root);
    }
    const onVis = () => { if (!paused) document.hidden ? stop() : start(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false; stop(); clearTimeout(watchdog); io && io.disconnect(); cleanupGesture();
      document.removeEventListener('visibilitychange', onVis);
      toggle && toggle.removeEventListener('click', onToggle);
      vids.forEach(v => { v.onerror = null; v.removeAttribute('src'); v.load(); });
    };
  }

  // ---------- Per-page setup (runs on load, and on every route in the preview) ----------
  function initPage(root) {
    const cleanups = [];

    const m = $('[data-montage]', root);
    if (m) cleanups.push(initMontage(m));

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

    // "Gathered": the video card shrinks in front of the giant word as you scroll
    const story = $('[data-story]', root);
    if (story) {
      const geo = () => {
        const vw = document.documentElement.clientWidth, vh = window.innerHeight, phone = vw < 720;
        const w = phone ? vw * .84 : Math.min(vw * .46, 820), h = phone ? vw * .63 : Math.min(vw * .28, 500);
        const cy = phone ? vh * .6 : vh / 2;
        return { x: (vw - w) / 2, t: cy - h / 2, b: vh - cy - h / 2 };
      };
      const paint = (p, e) => {
        const g = geo();
        story.style.setProperty('--p', p.toFixed(4));
        story.style.setProperty('--e', e.toFixed(4));
        story.style.setProperty('--ix', (g.x * e).toFixed(1) + 'px');
        story.style.setProperty('--it', (g.t * e).toFixed(1) + 'px');
        story.style.setProperty('--ib', (g.b * e).toFixed(1) + 'px');
        story.style.setProperty('--rad', (22 * e).toFixed(1) + 'px');
        story.classList.toggle('ready', e > .9);
      };
      if (reduce) {
        story.classList.add('ready');          // static: the card sits at its final size
      } else {
        story.classList.add('live');
        let raf = 0;
        const update = () => {
          raf = 0;
          const r = story.getBoundingClientRect(), run = r.height - window.innerHeight;
          const p = Math.min(1, Math.max(0, -r.top / run));
          const k = Math.min(1, p / .5), e = 1 - Math.pow(1 - k, 3);
          paint(p, e);
        };
        const onS = () => { if (!raf) raf = requestAnimationFrame(update); };
        window.addEventListener('scroll', onS, { passive: true });
        window.addEventListener('resize', onS);
        update();
        cleanups.push(() => { window.removeEventListener('scroll', onS); window.removeEventListener('resize', onS); cancelAnimationFrame(raf); });
      }
    }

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
