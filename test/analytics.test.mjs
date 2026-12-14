import test from 'node:test';
import assert from 'node:assert/strict';

import {
  fmtUsd,
  fmtNum,
  fmtPct,
  normalizeLaunchpadFamily,
  analyzeTreasuryCohort,
  analyzeLaunchpadSurvival,
  analyzeNarrativeRotation,
  generateEditorialBriefings,
  rowsToCsv,
} from '../src/math/analytics.js';
import {
  renderTreasuryChartSvg,
  renderSurvivalChartSvg,
  renderNarrativeChartSvg,
} from '../src/charts.js';

const SAMPLE_COMPANIES = [
  { name: 'Forward Industries', symbol: 'FWDI.US', country: 'US', total_holdings: 8_727_694, total_entry_value_usd: 0, total_current_value_usd: 505_868_894, percentage_of_total_supply: 1.468 },
  { name: 'Upexi', symbol: 'UPXI.US', country: 'US', total_holdings: 2_173_204, total_entry_value_usd: 325_341_218, total_current_value_usd: 125_961_829, percentage_of_total_supply: 0.366 },
  { name: 'SOL Strategies', symbol: 'HODL.CA', country: 'CA', total_holdings: 1_000_000, total_entry_value_usd: 40_000_000, total_current_value_usd: 57_960_000, percentage_of_total_supply: 0.17 },
];

const NOW = Date.parse('2026-12-14T12:00:00Z');

const SAMPLE_NEW_POOLS = [
  { id: 'solana_p1', relationships: { dex: { data: { id: 'pump-fun' } } }, attributes: { address: 'p1', name: 'Fresh1 / SOL', pool_created_at: '2026-12-14T11:45:00Z', reserve_in_usd: null, volume_usd: { h24: '250' }, transactions: { h24: { buys: 3, sells: 1, unique_traders: 3 } } } },
  { id: 'solana_p2', relationships: { dex: { data: { id: 'pump-fun' } } }, attributes: { address: 'p2', name: 'Fresh2 / SOL', pool_created_at: '2026-12-14T11:30:00Z', reserve_in_usd: '65000', volume_usd: { h24: '80000' }, transactions: { h24: { buys: 40, sells: 30, unique_traders: 45 } } } },
];

const SAMPLE_TRENDING_POOLS = [
  { id: 'solana_p3', relationships: { dex: { data: { id: 'pumpswap' } } }, attributes: { address: 'p3', name: 'Mid1 / SOL', pool_created_at: '2026-12-12T12:00:00Z', reserve_in_usd: '120000', volume_usd: { h24: '450000' }, transactions: { h24: { buys: 320, sells: 280, unique_traders: 210 } } } },
  { id: 'solana_p4', relationships: { dex: { data: { id: 'meteora' } } }, attributes: { address: 'p4', name: 'Mid2 / USDC', pool_created_at: '2026-12-01T12:00:00Z', reserve_in_usd: '320000', volume_usd: { h24: '920000' }, transactions: { h24: { buys: 500, sells: 450, unique_traders: 310 } } } },
];

const SAMPLE_TOP_POOLS = [
  { id: 'solana_p5', relationships: { dex: { data: { id: 'raydium-clmm' } } }, attributes: { address: 'p5', name: 'SOL / USDC', pool_created_at: '2025-05-01T00:00:00Z', reserve_in_usd: '18500000', volume_usd: { h24: '62000000' }, transactions: { h24: { buys: 4000, sells: 3900, unique_traders: 1800 } } } },
  { id: 'solana_p6', relationships: { dex: { data: { id: 'orca' } } }, attributes: { address: 'p6', name: 'BONK / SOL', pool_created_at: '2025-06-01T00:00:00Z', reserve_in_usd: '4200000', volume_usd: { h24: '9800000' }, transactions: { h24: { buys: 1400, sells: 1300, unique_traders: 620 } } } },
];

