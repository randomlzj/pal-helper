import {
  solveBreedingCore,
  createBreedingIndex,
  predictBreedingChild,
  findAllParentPairsForTarget,
} from './vendor/breeding.js';

window.__errs = [];
window.addEventListener('error', (e) => window.__errs.push('ERR: ' + e.message + ' @' + (e.filename || '') + ':' + e.lineno));
window.addEventListener('unhandledrejection', (e) => window.__errs.push('REJ: ' + (e.reason?.stack || e.reason)));

/* ============================================================
 * 基础工具与常量
 * ============================================================ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FALLBACK_ICON = 'icons/T_icon_unknown.webp';

const ELEMENT_META = {
  Normal: { zh: '无', color: '#cbd5e1', icon: './icons/elements/T_Icon_element_s_00.webp' },
  Fire: { zh: '火', color: '#fb7185', icon: './icons/elements/T_Icon_element_s_01.webp' },
  Water: { zh: '水', color: '#38bdf8', icon: './icons/elements/T_Icon_element_s_02.webp' },
  Electricity: { zh: '雷', color: '#facc15', icon: './icons/elements/T_Icon_element_s_03.webp' },
  Leaf: { zh: '草', color: '#34d399', icon: './icons/elements/T_Icon_element_s_04.webp' },
  Ice: { zh: '冰', color: '#67e8f9', icon: './icons/elements/T_Icon_element_s_08.webp' },
  Dragon: { zh: '龙', color: '#c084fc', icon: './icons/elements/T_Icon_element_s_06.webp' },
  Earth: { zh: '地', color: '#d97706', icon: './icons/elements/T_Icon_element_s_07.webp' },
  Dark: { zh: '暗', color: '#a78bfa', icon: './icons/elements/T_Icon_element_s_05.webp' },
};
const WORK_META = {
  EmitFlame: { zh: '生火', icon: './icons/ui/T_icon_palwork_00.webp' },
  Watering: { zh: '浇水', icon: './icons/ui/T_icon_palwork_01.webp' },
  Seeding: { zh: '播种', icon: './icons/ui/T_icon_palwork_02.webp' },
  GenerateElectricity: { zh: '发电', icon: './icons/ui/T_icon_palwork_03.webp' },
  Handcraft: { zh: '手工', icon: './icons/ui/T_icon_palwork_04.webp' },
  Collection: { zh: '采集', icon: './icons/ui/T_icon_palwork_05.webp' },
  Deforest: { zh: '伐木', icon: './icons/ui/T_icon_palwork_06.webp' },
  Mining: { zh: '采矿', icon: './icons/ui/T_icon_palwork_07.webp' },
  ProductMedicine: { zh: '制药', icon: './icons/ui/T_icon_palwork_08.webp' },
  OilExtraction: { zh: '采油', icon: './icons/ui/T_icon_palwork_09.webp' },
  Cool: { zh: '冷却', icon: './icons/ui/T_icon_palwork_10.webp' },
  Transport: { zh: '搬运', icon: './icons/ui/T_icon_palwork_11.webp' },
  MonsterFarm: { zh: '牧场', icon: './icons/ui/T_icon_palwork_12.webp' },
};
const SLOT_META = {
  weapon: { zh: '武器' },
  helm: { zh: '头盔' },
  armor: { zh: '护甲' },
  accessory: { zh: '饰品' },
  other: { zh: '其他' },
};
const RARITY_META = {
  legendary: { zh: '传奇', cls: 'gold', int: 4, color: '#ffd86b' },
  epic: { zh: '史诗', cls: 'purple', int: 3, color: '#d0b4ff' },
  rare: { zh: '稀有', cls: 'blue', int: 2, color: '#8dc8ff' },
  uncommon: { zh: '少见', cls: 'green', int: 1, color: '#86efac' },
  common: { zh: '普通', cls: 'gray', int: 0, color: '#cbd5e1' },
};
const DB_RARITY = [
  { key: 'legendary', zh: '传奇', short: '传' }, { key: 'epic', zh: '史诗', short: '史' },
  { key: 'rare', zh: '稀有', short: '稀' }, { key: 'uncommon', zh: '少见', short: '罕' }, { key: 'common', zh: '普通', short: '普' },
];
const DB_CATS = ['全部', '武器', '防具', '饰品', '帕鲁素材', '材料', '食物', '消耗品', '弹药', '帕鲁球', '关键物品', '图纸', '其他'];
const KIND_META = {
  guaranteed: { zh: '必出', cls: 'gold' },
  chest: { zh: '宝箱', cls: 'blue' },
  boss: { zh: '头目掉落', cls: 'purple' },
  exchange: { zh: '兑换', cls: 'cyan' },
  merge: { zh: '合成台', cls: 'green' },
  endgame: { zh: '终局奖励', cls: 'orange' },
  quest: { zh: '任务', cls: 'cyan' },
  event: { zh: '活动', cls: 'orange' },
  builtin: { zh: '无常规掉落', cls: 'gray' },
  collab: { zh: '联动', cls: 'gray' },
  other: { zh: '其他', cls: 'gray' },
  craft: { zh: '制作', cls: 'green' },
  dungeon: { zh: '地下城', cls: 'orange' },
};
const LOC_KIND = { palbox: '帕鲁箱', party: '随身队伍', base: '据点打工', global_storage: '全局箱', other: '其他' };

const S = {
  api: null,
  dev: false,
  appVersion: '',
  game: null,
  blueprints: [],
  itemsDb: null,
  invByCode: new Map(),
  invTotals: new Map(),
  dbItemCounts: new Map(),
  dbItemLocs: new Map(),
  manifest: null,
  speciesById: new Map(),
  passivesById: new Map(),
  innatePalsByPassive: new Map(),
  skillsById: new Map(),
  passiveLabels: {},
  save: null,
  savePath: null,
  worlds: [],
  sig: null,
  activeTab: 'breed',
  habitats: null,
  breedIndex: null,
  ownedBp: new Map(),
  ownedBpOther: 0,
  pal: {
    kind: 'palbox', page: 1, selectedId: null, search: '', element: '', passive: '', gender: '', star: '', minIv: 0, sort: 'box',
  },
  breed: {
    sub: 'plan', targetId: '', passives: [], maxGen: 3, inventoryOnly: true, prioritizeHighIv: true, useGenderSwap: false,
    result: null, error: null, busy: false,
    calcId: null, activeRef: '', history: [], favorites: [],
    lookupMode: 'forward', lookA: '', lookB: '', lookTarget: '', lookOnlyOwned: false, lookShowAll: false,
  },
  bp: { slot: 'all', rarity: '', source: '', search: '', onlyMissing: false, selectedId: '', sort: 'default' },
  db: { cat: '全部', rarity: '', owned: 'all', sort: 'default', search: '', selectedId: '', quality: '', entries: [], byId: new Map(), filtered: [], renderLimit: 100 },
  map: {
    selectedId: '', search: '', onlyMissing: false, element: '',
    layers: { day: true, night: true, boss: false, travel: false, bounty: false, dungeon: false, tower: false, camp: false,
      ore: false, coal: false, sulfur: false, quartz: false, oil: false, hexolite: false, chromite: false, nightstar: false, soralite: false, fruit: false,
      merchant_wander: false, merchant_black: false, merchant_pal: false, merchant_medal: false, critic: false,
      ancient_lava: false, ancient_bark: false, ancient_bone: false, peach: false,
      ancient_ruin: false, sky_altar: false, watchtower: false, flower: false,
      paloxite: false, fishing_spot: false, fishing_rare: false, magnet: false, magnet_power: false },
    markerPanel: false, iconScale: 1,
    mapId: 'main', needFit: true,
    view: { scale: 1, tx: 0, ty: 0, inited: false },
  },
  dex: { selectedId: '', search: '', elements: new Set(), onlyOwned: false, onlyMissing: false, onlySpawn: false, onlyFavorite: false, favorites: new Set(), workTab: 'EmitFlame', workEl: '', workSize: '', rpMode: 'work', skillQuery: '', actQuery: '', passiveQuery: '', passiveTier: '', passiveCat: '', mountType: '', actEl: '' },
  update: {
    loaded: false, loading: false, error: '', currentVersion: '', latestVersion: '', hasUpdate: false,
    releases: [], downloading: false, applied: false, progress: null, pollTimer: null,
  },
};

/* ============================================================
 * 小工具
 * ============================================================ */
function showToast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove('show'), ms);
}
function showLoading(on, text = '正在读取存档…') {
  $('#loadingText').textContent = text;
  $('#loading').classList.toggle('hidden', !on);
}

