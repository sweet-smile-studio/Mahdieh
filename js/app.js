/* app.js — Mahdieh Planner Core */
'use strict';

// ─── Storage Helpers ────────────────────────────────
const DB = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem('mp_' + key); return v !== null ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, val) {
    try { localStorage.setItem('mp_' + key, JSON.stringify(val)); } catch {}
  },
  remove(key) { localStorage.removeItem('mp_' + key); }
};

// ─── State ──────────────────────────────────────────
let state = {
  currentPage: 'day',
  today: new Date(),
  viewDate: new Date(),
  viewWeekStart: null,
  viewMonthJalali: null,
};

// ─── Fixed Schedule ──────────────────────────────────
const FIXED_SCHEDULE = {
  // key: "HH:MM", value: {text, type}
  "01:00": { text: "نماز صبح", type: "prayer-entry" },
  "06:00": { text: "بیدار شدن", type: "fixed" },
  "06:05": { text: "کشش صبح در تخت (۵ دقیقه)", type: "fixed" },
  "06:12": { text: "گوش دادن به وویس ۷ دقیقه‌ای", type: "fixed" },
  "06:30": { text: "یک لیوان آب گرم", type: "fixed" },
  "06:35": { text: "کار", type: "fixed" },
  "08:30": { text: "تمرینات کمر (۷ دقیقه)", type: "fixed" },
  "08:37": { text: "کار", type: "fixed" },
  "12:15": { text: "وعده اول", type: "fixed" },
  "12:45": { text: "کار", type: "fixed" },
  "14:30": { text: "تمرینات قد (۱۱ دقیقه)", type: "fixed" },
  "14:41": { text: "کار", type: "fixed" },
  "16:30": { text: "ورزش کل بدن (۱۰ دقیقه)", type: "fixed" },
  "16:40": { text: "شکم صاف (۳ دقیقه)", type: "fixed" },
  "16:43": { text: "حرکات انعطاف (۱۸ دقیقه)", type: "fixed" },
  "17:01": { text: "کارهای شخصی", type: "fixed" },
  "19:00": { text: "وعده دوم", type: "fixed" },
  "19:30": { text: "کارهای شخصی", type: "fixed" },
  "22:00": { text: "تمرین سبک (۱۶ دقیقه قبل از خواب)", type: "fixed" },
};

const DEFAULT_HABITS = [
  "نماز صبح", "نماز ظهر و عصر", "نماز مغرب و عشاء",
  "تمرینات کمر", "تمرینات قد", "ورزش کل بدن",
  "آب کافی (۸ لیوان)", "مطالعه", "ویتامین‌ها"
];

const MOOD_OPTIONS = [
  { emoji: "😊", label: "خوشحال" },
  { emoji: "😌", label: "آرام" },
  { emoji: "💪", label: "پرانرژی" },
  { emoji: "😔", label: "غمگین" },
  { emoji: "😤", label: "خسته" },
  { emoji: "😴", label: "خواب‌آلود" },
  { emoji: "🤔", label: "متمرکز" },
  { emoji: "😰", label: "استرس" },
];

// ─── Init ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initPersianDate();
  initNav();
  initDayView();
  initWeekView();
  initMonthView();
  initBrainstorm();
  initIdeas();
  initTools();
  initDashboard();
  initSettings();
  initPomodoro();
  initVoiceNotes();
  startClock();
  schedulePrayerAlarms();
  registerSW();
});

// ─── Persian Date Init ───────────────────────────────
function initPersianDate() {
  const PD = window.PersianDate;
  const now = new Date();
  const j = PD.toJalali(now);
  const months = PD.getPlannerMonths();

  // Set viewMonthJalali to current month
  state.viewMonthJalali = { jy: j.y, jm: j.m };

  // Check if current month is within planner range
  const first = months[0];
  const last = months[11];
  const inRange = (j.y > first.jy || (j.y === first.jy && j.m >= first.jm)) &&
    (j.y < last.jy || (j.y === last.jy && j.m <= last.jm));
  if (!inRange) {
    state.viewMonthJalali = { jy: first.jy, jm: first.jm };
  }

  updateDateHeader();
}

function updateDateHeader() {
  const PD = window.PersianDate;
  const j = PD.toJalali(state.today);
  const gregorianStr = state.today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  document.querySelector('.header-date-persian').textContent =
    `${PD.toPersianNumerals(j.d)} ${PD.PERSIAN_MONTHS[j.m - 1]} ${PD.toPersianNumerals(j.y)}`;
  document.querySelector('.header-date-gregorian').textContent = gregorianStr;
}

// ─── Navigation ──────────────────────────────────────
function initNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      navigateTo(page);
    });
  });
}

function navigateTo(page) {
  state.currentPage = page;
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === page));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));

  if (page === 'week') renderWeekView();
  if (page === 'month') renderMonthView();
  if (page === 'dashboard') renderDashboard();
}

// ─── Day View ────────────────────────────────────────
function initDayView() {
  renderScheduleSheet();
  renderPrayerTimes();
  renderHabits();
  renderWaterTracker();
  renderMoodTracker();
  renderDailyNote();
  initDayNav();
}

function getDateKey(date) {
  return date.toISOString().split('T')[0];
}

