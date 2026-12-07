import { EXERCISES, DAYS, DAY_NAMES, BLOCK_WEEKS, buildSteps, dayExercises } from './routine.js';
import { db } from './db.js';
import { schedulePush, cancelPush, ensurePush, pushStatus, clearRestNotifications, isStandalone, testPush } from './push.js';

export const APP_VERSION = '1.4.3';

const $app = document.getElementById('app');
const state = { view: 'home', sess: null, exIdx: 0, focus: null, histId: null, pickDay: false };
const cache = { sessions: [], chatUrl: '', clockTimer: false, blockStart: null, notes: {}, lastBackup: null };

/* ---------- utilidades ---------- */
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const dateId = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseId = (id) => { const [y, m, d] = id.split('-').map(Number); return new Date(y, m - 1, d); };
const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; };
const DAY_MS = 86400000;
const fmtKg = (n) => (n == null || n === '' || Number.isNaN(n) ? '' : String(Math.round(n * 100) / 100).replace('.', ','));
const parseNum = (s) => { if (s == null) return null; const t = String(s).replace(',', '.').trim(); if (t === '') return null; const n = Number(t); return Number.isFinite(n) ? n : null; };
const fmtRest = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${pad(s % 60)}` : `0:${pad(s)}`);
const fmtClock = (s) => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const repsTxt = (r) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);
const e1rm = (kg, reps) => kg * (1 + reps / 30);
const DOW_SHORT = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const longDate = (d) => { const s = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); };
const shortDate = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
const ARROW = '<svg class="arr" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

function hideToast() { document.getElementById('toast')?.classList.remove('show'); }
function toast(msg, ms = 2200) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- datos ---------- */
async function loadAll() {
  cache.sessions = await db.allSessions();
  cache.chatUrl = await db.get('chatUrl', '');
  cache.clockTimer = await db.get('clockTimer', false);
  cache.blockStart = await db.get('blockStart', null);
  cache.notes = await db.get('notes', {});
  cache.lastBackup = await db.get('lastBackup', null);
}

function weekInfo(d = new Date()) {
  if (!cache.blockStart) return { started: false, week: 1, pos: 1, deload: false };
  const diff = Math.floor((mondayOf(d) - parseId(cache.blockStart)) / DAY_MS / 7);
  const week = Math.max(1, diff + 1);
  const len = BLOCK_WEEKS + 1;
  const pos = ((week - 1) % len) + 1;
  return { started: true, week, pos, deload: pos === len };
}

// Última vez que se hizo el ejercicio. Prefiere el mismo día de rutina (el lunes anterior para el lunes);
// si no hay, la última vez en cualquier día.
function lastSetsFor(exId, beforeId, dow = null) {
  const find = (sameDow) => {
    for (const s of cache.sessions) {
      if (s.id >= beforeId || (sameDow && s.dow !== dow)) continue;
      const arr = s.sets?.[exId];
      if (arr && arr.some((x) => x.done)) return { sets: arr.filter((x) => x.done), sess: s };
    }
    return null;
  };
  return (dow != null && find(true)) || find(false);
}

// Variante apuntada la última vez para el ejercicio (la que se ve en el nombre).
function lastVariantFor(exId, beforeId) {
  for (const s of cache.sessions) {
    if (s.id >= beforeId) continue;
    const v = s.variants?.[exId];
    if (v) return v;
  }
  return '';
}

function suggestion(exId, presc, beforeId, dow = null) {
  const last = lastSetsFor(exId, beforeId, dow);
  if (!last || last.sess.deload) return null;
  const done = last.sets;
  if (done.length < (presc.fullSets ?? presc.sets)) return null;
  const maxKg = Math.max(...done.map((x) => x.kg ?? 0));
  const allTop = done.every((x) => (x.reps ?? 0) >= presc.reps[1] && (x.kg ?? 0) >= maxKg);
  if (!allTop || !maxKg) return null;
  const inc = EXERCISES[exId].inc || 2.5;
  return { kg: Math.round((maxKg + inc) * 100) / 100, from: maxKg };
}

function prescFor(sess, exId) {
  const day = DAYS[sess.dow];
  const p = dayExercises(day, sess.deload).find((x) => x.ex === exId);
  const f = dayExercises(day, false).find((x) => x.ex === exId);
  return p ? { ...p, fullSets: f.sets } : null;
}

async function newSession(dow) {
  const today = dateId();
  if (!cache.blockStart) {
    cache.blockStart = dateId(mondayOf(new Date()));
    await db.set('blockStart', cache.blockStart);
  }
  const wk = weekInfo();
  const day = DAYS[dow];
  const sets = {};
  for (const p of dayExercises(day, wk.deload)) {
    const last = lastSetsFor(p.ex, today, dow);
    const sug = wk.deload ? null : suggestion(p.ex, { ...p, fullSets: p.sets }, today, dow);
    sets[p.ex] = Array.from({ length: p.sets }, (_, i) => {
      const src = last ? last.sets[i] || last.sets[last.sets.length - 1] : null;
      return { kg: sug ? sug.kg : src?.kg ?? null, reps: sug ? p.reps[0] : src?.reps ?? null, done: false };
    });
  }
  const sess = { id: today, dow, dayNum: day.num, week: wk.week, pos: wk.pos, deload: wk.deload, startedAt: Date.now(), finishedAt: null, sets };
  await db.putSession(sess);
  cache.sessions = await db.allSessions();
  return sess;
}

let saveTimer = null;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }
async function saveNow() {
  clearTimeout(saveTimer);
  if (!state.sess) return;
  await db.putSession(state.sess);
  const i = cache.sessions.findIndex((s) => s.id === state.sess.id);
  if (i >= 0) cache.sessions[i] = state.sess; else cache.sessions.unshift(state.sess);
}

const stepsOf = (sess) => buildSteps(DAYS[sess.dow], sess.deload);
const nextStep = (sess) => stepsOf(sess).find((st) => !sess.sets[st.ex]?.[st.set]?.done) || null;
// Última serie marcada (la única que se puede desmarcar, para mantener el orden).
const lastDoneStep = (sess) => { const d = stepsOf(sess).filter((st) => sess.sets[st.ex]?.[st.set]?.done); return d[d.length - 1] || null; };
const isStep = (st, ex, i) => !!st && st.ex === ex && st.set === i;

function streak() {
  const doneIds = new Set(cache.sessions.filter((s) => s.finishedAt).map((s) => s.id));
  let d = new Date();
  if (!doneIds.has(dateId(d))) d = new Date(d.getTime() - DAY_MS);
  let n = 0;
  while (doneIds.has(dateId(d))) { n++; d = new Date(d.getTime() - DAY_MS); }
  return n;
}

/* ---------- sonido y pantalla ---------- */
let audioCtx = null;
function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'transient';
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (_) { /* sin audio */ }
}
function beep() {
  haptic(); setTimeout(haptic, 180); setTimeout(haptic, 360);
  if (navigator.vibrate) navigator.vibrate([150, 90, 150, 90, 250]);
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const t0 = audioCtx.currentTime + 0.02;
  // dos tandas de tres pitidos, bien audibles en el gimnasio
  [0, 0.18, 0.36, 0.8, 0.98, 1.16].forEach((dt, i) => {
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = 'square'; o.frequency.value = i % 3 === 2 ? 1319 : 988;
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + dt + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.14);
    o.connect(g).connect(audioCtx.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.16);
  });
}
// iOS no tiene navigator.vibrate; pulsar un interruptor nativo produce un toque háptico (iOS 18+).
let hapticEl = null;
function haptic() {
  try {
    if (!hapticEl) {
      hapticEl = document.createElement('label');
      hapticEl.style.cssText = 'position:fixed;left:-100px;top:0;opacity:0;pointer-events:none';
      hapticEl.innerHTML = '<input type="checkbox" switch>';
      document.body.appendChild(hapticEl);
    }
    hapticEl.click();
  } catch (_) { /* */ }
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (_) { /* no soportado */ }
}

/* ---------- temporizador de descanso ---------- */
let timerTick = null;
const getTimer = () => { try { return JSON.parse(localStorage.getItem('timer')); } catch (_) { return null; } };
function startTimer(seconds, next) {
  if (!seconds) return;
  const end = Date.now() + seconds * 1000;
  localStorage.setItem('timer', JSON.stringify({ end, total: seconds, next }));
  schedulePush(end, next);
  renderTimer();
}
// Temporizador del Reloj del iPhone mediante el atajo «Descanso Gym»: suena y vibra siempre,
// también con el móvil bloqueado o en silencio (las notificaciones web no pueden vibrar en iOS).
const SHORTCUT = 'Descanso Gym';
function runClockTimer(seconds) {
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${Math.round(seconds)}`;
}
function stopTimer() { if (getTimer()) cancelPush(); localStorage.removeItem('timer'); document.body.classList.remove('timer-mini'); renderTimer(); }
function setTimerMini(on) { const t = getTimer(); if (!t) return; t.mini = on; localStorage.setItem('timer', JSON.stringify(t)); renderTimer(); }
function renderTimer() {
  let el = document.getElementById('timer');
  const t = getTimer();
  if (!t) { if (el) el.remove(); clearInterval(timerTick); timerTick = null; return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'timer';
    el.innerHTML = `<div class="tm-in">
      <div class="tm-top"><span class="lbl">Descanso</span><button class="tm-min" data-action="timer-mini">Seguir usando la app ↓</button></div>
      <div class="tm-num">0:00</div>
      <div class="tm-bar"><i></i></div>
      <div class="tm-next"><span class="lbl">Siguiente</span><b></b></div>
      <div class="tm-btns"><button data-action="timer-add">+15 s</button><button data-action="timer-skip">Saltar ${ARROW}</button></div>
    </div>
    <div class="tm-pill">
      <button class="tm-open" data-action="timer-full" aria-label="Ver descanso a pantalla completa"><span class="tm-pnum">0:00</span><span class="tm-pnext"></span></button>
      <button class="tm-padd" data-action="timer-add">+15</button>
      <button class="tm-pskip" data-action="timer-skip" aria-label="Saltar descanso">✕</button>
      <i class="tm-pbar"><b></b></i>
    </div>`;
    document.body.appendChild(el);
  }
  el.classList.toggle('mini', !!t.mini);
  document.body.classList.toggle('timer-mini', !!t.mini);
  el.querySelector('.tm-next b').textContent = t.next || '';
  el.querySelector('.tm-pnext').textContent = t.next || '';
  const upd = () => {
    const cur = getTimer(); if (!cur) return;
    const left = Math.max(0, Math.ceil((cur.end - Date.now()) / 1000));
    el.querySelector('.tm-num').textContent = fmtClock(left);
    el.querySelector('.tm-pnum').textContent = fmtClock(left);
    el.querySelector('.tm-bar i').style.transform = `scaleX(${1 - left / cur.total})`;
    el.querySelector('.tm-pbar b').style.transform = `scaleX(${1 - left / cur.total})`;
    el.classList.toggle('last', left <= 5);
    if (cur.end - Date.now() < 1500 && !cur.local && document.visibilityState === 'visible') {
      cur.local = true; localStorage.setItem('timer', JSON.stringify(cur)); cancelPush();
    }
    if (left <= 0) {
      clearInterval(timerTick); timerTick = null;
      localStorage.removeItem('timer');
      beep();
      el.classList.add('done');
      el.querySelector('.tm-num').textContent = 'VAMOS';
      el.querySelector('.tm-pnum').textContent = 'VAMOS';
      setTimeout(() => { el.remove(); document.body.classList.remove('timer-mini'); }, 1800);
    }
  };
  upd();
  clearInterval(timerTick);
  timerTick = setInterval(upd, 200);
}

