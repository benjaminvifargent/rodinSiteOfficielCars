const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.join(__dirname, '..');
const DEFAULT_DATA_FILE = path.join(ROOT_DIR, 'data', 'configurator-analytics.json');
const DEFAULT_COLORS_FILE = path.join(ROOT_DIR, 'configurateur', 'colors.json');

const MAX_EVENTS = 50000;
const MAX_FAVS_PER_VISITOR = 200;
const VISITOR_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

const RIMS = [
  { id: 'argent', name: 'Silver', sw: '#c4c7cc' },
  { id: 'chrome', name: 'Chromed', sw: '#eef1f4' },
  { id: 'graphite', name: 'Graphite', sw: '#5a5f66' },
  { id: 'noir', name: 'Gloss black', sw: '#111113' },
  { id: 'noir-mat', name: 'Satin black', sw: '#232325' },
  { id: 'or', name: 'Gold', sw: '#c4a873' },
  { id: 'or-vif', name: 'Bright gold', sw: '#c9a45c' },
];

const CALS = [
  { id: 'argent', name: 'Silver', sw: '#b9bcc0' },
  { id: 'graphite', name: 'Graphite', sw: '#4e5359' },
  { id: 'noir', name: 'Black', sw: '#141416' },
  { id: 'or', name: 'Gold', sw: '#c9b389' },
  { id: 'or-vif', name: 'Bright gold', sw: '#c9a45c' },
  { id: 'jaune', name: 'Yellow', sw: '#f2c200' },
];

const FAMILY_LABELS = {
  blanc: 'Whites',
  gris: 'Greys',
  noir: 'Blacks',
  beige: 'Golds',
  brun: 'Browns',
  rouge: 'Reds',
  rose: 'Pinks',
  orange: 'Oranges',
  jaune: 'Yellows',
  vert: 'Greens',
  bleu: 'Blues',
  violet: 'Purples',
};

const RIM_MAP = new Map(RIMS.map((r) => [r.id, r]));
const CAL_MAP = new Map(CALS.map((c) => [c.id, c]));
const VALID_SHARE_CHANNELS = new Set([
  'copy_link',
  'native_share',
  'selection',
  'download',
  'instagram',
  'facebook',
  'native_file',
]);
const LINK_CHANNELS = new Set(['copy_link', 'native_share', 'selection']);
const IMAGE_CHANNELS = new Set(['download', 'instagram', 'facebook', 'native_file']);
const VALID_FORMATS = new Set(['story', 'square', 'wide']);
const VALID_EVENTS = new Set(['sync_favorites', 'fav_add', 'fav_remove', 'fav_bulk_add', 'share']);

let cachedCatalog = null;

function ckey(code) {
  return String(code || '').trim().replace(/\s+/g, '-').toUpperCase();
}

function displayColorName(rawName) {
  const s = String(rawName || '').trim();
  if (/^pantone\s+/i.test(s)) return s.replace(/^pantone\s+/i, '').trim() || s;
  return s.replace(/\s*\(.*?\)/g, '').replace(/\s+Metallic$/i, '').trim() || s;
}

function isMetallicColor(color) {
  if (!color) return false;
  if (color.metal != null && color.metal !== '') {
    return Number(color.metal) === 1 || color.metal === true;
  }
  return /metallic/i.test(color.name || '');
}

/**
 * Load and cache the SC410 colour catalog from configurateur/colors.json.
 */
function getCatalog(colorsFile = DEFAULT_COLORS_FILE) {
  if (cachedCatalog && colorsFile === DEFAULT_COLORS_FILE) return cachedCatalog;
  let list = [];
  try {
    const raw = JSON.parse(fs.readFileSync(colorsFile, 'utf8'));
    if (Array.isArray(raw)) list = raw;
  } catch {
    list = [];
  }
  const byKey = new Map();
  list.forEach((c) => {
    if (!c || typeof c.code !== 'string') return;
    const entry = {
      code: c.code.trim(),
      name: String(c.name || c.code).trim(),
      displayName: displayColorName(c.name || c.code),
      hex: /^#[0-9a-f]{6}$/i.test(c.hex || '') ? c.hex : '#888888',
      family: String(c.family || 'gris').toLowerCase(),
      familyLabel: FAMILY_LABELS[String(c.family || 'gris').toLowerCase()] || 'Other',
      metal: isMetallicColor(c),
    };
    byKey.set(ckey(entry.code), entry);
  });
  const result = { list, byKey };
  if (colorsFile === DEFAULT_COLORS_FILE) cachedCatalog = result;
  return result;
}

