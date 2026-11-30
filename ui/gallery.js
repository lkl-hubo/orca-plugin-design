import { createGalleryTransport, applyThemeScheme, extractThemeScheme } from './transport.js';

const transport = createGalleryTransport();

const C2_FALLBACK_STR = {
  zh: {
    works: '作品',
    searchPlaceholder: '搜索作品 (/)',
    search: '搜索作品',
    clearSearch: '清除搜索',
    sortFilter: '排序和筛选',
    switchView: '切换视图',
    refresh: '刷新列表',
    typesBtn: '类型管理',
    new: '新建',
    examples: '官方示例',
    workflows: '工作流',
    allWorks: '全部作品',
    allWorksCount: '全部作品 ({count})',
    language: '切换语言',
    languageButton: 'EN',
    humanizeBtn: '去 AI 味',
    voiceBtn: '语气档案',
    groupByColumn: '按专栏分组',
    flatView: '全部平铺',
    newColumn: '+ 新建专栏',
    unknownError: '未知错误',
    openedInBrowserTab: '✓ 已在工作区浏览器标签页打开',
    openExternalFallback: '在外部浏览器打开 ↗',
    openExternalFailedTitle: '无法在工作区标签页打开',
    legacyStaticHtmlHint: '检测到此作品包含静态 HTML，可在系统浏览器中只读查看，或交给 Agent 无损升级。',
    legacyOpenBrowser: '在浏览器中打开 ↗',
    examplePointsTitle: '示例要点',
    retryLoad: '重试加载',
  },
  en: {
    works: 'Projects',
    searchPlaceholder: 'Search projects (/)',
    search: 'Search projects',
    clearSearch: 'Clear search',
    sortFilter: 'Sort and filter',
    switchView: 'Switch view',
    refresh: 'Refresh list',
    typesBtn: 'Types',
    new: 'Create',
    examples: 'Official examples',
    workflows: 'Workflows',
    allWorks: 'All projects',
    allWorksCount: 'All projects ({count})',
    language: 'Switch language',
    languageButton: '中',
    humanizeBtn: 'Humanize',
    voiceBtn: 'Voice Profile',
    groupByColumn: 'Group by column',
    flatView: 'All flat',
    newColumn: '+ New column',
    unknownError: 'Unknown error',
    openedInBrowserTab: '✓ Opened in workspace browser tab',
    openExternalFallback: 'Open in external browser ↗',
    openExternalFailedTitle: 'Could not open workspace tab',
    legacyStaticHtmlHint: 'Static HTML detected. You can open it in an external browser or ask Agent to upgrade.',
    legacyOpenBrowser: 'Open in browser ↗',
    examplePointsTitle: 'Highlights',
    retryLoad: 'Retry',
  },
};

let STR = {
  zh: { ...C2_FALLBACK_STR.zh },
  en: { ...C2_FALLBACK_STR.en },
};
let TINTS = {};
let SKILLS_CONFIG = [];
let SKILL_MAP = {};
let RECIPES = [];
let OFFICIAL_EXAMPLES = [];
let EXAMPLE_TEMPLATES = {};
let VOICE_PROFILE_TEMPLATE = '';

function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writePreference(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

let lang = (() => {
  const req = new URLSearchParams(location.search).get('lang');
  const saved = readPreference('ps_lang');
  return (req === 'zh' || req === 'en') ? req : (saved === 'zh' || saved === 'en') ? saved : 'zh';
})();

function locale() {
  return lang === 'en' ? 'en' : 'zh-CN';
}

function t(key, values = {}) {
  const dict = STR[lang] || STR.zh;
  const text = dict[key] ?? STR.zh[key] ?? C2_FALLBACK_STR[lang]?.[key] ?? C2_FALLBACK_STR.zh[key] ?? key;
  return String(text).replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match));
}

function skillText(id, field) {
  return (STR[lang] && STR[lang]['skill.' + id + '.' + field])
    ?? (STR.zh && STR.zh['skill.' + id + '.' + field])
    ?? id;
}

function exampleText(example, field) {
  return (STR[lang] && STR[lang]['example.' + example.id + '.' + field])
    ?? example[field]
    ?? '';
}

function recipeText(recipe, field) {
  return (STR[lang] && STR[lang]['recipe.' + recipe.id + '.' + field])
    ?? recipe[field]
    ?? '';
}

const SVG_ICONS = {
  grid: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg>',
  list: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M5.75 4h7.75M5.75 8h7.75M5.75 12h7.75"/><path d="M2.5 4h.01M2.5 8h.01M2.5 12h.01" stroke-width="1.8"/></svg>',
  pin: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M9.75 2.25 13.75 6.25M10.75 3.25 7 6.25 4.5 6.5 9.5 11.5 9.75 9 12.75 5.25M7 9l-4 4"/></svg>',
  pinFilled: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M9.75 2.25 13.75 6.25M10.75 3.25 7 6.25 4.5 6.5 9.5 11.5 9.75 9 12.75 5.25M7 9l-4 4"/></svg>',
  more: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><circle cx="3.5" cy="8" r=".8"/><circle cx="8" cy="8" r=".8"/><circle cx="12.5" cy="8" r=".8"/></svg>',
  rename: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M10.5 3 13 5.5 5.5 13 2.5 13.5 3 10.5 10.5 3Z"/></svg>',
  copy: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M6.75 9.25a2.5 2.5 0 0 0 3.54 0l2.25-2.25a2.5 2.5 0 0 0-3.54-3.54L8.25 4.2M9.25 6.75a2.5 2.5 0 0 0-3.54 0L3.46 9a2.5 2.5 0 0 0 3.54 3.54l.75-.75"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.75 4.25h10.5M6.25 4.25V3a.75.75 0 0 1 .75-.75h2a.75.75 0 0 1 .75.75v1.25M4 4.25l.6 8.6a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9l.6-8.6M6.75 7v4M9.25 7v4"/></svg>',
  tick: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m3 8.5 3.25 3.25L13 4.75"/></svg>',
  chevron: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.3"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>',
  info: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><path d="M8 7.5v3.25M8 5.25h.01"/></svg>',
};

function typeIconSvg(skill, size = 18) {
  const p = 'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  let inner = '';
  switch (skill) {
    case 'slides': case 'claude-slides':
      inner = '<path d="M2.75 3.5h14.5M4 3.5v8.25a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V3.5M7.25 16.75 10 12.75l2.75 4" ' + p + '/>'; break;
    case 'design': case 'claude-design':
      inner = '<path d="M10 2.75a7.25 7.25 0 1 0 0 14.5c1.1 0 1.75-.8 1.75-1.7 0-.5-.2-.9-.45-1.25-.25-.35-.45-.7-.45-1.15 0-.95.75-1.65 1.7-1.65h1.6a3.1 3.1 0 0 0 3.1-3.1c0-3.1-3.2-5.65-7.25-5.65Z" ' + p + '/><circle cx="6.4" cy="9.4" r=".9" fill="currentColor"/><circle cx="8.8" cy="6.3" r=".9" fill="currentColor"/><circle cx="12.5" cy="6.8" r=".9" fill="currentColor"/>'; break;
    case 'design-system': case 'claude-design-system':
      inner = '<circle cx="6.5" cy="6.5" r="3.25" ' + p + '/><circle cx="13.5" cy="6.5" r="3.25" ' + p + '/><circle cx="10" cy="13" r="3.25" ' + p + '/>'; break;
    case 'whiteboard':
      inner = '<rect x="2.75" y="3.25" width="14.5" height="11.5" rx="2" ' + p + '/><path d="M6 17h8M6.5 8.5l2.5 2 4.5-4" ' + p + '/>'; break;
    case 'sheets':
      inner = '<rect x="3" y="3" width="14" height="14" rx="2" ' + p + '/><path d="M3 7.5h14M3 12h14M8 7.5V17M13 7.5V17" ' + p + '/>'; break;
    case 'data': case 'claude-dashboard':
      inner = '<rect x="2.75" y="10" width="4.5" height="7.25" rx="1" ' + p + '/><rect x="7.75" y="2.75" width="4.5" height="14.5" rx="1" ' + p + '/><rect x="12.75" y="7" width="4.5" height="10.25" rx="1" ' + p + '/>'; break;
    case 'docs':
      inner = '<path d="M5 2.75h7.5L16 6.25v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13.5a1 1 0 0 1 1-1Z" ' + p + '/><path d="M7 9.5h6M7 13h4" ' + p + '/>'; break;
    case 'motion': case 'claude-motion':
      inner = '<rect x="2.75" y="4" width="14.5" height="12" rx="2" ' + p + '/><path d="m8.5 7.75 4 2.25-4 2.25v-4.5Z" ' + p + '/>'; break;
    case 'page':
      inner = '<rect x="2.75" y="3.5" width="14.5" height="13" rx="2" ' + p + '/><path d="M2.75 7.25h14.5M8.5 11l-2 2 2 2M11.5 11l2 2-2 2" ' + p + '/>'; break;
    case 'social-cards':
      inner = '<rect x="3" y="3.5" width="9.5" height="12.5" rx="1.75" ' + p + '/><path d="M14.5 5.5v9.5a1.5 1.5 0 0 1-1.5 1.5H7.5M5.5 7.5h4.5M5.5 10.5h3" ' + p + '/>'; break;
    case 'long-page':
      inner = '<rect x="4" y="2.75" width="12" height="14.5" rx="1.75" ' + p + '/><path d="M7 6.5h6M7 9.5h6M7 12.5h4" ' + p + '/>'; break;
    default:
      inner = '<polygon points="10,2.5 16.5,6.5 16.5,13.5 10,17.5 3.5,13.5 3.5,6.5" ' + p + '/>';
  }
  return '<svg viewBox="0 0 20 20" width="' + size + '" height="' + size + '" fill="none" style="display:block;flex:none">' + inner + '</svg>';
}

function drawnHtml(skill, title) {
  const escTitle = esc(title);
  switch (skill) {
    case 'slides': return '<div class="bda-slide"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-line"></div></div>';
    case 'design': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-boards"><div class="bda-board"></div><div class="bda-board"></div></div></div>';
    case 'design-system': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-swatches"><span class="bda-swatch"></span><span class="bda-swatch"></span><span class="bda-swatch"></span></div></div>';
    case 'data': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-kpis"><span class="bda-kpi"></span><span class="bda-kpi"></span></div></div>';
    case 'motion': return '<div class="bda-film"><div class="bda-film-title">' + escTitle + '</div><svg viewBox="0 0 20 20" width="22" height="22" style="display:block;margin:auto"><path d="M7 5.5v9l7.5-4.5L7 5.5Z" fill="currentColor"/></svg><div class="bda-film-bar"></div></div>';
    case 'sheets': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-kpis"><span class="bda-kpi"></span><span class="bda-kpi"></span><span class="bda-kpi"></span></div></div>';
    case 'whiteboard': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-boards"><div class="bda-board"></div><div class="bda-board"></div></div></div>';
    case 'docs': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-line" style="width:72%"></div></div>';
    case 'social-cards': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-boards"><div class="bda-board"></div><div class="bda-board"></div><div class="bda-board"></div></div></div>';
    case 'long-page': return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-line" style="width:86%"></div></div>';
    default: return '<div class="bda-paper"><div class="bda-paper-title">' + escTitle + '</div><div class="bda-line"></div></div>';
  }
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function ago(iso) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return '';
  const seconds = Math.round((then - Date.now()) / 1000);
  if (seconds > -60) return t('justOpened');
  const steps = [['minute', 60], ['hour', 3600], ['day', 86400], ['week', 604800], ['month', 2629800], ['year', 31557600]];
  let unit = 'minute', size = 60;
  for (const [u, s] of steps) if (-seconds >= s) [unit, size] = [u, s];
  let time;
  try {
    time = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(Math.round(seconds / size), unit);
  } catch {
    const unitKey = unit === 'week' ? 'weekUnit' : unit === 'month' ? 'monthUnit' : unit;
    time = t('relativeFallback', { count: Math.abs(Math.round(seconds / size)), unit: t(unitKey) });
  }
  return t('openedRelative', { time });
}

function localizedMeta(item) {
  const match = /^(\d+) /.exec(item.meta || '');
  const keys = {
    design: 'boards',
    slides: 'pages',
    motion: 'scenes',
    'design-system': 'components',
    data: 'sheets',
    whiteboard: 'elements',
    sheets: 'worksheets',
    docs: 'tabs',
    'social-cards': 'cardsMeta',
    'long-page': 'sectionsMeta',
  };
  if (match && keys[item.skill]) return t(keys[item.skill], { count: match[1] });
  if (item.skill === 'data' && item.meta) return t('dashboard');
  if (item.skill === 'whiteboard' && item.meta) return t('whiteboard');
  if (item.skill === 'page' && item.meta) return t('freePage');
  return item.meta || '';
}

