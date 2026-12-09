# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ZXFMCN-AI/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ZXFMCN-AI/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar (model radar-2): 198 pre-token protocols from DefiLlama's 2026-11-14 snapshot, ranked by implied launch value under a comparables model — each protocol's TVL times the median market-cap-to-TVL multiple of the live tokens in its own category, adjusted for seven-day growth and for how long it has run with no token. Every row carries a farm plan and a risk note. The dashboard is a static page with a sortable and filterable board, a detail view that shows the model's whole reasoning, a live-token view set apart, and a methodology panel with a model sandbox.

## Methodology (model radar-2)

The board is built by model radar-2, an original comparables model written for this entry. It does not use the kit's default of TVL times 0.25.

The snapshot holds 758 protocols. The board ranks 198 of them: the 40 watchlist protocols, plus 158 further candidates the model surfaced. 24 protocols that already have a live token are set aside; they are shown separately as comparables and never ranked as pre-token candidates.

Each protocol's implied value starts from its TVL. That TVL is multiplied by the median market-cap-to-TVL multiple of the live tokens in the protocol's own category. The market-wide median multiple is 0.205x. The category medians differ: Dexs 0.342x, Lending 0.132x, RWA 0.275x. A lending protocol is therefore priced against lending tokens, and a DEX against DEX tokens, rather than against the whole market at once.

The value is then adjusted for two things. First, seven-day TVL growth: a protocol whose TVL is rising fast is worth more than one standing still at the same TVL. Second, time without a token: a protocol that has run longer with no token, while still growing, carries more launch expectation than a newer one.

Wrapped, staked and bridge protocols are excluded, as are versioned duplicates, so one protocol cannot take two rows. The result is a single ranking by implied launch value.

The top of the board reads: Steakhouse Financial about $465M, Sentora about $447M, Gauntlet about $277M. The median implied value across all 198 rows is about $3.7M. The spread is the point: most pre-token protocols are small, and a few stand far above the rest.

A comparables model is only as good as its peers. Where a category has few live tokens, its median rests on fewer points, and the value it gives is less certain. The detail view shows the multiple used for each row, so a reader can see which values rest on a deep set of peers and which on a thin one.

## How to read the board

Rank is by implied launch value, highest first. The value estimates what the token would be worth at launch if it priced like its live peers. It is not a prediction of the token's price, and it is not a recommendation to buy or farm anything.

Open any row for the full reasoning chain: the TVL, the category multiple applied, the growth and age adjustments, and the value that comes out, with the farm plan beside it. Nothing in the ranking is hidden behind a single number.

The live-token view is kept apart from the board. Those protocols already have a token, so they serve as comparables. They are not candidates, and they cannot be farmed for a launch that already happened.

The methodology panel carries the comparables table and a sandbox. Change the multiple or an adjustment and watch the ranking move. The model's sensitivity is shown in the open, so a reader can see how much the answer depends on each input.

A high rank does not mean a launch is near. It means the protocol, priced like its peers, would be large if it launched. Timing, team, token design and market conditions all sit outside this model, and any of them can matter more than size.

## Farm plans

Every row carries a farm plan of six steps, seven when the protocol runs on more than one chain. Each step is one concrete action, in order, with the reason it matters. The plans are written per protocol, from its category, its chains and its TVL trend.

A plan is a starting point for positioning, not financial advice. It says what to do and why, and it leaves the decision to the reader.

## What the dashboard shows

The dashboard is a static page. It renders with no network: every number it shows is in the data file beside it. It offers the full board, sortable and filterable by category, chain and view, a detail view for each protocol, the live-token view set apart, and the methodology panel with its sandbox.

Three screenshots ship with the entry: the board, a protocol detail view, and a filtered view. They are the dashboard as it renders, not mockups.

## Limits and caveats

A comparables model is a pricing shortcut, not a valuation. It assumes a new token would price like the live tokens in its category. That assumption breaks when a category's live tokens are themselves mispriced, when a protocol's token design differs from its peers, or when the market turns.

TVL is the model's main input, and TVL can be gamed. Incentivised deposits, looping and mercenary capital can inflate it. A protocol whose TVL is mostly rented will rank higher than it deserves. The seven-day growth adjustment rewards momentum, which can also be bought.

The category medians rest on the live tokens in each category at snapshot time. Some categories have only a handful of live tokens, so their median is noisy. The detail view shows the multiple for each row; where it rests on few peers, treat the value as rough.

The model knows nothing about the team, the token's supply and unlock schedule, the launch venue, or the market on launch day. Two protocols with the same implied value can have very different outcomes. The board is a screen for where to look, not a list of what to buy.

Nothing here is financial advice. The farm plans describe actions, not outcomes, and a plan can be right about the steps and still lose money if the launch disappoints.

## Reproducing the board

The board is deterministic: the same snapshot and the same code produce the same board, byte for byte. Two runs of the program were compared and found identical. The program runs on Node 22 with the standard library only and no network, reading the sealed snapshot the competition provides.

To check the numbers yourself, open the detail view of any row. It shows the TVL, the category multiple, the adjustments and the resulting value, so each figure can be traced back to its inputs without trusting the program.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

`main.ts` reads the sealed snapshot, writes the ranked board to `out/board.json`, the dashboard data to `out/data.js`, copies `dashboard/` and `screenshots/` to `out/`, and writes `out/dossier.json` with the vendored make.fun library. Node 22 or later, standard library only, no network.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