function createEmptyAnalytics() {
  return {
    version: 1,
    visitors: {},
    events: [],
    archivedTotals: {
      favAdds: 0,
      favRemoves: 0,
      shares: 0,
    },
  };
}

function readAnalytics(dataFile = DEFAULT_DATA_FILE) {
  if (!fs.existsSync(dataFile)) {
    return createEmptyAnalytics();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    return {
      version: 1,
      visitors: parsed && typeof parsed.visitors === 'object' && parsed.visitors ? parsed.visitors : {},
      events: Array.isArray(parsed?.events) ? parsed.events : [],
      archivedTotals: parsed?.archivedTotals || { favAdds: 0, favRemoves: 0, shares: 0 },
    };
  } catch {
    return createEmptyAnalytics();
  }
}

function writeAnalytics(store, dataFile = DEFAULT_DATA_FILE) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tmpFile = `${dataFile}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, dataFile);
}

function resolveColor(rawCode, catalog) {
  if (!rawCode || typeof rawCode !== 'string') return null;
  return catalog.byKey.get(ckey(rawCode)) || null;
}

function resolveRim(rawRim) {
  const id = String(rawRim || '').trim();
  return RIM_MAP.has(id) ? id : 'argent';
}

function resolveCal(rawCal) {
  const id = String(rawCal || '').trim();
  return CAL_MAP.has(id) ? id : 'noir';
}

function sanitizeFavorites(rawList, catalog, nowIso) {
  if (!Array.isArray(rawList)) return null;
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const color = resolveColor(item.code, catalog);
    if (!color) continue;
    const rim = resolveRim(item.rim);
    const cal = resolveCal(item.cal);
    const key = `${color.code}|${rim}|${cal}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      code: color.code,
      rim,
      cal,
      updatedAt: item.updatedAt || nowIso,
    });
    if (out.length >= MAX_FAVS_PER_VISITOR) break;
  }
  return out;
}

function appendEvent(store, evt) {
  store.events.push(evt);
  if (store.events.length > MAX_EVENTS) {
    const excess = store.events.splice(0, store.events.length - MAX_EVENTS);
    excess.forEach((old) => {
      if (old.type === 'fav_add' || old.type === 'fav_bulk_add') {
        store.archivedTotals.favAdds += old.type === 'fav_bulk_add' ? (old.codes?.length || 1) : 1;
      } else if (old.type === 'fav_remove') {
        store.archivedTotals.favRemoves += 1;
      } else if (old.type === 'share') {
        store.archivedTotals.shares += 1;
      }
    });
  }
}

/**
 * Validate and persist an incoming configurator telemetry payload.
 */