function initDayNav() {
  document.getElementById('btn-prev-day')?.addEventListener('click', () => {
    state.viewDate = new Date(state.viewDate.getTime() - 86400000);
    refreshDayView();
  });
  document.getElementById('btn-next-day')?.addEventListener('click', () => {
    state.viewDate = new Date(state.viewDate.getTime() + 86400000);
    refreshDayView();
  });
  document.getElementById('btn-today')?.addEventListener('click', () => {
    state.viewDate = new Date();
    refreshDayView();
  });
}

function refreshDayView() {
  updateDayViewHeader();
  renderScheduleSheet();
  renderPrayerTimes();
  renderHabits();
  renderWaterTracker();
  renderMoodTracker();
  renderDailyNote();
  positionTimeLine();
}

function updateDayViewHeader() {
  const PD = window.PersianDate;
  const j = PD.toJalali(state.viewDate);
  const dow = PD.PERSIAN_DAYS[PD.getDayOfWeek(state.viewDate)];
  const el = document.getElementById('day-view-title');
  if (el) el.textContent = `${dow} — ${PD.toPersianNumerals(j.d)} ${PD.PERSIAN_MONTHS[j.m - 1]}`;
}

function getVitaminText(date) {
  const PD = window.PersianDate;
  const j = PD.toJalali(date);
  const isOdd = j.d % 2 === 1;
  const isFriday = PD.getDayOfWeek(date) === 6;
  let lines = [];
  if (isOdd) {
    lines.push("بعد وعده اول: D3 + E400 + کلاژن + فمی‌لاکت");
    lines.push("بعد وعده دوم: امگا۳");
    lines.push("ساعت ۲۱:۰۰: منیزیم");
    lines.push("حمام + یک ساعت قبل: افشاره مو");
  } else {
    lines.push("بعد وعده اول: منتال انرژی");
    lines.push("بعد وعده دوم: قرص");
  }
  if (isFriday) lines.push("جمعه: خانواده + برنامه‌ریزی هفته بعد");
  return lines;
}

function renderScheduleSheet() {
  const container = document.getElementById('schedule-rows');
  if (!container) return;

  const prayers = PrayerTimes.computeTimes(state.viewDate);
  const dateKey = getDateKey(state.viewDate);
  const customCells = DB.get('schedule_' + dateKey, {});
  const vitaminLines = getVitaminText(state.viewDate);

  // Build prayer schedule entries
  const scheduleData = Object.assign({}, FIXED_SCHEDULE);
  // Add prayer times
  const prayerEntries = {
    [prayers.fajr]:    { text: `اذان صبح — ${prayers.fajr}`, type: 'prayer' },
    [prayers.dhuhr]:   { text: `اذان ظهر — ${prayers.dhuhr}`, type: 'prayer' },
    [prayers.maghrib]: { text: `اذان مغرب — ${prayers.maghrib}`, type: 'prayer' },
  };
  // Add vitamin reminders
  ["12:45", "19:30", "21:00"].forEach((t, i) => {
    if (vitaminLines[i]) {
      scheduleData[t + '_vit'] = { text: vitaminLines[i], type: 'vitamin', appendTo: t };
    }
  });

  let html = '';
  for (let h = 1; h <= 24; h++) {
    const hourStr = String(h === 24 ? 0 : h).padStart(2, '0');
    const timeKey = `${hourStr}:00`;
    const timeKey30 = `${hourStr}:30`;
    const label = h === 24 ? '24:00' : `${hourStr}:00`;
    const label30 = `${hourStr}:30`;

    // Get fixed entry for this hour
    const fixedHour = FIXED_SCHEDULE[timeKey];
    const fixedHalf = FIXED_SCHEDULE[timeKey30];
    const prayerHour = findPrayerForSlot(prayers, timeKey);
    const prayerHalf = findPrayerForSlot(prayers, timeKey30);
    const customHour = customCells[timeKey] || '';
    const customHalf = customCells[timeKey30] || '';

    html += renderRow(timeKey, label, fixedHour, prayerHour, customHour, vitaminLines, h);
    if (h < 24) {
      html += renderRow(timeKey30, label30, fixedHalf, prayerHalf, customHalf, [], h, true);
    }
  }
  container.innerHTML = html;

  // Add save listeners
  container.querySelectorAll('[data-time-key]').forEach(cell => {
    cell.addEventListener('blur', () => {
      const key = cell.dataset.timeKey;
      const dateKey = getDateKey(state.viewDate);
      const stored = DB.get('schedule_' + dateKey, {});
      stored[key] = cell.textContent;
      DB.set('schedule_' + dateKey, stored);
    });
  });

  updateDayViewHeader();
  setTimeout(positionTimeLine, 100);
}

function findPrayerForSlot(prayers, timeKey) {
  const prayerMap = {
    [prayers.fajr]:    { text: "اذان صبح", type: 'prayer' },
    [prayers.dhuhr]:   { text: "اذان ظهر", type: 'prayer' },
    [prayers.maghrib]: { text: "اذان مغرب", type: 'prayer' },
  };
  // Match hour
  const [h, m] = timeKey.split(':').map(Number);
  for (const [pt, data] of Object.entries(prayerMap)) {
    if (pt === '--:--') continue;
    const [ph, pm] = pt.split(':').map(Number);
    if (ph === h && Math.abs(pm - m) <= 30) return data;
  }
  return null;
}

