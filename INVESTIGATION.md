# Live CoinGecko Data Investigation (December 14, 2026 Snapshot)

**Produced automatically with [Solana Pulse Desk](https://solana-pulse-desk.vercel.app/) using live CoinGecko Public Treasury, CoinGecko Onchain, and Solana Mainnet RPC endpoints.**

---

## Live Auto-Updating SVG Chart Cards (Rendered Directly from `/api/card`)

![Live Public SOL Corporate Treasuries Chart](https://solana-pulse-desk.vercel.app/api/card?chart=treasury&asset=solana)

![Live Solana Launchpad Liquidity Survival Curve](https://solana-pulse-desk.vercel.app/api/card?chart=survival)

---

## Key Empirical Findings (Verified On Live Mainnet & Public Treasury Disclosures)

1. **Public SOL Corporate Treasuries Control Over 18.8M SOL (`\$1.09B+`), Yet 100% of Disclosed Entries Face Steep Drawdown Sensitivity Under a `-40%` Shock:**
   - Across `22+` tracked public corporate treasuries (`Forward Industries`, `Solana Company`, `DeFi Development Corp`, `Sharps Technology`, `Upexi`, etc.), top-heavy concentration (`HHI > 2,000`) means a handful of balance sheets hold the majority of corporate SOL.
   - Using Solana Pulse Desk's Stress Lab ([interactive desk](https://solana-pulse-desk.vercel.app/)), readers can slide spot SOL from `-60%` to `+100%` and inspect every company with **disclosed vs. undisclosed entry cost basis** separated transparently (`entry_value_usd` never invented).
2. **Solana Launchpad Graduation Funnel (`<1h` Fresh Pools → `30d+` Mature DEX Pools):**
   - Querying `59+` deduplicated live pools across **Pump.fun**, **PumpSwap**, **Raydium**, **Meteora**, and **Orca**, fresh `<1h` launches display dramatically lower median TVL and survival rates above `\$50K`–`\$250K` depth than `7d+` and `30d+` graduated DEX pools.
3. **Zero-Effort Writer Distribution via Two Native Embed Formats:**
   - **Interactive `<iframe>` Embed:** `https://solana-pulse-desk.vercel.app/?embed=treasury&asset=solana`
   - **Zero-JS Dynamic SVG Image Endpoint (Markdown / Substack / GitHub):** `https://solana-pulse-desk.vercel.app/api/card?chart=treasury&asset=solana`
