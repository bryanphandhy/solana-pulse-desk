/**
 * Solana Pulse Desk — Publication-Grade Editorial SVG Chart Engine (Zero Dependencies).
 * Renders crisp Financial Times / Our World in Data style vector charts with inline CoinGecko attribution
 * suitable for both the main desk, live <iframe> embeds (?embed=...), and downloadable SVG files.
 */

import { fmtUsd, fmtPct } from './math/analytics.js';

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderTreasuryChartSvg(analysis, { dark = false } = {}) {
  const rows = (analysis?.rows || []).slice(0, 10);
  const bg = dark ? '#111827' : '#ffffff';
  const ink = dark ? '#f8fafc' : '#0f172a';
  const muted = dark ? '#94a3b8' : '#475569';
  const grid = dark ? '#273549' : '#e2e8f0';

  if (!rows.length) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 260" width="100%"><rect width="820" height="260" rx="12" fill="${bg}"/><text x="410" y="135" text-anchor="middle" fill="${muted}" font-family="Inter,sans-serif" font-size="14">No public treasury data loaded.</text></svg>`;
  }

  const W = 820;
  const rowH = 34;
  const topPad = 62;
  const botPad = 42;
  const H = topPad + rows.length * rowH + botPad;
  const leftPad = 210;
  const rightPad = 148;
  const chartW = W - leftPad - rightPad;
  const maxVal = Math.max(
    1,
    ...rows.map((r) => Math.max(r.stressedUsd, r.hasCostBasis ? r.entryUsd : 0))
  );

  const shockTag = analysis.stressShockPct ? ` (Stress ${fmtPct(analysis.stressShockPct)})` : ' (Live Spot)';
  const bars = rows.map((r, i) => {
    const y = topPad + i * rowH;
    const bw = Math.max(3, (r.stressedUsd / maxVal) * chartW);
    const fill = r.hasCostBasis
      ? (r.underwater ? '#dc2626' : '#16a34a')
      : '#2563eb';
    const costX = r.hasCostBasis ? leftPad + (r.entryUsd / maxVal) * chartW : null;
    const shortName = r.name.length > 24 ? `${r.name.slice(0, 22)}…` : r.name;
    const rightLabel = r.hasCostBasis
      ? `${fmtUsd(r.stressedUsd)} (${fmtPct(r.pnlPct)})`
      : `${fmtUsd(r.stressedUsd)} · ${r.cohortSharePct.toFixed(1)}%`;

    return `
      <g>
        <text x="${leftPad - 10}" y="${y + 18}" text-anchor="end" fill="${ink}" font-family="Inter,sans-serif" font-size="12.5" font-weight="600">${esc(shortName)}</text>
        <rect x="${leftPad}" y="${y + 5}" width="${chartW}" height="18" rx="4" fill="${grid}" opacity="0.45"/>
        <rect x="${leftPad}" y="${y + 5}" width="${bw.toFixed(1)}" height="18" rx="4" fill="${fill}"/>
        ${costX !== null ? `<line x1="${costX.toFixed(1)}" y1="${y + 2}" x2="${costX.toFixed(1)}" y2="${y + 26}" stroke="${ink}" stroke-width="2" stroke-dasharray="3,2"/>` : ''}
        <text x="${leftPad + chartW + 8}" y="${y + 18}" fill="${muted}" font-family="JetBrains Mono,monospace" font-size="11.5">${esc(rightLabel)}</text>
      </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Public Treasury Holdings Chart">
    <rect width="${W}" height="${H}" rx="12" fill="${bg}"/>
    <text x="20" y="28" fill="${ink}" font-family="Georgia,serif" font-size="17" font-weight="700">Top 10 Public ${esc(analysis.assetUpper)} Treasuries${esc(shockTag)}</text>
    <text x="20" y="46" fill="${muted}" font-family="Inter,sans-serif" font-size="11.5">Green: above cost · Red: underwater · Blue: cost basis undisclosed · Dashed tick: entry cost</text>
    ${bars}
    <text x="20" y="${H - 14}" fill="${muted}" font-family="Inter,sans-serif" font-size="10.5">Source: CoinGecko Public Treasury API · HHI ${analysis.hhi} (${esc(analysis.concentrationLabel)}) · Solana Pulse Desk</text>
  </svg>`;
}

export function renderSurvivalChartSvg(analysis, { dark = false } = {}) {
  const cohorts = analysis?.cohorts || [];
  const bg = dark ? '#111827' : '#ffffff';
  const ink = dark ? '#f8fafc' : '#0f172a';
  const muted = dark ? '#94a3b8' : '#475569';
  const grid = dark ? '#273549' : '#e2e8f0';

  const W = 820;
  const H = 330;
  const padL = 62;
  const padR = 32;
  const padT = 66;
  const padB = 72;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const slotW = cohorts.length ? chartW / cohorts.length : chartW;

  const yTicks = [0, 25, 50, 75, 100].map((pct) => {
    const y = padT + chartH - (pct / 100) * chartH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${grid}" stroke-dasharray="${pct === 0 ? '' : '3,3'}"/>
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="${muted}" font-family="JetBrains Mono,monospace" font-size="11">${pct}%</text>`;
  }).join('');

  const points = [];
  const cols = cohorts.map((c, i) => {
    const cx = padL + slotW * i + slotW * 0.5;
    const barW = Math.min(68, slotW * 0.48);
    const barH = (c.survivalRatePct / 100) * chartH;
    const y = padT + chartH - barH;
    points.push(`${cx.toFixed(1)},${y.toFixed(1)}`);
    const color = c.survivalRatePct >= 60 ? '#16a34a' : c.survivalRatePct >= 25 ? '#d97706' : '#dc2626';

    return `
      <g>
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, barH).toFixed(1)}" rx="6" fill="${color}" opacity="0.24" stroke="${color}" stroke-width="1.5"/>
        <circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${color}"/>
        <text x="${cx.toFixed(1)}" y="${Math.max(padT - 6, y - 10).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="JetBrains Mono,monospace" font-size="12" font-weight="700">${c.survivalRatePct.toFixed(0)}%</text>
        <text x="${cx.toFixed(1)}" y="${H - 44}" text-anchor="middle" fill="${ink}" font-family="Inter,sans-serif" font-size="11.5" font-weight="600">${esc(c.label)}</text>
        <text x="${cx.toFixed(1)}" y="${H - 28}" text-anchor="middle" fill="${muted}" font-family="JetBrains Mono,monospace" font-size="10.5">n=${c.count} · med ${esc(fmtUsd(c.medianTvlUsd))}</text>
      </g>`;
  }).join('');

  const linePath = points.length > 1
    ? `<polyline fill="none" stroke="#3aa300" stroke-width="2.5" points="${points.join(' ')}"/>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Solana Launchpad Liquidity Survival Curve">
    <rect width="${W}" height="${H}" rx="12" fill="${bg}"/>
    <text x="20" y="28" fill="${ink}" font-family="Georgia,serif" font-size="17" font-weight="700">Solana Pool Liquidity Survival by Age Cohort (Threshold: ${esc(fmtUsd(analysis.tvlThresholdUsd))} TVL)</text>
    <text x="20" y="46" fill="${muted}" font-family="Inter,sans-serif" font-size="11.5">Share of live pools retaining ≥${esc(fmtUsd(analysis.tvlThresholdUsd))} real liquidity across ${analysis.totalPools} tracked Solana pools</text>
    ${yTicks}
    ${linePath}
    ${cols}
    <text x="20" y="${H - 8}" fill="${muted}" font-family="Inter,sans-serif" font-size="10.5">Source: CoinGecko Onchain API (Solana new_pools, trending_pools, top pools) · Solana Pulse Desk</text>
  </svg>`;
}

export function renderNarrativeChartSvg(analysis, { dark = false } = {}) {
  const sectors = (analysis?.sectors || []).slice(0, 10);
  const bg = dark ? '#111827' : '#ffffff';
  const ink = dark ? '#f8fafc' : '#0f172a';
  const muted = dark ? '#94a3b8' : '#475569';
  const grid = dark ? '#273549' : '#e2e8f0';

  if (!sectors.length) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 260" width="100%"><rect width="820" height="260" rx="12" fill="${bg}"/><text x="410" y="135" text-anchor="middle" fill="${muted}" font-family="Inter,sans-serif" font-size="14">No sector data loaded.</text></svg>`;
  }

  const W = 820;
  const rowH = 34;
  const topPad = 62;
  const botPad = 40;
  const H = topPad + sectors.length * rowH + botPad;
  const leftPad = 215;
  const rightPad = 165;
  const chartW = W - leftPad - rightPad;
  const zeroX = leftPad + chartW * 0.5;
  const maxAbs = Math.max(2, ...sectors.map((s) => Math.min(50, Math.abs(s.chg24h))));

  const rows = sectors.map((s, i) => {
    const y = topPad + i * rowH;
    const clamped = Math.max(-50, Math.min(50, s.chg24h));
    const halfW = (Math.abs(clamped) / maxAbs) * (chartW * 0.48);
    const x = clamped >= 0 ? zeroX : zeroX - halfW;
    const fill = clamped >= 0 ? '#16a34a' : '#dc2626';
    const shortName = s.name.length > 26 ? `${s.name.slice(0, 24)}…` : s.name;
    return `
      <g>
        <text x="${leftPad - 10}" y="${y + 18}" text-anchor="end" fill="${ink}" font-family="Inter,sans-serif" font-size="12.5" font-weight="600">${esc(shortName)}</text>
        <rect x="${leftPad}" y="${y + 5}" width="${chartW}" height="18" rx="4" fill="${grid}" opacity="0.32"/>
        <rect x="${x.toFixed(1)}" y="${y + 5}" width="${Math.max(3, halfW).toFixed(1)}" height="18" rx="4" fill="${fill}"/>
        <text x="${leftPad + chartW + 8}" y="${y + 18}" fill="${muted}" font-family="JetBrains Mono,monospace" font-size="11.5">${esc(fmtPct(s.chg24h))} · ${esc(fmtUsd(s.mcap))}</text>
      </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Solana and Crypto Narrative Rotation 24h Chart">
    <rect width="${W}" height="${H}" rx="12" fill="${bg}"/>
    <text x="20" y="28" fill="${ink}" font-family="Georgia,serif" font-size="17" font-weight="700">24h Crypto &amp; Solana Narrative Rotation (% Market Cap Change)</text>
    <text x="20" y="46" fill="${muted}" font-family="Inter,sans-serif" font-size="11.5">Sorted by 24h sector momentum across CoinGecko live categories (capped ±50% visual scale)</text>
    <line x1="${zeroX.toFixed(1)}" y1="${topPad - 4}" x2="${zeroX.toFixed(1)}" y2="${H - botPad + 4}" stroke="${muted}" stroke-width="1.2"/>
    ${rows}
    <text x="20" y="${H - 12}" fill="${muted}" font-family="Inter,sans-serif" font-size="10.5">Source: CoinGecko /api/v3/coins/categories · Total basket ${esc(fmtUsd(analysis.totalBasketMcap))} · Solana Pulse Desk</text>
  </svg>`;
}