function renderRow(timeKey, label, fixed, prayer, custom, vitaminLines, h, isHalf = false) {
  const vitamins = getVitaminForSlot(timeKey, h);
  const entryText = fixed ? fixed.text : (custom || '');
  const entryType = fixed ? fixed.type : 'custom';
  const prayerHtml = prayer ? `<div class="schedule-entry prayer">🕌 ${prayer.text}</div>` : '';
  const vitaminHtml = vitamins ? `<div class="schedule-entry vitamin">💊 ${vitamins}</div>` : '';

  return `<div class="schedule-row${isHalf ? ' half-hour' : ''}">
    <div class="time-label${isHalf ? ' half' : ''}">${label}</div>
    <div class="schedule-cell">
      ${prayerHtml}
      ${vitaminHtml}
      ${fixed
        ? `<div class="schedule-entry ${entryType}">${entryText}</div>`
        : `<div class="schedule-entry custom" contenteditable="true" data-time-key="${timeKey}" dir="rtl">${custom}</div>`
      }
    </div>
  </div>`;
}

function getVitaminForSlot(timeKey, h) {
  const PD = window.PersianDate;
  const j = PD.toJalali(state.viewDate);
  const isOdd = j.d % 2 === 1;
  const vmap = isOdd ? {
    "12:45": "D3 + E400 + کلاژن + فمی‌لاکت",
    "19:30": "امگا۳",
    "21:00": "منیزیم"
  } : {
    "12:45": "منتال انرژی",
    "19:30": "قرص"
  };
  return vmap[timeKey] || null;
}

function positionTimeLine() {
  const line = document.getElementById('current-time-line');
  const scroll = document.querySelector('.schedule-scroll');
  if (!line || !scroll) return;

  const now = new Date();
  const totalMins = (now.getHours() - 1) * 60 + now.getMinutes(); // starts at 1am
  const totalSlotMins = 23 * 60; // 1am to midnight
  const pct = Math.min(1, Math.max(0, totalMins / totalSlotMins));

  const totalH = scroll.scrollHeight;
  const top = pct * totalH;
  line.style.top = top + 'px';

  // Scroll into view if today
  if (getDateKey(state.viewDate) === getDateKey(state.today)) {
    scroll.scrollTop = top - scroll.clientHeight / 2;
  }
}

// ─── Prayer Times ────────────────────────────────────
function renderPrayerTimes() {
  const container = document.getElementById('prayer-times-display');
  if (!container) return;
  const prayers = PrayerTimes.computeTimes(state.viewDate);
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const items = [
    { name: "صبح", key: prayers.fajr },
    { name: "ظهر", key: prayers.dhuhr },
    { name: "مغرب", key: prayers.maghrib },
  ];

  // Find next prayer
  let nextIdx = -1;
  items.forEach((p, i) => {
    if (p.key !== '--:--') {
      const [ph, pm] = p.key.split(':').map(Number);
      if (ph * 60 + pm > nowMins && nextIdx === -1) nextIdx = i;
    }
  });

  container.innerHTML = items.map((p, i) => `
    <div class="prayer-item${i === nextIdx ? ' next-prayer' : ''}">
      <div class="prayer-name">${p.name}</div>
      <div class="prayer-time-display" contenteditable="true" dir="ltr"
           data-prayer="${p.name}">${p.key}</div>
    </div>
  `).join('');
}

// ─── Habits ──────────────────────────────────────────
function renderHabits() {
  const container = document.getElementById('habit-list');
  if (!container) return;
  const dateKey = getDateKey(state.viewDate);
  const habits = DB.get('habits_list', DEFAULT_HABITS);
  const checked = DB.get('habits_checked_' + dateKey, {});

  container.innerHTML = habits.map((h, i) => `
    <div class="habit-item">
      <div class="habit-check${checked[i] ? ' checked' : ''}" onclick="toggleHabit(${i})"></div>
      <div class="habit-name" contenteditable="true" onblur="saveHabitName(${i}, this.textContent)">${h}</div>
      <div class="task-delete" onclick="deleteHabit(${i})">×</div>
    </div>
  `).join('') + `<button class="add-habit-btn" onclick="addHabit()">+ افزودن عادت</button>`;
}

window.toggleHabit = (i) => {
  const dateKey = getDateKey(state.viewDate);
  const checked = DB.get('habits_checked_' + dateKey, {});
  checked[i] = !checked[i];
  DB.set('habits_checked_' + dateKey, checked);
  renderHabits();
};

window.addHabit = () => {
  const habits = DB.get('habits_list', DEFAULT_HABITS);
  habits.push('عادت جدید');
  DB.set('habits_list', habits);
  renderHabits();
};

window.deleteHabit = (i) => {
  const habits = DB.get('habits_list', DEFAULT_HABITS);
  habits.splice(i, 1);
  DB.set('habits_list', habits);
  renderHabits();
};

window.saveHabitName = (i, name) => {
  const habits = DB.get('habits_list', DEFAULT_HABITS);
  habits[i] = name.trim();
  DB.set('habits_list', habits);
};

