/* persian-date.js — Jalali/Shamsi calendar utilities */
window.PersianDate = (function () {
  const PERSIAN_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور',
    'مهر','آبان','آذر','دی','بهمن','اسفند'];
  const PERSIAN_DAYS = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
  const PERSIAN_DAYS_SHORT = ['ش','ی','د','س','چ','پ','ج'];

  function gregorianToJalali(gy, gm, gd) {
    const g_d_no = 365 * gy + Math.floor((gy + 3) / 4) - Math.floor((gy + 99) / 100) +
      Math.floor((gy + 399) / 400);
    const gm_arr = [0,31,28,31,30,31,30,31,31,30,31,30,31];
    let gm2 = gm;
    for (let i = 1; i < gm2; i++) g_d_no_tmp = 0; // placeholder
    let g_d_no_final = g_d_no;
    for (let i = 1; i < gm; i++) g_d_no_final += gm_arr[i];
    if (gm > 2 && ((gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0)) g_d_no_final++;
    g_d_no_final += gd - 1;

    let j_d_no = g_d_no_final - 79;
    const j_np = Math.floor(j_d_no / 12053);
    j_d_no %= 12053;
    let jy = 979 + 33 * j_np + 4 * Math.floor(j_d_no / 1461);
    j_d_no %= 1461;
    if (j_d_no >= 366) {
      jy += Math.floor((j_d_no - 1) / 365);
      j_d_no = (j_d_no - 1) % 365;
    }
    const j_mi = [0,31,31,31,31,31,31,30,30,30,30,30,29];
    let jm = 0, jd = 0;
    for (let i = 1; i <= 12; i++) {
      if (j_d_no < j_mi[i]) { jm = i; jd = j_d_no + 1; break; }
      j_d_no -= j_mi[i];
    }
    return { y: jy, m: jm, d: jd };
  }

  function jalaliToGregorian(jy, jm, jd) {
    jy -= 979; jm -= 1; jd -= 1;
    let j_day_no = 365 * jy + Math.floor(jy / 33) * 8 + Math.floor((jy % 33 + 3) / 4);
    const j_mi = [0,31,31,31,31,31,31,30,30,30,30,30,29];
    for (let i = 0; i < jm; i++) j_day_no += j_mi[i + 1];
    j_day_no += jd;
    let g_day_no = j_day_no + 79;
    let gy = 1600 + 400 * Math.floor(g_day_no / 146097);
    g_day_no %= 146097;
    let leap = true;
    if (g_day_no >= 36525) {
      g_day_no--; gy += 100 * Math.floor(g_day_no / 36524); g_day_no %= 36524;
      if (g_day_no >= 365) g_day_no++;
      else leap = false;
    }
    gy += 4 * Math.floor(g_day_no / 1461);
    g_day_no %= 1461;
    if (g_day_no >= 366) {
      leap = false; g_day_no--;
      gy += Math.floor(g_day_no / 365); g_day_no %= 365;
    }
    const g_mi = [0,31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
    let gm = 1, gd = 1;
    for (let i = 1; i <= 12; i++) {
      if (g_day_no < g_mi[i]) { gm = i; gd = g_day_no + 1; break; }
      g_day_no -= g_mi[i];
    }
    return { y: gy, m: gm, d: gd };
  }

  function toJalali(date) {
    return gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  }

  function fromJalali(jy, jm, jd) {
    const g = jalaliToGregorian(jy, jm, jd);
    return new Date(g.y, g.m - 1, g.d);
  }

  function getDayOfWeek(date) {
    // Saturday = 0, Friday = 6
    return (date.getDay() + 1) % 7;
  }

  function getDaysInJalaliMonth(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    // Esfand
    const g = jalaliToGregorian(jy, 12, 29);
    const nextDay = new Date(g.y, g.m - 1, g.d + 1);
    return 29 + (toJalali(nextDay).m === 1 ? 0 : 1);
  }

  function formatPersian(jy, jm, jd) {
    return `${jd} ${PERSIAN_MONTHS[jm - 1]} ${jy}`;
  }

  function toPersianNumerals(n) {
    const digits = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
    return String(n).replace(/\d/g, d => digits[d]);
  }

  // 12-month planner: starts Tir 1404
  const PLANNER_START = { jy: 1404, jm: 4 }; // Tir 1404

  function getPlannerMonths() {
    const months = [];
    for (let i = 0; i < 12; i++) {
      let jm = PLANNER_START.jm + i;
      let jy = PLANNER_START.jy;
      while (jm > 12) { jm -= 12; jy++; }
      months.push({ jy, jm });
    }
    return months;
  }

  return {
    toJalali, fromJalali, getDayOfWeek, getDaysInJalaliMonth,
    formatPersian, toPersianNumerals, jalaliToGregorian, gregorianToJalali,
    PERSIAN_MONTHS, PERSIAN_DAYS, PERSIAN_DAYS_SHORT,
    getPlannerMonths, PLANNER_START
  };
})();