/* ---- v2.14 应用内悬浮提示：替代浏览器原生 title 提示，避免被 360 当成弹出窗口拦截 ---- */
let _appTipEl = null, _appTipTarget = null;
function ensureAppTip() {
  if (_appTipEl && _appTipEl.isConnected) return _appTipEl;
  _appTipEl = document.createElement('div');
  _appTipEl.id = 'appTip';
  _appTipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(_appTipEl);
  return _appTipEl;
}
function convertAppTitles(root, includeSelf = false) {
  if (!root) return root;
  const list = [];
  if (includeSelf && root.nodeType === 1 && root.hasAttribute('title')) list.push(root);
  if (root.querySelectorAll) root.querySelectorAll('[title]').forEach((el) => list.push(el));
  for (const el of list) {
    const t = el.getAttribute('title');
    if (t) { if (!el.dataset.appTip) el.dataset.appTip = t; el.removeAttribute('title'); }
  }
  return root;
}
function positionAppTip(x, y) {
  const tip = _appTipEl; if (!tip || tip.style.display === 'none') return;
  const pad = 10, r = tip.getBoundingClientRect();
  let left = x + 14, top = y + 16;
  if (left + r.width > window.innerWidth - pad) left = x - r.width - 12;
  if (left < pad) left = pad;
  if (top + r.height > window.innerHeight - pad) top = y - r.height - 12;
  if (top < pad) top = pad;
  tip.style.left = Math.round(left) + 'px';
  tip.style.top = Math.round(top) + 'px';
}
function showAppTip(text, x, y) {
  if (!text) { hideAppTip(); return; }
  const tip = ensureAppTip();
  tip.textContent = text;
  tip.style.display = 'block';
  tip.style.left = '0px'; tip.style.top = '0px';
  positionAppTip(x, y);
}
function hideAppTip() {
  if (_appTipEl) _appTipEl.style.display = 'none';
  _appTipTarget = null;
}
function initAppTooltip() {
  convertAppTitles(document);
  document.addEventListener('pointerover', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('[title],[data-app-tip]') : null;
    if (!el) { hideAppTip(); return; }
    if (el.hasAttribute('title')) { const t = el.getAttribute('title'); if (t) el.dataset.appTip = t; el.removeAttribute('title'); }
    const tip = el.dataset.appTip;
    if (!tip) { hideAppTip(); return; }
    _appTipTarget = el;
    showAppTip(tip, e.clientX, e.clientY);
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!_appTipTarget) return;
    if (!_appTipTarget.isConnected) { hideAppTip(); return; }
    if (e.target && e.target.closest && e.target.closest('[data-app-tip]') === _appTipTarget) positionAppTip(e.clientX, e.clientY);
    else hideAppTip();
  }, true);
  document.addEventListener('pointerout', (e) => {
    if (!_appTipTarget) return;
    if (!e.relatedTarget || !_appTipTarget.contains(e.relatedTarget)) hideAppTip();
  }, true);
  document.addEventListener('pointerdown', () => hideAppTip(), true);
  window.addEventListener('scroll', () => hideAppTip(), true);
  window.addEventListener('blur', () => hideAppTip());
  document.addEventListener('visibilitychange', () => { if (document.hidden) hideAppTip(); });
}
function cleanSkillDesc(s) {
  return String(s || '').replace(/([。！？；，、：])\s+/g, '$1').replace(/\s*\n\s*/g, '').trim();
}
function species(id) {
  return S.speciesById.get(id) || S.speciesByLow?.get(String(id || '').toLowerCase()) || null;
}
// 存档里的物种 ID 大小写与数据表偶有差异（如 Sheepball / SheepBall），统一映射到标准 ID
function canonSpeciesId(id) {
  if (S.speciesById.has(id)) return id;
  return S.speciesByLow?.get(String(id || '').toLowerCase())?.id || id;
}
function passive(id) { return S.passivesById.get(id) || null; }
function skill(id) { return S.skillsById.get(id) || null; }
function spName(id) { return species(id)?.nameZh || id; }
function spIcon(id) {
  const p = species(id)?.iconPath;
  return p ? p.replace(/^\.\//, '') : FALLBACK_ICON;
}
function passiveName(id) { return S.passiveLabels[id] || id; }
function passivesOf(pal) { return (pal.passiveIds || []).filter((x) => Boolean(x)); }
function ivTotal(pal) { const v = pal.ivs || {}; return (v.hp || 0) + (v.shot || 0) + (v.melee || 0) + (v.defense || 0); }
function ivTotalPct(pal) { return Math.round(ivTotal(pal) / 4); }
function stars(n) { return n > 0 ? '★'.repeat(Math.min(4, n)) : ''; }
function genderHtml(g) {
  if (g === 'Male') return '<span class="gender-m" title="公">♂</span>';
  if (g === 'Female') return '<span class="gender-f" title="母">♀</span>';
  return '';
}
function elIcons(els, withLabel = false) {
  return (els || []).filter((e) => ELEMENT_META[e]).map((e) => `<img src="${ELEMENT_META[e].icon}" title="${ELEMENT_META[e].zh}" alt="${ELEMENT_META[e].zh}">${withLabel ? `<span>${ELEMENT_META[e].zh}</span>` : ''}`).join('');
}
function baseCampIndex(id) {
  if (!id || !S.save) return -1;
  return (S.save.baseCamps || []).findIndex((b) => b.baseCampId === id);
}
function locText(pal, compact = false) {
  const l = pal.location || { kind: 'other' };
  if (l.kind === 'palbox') return compact ? `箱 ${l.boxPage ?? '?'}-${l.boxSlot ?? '?'}` : `帕鲁箱 第 ${l.boxPage ?? '?'} 页 · 第 ${l.boxSlot ?? '?'} 格`;
  if (l.kind === 'party') return compact ? '队伍' : '随身队伍（出战 5 只）';
  if (l.kind === 'base') {
    const idx = baseCampIndex(l.baseCampId);
    return compact ? `据点${idx >= 0 ? idx + 1 : ''}` : `据点 ${idx >= 0 ? idx + 1 : ''} 打工中`;
  }
  if (l.kind === 'global_storage') return compact ? '全局箱' : '跨世界全局箱';
  return LOC_KIND[l.kind] || '未知位置';
}
function locSortKey(pal) {
  const l = pal.location || {};
  const k = { palbox: 0, party: 1, base: 2, global_storage: 3, other: 4 }[l.kind] ?? 9;
  return [k, l.boxPage || 0, l.boxSlot || 0];
}
function cmpLoc(a, b) {
  const x = locSortKey(a), y = locSortKey(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
function matchText(fields, q) {
  const s = (q || '').trim().toLowerCase();
  if (!s) return true;
  return fields.some((f) => f && String(f).toLowerCase().includes(s));
}
function tierCls(t) {
  return ['rainbow', 'gold', 'white', 'negative'].includes(t) ? t : 'none';
}
function locIcon(path) { return path ? path.replace(/^\.\//, '') : FALLBACK_ICON; }

/* ============================================================
 * 启动 & 存档加载
 * ============================================================ */
function initStatic(game, blueprints, manifest, habitats, mapMarkers, drops, itemsDb) {
  S.game = game;
  S.blueprints = blueprints || [];
  S.itemsDb = itemsDb || null;
  initDbEntries();
  S.manifest = manifest;
  S.habitats = habitats || null;
  S.mapMarkers = mapMarkers || null;
  S.drops = drops || null;
  S.speciesById = new Map(game.species.map((s) => [s.id, s]));
  S.speciesByLow = new Map(game.species.map((s) => [String(s.id).toLowerCase(), s]));
  S.passivesById = new Map(game.passives.map((p) => [p.id, p]));
  // v2.16 被动词条 → 固定自带该词条的帕鲁索引
  S.innatePalsByPassive = new Map();
  for (const sp of game.species) for (const pid of (sp.innatePassiveIds || [])) {
    if (!pid) continue;
    let arr = S.innatePalsByPassive.get(pid);
    if (!arr) { arr = []; S.innatePalsByPassive.set(pid, arr); }
    arr.push(sp);
  }
  for (const arr of S.innatePalsByPassive.values()) arr.sort((a, b) => dexZukanKey(a) - dexZukanKey(b));
  S.skillsById = new Map((game.activeSkills || []).map((k) => [k.id, k]));
  S.passiveLabels = Object.fromEntries(game.passives.map((p) => [p.id, p.nameZh]));
  S.breedIndex = createBreedingIndex(game.species, game.uniqueCombos);
  // v2.12 主动技能可学帕鲁索引（物种 learnset）
  S.skillLearners = new Map();
  for (const sp of game.species) for (const l of (sp.learnset || [])) {
    if (!l?.skillId) continue;
    let arr = S.skillLearners.get(l.skillId);
    if (!arr) { arr = []; S.skillLearners.set(l.skillId, arr); }
    arr.push({ sp, level: Number(l.level) || 0 });
  }
  for (const arr of S.skillLearners.values()) arr.sort((a, b) => (a.level - b.level) || String(a.sp.zukanIndex || '').localeCompare(String(b.sp.zukanIndex || ''), 'en', { numeric: true }));
}

function computeOwnedBlueprints() {
  const map = new Map(); // id -> [{where, count}]
  const add = (id, where) => {
    if (!id || !String(id).startsWith('Blueprint_')) return;
    const arr = map.get(id) || [];
    arr.push({ where });
    map.set(id, arr);
  };
  const catIds = new Set(S.blueprints.map((b) => b.id));
  let other = 0;
  if (S.save) {
    const seenOther = new Set();
    for (const pl of S.save.players || []) {
      for (const id of pl.ownedSchematicItemIds || []) { add(id, '背包'); if (!catIds.has(id)) seenOther.add(id); }
      for (const [k, v] of Object.entries(pl.inventoryItemCounts || {})) {
        if (k.startsWith('Blueprint_') && v > 0) { add(k, '背包'); if (!catIds.has(k)) seenOther.add(k); }
      }
    }
    (S.save.baseCamps || []).forEach((bc, i) => {
      for (const id of bc.storedSchematicItemIds || []) { add(id, `据点 ${i + 1} 箱子`); if (!catIds.has(id)) seenOther.add(id); }
    });
    other = seenOther.size;
  }
  S.ownedBp = map;
  S.ownedBpOther = other;
  computeInventory();
}
function bpOwnedLocations(id) {
  const arr = S.ownedBp.get(id) || [];
  if (!arr.length) return [];
  const cnt = new Map();
  for (const x of arr) cnt.set(x.where, (cnt.get(x.where) || 0) + 1);
  return Array.from(cnt.entries()).map(([where, count]) => ({ where, count }));
}

function worldLabel(w) {
  return `${w.label}  ·  ${w.mtimeText}`;
}
function fillWorldSelect() {
  const sel = $('#worldSelect');
  sel.innerHTML = S.worlds.map((w) => `<option value="${esc(w.path)}">${esc(worldLabel(w))}</option>`).join('');
  if (S.savePath) sel.value = S.savePath;
}
function updateHeaderMeta() {
  const w = S.save?.worldMeta;
  if (!w) { $('#saveMeta').textContent = ''; return; }
  const pl = S.save.players?.[0];
  const parts = [];
  if (w.worldName) parts.push(`世界「${w.worldName}」`);
  if (w.inGameDay) parts.push(`第 ${w.inGameDay} 天`);
  if (pl) parts.push(`${pl.nickname} Lv.${pl.level}`);
  if (w.saveTimestampIso) {
    try { parts.push('存档 ' + new Date(w.saveTimestampIso).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })); } catch (e) {}
  }
  parts.push(`解析 ${w.parseDurationMs}ms`);
  $('#saveMeta').textContent = parts.join(' · ');
}

async function loadSave(path, opts = {}) {
  if (!path) return;
  if (!opts.silent) showLoading(true, '正在读取存档…');
  try {
    const res = await S.api.load_save(path);
    if (!res || !res.ok) {
      if (!opts.silent) showToast('读取存档失败：' + (res?.error || '未知错误'), 4000);
      else console.warn('auto reload failed', res?.error);
      return;
    }
    S.save = res.save;
    S.savePath = res.path || path;
    S.sig = res.signature;
    S.worlds = S.worlds.map((w) => (w.path === S.savePath ? { ...w, mtimeText: w.mtimeText } : w));
    computeOwnedBlueprints();
    // 数据变更后的状态修正
    const pals = S.save.pals || [];
    if (S.pal.selectedId && !pals.some((p) => p.instanceId === S.pal.selectedId)) S.pal.selectedId = null;
    if (!S.pal.selectedId) {
      const first = pals.find((p) => p.location?.kind === 'palbox' && p.location.boxPage === 1);
      if (first) S.pal.selectedId = first.instanceId;
    }
    const maxPage = Math.max(1, ...pals.filter((p) => p.location?.kind === 'palbox').map((p) => p.location.boxPage || 1));
    if (S.pal.page > maxPage) S.pal.page = maxPage;
    updateHeaderMeta();
    fillWorldSelect();
    renderActiveView();
    if (opts.auto) showToast('检测到存档更新，已自动刷新');
  } catch (e) {
    console.error(e);
    if (!opts.silent) showToast('读取存档异常：' + (e?.message || e), 4000);
  } finally {
    if (!opts.silent) showLoading(false);
  }
}

let _polling = false;
async function pollSignature() {
  if (_polling || !S.api || !S.savePath || !S.save) return;
  _polling = true;
  try {
    const sig = await S.api.get_signature(S.savePath);
    if (sig && S.sig && sig !== S.sig) {
      await loadSave(S.savePath, { silent: true, auto: true });
    }
  } catch (e) { /* ignore */ }
  _polling = false;
}

function renderActiveView() {
  if (S.activeTab === 'breed') updateBreedView();
  else if (S.activeTab === 'blueprint') updateBlueprintView();
  else if (S.activeTab === 'map') updateMapView();
  else if (S.activeTab === 'dex') updateDexView();
  else if (S.activeTab === 'update') updateUpdateView();
}
function switchTab(name) {
  // 离开地图时清空 SVG 标记（可能上千个图标节点），避免切到图鉴/帕鲁库后仍拖慢全局渲染
  if (S.activeTab === 'map' && name !== 'map') {
    const svg = $('#mapSvg'); if (svg) { svg.innerHTML = ''; svg._mkScale = ''; }
  }
  S.activeTab = name;
  $$('#mainTabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  $$('#main .view').forEach((v) => v.classList.toggle('hidden', v.id !== 'view-' + name));
  renderActiveView();
}

/* ============================================================
 * 帕鲁库视图
 * ============================================================ */
function initPalboxView() {
  const root = $('#view-palbox');
  root.innerHTML = `
    <div class="stat-row" id="pbStats"></div>
    <div class="toolbar">
      <div class="seg" id="pbKindSeg">
        <button data-kind="palbox" class="active">帕鲁箱</button>
        <button data-kind="party">队伍</button>
        <button data-kind="base">据点打工</button>
        <button data-kind="all">全部</button>
      </div>
      <div class="search-wrap"><input type="search" id="pbSearch" placeholder="搜物种 / 拼音简拼 / 英文名…"><button class="clr" id="pbSearchClr" title="清空">×</button></div>
      <select id="pbElement" class="small-sel"><option value="">全部属性</option>${Object.entries(ELEMENT_META).map(([k, v]) => `<option value="${k}">${v.zh}属性</option>`).join('')}</select>
      <select id="pbPassive" class="small-sel"><option value="">全部词条</option></select>
      <select id="pbGender" class="small-sel"><option value="">性别不限</option><option value="Male">♂ 公</option><option value="Female">♀ 母</option></select>
      <select id="pbStar" class="small-sel"><option value="">星级不限</option><option value="1">1★ 以上</option><option value="2">2★ 以上</option><option value="3">3★ 以上</option><option value="4">4★ 满星</option></select>
      <select id="pbMinIv" class="small-sel"><option value="0">IV 不限</option><option value="50">IV 均值 ≥ 50</option><option value="70">IV 均值 ≥ 70</option><option value="80">IV 均值 ≥ 80</option><option value="90">IV 均值 ≥ 90</option></select>
      <select id="pbSort" class="small-sel">
        <option value="box">按箱页顺序</option>
        <option value="level">按等级从高到低</option>
        <option value="iv">按 IV 均值从高到低</option>
        <option value="star">按星级从高到低</option>
        <option value="name">按物种名称</option>
      </select>
    </div>
    <div class="palbox-layout">
      <div class="palbox-main">
        <div id="pbPagebar"></div>
        <div id="pbContent"></div>
      </div>
      <aside class="palbox-aside" id="pbDetail"></aside>
    </div>`;

  $$('#pbKindSeg button', root).forEach((b) => b.addEventListener('click', () => {
    S.pal.kind = b.dataset.kind;
    $$('#pbKindSeg button', root).forEach((x) => x.classList.toggle('active', x === b));
    updatePalbox();
  }));
  const bind = (id, key, ev = 'change') => {
    const el = $('#' + id);
    el.addEventListener(ev, () => {
      S.pal[key] = key === 'minIv' ? Number(el.value) : el.value;
      if (key === 'search') { S.pal.page = 1; }
      updatePalbox();
    });
  };
  bind('pbSearch', 'search', 'input');
  bind('pbElement', 'element'); bind('pbPassive', 'passive'); bind('pbGender', 'gender'); bind('pbStar', 'star'); bind('pbMinIv', 'minIv'); bind('pbSort', 'sort');
  $('#pbSearchClr', root).addEventListener('click', () => { $('#pbSearch').value = ''; S.pal.search = ''; updatePalbox(); });

  // 事件委托：选页 / 选帕鲁
  root.addEventListener('click', (e) => {
    const pgBtn = e.target.closest('[data-page]');
    if (pgBtn) { S.pal.page = Number(pgBtn.dataset.page); updatePalbox(); return; }
    const card = e.target.closest('[data-pal-id]');
    if (card) {
      S.pal.selectedId = card.dataset.palId;
      updatePalbox();
    }
  });
}

function filteredPals() {
  if (!S.save) return [];
  const f = S.pal;
  const hasFilter = Boolean(f.search.trim() || f.element || f.passive || f.gender || f.star || f.minIv > 0);
  let list = (S.save.pals || []).filter((p) => {
    const lk = p.location?.kind || 'other';
    if (f.kind !== 'all' && !hasFilter) { if (lk !== f.kind) return false; }
    else if (f.kind !== 'all' && hasFilter) {
      // 有筛选条件时，按当前选中的位置范围过滤
      if (f.kind === 'base' ? lk !== 'base' : lk !== f.kind) return false;
    }
    const sp = species(p.speciesId);
    if (f.search.trim()) {
      const q = f.search.trim();
      const ok = matchText([sp?.nameZh, sp?.nameEn, sp?.py, sp?.pyi, p.nickname, p.speciesId, sp?.zukanIndex ? '#' + sp.zukanIndex : ''], q);
      if (!ok) return false;
    }
    if (f.element && !(sp?.elements || []).includes(f.element)) return false;
    if (f.passive && !(p.passiveIds || []).includes(f.passive)) return false;
    if (f.gender && p.gender !== f.gender) return false;
    if (f.star && (p.condensationStar || 0) < Number(f.star)) return false;
    if (f.minIv > 0 && ivTotalPct(p) < f.minIv) return false;
    return true;
  });
  const sort = hasFilter ? f.sort : (f.sort === 'box' ? 'box' : f.sort);
  if (sort === 'level') list.sort((a, b) => (b.level || 0) - (a.level || 0) || cmpLoc(a, b));
  else if (sort === 'iv') list.sort((a, b) => ivTotal(b) - ivTotal(a) || cmpLoc(a, b));
  else if (sort === 'star') list.sort((a, b) => (b.condensationStar || 0) - (a.condensationStar || 0) || ivTotal(b) - ivTotal(a));
  else if (sort === 'name') list.sort((a, b) => spName(a.speciesId).localeCompare(spName(b.speciesId), 'zh-Hans-CN'));
  else list.sort(cmpLoc);
  return { list, hasFilter };
}

function palTileInner(pal, slotNo) {
  const sp = species(pal.speciesId);
  const st = pal.condensationStar || 0;
  const tags = [];
  if (pal.isBoss) tags.push('<span class="mini-tag">头目</span>');
  if (pal.isLucky) tags.push('<span class="mini-tag lucky">幸运</span>');
  if (pal.awakeningTier > 0) tags.push('<span class="mini-tag awake">觉</span>');
  return `
    <span class="lv">Lv.${pal.level}</span>
    ${st > 0 ? `<span class="star">${stars(st)}</span>` : ''}
    <div class="badges">${tags.slice(0, 2).join('')}</div>
    <img class="pic" src="${spIcon(pal.speciesId)}" alt="" loading="lazy">
    <div class="nm">${esc(pal.nickname || sp?.nameZh || pal.speciesId)}</div>
    <div class="sub">${genderHtml(pal.gender)}<span>IV ${ivTotalPct(pal)}</span></div>`;
}

function updatePalbox() {
  if (!S.save) return;
  const pals = S.save.pals || [];
  const palbox = pals.filter((p) => p.location?.kind === 'palbox');
  const party = pals.filter((p) => p.location?.kind === 'party');
  const base = pals.filter((p) => p.location?.kind === 'base');
  const uniq = new Set(pals.map((p) => canonSpeciesId(p.speciesId))).size;
  const special = pals.filter((p) => p.isBoss || p.isLucky).length;
  const maxPage = Math.max(1, ...palbox.map((p) => p.location.boxPage || 1));
  const totalPages = Math.max(32, maxPage);
  $('#pbStats').innerHTML = `
    <div class="stat"><span class="k">库存帕鲁总数</span><span class="v">${pals.length}<small>只</small></span></div>
    <div class="stat"><span class="k">帕鲁箱</span><span class="v">${palbox.length}<small>/ ${totalPages * 30}（${maxPage} 页有帕鲁）</small></span></div>
    <div class="stat"><span class="k">随身队伍</span><span class="v">${party.length}<small>只</small></span></div>
    <div class="stat"><span class="k">据点打工</span><span class="v">${base.length}<small>只</small></span></div>
    <div class="stat"><span class="k">物种数（去重）</span><span class="v">${uniq}<small>/ ${S.game.species.length}</small></span></div>
    <div class="stat"><span class="k">头目 / 幸运</span><span class="v">${special}<small>只</small></span></div>`;

  // 词条下拉：只列出库存中实际出现过的词条，按出现次数排序
  const pCount = new Map();
  for (const p of pals) for (const id of p.passiveIds || []) pCount.set(id, (pCount.get(id) || 0) + 1);
  const selP = $('#pbPassive');
  const curP = S.pal.passive;
  selP.innerHTML = '<option value="">全部词条</option>' + Array.from(pCount.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => `<option value="${esc(id)}">${esc(passiveName(id))}（${n}）</option>`).join('');
  selP.value = curP;

  const { list, hasFilter } = filteredPals();
  const f = S.pal;
  const showBox = f.kind === 'palbox' && !hasFilter && f.sort === 'box';

  if (showBox) {
    // ---------- 箱页网格 ----------
    const page = Math.min(Math.max(1, f.page), maxPage);
    S.pal.page = page;
    const bySlot = new Map();
    for (const p of palbox) if ((p.location.boxPage || 1) === page) bySlot.set(p.location.boxSlot || 0, p);
    // 页签：只显示有帕鲁的页 + 当前页附近空页
    const usedPages = new Set(palbox.map((p) => p.location.boxPage));
    let tabs = '';
    for (let i = 1; i <= totalPages; i++) {
      const show = usedPages.has(i) || i === page || i === page - 1 || i === page + 1;
      if (!show) continue;
      tabs += `<button data-page="${i}" class="${i === page ? 'cur' : ''} ${usedPages.has(i) ? 'has' : ''}">${i}</button>`;
    }
    $('#pbPagebar').innerHTML = `
      <div class="pagebar">
        <button class="btn small arrow" data-page="${Math.max(1, page - 1)}" ${page <= 1 ? 'disabled' : ''}>◀ 上一页</button>
        <div class="pg">${tabs}</div>
        <button class="btn small arrow" data-page="${Math.min(totalPages, page + 1)}" ${page >= totalPages ? 'disabled' : ''}>下一页 ▶</button>
        <span class="page-usage">第 <b style="color:var(--accent)">${page}</b> / ${totalPages} 页 · 本页 ${bySlot.size} / 30 格</span>
      </div>`;
    let html = '<div class="box-grid">';
    for (let s = 1; s <= 30; s++) {
      const p = bySlot.get(s);
      if (!p) { html += `<div class="slot empty"><span class="slot-no">#${s}</span></div>`; continue; }
      html += `<div class="slot ${p.instanceId === f.selectedId ? 'selected' : ''}" data-pal-id="${p.instanceId}">${palTileInner(p, s)}</div>`;
    }
    html += '</div>';
    $('#pbContent').innerHTML = html;
  } else {
    // ---------- 筛选结果 / 其他位置列表 ----------
    $('#pbPagebar').innerHTML = `<div class="pagebar"><span class="muted" style="font-size:12.5px">共匹配 <b style="color:var(--accent)">${list.length}</b> 只${hasFilter ? '（已应用筛选条件）' : ''}${!hasFilter && f.kind !== 'all' ? ' · 当前范围：' + (LOC_KIND[f.kind] || '') : ''}</span></div>`;
    if (!list.length) {
      $('#pbContent').innerHTML = `<div class="card empty-hint"><div class="big">🔍</div>没有符合条件的帕鲁，试试放宽筛选条件</div>`;
    } else {
      let html = '<div class="pal-grid-list">';
      for (const p of list) {
        const sp = species(p.speciesId);
        const st = p.condensationStar || 0;
        const tags = [];
        if (st > 0) tags.push(`<span class="mini-tag" style="color:var(--gold)">${stars(st)}</span>`);
        if (p.isBoss) tags.push('<span class="mini-tag">头目</span>');
        if (p.isLucky) tags.push('<span class="mini-tag" style="color:#9ad2f6">幸运</span>');
        if (p.awakeningTier > 0) tags.push(`<span class="mini-tag" style="color:#cdb6fa">觉醒${p.awakeningTier}</span>`);
        const pv = passivesOf(p).slice(0, 3).map((id) => {
          const pa = passive(id);
          return `<span class="mini-tag tier-text-${tierCls(pa?.tier)}">${esc(passiveName(id))}</span>`;
        }).join('');
        html += `<div class="pal-card ${p.instanceId === f.selectedId ? 'selected' : ''}" data-pal-id="${p.instanceId}">
          <div class="top"><img class="pic" src="${spIcon(p.speciesId)}" alt="" loading="lazy">
            <div style="min-width:0"><div class="nm">${esc(p.nickname || sp?.nameZh || p.speciesId)}</div>
            <div class="meta">Lv.${p.level} ${genderHtml(p.gender)} <span>IV ${ivTotalPct(p)}</span></div></div></div>
          <div class="meta">${(sp?.elements || []).map((e) => `<img src="${ELEMENT_META[e]?.icon || ''}" style="width:13px;height:13px" alt="">`).join('')}<span class="loc">${locText(p, true)}</span></div>
          <div class="tags">${tags.join('')}${pv}</div>
        </div>`;
      }
      html += '</div>';
      $('#pbContent').innerHTML = html;
    }
  }
  updatePalDetail();
}

function updatePalDetail() {
  const aside = $('#pbDetail');
  const pal = (S.save?.pals || []).find((p) => p.instanceId === S.pal.selectedId);
  if (!pal) {
    aside.innerHTML = `<div class="detail empty-hint"><div class="big">🐾</div>点击左侧任意一只帕鲁<br>查看完整属性、词条与个体值</div>`;
    return;
  }
  const sp = species(pal.speciesId);
  const st = pal.condensationStar || 0;
  const v = pal.ivs || {};
  const ivRow = (label, val) => {
    const cls = val >= 90 ? 'high' : val >= 65 ? 'mid' : 'low';
    return `<div class="iv-row ${cls}"><span>${label}</span><div class="iv-bar"><i style="width:${Math.max(2, val)}%"></i></div><span class="iv-val">${val}</span></div>`;
  };
  const passives = passivesOf(pal).map((id) => {
    const p = passive(id);
    return `<div class="passive-item tier-${tierCls(p?.tier)}"><span class="dot"></span><div><div class="pname">${esc(p?.nameZh || id)}</div><div class="pdesc">${esc(p?.descZh || '')}</div></div></div>`;
  }).join('') || '<div class="dim">无被动词条</div>';
  const skills = (pal.equippedActiveSkills || []).map((id) => {
    const sk = skill(id);
    if (!sk) return `<div class="skill-row"><span>${esc(id)}</span></div>`;
    return `<div class="skill-row"><span>${ELEMENT_META[sk.element] ? `<img src="${ELEMENT_META[sk.element].icon}" style="width:14px;height:14px;vertical-align:-2px;margin-right:4px" alt="">` : ''}${esc(sk.nameZh)}</span><span class="r">威力 ${sk.power} · 冷却 ${sk.cooldown}s</span></div>`;
  }).join('') || '<div class="dim">无</div>';
  const work = Object.entries(sp?.workSuitability || {}).filter(([, lv]) => lv > 0).map(([k, lv]) => {
    const m = WORK_META[k];
    return `<span class="work-chip">${m ? `<img src="${m.icon}" alt="">` : ''}${m?.zh || k} <b>Lv.${lv}</b>${pal.workSuitabilityBonus?.[k] ? `<span style="color:var(--gold)">+${pal.workSuitabilityBonus[k]}</span>` : ''}</span>`;
  }).join('') || '<span class="dim">无工作适应性</span>';
  const tags = [];
  if (pal.isBoss) tags.push('<span class="pill gold">头目</span>');
  if (pal.isLucky) tags.push('<span class="pill blue">幸运</span>');
  if (pal.isMutated) tags.push(`<span class="pill purple">突变${pal.mutationTag ? '·' + esc(pal.mutationTag) : ''}</span>`);
  if (pal.awakeningTier > 0) tags.push(`<span class="pill purple">觉醒 ${pal.awakeningTier}</span>`);

  aside.innerHTML = `<div class="detail">
    <div class="detail-head">
      <img class="big-pic" src="${spIcon(pal.speciesId)}" alt="">
      <div style="min-width:0">
        <div class="nm">${esc(sp?.nameZh || pal.speciesId)} ${genderHtml(pal.gender)} ${st > 0 ? `<span style="color:var(--gold);font-size:13px">${stars(st)}</span>` : ''}</div>
        <div class="en">${esc(sp?.nameEn || '')}${sp?.zukanIndex ? ` · No.${esc(sp.zukanIndex)}` : ''}</div>
        <div class="el-row">${elIcons(sp?.elements, true)}</div>
      </div>
    </div>
    ${tags.length ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:9px">${tags.join('')}</div>` : ''}
    <div class="detail-actions">
      <button class="btn small" data-open-dex="${esc(pal.speciesId)}" title="查看图鉴数据，并可跳转到地图查看该帕鲁的活动位置">📖 查看图鉴 / 活动位置</button>
    </div>
    <div class="detail-sec">
      <div class="kv-grid">
        <div class="kv"><div class="k">等级</div><div class="v">Lv.${pal.level}</div></div>
        <div class="kv"><div class="k">浓缩星级</div><div class="v" style="color:${st > 0 ? 'var(--gold)' : 'inherit'}">${st > 0 ? stars(st) : '0 星'}</div></div>
        <div class="kv"><div class="k">位置</div><div class="v" style="font-size:12px;line-height:1.7">${esc(locText(pal, true))}</div></div>
      </div>
      <div class="muted" style="font-size:11.5px;margin-top:7px">${esc(locText(pal))}${pal.nickname ? ' · 昵称：' + esc(pal.nickname) : ''}</div>
    </div>
    <div class="detail-sec">
      <h4>个体值 IV（0–100） · 均值 ${ivTotalPct(pal)}</h4>
      ${ivRow('生命', v.hp || 0)}${ivRow('攻击', v.shot || 0)}${ivRow('近战', v.melee || 0)}${ivRow('防御', v.defense || 0)}
    </div>
    <div class="detail-sec">
      <h4>被动词条（${passivesOf(pal).length}/4）</h4>
      <div class="passive-list">${passives}</div>
    </div>
    <div class="detail-sec">
      <h4>已装备主动技能</h4>
      ${skills}
    </div>
    <div class="detail-sec">
      <h4>工作适应性</h4>
      <div class="work-row">${work}</div>
    </div>
    ${sp?.partnerSkillNameZh ? `<div class="detail-sec"><h4>伙伴技能</h4><div style="font-size:12.5px;font-weight:600">${esc(sp.partnerSkillNameZh)}</div><div class="muted" style="font-size:11.5px;margin-top:3px">${esc(sp.partnerSkillDescZh || '')}</div></div>` : ''}
  </div>`;
}

/* ============================================================
 * 通用弹窗：物种选择 / 词条选择
 * ============================================================ */
function closeModal() { $('#modalRoot').innerHTML = ''; }
function openSpeciesPicker({ title = '选择帕鲁物种', selected = '', onPick }) {
  const owned = new Map();
  for (const p of S.save?.pals || []) { const id = canonSpeciesId(p.speciesId); owned.set(id, (owned.get(id) || 0) + 1); }
  $('#modalRoot').innerHTML = `<div class="modal-mask"><div class="modal">
    <div class="modal-head"><span class="ttl">${esc(title)}</span><input type="search" id="spPickSearch" placeholder="输入中文名 / 拼音 / 简拼 / 英文名 / 图鉴编号…" autofocus><button class="close" data-close>×</button></div>
    <div class="modal-body"><div class="species-pick-grid" id="spPickGrid"></div></div></div></div>`;
  const render = () => {
    const q = $('#spPickSearch').value;
    const list = S.game.species.filter((s) => matchText([s.nameZh, s.nameEn, s.py, s.pyi, s.zukanIndex ? '#' + s.zukanIndex : '', s.id], q));
    $('#spPickGrid').innerHTML = list.map((s) => {
      const n = owned.get(s.id) || 0;
      return `<button class="sp-pick ${s.id === selected ? 'selected' : ''}" data-sp-id="${s.id}">
        <img src="${locIcon(s.iconPath)}" alt="">
        <div style="min-width:0"><div class="nm">${esc(s.nameZh)} <span class="dim" style="font-weight:400;font-size:10.5px">#${esc(s.zukanIndex || '')}</span></div>
        <div class="sub">${(s.elements || []).map((e) => `<img src="${ELEMENT_META[e]?.icon || ''}" alt="">`).join('')}${(s.elements || []).map((e) => ELEMENT_META[e]?.zh || e).join('·')}</div></div>
        <span class="own ${n ? '' : 'zero'}">${n ? '库存 ' + n : '未拥有'}</span>
      </button>`;
    }).join('') || '<div class="empty-hint">没有匹配的物种</div>';
  };
  render();
  $('#spPickSearch').addEventListener('input', render);
  $('#modalRoot').onclick = (e) => {
    if (e.target.closest('[data-close]') || e.target.classList.contains('modal-mask')) return closeModal();
    const btn = e.target.closest('[data-sp-id]');
    if (btn) { const id = btn.dataset.spId; closeModal(); onPick(id); }
  };
  $('#modalRoot').onkeydown = (e) => { if (e.key === 'Escape') closeModal(); };
  setTimeout(() => $('#spPickSearch')?.focus(), 30);
}

function openPassivePicker({ selected = [], onPick, title = '选择期望的被动词条' }) {
  // 统计库存中每种词条出现的次数 + 该词条下的帕鲁数（含目标词条时的候选）
  const cnt = new Map();
  for (const p of S.save?.pals || []) for (const id of p.passiveIds || []) cnt.set(id, (cnt.get(id) || 0) + 1);
  let filterTier = 'all';
  $('#modalRoot').innerHTML = `<div class="modal-mask"><div class="modal">
    <div class="modal-head"><span class="ttl">${esc(title)}</span><input type="search" id="psPickSearch" placeholder="搜词条名 / 效果 / 拼音简拼…" autofocus><button class="close" data-close>×</button></div>
    <div class="modal-body">
      <div class="seg" id="psTierSeg" style="margin-bottom:10px">
        <button data-tier="all" class="active">全部</button><button data-tier="rainbow">彩虹</button><button data-tier="gold">金色</button><button data-tier="white">白色</button><button data-tier="negative">负面</button><button data-tier="owned">库存已有</button>
      </div>
      <div class="passive-pick-list" id="psPickList"></div>
    </div></div></div>`;
  const dotCls = (t) => `tier-${['rainbow', 'gold', 'white', 'negative'].includes(t) ? t : 'none'}-dot`;
  const render = () => {
    const q = $('#psPickSearch').value;
    const list = S.game.passives.filter((p) => {
      if (filterTier === 'owned') { if (!cnt.get(p.id)) return false; }
      else if (filterTier !== 'all' && p.tier !== filterTier) return false;
      return matchText([p.nameZh, p.descZh, p.py, p.pyi, p.nameEn, p.id], q);
    }).sort((a, b) => (cnt.get(b.id) || 0) - (cnt.get(a.id) || 0));
    $('#psPickList').innerHTML = list.map((p) => {
      const n = cnt.get(p.id) || 0;
      const dis = selected.includes(p.id);
      return `<button class="passive-pick" data-ps-id="${p.id}" ${dis ? 'disabled style="opacity:.45"' : ''}>
        <span class="dot ${dotCls(p.tier)}"></span>
        <span class="nm">${esc(p.nameZh)}</span>
        <span class="desc">${esc(p.descZh || '')}</span>
        <span class="own ${n ? '' : 'zero'}">${n ? '库存 ' + n + ' 只' : '库存无'}</span>
      </button>`;
    }).join('') || '<div class="empty-hint">没有匹配的词条</div>';
  };
  render();
  $('#psPickSearch').addEventListener('input', render);
  $('#psTierSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tier]'); if (!b) return;
    filterTier = b.dataset.tier;
    $$('#psTierSeg button').forEach((x) => x.classList.toggle('active', x === b));
    render();
  });
  $('#modalRoot').onclick = (e) => {
    if (e.target.closest('[data-close]') || e.target.classList.contains('modal-mask')) return closeModal();
    const btn = e.target.closest('[data-ps-id]');
    if (btn && !btn.disabled) { const id = btn.dataset.psId; closeModal(); onPick(id); }
  };
  $('#modalRoot').onkeydown = (e) => { if (e.key === 'Escape') closeModal(); };
  setTimeout(() => $('#psPickSearch')?.focus(), 30);
}

/* ============================================================
 * 配种规划视图
 * ============================================================ */
function initBreedView() {
  const root = $('#view-breed');
  root.innerHTML = `
    <div class="subtabs" id="breedSubtabs">
      <button data-sub="plan" class="active">多代配种规划</button>
      <button data-sub="lookup">配方正反查</button>
    </div>
    <div id="breedPlanWrap">
      <div class="breed-top">
        <div class="card breed-form">
          <div class="target-row">
            <div class="col-target">
              <div class="field-label">目标子代</div>
              <button class="picker-btn" id="breedTargetBtn"></button>
            </div>
            <div class="col-passive">
              <div class="field-label">期望必带词条 <span class="dim">最多 4 个 · 留空则只规划物种</span></div>
              <div class="slot-passives" id="breedPassiveSlots"></div>
            </div>
          </div>
          <div class="opt-row">
            <div class="group">搜索深度：<div class="seg" id="breedGenSeg">
              <button data-gen="1">1 代</button><button data-gen="2">2 代</button><button data-gen="3" class="active">3 代</button><button data-gen="4">4 代</button>
            </div></div>
            <label class="check" title="关闭后允许方案中使用库存没有的野生帕鲁（白板、无目标词条）作为亲代"><input type="checkbox" id="breedInvOnly" checked> 仅使用库存帕鲁</label>
            <label class="check" title="同物种同词条时优先挑选个体值更高的库存帕鲁"><input type="checkbox" id="breedHighIv" checked> 优先高个体值</label>
            <label class="check" title="允许方案使用同性别的库存帕鲁配对（或忽略特殊配方的性别要求），每次需要转换会在方案里标注「性别转换药 ×N」"><input type="checkbox" id="breedGenderSwap"> 使用转换性别药</label>
          </div>
          <div class="run-row">
            <button class="btn primary" id="breedRunBtn">开始计算配种路线</button>
            <span class="hint" id="breedHint"></span>
          </div>
        </div>
        <div class="card breed-fav-card" id="breedFavCard"></div>
        <div class="card breed-recent-card" id="breedRecentCard"></div>
        <div class="card breed-side">
          <div class="panel-title">库存摘要</div>
          <div id="breedSideStats"></div>
        </div>
      </div>
      <div id="breedResult"></div>
    </div>
    <div id="breedLookupWrap" class="hidden"></div>`;

  $('#breedSubtabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sub]'); if (!b) return;
    S.breed.sub = b.dataset.sub;
    $$('#breedSubtabs button').forEach((x) => x.classList.toggle('active', x === b));
    $('#breedPlanWrap').classList.toggle('hidden', S.breed.sub !== 'plan');
    $('#breedLookupWrap').classList.toggle('hidden', S.breed.sub !== 'lookup');
    updateBreedView();
  });

  $('#breedTargetBtn').addEventListener('click', () => {
    openSpeciesPicker({ title: '选择目标子代', selected: S.breed.targetId, onPick: (id) => { S.breed.targetId = id; updateBreedForm(); } });
  });
  $('#breedPassiveSlots').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm-passive]');
    if (rm) { S.breed.passives = S.breed.passives.filter((x) => x !== rm.dataset.rmPassive); updateBreedForm(); return; }
    if (e.target.closest('#breedAddPassive')) {
      if (S.breed.passives.length >= 4) return showToast('最多选择 4 个期望词条');
      openPassivePicker({ selected: S.breed.passives, onPick: (id) => { if (!S.breed.passives.includes(id) && S.breed.passives.length < 4) S.breed.passives.push(id); updateBreedForm(); } });
    }
  });
  $('#breedGenSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-gen]'); if (!b) return;
    S.breed.maxGen = Number(b.dataset.gen);
    $$('#breedGenSeg button').forEach((x) => x.classList.toggle('active', x === b));
  });
  $('#breedInvOnly').addEventListener('change', (e) => { S.breed.inventoryOnly = e.target.checked; });
  $('#breedHighIv').addEventListener('change', (e) => { S.breed.prioritizeHighIv = e.target.checked; });
  $('#breedGenderSwap').addEventListener('change', (e) => { S.breed.useGenderSwap = e.target.checked; });
  $('#breedRunBtn').addEventListener('click', runBreed);
  $('#breedResult').addEventListener('click', (e) => {
    const favBtn = e.target.closest('[data-fav-plan]');
    if (favBtn) {
      e.preventDefault(); e.stopPropagation();
      togglePlanFavorite(Number(favBtn.dataset.favPlan));
    }
  });
  $('#breedResult').addEventListener('mouseover', (e) => {
    const node = e.target.closest('.node');
    if (!node || (e.relatedTarget && node.contains(e.relatedTarget))) return;
    applyPlanHover(node.dataset.instKey || null);
  });
  $('#breedResult').addEventListener('mouseout', (e) => {
    const node = e.target.closest('.node');
    if (!node) return;
    if (e.relatedTarget && node.contains(e.relatedTarget)) return;
    const next = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('.node') : null;
    if (next && next.closest('[data-plan-canvas]') === node.closest('[data-plan-canvas]')) applyPlanHover(next.dataset.instKey || null);
    else applyPlanHover(null);
  });
  const onPanelClick = (e) => {
    const fav = e.target.closest('[data-fav-id]');
    if (fav) {
      const f = (S.breed.favorites || []).find((x) => x.id === fav.dataset.favId);
      if (f) openBreedRecord(f, f.planIdx, 'fav:' + f.id);
      return;
    }
    const hist = e.target.closest('[data-hist-id]');
    if (hist) {
      const h = (S.breed.history || []).find((x) => x.id === hist.dataset.histId);
      if (h) openBreedRecord(h, 0, 'hist:' + h.id);
    }
  };
  $('#breedFavCard').addEventListener('click', onPanelClick);
  $('#breedRecentCard').addEventListener('click', onPanelClick);
}

function ownedPassiveCounts() {
  const cnt = new Map();
  for (const p of S.save?.pals || []) for (const id of p.passiveIds || []) cnt.set(id, (cnt.get(id) || 0) + 1);
  return cnt;
}
function ownedSpeciesCounts() {
  const cnt = new Map();
  for (const p of S.save?.pals || []) { const id = canonSpeciesId(p.speciesId); cnt.set(id, (cnt.get(id) || 0) + 1); }
  return cnt;
}

function updateBreedForm() {
  const tb = $('#breedTargetBtn');
  if (!tb) return;
  const invEl = $('#breedInvOnly'), hiEl = $('#breedHighIv'), swEl = $('#breedGenderSwap');
  if (invEl) invEl.checked = !!S.breed.inventoryOnly;
  if (hiEl) hiEl.checked = !!S.breed.prioritizeHighIv;
  if (swEl) swEl.checked = !!S.breed.useGenderSwap;
  $$('#breedGenSeg button').forEach((x) => x.classList.toggle('active', Number(x.dataset.gen) === S.breed.maxGen));
  const sp = species(S.breed.targetId);
  const owned = ownedSpeciesCounts().get(S.breed.targetId) || 0;
  tb.innerHTML = sp
    ? `<img class="pic" src="${locIcon(sp.iconPath)}" alt=""><div><div style="font-weight:800;font-size:14px">${esc(sp.nameZh)} <span class="dim" style="font-weight:400;font-size:11px">#${esc(sp.zukanIndex || '')}</span></div><div class="sub muted" style="font-size:11px">${(sp.elements || []).map((e) => ELEMENT_META[e]?.zh || e).join(' / ')} · 库存 ${owned} 只 · 配种值 ${sp.combiRank}</div></div><span style="margin-left:auto;color:var(--muted);font-size:12px">更换 ›</span>`
    : `<span class="ph">点击选择目标帕鲁…</span><span style="margin-left:auto;color:var(--muted)">选择 ›</span>`;
  const slot = $('#breedPassiveSlots');
  let ph = '';
  for (const id of S.breed.passives) {
    const p = passive(id);
    ph += `<span class="slot-passive tier-${tierCls(p?.tier)}">${esc(p?.nameZh || id)}<button class="x" data-rm-passive="${esc(id)}" title="移除">×</button></span>`;
  }
  if (S.breed.passives.length < 4) ph += `<span class="slot-passive add" id="breedAddPassive">＋ 添加词条（${S.breed.passives.length}/4）</span>`;
  slot.innerHTML = ph;

  const pals = S.save?.pals || [];
  const counts = { palbox: 0, party: 0, base: 0, global_storage: 0, other: 0 };
  for (const p of pals) counts[p.location?.kind || 'other'] = (counts[p.location?.kind || 'other'] || 0) + 1;
  const pl = S.save?.players?.[0];
  const cake = pl?.inventoryItemCounts?.Cake03 ?? pl?.inventoryItemCounts?.Cake ?? 0;
  const pCnt = ownedPassiveCounts();
  $('#breedSideStats').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:7px;font-size:12.5px">
      <div style="display:flex;justify-content:space-between"><span class="muted">库存帕鲁</span><b>${pals.length} 只</b></div>
      <div style="display:flex;justify-content:space-between"><span class="muted">帕鲁箱 / 队伍 / 据点</span><span>${counts.palbox || 0} / ${counts.party || 0} / ${counts.base || 0}</span></div>
      <div style="display:flex;justify-content:space-between"><span class="muted">箱内蛋糕余量</span><b style="color:var(--gold)">🍰 ${cake}</b></div>
      <div style="border-top:1px solid var(--line);margin:4px 0"></div>
      <div class="muted" style="font-size:11.5px;line-height:1.7">每个配种步骤消耗 1 个蛋糕；求解器会按「代数 → 蛋糕 → 词条命中率 → 个体值」综合评分排序。${S.breed.passives.length ? `<br>所选词条库存：${S.breed.passives.map((id) => `${esc(passiveName(id))} <b style="color:${pCnt.get(id) ? 'var(--accent)' : 'var(--red)'}">${pCnt.get(id) || 0}只</b>`).join('、')}` : ''}</div>
    </div>`;
  $('#breedHint').textContent = sp ? (S.breed.passives.length ? `目标：${sp.nameZh} · 必带 ${S.breed.passives.length} 个词条 · 最多 ${S.breed.maxGen} 代` : `目标：${sp.nameZh} · 只规划物种 · 最多 ${S.breed.maxGen} 代`) : '请先选择目标子代';
  $('#breedRunBtn').disabled = !sp || !S.save;
}

function updateBreedView() {
  if (!S.save) return;
  updateBreedForm();
  if (S.breed.sub === 'plan') renderBreedResult();
  else renderBreedLookup();
}

function routeTargetNode(route) {
  const consumerOf = new Map();
  for (const n of route.nodes || []) {
    if (n.parentAStepId) consumerOf.set(n.parentAStepId, n);
    if (n.parentBStepId) consumerOf.set(n.parentBStepId, n);
  }
  return (route.nodes || []).find((n) => !consumerOf.has(n.stepId)) || route.nodes?.[route.nodes.length - 1] || null;
}
function routeSatisfiesPassives(route, req) {
  if (!req?.length) return true;
  const root = routeTargetNode(route);
  const have = root?.expectedPassives || [];
  return req.every((id) => have.includes(id));
}

function runBreed() {
  if (!S.breed.targetId) return showToast('请先选择目标子代');
  if (!S.save) return showToast('尚未读取到存档');
  const pals = S.save.pals || [];
  const pCnt = ownedPassiveCounts();
  const req = S.breed.passives.slice();
  // 目标词条在库存里完全不存在时，若开启“仅使用库存”则 solver 仍会尽力找带部分词条的方案
  try {
    const t0 = performance.now();
    const solveAt = (gen) => solveBreedingCore({
      targetSpeciesId: S.breed.targetId,
      requiredPassiveIds: req,
      preferredPassiveIds: [],
      inventoryOnly: S.breed.inventoryOnly,
      maxGenerations: gen,
      prioritizeHighIv: S.breed.prioritizeHighIv,
      allowGenderSwap: S.breed.useGenderSwap,
      ownedPals: pals,
      speciesList: S.game.species,
      uniqueCombos: S.game.uniqueCombos,
    }, { timeBudgetMs: 1800, nodeBudget: 90000, maxRoutes: 5, passiveLabels: S.passiveLabels });
    let res = solveAt(S.breed.maxGen);
    let effectiveGen = S.breed.maxGen;
    let autoExpanded = null;
    // 优先保证必带词条：当前深度内没有任何方案带齐词条时，自动加深代数寻找带齐方案
    if (req.length && !(res.routes || []).some((rt) => routeSatisfiesPassives(rt, req))) {
      for (let g = S.breed.maxGen + 1; g <= 4; g++) {
        const r2 = solveAt(g);
        if ((r2.routes || []).some((rt) => routeSatisfiesPassives(rt, req))) {
          res = r2;
          effectiveGen = g;
          autoExpanded = { from: S.breed.maxGen, to: g };
          break;
        }
      }
    }
    // 只要存在带齐词条的方案，就把没带齐的排在后面（不显示）
    if (req.length && (res.routes || []).some((rt) => routeSatisfiesPassives(rt, req))) {
      res = { ...res, routes: res.routes.filter((rt) => routeSatisfiesPassives(rt, req)) };
    }
    if (autoExpanded) {
      const names = req.map((id) => `「${passiveName(id)}」`).join('、');
      res = { ...res, note: `所选 ${autoExpanded.from} 代内没有能带齐必带词条${names}的方案，已自动扩展到 ${autoExpanded.to} 代搜索，下面只列出带齐词条的方案。` + (res.note || '') };
    }
    S.breed.result = res;
    S.breed.error = null;
    S.breed.autoExpanded = autoExpanded;
    S.breed.effectiveGen = effectiveGen;
    S.breed.elapsed = Math.round(performance.now() - t0);
    S.breed.missingPassives = S.breed.passives.filter((id) => !(pCnt.get(id) > 0));
    const calcId = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    S.breed.calcId = calcId;
    const rec = {
      id: calcId,
      targetId: S.breed.targetId,
      passives: S.breed.passives.slice(),
      maxGen: S.breed.maxGen,
      options: { inventoryOnly: S.breed.inventoryOnly, prioritizeHighIv: S.breed.prioritizeHighIv, useGenderSwap: S.breed.useGenderSwap },
      result: S.breed.result,
      elapsed: S.breed.elapsed,
      effectiveGen: S.breed.effectiveGen,
      autoExpanded: S.breed.autoExpanded,
      missingPassives: S.breed.missingPassives,
      createdAt: Date.now(),
    };
    const sig = JSON.stringify([rec.targetId, rec.passives, rec.maxGen, rec.options]);
    S.breed.history = [rec, ...(S.breed.history || []).filter((h) => JSON.stringify([h.targetId, h.passives, h.maxGen, h.options || {}]) !== sig)].slice(0, 3);
    S.breed.activeRef = 'hist:' + calcId;
    saveBreedMeta();
  } catch (e) {
    console.error(e);
    S.breed.result = null;
    S.breed.error = e?.message || String(e);
    S.breed.calcId = null;
    S.breed.activeRef = '';
  }
  renderBreedResult();
}

function nodePassiveTags(ids) {
  return (ids || []).map((id) => {
    const p = passive(id);
    return `<span class="pill ${p?.tier === 'rainbow' ? 'purple' : p?.tier === 'gold' ? 'gold' : p?.tier === 'negative' ? 'red' : 'gray'}" style="font-size:10.5px;padding:0 6px">${esc(p?.nameZh || id)}</span>`;
  }).join('');
}

/* ---------- 配种方案记录：收藏方案 / 最近计算（两个独立卡片） ---------- */
const BREED_META_KEY = 'pal_breed_meta_v1';
function loadBreedMeta() {
  try {
    const raw = localStorage.getItem(BREED_META_KEY);
    if (!raw) return;
    const m = JSON.parse(raw);
    if (!m || typeof m !== 'object') return;
    if (Array.isArray(m.history)) S.breed.history = m.history.filter((x) => x && x.id && x.result).slice(0, 3);
    if (Array.isArray(m.favorites)) S.breed.favorites = m.favorites.filter((x) => x && x.id && x.result).slice(0, 12);
  } catch (_) {}
}
function saveBreedMeta() {
  try {
    localStorage.setItem(BREED_META_KEY, JSON.stringify({
      history: S.breed.history || [],
      favorites: S.breed.favorites || [],
    }));
  } catch (_) {}
}
function breedPassiveSummary(ids) {
  const arr = (ids || []).map((id) => passiveName(id));
  return arr.length ? arr.join(' · ') : '无目标词条';
}
function renderBreedHistoryPanel() {
  const favBox = $('#breedFavCard'), histBox = $('#breedRecentCard');
  if (!favBox || !histBox) return;
  const b = S.breed;
  const favs = b.favorites || [];
  const hist = b.history || [];
  const favHtml = favs.length ? favs.map((f) => `
    <button class="bh-item ${b.activeRef === 'fav:' + f.id ? 'active' : ''}" data-fav-id="${esc(f.id)}" title="打开 ${esc(spName(f.targetId))} · 方案 ${f.planIdx + 1}">
      <img src="${spIcon(f.targetId)}" alt="">
      <span class="bh-main">
        <span class="bh-line"><b>${esc(spName(f.targetId))}</b><span class="bh-plan">方案 ${f.planIdx + 1}</span></span>
        <span class="bh-sub">${esc(breedPassiveSummary(f.passives))}</span>
      </span>
      <span class="bh-go">›</span>
    </button>`).join('') : `<div class="bh-empty">点方案右上角的「☆ 收藏」固定到这里</div>`;
  // 最下方是最新计算，依次往上排
  const histAsc = hist.slice().reverse();
  const histHtml = histAsc.length ? histAsc.map((h) => `
    <button class="bh-item ${b.activeRef === 'hist:' + h.id ? 'active' : ''}" data-hist-id="${esc(h.id)}" title="点击显示 ${esc(spName(h.targetId))} 的方案：${esc(breedPassiveSummary(h.passives))}">
      <img src="${spIcon(h.targetId)}" alt="">
      <span class="bh-main">
        <span class="bh-line"><b>${esc(spName(h.targetId))}</b><span class="bh-tag">${esc(String(h.effectiveGen || h.maxGen || '?'))} 代</span></span>
        <span class="bh-sub">${esc(breedPassiveSummary(h.passives))}</span>
      </span>
      <span class="bh-go">›</span>
    </button>`).join('') : `<div class="bh-empty">计算一次配种路线后，会自动保留最近 3 条</div>`;
  favBox.innerHTML = `
    <div class="bh-card-head">
      <div class="panel-title"><span class="bh-ttl-ic star">★</span>收藏的方案</div>
      <span class="bh-hint">${favs.length}</span>
    </div>
    <div class="bh-list fav">${favHtml}</div>`;
  histBox.innerHTML = `
    <div class="bh-card-head">
      <div class="panel-title"><span class="bh-ttl-ic clock">◷</span>最近计算</div>
      <span class="bh-hint">${hist.length}/3</span>
    </div>
    <div class="bh-list hist">${histHtml}</div>`;
}
function openBreedRecord(rec, planIdx, ref) {
  if (!rec || !rec.result) return;
  const b = S.breed;
  b.calcId = rec.calcId || rec.id || ('c' + Date.now().toString(36));
  b.targetId = rec.targetId;
  b.passives = (rec.passives || []).slice(0, 4);
  if (rec.maxGen) b.maxGen = rec.maxGen;
  const opt = rec.options || {};
  if (typeof opt.inventoryOnly === 'boolean') b.inventoryOnly = opt.inventoryOnly;
  if (typeof opt.prioritizeHighIv === 'boolean') b.prioritizeHighIv = opt.prioritizeHighIv;
  if (typeof opt.useGenderSwap === 'boolean') b.useGenderSwap = opt.useGenderSwap;
  b.result = rec.result;
  b.error = null;
  b.autoExpanded = rec.autoExpanded || null;
  b.effectiveGen = rec.effectiveGen || rec.maxGen || b.maxGen;
  b.elapsed = rec.elapsed || rec.result?.elapsedMs || 0;
  b.missingPassives = rec.missingPassives || [];
  b.activeRef = ref;
  b.sub = 'plan';
  $('#breedPlanWrap')?.classList.remove('hidden');
  $('#breedLookupWrap')?.classList.add('hidden');
  $$('#breedSubtabs button').forEach((x) => x.classList.toggle('active', x.dataset.sub === 'plan'));
  updateBreedForm();
  renderBreedResult();
  focusPlanCard(planIdx);
}
let _planFocusTimer = null;
function focusPlanCard(planIdx) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const card = document.querySelector(`#breedResult .plan-card[data-plan-idx="${planIdx}"]`);
    if (!card) return;
    $$('#breedResult .plan-card.plan-focus').forEach((x) => x.classList.remove('plan-focus'));
    card.classList.add('plan-focus');
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    clearTimeout(_planFocusTimer);
    _planFocusTimer = setTimeout(() => card.classList.remove('plan-focus'), 2200);
  }));
}
function togglePlanFavorite(planIdx) {
  const b = S.breed;
  if (!b.result?.routes?.[planIdx]) return;
  const calcId = b.calcId || (b.calcId = 'c' + Date.now().toString(36));
  b.favorites = b.favorites || [];
  const i = b.favorites.findIndex((f) => f.calcId === calcId && f.planIdx === planIdx);
  let on = false;
  let activeId = '';
  if (i >= 0) {
    b.favorites.splice(i, 1);
    showToast('已取消收藏');
  } else {
    if (b.favorites.length >= 12) return showToast('最多收藏 12 个方案');
    activeId = 'fav_' + Date.now().toString(36) + '_' + planIdx;
    b.favorites.unshift({
      id: activeId, calcId, targetId: b.targetId, passives: b.passives.slice(), planIdx,
      result: b.result, options: { inventoryOnly: b.inventoryOnly, prioritizeHighIv: b.prioritizeHighIv, useGenderSwap: b.useGenderSwap },
      maxGen: b.maxGen, effectiveGen: b.effectiveGen, elapsed: b.elapsed, autoExpanded: b.autoExpanded, missingPassives: b.missingPassives,
      createdAt: Date.now(),
    });
    on = true;
    showToast('已收藏：' + spName(b.targetId) + ' · 方案 ' + (planIdx + 1));
  }
  b.activeRef = on ? ('fav:' + activeId) : ((b.history || []).some((h) => h.id === calcId) ? 'hist:' + calcId : '');
  saveBreedMeta();
  $$('#breedResult [data-fav-plan]').forEach((btn) => {
    if (Number(btn.dataset.favPlan) !== planIdx) return;
    btn.classList.toggle('on', on);
    btn.textContent = on ? '★ 已收藏' : '☆ 收藏';
    btn.title = on ? '取消收藏该方案' : '收藏该方案，稍后可从「收藏的方案」快速打开';
  });
  renderBreedHistoryPanel();
}