// ─── Water Tracker ───────────────────────────────────
function renderWaterTracker() {
  const container = document.getElementById('water-tracker');
  if (!container) return;
  const dateKey = getDateKey(state.viewDate);
  const count = DB.get('water_' + dateKey, 0);

  container.innerHTML = `<div class="water-grid">` +
    Array.from({ length: 8 }, (_, i) => `
      <div class="water-cup" onclick="toggleWater(${i})" data-tooltip="${i < count ? 'کلیک برای خالی کردن' : 'کلیک برای پر کردن'}">
        ${waterCupSVG(i < count)}
      </div>
    `).join('') + `</div>
    <div style="text-align:center;font-size:12px;color:var(--ink-muted);margin-top:4px">${count} / ۸ لیوان</div>`;
}

function waterCupSVG(filled) {
  return `<svg viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 8L8 40H28L30 8H6Z" stroke="var(--ink)" stroke-width="1.5" fill="none"/>
    <path d="M4 8H32" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round"/>
    ${filled ? `<path d="M8.5 20L9.5 40H26.5L27.5 20H8.5Z" fill="#3B82F6" opacity="0.75"/>
    <path d="M8.5 20Q13 17 18 20Q23 23 27.5 20" stroke="#60A5FA" stroke-width="0.8" fill="none"/>` : ''}
  </svg>`;
}

window.toggleWater = (i) => {
  const dateKey = getDateKey(state.viewDate);
  const count = DB.get('water_' + dateKey, 0);
  DB.set('water_' + dateKey, i < count ? i : i + 1);
  renderWaterTracker();
};

// ─── Mood Tracker ────────────────────────────────────
function renderMoodTracker() {
  const container = document.getElementById('mood-tracker');
  if (!container) return;
  const dateKey = getDateKey(state.viewDate);
  const mood = DB.get('mood_' + dateKey, null);

  container.innerHTML = `<div class="mood-grid">` +
    MOOD_OPTIONS.map((m, i) => `
      <div class="mood-btn${mood === i ? ' selected' : ''}"
           onclick="setMood(${i})" title="${m.label}">${m.emoji}</div>
    `).join('') + `</div>
    ${mood !== null ? `<div style="text-align:center;font-size:12px;color:var(--ink-muted);margin-top:6px">${MOOD_OPTIONS[mood].label}</div>` : ''}`;
}

window.setMood = (i) => {
  const dateKey = getDateKey(state.viewDate);
  DB.set('mood_' + dateKey, i);
  renderMoodTracker();
};

// ─── Daily Note ──────────────────────────────────────
function renderDailyNote() {
  const container = document.getElementById('daily-note');
  if (!container) return;
  const dateKey = getDateKey(state.viewDate);
  const note = DB.get('note_' + dateKey, '');
  container.value = note;
  container.oninput = () => DB.set('note_' + dateKey, container.value);
}

// ─── Pomodoro ────────────────────────────────────────
let pomoState = { running: false, mode: 'work', remaining: 25 * 60, interval: null, sessions: 0 };

function initPomodoro() {
  renderPomodoro();
}

function renderPomodoro() {
  const el = document.getElementById('pomodoro-display');
  if (!el) return;
  const mins = Math.floor(pomoState.remaining / 60);
  const secs = pomoState.remaining % 60;
  const pct = pomoState.mode === 'work'
    ? (1 - pomoState.remaining / (25 * 60)) * 100
    : (1 - pomoState.remaining / (5 * 60)) * 100;

  el.innerHTML = `
    <div class="pomodoro-time">${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}</div>
    <div class="pomodoro-label">${pomoState.mode === 'work' ? 'کار · ' + pomoState.sessions + ' جلسه' : 'استراحت'}</div>
    <div class="pomo-progress"><div class="pomo-progress-bar" style="width:${pct}%"></div></div>
    <div class="pomodoro-controls">
      <button class="pomo-btn" onclick="pomoToggle()" title="${pomoState.running ? 'توقف' : 'شروع'}">${pomoState.running ? '⏸' : '▶'}</button>
      <button class="pomo-btn" onclick="pomoReset()" title="ریست">↺</button>
      <button class="pomo-btn" onclick="pomoSkip()" title="رد شدن">⏭</button>
    </div>`;
}

window.pomoToggle = () => {
  if (pomoState.running) {
    clearInterval(pomoState.interval);
    pomoState.running = false;
  } else {
    pomoState.running = true;
    pomoState.interval = setInterval(() => {
      pomoState.remaining--;
      if (pomoState.remaining <= 0) {
        clearInterval(pomoState.interval);
        pomoState.running = false;
        if (pomoState.mode === 'work') {
          pomoState.sessions++;
          pomoState.mode = 'break';
          pomoState.remaining = 5 * 60;
          notify('پومودورو تمام شد!', 'زمان استراحت — ۵ دقیقه');
        } else {
          pomoState.mode = 'work';
          pomoState.remaining = 25 * 60;
          notify('استراحت تمام شد!', 'آماده برای جلسه بعدی؟');
        }
      }
      renderPomodoro();
    }, 1000);
  }
  renderPomodoro();
};

window.pomoReset = () => {
  clearInterval(pomoState.interval);
  pomoState.running = false;
  pomoState.remaining = pomoState.mode === 'work' ? 25 * 60 : 5 * 60;
  renderPomodoro();
};