const SAMPLE_CATEGORIES = [
  { id: 'decentralized-finance-defi', name: 'Decentralized Finance (DeFi)', market_cap: 50e9, volume_24h: 2.1e9, market_cap_change_24h: -0.6 },
  { id: 'artificial-intelligence', name: 'Artificial Intelligence (AI)', market_cap: 15e9, volume_24h: 0.9e9, market_cap_change_24h: 3.4 },
  { id: 'depin', name: 'DePIN', market_cap: 6.4e9, volume_24h: 0.3e9, market_cap_change_24h: 1.2 },
  { id: 'tokenized-stock', name: 'Tokenized Stocks', market_cap: 2.6e9, volume_24h: 0.35e9, market_cap_change_24h: -0.1 },
  { id: 'solana-meme-coins', name: 'Solana Meme', market_cap: 1.7e9, volume_24h: 0.28e9, market_cap_change_24h: 5.8 },
  { id: 'solana-ecosystem', name: 'Solana Ecosystem', market_cap: null, volume_24h: null, market_cap_change_24h: null },
];

test('1. fmtUsd formats trillions, billions, millions, thousands, and negatives', () => {
  assert.equal(fmtUsd(1.25e12), '$1.25T');
  assert.equal(fmtUsd(1.09e9), '$1.09B');
  assert.equal(fmtUsd(-12.5e6), '-$12.50M');
  assert.equal(fmtUsd(4200), '$4.2K');
});

test('2. fmtPct handles positive sign, negative sign, and zero', () => {
  assert.equal(fmtPct(12.34), '+12.3%');
  assert.equal(fmtPct(-45.67), '-45.7%');
  assert.equal(fmtPct(0), '0.0%');
});

test('3. fmtNum formats integers and fixed decimals cleanly', () => {
  assert.equal(fmtNum(18822495), '18,822,495');
  assert.equal(fmtNum(57.961, 2), '57.96');
});

test('4. normalizeLaunchpadFamily classifies Pump.fun, PumpSwap, Raydium, Meteora, Orca', () => {
  assert.equal(normalizeLaunchpadFamily('pump-fun'), 'Pump.fun (Bonding)');
  assert.equal(normalizeLaunchpadFamily('pumpswap'), 'PumpSwap (Graduated)');
  assert.equal(normalizeLaunchpadFamily('raydium-clmm'), 'Raydium');
  assert.equal(normalizeLaunchpadFamily('meteora-dlmm'), 'Meteora');
  assert.equal(normalizeLaunchpadFamily('orca'), 'Orca');
});

test('5. analyzeTreasuryCohort separates disclosed vs undisclosed entry cost basis with zero NaN', () => {
  const res = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES, stressShockPct: 0 });
  assert.equal(res.companyCount, 3);
  assert.equal(res.disclosedCount, 2);
  const fwdi = res.rows.find((r) => r.symbol === 'FWDI.US');
  assert.equal(fwdi.hasCostBasis, false);
  assert.equal(fwdi.avgEntryPrice, null);
  const upxi = res.rows.find((r) => r.symbol === 'UPXI.US');
  assert.equal(upxi.hasCostBasis, true);
  assert.equal(upxi.underwater, true);
  assert.ok(upxi.avgEntryPrice > 140 && upxi.avgEntryPrice < 160);
});

test('6. analyzeTreasuryCohort computes positive crash cushion for profitable holder', () => {
  const res = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES, stressShockPct: 0 });
  const hodl = res.rows.find((r) => r.symbol === 'HODL.CA');
  assert.equal(hodl.underwater, false);
  assert.ok(hodl.crashCushionPct > 30 && hodl.crashCushionPct < 32);
});

test('7. analyzeTreasuryCohort stress shock (-40%) flips previously profitable holder underwater', () => {
  const res = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES, stressShockPct: -40 });
  const hodl = res.rows.find((r) => r.symbol === 'HODL.CA');
  assert.equal(hodl.underwater, true);
  assert.equal(res.underwaterCount, 2);
});

test('8. analyzeTreasuryCohort stress rally (+100%) improves unrealized PnL linearly', () => {
  const base = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES, stressShockPct: 0 });
  const bull = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES, stressShockPct: 100 });
  assert.ok(Math.abs(bull.totalStressedUsd - base.totalCurrentUsd * 2) < 1);
});

test('9. analyzeTreasuryCohort calculates Herfindahl-Hirschman Index (HHI) accurately', () => {
  const res = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES });
  // Forward holds ~73.3% -> HHI > 5000 (Highly Concentrated)
  assert.ok(res.hhi > 5000 && res.hhi <= 10000);
  assert.equal(res.concentrationLabel, 'Highly Concentrated');
});

test('10. analyzeTreasuryCohort handles empty list gracefully', () => {
  const res = analyzeTreasuryCohort({ asset: 'bitcoin', companies: [] });
  assert.equal(res.companyCount, 0);
  assert.equal(res.assetUpper, 'BTC');
});

