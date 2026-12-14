# Solana Pulse Desk — Live Data Journalism, Treasury Risk & Launchpad Survival Studio

**Live Production Studio (Vercel + Edge CoinGecko Cache + Live `/api/card` SVG Engine):** https://solana-pulse-desk.vercel.app/  
**Live Standalone `<iframe>` Chart Embed:** https://solana-pulse-desk.vercel.app/?embed=treasury&asset=solana  
**Live Dynamic SVG Image Endpoint (for Substack / Markdown / Blogs):** `https://solana-pulse-desk.vercel.app/api/card?chart=treasury&asset=solana` ([Published Investigation](./INVESTIGATION.md))  
**GitHub Pages Mirror:** https://bryanphandhy.github.io/solana-pulse-desk/  
**Demo Video (HD, 2m 08s):** https://x.com/BryanPhanMF/status/2132376067612856493  
**Track:** CoinGecko *Long Tail* Hackathon — **Analytics, Data & Media**  
**License:** MIT · **Runtime Dependencies:** `0` (`Node >= 20`, pure ESM + zero-dependency editorial SVG chart engine) · **Tests:** `30 / 30` passing

> *"Show what the numbers mean, not just the numbers."*  
> **Solana Pulse Desk** turns live CoinGecko public treasury disclosures, Solana launchpad liquidity pools, and 785 market categories into **publish-ready data stories**: interactive **SOL/BTC/ETH Corporate Treasury Crash-Cushion Stress Testing**, **Cohort Liquidity Survival Curves** across Pump.fun / PumpSwap / Raydium / Meteora / Orca, **24h Narrative Rotation & Capital Velocity**, and **1-click Drop-In Live `<iframe>` Chart Embeds**, Substack Markdown notes, 5-post X threads, vector `.svg` charts, and raw `.csv` datasets.

---

## Live Screenshots

| Public Corporate Treasury Crash-Cushion Stress Lab | Solana Launchpad Liquidity Survival Study | 24h Narrative Rotation & Writer’s Embed Studio |
| :---: | :---: | :---: |
| ![Treasury Risk Lab](./docs/01_treasury_risk.png) | ![Launchpad Survival Curves](./docs/02_launchpad_survival.png) | ![Narrative Rotation & Embeds](./docs/03_narrative_studio.png) |

---

## Four Original, Verifiable Data-Journalism Modules

1. **Public Treasury Risk & Crash-Cushion Stress Lab (`SOL` · `BTC` · `ETH`):**
   - Pulls live corporate filings from CoinGecko (`/api/v3/companies/public_treasury/{solana|bitcoin|ethereum}` — covering **24 public SOL holders holding 18.8M+ SOL**, 181 BTC holders, and 35 ETH holders).
   - Computes exact **Average Entry Price**, **Mark-to-Market Value**, **Crash Cushion %** (how far SOL/BTC/ETH can drop before holdings fall below purchase cost), **Herfindahl-Hirschman Supply Concentration Index (HHI)**, and transparently separates **Disclosed Cost-Basis** firms from **Undisclosed Cost-Basis** firms (zero fabricated numbers, zero divide-by-zero artifacts).
   - Includes a live **Interactive Crash Stress Slider (`-60%` to `+100%`)** that recalculates underwater corporate count, PnL, and risk scores in real time!
2. **Solana Launchpad Liquidity Survival Study (Cohort Attrition Lab):**
   - Combines live Solana **`new_pools`**, **`trending_pools`**, and **top mature `pools`** from CoinGecko Onchain, deduplicates by pool address, normalizes launchpad families (`Pump.fun (Bonding)`, `PumpSwap (Graduated)`, `Raydium`, `Meteora`, `Orca`), and groups into 5 age cohorts (`<1h`, `1h–24h`, `1d–7d`, `7d–30d`, `30d+`).
   - Renders a live **Liquidity Survival Curve** with selectable survival bars (`≥ $10K`, `≥ $50K`, `≥ $250K`, `≥ $1M` real TVL), a **Launchpad Survival & Vol/TVL Efficiency Leaderboard**, and direct GeckoTerminal proof links for every pool.