window.pomoSkip = () => {
  clearInterval(pomoState.interval);
  pomoState.running = false;
  if (pomoState.mode === 'work') { pomoState.sessions++; pomoState.mode = 'break'; pomoState.remaining = 5 * 60; }
  else { pomoState.mode = 'work'; pomoState.remaining = 25 * 60; }
  renderPomodoro();
};

// ─── Week View ───────────────────────────────────────
function initWeekView() {
  // Initial render happens when navigated
}

function renderWeekView() {
  const container = document.getElementById('week-grid');
  if (!container) return;

  const PD = window.PersianDate;
  const today = state.today;
  const todayDow = PD.getDayOfWeek(today); // 0=Sat
  const weekStart = new Date(today.getTime() - todayDow * 86400000);

  container.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const day = new Date(weekStart.getTime() + i * 86400000);
    const j = PD.toJalali(day);
    const dateKey = getDateKey(day);
    const isToday = getDateKey(day) === getDateKey(today);
    const mood = DB.get('mood_' + dateKey);
    const checkedHabits = DB.get('habits_checked_' + dateKey, {});
    const habitCount = Object.values(checkedHabits).filter(Boolean).length;
    const tasks = DB.get('tasks', []).filter(t => t.date === dateKey && t.done).length;

    const card = document.createElement('div');
    card.className = 'week-day-card' + (isToday ? ' today' : '');
    card.innerHTML = `
      <div class="week-day-name">${PD.PERSIAN_DAYS_SHORT[i]}</div>
      <div class="week-day-num">${PD.toPersianNumerals(j.d)}</div>
      <div class="week-day-indicators">
        ${habitCount > 0 ? `<div class="week-dot dot-habit" title="${habitCount} عادت"></div>` : ''}
        ${mood !== null ? `<div class="week-dot dot-mood" title="حال: ${MOOD_OPTIONS[mood]?.label}"></div>` : ''}
        ${tasks > 0 ? `<div class="week-dot dot-task" title="${tasks} کار"></div>` : ''}
      </div>`;
    card.onclick = () => { state.viewDate = day; navigateTo('day'); };
    container.appendChild(card);
  }
}

// ─── Month View ──────────────────────────────────────
function initMonthView() {
  document.getElementById('btn-prev-month')?.addEventListener('click', () => {
    let { jy, jm } = state.viewMonthJalali;
    jm--; if (jm < 1) { jm = 12; jy--; }
    state.viewMonthJalali = { jy, jm };
    renderMonthView();
  });
  document.getElementById('btn-next-month')?.addEventListener('click', () => {
    let { jy, jm } = state.viewMonthJalali;
    jm++; if (jm > 12) { jm = 1; jy++; }
    state.viewMonthJalali = { jy, jm };
    renderMonthView();
  });
}

function renderMonthView() {
  const PD = window.PersianDate;
  const { jy, jm } = state.viewMonthJalali;
  const grid = document.getElementById('month-grid');
  const title = document.getElementById('month-view-title');
  if (!grid) return;

  if (title) title.textContent = `${PD.PERSIAN_MONTHS[jm - 1]} ${PD.toPersianNumerals(jy)}`;

  const daysInMonth = PD.getDaysInJalaliMonth(jy, jm);
  const firstDay = PD.fromJalali(jy, jm, 1);
  const firstDow = PD.getDayOfWeek(firstDay); // 0=Sat

  const todayJ = PD.toJalali(state.today);

  let html = '';
  // Empty cells before month start
  for (let i = 0; i < firstDow; i++) html += '<div class="month-day other-month"></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const gDate = PD.fromJalali(jy, jm, d);
    const dateKey = getDateKey(gDate);
    const isToday = jy === todayJ.y && jm === todayJ.m && d === todayJ.d;
    const hasData = DB.get('note_' + dateKey) || DB.get('mood_' + dateKey) !== null;

    html += `<div class="month-day${isToday ? ' today' : ''}" onclick="monthDayClick('${dateKey}')">
      ${PD.toPersianNumerals(d)}
      ${hasData ? '<div class="day-dot"></div>' : ''}
    </div>`;
  }

  grid.innerHTML = html;
}

window.monthDayClick = (dateKey) => {
  state.viewDate = new Date(dateKey);
  navigateTo('day');
};

// ─── Brainstorm ──────────────────────────────────────
function initBrainstorm() {
  renderBrainstormTasks();
  document.getElementById('add-task-btn')?.addEventListener('click', addTask);
  document.getElementById('task-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') addTask();
  });
}

function addTask() {
  const input = document.getElementById('task-input');
  const dateInput = document.getElementById('task-date-input');
  if (!input || !input.value.trim()) return;

  const tasks = DB.get('tasks', []);
  tasks.unshift({
    id: Date.now(),
    text: input.value.trim(),
    date: dateInput?.value || '',
    done: false,
    created: getDateKey(state.today)
  });
  DB.set('tasks', tasks);
  input.value = '';
  if (dateInput) dateInput.value = '';
  renderBrainstormTasks();
}