function toFileUrl(root, rel = '') {
  const norm = String(root || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const joined = rel ? `${norm}/${rel.replace(/^\/+/, '')}` : norm;
  if (!joined) return '';
  if (/^[A-Za-z]:\//.test(joined)) return 'file:///' + encodeURI(joined);
  return 'file://' + encodeURI(joined.startsWith('/') ? joined : '/' + joined);
}

const thumbCache = new Map();

const state = {
  artifacts: [],
  columns: [],
  types: [],
  runtime: null,
  voiceExists: false,
  loadedOnce: false,
  workspaceName: '',
  workspaceRoot: '',
  workspaceError: '',
  search: '',
  viewMode: readPreference('ps_view_mode') || 'grid',
  groupByColumn: readPreference('ps_group_by_column') !== '0',
  collapsedCols: new Set((() => { try { return JSON.parse(readPreference('ps_collapsed_cols') || '[]'); } catch { return []; } })()),
  filters: { sort: 'opened', types: [], date: 'any', sharing: 'any', pinned: false, column: 'all' },
  openingRoot: null,
};

let pendingWaitItem = null;
let runtimeWaitOpen = false;
let reloadAttempts = 0;

async function copyText(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function showToast(msg, undoTrashId) {
  const toast = document.getElementById('toast');
  toast.innerHTML = '<span style="display:inline-flex;align-items:center">' + SVG_ICONS.info + '</span><span>' + esc(msg) + '</span>' +
    (undoTrashId ? ('<button type="button" class="bda-toast-undo" id="toastUndoBtn">' + esc(t('undo')) + '</button>') : '') +
    '<button type="button" class="bda-toast-close" id="toastCloseBtn">✕</button>';
  toast.className = 'bda-toast';
  document.getElementById('toastCloseBtn').onclick = () => { toast.className = 'hidden'; };
  if (undoTrashId) {
    document.getElementById('toastUndoBtn').onclick = async () => {
      toast.className = 'hidden';
      const r = await transport.restore({ id: undoTrashId });
      showToast(r?.ok ? t('restored') : t('restoreFailed') + (r?.error || ''));
      if (r?.ok) await reload();
    };
  }
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.className = 'hidden'; }, undoTrashId ? 10000 : 3500);
}

function closeDialog() {
  const s = document.getElementById('dialogScrim');
  s.className = 'bda-scrim hidden';
  s.innerHTML = '';
  if (runtimeWaitOpen) {
    runtimeWaitOpen = false;
    pendingWaitItem = null;
  }
}

function openDialog(html) {
  runtimeWaitOpen = false;
  const s = document.getElementById('dialogScrim');
  s.innerHTML = '<div class="bda-dialog">' + html + '</div>';
  s.className = 'bda-scrim';
  s.onclick = (e) => { if (e.target === s) closeDialog(); };
}

function closeMenu() {
  document.getElementById('menuLayer').innerHTML = '';
  document.querySelectorAll('.bda-item[data-menu="true"]').forEach(el => el.removeAttribute('data-menu'));
}

window.addEventListener('click', (e) => {
  if (!e.target.closest('.bda-menu') && !e.target.closest('.bda-tool') && !e.target.closest('.bda-act')) closeMenu();
});

function matchesNonSearchFilters(item) {
  if (state.filters.pinned && !item.pinned) return false;
  if (state.filters.types.length && !state.filters.types.includes(item.skill)) return false;
  if (state.filters.column && state.filters.column !== 'all') {
    if (state.filters.column === 'grouped' && !item.seriesId) return false;
    if (state.filters.column === 'ungrouped' && item.seriesId) return false;
    if (state.filters.column.startsWith('col:') && item.seriesId !== state.filters.column.slice(4)) return false;
  }
  if (state.filters.sharing !== 'any') {
    if (state.filters.sharing === 'shared' && !item.shared) return false;
    if (state.filters.sharing === 'private' && item.shared) return false;
  }
  if (state.filters.date !== 'any') {
    const then = Date.parse(item.openedAt);
    if (!Number.isFinite(then)) return false;
    const now = Date.now(), day = new Date(now), today = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime(), DAY = 86400000;
    if (state.filters.date === 'today' && then < today) return false;
    if (state.filters.date === 'yesterday' && (then < today - DAY || then >= today)) return false;
    if (state.filters.date === 'week' && then < now - 7 * DAY) return false;
    if (state.filters.date === 'month' && then < now - 30 * DAY) return false;
  }
  return true;
}

function matchesSearch(item) {
  const q = state.search.trim().toLowerCase();
  if (!q) return true;
  const label = SKILL_MAP[item.skill]
    ? (skillText(item.skill, 'name') + ' ' + (SKILL_MAP[item.skill].nameEn || ''))
    : (item.typeTitle || item.skill);
  const hay = (item.title + ' ' + (item.tail || '') + ' ' + item.skill + ' ' + label + ' ' + (item.columnName || '') + ' ' + (item.note || '')).toLowerCase();
  return hay.includes(q);
}

function matchesFilter(item) {
  return matchesNonSearchFilters(item) && matchesSearch(item);
}

function sortArtifactItems(list) {
  const sort = state.filters.sort;
  list.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (sort === 'name') return a.title.localeCompare(b.title, locale());
    const key = sort === 'updated' ? 'updatedAt' : (sort === 'created' ? 'firstOpenedAt' : 'openedAt');
    return (b[key] || '').localeCompare(a[key] || '');
  });
  return list;
}

function getSortedList() {
  return sortArtifactItems(state.artifacts.filter(matchesFilter));
}

function isFilterActive() {
  return state.filters.sort !== 'opened'
    || state.filters.types.length > 0
    || state.filters.date !== 'any'
    || state.filters.sharing !== 'any'
    || state.filters.pinned
    || (state.filters.column && state.filters.column !== 'all');
}

function renderTiles() {
  const customEnabled = (state.types || []).filter(tp => !tp.builtin && tp.enabled !== false);
  const allTiles = [
    ...SKILLS_CONFIG.map(s => ({ id: s.id, name: skillText(s.id, 'name'), tint: s.tint, selfBuilt: false })),
    ...customEnabled.map(c => ({
      id: c.id,
      name: (lang === 'en' && c.nameEn) ? c.nameEn : (c.name || c.title || c.id),
      tint: c.tint || (c.id === 'social-cards' ? '#e8703a' : (c.id === 'long-page' ? '#2563eb' : '#6366f1')),
      selfBuilt: Boolean(c.selfBuilt || c.scope === 'extra'),
    })),
  ];
  document.getElementById('tiles').innerHTML = allTiles.map(s =>
    '<li style="--bda-tint:' + esc(s.tint) + '">' +
    '<button type="button" class="bda-tile" data-skill="' + esc(s.id) + '">' +
    '<span class="bda-tile-art"><svg class="bda-tile-squiggle" viewBox="0 0 140 100" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="0 3.2" stroke-linecap="round"><path d="M4 84C20 16 42 98 62 42s38 58 74-28"/><path d="M6 88C24 22 44 104 66 46s36 56 72-26"/></svg>' +
    (s.selfBuilt ? ('<span class="bda-tile-badge">' + esc(t('selfBuiltBadge')) + '</span>') : '') +
    typeIconSvg(s.id, 34) + '</span>' +
    '<span class="bda-tile-label">' + esc(s.name) + '</span>' +
    '</button></li>'
  ).join('');
}

function renderCardsHtml(items) {
  return '<ul class="bda-grid">' + items.map(it => {
    const isOpening = state.openingRoot === it.root;
    const tint = it.typeMissing ? '#71717a' : (TINTS[it.skill] || '#6366f1');
    const badge = it.missing ? ('<span class="bda-missing-badge">' + esc(t('missing')) + '</span>')
      : it.typeMissing ? ('<span class="bda-warn-badge">' + esc(t('typeMissingBadge')) + ' (' + esc(it.skill) + ')</span>')
      : it.typeDisabled ? ('<span class="bda-warn-badge">' + esc(t('typeDisabledBadge')) + '</span>') : '';
    const issueBadge = it.issueNumber ? ('<span class="bda-issue-badge">#' + esc(it.issueNumber) + '</span>') : '';
    const cachedThumb = it.thumb ? thumbCache.get(it.root) : '';
    return '<li class="bda-item' + (it.missing ? ' bda-missing' : '') + '" data-root="' + esc(it.root) + '" data-skill="' + esc(it.skill) + '" style="--bda-tint:' + esc(tint) + '">' +
      '<button type="button" class="bda-card" data-act="open" ' + ((isOpening || it.missing) ? 'disabled' : '') + '>' +
      '<span class="bda-preview"><span class="bda-sheet">' + drawnHtml(it.skill, it.title) + '</span>' +
      (cachedThumb ? '<img class="bda-thumb" src="' + esc(cachedThumb) + '" alt="">' : '') +
      badge +
      (isOpening ? ('<span class="bda-busy"><span class="bda-spinner"></span>' + esc(t('opening')) + '</span>') : '') +
      '</span><span class="bda-info"><span class="bda-glyph">' + typeIconSvg(it.typeMissing ? '__unknown__' : it.skill, 18) + '</span>' +
      '<span class="bda-text"><span class="bda-name-row">' + issueBadge + '<span class="bda-name" title="' + esc(it.title) + '">' + esc(it.title) + '</span></span>' +
      '<span class="bda-meta">' + esc(localizedMeta(it) ? localizedMeta(it) + ' · ' : '') + esc(ago(it.openedAt)) + (it.note ? ' · ' + esc(it.note) : '') + '</span>' +
      '</span></span></button>' +
      '<div class="bda-actions"><button type="button" class="bda-act" data-act="more" title="' + esc(t('more')) + '">' + SVG_ICONS.more + '</button>' +
      '<button type="button" class="bda-act" data-act="pin" data-on="' + Boolean(it.pinned) + '" title="' + esc(it.pinned ? t('unpin') : t('pin')) + '">' +
      (it.pinned ? SVG_ICONS.pinFilled : SVG_ICONS.pin) + '</button></div></li>';
  }).join('') + '</ul>';
}

function renderRowsHtml(items) {
  return '<ul class="bda-list">' + items.map(it => {
    const isOpening = state.openingRoot === it.root;
    const tint = it.typeMissing ? '#71717a' : (TINTS[it.skill] || '#6366f1');
    const issueBadge = it.issueNumber ? ('<span class="bda-issue-badge">#' + esc(it.issueNumber) + '</span>') : '';
    return '<li class="bda-item' + (it.missing ? ' bda-missing' : '') + '" data-root="' + esc(it.root) + '" data-skill="' + esc(it.skill) + '" style="--bda-tint:' + esc(tint) + '">' +
      '<button type="button" class="bda-row" data-act="open" ' + ((isOpening || it.missing) ? 'disabled' : '') + '>' +
      '<span class="bda-glyph">' + (isOpening ? '<span class="bda-spinner"></span>' : typeIconSvg(it.typeMissing ? '__unknown__' : it.skill, 18)) + '</span>' +
      issueBadge +
      '<span class="bda-name">' + esc(it.title) + (it.missing ? ' [' + esc(t('missing')) + ']' : '') + (it.typeMissing ? ' [' + esc(t('typeMissingBadge')) + ']' : '') + '</span>' +
      '<span class="bda-meta">' + esc(localizedMeta(it) ? localizedMeta(it) + ' · ' : '') + esc(ago(it.openedAt)) + '</span>' +
      '</button><div class="bda-row-tools">' +
      '<button type="button" class="bda-act" data-act="pin" data-on="' + Boolean(it.pinned) + '">' + (it.pinned ? SVG_ICONS.pinFilled : SVG_ICONS.pin) + '</button>' +
      '<button type="button" class="bda-act" data-act="more">' + SVG_ICONS.more + '</button></div></li>';
  }).join('') + '</ul>';
}

function applyThumbToDom(root, dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return;
  const items = document.querySelectorAll('#container .bda-item');
  for (const el of items) {
    if (el.getAttribute('data-root') !== root) continue;
    const preview = el.querySelector('.bda-preview');
    if (!preview) continue;
    let img = preview.querySelector('.bda-thumb');
    if (!img) {
      img = document.createElement('img');
      img.className = 'bda-thumb';
      img.alt = '';
      const sheet = preview.querySelector('.bda-sheet');
      if (sheet && sheet.nextSibling) preview.insertBefore(img, sheet.nextSibling);
      else preview.appendChild(img);
    }
    if (img.src !== dataUrl) img.src = dataUrl;
  }
}

async function fetchMissingThumbs() {
  const roots = state.artifacts
    .filter(it => it.thumb === true && !it.missing && !thumbCache.has(it.root))
    .map(it => it.root);
  if (!roots.length) return;
  const BATCH_SIZE = 60;
  for (let i = 0; i < roots.length; i += BATCH_SIZE) {
    const batch = roots.slice(i, i + BATCH_SIZE);
    try {
      const res = await transport.thumbs(batch);
      const thumbs = res?.thumbs;
      if (!thumbs || typeof thumbs !== 'object') continue;
      for (const [root, dataUrl] of Object.entries(thumbs)) {
        if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
          thumbCache.set(root, dataUrl);
          applyThumbToDom(root, dataUrl);
        }
      }
    } catch {
      // 忽略单批缩略图加载错误，保留 CSS/SVG 封面
    }
  }
}