// 同代排序：按上一层子代顺序，把同一对亲代紧挨着放（不再按「拥有/未拥有」拆开）
function orderRouteGens(gens) {
  for (let g = gens.length - 1; g >= 1; g--) {
    const prev = gens[g - 1];
    if (!prev.length) continue;
    const byId = new Map(prev.map((n) => [n.stepId, n]));
    const ordered = [];
    const used = new Set();
    for (const child of gens[g]) {
      for (const pid of [child.parentAStepId, child.parentBStepId]) {
        if (!pid || used.has(pid)) continue;
        const p = byId.get(pid);
        if (!p) continue;
        ordered.push(p);
        used.add(pid);
      }
    }
    for (const n of prev) if (!used.has(n.stepId)) ordered.push(n);
    gens[g - 1] = ordered;
  }
}

function renderBreedResult() {
  const box = $('#breedResult');
  if (!box) return;
  _planHoverInstKey = null;
  renderBreedHistoryPanel();
  const b = S.breed;
  if (b.error) {
    box.innerHTML = `<div class="result-note err">计算出错：${esc(b.error)}</div>`;
    return;
  }
  if (!b.result) {
    box.innerHTML = `<div class="card empty-hint"><div class="big">🧬</div>选好目标帕鲁和期望词条后，点击「开始计算配种路线」<br><span class="dim" style="font-size:12px">只会使用你存档中现有的帕鲁，并告诉你去箱子第几页第几格取哪只</span></div>`;
    return;
  }
  const res = b.result;
  let html = '';
  if (b.missingPassives?.length) {
    html += `<div class="result-note warn">⚠ 库存中没有任何帕鲁携带词条：${b.missingPassives.map((id) => `「${esc(passiveName(id))}」`).join('、')}。${b.inventoryOnly ? '可勾选取消「仅使用库存帕鲁」让方案借用野生帕鲁，或先去抓/配出带该词条的种宠。' : '当前方案只能从野外白板开始，需要先把该词条配到种宠上。'}</div>`;
  }
  const noteCls = res.routes?.length ? 'info' : 'warn';
  const targetName = spName(b.targetId);
  html += `<div class="result-note ${noteCls}">${esc(res.note || (res.routes?.length ? `已找到 ${res.routes.length} 条方案` : '未找到可行方案，可尝试放宽搜索深度 / 取消仅用库存 / 减少必带词条'))} <span class="dim">· 耗时 ${res.elapsedMs}ms${res.truncatedByBudget ? ' · 已达时间/节点预算上限，已返回当前最优解' : ''}</span></div>`;
  if (b.result.routes?.length) {
    b.result.routes.forEach((route, idx) => {
      const byId = new Map(route.nodes.map((n) => [n.stepId, n]));
      const maxGen = Math.max(...route.nodes.map((n) => n.generation));
      const synth = route.nodes.filter((n) => !n.sourcePal);
      // 根节点 = 没有被其他步骤当作亲代使用的节点（目标子代）
      const usedAsParent = new Set();
      for (const n of route.nodes) {
        if (n.parentAStepId) usedAsParent.add(n.parentAStepId);
        if (n.parentBStepId) usedAsParent.add(n.parentBStepId);
      }
      const root = route.nodes.find((n) => !usedAsParent.has(n.stepId)) || route.nodes[route.nodes.length - 1];
      const rootHave = root?.expectedPassives || [];
      const satisfied = b.passives.filter((id) => rootHave.includes(id)).length;
      const fullHit = !b.passives.length || satisfied === b.passives.length;
      const hitProb = fullHit ? synth.reduce((acc, n) => acc * (n.estimatedStepProbability || 1), 1) : 0;
      // 同一只帕鲁如果连续多代都要用，每一代都单独放一张卡（按 (stepId, 列) 建实例）。
      // 每个子代的两位亲代固定放到它左侧紧邻一列，重复使用就自然出现在每一代。
      const instByCol = Array.from({ length: maxGen + 1 }, () => []);
      const instSeen = new Set();
      const expandInst = (node, col) => {
        if (!node) return;
        const c = Math.max(0, Math.min(maxGen, col));
        const key = `${node.stepId}@${c}`;
        if (instSeen.has(key)) return;
        instSeen.add(key);
        instByCol[c].push({ node, col: c, key });
        if (c <= 0) return;
        const pa = byId.get(node.parentAStepId), pb = byId.get(node.parentBStepId);
        if (pa) expandInst(pa, c - 1);
        if (pb) expandInst(pb, c - 1);
      };
      expandInst(root, maxGen);
      for (const n of route.nodes) {
        if (!instByCol.some((arr) => arr.some((x) => x.node === n))) expandInst(n, Math.max(0, n.generation || 0));
      }
      // 列内排序：从右往左，按子代顺序把同一对亲代紧挨着放，并保留后续代所需的亲代
      const orderedByCol = instByCol.map((arr) => arr.slice());
      for (let g = maxGen - 1; g >= 0; g--) {
        const parents = new Map(orderedByCol[g].map((inst) => [inst.node.stepId, inst]));
        const out = [], used = new Set();
        for (const childInst of orderedByCol[g + 1]) {
          const n = childInst.node;
          for (const pid of [n.parentAStepId, n.parentBStepId]) {
            const inst = pid ? parents.get(pid) : null;
            if (inst && !used.has(inst.key)) { out.push(inst); used.add(inst.key); }
          }
        }
        for (const inst of orderedByCol[g]) if (!used.has(inst.key)) out.push(inst);
        orderedByCol[g] = out;
      }
      const gens = orderedByCol.map((arr) => arr.map((x) => x.node));
      const swapTotal = route.nodes.reduce((a, n) => a + (n.genderSwapCount || 0), 0);
      const isFav = (b.favorites || []).some((f) => f.calcId === b.calcId && f.planIdx === idx);
      let cols = '';
      gens.forEach((nodes, g) => {
        if (!nodes.length) return;
        const title = g === maxGen ? `G${g} · 目标子代` : g === 0 ? 'G0 · 配种起点' : `G${g} · 中间代 + 后续所需亲代`;
        cols += `<div class="step-col"><div class="step-col-title">${title}</div>`;
        for (const n of nodes) {
          const sp = species(n.speciesId);
          const isTarget = n === root;
          let inner = '';
          const src = n.sourcePal;
          if (src) {
            inner = `<span class="own-badge">拥有</span>
              <div class="nhead"><img src="${spIcon(n.speciesId)}" alt=""><div style="min-width:0"><div class="nm">${esc(sp?.nameZh || n.speciesId)} ${genderHtml(src.gender)} <span class="node-no">#${esc(sp?.zukanIndex || '')}</span></div><div class="sub">Lv.${src.level} · IV均值 ${ivTotalPct(src)}<span class="node-rank"> · 配种值 ${sp?.combiRank ?? '—'}</span>${(src.condensationStar || 0) > 0 ? `<span class="node-rank"> · ${stars(src.condensationStar)}</span>` : ''}</div></div></div>
              <div class="loc">📍 ${esc(locText(src))}</div>
              <div class="pp">${nodePassiveTags(src.passiveIds)}</div>`;
          } else {
            const a = byId.get(n.parentAStepId), c = byId.get(n.parentBStepId);
            const sw = n.genderSwapCount || 0;
            inner = `<div class="nhead"><img src="${spIcon(n.speciesId)}" alt=""><div style="min-width:0"><div class="nm">${esc(sp?.nameZh || n.speciesId)} <span class="node-no">#${esc(sp?.zukanIndex || '')}</span></div><div class="sub">${n.usedUniqueComboId ? '特殊固定配方' : '常规配种公式'}<span class="node-rank"> · 配种值 ${sp?.combiRank ?? '—'}</span></div></div></div>
              <div class="recipe">🧬 ${esc(a ? spName(a.speciesId) : '?')} × ${esc(c ? spName(c.speciesId) : '?')} → ${esc(sp?.nameZh || n.speciesId)}</div>
              ${sw > 0 ? `<div class="swap-note">⚠ 父母同性别或不符合该配方性别要求，需用「性别转换药」×${sw}（任选其中一只转换）</div>` : ''}
              <div class="pp">${nodePassiveTags(n.expectedPassives)}</div>
              <div class="prob"><span>本步命中率</span><b>${Math.round((n.estimatedStepProbability || 0) * 100)}%</b></div>
              <div class="prob"><span>消耗蛋糕</span><b>🍰 ${n.estimatedCakes ?? 1}</b></div>`;
          }
          const pa = src ? '' : ` data-parent-a="${esc(n.parentAStepId || '')}" data-parent-b="${esc(n.parentBStepId || '')}"`;
          const instKey = `${n.stepId}@${g}`;
          cols += `<div class="node clickable ${isTarget ? 'target' : ''} ${src ? 'owned' : ''}" data-step-id="${esc(n.stepId)}" data-col="${g}" data-inst-key="${esc(instKey)}" data-open-dex="${esc(n.speciesId)}" title="点击查看「${esc(sp?.nameZh || spName(n.speciesId))}」图鉴，并可跳转地图看活动位置"${pa}${isTarget ? ' data-target="1"' : ''}>${inner}</div>`;
        }
        cols += '</div>';
      });
      html += `<div class="plan-card" data-plan-idx="${idx}">
        <div class="plan-head">
          <span class="no">方案 ${idx + 1}</span>
          <span class="pill cyan">${route.totalGenerations} 代</span>
          <span class="pill gold">预估蛋糕 🍰 ${route.estimatedTotalCakes}</span>
          ${b.passives.length ? (fullHit ? `<span class="pill blue">必带词条 ${satisfied}/${b.passives.length} · 命中率 ${(hitProb * 100).toFixed(hitProb >= 0.1 ? 1 : 2)}%</span>` : `<span class="pill orange">必带词条 ${satisfied}/${b.passives.length} · 未带齐</span>`) : ''}
          <span class="pill green">综合评分 ${route.overallScore}</span>
          ${route.missingWildSpeciesIds?.length ? `<span class="pill orange">需野外补抓：${route.missingWildSpeciesIds.map((id) => esc(spName(id))).join('、')}</span>` : ''}
          ${swapTotal > 0 ? `<span class="pill pink">性别转换药 ×${swapTotal}</span>` : ''}
          <span class="spacer"></span>
          <button class="plan-fav-btn ${isFav ? 'on' : ''}" data-fav-plan="${idx}" title="${isFav ? '取消收藏该方案' : '收藏该方案，稍后可从「收藏的方案」快速打开'}">${isFav ? '★ 已收藏' : '☆ 收藏'}</button>
          <span class="dim" style="font-size:11.5px">目标：${esc(targetName)}</span>
        </div>
        <div class="plan-legend"><span><i class="lg-swatch owned"></i>绿框「拥有」= 库存帕鲁</span><span><i class="lg-swatch"></i>普通框 = 配种产出的中间代</span><span><i class="lg-swatch target"></i>目标子代</span><span>每两条线汇入同一个子代卡片 = 这一对亲代配出它</span></div>
        <div class="plan-scroll"><div class="plan-canvas" data-plan-canvas><svg class="plan-lines" xmlns="http://www.w3.org/2000/svg"></svg><div class="plan-steps">${cols}</div></div></div>
      </div>`;
    });
  }
  box.innerHTML = html;
  requestAnimationFrame(() => requestAnimationFrame(drawPlanLines));
}

// 用 SVG 贝塞尔曲线把「亲代 → 子代」连成配种树（类似家谱图）
function drawPlanLines() {
  const NS = 'http://www.w3.org/2000/svg';
  $$('#breedResult [data-plan-canvas]').forEach((canvas) => {
    const svg = canvas.querySelector('svg.plan-lines');
    if (!svg) return;
    const w = Math.max(canvas.scrollWidth, canvas.offsetWidth);
    const h = Math.max(canvas.scrollHeight, canvas.offsetHeight);
    svg.setAttribute('width', w); svg.setAttribute('height', h);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const cRect = canvas.getBoundingClientRect();
    const instMap = new Map();
    canvas.querySelectorAll('.node[data-inst-key]').forEach((el) => instMap.set(el.dataset.instKey, el));
    canvas.querySelectorAll('.node[data-parent-a]').forEach((child) => {
      const col = Number(child.dataset.col || 0);
      const a = instMap.get(`${child.dataset.parentA}@${col - 1}`), b = instMap.get(`${child.dataset.parentB}@${col - 1}`);
      if (!a && !b) return;
      const cr = child.getBoundingClientRect();
      const x2 = cr.left - cRect.left, y2 = cr.top - cRect.top + cr.height / 2;
      const isTarget = child.dataset.target === '1';
      [a, b].forEach((p) => {
        if (!p) return;
        const pr = p.getBoundingClientRect();
        const x1 = pr.right - cRect.left, y1 = pr.top - cRect.top + pr.height / 2;
        const dx = Math.max(30, (x2 - x1) * 0.45);
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
        path.setAttribute('class', isTarget ? 'pline gold' : 'pline');
        path.dataset.forChild = child.dataset.stepId || '';
        path.dataset.forChildInst = child.dataset.instKey || '';
        path.dataset.forParent = p.dataset.stepId || '';
        path.dataset.forParentInst = p.dataset.instKey || '';
        svg.appendChild(path);
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx', x1); dot.setAttribute('cy', y1); dot.setAttribute('r', 2.6);
        dot.setAttribute('class', isTarget ? 'pdot gold' : 'pdot');
        dot.dataset.forChild = child.dataset.stepId || '';
        dot.dataset.forChildInst = child.dataset.instKey || '';
        dot.dataset.forParent = p.dataset.stepId || '';
        dot.dataset.forParentInst = p.dataset.instKey || '';
        svg.appendChild(dot);
      });
      const tri = document.createElementNS(NS, 'path');
      tri.setAttribute('d', `M ${x2 - 1} ${y2} l -6.5 -3.8 v 7.6 z`);
      tri.setAttribute('class', isTarget ? 'phead gold' : 'phead');
      tri.dataset.forChild = child.dataset.stepId || '';
      tri.dataset.forChildInst = child.dataset.instKey || '';
      svg.appendChild(tri);
    });
  });
  if (_planHoverInstKey) applyPlanHover(_planHoverInstKey);
}
let _planHoverInstKey = null;
function applyPlanHover(instKey) {
  const box = $('#breedResult');
  if (!box) return;
  _planHoverInstKey = instKey || null;
  $$('.node.parent-hi, .node.hover-src', box).forEach((n) => n.classList.remove('parent-hi', 'hover-src'));
  $$('.plan-canvas.plan-hovering', box).forEach((c) => c.classList.remove('plan-hovering'));
  $$('.pline.line-hi, .pdot.line-hi, .phead.line-hi', box).forEach((el) => el.classList.remove('line-hi'));
  if (!instKey) return;
  const nodes = $$('.node', box).filter((n) => (n.dataset.instKey || '') === instKey);
  for (const node of nodes) {
    const pa = node.dataset.parentA, pb = node.dataset.parentB;
    if (!pa && !pb) continue;
    const canvas = node.closest('[data-plan-canvas]');
    if (!canvas) continue;
    const col = Number(node.dataset.col || 0);
    node.classList.add('hover-src');
    canvas.classList.add('plan-hovering');
    const all = $$('.node', canvas);
    [pa, pb].forEach((id) => {
      if (!id) return;
      const p = all.find((x) => x.dataset.stepId === id && Number(x.dataset.col || 0) === col - 1);
      if (p) p.classList.add('parent-hi');
    });
    $$('.pline, .pdot, .phead', canvas).forEach((el) => {
      if ((el.dataset.forChildInst || '') === instKey) el.classList.add('line-hi');
    });
  }
}
let _planResizeT = null;
window.addEventListener('resize', () => { clearTimeout(_planResizeT); _planResizeT = setTimeout(drawPlanLines, 120); });

/* ---------- 配方正反查 ---------- */
function initLookupSkeleton() {
  const wrap = $('#breedLookupWrap');
  wrap.innerHTML = `
    <div class="card lookup-box">
      <div class="seg" id="lkModeSeg" style="margin-bottom:14px">
        <button data-mode="forward" class="active">正向：A × B → 子代</button>
        <button data-mode="reverse">反向：目标子代 ← 全部父母组合</button>
      </div>
      <div id="lkForward">
        <div class="lookup-grid">
          <div class="lookup-col"><div class="field-label">亲代 A</div><button class="picker-btn" id="lkABtn"></button></div>
          <div class="lookup-col"><div class="field-label">亲代 B</div><button class="picker-btn" id="lkBBtn"></button></div>
        </div>
        <div class="lookup-result" id="lkForwardResult"></div>
      </div>
      <div id="lkReverse" class="hidden">
        <div class="lookup-grid">
          <div class="lookup-col" style="max-width:360px"><div class="field-label">目标子代</div><button class="picker-btn" id="lkTargetBtn"></button></div>
          <div class="lookup-col" style="padding-top:24px"><label class="check"><input type="checkbox" id="lkOnlyOwned"> 只看库存里能直接凑出的组合</label></div>
        </div>
        <div class="lookup-result" id="lkReverseResult"></div>
      </div>
    </div>`;
  $('#lkModeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]'); if (!b) return;
    S.breed.lookupMode = b.dataset.mode;
    $$('#lkModeSeg button').forEach((x) => x.classList.toggle('active', x === b));
    $('#lkForward').classList.toggle('hidden', S.breed.lookupMode !== 'forward');
    $('#lkReverse').classList.toggle('hidden', S.breed.lookupMode !== 'reverse');
    renderBreedLookup();
  });
  const pickBtnHtml = (id) => {
    const sp = species(id);
    return sp ? `<img class="pic" src="${locIcon(sp.iconPath)}" alt=""><div><div style="font-weight:800;font-size:14px">${esc(sp.nameZh)}</div><div class="muted" style="font-size:11px">#${esc(sp.zukanIndex || '')} · ${(sp.elements || []).map((e) => ELEMENT_META[e]?.zh || e).join('/')}</div></div><span style="margin-left:auto;color:var(--muted);font-size:12px">更换 ›</span>` : `<span class="ph">点击选择…</span>`;
  };
  $('#lkABtn').addEventListener('click', () => openSpeciesPicker({ title: '选择亲代 A', selected: S.breed.lookA, onPick: (id) => { S.breed.lookA = id; $('#lkABtn').innerHTML = pickBtnHtml(id); renderBreedLookup(); } }));
  $('#lkBBtn').addEventListener('click', () => openSpeciesPicker({ title: '选择亲代 B', selected: S.breed.lookB, onPick: (id) => { S.breed.lookB = id; $('#lkBBtn').innerHTML = pickBtnHtml(id); renderBreedLookup(); } }));
  $('#lkTargetBtn').addEventListener('click', () => openSpeciesPicker({ title: '选择目标子代', selected: S.breed.lookTarget, onPick: (id) => { S.breed.lookTarget = id; S.breed.lookShowAll = false; $('#lkTargetBtn').innerHTML = pickBtnHtml(id); renderBreedLookup(); } }));
  $('#lkOnlyOwned').addEventListener('change', (e) => { S.breed.lookOnlyOwned = e.target.checked; renderBreedLookup(); });
}

function spMini(id) {
  const sp = species(id);
  return `<span class="mini-sp"><img src="${spIcon(id)}" alt="">${esc(sp?.nameZh || id)}</span>`;
}
function renderBreedLookup() {
  const wrap = $('#breedLookupWrap');
  if (!wrap || !S.save) return;
  if (!S.breedIndex) S.breedIndex = createBreedingIndex(S.game.species, S.game.uniqueCombos);
  // 同步按钮内容
  const setBtn = (sel, id) => {
    const el = $(sel); if (!el) return;
    const sp = species(id);
    el.innerHTML = sp ? `<img class="pic" src="${locIcon(sp.iconPath)}" alt=""><div><div style="font-weight:800;font-size:14px">${esc(sp.nameZh)}</div><div class="muted" style="font-size:11px">#${esc(sp.zukanIndex || '')} · ${(sp.elements || []).map((e) => ELEMENT_META[e]?.zh || e).join('/')}</div></div><span style="margin-left:auto;color:var(--muted);font-size:12px">更换 ›</span>` : `<span class="ph">点击选择…</span>`;
  };
  setBtn('#lkABtn', S.breed.lookA); setBtn('#lkBBtn', S.breed.lookB); setBtn('#lkTargetBtn', S.breed.lookTarget);
  $('#lkOnlyOwned').checked = S.breed.lookOnlyOwned;
  if (S.breed.lookupMode === 'forward') {
    const box = $('#lkForwardResult');
    if (!S.breed.lookA || !S.breed.lookB) { box.innerHTML = '<div class="dim" style="font-size:12.5px">选择两个亲代物种，查看会生出什么子代。</div>'; return; }
    const r = predictBreedingChild(S.breed.lookA, S.breed.lookB, S.breedIndex);
    if (!r.child) { box.innerHTML = '<div class="result-note warn">这个组合无法通过配种产出子代（可能涉及特殊/召唤物物种）。</div>'; return; }
    const owned = ownedSpeciesCounts();
    let html = `<div class="source-group" style="margin-top:0">
      <div class="sg-head"><span class="pill ${r.isUnique ? 'purple' : 'cyan'}">${r.isUnique ? '特殊固定配方' : '常规 CombiRank 公式'}</span><span class="sg-label">${spMini(S.breed.lookA)} × ${spMini(S.breed.lookB)} → ${spMini(r.child.id)}</span></div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px">
        <img src="${locIcon(r.child.iconPath)}" style="width:64px;height:64px;object-fit:contain;background:rgba(255,255,255,.03);border-radius:12px" alt="">
        <div><div style="font-size:17px;font-weight:800">${esc(r.child.nameZh)} <span class="muted" style="font-size:12px;font-weight:400">${esc(r.child.nameEn || '')} · #${esc(r.child.zukanIndex || '')}</span></div>
        <div class="muted" style="font-size:12px;margin-top:3px">${(r.child.elements || []).map((e) => ELEMENT_META[e]?.zh || e).join(' / ')} · 平均配种值 ${r.avgRank} · 库存 ${owned.get(r.child.id) || 0} 只${r.isSameSpecies ? ' · 同种自交' : ''}</div></div>
      </div>`;
    if (r.genderSpecificOutcomes?.length) {
      html += `<div style="margin-top:8px;font-size:12px;color:#f8d68e">⚠ 该组合受性别影响，可能产出：${r.genderSpecificOutcomes.map((g) => `${g.parentAGender === 'Male' ? 'A公' : 'A母'}+${g.parentBGender === 'Male' ? 'B公' : 'B母'}→${esc(g.child.nameZh)}`).join('；')}</div>`;
    }
    html += '</div>';
    box.innerHTML = html;
  } else {
    const box = $('#lkReverseResult');
    if (!S.breed.lookTarget) { box.innerHTML = '<div class="dim" style="font-size:12.5px">选择目标子代，列出全部能配出它的父母组合（库存可配的排在前面）。</div>'; return; }
    const owned = Object.fromEntries(ownedSpeciesCounts());
    let pairs = findAllParentPairsForTarget(S.breed.lookTarget, S.breedIndex, owned);
    if (S.breed.lookOnlyOwned) pairs = pairs.filter((p) => p.ownedA > 0 && p.ownedB > 0);
    const limit = S.breed.lookShowAll ? pairs.length : 40;
    let html = `<div class="muted" style="font-size:12px;margin-bottom:8px">共 ${pairs.length} 组父母组合${S.breed.lookOnlyOwned ? '（仅库存可凑）' : ' · 库存可凑的排在前面'}，显示前 ${Math.min(limit, pairs.length)} 组</div>`;
    html += pairs.slice(0, limit).map((p) => `<div class="pair-row">
      ${spMini(p.a.id)} <span class="x">×</span> ${spMini(p.b.id)} <span class="x">→</span> <b style="font-size:12.5px">${esc(spName(S.breed.lookTarget))}</b>
      <div class="tags">${p.isUnique ? '<span class="pill purple">特殊配方</span>' : ''}${p.ownedA > 0 || p.ownedB > 0 ? `<span class="pill ${p.ownedA > 0 && p.ownedB > 0 ? 'green' : 'gray'}">库存 ${p.ownedA} × ${p.ownedB}</span>` : ''}</div>
    </div>`).join('');
    if (!pairs.length) html += '<div class="empty-hint">没有符合条件的父母组合</div>';
    else if (!S.breed.lookShowAll && pairs.length > 40) html += `<button class="btn small" id="lkShowAll">显示全部 ${pairs.length} 组</button>`;
    box.innerHTML = html;
    $('#lkShowAll')?.addEventListener('click', () => { S.breed.lookShowAll = true; renderBreedLookup(); });
  }
}

/* ============================================================
 * 地图 & 图鉴共用：活动分布数据访问
 * ============================================================ */
function habSpecies() { return S.habitats?.species || {}; }
function spawnRec(id) { return habSpecies()[id] || null; }
function pointMapOf(x, y) {
  const m = S.habitats?.maps;
  if (!m) return 'main';
  const t = m.tree?.bounds;
  if (t && x >= t.minX && x <= t.maxX && y >= t.minY && y <= t.maxY) return 'tree';
  return 'main';
}
function projectMap(mid, x, y) {
  const m = S.habitats.maps[mid];
  const b = m.bounds;
  return {
    u: ((y - b.minY) / (b.maxY - b.minY)) * (m.w || 8192),
    v: (1 - (x - b.minX) / (b.maxX - b.minX)) * (m.h || 8192),
  };
}
function spawnPointsOf(id) {
  const out = { main: { day: [], night: [], alpha: [] }, tree: { day: [], night: [], alpha: [] }, src: '' };
  const rec = spawnRec(id);
  if (!rec) return out;
  out.src = rec.src || '';
  for (const t of ['day', 'night']) {
    for (const p of rec[t] || []) out[pointMapOf(p[0], p[1])][t].push(p);
  }
  for (const a of rec.alpha || []) out[pointMapOf(a[0], a[1])].alpha.push(a);
  return out;
}
function zukanParts(sp) {
  const s = String(sp?.zukanIndex ?? '');
  const m = s.match(/^(\d+)(.*)$/);
  return { n: m ? Number(m[1]) : 9999, suf: m ? m[2] : s };
}
function cmpZukan(a, b) {
  const x = zukanParts(a), y = zukanParts(b);
  return (x.n - y.n) || x.suf.localeCompare(y.suf) || ((a.indexOrder || 0) - (b.indexOrder || 0));
}
function sortedSpecies() { return [...(S.game?.species || [])].sort(cmpZukan); }
function ownedCountsMap() {
  const m = new Map();
  for (const p of S.save?.pals || []) { const id = canonSpeciesId(p.speciesId); m.set(id, (m.get(id) || 0) + 1); }
  return m;
}
function regionText(r) {
  const lv = r.lvMin != null && r.lvMax != null ? ` Lv.${r.lvMin}${r.lvMax !== r.lvMin ? '–' + r.lvMax : ''}` : '';
  return `${r.name}${lv}`;
}
function spawnSummaryChips(id) {
  const rec = spawnRec(id);
  if (!rec) return '<span class="pill gray">无野外分布数据</span>';
  const sp = spawnPointsOf(id);
  const d = sp.main.day.length + sp.tree.day.length, n = sp.main.night.length + sp.tree.night.length;
  const a = sp.main.alpha.length + sp.tree.alpha.length;
  return `${d ? `<span class="pill gold">☀ 白天 ${d} 处</span>` : `<span class="pill gray">☀ 白天无</span>`}
    ${n ? `<span class="pill blue">☾ 夜晚 ${n} 处</span>` : `<span class="pill gray">☾ 夜晚无</span>`}
    ${a ? `<span class="pill orange">⚔ 头目点 ${a}</span>` : ''}
    ${sp.tree.day.length + sp.tree.night.length ? '<span class="pill purple">含世界树</span>' : ''}`;
}

