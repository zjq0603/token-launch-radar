// Token Launch Radar — the valuation model (model version radar-2).
//
// One sealed DefiLlama snapshot in, one ranked board out. The board ranks every protocol that
// records no token yet by the market value its launch would plausibly carry if it issued a token
// today at the terms the market already pays its tokenised peers. Nothing is hand-picked: no
// protocol name is special-cased anywhere in this file, and every figure on the board is derived
// from the snapshot's own ten fields per protocol.
//
// THE MODEL
//   implied_value = TVL x peer_multiple x momentum x maturity
//
//   peer_multiple  What the market pays for one dollar of TVL in this protocol's line of work.
//                  For every category, take the tokenised protocols in the snapshot that report
//                  both a market cap and a TVL, and form market_cap / TVL for each. The category
//                  figure is the median of those ratios, shrunk toward the market-wide median by
//                  the peer count (weight 4): a category with fifteen traded peers mostly speaks
//                  for itself; a category with one peer is mostly the market's average. The
//                  result is clamped to [0.03, 2.00] so one wild peer cannot mint a fantasy.
//   momentum       Seven-day TVL growth, clamped to [-40%, +60%], at half weight:
//                  1 + clamp(change_7d) / 100 x 0.5, so the factor runs 0.80 to 1.30. A protocol
//                  gathering deposits into a launch is worth more than one leaking them; a
//                  protocol whose growth DefiLlama does not report is scored neutral (1.00),
//                  never punished for a missing field.
//   maturity       How long the protocol has run with no token, from listed_at to the snapshot's
//                  as_of: 0.75 + 0.25 x min(age_days, 1095) / 1095. A protocol that has held real
//                  TVL for years without issuing has survived cycles a two-week-old pool has not;
//                  three years earns the full factor. An unreported listing date scores 0.85, the
//                  middle of the range.
//
// THE BOARD
//   Every watchlist slug is on the board (the floor), and below the floor the board carries every
//   other pre-token protocol in the snapshot that passes the same product screen the watchlist
//   itself applies: no exchange front-ends (category CEX), no versioned pools of another protocol
//   (a name ending in V2, 2.0 and the like), and no wrapped, staked or bridged product of a token
//   that already trades (the Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking,
//   Restaked BTC, Anchor BTC and Stablecoin Wrapper categories, names carrying the whole words
//   wrapped, staked or staking, and names opening with an exchange's name). What is left is a protocol that could
//   still issue a first token of its own. Protocols whose token already trades are never ranked:
//   the dashboard shows the largest of them apart, at the market's own values, for scale.
//
// THE FARM PLAN
//   Each row's plan is written from its own record — category, first chain, TVL tier and tokenless
//   age — as six steps, and every step states what it costs and how long it takes. Capital tiers
//   and gas budgets are the model's, stated here and on the page: a position large enough to be a
//   real user of the protocol, never a sybil script's dust.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it and the board's rows carry it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the dashboard's Already trading view carries, by market cap. */
export const LIVE_ROWS = 24;

/** The model's constants, stated on the dashboard so a reader can recompute any row. */
export interface ModelConstants {
  shrink_weight: number;
  multiple_min: number;
  multiple_max: number;
  growth_floor_pct: number;
  growth_cap_pct: number;
  growth_weight: number;
  maturity_base: number;
  maturity_span: number;
  maturity_days: number;
  unknown_age_factor: number;
}

export const MODEL: ModelConstants = {
  shrink_weight: 4,
  multiple_min: 0.03,
  multiple_max: 2.0,
  growth_floor_pct: -40,
  growth_cap_pct: 60,
  growth_weight: 0.5,
  maturity_base: 0.75,
  maturity_span: 0.25,
  maturity_days: 1095,
  unknown_age_factor: 0.85,
};

/** One category's peer evidence: how many traded peers, and the multiple they support. */
export interface PeerStat {
  category: string;
  peers: number;
  median_ratio: number | null;
  multiple: number;
  basis: 'category' | 'global';
}