/* ---------- vistas ---------- */
function render() {
  const v = state.view;
  document.body.dataset.view = v;
  const views = { home: viewHome, workout: viewWorkout, summary: viewSummary, history: viewHistory, histDetail: viewHistDetail, settings: viewSettings };
  $app.innerHTML = (['home', 'history', 'histDetail', 'settings'].includes(v) ? topnav(v) : '') + views[v]();
  if (state.pickDay) $app.insertAdjacentHTML('beforeend', dayPicker());
  renderTimer();
  keepAwake(v === 'workout');
  if (v === 'workout') mountStage();
}

function topnav(v) {
  const t = (id, label) => `<button class="nav-i ${v === id || (id === 'history' && v === 'histDetail') ? 'on' : ''}" data-action="go" data-view="${id}">${label}</button>`;
  return `<nav class="topnav">${t('home', 'Hoy')}${t('history', 'Historial')}${t('settings', 'Ajustes')}</nav>`;
}

function exIndexList(exs) {
  return exs.map((p, i) => {
    const pairTag = p.partner ? `<span class="pr">${p.pos}</span>` : '';
    return `<li class="${p.partner ? 'pair pair-' + p.pos : ''}"><span class="ix">${pad(i + 1)}</span><span class="nm">${h(EXERCISES[p.ex].name)}${pairTag}</span><span class="sr">${p.sets}×${repsTxt(p.reps)}</span></li>`;
  }).join('');
}