/* 跨视图跳转入口：配种 / 帕鲁库 → 图鉴 → 地图 */
function openDexFor(sid) {
  sid = sid ? canonSpeciesId(sid) : sid;
  if (!sid || !species(sid)) return;
  S.dex.selectedId = sid;
  S.dex.search = '';
  S.dex.onlyOwned = false; S.dex.onlyMissing = false; S.dex.onlySpawn = false;
  S.dex.elements = new Set();
  switchTab('dex');
  setTimeout(() => {
    const x = $('#dexList .dex-item.selected'); if (x) x.scrollIntoView({ block: 'nearest' });
    const d = $('#dexDetail'); if (d) d.scrollTop = 0;
    revealDexRpSelected();
  }, 0);
}
function openMapFor(sid) {
  sid = sid ? canonSpeciesId(sid) : sid;
  if (!sid || !species(sid)) return;
  S.map.selectedId = sid;
  S.map.search = ''; S.map.onlyMissing = false; S.map.element = '';
  const sp = spawnPointsOf(sid);
  const mainN = sp.main.day.length + sp.main.night.length + sp.main.alpha.length;
  const treeN = sp.tree.day.length + sp.tree.night.length + sp.tree.alpha.length;
  S.map.mapId = mainN > 0 ? 'main' : (treeN > 0 ? 'tree' : 'main');
  // 帕鲁活动位置默认关闭（可在“帕鲁活动”切换白天/夜晚），避免首次进入就渲染活动点
  S.map.needFit = true;
  switchTab('map');
}
function openBreedFor(sid) {
  if (!sid || !species(sid)) return;
  S.breed.targetId = sid;
  S.breed.sub = 'plan';
  switchTab('breed');
  $('#breedPlanWrap')?.classList.remove('hidden');
  $('#breedLookupWrap')?.classList.add('hidden');
  $$('#breedSubtabs button').forEach((x) => x.classList.toggle('active', x.dataset.sub === 'plan'));
  updateBreedForm();
  $('#breedPlanWrap')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
/* ============================================================
 * 地图视图（活动分布 + 头目点 + 传送点）
 * ============================================================ */
const MAP_BASE = 1000; // 舞台基准边长（px），内部再按 8192 地图坐标缩放

// 地图独立筛选：与 PalDB 互动地图（map_markers.json）及现有分布层合并
const MAP_MARKER_DEFS = [
  { group: '商人与 NPC', items: [
    { key: 'merchant_wander', label: '流浪商人', icon: 'icons/map/merchant_wander.webp', kind: 'marker' },
    { key: 'merchant_black', label: '黑市商人', icon: 'icons/map/merchant_black.webp', kind: 'marker' },
    { key: 'merchant_pal', label: '帕鲁商人', icon: 'icons/map/merchant_pal.webp', kind: 'marker' },
    { key: 'merchant_medal', label: '奖章商人', icon: 'icons/map/merchant_medal.webp', kind: 'marker' },
    { key: 'critic', label: '帕鲁评赏家', icon: 'icons/map/critic.webp', kind: 'marker' },
  ] },
  { group: '古代材料 / 世界树', items: [
    { key: 'ancient_lava', label: '古代熔岩块', icon: 'icons/map/ancient_lava.webp', kind: 'marker' },
    { key: 'ancient_bark', label: '古代树皮', icon: 'icons/map/ancient_bark.webp', kind: 'marker' },
    { key: 'ancient_bone', label: '古代兽骨', icon: 'icons/map/ancient_bone.webp', kind: 'marker' },
    { key: 'peach', label: '羁绊宝桃', icon: 'icons/map/peach.webp', kind: 'marker' },
  ] },
  { group: '传送点 / 瞭望塔', items: [
    { key: 'travel', label: '传送点 / 高塔', icon: 'icons/map/travel.webp', kind: 'travel' },
    { key: 'sky_altar', label: '天空岛传送祭坛', icon: 'icons/map/sky_altar.webp', kind: 'marker' },
    { key: 'watchtower', label: '瞭望塔', icon: 'icons/map/watchtower.webp', kind: 'marker' },
  ] },
  { group: '探索 / 收集', items: [
    { key: 'ancient_ruin', label: '古代遗迹', icon: 'icons/map/ancient_ruin.webp', kind: 'marker' },
    { key: 'flower', label: '美丽花朵', icon: 'icons/map/flower.webp', kind: 'marker' },
  ] },
  { group: '矿产资源', items: [
    { key: 'ore', label: '金属矿石', icon: 'icons/map/ore.webp', kind: 'marker' },
    { key: 'coal', label: '石炭', icon: 'icons/map/coal.webp', kind: 'marker' },
    { key: 'sulfur', label: '硫磺', icon: 'icons/map/sulfur.webp', kind: 'marker' },
    { key: 'quartz', label: '纯水晶', icon: 'icons/map/quartz.webp', kind: 'marker' },
    { key: 'oil', label: '原油', icon: 'icons/map/oil.webp', kind: 'marker' },
    { key: 'hexolite', label: '六棱晶矿', icon: 'icons/map/hexolite.webp', kind: 'marker' },
    { key: 'chromite', label: '铬铁矿', icon: 'icons/map/chromite.webp', kind: 'marker' },
    { key: 'nightstar', label: '夜星砂', icon: 'icons/map/nightstar.webp', kind: 'marker' },
    { key: 'soralite', label: '烈阳金属', icon: 'icons/map/soralite.webp', kind: 'marker' },
    { key: 'paloxite', label: '帕鲁树晶矿', icon: 'icons/map/paloxite.webp', kind: 'marker', note: '仅世界树有分布，切到「世界树」查看' },
    { key: 'fruit', label: '技能果树', icon: 'icons/map/fruit.webp', kind: 'marker' },
  ] },
  { group: '钓鱼', items: [
    { key: 'fishing_spot', label: '钓鱼点', icon: 'icons/map/fishing_spot.webp', kind: 'marker' },
    { key: 'fishing_rare', label: '罕见的钓鱼点', icon: 'icons/map/fishing_rare.webp', kind: 'marker' },
    { key: 'magnet', label: '渔用磁铁', icon: 'icons/map/magnet.webp', kind: 'marker' },
    { key: 'magnet_power', label: '强力渔用磁铁', icon: 'icons/map/magnet_power.webp', kind: 'marker' },
  ] },
  { group: '地点 / 敌人 / 资源点', items: [
    { key: 'boss', label: '头目 BOSS 点', icon: 'icons/map/alpha.webp', kind: 'alpha' },
    { key: 'bounty', label: '悬赏目标', icon: 'icons/map/bounty.webp', kind: 'marker' },
    { key: 'dungeon', label: '地下城', icon: 'icons/map/dungeon.webp', kind: 'marker' },
    { key: 'tower', label: '高塔头目', icon: 'icons/map/tower.webp', kind: 'marker' },
    { key: 'camp', label: '敌方营地', icon: 'icons/map/camp.webp', kind: 'marker' },
  ] },
];
const MAP_MARKER_ITEM = Object.fromEntries(MAP_MARKER_DEFS.flatMap((g) => g.items).map((it) => [it.key, it]));
function mapLayerId(key) { return 'mapLayer' + key.charAt(0).toUpperCase() + key.slice(1); }

function mapMarkerCount(key) {
  const mid = S.map.mapId;
  const sid = S.map.selectedId;
  if (!S.habitats) return 0;
  if (key === 'day' || key === 'night') {
    if (!sid) return 0;
    const p = spawnPointsOf(sid)[mid];
    return p ? (p[key]?.length || 0) : 0;
  }
  if (key === 'boss') {
    const seen = new Set();
    for (const a of S.habitats.alpha || []) {
      if (pointMapOf(a.x, a.y) !== mid) continue;
      seen.add(`${a.code}_${a.x}_${a.y}`);
    }
    return seen.size;
  }
  if (key === 'travel') return (S.habitats.travel || []).filter((t) => pointMapOf(t.x, t.y) === mid).length;
  const g = S.mapMarkers?.groups?.[key];
  if (!g) return 0;
  return g.items.filter((m) => pointMapOf(m.x, m.y) === mid).length;
}
function activeMarkerLabels() {
  const out = [];
  for (const g of MAP_MARKER_DEFS) for (const it of g.items) {
    if (S.map.layers[it.key] && it.kind !== 'spawn') out.push(it.label);
  }
  return out;
}
function renderMarkerPanel() {
  const box = $('#mapMarkerPanelBody'); if (!box) return;
  box.innerHTML = MAP_MARKER_DEFS.map((g) => `
    <div class="mmp-group">
      <div class="mmp-title">${esc(g.group)}</div>
      <div class="mmp-grid">
        ${g.items.map((it) => {
          const n = mapMarkerCount(it.key);
          const on = !!S.map.layers[it.key];
          const tip = it.note ? `${it.label} · ${it.note}` : it.label;
          const treeOnly = (it.key === 'paloxite' && n === 0 && S.map.mapId === 'main');
          const nTxt = treeOnly ? `树${(S.mapMarkers?.groups?.paloxite?.items || []).length}` : n.toLocaleString();
          return `<label class="mmp-item ${on ? 'on' : ''}" data-mmp-key="${it.key}" title="${esc(tip)}">
            <input type="checkbox" id="${mapLayerId(it.key)}" data-map-layer="${it.key}" ${on ? 'checked' : ''}>
            ${it.icon ? `<img src="${it.icon}" alt="">` : `<span class="mmp-dot mmp-dot-${it.key}"></span>`}
            <span class="mmp-lab">${esc(it.label)}</span>
            <em>${nTxt}</em>
          </label>`;
        }).join('')}
      </div>
    </div>`).join('');
  updateMarkerPanelUI();
}
function updateMarkerPanelUI() {
  let active = 0;
  for (const g of MAP_MARKER_DEFS) for (const it of g.items) if (S.map.layers[it.key]) active++;
  const btn = $('#mapMarkerBtn');
  if (btn) {
    btn.classList.toggle('has-on', active > 0);
    const cnt = btn.querySelector('.mmb-count'); if (cnt) cnt.textContent = active ? `已开 ${active}` : '全部关闭';
  }
  const panel = $('#mapMarkerPanel');
  if (panel) panel.classList.toggle('hidden', !S.map.markerPanel);
  if (btn) btn.classList.toggle('open', !!S.map.markerPanel);
  $$('#mapMarkerPanel .mmp-item').forEach((el) => {
    const k = el.dataset.mmpKey;
    const on = !!S.map.layers[k];
    el.classList.toggle('on', on);
    const cb = el.querySelector('input'); if (cb) cb.checked = on;
  });
  const dChip = $('#mapDayChip'), nChip = $('#mapNightChip');
  if (dChip) dChip.checked = !!S.map.layers.day;
  if (nChip) nChip.checked = !!S.map.layers.night;
  const actBtn = $('#mapActToggle');
  if (actBtn) {
    const on = !!S.map.layers.day || !!S.map.layers.night;
    actBtn.classList.toggle('on', on);
    const lab = actBtn.querySelector('span');
    if (lab) lab.textContent = on ? '隐藏活动' : '显示活动';
    actBtn.title = on ? '隐藏当前帕鲁的白天 / 夜晚活动点' : '显示当前帕鲁的白天 / 夜晚活动点';
  }
  const extra = $('#mapLegendExtra');
  if (extra) {
    const ls = activeMarkerLabels();
    extra.innerHTML = ls.length ? `<span class="dim">已开：</span>${ls.map((x) => `<b>${esc(x)}</b>`).join(' · ')}` : '';
  }
}
function setMapLayer(key, val) {
  S.map.layers[key] = !!val;
  // 帕鲁树晶矿仅世界树有分布：主地图勾选时自动切到世界树
  if (key === 'paloxite' && val && S.map.mapId === 'main' && mapMarkerCount(key) === 0 && (S.mapMarkers?.groups?.paloxite?.items?.length || 0) > 0) {
    S.map.mapId = 'tree'; S.map.needFit = true; renderMapWorld();
    if (S.map.needFit) { S.map.needFit = false; requestAnimationFrame(() => fitMapToSelected()); }
    return;
  }
  const svg = $('#mapSvg');
  const grp = svg?.querySelector(`g.map-layer[data-layer="${key}"]`);
  if (grp) {
    if (key === 'boss') {
      // 头目层关闭时仍显示当前帕鲁自己的头目点，所以重新填充该组
      grp._filled = false;
      const c = fillMapLayer(svg, 'boss');
      grp.classList.toggle('layer-off', !(c > 0));
    } else if (val) {
      if (!grp._filled) fillMapLayer(svg, key);
      grp.classList.toggle('layer-off', !((grp._count || 0) > 0));
    } else {
      grp.classList.add('layer-off');
    }
    updateMapMarkerScale();
    updateMapEmptyState();
    syncMapVisibleCount(svg);
  } else {
    renderMapOverlay();
  }
  renderMapSelected();
  updateMarkerPanelUI();
}

function initMapView() {
  const root = $('#view-map');
  try { const sv = parseFloat(localStorage.getItem('pal_mk_icon_size')); if (sv >= 0.5 && sv <= 2) S.map.iconScale = sv; } catch (_) {}
  root.innerHTML = `
    <div class="map-layout">
      <aside class="map-side card">
        <div class="map-side-head">
          <div class="field-label" style="margin-bottom:6px">帕鲁活动位置 <span class="dim">按图鉴编号排序</span></div>
          <div class="search-wrap" style="width:100%"><input type="search" id="mapSearch" placeholder="搜物种 / 拼音简拼 / 英文名…" style="width:100%"><button class="clr" id="mapSearchClr" title="清空">×</button></div>
          <div class="map-side-filters">
            <label class="check chip"><input type="checkbox" id="mapOnlyMissing"> 只看未拥有</label>
            <select id="mapElement" class="small-sel"><option value="">全部属性</option>${Object.entries(ELEMENT_META).map(([k, v]) => `<option value="${k}">${v.zh}属性</option>`).join('')}</select>
          </div>
        </div>
        <div id="mapPalList" class="map-pal-list"></div>
      </aside>
      <div class="map-main">
        <div id="mapSelected" class="map-selected card"></div>
        <div class="map-toolbar card">
          <div class="map-layers">
            <span class="map-layers-lab">帕鲁活动</span>
            <label class="layer-chip day"><input type="checkbox" id="mapDayChip" checked><span>☀ 白天</span></label>
            <label class="layer-chip night"><input type="checkbox" id="mapNightChip" checked><span>☾ 夜晚</span></label>
            <button class="layer-chip act-toggle on" id="mapActToggle" type="button" title="隐藏/显示帕鲁白天夜晚活动点"><span>隐藏活动</span></button>
            <span class="map-act-sep"></span>
            <button class="btn small map-marker-btn" id="mapMarkerBtn" title="展开/收起地图标记筛选"><span class="mmb-ico">▦</span> 地图标记 <span class="mmb-count">全部关闭</span> <span class="mmb-caret">▾</span></button>
          </div>
          <div class="seg" id="mapWorldSeg">
            <button data-map="main" class="active">帕洛斯群岛</button><button data-map="tree">世界树</button>
          </div>
          <span class="spacer"></span>
          <button class="btn small ghost" id="mapZoomOut" title="缩小">−</button>
          <button class="btn small ghost" id="mapZoomIn" title="放大">＋</button>
          <button class="btn small" id="mapFitBtn" title="缩放到当前帕鲁的活动区域">适应所选</button>
          <button class="btn small ghost" id="mapResetBtn" title="显示整张地图">全图</button>
        </div>
        <div class="map-stage-card card">
          <div id="mapViewport" class="map-viewport">
            <div id="mapStage" class="map-stage">
              <img id="mapImg" alt="" draggable="false">
              <svg id="mapSvg" class="map-svg" viewBox="0 0 8192 8192" preserveAspectRatio="none"></svg>
            </div>
            <div id="mapEmpty" class="map-empty hidden"></div>
            <div id="mapMarkerPanel" class="map-marker-panel hidden">
              <div class="mmp-head">
                <b>地图标记筛选</b>
                <span class="spacer"></span>
                <button class="mini-link" id="mapMkDefault" title="只显示当前帕鲁的白天/夜晚活动点">仅帕鲁活动</button>
                <button class="mini-link" id="mapMkNone" title="关闭全部地图标记和帕鲁活动点">全部隐藏</button>
              </div>
              <div class="mmp-size" title="调整全部地图标记图标的大小，可随地图缩放联动">
                <span>图标大小</span>
                <input type="range" id="mapMkSize" min="50" max="200" step="5" value="${Math.round((S.map.iconScale || 1) * 100)}" aria-label="地图图标大小">
                <b id="mapMkSizeVal">${Math.round((S.map.iconScale || 1) * 100)}%</b>
                <button class="mini-link" id="mapMkSizeReset" type="button" title="恢复 100%">重置</button>
              </div>
              <div id="mapMarkerPanelBody"></div>
            </div>
            <div class="map-zoom-tip">滚轮缩放 · 拖动平移</div>
          </div>
          <div class="map-status">
            <div class="map-legend">
              <span><i class="lg-dot day"></i>白天活动热区</span>
              <span><i class="lg-dot night"></i>夜晚活动热区</span>
              <span class="dim">圆越大 = 该处刷新密度越高；悬停看密度</span>
              <span id="mapLegendExtra" class="map-legend-extra"></span>
            </div>
            <div class="map-source" id="mapSource"></div>
          </div>
        </div>
      </div>
    </div>`;

  if (!initMapView._resizeBound) {
    initMapView._resizeBound = true;
    let _mapRzT = 0;
    window.addEventListener('resize', () => {
      clearTimeout(_mapRzT);
      _mapRzT = setTimeout(() => {
        const vp = $('#mapViewport');
        if (!vp || vp.clientWidth < 10 || vp.clientHeight < 10) return;
        measureMapViewport();
        if (S.map.view.inited) { clampMapPan(); applyMapTransform(); }
      }, 80);
    });
  }
  const bindInput = (id, ev, fn) => { const el = $('#' + id); if (el) el.addEventListener(ev, fn); };
  bindInput('mapSearch', 'input', (e) => { S.map.search = e.target.value; applyMapPalFilter(); });
  $('#mapSearchClr').addEventListener('click', () => { $('#mapSearch').value = ''; S.map.search = ''; applyMapPalFilter(); });
  bindInput('mapOnlyMissing', 'change', (e) => { S.map.onlyMissing = e.target.checked; applyMapPalFilter(); });
  bindInput('mapElement', 'change', (e) => { S.map.element = e.target.value; applyMapPalFilter(); });
  // 帕鲁活动：默认关闭，按需单独勾选白天 / 夜晚
  bindInput('mapDayChip', 'change', (e) => { e.stopPropagation(); setMapLayer('day', e.target.checked); });
  bindInput('mapNightChip', 'change', (e) => { e.stopPropagation(); setMapLayer('night', e.target.checked); });
  bindInput('mapActToggle', 'click', (e) => {
    e.preventDefault(); e.stopPropagation();
    const on = !!S.map.layers.day || !!S.map.layers.night;
    S.map.layers.day = !on; S.map.layers.night = !on;
    renderMapOverlay(); renderMapSelected(); updateMarkerPanelUI();
  });
  // 面板内所有筛选 checkbox 统一用事件委托
  $('#mapMarkerPanel').addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-map-layer]'); if (!cb) return;
    e.stopPropagation();
    setMapLayer(cb.dataset.mapLayer, cb.checked);
  });
  $('#mapMarkerBtn').addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    S.map.markerPanel = !S.map.markerPanel;
    updateMarkerPanelUI();
  });
  $('#mapMkDefault').addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    S.map.layers.day = true; S.map.layers.night = true;
    for (const g of MAP_MARKER_DEFS) for (const it of g.items) S.map.layers[it.key] = false;
    renderMapOverlay(); renderMapSelected(); updateMarkerPanelUI();
  });
  $('#mapMkNone').addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    S.map.layers.day = false; S.map.layers.night = false;
    for (const g of MAP_MARKER_DEFS) for (const it of g.items) S.map.layers[it.key] = false;
    renderMapOverlay(); renderMapSelected(); updateMarkerPanelUI();
  });
  const mkSize = $('#mapMkSize');
  if (mkSize) mkSize.addEventListener('input', (e) => {
    e.preventDefault(); e.stopPropagation();
    setMapIconScale(Number(e.target.value) / 100);
  });
  const mkSizeReset = $('#mapMkSizeReset');
  if (mkSizeReset) mkSizeReset.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    setMapIconScale(1);
  });
  $('#mapSelected').addEventListener('click', (e) => {
    const hb = e.target.closest('[data-hotspot]'); if (!hb) return;
    e.preventDefault(); e.stopPropagation();
    fitMapToHotspot(Number(hb.dataset.hotspot));
  });
  $('#mapWorldSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-map]'); if (!b) return;
    S.map.mapId = b.dataset.map; S.map.needFit = true; renderMapWorld();
    if (S.map.needFit) { S.map.needFit = false; requestAnimationFrame(() => fitMapToSelected()); }
  });
  $('#mapPalList').addEventListener('click', (e) => {
    const it = e.target.closest('[data-map-pal-id]'); if (!it) return;
    S.map.selectedId = it.dataset.mapPalId;
    S.map.needFit = true;
    $$('#mapPalList .map-pal-item').forEach((x) => x.classList.toggle('sel', x === it));
    it.scrollIntoView({ block: 'nearest' });
    renderMapSelected(); refreshSelectedPalLayers(); fitMapToSelected();
  });
  $('#mapZoomIn').addEventListener('click', () => zoomMapAtCenter(1.3));
  $('#mapZoomOut').addEventListener('click', () => zoomMapAtCenter(1 / 1.3));
  $('#mapFitBtn').addEventListener('click', fitMapToSelected);
  $('#mapResetBtn').addEventListener('click', resetMapView);

  const vp = $('#mapViewport');
  let drag = null;
  vp.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.map-marker-panel, button, input, label, .map-zoom-tip')) return;
    const v = S.map.view;
    drag = { x: e.clientX, y: e.clientY, tx: v.tx, ty: v.ty };
    vp.classList.add('grabbing');
    try { vp.setPointerCapture(e.pointerId); } catch (err) {}
  });
  vp.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const v = S.map.view;
    v.tx = drag.tx + (e.clientX - drag.x);
    v.ty = drag.ty + (e.clientY - drag.y);
    clampMapPan(); scheduleMapTransform(true);
  });
  let _zoomClsT = 0;
  const endDrag = () => {
    if (!drag) return;
    drag = null; vp.classList.remove('grabbing');
    // 拖动时临时合成层，结束后恢复高清重绘
    requestAnimationFrame(() => applyMapTransform(false));
  };
  vp.addEventListener('pointerup', endDrag);
  vp.addEventListener('pointercancel', endDrag);
  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = vp.getBoundingClientRect();
    vp.classList.add('zooming');
    clearTimeout(_zoomClsT);
    _zoomClsT = setTimeout(() => { vp.classList.remove('zooming'); applyMapTransform(false); }, 160);
    zoomMapAt(e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.16 : 1 / 1.16, true);
  }, { passive: false });
}

function measureMapViewport() {
  const vp = $('#mapViewport'); if (!vp) return 0;
  const w = vp.clientWidth, h = vp.clientHeight;
  if (w < 10 || h < 10) return 0;
  S.map._vw = w; S.map._vh = h;
  S.map._fit = Math.max(0.05, Math.min(w, h) / MAP_BASE);
  return S.map._fit;
}
function mapFitScale() {
  const vp = $('#mapViewport');
  const w = vp?.clientWidth || 600, h = vp?.clientHeight || 600;
  if (S.map._vw === w && S.map._vh === h && S.map._fit) return S.map._fit;
  return Math.max(0.05, Math.min(w, h) / MAP_BASE);
}
function mapFitScaleFast() { return S.map._fit || mapFitScale(); }
function clampMapPan() {
  const vp = $('#mapViewport'); if (!vp) return;
  const w = vp.clientWidth, h = vp.clientHeight;
  const mw = MAP_BASE * S.map.view.scale, mh = MAP_BASE * S.map.view.scale;
  const margin = 120;
  if (mw <= w) S.map.view.tx = (w - mw) / 2;
  else S.map.view.tx = Math.min(margin, Math.max(w - mw - margin, S.map.view.tx));
  if (mh <= h) S.map.view.ty = (h - mh) / 2;
  else S.map.view.ty = Math.min(margin, Math.max(h - mh - margin, S.map.view.ty));
}
let _mkScaleT = 0, _mkScaleIdle = 0, _mkScaleAt = 0;
let _mapRaf = 0, _mapRafDefer = false;
function syncMapVisibleCount(svg) {
  const el = svg || $('#mapSvg'); if (!el) return 0;
  el._visCount = el.querySelectorAll('g.map-layer:not(.layer-off) .pin, g.map-layer:not(.layer-off) .zone-g').length;
  return el._visCount;
}
function clearMarkerScaleJobs() {
  if (_mkScaleT) { clearTimeout(_mkScaleT); _mkScaleT = 0; }
  if (_mkScaleIdle && window.cancelIdleCallback) { cancelIdleCallback(_mkScaleIdle); }
  _mkScaleIdle = 0;
}
function scheduleMapMarkerScale() {
  const svg = $('#mapSvg');
  const heavy = (svg?._visCount || 0) > 420;
  const now = performance.now();
  clearMarkerScaleJobs();
  // 标记多时不在滚轮过程中重算，等缩放停下来后的空闲时间再统一更新一次
  if (!heavy && now - _mkScaleAt > 110) { _mkScaleAt = now; updateMapMarkerScale(); }
  _mkScaleT = setTimeout(() => {
    _mkScaleT = 0;
    const run = () => { _mkScaleIdle = 0; _mkScaleAt = performance.now(); updateMapMarkerScale(); };
    if (window.requestIdleCallback) _mkScaleIdle = requestIdleCallback(run, { timeout: 520 });
    else run();
  }, heavy ? 240 : 110);
}
function cancelScheduledMapTransform() {
  if (_mapRaf) { cancelAnimationFrame(_mapRaf); _mapRaf = 0; _mapRafDefer = false; }
}
function scheduleMapTransform(deferMarkerScale = true) {
  _mapRafDefer = _mapRafDefer || !!deferMarkerScale;
  if (_mapRaf) return;
  _mapRaf = requestAnimationFrame(() => {
    _mapRaf = 0; const d = _mapRafDefer; _mapRafDefer = false;
    applyMapTransform(d);
  });
}
function applyMapTransform(deferMarkerScale = false) {
  cancelScheduledMapTransform();
  const stage = $('#mapStage'); const v = S.map.view;
  if (!stage) return;
  stage.style.transform = `translate(${v.tx}px, ${v.ty}px) scale(${v.scale})`;
  if (deferMarkerScale) scheduleMapMarkerScale(); else updateMapMarkerScale();
}
function setMapIconScale(v) {
  S.map.iconScale = Math.min(2, Math.max(0.5, Math.round(v * 100) / 100));
  const pct = Math.round(S.map.iconScale * 100);
  const el = $('#mapMkSize'); if (el) el.value = String(pct);
  const lab = $('#mapMkSizeVal'); if (lab) lab.textContent = pct + '%';
  try { localStorage.setItem('pal_mk_icon_size', String(S.map.iconScale)); } catch (_) {}
  const svg = $('#mapSvg'); if (svg) svg._mkScale = '';
  updateMapMarkerScale();
}
function updateMapMarkerScale() {
  const svg = $('#mapSvg'); if (!svg) return;
  const fit = Math.max(0.05, mapFitScaleFast());
  const sc = S.map.view.scale || fit;
  // 图标随地图缩放放大，但增速放缓（R^0.32），避免高倍时图标盖住地图；再乘以用户滑条倍率
  const R = Math.max(1, sc / fit);
  const user = S.map.iconScale || 1;
  const val = (Math.pow(R, -0.68) * user).toFixed(3);
  // 平移时 scale 不变，跳过重复写入 CSS 变量（避免每帧重算全部图标的样式）
  if (svg._mkScale === val) return;
  svg._mkScale = val;
  svg.style.setProperty('--mk-scale', val);
  svg.dataset.mkScale = val;
}
function resetMapView() {
  const vp = $('#mapViewport'); if (!vp) return;
  const w = vp.clientWidth, h = vp.clientHeight;
  if (w < 10 || h < 10) return;
  S.map._vw = w; S.map._vh = h; S.map._fit = Math.max(0.05, Math.min(w, h) / MAP_BASE);
  const s = Math.min(w, h) / MAP_BASE * 0.985;
  S.map.view = { scale: s, tx: (w - MAP_BASE * s) / 2, ty: (h - MAP_BASE * s) / 2, inited: true };
  applyMapTransform();
}
function zoomMapAt(cx, cy, factor, deferMarkerScale = false) {
  const v = S.map.view;
  const fit = mapFitScaleFast();
  const ns = Math.min(fit * 14, Math.max(fit * 0.7, v.scale * factor));
  const k = ns / v.scale;
  v.tx = cx - (cx - v.tx) * k;
  v.ty = cy - (cy - v.ty) * k;
  v.scale = ns;
  clampMapPan(); scheduleMapTransform(deferMarkerScale);
}
function zoomMapAtCenter(factor) {
  const vp = $('#mapViewport'); if (!vp) return;
  zoomMapAt(vp.clientWidth / 2, vp.clientHeight / 2, factor);
}
function fitMapToRect(minU, minV, maxU, maxV) {
  const vp = $('#mapViewport'); if (!vp) return;
  const w = vp.clientWidth, h = vp.clientHeight;
  if (w < 10 || h < 10) return;
  S.map._vw = w; S.map._vh = h; S.map._fit = Math.max(0.05, Math.min(w, h) / MAP_BASE);
  const fit = S.map._fit;
  const r = MAP_BASE / 8192;
  const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
  const bw = Math.max(900, (maxU - minU) * 1.35) * r;
  const bh = Math.max(900, (maxV - minV) * 1.35) * r;
  let s = Math.min(w * 0.94 / bw, h * 0.94 / bh);
  s = Math.min(fit * 6, Math.max(fit * 0.85, s));
  S.map.view = {
    scale: s,
    tx: w / 2 - cu * r * s,
    ty: h / 2 - cv * r * s,
    inited: true,
  };
  clampMapPan(); applyMapTransform();
}
function fitMapToSelected() {
  const vp = $('#mapViewport'); if (!vp || vp.clientWidth < 10) return;
  const mid = S.map.mapId;
  const sp = S.map.selectedId ? spawnPointsOf(S.map.selectedId) : null;
  const cur = sp ? sp[mid] : null;
  const pts = cur ? [...cur.day, ...cur.night] : [];
  if (!pts.length) { resetMapView(); return; }
  let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
  for (const p of pts) {
    const q = projectMap(mid, p[0], p[1]);
    minU = Math.min(minU, q.u); maxU = Math.max(maxU, q.u);
    minV = Math.min(minV, q.v); maxV = Math.max(maxV, q.v);
  }
  fitMapToRect(minU, minV, maxU, maxV);
}
function fitMapToHotspot(idx) {
  const rec = S.map.selectedId ? spawnRec(S.map.selectedId) : null;
  const h = rec?.hotspots?.[idx]; if (!h) return;
  const target = h.map === 'tree' ? 'tree' : 'main';
  if (!S.habitats?.maps?.[target]) return;
  if (S.map.mapId !== target) {
    S.map.mapId = target; S.map.needFit = false;
    renderMapWorld();
  }
  const a = projectMap(target, h.minX, h.minY), b = projectMap(target, h.maxX, h.maxY);
  fitMapToRect(Math.min(a.u, b.u), Math.min(a.v, b.v), Math.max(a.u, b.u), Math.max(a.v, b.v));
}

function updateMapView() {
  if (!S.habitats) return;
  const spList = sortedSpecies();
  if (!S.map.selectedId || !species(S.map.selectedId)) {
    S.map.selectedId = spList.some((s) => s.id === 'SheepBall') ? 'SheepBall' : (spList.find((s) => spawnRec(s.id))?.id || spList[0]?.id || '');
  }
  if (!S.habitats.maps[S.map.mapId]) S.map.mapId = 'main';
  measureMapViewport();
  // 同步控件状态
  const setVal = (id, val) => { const el = $('#' + id); if (el) el.value = val ?? ''; };
  const setChk = (id, val) => { const el = $('#' + id); if (el) el.checked = !!val; };
  setVal('mapSearch', S.map.search); setVal('mapElement', S.map.element); setChk('mapOnlyMissing', S.map.onlyMissing);
  renderMarkerPanel();
  renderMapPalList();
  renderMapWorld();
  if (S.map.needFit) { S.map.needFit = false; requestAnimationFrame(() => fitMapToSelected()); }
  else requestAnimationFrame(() => { if (!S.map.view.inited) resetMapView(); else applyMapTransform(); });
}

function renderMapPalList() {
  const box = $('#mapPalList'); if (!box) return;
  const owned = ownedCountsMap();
  const rows = sortedSpecies();
  if (!rows.length) { box.innerHTML = '<div class="empty-hint" style="padding:26px 8px">没有匹配的帕鲁</div>'; return; }
  box.innerHTML = rows.map((sp) => {
    const rec = spawnRec(sp.id);
    const cnt = owned.get(sp.id) || 0;
    const p = spawnPointsOf(sp.id);
    const d = p.main.day.length + p.tree.day.length, n = p.main.night.length + p.tree.night.length;
    const sel = sp.id === S.map.selectedId;
    const el = (sp.elements || [])[0];
    const hay = JSON.stringify([sp.nameZh, sp.nameEn, sp.py, sp.pyi, sp.zukanIndex, sp.id].map((x) => String(x || '').toLowerCase()));
    return `<div class="map-pal-item ${sel ? 'sel' : ''} ${cnt ? 'owned' : ''}" data-map-pal-id="${esc(sp.id)}" data-owned="${cnt ? 1 : 0}" data-els="${esc((sp.elements || []).join('|'))}" data-hay="${esc(hay)}">
      <span class="mp-no">${esc(sp.zukanIndex || '')}</span>
      <img src="${locIcon(sp.iconPath)}" alt="" loading="lazy" decoding="async">
      <div class="mp-main">
        <div class="mp-nm">${esc(sp.nameZh)} ${cnt ? `<span class="mp-own">拥有×${cnt}</span>` : ''}</div>
        <div class="mp-sub">${el ? `<span class="el-dot" style="background:${ELEMENT_META[el]?.color || '#888'}"></span>${ELEMENT_META[el]?.zh || el}` : ''}${rec ? ` · <span class="mp-day">☀${d}</span> <span class="mp-night">☾${n}</span>${p.main.alpha.length + p.tree.alpha.length ? ` <span class="mp-boss">⚔${p.main.alpha.length + p.tree.alpha.length}</span>` : ''}` : ' · <span class="dim">无野外数据</span>'}</div>
      </div>
    </div>`;
  }).join('') + '<div class="empty-hint map-pal-empty flt-hide" style="padding:26px 8px">没有匹配的帕鲁</div>';
  applyMapPalFilter();
}
// 搜索/筛选只切换已有行的显示状态，不重建 DOM、不重新加载 278 张头像（输入更跟手）
function applyMapPalFilter() {
  const box = $('#mapPalList'); if (!box) return;
  const q = (S.map.search || '').trim().toLowerCase();
  const el = S.map.element;
  let shown = 0;
  $$('.map-pal-item', box).forEach((row) => {
    let ok = true;
    if (S.map.onlyMissing && row.dataset.owned === '1') ok = false;
    if (ok && el && !(`|${row.dataset.els || ''}|`).includes(`|${el}|`)) ok = false;
    if (ok && q && !(row.dataset.hay || '').includes(q)) ok = false;
    row.classList.toggle('flt-hide', !ok);
    if (ok) shown++;
  });
  const eh = box.querySelector('.map-pal-empty'); if (eh) eh.classList.toggle('flt-hide', shown > 0);
}

