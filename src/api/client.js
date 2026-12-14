/**
 * Solana Pulse Desk — Rate-Limit-Safe CoinGecko + GeckoTerminal + Solana Mainnet RPC Client.
 * Paced queues + SWR localStorage cache + in-flight deduplication + optional session-only CoinGecko key.
 */

const CACHE_PREFIX = 'solpulsedesk_v1:';
const MEM = new Map();
const IN_FLIGHT = new Map();

function makeQueue(minGapMs) {
  let last = 0;
  let chain = Promise.resolve();
  return (fn) => {
    const task = chain.then(async () => {
      const wait = Math.max(0, last + minGapMs - Date.now());
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      return fn();
    });
    chain = task.catch(() => {});
    return task;
  };
}

const cgQueue = makeQueue(1500);
const gtQueue = makeQueue(1200);

export const telemetry = { liveCalls: 0, cacheHits: 0, rateLimits: 0 };

export function getApiConfig() {
  try {
    return {
      key: sessionStorage.getItem('spd_cg_key') || '',
      tier: sessionStorage.getItem('spd_cg_tier') || 'public',
    };
  } catch {
    return { key: '', tier: 'public' };
  }
}

export function setApiConfig(key, tier) {
  try {
    if (key) sessionStorage.setItem('spd_cg_key', key.trim());
    else sessionStorage.removeItem('spd_cg_key');
    sessionStorage.setItem('spd_cg_tier', tier || 'public');
  } catch { /* ignore */ }
}

function readCache(key, ttlMs) {
  const now = Date.now();
  const m = MEM.get(key);
  if (m && now - m.ts < ttlMs) {
    telemetry.cacheHits++;
    return { data: m.data, stale: false, ts: m.ts };
  }
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.data !== undefined) {
        MEM.set(key, parsed);
        if (now - parsed.ts < ttlMs) {
          telemetry.cacheHits++;
          return { data: parsed.data, stale: false, ts: parsed.ts };
        }
        return { data: parsed.data, stale: true, ts: parsed.ts };
      }
    }
  } catch { /* ignore */ }
  return null;
}

function writeCache(key, data) {
  const entry = { ts: Date.now(), data };
  MEM.set(key, entry);
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch { /* quota */ }
}

async function fetchCached(key, url, { ttlMs = 120_000, queue = cgQueue, headers = {}, retries = 1 } = {}) {
  const cached = readCache(key, ttlMs);
  if (cached && !cached.stale) return { ok: true, data: cached.data, fromCache: true, ts: cached.ts };
  if (IN_FLIGHT.has(key)) return IN_FLIGHT.get(key);

  const p = (async () => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await queue(() => fetch(url, { headers: { Accept: 'application/json', ...headers } }));
        if (res.status === 429) {
          telemetry.rateLimits++;
          if (attempt < retries) {
            await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
            continue;
          }
          if (cached) return { ok: true, data: cached.data, fromCache: true, stale: true, rateLimited: true, ts: cached.ts };
          return { ok: false, status: 429, error: 'CoinGecko public rate limit reached — wait a few seconds or add a session key.' };
        }
        if (!res.ok) {
          if (cached) return { ok: true, data: cached.data, fromCache: true, stale: true, ts: cached.ts };
          return { ok: false, status: res.status, error: `HTTP ${res.status}` };
        }
        const data = await res.json();
        telemetry.liveCalls++;
        writeCache(key, data);
        return { ok: true, data, fromCache: false, ts: Date.now() };
      } catch (err) {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 1400));
          continue;
        }
        if (cached) return { ok: true, data: cached.data, fromCache: true, stale: true, rateLimited: true, ts: cached.ts };
        return { ok: false, error: err?.message || 'Network error' };
      }
    }
    return { ok: false, error: 'Request failed' };
  })().finally(() => IN_FLIGHT.delete(key));

  IN_FLIGHT.set(key, p);
  return p;
}

function isVercelRuntime() {
  try {
    return typeof location !== 'undefined' && /\.vercel\.app$/i.test(location.hostname);
  } catch {
    return false;
  }
}