function viewHome() {
  const now = new Date();
  const today = dateId(now);
  const sess = cache.sessions.find((s) => s.id === today);
  const dow = sess ? sess.dow : now.getDay();
  const day = DAYS[dow];
  const wk = weekInfo();
  const exs = dayExercises(day, wk.deload);
  const totalSets = exs.reduce((a, p) => a + p.sets, 0);
  const st = streak();
  const mon = mondayOf(now);
  const doneIds = new Set(cache.sessions.filter((s) => s.finishedAt).map((s) => s.id));
  const week = Array.from({ length: 7 }, (_, i) => {
    const id = dateId(new Date(mon.getTime() + i * DAY_MS));
    return { l: 'LMXJVSD'[i], done: doneIds.has(id), today: id === today, past: id < today };
  });
  const weekDone = week.filter((d) => d.done).length;
  const words = day.title.toUpperCase().split(' + ');

  let cta;
  if (sess && sess.finishedAt) cta = `<button class="cta ghost" data-action="open-summary"><span>Hecho</span><small>Ver resumen</small></button>`;
  else if (sess) cta = `<button class="cta" data-action="resume"><span>Continuar</span>${ARROW}</button>`;
  else cta = `<button class="cta" data-action="start" data-dow="${dow}"><span>Empezar</span><small>${day.minutes} min</small>${ARROW}</button>`;

  const sinceBackup = cache.lastBackup ? Math.floor((Date.now() - cache.lastBackup) / DAY_MS) : null;
  const needBackup = cache.sessions.some((s) => s.finishedAt) && (sinceBackup == null || sinceBackup >= 14);

  return `<main class="page home">
    <div class="meta-row"><span>${DOW_SHORT[now.getDay()]} ${shortDate(now)}</span><span>${wk.deload ? 'Descarga' : `Sem ${pad(wk.pos)}/${pad(BLOCK_WEEKS)}`}</span></div>
    <h1 class="mega">${words.map((w, i) => `<span>${i ? '<em>+</em>' : ''}${h(w)}</span>`).join('')}</h1>
    <div class="meta-line"><span>Día ${pad(day.num)}</span><span>${day.place === 'gym' ? 'Gimnasio' : 'Casa'}</span><span>${totalSets} series</span><span>~${day.minutes}′</span></div>
    ${wk.deload ? '<p class="note">Semana de descarga: mismo peso, la mitad de series, a 3 repeticiones del fallo.</p>' : ''}
    <ol class="ix-list">${exIndexList(exs)}</ol>
    ${!sess ? '<button class="txt-btn" data-action="pick-day">Hacer otro día</button>' : ''}

    <section class="numbers">
      <div><b>${pad(st)}</b><span>${st === 1 ? 'Día seguido' : 'Días seguidos'}</span></div>
      <div><b>${weekDone}<i>/7</i></b><span>Esta semana</span></div>
    </section>
    <section class="week">${week.map((d) => `<div class="${d.done ? 'done' : ''} ${d.today ? 'today' : ''} ${d.past && !d.done ? 'miss' : ''}"><i></i><span>${d.l}</span></div>`).join('')}</section>

    ${needBackup ? `<button class="line-note" data-action="export"><span>Copia de seguridad</span><small>${sinceBackup == null ? 'Aún no has hecho ninguna' : `Última hace ${sinceBackup} días`}</small>${ARROW}</button>` : ''}
    <div class="cta-space"></div>
    <div class="cta-wrap">${cta}</div>
  </main>`;
}

function dayPicker() {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `<div class="sheet-bg" data-action="close-pick"></div>
  <div class="sheet">
    <div class="lbl">¿Qué día haces hoy?</div>
    ${order.map((dw) => `<button class="sheet-i" data-action="start" data-dow="${dw}"><span class="ix">${pad(DAYS[dw].num)}</span><b>${h(DAYS[dw].title)}</b><small>${DAY_NAMES[dw]}</small></button>`).join('')}
    <button class="txt-btn" data-action="close-pick">Cancelar</button>
  </div>`;
}

function focusIndex(sets) {
  if (state.focus && state.focus.ex === curEx().ex && sets[state.focus.i]) return state.focus.i;
  const i = sets.findIndex((s) => !s.done);
  return i >= 0 ? i : sets.length - 1;
}
const curExs = () => dayExercises(DAYS[state.sess.dow], state.sess.deload);
const curEx = () => curExs()[state.exIdx];

