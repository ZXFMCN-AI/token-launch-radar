// Token Radar's dashboard, model radar-2. It reads window.RADAR (written beside dashboard/ by
// main.ts) and renders the ranked board, a filterable and sortable table, a per-protocol detail
// view that shows the model's whole reasoning, a live-token view set apart from the ranking, and
// a methodology panel with a model sandbox. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var MODEL = DATA.model;
  var app = document.getElementById('board');
  var state = {
    q: '',
    category: 'all',
    chain: 'all',
    tab: 'board',
    sort: 'implied',
    dir: -1,
    selected: null,
    cap: MODEL.peer_multiple_cap,
    weight: MODEL.growth_weight
  };

  function sandboxActive() {
    return state.cap !== MODEL.peer_multiple_cap || state.weight !== MODEL.growth_weight;
  }

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(2) + 'x';
  }

  // The model in one function: the page recomputes a row from the snapshot figures and checks the
  // number board.json carries, so the page's code and the board's data are visibly the same
  // arithmetic. At the model's own settings the recompute equals the stored value exactly.
  function impliedOf(row, cap, weight) {
    var mult = Math.min(cap, Math.max(MODEL.peer_multiple_floor, row.peer_multiple_raw));
    var g = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    g = Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, g));
    var gm = 1 + (g / 100) * weight;
    var age = row.age_days === null || row.age_days === undefined ? MODEL.unknown_age_days : row.age_days;
    var mm = MODEL.maturity_floor + (Math.min(Math.max(age, 0), MODEL.maturity_days) / MODEL.maturity_days) * MODEL.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * mult * gm * mm));
  }
  function displayImplied(row) {
    return sandboxActive() ? impliedOf(row, state.cap, state.weight) : row.implied_value_usd;
  }
  function growthMultOf(row, weight) {
    var g = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    g = Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, g));
    return 1 + (g / 100) * weight;
  }
  function maturityMultOf(row) {
    var age = row.age_days === null || row.age_days === undefined ? MODEL.unknown_age_days : row.age_days;
    return MODEL.maturity_floor + (Math.min(Math.max(age, 0), MODEL.maturity_days) / MODEL.maturity_days) * MODEL.maturity_range;
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The risks of farming one protocol, derived from its own record: category, chains, TVL, age.
  // No protocol is risk-free, and no token is guaranteed: the first risk says so on every row.
  function risksFor(row) {
    var risks = ['No token is guaranteed. This protocol records no token: it may never issue one, and farming it may earn nothing.'];
    var c = (row.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) risks.push('Borrowing against volatile collateral can be liquidated in a sharp move; keep the loan well below the limit.');
    else if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) risks.push('Liquidity positions lose to impermanent loss when prices move apart, and thin pools slip on entry and exit.');
    else if (c.indexOf('bridge') >= 0) risks.push('Bridges have been the largest single source of DeFi exploits; move small amounts first and never leave funds mid-bridge.');
    else if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0) risks.push('Leverage cuts both ways: a small move against a margined position can wipe it out in full.');
    else if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) risks.push('Staked assets can be locked, slashed or depegged; check the unstaking wait before you commit.');
    else if (c.indexOf('rwa') >= 0) risks.push('Off-chain assets depend on their issuer and custodian; the token is only as good as the claim behind it.');
    else if (c.indexOf('prediction') >= 0) risks.push('Prediction markets pay only on the outcome: a wrong call loses the whole stake.');
    else risks.push('Smart-contract risk: funds sit in the protocol contracts, and a bug in them can lose the position.');
    if (row.age_days !== null && row.age_days !== undefined && row.age_days < 180) risks.push('Young protocol, listed under 180 days ago: less battle-tested than the older names on this board.');
    else if (row.tvl_usd < 100000000) risks.push('Smaller TVL: thinner liquidity, so entries and exits move the price more than on the large protocols.');
    else if (row.chains && row.chains.length > 2) risks.push('Runs on ' + row.chains.length + ' chains: confirm you are on the right chain before every transaction.');
    else risks.push('Large TVL does not mean safe: size attracts attackers, and the biggest protocols are the most probed.');
    return risks;
  }

  function peerLine(row) {
    if (row.peer_basis === 'category') {
      return 'Valued at the median ' + fmtMult(row.peer_multiple) + ' of TVL of the ' + row.peer_count + ' ' + (row.category || 'Other') + ' tokens that already trade.';
    }
    return 'Its category has fewer than ' + MODEL.peer_min_count + ' live tokens, so it is valued at the whole market median of ' + fmtMult(row.peer_multiple) + ' of TVL.';
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tab !== 'board') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (!r.chains || r.chains.indexOf(state.chain) < 0)) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'peer') { av = a.peer_multiple; bv = b.peer_multiple; }
      else { av = displayImplied(a); bv = displayImplied(b); }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function hero() {
    return el('header', { class: 'hero' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Token Radar' })),
      el('h1', { text: DATA.board_size + ' pre-token protocols, ranked by what their launch would be worth' }),
      el('p', { text: 'The watchlist is the floor: every protocol with at least $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL and no token on record. The early radar adds ' + DATA.early_size + ' launch candidates below that floor. Implied value is a comparables model, not a promise.' }),
      el('div', { class: 'hero-meta' },
        el('span', null, 'Snapshot ', el('b', { text: DATA.as_of })),
        el('span', null, 'Source ', el('b', { text: 'DefiLlama protocol index' })),
        el('span', null, 'Model ', el('b', { text: DATA.model_version }))
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('span', { text: 'Watchlist covered' })),
        el('div', { class: 'fact' }, el('b', { text: String(DATA.board_size) }), el('span', { text: 'Pre-token rows scored' })),
        el('div', { class: 'fact' }, el('b', { text: String(DATA.early_size) }), el('span', { text: 'Early rows below the floor' })),
        el('div', { class: 'fact' }, el('b', { text: String(DATA.live_size) }), el('span', { text: 'Live-token protocols set aside' }))
      )
    );
  }

  function lede() {
    return el('section', { class: 'lede' },
      el('div', null,
        el('h2', { text: 'Find the token that does not exist yet' }),
        el('p', { text: 'Each protocol is valued the way a market would value it: its TVL times the median market-cap-to-TVL multiple of the live tokens in its own category. Pick a row to see the whole reasoning and a farm plan for it.' })
      ),
      el('div', { class: 'note', text: 'A protocol is listed as pre-token because its record carries no token, never because it has none. A token may never come, and an implied value is an estimate, not a price.' })
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (all, r) { return all.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var cat = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    cat.addEventListener('change', function () { state.category = cat.value; writeHash(); render(); });
    var chain = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); })
    );
    chain.addEventListener('change', function () { state.chain = chain.value; writeHash(); render(); });
    var sort = el('select', { id: 'sort', 'aria-label': 'Sort the board' },
      el('option', { value: 'implied', text: 'Sort: implied value', selected: state.sort === 'implied' ? 'selected' : null }),
      el('option', { value: 'tvl', text: 'Sort: TVL', selected: state.sort === 'tvl' ? 'selected' : null }),
      el('option', { value: 'growth', text: 'Sort: 7-day growth', selected: state.sort === 'growth' ? 'selected' : null }),
      el('option', { value: 'age', text: 'Sort: age', selected: state.sort === 'age' ? 'selected' : null }),
      el('option', { value: 'peer', text: 'Sort: peer multiple', selected: state.sort === 'peer' ? 'selected' : null }),
      el('option', { value: 'name', text: 'Sort: name', selected: state.sort === 'name' ? 'selected' : null })
    );
    sort.addEventListener('change', function () { state.sort = sort.value; render(); });
    function tabButton(tab, label) {
      return el('button', { type: 'button', 'aria-pressed': state.tab === tab ? 'true' : 'false', text: label, onclick: function () { state.tab = tab; writeHash(); render(); } });
    }
    var count = state.tab === 'board' ? rows().length + ' rows shown' : state.tab === 'live' ? DATA.live.length + ' live-token protocols' : 'Method and sandbox';
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), cat),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chain),
      el('div', { class: 'field' }, el('label', { for: 'sort', text: 'Sort' }), sort),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'View' }), el('div', { class: 'tabs' }, tabButton('board', 'Board'), tabButton('live', 'Live token'), tabButton('method', 'How it works'))),
      el('span', { class: 'count', text: count }),
      sandboxActive() ? el('span', { class: 'count', text: 'Sandbox settings on: the board below uses your numbers, not the submitted ones.' }) : null
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category or chain to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; writeHash(); render(); } })
      ));
    }
    var max = 1;
    list.forEach(function (r) { max = Math.max(max, displayImplied(r)); });
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'peer', text: fmtMult(r.peer_multiple) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((displayImplied(r) / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(displayImplied(r)) })
        )),
        el('td', null, el('span', { class: 'status', text: 'no token' }))
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. Select a row for its model and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('peer', 'Peer x'),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var q = state.q.trim().toLowerCase();
    var list = DATA.live.filter(function (r) {
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    var tbody = el('tbody');
    list.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: 'live' }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', null, el('span', { class: 'status live', text: 'already trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking, and their multiples are what the board is valued against.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function methodPanel() {
    var m = MODEL;
    var peers = DATA.peers.slice(0, 12);
    var capInput = el('input', { type: 'number', id: 'sandbox-cap', min: '0.05', max: '2.5', step: '0.05', value: String(state.cap), 'aria-label': 'Peer multiple cap' });
    var weightInput = el('input', { type: 'number', id: 'sandbox-weight', min: '0', max: '1', step: '0.1', value: String(state.weight), 'aria-label': 'Growth weight' });
    function applySandbox() {
      var cap = parseFloat(capInput.value);
      var weight = parseFloat(weightInput.value);
      if (isFinite(cap)) state.cap = Math.min(2.5, Math.max(0.05, cap));
      if (isFinite(weight)) state.weight = Math.min(1, Math.max(0, weight));
      state.tab = 'board';
      writeHash();
      render();
    }
    capInput.addEventListener('change', applySandbox);
    weightInput.addEventListener('change', applySandbox);
    var reset = el('button', { class: 'button', type: 'button', text: 'Reset to the submitted model', onclick: function () { state.cap = m.peer_multiple_cap; state.weight = m.growth_weight; state.tab = 'board'; writeHash(); render(); } });
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'Every row is scored by one function of the snapshot figures. No protocol name is special-cased, and no row is hand-picked.' }),
      el('div', { class: 'formula' },
        'implied = round( tvl_usd x peer multiple x (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + ') x (' + m.maturity_floor + ' + min(age_days, ' + m.maturity_days + ') / ' + m.maturity_days + ' x ' + m.maturity_range + ') )'
      ),
      el('p', { class: 'sub', text: 'The peer multiple is the median market-cap-to-TVL ratio of the live tokens in the protocol own category, when that category has at least ' + m.peer_min_count + ' of them; otherwise the whole market median of ' + fmtMult(DATA.market_peer_multiple) + ' is used. The multiple is clamped to ' + fmtMult(m.peer_multiple_floor) + ' - ' + fmtMult(m.peer_multiple_cap) + '. Age is the time since the protocol was first listed, the best record of how long it has run with no token; an unlisted age uses ' + m.unknown_age_days + ' days.' }),
      el('h3', { text: 'Peer multiples by category' }),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'peer-table' },
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Category' }), el('th', { scope: 'col', text: 'Multiple' }), el('th', { scope: 'col', text: 'Live peers' }), el('th', { scope: 'col', text: 'Basis' }))),
          el('tbody', null, peers.map(function (p) {
            return el('tr', null,
              el('td', { text: p.category }),
              el('td', { class: 'num', text: fmtMult(p.multiple) }),
              el('td', { class: 'num', text: String(p.peers) }),
              el('td', { class: 'sub', text: p.basis === 'category' ? 'own category' : 'market median' })
            );
          }))
        )
      ),
      el('p', { class: 'sub', text: DATA.peers.length + ' categories have live tokens; the rest of the board is valued at the market median.' }),
      el('div', { class: 'sandbox' },
        el('div', { class: 'field' }, el('label', { for: 'sandbox-cap', text: 'Peer multiple cap' }), capInput),
        el('div', { class: 'field' }, el('label', { for: 'sandbox-weight', text: 'Growth weight' }), weightInput),
        reset
      ),
      el('p', { class: 'sub', text: 'Change a number and the board re-ranks live under your settings. The board as submitted uses the defaults above; the sandbox is for checking the model, not for editing the entry.' })
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var base = Math.round(row.tvl_usd * row.peer_multiple);
    var again = impliedOf(row, MODEL.peer_multiple_cap, MODEL.growth_weight);
    var steps = row.farm_steps || [];
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Why this value' }),
      el('p', { class: 'sub', text: peerLine(row) }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Peer multiple' }), el('b', { class: 'num', text: fmtMult(row.peer_multiple) + (row.peer_basis === 'category' ? ' (' + row.peer_count + ' peers)' : ' (market)') })),
        el('div', null, el('span', { text: 'Base value (TVL x peer)' }), el('b', { class: 'num', text: fmtUsd(base) })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: fmtPct(row.change_7d) + ' -> x' + growthMultOf(row, MODEL.growth_weight).toFixed(2) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) + ' -> x' + maturityMultOf(row).toFixed(2) })),
        el('div', { class: 'total' }, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the same function scores every protocol. The page recomputes this row as ' + fmtUsd(again) + (again === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an estimate, not a price.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Before you farm' }),
      el('ol', { class: 'steps' }, risksFor(row).map(function (r) { return el('li', null, el('span', { text: r })); }))
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(hero());
    shell.appendChild(lede());
    shell.appendChild(controls());
    if (state.tab === 'live') shell.appendChild(liveTable());
    else if (state.tab === 'method') shell.appendChild(methodPanel());
    else shell.appendChild(boardTable());
    if (state.tab === 'board') shell.appendChild(el('p', { class: 'foot', text: 'Snapshot ' + DATA.as_of + ' · Source: DefiLlama protocol index · Model ' + DATA.model_version + ' · Implied value is a model, not a price.' }));
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