function renderItems() {
  if (!state.loadedOnce) return;
  const container = document.getElementById('container');
  const isGrid = state.viewMode === 'grid';
  document.getElementById('viewModeIcon').innerHTML = isGrid ? SVG_ICONS.list : SVG_ICONS.grid;
  document.getElementById('viewModeBtn').title = isGrid ? t('listView') : t('gridView');
  document.getElementById('filterBtn').setAttribute('data-active', isFilterActive() ? 'true' : 'false');

  const hasColumns = Array.isArray(state.columns) && state.columns.length > 0;
  const groupBtn = document.getElementById('groupModeBtn');
  if (hasColumns) {
    groupBtn.classList.remove('hidden');
    groupBtn.textContent = state.groupByColumn ? t('groupByColumn') : t('flatView');
    groupBtn.setAttribute('data-active', state.groupByColumn ? 'true' : 'false');
  } else {
    groupBtn.classList.add('hidden');
  }

  const renderEmpty = () => {
    container.innerHTML = '<div class="bda-empty">' + SVG_ICONS.info +
      '<h2>' + esc(state.search || isFilterActive() ? t('noMatches') : t('noWorks')) + '</h2>' +
      '<p>' + esc(state.search || isFilterActive() ? t('clearHint') : t('emptyHint')) + '</p>' +
      (isFilterActive() ? ('<button type="button" class="bda-btn" id="clearFilterBtn">' + esc(t('clearFilters')) + '</button>') : '') + '</div>';
    if (document.getElementById('clearFilterBtn')) {
      document.getElementById('clearFilterBtn').onclick = () => {
        state.filters = { sort: 'opened', types: [], date: 'any', sharing: 'any', pinned: false, column: 'all' };
        state.search = '';
        document.getElementById('q').value = '';
        document.getElementById('clearSearch').className = 'hidden';
        renderItems();
      };
    }
  };

  if (!hasColumns || !state.groupByColumn) {
    const items = getSortedList();
    document.getElementById('listHeading').textContent = t('allWorksCount', { count: items.length });
    if (!items.length) return renderEmpty();
    container.innerHTML = isGrid ? renderCardsHtml(items) : renderRowsHtml(items);
    return;
  }

  const q = state.search.trim().toLowerCase();
  const filtering = isFilterActive();
  const sortedCols = [...state.columns].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });

  const sections = [];
  let totalShown = 0;

  for (const col of sortedCols) {
    if (state.filters.column === 'ungrouped') continue;
    if (state.filters.column && state.filters.column.startsWith('col:') && state.filters.column.slice(4) !== col.seriesId) continue;

    const allColItems = state.artifacts.filter(a => a.seriesId === col.seriesId);
    const attrFiltered = allColItems.filter(matchesNonSearchFilters);
    const colNameMatches = q && ((col.name || '').toLowerCase().includes(q) || (col.description || '').toLowerCase().includes(q));
    const matched = q ? (colNameMatches ? attrFiltered : attrFiltered.filter(matchesSearch)) : attrFiltered;

    if ((q || filtering) && matched.length === 0) continue;

    matched.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const na = Number(a.issueNumber || 0), nb = Number(b.issueNumber || 0);
      return col.sortOrder === 'asc' ? (na - nb) : (nb - na);
    });
    totalShown += matched.length;

    const collapsed = state.collapsedCols.has(col.seriesId) && !q;
    const countLabel = (q && !colNameMatches && matched.length < allColItems.length)
      ? t('matchedIssues', { matched: matched.length, total: allColItems.length })
      : t('issueCount', { count: matched.length });
    const defTypeName = col.defaultType ? (SKILL_MAP[col.defaultType] ? skillText(col.defaultType, 'name') : col.defaultType) : '';

    sections.push(
      '<section class="bda-col-group" data-series-id="' + esc(col.seriesId) + '" data-collapsed="' + collapsed + '">' +
      '<div class="bda-col-header">' +
      '<button type="button" class="bda-col-toggle" data-col-act="toggle">' +
      '<span class="bda-col-chev">' + SVG_ICONS.chevron + '</span>' +
      (col.pinned ? '<span style="color:var(--dsw-alias-state-business-primary);display:inline-flex">' + SVG_ICONS.pinFilled + '</span>' : '') +
      '<span>' + esc(col.name) + '</span>' +
      '</button>' +
      '<span class="bda-col-badge">' + esc(countLabel) + '</span>' +
      (defTypeName ? ('<span class="bda-col-type-badge">' + typeIconSvg(col.defaultType, 14) + esc(defTypeName) + '</span>') : '') +
      '<div class="bda-col-hdr-actions">' +
      '<button type="button" class="bda-btn" style="height:28px;padding:0 10px;font-size:12px" data-primary="true" data-col-act="next">' + esc(t('nextIssueBtn')) + '</button>' +
      '<button type="button" class="bda-tool" data-col-act="more" title="' + esc(t('more')) + '">' + SVG_ICONS.more + '</button>' +
      '</div></div>' +
      (col.description ? ('<div class="bda-col-desc">' + esc(col.description) + '</div>') : '') +
      '<div class="bda-col-body' + (collapsed ? ' hidden' : '') + '">' +
      (matched.length ? (isGrid ? renderCardsHtml(matched) : renderRowsHtml(matched)) : ('<div class="bda-col-empty">' + esc(t('columnEmptyHint')) + '</div>')) +
      '</div></section>'
    );
  }

  const ungrouped = sortArtifactItems(state.artifacts.filter(a => !a.seriesId && matchesFilter(a)));
  totalShown += ungrouped.length;
  document.getElementById('listHeading').textContent = t('allWorksCount', { count: totalShown });

  if (!sections.length && !ungrouped.length) return renderEmpty();

  let html = sections.join('');
  if (ungrouped.length) {
    html += '<div class="bda-col-ungrouped-title">' + esc(t('independentWorks', { count: ungrouped.length })) + '</div>';
    html += isGrid ? renderCardsHtml(ungrouped) : renderRowsHtml(ungrouped);
  }
  container.innerHTML = html;
}

function formatMb(bytes) {
  return (Number(bytes || 0) / (1024 * 1024)).toFixed(1) + ' MB';
}

function updateRuntimeWaitUi(rt) {
  if (!rt) return;
  const bar = document.getElementById('runtimeWaitBar');
  const textEl = document.getElementById('runtimeWaitText');
  if (!bar || !textEl) return;
  const total = rt.totalBytes || 21605122;
  const received = rt.bytesReceived || 0;
  const pct = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
  bar.style.width = pct + '%';
  textEl.textContent = rt.state === 'error'
    ? String(rt.error || t('unknownError'))
    : t('runtimeProgress', { received: formatMb(received), total: formatMb(total) }) + ' (' + pct + '%)';
}

async function uploadOfflineTgzFile(file) {
  const CHUNK_BYTES = 32 * 1024;
  const buf = new Uint8Array(await file.arrayBuffer());
  const totalChunks = Math.max(1, Math.ceil(buf.length / CHUNK_BYTES));
  const uploadId = 'up_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  let lastRes = null;
  for (let i = 0; i < totalChunks; i++) {
    const slice = buf.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
    let bin = '';
    for (let j = 0; j < slice.length; j++) bin += String.fromCharCode(slice[j]);
    lastRes = await transport.runtimeImport({
      uploadId,
      chunkIndex: i,
      totalChunks,
      fileName: file.name,
      dataBase64: btoa(bin),
    });
    if (!lastRes?.ok) break;
  }
  return lastRes;
}

function showRuntimeWaitDialog(item, rt) {
  openDialog(
    '<div class="runtime-wait">' +
    '<div style="display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600">' +
    '<span class="bda-spinner"></span>' +
    '<span>' + esc(t('runtimePreparing')) + '</span></div>' +
    '<p style="margin:0;font-size:12px">' + esc(item.title) + '</p>' +
    '<div class="runtime-bar-wrap"><div class="runtime-bar-fill" id="runtimeWaitBar" style="width:0%"></div></div>' +
    '<p id="runtimeWaitText" style="font-size:13px;margin:0;color:var(--dsw-alias-label-secondary)"></p>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">' +
    '<button type="button" class="bda-btn" data-primary="true" id="runtimeRetryBtn">' + esc(t('runtimeRetry')) + '</button>' +
    '<label class="bda-btn" style="cursor:pointer">' + esc(t('runtimeImportOffline')) +
    '<input type="file" id="runtimeFileInput" accept=".tgz,.tar.gz" class="hidden"></label></div>' +
    '<div style="display:flex;gap:8px;width:100%;margin-top:4px">' +
    '<input type="text" id="runtimePathInput" placeholder="' + esc(t('runtimeImportPathPlaceholder')) + '" style="flex:1;margin:0;height:34px">' +
    '<button type="button" class="bda-btn" id="runtimePathBtn">' + esc(t('runtimeImportBtn')) + '</button></div>' +
    '<div class="bda-dialog-actions" style="width:100%">' +
    '<button type="button" class="bda-btn" id="runtimeCancelBtn">' + esc(t('cancel')) + '</button></div></div>'
  );
  pendingWaitItem = item;
  runtimeWaitOpen = true;
  updateRuntimeWaitUi(rt || state.runtime);

  document.getElementById('runtimeCancelBtn').onclick = closeDialog;
  document.getElementById('runtimeRetryBtn').onclick = async () => {
    const r = await transport.runtimeRetry();
    if (r?.runtime) {
      state.runtime = r.runtime;
      updateRuntimeWaitUi(r.runtime);
    }
  };
  document.getElementById('runtimeFileInput').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = await uploadOfflineTgzFile(file);
    if (r?.ok) {
      const nextItem = pendingWaitItem || item;
      closeDialog();
      showToast(t('runtimeReady'));
      await openItem(nextItem);
    } else {
      showToast(t('runtimeImportFailed') + (r?.error || t('unknownError')));
    }
  };
  document.getElementById('runtimePathBtn').onclick = async () => {
    const p = document.getElementById('runtimePathInput').value.trim();
    if (!p) return;
    const r = await transport.runtimeImport({ filePath: p });
    if (r?.ok) {
      const nextItem = pendingWaitItem || item;
      closeDialog();
      showToast(t('runtimeReady'));
      await openItem(nextItem);
    } else {
      showToast(t('runtimeImportFailed') + (r?.error || t('unknownError')));
    }
  };
}