function viewWorkout() {
  const sess = state.sess;
  const day = DAYS[sess.dow];
  const exs = curExs();
  const p = exs[state.exIdx];
  const e = EXERCISES[p.ex];
  const sets = sess.sets[p.ex];
  const fi = focusIndex(sets);
  const cur = sets[fi];
  const last = lastSetsFor(p.ex, sess.id, sess.dow);
  const prev = last?.sets[fi] || last?.sets[last.sets.length - 1];
  const sug = sess.deload ? null : suggestion(p.ex, { ...p, fullSets: prescFor(sess, p.ex).fullSets }, sess.id, sess.dow);
  const steps = stepsOf(sess);
  const nx = nextStep(sess);
  const doneCount = steps.filter((st) => sess.sets[st.ex][st.set].done).length;
  const note = cache.notes[p.ex];
  const rest = p.partner ? p.pairRest[p.pos === 'A' ? 0 : 1] : p.rest;
  const todayVar = sess.variants?.[p.ex] || '';
  const prevVar = lastVariantFor(p.ex, sess.id);
  const shownVar = todayVar || prevVar;
  const isNext = isStep(nx, p.ex, fi);
  const locked = !cur.done && !isNext;
  const canUndo = cur.done && isStep(lastDoneStep(sess), p.ex, fi);

  const segs = steps.map((st) => {
    const d = sess.sets[st.ex][st.set].done;
    const isCur = st.ex === p.ex;
    return `<i class="${d ? 'd' : ''} ${isCur ? 'c' : ''}"></i>`;
  }).join('');

  const rows = sets.map((s, i) => `<button class="row ${s.done ? 'done' : ''} ${i === fi ? 'f' : ''}" data-action="focus" data-i="${i}">
      <span class="ix">${pad(i + 1)}</span>
      <span class="v">${s.done ? `${fmtKg(s.kg)}<small>kg</small> × ${s.reps}` : (s.kg != null ? `${fmtKg(s.kg)}<small>kg</small>` : '—')}</span>
      <span class="st">${s.done ? '✓' : isStep(nx, p.ex, i) ? 'Ahora' : ''}</span>
    </button>`).join('');

  const nextTxt = !nx ? 'Todas las series hechas' : nx.ex === p.ex ? `Sigue aquí · serie ${nx.set + 1}` : `Después: ${h(EXERCISES[nx.ex].name)}`;

  return `<main class="page workout" id="wk">
    <header class="wk-top">
      <button class="x" data-action="go" data-view="home" aria-label="Salir"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="wk-t"><span>Día ${pad(day.num)}</span><b>${pad(doneCount)}<i>/${pad(steps.length)}</i></b></div>
      <button class="fin ${doneCount === steps.length ? 'on' : ''}" data-action="finish">Terminar</button>
    </header>
    <div class="segs">${segs}</div>

    <section class="stage" id="stage">
      <div class="stage-ix"><b>${pad(state.exIdx + 1)}</b><span>/${pad(exs.length)}</span></div>
      ${p.partner ? `<div class="stage-pair">Superserie ${p.pos}<small>con ${h(EXERCISES[p.partner].name)}</small></div>` : ''}
      <div class="stage-mus">${e.muscles.map((m, i) => `<span class="${i === 0 ? 'k' : ''}">${h(m)}</span>`).join('')}</div>
      <button class="nav-arrow l" data-action="ex" data-i="${state.exIdx - 1}" ${state.exIdx === 0 ? 'disabled' : ''} aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="nav-arrow r" data-action="ex" data-i="${state.exIdx + 1}" ${state.exIdx === exs.length - 1 ? 'disabled' : ''} aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      <div class="stage-hint">Desliza para girar</div>
    </section>

    <section class="ex-title">
      <h1>${h(e.name)}${shownVar ? ` <span class="ex-var">${h(shownVar)}</span>` : ''}</h1>
      ${shownVar && !todayVar ? '<div class="var-note">Variante de la última vez</div>' : ''}
      <label class="day-var"><span>Variante de hoy</span><input id="fvar" type="text" autocomplete="off" enterkeyhint="done" maxlength="60" value="${h(todayVar)}" placeholder="${h(prevVar ? `Última: ${prevVar}` : 'Ej.: sentado en máquina')}"></label>
      <div class="variant">${h(note || e.variant)}<button class="edit" data-action="edit-note">Editar</button></div>
      <div class="presc"><span><b>${p.sets}×${repsTxt(p.reps)}</b> reps</span><span>${rest ? `<b>${fmtRest(rest)}</b> ${p.partner ? 'al otro ejercicio' : 'descanso'}` : '<b>Sin pausa</b>'}</span></div>
    </section>

    ${sug ? `<div class="flag"><b>↑ Sube a ${fmtKg(sug.kg)} kg</b><span>La última vez hiciste ${p.reps[1]} reps en todas las series con ${fmtKg(sug.from)} kg</span></div>` : ''}
    ${sess.deload ? '<div class="flag mute"><b>Descarga</b><span>Mismo peso, te quedas a 3 reps del fallo</span></div>' : ''}

    <section class="focus ${cur.done ? 'is-done' : ''} ${locked ? 'locked' : ''}">
      <div class="focus-h"><span>Serie <b>${fi + 1}</b>/${sets.length}</span><span class="prev">${prev ? `Anterior ${fmtKg(prev.kg)} × ${prev.reps}` : 'Primera vez'}</span></div>
      <div class="stepper">
        <button data-action="step" data-field="kg" data-d="-1" ${cur.done || locked ? 'disabled' : ''}>−</button>
        <label><input id="fkg" inputmode="decimal" value="${h(fmtKg(cur.kg))}" placeholder="0" ${cur.done || locked ? 'readonly' : ''}><span>${h(e.unit || 'kg')}</span></label>
        <button data-action="step" data-field="kg" data-d="1" ${cur.done || locked ? 'disabled' : ''}>+</button>
      </div>
      <div class="stepper">
        <button data-action="step" data-field="reps" data-d="-1" ${cur.done || locked ? 'disabled' : ''}>−</button>
        <label><input id="freps" inputmode="numeric" value="${h(cur.reps ?? '')}" placeholder="${p.reps[0]}" ${cur.done || locked ? 'readonly' : ''}><span>reps${e.unilateral ? ' · brazo débil' : ''}</span></label>
        <button data-action="step" data-field="reps" data-d="1" ${cur.done || locked ? 'disabled' : ''}>+</button>
      </div>
      ${cur.done
        ? (canUndo ? `<button class="big-btn ghost" data-action="undo" data-i="${fi}">Desmarcar serie ${fi + 1}</button>` : '<div class="lock-txt">Solo se puede desmarcar la última serie hecha</div>')
        : locked
          ? `<div class="lock-txt">Aún no toca esta serie</div><button class="big-btn line" data-action="go-next"><span>Ir a ${h(EXERCISES[nx.ex].name)} · serie ${nx.set + 1}</span>${ARROW}</button>`
          : `<button class="big-btn" data-action="done" data-i="${fi}"><span>Serie hecha</span><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`}
      <div class="next-txt">${nextTxt}</div>
    </section>

    <section class="rows">${rows}</section>

    <section class="block">
      <div class="lbl">Técnica</div>
      <ol class="tech">${e.technique.map((t) => `<li>${h(t)}</li>`).join('')}</ol>
    </section>

    <section class="block ask">
      <div class="lbl">Dudas sobre este ejercicio</div>
      <textarea id="askq" rows="2" placeholder="Escribe tu duda…"></textarea>
      <button class="big-btn line" data-action="ask"><span>Preguntar</span>${ARROW}</button>
      <button class="txt-btn" data-action="ask-new">Abrir en un chat nuevo</button>
    </section>

    ${progressChart(p.ex)}
    <div class="end-space"></div>
  </main>`;
}

let viewerMod = null;
async function mountStage() {
  const el = document.getElementById('stage');
  if (!el) return;
  const anim = EXERCISES[curEx().ex].anim;
  try {
    viewerMod = viewerMod || await import('./viewer3d.js');
    if (document.getElementById('stage') === el) viewerMod.mountViewer(el, anim);
  } catch (err) {
    el.classList.add('no3d');
  }
}