/** The peer table the model prices from: one entry per category, plus the market-wide figure. */
export interface PeerTable {
  global_median: number;
  global_peers: number;
  by_category: Map<string, PeerStat>;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  segment: 'watchlist' | 'early';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    version: string;
    peer_multiple: number;
    peer_count: number;
    peer_basis: 'category' | 'global';
    momentum_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's view of one board row: the row itself, farm plan included. */
export interface RadarRow extends BoardRow {}

/** A live-token protocol: it already trades, so the page shows the market's value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** Everything the dashboard renders, written beside the page as data.js. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  model: ModelConstants;
  scanned: number;
  pre_token: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  board_implied_total_usd: number;
  peers: { category: string; peers: number; median_ratio: number | null; multiple: number; basis: string }[];
  global_peer_median: number;
  global_peer_count: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A whole day count from `listedAt` to `asOf`, clamped at zero; null when a date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all: no market cap, no CoinGecko id, no symbol. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whole words that mark a wrapped or staked product of a token that already trades. */
const PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;

/**
 * Categories that are products of an underlying traded token, not protocols awaiting a first one:
 * the watchlist's own excluded categories (Bridge, Canonical Bridge, Liquid Staking, Liquid
 * Restaking, Restaked BTC), plus the anchored and wrapped single-asset products of the same kind.
 * This is the screen that keeps a wrapped bitcoin or a bridged stablecoin — assets whose token
 * already trades elsewhere — off a board of protocols that could still issue a first token.
 */
const PRODUCT_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'Anchor BTC',
  'Stablecoin Wrapper',
]);

/** Exchange names a product may open with (the watchlist's own screen). */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/**
 * Whether a pre-token protocol could still issue a first token of its own: not an exchange
 * front-end, not a versioned pool, and not a wrapped, staked or bridged product of a traded token.
 * The watchlist applies this screen above the floor; the board applies it below the floor too.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category === 'CEX') return false;
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name) || PRODUCT_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((x) => p.name === x || p.name.startsWith(`${x} `))) return false;
  return true;
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * The peer table: for each category, the market cap / TVL ratios of its tokenised protocols that
 * report both figures, their median, and the multiple the model uses — the category median shrunk
 * toward the market-wide median by the peer count, then clamped. Categories with no usable peer
 * price at the market-wide median and say so (basis 'global').
 */
export function peerTable(snapshot: Snapshot, model: ModelConstants = MODEL): PeerTable {
  const ratiosByCategory = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    const ratio = p.mcap_usd / p.tvl_usd;
    all.push(ratio);
    const key = p.category ?? 'Uncategorised';
    const list = ratiosByCategory.get(key);
    if (list === undefined) ratiosByCategory.set(key, [ratio]);
    else list.push(ratio);
  }
  const globalMedian = all.length > 0 ? median(all) : 0.2;
  const clampMultiple = (n: number): number => Math.min(model.multiple_max, Math.max(model.multiple_min, n));
  const byCategory = new Map<string, PeerStat>();
  const categories = new Set<string>();
  for (const p of snapshot.protocols) categories.add(p.category ?? 'Uncategorised');
  for (const category of categories) {
    const ratios = ratiosByCategory.get(category) ?? [];
    if (ratios.length === 0) {
      byCategory.set(category, { category, peers: 0, median_ratio: null, multiple: clampMultiple(globalMedian), basis: 'global' });
      continue;
    }
    const med = median(ratios);
    const shrunk = (ratios.length * med + model.shrink_weight * globalMedian) / (ratios.length + model.shrink_weight);
    byCategory.set(category, { category, peers: ratios.length, median_ratio: round4(med), multiple: clampMultiple(shrunk), basis: 'category' });
  }
  return { global_median: globalMedian, global_peers: all.length, by_category: byCategory };
}

/** One protocol's three factors and its implied value under the model. */
export interface Scored {
  implied: number;
  peerMultiple: number;
  peerCount: number;
  peerBasis: 'category' | 'global';
  momentumMult: number;
  maturityMult: number;
  age: number | null;
}

