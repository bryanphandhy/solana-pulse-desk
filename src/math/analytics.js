/**
 * Solana Pulse Desk — Pure Quantitative Data-Journalism Engine.
 * 1. Public Treasury Crash-Cushion, Breakeven & HHI Concentration Analyzer (SOL / BTC / ETH)
 * 2. Launchpad Liquidity Survival Curves & Cohort Attrition Analyzer (Pump.fun, PumpSwap, Raydium, Meteora, Orca)
 * 3. Solana & Crypto Narrative Rotation + Dollar-Flow Velocity Tracker
 * 4. Editorial Briefing Generator (Substack Markdown, <=275-char X Thread, CSV, Live <iframe> Embeds)
 */

export const CORE_NARRATIVE_IDS = [
  'decentralized-finance-defi',
  'real-world-assets-rwa',
  'artificial-intelligence',
  'depin',
  'tokenized-stock',
  'ai-agents',
  'solana-meme-coins',
  'payment-solutions',
  'liquid-staking-tokens',
  'decentralized-exchange',
  'perpetuals',
  'gaming',
];

export function fmtUsd(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '$0';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(2)}`;
}

export function fmtNum(v, decimals = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtPct(v, showPlus = true) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0.0%';
  const prefix = showPlus && n > 0 ? '+' : '';
  return `${prefix}${n.toFixed(1)}%`;
}

export function normalizeLaunchpadFamily(rawDexId) {
  const d = String(rawDexId || '').toLowerCase();
  if (d.includes('pump-fun') || d === 'pumpfun') return 'Pump.fun (Bonding)';
  if (d.includes('pumpswap')) return 'PumpSwap (Graduated)';
  if (d.includes('raydium')) return 'Raydium';
  if (d.includes('meteora')) return 'Meteora';
  if (d.includes('orca')) return 'Orca';
  if (d.includes('launchlab')) return 'Raydium LaunchLab';
  if (d.includes('manifest') || d.includes('phoenix') || d.includes('openbook')) return 'Orderbook DEX';
  return d ? d.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Other Solana DEX';
}

/**
 * 1. Public Treasury Crash-Cushion & HHI Concentration Analyzer.
 * Transparently separates companies with disclosed entry cost basis from undisclosed holders (zero div-by-zero).
 */
export function analyzeTreasuryCohort({
  asset = 'solana',
  companies = [],
  totalHoldings = 0,
  totalValueUsd = 0,
  marketCapDominance = 0,
  stressShockPct = 0,
}) {
  const shockMult = Math.max(0.05, 1 + Number(stressShockPct || 0) / 100);
  const cleanCompanies = (companies || []).filter((c) => Number(c?.total_holdings) > 0);
  const sumHoldings = cleanCompanies.reduce((s, c) => s + Number(c.total_holdings || 0), 0) || Number(totalHoldings || 0);
  const sumCurrentUsd = cleanCompanies.reduce((s, c) => s + Number(c.total_current_value_usd || 0), 0) || Number(totalValueUsd || 0);
  const impliedSpotUsd = sumHoldings > 0 && sumCurrentUsd > 0 ? sumCurrentUsd / sumHoldings : 0;
  const stressedSpotUsd = impliedSpotUsd * shockMult;

  let hhi = 0;
  let disclosedCount = 0;
  let underwaterCount = 0;
  let totalDisclosedEntry = 0;
  let totalDisclosedStressed = 0;

  const rows = cleanCompanies
    .map((c) => {
      const holdings = Number(c.total_holdings || 0);
      const entryUsd = Number(c.total_entry_value_usd || 0);
      const currentUsd = Number(c.total_current_value_usd || holdings * impliedSpotUsd);
      const stressedUsd = currentUsd * shockMult;
      const shareOfCohort = sumHoldings > 0 ? holdings / sumHoldings : 0;
      hhi += Math.pow(shareOfCohort * 100, 2);

      const hasCostBasis = entryUsd > 0;
      const avgEntryPrice = hasCostBasis && holdings > 0 ? entryUsd / holdings : null;
      const pnlUsd = hasCostBasis ? stressedUsd - entryUsd : null;
      const pnlPct = hasCostBasis ? ((stressedUsd - entryUsd) / entryUsd) * 100 : null;
      // Crash cushion: how far the asset can fall from stressed spot before hitting breakeven
      const crashCushionPct =
        hasCostBasis && stressedSpotUsd > 0 ? ((stressedSpotUsd - avgEntryPrice) / stressedSpotUsd) * 100 : null;
      const underwater = hasCostBasis ? stressedUsd < entryUsd : false;

      if (hasCostBasis) {
        disclosedCount++;
        totalDisclosedEntry += entryUsd;
        totalDisclosedStressed += stressedUsd;
        if (underwater) underwaterCount++;
      }

      let riskScore = 30;
      if (hasCostBasis) {
        if (underwater) riskScore = Math.min(98, Math.round(68 + Math.min(30, Math.abs(pnlPct) * 0.45)));
        else if (crashCushionPct < 15) riskScore = 58;
        else if (crashCushionPct < 35) riskScore = 38;
        else riskScore = 20;
      } else {
        riskScore = Math.min(85, Math.round(35 + shareOfCohort * 100));
      }

      return {
        name: String(c.name || 'Unknown'),
        symbol: String(c.symbol || '—'),
        country: String(c.country || '—'),
        holdings,
        entryUsd,
        currentUsd,
        stressedUsd,
        hasCostBasis,
        avgEntryPrice,
        pnlUsd,
        pnlPct,
        crashCushionPct,
        underwater,
        supplyPct: Number(c.percentage_of_total_supply || 0),
        cohortSharePct: shareOfCohort * 100,
        riskScore,
      };
    })
    .sort((a, b) => b.holdings - a.holdings);

  const top1SharePct = rows[0]?.cohortSharePct || 0;
  const top3SharePct = rows.slice(0, 3).reduce((s, r) => s + r.cohortSharePct, 0);
  const aggregateDisclosedPnlPct =
    totalDisclosedEntry > 0 ? ((totalDisclosedStressed - totalDisclosedEntry) / totalDisclosedEntry) * 100 : null;
  const assetUpper = asset === 'solana' ? 'SOL' : asset === 'bitcoin' ? 'BTC' : 'ETH';

  const concentrationLabel = hhi >= 2500 ? 'Highly Concentrated' : hhi >= 1500 ? 'Moderately Concentrated' : 'Broadly Distributed';
  const headline =
    rows.length === 0
      ? `No public ${assetUpper} treasury companies returned.`
      : `${rows.length} public companies hold ${fmtNum(sumHoldings, 0)} ${assetUpper} (${fmtUsd(sumCurrentUsd * shockMult)}${stressShockPct ? ` at ${fmtPct(stressShockPct)} shock` : ''}); ${rows[0].name} alone controls ${top1SharePct.toFixed(1)}% of corporate supply.`;

  const insight =
    disclosedCount > 0
      ? `Among the ${disclosedCount} companies reporting purchase cost basis, ${underwaterCount} of ${disclosedCount} (${Math.round((underwaterCount / disclosedCount) * 100)}%) sit below entry cost${stressShockPct ? ` under a ${fmtPct(stressShockPct)} price stress` : ' today'} (aggregate cost-basis PnL: ${fmtPct(aggregateDisclosedPnlPct)}). Cohort HHI is ${Math.round(hhi)} (${concentrationLabel}).`
      : `Corporate holdings are ${concentrationLabel.toLowerCase()} (HHI ${Math.round(hhi)}), with the top 3 firms accounting for ${top3SharePct.toFixed(1)}% of tracked treasury supply.`;

  return {
    asset,
    assetUpper,
    companyCount: rows.length,
    disclosedCount,
    underwaterCount,
    totalHoldings: sumHoldings,
    totalCurrentUsd: sumCurrentUsd,
    totalStressedUsd: sumCurrentUsd * shockMult,
    impliedSpotUsd,
    stressedSpotUsd,
    stressShockPct: Number(stressShockPct || 0),
    marketCapDominance: Number(marketCapDominance || 0),
    hhi: Math.round(hhi),
    concentrationLabel,
    top1SharePct,
    top3SharePct,
    aggregateDisclosedPnlPct,
    headline,
    insight,
    rows,
  };
}

/**
 * 2. Launchpad Survival Curves & Cohort Attrition Study.
 * Groups live CoinGecko Onchain Solana pools across age buckets & launchpad families.
 */
export function analyzeLaunchpadSurvival({
  newPools = [],
  trendingPools = [],
  topPools = [],
  tvlThresholdUsd = 50_000,
  nowMs = Date.now(),
}) {
  const byAddr = new Map();
  const ingest = (list, source) => {
    for (const raw of list || []) {
      const attrs = raw?.attributes || raw || {};
      const addr = attrs.address || raw?.id || '';
      if (!addr || byAddr.has(addr)) continue;
      const dexId = raw?.relationships?.dex?.data?.id || attrs.dex_id || '';
      const createdMs = attrs.pool_created_at ? Date.parse(attrs.pool_created_at) : NaN;
      const ageHours = Number.isFinite(createdMs) ? Math.max(0, (nowMs - createdMs) / 3600000) : null;
      const tvlUsd = Number(attrs.reserve_in_usd || 0);
      const vol24h = Number(attrs.volume_usd?.h24 || 0);
      const tx24 = attrs.transactions?.h24 || {};
      const buys24 = Number(tx24.buys || 0);
      const sells24 = Number(tx24.sells || 0);
      const traders24 = Number(tx24.unique_traders || 0);
      const fdvUsd = Number(attrs.fdv_usd || 0);
      const chg24 = Number(attrs.price_change_percentage?.h24 || 0);

      let cohort = 'Unknown';
      if (ageHours !== null) {
        if (ageHours < 1) cohort = '<1h (Fresh Launch)';
        else if (ageHours < 24) cohort = '1h–24h';
        else if (ageHours < 168) cohort = '1d–7d';
        else if (ageHours < 720) cohort = '7d–30d';
        else cohort = '30d+ (Mature)';
      }

      const survivedTvl = tvlUsd >= tvlThresholdUsd;
      const activeMarket = vol24h >= 5_000 && (buys24 + sells24) >= 10;
      const buyRatioPct = buys24 + sells24 > 0 ? (buys24 / (buys24 + sells24)) * 100 : 50;

      byAddr.set(addr, {
        address: addr,
        name: String(attrs.name || 'Solana Pool'),
        dexId,
        launchpad: normalizeLaunchpadFamily(dexId),
        source,
        ageHours,
        ageDays: ageHours !== null ? ageHours / 24 : null,
        cohort,
        tvlUsd,
        vol24h,
        fdvUsd,
        buys24,
        sells24,
        traders24,
        chg24,
        buyRatioPct,
        turnoverRatio: tvlUsd > 0 ? vol24h / tvlUsd : 0,
        survivedTvl,
        activeMarket,
      });
    }
  };

  ingest(newPools, 'new_pools');
  ingest(trendingPools, 'trending_pools');
  ingest(topPools, 'top_pools');

  const pools = Array.from(byAddr.values());
  const cohortOrder = ['<1h (Fresh Launch)', '1h–24h', '1d–7d', '7d–30d', '30d+ (Mature)'];
  const cohorts = cohortOrder.map((label) => {
    const items = pools.filter((p) => p.cohort === label);
    const n = items.length;
    const survived = items.filter((p) => p.survivedTvl).length;
    const active = items.filter((p) => p.activeMarket).length;
    const medianTvl = median(items.map((p) => p.tvlUsd));
    return {
      label,
      count: n,
      survivedCount: survived,
      survivalRatePct: n > 0 ? (survived / n) * 100 : 0,
      activeRatePct: n > 0 ? (active / n) * 100 : 0,
      medianTvlUsd: medianTvl,
    };
  });

  // Group by launchpad family
  const dexMap = new Map();
  for (const p of pools) {
    if (!dexMap.has(p.launchpad)) dexMap.set(p.launchpad, []);
    dexMap.get(p.launchpad).push(p);
  }
  const byLaunchpad = Array.from(dexMap.entries())
    .map(([launchpad, items]) => {
      const n = items.length;
      const survived = items.filter((p) => p.survivedTvl).length;
      const totalTvl = items.reduce((s, p) => s + p.tvlUsd, 0);
      const totalVol = items.reduce((s, p) => s + p.vol24h, 0);
      const avgBuyPct = n > 0 ? items.reduce((s, p) => s + p.buyRatioPct, 0) / n : 50;
      return {
        launchpad,
        count: n,
        survivedCount: survived,
        survivalRatePct: n > 0 ? (survived / n) * 100 : 0,
        medianTvlUsd: median(items.map((p) => p.tvlUsd)),
        totalTvlUsd: totalTvl,
        totalVol24hUsd: totalVol,
        volToTvl: totalTvl > 0 ? totalVol / totalTvl : 0,
        avgBuyPct,
      };
    })
    .sort((a, b) => b.totalVol24hUsd - a.totalVol24hUsd);

  const totalSurvived = pools.filter((p) => p.survivedTvl).length;
  const overallSurvivalPct = pools.length > 0 ? (totalSurvived / pools.length) * 100 : 0;
  const freshCohort = cohorts[0];
  const matureCohort = cohorts[4];
  const topDex = byLaunchpad[0] || null;

  const headline = freshCohort.count > 0
    ? `Across ${pools.length} live Solana pools, ${overallSurvivalPct.toFixed(0)}% clear the ${fmtUsd(tvlThresholdUsd)} real-liquidity survival bar — while ${freshCohort.count} fresh launches (<1h) show ${freshCohort.survivalRatePct.toFixed(0)}% graduation survival.`
    : `Across ${pools.length} live Solana pools, ${overallSurvivalPct.toFixed(0)}% clear the ${fmtUsd(tvlThresholdUsd)} real-liquidity survival bar — led by ${matureCohort.count} mature (30d+) pools at ${matureCohort.survivalRatePct.toFixed(0)}% survival.`;
  const insight = topDex
    ? `${topDex.launchpad} leads tracked 24h flow (${fmtUsd(topDex.totalVol24hUsd)} across ${topDex.count} pools, ${topDex.survivalRatePct.toFixed(0)}% above ${fmtUsd(tvlThresholdUsd)} TVL), compared with ${matureCohort.count} mature 30d+ pools holding a median liquidity of ${fmtUsd(matureCohort.medianTvlUsd)}.`
    : 'Connect live CoinGecko Onchain pools to inspect launchpad attrition.';

  return {
    totalPools: pools.length,
    tvlThresholdUsd,
    totalSurvived,
    overallSurvivalPct,
    cohorts,
    byLaunchpad,
    pools: pools.sort((a, b) => b.vol24h - a.vol24h),
    headline,
    insight,
  };
}

function median(arr) {
  const nums = (arr || []).filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!nums.length) return 0;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

/**
 * 3. Solana & Crypto Narrative Rotation Tracker (from CoinGecko `/api/v3/coins/categories`).
 */
export function analyzeNarrativeRotation(rawCategories = []) {
  const valid = (rawCategories || []).filter((c) => Number(c?.market_cap) > 0);
  const coreSet = new Set(CORE_NARRATIVE_IDS);
  let picked = valid.filter((c) => coreSet.has(c.id));
  if (picked.length < 5) picked = valid.slice(0, 12);

  const totalBasketMcap = picked.reduce((s, c) => s + Number(c.market_cap || 0), 0);
  const sectors = picked
    .map((c) => {
      const mcap = Number(c.market_cap || 0);
      const vol24h = Number(c.volume_24h || 0);
      const chg24h = Number(c.market_cap_change_24h || 0);
      const prevMcap = chg24h > -99 ? mcap / (1 + chg24h / 100) : mcap;
      const flowUsd24h = mcap - prevMcap;
      const sharePct = totalBasketMcap > 0 ? (mcap / totalBasketMcap) * 100 : 0;
      const turnoverPct = mcap > 0 ? (vol24h / mcap) * 100 : 0;
      return {
        id: c.id,
        name: String(c.name || c.id),
        mcap,
        vol24h,
        chg24h,
        flowUsd24h,
        sharePct,
        turnoverPct,
        topCoins: Array.isArray(c.top_3_coins) ? c.top_3_coins.slice(0, 3) : [],
      };
    })
    .sort((a, b) => b.chg24h - a.chg24h);

  const leader = sectors[0] || null;
  const laggard = sectors[sectors.length - 1] || null;
  const hottestVelocity = [...sectors].sort((a, b) => b.turnoverPct - a.turnoverPct)[0] || null;

  const headline = leader
    ? `${leader.name} leads 24h narrative rotation at ${fmtPct(leader.chg24h)} (${fmtUsd(leader.mcap)} cap), while ${laggard.name} trails at ${fmtPct(laggard.chg24h)}.`
    : 'No live sector data available.';
  const insight = hottestVelocity
    ? `Capital velocity is highest in ${hottestVelocity.name} (${hottestVelocity.turnoverPct.toFixed(1)}% 24h volume-to-market-cap turnover across ${fmtUsd(hottestVelocity.vol24h)} traded).`
    : '';

  return {
    sectorCount: sectors.length,
    totalBasketMcap,
    leader,
    laggard,
    hottestVelocity,
    sectors,
    headline,
    insight,
  };
}

/**
 * 4. Editorial Briefing Generator (Substack Markdown, 5-Post X Thread <=275 chars each, CSV, Embed Snippet).
 */
export function generateEditorialBriefings({
  treasury = null,
  survival = null,
  narrative = null,
  embedBaseUrl = 'https://bryanphandhy.github.io/solana-pulse-desk/',
  generatedAtIso = new Date().toISOString(),
}) {
  const dateTag = String(generatedAtIso).slice(0, 10);

  const mdLines = [
    `# Solana Pulse Desk — Live On-Chain & Treasury Research Note (${dateTag})`,
    '',
    '> *Generated from live CoinGecko API & Solana Onchain data via [Solana Pulse Desk](' + embedBaseUrl + '). Every number is verifiable directly from CoinGecko endpoints.*',
    '',
  ];

  if (treasury && treasury.companyCount > 0) {
    mdLines.push(
      `## 1. Public ${treasury.assetUpper} Treasury Risk & Concentration`,
      `- **Headline:** ${treasury.headline}`,
      `- **Editorial Finding:** ${treasury.insight}`,
      `- **Top Holder:** ${treasury.rows[0].name} (${treasury.rows[0].symbol}) — ${fmtNum(treasury.rows[0].holdings, 0)} ${treasury.assetUpper} (${fmtUsd(treasury.rows[0].stressedUsd)})`,
      ''
    );
  }
  if (survival && survival.totalPools > 0) {
    mdLines.push(
      `## 2. Solana Launchpad Liquidity Survival Study`,
      `- **Headline:** ${survival.headline}`,
      `- **Editorial Finding:** ${survival.insight}`,
      ''
    );
  }
  if (narrative && narrative.sectorCount > 0) {
    mdLines.push(
      `## 3. Narrative Rotation & Turnover Velocity`,
      `- **Headline:** ${narrative.headline}`,
      `- **Velocity Signal:** ${narrative.insight}`,
      ''
    );
  }
  mdLines.push('---', '*Data powered by CoinGecko API · Solana Mainnet RPC · Solana Pulse Desk (MIT)*');

  const clip275 = (s) => (s.length <= 275 ? s : `${s.slice(0, 272)}...`);
  const xThread = [
    clip275(`1/ Solana Pulse Desk (${dateTag}) — live on-chain data story powered by @coingecko_api. Let's look at what the numbers actually mean today across public treasuries, launchpad survival, and sector flows.`),
    clip275(treasury?.companyCount
      ? `2/ Public ${treasury.assetUpper} Treasuries: ${treasury.companyCount} public firms hold ${fmtNum(treasury.totalHoldings, 0)} ${treasury.assetUpper} (${fmtUsd(treasury.totalStressedUsd)}). Top holder ${treasury.rows[0].name} controls ${treasury.top1SharePct.toFixed(1)}% (HHI ${treasury.hhi}).`
      : `2/ Corporate treasury holdings reveal concentrated balance-sheet exposure across public SOL, BTC, and ETH vehicles.`),
    clip275(survival?.totalPools
      ? `3/ Launchpad Survival: Across ${survival.totalPools} live Solana pools, ${survival.overallSurvivalPct.toFixed(0)}% clear ${fmtUsd(survival.tvlThresholdUsd)} real TVL. Fresh <1h launches show ${survival.cohorts[0].survivalRatePct.toFixed(0)}% survival vs mature pools.`
      : `3/ Launchpad cohort curves separate durable liquidity from short-lived bonding curves.`),
    clip275(narrative?.leader
      ? `4/ Narrative Rotation: ${narrative.leader.name} leads 24h momentum (${fmtPct(narrative.leader.chg24h)}) while ${narrative.hottestVelocity.name} posts ${narrative.hottestVelocity.turnoverPct.toFixed(1)}% vol/mcap turnover.`
      : `4/ Sector velocity highlights where active capital is rotating across Solana narratives.`),
    clip275(`5/ Explore interactive stress tests, live <iframe> chart embeds for writers & raw CSV exports: ${embedBaseUrl} (Data by @coingecko_api on @solana)`),
  ];

  const buildEmbed = (widget, extra = '') =>
    `<iframe src="${embedBaseUrl}?embed=${encodeURIComponent(widget)}${extra}" width="100%" height="440" style="border:1px solid #e2e8f0;border-radius:14px;" loading="lazy" title="Solana Pulse Desk Live Chart"></iframe>`;

  return {
    markdown: mdLines.join('\n'),
    xThread,
    embeds: {
      treasury: buildEmbed('treasury', `&asset=${treasury?.asset || 'solana'}`),
      survival: buildEmbed('survival'),
      narrative: buildEmbed('narrative'),
    },
  };
}

export function rowsToCsv(headers, rows) {
  const escCsv = (val) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [headers.map(escCsv).join(','), ...rows.map((r) => r.map(escCsv).join(','))].join('\n');
}
