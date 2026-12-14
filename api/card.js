/**
 * Live Dynamic SVG Image Card Endpoint for Writers & Newsletters (Substack / Ghost / Notion / README):
 *   GET https://solana-pulse-desk.vercel.app/api/card?chart=treasury|survival|narrative&asset=solana&shock=0
 *
 * Fetches live CoinGecko data at request time and renders a publication-grade FT/OWID SVG chart
 * cached on Vercel's Edge CDN (`s-maxage=120`) so writers can embed live <img> charts anywhere!
 */
import { analyzeTreasuryCohort, analyzeLaunchpadSurvival, analyzeNarrativeRotation } from '../src/math/analytics.js';
import { renderTreasuryChartSvg, renderSurvivalChartSvg, renderNarrativeChartSvg } from '../src/charts.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const chart = String(req.query.chart || 'treasury').toLowerCase();
  const asset = ['solana', 'bitcoin', 'ethereum'].includes(String(req.query.asset || '').toLowerCase())
    ? String(req.query.asset).toLowerCase()
    : 'solana';
  const shock = Math.max(-60, Math.min(100, Number(req.query.shock ?? 0) || 0));
  const dark = req.query.theme === 'dark';

  try {
    let svg = '';
    if (chart === 'survival') {
      const headers = { Accept: 'application/json', 'User-Agent': 'SolanaPulseDesk/2.0' };
      const [nRes, tRes, topRes] = await Promise.all([
        fetch('https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=1', { headers, signal: AbortSignal.timeout(10000) }),
        fetch('https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=1', { headers, signal: AbortSignal.timeout(10000) }),
        fetch('https://api.geckoterminal.com/api/v2/networks/solana/pools?page=1', { headers, signal: AbortSignal.timeout(10000) }),
      ]);
      const nJson = nRes.ok ? await nRes.json() : {};
      const tJson = tRes.ok ? await tRes.json() : {};
      const topJson = topRes.ok ? await topRes.json() : {};
      const analysis = analyzeLaunchpadSurvival({
        newPools: nJson?.data || [],
        trendingPools: tJson?.data || [],
        topPools: topJson?.data || [],
        thresholdUsd: 50000,
      });
      svg = renderSurvivalChartSvg(analysis, { dark });
    } else if (chart === 'narrative') {
      const r = await fetch('https://api.coingecko.com/api/v3/coins/categories?order=market_cap_desc', {
        headers: { Accept: 'application/json', 'User-Agent': 'SolanaPulseDesk/2.0' },
        signal: AbortSignal.timeout(10000),
      });
      const cats = r.ok ? await r.json() : [];
      const analysis = analyzeNarrativeRotation(Array.isArray(cats) ? cats : []);
      svg = renderNarrativeChartSvg(analysis, { dark });
    } else {
      const r = await fetch(`https://api.coingecko.com/api/v3/companies/public_treasury/${asset}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'SolanaPulseDesk/2.0' },
        signal: AbortSignal.timeout(10000),
      });
      const payload = await r.json();
      const analysis = analyzeTreasuryCohort({
        asset,
        companies: Array.isArray(payload?.companies) ? payload.companies : [],
        totalHoldings: Number(payload?.total_holdings || 0),
        totalValueUsd: Number(payload?.total_value_usd || 0),
        supplyPct: Number(payload?.market_cap_dominance || 0),
        stressShockPct: shock,
      });
      svg = renderTreasuryChartSvg(analysis, { dark });
    }

    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    return res.status(200).send(svg);
  } catch (err) {
    const errSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 140"><rect width="820" height="140" fill="#fff" rx="12"/><text x="410" y="75" text-anchor="middle" fill="#dc2626" font-family="Inter,sans-serif" font-size="14">Live CoinGecko feed cooling down: ${String(err?.message || 'retry shortly')}</text></svg>`;
    return res.status(200).send(errSvg);
  }
}
