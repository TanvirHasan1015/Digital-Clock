/* ============================================================
   ChronoMaster – app.js
   ============================================================ */

'use strict';

// ============================================================
//  STATE
// ============================================================
let is12Hour         = true;
let dateFormat       = 'DD/MM/YYYY';
let isDark           = true;
let currentTheme     = 'violet';
let currentFont      = 'Orbitron';
let clockSizePct     = 100;
let prevSeconds      = -1;

// ALARM
let alarms           = JSON.parse(localStorage.getItem('chrono_alarms') || '[]');
let activeAlarmId    = null;
let alarmAudioCtx    = null;
let snoozeTimer      = null;

// TIMER
let timerInterval    = null;
let timerRemaining   = 0;
let timerTotal       = 0;
let timerRunning     = false;

// STOPWATCH
let swInterval       = null;
let swElapsed        = 0;   // ms
let swRunning        = false;
let swLaps           = [];
let swLapStart       = 0;

// SCHEDULE
let schedules        = JSON.parse(localStorage.getItem('chrono_schedules') || '[]');
let scheduleNotified = JSON.parse(localStorage.getItem('chrono_sched_notified') || '[]');

// WEATHER
let weatherData      = null;
let tempCelsius      = true;
let weatherLoaded    = false;

// ============================================================
//  INSPIRATIONAL QUOTES
// ============================================================
const QUOTES = [
  '"The two most powerful warriors are patience and time." — Leo Tolstoy',
  '"Time is the most valuable thing a man can spend." — Theophrastus',
  '"Lost time is never found again." — Benjamin Franklin',
  '"Time flies over us, but leaves its shadow behind." — Nathaniel Hawthorne',
  '"Better three hours too soon than a minute too late." — William Shakespeare',
  '"The key is in not spending time, but in investing it." — Stephen R. Covey',
  '"Time is what we want most, but what we use worst." — William Penn',
  '"Don\'t watch the clock; do what it does. Keep going." — Sam Levenson',
  '"Yesterday\'s the past, tomorrow\'s the future, but today is a gift — that\'s why they call it the present." — Bill Keane',
  '"Time is the wisest counselor of all." — Pericles',
  '"Time waits for no one. Treasure every moment you have." — Unknown',
  '"You may delay, but time will not." — Benjamin Franklin',
];

// ============================================================
//  WORLD CLOCK DATA
// ============================================================
const WORLD_CITIES = [
  { city:'New York',    country:'USA',         flag:'🇺🇸', tz:'America/New_York' },
  { city:'London',      country:'UK',          flag:'🇬🇧', tz:'Europe/London' },
  { city:'Paris',       country:'France',      flag:'🇫🇷', tz:'Europe/Paris' },
  { city:'Dubai',       country:'UAE',         flag:'🇦🇪', tz:'Asia/Dubai' },
  { city:'Dhaka',       country:'Bangladesh',  flag:'🇧🇩', tz:'Asia/Dhaka' },
  { city:'Tokyo',       country:'Japan',       flag:'🇯🇵', tz:'Asia/Tokyo' },
  { city:'Sydney',      country:'Australia',   flag:'🇦🇺', tz:'Australia/Sydney' },
  { city:'Los Angeles', country:'USA',         flag:'🇺🇸', tz:'America/Los_Angeles' },
  { city:'Singapore',   country:'Singapore',   flag:'🇸🇬', tz:'Asia/Singapore' },
  { city:'Toronto',     country:'Canada',      flag:'🇨🇦', tz:'America/Toronto' },
  { city:'Berlin',      country:'Germany',     flag:'🇩🇪', tz:'Europe/Berlin' },
  { city:'Moscow',      country:'Russia',      flag:'🇷🇺', tz:'Europe/Moscow' },
];

// ============================================================
//  SECTION NAVIGATION
// ============================================================
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('section-' + name).classList.add('active');
  document.getElementById('btn' + name.charAt(0).toUpperCase() + name.slice(1)).classList.add('active');

  if (name === 'world')   renderWorldClock();
  if (name === 'weather' && !weatherLoaded) { loadWeather(); weatherLoaded = true; }
}

