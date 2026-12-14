import {
  fmtUsd,
  fmtNum,
  fmtPct,
  analyzeTreasuryCohort,
  analyzeLaunchpadSurvival,
  analyzeNarrativeRotation,
  generateEditorialBriefings,
  rowsToCsv,
} from './math/analytics.js';
import {
  renderTreasuryChartSvg,
  renderSurvivalChartSvg,
  renderNarrativeChartSvg,
} from './charts.js';
import {
  telemetry,
  getApiConfig,
  setApiConfig,
  fetchPublicTreasury,
  fetchCategories,
  fetchSolanaLaunchpadPools,
  fetchSolanaNetworkPulse,
} from './api/client.js';

const $ = (id) => document.getElementById(id);

const state = {
  asset: 'solana',
  stressShockPct: 0,
  tvlThresholdUsd: 50_000,
  embedWidget: 'treasury',
  rawTreasury: {},
  rawPools: null,
  rawCategories: null,
  treasuryAnalysis: null,
  survivalAnalysis: null,
  narrativeAnalysis: null,
};

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function isDark() {
  return document.documentElement.dataset.theme === 'dark';
}

function showBanner(msg, autoMs = 0) {
  const el = $('statusBanner');
  if (!el) return;
  if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
  el.textContent = msg;
  el.classList.remove('hidden');
  if (autoMs > 0) setTimeout(() => { if (el.textContent === msg) el.classList.add('hidden'); }, autoMs);
}

function updateFooter() {
  const el = $('footerTelemetry');
  if (!el) return;
  const cfg = getApiConfig();
  el.textContent = `Tier: ${cfg.tier.toUpperCase()} · Live: ${telemetry.liveCalls} · Cache: ${telemetry.cacheHits}`;
}

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text, toast) {
  try {
    await navigator.clipboard.writeText(text);
    showBanner(toast, 3000);
  } catch {
    showBanner('Copy blocked — select and copy text directly from the box.', 3500);
  }
}

// ==================== TAB 1: PUBLIC TREASURY RISK LAB ====================
async function loadTreasury(asset = state.asset) {
  state.asset = asset;
  document.querySelectorAll('.seg-btn[data-asset]').forEach((b) => {
    b.classList.toggle('active', b.dataset.asset === asset);
  });

  if (!state.rawTreasury[asset]) {
    $('treasuryHeadline').textContent = `Loading live CoinGecko public ${asset.toUpperCase()} treasury filings…`;
    const res = await fetchPublicTreasury(asset);
    updateFooter();
    if (!res.ok || !res.data) {
      showBanner(res.error || 'Could not reach CoinGecko Treasury API — please wait a moment.');
      return;
    }
    state.rawTreasury[asset] = res.data;
    if (res.stale) showBanner('Showing cached CoinGecko treasury data while public API cools down.', 4500);
  }
  renderTreasury();
}