function renderMapSelected() {
  const strip = $('#mapSelected'); if (!strip) return;
  const sid = S.map.selectedId; const sp = species(sid);
  if (!sp) { strip.innerHTML = '<span class="dim">从左侧选择一只帕鲁查看活动位置</span>'; return; }
  const cnt = ownedCountsMap().get(sid) || 0;
  const rec = spawnRec(sid);
  const p = spawnPointsOf(sid);
  const mid = S.map.mapId;
  const dOn = S.map.layers.day ? 1 : 0, nOn = S.map.layers.night ? 1 : 0;
  const dCnt = mid === 'main' ? p.main.day.length : p.tree.day.length;
  const nCnt = mid === 'main' ? p.main.night.length : p.tree.night.length;
  const aCnt = mid === 'main' ? p.main.alpha.length : p.tree.alpha.length;
  const hots = rec?.hotspots || [];
  const tags = [
    cnt ? `<span class="pill green">已拥有 ×${cnt}</span>` : `<span class="pill gray">未拥有</span>`,
    `<span class="pill cyan">No.${esc(sp.zukanIndex || '')}</span>`,
    ...(sp.elements || []).map((e) => `<span class="pill gray">${ELEMENT_META[e]?.zh || e}</span>`),
    dCnt ? `<span class="pill gold">☀ 白天 ${dCnt} 处${dOn ? '' : '（已隐藏）'}</span>` : '',
    nCnt ? `<span class="pill blue">☾ 夜晚 ${nCnt} 处${nOn ? '' : '（已隐藏）'}</span>` : '',
    aCnt ? `<span class="pill orange">⚔ 头目点 ${aCnt}</span>` : '',
    hots.length ? `<span class="pill green">📍 ${hots.length} 片具体活动区域</span>` : '',
  ].filter(Boolean).join('');
  // 具体活动范围：PalDB 中文区域名 + 等级 + 日/夜 + 热区峰值（点击可定位）
  let regionsHtml = '';
  if (hots.length) {
    const list = hots.slice(0, 5);
    regionsHtml = `<div class="map-hotspots">
      <div class="map-hot-head"><span>具体活动范围</span><em>PalDB 区域 · 点击定位</em></div>
      <div class="map-hot-list">${list.map((h, i) => {
        const t = h.day && h.night ? '☀☾ 全天' : (h.day ? '☀ 白天' : '☾ 夜晚');
        return `<button class="hotspot-chip ${h.map === 'tree' ? 'tree' : ''}" data-hotspot="${i}" title="点击定位到 ${esc(h.name)}">
          <span class="hk-idx">${i + 1}</span>
          <span class="hk-body">
            <span class="hk-top"><b>${esc(h.name)}</b>${h.lv ? `<em>${esc(h.lv)}</em>` : ''}${h.map === 'tree' ? '<em class="tree">世界树</em>' : ''}</span>
            <span class="hk-meta">${t} · 峰值密度 ${h.peak} · ${h.count} 个热区</span>
          </span>
        </button>`;
      }).join('')}</div>
      ${hots.length > 5 ? `<span class="dim map-hot-more">另有 ${hots.length - 5} 处较分散区域</span>` : ''}
    </div>`;
  } else if (rec?.regions?.length) {
    const wild = rec.regions.filter((r) => r.type === 'wild');
    const list = (wild.length ? wild : rec.regions).slice(0, 6);
    regionsHtml = `<div class="map-regions"><span class="dim">常见区域：</span>${list.map((r) => `<span class="region-chip">${r.map === 'tree' ? '世界树·' : ''}${esc(regionText(r))}</span>`).join('')}</div>`;
  }
  const srcText = rec ? (rec.src === 'palworldhub' ? 'palworldhub 野外生成点（备用源）' : (rec.code || '').toLowerCase().startsWith('boss_') ? 'PalSphere 1.1 头目分布点' : 'PalSphere 1.1 活动热区') + (rec.hotspots?.length ? ' × PalDB 中文区域名/等级' : '') : '暂无该帕鲁的野外分布数据';
  strip.innerHTML = `
    <div class="map-sel-head">
      <img class="map-sel-pic" src="${locIcon(sp.iconPath)}" alt="">
      <div style="min-width:0">
        <div class="map-sel-nm">${esc(sp.nameZh)} <span class="dim" style="font-weight:400;font-size:12px">${esc(sp.nameEn || '')}</span></div>
        <div class="map-sel-tags">${tags}</div>
      </div>
      <span class="spacer" style="flex:1"></span>
      <div class="map-sel-actions">
        <button class="btn small primary" data-map-jump-self="1">🗺️ 在地图定位</button>
        <button class="btn small" data-open-dex="${esc(sid)}">📖 图鉴详情</button>
        <button class="btn small ghost" data-set-breed="${esc(sid)}">🧬 配种规划</button>
      </div>
    </div>
    ${regionsHtml}
    <div class="map-sel-src dim">数据来源：${esc(srcText)}${S.habitats?.builtAt ? ` · 构建 ${esc(S.habitats.builtAt)}` : ''}</div>`;
  const srcBox = $('#mapSource');
  if (srcBox && S.habitats) {
    const st = S.habitats.stats || {};
    const mkN = Object.values(S.mapMarkers?.groups || {}).reduce((n, g) => n + (g.items?.length || 0), 0);
    srcBox.textContent = `分布热区 ${Object.keys(habSpecies()).length} 种（PalSphere 1.1） · 区域名/等级与地图标记 ${mkN.toLocaleString()} 个（PalDB 互动地图）`;
  }
  updateMarkerPanelUI();
}

function renderMapWorld() {
  if (!S.habitats) return;
  const mid = S.map.mapId;
  const cfg = S.habitats.maps[mid];
  const img = $('#mapImg');
  if (img && img.getAttribute('src') !== cfg.image) img.src = cfg.image;
  $$('#mapWorldSeg button').forEach((b) => b.classList.toggle('active', b.dataset.map === mid));
  renderMapOverlay();
  renderMapSelected();
  renderMarkerPanel();
}

const MAP_LAYER_ORDER = [
  'magnet', 'magnet_power', 'fishing_spot', 'fishing_rare',
  'peach', 'flower', 'ancient_ruin', 'sky_altar', 'watchtower',
  'merchant_wander', 'merchant_black', 'merchant_pal', 'merchant_medal', 'critic',
  'ancient_lava', 'ancient_bark', 'ancient_bone',
  'travel', 'bounty', 'dungeon', 'camp', 'ore', 'coal', 'sulfur', 'quartz', 'oil', 'hexolite', 'chromite', 'nightstar', 'soralite', 'paloxite', 'fruit', 'tower',
  'day', 'night', 'boss',
];

// 按图层惰性生成标记：只在该图层第一次开启时创建节点；之后开关图层只是 display 切换，不再重建 DOM
function fillMapLayer(svg, key) {
  const grp = svg.querySelector(`g.map-layer[data-layer="${key}"]`);
  if (!grp) return 0;
  if (grp._filled) return grp._count || 0;
  const mid = S.map.mapId;
  const selId = S.map.selectedId;
  const p = selId ? spawnPointsOf(selId) : null;
  const cur = p ? p[mid] : { day: [], night: [], alpha: [] };
  const fit = Math.max(0.1, mapFitScaleFast());
  const px = 8192 / (1000 * fit);
  const parts = [];
  let count = 0;

  if (key === 'day' || key === 'night') {
    const arr = [...(cur[key] || [])].sort((a, b) => (b[2] || 1) - (a[2] || 1));
    for (const pt of arr) {
      const [x, y, dens] = pt;
      const q = projectMap(mid, x, y);
      if (q.u < -200 || q.v < -200 || q.u > 8400 || q.v > 8400) continue;
      const rpx = 3.1 + Math.min(1.9, Math.sqrt(Math.max(1, dens || 1)) * 0.17);
      const r = rpx * px;
      const label = `${key === 'day' ? '☀ 白天' : '☾ 夜晚'}活动点 · ${spName(selId)} · 密度 ${dens || 1}`;
      parts.push(`<g class="zone-g zone-${key}" data-time="${key}" data-pal="${esc(selId)}" data-dens="${dens || 1}" transform="translate(${q.u.toFixed(1)} ${q.v.toFixed(1)})">
        <g class="mk-scale">
          <circle class="zone-dot zone-dot-${key}" r="${r.toFixed(1)}"><title>${esc(label)}</title></circle>
        </g>
      </g>`);
      count++;
    }
  } else if (key === 'boss') {
    const ownLow = String(selId || '').toLowerCase();
    const seen = new Set();
    const alphas = [];
    for (const a of S.habitats.alpha || []) {
      if (pointMapOf(a.x, a.y) !== mid) continue;
      const k2 = `${a.code}_${a.x}_${a.y}`;
      if (seen.has(k2)) continue; seen.add(k2);
      const own = String(a.code || '').toLowerCase() === ownLow || cur.alpha.some((q) => Math.abs(q[0] - a.x) < 60 && Math.abs(q[1] - a.y) < 60);
      if (!own && !S.map.layers.boss) continue;
      alphas.push({ ...a, own });
    }
    for (let ai = 0; ai < alphas.length; ai++) {
      const a = alphas[ai];
      const q = projectMap(mid, a.x, a.y);
      const size = (a.own ? 25 : 19.5) * px;
      const half = size / 2;
      const sp = species(a.code);
      const iconHref = sp ? locIcon(sp.iconPath) : 'icons/map/alpha.webp';
      const nmZh = sp?.nameZh || spName(a.code) || a.label || '';
      const tip = `⚔ 头目 ${nmZh}${sp?.nameEn ? ' · ' + sp.nameEn : ''}${a.own ? '（当前帕鲁）' : ''}`;
      const clipId = `bossClip${ai}`;
      const rClip = (half - 1.75).toFixed(1);
      const imgSize = (size * 0.94).toFixed(1);
      parts.push(`<g class="pin pin-boss ${a.own ? 'own' : ''}" data-code="${esc(a.code || '')}" transform="translate(${q.u.toFixed(1)} ${q.v.toFixed(1)})">
        <g class="mk-scale">
          <clipPath id="${clipId}"><circle cx="0" cy="0" r="${rClip}"></circle></clipPath>
          <circle class="pin-boss-bg" r="${(half - 1.6).toFixed(1)}"></circle>
          <image href="${iconHref}" x="${(-size * 0.47).toFixed(1)}" y="${(-size * 0.47).toFixed(1)}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipId})" pointer-events="all"></image>
          <circle class="pin-ring" r="${(half - 1.55).toFixed(1)}"></circle>
          <title>${esc(tip)}</title>
        </g>
      </g>`);
      count++;
    }
  } else if (key === 'travel') {
    for (const t of S.habitats.travel || []) {
      if (pointMapOf(t.x, t.y) !== mid) continue;
      const q = projectMap(mid, t.x, t.y);
      const size = (t.tower ? 19 : 16) * px;
      const half = size / 2;
      const tip = (t.tower ? '🗼 高塔入口 ' : '✦ 传送点 ') + (t.label || '');
      parts.push(`<g class="pin pin-travel ${t.tower ? 'tower' : ''}" transform="translate(${q.u.toFixed(1)} ${q.v.toFixed(1)})">
        <g class="mk-scale">
          ${t.tower ? `<circle class="pin-ring tower-ring" r="${(half - 1.0).toFixed(1)}"></circle>` : ''}
          <image href="icons/map/travel.webp" x="${(-half).toFixed(1)}" y="${(-half).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet" pointer-events="all"></image>
          <title>${esc(tip)}</title>
        </g>
      </g>`);
      count++;
    }
  } else {
    const def = S.mapMarkers?.groups?.[key];
    if (def) {
      const markerPx = { bounty: 18, dungeon: 18, tower: 23, camp: 17, fruit: 17, paloxite: 18,
        fishing_spot: 18, fishing_rare: 20, magnet: 13, magnet_power: 13,
        merchant_wander: 19, merchant_black: 19, merchant_pal: 19, merchant_medal: 19, critic: 19,
        ancient_lava: 18, ancient_bark: 18, ancient_bone: 18, peach: 17,
        ancient_ruin: 17, sky_altar: 18, watchtower: 17, flower: 15 };
      const size = (markerPx[key] || 15) * px;
      const half = size / 2;
      const catLabel = MAP_MARKER_ITEM[key]?.label || def.label || key;
      const byZh = key === 'tower' ? new Map((S.game?.species || []).map((s) => [s.nameZh, s])) : null;
      let towerClipN = 0;
      for (const m of def.items || []) {
        if (pointMapOf(m.x, m.y) !== mid) continue;
        const q = projectMap(mid, m.x, m.y);
        const name = m.name && m.name !== 'Enemy Camp' ? m.name : catLabel;
        const lvTxt = m.lv ? ` Lv.${m.lv}` : '';
        const tip = `${catLabel}${name !== catLabel ? ' · ' + name : ''}${lvTxt}`;
        if (key === 'tower') {
          const mm = String(m.name || '').match(/[&＆]\s*(.+)$/);
          const bossSp = mm ? byZh.get(mm[1].trim()) : null;
          if (bossSp) {
            const tsz = 22 * px, th = tsz / 2, clipId = `towerClip${towerClipN++}`;
            const rClip = (th - 1.75).toFixed(1), imgSz = (tsz * 0.94).toFixed(1);
            parts.push(`<g class="pin pin-mk pin-mk-tower pin-tower-boss" data-code="${esc(bossSp.id)}" transform="translate(${q.u.toFixed(1)} ${q.v.toFixed(1)})">
              <g class="mk-scale">
                <clipPath id="${clipId}"><circle cx="0" cy="0" r="${rClip}"></circle></clipPath>
                <circle class="pin-boss-bg" r="${(th - 1.6).toFixed(1)}"></circle>
                <image href="${locIcon(bossSp.iconPath)}" x="${(-tsz * 0.47).toFixed(1)}" y="${(-tsz * 0.47).toFixed(1)}" width="${imgSz}" height="${imgSz}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipId})" pointer-events="all"></image>
                <circle class="pin-ring" r="${(th - 1.55).toFixed(1)}"></circle>
                <title>${esc(tip)}</title>
              </g>
            </g>`);
            count++;
            continue;
          }
        }
        parts.push(`<g class="pin pin-mk pin-mk-${key}" transform="translate(${q.u.toFixed(1)} ${q.v.toFixed(1)})">
          <g class="mk-scale">
            <image href="${def.icon || m.icon}" x="${(-half).toFixed(1)}" y="${(-half).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet" pointer-events="all"></image>
            <title>${esc(tip)}</title>
          </g>
        </g>`);
        count++;
      }
    }
  }
  grp.innerHTML = parts.join('');
  grp._filled = true;
  grp._count = count;
  return count;
}

function updateMapEmptyState() {
  const svg = $('#mapSvg'); const empty = $('#mapEmpty'); if (!svg || !empty) return;
  const hasAny = [...svg.querySelectorAll('g.map-layer')].some((g) => !g.classList.contains('layer-off') && (g._count || 0) > 0);
  if (hasAny) { empty.classList.add('hidden'); return; }
  const selId = S.map.selectedId;
  const rec = selId ? spawnRec(selId) : null;
  const p = selId ? spawnPointsOf(selId) : null;
  empty.classList.remove('hidden');
  const anyLayerOn = Object.entries(S.map.layers).some(([k, v]) => v && k !== 'boss');
  if (selId && !rec) empty.innerHTML = `<div class="big">🗺️</div><b>${esc(spName(selId))}</b> 暂无野外活动数据<br><span class="dim">可能是配种 / 讨伐 / 活动限定帕鲁，或该物种只栖息在另一张地图（切到「世界树」看看）</span>`;
  else if (!anyLayerOn && selId && p && (p.main.day.length + p.main.night.length + p.tree.day.length + p.tree.night.length) > 0) { empty.classList.add('hidden'); return; }
  else if (selId && p && (p.main.day.length + p.main.night.length + p.tree.day.length + p.tree.night.length) > 0) empty.innerHTML = `<div class="big">🗺️</div>这张地图没有当前图层的标记<br><span class="dim">勾选地图上方「帕鲁活动」的白天 / 夜晚，或打开「地图标记」筛选</span>`;
  else empty.innerHTML = `<div class="big">🗺️</div>这张地图没有当前图层的标记<br><span class="dim">勾选地图上方图层，或切换地图</span>`;
}

// 切换所选帕鲁时只重画与帕鲁相关的三层（白天/夜晚/头目），资源等静态图层原样保留，避免重建上千个图标
function refreshSelectedPalLayers() {
  const svg = $('#mapSvg'); if (!svg) return;
  if (!svg.querySelector('g.map-layer')) { renderMapOverlay(); return; }
  for (const key of ['day', 'night', 'boss']) {
    const grp = svg.querySelector(`g.map-layer[data-layer="${key}"]`);
    if (!grp) continue;
    grp._filled = false; grp._count = 0; grp.innerHTML = '';
    if (key === 'boss') {
      const c = fillMapLayer(svg, 'boss');
      grp.classList.toggle('layer-off', !(c > 0));
    } else if (S.map.layers[key]) {
      const c = fillMapLayer(svg, key);
      grp.classList.toggle('layer-off', !(c > 0));
    } else {
      grp.classList.add('layer-off');
    }
  }
  updateMapMarkerScale();
  updateMapEmptyState();
  syncMapVisibleCount(svg);
}

function renderMapOverlay() {
  const svg = $('#mapSvg'); if (!svg || !S.habitats) return;
  svg.innerHTML = MAP_LAYER_ORDER.map((k) => `<g class="map-layer layer-off" data-layer="${k}"></g>`).join('');
  for (const key of MAP_LAYER_ORDER) {
    const grp = svg.querySelector(`g.map-layer[data-layer="${key}"]`);
    if (key === 'boss') {
      grp._filled = false;
      const c = fillMapLayer(svg, 'boss');
      grp.classList.toggle('layer-off', !(c > 0));
    } else if (S.map.layers[key]) {
      const c = fillMapLayer(svg, key);
      if (c > 0) grp.classList.remove('layer-off');
    }
  }
  updateMapMarkerScale();
  updateMapEmptyState();
  syncMapVisibleCount(svg);
}

/* ============================================================
 * 帕鲁图鉴视图
 * ============================================================ */
const DEX_FAV_KEY = 'pal_dex_favorites';
function loadDexFavorites() {
  try {
    const arr = JSON.parse(localStorage.getItem(DEX_FAV_KEY) || '[]');
    if (Array.isArray(arr)) S.dex.favorites = new Set(arr.filter((x) => typeof x === 'string' && x));
  } catch (_) {}
}
function saveDexFavorites() {
  try { localStorage.setItem(DEX_FAV_KEY, JSON.stringify([...S.dex.favorites])); } catch (_) {}
}
function refreshDexFavButton(sid) {
  const fav = S.dex.favorites.has(sid);
  const row = Array.from(document.querySelectorAll('#dexList .dex-item')).find((x) => x.dataset.spId === sid);
  if (row) {
    row.dataset.fav = fav ? '1' : '0';
    const mark = row.querySelector('.dex-fav-mark');
    if (mark) {
      mark.classList.toggle('on', fav);
      mark.textContent = fav ? '★' : '☆';
      mark.title = fav ? '已收藏' : '未收藏';
    }
  }
  const btn = document.querySelector('#dexDetail [data-dex-fav-btn]');
  if (btn && btn.dataset.dexFavBtn === sid) {
    btn.classList.toggle('on', fav);
    btn.textContent = fav ? '★ 已收藏' : '☆ 收藏';
    btn.title = fav ? '取消收藏该帕鲁' : '收藏该帕鲁';
  }
}
function toggleDexFavorite(sid) {
  if (!sid || !species(sid)) return;
  if (S.dex.favorites.has(sid)) S.dex.favorites.delete(sid); else S.dex.favorites.add(sid);
  saveDexFavorites();
  refreshDexFavButton(sid);
  if (S.dex.onlyFavorite) applyDexFilter();
}

function initDexView() {
  loadDexFavorites();
  const root = $('#view-dex');
  root.innerHTML = `
    <div class="dex-layout">
      <aside class="dex-side card">
        <div class="dex-side-head">
          <div class="search-wrap" style="width:100%"><input type="search" id="dexSearch" placeholder="搜物种 / 拼音简拼 / 英文名…" style="width:100%"><button class="clr" id="dexSearchClr" title="清空">×</button></div>
          <div class="dex-filters">
            <label class="check chip"><input type="checkbox" id="dexOnlyOwned"> 已拥有</label>
            <label class="check chip"><input type="checkbox" id="dexOnlyMissing"> 未拥有</label>
            <label class="check chip"><input type="checkbox" id="dexOnlySpawn"> 有野外分布</label>
            <label class="check chip"><input type="checkbox" id="dexOnlyFavorite"> ★ 收藏</label>
          </div>
          <div class="dex-el-row" id="dexElRow"></div>
        </div>
        <div class="dex-count dim" id="dexCount"></div>
        <div id="dexList" class="dex-list"></div>
      </aside>
      <section id="dexDetail" class="dex-detail"></section>
      <aside id="dexWork" class="dex-work card"></aside>
    </div>`;

  const elRow = $('#dexElRow');
  elRow.innerHTML = Object.entries(ELEMENT_META).map(([k, v]) => `<button class="el-toggle" data-el="${k}" title="${v.zh}属性"><img src="${v.icon}" alt="">${v.zh}</button>`).join('');
  elRow.addEventListener('click', (e) => {
    const b = e.target.closest('[data-el]'); if (!b) return;
    const k = b.dataset.el;
    if (S.dex.elements.has(k)) S.dex.elements.delete(k); else S.dex.elements.add(k);
    b.classList.toggle('on', S.dex.elements.has(k));
    applyDexFilter();
  });
  $('#dexSearch').addEventListener('input', (e) => { S.dex.search = e.target.value; applyDexFilter(); });
  $('#dexSearchClr').addEventListener('click', () => { $('#dexSearch').value = ''; S.dex.search = ''; applyDexFilter(); });
  for (const [id, key] of [['dexOnlyOwned', 'onlyOwned'], ['dexOnlyMissing', 'onlyMissing'], ['dexOnlySpawn', 'onlySpawn'], ['dexOnlyFavorite', 'onlyFavorite']]) {
    $('#' + id).addEventListener('change', (e) => { S.dex[key] = e.target.checked; applyDexFilter(); });
  }
  $('#dexList').addEventListener('click', (e) => {
    const it = e.target.closest('[data-sp-id]'); if (!it) return;
    selectDexSpecies(it.dataset.spId, { fromLeft: true });
  });
  $('#dexWork').addEventListener('click', (e) => {
    const md = e.target.closest('[data-rpmode]');
    if (md) { if (S.dex.rpMode !== md.dataset.rpmode) { S.dex.rpMode = md.dataset.rpmode; renderDexRightPanel(); } return; }
    const clr = e.target.closest('#rpSkillClr');
    if (clr) { S.dex.skillQuery = ''; const inp = $('#rpSkillSearch'); if (inp) { inp.value = ''; inp.focus(); } renderSkillList(); return; }
    const aclr = e.target.closest('#rpActClr');
    if (aclr) { S.dex.actQuery = ''; const inp = $('#rpActSearch'); if (inp) { inp.value = ''; inp.focus(); } renderActSkillList(); return; }
    const pclr = e.target.closest('#rpPassiveClr');
    if (pclr) { S.dex.passiveQuery = ''; const inp = $('#rpPassiveSearch'); if (inp) { inp.value = ''; inp.focus(); } renderPassiveList(); return; }
    const pvt = e.target.closest('[data-pvtier]');
    if (pvt) { const v = pvt.dataset.pvtier || ''; S.dex.passiveTier = (v && S.dex.passiveTier === v) ? '' : v; renderDexRightPanel(); return; }
    const pvc = e.target.closest('[data-pvcat]');
    if (pvc) { const v = pvc.dataset.pvcat || ''; S.dex.passiveCat = (v && S.dex.passiveCat === v) ? '' : v; renderDexRightPanel(); return; }
    const tab = e.target.closest('[data-wtab]');
    if (tab) { S.dex.workTab = tab.dataset.wtab; renderDexRightPanel(); return; }
    const eb = e.target.closest('[data-wel]');
    if (eb) { S.dex.workEl = eb.dataset.wel; renderDexRightPanel(); return; }
    const sb = e.target.closest('[data-wsize]');
    if (sb) { S.dex.workSize = sb.dataset.wsize; renderDexRightPanel(); return; }
    const mt = e.target.closest('[data-mtype]');
    if (mt) { S.dex.mountType = mt.dataset.mtype; renderDexRightPanel(); return; }
    const ae = e.target.closest('[data-ael]');
    if (ae) { S.dex.actEl = ae.dataset.ael; renderDexRightPanel(); return; }
    const row = e.target.closest('[data-wsp]');
    if (row) selectDexSpecies(row.dataset.wsp, { fromWork: true });
  });
  $('#dexWork').addEventListener('input', (e) => {
    if (e.target && e.target.id === 'rpSkillSearch') { S.dex.skillQuery = e.target.value; renderSkillList(); }
    else if (e.target && e.target.id === 'rpActSearch') { S.dex.actQuery = e.target.value; renderActSkillList(); }
    else if (e.target && e.target.id === 'rpPassiveSearch') { S.dex.passiveQuery = e.target.value; renderPassiveList(); }
  });
}

function selectDexSpecies(sid, opts = {}) {
  if (!species(sid)) return;
  S.dex.selectedId = sid;
  $$('#dexList .dex-item').forEach((x) => x.classList.toggle('selected', x.dataset.spId === sid));
  $$('#dexWork .rp-row').forEach((x) => x.classList.toggle('sel', x.dataset.wsp === sid));
  const d = $('#dexDetail');
  renderDexDetail();
  if (d) d.scrollTop = 0;
  const reveal = (boxSel, itemSel) => {
    const box = $(boxSel), it = $(itemSel); if (!box || !it) return;
    const br = box.getBoundingClientRect(), ir = it.getBoundingClientRect();
    if (ir.top < br.top + 44) box.scrollTop += ir.top - br.top - 44;
    else if (ir.bottom > br.bottom - 8) box.scrollTop += ir.bottom - br.bottom + 8;
  };
  if (!opts.fromLeft) reveal('#dexList', '#dexList .dex-item.selected');
  if (!opts.fromWork) revealDexRpSelected();
}

function filteredDexSpecies() {
  const owned = ownedCountsMap();
  const q = (S.dex.search || '').trim();
  return sortedSpecies().filter((sp) => {
    const n = owned.get(sp.id) || 0;
    if (S.dex.onlyOwned && n === 0) return false;
    if (S.dex.onlyMissing && n > 0) return false;
    if (S.dex.onlySpawn && !spawnRec(sp.id)) return false;
    if (S.dex.onlyFavorite && !S.dex.favorites.has(sp.id)) return false;
    if (S.dex.elements.size && !(sp.elements || []).some((e) => S.dex.elements.has(e))) return false;
    if (q && !matchText([sp.nameZh, sp.nameEn, sp.py, sp.pyi, sp.zukanIndex, sp.id], q)) return false;
    return true;
  });
}

function updateDexView() {
  const all = sortedSpecies();
  if (!S.dex.selectedId || !species(S.dex.selectedId)) S.dex.selectedId = all[0]?.id || '';
  // 同步控件
  const el = (id, v) => { const x = $('#' + id); if (x) x.value = v ?? ''; };
  const chk = (id, v) => { const x = $('#' + id); if (x) x.checked = !!v; };
  el('dexSearch', S.dex.search);
  chk('dexOnlyOwned', S.dex.onlyOwned); chk('dexOnlyMissing', S.dex.onlyMissing); chk('dexOnlySpawn', S.dex.onlySpawn); chk('dexOnlyFavorite', S.dex.onlyFavorite);
  $$('#dexElRow .el-toggle').forEach((b) => b.classList.toggle('on', S.dex.elements.has(b.dataset.el)));
  renderDexList();
  renderDexDetail();
  renderDexRightPanel();
}

/* ---- 图鉴右栏：工作适应性 / 坐骑速度 / 伙伴技能 / 主动技能 ---- */
const DEX_WORK_TABS = [
  ['EmitFlame', '生火'], ['Watering', '浇水'], ['Seeding', '播种'], ['GenerateElectricity', '发电'],
  ['Handcraft', '手工作业'], ['Collection', '采集'], ['Deforest', '伐木'], ['Mining', '采矿'],
  ['ProductMedicine', '制药'], ['Cool', '冷却'], ['Transport', '搬运'], ['MonsterFarm', '牧场'],
];
const DEX_WORK_EL_ORDER = ['', 'Fire', 'Water', 'Leaf', 'Ice', 'Earth', 'Dark', 'Dragon', 'Electricity', 'Normal'];
// v2.25 体型筛选：按上限过滤，从大到小排列
const DEX_WORK_SIZE_OPTS = [['', '全部'], ['L', 'L及以下'], ['M', 'M及以下'], ['S', 'S及以下'], ['XS', 'XS及以下']];
const DEX_SIZE_ORDER = { XS: 0, S: 1, M: 2, L: 3, XL: 4 };
const DEX_RP_MODES = [
  ['work', '工作适应性', '🛠'],
  ['mount', '坐骑速度', '🐎'],
  ['skill', '伙伴技能', '✨'],
  ['act', '主动技能', '⚡'],
  ['passive', '被动词条', '🧬'],
];
const DEX_MOUNT_META = {
  land: { zh: '陆地', ic: '⛰' },
  fly: { zh: '飞行', ic: '✈' },
  water: { zh: '水上', ic: '🌊' },
};

function dexZukanKey(sp) {
  const m = String(sp.zukanIndex ?? '').match(/^(\d+)(.*)$/);
  if (!m) return 9999999;
  const suffix = m[2] ? (m[2].toUpperCase().charCodeAt(0) - 64) : 0;
  return Number(m[1]) * 100 + suffix;
}

function dexElTagsHtml(sp) {
  return (sp.elements || []).map((k) => {
    const m = ELEMENT_META[k]; if (!m) return '';
    return `<span class="wk-eltag" style="--ec:${m.color}">${m.zh}</span>`;
  }).join('');
}

function mountTypeOf(sp) {
  const zh = sp.partnerSkillDescZh || '', en = sp.partnerSkillDescEn || '';
  if (/在空中飞行|融为一体在空中飞行|背后.*月亮.*飞行/.test(zh) || /flying mount|can fly by riding|fly mounted|ridden in the air/i.test(en)) return 'fly';
  if (/在水上移动|在水面/.test(zh) || /travel on water|ridden (?:to travel )?on water/i.test(en)) return 'water';
  if (/可骑在它的背上移动|可坐在它背后的月亮/.test(zh) || /^can be ridden\b/i.test(en)) return 'land';
  return '';
}

// v2.1 水上坐骑（可打捞漂浮物）：水属性可骑乘帕鲁，或伙伴技能为“水上移动”的可骑乘帕鲁
// 实际判定为两条取或；共 20 只（含碧月龙、桃晶鲸；疾旋鼬为两栖陆地且非水属性，不能打捞）
function isWaterMount(sp) {
  if (!mountTypeOf(sp)) return false;
  if ((sp.elements || []).includes('Water')) return true;
  const zh = sp.partnerSkillDescZh || '', en = sp.partnerSkillDescEn || '';
  return /在水上移动|在水面/.test(zh) || /travel on water|ridden (?:to travel )?on water/i.test(en);
}

// v2.6 浓缩星级工作属性预览：每个星级显示当时全部工作属性，本星提升项绿框；☆4 全绿框
function dexStarWorkGains(sp) {
  const ws = sp?.workSuitability || {};
  const order = DEX_WORK_TABS.map((t) => t[0]);
  const base = Object.entries(ws).filter(([, lv]) => lv > 0)
    .sort((a, b) => (b[1] - a[1]) || (order.indexOf(a[0]) - order.indexOf(b[0])));
  const n = base.length;
  const cur = Object.fromEntries(base);
  const snap = (upSet) => base.map(([k]) => ({ k, level: cur[k], up: !!upSet?.has(k) }));
  const out = [snap()];
  for (let star = 1; star <= 4; star++) {
    const up = new Set();
    if (n) {
      if (star === 4) {
        for (const [k] of base) { if (cur[k] < 10) cur[k] += 1; up.add(k); }
      } else {
        const [k] = base[(star - 1) % n];
        if (cur[k] < 10) { cur[k] += 1; up.add(k); }
      }
    }
    out.push(snap(up));
  }
  return out;
}

function dexMountEntries() {
  const out = [];
  for (const sp of (S.game?.species || [])) {
    const t = mountTypeOf(sp);
    if (!t || !(sp.speedSprint > 0)) continue;
    const types = [t];
    if (t !== 'water' && isWaterMount(sp)) types.push('water');
    out.push({ sp, type: t, types });
  }
  return out;
}

function revealDexRpSelected() {
  const box = $('#dexWork .rp-scroll'), it = $('#dexWork .rp-row.sel');
  if (!box || !it) return;
  const br = box.getBoundingClientRect(), ir = it.getBoundingClientRect();
  if (ir.top < br.top) box.scrollTop += ir.top - br.top - 8;
  else if (ir.bottom > br.bottom) box.scrollTop += ir.bottom - br.bottom + 8;
}

function renderDexRightPanel() {
  const box = $('#dexWork'); if (!box) return;
  const mode = ['work', 'mount', 'skill', 'act', 'passive'].includes(S.dex.rpMode) ? S.dex.rpMode : 'work';
  S.dex.rpMode = mode;
  const sw = `<div class="rp-switch">${DEX_RP_MODES.map(([k, zh, ic]) =>
    `<button class="rp-sw ${mode === k ? 'on' : ''}" data-rpmode="${k}"><span class="rp-sw-ic">${ic}</span>${zh}</button>`).join('')}</div>`;
  let body = '';
  if (mode === 'work') body = renderDexWorkPanelHtml();
  else if (mode === 'mount') body = renderDexMountPanelHtml();
  else if (mode === 'skill') body = renderDexSkillPanelHtml();
  else if (mode === 'passive') body = renderDexPassivePanelHtml();
  else body = renderDexActPanelHtml();
  box.innerHTML = sw + body;
  convertAppTitles(box);
  if (mode === 'skill') renderSkillList();
  else if (mode === 'passive') renderPassiveList();
  else revealDexRpSelected();
}

