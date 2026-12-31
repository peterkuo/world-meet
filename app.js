'use strict';

// Global escape hatch for unexpected runtime errors (never leaves a dead blank screen).
(() => {
  function showErrorBanner() {
    const banner = document.getElementById('errorBanner');
    if (banner) banner.hidden = false;
  }
  window.addEventListener('error', showErrorBanner);
  window.addEventListener('unhandledrejection', showErrorBanner);
})();

const STORAGE_KEY = 'world-meet:state:v1';
const LANG_KEY = 'language';
const SCHEMA_VERSION = 1;
const ALLOWED_DURATIONS = [15, 30, 45, 60, 90, 120];
const DEFAULT_CITY_SEED = [
  'Asia/Taipei',
  'Asia/Tokyo',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles'
];

// Cached Intl.DateTimeFormat instances for zero-jank scrubbing.
const formatterCache = new Map();
function getFormatter(key, options, locale = 'en-US') {
  const fullKey = `${locale}|${key}`;
  if (!formatterCache.has(fullKey)) {
    formatterCache.set(fullKey, new Intl.DateTimeFormat(locale, options));
  }
  return formatterCache.get(fullKey);
}

// --- Safe storage helpers ---
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
function removeStorage(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

// --- Timezone math helpers (DST-accurate via IANA Intl) ---
function todayDateString(tz) {
  try {
    const parts = getFormatter(`date:${tz}`, {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}

function parseDateString(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return { y, m, d };
}

function shiftDateString(dateStr, deltaDays) {
  const parsed = parseDateString(dateStr);
  if (!parsed) return dateStr;
  const dt = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function zonedParts(utcMs, timeZone) {
  const fmt = getFormatter(`parts:${timeZone}`, {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23'
  });
  const map = {};
  for (const p of fmt.formatToParts(new Date(utcMs))) {
    map[p.type] = p.value;
  }
  const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second)
  };
}

function getOffsetMinutes(utcMs, timeZone) {
  const p = zonedParts(utcMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const roundedUtc = Math.floor(utcMs / 1000) * 1000;
  return Math.round((asUtc - roundedUtc) / 60000);
}

function zonedToUtcMs(dateStr, totalMinutes, timeZone) {
  const parsed = parseDateString(dateStr);
  if (!parsed) return Date.now();
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  const guess = Date.UTC(parsed.y, parsed.m - 1, parsed.d, h, m, 0, 0);
  const off1 = getOffsetMinutes(guess, timeZone);
  const utc1 = guess - off1 * 60000;
  const off2 = getOffsetMinutes(utc1, timeZone);
  return guess - off2 * 60000;
}

function isDstActive(utcMs, timeZone) {
  const year = new Date(utcMs).getUTCFullYear();
  const jan = getOffsetMinutes(Date.UTC(year, 0, 15, 12, 0), timeZone);
  const jul = getOffsetMinutes(Date.UTC(year, 6, 15, 12, 0), timeZone);
  if (jan === jul) return false;
  const cur = getOffsetMinutes(utcMs, timeZone);
  return cur === Math.max(jan, jul);
}

function formatUtcOffset(offsetMin) {
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

function formatShortTime(hour, minute, clock24) {
  if (clock24) {
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function formatAxisHour(hour, clock24) {
  if (clock24) return String(hour).padStart(2, '0');
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

function formatShortDate(utcMs, timeZone, lang) {
  if (lang === 'zh-TW') {
    const p = zonedParts(utcMs, timeZone);
    const wd = getFormatter(`wd:${timeZone}`, { timeZone, weekday: 'short' }, 'zh-TW').format(new Date(utcMs));
    return `${p.month}/${p.day}（${wd}）`;
  }
  return getFormatter(`shortdate:${timeZone}`, {
    timeZone, weekday: 'short', month: 'short', day: 'numeric'
  }, 'en-US').format(new Date(utcMs));
}

function calendarDayDiff(dateStrA, utcMsB, tzB) {
  const a = parseDateString(dateStrA);
  const b = zonedParts(utcMsB, tzB);
  if (!a) return 0;
  const dayA = Date.UTC(a.y, a.m - 1, a.d);
  const dayB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((dayB - dayA) / 86400000);
}

function classifyLocalTime(localMin, workStart, workEnd) {
  const hr = localMin / 60;
  if (hr >= workStart && hr < workEnd) return 'work';
  // Flexible shoulder: 2h before workStart down to 6am, 4h after workEnd up to 22:00.
  const flexStart = Math.max(6, Math.min(7, workStart - 2));
  const flexEnd = Math.min(23, Math.max(22, workEnd + 4));
  if (hr >= flexStart && hr < flexEnd) return 'flex';
  return 'night';
}

function slotScore(kind) {
  if (kind === 'work') return 3;
  if (kind === 'flex') return 1;
  return 0;
}

// --- Language helpers ---
let currentLang = 'en';
let manualLang = null;

function resolveInitialLanguage() {
  const params = new URLSearchParams(location.search);
  const q = params.get('lang');
  if (q && matchLanguage(q)) return matchLanguage(q);
  const saved = readStorage(LANG_KEY);
  if (saved && Object.hasOwn(messages, saved)) {
    manualLang = saved;
    return saved;
  }
  return detectLanguage(navigator.languages, navigator.language);
}

function t(key, vars) {
  const dict = messages[currentLang] || messages.en;
  let str = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

function cityName(tz) {
  const info = getCityInfo(tz);
  return currentLang === 'zh-TW' ? info.zh : info.en;
}

function cityCountry(tz) {
  const info = getCityInfo(tz);
  return currentLang === 'zh-TW' ? info.countryZh : info.countryEn;
}

// Safely render **bold** spans without innerHTML injection.
function renderRichText(el, raw) {
  if (!el) return;
  el.replaceChildren();
  const clean = String(raw || '').replaceAll('`', '');
  const parts = clean.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      el.append(strong);
    } else if (part) {
      el.append(document.createTextNode(part));
    }
  }
}

// --- Default & state management ---
function detectBrowserZone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(tz) ? tz : 'Asia/Taipei';
  } catch {
    return 'Asia/Taipei';
  }
}

function buildDefaultState() {
  const localTz = detectBrowserZone();
  const cities = [localTz];
  for (const tz of DEFAULT_CITY_SEED) {
    if (!cities.includes(tz) && isValidTimeZone(tz)) cities.push(tz);
  }
  const homeTz = cities[0];
  return {
    schemaVersion: SCHEMA_VERSION,
    cities,
    homeTz,
    date: todayDateString(homeTz),
    startMin: 21 * 60, // Adjusted to best slot on fresh load below
    duration: 60,
    clock24: true,
    workStart: 9,
    workEnd: 18
  };
}

function sanitizeState(raw) {
  const fallback = buildDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;

  const seen = new Set();
  const cities = [];
  if (Array.isArray(raw.cities)) {
    for (const tz of raw.cities) {
      if (typeof tz === 'string' && isValidTimeZone(tz) && !seen.has(tz)) {
        seen.add(tz);
        cities.push(tz);
      }
    }
  }
  if (!cities.length) return fallback;

  const homeTz = typeof raw.homeTz === 'string' && cities.includes(raw.homeTz) ? raw.homeTz : cities[0];
  const date = parseDateString(raw.date) ? raw.date : todayDateString(homeTz);
  const startMinRaw = Number(raw.startMin);
  const startMin = Number.isFinite(startMinRaw)
    ? Math.max(0, Math.min(47 * 30, Math.round(startMinRaw / 30) * 30))
    : fallback.startMin;
  const duration = ALLOWED_DURATIONS.includes(Number(raw.duration)) ? Number(raw.duration) : 60;
  const clock24 = typeof raw.clock24 === 'boolean' ? raw.clock24 : true;
  let workStart = Number.isInteger(Number(raw.workStart)) ? Math.max(0, Math.min(22, Number(raw.workStart))) : 9;
  let workEnd = Number.isInteger(Number(raw.workEnd)) ? Math.max(1, Math.min(24, Number(raw.workEnd))) : 18;
  if (workEnd <= workStart) { workStart = 9; workEnd = 18; }

  return { schemaVersion: SCHEMA_VERSION, cities, homeTz, date, startMin, duration, clock24, workStart, workEnd };
}

function parseHashState() {
  const hash = location.hash.replace(/^#/, '');
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  if (!params.has('tz')) return null;
  const tzList = params.get('tz').split(',').map(s => s.trim()).filter(isValidTimeZone);
  if (!tzList.length) return null;
  const home = params.get('home');
  return sanitizeState({
    cities: tzList,
    homeTz: tzList.includes(home) ? home : tzList[0],
    date: params.get('d') || todayDateString(tzList.includes(home) ? home : tzList[0]),
    startMin: params.has('s') ? Number(params.get('s')) : 10 * 60,
    duration: params.has('dur') ? Number(params.get('dur')) : 60,
    clock24: params.get('f') === '12' ? false : true,
    workStart: params.has('ws') ? Number(params.get('ws')) : 9,
    workEnd: params.has('we') ? Number(params.get('we')) : 18
  });
}

function loadInitialState() {
  const shared = parseHashState();
  if (shared) return { state: shared, fromShare: true };
  const rawStr = readStorage(STORAGE_KEY);
  if (rawStr) {
    try {
      const parsed = JSON.parse(rawStr);
      return { state: sanitizeState(parsed), fromShare: false };
    } catch { /* Corrupted storage falls back cleanly */ }
  }
  const fresh = buildDefaultState();
  return { state: fresh, fromShare: false };
}

let { state, fromShare } = loadInitialState();
let meetingTitle = ''; // Intentionally ephemeral and excluded from share URLs for privacy.
let lastSearchCatalog = null;

function persistState() {
  fromShare = false;
  writeStorage(STORAGE_KEY, JSON.stringify(state));
}

function cloneState() {
  return JSON.parse(JSON.stringify(state));
}

// --- Toast (Top Layer popover="manual" with fallback & optional Undo) ---
let toastTimer = null;
let undoAction = null;

function hideToast() {
  const toast = document.getElementById('toast');
  if (!toast) return;
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  toast.classList.remove('show');
  try {
    if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) {
      toast.hidePopover();
    }
  } catch { /* ignore */ }
  undoAction = null;
}

function showToast(message, options = {}) {
  const toast = document.getElementById('toast');
  const textEl = document.getElementById('toastText');
  const undoBtn = document.getElementById('toastUndo');
  if (!toast || !textEl || !undoBtn) return;

  if (toastTimer) clearTimeout(toastTimer);
  textEl.textContent = message;

  if (typeof options.onUndo === 'function') {
    undoAction = options.onUndo;
    undoBtn.textContent = t('undo');
    undoBtn.hidden = false;
  } else {
    undoAction = null;
    undoBtn.hidden = true;
  }

  toast.classList.add('show');
  try {
    if (typeof toast.showPopover === 'function') {
      if (toast.matches(':popover-open')) toast.hidePopover();
      toast.showPopover();
    }
  } catch { /* fallback uses .show */ }

  const ms = options.duration || (undoAction ? 4500 : 1900);
  toastTimer = setTimeout(hideToast, ms);
}

// --- Slot scoring & Golden Overlap analysis ---
function computeSlotAnalysis() {
  const slots = [];
  const totalSlots = 48; // 30-min granularity across Home city day
  let goldenCount = 0;
  let maxScore = -1;

  for (let i = 0; i < totalSlots; i++) {
    const startMin = i * 30;
    const startUtc = zonedToUtcMs(state.date, startMin, state.homeTz);
    const endUtc = startUtc + state.duration * 60000;
    let allWork = true;
    let nightCount = 0;
    let score = 0;
    let minSlotKind = 3;

    for (const tz of state.cities) {
      const sp = zonedParts(startUtc, tz);
      // Sample midpoint too for meetings crossing working-hour boundaries.
      const ep = zonedParts(endUtc - 1, tz);
      const sk = classifyLocalTime(sp.hour * 60 + sp.minute, state.workStart, state.workEnd);
      const ek = classifyLocalTime(ep.hour * 60 + ep.minute, state.workStart, state.workEnd);
      const sScore = slotScore(sk);
      const eScore = slotScore(ek);
      const avg = (sScore + eScore) / 2;
      if (sk !== 'work' || ek !== 'work') allWork = false;
      if (sk === 'night' || ek === 'night') nightCount++;
      score += avg;
      minSlotKind = Math.min(minSlotKind, sScore, eScore);
    }

    // Strongly prefer slots with fewer sleeping cities (and daytime in the home city).
    const homeHr = startMin / 60;
    const balanceBonus = minSlotKind * 0.7 - nightCount * 1.4 + (homeHr >= 8 && homeHr <= 21 ? 0.3 : 0);
    const rankScore = score + balanceBonus;
    if (allWork) goldenCount++;
    if (rankScore > maxScore) maxScore = rankScore;

    slots.push({ index: i, startMin, allWork, hasNight: nightCount > 0, score, rankScore });
  }

  // Group contiguous golden/top slots into readable ranges for suggestion chips.
  const threshold = goldenCount > 0 ? Infinity : maxScore - 0.6;
  const bestIndexes = new Set(
    slots
      .filter(s => (goldenCount > 0 ? s.allWork : s.rankScore >= threshold))
      .map(s => s.index)
  );

  // Pick top distinct suggestion starts (spaced nicely, preferring whole hours).
  const ranked = [...slots].sort((a, b) => {
    if (a.allWork !== b.allWork) return a.allWork ? -1 : 1;
    if (Math.abs(b.rankScore - a.rankScore) > 0.05) return b.rankScore - a.rankScore;
    const aWhole = a.startMin % 60 === 0 ? 1 : 0;
    const bWhole = b.startMin % 60 === 0 ? 1 : 0;
    if (bWhole !== aWhole) return bWhole - aWhole;
    return a.startMin - b.startMin;
  });

  const picks = [];
  for (const s of ranked) {
    if (picks.length >= 4) break;
    if (goldenCount > 0 && !s.allWork) break;
    if (picks.some(p => Math.abs(p.startMin - s.startMin) < 60)) continue;
    picks.push(s);
  }
  const bestStartMin = picks.length ? [...picks].sort((a, b) => b.rankScore - a.rankScore)[0].startMin : null;
  picks.sort((a, b) => a.startMin - b.startMin);

  // Map each of the 24 whole hours to its best status for grid rail styling.
  const hourQuality = new Array(24).fill('normal');
  for (let h = 0; h < 24; h++) {
    const s0 = slots[h * 2];
    const s1 = slots[h * 2 + 1];
    if (goldenCount > 0) {
      if (s0.allWork || s1.allWork) hourQuality[h] = 'golden';
    } else if (bestIndexes.has(h * 2) || bestIndexes.has(h * 2 + 1)) {
      hourQuality[h] = 'compromise';
    }
  }

  return { slots, goldenCount, bestIndexes, picks, bestStartMin, hourQuality };
}

function buildSliderGradient(analysis) {
  const stops = analysis.slots.map((s, idx) => {
    const pct0 = ((idx / 48) * 100).toFixed(2);
    const pct1 = (((idx + 1) / 48) * 100).toFixed(2);
    let col = '#e6e5dc';
    if (s.allWork) col = '#e8c469';
    else if (analysis.bestIndexes.has(idx)) col = '#b8cfc0';
    else if (!s.hasNight) col = '#f0e9d4';
    return `${col} ${pct0}%, ${col} ${pct1}%`;
  });
  return `linear-gradient(to right, ${stops.join(', ')})`;
}

// --- Invite text, share URL, and ICS export ---
function buildInviteText() {
  const startUtc = zonedToUtcMs(state.date, state.startMin, state.homeTz);
  const endUtc = startUtc + state.duration * 60000;
  const title = meetingTitle.trim() || t('defaultMeetingTitle');
  const durLabel = state.duration >= 60 && state.duration % 60 === 0
    ? `${state.duration / 60} ${t('hrUnit')}`
    : `${state.duration} ${t('minUnit')}`;
  const homeDateLabel = formatShortDate(startUtc, state.homeTz, currentLang);

  const lines = [`${title} — ${homeDateLabel} (${durLabel})`];
  for (const tz of state.cities) {
    const sp = zonedParts(startUtc, tz);
    const ep = zonedParts(endUtc, tz);
    const off = formatUtcOffset(getOffsetMinutes(startUtc, tz));
    const t0 = formatShortTime(sp.hour, sp.minute, state.clock24);
    const t1 = formatShortTime(ep.hour, ep.minute, state.clock24);
    const diff = calendarDayDiff(state.date, startUtc, tz);
    const shift = diff > 0 ? ` (${t('dayNext')})` : diff < 0 ? ` (${t('dayPrev')})` : '';
    const dateShort = formatShortDate(startUtc, tz, currentLang);
    lines.push(`• ${cityName(tz)} (${off}): ${t0}–${t1}${shift} · ${dateShort}`);
  }
  lines.push('');
  lines.push(t('shareFooterNote'));
  return lines.join('\n');
}

function buildShareUrl() {
  // Never encode meetingTitle into URLs (privacy guarantee).
  const base = location.origin === 'null' ? '' : `${location.origin}${location.pathname}`;
  const params = new URLSearchParams();
  params.set('tz', state.cities.join(','));
  params.set('home', state.homeTz);
  params.set('d', state.date);
  params.set('s', String(state.startMin));
  params.set('dur', String(state.duration));
  params.set('f', state.clock24 ? '24' : '12');
  params.set('ws', String(state.workStart));
  params.set('we', String(state.workEnd));
  return `${base}#${params.toString()}`;
}

function buildSharePayload() {
  const invite = buildInviteText();
  const url = buildShareUrl();
  if (!url.startsWith('http')) return invite;
  return `${invite}\n${url}`;
}

async function copyTextSafe(text, previewEl) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && location.protocol !== 'file:') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* fallback below */ }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) return true;
  } catch { /* final fallback */ }
  if (previewEl && window.getSelection) {
    try {
      const range = document.createRange();
      range.selectNodeContents(previewEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch { /* ignore */ }
  }
  return false;
}

function toIcsUtc(ms) {
  const d = new Date(ms);
  return (
    d.getUTCFullYear() +
    String(d.getUTCMonth() + 1).padStart(2, '0') +
    String(d.getUTCDate()).padStart(2, '0') + 'T' +
    String(d.getUTCHours()).padStart(2, '0') +
    String(d.getUTCMinutes()).padStart(2, '0') +
    String(d.getUTCSeconds()).padStart(2, '0') + 'Z'
  );
}

function escapeIcsText(str) {
  return String(str || '')
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n');
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', filename);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportIcs() {
  const startUtc = zonedToUtcMs(state.date, state.startMin, state.homeTz);
  const endUtc = startUtc + state.duration * 60000;
  const title = meetingTitle.trim() || t('defaultMeetingTitle');
  const desc = buildInviteText();
  const uid = `world-meet-${startUtc}-${Math.random().toString(36).slice(2, 8)}@local`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TaiOne//World Meet//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toIcsUtc(Date.now())}`,
    `DTSTART:${toIcsUtc(startUtc)}`,
    `DTEND:${toIcsUtc(endUtc)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(desc)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    ''
  ].join('\r\n');
  downloadBlob(ics, `world-meet-${state.date}.ics`, 'text/calendar;charset=utf-8');
  showToast(t('icsExported'));
}

// --- SVG icon helper ---
function makeSvgIcon(pathD, size = 16, filled = false) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', filled ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', pathD);
  svg.append(path);
  return svg;
}

const ICON_STAR = 'M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l6.91-1.01L12 2z';
const ICON_UP = 'M18 15l-6-6-6 6';
const ICON_DOWN = 'M6 9l6 6 6-6';
const ICON_CLOSE = 'M18 6L6 18M6 6l12 12';

// --- Rendering ---
function applyLanguageChrome() {
  document.documentElement.lang = currentLang;
  document.documentElement.dir = 'ltr';
  document.title = t('appTitle');

  for (const el of document.querySelectorAll('[data-text]')) {
    const key = el.dataset.text;
    if (messages[currentLang]?.[key] !== undefined) {
      el.textContent = t(key);
    }
  }

  const verEl = document.getElementById('version');
  if (verEl && typeof RELEASE === 'string') verEl.textContent = RELEASE;

  const langQuick = document.getElementById('langQuick');
  if (langQuick) {
    langQuick.textContent = t('langShort');
    langQuick.setAttribute('aria-label', t('langSwitchLabel'));
  }

  const helpBtn = document.getElementById('help');
  if (helpBtn) helpBtn.setAttribute('aria-label', t('help'));

  const closeBtn = document.getElementById('close');
  if (closeBtn) closeBtn.setAttribute('aria-label', t('close'));

  const closeCity = document.getElementById('closeCityDialog');
  if (closeCity) closeCity.setAttribute('aria-label', t('close'));

  document.getElementById('prevDay')?.setAttribute('aria-label', t('prevDay'));
  document.getElementById('nextDay')?.setAttribute('aria-label', t('nextDay'));
  document.getElementById('meetingDate')?.setAttribute('aria-label', t('dateLabel'));
  document.getElementById('durationSelect')?.setAttribute('aria-label', t('durationLabel'));

  const titleInput = document.getElementById('meetingTitle');
  if (titleInput) titleInput.placeholder = t('meetingTitlePlaceholder');

  const searchInput = document.getElementById('citySearch');
  if (searchInput) searchInput.placeholder = t('citySearchPlaceholder');

  const durSelect = document.getElementById('durationSelect');
  if (durSelect) {
    for (const opt of durSelect.options) {
      const m = Number(opt.value);
      opt.textContent = m >= 60 && m % 60 === 0 ? `${m / 60} ${t('hrUnit')}` : `${m} ${t('minUnit')}`;
    }
  }

  renderRichText(document.getElementById('guideIntro'), t('guideIntro'));
  renderRichText(document.getElementById('guideOverlap'), t('guideOverlap'));
  renderRichText(document.getElementById('guideDst'), t('guideDst'));
  renderRichText(document.getElementById('guidePrivacy'), t('guidePrivacy'));

  const feedback = document.getElementById('feedback');
  if (feedback && typeof RELEASE === 'string') {
    feedback.setAttribute('href', `https://peterkuo.github.io/webApps/feedback/?app=world-meet&v=${encodeURIComponent(RELEASE)}&lang=${encodeURIComponent(currentLang)}`);
  }

  const langSelect = document.getElementById('language');
  if (langSelect) {
    if (!langSelect.options.length) {
      const autoOpt = new Option(t('auto'), 'auto');
      langSelect.add(autoOpt);
      for (const [code, dict] of Object.entries(messages)) {
        langSelect.add(new Option(dict.name, code));
      }
    } else {
      langSelect.options[0].textContent = t('auto');
    }
    langSelect.value = manualLang || 'auto';
  }
}

function populateWorkHourSelects() {
  const ws = document.getElementById('workStart');
  const we = document.getElementById('workEnd');
  if (!ws || !we || ws.options.length > 0) return;
  for (let h = 0; h <= 22; h++) {
    ws.add(new Option(`${String(h).padStart(2, '0')}:00`, String(h)));
  }
  for (let h = 1; h <= 24; h++) {
    we.add(new Option(`${String(h).padStart(2, '0')}:00`, String(h)));
  }
}

function syncControlsFromState() {
  const dateInput = document.getElementById('meetingDate');
  if (dateInput && dateInput.value !== state.date) dateInput.value = state.date;

  const durSelect = document.getElementById('durationSelect');
  if (durSelect) durSelect.value = String(state.duration);

  const fmtBtn = document.getElementById('formatToggle');
  if (fmtBtn) fmtBtn.textContent = state.clock24 ? '24H' : '12H';

  const slider = document.getElementById('timeSlider');
  if (slider) slider.value = String(Math.round(state.startMin / 30));

  const ws = document.getElementById('workStart');
  const we = document.getElementById('workEnd');
  if (ws) ws.value = String(state.workStart);
  if (we) we.value = String(state.workEnd);
}

function renderSelectionBands(trackEl, startFrac, spanFrac) {
  const clampedStart = Math.max(0, startFrac);
  const seg1End = Math.min(1, clampedStart + spanFrac);
  if (seg1End > clampedStart) {
    const band1 = document.createElement('div');
    band1.className = 'selection-band';
    band1.style.left = `${(clampedStart * 100).toFixed(3)}%`;
    band1.style.width = `${((seg1End - clampedStart) * 100).toFixed(3)}%`;
    trackEl.append(band1);
  }
  // Wrap-around overnight highlight on the start of the axis
  if (clampedStart + spanFrac > 1) {
    const wrapWidth = (clampedStart + spanFrac) - 1;
    const band2 = document.createElement('div');
    band2.className = 'selection-band';
    band2.style.left = '0%';
    band2.style.width = `${(Math.min(1, wrapWidth) * 100).toFixed(3)}%`;
    trackEl.append(band2);
  }
}

function attachTrackScrub(trackEl) {
  let dragging = false;
  function applyPointer(clientX) {
    const rect = trackEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    const slotIdx = Math.max(0, Math.min(47, Math.floor(ratio * 48)));
    const nextMin = slotIdx * 30;
    if (nextMin !== state.startMin) {
      state.startMin = nextMin;
      persistState();
      renderAll();
    }
  }
  trackEl.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    try { trackEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    applyPointer(e.clientX);
  });
  trackEl.addEventListener('pointermove', e => {
    if (!dragging) return;
    applyPointer(e.clientX);
  });
  const end = () => { dragging = false; };
  trackEl.addEventListener('pointerup', end);
  trackEl.addEventListener('pointercancel', end);
}