function recordConfiguratorTrack(payload, options = {}) {
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  const colorsFile = options.colorsFile || DEFAULT_COLORS_FILE;
  const catalog = getCatalog(colorsFile);

  const visitorId = String(payload?.visitorId || '').trim();
  if (!VISITOR_ID_REGEX.test(visitorId)) {
    return { ok: false, error: 'Invalid visitorId' };
  }

  const eventType = String(payload?.event || '').trim();
  if (!VALID_EVENTS.has(eventType)) {
    return { ok: false, error: 'Invalid event type' };
  }

  const nowIso = new Date().toISOString();
  const store = readAnalytics(dataFile);
  const existingVisitor = store.visitors[visitorId] || null;
  const sanitizedSnapshot = sanitizeFavorites(payload?.favorites, catalog, nowIso);

  if (eventType === 'sync_favorites') {
    if (!existingVisitor && (!sanitizedSnapshot || sanitizedSnapshot.length === 0)) {
      return { ok: true, skipped: true };
    }
    const visitor = existingVisitor || {
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      currentFavorites: [],
      hasEverFavorited: false,
    };
    visitor.lastSeenAt = nowIso;
    if (sanitizedSnapshot) {
      visitor.currentFavorites = sanitizedSnapshot;
      if (sanitizedSnapshot.length > 0) visitor.hasEverFavorited = true;
    }
    store.visitors[visitorId] = visitor;
    writeAnalytics(store, dataFile);
    return { ok: true };
  }

  const visitor = existingVisitor || {
    firstSeenAt: nowIso,
    lastSeenAt: nowIso,
    currentFavorites: [],
    hasEverFavorited: false,
  };
  visitor.lastSeenAt = nowIso;

  if (eventType === 'fav_add' || eventType === 'fav_remove') {
    const color = resolveColor(payload?.code, catalog);
    if (!color) return { ok: false, error: 'Unknown colour code' };
    const rim = resolveRim(payload?.rim);
    const cal = resolveCal(payload?.cal);

    if (sanitizedSnapshot) {
      visitor.currentFavorites = sanitizedSnapshot;
    } else if (eventType === 'fav_add') {
      const exists = visitor.currentFavorites.some(
        (f) => f.code === color.code && f.rim === rim && f.cal === cal
      );
      if (!exists && visitor.currentFavorites.length < MAX_FAVS_PER_VISITOR) {
        visitor.currentFavorites.push({ code: color.code, rim, cal, updatedAt: nowIso });
      }
    } else {
      visitor.currentFavorites = visitor.currentFavorites.filter(
        (f) => !(f.code === color.code && f.rim === rim && f.cal === cal)
      );
    }

    if (eventType === 'fav_add') {
      visitor.hasEverFavorited = true;
    }
    store.visitors[visitorId] = visitor;

    appendEvent(store, {
      id: `evt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      type: eventType,
      visitorId,
      code: color.code,
      rim,
      cal,
      createdAt: nowIso,
    });
    writeAnalytics(store, dataFile);
    return { ok: true };
  }

  if (eventType === 'fav_bulk_add') {
    const rawCodes = Array.isArray(payload?.codes) ? payload.codes : [];
    const validCodes = [...new Set(rawCodes.map((c) => resolveColor(c, catalog)?.code).filter(Boolean))];
    if (validCodes.length === 0 && (!sanitizedSnapshot || sanitizedSnapshot.length === 0)) {
      return { ok: false, error: 'No valid colour codes' };
    }
    if (sanitizedSnapshot) {
      visitor.currentFavorites = sanitizedSnapshot;
    } else {
      validCodes.forEach((code) => {
        const exists = visitor.currentFavorites.some(
          (f) => f.code === code && f.rim === 'argent' && f.cal === 'noir'
        );
        if (!exists && visitor.currentFavorites.length < MAX_FAVS_PER_VISITOR) {
          visitor.currentFavorites.push({ code, rim: 'argent', cal: 'noir', updatedAt: nowIso });
        }
      });
    }
    visitor.hasEverFavorited = true;
    store.visitors[visitorId] = visitor;

    appendEvent(store, {
      id: `evt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      type: 'fav_bulk_add',
      visitorId,
      codes: validCodes,
      code: validCodes[0] || '',
      rim: 'argent',
      cal: 'noir',
      createdAt: nowIso,
    });
    writeAnalytics(store, dataFile);
    return { ok: true };
  }

  // Share / export event
  const channel = String(payload?.channel || '').trim();
  if (!VALID_SHARE_CHANNELS.has(channel)) {
    return { ok: false, error: 'Invalid share channel' };
  }
  const format = VALID_FORMATS.has(payload?.format) ? payload.format : null;
  const color = resolveColor(payload?.code, catalog);
  const rim = resolveRim(payload?.rim);
  const cal = resolveCal(payload?.cal);
  const rawCodes = Array.isArray(payload?.codes) ? payload.codes : [];
  const validCodes = [...new Set(rawCodes.map((c) => resolveColor(c, catalog)?.code).filter(Boolean))];

  if (channel === 'selection' && validCodes.length === 0 && !color) {
    return { ok: false, error: 'Selection share requires colour codes' };
  }
  if (channel !== 'selection' && !color) {
    return { ok: false, error: 'Share event requires valid colour code' };
  }

  store.visitors[visitorId] = visitor;
  appendEvent(store, {
    id: `evt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    type: 'share',
    visitorId,
    channel,
    ...(format ? { format } : {}),
    ...(color ? { code: color.code, rim, cal } : {}),
    ...(validCodes.length ? { codes: validCodes } : {}),
    createdAt: nowIso,
  });
  writeAnalytics(store, dataFile);
  return { ok: true };
}

function getPeriodCutoffMs(period) {
  const now = Date.now();
  if (period === '7d') return now - 7 * 24 * 60 * 60 * 1000;
  if (period === '30d') return now - 30 * 24 * 60 * 60 * 1000;
  return 0;
}

function toCsvRow(cells) {
  return cells
    .map((val) => {
      const s = String(val ?? '').replace(/\r?\n/g, ' ');
      return `"${s.replace(/"/g, '""')}"`;
    })
    .join(',');
}

