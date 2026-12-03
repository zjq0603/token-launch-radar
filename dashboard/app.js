/* Token Launch Radar — the page. Renders window.RADAR (written beside this page by main.ts)
   with no network and no framework: a sortable, filterable board, one detail view per protocol,
   the already-trading set aside, and the method that prices every row. Views live in the hash —
   #/ the board, #/p/<slug> a protocol, #/live the traded set, #/method the model — so any view
   can be linked, screenshotted and shared as-is. */

const R = window.RADAR;
const app = document.getElementById('app');
const $ = (sel, el) => (el || document).querySelector(sel);

/* ---------- formatting ---------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function usd(n) {
  if (n === null || n === undefined) return '—';
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n}`;
}
function pct(n) {
  if (n === null || n === undefined) return '<span class="flat">n/a</span>';
  const cls = n > 0.05 ? 'pos' : n < -0.05 ? 'neg' : 'flat';
  return `<span class="${cls}">${n > 0 ? '+' : ''}${n.toFixed(1)}%</span>`;
}
function ageLabel(days) {
  if (days === null || days === undefined) return 'unreported';
  if (days < 90) return `${days}d`;
  if (days < 730) return `${Math.round(days / 30.4)} mo`;
  return `${(days / 365.25).toFixed(1)} yrs`;
}
function mult(n) { return `${Number(n).toFixed(2)}×`; }

/* ---------- masthead and footer ---------- */
function masthead() {
  $('#mast-stats').innerHTML = [
    [R.scanned, 'protocols scanned'],
    [R.pre_token, 'record no token'],
    [`${R.watchlist_size}/${R.watchlist_size}`, 'watchlist covered'],
    [R.board_size, 'ranked on the board'],
    [usd(R.board_implied_total_usd), 'total implied value'],
  ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  $('#foot').innerHTML =
    `<div>Snapshot: ${esc(R.source)}.<br>“Records no token” is DefiLlama's record as of ${esc(R.as_of)}, not proof a token can never exist. ` +
    `Implied values are this radar's model (${esc(R.model_version)}), stated so a reader can recompute every row — not a promise of any launch.</div>` +
    `<div class="src">board rows ${R.board_size} · early finds ${R.early_size} · live set aside ${R.live_size}</div>`;
}

/* ---------- routing ---------- */
function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query || '');
  const seg = path.split('/').filter(Boolean);
  document.querySelectorAll('.views a').forEach((a) => {
    const v = a.dataset.view;
    a.classList.toggle('on', (v === 'board' && (seg.length === 0 || seg[0] === 'p')) || v === seg[0]);
  });
  if (seg[0] === 'p' && seg[1]) return detailView(seg[1]);
  if (seg[0] === 'live') return liveView();
  if (seg[0] === 'method') return methodView();
  return boardView(params);
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

/* ---------- the board ---------- */
const SORTS = {
  rank: (a, b) => a.rank - b.rank,
  name: (a, b) => a.name.localeCompare(b.name),
  tvl: (a, b) => b.tvl_usd - a.tvl_usd,
  change: (a, b) => (b.change_7d ?? -Infinity) - (a.change_7d ?? -Infinity),
  age: (a, b) => (b.age_days ?? -1) - (a.age_days ?? -1),
  multiple: (a, b) => b.model.peer_multiple - a.model.peer_multiple,
  implied: (a, b) => b.implied_value_usd - a.implied_value_usd,
};