/** Score one protocol: TVL x peer multiple x momentum x maturity, every factor from its record. */
export function impliedValue(p: SnapshotProtocol, asOf: string, peers: PeerTable, model: ModelConstants = MODEL): Scored {
  const stat = peers.by_category.get(p.category ?? 'Uncategorised')!;
  const growthPct = p.change_7d === null ? null : Math.min(model.growth_cap_pct, Math.max(model.growth_floor_pct, p.change_7d));
  const momentumMult = growthPct === null ? 1 : 1 + (growthPct / 100) * model.growth_weight;
  const age = ageDays(asOf, p.listed_at);
  const maturityMult =
    age === null
      ? model.unknown_age_factor
      : model.maturity_base + (Math.min(age, model.maturity_days) / model.maturity_days) * model.maturity_span;
  const implied = Math.max(1, Math.round(p.tvl_usd * stat.multiple * momentumMult * maturityMult));
  return {
    implied,
    peerMultiple: stat.multiple,
    peerCount: stat.peers,
    peerBasis: stat.basis,
    momentumMult,
    maturityMult,
    age,
  };
}

/** The first chain a protocol names, or a neutral phrase when it names none. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Whether the chain is Ethereum mainnet, where gas is priced in tens of dollars, not cents. */
function isMainnet(chain: string): boolean {
  return chain === 'Ethereum';
}

/** The capital one farm position needs, from the protocol's own TVL: real-user size, not dust. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 500;
  if (p.tvl_usd >= 250_000_000) return 250;
  if (p.tvl_usd >= 50_000_000) return 150;
  if (p.tvl_usd >= 10_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's tokenless age: younger protocols get a longer window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 540) return 45;
  return 30;
}

/** The plan's shape for a category: the core deposit, the second qualifying act, the weekly act. */
interface PlanShape {
  open: (name: string, chain: string, capital: number) => string;
  second: (name: string, chain: string, capital: number) => string;
  weekly: string;
}