function progressChart(exId) {
  const pts = cache.sessions
    .filter((s) => s.sets?.[exId]?.some((x) => x.done && x.kg && x.reps))
    .map((s) => ({ id: s.id, v: Math.max(...s.sets[exId].filter((x) => x.done && x.kg && x.reps).map((x) => e1rm(x.kg, x.reps))) }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .slice(-16);
  if (pts.length < 2) return `<section class="block"><div class="lbl">Progreso</div><p class="mute">La gráfica aparece a partir de la segunda sesión de este ejercicio.</p></section>`;
  const W = 320, H = 120, P = 10;
  const vs = pts.map((p) => p.v);
  const min = Math.min(...vs), max = Math.max(...vs), span = max - min || 1;
  const x = (i) => P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = (v) => H - P - ((v - min) / span) * (H - 2 * P);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const pct = ((vs[vs.length - 1] - vs[0]) / vs[0]) * 100;
  return `<section class="block">
    <div class="lbl">Progreso <b class="${pct >= 0 ? 'up' : 'down'}">${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%</b></div>
    <svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      ${[0.25, 0.5, 0.75].map((g) => `<line x1="0" x2="${W}" y1="${H * g}" y2="${H * g}"/>`).join('')}
      <path d="${path}"/>
      ${pts.map((p, i) => `<rect x="${(x(i) - 2.5).toFixed(1)}" y="${(y(p.v) - 2.5).toFixed(1)}" width="5" height="5"/>`).join('')}
    </svg>
    <p class="mute small">Fuerza estimada (1RM) de tu mejor serie en cada sesión</p>
  </section>`;
}

function sessionStats(s) {
  let sets = 0, vol = 0;
  for (const arr of Object.values(s.sets || {})) for (const x of arr) if (x.done) { sets++; vol += (x.kg || 0) * (x.reps || 0); }
  return { sets, vol: Math.round(vol) };
}

function prsOf(s) {
  const out = [];
  for (const [exId, arr] of Object.entries(s.sets || {})) {
    const done = arr.filter((x) => x.done && x.kg && x.reps);
    if (!done.length) continue;
    const best = Math.max(...done.map((x) => e1rm(x.kg, x.reps)));
    let prev = 0, had = false;
    for (const o of cache.sessions) {
      if (o.id >= s.id) continue;
      const d = (o.sets?.[exId] || []).filter((x) => x.done && x.kg && x.reps);
      if (d.length) { had = true; prev = Math.max(prev, ...d.map((x) => e1rm(x.kg, x.reps))); }
    }
    if (had && best > prev + 0.01) out.push(EXERCISES[exId].name);
  }
  return out;
}

function viewSummary() {
  const s = state.sess;
  const day = DAYS[s.dow];
  const st = sessionStats(s);
  const mins = s.finishedAt ? Math.round((s.finishedAt - s.startedAt) / 60000) : null;
  const prs = prsOf(s);
  const sk = streak();
  return `<main class="page summary">
    <div class="meta-row"><span>Día ${pad(day.num)}</span><span>${shortDate(parseId(s.id))}</span></div>
    <h1 class="mega done-mega"><span>Hecho<em>.</em></span></h1>
    <p class="mute">${h(day.title)}</p>
    <section class="numbers three">
      <div><b>${st.sets}</b><span>Series</span></div>
      <div><b>${mins != null && mins < 600 ? mins : '—'}</b><span>Minutos</span></div>
      <div><b>${st.vol >= 10000 ? (st.vol / 1000).toFixed(1).replace('.', ',') + '<i>t</i>' : st.vol}</b><span>Kg movidos</span></div>
    </section>
    <section class="numbers"><div><b>${pad(sk)}</b><span>${sk === 1 ? 'Día seguido' : 'Días seguidos'}</span></div></section>
    ${prs.length ? `<section class="block"><div class="lbl">Récords de hoy</div>${prs.map((n) => `<div class="pr-row">↑ ${h(n)}</div>`).join('')}</section>` : ''}
    <button class="txt-btn" data-action="reopen">Corregir alguna serie</button>
    <div class="cta-space"></div>
    <div class="cta-wrap"><button class="cta" data-action="go" data-view="home"><span>Cerrar</span>${ARROW}</button></div>
  </main>`;
}

function viewHistory() {
  const list = cache.sessions.filter((s) => Object.values(s.sets || {}).some((a) => a.some((x) => x.done)));
  if (!list.length) return `<main class="page"><h1 class="mega small-mega"><span>Historial</span></h1><p class="mute">Aquí aparecerán tus entrenos cuando hagas el primero.</p></main>`;
  return `<main class="page">
    <h1 class="mega small-mega"><span>Historial</span></h1>
    <div class="hist">
      ${list.map((s) => {
        const d = DAYS[s.dow]; const st = sessionStats(s); const dt = parseId(s.id);
        return `<button class="hist-i" data-action="hist" data-id="${s.id}">
          <span class="hd"><b>${shortDate(dt)}</b><small>${DOW_SHORT[dt.getDay()]}</small></span>
          <span class="ht">${h(d.title)}${s.finishedAt ? '' : '<em>Sin terminar</em>'}</span>
          <span class="hs"><b>${st.sets}</b><small>series</small></span>
        </button>`;
      }).join('')}
    </div>
  </main>`;
}

function viewHistDetail() {
  const s = cache.sessions.find((x) => x.id === state.histId);
  if (!s) return viewHistory();
  const d = DAYS[s.dow];
  return `<main class="page">
    <button class="txt-btn left" data-action="go" data-view="history">← Historial</button>
    <h1 class="mega small-mega"><span>${shortDate(parseId(s.id))}</span></h1>
    <p class="mute">${h(longDate(parseId(s.id)))} · Día ${d.num} · ${h(d.title)}${s.deload ? ' · descarga' : ` · semana ${s.pos}`}</p>
    ${Object.entries(s.sets).map(([ex, arr]) => {
      const done = arr.filter((x) => x.done);
      if (!done.length) return '';
      return `<section class="block"><div class="lbl">${h(EXERCISES[ex].name)}${s.variants?.[ex] ? ` · ${h(s.variants[ex])}` : ''}</div>
        <div class="hx">${done.map((x, i) => `<span><i>${pad(i + 1)}</i>${fmtKg(x.kg)} × ${x.reps}</span>`).join('')}</div></section>`;
    }).join('')}
    <button class="txt-btn danger" data-action="del-session" data-id="${s.id}">Borrar este entreno</button>
  </main>`;
}

function pushBlock() {
  const st = pushStatus();
  if (st === 'off') return '<p class="mute">Con la app abierta, al acabar el descanso suena y vibra. Los avisos con la pantalla bloqueada aún no están activados.</p>';
  if (st === 'install') return '<p class="mute">Para recibir avisos con la pantalla bloqueada, abre la app desde el icono de la pantalla de inicio.</p>';
  if (st === 'unsupported') return '<p class="mute">Este iPhone no admite avisos de apps web (hace falta iOS 16.4 o posterior).</p>';
  if (st === 'granted') return '<p class="mute">Activados: al acabar cada descanso te llega una notificación aunque tengas el móvil bloqueado o estés en otra app (necesita internet).</p><button class="big-btn line" data-action="test-push"><span>Probar aviso</span>' + ARROW + '</button><p class="mute small">Pulsa y bloquea el móvil: en unos 8 segundos debe llegar el aviso.</p>';
  if (st === 'denied') return '<p class="mute">Los bloqueaste. Actívalos en Ajustes del iPhone → Notificaciones → Gym.</p>';
  return `<p class="mute">Recibe una notificación al acabar cada descanso aunque tengas el móvil bloqueado.</p>
    <button class="big-btn line" data-action="enable-push"><span>Activar avisos</span>${ARROW}</button>`;
}

function viewSettings() {
  const bs = cache.blockStart ? parseId(cache.blockStart) : null;
  const wk = weekInfo();
  return `<main class="page settings">
    <h1 class="mega small-mega"><span>Ajustes</span></h1>

    <section class="block">
      <div class="lbl">Chat de Claude</div>
      <p class="mute">Pega el enlace de tu chat del gimnasio. Todas las dudas irán a ese chat. Elige en él <b>Opus 5.5</b> con <b>esfuerzo medio</b>.</p>
      <input id="chatUrl" type="url" inputmode="url" placeholder="https://claude.ai/chat/…" value="${h(cache.chatUrl)}">
      <button class="big-btn line" data-action="save-chat"><span>Guardar enlace</span></button>
      <p class="mute small">Al pulsar «Preguntar», el mensaje con todo el contexto se copia: en el chat mantén pulsado, Pegar y Enviar.</p>
    </section>

    <section class="block">
      <div class="lbl">Avisos de descanso</div>
      ${pushBlock()}
    </section>

    <section class="block">
      <div class="lbl">Vibrar al acabar el descanso</div>
      <p class="mute">iOS no deja vibrar a las notificaciones de apps web. Para que vibre y suene siempre, la app pone el temporizador del Reloj del iPhone al registrar cada serie (abre Atajos un instante y vuelves con «◀ Gym», arriba a la izquierda).</p>
      <button class="big-btn line" data-action="toggle-clock"><span>Temporizador del Reloj: ${cache.clockTimer ? 'Activado' : 'Desactivado'}</span></button>
      <p class="mute small">Prepáralo una vez: app Atajos → + → nombre <b>Descanso Gym</b> → Añadir acción → <b>Iniciar temporizador</b> → toca la duración, elige la variable <b>Entrada del atajo</b> y la unidad <b>segundos</b> → OK.</p>
      <button class="txt-btn left" data-action="test-clock">Probar (temporizador de 10 s)</button>
    </section>

    <section class="block">
      <div class="lbl">Bloque</div>
      <p class="mute">${bs ? `Empezó la semana del ${h(bs.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }))}. Ahora: ${wk.deload ? 'semana de descarga' : `semana ${wk.pos} de ${BLOCK_WEEKS}`}.` : 'Empieza con tu primer entreno.'} La rutina queda fija ${BLOCK_WEEKS} semanas más una de descarga.</p>
      ${bs ? '<button class="txt-btn left" data-action="reset-block">Reiniciar el bloque desde esta semana</button>' : ''}
    </section>

    <section class="block">
      <div class="lbl">Copia de seguridad</div>
      <p class="mute">${cache.lastBackup ? `Última: ${h(new Date(cache.lastBackup).toLocaleDateString('es-ES'))}.` : 'Aún no has hecho ninguna.'} Tus datos solo están en este iPhone.</p>
      <div class="two">
        <button class="big-btn line" data-action="export"><span>Exportar</span></button>
        <label class="big-btn line"><span>Importar</span><input id="importFile" type="file" accept="application/json,.json" hidden></label>
      </div>
    </section>

    <section class="block">
      <div class="lbl">App</div>
      <p class="mute">Versión ${APP_VERSION}. Se actualiza sola al abrirla.</p>
      <button class="txt-btn left" data-action="check-update">Buscar actualización</button>
    </section>
  </main>`;
}

