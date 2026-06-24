/* prayer-times.js — Adhan calculation for Tehran horizon */
/* Using University of Islamic Sciences, Karachi method adapted for Tehran */
window.PrayerTimes = (function () {
  // Tehran coordinates
  const LAT = 35.6892;
  const LNG = 51.3890;
  const TIMEZONE = 3.5; // IRST UTC+3:30 (summer IRDT = +4.5)

  function isDST(date) {
    // Iran DST: last Tue of March to last Tue of September
    // Approximate check
    const m = date.getMonth() + 1;
    return (m >= 4 && m <= 9); // Farvardin-Shahrivar roughly
  }

  function toRad(d) { return d * Math.PI / 180; }
  function toDeg(r) { return r * 180 / Math.PI; }
  function fixAngle(a) { return a - 360 * Math.floor(a / 360); }
  function fixHour(a) { return a - 24 * Math.floor(a / 24); }

  function julianDate(year, month, day) {
    if (month <= 2) { year -= 1; month += 12; }
    const A = Math.floor(year / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * Math.sin(toRad(g)) + 0.020 * Math.sin(toRad(2 * g)));
    const e = 23.439 - 0.00000036 * D;
    const RA = toDeg(Math.atan2(Math.cos(toRad(e)) * Math.sin(toRad(L)), Math.cos(toRad(L)))) / 15;
    const eqt = q / 15 - fixHour(RA);
    const decl = toDeg(Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L))));
    return { decl, eqt };
  }

  function computeTimes(date) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const dst = isDST(date) ? 1 : 0;
    const tz = TIMEZONE + dst;

    const jd = julianDate(year, month, day);
    const { decl, eqt } = sunPosition(jd);

    const lat = LAT;

    // Noon
    const Dhuhr = 12 + tz - LNG / 15 - eqt;

    function prayerAngle(angle) {
      const cosVal = -Math.sin(toRad(angle)) - Math.sin(toRad(decl)) * Math.sin(toRad(lat));
      const cosDiv = Math.cos(toRad(decl)) * Math.cos(toRad(lat));
      if (Math.abs(cosVal / cosDiv) > 1) return null;
      return toDeg(Math.acos(cosVal / cosDiv)) / 15;
    }

    // Fajr: 17.7° for Tehran
    const fajrT = prayerAngle(17.7);
    const fajr = fajrT !== null ? Dhuhr - fajrT : null;

    // Isha: 14° for Tehran
    const ishaT = prayerAngle(14);
    const isha = ishaT !== null ? Dhuhr + ishaT : null;

    // Sunrise/Sunset: 0.833°
    const sunT = prayerAngle(0.833);
    const sunrise = sunT !== null ? Dhuhr - sunT : null;
    const sunset = sunT !== null ? Dhuhr + sunT : null;

    // Asr: Shafi'i (shadow factor = 1)
    const asrA = toDeg(Math.atan(1 + Math.tan(toRad(Math.abs(lat - decl)))));
    const asrT = prayerAngle(-asrA);
    const asr = asrT !== null ? Dhuhr + asrT : null;

    // Maghrib = sunset
    const maghrib = sunset;

    function fmt(t) {
      if (t === null) return '--:--';
      t = fixHour(t);
      const h = Math.floor(t);
      const m = Math.floor((t - h) * 60);
      return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
    }

    return {
      fajr:    fmt(fajr),
      sunrise: fmt(sunrise),
      dhuhr:   fmt(Dhuhr),
      asr:     fmt(asr),
      maghrib: fmt(maghrib),
      isha:    fmt(isha),
      raw: { fajr, dhuhr, maghrib }
    };
  }

  function getMinutesUntil(timeStr, now) {
    if (!timeStr || timeStr === '--:--') return null;
    const [h, m] = timeStr.split(':').map(Number);
    const target = h * 60 + m;
    const current = now.getHours() * 60 + now.getMinutes();
    const diff = target - current;
    return diff > 0 ? diff * 60 * 1000 : null; // in ms
  }

  return { computeTimes, getMinutesUntil };
})();