3. **Solana & Crypto Narrative Rotation Tracker:**
   - Filters CoinGecko’s 785 live categories into core Solana & crypto narratives (`DeFi`, `RWA`, `AI`, `DePIN`, `Tokenized Stocks`, `AI Agents`, `Solana Meme`, `Payments`, `Liquid Staking`).
   - Measures **24h Market Cap Momentum**, **Estimated 24h Dollar Flow**, and **Capital Turnover Velocity (`24h Volume / Market Cap`)** in a diverging Financial Times–style bar chart.
4. **Writer’s Live `<iframe>` Embed & Briefing Studio:**
   - Generates real, self-updating **`<iframe>` embed snippets** (`?embed=treasury&asset=solana`, `?embed=survival`, `?embed=narrative`) for Substack, Ghost, Notion, and blogs — each embed refreshes live from CoinGecko whenever a reader opens the article!
   - Auto-writes grounded **Substack Markdown Briefings** and **5-Post X Threads (every post guaranteed `≤ 275` chars)** directly from the live loaded numbers, plus **Download `.svg`** and **Export `.csv`**.

---

## How CoinGecko API Is Used

Powered directly by **CoinGecko API & CoinGecko Onchain** with strict paced per-host queues, `localStorage` SWR caching, in-flight deduplication, and an optional browser-only CoinGecko Demo/Pro key switcher (`sessionStorage` only — zero bundled secrets):

| Desk Module | CoinGecko Endpoint | Live Purpose |
| :--- | :--- | :--- |
| **Public Treasury Risk Lab** | `GET /api/v3/companies/public_treasury/{solana\|bitcoin\|ethereum}` | Live corporate holdings, entry cost basis, current market value & supply dominance |
| **Launchpad Survival Study** | `GET /networks/solana/{new_pools\|trending_pools\|pools}` | Multi-age pool cohorts (`<1h` bonding to `30d+` mature), DEX attribution, TVL, 24h volume & traders |
| **Narrative Rotation** | `GET /api/v3/coins/categories?order=market_cap_desc` | Live sector market caps, 24h changes, 24h trading volumes & dollar-flow velocity |

---

## How Solana Is Used

- **Live Solana On-Chain Pool Cohorts:** Tracks live Pump.fun bonding curves, PumpSwap graduated pairs, Raydium CLMM/AMM, Meteora, and Orca liquidity cohorts directly from Solana mainnet DEX feeds with clickable pool verification links.
- **Public SOL Corporate Treasury Exposure:** Quantifies corporate balance-sheet ownership as a percentage of Solana total supply (`3.17%+`), HHI concentration, and crash-cushion stress scenarios across all 24 tracked public SOL treasury vehicles.
- **Live Solana Mainnet RPC Telemetry:** Queries `getEpochInfo` and `getRecentPerformanceSamples` directly from `https://api.mainnet-beta.solana.com` to display real-time Solana Epoch and live network TPS in the masthead.

---

## Quick Start (Zero Dependencies — Runs in <5 Seconds)

```bash
git clone https://github.com/bryanphandhy/solana-pulse-desk.git
cd solana-pulse-desk
cp .env.example .env   # optional — works free out-of-the-box with NO API keys!
npm run check          # syntax check + 30 deterministic unit tests
npm run dev            # opens at http://127.0.0.1:4175/
```

Requires **Node.js `>= 20.0.0`**. Zero `npm install` needed!

---

## Attribution

All corporate treasury disclosures, sector market caps, and Solana DEX pool cohorts are **Powered by [CoinGecko API](https://www.coingecko.com/en/api)**, paired with live Solana Mainnet RPC performance telemetry.