function renderDexWorkPanelHtml() {
  const tab = S.dex.workTab || 'EmitFlame';
  const tabLabel = (DEX_WORK_TABS.find((t) => t[0] === tab) || [tab, tab])[1];
  const elF = S.dex.workEl || '';
  const elMeta = elF ? ELEMENT_META[elF] : null;
  const sizeF = DEX_WORK_SIZE_OPTS.some(([k]) => k === (S.dex.workSize || '')) ? (S.dex.workSize || '') : '';
  const sizeMax = sizeF ? DEX_SIZE_ORDER[sizeF] : 99;
  const sizeLabel = sizeF ? (DEX_WORK_SIZE_OPTS.find(([k]) => k === sizeF)?.[1] || '') : '';
  const all = S.game?.species || [];
  const list = all.filter((sp) => ((sp.workSuitability?.[tab]) || 0) > 0 && (!elF || (sp.elements || []).includes(elF)) && (!sizeF || (DEX_SIZE_ORDER[sp.size] ?? 99) <= sizeMax))
    .sort((a, b) => {
      const d = (b.workSuitability?.[tab] || 0) - (a.workSuitability?.[tab] || 0);
      return d !== 0 ? d : dexZukanKey(a) - dexZukanKey(b);
    });

  const tabsHtml = DEX_WORK_TABS.map(([k, zh]) => `<button class="wk-tab ${k === tab ? 'on' : ''}" data-wtab="${k}"><img src="${WORK_META[k]?.icon || ''}" alt=""><span>${zh}</span></button>`).join('');
  const elsHtml = DEX_WORK_EL_ORDER.map((k) => {
    const m = k ? ELEMENT_META[k] : null;
    const ic = m ? `<img src="${m.icon}" alt="">` : '';
    const st = m ? ` style="--ec:${m.color}"` : '';
    return `<button class="wk-elbtn el-${k || 'all'} ${elF === k ? 'on' : ''}" data-wel="${k}"${st}>${ic}<span>${m ? m.zh : '全部'}</span></button>`;
  }).join('');
  const sizesHtml = DEX_WORK_SIZE_OPTS.map(([k, zh]) =>
    `<button class="wk-sizebtn ${sizeF === k ? 'on' : ''}" data-wsize="${k}">${zh}</button>`).join('');

  const rowsHtml = list.map((sp) => {
    const ws = sp.workSuitability || {};
    const lvl = ws[tab] || 0;
    const tags = dexElTagsHtml(sp);
    const chips = DEX_WORK_TABS.filter(([k]) => (ws[k] || 0) > 0).map(([k, zh]) =>
      `<span class="wk-chip ${k === tab ? 'cur' : ''}"><img src="${WORK_META[k]?.icon || ''}" alt=""><em>${zh}</em><b>${ws[k]}</b></span>`).join('');
    return `<button class="rp-row wk-row ${sp.id === S.dex.selectedId ? 'sel' : ''}" data-wsp="${esc(sp.id)}" title="查看 ${esc(sp.nameZh)}">
      <span class="wk-pic"><img src="${locIcon(sp.iconPath)}" alt="" loading="lazy" decoding="async" onerror="this.src='${FALLBACK_ICON}'"></span>
      <span class="wk-info">
        <span class="wk-top"><span class="wk-nm">${esc(sp.nameZh)}</span>${tags}</span>
        <span class="wk-chips">${chips}</span>
      </span>
      <span class="wk-lvl">${lvl}</span>
    </button>`;
  }).join('');

  return `
    <div class="rp-head">
      <div class="rp-ttl"><img class="rp-ico" src="${WORK_META[tab]?.icon || ''}" alt=""><div><h3>${tabLabel} <small>· 工作适应性</small></h3><p>按${tabLabel}等级从高到低 · 点击行切换图鉴</p></div></div>
      <span class="pill cyan rp-total">共 ${list.length} 只</span>
    </div>
    <div class="wk-tabs">${tabsHtml}</div>
    <div class="wk-els">${elsHtml}</div>
    <div class="wk-sizes"><span class="wk-size-label">体型</span>${sizesHtml}</div>
    <div class="wk-cols"><span>名称 / 全部工作适应性</span><span>等级</span></div>
    <div class="wk-list rp-scroll">${rowsHtml || '<div class="wk-empty dim">当前筛选下没有符合条件的帕鲁</div>'}</div>
    <div class="wk-foot"><span>${tabLabel} · ${elMeta ? elMeta.zh + '属性' : '全部属性'}${sizeLabel ? ' · ' + sizeLabel : ''} · 共 ${list.length} 只</span><span>↕ 滚动查看</span></div>`;
}

/* ---- 伙伴技能搜索 ---- */
function dexSkillHay(sp) {
  return [sp.nameZh, sp.nameEn, sp.py, sp.pyi, sp.zukanIndex, sp.partnerSkillNameZh, sp.partnerSkillNameEn, sp.partnerSkillDescZh, sp.partnerSkillDescEn].join(' ').toLowerCase();
}
function hlDexText(text, q) {
  const raw = String(text ?? '');
  const terms = (q || '').trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return esc(raw);
  const re = new RegExp('(' + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return raw.split(re).map((seg, i) => (i % 2 ? `<mark class="sk-mark">${esc(seg)}</mark>` : esc(seg))).join('');
}

function renderDexSkillPanelHtml() {
  const q = S.dex.skillQuery || '';
  return `
    <div class="rp-head">
      <div class="rp-ttl"><span class="rp-emoji">✨</span><div><h3>伙伴技能 <small>· 搜索</small></h3><p>搜技能名 / 效果关键词 / 帕鲁名 · 点击行切换图鉴</p></div></div>
      <span class="pill cyan rp-total" id="rpSkillCount">共 -- 只</span>
    </div>
    <div class="sk-search"><div class="search-wrap" style="width:100%"><input type="search" id="rpSkillSearch" placeholder="搜伙伴技能名 / 效果关键词 / 帕鲁名…" value="${esc(q)}" autocomplete="off"><button class="clr" id="rpSkillClr" title="清空">×</button></div></div>
    <div class="sk-list rp-scroll" id="rpSkillList"></div>
    <div class="wk-foot"><span id="rpSkillFoot">伙伴技能 · 共 -- 只</span><span>↕ 滚动查看</span></div>`;
}

let dexSkillRenderSeq = 0;
function renderSkillList() {
  const box = $('#rpSkillList'); if (!box) return;
  const seq = ++dexSkillRenderSeq;
  const qRaw = (S.dex.skillQuery || '').trim();
  const terms = qRaw.toLowerCase().split(/\s+/).filter(Boolean);
  const all = S.game?.species || [];
  const list = all.filter((sp) => {
    if (!terms.length) return true;
    const hay = dexSkillHay(sp);
    return terms.every((t) => hay.includes(t));
  });
  if (terms.length) {
    const rank = (sp) => {
      const n = ((sp.partnerSkillNameZh || '') + ' ' + (sp.partnerSkillNameEn || '')).toLowerCase();
      const p = ((sp.nameZh || '') + ' ' + (sp.nameEn || '')).toLowerCase();
      if (terms.every((t) => n.includes(t))) return 0;
      if (terms.every((t) => p.includes(t))) return 1;
      return 2;
    };
    list.sort((a, b) => { const d = rank(a) - rank(b); return d !== 0 ? d : dexZukanKey(a) - dexZukanKey(b); });
  } else {
    list.sort((a, b) => dexZukanKey(a) - dexZukanKey(b));
  }

  const rowsHtml = list.map((sp) => {
    const tags = dexElTagsHtml(sp);
    const desc = sp.partnerSkillDescZh || '暂无描述';
    const skillName = sp.partnerSkillNameZh || '无伙伴技能';
    const g = sp.partnerGrowth;
    let growthHtml = '';
    if (g && g.kind === 'stars' && Array.isArray(g.cells) && g.cells.length) {
      growthHtml = `<span class="sk-growth"><i>成长</i>${g.cells.map((c, i) => `<em>☆${i} ${esc(c)}</em>`).join('')}</span>`;
    }
    return `<button class="rp-row sk-row ${sp.id === S.dex.selectedId ? 'sel' : ''}" data-wsp="${esc(sp.id)}" title="查看 ${esc(sp.nameZh)}">
      <span class="sk-top">
        <span class="wk-pic"><img src="${locIcon(sp.iconPath)}" alt="" loading="lazy" decoding="async" onerror="this.src='${FALLBACK_ICON}'"></span>
        <span class="sk-main">
          <span class="wk-top"><span class="wk-nm">${hlDexText(sp.nameZh, qRaw)}</span>${tags}<span class="sk-no">No.${esc(sp.zukanIndex || '')}</span></span>
          <span class="sk-skill"><span class="sk-badge">技能</span><b>${hlDexText(skillName, qRaw)}</b></span>
        </span>
      </span>
      <span class="sk-desc">${hlDexText(desc, qRaw)}</span>
      ${growthHtml}
    </button>`;
  });

  const cnt = $('#rpSkillCount'); if (cnt) cnt.textContent = `共 ${list.length} 只`;
  const foot = $('#rpSkillFoot'); if (foot) foot.textContent = `伙伴技能${qRaw ? ` · “${qRaw}”` : ''} · 共 ${list.length} 只`;
  box.scrollTop = 0;
  if (!rowsHtml.length) {
    box.innerHTML = '<div class="wk-empty dim">没有匹配的伙伴技能<br><span style="font-size:11px">换个关键词，或按帕鲁名 / 技能名搜索</span></div>';
    return;
  }
  // 空查询（290 种全量）分块追加，避免一次解析几百个卡片造成切换卡顿
  if (rowsHtml.length <= 70) { box.innerHTML = rowsHtml.join(''); convertAppTitles(box); return; }
  box.innerHTML = rowsHtml.slice(0, 60).join('');
  convertAppTitles(box);
  let i = 60;
  const step = () => {
    if (seq !== dexSkillRenderSeq || !box.isConnected) return;
    box.insertAdjacentHTML('beforeend', rowsHtml.slice(i, i + 60).join(''));
    convertAppTitles(box);
    i += 60;
    if (i < rowsHtml.length) setTimeout(step, 0);
  };
  setTimeout(step, 0);
}

/* ---- 坐骑速度排行 ---- */
function renderDexMountPanelHtml() {
  const all = dexMountEntries();
  const cur = S.dex.mountType || '';
  const isWater = cur === 'water';
  const filt = cur ? all.filter((x) => x.types.includes(cur)) : all.slice();
  if (isWater) {
    filt.sort((a, b) => ((b.sp.swimDashSpeed || 0) - (a.sp.swimDashSpeed || 0)) || ((b.sp.swimSpeed || 0) - (a.sp.swimSpeed || 0)) || (dexZukanKey(a.sp) - dexZukanKey(b.sp)));
  } else {
    filt.sort((a, b) => ((b.sp.speedSprint || 0) - (a.sp.speedSprint || 0)) || (dexZukanKey(a.sp) - dexZukanKey(b.sp)));
  }
  const cnts = {};
  all.forEach((x) => (x.types || [x.type]).forEach((t) => { cnts[t] = (cnts[t] || 0) + 1; }));
  const filters = `<button class="mt-f ${cur === '' ? 'on' : ''}" data-mtype=""><span>全部</span><b>${all.length}</b></button>` +
    Object.entries(DEX_MOUNT_META).map(([k, m]) => `<button class="mt-f mt-${k} ${cur === k ? 'on' : ''}" data-mtype="${k}"><span>${m.ic} ${m.zh}</span><b>${cnts[k] || 0}</b></button>`).join('');

  const rowsHtml = filt.map((x, idx) => {
    const sp = x.sp, m = DEX_MOUNT_META[isWater ? 'water' : x.type];
    const speedVal = isWater ? (sp.swimDashSpeed || 0) : (sp.speedSprint || 0);
    return `<button class="rp-row mt-row ${sp.id === S.dex.selectedId ? 'sel' : ''}" data-wsp="${esc(sp.id)}" title="查看 ${esc(sp.nameZh)}">
      <span class="mt-rank ${idx < 3 ? 'top' : ''}">${idx + 1}</span>
      <span class="wk-pic"><img src="${locIcon(sp.iconPath)}" alt="" loading="lazy" decoding="async" onerror="this.src='${FALLBACK_ICON}'"></span>
      <span class="mt-info">
        <span class="wk-top"><span class="wk-nm">${esc(sp.nameZh)}</span>${dexElTagsHtml(sp)}</span>
        <span class="mt-sub"><span class="mt-badge mtb-${isWater ? 'water' : x.type}">${m.ic} ${m.zh}</span><span class="mt-skill">${esc(sp.partnerSkillNameZh || '')}</span></span>
      </span>
      <span class="mt-speed ${isWater ? 'mt-speed-water' : ''}"><b>${speedVal}</b><em>${isWater ? '水上冲刺' : '冲刺'}</em>${isWater ? '' : `<span class="mt-sta">耐力 <b>${sp.baseStamina ?? '—'}</b></span>`}</span>
    </button>`;
  }).join('');

  const headTitle = isWater ? '坐骑速度 <small>· 水上冲刺</small>' : '坐骑速度排行 <small>· 冲刺速度</small>';
  const headSub = isWater ? '按水上冲刺速度从高到低 · 可打捞漂浮物' : '按骑乘冲刺速度从高到低 · 点击行切换图鉴';
  return `
    <div class="rp-head">
      <div class="rp-ttl"><span class="rp-emoji">${isWater ? '🌊' : '🐎'}</span><div><h3>${headTitle}</h3><p>${headSub}</p></div></div>
      <span class="pill cyan rp-total">共 ${filt.length} 只</span>
    </div>
    ${isWater ? '<div class="mt-water-note"><span>💧 水中无限耐力</span><em>1.1 起常规游泳不再消耗耐力 · 水上冲刺为基础值，不含词条/伙伴加成</em></div>' : ''}
    <div class="mt-filters">${filters}</div>
    <div class="wk-cols"><span>名称 / 坐骑类型</span><span>${isWater ? '水上冲刺' : '冲刺'}</span></div>
    <div class="mt-list rp-scroll">${rowsHtml || '<div class="wk-empty dim">该分类下暂无坐骑</div>'}</div>
    <div class="wk-foot"><span>坐骑速度 · ${cur ? DEX_MOUNT_META[cur].zh : '全部'} · 共 ${filt.length} 只</span><span>↕ 滚动查看</span></div>`;
}

/* ---- 主动技能图鉴（按属性筛选，显示属性标志 / 伤害 / 冷却） ---- */
function actSkillEl(sk) {
  const el = sk?.element;
  return el && el !== 'None' && ELEMENT_META[el] ? el : 'Normal';
}
function actSkillHay(sk) {
  return [sk.nameZh, sk.nameEn, sk.id].filter(Boolean).join(' ').toLowerCase();
}
function filteredActSkills() {
  const elF = S.dex.actEl || '';
  const terms = (S.dex.actQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const all = S.game?.activeSkills || [];
  return all.filter((sk) => {
    if (elF && actSkillEl(sk) !== elF) return false;
    if (!terms.length) return true;
    const hay = actSkillHay(sk);
    return terms.every((t) => hay.includes(t));
  }).sort((a, b) => {
    // v2.13 「全部」不按属性分组：无视属性统一按伤害从高到低；同伤害时冷却更短优先
    const dP = (Number(b.power) || 0) - (Number(a.power) || 0);
    if (dP !== 0) return dP;
    const dC = (Number(a.cooldown) || 0) - (Number(b.cooldown) || 0);
    if (dC !== 0) return dC;
    return String(a.nameZh || '').localeCompare(String(b.nameZh || ''), 'zh-Hans-CN');
  });
}
function actSkillRowHtml(sk, q) {
  const el = actSkillEl(sk);
  const m = ELEMENT_META[el] || ELEMENT_META.Normal;
  const power = Number(sk.power) || 0;
  const cd = Number(sk.cooldown) || 0;
  const learners = S.skillLearners?.get(sk.id) || [];
  const names = learners.slice(0, 5).map((x) => `${x.sp.nameZh} Lv.${x.level}`).join('、');
  const learnTip = learners.length ? `可学：${names}${learners.length > 5 ? ` 等 ${learners.length} 种` : ''}` : '暂无帕鲁升级习得';
  const tag = sk.isUnique ? '<span class="as-tag unique">专属</span>' : (sk.hasSkillFruit ? '<span class="as-tag fruit">果实</span>' : '<span class="as-tag inherit">遗传</span>');
  const tip = `${sk.nameZh || sk.id}${sk.nameEn ? ` / ${sk.nameEn}` : ''}\n伤害 ${power || '—'} · 冷却 ${cd ? cd + ' 秒' : '—'}\n${cleanSkillDesc(sk.descZh)}\n${learnTip}`;
  return `<div class="as-row" data-app-tip="${esc(tip)}">
      <span class="as-el" style="--ec:${m.color}"><img src="${m.icon}" alt="${esc(m.zh)}"><em>${esc(m.zh)}</em></span>
      <span class="as-main">
        <span class="as-nm-line"><b class="as-nm">${hlDexText(sk.nameZh || sk.id, q)}</b>${tag}</span>
        <span class="as-sub">${learners.length ? `可学 ${learners.length} 种帕鲁 · 最低 Lv.${learners[0]?.level ?? '—'}` : '暂无帕鲁升级习得'}</span>
      </span>
      <span class="as-nums">
        <span class="as-num"><i>伤害</i><b>${power || '—'}</b></span>
        <span class="as-num cd"><i>冷却</i><b>${cd ? cd + 's' : '—'}</b></span>
      </span>
    </div>`;
}
function renderDexActPanelHtml() {
  const elF = S.dex.actEl || '';
  const q = S.dex.actQuery || '';
  const qRaw = q.trim();
  const list = filteredActSkills();
  const elsHtml = DEX_WORK_EL_ORDER.map((k) => {
    const m = k ? ELEMENT_META[k] : null;
    const ic = m ? `<img src="${m.icon}" alt="">` : '';
    const st = m ? ` style="--ec:${m.color}"` : '';
    return `<button class="wk-elbtn el-${k || 'all'} ${elF === k ? 'on' : ''}" data-ael="${k}"${st}>${ic}<span>${m ? m.zh : '全部'}</span></button>`;
  }).join('');
  const rowsHtml = list.map((sk) => actSkillRowHtml(sk, qRaw)).join('');
  const emptyHtml = qRaw
    ? '<div class="wk-empty dim">没有匹配的主动技能<br><span style="font-size:11px">换个技能名关键词，或切换属性筛选</span></div>'
    : '<div class="wk-empty dim">当前属性下没有主动技能</div>';
  const foot = `主动技能 · ${elF ? (ELEMENT_META[elF]?.zh || elF) + '属性' : '全部属性'}${qRaw ? ` · “${qRaw}”` : ''} · 共 ${list.length} 个`;
  return `
    <div class="rp-head">
      <div class="rp-ttl"><span class="rp-emoji">⚡</span><div><h3>主动技能 <small>· 技能库</small></h3><p>按属性筛选 · 搜技能名 · 悬停查看说明与可学帕鲁</p></div></div>
      <span class="pill cyan rp-total" id="rpActCount">共 ${list.length} 个</span>
    </div>
    <div class="wk-els as-els">${elsHtml}</div>
    <div class="sk-search as-search"><div class="search-wrap" style="width:100%"><input type="search" id="rpActSearch" placeholder="搜主动技能名（中/英文）…" value="${esc(q)}" autocomplete="off"><button class="clr" id="rpActClr" data-app-tip="清空" aria-label="清空">×</button></div></div>
    <div class="wk-cols as-cols"><span>技能 / 可学帕鲁</span><span>伤害 · 冷却</span></div>
    <div class="as-list rp-scroll" id="rpActList">${rowsHtml || emptyHtml}</div>
    <div class="wk-foot"><span id="rpActFoot">${esc(foot)}</span><span>↕ 滚动查看</span></div>`;
}
function renderActSkillList() {
  const box = $('#rpActList'); if (!box) return;
  const elF = S.dex.actEl || '';
  const qRaw = (S.dex.actQuery || '').trim();
  const list = filteredActSkills();
  const rowsHtml = list.map((sk) => actSkillRowHtml(sk, qRaw)).join('');
  box.innerHTML = rowsHtml || (qRaw
    ? '<div class="wk-empty dim">没有匹配的主动技能<br><span style="font-size:11px">换个技能名关键词，或切换属性筛选</span></div>'
    : '<div class="wk-empty dim">当前属性下没有主动技能</div>');
  convertAppTitles(box);
  box.scrollTop = 0;
  const cnt = $('#rpActCount'); if (cnt) cnt.textContent = `共 ${list.length} 个`;
  const foot = $('#rpActFoot');
  if (foot) foot.textContent = `主动技能 · ${elF ? (ELEMENT_META[elF]?.zh || elF) + '属性' : '全部属性'}${qRaw ? ` · “${qRaw}”` : ''} · 共 ${list.length} 个`;
}

/* ---- 被动词条图鉴（v2.16：按词条名 / 效果内容搜索，标注固定词条帕鲁） ---- */
const PASSIVE_TIER_ZH = { rainbow: '彩虹', gold: '金色', white: '白色', negative: '负面', none: '普通' };
const PASSIVE_TIER_ORDER = { rainbow: 0, gold: 1, white: 2, negative: 3, none: 4 };
// 八云犬「物以类聚」无法生效的词条：专属/稀有/钓鱼、30% 属性增伤专有、世界树、变异、塔主首领专属、未知生物细胞
const PASSIVE_YAKUMO_EXCLUDE = new Set([
  'Legend', 'Rare', 'Witch', 'EternalFlame', 'Invader', 'Salvation', 'Nushi', 'MiniNushi',
  'ElementBoost_Normal_2_PAL', 'ElementBoost_Fire_2_PAL', 'ElementBoost_Aqua_2_PAL', 'ElementBoost_Thunder_2_PAL',
  'ElementBoost_Leaf_2_PAL', 'ElementBoost_Ice_2_PAL', 'ElementBoost_Earth_2_PAL', 'ElementBoost_Dark_2_PAL', 'ElementBoost_Dragon_2_PAL',
  'WorldTree_ATK', 'WorldTree_DEF', 'WorldTree_CraftSpeed', 'WorldTree_FullStomach', 'WorldTree_Sanity', 'WorldTree_MoveSpeed', 'WorldTree_ATK_DEF', 'WorldTreeDragon',
  'MutationPal_Babysitter', 'MutationPal_Mutant', 'MutationPal_Immortal', 'MutationPal_ExplosionResist', 'RideJumpCount_Increase2',
  'Alien',
  'GYM_ElecPanda_Otomo', 'GrassBoss', 'GYM_LilyQueen_otomo', 'ForestBoss', 'GYM_ThunderDragonMan_otomo', 'ElectricBoss',
  'GYM_Horus_otomo', 'DesertBoss', 'GYM_BlackGriffon_otomo', 'SnowBoss', 'GYM_MoonQueen_otomo', 'SakurajimaBoss',
  'SnowTigerBeastman_otomo', 'VikingBoss', 'GYM_BlueSkyDragon_otomo', 'SorajimaBoss'
]);
function passiveYakumoOk(p) {
  return !PASSIVE_YAKUMO_EXCLUDE.has(p.id) && !p.nonBreedable;
}
function passiveDesc(p) {
  // 数据中部分描述带有 <NumBlue_13> / <Status_Up> 等富文本标签，词条库直接显示纯文本
  return String(p.descZh || '暂无描述').replace(/<[^>]*>/g, '');
}
const PASSIVE_CAT_ZH = { wild: '野外随机', mutation: '变异', rare: '稀有', exclusive: '帕鲁专属', worldtree: '世界树', implant: '永久植入体' };
// v2.21 永久植入体：通缉令兑换 7 个 + 竞技场券兑换 7 个（购买后解锁，可反复在帕鲁手术台使用）
const PASSIVE_IMPLANT_IDS = new Set([
  // 竞技场商店（战斗券 50）
  'CoolTimeReduction_Up_1', 'AutoHPRegeneRate_Passive', 'MoveSpeed_up_2', 'ReloadSpeedUp_Passive',
  'SalePrice_Up_1', 'Stamina_Up_1', 'SwimSpeed_up_2',
  // 通缉令兑换（通缉犯讨伐证明 15）
  'CraftSpeed_up2', 'Deffence_up2', 'Noukin', 'PlayerSP_DecreaseRate_Passive',
  'TrainerATK_UP_1', 'TrainerDEF_UP_1', 'TrainerWorkSpeed_UP_1'
]);
function passiveCat(p) {
  if (PASSIVE_IMPLANT_IDS.has(p.id)) return 'implant';
  if (String(p.id || '').startsWith('WorldTree')) return 'worldtree';
  if (String(p.id || '').startsWith('MutationPal_') || p.id === 'RideJumpCount_Increase2') return 'mutation';
  if (p.id === 'Rare') return 'rare';
  if (!passiveYakumoOk(p)) return 'exclusive';
  return 'wild';
}
function passiveHay(p) {
  return [p.nameZh, p.nameEn, passiveDesc(p), p.descEn, p.py, p.pyi, p.id].filter(Boolean).join(' ').toLowerCase();
}
function filteredPassives() {
  const qRaw = (S.dex.passiveQuery || '').trim();
  const terms = qRaw.toLowerCase().split(/\s+/).filter(Boolean);
  const tierF = S.dex.passiveTier || '';
  const catF = S.dex.passiveCat || '';
  const all = S.game?.passives || [];
  const list = all.filter((p) => {
    if (tierF && tierCls(p.tier) !== tierF) return false;
    if (catF && passiveCat(p) !== catF) return false;
    if (terms.length) {
      const hay = passiveHay(p);
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  // 全部 / 搜索 / 任意筛选：始终按品质从高到低（彩虹→金色→白色→负面），同品质按名称
  return list.sort((a, b) => {
    const ta = PASSIVE_TIER_ORDER[tierCls(a.tier)] ?? 9, tb = PASSIVE_TIER_ORDER[tierCls(b.tier)] ?? 9;
    if (ta !== tb) return ta - tb;
    return String(a.nameZh || a.id || '').localeCompare(String(b.nameZh || b.id || ''), 'zh-Hans-CN');
  });
}
function passiveRowHtml(p, q) {
  const tier = tierCls(p.tier);
  const ic = p.iconPath
    ? `<span class="pv-ic tier-${tier}" aria-hidden="true"><i class="pv-icmask" style="--pv-ic:url('${locIcon(p.iconPath)}')"></i></span>`
    : `<span class="pv-ic pv-ic-none tier-${tier}"></span>`;
  const pals = S.innatePalsByPassive?.get(p.id) || [];
  const innateHtml = pals.length
    ? `<div class="pv-innate"><span class="pv-innate-tag">固定词条</span><span class="pv-pals">${pals.map((sp) => `<span class="pv-pal" data-wsp="${esc(sp.id)}" data-app-tip="点击查看 ${esc(sp.nameZh)} 图鉴">${esc(sp.nameZh)}</span>`).join('')}</span></div>`
    : '';
  return `<div class="pv-card">
    <div class="pv-top">${ic}<span class="pv-name tier-${tier}">${hlDexText(p.nameZh || p.id, q)}</span><span class="pv-tier tier-${tier}">${PASSIVE_TIER_ZH[tier] || '普通'}</span></div>
    <div class="pv-desc">${hlDexText(passiveDesc(p), q)}</div>
    ${innateHtml}
  </div>`;
}
function renderDexPassivePanelHtml() {
  const q = S.dex.passiveQuery || '';
  const tierF = S.dex.passiveTier || '';
  const catF = S.dex.passiveCat || '';
  const tierDefs = [['', '全部'], ['rainbow', '彩虹'], ['gold', '金色'], ['white', '白色'], ['negative', '负面']];
  const tierHtml = tierDefs.map(([v, label]) => `<button class="pv-chip ${v ? 'tier-' + v : 'pv-all'} ${tierF === v ? 'on' : ''}" data-pvtier="${v}">${v ? '<i class="pv-dot"></i>' : ''}${label}</button>`).join('');
  const dog = species('GuardianDog');
  const dogSrc = dog && dog.iconPath ? locIcon(dog.iconPath) : '';
  const catDefs = [['', '全部'], ['mutation', '变异'], ['rare', '稀有'], ['exclusive', '帕鲁专属'], ['worldtree', '世界树'], ['wild', '野外随机'], ['implant', '永久植入体']];
  const catHtml = catDefs.map(([v, label]) => `<button class="pv-chip ${v === 'wild' ? 'pv-wild' : ''} ${v === 'implant' ? 'pv-implant' : ''} ${catF === v ? 'on' : ''}" data-pvcat="${v}">${v === 'wild' && dogSrc ? `<img class="pv-dog" src="${dogSrc}" alt="">` : ''}${label}</button>`).join('');
  return `
    <div class="rp-head">
      <div class="rp-ttl"><span class="rp-emoji">🧬</span><div><h3>被动词条 <small>· 词条库</small></h3><p>品质 / 来源筛选 · 搜词条名或效果</p></div></div>
      <span class="pill cyan rp-total" id="rpPassiveCount">共 -- 个</span>
    </div>
    <div class="pv-filters">
      <div class="pv-frow">${tierHtml}</div>
      <div class="pv-frow pv-cats">${catHtml}</div>
    </div>
    <div class="sk-search as-search pv-search"><div class="search-wrap" style="width:100%"><input type="search" id="rpPassiveSearch" placeholder="搜词条名 / 效果内容（如重量级、防御力）…" value="${esc(q)}" autocomplete="off"><button class="clr" id="rpPassiveClr" data-app-tip="清空" aria-label="清空">×</button></div></div>
    <div class="pv-list rp-scroll" id="rpPassiveList"></div>
    <div class="wk-foot"><span id="rpPassiveFoot">被动词条 · 共 -- 个</span><span>↕ 滚动查看</span></div>`;
}
function renderPassiveList() {
  const box = $('#rpPassiveList'); if (!box) return;
  const qRaw = (S.dex.passiveQuery || '').trim();
  const list = filteredPassives();
  const rowsHtml = list.map((p) => passiveRowHtml(p, qRaw)).join('');
  box.innerHTML = rowsHtml || '<div class="wk-empty dim">没有匹配的被动词条<br><span style="font-size:11px">换个关键词，或切换品质 / 来源筛选</span></div>';
  convertAppTitles(box);
  box.scrollTop = 0;
  const cnt = $('#rpPassiveCount'); if (cnt) cnt.textContent = `共 ${list.length} 个`;
  const foot = $('#rpPassiveFoot');
  if (foot) foot.textContent = `被动词条${qRaw ? ` · “${qRaw}”` : ''} · 共 ${list.length} 个`;
}

function renderDexList() {
  const box = $('#dexList'); if (!box) return;
  const owned = ownedCountsMap();
  const rows = sortedSpecies();
  if (!rows.length) { box.innerHTML = '<div class="empty-hint" style="padding:28px 8px">没有匹配的帕鲁<br><span class="dim" style="font-size:12px">试试取消部分筛选</span></div>'; return; }
  box.innerHTML = rows.map((sp) => {
    const n = owned.get(sp.id) || 0;
    const sel = sp.id === S.dex.selectedId;
    const elImgs = (sp.elements || []).map((e) => {
      const m = ELEMENT_META[e];
      return `<img class="dex-el-img" src="${m?.icon || ''}" alt="${esc(m?.zh || e)}" title="${esc(m?.zh || e)}属性">`;
    }).join('');
    const hay = JSON.stringify([sp.nameZh, sp.nameEn, sp.py, sp.pyi, sp.zukanIndex, sp.id].map((x) => String(x || '').toLowerCase()));
    const fav = S.dex.favorites.has(sp.id);
    return `<div class="dex-item ${n ? 'owned' : ''} ${sel ? 'selected' : ''}" data-sp-id="${esc(sp.id)}" data-owned="${n ? 1 : 0}" data-spawn="${spawnRec(sp.id) ? 1 : 0}" data-fav="${fav ? 1 : 0}" data-els="${esc((sp.elements || []).join('|'))}" data-hay="${esc(hay)}">
      ${n ? '<span class="own-badge">拥有</span>' : ''}
      <span class="dex-fav-mark ${fav ? 'on' : ''}" title="${fav ? '已收藏' : '未收藏'}">${fav ? '★' : '☆'}</span>
      <span class="dex-no">No.${esc(sp.zukanIndex || '')}</span>
      <img class="dex-pic" src="${locIcon(sp.iconPath)}" alt="" loading="lazy" decoding="async">
      <div class="dex-item-main">
        <div class="dex-nm">${esc(sp.nameZh)}</div>
        <div class="dex-sub">${esc(sp.nameEn || '')}</div>
        ${n ? `<div class="dex-own-count">库存 ×${n}</div>` : ''}
      </div>
      <div class="dex-item-right">
        <div class="dex-el-big">${elImgs}</div>
        ${spawnRec(sp.id) ? '<span class="dex-spawn-flag">可野抓</span>' : ''}
      </div>
    </div>`;
  }).join('') + '<div class="empty-hint dex-list-empty flt-hide" style="padding:28px 8px">没有匹配的帕鲁<br><span class="dim" style="font-size:12px">试试取消部分筛选</span></div>';
  convertAppTitles(box);
  applyDexFilter();
}
// 搜索/筛选只显隐已有行，避免每敲一个字重建 290 行 DOM 与重新解码头像
function applyDexFilter() {
  const box = $('#dexList'); if (!box) return;
  const q = (S.dex.search || '').trim().toLowerCase();
  const els = S.dex.elements;
  let shown = 0;
  $$('.dex-item', box).forEach((row) => {
    let ok = true;
    if (S.dex.onlyOwned && row.dataset.owned !== '1') ok = false;
    if (ok && S.dex.onlyMissing && row.dataset.owned === '1') ok = false;
    if (ok && S.dex.onlySpawn && row.dataset.spawn !== '1') ok = false;
    if (ok && S.dex.onlyFavorite && row.dataset.fav !== '1') ok = false;
    if (ok && els.size) {
      const rowEls = (row.dataset.els || '').split('|').filter(Boolean);
      if (!rowEls.some((e) => els.has(e))) ok = false;
    }
    if (ok && q && !(row.dataset.hay || '').includes(q)) ok = false;
    row.classList.toggle('flt-hide', !ok);
    if (ok) shown++;
  });
  const isEmpty = box.querySelector('.dex-list-empty'); if (isEmpty) isEmpty.classList.toggle('flt-hide', shown > 0);
  const cnt = $('#dexCount');
  if (cnt) {
    const owned = ownedCountsMap();
    cnt.textContent = `共 ${shown} / ${S.game?.species?.length || 0} 种 · 已拥有 ${[...owned.keys()].filter((id) => S.speciesById.has(id)).length} 种 / ${S.save?.pals?.length || 0} 只`;
  }
}

function renderDexDetail() {
  const box = $('#dexDetail'); if (!box) return;
  const sid = S.dex.selectedId; const sp = species(sid);
  if (!sp) { box.innerHTML = '<div class="detail empty-hint"><div class="big">📖</div>选择左侧任意一只帕鲁<br>查看图鉴数据、库存与野外分布</div>'; return; }
  const isFav = S.dex.favorites.has(sid);
  const ownedPals = (S.save?.pals || []).filter((p) => canonSpeciesId(p.speciesId) === sid).sort((a, b) => (ivTotal(b) - ivTotal(a)) || (b.level - a.level));
  const n = ownedPals.length;
  const rec = spawnRec(sid);
  const regs = rec?.regions || [];
  const lvRange = (arr) => {
    const nums = [];
    for (const r of arr) { if (r.lvMin != null) nums.push(r.lvMin); if (r.lvMax != null) nums.push(r.lvMax); }
    if (!nums.length) return '—';
    const mn = Math.min(...nums), mx = Math.max(...nums);
    return mn === mx ? `Lv.${mn}` : `Lv.${mn}–${mx}`;
  };
  // 优先使用具体活动范围（PalDB 区域）里的等级，旧 regions 作兜底
  const hots = rec?.hotspots || [];
  const hotLv = (mapFilter, onlyBoss) => {
    const nums = [];
    for (const h of hots) {
      if (mapFilter && h.map !== mapFilter) continue;
      const m = String(h.lv || '').match(/\d+/g);
      if (m) for (const x of m) nums.push(Number(x));
    }
    if (!nums.length) return null;
    const mn = Math.min(...nums), mx = Math.max(...nums);
    return mn === mx ? `Lv.${mn}` : `Lv.${mn}–${mx}`;
  };
  const wildLv = hotLv(null, false) || lvRange(regs.filter((r) => r.type === 'wild'));
  const bossLv = lvRange(regs.filter((r) => r.type === 'field_boss' || r.type === 'dungeon_boss'));
  const combos = (S.game?.uniqueCombos || []).filter((c) => String(c.child || '').toLowerCase() === sid.toLowerCase());
  const workEntries = Object.entries(sp.workSuitability || {}).filter(([, lv]) => lv > 0);
  const workHtml = workEntries.map(([k, lv]) => {
    const m = WORK_META[k];
    return `<span class="work-chip">${m ? `<img src="${m.icon}" alt="">` : ''}${m?.zh || k} <b>Lv.${lv}</b></span>`;
  }).join('') || '<span class="dim" style="font-size:11.5px">无工作适应性</span>';
  const ds = (k, v) => `<span class="ds"><i>${esc(k)}</i><b>${esc(String(v ?? '—'))}</b></span>`;

  const lvLoc = {};
  for (const o of ownedPals) { const k = LOC_KIND[o.location?.kind] || '其他'; lvLoc[k] = (lvLoc[k] || 0) + 1; }
  // v2.20 库存只保留整体数量与帕鲁箱出现页码，不再列出具体帕鲁条目/格子
  const palboxPages = [...new Set(ownedPals
    .filter((o) => o.location?.kind === 'palbox' && o.location.boxPage != null)
    .map((o) => Number(o.location.boxPage)))].sort((a, b) => a - b);
  const ownedSec = n ? `
    <div class="detail-sec dex-own-sec">
      <h4>我的库存 <span class="own-total">共 ${n} 只</span></h4>
      <div class="own-summary">
        ${Object.entries(lvLoc).map(([k, v]) => `<span class="own-stat"><i>${esc(k)}</i><b>${v}</b></span>`).join('')}
        ${palboxPages.length
          ? `<span class="own-pages"><i>帕鲁箱页码</i><b>${palboxPages.map((pg) => `第 ${pg} 页`).join('、')}</b></span>`
          : '<span class="own-pages dim">帕鲁箱暂无记录</span>'}
      </div>
    </div>` : `
    <div class="detail-sec dex-own-sec">
      <h4>我的库存</h4>
      <div class="dex-not-owned">尚未拥有 <span class="dim">· 可点右上「🗺️ 查看活动位置（去抓）」查看热区，或去配种规划</span></div>
    </div>`;

  // 伙伴技能（更醒目）+ 星级成长（☆0–☆4 = Lv.1–Lv.5）
  const psName = sp.partnerSkillNameZh || '—';
  const psDesc = String(sp.partnerSkillDescZh || '').replace(/\s*科技\s*\d+\s*$/, '');
  const pg = sp.partnerGrowth;
  let growthHtml = '';
  const starWork = dexStarWorkGains(sp);
  const starWorkHtml = (i) => {
    const attrs = starWork[i] || [];
    if (!attrs.length) return '<div class="ps-work-chips"><span class="ps-wchip none">无</span></div>';
    return `<div class="ps-work-chips${attrs.length >= 5 ? ' cols3' : ''}">${attrs.map((a) => `<span class="ps-wchip${a.up ? ' up' : ''}">${esc(WORK_META[a.k]?.zh || a.k)} <b>${a.level}</b></span>`).join('')}</div>`;
  };
  if (pg?.kind === 'stars' && pg.cells?.length) {
    growthHtml = `<div class="ps-growth stars">${pg.cells.slice(0, 5).map((c, i) => `<div class="ps-star-cell"><span class="star">☆${i}</span><b>${esc(c)}</b>${starWorkHtml(i)}</div>`).join('')}</div>`;
  } else if (pg?.kind === 'items' && pg.cells?.length) {
    growthHtml = `<div class="ps-growth items cols">${pg.cells.slice(0, 5).map((c, i) => `<div class="ps-star-cell"><span class="star">☆${i}</span><b>${esc(c)}</b>${starWorkHtml(i)}</div>`).join('')}</div>`;
  } else {
    growthHtml = `<div class="dim ps-nogrow">暂无伙伴技能分级成长数据</div><div class="ps-growth stars">${[0, 1, 2, 3, 4].map((i) => `<div class="ps-star-cell"><span class="star">☆${i}</span><b>—</b>${starWorkHtml(i)}</div>`).join('')}</div>`;
  }
  const psSec = `
    <div class="detail-sec ps-sec dex-ps">
      <div class="ps-head"><h4>伙伴技能</h4><div class="ps-name-big">${esc(psName)}</div></div>
      ${psDesc ? `<div class="ps-desc">${esc(psDesc)}</div>` : ''}
      ${growthHtml}
      <div class="ps-src dim">☆0–☆4 对应伙伴技能 Lv.1–Lv.5 · 星级同步提升工作适应性（☆4 全项 +1） · 成长数据：PalDB 游戏数据</div>
    </div>`;

  // 掉落物品（普通掉落 + 头目额外掉落）
  const drops = S.drops?.[sid] || { normal: [], alphaExtra: [] };
  const dropTip = (d) => `${d.name} × ${d.qty || '1'}${d.prob ? ' · 概率 ' + d.prob : ''}${d.lv ? ' · Lv.' + d.lv : ''}`;
  const dropCode = (d) => {
    const byName = S.dbItemByName?.get(d.name);
    if (byName && S.dbItemByCode?.has(byName)) return byName;
    const iconKey = String(d.icon || '').split('/').pop().toLowerCase();
    const byIcon = iconKey ? S.dbItemByIcon?.get(iconKey) : '';
    return byIcon && S.dbItemByCode?.has(byIcon) ? byIcon : '';
  };
  const dropTipDb = (d) => `${dropTip(d)}${dropCode(d) ? ' · 点击查看数据库物品详情' : ''}`;
  const dropItem = (d, extra) => {
    const c = dropCode(d);
    return `<div class="drop-item ${extra ? 'alpha' : ''}${c ? ' jump' : ''}"${c ? ` data-db-open="${esc(c)}" role="button" tabindex="0"` : ''} title="${esc(dropTipDb(d))}">
    <img src="${d.icon || ''}" alt="" loading="lazy">
    <div class="drop-main"><b>${esc(d.name)}</b><span>${esc(d.qty || '1')}${d.prob ? ` · ${esc(d.prob)}` : ''}${d.lv ? ` · Lv.${esc(d.lv)}` : ''}</span></div>
  </div>`;
  };
  const normalDrops = drops.normal || [];
  const alphaExtra = drops.alphaExtra || [];
  const dropBody = normalDrops.length
    ? `<div class="drop-grid">${normalDrops.map((d) => dropItem(d, false)).join('')}</div>`
    : '<div class="dim" style="font-size:12px;padding:4px 0">暂无普通掉落数据</div>';
  const alphaHtml = alphaExtra.length ? `<div class="drop-alpha">
    <span class="drop-alpha-lab">⚔ 头目额外掉落</span>
    <div class="drop-alpha-list">${alphaExtra.map((d) => {
      const c = dropCode(d);
      return `<span class="drop-alpha-chip${c ? ' jump' : ''}"${c ? ` data-db-open="${esc(c)}" role="button" tabindex="0"` : ''} title="${esc(dropTipDb(d))}"><img src="${d.icon || ''}" alt="" loading="lazy"><b>${esc(d.name)}</b><i>${esc(d.qty || '1')}${d.prob ? ` · ${esc(d.prob)}` : ''}</i></span>`;
    }).join('')}</div>
  </div>` : '';
  const dropsSec = `
    <div class="detail-sec dex-drops-sec">
      <h4>掉落物品 <span class="dim">普通 ${normalDrops.length} 项${alphaExtra.length ? ` · 头目额外 ${alphaExtra.length} 项` : ''}</span></h4>
      ${dropBody}
      ${alphaHtml}
    </div>`;

  const comboHtml = combos.length
    ? `<div class="dex-combo-grid">${combos.slice(0, 6).map((c) => `<span class="combo-chip">🧬 ${esc(spName(c.parentA))} × ${esc(spName(c.parentB))}</span>`).join('')}${combos.length > 6 ? `<span class="dim" style="font-size:11px">等 ${combos.length} 条</span>` : ''}</div>`
    : '<div class="dim" style="font-size:11.5px">没有特殊固定配方；按常规配种公式（亲代配种值越接近子代越容易）遗传。</div>';

  const statRow = (label, val, cls) => `<div class="stat-row ${cls}">
    <span class="stat-lab">${label}</span>
    <div class="stat-bar"><i style="width:${Math.min(100, (val || 0) / 200 * 100)}%"></i></div>
    <b class="stat-val">${val ?? '-'}</b>
  </div>`;
  const speedTile = (label, val) => `<div class="speed-tile"><span>${label}</span><b>${val ?? '—'}</b></div>`;
  const waterMount = isWaterMount(sp);
  // v2.12 基础能力值均值：仅计生命+攻击+防御 3 项；近战攻击仍单独列出，但不参与均值
  const statNums = [Number(sp.baseHp) || 0, Number(sp.baseAttack) || 0, Number(sp.baseDefense) || 0];
  const statAvg = statNums.reduce((a, b) => a + b, 0) / statNums.length;
  const statAvgTxt = statAvg.toFixed(1);
  const statAvgTip = '生命+攻击+防御 ÷ 3（不含近战攻击）';
  // v2.12 帕鲁自带词条（获得后固定自带，如贝菈露洁的「魔女」）
  const innateIds = sp.innatePassiveIds || [];
  const innateHtml = innateIds.map((id) => {
    const p = passive(id);
    const tier = tierCls(p?.tier);
    const ic = p?.iconPath ? `<img src="${locIcon(p.iconPath)}" alt="">` : '';
    const tip = `${passiveName(id)}${p?.descZh ? `：${p.descZh}` : ''}`;
    return `<span class="innate-chip tier-${tier}" data-app-tip="${esc(tip)}">${ic}<span class="innate-name">${esc(passiveName(id))}</span></span>`;
  }).join('');
  // v2.14 专属技能（该帕鲁升级自动习得的专属主动技能）
  const uniqueSkills = (sp.learnset || []).filter((l) => skill(l.skillId)?.isUnique)
    .sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0));
  const uniqCard = (l) => {
    const sk = skill(l.skillId); if (!sk) return '';
    const el = actSkillEl(sk);
    const m = ELEMENT_META[el] || ELEMENT_META.Normal;
    const power = Number(sk.power) || 0;
    const cd = Number(sk.cooldown) || 0;
    const lv = Number(l.level) || 1;
    return `<div class="uniq-card" style="--ec:${m.color}">
      <div class="uniq-top">
        <span class="as-el uniq-el" style="--ec:${m.color}"><img src="${m.icon}" alt="${esc(m.zh)}"><em>${esc(m.zh)}</em></span>
        <div class="uniq-head">
          <div class="uniq-name-line"><b class="uniq-name">${esc(sk.nameZh || sk.id)}</b><span class="uniq-lv">${lv <= 1 ? '初始习得' : `Lv.${lv} 解锁`}</span></div>
          <div class="uniq-sub">${esc(sk.nameEn || '')} · 专属主动技能</div>
        </div>
        <div class="uniq-nums">
          <span class="as-num"><i>伤害</i><b>${power || '—'}</b></span>
          <span class="as-num cd"><i>冷却</i><b>${cd ? cd + 's' : '—'}</b></span>
        </div>
      </div>
      <div class="uniq-desc">${esc(cleanSkillDesc(sk.descZh) || '暂无技能描述')}</div>
    </div>`;
  };
  const uniqueSec = `
    <div class="detail-sec dex-unique-sec">
      <h4>专属技能 <span class="dim">${uniqueSkills.length ? `专属主动技能 ${uniqueSkills.length} 个 · 升级自动习得` : '该帕鲁无专属主动技能'}</span></h4>
      ${uniqueSkills.length
        ? `<div class="uniq-grid${uniqueSkills.length === 1 ? ' single' : ''}">${uniqueSkills.map(uniqCard).join('')}</div>`
        : '<div class="uniq-empty dim">这只帕鲁没有专属主动技能，可使用普通主动技能或技能果实。</div>'}
    </div>`;
  // v2.19 升级自动学习：完整 learnset 按等级从低到高排列（含专属技能，专属行加标签）
  const learnedSkills = (sp.learnset || []).slice()
    .filter((l) => skill(l.skillId))
    .sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0));
  const learnRow = (l) => {
    const sk = skill(l.skillId); if (!sk) return '';
    const el = actSkillEl(sk);
    const m = ELEMENT_META[el] || ELEMENT_META.Normal;
    const power = Number(sk.power) || 0;
    const cd = Number(sk.cooldown) || 0;
    const lv = Number(l.level) || 1;
    const tag = sk.isUnique ? '<span class="learn-uniq">专属</span>' : '';
    const tip = `${sk.nameZh || sk.id}${sk.isUnique ? '（专属主动技能）' : ''}：${cleanSkillDesc(sk.descZh) || '暂无技能描述'}`;
    return `<div class="learn-row" style="--ec:${m.color}" data-app-tip="${esc(tip)}">
      <span class="learn-lv">Lv.${lv}</span>
      <span class="learn-el" style="--ec:${m.color}"><img src="${m.icon}" alt="${esc(m.zh)}"></span>
      <span class="learn-nm"><span class="learn-nm-t">${esc(sk.nameZh || sk.id)}</span>${tag}</span>
      <span class="learn-nums"><span>伤害 <b>${power || '—'}</b></span><span class="cd">冷却 <b>${cd ? cd + 's' : '—'}</b></span></span>
    </div>`;
  };
  const learnSec = `
    <div class="detail-sec dex-learn-sec">
      <h4>升级自动学习 <span class="dim">${learnedSkills.length ? `随等级从低到高 · 共 ${learnedSkills.length} 个` : '该帕鲁无自动学习技能'}</span></h4>
      ${learnedSkills.length
        ? `<div class="learn-grid">${learnedSkills.map(learnRow).join('')}</div>`
        : '<div class="uniq-empty dim">这只帕鲁没有随等级自动学习的主动技能。</div>'}
    </div>`;

  box.innerHTML = `<div class="detail dex-detail-card dex-compact">
    <div class="detail-head dex-head">
      <img class="big-pic" src="${locIcon(sp.iconPath)}" alt="">
      <div class="dex-head-main">
        <div class="dex-title-row">
          <div class="nm"><span class="nm-zh">${esc(sp.nameZh)}</span> <span class="dex-no-big">No.${esc(sp.zukanIndex || '')}</span> <span class="en-inline">${esc(sp.nameEn || '')}</span></div>
          <div class="dex-head-actions">
            <button class="btn primary dex-act dex-act-main" data-map-jump="${esc(sid)}" title="跳转到地图并定位该帕鲁的白天/夜晚活动热区">🗺️ 查看活动位置（去抓）</button>
            <button class="btn dex-act" data-set-breed="${esc(sid)}">🧬 去配种规划</button>
            <button class="btn dex-act dex-fav-detail ${isFav ? 'on' : ''}" data-dex-fav-btn="${esc(sid)}" title="${isFav ? '取消收藏该帕鲁' : '收藏该帕鲁'}">${isFav ? '★ 已收藏' : '☆ 收藏'}</button>
          </div>
        </div>
        <div class="dex-tagline">
          <span class="el-inline">${elIcons(sp.elements, true)}</span>
          ${n ? `<span class="pill green">已拥有 ×${n}</span>` : '<span class="pill gray">未拥有</span>'}
          ${rec ? '<span class="pill cyan">有野外分布</span>' : '<span class="pill gray">无野外分布</span>'}
          ${sp.size ? `<span class="pill gray dex-size-pill">体型 ${esc(sp.size)}</span>` : ''}
        </div>
        <div class="dex-stat-strip">
          ${ds('稀有度', sp.rarity)}
          ${ds('配种值', sp.combiRank)}
          ${ds('食物量', sp.foodAmount)}
          ${ds('夜间活动', sp.isNocturnal ? '是' : '否')}
          ${ds('科技解锁等级', sp.unlockTechLevel != null ? `Lv.${sp.unlockTechLevel}` : '—')}
          ${ds('可觉醒', sp.canAwaken ? '是' : '否')}
          ${ds('常规配种', sp.allowRegularBreeding === false ? '否' : '可')}
          ${ds('野外等级', wildLv)}
          ${ds('头目等级', bossLv)}
        </div>
        <div class="dex-work-row"><span class="mini-label">工作适应性</span>${workHtml}${sp.maleProbability != null ? `<span class="dex-sex-note">性别比例 <b>♂ ${sp.maleProbability}% / ♀ ${100 - sp.maleProbability}%</b></span>` : ''}</div>
      </div>
    </div>
    ${psSec}
    <div class="dex-mid-grid">
      <div class="detail-sec dex-stat-sec">
        <h4>基础能力值 <span class="dim">种族值 0–200</span><span class="dex-avg" title="${statAvgTip}">均值 <b>${statAvgTxt}</b></span></h4>
        <div class="stat-rows">
          ${statRow('生命', sp.baseHp, 'hp')}
          ${statRow('攻击', sp.baseAttack, 'atk')}
          ${statRow('防御', sp.baseDefense, 'def')}
          ${statRow('近战攻击', sp.baseMelee ?? 0, 'melee')}
        </div>
      </div>
      <div class="detail-sec dex-speed-sec${waterMount ? ' has-water' : ''}">
        <h4>移动速度 <span class="dim">越大越快</span></h4>
        <div class="speed-tiles">
          ${speedTile('耐力', sp.baseStamina)}
          ${speedTile('步行', sp.speedWalk)}
          ${speedTile('奔跑', sp.speedRun)}
          ${speedTile('冲刺', sp.speedSprint)}
        </div>
        ${waterMount ? `<div class="speed-water-row">
          <span class="speed-water-lab">🌊 水上</span>
          ${speedTile('泳速', sp.swimSpeed ?? '—')}
          ${speedTile('泳冲', sp.swimDashSpeed ?? '—')}
        </div>` : ''}
      </div>
      <div class="detail-sec dex-combo-sec">
        <h4>配种信息</h4>
        ${comboHtml}
      </div>
      <div class="detail-sec dex-innate-sec">
        <h4>自带词条 <span class="dim">获得即固定</span></h4>
        <div class="innate-list">${innateHtml || '<span class="dim dex-innate-none">无固定自带词条</span>'}</div>
      </div>
    </div>
    ${uniqueSec}
    ${learnSec}
    ${dropsSec}
    ${ownedSec}
  </div>`;
  convertAppTitles(box);
}

/* ============================================================
 * 数据库视图（全物品 + 图纸品质聚合）
 * ============================================================ */
function dbRarityOfInt(n) {
  return DB_RARITY.find((r) => RARITY_META[r.key]?.int === n) || DB_RARITY[4];
}
function dbRarityMetaByKey(key) {
  return RARITY_META[key] || RARITY_META.common;
}
function dbNormBase(code) {
  return String(code || '').replace(/_Default\d+$/i, '').replace(/_\d+$/i, '');
}
function dbQualityOwned(id) {
  return S.invTotals?.get(id) || 0;
}
function chanceClass(c) {
  if (c == null) return 'clow';
  if (c >= 100) return 'c100';
  if (c >= 5) return 'chigh';
  if (c >= 0.5) return 'cmid';
  return 'clow';
}

function initDbEntries() {
  const db = S.itemsDb;
  const D = S.db;
  D.entries = []; D.byId = new Map(); D.filtered = []; D.renderLimit = 100;
  S.dbAllQualities = [];
  S.dbItemExact = new Map(); S.dbItemBase = new Map(); S.dbItemCodes = [];
  S.dbItemByCode = new Map(); S.dbItemByName = new Map(); S.dbItemByIcon = new Map(); S.dbUsedIn = new Map();
  if (!db) return;
  const seenFam = new Set();
  for (const f of db.bpFamilies || []) {
    if (!f || !f.id || seenFam.has(f.id)) continue;
    seenFam.add(f.id);
    f._kind = 'blueprint';
    f._maxRarity = f.maxRarity ?? Math.max(...(f.qualities || []).map((q) => q.rarity || 0), 0);
    f.iconPath = f.iconPath || FALLBACK_ICON;
    D.entries.push(f); D.byId.set(f.id, f);
    for (const q of f.qualities || []) S.dbAllQualities.push(q);
  }
  for (const it of db.items || []) {
    if (!it || !it.id) continue;
    it._kind = 'item';
    it.rarityKey = it.rarityKey || dbRarityOfInt(it.rarity || 0).key;
    D.entries.push(it); D.byId.set(it.id, it);
    if (it.code) {
      S.dbItemExact.set(it.code, it.code);
      if (!S.dbItemByCode.has(it.code)) S.dbItemByCode.set(it.code, it);
      if (it.nameZh && !S.dbItemByName.has(it.nameZh)) S.dbItemByName.set(it.nameZh, it.code);
      const iconKey = String(it.iconPath || '').split('/').pop().toLowerCase();
      if (iconKey && !S.dbItemByIcon.has(iconKey)) S.dbItemByIcon.set(iconKey, it.code);
      const base = dbNormBase(it.code);
      if (base && !S.dbItemBase.has(base)) S.dbItemBase.set(base, it.code);
    }
  }
  S.dbItemCodes = Array.from(new Set((db.items || []).map((i) => i.code).filter(Boolean))).sort((a, b) => b.length - a.length);
  // v2.7 反向配方索引：材料 code -> 需要它的成品物品列表
  for (const it of db.items || []) {
    for (const r of (it.recipes || [])) {
      for (const m of (r.materials || [])) {
        const mc = m?.code; if (!mc) continue;
        let arr = S.dbUsedIn.get(mc);
        if (!arr) { arr = []; S.dbUsedIn.set(mc, arr); }
        const cnt = Number(m.count) || 1;
        if (!arr.some((x) => x.code === it.code && x.count === cnt)) arr.push({ code: it.code, count: cnt });
      }
    }
  }
  if (S.save) computeInventory();
}

function computeInventory() {
  const byCode = new Map();
  const add = (id, where, count = 1) => {
    id = String(id || '').trim();
    if (!id || !(count > 0)) return;
    let arr = byCode.get(id);
    if (!arr) { arr = []; byCode.set(id, arr); }
    const ex = arr.find((x) => x.where === where);
    if (ex) ex.count += count; else arr.push({ where, count });
  };
  if (S.save) {
    for (const pl of S.save.players || []) {
      for (const id of pl.ownedSchematicItemIds || []) add(id, '背包', 1);
      for (const [k, v] of Object.entries(pl.inventoryItemCounts || {})) if (v > 0) add(k, '背包', v);
    }
    (S.save.baseCamps || []).forEach((bc, i) => {
      for (const id of bc.storedSchematicItemIds || []) add(id, `据点 ${i + 1} 箱子`, 1);
      for (const [k, v] of Object.entries(bc.storedItemCounts || {})) if (v > 0) add(k, `据点 ${i + 1} 箱子`, v);
    });
  }
  S.invByCode = byCode;
  const totals = new Map();
  for (const [k, arr] of byCode) totals.set(k, arr.reduce((a, b) => a + b.count, 0));
  S.invTotals = totals;
  // 旧版图纸目录兼容（图纸按 code 精确聚合）
  const catIds = new Set((S.dbAllQualities || []).map((q) => q.id));
  const bpMap = new Map();
  let other = 0;
  for (const [k, arr] of byCode) {
    if (!k.startsWith('Blueprint_')) continue;
    bpMap.set(k, arr);
    if (!catIds.has(k)) other += 1;
  }
  S.ownedBp = bpMap; S.ownedBpOther = other;
  // 成品物品库存（含品质后缀变体，如 AssaultRifle_Default2 / LaserRifle_3）
  const counts = new Map(); const locs = new Map();
  const addItem = (code, where, count) => {
    counts.set(code, (counts.get(code) || 0) + count);
    let m = locs.get(code);
    if (!m) { m = new Map(); locs.set(code, m); }
    m.set(where, (m.get(where) || 0) + count);
  };
  for (const [k, arr] of byCode) {
    if (k.startsWith('Blueprint_')) continue;
    let matched = S.dbItemExact?.get(k) || S.dbItemBase?.get(dbNormBase(k));
    if (!matched && S.dbItemCodes) {
      for (const c of S.dbItemCodes) {
        if (c.length < 3) continue;
        if (k === c || k.startsWith(c + '_') || (k.startsWith(c) && /^[\d_]/.test(k.slice(c.length)))) { matched = c; break; }
      }
    }
    if (!matched) continue;
    for (const loc of arr) addItem(matched, loc.where, loc.count);
  }
  S.dbItemCounts = counts;
  S.dbItemLocs = locs;
}

function initBlueprintView() {
  const root = $('#view-blueprint');
  root.innerHTML = `
    <div class="db-stats" id="dbStats"></div>
    <div class="db-cats"><div class="db-seg" id="dbCats">${DB_CATS.map((c, i) => `<button data-cat="${esc(c)}" class="${i === 0 ? 'on' : ''}">${esc(c)}</button>`).join('')}</div></div>
    <div class="db-toolbar">
      <div class="db-search"><span class="ic">⌕</span><input type="search" id="dbSearch" placeholder="搜索物品名 / 拼音 / ID…" autocomplete="off"><button class="clr" id="dbSearchClr" title="清空">×</button></div>
      <select id="dbRarity" class="db-sel"><option value="">全部品质</option>${DB_RARITY.map((r) => `<option value="${r.key}">${r.zh}</option>`).join('')}</select>
      <select id="dbOwned" class="db-sel"><option value="all">全部库存状态</option><option value="owned">已拥有</option><option value="missing">未拥有</option></select>
      <select id="dbSort" class="db-sel"><option value="default">默认排序（图纸优先）</option><option value="rarity">按稀有度从高到低</option><option value="name">按名称</option><option value="category">按分类</option></select>
      <span style="margin-left:auto;font-size:11.5px;color:var(--muted)" id="dbCount"></span>
    </div>
    <div class="db-layout">
      <div class="db-left">
        <div class="db-cols"><span>名称 / 类型 / 品质拥有情况</span><span>库存</span></div>
        <div class="db-list" id="dbList"></div>
      </div>
      <div class="card db-right" id="dbDetail"></div>
    </div>`;

  $('#dbCats').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    S.db.cat = b.dataset.cat;
    $$('#dbCats button', root).forEach((x) => x.classList.toggle('on', x === b));
    refreshDbList(true);
  });
  let timer = null;
  const onSearch = () => { clearTimeout(timer); timer = setTimeout(() => { S.db.search = $('#dbSearch').value.trim(); refreshDbList(true); }, 110); };
  $('#dbSearch').addEventListener('input', onSearch);
  $('#dbSearchClr').addEventListener('click', () => { $('#dbSearch').value = ''; S.db.search = ''; clearTimeout(timer); refreshDbList(true); $('#dbSearch').focus(); });
  $('#dbRarity').addEventListener('change', (e) => { S.db.rarity = e.target.value; refreshDbList(true); });
  $('#dbOwned').addEventListener('change', (e) => { S.db.owned = e.target.value; refreshDbList(true); });
  $('#dbSort').addEventListener('change', (e) => { S.db.sort = e.target.value; refreshDbList(true); });
  $('#dbList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-db-id]');
    if (!row) return;
    const id = row.dataset.dbId;
    if (S.db.selectedId !== id) {
      S.db.selectedId = id; S.db.quality = '';
      $$('#dbList .db-row.sel').forEach((x) => x.classList.remove('sel'));
      row.classList.add('sel');
      renderDbDetail();
    }
  });
  $('#dbList').addEventListener('scroll', () => {
    const el = $('#dbList');
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120 && S.db.renderLimit < S.db.filtered.length) {
      const start = S.db.renderLimit;
      S.db.renderLimit = Math.min(S.db.renderLimit + 120, S.db.filtered.length);
      el.insertAdjacentHTML('beforeend', S.db.filtered.slice(start, S.db.renderLimit).map(dbRowHtml).join(''));
    }
  });
  $('#dbDetail').addEventListener('click', (e) => {
    const qrow = e.target.closest('[data-db-q]');
    if (qrow) {
      S.db.quality = qrow.dataset.dbQ;
      renderDbDetail();
    }
  });
}