function renderAll() {
  syncControlsFromState();

  const analysis = computeSlotAnalysis();
  const startUtc = zonedToUtcMs(state.date, state.startMin, state.homeTz);
  const endUtc = startUtc + state.duration * 60000;

  // Overlap summary & chips
  const overlapSummary = document.getElementById('overlapSummary');
  if (overlapSummary) {
    overlapSummary.classList.toggle('is-golden', analysis.goldenCount > 0);
    if (state.cities.length === 1) {
      overlapSummary.textContent = t('overlapSingle');
    } else if (analysis.goldenCount > 0) {
      overlapSummary.textContent = t('overlapAllWorking', { count: analysis.goldenCount });
    } else {
      overlapSummary.textContent = t('overlapCompromise');
    }
  }

  const chipsEl = document.getElementById('overlapChips');
  if (chipsEl) {
    chipsEl.replaceChildren();
    for (const pick of analysis.picks) {
      const pUtc = zonedToUtcMs(state.date, pick.startMin, state.homeTz);
      const peUtc = pUtc + state.duration * 60000;
      const sp = zonedParts(pUtc, state.homeTz);
      const ep = zonedParts(peUtc, state.homeTz);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'overlap-chip' +
        (pick.allWork ? ' golden' : '') +
        (pick.startMin === state.startMin ? ' active' : '');
      btn.textContent = `${formatShortTime(sp.hour, sp.minute, state.clock24)}–${formatShortTime(ep.hour, ep.minute, state.clock24)}`;
      btn.addEventListener('click', () => {
        state.startMin = pick.startMin;
        persistState();
        renderAll();
      });
      chipsEl.append(btn);
    }
  }

  // Scrubber label & heatmap
  const homeStart = zonedParts(startUtc, state.homeTz);
  const homeEnd = zonedParts(endUtc, state.homeTz);
  const scrubLabel = document.getElementById('scrubberLabel');
  if (scrubLabel) {
    scrubLabel.textContent = `${t('sliderLabel', { city: cityName(state.homeTz) })}: ${formatShortTime(homeStart.hour, homeStart.minute, state.clock24)}–${formatShortTime(homeEnd.hour, homeEnd.minute, state.clock24)}`;
  }
  const countEl = document.getElementById('citiesCount');
  if (countEl) countEl.textContent = t('citiesCount', { count: state.cities.length });

  const heat = document.getElementById('sliderHeat');
  if (heat) heat.style.background = buildSliderGradient(analysis);

  // Desktop 24h Axis
  const axisHome = document.getElementById('axisHomeLabel');
  if (axisHome) axisHome.textContent = `${cityName(state.homeTz)} · ${formatUtcOffset(getOffsetMinutes(startUtc, state.homeTz))}`;

  const axisHours = document.getElementById('axisHours');
  if (axisHours) {
    axisHours.replaceChildren();
    for (let h = 0; h < 24; h++) {
      const cell = document.createElement('div');
      cell.className = 'axis-cell' + (analysis.hourQuality[h] !== 'normal' ? ` ${analysis.hourQuality[h]}` : '');
      cell.textContent = formatAxisHour(h, state.clock24);
      axisHours.append(cell);
    }
  }

  // City rows
  const listEl = document.getElementById('cityList');
  if (listEl) {
    listEl.replaceChildren();
    const startFrac = state.startMin / 1440;
    const spanFrac = state.duration / 1440;

    state.cities.forEach((tz, idx) => {
      const isHome = tz === state.homeTz;
      const row = document.createElement('article');
      row.className = 'city-row' + (isHome ? ' is-home' : '');

      const sp = zonedParts(startUtc, tz);
      const ep = zonedParts(endUtc, tz);
      const offsetMin = getOffsetMinutes(startUtc, tz);
      const dst = isDstActive(startUtc, tz);
      const diff = calendarDayDiff(state.date, startUtc, tz);
      const kind = classifyLocalTime(sp.hour * 60 + sp.minute, state.workStart, state.workEnd);

      // Meta block
      const meta = document.createElement('div');
      meta.className = 'city-meta';

      const nameBlock = document.createElement('div');
      nameBlock.className = 'city-name-block';

      const nameLine = document.createElement('div');
      nameLine.className = 'city-name-line';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'city-name';
      nameSpan.textContent = cityName(tz);
      nameLine.append(nameSpan);
      if (isHome) {
        const badge = document.createElement('span');
        badge.className = 'home-badge';
        badge.textContent = t('cityHomeActive');
        nameLine.append(badge);
      }

      const subLine = document.createElement('div');
      subLine.className = 'city-sub';
      const offSpan = document.createElement('span');
      offSpan.textContent = formatUtcOffset(offsetMin);
      subLine.append(offSpan);
      const countrySpan = document.createElement('span');
      countrySpan.textContent = cityCountry(tz);
      subLine.append(countrySpan);
      if (dst) {
        const dstSpan = document.createElement('span');
        dstSpan.className = 'dst-pill';
        dstSpan.textContent = t('dstTag');
        subLine.append(dstSpan);
      }
      nameBlock.append(nameLine, subLine);

      const timeBlock = document.createElement('div');
      timeBlock.className = 'city-time-block';
      const rangeDiv = document.createElement('div');
      rangeDiv.className = 'city-range';
      rangeDiv.textContent = `${formatShortTime(sp.hour, sp.minute, state.clock24)}–${formatShortTime(ep.hour, ep.minute, state.clock24)}`;
      const dateDiv = document.createElement('div');
      dateDiv.className = 'city-date-line';
      dateDiv.textContent = formatShortDate(startUtc, tz, currentLang);
      if (diff !== 0) {
        const shift = document.createElement('span');
        shift.className = 'day-shift';
        shift.textContent = diff > 0 ? `+${diff}` : `${diff}`;
        dateDiv.append(shift);
      }
      timeBlock.append(rangeDiv, dateDiv);
      meta.append(nameBlock, timeBlock);

      // Interactive 24h timeline bar
      const trackWrap = document.createElement('div');
      trackWrap.className = 'track-wrap';
      trackWrap.setAttribute('aria-hidden', 'true');
      const trackGrid = document.createElement('div');
      trackGrid.className = 'track-grid';

      for (let h = 0; h < 24; h++) {
        const hUtc = zonedToUtcMs(state.date, h * 60, state.homeTz);
        const lp = zonedParts(hUtc, tz);
        const hKind = classifyLocalTime(lp.hour * 60 + lp.minute, state.workStart, state.workEnd);
        const cell = document.createElement('div');
        const q = analysis.hourQuality[h];
        const showMobileTick = lp.hour % 6 === 0;
        cell.className = `hour-cell ${hKind}` + (q !== 'normal' ? ` ${q}` : '') + (showMobileTick ? ' tick-label' : '');
        const txt = document.createElement('span');
        txt.className = 'hr-txt';
        txt.textContent = formatAxisHour(lp.hour, state.clock24);
        cell.append(txt);
        trackGrid.append(cell);
      }
      trackWrap.append(trackGrid);
      renderSelectionBands(trackWrap, startFrac, spanFrac);
      attachTrackScrub(trackWrap);

      // Foot row (status pill + accessible row actions)
      const foot = document.createElement('div');
      foot.className = 'city-foot';

      const status = document.createElement('span');
      status.className = `status-pill ${kind}`;
      status.textContent = kind === 'work' ? t('statusWorking') : kind === 'flex' ? t('statusFlex') : t('statusNight');

      const actions = document.createElement('div');
      actions.className = 'row-actions';

      const homeBtn = document.createElement('button');
      homeBtn.type = 'button';
      homeBtn.className = 'row-btn' + (isHome ? ' is-active' : '');
      homeBtn.setAttribute('aria-label', `${isHome ? t('cityHomeActive') : t('cityHomeHint')}: ${cityName(tz)}`);
      homeBtn.append(makeSvgIcon(ICON_STAR, 16, isHome));
      homeBtn.addEventListener('click', () => {
        if (state.homeTz === tz) {
          showToast(t('cityAlreadyHome'));
          return;
        }
        // Keep the exact UTC instant when switching home reference city!
        const curUtc = zonedToUtcMs(state.date, state.startMin, state.homeTz);
        const np = zonedParts(curUtc, tz);
        state.homeTz = tz;
        state.date = `${np.year}-${String(np.month).padStart(2, '0')}-${String(np.day).padStart(2, '0')}`;
        state.startMin = Math.round((np.hour * 60 + np.minute) / 30) * 30;
        if (state.startMin >= 1440) {
          state.date = shiftDateString(state.date, 1);
          state.startMin = 0;
        }
        persistState();
        renderAll();
      });

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'row-btn';
      upBtn.disabled = idx === 0;
      upBtn.setAttribute('aria-label', `${t('moveUp')}: ${cityName(tz)}`);
      upBtn.append(makeSvgIcon(ICON_UP, 16));
      upBtn.addEventListener('click', () => {
        if (idx === 0) return;
        const arr = [...state.cities];
        [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
        state.cities = arr;
        persistState();
        renderAll();
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'row-btn';
      downBtn.disabled = idx === state.cities.length - 1;
      downBtn.setAttribute('aria-label', `${t('moveDown')}: ${cityName(tz)}`);
      downBtn.append(makeSvgIcon(ICON_DOWN, 16));
      downBtn.addEventListener('click', () => {
        if (idx >= state.cities.length - 1) return;
        const arr = [...state.cities];
        [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
        state.cities = arr;
        persistState();
        renderAll();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'row-btn remove-btn';
      removeBtn.disabled = state.cities.length <= 1;
      removeBtn.setAttribute('aria-label', `${t('removeCity')}: ${cityName(tz)}`);
      removeBtn.append(makeSvgIcon(ICON_CLOSE, 16));
      removeBtn.addEventListener('click', () => {
        if (state.cities.length <= 1) return;
        const prev = cloneState();
        const removedLabel = cityName(tz);
        state.cities = state.cities.filter(c => c !== tz);
        if (state.homeTz === tz) state.homeTz = state.cities[0];
        persistState();
        renderAll();
        showToast(t('cityRemovedToast', { city: removedLabel }), {
          onUndo: () => {
            state = prev;
            persistState();
            renderAll();
            hideToast();
          }
        });
      });

      actions.append(homeBtn, upBtn, downBtn, removeBtn);
      foot.append(status, actions);
      row.append(meta, foot, trackWrap);
      listEl.append(row);
    });
  }

  // Invite preview
  const preview = document.getElementById('invitePreview');
  if (preview) preview.textContent = buildInviteText();
}

// --- Add City dialog ---
function toggleCityInList(tz) {
  if (!isValidTimeZone(tz)) return;
  if (state.cities.includes(tz)) {
    if (state.cities.length <= 1) return;
    const prev = cloneState();
    state.cities = state.cities.filter(c => c !== tz);
    if (state.homeTz === tz) state.homeTz = state.cities[0];
    persistState();
    renderAll();
    renderCityDialog();
    showToast(t('cityRemovedToast', { city: cityName(tz) }), {
      onUndo: () => {
        state = prev;
        persistState();
        renderAll();
        if (document.getElementById('cityDialog')?.open) renderCityDialog();
        hideToast();
      }
    });
  } else {
    state.cities = [...state.cities, tz];
    persistState();
    renderAll();
    renderCityDialog();
    showToast(t('cityAddedToast', { city: cityName(tz) }));
  }
}

function renderCityDialog() {
  if (!lastSearchCatalog) lastSearchCatalog = getAllSearchableCities();
  const query = (document.getElementById('citySearch')?.value || '').trim().toLowerCase();
  const startUtc = zonedToUtcMs(state.date, state.startMin, state.homeTz);

  const popEl = document.getElementById('popularChips');
  if (popEl) {
    popEl.replaceChildren();
    for (const tz of POPULAR_CITY_IDS) {
      if (!isValidTimeZone(tz)) continue;
      const added = state.cities.includes(tz);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pop-chip' + (added ? ' added' : '');
      chip.textContent = (added ? '✓ ' : '+ ') + cityName(tz);
      chip.addEventListener('click', () => toggleCityInList(tz));
      popEl.append(chip);
    }
  }

  const resultsEl = document.getElementById('cityResults');
  if (!resultsEl) return;
  resultsEl.replaceChildren();

  const matches = lastSearchCatalog.filter(c => {
    if (!query) return true;
    const hay = `${c.en} ${c.zh} ${c.countryEn} ${c.countryZh} ${c.code} ${c.id} ${c.aliases}`.toLowerCase();
    return hay.includes(query);
  }).slice(0, 60);

  if (!matches.length) {
    const empty = document.createElement('li');
    empty.style.padding = '16px 6px';
    empty.style.color = 'var(--muted)';
    empty.textContent = t('cityNoResults');
    resultsEl.append(empty);
    return;
  }

  for (const c of matches) {
    const added = state.cities.includes(c.id);
    const li = document.createElement('li');
    li.className = 'city-result-item';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'city-result-btn' + (added ? ' added' : '');

    const left = document.createElement('span');
    left.className = 'cr-left';
    const title = document.createElement('span');
    title.className = 'cr-title';
    title.textContent = currentLang === 'zh-TW' ? c.zh : c.en;
    const sub = document.createElement('span');
    sub.className = 'cr-sub';
    const altName = currentLang === 'zh-TW' ? c.en : c.countryEn;
    sub.textContent = `${altName} · ${c.id}`;
    left.append(title, sub);

    const right = document.createElement('span');
    right.className = 'cr-right';
    const p = zonedParts(startUtc, c.id);
    const off = formatUtcOffset(getOffsetMinutes(startUtc, c.id));
    const timeSpan = document.createElement('span');
    timeSpan.className = 'cr-time';
    timeSpan.textContent = `${formatShortTime(p.hour, p.minute, state.clock24)} · ${off}`;
    right.append(timeSpan);
    if (added) {
      const badge = document.createElement('span');
      badge.className = 'cr-badge';
      badge.textContent = `✓ ${t('cityAdded')}`;
      right.append(badge);
    }

    btn.append(left, right);
    btn.addEventListener('click', () => toggleCityInList(c.id));
    li.append(btn);
    resultsEl.append(li);
  }
}

// --- Language switching ---
function setLanguage(choice) {
  if (choice === 'auto') {
    manualLang = null;
    removeStorage(LANG_KEY);
    currentLang = detectLanguage(navigator.languages, navigator.language);
  } else if (Object.hasOwn(messages, choice)) {
    manualLang = choice;
    writeStorage(LANG_KEY, choice);
    currentLang = choice;
  }
  applyLanguageChrome();
  renderAll();
  if (document.getElementById('cityDialog')?.open) renderCityDialog();
}

// --- Event wiring ---
function init() {
  currentLang = resolveInitialLanguage();
  populateWorkHourSelects();
  applyLanguageChrome();

  // If brand-new session with no saved state or share URL, snap to the highest-ranked slot!
  if (!fromShare && !readStorage(STORAGE_KEY)) {
    const initAnalysis = computeSlotAnalysis();
    if (initAnalysis.bestStartMin !== null) {
      state.startMin = initAnalysis.bestStartMin;
    }
  }
  renderAll();

  // Error banner reset button (resets state cleanly without forcing a reload)
  document.getElementById('errorResetBtn')?.addEventListener('click', () => {
    removeStorage(STORAGE_KEY);
    state = buildDefaultState();
    const initAnalysis = computeSlotAnalysis();
    if (initAnalysis.bestStartMin !== null) state.startMin = initAnalysis.bestStartMin;
    meetingTitle = '';
    const titleEl = document.getElementById('meetingTitle');
    if (titleEl) titleEl.value = '';
    const banner = document.getElementById('errorBanner');
    if (banner) banner.hidden = true;
    renderAll();
    showToast(t('resetDone'));
  });

  // Language controls
  document.getElementById('langQuick')?.addEventListener('click', () => {
    setLanguage(currentLang === 'zh-TW' ? 'en' : 'zh-TW');
  });
  document.getElementById('language')?.addEventListener('change', e => {
    setLanguage(e.target.value);
  });

  // Help dialog
  const helpDialog = document.getElementById('helpDialog');
  document.getElementById('help')?.addEventListener('click', () => {
    helpDialog?.showModal();
  });

  // City dialog
  const cityDialog = document.getElementById('cityDialog');
  document.getElementById('addCityBtn')?.addEventListener('click', () => {
    const search = document.getElementById('citySearch');
    if (search) search.value = '';
    renderCityDialog();
    cityDialog?.showModal();
    setTimeout(() => search?.focus(), 40);
  });
  document.getElementById('citySearch')?.addEventListener('input', renderCityDialog);

  // Date & duration & clock format
  document.getElementById('prevDay')?.addEventListener('click', () => {
    state.date = shiftDateString(state.date, -1);
    persistState();
    renderAll();
  });
  document.getElementById('nextDay')?.addEventListener('click', () => {
    state.date = shiftDateString(state.date, 1);
    persistState();
    renderAll();
  });
  document.getElementById('todayBtn')?.addEventListener('click', () => {
    state.date = todayDateString(state.homeTz);
    persistState();
    renderAll();
  });
  document.getElementById('meetingDate')?.addEventListener('change', e => {
    if (parseDateString(e.target.value)) {
      state.date = e.target.value;
      persistState();
      renderAll();
    } else {
      e.target.value = state.date;
    }
  });
  document.getElementById('durationSelect')?.addEventListener('change', e => {
    const v = Number(e.target.value);
    if (ALLOWED_DURATIONS.includes(v)) {
      state.duration = v;
      persistState();
      renderAll();
    }
  });
  document.getElementById('formatToggle')?.addEventListener('click', () => {
    state.clock24 = !state.clock24;
    persistState();
    renderAll();
  });

  // Scrubber slider
  document.getElementById('timeSlider')?.addEventListener('input', e => {
    const idx = Math.max(0, Math.min(47, Number(e.target.value)));
    state.startMin = idx * 30;
    persistState();
    renderAll();
  });

  // Meeting title (kept ephemeral in memory, never saved in share link)
  document.getElementById('meetingTitle')?.addEventListener('input', e => {
    meetingTitle = e.target.value;
    const preview = document.getElementById('invitePreview');
    if (preview) preview.textContent = buildInviteText();
  });

  // Invite actions
  document.getElementById('copyInviteBtn')?.addEventListener('click', async () => {
    const ok = await copyTextSafe(buildInviteText(), document.getElementById('invitePreview'));
    showToast(ok ? t('copiedInvite') : t('copyFailed'));
  });
  document.getElementById('copyShareBtn')?.addEventListener('click', async () => {
    const ok = await copyTextSafe(buildSharePayload(), document.getElementById('invitePreview'));
    showToast(ok ? t('copiedShare') : t('copyFailed'));
  });
  document.getElementById('exportIcsBtn')?.addEventListener('click', exportIcs);

  // Working hours prefs
  document.getElementById('workStart')?.addEventListener('change', e => {
    const v = Number(e.target.value);
    if (Number.isInteger(v) && v >= 0 && v <= 22) {
      state.workStart = v;
      if (state.workEnd <= state.workStart) state.workEnd = Math.min(24, state.workStart + 1);
      persistState();
      renderAll();
    }
  });
  document.getElementById('workEnd')?.addEventListener('change', e => {
    const v = Number(e.target.value);
    if (Number.isInteger(v) && v >= 1 && v <= 24) {
      state.workEnd = v;
      if (state.workStart >= state.workEnd) state.workStart = Math.max(0, state.workEnd - 1);
      persistState();
      renderAll();
    }
  });

  // JSON Backup / Import / Reset
  document.getElementById('exportJsonBtn')?.addEventListener('click', () => {
    const payload = JSON.stringify({
      app: 'world-meet',
      exportedAt: new Date().toISOString(),
      ...state
    }, null, 2) + '\n';
    downloadBlob(payload, `world-meet-backup-${state.date}.json`, 'application/json');
    showToast(t('backupExported'));
  });

  const importInput = document.getElementById('importJsonInput');
  document.getElementById('importJsonBtn')?.addEventListener('click', () => {
    if (importInput) {
      importInput.value = '';
      importInput.click();
    }
  });
  importInput?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.cities) || !parsed.cities.some(isValidTimeZone)) {
        throw Error('Invalid backup');
      }
      const prev = cloneState();
      state = sanitizeState(parsed);
      persistState();
      renderAll();
      showToast(t('backupImported'), {
        onUndo: () => {
          state = prev;
          persistState();
          renderAll();
          hideToast();
        }
      });
    } catch {
      showToast(t('backupInvalid'));
    }
  });

  document.getElementById('resetDefaultsBtn')?.addEventListener('click', () => {
    const prev = cloneState();
    state = buildDefaultState();
    const initAnalysis = computeSlotAnalysis();
    if (initAnalysis.bestStartMin !== null) state.startMin = initAnalysis.bestStartMin;
    meetingTitle = '';
    const titleEl = document.getElementById('meetingTitle');
    if (titleEl) titleEl.value = '';
    persistState();
    renderAll();
    showToast(t('resetDone'), {
      onUndo: () => {
        state = prev;
        persistState();
        renderAll();
        hideToast();
      }
    });
  });

  // Toast undo button
  document.getElementById('toastUndo')?.addEventListener('click', () => {
    if (typeof undoAction === 'function') {
      const fn = undoAction;
      undoAction = null;
      fn();
    }
  });

  // Global keyboard shortcuts ('?' opens help)
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === '?' && helpDialog && !helpDialog.open) {
      e.preventDefault();
      helpDialog.showModal();
    }
  });

  // Sync hash changes (e.g. pasting a different share link in address bar)
  window.addEventListener('hashchange', () => {
    const shared = parseHashState();
    if (shared) {
      state = shared;
      renderAll();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