function cgUrl(pathAndQuery) {
  const { key, tier } = getApiConfig();
  if (isVercelRuntime()) {
    const [rawPath, rawQuery = ''] = pathAndQuery.split('?');
    const sep = rawQuery ? '&' : '';
    const headers = key ? (tier === 'pro' ? { 'x-cg-pro-api-key': key } : { 'x-cg-demo-api-key': key }) : {};
    return { url: `/api/cg?host=cg&path=${encodeURIComponent(rawPath)}${sep}${rawQuery}`, headers };
  }
  if (key && tier === 'pro') {
    return { url: `https://pro-api.coingecko.com/api/v3${pathAndQuery}`, headers: { 'x-cg-pro-api-key': key } };
  }
  return {
    url: `https://api.coingecko.com/api/v3${pathAndQuery}`,
    headers: key ? { 'x-cg-demo-api-key': key } : {},
  };
}

function gtUrl(pathAndQuery) {
  if (isVercelRuntime()) {
    const [rawPath, rawQuery = ''] = pathAndQuery.split('?');
    const sep = rawQuery ? '&' : '';
    return `/api/cg?host=gt&path=${encodeURIComponent(rawPath)}${sep}${rawQuery}`;
  }
  return `https://api.geckoterminal.com/api/v2${pathAndQuery}`;
}

export async function fetchPublicTreasury(asset = 'solana') {
  const clean = ['solana', 'bitcoin', 'ethereum'].includes(asset) ? asset : 'solana';
  const { url, headers } = cgUrl(`/companies/public_treasury/${clean}`);
  return fetchCached(`cg_treasury_${clean}`, url, { ttlMs: 300_000, queue: cgQueue, headers });
}

export async function fetchCategories() {
  const { url, headers } = cgUrl('/coins/categories?order=market_cap_desc');
  return fetchCached('cg_categories', url, { ttlMs: 240_000, queue: cgQueue, headers });
}

export async function fetchSolanaLaunchpadPools() {
  const nRes = await fetchCached('gt_new_sol', gtUrl('/networks/solana/new_pools?page=1'), { ttlMs: 120_000, queue: gtQueue, retries: 2 });
  const tRes = await fetchCached('gt_trend_sol', gtUrl('/networks/solana/trending_pools?page=1'), { ttlMs: 120_000, queue: gtQueue, retries: 2 });
  const topRes = await fetchCached('gt_top_sol', gtUrl('/networks/solana/pools?page=1'), { ttlMs: 180_000, queue: gtQueue, retries: 2 });
  return {
    ok: nRes.ok || tRes.ok || topRes.ok,
    newPools: nRes.ok && Array.isArray(nRes.data?.data) ? nRes.data.data : [],
    trendingPools: tRes.ok && Array.isArray(tRes.data?.data) ? tRes.data.data : [],
    topPools: topRes.ok && Array.isArray(topRes.data?.data) ? topRes.data.data : [],
    stale: Boolean(nRes.stale || tRes.stale || topRes.stale),
  };
}

export async function fetchSolanaNetworkPulse() {
  const cached = readCache('sol_rpc_pulse', 60_000);
  if (cached && !cached.stale) return { ok: true, data: cached.data };
  try {
    const res = await fetch('https://api.mainnet-beta.solana.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([
        { jsonrpc: '2.0', id: 1, method: 'getEpochInfo', params: [] },
        { jsonrpc: '2.0', id: 2, method: 'getRecentPerformanceSamples', params: [4] },
      ]),
    });
    if (!res.ok) return { ok: false };
    const arr = await res.json();
    const epoch = arr?.[0]?.result || null;
    const samples = Array.isArray(arr?.[1]?.result) ? arr[1].result : [];
    const avgTps = samples.length
      ? samples.reduce((s, x) => s + (x.numTransactions / Math.max(1, x.samplePeriodSecs)), 0) / samples.length
      : null;
    const data = {
      epoch: epoch?.epoch ?? null,
      slot: epoch?.absoluteSlot ?? null,
      tps: avgTps ? Math.round(avgTps) : null,
    };
    writeCache('sol_rpc_pulse', data);
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