function dbEntriesForFilter() {
  const f = S.db;
  const q = (f.search || '').toLowerCase();
  let list = S.db.entries.filter((e) => {
    if (f.cat === '图纸') { if (e.kind !== 'blueprint') return false; }
    else if (f.cat !== '全部') { if (e.kind !== 'item' || e.category !== f.cat) return false; }
    if (f.rarity) {
      if (e.kind === 'blueprint') { if (!(e.qualities || []).some((x) => x.rarityKey === f.rarity)) return false; }
      else if (e.rarityKey !== f.rarity) return false;
    }
    if (f.owned === 'owned') {
      if (e.kind === 'blueprint') { if (!(e.qualities || []).some((x) => dbQualityOwned(x.id) > 0)) return false; }
      else if (!(S.dbItemCounts?.get(e.code) > 0)) return false;
    } else if (f.owned === 'missing') {
      if (e.kind === 'blueprint') { if ((e.qualities || []).some((x) => dbQualityOwned(x.id) > 0)) return false; }
      else if (S.dbItemCounts?.get(e.code) > 0) return false;
    }
    if (q && !(e.searchText || '').includes(q)) return false;
    return true;
  });
  const catOrd = { '图纸': 0, '武器': 1, '防具': 2, '饰品': 3, '帕鲁素材': 4, '材料': 5, '食物': 6, '消耗品': 7, '弹药': 8, '帕鲁球': 9, '关键物品': 10, '其他': 11 };
  const nameCmp = (a, b) => a.nameZh.localeCompare(b.nameZh, 'zh-Hans-CN');
  if (q) {
    const sc = (e) => {
      const nm = (e.nameZh || '').toLowerCase();
      if (nm === q) return 0;
      if (nm.startsWith(q)) return 1;
      if (nm.includes(q)) return 2;
      return 3;
    };
    list.sort((a, b) => sc(a) - sc(b));
    return list;
  }
  if (f.sort === 'rarity') list.sort((a, b) => (b.kind === 'blueprint' ? b._maxRarity : b.rarity) - (a.kind === 'blueprint' ? a._maxRarity : a.rarity) || nameCmp(a, b));
  else if (f.sort === 'name') list.sort(nameCmp);
  else if (f.sort === 'category') list.sort((a, b) => (catOrd[a.category] ?? 99) - (catOrd[b.category] ?? 99) || b.rarity - a.rarity || nameCmp(a, b));
  else list.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'blueprint' ? -1 : 1;
    if (a.kind === 'blueprint') return b._maxRarity - a._maxRarity || nameCmp(a, b);
    return (catOrd[a.category] ?? 99) - (catOrd[b.category] ?? 99) || b.rarity - a.rarity || nameCmp(a, b);
  });
  return list;
}

function dbRowHtml(e) {
  const sel = e.id === S.db.selectedId ? ' sel' : '';
  if (e.kind === 'blueprint') {
    const qn = (e.qualities || []).length;
    const own = (e.qualities || []).filter((q) => dbQualityOwned(q.id) > 0).length;
    const dots = DB_RARITY.map((r) => {
      const q = (e.qualities || []).find((x) => x.rarityKey === r.key);
      if (!q) return '';
      return `<i class="qdot q-${r.key} ${dbQualityOwned(q.id) > 0 ? 'on' : ''}">${r.short}</i>`;
    }).join('');
    const pill = own === 0 ? '<span class="own-pill no">未拥有</span>' : `<span class="own-pill ${own >= qn ? 'yes' : 'part'}">已拥有 ${own}/${qn}</span>`;
    return `<div class="db-row${sel}" data-db-id="${esc(e.id)}">
      <img src="${esc(locIcon(e.iconPath))}" alt="" loading="lazy">
      <div class="main"><div class="nm">${esc(e.nameZh)} <span class="db-type bp">图纸·${esc(e.slotZh || '其他')}</span></div>
      <div class="sub"><span class="qdots">${dots}</span><span>${qn} 个品质独立判定</span></div></div>${pill}</div>`;
  }
  const cnt = S.dbItemCounts?.get(e.code) || 0;
  const rm = dbRarityMetaByKey(e.rarityKey);
  const pill = cnt > 0 ? `<span class="own-pill num">库存 ×${cnt}</span>` : '<span class="own-pill no">未拥有</span>';
  const sub = e.category === '帕鲁素材' && (e.palDrops || []).length ? '帕鲁素材 · 帕鲁掉落' : `${rm.zh} · ${e.category}`;
  return `<div class="db-row${sel}" data-db-id="${esc(e.id)}">
    <img src="${esc(locIcon(e.iconPath))}" alt="" loading="lazy">
    <div class="main"><div class="nm">${esc(e.nameZh)} <span class="db-type item">${esc(e.category)}</span></div>
    <div class="sub"><span>${esc(sub)}</span></div></div>${pill}</div>`;
}