// ============================================================
//  DARK / LIGHT MODE
// ============================================================
function toggleDarkMode() {
  isDark = !isDark;
  document.body.classList.toggle('dark-mode', isDark);
  document.body.classList.toggle('light-mode', !isDark);
  document.getElementById('themeToggle').textContent = isDark ? '🌙' : '☀️';
}

// ============================================================
//  SETTINGS PANEL
// ============================================================
function toggleSettings() {
  document.getElementById('settingsPanel').classList.toggle('hidden');
}
document.addEventListener('click', e => {
  const panel = document.getElementById('settingsPanel');
  const btn   = document.getElementById('settingsToggle');
  if (!panel.contains(e.target) && e.target !== btn && !panel.classList.contains('hidden')) {
    panel.classList.add('hidden');
  }
});

// ============================================================
//  THEME
// ============================================================
function setTheme(theme) {
  document.body.className = document.body.className
    .replace(/theme-\S+/, '')
    .replace(/dark-mode|light-mode/, '')
    .trim();
  document.body.classList.add(isDark ? 'dark-mode' : 'light-mode');
  document.body.classList.add('theme-' + theme);
  currentTheme = theme;
  document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
  document.querySelector('.swatch-' + theme).classList.add('active');
}

// ============================================================
//  FONT
// ============================================================
function setFont(font) {
  currentFont = font;
  document.querySelector('.time-digits').style.fontFamily = `'${font}', monospace`;
}

// ============================================================
//  CLOCK SIZE
// ============================================================
function setClockSize(val) {
  clockSizePct = parseInt(val);
  document.getElementById('sizeLabel').textContent = val;
  const base = 6; // rem
  const size = (base * clockSizePct / 100).toFixed(2) + 'rem';
  document.querySelector('.time-digits').style.fontSize = `clamp(2rem, 10vw, ${size})`;
}

// ============================================================
//  TIME FORMAT
// ============================================================
function toggleFormat() {
  is12Hour = document.getElementById('formatToggle').checked;
}

// ============================================================
//  DATE FORMAT
// ============================================================
function setDateFormat(fmt) {
  dateFormat = fmt;
}
function formatDate(d, fmt) {
  const dd   = String(d.getDate()).padStart(2,'0');
  const mm   = String(d.getMonth()+1).padStart(2,'0');
  const yyyy = d.getFullYear();
  return fmt.replace('DD',dd).replace('MM',mm).replace('YYYY',yyyy);
}

// ============================================================
//  MAIN CLOCK TICK
// ============================================================
function updateClock() {
  const now  = new Date();
  let h      = now.getHours();
  const m    = now.getMinutes();
  const s    = now.getSeconds();
  const ampm = h >= 12 ? 'PM' : 'AM';
  if (is12Hour) { h = h % 12 || 12; }

  const hStr = String(h).padStart(2,'0');
  const mStr = String(m).padStart(2,'0');
  const sStr = String(s).padStart(2,'0');

  setDigit('hoursEl',   hStr);
  setDigit('minutesEl', mStr);
  setDigit('secondsEl', sStr);
  document.getElementById('ampmEl').textContent = is12Hour ? ampm : '';

  // Date
  const days   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  document.getElementById('dayNameEl').textContent    = days[now.getDay()];
  document.getElementById('dateEl').textContent       = formatDate(now, dateFormat);
  document.getElementById('monthYearEl').textContent  = months[now.getMonth()] + ' ' + now.getFullYear();

  // SVG Second Ring
  const progress = s / 59;
  const circumference = 2 * Math.PI * 90; // 565.48...
  const offset = circumference * (1 - progress);
  document.getElementById('secondRing').style.strokeDashoffset = offset;

  // Digit pulse animation on second change
  if (s !== prevSeconds) {
    triggerPulse('secondsEl');
    if (s === 0) triggerPulse('minutesEl');
    if (s === 0 && m === 0) triggerPulse('hoursEl');
    prevSeconds = s;
    checkAlarms(now);
    checkSchedule(now);
  }
}

function setDigit(id, val) {
  const el = document.getElementById(id);
  if (el.textContent !== val) {
    el.style.animation = 'none';
    el.offsetHeight;
    el.style.animation = '';
    el.textContent = val;
  }
}

function triggerPulse(id) {
  const el = document.getElementById(id);
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'digitPulse 0.2s ease';
}