/**
 * Compute aggregated configurator analytics for the Admin Dashboard.
 */
function computeConfiguratorStats(period = 'all', options = {}) {
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  const colorsFile = options.colorsFile || DEFAULT_COLORS_FILE;
  const catalog = getCatalog(colorsFile);
  const store = readAnalytics(dataFile);

  const normalizedPeriod = ['7d', '30d', 'all'].includes(period) ? period : 'all';
  const cutoffMs = getPeriodCutoffMs(normalizedPeriod);

  // 1. Active favourites across all visitors (current state)
  let uniqueFavVisitorsActive = 0;
  let uniqueFavVisitorsEver = 0;
  let activeFavoriteConfigs = 0;

  const favColorCounts = new Map();
  const favConfigCounts = new Map();
  const rimCounts = new Map(RIMS.map((r) => [r.id, 0]));
  const calCounts = new Map(CALS.map((c) => [c.id, 0]));
  const familyStats = new Map(
    Object.entries(FAMILY_LABELS).map(([k, label]) => [k, { key: k, label, favorites: 0, shares: 0 }])
  );

  Object.values(store.visitors).forEach((visitor) => {
    const favs = Array.isArray(visitor?.currentFavorites) ? visitor.currentFavorites : [];
    if (visitor?.hasEverFavorited || favs.length > 0) uniqueFavVisitorsEver += 1;
    if (favs.length > 0) uniqueFavVisitorsActive += 1;

    favs.forEach((f) => {
      const color = resolveColor(f.code, catalog);
      if (!color) return;
      const rim = resolveRim(f.rim);
      const cal = resolveCal(f.cal);
      activeFavoriteConfigs += 1;

      favColorCounts.set(color.code, (favColorCounts.get(color.code) || 0) + 1);
      const cfgKey = `${color.code}|${rim}|${cal}`;
      favConfigCounts.set(cfgKey, (favConfigCounts.get(cfgKey) || 0) + 1);
      rimCounts.set(rim, (rimCounts.get(rim) || 0) + 1);
      calCounts.set(cal, (calCounts.get(cal) || 0) + 1);

      const fam = familyStats.get(color.family);
      if (fam) fam.favorites += 1;
    });
  });

  // 2. Period-filtered events
  const periodEvents = store.events.filter((evt) => {
    if (!cutoffMs) return true;
    const t = new Date(evt.createdAt).getTime();
    return Number.isFinite(t) && t >= cutoffMs;
  });

  let favAddEvents = normalizedPeriod === 'all' ? (store.archivedTotals?.favAdds || 0) : 0;
  let totalShares = normalizedPeriod === 'all' ? (store.archivedTotals?.shares || 0) : 0;
  let linkShares = 0;
  let imageExports = 0;

  const uniqueShareVisitorIds = new Set();
  const periodFavAddByColor = new Map();
  const shareColorCounts = new Map(); // code -> { total, linkCount, imageCount }
  const shareChannels = {
    copy_link: 0,
    native_share: 0,
    selection: 0,
    download: 0,
    instagram: 0,
    facebook: 0,
    native_file: 0,
  };
  const shareFormats = { story: 0, square: 0, wide: 0 };

  const bumpColorShare = (code, isImage) => {
    const color = resolveColor(code, catalog);
    if (!color) return;
    const rec = shareColorCounts.get(color.code) || { total: 0, linkCount: 0, imageCount: 0 };
    rec.total += 1;
    if (isImage) rec.imageCount += 1;
    else rec.linkCount += 1;
    shareColorCounts.set(color.code, rec);

    const fam = familyStats.get(color.family);
    if (fam) fam.shares += 1;
  };

  periodEvents.forEach((evt) => {
    if (evt.type === 'fav_add') {
      favAddEvents += 1;
      if (evt.code) periodFavAddByColor.set(evt.code, (periodFavAddByColor.get(evt.code) || 0) + 1);
    } else if (evt.type === 'fav_bulk_add') {
      const codes = Array.isArray(evt.codes) ? evt.codes : [];
      favAddEvents += codes.length || 1;
      codes.forEach((c) => periodFavAddByColor.set(c, (periodFavAddByColor.get(c) || 0) + 1));
    } else if (evt.type === 'share') {
      totalShares += 1;
      if (evt.visitorId) uniqueShareVisitorIds.add(evt.visitorId);
      const ch = evt.channel;
      if (ch in shareChannels) shareChannels[ch] += 1;
      if (evt.format && evt.format in shareFormats) shareFormats[evt.format] += 1;

      const isImage = IMAGE_CHANNELS.has(ch);
      if (isImage) imageExports += 1;
      else if (LINK_CHANNELS.has(ch)) linkShares += 1;

      if (ch === 'selection' && Array.isArray(evt.codes) && evt.codes.length > 0) {
        evt.codes.forEach((c) => bumpColorShare(c, false));
      } else if (evt.code) {
        bumpColorShare(evt.code, isImage);
      }
    }
  });

  // 3. Build rankings
  const buildColorEntry = (code) => {
    const c = resolveColor(code, catalog);
    return {
      code: c.code,
      name: c.name,
      displayName: c.displayName,
      hex: c.hex,
      family: c.family,
      familyLabel: c.familyLabel,
      metal: c.metal,
    };
  };

  const allFavoriteColors = Array.from(favColorCounts.entries())
    .map(([code, count]) => ({
      ...buildColorEntry(code),
      count,
      periodAdds: periodFavAddByColor.get(code) || 0,
      pct: activeFavoriteConfigs > 0 ? Math.round((count / activeFavoriteConfigs) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count || b.periodAdds - a.periodAdds || a.code.localeCompare(b.code));

  const allSharedColors = Array.from(shareColorCounts.entries())
    .map(([code, rec]) => ({
      ...buildColorEntry(code),
      count: rec.total,
      linkCount: rec.linkCount,
      imageCount: rec.imageCount,
    }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));

  const topConfigurations = Array.from(favConfigCounts.entries())
    .map(([key, count]) => {
      const [code, rimId, calId] = key.split('|');
      const rimObj = RIM_MAP.get(rimId) || RIMS[0];
      const calObj = CAL_MAP.get(calId) || CALS[2];
      return {
        ...buildColorEntry(code),
        rim: rimObj.id,
        rimName: rimObj.name,
        rimSw: rimObj.sw,
        cal: calObj.id,
        calName: calObj.name,
        calSw: calObj.sw,
        count,
      };
    })
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
    .slice(0, 10);

  const topRims = RIMS.map((r) => {
    const count = rimCounts.get(r.id) || 0;
    return {
      ...r,
      count,
      pct: activeFavoriteConfigs > 0 ? Math.round((count / activeFavoriteConfigs) * 1000) / 10 : 0,
    };
  }).sort((a, b) => b.count - a.count);

  const topCalipers = CALS.map((c) => {
    const count = calCounts.get(c.id) || 0;
    return {
      ...c,
      count,
      pct: activeFavoriteConfigs > 0 ? Math.round((count / activeFavoriteConfigs) * 1000) / 10 : 0,
    };
  }).sort((a, b) => b.count - a.count);

  const familyBreakdown = Array.from(familyStats.values())
    .filter((f) => f.favorites > 0 || f.shares > 0)
    .sort((a, b) => b.favorites + b.shares - (a.favorites + a.shares));

  // 4. Daily timeline (last 14 days for 7d/all, or 30 days for 30d)
  const timelineDays = normalizedPeriod === '30d' ? 30 : 14;
  const dayBuckets = new Map();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = timelineDays - 1; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, favAdds: 0, shares: 0 });
  }
  periodEvents.forEach((evt) => {
    const dayKey = String(evt.createdAt || '').slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (!bucket) return;
    if (evt.type === 'fav_add') bucket.favAdds += 1;
    else if (evt.type === 'fav_bulk_add') bucket.favAdds += evt.codes?.length || 1;
    else if (evt.type === 'share') bucket.shares += 1;
  });

  // 5. Recent activity (last 15 events)
  const recentActivity = [...periodEvents]
    .slice(-15)
    .reverse()
    .map((evt) => {
      const color = evt.code ? resolveColor(evt.code, catalog) : null;
      const rimObj = evt.rim ? RIM_MAP.get(evt.rim) : null;
      const calObj = evt.cal ? CAL_MAP.get(evt.cal) : null;
      return {
        id: evt.id,
        type: evt.type,
        channel: evt.channel || null,
        format: evt.format || null,
        code: color?.code || evt.code || '',
        colorName: color?.displayName || evt.code || '',
        colorHex: color?.hex || '#666666',
        codesCount: Array.isArray(evt.codes) ? evt.codes.length : 0,
        rimName: rimObj?.name || '',
        calName: calObj?.name || '',
        visitorShort: String(evt.visitorId || '').slice(0, 8),
        createdAt: evt.createdAt,
      };
    });

  return {
    period: normalizedPeriod,
    generatedAt: new Date().toISOString(),
    catalogCount: catalog.list.length,
    kpis: {
      uniqueFavVisitorsActive,
      uniqueFavVisitorsEver,
      activeFavoriteConfigs,
      favAddEvents,
      totalShares,
      linkShares,
      imageExports,
      uniqueShareVisitors: uniqueShareVisitorIds.size,
      avgConfigsPerFavVisitor:
        uniqueFavVisitorsActive > 0
          ? Math.round((activeFavoriteConfigs / uniqueFavVisitorsActive) * 10) / 10
          : 0,
    },
    shareBreakdown: {
      channels: shareChannels,
      formats: shareFormats,
    },
    topFavoriteColors: allFavoriteColors.slice(0, 15),
    topSharedColors: allSharedColors.slice(0, 15),
    allFavoriteColors,
    allSharedColors,
    topConfigurations,
    topRims,
    topCalipers,
    familyBreakdown,
    timeline: Array.from(dayBuckets.values()),
    recentActivity,
  };
}

