/* Facts & Dates games. Plugs into app.js through window.VEGamesInit(api). */
window.VEGamesInit = function (api) {
  'use strict';
  const { view, navbar, icon, esc, shuffle, toast, haptic, setCleanup } = api;
  const EV = VE.facts.events.slice().sort((a, b) => a.y - b.y);
  const NUMS = VE.facts.numbers;
  const yr = e => Math.floor(e.y);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const CAT = { lu: 'Luxembourg', eu: 'Europe & world', inst: 'Institutions & rights' };

  /* ---------- Storage: XP, bests, learning stats ---------- */
  const KEY = 've-games-v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let G = Object.assign({ xp: 0, best: {}, plays: 0, miss: {} }, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch { } };
  const LEVELS = ['Newcomer', 'Resident', 'Neighbour', 'Local', 'Citizen', 'Expert', 'Historian', 'Statesperson', 'Grand Master'];
  const levelOf = xp => { let l = 0; while (l < LEVELS.length - 1 && xp >= need(l + 1)) l++; return l; };
  const need = l => 60 * l * (l + 1); // 0,120,360,720,1200…
  function award(game, score, xp) {
    const before = levelOf(G.xp);
    const isBest = score > (G.best[game] || 0);
    if (isBest) G.best[game] = score;
    G.xp += xp; G.plays++; save();
    const after = levelOf(G.xp);
    return { isBest, levelUp: after > before ? LEVELS[after] : null };
  }
  function noteMiss(id, wrong) { G.miss[id] = Math.max(0, (G.miss[id] || 0) + (wrong ? 1 : -1)); save(); }
  const evId = e => 'e' + EV.indexOf(e);
  // weighted pick: facts you missed before come back more often
  function weighted(list, idf) {
    const w = list.map(x => 1 + 2 * (G.miss[idf(x)] || 0));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }

  function levelCard() {
    const l = levelOf(G.xp); const lo = need(l), hi = need(l + 1);
    const p = l === LEVELS.length - 1 ? 100 : Math.round((G.xp - lo) / (hi - lo) * 100);
    return `<div class="g-hero">
      <div class="g-hero-top"><div><div class="k">Module 4 · Facts & Dates</div><h1>Nail it down</h1></div><div class="g-lvl"><b>${l + 1}</b><span>LEVEL</span></div></div>
      <p>Learn the dates and key numbers that come up in the exam, by playing.</p>
      <div class="g-xp"><div class="g-xp-top"><span>${LEVELS[l]}</span><span>${G.xp} XP${l < LEVELS.length - 1 ? ' · ' + (hi - G.xp) + ' to ' + LEVELS[l + 1] : ''}</span></div><div class="bar"><i style="width:${p}%;--c:#fff"></i></div></div>
    </div>`;
  }

  const GAMES = [
    { id: 'blitz', name: 'Date Blitz', icon: 'bolt', grad: 'linear-gradient(140deg,#ff5a65,#d91e2c)', desc: '60 seconds. Pick the right year. Build combos.' },
    { id: 'timeline', name: 'Timeline', icon: 'timeline', grad: 'linear-gradient(140deg,#f7c04a,#d48a0a)', desc: 'Put 5 events in the right order. 5 rounds.' },
    { id: 'ba', name: 'Before or After?', icon: 'swap', grad: 'linear-gradient(140deg,#2ec2f7,#007dbf)', desc: 'Was it earlier or later? Keep the streak going. 3 lives.' },
    { id: 'match', name: 'Number Match', icon: 'hash', grad: 'linear-gradient(140deg,#8e7bff,#5b45e0)', desc: 'Pair each key number with what it counts. 3 boards.' }
  ];

  /* ---------- Hub ---------- */
  function hub() {
    view.innerHTML = `${navbar('Facts & Dates', '#/')}
      ${levelCard()}
      <div class="g-grid">${GAMES.map(g => `<a class="g-card" href="#/games/${g.id}">
        <div class="g-ic" style="background:${g.grad}">${icon(g.icon)}</div>
        <b>${g.name}</b><span>${g.desc}</span>
        <em>${G.best[g.id] ? '🏆 Best ' + G.best[g.id] : 'Not played yet'}</em></a>`).join('')}</div>
      <a class="share-card" href="#/games/sheet" style="margin-top:4px">
        <div class="ic" style="background:linear-gradient(140deg,#4cd57a,#1fa651)">${icon('book')}</div>
        <div class="txt"><b>Cheat sheet</b><span>All ${EV.length} dates on one timeline + ${NUMS.length} key numbers</span></div>${icon('chev', 'chev')}</a>
      ${Object.values(G.miss).some(v => v > 0) ? `<div class="card"><h3 style="font-size:17px;margin-bottom:6px">🎯 Your tricky facts</h3>
        <p class="small muted" style="margin:0 0 8px">These come up more often in the games until you get them right.</p>${trickyList()}</div>` : ''}
      <p class="disclaimer">Dates and numbers come from the lessons, checked against the official syllabus sources.</p>`;
  }
  function trickyList() {
    const items = Object.entries(G.miss).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => {
      if (id[0] === 'e') { const e = EV[+id.slice(1)]; return e ? `<div class="kf"><span>${esc(e.t)}</span><b>${esc(e.d)}</b></div>` : ''; }
      const n = NUMS[+id.slice(1)]; return n ? `<div class="kf"><span>${esc(n.t)}</span><b>${esc(n.n)}</b></div>` : '';
    });
    return items.join('');
  }

  /* ---------- Shared end screen ---------- */
  function endScreen(game, { score, title, lines, review, xp }) {
    const r = award(game, score, xp);
    const g = GAMES.find(x => x.id === game);
    view.innerHTML = `${navbar(g.name, '#/games')}
      <div class="result-hero ${r.isBest ? 'pass' : 'neutral'}" style="background:${r.isBest ? '' : g.grad}">
        ${r.isBest ? '<div class="confetti" id="conf"></div>' : ''}
        <div style="position:relative"><div class="big">${score}</div>
        <h2>${r.isBest && score > 0 ? 'New personal best! 🏆' : title}</h2>
        <p>${lines}</p>
        <p style="margin-top:8px"><b>+${xp} XP</b>${r.levelUp ? ` · Level up: <b>${r.levelUp}</b> 🎉` : ''}</p></div>
      </div>
      <div class="btn-row" style="margin-bottom:8px"><a class="btn dark" href="#/games/${game}" id="again">${icon('redo')} Play again</a><a class="btn ghost" href="#/games">All games</a></div>
      ${review && review.length ? `<div class="section-h"><h2>Nail these down</h2></div><div class="card">${review.join('')}</div>` : `<div class="card center small muted">Flawless, nothing to review! ✨</div>`}`;
    const again = document.getElementById('again');
    again.onclick = e => { e.preventDefault(); ({ blitz, timeline, ba, match })[game](); window.scrollTo(0, 0); };
    const conf = document.getElementById('conf');
    if (conf) conf.innerHTML = Array.from({ length: 40 }, () => `<i style="left:${Math.random() * 100}%;background:${pick(['#fff', '#ffe066', '#ff6b6b', '#4dabf7', '#69db7c'])};animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .6}s"></i>`).join('');
    if (r.isBest && score > 0) haptic([20, 40, 20]);
  }
  const reviewRow = (t, d) => `<div class="kf"><span>${esc(t)}</span><b>${esc(d)}</b></div>`;

  /* ---------- 1. Date Blitz ---------- */
  function yearOptions(e) {
    const y = yr(e); const set = new Set([y]);
    const near = shuffle(EV.map(yr).filter(v => v !== y && Math.abs(v - y) <= (y < 1800 ? 150 : 25)));
    for (const v of near) { if (set.size >= 3) break; set.add(v); }
    while (set.size < 4) { const d = (Math.floor(Math.random() * (y < 1800 ? 40 : 9)) + 1) * (Math.random() < .5 ? -1 : 1); const v = y + d; if (v <= 2026) set.add(v); }
    return shuffle([...set]);
  }
  function blitz() {
    setCleanup(null);
    const T = 60; let left = T, score = 0, combo = 0, right = 0, total = 0, last = null, busy = false, over = false;
    const missed = new Map();
    const endAt = () => Date.now() + left * 1000; let end = endAt();
    function mult() { return Math.min(5, 1 + Math.floor(combo / 3)); }
    function q() {
      let e; do { e = weighted(EV, evId); } while (e === last); last = e;
      const opts = yearOptions(e);
      view.innerHTML = `<div class="g-bar">
          <a class="icon-btn" href="#/games">${icon('x')}</a>
          <div class="g-timer"><i id="tbar" style="width:${left / T * 100}%"></i><span id="tleft">${Math.ceil(left)}s</span></div>
          <div class="g-score"><b id="sc">${score}</b><span id="mu">×${mult()}</span></div>
        </div>
        <div class="g-q acc-red">
          <span class="pill">${CAT[e.c]}</span>
          <div class="g-q-t">${esc(e.t)}</div>
          <div class="g-combo">${combo >= 3 ? '🔥 ' + combo + ' in a row' : '&nbsp;'}</div>
        </div>
        <div class="g-opts" id="opts">${opts.map(v => `<button class="g-opt" data-v="${v}">${v}</button>`).join('')}</div>`;
      document.getElementById('opts').onclick = ev => {
        const b = ev.target.closest('.g-opt'); if (!b || busy || over) return; busy = true; total++;
        const ok = +b.dataset.v === yr(e);
        document.querySelectorAll('.g-opt').forEach(x => { if (+x.dataset.v === yr(e)) x.classList.add('ok'); else if (x === b) x.classList.add('ko'); else x.classList.add('dim'); });
        noteMiss(evId(e), !ok);
        if (ok) { right++; combo++; score += 10 * mult(); haptic(8); }
        else { combo = 0; left = Math.max(0, (end - Date.now()) / 1000 - 3); end = endAt(); missed.set(e, true); haptic([20, 40, 20]); flash('−3s'); }
        setTimeout(() => { busy = false; if (!over) q(); }, ok ? 380 : 1100);
      };
    }
    function flash(t) { const f = document.createElement('div'); f.className = 'g-flash'; f.textContent = t; document.body.appendChild(f); setTimeout(() => f.remove(), 900); }
    function tick() {
      left = Math.max(0, (end - Date.now()) / 1000);
      const b = document.getElementById('tbar'), s = document.getElementById('tleft');
      if (b) { b.style.width = (left / T * 100) + '%'; b.classList.toggle('warn', left < 10); }
      if (s) s.textContent = Math.ceil(left) + 's';
      if (left <= 0 && !over) finish();
    }
    function finish() {
      over = true; clearInterval(iv);
      endScreen('blitz', {
        score, xp: Math.round(score / 5) + right * 2, title: score >= 300 ? 'Brilliant run!' : score >= 150 ? 'Nice run!' : 'Keep practising!',
        lines: `${right}/${total} correct · ${total ? Math.round(right / total * 100) : 0}% accuracy`,
        review: [...missed.keys()].sort((a, b) => a.y - b.y).map(e => reviewRow(e.t, e.d))
      });
    }
    q(); const iv = setInterval(tick, 200);
    setCleanup(() => clearInterval(iv));
  }

  /* ---------- 2. Timeline ---------- */
  function timeline() {
    setCleanup(null);
    const ROUNDS = 5; let round = 0, score = 0, perfect = 0; const review = new Map();
    function deal() {
      const chosen = []; const years = new Set();
      let guard = 0;
      while (chosen.length < 5 && guard++ < 500) {
        const e = weighted(EV, evId);
        // distinct years, and not too many from the same century in early rounds
        if (years.has(yr(e))) continue;
        chosen.push(e); years.add(yr(e));
      }
      return shuffle(chosen);
    }
    function play() {
      const cards = deal(); const order = [];
      function render(checked) {
        const sorted = cards.slice().sort((a, b) => a.y - b.y);
        view.innerHTML = `<div class="g-bar">
            <a class="icon-btn" href="#/games">${icon('x')}</a>
            <div class="g-dots">${Array.from({ length: ROUNDS }, (_, i) => `<i class="${i < round ? 'done' : i === round ? 'cur' : ''}"></i>`).join('')}</div>
            <div class="g-score"><b>${score}</b><span>pts</span></div>
          </div>
          <div class="g-instr">${checked ? (order.every((e, i) => e === sorted[i]) ? '🎯 Perfect order!' : 'Here is the correct order') : 'Tap the events from <b>earliest</b> to <b>latest</b>'}</div>
          <div class="g-tl" id="tl">${(checked ? sorted : cards).map(e => {
            const pos = order.indexOf(e);
            const okPos = checked ? (order[sorted.indexOf(e)] === e) : null;
            return `<button class="g-tl-card ${pos >= 0 && !checked ? 'sel' : ''} ${checked ? (okPos ? 'ok' : 'ko') : ''}" data-i="${cards.indexOf(e)}">
              <span class="g-tl-n">${checked ? '<b>' + esc(e.d) + '</b>' : pos >= 0 ? pos + 1 : ''}</span>
              <span class="g-tl-t">${esc(e.t)}</span>${checked && !okPos ? `<span class="g-tl-was">you put it #${pos + 1}</span>` : ''}</button>`;
          }).join('')}</div>
          <div class="sticky-actions">${checked
            ? `<button class="btn dark" id="next">${round + 1 < ROUNDS ? 'Next round' : 'See results'} ${icon('chev')}</button>`
            : `<button class="btn ${order.length === 5 ? 'red' : 'ghost'}" id="check" ${order.length === 5 ? '' : 'disabled'}>${order.length === 5 ? 'Check order' : (5 - order.length) + ' to go'}</button>`}</div>`;
        if (!checked) {
          document.getElementById('tl').onclick = ev => {
            const b = ev.target.closest('.g-tl-card'); if (!b) return; const e = cards[+b.dataset.i];
            const p = order.indexOf(e); if (p >= 0) order.splice(p, 1); else order.push(e);
            haptic(5); render(false);
          };
          document.getElementById('check').onclick = () => {
            let pts = 0; order.forEach((e, i) => { const ok = sorted[i] === e; noteMiss(evId(e), !ok); if (ok) pts += 20; else review.set(e, true); });
            if (pts === 100) { pts += 50; perfect++; haptic([10, 30, 10]); }
            score += pts; render(true); window.scrollTo(0, 0);
          };
        } else {
          document.getElementById('next').onclick = () => { round++; if (round < ROUNDS) { play(); window.scrollTo(0, 0); } else end(); };
        }
      }
      render(false);
    }
    function end() {
      endScreen('timeline', {
        score, xp: Math.round(score / 6), title: perfect >= 3 ? 'Master of time!' : perfect ? 'Good sense of history!' : 'Keep practising!',
        lines: `${perfect}/${ROUNDS} perfect rounds`,
        review: [...review.keys()].sort((a, b) => a.y - b.y).map(e => reviewRow(e.t, e.d))
      });
    }
    play();
  }

  /* ---------- 3. Before or After ---------- */
  function ba() {
    setCleanup(null);
    let lives = 3, streak = 0, best = 0, anchor = pick(EV.filter(e => yr(e) > 1800 && yr(e) < 2000)); const review = new Map();
    function next() {
      let c, guard = 0;
      do { c = weighted(EV, evId); } while ((yr(c) === yr(anchor) || Math.abs(yr(c) - yr(anchor)) > (streak > 8 ? 30 : 400)) && guard++ < 300);
      render(c, null);
    }
    function render(c, res) {
      view.innerHTML = `<div class="g-bar">
          <a class="icon-btn" href="#/games">${icon('x')}</a>
          <div class="g-lives">${[0, 1, 2].map(i => `<span class="${i < lives ? '' : 'lost'}">${icon('heart')}</span>`).join('')}</div>
          <div class="g-score"><b>${streak}</b><span>streak</span></div>
        </div>
        <div class="g-ba">
          <div class="g-ba-card anchor"><span class="g-ba-y">${esc(anchor.d)}</span><span>${esc(anchor.t)}</span></div>
          <div class="g-ba-vs">Did this happen…</div>
          <div class="g-ba-card ${res === null ? 'mystery' : res ? 'ok' : 'ko'}"><span class="g-ba-y">${res === null ? '?' : esc(c.d)}</span><span>${esc(c.t)}</span></div>
        </div>
        ${res === null ? `<div class="btn-row g-ba-btns"><button class="btn blue" data-a="before">⬆ Before</button><button class="btn red" data-a="after">After ⬇</button></div>`
          : `<div class="center g-ba-res">${res ? '✅ Correct!' : '❌ ' + (c.y < anchor.y ? 'It was before' : 'It was after')}</div>`}`;
      if (res === null) view.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const ok = (b.dataset.a === 'before') === (c.y < anchor.y);
        noteMiss(evId(c), !ok);
        if (ok) { streak++; best = Math.max(best, streak); haptic(8); } else { lives--; review.set(c, true); review.set(anchor, true); haptic([20, 40, 20]); }
        render(c, ok);
        setTimeout(() => {
          if (lives <= 0) return end();
          anchor = c; next();
        }, ok ? 900 : 1700);
      });
    }
    function end() {
      endScreen('ba', {
        score: best, xp: best * 4 + 5, title: best >= 15 ? 'Time traveller!' : best >= 7 ? 'Great streak!' : 'Keep practising!',
        lines: `Best streak: ${best}`,
        review: [...review.keys()].sort((a, b) => a.y - b.y).map(e => reviewRow(e.t, e.d))
      });
    }
    next();
  }

  /* ---------- 4. Number Match ---------- */
  function match() {
    setCleanup(null);
    const BOARDS = 3; let board = 0, total = 0, mistakesAll = 0; const review = new Map(); const used = new Set();
    function deal() {
      const out = []; const vals = new Set(); let guard = 0;
      while (out.length < 5 && guard++ < 500) {
        const n = weighted(NUMS, x => 'n' + NUMS.indexOf(x));
        if (vals.has(n.n) || used.has(n)) continue;
        out.push(n); vals.add(n.n); used.add(n);
      }
      return out;
    }
    function play() {
      const pairs = deal(); const left = shuffle(pairs), right = shuffle(pairs);
      const done = new Set(); let selL = null, selR = null, mistakes = 0; const t0 = Date.now();
      function render() {
        view.innerHTML = `<div class="g-bar">
            <a class="icon-btn" href="#/games">${icon('x')}</a>
            <div class="g-dots">${Array.from({ length: BOARDS }, (_, i) => `<i class="${i < board ? 'done' : i === board ? 'cur' : ''}"></i>`).join('')}</div>
            <div class="g-score"><b>${total}</b><span>pts</span></div>
          </div>
          <div class="g-instr">Tap a description, then its number</div>
          <div class="g-match">
            <div class="g-col">${left.map((p, i) => `<button class="g-m l ${done.has(p) ? 'ok' : ''} ${selL === p ? 'sel' : ''}" data-l="${i}" ${done.has(p) ? 'disabled' : ''}>${esc(p.t)}</button>`).join('')}</div>
            <div class="g-col nums">${right.map((p, i) => `<button class="g-m r ${done.has(p) ? 'ok' : ''} ${selR === p ? 'sel' : ''}" data-r="${i}" ${done.has(p) ? 'disabled' : ''}>${esc(p.n)}</button>`).join('')}</div>
          </div>
          <p class="center small muted">${mistakes ? mistakes + ' mistake' + (mistakes > 1 ? 's' : '') : 'No mistakes yet'}</p>`;
        view.querySelector('.g-match').onclick = ev => {
          const b = ev.target.closest('.g-m'); if (!b || b.disabled) return;
          if (b.dataset.l !== undefined) selL = left[+b.dataset.l]; else selR = right[+b.dataset.r];
          haptic(5);
          if (selL && selR) {
            if (selL.n === selR.n) { done.add(selL); done.add(selR); noteMiss('n' + NUMS.indexOf(selL), false); selL = selR = null; render(); if (done.size >= pairs.length) finishBoard(); return; }
            mistakes++; mistakesAll++; review.set(selL, true); noteMiss('n' + NUMS.indexOf(selL), true); haptic([20, 40, 20]);
            const a = selL, c = selR; selL = selR = null; render();
            view.querySelectorAll('.g-m').forEach(x => { if ((x.dataset.l !== undefined && left[+x.dataset.l] === a) || (x.dataset.r !== undefined && right[+x.dataset.r] === c)) x.classList.add('ko'); });
            return;
          }
          render();
        };
      }
      function finishBoard() {
        const sec = Math.round((Date.now() - t0) / 1000);
        const pts = Math.max(10, 100 - mistakes * 15 - Math.max(0, sec - 15) * 2);
        total += pts; board++;
        view.insertAdjacentHTML('beforeend', `<div class="g-board-done"><b>+${pts}</b><span>${sec}s · ${mistakes} mistake${mistakes === 1 ? '' : 's'}</span>
          <button class="btn dark" id="nb">${board < BOARDS ? 'Next board' : 'See results'} ${icon('chev')}</button></div>`);
        document.getElementById('nb').onclick = () => { if (board < BOARDS) { play(); window.scrollTo(0, 0); } else end(); };
      }
      render();
    }
    function end() {
      endScreen('match', {
        score: total, xp: Math.round(total / 5), title: mistakesAll === 0 ? 'Perfect memory!' : total >= 200 ? 'Great matching!' : 'Keep practising!',
        lines: `${mistakesAll} mistake${mistakesAll === 1 ? '' : 's'} over ${BOARDS} boards`,
        review: [...review.keys()].map(n => reviewRow(n.t, n.n))
      });
    }
    play();
  }

  /* ---------- Cheat sheet ---------- */
  function sheet() {
    setCleanup(null);
    let tab = 'dates', cat = 'all';
    const ERAS = [[0, 1815, 'Counts, dukes & dynasties'], [1815, 1914, 'Road to independence'], [1914, 1946, 'World wars'], [1946, 2000, 'Europe & prosperity'], [2000, 9999, 'Luxembourg today']];
    function render() {
      const evs = EV.filter(e => cat === 'all' || e.c === cat);
      const groups = [...new Set(NUMS.map(n => n.g))];
      view.innerHTML = `${navbar('Cheat sheet', '#/games')}
        <div class="seg" id="tabs"><button data-t="dates" class="${tab === 'dates' ? 'on' : ''}">📅 Dates (${EV.length})</button><button data-t="nums" class="${tab === 'nums' ? 'on' : ''}">🔢 Key numbers (${NUMS.length})</button></div>
        ${tab === 'dates' ? `<div class="chips g-filter" id="cats">${[['all', 'All'], ['lu', 'Luxembourg'], ['eu', 'Europe & world'], ['inst', 'Institutions & rights']].map(([k, l]) => `<span data-c="${k}" class="${cat === k ? 'on' : ''}">${l}</span>`).join('')}</div>
          ${ERAS.map(([a, b, name]) => { const list = evs.filter(e => e.y >= a && e.y < b); return list.length ? `<div class="section-h"><h2 style="font-size:19px">${name}</h2></div>
            <div class="card acc-gold"><div class="timeline">${list.map(e => `<div><b>${esc(e.d)}</b><span>${esc(e.t)}</span></div>`).join('')}</div></div>` : ''; }).join('')}`
        : groups.map(g => `<div class="section-h"><h2 style="font-size:19px">${esc(g)}</h2></div><div class="card">${NUMS.filter(n => n.g === g).map(n => `<div class="kf"><span>${esc(n.t)}</span><b class="g-num">${esc(n.n)}</b></div>`).join('')}</div>`).join('')}
        <a class="btn red mt" href="#/games/${tab === 'dates' ? 'blitz' : 'match'}">${icon('bolt')} Test yourself: ${tab === 'dates' ? 'Date Blitz' : 'Number Match'}</a>`;
      document.getElementById('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; render(); } };
      const c = document.getElementById('cats'); if (c) c.onclick = e => { const s = e.target.closest('span'); if (s) { cat = s.dataset.c; render(); } };
    }
    render();
  }

  return {
    routes: [
      [/^\/games$/, hub, 'practice'],
      [/^\/games\/blitz$/, blitz, 'practice', true],
      [/^\/games\/timeline$/, timeline, 'practice', true],
      [/^\/games\/ba$/, ba, 'practice', true],
      [/^\/games\/match$/, match, 'practice', true],
      [/^\/games\/sheet$/, sheet, 'practice']
    ],
    summary: () => ({ xp: G.xp, level: levelOf(G.xp) + 1, levelName: LEVELS[levelOf(G.xp)], events: EV.length, numbers: NUMS.length })
  };
};