// ============================================================
//  WORLD CLOCK
// ============================================================
function renderWorldClock() {
  const grid = document.getElementById('worldGrid');
  grid.innerHTML = '';
  const now = new Date();
  WORLD_CITIES.forEach(city => {
    const card = document.createElement('div');
    card.className = 'world-card';
    const localTime = new Intl.DateTimeFormat('en-US', {
      timeZone: city.tz, hour:'2-digit', minute:'2-digit', second:'2-digit',
      hour12: is12Hour
    }).format(now);
    const localDate = new Intl.DateTimeFormat('en-US', {
      timeZone: city.tz, weekday:'short', month:'short', day:'numeric'
    }).format(now);
    const offsetStr = getUTCOffset(city.tz, now);
    card.innerHTML = `
      <div class="world-flag">${city.flag}</div>
      <div class="world-city">${city.city}, ${city.country}</div>
      <div class="world-time" data-tz="${city.tz}">${localTime}</div>
      <div class="world-date">${localDate}</div>
      <div class="world-offset">UTC${offsetStr}</div>
    `;
    grid.appendChild(card);
  });
}

function updateWorldClock() {
  const section = document.getElementById('section-world');
  if (!section.classList.contains('active')) return;
  const now = new Date();
  document.querySelectorAll('.world-time').forEach(el => {
    const tz = el.dataset.tz;
    el.textContent = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour:'2-digit', minute:'2-digit', second:'2-digit', hour12: is12Hour
    }).format(now);
  });
}

function getUTCOffset(tz, date) {
  const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate  = new Date(date.toLocaleString('en-US', { timeZone: tz }));
  const diff    = (tzDate - utcDate) / 60000;
  const sign    = diff >= 0 ? '+' : '-';
  const abs     = Math.abs(diff);
  const h       = String(Math.floor(abs / 60)).padStart(2,'0');
  const m       = String(abs % 60).padStart(2,'0');
  return `${sign}${h}:${m}`;
}

// ============================================================
//  ALARM
// ============================================================
function saveAlarms() { localStorage.setItem('chrono_alarms', JSON.stringify(alarms)); }

function addAlarm() {
  const timeVal  = document.getElementById('alarmTime').value;
  const labelVal = document.getElementById('alarmLabel').value.trim() || 'Alarm';
  if (!timeVal) { alert('Please select a time for the alarm.'); return; }
  const alarm = { id: Date.now(), time: timeVal, label: labelVal, enabled: true };
  alarms.push(alarm);
  saveAlarms();
  renderAlarms();
  document.getElementById('alarmTime').value  = '';
  document.getElementById('alarmLabel').value = '';
}

function renderAlarms() {
  const list = document.getElementById('alarmList');
  list.innerHTML = '';
  if (!alarms.length) {
    list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:2rem">No alarms set. Add one above!</p>';
    return;
  }
  alarms.sort((a,b) => a.time.localeCompare(b.time));
  alarms.forEach(alarm => {
    const item = document.createElement('div');
    item.className = 'alarm-item' + (alarm.enabled ? '' : ' disabled-alarm');
    item.dataset.id = alarm.id;
    item.innerHTML = `
      <div class="alarm-time-badge">${formatAlarmTime(alarm.time)}</div>
      <div class="alarm-label-text">🔔 ${alarm.label}</div>
      <label class="switch alarm-toggle" title="Toggle alarm">
        <input type="checkbox" ${alarm.enabled ? 'checked' : ''} onchange="toggleAlarm(${alarm.id})">
        <span class="slider"></span>
      </label>
      <button class="alarm-delete" onclick="deleteAlarm(${alarm.id})" title="Delete">🗑</button>
    `;
    list.appendChild(item);
  });
}

function formatAlarmTime(t) {
  if (!is12Hour) return t;
  const [h,m] = t.split(':').map(Number);
  const ampm  = h >= 12 ? 'PM' : 'AM';
  const h12   = h % 12 || 12;
  return `${String(h12).padStart(2,'0')}:${String(m).padStart(2,'0')} ${ampm}`;
}

function toggleAlarm(id) {
  const alarm = alarms.find(a => a.id === id);
  if (alarm) { alarm.enabled = !alarm.enabled; saveAlarms(); renderAlarms(); }
}

