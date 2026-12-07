(function () {
  'use strict';

  /* ---------- 常量与状态 ---------- */
  const KEY = 'gongde-muyu-v1';
  const LEVELS = [
    [0, '凡夫'], [108, '居士'], [1080, '沙弥'], [3600, '比丘'],
    [10800, '阿罗汉'], [21600, '菩萨'], [108000, '佛陀']
  ];
  const ACH = [
    { id: 'first', abbr: '开悟', name: '初次开悟', need: '敲下第一记木鱼', test: s => s.taps >= 1 },
    { id: 'bai', abbr: '百八', name: '百八烦恼', need: '累计功德满 108', test: s => s.merit >= 108 },
    { id: 'qian', abbr: '千锤', name: '千锤百炼', need: '累计功德满 1080', test: s => s.merit >= 1080 },
    { id: 'wan', abbr: '万德', name: '万德庄严', need: '累计功德满 10800', test: s => s.merit >= 10800 },
    { id: 'combo', abbr: '无骛', name: '心无旁骛', need: '一口气连敲 30 下', test: s => s.bestCombo >= 30 },
    { id: 'auto', abbr: '精进', name: '常行精进', need: '自动诵经累计 5 分钟', test: s => s.autoSec >= 300 },
    { id: 'lamp', abbr: '心灯', name: '心灯已点', need: '点亮一盏心灯', test: s => s.wishes.length >= 1 },
    { id: 'night', abbr: '夜半', name: '夜半钟声', need: '子时之后敲上一记', test: s => s.night === true }
  ];
  const RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const keyOf = d => {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  const TODAY = keyOf(new Date());

  function load() {
    const base = {
      merit: 0, taps: 0, todayTaps: 0, todayMerit: 0, day: TODAY, days: {},
      bestCombo: 0, autoSec: 0, night: false, muted: false,
      wishes: [], unlocked: [], pending: null
    };
    let got = {};
    try { got = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { got = {}; }
    const s = Object.assign(base, got);
    if (!s.days || typeof s.days !== 'object') s.days = {};
    if (!Array.isArray(s.wishes)) s.wishes = [];
    if (!Array.isArray(s.unlocked)) s.unlocked = [];
    if (s.day !== TODAY) {
      s.day = TODAY; s.todayTaps = 0; s.todayMerit = 0;
    }
    s.days[TODAY] = s.todayMerit;
    // 只留下最近 21 天
    const keep = Object.keys(s.days).sort().slice(-21);
    const trimmed = {};
    keep.forEach(k => { trimmed[k] = s.days[k]; });
    s.days = trimmed;
    return s;
  }
  const S = load();
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    }, 260);
  }
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n).toLocaleString('zh-CN');

  /* ---------- 声音 ---------- */
  let AC = null, master = null;
  function audio() {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
      master = AC.createGain();
      master.gain.value = 0.34;
      master.connect(AC.destination);
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function knockSound(soft) {
    if (S.muted) return;
    const c = audio(); if (!c) return;
    const t = c.currentTime + 0.001;
    const amp = soft ? 0.42 : 1;

    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(215, t);
    o.frequency.exponentialRampToValueAtTime(88, t + 0.19);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.30 * amp, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.30);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.32);

    const len = Math.floor(c.sampleRate * 0.085);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 640; bp.Q.value = 7;
    const g2 = c.createGain(); g2.gain.value = 0.30 * amp;
    src.connect(bp); bp.connect(g2); g2.connect(master);
    src.start(t);

    const o2 = c.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(1240, t);
    o2.frequency.exponentialRampToValueAtTime(760, t + 0.06);
    const g3 = c.createGain();
    g3.gain.setValueAtTime(0.0001, t);
    g3.gain.exponentialRampToValueAtTime(0.055 * amp, t + 0.004);
    g3.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);
    o2.connect(g3); g3.connect(master);
    o2.start(t); o2.stop(t + 0.11);
  }
  function bellSound() {
    if (S.muted) return;
    const c = audio(); if (!c) return;
    const t = c.currentTime + 0.001;
    [880, 1320, 1760].forEach((f, i) => {
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(([0.16, 0.05, 0.025][i]), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 + i * 0.2);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 1.2 + i * 0.2);
    });
  }

  /* ---------- 金色香灰粒子 ---------- */
  const dustCv = $('dust');
  const ctx = dustCv.getContext('2d');
  let W = 0, H = 0, dpr = 1, parts = [], rafId = 0;
  function sizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    dustCv.width = Math.floor(W * dpr);
    dustCv.height = Math.floor(H * dpr);
    dustCv.style.width = W + 'px';
    dustCv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas, { passive: true });

  function spawnDust(x, y, n) {
    if (RM) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 2.4;
      parts.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(a) * sp * 0.7,
        vy: Math.sin(a) * sp * 0.4 - (0.7 + Math.random() * 1.6),
        r: 0.7 + Math.random() * 1.5,
        life: 1,
        decay: 0.012 + Math.random() * 0.022,
        warm: Math.random() < 0.26
      });
    }
    if (!rafId) loopDust();
  }
  function loopDust() {
    rafId = requestAnimationFrame(loopDust);
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.life <= 0) continue;
      alive++;
      p.x += p.vx; p.y += p.vy;
      p.vy += 0.016; p.vx *= 0.985;
      p.life -= p.decay;
      ctx.globalAlpha = Math.max(p.life, 0) * 0.9;
      ctx.fillStyle = p.warm ? '224,123,46' : '243,215,155';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    parts = parts.filter(p => p.life > 0);
    if (!alive) { cancelAnimationFrame(rafId); rafId = 0; parts = []; ctx.clearRect(0, 0, W, H); }
  }

  const fx = $('fx');
  function ring(x, y) {
    if (RM) return;
    const el = document.createElement('span');
    el.className = 'fx-ring';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    fx.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }
  function plusOne(x, y, text) {
    if (RM) return;
    const el = document.createElement('span');
    el.className = 'fx-plus';
    el.textContent = text || '+1';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.setProperty('--dx', (Math.random() * 44 - 22).toFixed(0) + 'px');
    fx.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }

  /* ---------- 提示条 ---------- */
  let toastTimer = null;
  const toastEl = $('toast');
  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms || 2200);
  }

  /* ---------- 渲染 ---------- */
  const meritNum = $('meritNum');
  const lvNow = $('lvNow'), lvNext = $('lvNext'), lvFill = $('lvFill'), lvGap = $('lvGap');
  const comboEl = $('combo');

  function levelOf(merit) {
    let i = 0;
    for (let k = 0; k < LEVELS.length; k++) if (merit >= LEVELS[k][0]) i = k;
    return i;
  }
  function renderMerit(animate) {
    meritNum.textContent = fmt(S.merit);
    if (animate && !RM) {
      meritNum.classList.remove('up');
      void meritNum.offsetWidth;
      meritNum.classList.add('up');
    }
    const i = levelOf(S.merit);
    const cur = LEVELS[i], nxt = LEVELS[i + 1];
    lvNow.textContent = cur[1];
    if (nxt) {
      const p = Math.min(1, (S.merit - cur[0]) / (nxt[0] - cur[0]));
      lvFill.style.width = (p * 100).toFixed(1) + '%';
      lvNext.textContent = nxt[1];
      lvNext.classList.remove('lit');
      lvGap.textContent = '距「' + nxt[1] + '」还差 ' + fmt(nxt[0] - S.merit) + ' 功德';
    } else {
      lvFill.style.width = '100%';
      lvNext.textContent = '无量';
      lvNext.classList.add('lit');
      lvGap.textContent = '已登「佛陀」，功德无量';
    }
  }
  function renderStats() {
    $('stTaps').textContent = fmt(S.todayTaps);
    $('stMerit').textContent = fmt(S.todayMerit);
    $('stCombo').textContent = fmt(S.bestCombo);
  }

  let comboHide = null;
  function showCombo() {
    if (S.combo < 3) return;
    comboEl.textContent = '心无旁骛 · ' + S.combo + ' 连';
    comboEl.classList.add('on');
    clearTimeout(comboHide);
    comboHide = setTimeout(() => comboEl.classList.remove('on'), 1500);
  }

  /* ---------- 功德印 ---------- */
  const sealsBox = $('seals');
  function buildSeals() {
    sealsBox.innerHTML = '';
    ACH.forEach(a => {
      const b = document.createElement('button');
      b.className = 'seal-item';
      b.dataset.id = a.id;
      b.type = 'button';
      b.innerHTML = '<span class="seal"><span>' + a.abbr + '</span></span><span class="seal-name">' + a.name + '</span>';
      b.addEventListener('click', () => {
        const done = S.unlocked.indexOf(a.id) > -1;
        toast(done ? '「' + a.name + '」已得 · 功德印在案' : '「' + a.name + '」未得 · ' + a.need);
      });
      sealsBox.appendChild(b);
    });
    paintSeals();
  }
  function paintSeals() {
    ACH.forEach(a => {
      const done = S.unlocked.indexOf(a.id) > -1;
      const b = sealsBox.querySelector('[data-id="' + a.id + '"]');
      if (!b) return;
      b.classList.toggle('done', done);
      b.querySelector('.seal').classList.toggle('on', done);
    });
  }
  function checkAch() {
    const newly = [];
    ACH.forEach(a => {
      if (S.unlocked.indexOf(a.id) === -1 && a.test(S)) {
        S.unlocked.push(a.id);
        newly.push(a);
      }
    });
    if (newly.length) {
      paintSeals();
      const a = newly[newly.length - 1];
      toast('得「' + a.name + '」功德印 · ' + a.need, 2600);
      if (newly.length) bellSound();
    }
    return newly.length;
  }

  /* ---------- 心灯 ---------- */
  const wishList = $('wishList'), wishEmpty = $('wishEmpty'), wishCount = $('wishCount');
  function renderWishes() {
    wishList.innerHTML = '';
    if (S.pending && S.pending.text) {
      const li = document.createElement('li');
      li.className = 'wish pending';
      li.innerHTML = '<i class="flame"></i><p>' + esc(S.pending.text) + '</p><em>已敲 ' + S.pending.n + ' / 3</em>';
      wishList.appendChild(li);
    }
    S.wishes.forEach((w, i) => {
      const li = document.createElement('li');
      li.className = 'wish';
      li.innerHTML = '<i class="flame"></i><p>' + esc(w.t) + '</p><button class="del" type="button" aria-label="收起这盏灯">×</button>';
      li.querySelector('.del').addEventListener('click', () => {
        S.wishes.splice(i, 1);
        renderWishes(); save();
        toast('灯已收起');
      });
      wishList.appendChild(li);
    });
    wishCount.textContent = S.wishes.length + ' 盏';
    wishEmpty.style.display = (S.wishes.length || (S.pending && S.pending.text)) ? 'none' : 'block';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  $('wishBtn').addEventListener('click', () => {
    const input = $('wishInput');
    const t = input.value.trim();
    if (!t) { toast('先写一句心愿'); input.focus(); return; }
    if (S.pending && S.pending.text) { toast('上一盏还没点亮，先敲三下'); return; }
    S.pending = { text: t, n: 0 };
    input.value = '';
    renderWishes(); save();
    toast('再敲三下木鱼，这盏灯就亮了');
  });
  $('wishInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('wishBtn').click(); }
  });

  /* ---------- 近七日 ---------- */
  const chartCols = $('chartCols');
  function last7() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = keyOf(d);
      out.push({ k, label: (d.getMonth() + 1) + '/' + d.getDate(), v: S.days[k] || 0 });
    }
    return out;
  }
  let chartTimer = null, lastChartAt = 0;
  function renderChart(force) {
    const now = Date.now();
    if (!force && now - lastChartAt < 600) {
      clearTimeout(chartTimer);
      chartTimer = setTimeout(() => renderChart(true), 680);
      return;
    }
    lastChartAt = now;
    const rows = last7();
    const max = Math.max.apply(null, rows.map(r => r.v).concat([1]));
    chartCols.innerHTML = rows.map(r => {
      const h = r.v ? Math.max(4, Math.round(r.v / max * 132)) : 2;
      const today = r.k === TODAY;
      const val = r.v ? '<span class="val">' + fmt(r.v) + '</span>' : '<span class="val">&nbsp;</span>';
      return '<div class="col' + (today ? ' today' : '') + '" title="' + r.label + ' · 功德 ' + r.v + '">' +
        val + '<i class="bar" style="height:' + h + 'px"></i>' +
        '<span class="date">' + r.label + '</span></div>';
    }).join('');
    $('chart').classList.toggle('empty', !rows.reduce((a, b) => a + b.v, 0));
    $('chart').setAttribute('aria-label', '近七日功德：' + rows.map(r => r.label + ' ' + r.v).join('，') + '。');
  }

  /* ---------- 敲击 ---------- */
  const fish = $('fish');
  let lastTap = 0;

  function knock(x, y, auto) {
    const now = Date.now();
    S.merit += 1; S.taps += 1; S.todayTaps += 1; S.todayMerit += 1;
    S.days[TODAY] = S.todayMerit;
    if (!auto) {
      S.combo = (now - lastTap < 950) ? S.combo + 1 : 1;
      lastTap = now;
      if (S.combo > S.bestCombo) S.bestCombo = S.combo;
      showCombo();
    } else {
      S.autoSec += 0.52;
    }
    const h = new Date().getHours();
    if (!S.night && (h >= 23 || h < 5)) S.night = true;

    // 心愿回向
    if (S.pending && S.pending.text) {
      S.pending.n += 1;
      if (S.pending.n >= 3) {
        S.wishes.unshift({ t: S.pending.text, ts: Date.now() });
        S.merit += 3; S.todayMerit += 3; S.days[TODAY] = S.todayMerit;
        S.pending = null;
        bellSound();
        toast('心灯已点 · 功德再添 3', 2600);
        checkAch();
      }
      renderWishes();
    }

    knockSound(auto);
    fish.classList.add('hit');
    setTimeout(() => fish.classList.remove('hit'), 190);

    if (x != null) {
      ring(x, y);
      plusOne(x, y, '+1');
      spawnDust(x, y, auto ? 4 : 13);
    }
    renderMerit(true);
    renderStats();
    checkAch();
    save();
    renderChart();
  }

  function centerOf(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  }
  fish.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    knock(e.clientX, e.clientY, false);
  });
  fish.addEventListener('click', e => {
    // 键盘触发的 click（detail 为 0）也计一记，指针点击已由 pointerdown 处理
    if (e.detail === 0) {
      const c = centerOf(fish);
      knock(c.x, c.y, false);
    }
  });

  window.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      const c = centerOf(fish);
      knock(c.x, c.y, false);
    }
  });

  /* ---------- 自动诵经 ---------- */
  let autoTimer = null;
  const autoBtn = $('autoBtn');
  function setAuto(on) {
    autoBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    autoBtn.textContent = on ? '诵经中' : '自动诵经';
    clearInterval(autoTimer);
    autoTimer = null;
    if (on) {
      toast('已开始自动诵经，功德自会积攒');
      const tick = () => {
        const c = centerOf(fish);
        knock(c.x + (Math.random() * 40 - 20), c.y + (Math.random() * 30 - 15), true);
      };
      tick();
      autoTimer = setInterval(tick, 520);
    }
  }
  autoBtn.addEventListener('click', () => {
    const on = autoBtn.getAttribute('aria-pressed') !== 'true';
    if (on) audio();
    setAuto(on);
    if (!on) toast('已停下，功德不等人');
  });

  /* ---------- 静音 ---------- */
  const muteBtn = $('muteBtn'), muteText = $('muteText');
  function paintMute() {
    muteBtn.setAttribute('aria-checked', S.muted ? 'true' : 'false');
    muteText.textContent = S.muted ? '静音' : '有声';
    $('muteSlash').style.display = S.muted ? 'block' : 'none';
  }
  muteBtn.addEventListener('click', () => {
    S.muted = !S.muted;
    if (!S.muted) { audio(); knockSound(true); }
    paintMute(); save();
  });

  /* ---------- 复制功德 ---------- */
  $('shareBtn').addEventListener('click', () => {
    const lv = LEVELS[levelOf(S.merit)][1];
    const txt = '我在功德院敲了 ' + fmt(S.taps) + ' 下木鱼，攒下 ' + fmt(S.merit) +
      ' 功德，境界「' + lv + '」。今日已敲 ' + fmt(S.todayTaps) + ' 下。';
    const done = () => toast('已复制，可以拿去发给人看');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(() => legacyCopy(txt, done));
    } else {
      legacyCopy(txt, done);
    }
  });
  function legacyCopy(txt, cb) {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); cb(); } catch (e) { toast('复制失败，请手动记录'); }
    ta.remove();
  }

  /* ---------- 去点灯 ---------- */
  $('jumpBtn').addEventListener('click', () => {
    const sec = $('wishes');
    sec.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => $('wishInput').focus({ preventScroll: true }), 420);
  });

  /* ---------- 清空 ---------- */
  const resetBtn = $('resetBtn');
  let armed = false, armTimer = null;
  resetBtn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetBtn.textContent = '再点一次，抹去全部功德';
      resetBtn.classList.add('armed');
      resetBtn.style.color = '#f0b8a8';
      armTimer = setTimeout(() => {
        armed = false;
        resetBtn.textContent = '清空修行记录';
        resetBtn.style.color = '';
      }, 4000);
      return;
    }
    clearTimeout(armTimer);
    S.merit = 0; S.taps = 0; S.todayTaps = 0; S.todayMerit = 0;
    S.days = {}; S.days[TODAY] = 0;
    S.bestCombo = 0; S.autoSec = 0; S.night = false;
    S.wishes = []; S.unlocked = []; S.pending = null;
    setAuto(false);
    armed = false;
    resetBtn.textContent = '清空修行记录';
    resetBtn.style.color = '';
    renderMerit(false); renderStats(); paintSeals(); renderWishes(); renderChart();
    save();
    toast('诸法皆空，功德归零');
  });

  /* ---------- iOS 静音提示 ---------- */
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) $('iosNote').classList.add('show');

  /* ---------- 启动 ---------- */
  buildSeals();
  renderMerit(false);
  renderStats();
  renderWishes();
  paintMute();
  checkAch();
  renderChart();

  window.addEventListener('pagehide', () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  });

  window.addEventListener('load', () => {
    renderChart(true);
  });

  // 页面回前台时校准日期
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S.day !== keyOf(new Date())) {
      S.day = keyOf(new Date());
      S.todayTaps = 0; S.todayMerit = 0;
      S.days[S.day] = 0;
      renderStats(); renderChart(); save();
    }
  });
})();