function renderTreasury() {
  const raw = state.rawTreasury[state.asset];
  if (!raw) return;
  const analysis = analyzeTreasuryCohort({
    asset: state.asset,
    companies: raw.companies || [],
    totalHoldings: raw.total_holdings,
    totalValueUsd: raw.total_value_usd,
    marketCapDominance: raw.market_cap_dominance,
    stressShockPct: state.stressShockPct,
  });
  state.treasuryAnalysis = analysis;

  $('treasuryHeadline').textContent = analysis.headline;
  $('treasuryInsight').textContent = analysis.insight;

  $('treasuryKpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-lbl">Tracked Corporate Holdings</div>
      <div class="kpi-val mono">${fmtNum(analysis.totalHoldings, 0)} ${analysis.assetUpper}</div>
      <div class="kpi-sub">${analysis.companyCount} public firms · ${analysis.marketCapDominance.toFixed(2)}% supply</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Stressed Treasury Value</div>
      <div class="kpi-val mono">${fmtUsd(analysis.totalStressedUsd)}</div>
      <div class="kpi-sub">Implied ${analysis.assetUpper} @ ${fmtUsd(analysis.stressedSpotUsd)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Underwater (Disclosed Cost)</div>
      <div class="kpi-val mono">${analysis.underwaterCount} / ${analysis.disclosedCount}</div>
      <div class="kpi-sub">${analysis.aggregateDisclosedPnlPct !== null ? `Agg PnL: ${fmtPct(analysis.aggregateDisclosedPnlPct)}` : 'Cost basis undisclosed'}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Concentration (HHI)</div>
      <div class="kpi-val mono">${analysis.hhi}</div>
      <div class="kpi-sub">${esc(analysis.concentrationLabel)} · Top-3: ${analysis.top3SharePct.toFixed(1)}%</div>
    </div>
  `;

  $('treasuryChartHost').innerHTML = renderTreasuryChartSvg(analysis, { dark: isDark() });

  $('treasuryTableBody').innerHTML = analysis.rows.slice(0, 25).map((r) => {
    const tone = r.riskScore >= 65 ? 'danger' : r.riskScore >= 40 ? 'warn' : 'safe';
    return `<tr>
      <td><strong>${esc(r.name)}</strong> <span class="muted-small">(${esc(r.country)})</span></td>
      <td class="mono">${esc(r.symbol)}</td>
      <td class="num mono">${fmtNum(r.holdings, 0)}</td>
      <td class="num mono">${fmtUsd(r.stressedUsd)}</td>
      <td class="num mono">${r.hasCostBasis ? fmtUsd(r.avgEntryPrice) : '<span class="muted-small">Undisclosed</span>'}</td>
      <td class="num mono">${r.hasCostBasis ? fmtPct(r.crashCushionPct) : '—'}</td>
      <td class="num mono" style="color:${r.hasCostBasis ? (r.pnlPct >= 0 ? 'var(--safe-ink)' : 'var(--danger-ink)') : 'var(--text-muted)'};">${r.hasCostBasis ? fmtPct(r.pnlPct) : '—'}</td>
      <td class="num"><span class="pill ${tone}">${r.riskScore}/100</span></td>
    </tr>`;
  }).join('');

  refreshStudioPanel();
}

// ==================== TAB 2: LAUNCHPAD SURVIVAL STUDY ====================
async function loadSurvival() {
  if (!state.rawPools) {
    $('survivalHeadline').textContent = 'Pulling live Solana new, trending, and mature DEX pools from CoinGecko Onchain…';
    const res = await fetchSolanaLaunchpadPools();
    updateFooter();
    if (!res.ok) {
      showBanner('CoinGecko Onchain pools temporarily cooling down — please retry shortly.');
      return;
    }
    state.rawPools = res;
  }
  renderSurvival();
}

function renderSurvival() {
  if (!state.rawPools) return;
  const analysis = analyzeLaunchpadSurvival({
    newPools: state.rawPools.newPools,
    trendingPools: state.rawPools.trendingPools,
    topPools: state.rawPools.topPools,
    tvlThresholdUsd: state.tvlThresholdUsd,
  });
  state.survivalAnalysis = analysis;

  $('survivalHeadline').textContent = analysis.headline;
  $('survivalInsight').textContent = analysis.insight;

  $('survivalKpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-lbl">Tracked Unique Solana Pools</div>
      <div class="kpi-val mono">${analysis.totalPools}</div>
      <div class="kpi-sub">New + Trending + Mature feeds</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Cleared Survival Bar</div>
      <div class="kpi-val mono">${analysis.overallSurvivalPct.toFixed(1)}%</div>
      <div class="kpi-sub">${analysis.totalSurvived} pools ≥ ${fmtUsd(analysis.tvlThresholdUsd)} TVL</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Fresh Launches (&lt;1h)</div>
      <div class="kpi-val mono">${analysis.cohorts[0].survivalRatePct.toFixed(0)}%</div>
      <div class="kpi-sub">n=${analysis.cohorts[0].count} · med ${fmtUsd(analysis.cohorts[0].medianTvlUsd)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Mature Pools (30d+)</div>
      <div class="kpi-val mono">${analysis.cohorts[4].survivalRatePct.toFixed(0)}%</div>
      <div class="kpi-sub">n=${analysis.cohorts[4].count} · med ${fmtUsd(analysis.cohorts[4].medianTvlUsd)}</div>
    </div>
  `;

  $('survivalChartHost').innerHTML = renderSurvivalChartSvg(analysis, { dark: isDark() });

  $('dexTableBody').innerHTML = analysis.byLaunchpad.map((d) => {
    const tone = d.survivalRatePct >= 60 ? 'safe' : d.survivalRatePct >= 25 ? 'warn' : 'danger';
    return `<tr>
      <td><strong>${esc(d.launchpad)}</strong></td>
      <td class="num mono">${d.count}</td>
      <td class="num"><span class="pill ${tone}">${d.survivalRatePct.toFixed(0)}%</span></td>
      <td class="num mono">${fmtUsd(d.medianTvlUsd)}</td>
      <td class="num mono">${fmtUsd(d.totalVol24hUsd)}</td>
      <td class="num mono">${d.volToTvl.toFixed(2)}×</td>
    </tr>`;
  }).join('');

  $('poolSampleBody').innerHTML = analysis.pools.slice(0, 12).map((p) => {
    const tone = p.survivedTvl ? 'safe' : 'danger';
    return `<tr>
      <td><a href="https://www.geckoterminal.com/solana/pools/${encodeURIComponent(p.address)}" target="_blank" rel="noopener" style="color:var(--text);font-weight:600;text-decoration:none;">${esc(p.name)} ↗</a></td>
      <td>${esc(p.launchpad)}</td>
      <td class="num mono">${p.tvlUsd > 0 ? fmtUsd(p.tvlUsd) : 'Bonding'}</td>
      <td class="num mono">${fmtUsd(p.vol24h)}</td>
      <td class="num"><span class="pill ${tone}">${p.survivedTvl ? 'Survived' : 'Thin'}</span></td>
    </tr>`;
  }).join('');

  refreshStudioPanel();
}

// ==================== TAB 3: NARRATIVE ROTATION ====================
async function loadNarrative() {
  if (!state.rawCategories) {
    $('narrativeHeadline').textContent = 'Loading live CoinGecko sector categories…';
    const res = await fetchCategories();
    updateFooter();
    if (!res.ok || !Array.isArray(res.data)) {
      showBanner(res.error || 'Could not reach CoinGecko Categories API — please wait a few seconds.');
      return;
    }
    state.rawCategories = res.data;
  }
  renderNarrative();
}

function renderNarrative() {
  if (!state.rawCategories) return;
  const analysis = analyzeNarrativeRotation(state.rawCategories);
  state.narrativeAnalysis = analysis;

  $('narrativeHeadline').textContent = analysis.headline;
  $('narrativeInsight').textContent = analysis.insight;

  $('narrativeKpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-lbl">Core Narrative Basket</div>
      <div class="kpi-val mono">${fmtUsd(analysis.totalBasketMcap)}</div>
      <div class="kpi-sub">${analysis.sectorCount} live sectors tracked</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">24h Rotation Leader</div>
      <div class="kpi-val">${esc(analysis.leader?.name || '—')}</div>
      <div class="kpi-sub mono">${fmtPct(analysis.leader?.chg24h || 0)} · ${fmtUsd(analysis.leader?.mcap || 0)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">Highest Capital Velocity</div>
      <div class="kpi-val">${esc(analysis.hottestVelocity?.name || '—')}</div>
      <div class="kpi-sub mono">${(analysis.hottestVelocity?.turnoverPct || 0).toFixed(1)}% vol/mcap</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-lbl">24h Laggard</div>
      <div class="kpi-val">${esc(analysis.laggard?.name || '—')}</div>
      <div class="kpi-sub mono">${fmtPct(analysis.laggard?.chg24h || 0)}</div>
    </div>
  `;

  $('narrativeChartHost').innerHTML = renderNarrativeChartSvg(analysis, { dark: isDark() });

  $('narrativeTableBody').innerHTML = analysis.sectors.map((s) => `
    <tr>
      <td><strong>${esc(s.name)}</strong></td>
      <td class="num mono">${fmtUsd(s.mcap)}</td>
      <td class="num mono" style="color:${s.chg24h >= 0 ? 'var(--safe-ink)' : 'var(--danger-ink)'};">${fmtPct(s.chg24h)}</td>
      <td class="num mono" style="color:${s.flowUsd24h >= 0 ? 'var(--safe-ink)' : 'var(--danger-ink)'};">${fmtUsd(s.flowUsd24h)}</td>
      <td class="num mono">${fmtUsd(s.vol24h)}</td>
      <td class="num mono">${s.turnoverPct.toFixed(1)}%</td>
    </tr>
  `).join('');

  refreshStudioPanel();
}

// ==================== TAB 4: WRITER'S EMBED & BRIEFING STUDIO ====================
function refreshStudioPanel() {
  const baseUrl = `${location.origin}${location.pathname}`;
  const ed = generateEditorialBriefings({
    treasury: state.treasuryAnalysis,
    survival: state.survivalAnalysis,
    narrative: state.narrativeAnalysis,
    embedBaseUrl: baseUrl.startsWith('http') ? baseUrl : 'https://bryanphandhy.github.io/solana-pulse-desk/',
  });

  if ($('markdownDraft')) $('markdownDraft').value = ed.markdown;
  if ($('threadDraft')) $('threadDraft').value = ed.xThread.join('\n\n');
  if ($('embedCodeBox')) $('embedCodeBox').value = ed.embeds[state.embedWidget] || ed.embeds.treasury;

  const extra = state.embedWidget === 'treasury' ? `&asset=${state.asset}` : '';
  if ($('btnOpenEmbedStandalone')) {
    $('btnOpenEmbedStandalone').href = `./?embed=${encodeURIComponent(state.embedWidget)}${extra}`;
  }

  const host = $('embedPreviewHost');
  if (host) {
    if (state.embedWidget === 'treasury' && state.treasuryAnalysis) {
      host.innerHTML = renderTreasuryChartSvg(state.treasuryAnalysis, { dark: isDark() });
    } else if (state.embedWidget === 'survival' && state.survivalAnalysis) {
      host.innerHTML = renderSurvivalChartSvg(state.survivalAnalysis, { dark: isDark() });
    } else if (state.embedWidget === 'narrative' && state.narrativeAnalysis) {
      host.innerHTML = renderNarrativeChartSvg(state.narrativeAnalysis, { dark: isDark() });
    } else {
      host.innerHTML = `<div class="muted-small">Loading ${esc(state.embedWidget)} live data for preview…</div>`;
    }
  }
}

function setActiveTab(tab) {
  document.querySelectorAll('.desk-tab').forEach((b) => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('.desk-panel').forEach((p) => {
    p.classList.toggle('active', p.id === `panel-${tab}`);
  });
  if (tab === 'treasury') loadTreasury(state.asset);
  if (tab === 'survival') loadSurvival();
  if (tab === 'narrative') loadNarrative();
  if (tab === 'studio') {
    refreshStudioPanel();
    if (!state.survivalAnalysis) loadSurvival();
    if (!state.narrativeAnalysis) loadNarrative();
  }
}

// ==================== STANDALONE LIVE EMBED MODE (?embed=...) ====================
async function runEmbedMode(widget, asset) {
  $('mainApp').classList.add('hidden');
  const root = $('embedRoot');
  root.classList.remove('hidden');
  root.innerHTML = `<div class="muted-small">Loading live CoinGecko chart (${esc(widget)})…</div>`;

  if (widget === 'survival') {
    const raw = await fetchSolanaLaunchpadPools();
    const analysis = analyzeLaunchpadSurvival({ newPools: raw.newPools, trendingPools: raw.trendingPools, topPools: raw.topPools, tvlThresholdUsd: 50_000 });
    root.innerHTML = renderSurvivalChartSvg(analysis, { dark: isDark() });
  } else if (widget === 'narrative') {
    const res = await fetchCategories();
    const analysis = analyzeNarrativeRotation(res.ok ? res.data : []);
    root.innerHTML = renderNarrativeChartSvg(analysis, { dark: isDark() });
  } else {
    const res = await fetchPublicTreasury(asset || 'solana');
    const raw = res.ok ? res.data : { companies: [] };
    const analysis = analyzeTreasuryCohort({ asset: asset || 'solana', companies: raw.companies || [], totalHoldings: raw.total_holdings, totalValueUsd: raw.total_value_usd, marketCapDominance: raw.market_cap_dominance });
    root.innerHTML = renderTreasuryChartSvg(analysis, { dark: isDark() });
  }
}

function bindEvents() {
  document.querySelectorAll('.desk-tab').forEach((b) => b.addEventListener('click', () => setActiveTab(b.dataset.tab)));

  document.querySelectorAll('.seg-btn[data-asset]').forEach((b) => {
    b.addEventListener('click', () => loadTreasury(b.dataset.asset));
  });

  $('stressSlider').addEventListener('input', (e) => {
    state.stressShockPct = Number(e.target.value);
    $('stressLabel').textContent = state.stressShockPct === 0 ? '0% (Live Spot)' : `${fmtPct(state.stressShockPct)} Stress`;
    renderTreasury();
  });

  document.querySelectorAll('.thresh-btn').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.thresh-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      state.tvlThresholdUsd = Number(b.dataset.tvl);
      renderSurvival();
    });
  });

  document.querySelectorAll('.embed-pick').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.embed-pick').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      state.embedWidget = b.dataset.embed;
      if (state.embedWidget === 'survival' && !state.survivalAnalysis) loadSurvival();
      if (state.embedWidget === 'narrative' && !state.narrativeAnalysis) loadNarrative();
      refreshStudioPanel();
    });
  });

  $('btnDownloadTreasurySvg').addEventListener('click', () => {
    if (state.treasuryAnalysis) downloadBlob(`solana_pulse_treasury_${state.asset}.svg`, renderTreasuryChartSvg(state.treasuryAnalysis, { dark: isDark() }), 'image/svg+xml');
  });
  $('btnExportTreasuryCsv').addEventListener('click', () => {
    if (!state.treasuryAnalysis) return;
    const csv = rowsToCsv(
      ['Company', 'Symbol', 'Country', 'Holdings', 'StressedUSD', 'AvgEntryUSD', 'CrashCushionPct', 'PnLPct', 'RiskScore'],
      state.treasuryAnalysis.rows.map((r) => [r.name, r.symbol, r.country, r.holdings, r.stressedUsd.toFixed(2), r.hasCostBasis ? r.avgEntryPrice.toFixed(2) : '', r.hasCostBasis ? r.crashCushionPct.toFixed(2) : '', r.hasCostBasis ? r.pnlPct.toFixed(2) : '', r.riskScore])
    );
    downloadBlob(`solana_pulse_treasury_${state.asset}.csv`, csv, 'text/csv');
  });

  $('btnDownloadSurvivalSvg').addEventListener('click', () => {
    if (state.survivalAnalysis) downloadBlob('solana_pulse_launchpad_survival.svg', renderSurvivalChartSvg(state.survivalAnalysis, { dark: isDark() }), 'image/svg+xml');
  });
  $('btnExportSurvivalCsv').addEventListener('click', () => {
    if (!state.survivalAnalysis) return;
    const csv = rowsToCsv(
      ['Address', 'Name', 'Launchpad', 'Cohort', 'TVL_USD', 'Vol24h_USD', 'Survived'],
      state.survivalAnalysis.pools.map((p) => [p.address, p.name, p.launchpad, p.cohort, p.tvlUsd.toFixed(2), p.vol24h.toFixed(2), p.survivedTvl])
    );
    downloadBlob('solana_pulse_launchpad_survival.csv', csv, 'text/csv');
  });

  $('btnDownloadNarrativeSvg').addEventListener('click', () => {
    if (state.narrativeAnalysis) downloadBlob('solana_pulse_narrative_rotation.svg', renderNarrativeChartSvg(state.narrativeAnalysis, { dark: isDark() }), 'image/svg+xml');
  });
  $('btnExportNarrativeCsv').addEventListener('click', () => {
    if (!state.narrativeAnalysis) return;
    const csv = rowsToCsv(
      ['Sector', 'MarketCapUSD', 'Change24hPct', 'EstFlow24hUSD', 'Vol24hUSD', 'TurnoverPct'],
      state.narrativeAnalysis.sectors.map((s) => [s.name, s.mcap.toFixed(0), s.chg24h.toFixed(2), s.flowUsd24h.toFixed(0), s.vol24h.toFixed(0), s.turnoverPct.toFixed(2)])
    );
    downloadBlob('solana_pulse_narrative_rotation.csv', csv, 'text/csv');
  });

  $('btnCopyEmbedCode').addEventListener('click', () => copyText($('embedCodeBox').value, 'Copied live <iframe> embed snippet!'));
  $('btnCopyMarkdown').addEventListener('click', () => copyText($('markdownDraft').value, 'Copied Substack Markdown briefing!'));
  $('btnCopyThread').addEventListener('click', () => copyText($('threadDraft').value, 'Copied 5-post X thread!'));

  $('btnTheme').addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    $('btnTheme').textContent = next === 'dark' ? '☀️' : '🌙';
    renderTreasury();
    renderSurvival();
    renderNarrative();
  });

  $('btnApiModal').addEventListener('click', () => {
    const cfg = getApiConfig();
    $('cgTierInput').value = cfg.tier;
    $('cgKeyInput').value = cfg.key;
    $('apiModal').classList.remove('hidden');
  });
  $('btnCloseApiModal').addEventListener('click', () => $('apiModal').classList.add('hidden'));
  $('btnSaveApiKey').addEventListener('click', () => {
    setApiConfig($('cgKeyInput').value, $('cgTierInput').value);
    state.rawTreasury = {};
    state.rawCategories = null;
    $('apiModal').classList.add('hidden');
    updateFooter();
    showBanner('Saved CoinGecko API session settings.', 3000);
    loadTreasury(state.asset);
  });
  $('btnClearApiKey').addEventListener('click', () => {
    setApiConfig('', 'public');
    $('cgKeyInput').value = '';
    $('cgTierInput').value = 'public';
    $('apiModal').classList.add('hidden');
    updateFooter();
    showBanner('Reset to Free Public CoinGecko API.', 3000);
  });
}

async function loadNetworkPulse() {
  const res = await fetchSolanaNetworkPulse();
  if (res.ok && res.data?.epoch) {
    $('solanaPulsePill').textContent = `Solana Epoch ${res.data.epoch}${res.data.tps ? ` · ${fmtNum(res.data.tps)} TPS` : ''}`;
  }
}

const sp = new URLSearchParams(location.search);
if (sp.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

if (sp.get('embed')) {
  runEmbedMode(sp.get('embed'), sp.get('asset') || 'solana');
} else {
  bindEvents();
  loadNetworkPulse();
  loadTreasury('solana');
}