function deleteAlarm(id) {
  alarms = alarms.filter(a => a.id !== id);
  saveAlarms();
  renderAlarms();
}

function checkAlarms(now) {
  const hh = String(now.getHours()).padStart(2,'0');
  const mm = String(now.getMinutes()).padStart(2,'0');
  const currentTime = `${hh}:${mm}`;
  alarms.forEach(alarm => {
    if (alarm.enabled && alarm.time === currentTime && now.getSeconds() === 0 && activeAlarmId !== alarm.id) {
      triggerAlarm(alarm);
    }
  });
}

function triggerAlarm(alarm) {
  activeAlarmId = alarm.id;
  document.getElementById('alarmModalTitle').textContent = '⏰ ' + alarm.label;
  document.getElementById('alarmModalLabel').textContent = 'Time: ' + formatAlarmTime(alarm.time);
  document.getElementById('alarmModal').classList.remove('hidden');
  playAlarmSound();
  // highlight in list
  document.querySelectorAll('.alarm-item').forEach(el => {
    if (parseInt(el.dataset.id) === alarm.id) el.classList.add('active-alarm');
  });
}

function dismissAlarm() {
  document.getElementById('alarmModal').classList.add('hidden');
  stopAlarmSound();
  document.querySelectorAll('.alarm-item').forEach(el => el.classList.remove('active-alarm'));
  if (snoozeTimer) { clearTimeout(snoozeTimer); snoozeTimer = null; }
  activeAlarmId = null;
}

function snoozeAlarm() {
  document.getElementById('alarmModal').classList.add('hidden');
  stopAlarmSound();
  document.querySelectorAll('.alarm-item').forEach(el => el.classList.remove('active-alarm'));
  snoozeTimer = setTimeout(() => {
    const alarm = alarms.find(a => a.id === activeAlarmId);
    if (alarm) {
      alarm.label = '😴 Snoozed: ' + alarm.label.replace('😴 Snoozed: ','');
      triggerAlarm(alarm);
    }
  }, 5 * 60 * 1000);
}

// ---- Alarm Sound (Web Audio API) ----
let alarmGainNode = null;
let alarmOscillators = [];

function playAlarmSound() {
  try {
    alarmAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    alarmGainNode = alarmAudioCtx.createGain();
    alarmGainNode.gain.setValueAtTime(0.4, alarmAudioCtx.currentTime);
    alarmGainNode.connect(alarmAudioCtx.destination);
    let startTime = alarmAudioCtx.currentTime;
    const pattern = [880, 0, 880, 0, 660, 0];
    function scheduleBeeps() {
      pattern.forEach((freq, i) => {
        if (freq === 0) { startTime += 0.1; return; }
        const osc = alarmAudioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.connect(alarmGainNode);
        osc.start(startTime);
        osc.stop(startTime + 0.15);
        alarmOscillators.push(osc);
        startTime += 0.25;
      });
      startTime += 0.5;
    }
    for (let i=0; i<6; i++) scheduleBeeps();
    // Loop by restarting after pattern
    alarmAudioCtx._loopTimer = setInterval(() => {
      alarmOscillators = [];
      startTime = alarmAudioCtx.currentTime;
      for(let i=0;i<6;i++) scheduleBeeps();
    }, 4000);
  } catch(e) { console.warn('Audio not supported:', e); }
}

function stopAlarmSound() {
  try {
    if (alarmAudioCtx) {
      clearInterval(alarmAudioCtx._loopTimer);
      alarmGainNode && alarmGainNode.disconnect();
      alarmAudioCtx.close();
      alarmAudioCtx = null; alarmOscillators = [];
    }
  } catch(e) {}
}

// ============================================================
//  COUNTDOWN TIMER
// ============================================================
function getTimerInput() {
  const h = parseInt(document.getElementById('timerHours').value)   || 0;
  const m = parseInt(document.getElementById('timerMinutes').value)  || 0;
  const s = parseInt(document.getElementById('timerSeconds').value)  || 0;
  return h * 3600 + m * 60 + s;
}