function askPushOnce() {
  if (pushStatus() === 'default' && isStandalone()) ensurePush(true).catch(() => {});
}

/* ---------- preguntar a Claude ---------- */
function buildAskText(exId, question) {
  const sess = state.sess;
  const day = DAYS[sess.dow];
  const p = prescFor(sess, exId);
  const e = EXERCISES[exId];
  const today = (sess.sets[exId] || []).map((s, i) => (s.done ? `serie ${i + 1}: ${fmtKg(s.kg)} kg × ${s.reps}` : null)).filter(Boolean);
  const last = lastSetsFor(exId, sess.id, sess.dow);
  const r = p.partner ? p.pairRest[p.pos === 'A' ? 0 : 1] : p.rest;
  const restTxt = p.partner
    ? `en superserie con ${EXERCISES[p.partner].name}, ${r ? `${r} s al otro ejercicio` : 'sin pausa al otro ejercicio'}`
    : `descanso ${r ? `${r} s` : 'sin pausa'}`;
  return [
    `[Ejercicio] ${e.name} · Día ${day.num} (${DAY_NAMES[sess.dow].toLowerCase()}, ${day.title.toLowerCase()}), ${sess.deload ? 'semana de descarga' : `semana ${sess.pos} de ${BLOCK_WEEKS}`}`,
    '',
    `Variante exacta: ${cache.notes[exId] || e.variant}${e.unilateral ? ' (unilateral)' : ''}.${sess.variants?.[exId] ? ` Hoy en concreto: ${sess.variants[exId]}.` : ''}`,
    `Ejecución y técnica que sigo: ${e.technique.join(' ')}`,
    `Prescripción: ${p.sets} × ${repsTxt(p.reps)} repeticiones, ${restTxt}. ${e.home ? 'Lo hago en casa.' : 'En el gimnasio.'}`,
    '',
    `Hoy: ${today.length ? today.join(' · ') : 'aún no he hecho ninguna serie'}`,
    `Última vez: ${last ? last.sets.map((s) => `${fmtKg(s.kg)} kg × ${s.reps}`).join(', ') + ` (${parseId(last.sess.id).toLocaleDateString('es-ES')})` : 'es la primera vez'}`,
    '',
    'Sobre mí: busco hipertrofia y estética en V, solo tren superior, prefiero máquinas. Mi rutina es fija durante el bloque y no quiero cambiarla. Respóndeme corto y directo, como un entrenador.',
    '',
    `Mi duda: "${question}"`,
  ].join('\n');
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* respaldo */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (_) { return false; }
}
function openExternal(url) { const w = window.open(url, '_blank'); if (!w) location.href = url; }

/* ---------- acciones ---------- */
async function startDay(dow) {
  state.pickDay = false;
  let sess = cache.sessions.find((s) => s.id === dateId());
  if (!sess) sess = await newSession(Number(dow));
  openWorkout(sess);
}

function openWorkout(sess) {
  state.sess = sess;
  state.focus = null;
  const nx = nextStep(sess);
  state.exIdx = nx ? Math.max(0, curExsOf(sess).findIndex((x) => x.ex === nx.ex)) : 0;
  state.view = 'workout';
  render();
  window.scrollTo(0, 0);
}
const curExsOf = (sess) => dayExercises(DAYS[sess.dow], sess.deload);