function renderDbStats() {
  const itemsN = (S.itemsDb?.items || []).length;
  const famN = (S.itemsDb?.bpFamilies || []).length;
  const qTotal = S.dbAllQualities?.length || 0;
  const ownedQ = (S.dbAllQualities || []).filter((q) => dbQualityOwned(q.id) > 0).length;
  const box = $('#dbStats');
  if (!box) return;
  box.innerHTML = `
    <div class="stat"><span class="k">物品数据库</span><span class="v">${(itemsN + famN).toLocaleString()}<small>件物品</small></span></div>
    <div class="stat"><span class="k">图纸家族（品质已合并）</span><span class="v">${famN}<small>组</small></span></div>
    <div class="stat"><span class="k">图纸已拥有（按品质独立判定）</span><span class="v" style="color:var(--green)">${ownedQ}<small>/ ${qTotal} 张</small></span></div>
    <div class="stat"><span class="k">尚未拥有图纸</span><span class="v" style="color:var(--gold)">${Math.max(0, qTotal - ownedQ)}<small>张</small></span></div>`;
}

function refreshDbList(reset) {
  if (!S.itemsDb) return;
  S.db.filtered = dbEntriesForFilter();
  const list = S.db.filtered;
  $('#dbCount').textContent = `匹配 ${list.length.toLocaleString()} 项`;
  if (!list.some((e) => e.id === S.db.selectedId)) {
    S.db.selectedId = list[0]?.id || '';
    S.db.quality = '';
  }
  const el = $('#dbList');
  if (reset) {
    S.db.renderLimit = 100;
    el.scrollTop = 0;
    el.innerHTML = list.slice(0, S.db.renderLimit).map(dbRowHtml).join('') || '<div class="card empty-hint">没有符合条件的物品</div>';
    renderDbDetail();
  } else {
    el.insertAdjacentHTML('beforeend', list.slice(S.db.renderLimit).map(dbRowHtml).join(''));
  }
}

function updateDbView() {
  if (!S.itemsDb) return;
  renderDbStats();
  const search = $('#dbSearch');
  if (search && search.value.trim() !== (S.db.search || '')) search.value = S.db.search || '';
  $$('#dbCats button').forEach((b) => b.classList.toggle('on', b.dataset.cat === S.db.cat));
  const setSel = (id, v) => { const el = $(id); if (el && el.value !== v) el.value = v; };
  setSel('#dbRarity', S.db.rarity); setSel('#dbOwned', S.db.owned); setSel('#dbSort', S.db.sort);
  refreshDbList(true);
}

function dbSourceSummary(q) {
  const parts = [];
  for (const g of q.sources || []) {
    const n = (g.items || []).length;
    const zh = KIND_META[g.kind]?.zh || g.label;
    if (n > 0) parts.push(`${zh} ${n} 处`);
    else if (g.kind === 'merge' || g.kind === 'builtin') parts.push(zh);
  }
  return parts.slice(0, 3).join(' · ');
}

function dbSourcesCards(sources) {
  if (!sources || !sources.length) return '<div class="db-empty">暂无出处数据</div>';
  return `<div class="db-src-grid">${sources.map((g) => {
    const km = KIND_META[g.kind] || KIND_META.other;
    const items = (g.items || []).map((it) => {
      const ch = it.chance != null ? `<span class="ch ${chanceClass(it.chance)}">${it.chance >= 100 ? '必出 100%' : it.chance + '%'}</span>` : '';
      const coords = it.coords ? `<span class="pill cyan">(${it.coords[0]}, ${it.coords[1]})</span>` : '';
      const note = it.note ? `<span class="pill gray">${esc(it.note)}</span>` : '';
      return `<div class="db-src-line"><span class="dot"></span><span class="nm">${esc(it.name)}</span>${note}${coords}${ch}</div>`;
    }).join('');
    const noteLine = g.note && !(g.items || []).length ? `<div class="db-src-note">${esc(g.note)}</div>` : '';
    const moreLine = g.more ? `<div class="db-src-note">… 同渠道另有 ${g.more} 处来源未逐条列出</div>` : '';
    const lab = g.label && g.label !== km.zh ? `<span>${esc(g.label)}</span>` : '';
    return `<div class="db-src-card"><div class="st"><span class="pill ${km.cls}">${km.zh}</span>${lab}${g.note && (g.items || []).length ? `<span class="sg-note">${esc(g.note)}</span>` : ''}</div>${items}${noteLine}${moreLine}</div>`;
  }).join('')}</div>`;
}

function renderDbDetail() {
  const box = $('#dbDetail');
  if (!box) return;
  const e = S.db.byId.get(S.db.selectedId);
  if (!e) { box.innerHTML = '<div class="db-empty">在左侧选择一个物品查看详情</div>'; return; }
  if (e.kind === 'blueprint') renderDbFamilyDetail(box, e);
  else renderDbItemDetail(box, e);
}

function dbQualityMeta(q, fam) {
  const bits = [];
  const st = q.stats || {};
  if (st.physicalAtk) bits.push(`攻击 ${st.physicalAtk}`);
  if (st.physicalDef) bits.push(`防御 ${st.physicalDef}`);
  if (st.hpValue) bits.push(`生命 ${st.hpValue}`);
  if (st.durability) bits.push(`耐久 ${st.durability}`);
  if (q.tech) bits.push(`科技 Lv.${q.tech}`);
  const ss = dbSourceSummary(q);
  if (ss) bits.push(ss);
  return bits.join(' · ');
}

function renderDbFamilyDetail(box, e) {
  const qs = e.qualities || [];
  let sel = qs.find((q) => q.id === S.db.quality) || qs[0];
  if (!sel) { box.innerHTML = '<div class="db-empty">该图纸没有品质数据</div>'; return; }
  S.db.quality = sel.id;
  const ownN = qs.filter((q) => dbQualityOwned(q.id) > 0).length;
  const rm = dbRarityMetaByKey(sel.rarityKey);
  const qRows = qs.map((q) => {
    const rmeta = dbRarityMetaByKey(q.rarityKey);
    const owned = dbQualityOwned(q.id);
    const locs = S.invByCode?.get(q.id) || [];
    const locText = owned && locs.length ? locs.map((x) => `${x.where} ×${x.count}`).join(' · ') : '';
    const meta = dbQualityMeta(q, e) || '暂无属性 / 出处数据';
    const right = owned
      ? `<span class="own-pill yes">已拥有${locText ? ` · ${esc(locText)}` : ''}</span><span class="qsrc">独立判定 ✓</span>`
      : '<span class="own-pill no">未拥有</span><span class="qsrc">独立判定 —</span>';
    return `<div class="qrow ${q.rarityKey} ${q.id === sel.id ? 'on' : ''}" data-db-q="${esc(q.id)}">
      <span class="bar"></span><span class="qpill ${q.rarityKey}">${rmeta.zh}</span>
      <img class="qi" src="${esc(locIcon(e.iconPath || q.iconPath))}" alt="" loading="lazy">
      <div class="qmain"><div class="qt">${rmeta.zh} ${esc(e.nameZh)}</div><div class="qmeta">${esc(meta)}</div></div>
      <div class="qright">${right}</div></div>`;
  }).join('');
  const qNames = qs.map((q) => dbRarityMetaByKey(q.rarityKey).zh).join(' / ');
  const raw = sel.rawSource ? `<div class="db-merge-note">原始出处文本：${esc(sel.rawSource)}</div>` : '';
  box.innerHTML = `
    <div class="db-detail-head">
      <img class="pic" src="${esc(locIcon(e.iconPath))}" alt="">
      <div style="min-width:0;flex:1">
        <div class="nm">${esc(e.nameZh)}</div>
        <div class="en">${esc(e.nameEn || e.id)}</div>
        <div class="tags">
          <span class="pill cyan">图纸</span><span class="pill gray">${esc(e.slotZh || '其他')}</span>
          <span class="pill gray">共 ${qs.length} 个品质</span>
          <span class="pill ${ownN ? 'gold' : 'gray'}" style="${ownN ? 'color:#ffd86b;background:rgba(245,185,66,.12);border:1px solid rgba(245,185,66,.35)' : ''}">已拥有 ${ownN} / ${qs.length}</span>
        </div>
      </div>
      <div class="stock-hint">库存范围<br>玩家背包 + 据点箱子</div>
    </div>
    <div class="db-sec-h"><h4>品质与独立拥有</h4><span class="hint">同一图纸只列一行；各品质单独判定是否拥有</span><span class="right">点击品质查看出处</span></div>
    <div class="qlist">${qRows}</div>
    <div class="db-sec-h"><h4>获取途径 · ${rm.zh}品质</h4><span class="hint">不同品质的出处分别在各自品质下查看</span></div>
    ${dbSourcesCards(sel.sources)}
    ${raw}
    <div class="db-merge-note">合成台：5 张同品质图纸可合成 1 张更高品质图纸；更高品质不会反向计为已拥有。</div>
    <div class="db-info-bar"><span style="color:#9df0e7">ℹ</span><span>图纸按「家族」合并；${esc(qNames)}品质均独立判定库存。点击左侧不同图纸可切换。</span></div>
    <div class="db-iteminfo">
      <div class="mini"><s>当前品质编号</s><b>${esc(sel.id)}</b></div>
      <div class="mini"><s>类别</s><b>图纸 · ${esc(e.slotZh || '其他')}</b></div>
      <div class="mini"><s>品质数量</s><b>${qs.length}（${esc(qNames)}）</b></div>
      <div class="mini"><s>库存检查</s><b>各品质独立判定</b></div>
    </div>`;
}

function dbRecipesHtml(it) {
  const recs = it.recipes || [];
  if (!recs.length) return '';
  const multi = recs.length > 1;
  const cards = recs.map((r, ri) => {
    const mats = (r.materials || []).map((m) => {
      const hit = S.dbItemByCode?.get(m.code);
      const ico = m.iconPath || hit?.iconPath || '';
      const cnt = S.dbItemCounts?.get(m.code) || 0;
      const img = ico ? `<img src="${esc(locIcon(ico))}" alt="" loading="lazy" onerror="this.style.display='none'">` : '';
      const inner = `${img}<span class="mn">${esc(m.nameZh || m.code)}</span><span class="mc">×${m.count}</span>${cnt > 0 ? '<span class="mown">已有</span>' : ''}`;
      if (!hit) return `<span class="db-mat off" title="数据库中暂无该材料条目">${inner}</span>`;
      return `<button class="db-mat" data-db-open="${esc(hit.code)}" title="查看材料：${esc(m.nameZh || m.code)}">${inner}</button>`;
    }).join('');
    return `<div class="db-recipe">
      <div class="rh">${multi ? `<span class="rtag">配方 ${ri + 1}</span>` : ''}<span class="rc">产出 ×${r.count || 1}</span></div>
      <div class="rmats">${mats}</div>
    </div>`;
  }).join('');
  return `<div class="db-sec-h"><h4>制作材料</h4><span class="hint">${multi ? '该物品有多个制作配方；' : ''}点击材料可跳转到对应物品详情</span><span class="right">${multi ? `共 ${recs.length} 个配方` : '可制作'}</span></div>
    <div class="db-recipes${multi ? ' multi' : ''}">${cards}</div>`;
}

function openDbItemByCode(code) {
  const it = S.dbItemByCode?.get(code);
  if (!it) { if (typeof showToast === 'function') showToast('未找到对应物品：' + code); return; }
  S.db.cat = '全部'; S.db.rarity = ''; S.db.owned = 'all'; S.db.sort = 'default'; S.db.search = '';
  S.db.selectedId = it.id; S.db.quality = '';
  switchTab('blueprint');
  updateDbView();
  const row = Array.from(document.querySelectorAll('#dbList .db-row[data-db-id]')).find((x) => x.dataset.dbId === it.id);
  if (row) row.scrollIntoView({ block: 'center' });
}

function dbUsedInHtml(it) {
  const uses = S.dbUsedIn?.get(it.code) || [];
  if (!uses.length) return '';
  const cards = uses.map((u) => {
    const tgt = S.dbItemByCode?.get(u.code);
    if (!tgt) return '';
    const rm = dbRarityMetaByKey(tgt.rarityKey);
    const ico = tgt.iconPath || FALLBACK_ICON;
    return `<button type="button" class="db-used-item" data-db-open="${esc(tgt.code)}" title="查看：${esc(tgt.nameZh)}">
      <img src="${esc(locIcon(ico))}" alt="" loading="lazy" onerror="this.style.display='none'">
      <div class="db-used-main"><b>${esc(tgt.nameZh)}</b><span>${esc(tgt.category || '物品')} · ${rm.zh}品质</span></div>
      <span class="db-used-need">×${esc(String(u.count))}</span>
      <span class="db-used-go">↗</span>
    </button>`;
  }).join('');
  if (!cards) return '';
  return `<div class="db-sec-h"><h4>可用于制作</h4><span class="hint">以下物品的配方需要「${esc(it.nameZh)}」，点击跳转对应物品详情</span><span class="right">共 ${uses.length} 项</span></div>
    <div class="db-used-grid">${cards}</div>`;
}

function renderDbItemDetail(box, it) {
  const rm = dbRarityMetaByKey(it.rarityKey);
  const owned = S.dbItemCounts?.get(it.code) || 0;
  const locMap = S.dbItemLocs?.get(it.code);
  const locs = locMap ? Array.from(locMap.entries()).map(([w, c]) => `<span class="loc">${esc(w)} ×${c}</span>`).join('') : '';
  const desc = it.desc ? `<div class="db-desc">${esc(it.desc).replace(/\n/g, '<br>')}</div>` : '';
  const stock = owned > 0
    ? `<div class="db-stock-box"><div><div class="lbl">当前库存</div><div class="big">×${owned}</div></div><div class="locs">${locs}</div></div>`
    : `<div class="db-stock-box no"><div class="big no">存档中尚未拥有该物品（统计范围：玩家背包 + 各据点储物箱）</div></div>`;
  let palHtml = '';
  if ((it.palDrops || []).length) {
    palHtml = `<div class="db-sec-h"><h4>帕鲁掉落</h4><span class="hint">点击帕鲁头像跳转到图鉴对应帕鲁</span><span class="right">共 ${it.palDrops.length} 只</span></div>
      <div class="db-pal-drops">${it.palDrops.map((p) => {
        const sp = S.speciesById?.get(p.palId);
        const no = sp?.zukanIndex != null ? `#${String(sp.zukanIndex).padStart(3, '0')}` : '';
        const icon = p.iconPath || sp?.iconPath || FALLBACK_ICON;
        return `<div class="pal-drop" data-open-dex="${esc(p.palId)}" title="点击跳转到图鉴 · ${esc(p.name)}">
          <img class="avatar" src="${esc(locIcon(icon))}" alt="" loading="lazy">
          <div class="pinfo"><div class="pname">${esc(p.name)} <span>${no}</span></div>
          <div class="pmeta">数量 ${esc(p.qty || '?')} · 概率 <b>${esc(p.prob || '?')}</b>${p.alpha ? ' · 头目' : ''}</div></div>
          <span class="go">图鉴 ↗</span></div>`;
      }).join('')}</div>`;
  }
  const rmPillClass = rm.cls === 'gray' ? 'gray' : rm.cls;
  box.innerHTML = `
    <div class="db-detail-head">
      <img class="pic" src="${esc(locIcon(it.iconPath))}" alt="">
      <div style="min-width:0;flex:1">
        <div class="nm">${esc(it.nameZh)}</div>
        <div class="en">${esc(it.nameEn || it.slug || it.code || '')}</div>
        <div class="tags">
          <span class="pill cyan">${esc(it.category)}</span>
          <span class="pill ${rmPillClass}">${rm.zh}品质</span>
          ${it.typeZh && it.typeZh !== it.category && it.category !== '帕鲁素材' ? `<span class="pill gray">${esc(it.typeZh)}</span>` : ''}
          ${owned > 0 ? '<span class="pill green">已拥有</span>' : '<span class="pill gray">未拥有</span>'}
        </div>
      </div>
      <div class="stock-hint">库存范围<br>玩家背包 + 据点箱子</div>
    </div>
    ${desc}
    ${stock}
    ${palHtml}
    ${dbRecipesHtml(it)}
    ${dbUsedInHtml(it)}
    <div class="db-sec-h"><h4>获取途径</h4><span class="hint">${(it.palDrops || []).length ? '帕鲁掉落 / 制作 / 地下城 / 宝箱等' : '制作 / 地下城 / 商店 / 宝箱等'}</span></div>
    ${dbSourcesCards(it.sources)}
    <div class="db-iteminfo">
      <div class="mini"><s>物品编号</s><b>${esc(it.code)}</b></div>
      <div class="mini"><s>类别</s><b>${esc(it.category)}</b></div>
      <div class="mini"><s>品质</s><b>${rm.zh}</b></div>
      <div class="mini"><s>堆叠上限 / 售价</s><b>${it.maxStack || '—'} / ${it.sell ? it.sell + ' 金币' : '—'}</b></div>
    </div>`;
}

function updateBlueprintView() {
  updateDbView();
}

/* ============================================================
 * 启动 & 存档加载
 * ============================================================ */

/* ============================================================
 * 启动
 * ============================================================ */
/* ============================================================
 * v2.26 检查版本更新 & 程序内更新
 * ============================================================ */
const UPDATE_MANUAL_URL = 'https://github.com/randomlzj/pal-helper/releases';

function updateBytesText(n) {
  const v = Number(n) || 0;
  if (v >= 1048576) return (v / 1048576).toFixed(1) + ' MB';
  if (v >= 1024) return (v / 1024).toFixed(1) + ' KB';
  return v + ' B';
}

function initUpdateView() {
  const root = $('#view-update'); if (!root) return;
  root.innerHTML = `
    <div class="upd-shell">
      <div class="upd-hero" id="updHero"></div>
      <div class="upd-note"><b>安全更新</b><span>只下载并替换程序文件，不会修改本地存档、收藏方案与设置。只在检查更新和更新版本时需要网络，其他全部功能完全离线。</span></div>
      <div class="upd-manual"><span>手动检查更新地址</span><button class="upd-url" id="updManualLink" type="button">${UPDATE_MANUAL_URL}</button></div>
      <div class="upd-list" id="updList"></div>
      <div class="upd-progress" id="updProgress">
        <div class="upd-progress-top"><span id="updProgressText">准备下载…</span><b id="updProgressPct">0%</b></div>
        <div class="upd-progress-bar"><div class="upd-progress-fill" id="updProgressFill"></div></div>
      </div>
      <div class="upd-footer">
        <button class="btn ghost upd-btn upd-btn-check" id="updCheckBtn" type="button">检查更新</button>
        <button class="btn primary upd-btn" id="updApplyBtn" type="button">更新至最新版本</button>
      </div>
    </div>`;
  $('#updCheckBtn')?.addEventListener('click', () => checkUpdates(true));
  $('#updApplyBtn')?.addEventListener('click', () => startUpdateDownload());
  $('#updManualLink')?.addEventListener('click', () => {
    if (S.api?.open_external) S.api.open_external(UPDATE_MANUAL_URL).catch?.(() => {});
    else window.open(UPDATE_MANUAL_URL, '_blank');
  });
  if (!S.appVersion) S.appVersion = $('.brand-sub')?.textContent?.trim() || '';
  if (!S.update.currentVersion) S.update.currentVersion = S.appVersion || '';
}

function updateUpdateView() {
  const root = $('#view-update'); if (!root) return;
  const u = S.update;
  if (!u.loaded && !u.loading && !u.downloading && !u.applied) {
    checkUpdates(false);
    return;
  }
  renderUpdatePage();
}

function renderUpdatePage() {
  const u = S.update;
  const cur = u.currentVersion || S.appVersion || '—';
  const latest = u.latestVersion || '—';
  const hero = $('#updHero');
  if (!hero) return;
  let statusPill = '<span class="pill green upd-ok">已是最新版本</span>';
  if (u.loading) statusPill = '<span class="pill gray upd-ok">正在检查…</span>';
  else if (u.error && !u.releases.length) statusPill = '<span class="pill red upd-ok">检查失败</span>';
  else if (u.hasUpdate) statusPill = `<span class="pill gold upd-ok">发现新版本 ${esc(u.latestVersion)}</span>`;
  hero.innerHTML = `
    <div class="upd-hero-left">
      <div class="upd-hero-ico">↑</div>
      <div>
        <h2>版本更新</h2>
        <p>查看 GitHub 上最近 3 个版本与对应改动说明</p>
      </div>
    </div>
    <div class="upd-status">
      <span class="upd-stat"><i>当前版本</i><b>${esc(cur)}</b></span>
      <span class="upd-arrow">→</span>
      <span class="upd-stat latest"><i>GitHub 最新</i><b>${esc(latest)}</b></span>
      ${statusPill}
    </div>`;

  const list = $('#updList');
  if (list) {
    let html = '';
    if (u.error) html += `<div class="upd-error">${esc(u.error)}</div>`;
    if (u.loading && !u.releases.length) {
      html += '<div class="upd-empty">正在从 GitHub 检查最新版本…</div>';
    } else if (!u.releases.length) {
      if (!u.error) html += '<div class="upd-empty">暂无版本信息，可点击「检查更新」重试。</div>';
    } else {
      html += u.releases.map((r, i) => `
        <article class="upd-card ${i === 0 ? 'latest' : ''}">
          <div class="upd-card-head">
            <div class="upd-ver-wrap">
              <span class="upd-ver">${esc(r.tag)}</span>
              ${i === 0 ? '<span class="pill green upd-pill">最新版本</span>' : ''}
              ${r.prerelease ? '<span class="pill orange upd-pill">预发布</span>' : ''}
            </div>
            <span class="upd-date">${esc(r.date || '')}</span>
          </div>
          <div class="upd-body">${esc(r.body || '（该版本没有填写更新说明）')}</div>
        </article>`).join('');
    }
    list.innerHTML = html;
  }

  const checkBtn = $('#updCheckBtn'), applyBtn = $('#updApplyBtn');
  const busy = u.loading || u.downloading || u.applied;
  if (checkBtn) {
    checkBtn.disabled = busy;
    checkBtn.textContent = u.loading ? '检查中…' : '检查更新';
  }
  if (applyBtn) {
    applyBtn.disabled = busy || !u.hasUpdate || !u.latestVersion;
    applyBtn.textContent = '更新至最新版本';
  }
  renderUpdateProgress();
}

function updateProgressDom(p) {
  const box = $('#updProgress'); if (!box) return;
  const st = p?.state || 'idle';
  const show = S.update.downloading || S.update.applied || ['downloading', 'done', 'applying', 'error'].includes(st);
  box.classList.toggle('show', !!show);
  box.classList.toggle('error', st === 'error');
  const textEl = $('#updProgressText'), pctEl = $('#updProgressPct'), fill = $('#updProgressFill');
  if (!textEl || !pctEl || !fill) return;
  let text = '准备下载…', pct = 0;
  if (st === 'downloading') {
    const total = Number(p.total) || 0;
    const bytes = Number(p.bytes) || 0;
    pct = total > 0 ? (Number(p.percent) || bytes * 100 / total) : 0;
    text = `正在下载 ${S.update.latestVersion || ''}… ${updateBytesText(bytes)} / ${total > 0 ? updateBytesText(total) : '大小未知'}`;
  } else if (st === 'done') {
    pct = 100; text = '下载完成，准备应用更新…';
  } else if (st === 'applying') {
    pct = 100; text = '下载完成，正在重启并应用更新…';
  } else if (st === 'error') {
    pct = 0; text = `下载失败：${p.error || '未知错误'}`;
  }
  pct = Math.max(0, Math.min(100, Number(pct) || 0));
  fill.style.width = pct + '%';
  textEl.textContent = text;
  pctEl.textContent = st === 'error' ? '失败' : Math.round(pct) + '%';
}

function renderUpdateProgress() {
  const p = S.update.progress || (S.update.downloading ? { state: 'downloading', bytes: 0, total: 0, percent: 0 } : { state: 'idle' });
  updateProgressDom(p);
}

async function checkUpdates(manual = false) {
  const u = S.update;
  if (u.loading || u.downloading || u.applied) return;
  if (!(S.api && S.api.check_updates)) {
    u.loaded = true; u.error = '当前模式不支持检查版本更新'; renderUpdatePage();
    if (manual) showToast('当前模式不支持检查版本更新');
    return;
  }
  u.loading = true; u.error = '';
  renderUpdatePage();
  try {
    const res = await S.api.check_updates();
    if (!res || !res.ok) throw new Error(res?.error || '检查更新失败');
    u.loaded = true;
    u.currentVersion = res.currentVersion || S.appVersion || '';
    u.latestVersion = res.latestVersion || '';
    u.hasUpdate = !!res.hasUpdate;
    u.releases = Array.isArray(res.releases) ? res.releases : [];
    if (u.currentVersion) {
      S.appVersion = u.currentVersion;
      const sub = $('.brand-sub'); if (sub) sub.textContent = u.currentVersion;
    }
    if (manual) showToast(u.hasUpdate ? `发现新版本 ${u.latestVersion}` : '当前已是最新版本');
  } catch (e) {
    u.loaded = true;
    u.error = e?.message || String(e) || '检查更新失败';
    if (manual) showToast('检查更新失败');
  } finally {
    u.loading = false;
    renderUpdatePage();
  }
}

async function startUpdateDownload() {
  const u = S.update;
  if (!u.hasUpdate || u.loading || u.downloading || u.applied) return;
  if (!(S.api && S.api.start_update)) {
    showToast('当前模式不支持自动更新');
    return;
  }
  u.downloading = true; u.applied = false; u.error = '';
  u.progress = { state: 'downloading', bytes: 0, total: 0, percent: 0, version: u.latestVersion || '' };
  renderUpdatePage();
  try {
    const res = await S.api.start_update();
    if (!res || !res.ok) throw new Error(res?.error || '启动下载失败');
    pollUpdateProgress();
  } catch (e) {
    u.downloading = false;
    u.progress = { state: 'error', error: e?.message || String(e), percent: 0 };
    renderUpdatePage();
    showToast('更新失败：' + (u.progress.error || '未知错误'), 5000);
  }
}

function pollUpdateProgress() {
  clearInterval(S.update.pollTimer);
  const tick = async () => {
    try {
      const p = await S.api.get_update_progress();
      if (!p) return;
      S.update.progress = p;
      if (p.state === 'downloading') {
        updateProgressDom(p);
      } else if (p.state === 'done') {
        clearInterval(S.update.pollTimer); S.update.pollTimer = null;
        S.update.downloading = false;
        S.update.applied = true;
        S.update.progress = { ...p, state: 'applying' };
        renderUpdatePage();
        updateProgressDom(S.update.progress);
        try {
          const res = await S.api.apply_update();
          if (!res || !res.ok) throw new Error(res?.error || '应用更新失败');
        } catch (e) {
          S.update.applied = false;
          S.update.progress = { state: 'error', error: e?.message || String(e), percent: 0 };
          renderUpdatePage();
          showToast('应用更新失败：' + (e?.message || e), 5000);
        }
      } else if (p.state === 'error') {
        clearInterval(S.update.pollTimer); S.update.pollTimer = null;
        S.update.downloading = false;
        S.update.error = '';
        S.update.progress = p;
        renderUpdatePage();
        showToast('下载失败：' + (p.error || '未知错误'), 5000);
      }
    } catch (e) {
      clearInterval(S.update.pollTimer); S.update.pollTimer = null;
      S.update.downloading = false;
      S.update.progress = { state: 'error', error: e?.message || String(e), percent: 0 };
      renderUpdatePage();
    }
  };
  S.update.pollTimer = setInterval(tick, 150);
  tick();
}

function bindGlobal() {
  initAppTooltip();
  $$('#mainTabs .tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $('#refreshBtn').addEventListener('click', () => { if (S.savePath) loadSave(S.savePath); });
  $('#pickBtn').addEventListener('click', async () => {
    if (!S.api?.pick_world_folder) return showToast('当前模式不支持选择文件夹');
    try {
      const p = await S.api.pick_world_folder();
      if (p) {
        if (!S.worlds.some((w) => w.path === p)) S.worlds.unshift({ path: p, label: p, mtimeText: '手动选择' });
        await loadSave(p);
      }
    } catch (e) { showToast('选择文件夹失败：' + (e?.message || e)); }
  });
  $('#worldSelect').addEventListener('change', (e) => { if (e.target.value) loadSave(e.target.value); });
  // 全局跳转：配种 / 帕鲁库 / 地图 → 图鉴 → 地图
  document.addEventListener('click', (e) => {
    const dbBtn = e.target.closest('[data-db-open]');
    if (dbBtn) { e.preventDefault(); e.stopPropagation(); openDbItemByCode(dbBtn.dataset.dbOpen); return; }
    const dexBtn = e.target.closest('[data-open-dex]');
    if (dexBtn) { e.preventDefault(); e.stopPropagation(); openDexFor(dexBtn.dataset.openDex); return; }
    const dexFavBtn = e.target.closest('[data-dex-fav-btn]');
    if (dexFavBtn) { e.preventDefault(); e.stopPropagation(); toggleDexFavorite(dexFavBtn.dataset.dexFavBtn); return; }
    const mapBtn = e.target.closest('[data-map-jump]');
    if (mapBtn) { e.preventDefault(); e.stopPropagation(); openMapFor(mapBtn.dataset.mapJump); return; }
    const mapSelf = e.target.closest('[data-map-jump-self]');
    if (mapSelf) { e.preventDefault(); e.stopPropagation(); S.map.needFit = true; fitMapToSelected(); return; }
    const breedBtn = e.target.closest('[data-set-breed]');
    if (breedBtn) { e.preventDefault(); e.stopPropagation(); openBreedFor(breedBtn.dataset.setBreed); return; }
  });
}

async function startDev() {
  S.dev = true;
  S.appVersion = $('.brand-sub')?.textContent?.trim() || '';
  S.update.currentVersion = S.appVersion;
  const [game, bps, manifest, habitats, mapMarkers, drops, itemsDb] = await Promise.all([
    fetch('data/game.json').then((r) => r.json()),
    fetch('data/blueprints.json').then((r) => r.json()),
    fetch('data/manifest.json').then((r) => r.json()).catch(() => null),
    fetch('data/habitats.json').then((r) => r.json()).catch(() => null),
    fetch('data/map_markers.json').then((r) => r.json()).catch(() => null),
    fetch('data/paldex_drops.json').then((r) => r.json()).catch(() => null),
    fetch('data/items.json').then((r) => r.json()).catch(() => null),
  ]);
  initStatic(game, bps, manifest, habitats, mapMarkers, drops, itemsDb);
  S.worlds = [{ path: 'dev', label: '开发测试存档', mtimeText: 'dev' }];
  fillWorldSelect();
  try {
    const save = await fetch('dev_save.json').then((r) => { if (!r.ok) throw new Error('no dev save'); return r.json(); });
    S.save = save; S.savePath = 'dev'; S.sig = 'dev';
    computeOwnedBlueprints();
    const first = (save.pals || []).find((p) => p.location?.kind === 'palbox' && p.location.boxPage === 1);
    if (first) S.pal.selectedId = first.instanceId;
    updateHeaderMeta();
    renderActiveView();
  } catch (e) {
    $('#liveDot').textContent = '● 未载入存档（dev）';
    $('#liveDot').classList.add('off');
  }
}

async function startPyWebview() {
  S.api = window.pywebview.api;
  showLoading(true, '正在初始化…');
  try {
    const boot = await S.api.bootstrap();
    initStatic(boot.static.game, boot.static.blueprints, boot.static.manifest, boot.static.habitats, boot.static.mapMarkers, boot.static.drops, boot.static.items);
    if (boot.appVersion) {
      S.appVersion = boot.appVersion;
      S.update.currentVersion = boot.appVersion;
      const sub = $('.brand-sub'); if (sub) sub.textContent = boot.appVersion;
    }
    S.worlds = boot.worlds || [];
    fillWorldSelect();
    if (boot.updateNotice) {
      setTimeout(() => showToast(`已更新至 ${boot.updateNotice}`, 5000), 700);
    }
    if (boot.current) await loadSave(boot.current);
    else {
      showToast('未自动找到帕鲁存档，请点右上角「选择文件夹」', 4000);
      renderActiveView();
    }
  } catch (e) {
    console.error(e);
    showToast('初始化失败：' + (e?.message || e), 5000);
  } finally {
    showLoading(false);
  }
}

async function main() {
  initBreedView();
  initLookupSkeleton();
  initBlueprintView();
  initMapView();
  initDexView();
  initUpdateView();
  bindGlobal();
  loadBreedMeta();
  updateBreedForm();
  if (window.pywebview?.api) {
    await startPyWebview();
  } else {
    window.addEventListener('pywebviewready', () => { startPyWebview(); }, { once: true });
    // 若 1.2 秒后仍没有 pywebview（本地浏览器/dev 调试），走 dev 模式
    setTimeout(() => { if (!S.api && !S.game) startDev(); }, 1200);
  }
  setInterval(pollSignature, 2000);
  window.__app = { S, switchTab, runBreed, updateBreedView, updateBlueprintView, updateDbView, computeInventory, loadSave, openDexFor, openMapFor, openBreedFor, updateMapView, updateDexView, fitMapToSelected, checkUpdates, startUpdateDownload, renderUpdatePage };
}
main();