function renderBrainstormTasks() {
  const container = document.getElementById('task-list');
  if (!container) return;
  const tasks = DB.get('tasks', []);

  if (!tasks.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📋</div>هنوز کاری اضافه نشده</div>';
    return;
  }

  container.innerHTML = tasks.map(t => `
    <div class="task-item${t.done ? ' done' : ''}">
      <div class="habit-check${t.done ? ' checked' : ''}" onclick="toggleTask(${t.id})"></div>
      <div class="task-text">${escHtml(t.text)}</div>
      ${t.date ? `<div class="task-due">${formatDisplayDate(t.date)}</div>` : ''}
      <button class="task-delete" onclick="deleteTask(${t.id})">×</button>
    </div>`).join('');
}

window.toggleTask = (id) => {
  const tasks = DB.get('tasks', []);
  const t = tasks.find(t => t.id === id);
  if (t) t.done = !t.done;
  DB.set('tasks', tasks);
  renderBrainstormTasks();
};

window.deleteTask = (id) => {
  const tasks = DB.get('tasks', []).filter(t => t.id !== id);
  DB.set('tasks', tasks);
  renderBrainstormTasks();
};

function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const PD = window.PersianDate;
  const d = new Date(dateStr);
  const j = PD.toJalali(d);
  return `${PD.toPersianNumerals(j.d)} ${PD.PERSIAN_MONTHS[j.m - 1]}`;
}

// ─── Ideas ───────────────────────────────────────────
function initIdeas() {
  document.querySelectorAll('.idea-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.idea-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const type = tab.dataset.type;
      document.querySelectorAll('.idea-panel').forEach(p =>
        p.style.display = p.dataset.type === type ? 'block' : 'none'
      );
    });
  });

  document.getElementById('add-work-idea')?.addEventListener('click', () => addIdea('work'));
  document.getElementById('add-personal-idea')?.addEventListener('click', () => addIdea('personal'));
  renderIdeas();
}

function addIdea(type) {
  const ideas = DB.get('ideas', []);
  ideas.unshift({ id: Date.now(), type, title: 'ایده جدید', body: '', created: getDateKey(state.today) });
  DB.set('ideas', ideas);
  renderIdeas();
}

function renderIdeas() {
  ['work', 'personal'].forEach(type => {
    const container = document.getElementById(`idea-list-${type}`);
    if (!container) return;
    const ideas = DB.get('ideas', []).filter(i => i.type === type);
    if (!ideas.length) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">💡</div>هنوز ایده‌ای نیست</div>';
      return;
    }
    container.innerHTML = ideas.map(i => `
      <div class="idea-card">
        <span class="idea-badge badge-${type}">${type === 'work' ? 'کاری' : 'شخصی'}</span>
        <button class="task-delete" style="position:absolute;top:10px;left:10px" onclick="deleteIdea(${i.id})">×</button>
        <div class="idea-card-title" contenteditable="true" onblur="saveIdea(${i.id},'title',this.textContent)">${escHtml(i.title)}</div>
        <div class="idea-card-body" contenteditable="true" onblur="saveIdea(${i.id},'body',this.textContent)" dir="rtl">${escHtml(i.body)}</div>
      </div>`).join('');
  });
}

window.saveIdea = (id, field, val) => {
  const ideas = DB.get('ideas', []);
  const idea = ideas.find(i => i.id === id);
  if (idea) idea[field] = val.trim();
  DB.set('ideas', ideas);
};

window.deleteIdea = (id) => {
  DB.set('ideas', DB.get('ideas', []).filter(i => i.id !== id));
  renderIdeas();
};

// ─── Tools / Links ────────────────────────────────────
function initTools() {
  renderTools();
  document.getElementById('add-tool-btn')?.addEventListener('click', addTool);
}

function renderTools() {
  const container = document.getElementById('tool-list');
  if (!container) return;
  const tools = DB.get('tools', []);

  if (!tools.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔗</div>هنوز لینکی اضافه نشده</div>';
    return;
  }

  container.innerHTML = tools.map(t => `
    <div class="tool-item">
      <div class="tool-favicon">${t.name.charAt(0)}</div>
      <div class="tool-info">
        <div class="tool-name" contenteditable="true" onblur="saveTool(${t.id},'name',this.textContent)">${escHtml(t.name)}</div>
        <div class="tool-url" contenteditable="true" onblur="saveTool(${t.id},'url',this.textContent)">${escHtml(t.url)}</div>
        ${t.username ? `<div class="tool-url" style="font-size:11px;color:var(--olive)">👤 ${escHtml(t.username)}</div>` : ''}
      </div>
      <div class="tool-actions">
        <button class="tool-btn primary" onclick="openTool(${t.id})">باز کن</button>
        <button class="tool-btn" onclick="deleteTool(${t.id})">×</button>
      </div>
    </div>`).join('');
}

function addTool() {
  const nameInput = document.getElementById('tool-name-input');
  const urlInput = document.getElementById('tool-url-input');
  const userInput = document.getElementById('tool-user-input');
  if (!nameInput || !nameInput.value.trim()) return;

  const tools = DB.get('tools', []);
  tools.push({
    id: Date.now(),
    name: nameInput.value.trim(),
    url: urlInput?.value.trim() || '',
    username: userInput?.value.trim() || ''
  });
  DB.set('tools', tools);
  nameInput.value = ''; if (urlInput) urlInput.value = ''; if (userInput) userInput.value = '';
  renderTools();
}