function readFocus() {
  if (state.view !== 'workout' || !state.sess) return;
  const kg = document.getElementById('fkg'), reps = document.getElementById('freps');
  if (!kg || !reps) return;
  const sets = state.sess.sets[curEx().ex];
  const s = sets[focusIndex(sets)];
  if (s.done) return;
  s.kg = parseNum(kg.value);
  const r = parseNum(reps.value); s.reps = r == null ? null : Math.round(r);
}

function goEx(i, dir) {
  const n = curExs().length;
  if (i < 0 || i >= n || i === state.exIdx) return;
  readFocus(); saveSoon();
  state.exIdx = i; state.focus = null;
  render();
  const w = document.getElementById('wk');
  if (w && dir) { w.classList.add(dir > 0 ? 'in-r' : 'in-l'); }
  window.scrollTo(0, 0);
}

async function checkSet(i) {
  unlockAudio();
  readFocus();
  const sess = state.sess;
  const exs = curExs();
  const p = exs[state.exIdx];
  const s = sess.sets[p.ex][i];
  if (s.done || !isStep(nextStep(sess), p.ex, i)) { toast('Aún no toca esta serie'); render(); return; }
  if (s.reps == null) { toast('Apunta las repeticiones'); return; }
  if (s.kg == null) s.kg = 0;
  s.done = true;
  // La siguiente serie aparece con lo que acabas de registrar, lista para retocar.
  sess.sets[p.ex].forEach((x, j) => { if (j > i && !x.done) { x.kg = s.kg; x.reps = s.reps; } });
  await saveNow();
  state.focus = null;
  const step = stepsOf(sess).find((st) => st.ex === p.ex && st.set === i);
  const nx = nextStep(sess);
  if (!nx) { stopTimer(); render(); toast('Todas las series hechas · pulsa Terminar', 3500); return; }
  const nextName = nx.ex === p.ex ? `${EXERCISES[nx.ex].name} · serie ${nx.set + 1}` : `${EXERCISES[nx.ex].name} · serie ${nx.set + 1}`;
  if (cache.clockTimer && step?.rest) runClockTimer(step.rest);
  startTimer(step?.rest || 0, nextName);
  if (nx.ex !== p.ex) {
    state.exIdx = exs.findIndex((x) => x.ex === nx.ex);
    render();
    document.getElementById('wk')?.classList.add('in-r');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  render();
}

async function finish() {
  readFocus();
  const steps = stepsOf(state.sess);
  const done = steps.filter((st) => state.sess.sets[st.ex][st.set].done).length;
  if (done === 0) {
    if (!confirm('No has marcado ninguna serie. ¿Salir y borrar el entreno de hoy?')) return;
    await db.deleteSession(state.sess.id);
    cache.sessions = await db.allSessions();
    state.sess = null; state.view = 'home'; stopTimer(); render(); return;
  }
  if (done < steps.length && !confirm(`Quedan ${steps.length - done} series. ¿Terminar igualmente?`)) return;
  state.sess.finishedAt = Date.now();
  await saveNow();
  stopTimer();
  state.view = 'summary';
  render();
  window.scrollTo(0, 0);
}

async function doExport() {
  const data = await db.exportAll();
  const name = `gym-copia-${dateId()}.json`;
  const file = new File([JSON.stringify(data, null, 1)], name, { type: 'application/json' });
  let ok = false;
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Copia de seguridad' }); ok = true; }
  } catch (err) { if (err && err.name === 'AbortError') return; }
  if (!ok) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  cache.lastBackup = Date.now();
  await db.set('lastBackup', cache.lastBackup);
  toast('Copia guardada');
  render();
}

async function doImport(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!confirm(`Esto sustituye todos los datos actuales por los de la copia (${data.sessions?.length ?? 0} entrenos). ¿Continuar?`)) return;
    await db.importAll(data);
    await loadAll();
    toast('Copia restaurada');
    state.view = 'home'; render();
  } catch (err) { alert(err.message || 'No se pudo leer el archivo.'); }
}