function showUnknownTypeDialog(item) {
  openDialog(
    '<h2>' + esc(t('unknownTypeTitle', { type: item.skill })) + '</h2>' +
    '<p>' + esc(t('unknownTypeDesc', { root: item.root })) + '</p>' +
    '<p style="font-size:12px">' + esc(t('unknownTypeMeta', { type: item.skill, uid: item.typeUid || '—', source: item.typeSource || '—' })) + '</p>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="unkCopy">' + esc(t('copyPath')) + '</button>' +
    '<button type="button" class="bda-btn" id="unkForget">' + esc(t('forget')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="unkTypes">' + esc(t('openTypesManager')) + '</button>' +
    '<button type="button" class="bda-btn" id="unkClose">' + esc(t('cancel')) + '</button></div>'
  );
  document.getElementById('unkClose').onclick = closeDialog;
  document.getElementById('unkCopy').onclick = async () => {
    await copyText(item.root);
    showToast(t('legacyPathCopied', { root: item.root }));
  };
  document.getElementById('unkTypes').onclick = () => { closeDialog(); openTypesManager(); };
  document.getElementById('unkForget').onclick = async () => {
    closeDialog();
    const res = await transport.forget({ root: item.root });
    showToast(res?.ok ? t('forgotten') : t('forgetFailed') + (res?.error || ''));
    if (res?.ok) await reload();
  };
}

function showLegacyIncompatibleDialog(item, res) {
  openDialog(
    '<h2>' + esc(t('legacyTitle')) + '</h2>' +
    '<p>' + esc(t('legacyDesc', { title: item.title, error: res.error || '' })) + '</p>' +
    (res.hasStaticHtml ? ('<div class="bda-notice">' + esc(t('legacyStaticHtmlHint')) + '</div>') : '') +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" data-primary="true" id="legAgent">' + esc(t('legacyAgentConvert')) + '</button>' +
    (res.hasStaticHtml ? ('<button type="button" class="bda-btn" id="legOpenBrowser">' + esc(t('legacyOpenBrowser')) + '</button>') : '') +
    '<button type="button" class="bda-btn" id="legPath">' + esc(t('copyPath')) + '</button>' +
    '<button type="button" class="bda-btn" id="legCancel">' + esc(t('cancel')) + '</button></div>'
  );
  document.getElementById('legCancel').onclick = closeDialog;
  document.getElementById('legAgent').onclick = async () => {
    closeDialog();
    const r = await transport.start({ legacyMigrate: item.root, skill: item.skill, error: res.error });
    if (r?.ok) showToast(t('agentStarted'));
    else {
      const copied = await copyText(r?.starter || '');
      showToast(copied ? (t('draftCopied') + (r?.error || '')) : (t('startFailed') + (r?.error || '')));
    }
  };
  if (res.hasStaticHtml && document.getElementById('legOpenBrowser')) {
    document.getElementById('legOpenBrowser').onclick = async () => {
      const targetUrl = res.staticUrl || res.url || toFileUrl(item.root, 'index.html');
      closeDialog();
      await transport.openExternal(targetUrl);
    };
  }
  document.getElementById('legPath').onclick = async () => {
    await copyText(item.root);
    closeDialog();
    showToast(t('legacyPathCopied', { root: item.root }));
  };
}

function showExternalFallbackDialog(item, res) {
  openDialog(
    '<h2>' + esc(t('openExternalFailedTitle')) + '</h2>' +
    '<p>' + esc(t('cannotOpen') + (res.error || t('unknownError'))) + '</p>' +
    '<div class="bda-notice" style="word-break:break-all">' + esc(res.url) + '</div>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="fbCopy">' + esc(t('copyLink')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="fbExternal">' + esc(t('openExternalFallback')) + '</button>' +
    '<button type="button" class="bda-btn" id="fbClose">' + esc(t('close')) + '</button></div>'
  );
  document.getElementById('fbClose').onclick = closeDialog;
  document.getElementById('fbCopy').onclick = async () => {
    await copyText(res.url);
    showToast(t('linkCopied'));
  };
  document.getElementById('fbExternal').onclick = async () => {
    closeDialog();
    await transport.openExternal(res.url);
  };
}

function showL1Banner(item, res) {
  const banner = document.getElementById('l1Banner');
  if (!banner) return;
  const textEl = document.getElementById('l1BannerText');
  if (textEl) textEl.textContent = t('l1Banner');
  const copyBtn = document.getElementById('copyCommentsBtn');
  if (copyBtn) {
    copyBtn.textContent = t('l1CopyComments');
    copyBtn.onclick = async () => {
      const cmd = '请读取 Open Artifact 作品 ' + (res.id || item.root) + ' 的待处理评论（open-artifact comments \'{"action":"read","url":"open-artifact://artifact/' + res.id + '"}\'）并处理回复。';
      await copyText(cmd);
      showToast(t('l1CommentCopied'));
    };
  }
  const closeBtn = document.getElementById('closeL1BannerBtn');
  if (closeBtn) {
    closeBtn.onclick = () => banner.classList.add('hidden');
  }
  banner.classList.remove('hidden');
}

async function openItem(item) {
  if (item.typeMissing) return showUnknownTypeDialog(item);
  if (item.typeDisabled) {
    openDialog(
      '<h2>' + esc(t('typeDisabledTitle', { type: item.skill })) + '</h2>' +
      '<p>' + esc(t('typeDisabledDesc')) + '</p>' +
      '<div class="bda-dialog-actions">' +
      '<button type="button" class="bda-btn" data-primary="true" id="tdOpen">' + esc(t('openTypesManager')) + '</button>' +
      '<button type="button" class="bda-btn" id="tdClose">' + esc(t('close')) + '</button></div>'
    );
    document.getElementById('tdClose').onclick = closeDialog;
    document.getElementById('tdOpen').onclick = () => { closeDialog(); openTypesManager(); };
    return;
  }

  state.openingRoot = item.root;
  renderItems();
  try {
    const res = await transport.open({ skill: item.skill, root: item.root });
    if (!res?.ok) {
      if (res?.code === 'runtime_not_ready') return showRuntimeWaitDialog(item, res.runtime);
      if (res?.code === 'legacy_incompatible') return showLegacyIncompatibleDialog(item, res);
      if (res?.fallbackExternal && res?.url) return showExternalFallbackDialog(item, res);
      showToast(t('cannotOpen') + (res?.error || t('unknownError')));
      return;
    }
    pendingWaitItem = null;
    runtimeWaitOpen = false;
    showToast(t('openedInBrowserTab'));
    if (res.l1Mode && res.id) {
      showL1Banner(item, res);
    }
  } catch (err) {
    showToast(t('openFailed') + (err?.message || String(err)));
  } finally {
    state.openingRoot = null;
    renderItems();
  }
}

function showActionsMenu(item, anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const layer = document.getElementById('menuLayer');
  anchorEl.closest('.bda-item')?.setAttribute('data-menu', 'true');
  const col = item.seriesId ? state.columns.find(c => c.seriesId === item.seriesId) : null;
  const isExportable = item.skill === 'social-cards' || item.skill === 'long-page';
  layer.innerHTML = '<div class="bda-menu" style="left:' + Math.min(rect.left, window.innerWidth - 220) + 'px;top:' + (rect.bottom + 6) + 'px">' +
    '<button type="button" class="bda-menu-item" data-menu-action="pin">' + SVG_ICONS.pin + '<span class="bda-menu-label">' + esc(item.pinned ? t('unpin') : t('pin')) + '</span><kbd class="bda-menu-key">P</kbd></button>' +
    '<button type="button" class="bda-menu-item" data-menu-action="rename">' + SVG_ICONS.rename + '<span class="bda-menu-label">' + esc(t('rename')) + '</span><kbd class="bda-menu-key">R</kbd></button>' +
    '<button type="button" class="bda-menu-item" data-menu-action="recreate">' + SVG_ICONS.info + '<span class="bda-menu-label">' + esc(t('recreate')) + '</span><kbd class="bda-menu-key">S</kbd></button>' +
    (isExportable ? ('<button type="button" class="bda-menu-item" data-menu-action="exportArtifact"><span class="bda-menu-label">' + esc(t('exportArtifact')) + '</span></button>') : '') +
    '<div class="bda-menu-rule"></div>' +
    (col ? ('<button type="button" class="bda-menu-item" data-menu-action="nextIssueFromThis"><span class="bda-menu-label">' + esc(t('nextIssueFromThis')) + '</span></button>') : '') +
    '<button type="button" class="bda-menu-item" data-menu-action="assignColumn"><span class="bda-menu-label">' + esc(item.seriesId ? t('moveToColumn') : t('assignToColumn')) + '</span></button>' +
    (item.seriesId ? ('<button type="button" class="bda-menu-item" data-menu-action="removeColumn"><span class="bda-menu-label">' + esc(t('removeFromColumn')) + '</span></button>') : '') +
    '<div class="bda-menu-rule"></div>' +
    '<button type="button" class="bda-menu-item" data-menu-action="copy">' + SVG_ICONS.copy + '<span class="bda-menu-label">' + esc(t('copyLink')) + '</span><kbd class="bda-menu-key">C</kbd></button>' +
    (item.missing ? '<button type="button" class="bda-menu-item" data-menu-action="forget" data-danger="true">' + SVG_ICONS.trash + '<span class="bda-menu-label">' + esc(t('forget')) + '</span></button>' : '') +
    '<div class="bda-menu-rule"></div>' +
    '<button type="button" class="bda-menu-item" data-menu-action="delete" data-danger="true">' + SVG_ICONS.trash + '<span class="bda-menu-label">' + esc(t('delete')) + '</span></button></div>';

  layer.querySelector('.bda-menu').onclick = async (e) => {
    const btn = e.target.closest('[data-menu-action]');
    if (!btn) return;
    const act = btn.getAttribute('data-menu-action');
    closeMenu();
    if (act === 'pin') {
      await transport.update({ root: item.root, pinned: !item.pinned });
      await reload();
    } else if (act === 'rename') {
      openRenameDialog(item);
    } else if (act === 'nextIssueFromThis' && col) {
      openNextIssueDialog(col, item.root);
    } else if (act === 'assignColumn') {
      openAssignColumnDialog(item);
    } else if (act === 'removeColumn') {
      const res = await transport.columnsRemoveItem({ root: item.root });
      if (res?.ok) { showToast(t('removedFromColumn')); await reload(); }
    } else if (act === 'recreate') {
      const res = await transport.start({ root: item.root, skill: item.skill, title: item.title });
      if (res?.ok) showToast(t('remixSent', { outcome: res.outcome || 'chat' }));
      else {
        const copied = await copyText(res?.starter || '');
        if (copied) showToast(t('draftCopied') + (res?.error || ''));
        else showToast(t('remixFailed') + (res?.error || ''));
      }
    } else if (act === 'exportArtifact') {
      openExportDialog(item);
    } else if (act === 'forget') {
      const res = await transport.forget({ root: item.root });
      showToast(res?.ok ? t('forgotten') : t('forgetFailed') + (res?.error || ''));
      if (res?.ok) await reload();
    } else if (act === 'copy') {
      const target = item.view_url || item.url || item.root;
      if (target && await copyText(target)) showToast(t('linkCopied'));
      else showToast(t('linkFailed'));
    } else if (act === 'delete') {
      openDeleteDialog(item);
    }
  };
}

function getAllTypeOptions() {
  const seen = new Set();
  const opts = [];
  for (const s of SKILLS_CONFIG) {
    seen.add(s.id);
    opts.push({ id: s.id, name: skillText(s.id, 'name') });
  }
  for (const tp of (state.types || [])) {
    if (!tp?.id || seen.has(tp.id) || tp.enabled === false) continue;
    seen.add(tp.id);
    opts.push({ id: tp.id, name: tp.name || tp.title || tp.id });
  }
  return opts;
}

function openColumnDialog(col = null) {
  const isEdit = Boolean(col);
  const typeOpts = getAllTypeOptions();
  openDialog(
    '<h2>' + esc(isEdit ? t('editColumnTitle') : t('createColumnTitle')) + '</h2>' +
    '<label class="bda-field-label" for="colNameInput">' + esc(t('columnNameLabel')) + '</label>' +
    '<input type="text" id="colNameInput" maxlength="80" value="' + esc(col?.name || '') + '" placeholder="' + esc(t('columnNamePlaceholder')) + '" autofocus>' +
    '<label class="bda-field-label" for="colDescInput">' + esc(t('columnDescLabel')) + '</label>' +
    '<textarea id="colDescInput" maxlength="500" placeholder="' + esc(t('columnDescPlaceholder')) + '">' + esc(col?.description || '') + '</textarea>' +
    '<label class="bda-field-label" for="colTypeSelect">' + esc(t('columnDefaultTypeLabel')) + '</label>' +
    '<select id="colTypeSelect"><option value="">' + esc(t('columnNoDefaultType')) + '</option>' +
    typeOpts.map(o => '<option value="' + esc(o.id) + '"' + (col?.defaultType === o.id ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') +
    '</select>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="colDlgCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="colDlgSave">' + esc(t('save')) + '</button></div>'
  );
  const nameInput = document.getElementById('colNameInput');
  nameInput.focus();
  document.getElementById('colDlgCancel').onclick = closeDialog;
  document.getElementById('colDlgSave').onclick = async () => {
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); return; }
    const description = document.getElementById('colDescInput').value.trim();
    const defaultType = document.getElementById('colTypeSelect').value;
    closeDialog();
    const res = isEdit
      ? await transport.columnsUpdate({ seriesId: col.seriesId, name, description, defaultType })
      : await transport.columnsCreate({ name, description, defaultType });
    if (res?.ok) {
      showToast(t(isEdit ? 'columnUpdated' : 'columnCreated', { name }));
      await reload();
    } else {
      showToast((isEdit ? t('columnUpdateFailed') : t('columnCreateFailed')) + (res?.error || ''));
    }
  };
}

function openDissolveColumnDialog(col) {
  openDialog(
    '<h2>' + esc(t('dissolveConfirmTitle', { name: col.name })) + '</h2>' +
    '<p>' + esc(t('dissolveConfirmDesc')) + '</p>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="disCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-danger="true" id="disConfirm">' + esc(t('dissolveColumn')) + '</button></div>'
  );
  document.getElementById('disCancel').onclick = closeDialog;
  document.getElementById('disConfirm').onclick = async () => {
    closeDialog();
    const res = await transport.columnsDissolve({ seriesId: col.seriesId });
    if (res?.ok) {
      if (state.filters.column === 'col:' + col.seriesId) state.filters.column = 'all';
      showToast(t('columnDissolved', { name: col.name }));
      await reload();
    } else {
      showToast(t('dissolveFailed') + (res?.error || ''));
    }
  };
}

function showColumnMenu(col, anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const layer = document.getElementById('menuLayer');
  const nextSort = col.sortOrder === 'asc' ? 'desc' : 'asc';
  layer.innerHTML = '<div class="bda-menu" style="left:' + Math.min(rect.left, window.innerWidth - 230) + 'px;top:' + (rect.bottom + 6) + 'px">' +
    '<button type="button" class="bda-menu-item" data-col-menu="pin">' + SVG_ICONS.pin + '<span class="bda-menu-label">' + esc(col.pinned ? t('unpinColumn') : t('pinColumn')) + '</span></button>' +
    '<button type="button" class="bda-menu-item" data-col-menu="sort"><span class="bda-menu-label">' + esc(col.sortOrder === 'asc' ? t('sortDesc') : t('sortAsc')) + '</span></button>' +
    '<button type="button" class="bda-menu-item" data-col-menu="edit">' + SVG_ICONS.rename + '<span class="bda-menu-label">' + esc(t('editColumn')) + '</span></button>' +
    '<div class="bda-menu-rule"></div>' +
    '<button type="button" class="bda-menu-item" data-col-menu="dissolve" data-danger="true">' + SVG_ICONS.trash + '<span class="bda-menu-label">' + esc(t('dissolveColumn')) + '</span></button></div>';

  layer.querySelector('.bda-menu').onclick = async (e) => {
    const btn = e.target.closest('[data-col-menu]');
    if (!btn) return;
    const act = btn.getAttribute('data-col-menu');
    closeMenu();
    if (act === 'pin') {
      await transport.columnsUpdate({ seriesId: col.seriesId, pinned: !col.pinned });
      await reload();
    } else if (act === 'sort') {
      await transport.columnsUpdate({ seriesId: col.seriesId, sortOrder: nextSort });
      await reload();
    } else if (act === 'edit') {
      openColumnDialog(col);
    } else if (act === 'dissolve') {
      openDissolveColumnDialog(col);
    }
  };
}

function nextNumberForColumn(seriesId) {
  const nums = state.artifacts.filter(a => a.seriesId === seriesId).map(a => Number(a.issueNumber || 0));
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

function openAssignColumnDialog(item) {
  const hasCols = state.columns.length > 0;
  const defaultSeriesId = item.seriesId || (hasCols ? state.columns[0].seriesId : '');
  const defaultNum = item.seriesId ? (item.issueNumber || 1) : (defaultSeriesId ? nextNumberForColumn(defaultSeriesId) : 1);

  openDialog(
    '<h2>' + esc(t('assignColumnTitle', { title: item.title })) + '</h2>' +
    (hasCols ? (
      '<div style="display:flex;gap:12px;margin-bottom:12px;font-size:13px">' +
      '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="assignMode" value="existing" checked> ' + esc(t('assignExistingCol')) + '</label>' +
      '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="assignMode" value="new"> ' + esc(t('assignNewCol')) + '</label></div>'
    ) : '') +
    '<div id="assignExistingBox"' + (hasCols ? '' : ' class="hidden"') + '>' +
    '<label class="bda-field-label" for="assignColSelect">' + esc(t('columnNameLabel')) + '</label>' +
    '<select id="assignColSelect">' + state.columns.map(c => '<option value="' + esc(c.seriesId) + '"' + (c.seriesId === defaultSeriesId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></div>' +
    '<div id="assignNewBox"' + (hasCols ? ' class="hidden"' : '') + '>' +
    '<label class="bda-field-label" for="assignNewColName">' + esc(t('columnNameLabel')) + '</label>' +
    '<input type="text" id="assignNewColName" maxlength="80" placeholder="' + esc(t('columnNamePlaceholder')) + '"></div>' +
    '<label class="bda-field-label" for="assignIssueNum">' + esc(t('issueNumberLabel')) + '</label>' +
    '<input type="number" id="assignIssueNum" min="1" step="1" value="' + defaultNum + '">' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="assignCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="assignSave">' + esc(t('save')) + '</button></div>'
  );

  const numInput = document.getElementById('assignIssueNum');
  const colSelect = document.getElementById('assignColSelect');
  if (colSelect) {
    colSelect.onchange = () => {
      const sid = colSelect.value;
      numInput.value = (sid === item.seriesId && item.issueNumber) ? item.issueNumber : nextNumberForColumn(sid);
    };
  }
  document.querySelectorAll('input[name="assignMode"]').forEach(r => {
    r.onchange = () => {
      const isNew = r.value === 'new' && r.checked;
      document.getElementById('assignExistingBox').classList.toggle('hidden', isNew);
      document.getElementById('assignNewBox').classList.toggle('hidden', !isNew);
      if (isNew) numInput.value = 1;
      else if (colSelect) colSelect.onchange();
    };
  });
  document.getElementById('assignCancel').onclick = closeDialog;
  document.getElementById('assignSave').onclick = async () => {
    const modeEl = document.querySelector('input[name="assignMode"]:checked');
    const isNew = !hasCols || modeEl?.value === 'new';
    let targetSeriesId = colSelect?.value || '';
    let targetColName = state.columns.find(c => c.seriesId === targetSeriesId)?.name || '';
    if (isNew) {
      const newName = document.getElementById('assignNewColName').value.trim();
      if (!newName) { document.getElementById('assignNewColName').focus(); return; }
      const cRes = await transport.columnsCreate({ name: newName, defaultType: item.skill });
      if (!cRes?.ok) { showToast(t('columnCreateFailed') + (cRes?.error || '')); return; }
      targetSeriesId = cRes.column.seriesId;
      targetColName = cRes.column.name;
    }
    const issueNumber = Math.max(1, Math.floor(Number(numInput.value) || 1));
    closeDialog();
    const res = await transport.columnsAssign({
      root: item.root,
      seriesId: targetSeriesId,
      issueNumber,
      skill: item.skill,
      artifactId: item.id || '',
    });
    if (res?.ok) {
      showToast(t('assignedToColumn', { name: targetColName, num: res.membership.issueNumber }));
      await reload();
    } else {
      showToast(t('assignFailed') + (res?.error || ''));
    }
  };
}

function openNextIssueDialog(col, preferredRefRoot = '') {
  const colItems = state.artifacts
    .filter(a => a.seriesId === col.seriesId && !a.missing)
    .sort((a, b) => Number(b.issueNumber || 0) - Number(a.issueNumber || 0));
  const nextNum = nextNumberForColumn(col.seriesId);
  const defaultRef = preferredRefRoot
    ? (colItems.find(a => a.root === preferredRefRoot) || colItems[0] || null)
    : (colItems[0] || null);
  const defaultType = defaultRef?.skill || col.defaultType || 'slides';
  const typeOpts = getAllTypeOptions();

  openDialog(
    '<h2>' + esc(t('nextIssueDialogTitle', { name: col.name })) + '</h2>' +
    '<p>' + esc(t('targetIssueLabel')) + ': <strong>#' + nextNum + '</strong></p>' +
    '<label class="bda-field-label" for="niRefSelect">' + esc(t('referenceIssueLabel')) + '</label>' +
    '<select id="niRefSelect">' +
    (colItems.length
      ? colItems.map(a => '<option value="' + esc(a.root) + '"' + (defaultRef?.root === a.root ? ' selected' : '') + '>#' + (a.issueNumber || '?') + ' · ' + esc(a.title) + '</option>').join('')
      : '<option value="">' + esc(t('noReferenceIssue')) + '</option>') +
    (colItems.length ? ('<option value="">' + esc(t('noReferenceIssue')) + '</option>') : '') +
    '</select>' +
    '<label class="bda-field-label" for="niTypeSelect">' + esc(t('outputTypeLabel')) + '</label>' +
    '<select id="niTypeSelect">' +
    typeOpts.map(o => '<option value="' + esc(o.id) + '"' + (defaultType === o.id ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') +
    '</select>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer"><input type="checkbox" id="niInheritChk" checked><span>' + esc(t('inheritStyleLabel')) + '</span></label>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer"><input type="checkbox" id="niUseVoiceChk"' + (state.voiceExists ? '' : ' disabled') + '><span>' + esc(t('nextIssueUseVoice')) + (state.voiceExists ? '' : ' ' + esc(t('humanizeNoVoiceHint'))) + '</span></label>' +
    '<div id="niVoiceNotice" class="bda-notice hidden">' + esc(t('humanizeVoiceNotice')) + '</div>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;cursor:pointer"><input type="checkbox" id="niHumanizeChk"><span>' + esc(t('nextIssueHumanize')) + '</span></label>' +
    '<label class="bda-field-label" for="niTopicInput">' + esc(t('nextIssueTopicLabel')) + '</label>' +
    '<textarea id="niTopicInput" placeholder="' + esc(t('nextIssueTopicPlaceholder')) + '"></textarea>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="niCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="niLaunchBtn">' + esc(t('launchNextIssue')) + '</button></div>'
  );

  const voiceChk = document.getElementById('niUseVoiceChk');
  const voiceNotice = document.getElementById('niVoiceNotice');
  if (voiceChk && voiceNotice) {
    voiceChk.onchange = () => voiceNotice.classList.toggle('hidden', !voiceChk.checked);
  }
  const topicEl = document.getElementById('niTopicInput');
  topicEl.focus();
  document.getElementById('niCancel').onclick = closeDialog;
  document.getElementById('niLaunchBtn').onclick = async () => {
    const launchBtn = document.getElementById('niLaunchBtn');
    launchBtn.disabled = true;
    launchBtn.textContent = t('launching');
    const referenceRoot = document.getElementById('niRefSelect').value;
    const skill = document.getElementById('niTypeSelect').value;
    const inheritStyle = document.getElementById('niInheritChk').checked;
    const useVoice = Boolean(document.getElementById('niUseVoiceChk')?.checked);
    const humanizeFirst = Boolean(document.getElementById('niHumanizeChk')?.checked);
    const topic = topicEl.value.trim();
    try {
      const res = await transport.start({
        action: 'next-issue',
        seriesId: col.seriesId,
        referenceRoot,
        skill,
        inheritStyle,
        useVoice,
        humanizeFirst,
        topic,
      });
      closeDialog();
      if (res?.ok) {
        showToast(t('nextIssueStarted', { num: res.issueNumber || nextNum, outcome: res.outcome || 'chat' }));
      } else if (res?.starter) {
        const copied = await copyText(res.starter);
        if (copied) showToast(t('nextIssueCopiedFallback'));
        else showToast(t('nextIssueFailed') + (res?.error || ''));
      } else {
        showToast(t('nextIssueFailed') + (res?.error || ''));
      }
    } catch (err) {
      closeDialog();
      showToast(t('nextIssueFailed') + (err?.message || String(err)));
    }
  };
}

function openRenameDialog(item) {
  openDialog(
    '<h2>' + esc(t('renameTitle')) + '</h2><p>' + esc(t('renameDescription', { title: item.title })) + '</p>' +
    '<input id="renameInput" value="' + esc(item.title) + '" maxlength="200" autofocus>' +
    '<div class="bda-dialog-actions"><button type="button" class="bda-btn" id="renameCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="renameSave">' + esc(t('save')) + '</button></div>'
  );
  const input = document.getElementById('renameInput');
  input.focus();
  input.select();
  document.getElementById('renameCancel').onclick = closeDialog;
  document.getElementById('renameSave').onclick = async () => {
    const val = input.value.trim();
    if (!val || val === item.title) return closeDialog();
    closeDialog();
    const res = await transport.update({ root: item.root, title: val, skill: item.skill });
    if (res?.ok) { showToast(t('renamed', { title: val })); await reload(); }
    else showToast(t('renameFailed') + (res?.error || ''));
  };
}

function openDeleteDialog(item) {
  openDialog(
    '<h2>' + esc(t('deleteTitle', { title: item.title })) + '</h2>' +
    '<p>' + esc(t('deleteKeepDefault', { title: item.title }) + ' ' + item.root) + '</p>' +
    (item.deletable ? ('<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;cursor:pointer"><input type="checkbox" id="moveFolderChk"><span>' + esc(t('deleteAlsoMove')) + '</span></label>') : '') +
    '<div class="bda-dialog-actions"><button type="button" class="bda-btn" id="deleteCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-danger="true" id="deleteConfirm">' + esc(t('delete')) + '</button></div>'
  );
  document.getElementById('deleteCancel').onclick = closeDialog;
  document.getElementById('deleteConfirm').onclick = async () => {
    const moveFolder = Boolean(document.getElementById('moveFolderChk')?.checked);
    closeDialog();
    const res = await transport.delete({ root: item.root, moveFolder });
    if (res?.ok) {
      showToast(moveFolder && res.moved ? t('deleted', { title: item.title }) : t('removed', { title: item.title }), res.trash);
      await reload();
    } else {
      showToast(t('deleteFailed') + (res?.error || ''));
    }
  };
}

async function createAndOpenBlank(skillId) {
  const res = await transport.create({ skill: skillId });
  if (res?.ok && res.root) {
    await reload();
    const found = state.artifacts.find(a => a.root === res.root);
    if (found) await openItem(found);
  } else {
    showToast(t('createFailed') + (res?.error || ''));
  }
}

function openCreateDialog(skillId) {
  if (skillId === 'design-system') {
    const existing = state.artifacts.find(a => a.skill === 'design-system' && !a.missing);
    if (existing) {
      openDialog(
        '<h2>' + esc(t('dsUniqueTitle')) + '</h2><p>' + esc(t('dsUniqueDesc', { title: existing.title })) + '</p>' +
        '<div class="bda-dialog-actions"><button type="button" class="bda-btn" id="dsCancel">' + esc(t('cancel')) + '</button>' +
        '<button type="button" class="bda-btn" id="dsAnyway">' + esc(t('dsCreateAnyway')) + '</button>' +
        '<button type="button" class="bda-btn" data-primary="true" id="dsOpen">' + esc(t('dsOpenExisting')) + '</button></div>'
      );
      document.getElementById('dsCancel').onclick = closeDialog;
      document.getElementById('dsOpen').onclick = () => { closeDialog(); openItem(existing); };
      document.getElementById('dsAnyway').onclick = () => { closeDialog(); showCreateModalInner(skillId); };
      return;
    }
  }
  showCreateModalInner(skillId);
}

function showCreateModalInner(skillId) {
  const s = SKILL_MAP[skillId] || (state.types || []).find(tp => tp.id === skillId);
  if (!s) return;
  const titleName = SKILL_MAP[skillId] ? skillText(skillId, 'name') : ((lang === 'en' && s.nameEn) ? s.nameEn : (s.name || s.title || skillId));
  const aboutText = SKILL_MAP[skillId] ? skillText(skillId, 'about') : ((lang === 'en' && s.descriptionEn) ? s.descriptionEn : (s.description || ''));
  const promptText = SKILL_MAP[skillId] ? skillText(skillId, 'prompt') : ((s.templates?.[0]?.prompt) || ('/open-artifact ' + skillId + ' '));
  const canBlank = Boolean(s.blankCreatable || EXAMPLE_TEMPLATES[skillId]);

  openDialog(
    '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' + typeIconSvg(skillId, 26) + '<h2 style="margin:0">' + esc(t('createTitle', { title: titleName })) + '</h2></div>' +
    '<p>' + esc(aboutText) + '</p>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="copyPromptBtn">' + esc(t('copyPrompt')) + '</button>' +
    '<button type="button" class="bda-btn" ' + (!canBlank ? 'data-primary="true" ' : '') + 'id="askAgentBtn">' + esc(t('askAgentCreate')) + '</button>' +
    (canBlank ? ('<button type="button" class="bda-btn" data-primary="true" id="createBlankBtn">' + esc(t('createBlank')) + '</button>') : '') +
    '<button type="button" class="bda-btn" id="createCancel">' + esc(t('cancel')) + '</button></div>'
  );
  document.getElementById('createCancel').onclick = closeDialog;
  document.getElementById('copyPromptBtn').onclick = async () => {
    if (await copyText(promptText)) { closeDialog(); showToast(t('promptCopied')); }
    else showToast(t('copyFailed') + promptText);
  };
  document.getElementById('askAgentBtn').onclick = async () => {
    closeDialog();
    const res = await transport.start({ customPrompt: promptText });
    if (res?.ok) showToast(t('agentStarted'));
    else {
      const copied = await copyText(res?.starter || promptText);
      if (copied) showToast(t('draftCopied') + (res?.error || ''));
      else showToast(t('startFailed') + (res?.error || ''));
    }
  };
  if (canBlank) {
    document.getElementById('createBlankBtn').onclick = async () => { closeDialog(); await createAndOpenBlank(skillId); };
  }
}

async function openTypesManager() {
  const [res, rtRes] = await Promise.all([
    transport.typesList().catch(() => ({ types: [] })),
    state.runtime ? Promise.resolve(state.runtime) : transport.runtimeStatus().catch(() => null),
  ]);
  const types = res?.types || [];
  const rt = rtRes?.runtime || rtRes || state.runtime;
  const rtLabel = rt?.state === 'ready'
    ? t('runtimeReadyShort', { source: rt.source || 'local', version: rt.version || '0.14.7' })
    : t('runtimeMissingShort');

  openDialog(
    '<h2>' + esc(t('typesManagerTitle')) + '</h2>' +
    '<p><strong>' + esc(t('runtimeStatusLabel')) + ':</strong> ' + esc(rtLabel) + '</p>' +
    '<div style="max-height:280px;overflow:auto;margin-bottom:14px">' +
    types.map(tp => {
      const name = SKILL_MAP[tp.id] ? skillText(tp.id, 'name') : (tp.name || tp.title || tp.id);
      return '<div class="type-row"><div><div><strong>' + esc(name) + '</strong> <code style="font-size:11px">' + esc(tp.id) + '</code></div>' +
        '<div class="type-row-meta">' + esc(tp.scope || 'builtin') + ' · v' + esc(tp.version || '0.1.0') + '</div></div>' +
        '<button type="button" class="bda-btn" data-toggle-enable="' + esc(tp.id) + '" data-enabled="' + (tp.enabled !== false) + '">' +
        esc(tp.enabled !== false ? t('typesEnabled') : t('typesDisabled')) + '</button></div>';
    }).join('') + '</div>' +
    '<div style="border-top:.5px solid var(--dsw-alias-border-l2);padding-top:12px">' +
    '<p style="margin-bottom:8px"><strong>' + esc(t('typesInstallTitle')) + '</strong></p>' +
    '<div style="display:flex;gap:8px"><input type="text" id="oatypePathInput" placeholder="' + esc(t('typesInstallPathPlaceholder')) + '" style="flex:1;margin:0">' +
    '<button type="button" class="bda-btn" id="oatypePreviewBtn">' + esc(t('typesPreviewBtn')) + '</button></div>' +
    '<div id="oatypePreviewBox" style="margin-top:8px;font-size:12px"></div></div>' +
    '<div class="bda-dialog-actions">' +
    (state.workspaceRoot ? ('<button type="button" class="bda-btn" id="trustProjBtn">' + esc(t('typesTrustProject')) + '</button>') : '') +
    '<button type="button" class="bda-btn" data-primary="true" id="tmClose">' + esc(t('close')) + '</button></div>'
  );
  document.getElementById('tmClose').onclick = closeDialog;
  document.querySelectorAll('[data-toggle-enable]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-toggle-enable');
      const nextEnabled = btn.getAttribute('data-enabled') !== 'true';
      await transport.typesToggle({ id, enabled: nextEnabled });
      await reload();
      openTypesManager();
    };
  });
  if (document.getElementById('trustProjBtn')) {
    document.getElementById('trustProjBtn').onclick = async () => {
      await transport.typesTrustProject({ workspace: state.workspaceRoot });
      showToast(t('typesTrusted'));
    };
  }
  document.getElementById('oatypePreviewBtn').onclick = async () => {
    const filePath = document.getElementById('oatypePathInput').value.trim();
    if (!filePath) return;
    const prev = await transport.typesInstall({ filePath, preview: true });
    const box = document.getElementById('oatypePreviewBox');
    if (!prev?.ok) { box.textContent = prev?.error || t('unknownError'); return; }
    box.innerHTML = '<div>id: <code>' + esc(prev.id) + '</code> · version: ' + esc(prev.version) + ' · sha256: <code>' + esc(String(prev.sha256).slice(0, 16)) + '…</code></div>' +
      '<button type="button" class="bda-btn" data-primary="true" id="confirmOatypeBtn" style="margin-top:6px">' + esc(t('typesConfirmInstall')) + '</button>';
    document.getElementById('confirmOatypeBtn').onclick = async () => {
      const inst = await transport.typesInstall({ filePath, confirm: true });
      if (inst?.ok) { await reload(); openTypesManager(); } else { box.textContent = inst?.error || t('unknownError'); }
    };
  };
}

async function openHumanizeDialog() {
  const [voiceRes, docsRes] = await Promise.all([
    transport.voiceStatus().catch(() => ({ exists: false })),
    transport.voiceWorkspaceDocs().catch(() => ({ docs: [] })),
  ]);
  state.voiceExists = Boolean(voiceRes?.exists);
  const docs = Array.isArray(docsRes?.docs) ? docsRes.docs : [];
  openDialog(
    '<h2>' + esc(t('humanizeTitle')) + '</h2>' +
    '<p>' + esc(t('humanizeDesc')) + '</p>' +
    '<label class="bda-field-label">' + esc(t('humanizeSourceLabel')) + '</label>' +
    '<div style="display:flex;gap:12px;margin-bottom:10px;font-size:13px">' +
    '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="humSrc" value="paste" checked> ' + esc(t('humanizeSourcePaste')) + '</label>' +
    '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="humSrc" value="file"> ' + esc(t('humanizeSourceFile')) + '</label></div>' +
    '<div id="humPasteBox"><label class="bda-field-label" for="humTextInput">' + esc(t('humanizeInputLabel')) + '</label>' +
    '<textarea id="humTextInput" placeholder="' + esc(t('humanizeInputPlaceholder')) + '"></textarea></div>' +
    '<div id="humFileBox" class="hidden"><label class="bda-field-label" for="humFileSelect">' + esc(t('humanizeSelectFile')) + '</label>' +
    (docs.length
      ? ('<select id="humFileSelect">' + docs.map(d => '<option value="' + esc(d.fullPath) + '">' + esc(d.relPath) + '</option>').join('') + '</select>')
      : ('<p style="font-size:12px">' + esc(t('humanizeNoDocs')) + '</p>')) +
    '</div>' +
    '<label class="bda-field-label" for="humModeSelect">' + esc(t('humanizeModeLabel')) + '</label>' +
    '<select id="humModeSelect"><option value="rewrite">' + esc(t('humanizeModeRewrite')) + '</option><option value="review">' + esc(t('humanizeModeReview')) + '</option></select>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer"><input type="checkbox" id="humVoiceChk"' + (state.voiceExists ? '' : ' disabled') + '><span>' + esc(t('humanizeUseVoice')) + (state.voiceExists ? '' : ' ' + esc(t('humanizeNoVoiceHint'))) + '</span></label>' +
    '<div id="humVoiceNotice" class="bda-notice hidden">' + esc(t('humanizeVoiceNotice')) + '</div>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="humCancel">' + esc(t('cancel')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="humLaunchBtn">' + esc(t('humanizeLaunch')) + '</button></div>'
  );
  document.querySelectorAll('input[name="humSrc"]').forEach(r => {
    r.onchange = () => {
      const isFile = r.value === 'file' && r.checked;
      document.getElementById('humPasteBox').classList.toggle('hidden', isFile);
      document.getElementById('humFileBox').classList.toggle('hidden', !isFile);
    };
  });
  const humVoiceChk = document.getElementById('humVoiceChk');
  const humVoiceNotice = document.getElementById('humVoiceNotice');
  if (humVoiceChk && humVoiceNotice) {
    humVoiceChk.onchange = () => humVoiceNotice.classList.toggle('hidden', !humVoiceChk.checked);
  }
  document.getElementById('humCancel').onclick = closeDialog;
  document.getElementById('humLaunchBtn').onclick = async () => {
    const srcMode = document.querySelector('input[name="humSrc"]:checked')?.value || 'paste';
    const text = srcMode === 'paste' ? document.getElementById('humTextInput').value.trim() : '';
    const filePath = srcMode === 'file' ? (document.getElementById('humFileSelect')?.value || '') : '';
    const mode = document.getElementById('humModeSelect').value;
    const useVoice = Boolean(document.getElementById('humVoiceChk')?.checked);
    const btn = document.getElementById('humLaunchBtn');
    btn.disabled = true;
    btn.textContent = t('launching');
    try {
      const res = await transport.start({ action: 'humanize', text, filePath, mode, useVoice });
      closeDialog();
      if (res?.ok) showToast(t('humanizeStarted'));
      else if (res?.starter) {
        const copied = await copyText(res.starter);
        showToast(copied ? t('humanizeCopiedFallback') : (t('humanizeFailed') + (res?.error || '')));
      } else {
        showToast(t('humanizeFailed') + (res?.error || ''));
      }
    } catch (err) {
      closeDialog();
      showToast(t('humanizeFailed') + (err?.message || String(err)));
    }
  };
}

async function openVoiceWorkbench(activeTab = 'edit') {
  const [voiceRes, docsRes] = await Promise.all([
    transport.voiceStatus().catch(() => ({ ok: false, exists: false, content: '' })),
    transport.voiceWorkspaceDocs().catch(() => ({ docs: [] })),
  ]);
  state.voiceExists = Boolean(voiceRes?.exists);
  const docs = Array.isArray(docsRes?.docs) ? docsRes.docs : [];
  const statusText = voiceRes?.exists
    ? t('voiceStatusReady', {
      time: voiceRes.updatedAt ? voiceRes.updatedAt.slice(0, 16).replace('T', ' ') : '-',
      bytes: voiceRes.sizeBytes || 0,
      samples: voiceRes.sampleCount || 0,
    })
    : t('voiceStatusEmpty');
  const templateMd = VOICE_PROFILE_TEMPLATE || '';
  let rawMode = !voiceRes?.exists;
  let scannedCandidates = [];

  openDialog(
    '<h2>' + esc(t('voiceTitle')) + '</h2>' +
    '<div class="bda-notice">' + esc(t('voicePrivacyHint')) + '</div>' +
    '<p style="font-size:12px;margin-bottom:10px">' + esc(statusText) + '</p>' +
    '<div class="bda-tabs">' +
    '<button type="button" class="bda-chip-btn" id="vtEditTab" data-active="' + (activeTab === 'edit') + '">' + esc(t('voiceEditTab')) + '</button>' +
    '<button type="button" class="bda-chip-btn" id="vtLearnTab" data-active="' + (activeTab === 'learn') + '">' + esc(t('voiceLearnTab')) + '</button>' +
    '<button type="button" class="bda-btn" data-danger="true" id="vPurgeBtn" style="margin-left:auto;height:26px;padding:0 10px;font-size:12px">' + esc(t('voicePurgeBtn')) + '</button>' +
    '</div>' +
    '<div id="vpEditPane"' + (activeTab === 'edit' ? '' : ' class="hidden"') + '>' +
    '<div style="display:flex;gap:8px;margin-bottom:8px">' +
    '<button type="button" class="bda-chip-btn" id="vToggleRawBtn">' + esc(rawMode ? t('voicePreviewMode') : t('voiceEditRaw')) + '</button>' +
    '<button type="button" class="bda-chip-btn" id="vTemplateBtn">' + esc(t('voiceLoadTemplate')) + '</button></div>' +
    '<div id="vPreviewBox" class="bda-md-preview' + (rawMode ? ' hidden' : '') + '">' + esc(voiceRes?.content || t('voiceStatusEmpty')) + '</div>' +
    '<textarea id="vRawTextarea" class="' + (rawMode ? '' : 'hidden') + '" style="min-height:190px;font-family:monospace;font-size:12px">' + esc(voiceRes?.content || '') + '</textarea>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="vCloseBtn1">' + esc(t('close')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="vSaveBtn">' + esc(t('voiceSaveBtn')) + '</button></div>' +
    '</div>' +
    '<div id="vpLearnPane"' + (activeTab === 'learn' ? '' : ' class="hidden"') + '>' +
    '<label class="bda-field-label" for="vLearnPaste">' + esc(t('voiceLearnPasteLabel')) + '</label>' +
    '<textarea id="vLearnPaste" placeholder="' + esc(t('voiceLearnPastePlaceholder')) + '"></textarea>' +
    '<label class="bda-field-label" for="vLearnFileSelect">' + esc(t('voiceLearnFileLabel')) + '</label>' +
    '<select id="vLearnFileSelect"><option value="">' + esc(t('voiceLearnNoFile')) + '</option>' +
    docs.map(d => '<option value="' + esc(d.fullPath) + '">' + esc(d.relPath) + '</option>').join('') + '</select>' +
    '<div style="border-top:.5px solid var(--dsw-alias-border-l2);padding-top:10px;margin-top:4px">' +
    '<p style="margin-bottom:6px"><strong>' + esc(t('voiceScanTitle')) + '</strong></p>' +
    '<p style="font-size:12px;margin-bottom:8px">' + esc(t('voiceScanDesc')) + '</p>' +
    '<button type="button" class="bda-btn" id="vScanBtn">' + esc(t('voiceScanBtn')) + '</button>' +
    '<div id="vScanBox" style="margin-top:8px;font-size:12px"></div>' +
    '</div>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="vCloseBtn2">' + esc(t('close')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="vLearnBtn">' + esc(t('voiceLearnBtn')) + '</button></div>' +
    '</div>'
  );

  const switchTab = (tab) => {
    document.getElementById('vtEditTab').setAttribute('data-active', String(tab === 'edit'));
    document.getElementById('vtLearnTab').setAttribute('data-active', String(tab === 'learn'));
    document.getElementById('vpEditPane').classList.toggle('hidden', tab !== 'edit');
    document.getElementById('vpLearnPane').classList.toggle('hidden', tab !== 'learn');
  };
  document.getElementById('vtEditTab').onclick = () => switchTab('edit');
  document.getElementById('vtLearnTab').onclick = () => switchTab('learn');
  document.getElementById('vCloseBtn1').onclick = closeDialog;
  document.getElementById('vCloseBtn2').onclick = closeDialog;

  document.getElementById('vToggleRawBtn').onclick = () => {
    rawMode = !rawMode;
    document.getElementById('vToggleRawBtn').textContent = rawMode ? t('voicePreviewMode') : t('voiceEditRaw');
    document.getElementById('vPreviewBox').textContent = document.getElementById('vRawTextarea').value || t('voiceStatusEmpty');
    document.getElementById('vPreviewBox').classList.toggle('hidden', rawMode);
    document.getElementById('vRawTextarea').classList.toggle('hidden', !rawMode);
  };
  document.getElementById('vTemplateBtn').onclick = () => {
    rawMode = true;
    document.getElementById('vRawTextarea').value = templateMd;
    document.getElementById('vPreviewBox').classList.add('hidden');
    document.getElementById('vRawTextarea').classList.remove('hidden');
    document.getElementById('vToggleRawBtn').textContent = t('voicePreviewMode');
  };
  document.getElementById('vSaveBtn').onclick = async () => {
    const content = document.getElementById('vRawTextarea').value;
    const res = await transport.voiceSave({ content });
    if (res?.ok) {
      state.voiceExists = true;
      showToast(t('voiceSaved'));
      openVoiceWorkbench('edit');
    } else {
      showToast(t('voiceSaveFailed') + (res?.error || ''));
    }
  };
  document.getElementById('vLearnBtn').onclick = async () => {
    const pastedText = document.getElementById('vLearnPaste').value.trim();
    const fp = document.getElementById('vLearnFileSelect').value;
    const filePaths = fp ? [fp] : [];
    const btn = document.getElementById('vLearnBtn');
    btn.disabled = true;
    btn.textContent = t('launching');
    const res = await transport.voiceLearn({ pastedText, filePaths });
    closeDialog();
    if (res?.ok) showToast(t('voiceLearnStarted'));
    else if (res?.starter) { await copyText(res.starter); showToast(t('voiceLearnCopiedFallback')); }
    else showToast(t('voiceLearnFailed') + (res?.error || ''));
  };
  document.getElementById('vScanBtn').onclick = async () => {
    const scanBtn = document.getElementById('vScanBtn');
    const scanBox = document.getElementById('vScanBox');
    scanBtn.disabled = true;
    scanBtn.textContent = t('voiceScanning');
    const res = await transport.voiceScanSessions();
    scanBtn.disabled = false;
    scanBtn.textContent = t('voiceScanBtn');
    scannedCandidates = Array.isArray(res?.candidates) ? res.candidates : [];
    if (!scannedCandidates.length) {
      scanBox.innerHTML = '<div class="bda-notice is-warn">' + esc(t('voiceScanDegraded', { msg: res?.message || res?.reason || '' })) + '</div>';
      return;
    }
    scanBox.innerHTML = '<div>' + esc(t('voiceScanFound', { count: scannedCandidates.length })) + '</div>' +
      '<div class="bda-snip-list">' +
      scannedCandidates.map((c, idx) => '<label class="bda-snip-item"><input type="checkbox" class="v-snip-chk" value="' + idx + '" checked><div><div><strong>' + esc(c.title) + '</strong> (' + esc(c.charCount) + ')</div><div>' + esc(c.text.slice(0, 180)) + (c.text.length > 180 ? '…' : '') + '</div></div></label>').join('') +
      '</div><button type="button" class="bda-btn" data-primary="true" id="vConfirmSnipsBtn">' + esc(t('voiceScanConfirmBtn')) + '</button>';
    document.getElementById('vConfirmSnipsBtn').onclick = async () => {
      const checked = [...document.querySelectorAll('.v-snip-chk:checked')].map(el => scannedCandidates[Number(el.value)]?.text).filter(Boolean);
      if (!checked.length) return;
      const fp = document.getElementById('vLearnFileSelect').value;
      const lr = await transport.voiceLearn({
        selectedSnippets: checked,
        pastedText: document.getElementById('vLearnPaste').value.trim(),
        filePaths: fp ? [fp] : [],
      });
      closeDialog();
      if (lr?.ok) showToast(t('voiceLearnStarted'));
      else if (lr?.starter) { await copyText(lr.starter); showToast(t('voiceLearnCopiedFallback')); }
      else showToast(t('voiceLearnFailed') + (lr?.error || ''));
    };
  };
  document.getElementById('vPurgeBtn').onclick = () => {
    openDialog(
      '<h2>' + esc(t('voicePurgeConfirmTitle')) + '</h2>' +
      '<p>' + esc(t('voicePurgeConfirmDesc')) + '</p>' +
      '<div class="bda-dialog-actions">' +
      '<button type="button" class="bda-btn" id="vpCancel">' + esc(t('cancel')) + '</button>' +
      '<button type="button" class="bda-btn" data-danger="true" id="vpConfirm">' + esc(t('voicePurgeConfirmBtn')) + '</button></div>'
    );
    document.getElementById('vpCancel').onclick = () => openVoiceWorkbench('edit');
    document.getElementById('vpConfirm').onclick = async () => {
      const pr = await transport.voicePurge({ confirm: true });
      if (pr?.ok) {
        state.voiceExists = false;
        showToast(t('voicePurged'));
        openVoiceWorkbench('edit');
      } else {
        showToast(t('voicePurgeFailed') + (pr?.error || ''));
      }
    };
  };
}

function openExportDialog(item) {
  const isCards = item.skill === 'social-cards';
  openDialog(
    '<h2>' + esc(t('exportDialogTitle', { title: item.title })) + '</h2>' +
    (isCards ? (
      '<label class="bda-field-label" for="expPresetSelect">' + esc(t('exportPresetLabel')) + '</label>' +
      '<select id="expPresetSelect"><option value="xhs-3-4">小红书 3:4 (1080×1440)</option><option value="wechat-21-9">公众号头图 21:9 (900×383)</option><option value="square-1-1">分享方卡 1:1 (1080×1080)</option></select>'
    ) : '') +
    '<label class="bda-field-label" for="expSchemeSelect">' + esc(t('exportSchemeLabel')) + '</label>' +
    '<select id="expSchemeSelect"><option value="light">' + esc(t('exportSchemeLight')) + '</option><option value="dark">' + esc(t('exportSchemeDark')) + '</option></select>' +
    '<div id="expStatusBox"></div>' +
    '<div class="bda-dialog-actions">' +
    (isCards
      ? '<button type="button" class="bda-btn" data-primary="true" data-exp-fmt="cards-zip">' + esc(t('exportCardsZipBtn')) + '</button>'
      : ('<button type="button" class="bda-btn" data-exp-fmt="html">' + esc(t('exportHtmlBtn')) + '</button>' +
         '<button type="button" class="bda-btn" data-exp-fmt="long-png">' + esc(t('exportLongPngBtn')) + '</button>' +
         '<button type="button" class="bda-btn" data-primary="true" data-exp-fmt="pdf">' + esc(t('exportPdfBtn')) + '</button>')) +
    '<button type="button" class="bda-btn" id="expClose">' + esc(t('close')) + '</button></div>'
  );
  document.getElementById('expClose').onclick = closeDialog;
  document.querySelectorAll('[data-exp-fmt]').forEach(btn => {
    btn.onclick = async () => {
      const format = btn.getAttribute('data-exp-fmt');
      const scheme = document.getElementById('expSchemeSelect').value;
      const preset = document.getElementById('expPresetSelect')?.value;
      const box = document.getElementById('expStatusBox');
      box.innerHTML = '<div class="bda-notice">' + esc(t('exporting')) + '</div>';
      try {
        const res = await transport.exportRender({
          root: item.root,
          skill: item.skill,
          format,
          scheme,
          ...(preset ? { preset } : {}),
        });
        if (res?.ok && res.dataBase64) {
          const filename = res.filename || ('export.' + (res.format || 'bin'));
          const saved = await transport.saveExportFile({
            filename,
            mimeType: res.mimeType || 'application/octet-stream',
            dataBase64: res.dataBase64,
          });
          if (saved.ok) {
            box.innerHTML = '<div class="bda-notice">' + esc(t('exportSuccess', { filename, bytes: (res.bytes || 0) + ' B' })) + '</div>';
          } else {
            box.innerHTML = '';
          }
        } else if (res?.code === 'browser_missing') {
          box.innerHTML = '<div class="bda-notice is-warn"><strong>' + esc(t('exportBrowserMissingTitle')) + '</strong><br>' + esc(res.hint || res.error || '') + '<br>' + esc(res.fallback || '') + '</div>';
        } else {
          box.innerHTML = '<div class="bda-notice is-warn">' + esc(t('exportFailed') + (res?.error || t('unknownError'))) + '</div>';
        }
      } catch (err) {
        box.innerHTML = '<div class="bda-notice is-warn">' + esc(t('exportFailed') + (err?.message || String(err))) + '</div>';
      }
    };
  });
}

function showFilterMenu(anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const layer = document.getElementById('menuLayer');
  const typeCounts = new Map();
  state.artifacts.forEach(a => typeCounts.set(a.skill, (typeCounts.get(a.skill) || 0) + 1));
  const dynamicTypes = [...new Set([...SKILLS_CONFIG.map(s => s.id), ...(state.types || []).map(tp => tp.id), ...state.artifacts.map(a => a.skill)])];
  const sortLabels = { opened: t('sortOpened'), updated: t('sortUpdated'), created: t('sortCreated'), name: t('sortName') };
  const dateLabels = { any: t('any'), today: t('today'), yesterday: t('yesterday'), week: t('week'), month: t('month') };
  const shareLabels = { any: t('any'), shared: t('shared'), private: t('private') };
  const colOptions = [
    ['all', t('colAll'), state.artifacts.length],
    ['grouped', t('colGrouped'), state.artifacts.filter(a => a.seriesId).length],
    ['ungrouped', t('colUngrouped'), state.artifacts.filter(a => !a.seriesId).length],
    ...(state.columns || []).map(c => ['col:' + c.seriesId, c.name, state.artifacts.filter(a => a.seriesId === c.seriesId).length]),
  ];
  const curColLabel = (colOptions.find(o => o[0] === state.filters.column) || colOptions[0])[1];

  layer.innerHTML = '<div class="bda-menu" style="right:' + (window.innerWidth - rect.right) + 'px;top:' + (rect.bottom + 6) + 'px">' +
    '<div class="bda-menu-row"><button type="button" class="bda-menu-item"><span class="bda-menu-label">' + esc(t('sortBy')) + '</span><span class="bda-menu-value">' + esc(sortLabels[state.filters.sort]) + '</span><span class="bda-menu-chev">' + SVG_ICONS.chevron + '</span></button>' +
    '<div class="bda-submenu">' + Object.entries(sortLabels).map(([k, v]) => '<button type="button" class="bda-menu-item" data-set-sort="' + k + '"><span class="bda-menu-label">' + esc(v) + '</span>' + (state.filters.sort === k ? '<span class="bda-tick">' + SVG_ICONS.tick + '</span>' : '') + '</button>').join('') + '</div></div>' +
    '<div class="bda-menu-rule"></div>' +
    '<div class="bda-menu-row"><button type="button" class="bda-menu-item"><span class="bda-menu-label">' + esc(t('type')) + '</span><span class="bda-menu-value">' + esc(state.filters.types.length ? state.filters.types.length + t('selectedSuffix') : t('any')) + '</span><span class="bda-menu-chev">' + SVG_ICONS.chevron + '</span></button>' +
    '<div class="bda-submenu">' + dynamicTypes.map(id => {
      const on = state.filters.types.includes(id);
      const label = SKILL_MAP[id] ? skillText(id, 'name') : id;
      return '<button type="button" class="bda-menu-item" data-toggle-type="' + esc(id) + '"><span class="bda-check" data-on="' + on + '">' + (on ? SVG_ICONS.tick : '') + '</span><span class="bda-menu-label">' + esc(label) + '</span><span class="bda-menu-count">' + (typeCounts.get(id) || 0) + '</span></button>';
    }).join('') + '</div></div>' +
    '<div class="bda-menu-row"><button type="button" class="bda-menu-item"><span class="bda-menu-label">' + esc(t('columnFilter')) + '</span><span class="bda-menu-value">' + esc(curColLabel) + '</span><span class="bda-menu-chev">' + SVG_ICONS.chevron + '</span></button>' +
    '<div class="bda-submenu">' + colOptions.map(([k, v, cnt]) => '<button type="button" class="bda-menu-item" data-set-col="' + esc(k) + '"><span class="bda-menu-label">' + esc(v) + '</span><span class="bda-menu-count">' + cnt + '</span>' + (state.filters.column === k ? '<span class="bda-tick">' + SVG_ICONS.tick + '</span>' : '') + '</button>').join('') + '</div></div>' +
    '<div class="bda-menu-row"><button type="button" class="bda-menu-item"><span class="bda-menu-label">' + esc(t('openedAt')) + '</span><span class="bda-menu-value">' + esc(dateLabels[state.filters.date]) + '</span><span class="bda-menu-chev">' + SVG_ICONS.chevron + '</span></button>' +
    '<div class="bda-submenu">' + Object.entries(dateLabels).map(([k, v]) => '<button type="button" class="bda-menu-item" data-set-date="' + k + '"><span class="bda-menu-label">' + esc(v) + '</span>' + (state.filters.date === k ? '<span class="bda-tick">' + SVG_ICONS.tick + '</span>' : '') + '</button>').join('') + '</div></div>' +
    '<div class="bda-menu-row"><button type="button" class="bda-menu-item"><span class="bda-menu-label">' + esc(t('sharing')) + '</span><span class="bda-menu-value">' + esc(shareLabels[state.filters.sharing]) + '</span><span class="bda-menu-chev">' + SVG_ICONS.chevron + '</span></button>' +
    '<div class="bda-submenu">' + Object.entries(shareLabels).map(([k, v]) => '<button type="button" class="bda-menu-item" data-set-share="' + k + '"><span class="bda-menu-label">' + esc(v) + '</span>' + (state.filters.sharing === k ? '<span class="bda-tick">' + SVG_ICONS.tick + '</span>' : '') + '</button>').join('') + '</div></div>' +
    '<div class="bda-menu-rule"></div>' +
    '<button type="button" class="bda-menu-item" data-toggle-pinned="true"><span class="bda-menu-label">' + esc(t('pinned')) + '</span>' + (state.filters.pinned ? '<span class="bda-tick">' + SVG_ICONS.tick + '</span>' : '') + '</button>' +
    (isFilterActive() ? ('<button type="button" class="bda-menu-item" data-clear-filters="true"><span class="bda-menu-label">' + esc(t('clearFilters')) + '</span></button>') : '') + '</div>';

  layer.querySelector('.bda-menu').onclick = (e) => {
    const tSort = e.target.closest('[data-set-sort]'); if (tSort) { state.filters.sort = tSort.getAttribute('data-set-sort'); closeMenu(); renderItems(); return; }
    const tType = e.target.closest('[data-toggle-type]'); if (tType) { const sk = tType.getAttribute('data-toggle-type'); state.filters.types = state.filters.types.includes(sk) ? state.filters.types.filter(x => x !== sk) : [...state.filters.types, sk]; closeMenu(); renderItems(); return; }
    const tCol = e.target.closest('[data-set-col]'); if (tCol) { state.filters.column = tCol.getAttribute('data-set-col'); closeMenu(); renderItems(); return; }
    const tDate = e.target.closest('[data-set-date]'); if (tDate) { state.filters.date = tDate.getAttribute('data-set-date'); closeMenu(); renderItems(); return; }
    const tShare = e.target.closest('[data-set-share]'); if (tShare) { state.filters.sharing = tShare.getAttribute('data-set-share'); closeMenu(); renderItems(); return; }
    if (e.target.closest('[data-toggle-pinned]')) { state.filters.pinned = !state.filters.pinned; closeMenu(); renderItems(); return; }
    if (e.target.closest('[data-clear-filters]')) { state.filters = { sort: 'opened', types: [], date: 'any', sharing: 'any', pinned: false, column: 'all' }; closeMenu(); renderItems(); }
  };
}

async function startOfficialExample(example, btn) {
  if (btn) btn.disabled = true;
  try {
    const res = await transport.start({ example: example.id });
    if (res?.ok) {
      showToast(t('exampleStarted'));
    } else if (res?.starter) {
      if (await copyText(res.starter)) showToast(t('draftCopied') + (res.error || ''));
      else showToast(t('startFailed') + (res.error || '') + t('draftPrefix') + res.starter);
    } else {
      showToast(t('startFailed') + (res?.error || t('unknownError')));
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openExamplePreviewDialog(example) {
  const title = exampleText(example, 'title');
  const desc = exampleText(example, 'desc');
  const pointsRaw = exampleText(example, 'points');
  const points = String(pointsRaw || '')
    .split(/[、,，；;]+/)
    .map(s => s.trim())
    .filter(Boolean);
  const tint = TINTS[example.skill] || '#6366f1';
  const typeLabel = SKILL_MAP[example.skill] ? skillText(example.skill, 'name') : example.skill;

  openDialog(
    '<div class="bda-example-preview-card" style="--bda-tint:' + esc(tint) + '">' +
    '<div class="bda-example-preview-top">' +
    '<span class="bda-example-preview-badge">' + typeIconSvg(example.skill, 15) + '<span>' + esc(typeLabel) + '</span></span>' +
    '</div>' +
    '<h2 style="margin:0 0 6px">' + esc(title) + '</h2>' +
    '<p style="margin:0 0 12px">' + esc(desc) + '</p>' +
    '<div class="bda-example-preview-cover">' +
    '<span class="bda-sheet">' + drawnHtml(example.skill, title) + '</span>' +
    '</div>' +
    (points.length ? (
      '<div style="font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary);margin-bottom:6px">' + esc(t('examplePointsTitle')) + '</div>' +
      '<ul class="bda-example-points">' + points.map(pt => '<li>' + esc(pt) + '</li>').join('') + '</ul>'
    ) : '') +
    (!example.html && !EXAMPLE_TEMPLATES[example.id] ? ('<p style="margin:10px 0 0;font-size:12px">' + esc(t('exampleSkeleton')) + '</p>') : '') +
    '</div>' +
    '<div class="bda-dialog-actions">' +
    '<button type="button" class="bda-btn" id="exampleClose">' + esc(t('close')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" id="exampleStartBtn">' + esc(t('recreate')) + '</button>' +
    '</div>'
  );
  document.getElementById('exampleClose').onclick = closeDialog;
  document.getElementById('exampleStartBtn').onclick = async () => {
    const startBtn = document.getElementById('exampleStartBtn');
    await startOfficialExample(example, startBtn);
    closeDialog();
  };
}

function renderExamples() {
  document.getElementById('examples').innerHTML = OFFICIAL_EXAMPLES.map(example =>
    '<li class="bda-example"><span class="bda-example-skill">' + typeIconSvg(example.skill, 16) + esc(skillText(example.skill, 'name')) + '</span>' +
    '<h3>' + esc(exampleText(example, 'title')) + '</h3><p>' + esc(exampleText(example, 'desc')) + '</p>' +
    '<div class="bda-example-actions"><button type="button" class="bda-btn" data-act="preview" data-example="' + esc(example.id) + '">' + esc(t('preview')) + '</button>' +
    '<button type="button" class="bda-btn" data-primary="true" data-act="start" data-example="' + esc(example.id) + '">' + esc(t('recreate')) + '</button></div></li>'
  ).join('');
}

function renderRecipes() {
  document.getElementById('recipes').innerHTML = RECIPES.map(r =>
    '<li><button type="button" class="bda-tile" data-recipe="' + esc(r.id) + '">' +
    '<span class="bda-tile-art" style="min-height:40px;justify-content:flex-start"><span class="bda-tile-label" style="font-size:13px">' + esc(recipeText(r, 'title')) + '</span></span>' +
    '<span class="bda-recipe-desc" style="padding:0 2px">' + esc(recipeText(r, 'desc')) + '</span></button></li>'
  ).join('');
}

function renderAll() {
  document.documentElement.lang = locale();
  document.title = t('works') + ' · 设计中心';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
  document.getElementById('wsLabel').textContent = state.workspaceName ? t('workspace') + state.workspaceName : '';
  document.getElementById('languageBtn').textContent = t('languageButton');
  renderTiles();
  renderExamples();
  renderRecipes();
  renderItems();
}

async function reload() {
  try {
    const res = await transport.list();
    if (res?.ok) {
      reloadAttempts = 0;
      state.loadedOnce = true;
      state.artifacts = res.artifacts || [];
      state.columns = res.columns || [];
      state.types = res.types || [];
      state.runtime = res.runtime || state.runtime;
      state.voiceExists = Boolean(res.voice?.exists);
      state.workspaceName = res.workspaceName || '';
      state.workspaceRoot = res.workspaceRoot || '';
      state.workspaceError = res.workspaceError || '';
      document.getElementById('wsLabel').textContent = state.workspaceName ? t('workspace') + state.workspaceName : '';
      thumbCache.clear();
      renderTiles();
      renderItems();
      void fetchMissingThumbs();
      return;
    }
    throw new Error(res?.error || t('unknownError'));
  } catch (err) {
    if (reloadAttempts < 2) {
      reloadAttempts += 1;
      setTimeout(() => { void reload(); }, 400);
      return;
    }
    state.loadedOnce = true;
    const container = document.getElementById('container');
    if (container) {
      container.innerHTML = '<div class="bda-empty">' + SVG_ICONS.info +
        '<h2>' + esc(t('loadFailed') + (err?.message || t('unknownError'))) + '</h2>' +
        '<button type="button" class="bda-btn" id="retryLoadBtn">' + esc(t('retryLoad')) + '</button></div>';
      document.getElementById('retryLoadBtn').onclick = () => {
        reloadAttempts = 0;
        void reload();
      };
    }
  }
}

function bindEvents() {
  document.getElementById('tiles').onclick = (e) => {
    const btn = e.target.closest('.bda-tile');
    if (btn?.getAttribute('data-skill')) openCreateDialog(btn.getAttribute('data-skill'));
  };
  document.getElementById('humanizeBtn').onclick = openHumanizeDialog;
  document.getElementById('voiceBtn').onclick = () => openVoiceWorkbench('edit');
  document.getElementById('typesBtn').onclick = openTypesManager;

  document.getElementById('examples').onclick = async (e) => {
    const btn = e.target.closest('[data-example]');
    if (!btn) return;
    const example = OFFICIAL_EXAMPLES.find(x => x.id === btn.getAttribute('data-example'));
    if (!example) return;
    if (btn.getAttribute('data-act') === 'preview') {
      openExamplePreviewDialog(example);
      return;
    }
    await startOfficialExample(example, btn);
  };

  document.getElementById('recipes').onclick = async (e) => {
    const btn = e.target.closest('[data-recipe]');
    if (!btn) return;
    const res = await transport.start({ recipe: btn.getAttribute('data-recipe') });
    if (res?.ok) showToast(t('workflowSent', { outcome: res.outcome || 'chat' }));
    else {
      const copied = await copyText(res?.starter || '');
      if (copied) showToast(t('draftCopied') + (res?.error || ''));
      else showToast(t('workflowFailed') + (res?.error || ''));
    }
  };

  const container = document.getElementById('container');
  container.addEventListener('error', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('bda-thumb')) {
      e.target.remove();
    }
  }, true);

  container.onclick = async (e) => {
    const colBtn = e.target.closest('[data-col-act]');
    if (colBtn) {
      const grp = colBtn.closest('.bda-col-group');
      const sid = grp?.getAttribute('data-series-id');
      const col = state.columns.find(c => c.seriesId === sid);
      if (!col) return;
      const cAct = colBtn.getAttribute('data-col-act');
      if (cAct === 'toggle') {
        if (state.collapsedCols.has(sid)) state.collapsedCols.delete(sid);
        else state.collapsedCols.add(sid);
        writePreference('ps_collapsed_cols', JSON.stringify([...state.collapsedCols]));
        renderItems();
      } else if (cAct === 'next') {
        openNextIssueDialog(col);
      } else if (cAct === 'more') {
        showColumnMenu(col, colBtn);
      }
      return;
    }
    const itemEl = e.target.closest('.bda-item');
    if (!itemEl) return;
    const item = state.artifacts.find(a => a.root === itemEl.getAttribute('data-root'));
    if (!item) return;
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    if (act === 'open') await openItem(item);
    else if (act === 'pin') {
      await transport.update({ root: item.root, pinned: !item.pinned });
      await reload();
    } else if (act === 'more') {
      showActionsMenu(item, btn);
    }
  };

  document.getElementById('groupModeBtn').onclick = () => {
    state.groupByColumn = !state.groupByColumn;
    writePreference('ps_group_by_column', state.groupByColumn ? '1' : '0');
    renderItems();
  };
  document.getElementById('newColumnBtn').onclick = () => openColumnDialog();

  const qInput = document.getElementById('q');
  const clearSearchBtn = document.getElementById('clearSearch');
  qInput.oninput = () => {
    state.search = qInput.value;
    clearSearchBtn.className = state.search ? '' : 'hidden';
    renderItems();
  };
  clearSearchBtn.onclick = () => {
    qInput.value = '';
    state.search = '';
    clearSearchBtn.className = 'hidden';
    qInput.focus();
    renderItems();
  };

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName || '';
    if (e.key === '/' && document.activeElement !== qInput && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag) && !document.querySelector('.bda-scrim:not(.hidden)')) {
      e.preventDefault();
      qInput.focus();
    } else if (e.key === 'Escape') {
      if (!document.getElementById('dialogScrim').classList.contains('hidden')) closeDialog();
      else if (document.getElementById('menuLayer').innerHTML) closeMenu();
      else if (qInput.value) clearSearchBtn.click();
    }
  });

  document.getElementById('viewModeBtn').onclick = () => {
    state.viewMode = state.viewMode === 'grid' ? 'list' : 'grid';
    writePreference('ps_view_mode', state.viewMode);
    renderItems();
  };
  document.getElementById('filterBtn').onclick = (e) => showFilterMenu(e.currentTarget);
  document.getElementById('reloadBtn').onclick = async () => {
    await reload();
    showToast(t('refreshed'));
  };
  document.getElementById('languageBtn').onclick = () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    writePreference('ps_lang', lang);
    try {
      const url = new URL(location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(history.state, '', url);
    } catch {}
    closeMenu();
    closeDialog();
    document.getElementById('toast').className = 'hidden';
    renderAll();
  };

  transport.onThemeChange((scheme) => {
    if (scheme) applyThemeScheme(scheme);
  });

  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(() => {
      const s = extractThemeScheme(null);
      if (s && document.documentElement.dataset.scheme !== s) {
        applyThemeScheme(s);
      }
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }

  transport.onRuntimeProgress((rt) => {
    if (!rt) return;
    state.runtime = rt;
    if (pendingWaitItem && runtimeWaitOpen) {
      updateRuntimeWaitUi(rt);
      if (rt.state === 'ready') {
        const nextItem = pendingWaitItem;
        closeDialog();
        showToast(t('runtimeReady'));
        void openItem(nextItem);
      }
    }
  });

  transport.onWorkspaceChanged(() => {
    closeMenu();
    void reload();
  });
}

async function init() {
  bindEvents();
  try {
    const boot = await transport.bootstrap();
    if (boot?.ok) {
      if (boot.str) {
        STR = {
          zh: { ...C2_FALLBACK_STR.zh, ...(boot.str.zh || {}) },
          en: { ...C2_FALLBACK_STR.en, ...(boot.str.en || {}) },
        };
      }
      if (boot.tints && typeof boot.tints === 'object') TINTS = boot.tints;
      if (Array.isArray(boot.skills)) {
        SKILLS_CONFIG = boot.skills;
        SKILL_MAP = Object.fromEntries(SKILLS_CONFIG.map(s => [s.id, s]));
      }
      if (Array.isArray(boot.recipes)) RECIPES = boot.recipes;
      if (Array.isArray(boot.officialExamples)) OFFICIAL_EXAMPLES = boot.officialExamples;
      if (Array.isArray(boot.exampleTemplates)) {
        EXAMPLE_TEMPLATES = Object.fromEntries(boot.exampleTemplates.map(id => [id, true]));
      } else if (boot.exampleTemplates && typeof boot.exampleTemplates === 'object') {
        EXAMPLE_TEMPLATES = boot.exampleTemplates;
      }
      if (typeof boot.voiceProfileTemplate === 'string') {
        VOICE_PROFILE_TEMPLATE = boot.voiceProfileTemplate;
      }
      const reqLang = new URLSearchParams(location.search).get('lang');
      const savedLang = readPreference('ps_lang');
      if (!reqLang && !savedLang && (boot.lang === 'zh' || boot.lang === 'en')) {
        lang = boot.lang;
      }
      const qScheme = new URLSearchParams(location.search).get('scheme');
      const manualScheme = readPreference('ps-scheme-manual') ? readPreference('ps-scheme') : '';
      const resolved = (qScheme === 'dark' || qScheme === 'light')
        ? qScheme
        : (manualScheme === 'dark' || manualScheme === 'light')
          ? manualScheme
          : (boot.hostScheme === 'dark' || boot.hostScheme === 'light')
            ? boot.hostScheme
            : extractThemeScheme(null);
      if (resolved) applyThemeScheme(resolved);
    }
  } catch (err) {
    showToast(t('loadFailed') + (err?.message || t('unknownError')));
  }
  renderAll();
  await reload();
}

void init();