window.saveTool = (id, field, val) => {
  const tools = DB.get('tools', []);
  const t = tools.find(t => t.id === id);
  if (t) t[field] = val.trim();
  DB.set('tools', tools);
};

window.openTool = (id) => {
  const tool = DB.get('tools', []).find(t => t.id === id);
  if (tool && tool.url) window.open(tool.url.startsWith('http') ? tool.url : 'https://' + tool.url, '_blank');
};

window.deleteTool = (id) => {
  DB.set('tools', DB.get('tools', []).filter(t => t.id !== id));
  renderTools();
};

// ─── Dashboard ────────────────────────────────────────
function initDashboard() {}

function renderDashboard() {
  renderWeekStats();
  renderHabitChart();
  renderMoodChart();
}

function renderWeekStats() {
  const PD = window.PersianDate;
  const today = state.today;
  const dow = PD.getDayOfWeek(today);
  const weekStart = new Date(today.getTime() - dow * 86400000);

  let totalChecks = 0, totalTasks = 0;
  for (let i = 0; i <= dow; i++) {
    const day = new Date(weekStart.getTime() + i * 86400000);
    const dateKey = getDateKey(day);
    const checked = DB.get('habits_checked_' + dateKey, {});
    totalChecks += Object.values(checked).filter(Boolean).length;
    const tasks = DB.get('tasks', []).filter(t => t.date === dateKey && t.done);
    totalTasks += tasks.length;
  }

  const habitsEl = document.getElementById('stat-habits');
  const tasksEl = document.getElementById('stat-tasks');
  const streakEl = document.getElementById('stat-streak');

  if (habitsEl) habitsEl.textContent = window.PersianDate.toPersianNumerals(totalChecks);
  if (tasksEl) tasksEl.textContent = window.PersianDate.toPersianNumerals(totalTasks);
  if (streakEl) streakEl.textContent = window.PersianDate.toPersianNumerals(calcStreak());
}

function calcStreak() {
  let streak = 0;
  const d = new Date(state.today);
  const habits = DB.get('habits_list', DEFAULT_HABITS);
  while (streak < 365) {
    const dateKey = getDateKey(d);
    const checked = DB.get('habits_checked_' + dateKey, {});
    const count = Object.values(checked).filter(Boolean).length;
    if (count < Math.ceil(habits.length / 2)) break;
    streak++;
    d.setTime(d.getTime() - 86400000);
  }
  return streak;
}

function renderHabitChart() {
  const container = document.getElementById('habit-chart');
  if (!container) return;
  const habits = DB.get('habits_list', DEFAULT_HABITS);
  const days = 28;
  const d = new Date(state.today);

  let html = '';
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(d.getTime() - i * 86400000);
    const dateKey = getDateKey(day);
    const checked = DB.get('habits_checked_' + dateKey, {});
    const count = Object.values(checked).filter(Boolean).length;
    const pct = habits.length ? count / habits.length : 0;
    const cls = pct >= 0.8 ? 'done' : pct > 0 ? 'partial' : '';
    html += `<div class="habit-chart-cell ${cls}" title="${formatDisplayDate(dateKey)}: ${count}/${habits.length}"></div>`;
  }
  container.innerHTML = html;
}

function renderMoodChart() {
  const canvas = document.getElementById('mood-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const days = 14;
  const labels = [], data = [];
  const PD = window.PersianDate;

  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(state.today.getTime() - i * 86400000);
    const dateKey = getDateKey(day);
    const mood = DB.get('mood_' + dateKey);
    const j = PD.toJalali(day);
    labels.push(PD.toPersianNumerals(j.d));
    data.push(mood !== null ? mood + 1 : null);
  }

  canvas.width = canvas.offsetWidth || 400;
  canvas.height = 160;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const W = canvas.width, H = canvas.height;
  const pad = { l: 30, r: 20, t: 20, b: 30 };
  const chartW = W - pad.l - pad.r;
  const chartH = H - pad.t - pad.b;
  const stepX = chartW / (days - 1);

  // Grid lines
  ctx.strokeStyle = 'rgba(20,18,14,0.06)';
  ctx.lineWidth = 1;
  for (let y = 0; y <= 4; y++) {
    const yPos = pad.t + chartH - (y / 4) * chartH;
    ctx.beginPath(); ctx.moveTo(pad.l, yPos); ctx.lineTo(W - pad.r, yPos); ctx.stroke();
  }

  // Line
  ctx.strokeStyle = 'rgba(184,150,46,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  data.forEach((val, i) => {
    if (val === null) return;
    const x = pad.l + i * stepX;
    const y = pad.t + chartH - ((val - 1) / 7) * chartH;
    if (!started) { ctx.moveTo(x, y); started = true; }
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Dots
  data.forEach((val, i) => {
    if (val === null) return;
    const x = pad.l + i * stepX;
    const y = pad.t + chartH - ((val - 1) / 7) * chartH;
    ctx.fillStyle = 'rgba(184,150,46,1)';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  });

  // Labels
  ctx.fillStyle = 'rgba(107,103,96,0.8)';
  ctx.font = '10px Inter, sans-serif';
  ctx.textAlign = 'center';
  labels.forEach((l, i) => {
    if (i % 2 === 0) {
      ctx.fillText(l, pad.l + i * stepX, H - 8);
    }
  });
}