document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action;
  if (a === 'go') {
    if (state.view === 'workout') { readFocus(); await saveNow(); }
    state.view = el.dataset.view; state.pickDay = false; render(); window.scrollTo(0, 0);
  } else if (a === 'start') { unlockAudio(); askPushOnce(); await startDay(el.dataset.dow); }
  else if (a === 'resume') { unlockAudio(); askPushOnce(); const s = cache.sessions.find((x) => x.id === dateId()); if (s) openWorkout(s); }
  else if (a === 'open-summary') { state.sess = cache.sessions.find((x) => x.id === dateId()); state.view = 'summary'; render(); }
  else if (a === 'reopen') { state.sess.finishedAt = null; await saveNow(); openWorkout(state.sess); }
  else if (a === 'pick-day') { state.pickDay = true; render(); }
  else if (a === 'close-pick') { state.pickDay = false; render(); }
  else if (a === 'ex') { const i = Number(el.dataset.i); goEx(i, i > state.exIdx ? 1 : -1); }
  else if (a === 'focus') { readFocus(); await saveNow(); state.focus = { ex: curEx().ex, i: Number(el.dataset.i) }; render(); document.querySelector('.focus')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  else if (a === 'step') {
    readFocus();
    const e = EXERCISES[curEx().ex];
    const sets = state.sess.sets[curEx().ex];
    const s = sets[focusIndex(sets)];
    const d = Number(el.dataset.d);
    if (el.dataset.field === 'kg') s.kg = Math.max(0, Math.round(((s.kg ?? 0) + d * (e.inc || 2.5)) * 100) / 100);
    else s.reps = Math.max(0, (s.reps ?? curEx().reps[0]) + d);
    document.getElementById('fkg').value = fmtKg(s.kg);
    document.getElementById('freps').value = s.reps ?? '';
    saveSoon();
  } else if (a === 'done') { await checkSet(Number(el.dataset.i)); }
  else if (a === 'go-next') {
    const nx = nextStep(state.sess); if (!nx) return;
    readFocus(); await saveNow();
    state.exIdx = curExs().findIndex((x) => x.ex === nx.ex);
    state.focus = { ex: nx.ex, i: nx.set };
    render();
    document.querySelector('.focus')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  else if (a === 'undo') {
    if (!isStep(lastDoneStep(state.sess), curEx().ex, Number(el.dataset.i))) { toast('Solo se puede desmarcar la última serie hecha'); return; }
    const sets = state.sess.sets[curEx().ex]; sets[Number(el.dataset.i)].done = false; state.focus = { ex: curEx().ex, i: Number(el.dataset.i) }; await saveNow(); render(); }
  else if (a === 'finish') { await finish(); }
  else if (a === 'timer-add') { const t = getTimer(); if (t) { t.end += 15000; t.total += 15; t.local = false; localStorage.setItem('timer', JSON.stringify(t)); schedulePush(t.end, t.next); renderTimer(); } }
  else if (a === 'timer-skip') { stopTimer(); }
  else if (a === 'timer-mini') { setTimerMini(true); }
  else if (a === 'timer-full') { setTimerMini(false); }
  else if (a === 'ask' || a === 'ask-new') {
    const q = document.getElementById('askq').value.trim();
    if (!q) { toast('Escribe tu duda primero'); document.getElementById('askq').focus(); return; }
    readFocus();
    const text = buildAskText(curEx().ex, q);
    if (a === 'ask' && cache.chatUrl) {
      const ok = await copyText(text);
      toast(ok ? 'Copiado · pégalo en el chat' : 'No se pudo copiar: usa «Abrir en un chat nuevo»', 2000);
      openExternal(cache.chatUrl);
    } else {
      if (a === 'ask') toast('Sin chat en Ajustes: abro uno nuevo', 2000);
      openExternal('https://claude.ai/new?q=' + encodeURIComponent(text));
    }
    document.getElementById('askq').value = '';
  } else if (a === 'edit-note') {
    const exId = curEx().ex;
    const v = prompt('Variante que haces en tu gimnasio (máquina, agarre, ajuste…):', cache.notes[exId] || EXERCISES[exId].variant);
    if (v === null) return;
    if (v.trim() && v.trim() !== EXERCISES[exId].variant) cache.notes[exId] = v.trim(); else delete cache.notes[exId];
    await db.set('notes', cache.notes); render();
  } else if (a === 'hist') { state.histId = el.dataset.id; state.view = 'histDetail'; render(); window.scrollTo(0, 0); }
  else if (a === 'del-session') {
    if (!confirm('¿Borrar este entreno? No se puede deshacer.')) return;
    await db.deleteSession(el.dataset.id); cache.sessions = await db.allSessions(); state.view = 'history'; render();
  } else if (a === 'save-chat') {
    const v = document.getElementById('chatUrl').value.trim();
    if (v && !/^https:\/\/claude\.ai\//.test(v)) { toast('El enlace debe empezar por https://claude.ai/'); return; }
    cache.chatUrl = v; await db.set('chatUrl', v); toast(v ? 'Enlace guardado' : 'Enlace borrado');
  } else if (a === 'reset-block') {
    if (!confirm('El bloque empezará de nuevo en la semana 1 desde esta semana. Tus datos no se borran. ¿Seguro?')) return;
    cache.blockStart = dateId(mondayOf(new Date())); await db.set('blockStart', cache.blockStart); render();
  } else if (a === 'export') { await doExport(); }
  else if (a === 'test-push') {
    const r = await testPush(8).catch(() => 'error');
    toast(r === 'ok' ? 'Bloquea el móvil: aviso en 8 s' : r === 'sin-permiso' ? 'Permiso de avisos no concedido' : 'No se pudo contactar con el servidor', 2500);
  }
  else if (a === 'toggle-clock') {
    cache.clockTimer = !cache.clockTimer; await db.set('clockTimer', cache.clockTimer); render();
  }
  else if (a === 'test-clock') { runClockTimer(10); }
  else if (a === 'enable-push') {
    try { const s = await ensurePush(true); toast(s ? 'Avisos activados' : 'Permiso no concedido'); } catch (_) { toast('No se pudieron activar'); }
    render();
  }
  else if (a === 'check-update') {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.update(); toast(reg.installing || reg.waiting ? 'Actualizando…' : 'Ya tienes la última versión'); }
    else toast('Las actualizaciones funcionan con la app publicada');
  }
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'fkg' || ev.target.id === 'freps') { readFocus(); saveSoon(); }
  else if (ev.target.id === 'fvar' && state.sess) {
    const v = ev.target.value.trim();
    state.sess.variants = state.sess.variants || {};
    if (v) state.sess.variants[curEx().ex] = v; else delete state.sess.variants[curEx().ex];
    // Actualiza el nombre sin redibujar (no perder el teclado)
    const shown = v || lastVariantFor(curEx().ex, state.sess.id);
    const h1 = document.querySelector('.ex-title h1');
    let tag = h1?.querySelector('.ex-var');
    if (h1 && shown && !tag) { tag = document.createElement('span'); tag.className = 'ex-var'; h1.append(' ', tag); }
    if (tag) { if (shown) tag.textContent = shown; else tag.remove(); }
    document.querySelector('.var-note')?.classList.toggle('hide', !!v);
    saveSoon();
  }
});

document.addEventListener('change', (ev) => { if (ev.target.id === 'importFile' && ev.target.files[0]) doImport(ev.target.files[0]); });
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'fkg') { ev.preventDefault(); document.getElementById('freps')?.focus(); }
  else if (ev.key === 'Enter' && (ev.target.id === 'freps' || ev.target.id === 'fvar')) { ev.preventDefault(); ev.target.blur(); }
});
document.addEventListener('visibilitychange', () => {
  hideToast();
  if (document.visibilityState === 'visible') { renderTimer(); clearRestNotifications(); if (state.view === 'workout') keepAwake(true); }
  else if (state.view === 'workout') { readFocus(); saveNow(); }
});

// Deslizar a izquierda/derecha sobre el título o la zona de series cambia de ejercicio
let touch = null;
document.addEventListener('touchstart', (e) => {
  if (state.view !== 'workout' || e.target.closest('#stage, input, textarea')) { touch = null; return; }
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 45) goEx(state.exIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
});

/* ---------- actualizaciones automáticas ---------- */
function setupSW() {
  if (!('serviceWorker' in navigator)) return;
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    if (state.view === 'workout') { readFocus(); saveNow(); }
    sessionStorage.setItem('justUpdated', '1');
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const activate = (w) => { if (w && navigator.serviceWorker.controller) w.postMessage('skipWaiting'); };
    if (reg.waiting) activate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed') activate(w); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

/* ---------- arranque ---------- */
(async function init() {
  try { if (navigator.storage?.persist) navigator.storage.persist(); } catch (_) { /* */ }
  await loadAll();
  const todaySess = cache.sessions.find((s) => s.id === dateId());
  if (todaySess && !todaySess.finishedAt && Object.values(todaySess.sets).some((a) => a.some((x) => x.done))) openWorkout(todaySess);
  else render();
  if (sessionStorage.getItem('justUpdated')) { sessionStorage.removeItem('justUpdated'); toast(`Actualizada · v${APP_VERSION}`); }
  const sp = document.getElementById('splash');
  if (sp) { sp.classList.add('hide'); setTimeout(() => sp.remove(), 500); }
  setupSW();
})();