const PLAN_SHAPES: { match: string[]; shape: PlanShape }[] = [
  {
    match: ['lending', 'cdp', 'collateral', 'uncol'],
    shape: {
      open: (n, c, k) => `Supply $${k} of USDC to ${n} on ${c} so the wallet shows a real lending position, not a dust balance.`,
      second: (n, c, k) => `Borrow about $${Math.round(k / 3)} of a second asset against the supply, then repay it a week later, so the wallet has both a supply and a borrow history.`,
      weekly: 'adjust the supply once, or repay and re-borrow a small part of the loan',
    },
  },
  {
    match: ['dex'],
    shape: {
      open: (n, c, k) => `Provide $${k} split between USDC and the pool's paired asset in ${n}'s main pool on ${c}, and keep the LP position open.`,
      second: (n, c, k) => `Make two swaps of about $${Math.round(k / 4)} each through ${n} on different days, so the wallet carries genuine trade volume as well as liquidity.`,
      weekly: 'make one swap, or add and remove a small slice of the liquidity',
    },
  },
  {
    match: ['deriv', 'perpetual', 'interest rate'],
    shape: {
      open: (n, c, k) => `Deposit $${k} of USDC as margin on ${n} and open one small hedged position, long and short the same asset in equal size.`,
      second: (n) => `Close and reopen the hedge once at a different size, so the account shows more than a single one-off trade.`,
      weekly: 'roll the hedge once, keeping the two legs equal so the market risk stays near zero',
    },
  },
  {
    match: ['bridge'],
    shape: {
      open: (n, c, k) => `Bridge $${k} of USDC from Ethereum to ${c} through ${n}, then hold the bridged funds in a wallet on the far side.`,
      second: (n, c, k) => `Bridge about $${Math.round(k / 2)} back a week later, or bridge a second route the protocol offers, so the wallet has crossings in both directions.`,
      weekly: 'make one small crossing, or spend the bridged funds in one destination app',
    },
  },
  {
    match: ['rwa'],
    shape: {
      open: (n, c, k) => `Complete ${n}'s onboarding or allowlist step if it asks for one, then mint or buy $${k} of its yield asset on ${c}.`,
      second: (n) => `Hold the asset through one full yield or distribution cycle, so the wallet is on record as a holder, not a flipper.`,
      weekly: 'check the position and its yield once, and add a small top-up in one week of the month',
    },
  },
  {
    match: ['curator', 'allocator', 'liquidity manager'],
    shape: {
      open: (n, c, k) => `Deposit $${k} of USDC into a ${n} vault on ${c} — pick the vault the curator itself runs, not a third-party copy.`,
      second: (n, c, k) => `Split a second $${Math.round(k / 2)} into a different ${n} vault, so the wallet holds more than one curated strategy.`,
      weekly: 'review the vault allocation once, and move a small slice if the curator rebalances',
    },
  },
  {
    match: ['yield', 'farm'],
    shape: {
      open: (n, c, k) => `Deposit $${k} of USDC into ${n}'s main vault or pool on ${c} and keep the vault shares in the wallet.`,
      second: (n) => `Harvest or compound the yield once, so the wallet shows an active farmer's history and not a parked deposit.`,
      weekly: 'compound the yield once, or add a small top-up deposit',
    },
  },
  {
    match: ['basis'],
    shape: {
      open: (n, c, k) => `Deposit $${k} of USDC into ${n}'s basis strategy on ${c} and keep the strategy shares.`,
      second: (n) => `Add a second, smaller deposit in a later week, so the wallet's history spans more than one funding cycle.`,
      weekly: "check the strategy's funding rate once and leave the position untouched",
    },
  },
  {
    match: ['prediction'],
    shape: {
      open: (n, c, k) => `Fund the account with $${k} and take a position in two different markets on ${n}, sized so a total loss is affordable.`,
      second: (n) => `Settle or close one position and open another, so the account shows completed trades and not one abandoned bet.`,
      weekly: 'trade one market, small, and record the outcome in the farm log',
    },
  },
  {
    match: ['chain'],
    shape: {
      open: (n, c, k) => `Bridge $${k} of USDC onto the chain and make the first transactions in ${n}'s own apps: a swap, a name or a native dapp deposit.`,
      second: (n) => `Use two more of the chain's native apps in the same week, so the wallet looks like a resident, not a passer-by.`,
      weekly: 'make two or three ordinary transactions in the chain\'s own apps',
    },
  },
  {
    match: ['payment', 'card'],
    shape: {
      open: (n, c, k) => `Open the account, complete its verification if it asks, and load $${k} so the wallet can spend through ${n}.`,
      second: (n) => `Make three ordinary payments or transfers across two weeks, the way a real user of the product would.`,
      weekly: 'make one payment or transfer, and keep a small working balance',
    },
  },
  {
    match: ['insurance'],
    shape: {
      open: (n, c, k) => `Buy about $${k} of cover from ${n} on ${c} for a position you actually hold, for at least one full cover period.`,
      second: (n, c, k) => `Stake about $${Math.round(k / 3)} on the underwriting side as well if ${n} offers it, so the wallet appears on both sides of the pool.`,
      weekly: 'check the cover and the pool once, and renew before the period lapses',
    },
  },
];

const DEFAULT_SHAPE: PlanShape = {
  open: (n, c, k) => `Deposit $${k} of USDC into ${n} on ${c} through its own app and keep the position open.`,
  second: (n) => `Make one more qualifying action a week later — a second deposit, a vote or a product action ${n} counts — so the wallet's history is not a single touch.`,
  weekly: 'make one qualifying action, such as a deposit, a swap or a vote',
};

/** The plan shape a category earns: the first shape whose words appear in the category's name. */
function shapeFor(category: string | null): PlanShape {
  const c = (category ?? '').toLowerCase();
  for (const entry of PLAN_SHAPES) if (entry.match.some((m) => c.includes(m))) return entry.shape;
  return DEFAULT_SHAPE;
}