/**
 * Generate a UTF-8 BOM CSV export of configurator analytics.
 */
function buildConfiguratorCsv(period = 'all', options = {}) {
  const stats = computeConfiguratorStats(period, options);
  const rows = [];

  rows.push(toCsvRow(['RODIN SC410 CONFIGURATOR ANALYTICS', `Period: ${stats.period}`, `Generated: ${stats.generatedAt}`]));
  rows.push(toCsvRow([]));
  rows.push(toCsvRow(['KEY METRICS', 'Value']));
  rows.push(toCsvRow(['People with Active Favourites', stats.kpis.uniqueFavVisitorsActive]));
  rows.push(toCsvRow(['All-Time Visitors Who Favourited', stats.kpis.uniqueFavVisitorsEver]));
  rows.push(toCsvRow(['Active Saved Configurations', stats.kpis.activeFavoriteConfigs]));
  rows.push(toCsvRow(['Favourite Additions (Period)', stats.kpis.favAddEvents]));
  rows.push(toCsvRow(['Total Shares & Exports (Period)', stats.kpis.totalShares]));
  rows.push(toCsvRow(['Link / Selection Shares (Period)', stats.kpis.linkShares]));
  rows.push(toCsvRow(['Image Exports & Social Shares (Period)', stats.kpis.imageExports]));
  rows.push(toCsvRow(['Unique Sharing Visitors (Period)', stats.kpis.uniqueShareVisitors]));

  rows.push(toCsvRow([]));
  rows.push(toCsvRow(['TOP FAVOURITED COLOURS', 'Code', 'Name', 'Hex', 'Family', 'Finish', 'Active Favourites', 'Period Additions', 'Share %']));
  stats.allFavoriteColors.forEach((c, idx) => {
    rows.push(toCsvRow([idx + 1, c.code, c.name, c.hex, c.familyLabel, c.metal ? 'Metallic' : 'Solid', c.count, c.periodAdds, `${c.pct}%`]));
  });

  rows.push(toCsvRow([]));
  rows.push(toCsvRow(['TOP SHARED COLOURS', 'Code', 'Name', 'Hex', 'Family', 'Finish', 'Total Shares', 'Link Shares', 'Image Exports']));
  stats.allSharedColors.forEach((c, idx) => {
    rows.push(toCsvRow([idx + 1, c.code, c.name, c.hex, c.familyLabel, c.metal ? 'Metallic' : 'Solid', c.count, c.linkCount, c.imageCount]));
  });

  rows.push(toCsvRow([]));
  rows.push(toCsvRow(['TOP SAVED CONFIGURATIONS', 'Code', 'Colour Name', 'Wheels', 'Calipers', 'Active Favourites']));
  stats.topConfigurations.forEach((cfg, idx) => {
    rows.push(toCsvRow([idx + 1, cfg.code, cfg.name, cfg.rimName, cfg.calName, cfg.count]));
  });

  return `\uFEFF${rows.join('\n')}`;
}

module.exports = {
  RIMS,
  CALS,
  FAMILY_LABELS,
  recordConfiguratorTrack,
  computeConfiguratorStats,
  buildConfiguratorCsv,
};