function startTimer() {
  if (timerRunning) return;
  if (!timerRemaining) {
    timerRemaining = getTimerInput();
    timerTotal     = timerRemaining;
  }
  if (timerRemaining <= 0) { alert('Set a duration first.'); return; }
  timerRunning = true;
  document.getElementById('timerStartBtn').disabled  = true;
  document.getElementById('timerPauseBtn').disabled  = false;
  timerInterval = setInterval(tickTimer, 1000);
}

function tickTimer() {
  if (timerRemaining <= 0) {
    clearInterval(timerInterval);
    timerRunning = false;
    timerRemaining = 0;
    updateTimerDisplay();
    document.getElementById('timerStartBtn').disabled  = false;
    document.getElementById('timerPauseBtn').disabled  = true;
    triggerTimerDone();
    return;
  }
  timerRemaining--;
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const h = Math.floor(timerRemaining / 3600);
  const m = Math.floor((timerRemaining % 3600) / 60);
  const s = timerRemaining % 60;
  const str = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  document.getElementById('timerDisplay').textContent = str;
  const disp = document.getElementById('timerDisplay');
  if (timerRemaining <= 10 && timerRemaining > 0) disp.classList.add('danger');
  else disp.classList.remove('danger');
  // Progress
  const pct = timerTotal > 0 ? ((timerTotal - timerRemaining) / timerTotal * 100) : 0;
  document.getElementById('timerProgress').style.width = pct + '%';
}

function pauseTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  document.getElementById('timerStartBtn').disabled  = false;
  document.getElementById('timerPauseBtn').disabled  = true;
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning    = false;
  timerRemaining  = 0;
  timerTotal      = 0;
  document.getElementById('timerDisplay').textContent = '00:00:00';
  document.getElementById('timerDisplay').classList.remove('danger');
  document.getElementById('timerProgress').style.width = '0%';
  document.getElementById('timerStartBtn').disabled  = false;
  document.getElementById('timerPauseBtn').disabled  = true;
}

function triggerTimerDone() {
  playAlarmSound();
  setTimeout(stopAlarmSound, 5000);
  document.getElementById('timerDisplay').textContent = '⏲ Done!';
  document.getElementById('timerProgress').style.width = '100%';
}

// ============================================================
//  STOPWATCH
// ============================================================
function swStart() {
  if (swRunning) return;
  swRunning = true;
  const startRef = Date.now() - swElapsed;
  if (!swLapStart) swLapStart = Date.now();
  swInterval = setInterval(() => {
    swElapsed = Date.now() - startRef;
    updateSwDisplay();
  }, 13);
  document.getElementById('swStartBtn').disabled = true;
  document.getElementById('swPauseBtn').disabled = false;
  document.getElementById('swLapBtn').disabled   = false;
}

function swPause() {
  clearInterval(swInterval);
  swRunning = false;
  document.getElementById('swStartBtn').disabled = false;
  document.getElementById('swPauseBtn').disabled = true;
  document.getElementById('swLapBtn').disabled   = true;
}

function swReset() {
  clearInterval(swInterval);
  swRunning = false; swElapsed = 0; swLaps = []; swLapStart = 0;
  document.getElementById('swDisplay').textContent = '00:00:00.000';
  document.getElementById('lapsContainer').innerHTML = '';
  document.getElementById('swStartBtn').disabled = false;
  document.getElementById('swPauseBtn').disabled = true;
  document.getElementById('swLapBtn').disabled   = true;
}

function swLap() {
  const lapTime  = swElapsed;
  const splitTime = swElapsed - swLapStart;
  swLapStart = swElapsed;
  swLaps.push({ total: lapTime, split: splitTime });
  renderLaps();
}

function updateSwDisplay() {
  document.getElementById('swDisplay').textContent = formatMs(swElapsed);
}

function formatMs(ms) {
  const total  = Math.floor(ms);
  const millis = String(total % 1000).padStart(3,'0');
  const secs   = Math.floor(total / 1000) % 60;
  const mins   = Math.floor(total / 60000) % 60;
  const hrs    = Math.floor(total / 3600000);
  return `${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}.${millis}`;
}