test('11. analyzeLaunchpadSurvival deduplicates overlapping pools across feeds', () => {
  const res = analyzeLaunchpadSurvival({
    newPools: SAMPLE_NEW_POOLS,
    trendingPools: [...SAMPLE_TRENDING_POOLS, SAMPLE_NEW_POOLS[0]],
    topPools: SAMPLE_TOP_POOLS,
    tvlThresholdUsd: 50_000,
    nowMs: NOW,
  });
  assert.equal(res.totalPools, 6);
});

test('12. analyzeLaunchpadSurvival handles null reserve_in_usd on fresh Pump.fun bonding curves', () => {
  const res = analyzeLaunchpadSurvival({
    newPools: SAMPLE_NEW_POOLS,
    trendingPools: [],
    topPools: [],
    tvlThresholdUsd: 50_000,
    nowMs: NOW,
  });
  const fresh = res.cohorts[0];
  assert.equal(fresh.count, 2);
  assert.equal(fresh.survivedCount, 1);
  assert.equal(fresh.survivalRatePct, 50);
});

test('13. analyzeLaunchpadSurvival places mature 30d+ pools in cohort index 4 with 100% survival', () => {
  const res = analyzeLaunchpadSurvival({
    newPools: SAMPLE_NEW_POOLS,
    trendingPools: SAMPLE_TRENDING_POOLS,
    topPools: SAMPLE_TOP_POOLS,
    tvlThresholdUsd: 50_000,
    nowMs: NOW,
  });
  const mature = res.cohorts[4];
  assert.equal(mature.count, 2);
  assert.equal(mature.survivalRatePct, 100);
});

test('14. analyzeLaunchpadSurvival adjusts survival counts when TVL threshold raises to $1M', () => {
  const low = analyzeLaunchpadSurvival({ newPools: SAMPLE_NEW_POOLS, trendingPools: SAMPLE_TRENDING_POOLS, topPools: SAMPLE_TOP_POOLS, tvlThresholdUsd: 50_000, nowMs: NOW });
  const high = analyzeLaunchpadSurvival({ newPools: SAMPLE_NEW_POOLS, trendingPools: SAMPLE_TRENDING_POOLS, topPools: SAMPLE_TOP_POOLS, tvlThresholdUsd: 1_000_000, nowMs: NOW });
  assert.ok(low.totalSurvived > high.totalSurvived);
  assert.equal(high.totalSurvived, 2);
});

test('15. analyzeLaunchpadSurvival computes per-launchpad volume/TVL efficiency', () => {
  const res = analyzeLaunchpadSurvival({ newPools: SAMPLE_NEW_POOLS, trendingPools: SAMPLE_TRENDING_POOLS, topPools: SAMPLE_TOP_POOLS, nowMs: NOW });
  const ray = res.byLaunchpad.find((d) => d.launchpad === 'Raydium');
  assert.ok(ray && ray.volToTvl > 3);
});

test('16. analyzeNarrativeRotation skips null-mcap categories without crashing', () => {
  const res = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  assert.equal(res.sectorCount, 5);
  assert.ok(res.sectors.every((s) => s.mcap > 0));
});

test('17. analyzeNarrativeRotation identifies 24h momentum leader and laggard accurately', () => {
  const res = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  assert.equal(res.leader.id, 'solana-meme-coins');
  assert.equal(res.laggard.id, 'decentralized-finance-defi');
});

test('18. analyzeNarrativeRotation identifies highest capital turnover velocity sector', () => {
  const res = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  // Solana Meme: 0.28B / 1.7B = 16.47% highest turnover
  assert.equal(res.hottestVelocity.id, 'solana-meme-coins');
  assert.ok(res.hottestVelocity.turnoverPct > 15);
});

test('19. analyzeNarrativeRotation estimates 24h dollar flow direction properly', () => {
  const res = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  const meme = res.sectors.find((s) => s.id === 'solana-meme-coins');
  const defi = res.sectors.find((s) => s.id === 'decentralized-finance-defi');
  assert.ok(meme.flowUsd24h > 0);
  assert.ok(defi.flowUsd24h < 0);
});