// ─── Settings ─────────────────────────────────────────
function initSettings() {
  const accentPicker = document.getElementById('accent-color-picker');
  if (accentPicker) {
    accentPicker.value = DB.get('accent_color', '#5A5F2D');
    accentPicker.addEventListener('input', () => {
      document.documentElement.style.setProperty('--accent', accentPicker.value);
      DB.set('accent_color', accentPicker.value);
    });
  }

  const bgInput = document.getElementById('bg-image-input');
  if (bgInput) {
    bgInput.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        document.documentElement.style.setProperty('--bg-image', `url(${ev.target.result})`);
        DB.set('bg_image', ev.target.result);
      };
      reader.readAsDataURL(file);
    });
  }

  const savedBg = DB.get('bg_image');
  if (savedBg) document.documentElement.style.setProperty('--bg-image', `url(${savedBg})`);

  const savedAccent = DB.get('accent_color');
  if (savedAccent) document.documentElement.style.setProperty('--accent', savedAccent);

  const notifToggle = document.getElementById('notif-toggle');
  if (notifToggle) {
    notifToggle.classList.toggle('on', DB.get('notif_enabled', false));
    notifToggle.addEventListener('click', async () => {
      const enabled = !notifToggle.classList.contains('on');
      if (enabled && 'Notification' in window) {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return;
      }
      notifToggle.classList.toggle('on', enabled);
      DB.set('notif_enabled', enabled);
    });
  }

  const clearBtn = document.getElementById('clear-data-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (confirm('آیا مطمئن هستید؟ تمام داده‌ها پاک می‌شوند.')) {
        const keys = Object.keys(localStorage).filter(k => k.startsWith('mp_'));
        keys.forEach(k => localStorage.removeItem(k));
        location.reload();
      }
    });
  }
}

// ─── Voice Notes ──────────────────────────────────────
function initVoiceNotes() {
  const startBtn = document.getElementById('start-recording');
  const stopBtn = document.getElementById('stop-recording');
  let mediaRecorder = null;
  let chunks = [];

  if (!startBtn || !stopBtn) return;

  startBtn.addEventListener('click', async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      chunks = [];
      mediaRecorder.ondataavailable = e => chunks.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const notes = DB.get('voice_notes', []);
        notes.unshift({ id: Date.now(), url, date: getDateKey(state.today), duration: '—' });
        DB.set('voice_notes', notes);
        renderVoiceNotes();
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorder.start();
      startBtn.disabled = true; stopBtn.disabled = false;
      startBtn.textContent = '⏺ در حال ضبط...';
    } catch { alert('دسترسی به میکروفون ممکن نیست'); }
  });

  stopBtn.addEventListener('click', () => {
    if (mediaRecorder) mediaRecorder.stop();
    startBtn.disabled = false; stopBtn.disabled = true;
    startBtn.textContent = '⏺ شروع ضبط';
  });

  renderVoiceNotes();
}

function renderVoiceNotes() {
  const container = document.getElementById('voice-notes-list');
  if (!container) return;
  const notes = DB.get('voice_notes', []);

  if (!notes.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🎙</div>هنوز یادداشت صوتی نیست</div>';
    return;
  }

  container.innerHTML = notes.map(n => `
    <div class="voice-item">
      <div class="voice-time">${formatDisplayDate(n.date)}</div>
      <div class="voice-waveform"></div>
      <audio controls src="${n.url}" style="width:120px;height:32px;"></audio>
      <button class="task-delete" onclick="deleteVoiceNote(${n.id})">×</button>
    </div>`).join('');
}

window.deleteVoiceNote = (id) => {
  DB.set('voice_notes', DB.get('voice_notes', []).filter(n => n.id !== id));
  renderVoiceNotes();
};

// ─── Clock ───────────────────────────────────────────
function startClock() {
  function tick() {
    state.today = new Date();
    const el = document.getElementById('live-clock');
    if (el) {
      const h = String(state.today.getHours()).padStart(2, '0');
      const m = String(state.today.getMinutes()).padStart(2, '0');
      el.textContent = `${h}:${m}`;
    }
    positionTimeLine();
  }
  tick();
  setInterval(tick, 10000);
}

// ─── Prayer Alarms ────────────────────────────────────
function schedulePrayerAlarms() {
  if (!DB.get('notif_enabled', false)) return;
  const prayers = PrayerTimes.computeTimes(state.today);
  const now = new Date();
  ['fajr', 'dhuhr', 'maghrib'].forEach(key => {
    const time = prayers[key];
    if (time === '--:--') return;
    const ms = PrayerTimes.getMinutesUntil(time, now);
    if (ms && ms > 0) {
      setTimeout(() => {
        notify(`اذان ${key === 'fajr' ? 'صبح' : key === 'dhuhr' ? 'ظهر' : 'مغرب'}`, `وقت نماز: ${time}`);
      }, ms);
    }
  });
}

// ─── Notifications ────────────────────────────────────
function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  new Notification(title, { body, icon: './icons/icon-192x192.png' });
}

// ─── Service Worker ───────────────────────────────────
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      console.log('SW registered:', reg.scope);
    }).catch(console.error);
  }
}

// ─── Helpers ─────────────────────────────────────────
function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