function renderLaps() {
  const container = document.getElementById('lapsContainer');
  container.innerHTML = '';
  const reversed = [...swLaps].reverse();
  reversed.forEach((lap, ri) => {
    const i = swLaps.length - 1 - ri;
    const div = document.createElement('div');
    div.className = 'lap-item';
    div.innerHTML = `
      <span class="lap-num">Lap ${i+1}</span>
      <span class="lap-time">${formatMs(lap.total)}</span>
      <span class="lap-split">+${formatMs(lap.split)}</span>
    `;
    container.appendChild(div);
  });
}

// ============================================================
//  SCHEDULE / REMINDERS
// ============================================================
function saveSchedules() { localStorage.setItem('chrono_schedules', JSON.stringify(schedules)); }

function addSchedule() {
  const t = document.getElementById('scheduleTime').value;
  const e = document.getElementById('scheduleEvent').value.trim();
  if (!t || !e) { alert('Please set a time and event name.'); return; }
  schedules.push({ id: Date.now(), time: t, event: e, done: false });
  saveSchedules();
  renderSchedules();
  document.getElementById('scheduleTime').value  = '';
  document.getElementById('scheduleEvent').value = '';
}

function renderSchedules() {
  const list = document.getElementById('scheduleList');
  list.innerHTML = '';
  if (!schedules.length) {
    list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:2rem">No reminders yet. Add your daily schedule!</p>';
    return;
  }
  const sorted = [...schedules].sort((a,b) => a.time.localeCompare(b.time));
  sorted.forEach(item => {
    const div = document.createElement('div');
    div.className = 'schedule-item' + (item.done ? ' done' : '');
    div.dataset.id = item.id;
    const now = new Date();
    const [sh, sm] = item.time.split(':').map(Number);
    const isPast = (now.getHours() * 60 + now.getMinutes()) > (sh * 60 + sm);
    div.innerHTML = `
      <div class="schedule-time-badge">${formatAlarmTime(item.time)}</div>
      <div class="schedule-event-text">${item.event}${(!item.done && !isPast) ? '<span class="schedule-reminder-badge" style="margin-left:0.5rem">Upcoming</span>' : ''}</div>
      <button class="schedule-done-btn" title="Mark done" onclick="markScheduleDone(${item.id})">${item.done ? '✅' : '⬜'}</button>
      <button class="schedule-delete" onclick="deleteSchedule(${item.id})" title="Delete">🗑</button>
    `;
    list.appendChild(div);
  });
}

function markScheduleDone(id) {
  const item = schedules.find(s => s.id === id);
  if (item) { item.done = !item.done; saveSchedules(); renderSchedules(); }
}

function deleteSchedule(id) {
  schedules = schedules.filter(s => s.id !== id);
  saveSchedules();
  renderSchedules();
}

function checkSchedule(now) {
  const hh = String(now.getHours()).padStart(2,'0');
  const mm = String(now.getMinutes()).padStart(2,'0');
  const currentTime = `${hh}:${mm}`;
  schedules.forEach(item => {
    if (!item.done && item.time === currentTime && now.getSeconds() === 0) {
      const key = `${item.id}_${now.toDateString()}`;
      if (!scheduleNotified.includes(key)) {
        scheduleNotified.push(key);
        localStorage.setItem('chrono_sched_notified', JSON.stringify(scheduleNotified));
        showScheduleNotif(item);
      }
    }
  });
}

function showScheduleNotif(item) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('📅 ChronoMaster Reminder', { body: item.event, icon: '' });
  } else if ('Notification' in window) {
    Notification.requestPermission();
  }
  // In-app toast
  showToast(`📅 Reminder: ${item.event}`);
}