test('20. generateEditorialBriefings produces Markdown containing real live metrics', () => {
  const treasury = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES });
  const survival = analyzeLaunchpadSurvival({ newPools: SAMPLE_NEW_POOLS, trendingPools: SAMPLE_TRENDING_POOLS, topPools: SAMPLE_TOP_POOLS, nowMs: NOW });
  const narrative = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  const ed = generateEditorialBriefings({ treasury, survival, narrative, generatedAtIso: '2026-12-14T12:00:00Z' });
  assert.match(ed.markdown, /Forward Industries/);
  assert.match(ed.markdown, /CoinGecko API/);
  assert.match(ed.markdown, /2026-12-14/);
});

test('21. generateEditorialBriefings enforces <=275 chars on EVERY X thread post', () => {
  const treasury = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES });
  const survival = analyzeLaunchpadSurvival({ newPools: SAMPLE_NEW_POOLS, trendingPools: SAMPLE_TRENDING_POOLS, topPools: SAMPLE_TOP_POOLS, nowMs: NOW });
  const narrative = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  const ed = generateEditorialBriefings({ treasury, survival, narrative });
  assert.equal(ed.xThread.length, 5);
  for (const post of ed.xThread) {
    assert.ok(post.length <= 275, `Post exceeded 275 chars (${post.length}): ${post}`);
  }
});

test('22. generateEditorialBriefings builds valid <iframe> embeds for all 3 widgets', () => {
  const treasury = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES });
  const ed = generateEditorialBriefings({ treasury });
  assert.match(ed.embeds.treasury, /\?embed=treasury&asset=solana/);
  assert.match(ed.embeds.survival, /\?embed=survival/);
  assert.match(ed.embeds.narrative, /\?embed=narrative/);
});

test('23. rowsToCsv properly escapes commas and quotes', () => {
  const csv = rowsToCsv(['Name', 'Note'], [['Acme, Inc.', 'Quoted "SOL"']]);
  assert.equal(csv, 'Name,Note\n"Acme, Inc.","Quoted ""SOL"""');
});

test('24. renderTreasuryChartSvg outputs valid vector SVG with attribution', () => {
  const treasury = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES });
  const svg = renderTreasuryChartSvg(treasury, { dark: false });
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.match(svg, /Forward Industries/);
  assert.match(svg, /CoinGecko Public Treasury API/);
});

test('25. renderTreasuryChartSvg supports dark theme cleanly', () => {
  const treasury = analyzeTreasuryCohort({ asset: 'solana', companies: SAMPLE_COMPANIES });
  const svg = renderTreasuryChartSvg(treasury, { dark: true });
  assert.match(svg, /#111827/);
});

test('26. renderSurvivalChartSvg outputs polyline survival curve and age labels', () => {
  const survival = analyzeLaunchpadSurvival({ newPools: SAMPLE_NEW_POOLS, trendingPools: SAMPLE_TRENDING_POOLS, topPools: SAMPLE_TOP_POOLS, nowMs: NOW });
  const svg = renderSurvivalChartSvg(survival);
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.match(svg, /<polyline/);
  assert.match(svg, /30d\+ \(Mature\)/);
});

test('27. renderNarrativeChartSvg outputs diverging bars and zero-axis line', () => {
  const narrative = analyzeNarrativeRotation(SAMPLE_CATEGORIES);
  const svg = renderNarrativeChartSvg(narrative);
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.match(svg, /Solana Meme/);
  assert.match(svg, /CoinGecko \/api\/v3\/coins\/categories/);
});

test('28. renderTreasuryChartSvg handles empty dataset without throwing', () => {
  const svg = renderTreasuryChartSvg(analyzeTreasuryCohort({ asset: 'ethereum', companies: [] }));
  assert.match(svg, /No public treasury data/);
});

test('29. analyzeNarrativeRotation handles empty categories gracefully', () => {
  const res = analyzeNarrativeRotation([]);
  assert.equal(res.sectorCount, 0);
  assert.equal(res.leader, null);
});

test('30. analyzeTreasuryCohort supports BTC and ETH assets identically', () => {
  const btc = analyzeTreasuryCohort({ asset: 'bitcoin', companies: [{ name: 'Strategy', symbol: 'MSTR', total_holdings: 500000, total_entry_value_usd: 33e9, total_current_value_usd: 45e9 }] });
  assert.equal(btc.assetUpper, 'BTC');
  assert.equal(btc.underwaterCount, 0);
  assert.ok(btc.aggregateDisclosedPnlPct > 35);
});