function boardView(params) {
  const state = {
    q: params.get('q') || '',
    cat: params.get('cat') || '',
    chain: params.get('chain') || '',
    seg: params.get('seg') || 'all',
    sort: params.get('sort') || 'rank',
    dir: params.get('dir') === 'asc' ? 1 : -1,
  };
  if (state.sort === 'rank' && !params.get('dir')) state.dir = 1;
  const cats = [...new Set(R.rows.map((r) => r.category || 'Uncategorised'))].sort();
  const chains = [...new Set(R.rows.flatMap((r) => r.chains))].sort();
  const rows = R.rows.filter((r) =>
    (state.seg === 'all' || r.segment === state.seg) &&
    (!state.cat || (r.category || 'Uncategorised') === state.cat) &&
    (!state.chain || r.chains.includes(state.chain)) &&
    (!state.q || `${r.name} ${r.category || ''} ${r.chains.join(' ')}`.toLowerCase().includes(state.q.toLowerCase())));
  const sortFn = SORTS[state.sort] || SORTS.rank;
  rows.sort((a, b) => sortFn(a, b) * (state.sort === 'rank' || state.sort === 'name' ? 1 : state.dir) * (state.sort === 'rank' ? state.dir : 1));
  if (state.sort === 'rank') rows.sort((a, b) => (a.rank - b.rank) * state.dir);

  const th = (key, label, cls) =>
    `<th class="${cls || ''}" data-sort="${key}">${label}${state.sort === key ? ` <span class="dir">${state.dir === 1 ? '▲' : '▼'}</span>` : ''}</th>`;
  app.innerHTML = `
  <section class="method">
    <h2>What this board is</h2>
    <p>DefiLlama's snapshot of ${esc(R.as_of)} holds ${R.scanned} protocols. ${R.pre_token} of them record no token.
    This board ranks ${R.board_size} that pass the radar's product screen — every one of the ${R.watchlist_size} watchlist
    protocols above the ${usd(R.floor_usd)} floor, plus ${R.early_size} early finds below it — by the value a launch would
    carry if it priced like the protocol's already-traded peers. Protocols whose token already trades are never ranked;
    they sit under <a href="#/live">Already trading</a>, at the market's own values.</p>
    <div class="formula">implied value = <b>TVL</b> × <b>peer multiple</b> × <b>momentum</b> × <b>maturity</b></div>
    <p>The peer multiple is what the market pays per dollar of TVL in the protocol's own category (median market cap ÷ TVL
    of its traded peers, shrunk toward the market median of ${mult(R.global_peer_median)} across ${R.global_peer_count} peers).
    Momentum reads the 7-day TVL change; maturity reads how long the protocol has run with no token.
    <a href="#/method">The whole method, with the peer table →</a></p>
  </section>
  <section class="controls">
    <label>Find <input type="search" id="q" placeholder="name, category, chain…" value="${esc(state.q)}"></label>
    <label>Category <select id="cat"><option value="">All categories</option>${cats.map((c) => `<option ${c === state.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <label>Chain <select id="chain"><option value="">All chains</option>${chains.map((c) => `<option ${c === state.chain ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <div class="seg" role="group" aria-label="Segment">
      ${[['all', 'All rows'], ['watchlist', 'Watchlist'], ['early', 'Early finds']].map(([v, l]) => `<button data-seg="${v}" class="${state.seg === v ? 'on' : ''}">${l}</button>`).join('')}
    </div>
    <span class="count-note">${rows.length} of ${R.board_size} rows</span>
  </section>
  ${rows.length === 0 ? '<div class="empty">No protocol on the board matches that filter. Loosen it — the radar keeps every row one filter away.</div>' : `
  <table class="board">
    <thead><tr>
      ${th('rank', '#', 'num')}${th('name', 'Protocol')}${th('tvl', 'TVL', 'num')}${th('change', '7 days', 'num')}
      ${th('age', 'Tokenless age', 'num')}${th('multiple', 'Peer ×', 'num')}${th('implied', 'Implied value', 'num')}<th>Farm plan</th>
    </tr></thead>
    <tbody>
    ${rows.map((r) => `
      <tr data-slug="${esc(r.slug)}">
        <td class="rank">${r.rank}</td>
        <td><span class="pname">${esc(r.name)}</span><span class="tag ${r.segment === 'watchlist' ? 'watch' : 'early'}">${r.segment === 'watchlist' ? 'WATCHLIST' : 'EARLY'}</span>
          <div class="pmeta">${esc(r.category || 'Uncategorised')} · ${esc(r.chains.slice(0, 3).join(', ') || 'chain unreported')}</div></td>
        <td class="num">${usd(r.tvl_usd)}</td>
        <td class="num">${pct(r.change_7d)}</td>
        <td class="num">${ageLabel(r.age_days)}</td>
        <td class="num">${mult(r.model.peer_multiple)}</td>
        <td class="num implied">${usd(r.implied_value_usd)}</td>
        <td><a class="plan-link" href="#/p/${esc(r.slug)}">${r.farm_steps.length} steps →</a></td>
      </tr>`).join('')}
    </tbody>
  </table>`}`;
  app.setAttribute('aria-busy', 'false');

  const apply = (patch) => {
    const next = { ...state, ...patch };
    const qs = new URLSearchParams();
    if (next.q) qs.set('q', next.q);
    if (next.cat) qs.set('cat', next.cat);
    if (next.chain) qs.set('chain', next.chain);
    if (next.seg !== 'all') qs.set('seg', next.seg);
    if (next.sort !== 'rank') qs.set('sort', next.sort);
    if (next.dir !== 1) qs.set('dir', 'desc');
    go(`#/?${qs.toString()}`);
  };
  $('#q').addEventListener('input', (e) => apply({ q: e.target.value }));
  $('#cat').addEventListener('change', (e) => apply({ cat: e.target.value }));
  $('#chain').addEventListener('change', (e) => apply({ chain: e.target.value }));
  document.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', () => apply({ seg: b.dataset.seg })));
  document.querySelectorAll('th[data-sort]').forEach((h) => h.addEventListener('click', () => {
    const key = h.dataset.sort;
    apply({ sort: key, dir: state.sort === key ? (state.dir === 1 ? 'desc' : 'asc') : (key === 'rank' || key === 'name' ? 'asc' : 'desc') });
  }));
  document.querySelectorAll('tr[data-slug]').forEach((tr) => tr.addEventListener('click', (e) => {
    if (e.target.tagName !== 'A') go(`#/p/${tr.dataset.slug}`);
  }));
}

/* ---------- one protocol ---------- */
function detailView(slug) {
  const r = R.rows.find((x) => x.slug === slug);
  if (!r) { app.innerHTML = '<div class="empty">That protocol is not on the board. <a href="#/">Back to the board</a></div>'; return; }
  const m = r.model;
  const peerNote = m.peer_basis === 'category'
    ? `the median of ${m.peer_count} traded ${esc(r.category || '')} peers, shrunk toward the market median`
    : `no traded peer in its category reports both figures, so the market-wide median of ${R.global_peer_count} peers prices it`;
  app.innerHTML = `
  <a class="back" href="#/">← Back to the board</a>
  <div class="detail-head">
    <h2>${esc(r.name)}</h2>
    <span class="tag ${r.segment === 'watchlist' ? 'watch' : 'early'}">${r.segment === 'watchlist' ? 'WATCHLIST' : 'EARLY FIND'}</span>
    <span class="sub">rank #${r.rank} of ${R.board_size} · ${esc(r.category || 'Uncategorised')} · ${esc(r.chains.join(', ') || 'chain unreported')}</span>
  </div>
  <div class="kpis">
    <div class="kpi hero"><b>${usd(r.implied_value_usd)}</b><span>implied launch value</span></div>
    <div class="kpi"><b>${usd(r.tvl_usd)}</b><span>total value locked</span></div>
    <div class="kpi"><b>${r.change_7d === null ? 'n/a' : `${r.change_7d > 0 ? '+' : ''}${r.change_7d.toFixed(1)}%`}</b><span>TVL, last 7 days</span></div>
    <div class="kpi"><b>${ageLabel(r.age_days)}</b><span>with no token${r.listed_at ? ` · tracked since ${esc(r.listed_at)}` : ''}</span></div>
  </div>
  <section class="panel">
    <h3>How the number is figured</h3>
    <table class="decomp">
      <tr><td>Total value locked (the snapshot's figure)</td><td class="num">${usd(r.tvl_usd)}</td></tr>
      <tr><td>Peer multiple — ${peerNote}</td><td class="num">${mult(m.peer_multiple)}</td></tr>
      <tr><td>Momentum — 7-day TVL change ${r.change_7d === null ? 'unreported, scored neutral' : `of ${r.change_7d.toFixed(1)}%`}, at half weight</td><td class="num">× ${m.momentum_multiplier.toFixed(2)}</td></tr>
      <tr><td>Maturity — ${r.age_days === null ? 'listing date unreported, scored mid-range' : `${r.age_days} days with no token`}</td><td class="num">× ${m.maturity_multiplier.toFixed(2)}</td></tr>
      <tr class="total"><td>Implied launch value</td><td class="num">${usd(r.implied_value_usd)}</td></tr>
    </table>
    <p>One formula prices every row on the board; no protocol is priced by hand. Read the full method, the peer table and
    the screens that decide who is ranked on <a href="#/method">How the value is figured</a>.</p>
  </section>
  <section class="panel">
    <h3>The farm plan — ${r.farm_steps.length} steps</h3>
    <ol class="plan">${r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p>Costs and times are the plan's own estimates at the snapshot's date, in the open: gas moves, and a protocol's own
    announcements outrank any plan. This protocol records no token on DefiLlama as of ${esc(R.as_of)} — a launch is the
    event the plan prepares for, never a date this page predicts.</p>
  </section>`;
  app.setAttribute('aria-busy', 'false');
  window.scrollTo(0, 0);
}

/* ---------- already trading ---------- */
function liveView() {
  app.innerHTML = `
  <section class="method">
    <h2>Already trading — shown for scale, never ranked</h2>
    <p>These protocols' tokens exist, so the market has already priced them and there is nothing to farm ahead of a launch.
    The radar sets the ${R.live_size} largest aside here, at the market's own values. Their market cap ÷ TVL ratios are the
    evidence the board's peer multiples are built from — this is the yardstick, in the open.</p>
  </section>
  <table class="board">
    <thead><tr><th>Protocol</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">Mcap ÷ TVL</th><th class="num">7 days</th></tr></thead>
    <tbody>
    ${R.live.map((p) => `
      <tr>
        <td><span class="pname">${esc(p.name)}</span><div class="pmeta">${esc(p.category || 'Uncategorised')} · ${esc(p.chains.slice(0, 3).join(', '))}</div></td>
        <td class="num">${usd(p.mcap_usd)}</td>
        <td class="num">${usd(p.tvl_usd)}</td>
        <td class="num">${p.mcap_tvl === null ? '—' : mult(p.mcap_tvl)}</td>
        <td class="num">${pct(p.change_7d)}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
  app.setAttribute('aria-busy', 'false');
}

/* ---------- the method ---------- */
function methodView() {
  app.innerHTML = `
  <section class="method">
    <h2>How the value is figured — model ${esc(R.model_version)}</h2>
    <div class="formula">implied value = <b>TVL</b> × <b>peer multiple</b> × <b>momentum</b> × <b>maturity</b></div>
    <div class="factors">
      <div class="factor"><h3>Peer multiple</h3><p>For each category, the median market cap ÷ TVL of its traded protocols that
      report both figures, shrunk toward the market-wide median (${mult(R.global_peer_median)}, ${R.global_peer_count} peers) by the peer
      count, and clamped to 0.03×–2.00×. A launch is priced the way the market already prices its living peers — not by a
      multiple this page invented.</p></div>
      <div class="factor"><h3>Momentum</h3><p>The 7-day TVL change, clamped to −40%…+60% and taken at half weight, so the
      factor runs 0.80–1.30. Deposits gathering into a launch count for something; a missing figure scores neutral, never zero.</p></div>
      <div class="factor"><h3>Maturity</h3><p>0.75 plus 0.25 for every three years the protocol has run with no token
      (full weight at 1,095 days). Holding real TVL for years without issuing is evidence a launch, when it comes, is a
      seasoned protocol's — not a two-week-old pool's.</p></div>
    </div>
    <h3>Who gets ranked — the screens</h3>
    <p>A protocol is ranked when it records no token (no market cap, no CoinGecko id, no symbol) and passes the product
    screen: not an exchange front-end, not a versioned pool of another protocol (a name ending in V2, 2.0 and the like), and
    not a wrapped, staked or bridged product of a token that already trades — the bridge, canonical bridge, liquid staking,
    liquid restaking, restaked-BTC, anchored-BTC and stablecoin-wrapper categories, names carrying the words wrapped, staked or staking, and names
    opening with an exchange's name. Every watchlist protocol is ranked; below the ${usd(R.floor_usd)} floor the same screen
    admits ${R.early_size} early finds. A protocol may still have a token DefiLlama's record does not carry, which is why this
    page says a protocol <em>records</em> no token, never that it has none.</p>
    <h3>The peer table — every category's evidence</h3>
    <table class="peers">
      <thead><tr><th>Category</th><th class="num">Traded peers</th><th class="num">Median mcap ÷ TVL</th><th class="num">Multiple used</th></tr></thead>
      <tbody>
      ${R.peers.map((s) => `<tr><td>${esc(s.category)}</td><td class="num">${s.peers}</td><td class="num">${s.median_ratio === null ? '—' : mult(s.median_ratio)}</td><td class="num">${mult(s.multiple)}</td></tr>`).join('')}
      <tr><td><em>All categories (fallback)</em></td><td class="num">${R.global_peer_count}</td><td class="num">${mult(R.global_peer_median)}</td><td class="num">${mult(R.global_peer_median)}</td></tr>
      </tbody>
    </table>
    <p>Categories whose peers are few lean on the market median through the shrinkage; a category with no usable peer is
    priced at the market median outright, and its rows say so. The farm plans are written from each protocol's own record —
    category, first chain, TVL tier and tokenless age — with the capital, gas and time each step costs stated in the step.</p>
  </section>`;
  app.setAttribute('aria-busy', 'false');
}

masthead();
window.addEventListener('hashchange', route);
route();