function showToast(msg) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.style.cssText = `
      position:fixed;bottom:80px;left:50%;transform:translateX(-50%) translateY(20px);
      background:var(--accent);color:#fff;padding:0.75rem 1.5rem;
      border-radius:999px;font-size:0.9rem;font-weight:600;z-index:9999;
      opacity:0;transition:all 0.3s;pointer-events:none;white-space:nowrap;max-width:90vw;text-align:center;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  toast.style.transform = 'translateX(-50%) translateY(0)';
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(20px)';
  }, 4000);
}

// ============================================================
//  WEATHER
// ============================================================
const WEATHER_ICONS = {
  0:'☀️', 1:'🌤', 2:'⛅', 3:'☁️', 45:'🌫', 48:'🌫',
  51:'🌦', 61:'🌧', 71:'🌨', 80:'🌦', 95:'⛈', 96:'⛈'
};
const WEATHER_DESC = {
  0:'Clear sky', 1:'Mainly clear', 2:'Partly cloudy', 3:'Overcast',
  45:'Foggy', 48:'Icy fog', 51:'Light drizzle', 61:'Rain',
  71:'Snow', 80:'Rain showers', 95:'Thunderstorm', 96:'Thunderstorm with hail'
};

function loadWeather() {
  document.getElementById('weatherLoading').classList.remove('hidden');
  document.getElementById('weatherContent').classList.add('hidden');
  document.getElementById('weatherError').classList.add('hidden');

  if (!navigator.geolocation) {
    showWeatherError();
    return;
  }
  navigator.geolocation.getCurrentPosition(async pos => {
    try {
      const { latitude: lat, longitude: lon } = pos.coords;
      // Reverse geocode
      const geoRes  = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
      const geoJson = await geoRes.json();
      const city    = geoJson.address.city || geoJson.address.town || geoJson.address.village || geoJson.address.county || 'Your Location';
      const country = geoJson.address.country || '';
      // Weather
      const wRes  = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m,apparent_temperature,windspeed_10m&forecast_days=1`);
      const wJson = await wRes.json();
      const cw    = wJson.current_weather;
      const hIdx  = wJson.hourly.time.findIndex(t => t === wJson.current_weather.time.slice(0,13)+':00');
      const humidity = wJson.hourly.relativehumidity_2m[Math.max(hIdx,0)] || '--';
      const feelsLike= wJson.hourly.apparent_temperature[Math.max(hIdx,0)];
      const wind  = cw.windspeed;
      weatherData = { tempC: cw.temperature, humidity, feelsLikeC: feelsLike, wind, wmo: cw.weathercode, city, country };
      renderWeather();
    } catch(e) {
      console.error(e);
      showWeatherError();
    }
  }, () => showWeatherError());
}

function renderWeather() {
  if (!weatherData) return;
  const { tempC, humidity, feelsLikeC, wind, wmo, city, country } = weatherData;
  const isCelsius = !document.getElementById('tempToggle').checked;
  const temp   = isCelsius ? tempC : (tempC * 9/5 + 32).toFixed(1);
  const feels  = isCelsius ? feelsLikeC : (feelsLikeC * 9/5 + 32).toFixed(1);
  const unit   = isCelsius ? '°C' : '°F';
  const wmoKey = Object.keys(WEATHER_ICONS).map(Number).sort((a,b)=>b-a).find(k => wmo >= k) || 0;
  document.getElementById('weatherIcon').textContent    = WEATHER_ICONS[wmoKey]    || '🌤';
  document.getElementById('weatherDesc').textContent    = WEATHER_DESC[wmoKey]     || 'Clear';
  document.getElementById('weatherTemp').textContent    = `${temp}${unit}`;
  document.getElementById('weatherCity').textContent    = `${city}, ${country}`;
  document.getElementById('weatherHumidity').textContent= `${humidity}%`;
  document.getElementById('weatherWind').textContent    = `${wind} km/h`;
  document.getElementById('weatherFeels').textContent   = `${feels}${unit}`;
  document.getElementById('weatherLoading').classList.add('hidden');
  document.getElementById('weatherContent').classList.remove('hidden');
}

function showWeatherError() {
  document.getElementById('weatherLoading').classList.add('hidden');
  document.getElementById('weatherError').classList.remove('hidden');
}

function toggleTemp() { if (weatherData) renderWeather(); }

// ============================================================
//  FOOTER QUOTE
// ============================================================
function setFooterQuote() {
  const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  document.getElementById('footerQuote').textContent = q;
}

// ============================================================
//  INIT
// ============================================================
function init() {
  setFooterQuote();
  renderAlarms();
  renderSchedules();
  updateClock();
  setInterval(updateClock, 500);
  setInterval(updateWorldClock, 1000);
  // Request notification permission
  if ('Notification' in window && Notification.permission === 'default') {
    setTimeout(() => Notification.requestPermission(), 3000);
  }
}

document.addEventListener('DOMContentLoaded', init);
