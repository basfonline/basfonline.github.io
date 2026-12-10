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
  function nyNow(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(date);
    const get = t => parts.find(p => p.type === t).value;
    return {
      wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')),
      y: +get('year'), mo: +get('month'), d: +get('day'), h: (+get('hour')) % 24, mi: +get('minute')
    };
  }
  const fmtTime = (h, m) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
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
    // Always the day's name ("Thursday, 5:00 PM"): "Today" reads wrong to someone up after midnight
    $$('[data-next-name]').forEach(el => { el.textContent = next.ev.name; });
    $$('[data-next-when]').forEach(el => { el.textContent = `${DAYS[next.d]}, ${fmtTime(next.ev.h, next.ev.m)}`; });
    $$('[data-next-where]').forEach(el => { el.textContent = next.ev.where || ''; el.hidden = !next.ev.where; });
    $$('[data-next-link]').forEach(el => {
      const dirs = next.ev.details === 'directions';
      el.textContent = dirs ? 'Get directions' : 'Contact us for details';
      el.href = dirs ? el.dataset.dirs : contactHref(el.dataset.contact, next.ev.topic, next.ev.name);
      if (dirs) { el.target = '_blank'; el.rel = 'noopener'; } else { el.removeAttribute('target'); el.removeAttribute('rel'); }
    });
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
  // ---------- Happening this week (Home): the next seven days ----------
  // Until the church's Google Calendar is connected, this is built from the weekly meetings in
  // content/site.json. Once connected, content/events.json holds the calendar's events instead.
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // "Contact us for details": the Contact page with a topic, or an email named after the meeting while that page is coming soon
  function contactHref(base, topic, name) {
    if (base.startsWith('mailto:')) return `${base}?subject=${encodeURIComponent(name || 'A question')}`;
    return `${document.documentElement.dataset.bundle ? '#' : ''}${base}?topic=${topic || 'visit'}`;
  }
  const nameKey = t => String(t || '').replace(/’/g, "'").toLowerCase().replace(/\s+/g, ' ').trim();
  function daysLabel(set) {
    const d = [...set].sort();
    if (d.join() === '1,2,3,4,5') return 'Weekdays';
    if (d.length === 7) return 'Every day';
    const names = d.map(x => DAYS[x] + 's');
    return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }
  // "Happening this week": one card per meeting or event in the next seven days, soonest first.
  function renderWeek() {
    const list = $('[data-week]');
    if (!list) return;
    const DIRECTIONS = list.dataset.dirs, CONTACT_URL = list.dataset.contact;
    const EV = window.BASF_EVENTS || { events: [] };
    const n = nyNow(), today = Date.UTC(n.y, n.mo - 1, n.d), nowMin = n.h * 60 + n.mi, horizon = nowMin + 7 * 1440;
    const meetingByName = {};
    SCHEDULE.forEach(s => { meetingByName[nameKey(s.name)] = s; });
    const occ = [];
    const add = (o, dayIndex) => {
      const dt = new Date(today + dayIndex * 864e5);
      o.day = dayIndex; o.wd = dt.getUTCDay(); o.mo = dt.getUTCMonth(); o.d = dt.getUTCDate();
      o.start = dayIndex * 1440 + (o.allDay ? 0 : o.h * 60 + o.m);
      o.end = o.allDay ? (dayIndex + 1) * 1440 : o.start + o.len;
      if (o.end > nowMin && o.start < horizon) occ.push(o);
    };
    if (EV.source !== 'google') {
      for (let i = 0; i <= 7; i++) {
        const wd = (n.wd + i) % 7;
        SCHEDULE.forEach(s => { if (s.days.includes(wd)) add({ ...s, name: s.card || s.name, key: nameKey(s.card || s.name) }, i); });
      }
    }
    (EV.events || []).forEach(e => {
      const start = new Date(e.start); if (isNaN(start)) return;
      const p = nyNow(start), i = Math.round((Date.UTC(p.y, p.mo - 1, p.d) - today) / 864e5);
      const len = e.end ? Math.max(30, (new Date(e.end) - start) / 60000) : 60;
      const same = meetingByName[nameKey(e.title)], name = same ? same.card || same.name : e.title, key = nameKey(name);
      const pic = same || (EV.photos || {})[key] || EV.fallback || {};
      add({ key, name, h: p.h, m: p.mi, len, allDay: !!e.allDay, where: e.where || '', details: e.details || '',
        link: e.link || '', topic: e.topic || 'visit', blurb: e.blurb || (same ? same.blurb : ''), img: pic.img, alt: pic.alt || '' }, i);
    });
    const groups = new Map();
    occ.sort((a, b) => a.start - b.start).forEach(o => { if (!groups.has(o.key)) groups.set(o.key, []); groups.get(o.key).push(o); });
    const place = it => {
      if (it.details === 'directions' && it.where) return `<a href="${esc(it.link || DIRECTIONS)}" target="_blank" rel="noopener">${esc(it.where)}</a>`;
      if (it.details === 'contact') return `${it.where === 'Zoom' ? 'On Zoom. ' : it.where ? esc(it.where) + '. ' : ''}<a href="${esc(contactHref(CONTACT_URL, it.topic, it.name))}">Contact us for details</a>`;
      if (it.link) return `${it.where ? esc(it.where) + '. ' : ''}<a href="${esc(it.link)}" target="_blank" rel="noopener">More details</a>`;
      return esc(it.where || '');
    };
    const cards = [...groups.values()].map(g => {
      const it = g[0], days = new Set(g.map(o => o.wd));
      const sameTime = g.every(o => o.allDay === it.allDay && o.h === it.h && o.m === it.m);
      const time = it.allDay ? '' : ', ' + fmtTime(it.h, it.m);
      const when = days.size > 1 ? daysLabel(days) + (sameTime ? time : '') : `${DAYS[it.wd]}${time}`;
      const live = g.some(o => !o.allDay && o.start <= nowMin && nowMin < o.end);
      return `<li class="ec${live ? ' is-live' : ''}"><div class="ec-img">${it.img ? `<img src="${esc(it.img)}" alt="${esc(it.alt)}" loading="lazy" decoding="async">` : ''}</div>` +
        `<div class="ec-body"><h3 class="ec-name">${esc(it.name)}</h3><p class="ec-when">${esc(when)}${live ? ' <em class="ec-now">Now</em>' : ''}</p>` +
        (it.blurb ? `<p class="ec-blurb">${esc(it.blurb)}</p>` : '') + (place(it) ? `<p class="ec-where">${place(it)}</p>` : '') + '</div></li>';
    });
    const html = cards.join('') || '<li class="ec ec-empty"><div class="ec-body"><h3 class="ec-name">Nothing on the calendar this week</h3><p class="ec-blurb">We still meet every Sunday at 6565 Stirling Rd, Davie.</p></div></li>';
    if (list._html !== html) { list.innerHTML = html; list._html = html; updateEvNav(); }
  }
  // Arrow buttons beside the heading scroll the cards on computers; phones swipe.
  function updateEvNav() {
    const list = $('[data-week]'), nav = $('[data-ev-nav]');
    if (!list || !nav) return;
    const max = list.scrollWidth - list.clientWidth;
    nav.hidden = max < 8;
    const [prev, next] = nav.querySelectorAll('button');
    prev.disabled = list.scrollLeft < 8;
    next.disabled = list.scrollLeft > max - 8;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ev-step]');
    if (!b) return;
    const list = $('[data-week]'), card = list && list.querySelector('.ec');
    if (!card) return;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    list.scrollBy({ left: Number(b.dataset.evStep) * (card.offsetWidth + gap), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  setInterval(() => { paintNext(); renderWeek(); }, 60000);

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

  // Christmas touches in the footer (Santa hat, light snow) from 1 December to 6 January, New York time
  { const n = nyNow(); if (n.mo === 12 || (n.mo === 1 && n.d <= 6)) document.documentElement.classList.add('xmas'); }

  // ---------- Header, dropdowns, full-screen menu ----------
  const header = $('.hdr');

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
  // A menu link to a spot on this page (Ministries): close the menu, and replay the glow if it's the same spot
  $$('.mega a').forEach(a => a.addEventListener('click', () => {
    closeMegas();
    const u = new URL(a.href, location.href);
    if (u.pathname === location.pathname && u.hash && u.hash === location.hash) {
      const el = document.getElementById(u.hash.slice(1));
      if (el) el.classList.toggle('re');
    }
  }));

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

  // Your first Sunday: opens from Preview on the visit card and from I'm New (any link to #first-sunday)
  const firstDlg = document.getElementById('first-sunday');
  if (firstDlg && firstDlg.showModal) {
    const openFirst = () => {
      if (firstDlg.open) return;
      if (mnav && mnav.classList.contains('open')) setMenu(false);
      firstDlg.showModal(); document.documentElement.classList.add('fs-lock');
    };
    const closeFirst = () => { if (firstDlg.open) firstDlg.close(); };
    firstDlg.addEventListener('close', () => document.documentElement.classList.remove('fs-lock'));
    firstDlg.addEventListener('click', e => {
      if (e.target === firstDlg || e.target.closest('[data-first-close]')) closeFirst();
      if (e.target.closest('[data-yt-open]')) closeFirst();   // the video plays in its own window
    });
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-first-open], a[href$="#first-sunday"]');
      if (!t) return;
      e.preventDefault(); openFirst();
    });
    // Arriving from another page's I'm New: open it once the loading screen has gone
    if (location.hash === '#first-sunday') {
      history.replaceState(null, '', location.pathname + location.search);
      const wait = () => document.documentElement.classList.contains('ld-on') ? setTimeout(wait, 200) : openFirst();
      wait();
    }
  }
  // Phone menu: About and Ministries open to show their pages, one at a time
  mnav && $$('.mnav-acc', mnav).forEach(btn => {
    const sub = document.getElementById(btn.getAttribute('aria-controls')), inner = sub && sub.firstElementChild;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      if (open) $$('.mnav-acc[aria-expanded="true"]', mnav).forEach(o => o !== btn && o.click());   // one open at a time
      btn.setAttribute('aria-expanded', String(open));
      sub.classList.toggle('open', open);
      if (inner) inner.inert = !open;
    });
  });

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

  // ---------- Home hero: the latest message, muted, in black and white, with Scripture word by word ----------
  // The newest YouTube message plays silently behind the page (like a sermon loop). Until it is
  // actually playing, and whenever YouTube can't play it (blocked, data saver, reduced motion), the
  // message's still frame shows instead. A new line of Scripture appears every few seconds.
  function prepVideo(v) {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
  }
  let heroIsReady = false;
  const markHeroReady = () => { if (heroIsReady) return; heroIsReady = true; document.dispatchEvent(new Event('basf:hero-ready')); };
  function initHero(root) {
    const box = $('[data-hero-yt]', root);
    if (!box) { markHeroReady(); return () => {}; }
    heroIsReady = false;
    const toggle = $('[data-hero-toggle]', root);
    let alive = true, paused = reduce || saveData, frame = null, shown = false, showT = 0;

    // YouTube player, controlled through postMessage (no extra script to download)
    const send = (func, args = []) => { try { frame && frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); } catch (e) {} };
    const noCaptions = () => { send('unloadModule', ['captions']); send('unloadModule', ['cc']); };
    const onMsg = e => {
      if (!frame || e.source !== frame.contentWindow) return;
      let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
      if (!d) return;
      const state = d.event === 'onStateChange' ? d.info : (d.info && d.info.playerState);
      if (state === 1) {
        noCaptions();
        // Wait for YouTube's own start-up buttons to fade before revealing the video
        if (!shown && !showT) showT = setTimeout(() => { shown = true; box.classList.add('playing'); noCaptions(); markHeroReady(); }, 2200);
      }
    };
    const load = () => {
      if (frame) return;
      if (location.protocol === 'file:') { markHeroReady(); return; }   // YouTube refuses to play inside a file opened from disk
      const id = encodeURIComponent(box.dataset.heroYt), start = parseInt(box.dataset.start, 10) || 0;
      frame = document.createElement('iframe');
      frame.className = 'hero-ytf'; frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
      frame.title = 'Latest message, playing silently in the background';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture';
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}` +
        `&playsinline=1&rel=0&modestbranding=1&disablekb=1&iv_load_policy=3&cc_load_policy=0&fs=0&start=${start}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
      frame.addEventListener('load', () => {
        try { frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (e) {}
      });
      window.addEventListener('message', onMsg);
      box.appendChild(frame);
    };
    const setPaused = p => {
      paused = p;
      if (toggle) { toggle.setAttribute('aria-pressed', p ? 'true' : 'false'); toggle.setAttribute('aria-label', p ? 'Play background video' : 'Pause background video'); }
      if (p) send('pauseVideo');
      else if (frame) send('playVideo');
      else load();
    };

    if (paused) { setPaused(true); markHeroReady(); } else load();
    const onToggle = () => setPaused(!paused);
    toggle && toggle.addEventListener('click', onToggle);
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([en]) => { if (!paused && frame) send(en.isIntersecting ? 'playVideo' : 'pauseVideo'); }, { threshold: .05 });
      io.observe(box);
    }
    return () => {
      alive = false; clearTimeout(showT);
      io && io.disconnect(); toggle && toggle.removeEventListener('click', onToggle);
      window.removeEventListener('message', onMsg);
      if (frame) frame.remove();
    };
  }

  // ---------- Per-page setup (runs on load, and on every route in the preview) ----------

  // ---------- Loading screen verse: gold dust gathers into the words ----------
  // The verse is drawn once off-screen, sampled into a few thousand points, and grains of gold dust
  // scattered across the screen flow into those points in reading order, turning white as they land.
  // Then the real text fades in over them, crisp. When the loader leaves, the dust lifts away upward.
  function verseDust(loader, onFormed) {
    const q = $('[data-verse]', loader);
    const words = q ? [...q.children] : [];
    if (!words.length || !window.CanvasRenderingContext2D) return null;
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    cv.className = 'ld-cv';
    loader.insertBefore(cv, $('.ld-in', loader));
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.scale(dpr, dpr);
    const GOLD = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#f0b23c', PALE = '#ffe6a8';
    let pts = [], t0 = 0, raf = 0, mode = 'gather', scatterAt = 0, formed = false;
    const ease = t => 1 - Math.pow(1 - t, 4);

    function sample() {
      const cs = getComputedStyle(q), fs = parseFloat(cs.fontSize);
      const lh = parseFloat(cs.lineHeight) || fs * 1.05;
      const box = q.getBoundingClientRect();
      const bx = Math.max(0, Math.floor(box.left) - 4), by = Math.max(0, Math.floor(box.top) - 4);
      const bw = Math.min(W - bx, Math.ceil(box.width) + 8), bh = Math.min(H - by, Math.ceil(box.height) + 8);
      const off = document.createElement('canvas');
      off.width = bw; off.height = bh;
      const o = off.getContext('2d');
      o.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      o.fillStyle = '#fff'; o.textBaseline = 'alphabetic';
      const m = o.measureText('Hg');
      const asc = m.fontBoundingBoxAscent || fs * .8, desc = m.fontBoundingBoxDescent || fs * .2;
      words.forEach(w => {   // draw each word where the page put it, on its baseline
        const r = w.getBoundingClientRect();
        o.fillText(w.textContent, r.left - bx, r.top - by + (lh - (asc + desc)) / 2 + asc);
      });
      const data = o.getImageData(0, 0, bw, bh).data;
      const cap = W < 600 ? 1500 : 2800;
      let gap = Math.max(2, Math.round(fs / 26)), found;
      do {
        found = [];
        for (let y = 0; y < bh; y += gap) for (let x = 0; x < bw; x += gap) if (data[(y * bw + x) * 4 + 3] > 140) found.push([x + bx, y + by]);
        gap++;
      } while (found.length > cap && gap < 12);
      const rows = Math.max(1, Math.round(box.height / lh));
      pts = found.map(([x, y]) => {
        const line = Math.min(rows - 1, Math.floor((y - box.top) / lh));
        const order = (line + (x - box.left) / box.width) / rows;          // 0 → 1 in reading order
        const sx = Math.random() * W, sy = Math.random() * H;
        const mx = (sx + x) / 2 + (Math.random() - .5) * 220, my = (sy + y) / 2 + (Math.random() - .5) * 220;
        return { x, y, sx, sy, mx, my, d: 250 + order * 1100 + Math.random() * 200, dur: 800 + Math.random() * 350,
                 s: Math.random() < .2 ? 2.4 : 1.6, tw: Math.random() * 6.28, vx: (Math.random() - .5) * 90, vy: -(70 + Math.random() * 230) };
      });
    }

    function frame(now) {
      if (!t0) t0 = now;
      const t = now - t0;
      // fade what was drawn last frame instead of wiping it, so moving grains leave short streaks of light
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.fillStyle = mode === 'gather' ? 'rgba(0,0,0,.3)' : 'rgba(0,0,0,.22)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      let landed = 0;
      for (const p of pts) {
        let x, y, a, c;
        if (mode === 'gather') {
          const k = Math.min(1, Math.max(0, (t - p.d) / p.dur));
          if (k === 0) {   // waiting: faint twinkling dust where it was scattered
            x = p.sx; y = p.sy; a = .14 + .14 * Math.sin(p.tw + t / 260); c = GOLD;
          } else {
            const e = ease(k), u = 1 - e;
            x = u * u * p.sx + 2 * u * e * p.mx + e * e * p.x;
            y = u * u * p.sy + 2 * u * e * p.my + e * e * p.y;
            a = .45 + .55 * e; c = e > .9 ? PALE : GOLD;
            if (k === 1) landed++;
          }
        } else {   // scatter: lift up and drift, fading back to gold
          const k = Math.min(1, (now - scatterAt) / 1000), e = 1 - Math.pow(1 - k, 2);
          x = p.x + p.vx * e; y = p.y + p.vy * e; a = 1 - k; c = k < .2 ? '#fff' : k < .45 ? PALE : GOLD;
        }
        if (a <= 0) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = c;
        ctx.fillRect(x, y, p.s, p.s);
      }
      if (mode === 'gather' && !formed && landed === pts.length) {
        formed = true;
        loader.classList.add('ld-formed');
        onFormed && onFormed();
      }
      if (mode === 'scatter' && now - scatterAt > 1100) { ctx.clearRect(0, 0, W, H); return; }
      raf = requestAnimationFrame(frame);
    }

    const fontWait = document.fonts && document.fonts.load
      ? Promise.race([document.fonts.load(`${parseFloat(getComputedStyle(q).fontSize)}px "Instrument Serif"`), new Promise(r => setTimeout(r, 700))])
      : Promise.resolve();
    let started = false;
    fontWait.then(() => {
      try { sample(); } catch (e) { pts = []; }
      if (!pts.length) { loader.classList.remove('ld-pt'); cv.remove(); onFormed && onFormed(); return; }
      started = true;
      raf = requestAnimationFrame(frame);
    });
    return {
      scatter() {
        if (!started) return;
        cancelAnimationFrame(raf);
        mode = 'scatter'; scatterAt = performance.now();
        loader.classList.add('ld-scatter');
        raf = requestAnimationFrame(frame);
      },
      stop() { cancelAnimationFrame(raf); }
    };
  }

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

    // Loading screen (Home, every visit): a verse of the Lord Jesus, word by word, while the background
    // sermon gets ready, so visitors arrive to it already playing. The <head> decides whether it runs.
    // It stays long enough to read the verse, and a tap, key or scroll skips it.
    const html = document.documentElement;
    const loader = $('[data-loader]', root);
    if (loader && html.classList.contains('ld-on')) {
      const words = Number(loader.dataset.words) || 14;
      const bar = $('.ld-bar i', loader), t0 = performance.now();
      const HOLD = Math.max(1100, words * 105);   // time to read the verse once it has formed
      const timers = [];
      let done = false, heroOk = false, formedAt = 0;
      // Leaves once the verse has formed and been up long enough to read, and the sermon video is playing
      const check = () => {
        if (done || !heroOk || !formedAt) return;
        const wait = formedAt + HOLD - performance.now();
        wait > 0 ? timers.push(setTimeout(check, wait)) : finish();
      };
      const onFormed = () => {
        if (formedAt) return;
        formedAt = performance.now();
        timers.push(setTimeout(() => finish(), HOLD + 2200));   // don't wait on a slow video for long
        check();
      };
      const dust = loader.classList.contains('ld-pt') ? verseDust(loader, onFormed) : null;
      if (!dust) { loader.classList.remove('ld-pt'); timers.push(setTimeout(onFormed, 450 + words * 60 + 900)); }
      const prog = v => bar && bar.style.setProperty('--prog', v);
      [[60, .14], [500, .42], [1500, .66], [3200, .82], [5000, .9]].forEach(([t, v]) => timers.push(setTimeout(() => !done && prog(v), t)));
      const skipEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
      const finish = () => {
        if (done) return; done = true;
        timers.forEach(clearTimeout); prog(1);
        skipEvents.forEach(ev => window.removeEventListener(ev, finish, true));
        document.removeEventListener('basf:hero-ready', whenReady);
        if (dust) dust.scatter();
        setTimeout(() => {
          html.classList.add('ld-lift'); loader.classList.add('lift');
          setTimeout(() => { html.classList.remove('ld-on', 'ld-lift'); if (dust) dust.stop(); loader.remove(); }, 1250);
        }, dust ? 420 : 280);
      };
      const whenReady = () => { heroOk = true; check(); };
      if (heroIsReady) whenReady(); else document.addEventListener('basf:hero-ready', whenReady);
      timers.push(setTimeout(finish, 10000));   // never keep anyone waiting longer than this
      skipEvents.forEach(ev => window.addEventListener(ev, finish, { capture: true, passive: true }));
      cleanups.push(finish);
    } else {
      html.classList.remove('ld-on');
      if (loader) loader.remove();
    }

    // Our Church: tap the photo (or press Enter) to move the words aside and see everyone; tap again to bring them back
    $$('[data-reveal]', root).forEach(el => {
      const flip = () => el.classList.toggle('reveal');
      el.addEventListener('click', e => { if (!matchMedia('(hover: hover)').matches) flip(); });
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    });

    // Our Church statement: fills in word by word as it scrolls up the screen
    $$('[data-fill]', root).forEach(el => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const words = $$('.fw', el);
      el.classList.add('fill');
      const paint = () => {
        const r = el.getBoundingClientRect(), vh = innerHeight;
        const p = Math.min(1, Math.max(0, (vh * .9 - r.top) / (vh * .48)));   // all filled once its top is 42% down the screen
        const n = Math.round(p * words.length);
        words.forEach((w, i) => w.classList.toggle('on', i < n));
      };
      paint();
      addEventListener('scroll', paint, { passive: true });
      addEventListener('resize', paint);
      cleanups.push(() => { removeEventListener('scroll', paint); removeEventListener('resize', paint); });
    });

    // Visit card: the map loads the first time someone hovers or taps it, then swaps in for the picture
    $$('[data-loc]', root).forEach(card => {
      const frame = $('.loc-map iframe', card), btn = $('[data-map-toggle]', card);
      const loadMap = () => { if (frame && !frame.src) frame.src = frame.dataset.src; };
      card.addEventListener('pointerenter', loadMap, { once: true });
      btn && btn.addEventListener('click', () => {
        loadMap();
        const on = card.classList.toggle('show-map');
        btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Photo' : 'Map';
      });
    });

    paintNext(); renderWeek();
    const evList = $('[data-week]');
    if (evList) { evList.addEventListener('scroll', updateEvNav, { passive: true }); window.addEventListener('resize', updateEvNav); updateEvNav(); }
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