/**
 * A protocol's farm plan: six steps written from its own record. Each step is one string carrying
 * the action, its cost and its time, within the gate's 20 to 600 characters. The plan a board row
 * carries is the plan the dashboard's detail view shows: one source, two renderings.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const shape = shapeFor(p.category);
  const mainnet = isMainnet(chain);
  const gasOpen = mainnet ? 'about $25 of ETH for gas on Ethereum' : `about $3 of gas on ${chain}`;
  const gasWeek = mainnet ? 'about $12 of gas' : 'about $1 of gas';
  const steps = [
    `Set up one fresh wallet for this farm and fund it on ${chain} with the position capital plus gas money; keep its seed phrase offline and never farm from a wallet that holds unrelated savings. Cost: ${gasOpen} to fund and open. Time: 10 minutes.`,
    `${shape.open(p.name, chain, capital)} Cost: $${capital} of position capital plus ${gasOpen}. Time: 15 minutes to set up.`,
    `${shape.second(p.name, chain, capital)} Cost: ${gasWeek} in transaction fees. Time: 10 minutes, in the second week.`,
    `Keep one qualifying action going every week: ${shape.weekly}. Cost: ${gasWeek} a week. Time: 10 minutes a week.`,
    `Hold the position for at least ${hold} days, so the activity appears in more than one weekly snapshot of the protocol; withdrawing early is what separates a farmer from a user, and protocols know it. Cost: the $${capital} stays in the position. Time: ${hold} days.`,
    `Each Sunday, check ${p.name}'s own site and its official announcements for a points page, a season or a claim; claim only from a link the protocol itself publishes, and never pay a fee to claim. Write the wallet, the dates and every transaction hash in a farm log. Cost: nothing to check; never pay to claim. Time: 10 minutes a week.`,
  ];
  return steps.map((s) => (s.length > 600 ? `${s.slice(0, 596)}...` : s));
}

/** The protocols the board ranks, strongest first, with ranks 1..n and segments marked. */
export function buildBoard(snapshot: Snapshot, peers: PeerTable, model: ModelConstants = MODEL): BoardRow[] {
  const watch = new Set(snapshot.watchlist);
  const chosen = snapshot.protocols.filter((p) => watch.has(p.slug) || isRankable(p));
  const scored = chosen.map((p) => ({ p, s: impliedValue(p, snapshot.as_of, peers, model) }));
  scored.sort((a, b) => b.s.implied - a.s.implied || b.p.tvl_usd - a.p.tvl_usd || (a.p.slug < b.p.slug ? -1 : 1));
  return scored.map(({ p, s }, i) => ({
    rank: i + 1,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    token_status: 'pre-token',
    segment: watch.has(p.slug) ? 'watchlist' : 'early',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      version: MODEL_VERSION,
      peer_multiple: round4(s.peerMultiple),
      peer_count: s.peerCount,
      peer_basis: s.peerBasis,
      momentum_multiplier: round4(s.momentumMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(p, s.age),
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Already trading view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** Everything the dashboard renders, from the snapshot: board, live set, peer table, headline counts. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const peers = peerTable(snapshot, model);
  const board = buildBoard(snapshot, peers, model);
  const live = liveRows(snapshot);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    model,
    scanned: snapshot.protocols.length,
    pre_token: snapshot.protocols.filter(isPreToken).length,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => r.segment === 'early').length,
    live_size: live.length,
    board_implied_total_usd: board.reduce((sum, r) => sum + r.implied_value_usd, 0),
    peers: [...peers.by_category.values()]
      .filter((s) => s.peers > 0)
      .sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1))
      .map((s) => ({ category: s.category, peers: s.peers, median_ratio: s.median_ratio, multiple: round4(s.multiple), basis: s.basis })),
    global_peer_median: round4(peers.global_median),
    global_peer_count: peers.global_peers,
    rows: board,
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, values, farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const slugs = new Set(board.map((r) => r.slug));
  if (slugs.size !== board.length) return 'a slug appears on the board twice';
  const known = new Set(snapshot.protocols.map((p) => p.slug));
  for (const r of board) if (!known.has(r.slug)) return `${r.slug} is not one of the snapshot's protocols`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  const byRank = [...board].sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < byRank.length; i++) {
    if (byRank[i]!.implied_value_usd > byRank[i - 1]!.implied_value_usd) return `rank ${byRank[i]!.rank} outvalues rank ${byRank[i - 1]!.rank}`;
  }
  if (board.length >= 2 && byRank[0]!.implied_value_usd === byRank[byRank.length - 1]!.implied_value_usd) {
    return 'every row shares one implied value: a board that ranks nothing by value is not a ranking';
  }
  for (const r of board) {
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `${r.slug} has implied value ${r.implied_value_usd}`;
    }
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `${r.slug} has a farm step of ${t.length} characters`;
    }
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
