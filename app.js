/* =========================================================
   Keuangan Pribadi · app.js
   Satu file untuk seluruh logika aplikasi (tanpa framework).
   ========================================================= */
(function () {
  'use strict';

  const VERSION = '1.0.0';
  const CFG = window.APP_CONFIG || {};
  const DEMO = !CFG.API_URL || new URLSearchParams(location.search).has('demo');
  const LS = {
    session: 'kp_session', user: 'kp_user', cache: 'kp_cache', queue: 'kp_queue',
    demo: 'kp_demo', installHide: 'kp_install_hide'
  };

  /* ================= Utilitas ================= */
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const rp = (n) => (n < 0 ? '-' : '') + 'Rp ' + nf.format(Math.abs(Math.round(n || 0)));
  const rpShort = (n) => {
    const a = Math.abs(n);
    if (a >= 1e9) return trimDec(n / 1e9) + 'M';
    if (a >= 1e6) return trimDec(n / 1e6) + 'jt';
    if (a >= 1e3) return trimDec(n / 1e3) + 'rb';
    return String(Math.round(n));
  };
  const trimDec = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penuh/terblokir */ } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const newId = (type) => (type === 'in' ? 'IN-' : 'OUT-') +
    Array.from(crypto.getRandomValues(new Uint8Array(6))).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

  // ---- Tanggal (string YYYY-MM-DD, zona lokal) ----
  const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const pad = (n) => String(n).padStart(2, '0');
  const dStr = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dParse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => dStr(new Date());
  const addDays = (s, n) => { const d = dParse(s); d.setDate(d.getDate() + n); return dStr(d); };
  const dayDiff = (a, b) => Math.round((dParse(b) - dParse(a)) / 86400000);
  const startOfWeek = (s) => { const d = dParse(s); const w = (d.getDay() + 6) % 7; return addDays(s, -w); };
  const startOfMonth = (s) => s.slice(0, 8) + '01';
  const endOfMonth = (s) => { const d = dParse(s); return dStr(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
  const addMonths = (s, n) => { const d = dParse(startOfMonth(s)); return dStr(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
  const minS = (a, b) => (a < b ? a : b);
  const fmtShort = (s) => { const d = dParse(s); return d.getDate() + ' ' + BULAN[d.getMonth()]; };
  const fmtDay = (s) => {
    const t = today();
    if (s === t) return 'Hari ini';
    if (s === addDays(t, -1)) return 'Kemarin';
    const d = dParse(s);
    return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + (s.slice(0, 4) !== t.slice(0, 4) ? ' ' + d.getFullYear() : '');
  };
  const fmtLong = (s) => { const d = dParse(s); return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN_P[d.getMonth()] + ' ' + d.getFullYear(); };
  const fmtRange = (a, b) => (a === b ? fmtShort(a) : fmtShort(a) + ' – ' + fmtShort(b));

  /* ================= Ikon ================= */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    check: '<path d="M5 12.5 9.5 17 19 7"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    sheet: '<path d="M6 3h9l5 5v13H6z"/><path d="M14 3v6h6M9 13h8M9 17h8"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/>',
    cloud: '<path d="M7 18a5 5 0 0 1-.5-9.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>'
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>';

  const CAT_EMOJI = [
    [/makan|minum|kuliner|jajan/, '🍜'], [/kopi|cafe/, '☕'], [/transport|bensin|ojek|parkir/, '🛵'],
    [/belanja|groceries|harian/, '🛒'], [/kuliah|kampus|buku|pendidikan/, '🎓'], [/pulsa|internet|data/, '📶'],
    [/tagihan|listrik|air|utilitas/, '💡'], [/kos|sewa|rumah/, '🏠'], [/sehat|obat|dokter/, '💊'],
    [/hiburan|nongkrong|film|game/, '🎬'], [/fashion|baju|perawatan|skincare/, '👕'], [/langganan|netflix|spotify/, '📺'],
    [/hadiah|donasi|sedekah/, '🎁'], [/uang saku|saku/, '👛'], [/gaji|magang/, '💼'], [/freelance|sampingan|usaha/, '💻'],
    [/bonus/, '🎉'], [/jual|penjualan/, '🏷️'], [/investasi|bunga|dividen/, '📈'], [/pengembalian|refund|cashback/, '↩️']
  ];
  const catEmoji = (c, type) => {
    const s = String(c || '').toLowerCase();
    for (const [re, em] of CAT_EMOJI) if (re.test(s)) return em;
    return type === 'in' ? '💰' : '🧾';
  };
  const methodEmoji = (m) => {
    const s = String(m || '').toLowerCase();
    if (/cash|tunai/.test(s)) return '💵';
    if (/kartu|kredit|debit/.test(s)) return '💳';
    if (/gopay|ovo|dana|shopee|linkaja|e-?wallet/.test(s)) return '📱';
    if (/bca|bri|bni|mandiri|bank|jago|seabank|blu/.test(s)) return '🏦';
    return '💠';
  };

  /* ================= State ================= */
  const state = {
    session: lsGet(LS.session, null),
    user: lsGet(LS.user, null),
    tx: [],
    settings: { in: [], out: [], methods: [] },
    spreadsheetUrl: '',
    receiptEnabled: true,
    loaded: false,
    page: 'home',
    period: { key: 'month', from: startOfMonth(today()), to: today() },
    trendMode: 'daily',
    hist: { q: '', type: 'all', cat: '', from: '', to: '', limit: 60 },
    form: null,
    installEvt: null
  };

  /* ================= API ================= */
  class NetErr extends Error { constructor(m) { super(m); this.network = true; } }

  async function api(action, payload, extra, timeoutMs) {
    if (DEMO) return demoApi(action, payload || {}, extra || {});
    if (!navigator.onLine) throw new NetErr('Tidak ada koneksi internet.');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 30000);
    let res;
    try {
      res = await fetch(CFG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // tanpa preflight CORS
        body: JSON.stringify(Object.assign({ action, session: state.session, payload: payload || {} }, extra || {})),
        signal: ctrl.signal,
        redirect: 'follow'
      });
    } catch (e) {
      throw new NetErr(e.name === 'AbortError' ? 'Server terlalu lama merespons.' : 'Gagal terhubung ke server.');
    } finally { clearTimeout(timer); }
    let json;
    try { json = await res.json(); } catch (e) { throw new Error('Respons server tidak valid. Cek URL API dan deployment.'); }
    if (!json.ok) {
      if (json.error === 'SESSION_EXPIRED') { forceLogout('Sesi berakhir, silakan masuk lagi.'); throw new Error('Sesi berakhir.'); }
      throw new Error(json.error || 'Terjadi kesalahan.');
    }
    return json.data;
  }

  /* ---------- Mode demo (tanpa server) ---------- */
  function demoDb() {
    let db = lsGet(LS.demo, null);
    if (db) return db;
    const s = {
      in: ['Uang Saku', 'Gaji / Uang Magang', 'Freelance / Sampingan', 'Bonus', 'Hadiah', 'Hasil Penjualan', 'Investasi / Bunga', 'Pengembalian Dana', 'Lainnya'],
      out: ['Makan & Minum', 'Transportasi', 'Belanja Harian', 'Kebutuhan Kuliah', 'Pulsa & Internet', 'Tagihan & Utilitas', 'Kos / Sewa', 'Kesehatan', 'Hiburan & Nongkrong', 'Fashion & Perawatan', 'Langganan Digital', 'Hadiah & Donasi', 'Lainnya'],
      methods: ['Cash', 'BCA', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'Kartu Kredit', 'Lainnya']
    };
    const tx = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const notes = { 'Makan & Minum': ['Nasi padang', 'Kopi susu', 'Mie ayam', 'Indomaret'], 'Transportasi': ['Grab ke kampus', 'Isi bensin', 'KRL'], 'Belanja Harian': ['Alfamart', 'Sabun & sampo'] };
    for (let i = 0; i < 200; i++) {
      const day = addDays(today(), -Math.floor(rnd() * 190));
      const cat = pick(['Makan & Minum', 'Makan & Minum', 'Makan & Minum', 'Transportasi', 'Transportasi', 'Belanja Harian', 'Pulsa & Internet', 'Hiburan & Nongkrong', 'Kebutuhan Kuliah', 'Langganan Digital', 'Fashion & Perawatan']);
      const base = { 'Makan & Minum': 35000, 'Transportasi': 25000, 'Belanja Harian': 80000, 'Pulsa & Internet': 100000, 'Hiburan & Nongkrong': 120000, 'Kebutuhan Kuliah': 150000, 'Langganan Digital': 55000, 'Fashion & Perawatan': 200000 }[cat];
      tx.push({ id: newId('out'), type: 'out', date: day, category: cat, method: pick(['Cash', 'GoPay', 'BCA', 'GoPay', 'ShopeePay']), amount: Math.round(base * (0.5 + rnd()) / 500) * 500, note: notes[cat] ? pick(notes[cat]) : '', receipt: '', created: dParse(day).toISOString() });
    }
    for (let m = 0; m < 7; m++) {
      const d1 = addDays(startOfMonth(addMonths(today(), -m)), 0);
      if (d1 <= today()) tx.push({ id: newId('in'), type: 'in', date: d1, category: 'Uang Saku', method: 'BCA', amount: 2500000, note: 'Kiriman bulanan', receipt: '', created: '' });
      const d2 = addDays(d1, 24);
      if (d2 <= today()) tx.push({ id: newId('in'), type: 'in', date: d2, category: 'Gaji / Uang Magang', method: 'BCA', amount: 1800000, note: 'Uang magang', receipt: '', created: '' });
      const d3 = addDays(d1, 12);
      if (d3 <= today() && m % 2 === 0) tx.push({ id: newId('in'), type: 'in', date: d3, category: 'Freelance / Sampingan', method: 'GoPay', amount: 450000, note: 'Desain poster', receipt: '', created: '' });
    }
    db = { settings: s, tx };
    lsSet(LS.demo, db);
    return db;
  }
  async function demoApi(action, p, extra) {
    await sleep(action === 'scan' ? 1400 : 350);
    const db = demoDb();
    const save = () => lsSet(LS.demo, db);
    switch (action) {
      case 'login.google': case 'login.key':
        return { session: 'demo', email: 'demo@contoh.id', name: 'Mode Demo', picture: '' };
      case 'bootstrap':
        return { settings: db.settings, transactions: db.tx, spreadsheetUrl: '', receiptEnabled: true };
      case 'add': {
        if (!(p.amount > 0)) throw new Error('Nominal harus lebih dari 0.');
        const t = Object.assign({}, p, { created: new Date().toISOString() });
        db.tx.push(t); save(); return t;
      }
      case 'update': {
        const i = db.tx.findIndex((t) => t.id === p.id);
        if (i < 0) throw new Error('Transaksi tidak ditemukan.');
        db.tx[i] = Object.assign({}, db.tx[i], p); delete db.tx[i].originalType; save(); return db.tx[i];
      }
      case 'delete':
        db.tx = db.tx.filter((t) => t.id !== p.id); save(); return { id: p.id, deleted: true };
      case 'scan':
        return { receiptUrl: 'https://drive.google.com/file/d/demo/view', receiptId: 'demo', parsed: { isReceipt: true, merchant: 'Indomaret', date: today(), total: 47500, category: p.type === 'in' ? '' : 'Belanja Harian', method: '' } };
      default: return { ok: true };
    }
  }

  /* ================= Data & antrean offline ================= */
  const queue = () => lsGet(LS.queue, []);
  const setQueue = (q) => { lsSet(LS.queue, q); updateSyncBadge(); };

  function applyBootstrap(d) {
    state.settings = d.settings || state.settings;
    state.spreadsheetUrl = d.spreadsheetUrl || '';
    state.receiptEnabled = d.receiptEnabled !== false;
    const server = d.transactions || [];
    const ids = new Set(server.map((t) => t.id));
    const pend = queue().filter((q) => !ids.has(q.id)).map((q) => Object.assign({}, q, { pending: true }));
    state.tx = server.concat(pend);
    state.loaded = true;
  }
  function saveCache() {
    lsSet(LS.cache, {
      settings: state.settings, spreadsheetUrl: state.spreadsheetUrl, receiptEnabled: state.receiptEnabled,
      transactions: state.tx.filter((t) => !t.pending), at: Date.now()
    });
  }

  async function bootstrap(silent) {
    const btn = $('#btn-refresh');
    btn.classList.add('spinning');
    try {
      const d = await api('bootstrap');
      applyBootstrap(d);
      saveCache();
      renderPage();
      if (state.form && !state.form.scanning && $('#f-body') && !$('[data-cat]', $('#f-body'))) renderFormBody();
      await flushQueue();
      if (!silent) toast('Data tersinkron dengan Google Sheets', 'success');
    } catch (e) {
      if (e.network) toast(state.loaded ? 'Offline. Menampilkan data terakhir.' : e.message, 'info');
      else if (state.session) toast(e.message, 'error');
      if (!state.loaded) { state.loaded = true; renderPage(); }
    } finally { btn.classList.remove('spinning'); }
  }

  let flushing = false;
  async function flushQueue() {
    if (flushing || !queue().length || !state.session) return;
    flushing = true;
    let sent = 0;
    try {
      for (const item of queue()) {
        try {
          const saved = await api('add', item);
          const i = state.tx.findIndex((t) => t.id === item.id);
          if (i >= 0) state.tx[i] = Object.assign({}, item, saved.duplicate ? {} : saved, { pending: false });
          setQueue(queue().filter((q) => q.id !== item.id));
          sent++;
        } catch (e) {
          if (e.network) break;
          setQueue(queue().filter((q) => q.id !== item.id));
          state.tx = state.tx.filter((t) => t.id !== item.id);
          toast('Transaksi offline gagal dikirim: ' + e.message, 'error');
        }
      }
    } finally { flushing = false; }
    if (sent) { saveCache(); renderPage(); toast(sent + ' transaksi offline berhasil dikirim', 'success'); }
  }

  function updateSyncBadge() {
    const n = lsGet(LS.queue, []).length;
    const b = $('#sync-badge');
    if (!b) return;
    b.textContent = n + ' belum terkirim';
    b.classList.toggle('hidden', !n);
  }

  /* ================= Periode & ringkasan ================= */
  function periodRange() {
    const t = today();
    const k = state.period.key;
    if (k === 'today') return { from: t, to: t };
    if (k === 'week') { const f = startOfWeek(t); return { from: f, to: addDays(f, 6) }; }
    if (k === 'month') return { from: startOfMonth(t), to: endOfMonth(t) };
    let { from, to } = state.period;
    if (from > to) [from, to] = [to, from];
    return { from, to };
  }
  function prevRange(r) {
    const t = today();
    const k = state.period.key;
    const effEnd = r.from <= t ? minS(r.to, t) : r.to;
    const len = dayDiff(r.from, effEnd) + 1;
    if (k === 'today') { const y = addDays(t, -1); return { from: y, to: y }; }
    if (k === 'month') { const f = addMonths(r.from, -1); return { from: f, to: minS(addDays(f, len - 1), endOfMonth(f)) }; }
    if (k === 'week') { const f = addDays(r.from, -7); return { from: f, to: addDays(f, len - 1) }; }
    const full = dayDiff(r.from, r.to) + 1;
    const to = addDays(r.from, -1);
    return { from: addDays(to, -(full - 1)), to };
  }
  const inRange = (t, r) => t.date >= r.from && t.date <= r.to;
  function summarize(r) {
    const s = { in: 0, out: 0, count: 0, byCat: {}, byMethod: {} };
    for (const t of state.tx) {
      if (!inRange(t, r)) continue;
      s.count++;
      if (t.type === 'in') s.in += t.amount;
      else {
        s.out += t.amount;
        s.byCat[t.category || 'Tanpa kategori'] = (s.byCat[t.category || 'Tanpa kategori'] || 0) + t.amount;
        s.byMethod[t.method || 'Lainnya'] = (s.byMethod[t.method || 'Lainnya'] || 0) + t.amount;
      }
    }
    return s;
  }
  const sortTx = (a, b) => (b.date.localeCompare(a.date)) || String(b.created || '').localeCompare(String(a.created || ''));
  const pctChange = (cur, prev) => (prev ? ((cur - prev) / prev) * 100 : null);

  function periodLabel(r) {
    const k = state.period.key;
    if (k === 'today') return 'Hari ini';
    if (k === 'week') return 'Minggu ini';
    if (k === 'month') return BULAN_P[dParse(r.from).getMonth()] + ' ' + r.from.slice(0, 4);
    return fmtRange(r.from, r.to);
  }

  /* ================= Komponen kecil ================= */
  function periodChips() {
    const k = state.period.key;
    const chip = (key, label) => '<button class="chip' + (k === key ? ' active' : '') + '" data-period="' + key + '" type="button">' + label + '</button>';
    let html = '<div class="chips" role="tablist">' + chip('today', 'Hari ini') + chip('week', 'Minggu ini') + chip('month', 'Bulan ini') + chip('custom', 'Custom') + '</div>';
    if (k === 'custom') {
      html += '<div class="range-row"><input class="input" type="date" data-range="from" value="' + state.period.from + '" aria-label="Dari tanggal">' +
        '<span class="muted">–</span><input class="input" type="date" data-range="to" value="' + state.period.to + '" aria-label="Sampai tanggal"></div>';
    }
    return html;
  }
  function bindPeriod(root) {
    $$('[data-period]', root).forEach((b) => b.addEventListener('click', () => {
      state.period.key = b.dataset.period;
      if (b.dataset.period === 'custom' && !state.period.from) { state.period.from = startOfMonth(today()); state.period.to = today(); }
      renderPage();
    }));
    $$('[data-range]', root).forEach((inp) => inp.addEventListener('change', () => {
      if (!inp.value) return;
      state.period[inp.dataset.range] = inp.value;
      renderPage();
    }));
  }

  function txRow(t) {
    const sub = [t.method, t.note].filter(Boolean).join(' · ');
    return '<button class="tx" data-tx="' + esc(t.id) + '" type="button">' +
      '<span class="tx-ico ' + t.type + '">' + catEmoji(t.category, t.type) + '</span>' +
      '<span class="tx-main"><b>' + esc(t.category || 'Tanpa kategori') + (t.pending ? '<span class="pending-dot">offline</span>' : '') + '</b>' +
      '<span>' + esc(sub || fmtDay(t.date)) + '</span></span>' +
      '<span class="tx-amt num ' + t.type + '">' + (t.type === 'in' ? '+' : '-') + rp(t.amount).replace('-', '') + '</span></button>';
  }
  function txGroups(list) {
    const groups = new Map();
    list.forEach((t) => { if (!groups.has(t.date)) groups.set(t.date, []); groups.get(t.date).push(t); });
    let html = '';
    groups.forEach((items, date) => {
      const net = items.reduce((a, t) => a + (t.type === 'in' ? t.amount : -t.amount), 0);
      html += '<div class="tx-group"><div class="tx-date"><span>' + fmtDay(date) + '</span><span class="num">' + (net >= 0 ? '+' : '') + rp(net) + '</span></div>' +
        '<div class="tx-list">' + items.map(txRow).join('') + '</div></div>';
    });
    return html;
  }
  function bindTxClicks(root) {
    $$('[data-tx]', root).forEach((b) => b.addEventListener('click', () => {
      const t = state.tx.find((x) => x.id === b.dataset.tx);
      if (t) openDetail(t);
    }));
  }
  function emptyState(emoji, title, text, withBtn) {
    return '<div class="empty"><div class="empty-art">' + emoji + '</div><b>' + title + '</b><p>' + text + '</p>' +
      (withBtn ? '<button class="btn btn-primary" data-act="add" type="button">' + icon('plus') + 'Tambah transaksi</button>' : '') + '</div>';
  }
  function skeleton() {
    return '<div class="skel" style="height:40px;margin-top:8px"></div><div class="skel" style="height:170px;margin-top:12px;border-radius:26px"></div>' +
      '<div class="insights" style="margin-top:12px"><div class="skel" style="height:86px"></div><div class="skel" style="height:86px"></div></div>' +
      '<div class="skel" style="height:220px;margin-top:20px;border-radius:20px"></div>';
  }
  function trendText(pct, goodWhenDown) {
    if (pct === null) return '<span class="muted">belum ada data periode lalu</span>';
    if (Math.abs(pct) < 0.5) return '<span class="muted">sama dengan periode lalu</span>';
    const up = pct > 0;
    const good = goodWhenDown ? !up : up;
    return '<span class="' + (good ? 'trend-good' : 'trend-bad') + '">' + (up ? '▲ ' : '▼ ') + Math.abs(pct).toFixed(0) + '%</span> vs periode lalu';
  }

  /* ================= Halaman: Beranda ================= */
  function renderHome(el) {
    if (!state.loaded) { el.innerHTML = skeleton(); return; }
    const r = periodRange();
    const pr = prevRange(r);
    const s = summarize(r);
    const ps = summarize(pr);
    const t = today();
    const effEnd = r.from <= t ? minS(r.to, t) : r.to;
    const days = Math.max(1, dayDiff(r.from, effEnd) + 1);
    const top = Object.entries(s.byCat).sort((a, b) => b[1] - a[1])[0];
    const avg = s.out / days;
    const pAvg = ps.out / Math.max(1, dayDiff(pr.from, pr.to) + 1);
    const recent = state.tx.slice().sort(sortTx).slice(0, 6);
    const net = s.in - s.out;

    let html = '';
    if (DEMO) html += '<p class="demo-banner">Mode demo: data contoh, belum tersambung ke Google Sheets. Isi API_URL di config.js.</p>';
    html += installBanner();
    html += periodChips();
    html += '<div class="hero"><p class="hero-label">Saldo bersih · ' + esc(periodLabel(r)) + '</p>' +
      '<div class="hero-value num">' + rp(net) + '</div><div class="hero-split">' +
      '<div class="hero-mini"><small><i>↓</i>Pemasukan</small><b class="num">' + rp(s.in) + '</b><span>' + pctBadge(pctChange(s.in, ps.in)) + '</span></div>' +
      '<div class="hero-mini"><small><i>↑</i>Pengeluaran</small><b class="num">' + rp(s.out) + '</b><span>' + pctBadge(pctChange(s.out, ps.out)) + '</span></div>' +
      '</div></div>';
    html += '<div class="quick">' +
      '<button data-act="scan-camera" type="button"><span class="qi">' + icon('camera') + '</span><span>Foto struk<small>Isi otomatis</small></span></button>' +
      '<button data-act="scan-gallery" type="button"><span class="qi">' + icon('image') + '</span><span>Upload struk<small>Dari galeri</small></span></button></div>';

    html += '<div class="section-title"><h2>Insight</h2></div><div class="insights">';
    html += '<div class="insight"><small>Pengeluaran terbesar</small><b>' + (top ? catEmoji(top[0], 'out') + ' ' + esc(top[0]) : '–') + '</b>' +
      '<p>' + (top ? rp(top[1]) + ' · ' + Math.round((top[1] / s.out) * 100) + '% dari total' : 'Belum ada pengeluaran') + '</p></div>';
    html += '<div class="insight"><small>Rata-rata per hari</small><b class="num">' + rp(avg) + '</b><p>' + (state.period.key === 'today' ? 'hari ini' : 'dari ' + days + ' hari') + '</p></div>';
    const diff = s.out - ps.out;
    html += '<div class="insight wide"><small>Pengeluaran vs periode lalu (' + fmtRange(pr.from, pr.to) + ')</small><b class="num">' +
      (ps.out || s.out ? (diff > 0 ? 'Naik ' : diff < 0 ? 'Turun ' : 'Sama ') + rp(Math.abs(diff)) : '–') + '</b><p>' + trendText(pctChange(s.out, ps.out), true) +
      (pAvg ? ' · rata-rata harian dulu ' + rp(pAvg) : '') + '</p></div>';
    html += '</div>';

    html += '<div class="section-title"><h2>Transaksi terbaru</h2>' + (recent.length ? '<button data-nav-to="history" type="button">Lihat semua</button>' : '') + '</div>';
    html += recent.length ? '<div class="tx-list">' + recent.map(txRow).join('') + '</div>'
      : emptyState('🪙', 'Belum ada transaksi', 'Catatan pertamamu cuma butuh beberapa detik. Tekan tombol + di bawah.', true);
    el.innerHTML = html;
    bindPeriod(el);
    bindTxClicks(el);
    bindCommon(el);
  }
  function pctBadge(p) {
    if (p === null) return 'periode lalu: –';
    return (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(p).toFixed(0) + '% vs lalu';
  }

  /* ================= Halaman: Riwayat ================= */
  function renderHistory(el) {
    if (!state.loaded) { el.innerHTML = '<div class="skel" style="height:50px"></div><div class="skel" style="height:300px;margin-top:14px;border-radius:20px"></div>'; return; }
    const h = state.hist;
    const cats = h.type === 'in' ? state.settings.in : h.type === 'out' ? state.settings.out : Array.from(new Set(state.settings.out.concat(state.settings.in)));
    const usedCats = Array.from(new Set(state.tx.map((t) => t.category).filter(Boolean)));
    const allCats = Array.from(new Set(cats.concat(h.type === 'all' ? usedCats : [])));
    const chip = (v, l) => '<button class="chip' + (h.type === v ? ' active' : '') + '" data-htype="' + v + '" type="button">' + l + '</button>';
    el.innerHTML =
      '<div class="search">' + icon('search') + '<input class="input" id="h-q" type="search" placeholder="Cari catatan, kategori, metode, nominal…" value="' + esc(h.q) + '" enterkeyhint="search"></div>' +
      '<div class="chips" style="margin-top:10px">' + chip('all', 'Semua') + chip('out', 'Pengeluaran') + chip('in', 'Pemasukan') + '</div>' +
      '<div class="filters"><select class="select" id="h-cat" aria-label="Filter kategori"><option value="">Semua kategori</option>' +
      allCats.map((c) => '<option' + (c === h.cat ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
      '<button class="btn btn-ghost" id="h-reset" type="button" style="height:50px;font-size:14px">Reset filter</button></div>' +
      '<div class="range-row"><input class="input" type="date" id="h-from" value="' + h.from + '" aria-label="Dari tanggal"><span class="muted">–</span>' +
      '<input class="input" type="date" id="h-to" value="' + h.to + '" aria-label="Sampai tanggal"></div>' +
      '<div id="h-list"></div>';
    let deb;
    $('#h-q', el).addEventListener('input', (e) => { clearTimeout(deb); deb = setTimeout(() => { h.q = e.target.value; h.limit = 60; renderHistoryList(); }, 180); });
    $$('[data-htype]', el).forEach((b) => b.addEventListener('click', () => { h.type = b.dataset.htype; h.cat = ''; h.limit = 60; renderHistory(el); }));
    $('#h-cat', el).addEventListener('change', (e) => { h.cat = e.target.value; h.limit = 60; renderHistoryList(); });
    $('#h-from', el).addEventListener('change', (e) => { h.from = e.target.value; renderHistoryList(); });
    $('#h-to', el).addEventListener('change', (e) => { h.to = e.target.value; renderHistoryList(); });
    $('#h-reset', el).addEventListener('click', () => { state.hist = { q: '', type: 'all', cat: '', from: '', to: '', limit: 60 }; renderHistory(el); });
    renderHistoryList();
  }
  function renderHistoryList() {
    const box = $('#h-list');
    if (!box) return;
    const h = state.hist;
    const q = h.q.trim().toLowerCase();
    const qNum = q.replace(/[^\d]/g, '');
    const list = state.tx.filter((t) => {
      if (h.type !== 'all' && t.type !== h.type) return false;
      if (h.cat && t.category !== h.cat) return false;
      if (h.from && t.date < h.from) return false;
      if (h.to && t.date > h.to) return false;
      if (q) {
        const hay = (t.category + ' ' + t.method + ' ' + t.note + ' ' + fmtDay(t.date)).toLowerCase();
        if (!hay.includes(q) && !(qNum && String(Math.round(t.amount)).includes(qNum))) return false;
      }
      return true;
    }).sort(sortTx);
    if (!state.tx.length) { box.innerHTML = emptyState('📒', 'Riwayat masih kosong', 'Transaksi yang kamu catat akan muncul di sini.', true); bindCommon(box); return; }
    if (!list.length) { box.innerHTML = emptyState('🔍', 'Tidak ada yang cocok', 'Coba kata kunci lain atau reset filter.', false); return; }
    const tin = list.filter((t) => t.type === 'in').reduce((a, t) => a + t.amount, 0);
    const tout = list.filter((t) => t.type === 'out').reduce((a, t) => a + t.amount, 0);
    const shown = list.slice(0, h.limit);
    box.innerHTML = '<div class="result-sum"><span>' + list.length + ' transaksi</span><span class="num">+' + rp(tin) + ' · -' + rp(tout).replace('-', '') + '</span></div>' +
      txGroups(shown) +
      (list.length > shown.length ? '<button class="btn btn-ghost btn-block" id="h-more" type="button" style="margin-top:14px">Tampilkan lebih banyak (' + (list.length - shown.length) + ')</button>' : '');
    bindTxClicks(box);
    const more = $('#h-more', box);
    if (more) more.addEventListener('click', () => { h.limit += 100; renderHistoryList(); });
  }

  /* ================= Halaman: Statistik ================= */
  const charts = {};
  function renderStats(el) {
    if (!state.loaded) { el.innerHTML = skeleton(); return; }
    const r = periodRange();
    const s = summarize(r);
    const t = today();
    let html = periodChips();

    // 1. Pengeluaran per kategori
    const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
    html += '<div class="chart-card"><h3>Pengeluaran per kategori</h3><p class="sub">' + esc(periodLabel(r)) + ' · total ' + rp(s.out) + '</p>';
    html += cats.length ? hbars(foldOther(cats, 7), s.out, 'var(--expense)', true) : '<p class="muted" style="font-size:13px;margin:0">Belum ada pengeluaran di periode ini.</p>';
    html += '</div>';

    // 2. Tren
    const span = dayDiff(r.from, r.to) + 1;
    const autoMonthly = span > 62;
    const mode = autoMonthly ? 'monthly' : state.trendMode;
    let labels = [], vals = [], tipLabels = [], sub = '';
    if (mode === 'daily') {
      let from = r.from, to = r.to <= t || r.from > t ? r.to : t;
      if (span < 7) { to = minS(r.to, t); from = addDays(to, -13); sub = '14 hari terakhir'; }
      else sub = fmtRange(from, to);
      const map = dailyTotals('out', from, to);
      for (let d = from; d <= to; d = addDays(d, 1)) {
        labels.push(String(dParse(d).getDate())); tipLabels.push(fmtDay(d)); vals.push(map[d] || 0);
      }
    } else {
      const end = startOfMonth(minS(r.to, t));
      const months = autoMonthly ? Math.min(24, monthsBetween(r.from, end) + 1) : 12;
      for (let i = months - 1; i >= 0; i--) {
        const m = addMonths(end, -i);
        const d = dParse(m);
        labels.push(BULAN[d.getMonth()]); tipLabels.push(BULAN_P[d.getMonth()] + ' ' + d.getFullYear());
        vals.push(sumBetween('out', m, endOfMonth(m)));
      }
      sub = months + ' bulan terakhir';
    }
    const avgV = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    html += '<div class="chart-card" id="c-trend"><div class="chart-head"><div><h3>Tren pengeluaran</h3><p class="sub">' + sub + ' · rata-rata ' + rp(avgV) + (mode === 'daily' ? '/hari' : '/bulan') + '</p></div>' +
      (autoMonthly ? '' : '<div class="mini-seg"><button data-trend="daily" class="' + (mode === 'daily' ? 'active' : '') + '" type="button">Harian</button><button data-trend="monthly" class="' + (mode === 'monthly' ? 'active' : '') + '" type="button">Bulanan</button></div>') +
      '</div>' + barChart('trend', labels, tipLabels, [{ name: 'Pengeluaran', color: 'var(--expense)', values: vals }], avgV) + '</div>';

    // 3. Pemasukan vs pengeluaran (6 bulan)
    const end6 = startOfMonth(minS(r.to, t));
    const l6 = [], tl6 = [], vin = [], vout = [];
    for (let i = 5; i >= 0; i--) {
      const m = addMonths(end6, -i); const d = dParse(m);
      l6.push(BULAN[d.getMonth()]); tl6.push(BULAN_P[d.getMonth()] + ' ' + d.getFullYear());
      vin.push(sumBetween('in', m, endOfMonth(m))); vout.push(sumBetween('out', m, endOfMonth(m)));
    }
    const sIn = vin.reduce((a, b) => a + b, 0), sOut = vout.reduce((a, b) => a + b, 0);
    html += '<div class="chart-card" id="c-vs"><h3>Pemasukan vs pengeluaran</h3><p class="sub">6 bulan terakhir · selisih ' + rp(sIn - sOut) + '</p>' +
      '<div class="legend"><span><i style="background:var(--income)"></i>Pemasukan <b class="num">' + rp(sIn) + '</b></span><span><i style="background:var(--expense)"></i>Pengeluaran <b class="num">' + rp(sOut) + '</b></span></div>' +
      barChart('vs', l6, tl6, [{ name: 'Pemasukan', color: 'var(--income)', values: vin }, { name: 'Pengeluaran', color: 'var(--expense)', values: vout }]) + '</div>';

    // 4. Per metode bayar
    const met = Object.entries(s.byMethod).sort((a, b) => b[1] - a[1]);
    html += '<div class="chart-card"><h3>Pengeluaran per metode bayar</h3><p class="sub">' + esc(periodLabel(r)) + '</p>' +
      (met.length ? hbars(met, s.out, 'var(--primary)', false) : '<p class="muted" style="font-size:13px;margin:0">Belum ada data.</p>') + '</div>';

    el.innerHTML = html;
    bindPeriod(el);
    $$('[data-trend]', el).forEach((b) => b.addEventListener('click', () => { state.trendMode = b.dataset.trend; renderPage(); }));
    $$('.chart-card[id]', el).forEach(bindChartTips);
  }
  function foldOther(entries, n) {
    if (entries.length <= n + 1) return entries;
    const rest = entries.slice(n).reduce((a, e) => a + e[1], 0);
    return entries.slice(0, n).concat([['Lainnya (gabungan)', rest]]);
  }
  function hbars(entries, total, color, isCat) {
    const max = entries[0][1] || 1;
    return '<div class="hbar">' + entries.map(([name, v]) =>
      '<div class="hbar-row"><div class="hbar-top"><span>' + (isCat ? catEmoji(name, 'out') : methodEmoji(name)) + '<i>' + esc(name) + '</i></span>' +
      '<b class="num">' + rp(v) + '<small>' + Math.round((v / (total || 1)) * 100) + '%</small></b></div>' +
      '<div class="hbar-track"><div class="hbar-fill" style="width:' + Math.max(1.5, (v / max) * 100) + '%;background:' + color + '"></div></div></div>'
    ).join('') + '</div>';
  }
  function dailyTotals(type, from, to) {
    const m = {};
    state.tx.forEach((t) => { if (t.type === type && t.date >= from && t.date <= to) m[t.date] = (m[t.date] || 0) + t.amount; });
    return m;
  }
  const sumBetween = (type, from, to) => state.tx.reduce((a, t) => a + (t.type === type && t.date >= from && t.date <= to ? t.amount : 0), 0);
  const monthsBetween = (a, b) => { const x = dParse(a), y = dParse(b); return (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth(); };

  function niceScale(v) {
    if (v <= 0) return { top: 4000, step: 1000 };
    const raw = v / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
    return { top: step * Math.ceil(v / step), step };
  }
  function barPath(x, y, w, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }
  function barChart(id, labels, tipLabels, series, avg) {
    charts[id] = { tipLabels, series };
    const W = 340, H = 190, pl = 38, pr = 6, pt = 10, pb = 22;
    const iw = W - pl - pr, ih = H - pt - pb;
    const n = labels.length || 1;
    const sc0 = niceScale(Math.max(...series.flatMap((s) => s.values), 0));
    const maxV = sc0.top;
    const ticks = Math.round(sc0.top / sc0.step);
    const gw = iw / n;
    const sc = series.length;
    const bw = Math.max(3, Math.min(sc > 1 ? 14 : 20, (gw * 0.72 - (sc - 1) * 2) / sc));
    let g = '';
    for (let i = 0; i <= ticks; i++) {
      const y = pt + ih - (ih * i) / ticks;
      g += '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/>' +
        '<text x="' + (pl - 6) + '" y="' + (y + 3) + '" text-anchor="end">' + (i ? rpShort(sc0.step * i) : '0') + '</text>';
    }
    const every = Math.ceil(n / 10);
    let bars = '', hits = '', xl = '';
    labels.forEach((lab, i) => {
      const gx = pl + gw * i;
      const totalW = sc * bw + (sc - 1) * 2;
      series.forEach((s, j) => {
        const v = s.values[i] || 0;
        const h = (v / maxV) * ih;
        const x = gx + (gw - totalW) / 2 + j * (bw + 2);
        bars += '<path d="' + barPath(x, pt + ih - h, bw, h, 4) + '" fill="' + s.color + '"/>';
      });
      if (i % every === 0 || i === n - 1) xl += '<text x="' + (gx + gw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(lab) + '</text>';
      hits += '<rect class="hit" data-i="' + i + '" x="' + gx + '" y="0" width="' + gw + '" height="' + H + '" fill="transparent"/>';
    });
    let avgLine = '';
    if (avg && avg > 0) {
      const y = pt + ih - (avg / maxV) * ih;
      avgLine = '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>';
    }
    return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik">' + g +
      '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + (pt + ih) + '" y2="' + (pt + ih) + '" stroke="#d6dae5"/>' + bars + avgLine + xl + hits + '</svg>';
  }
  function bindChartTips(card) {
    const data = charts[card.id.replace('c-', '')];
    const svg = $('svg', card);
    if (!data || !svg) return;
    let tip = null;
    const show = (rect) => {
      const i = Number(rect.dataset.i);
      if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; card.appendChild(tip); }
      tip.innerHTML = '<b>' + esc(data.tipLabels[i]) + '</b>' + data.series.map((s) => '<i style="--c:' + s.color + '">' + esc(s.name) + ': ' + rp(s.values[i] || 0) + '</i>').join('');
      const cr = card.getBoundingClientRect(), rr = rect.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      let x = rr.left + rr.width / 2 - cr.left;
      x = Math.max(70, Math.min(cr.width - 70, x));
      tip.style.left = x + 'px';
      tip.style.top = (sr.top - cr.top + 18) + 'px';
      $$('.hit', svg).forEach((h) => h.setAttribute('fill', h === rect ? 'rgba(99,102,241,.07)' : 'transparent'));
    };
    const hide = () => { if (tip) { tip.remove(); tip = null; } $$('.hit', svg).forEach((h) => h.setAttribute('fill', 'transparent')); };
    svg.addEventListener('pointerdown', (e) => { if (e.target.classList.contains('hit')) show(e.target); });
    svg.addEventListener('pointermove', (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el.classList && el.classList.contains('hit') && svg.contains(el)) show(el);
    });
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    card._hideTip = hide;
  }
  document.addEventListener('pointerdown', (e) => {
    $$('.chart-card').forEach((c) => { if (c._hideTip && !c.contains(e.target)) c._hideTip(); });
  }, { passive: true });

  /* ================= Halaman: Akun ================= */
  function renderAccount(el) {
    const u = state.user || {};
    const initial = (u.name || u.email || '?').trim().charAt(0).toUpperCase();
    const q = queue().length;
    const plat = platform();
    el.innerHTML =
      (DEMO ? '<p class="demo-banner">Mode demo aktif. Data disimpan di HP ini saja.</p>' : '') +
      '<div class="card profile"><div class="avatar">' + (u.picture ? '<img src="' + esc(u.picture) + '" alt="" referrerpolicy="no-referrer">' : initial) + '</div>' +
      '<div><b style="font-size:17px">' + esc(u.name || 'Pemilik') + '</b><div class="muted" style="font-size:13px">' + esc(u.email || '') + '</div></div></div>' +
      '<div class="menu">' +
      (state.spreadsheetUrl ? '<a href="' + esc(state.spreadsheetUrl) + '" target="_blank" rel="noopener">' + icon('sheet') + 'Buka Google Sheets</a>' : '') +
      '<button data-act="sync" type="button">' + icon('refresh') + 'Sinkron ulang data<small>' + state.tx.filter((t) => !t.pending).length + ' transaksi</small></button>' +
      '<button data-act="flush" type="button">' + icon('cloud') + 'Kirim transaksi offline<small>' + q + ' menunggu</small></button>' +
      (plat.standalone ? '' : '<button data-act="install" type="button">' + icon('download') + 'Pasang ke layar utama<small>' + (plat.ios ? 'iPhone' : 'Android') + '</small></button>') +
      '</div>' +
      '<div class="menu"><button class="danger" data-act="logout" type="button">' + icon('logout') + 'Keluar</button></div>' +
      '<p class="foot-note">Keuangan Pribadi v' + VERSION + ' · data tersimpan di Google Sheets milikmu</p>';
    bindCommon(el);
  }

  /* ================= Navigasi & render ================= */
  const TITLES = { home: 'Beranda', history: 'Riwayat', stats: 'Statistik', account: 'Akun' };
  function go(page) {
    state.page = page;
    $$('.page').forEach((p) => { p.hidden = p.dataset.page !== page; });
    $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.nav === page));
    $('#page-title').textContent = TITLES[page];
    renderPage();
    window.scrollTo({ top: 0 });
  }
  function renderPage() {
    const el = $('.page[data-page="' + state.page + '"]');
    if (!el) return;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    ({ home: renderHome, history: renderHistory, stats: renderStats, account: renderAccount })[state.page](el);
    updateSyncBadge();
  }
  function bindCommon(root) {
    $$('[data-act]', root).forEach((b) => b.addEventListener('click', (e) => {
      const a = b.dataset.act;
      if (a === 'add') openForm({});
      else if (a === 'scan-camera') startScan('camera');
      else if (a === 'scan-gallery') startScan('gallery');
      else if (a === 'sync') bootstrap(false);
      else if (a === 'flush') { if (!queue().length) toast('Tidak ada transaksi yang menunggu', 'info'); else flushQueue(); }
      else if (a === 'install') showInstallGuide();
      else if (a === 'install-hide') { lsSet(LS.installHide, true); renderPage(); }
      else if (a === 'logout') confirmLogout();
      e.stopPropagation();
    }));
    $$('[data-nav-to]', root).forEach((b) => b.addEventListener('click', () => go(b.dataset.navTo)));
  }
  function greet() {
    const h = new Date().getHours();
    const w = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
    const name = state.user && state.user.name ? ', ' + state.user.name.split(' ')[0] : '';
    $('#greet-sub').textContent = w + name;
  }

  /* ================= Bottom sheet & dialog ================= */
  let sheetOnClose = null;
  let sheetGen = 0;
  function openSheet(html, onClose) {
    sheetGen++;
    const sh = $('#sheet'), ov = $('#overlay');
    sh.style.transform = '';
    sh.innerHTML = '<div class="sheet-handle"></div>' + html;
    sh.hidden = false; ov.hidden = false;
    requestAnimationFrame(() => { sh.classList.add('show'); ov.classList.add('show'); });
    sheetOnClose = onClose || null;
    if (!history.state || !history.state.sheet) history.pushState({ sheet: 1 }, '');
    bindSwipeDown(sh);
    return sh;
  }
  function hideSheet() {
    const sh = $('#sheet'), ov = $('#overlay');
    if (sh.hidden) return;
    sh.classList.remove('show'); ov.classList.remove('show');
    const gen = sheetGen;
    setTimeout(() => { if (gen !== sheetGen) return; sh.hidden = true; ov.hidden = true; sh.innerHTML = ''; sh.style.transform = ''; }, 300);
    const cb = sheetOnClose; sheetOnClose = null;
    if (cb) cb();
  }
  function closeSheet() {
    if (history.state && history.state.sheet) history.back(); // memicu popstate -> hideSheet
    else hideSheet();
  }
  window.addEventListener('popstate', () => { if (!$('#dialog').hidden) closeDialog(false); hideSheet(); });
  function bindSwipeDown(sh) {
    const handle = $('.sheet-handle', sh);
    const head = $('.sheet-head', sh);
    let y0 = null, dy = 0;
    [handle, head].forEach((el) => {
      if (!el) return;
      el.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none'; }, { passive: true });
      el.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
      el.addEventListener('touchend', () => { sh.style.transition = ''; if (dy > 110) closeSheet(); else sh.style.transform = ''; y0 = null; });
    });
  }

  let dialogResolve = null;
  function confirmDialog(title, text, okLabel, danger) {
    const d = $('#dialog');
    d.innerHTML = '<div class="d-ico">' + icon(danger ? 'trash' : 'info') + '</div><h4>' + esc(title) + '</h4><p>' + esc(text) + '</p>' +
      '<div class="d-actions"><button class="btn btn-ghost" data-d="0" type="button">Batal</button><button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-d="1" type="button">' + esc(okLabel) + '</button></div>';
    d.hidden = false;
    const ov = $('#overlay');
    const ovWasHidden = ov.hidden;
    ov.hidden = false; ov.style.zIndex = 55;
    requestAnimationFrame(() => { d.classList.add('show'); ov.classList.add('show'); });
    return new Promise((res) => {
      dialogResolve = (v) => {
        d.classList.remove('show');
        ov.style.zIndex = '';
        if (ovWasHidden) { ov.classList.remove('show'); setTimeout(() => { ov.hidden = true; }, 250); }
        setTimeout(() => { d.hidden = true; }, 220);
        dialogResolve = null; res(v);
      };
      $$('[data-d]', d).forEach((b) => b.addEventListener('click', () => dialogResolve(b.dataset.d === '1')));
    });
  }
  function closeDialog(v) { if (dialogResolve) dialogResolve(v); }

  function toast(msg, type) {
    type = type || 'info';
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML = '<span class="t-ico">' + icon(type === 'success' ? 'check' : type === 'error' ? 'x' : 'info') + '</span><span>' + esc(msg) + '</span>';
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, type === 'error' ? 4500 : 2600);
  }

  /* ================= Form tambah / edit ================= */
  function openForm(opts) {
    const t = opts.tx;
    state.form = {
      mode: t ? 'edit' : 'add',
      id: t ? t.id : null,
      originalType: t ? t.type : null,
      pending: t ? !!t.pending : false,
      type: t ? t.type : (opts.type || 'out'),
      amount: t ? t.amount : 0,
      category: t ? t.category : '',
      method: t ? t.method : '',
      date: t ? t.date : today(),
      note: t ? t.note : '',
      receipt: t ? t.receipt : '',
      receiptId: '',
      thumb: '',
      scanning: false,
      hint: '',
      saved: false,
      errors: {}
    };
    const sh = openSheet(
      '<div class="sheet-head"><h3>' + (t ? 'Edit transaksi' : 'Tambah transaksi') + '</h3><button class="icon-btn" data-close type="button" aria-label="Tutup">' + icon('x') + '</button></div>' +
      '<div class="sheet-body" id="f-body"></div>' +
      '<div class="sheet-foot">' + (t ? '<button class="btn btn-danger" id="f-del" type="button" style="flex:0 0 56px;padding:0" aria-label="Hapus">' + icon('trash') + '</button>' : '') +
      '<button class="btn btn-primary" id="f-save" type="button">' + icon('check') + (t ? 'Simpan perubahan' : 'Simpan') + '</button></div>',
      onFormClose
    );
    $('[data-close]', sh).addEventListener('click', closeSheet);
    $('#f-save', sh).addEventListener('click', saveForm);
    const del = $('#f-del', sh);
    if (del) del.addEventListener('click', () => deleteTx(t));
    renderFormBody();
    if (!t && !opts.noFocus) { const a = $('#f-amount'); if (a) a.focus({ preventScroll: true }); }
  }
  function onFormClose() {
    const f = state.form;
    if (f && f.mode === 'add' && f.receiptId && !f.saved) api('discardReceipt', { fileId: f.receiptId }).catch(() => {});
    state.form = null;
  }
  function renderFormBody() {
    const f = state.form;
    const body = $('#f-body');
    if (!f || !body) return;
    const cats = (f.type === 'in' ? state.settings.in : state.settings.out).slice();
    if (f.category && cats.indexOf(f.category) < 0) cats.unshift(f.category); // kategori lama yang sudah tidak ada di daftar
    const methods = state.settings.methods.slice();
    if (f.method && methods.indexOf(f.method) < 0) methods.unshift(f.method);
    const e = f.errors;
    let html = '<div class="seg" data-v="' + f.type + '"><span class="seg-pill"></span>' +
      '<button data-type="out" class="' + (f.type === 'out' ? 'active' : '') + '" type="button">Pengeluaran</button>' +
      '<button data-type="in" class="' + (f.type === 'in' ? 'active' : '') + '" type="button">Pemasukan</button></div>';

    if (f.scanning) {
      html += '<div class="receipt-preview">' + (f.thumb ? '<img src="' + f.thumb + '" alt="">' : '') + '<div class="scan-loading"><span class="spinner"></span><div><b>Membaca struk…</b>Menyimpan foto ke Drive dan mengisi data otomatis</div></div></div>';
    } else if (f.thumb || f.receipt) {
      html += '<div class="receipt-preview">' + (f.thumb ? '<img src="' + f.thumb + '" alt="">' : '<span class="tx-ico">🧾</span>') +
        '<div><b>Struk terlampir</b>' + (f.receipt ? '<a href="' + esc(f.receipt) + '" target="_blank" rel="noopener" style="color:var(--primary-ink);font-weight:700">Lihat di Drive</a>' : 'Tersimpan setelah disimpan') + '</div>' +
        '<button class="icon-btn" data-rescan type="button" aria-label="Ganti foto struk">' + icon('camera') + '</button></div>';
    } else if (f.mode === 'add' || !f.receipt) {
      html += '<div class="receipt-actions"><button data-scan="camera" type="button">' + icon('camera') + 'Foto struk</button><button data-scan="gallery" type="button">' + icon('image') + 'Upload struk</button></div>';
    }
    if (f.hint) html += '<div class="ai-hint">' + esc(f.hint) + '</div>';

    html += '<div class="amount-box' + (e.amount ? ' invalid' : '') + '"><small>Nominal</small><div class="amount-row"><span>Rp</span>' +
      '<input id="f-amount" class="amount-input num" inputmode="numeric" pattern="[0-9]*" placeholder="0" autocomplete="off" value="' + (f.amount ? nf.format(f.amount) : '') + '" aria-label="Nominal"></div></div>' +
      (e.amount ? '<p class="err">' + e.amount + '</p>' : '');

    html += '<div class="field pick-group' + (e.category ? ' invalid' : '') + '"><div class="field-label">Kategori</div><div class="pick-grid">' +
      (cats.length ? '' : '<p class="muted" style="grid-column:1/-1;font-size:13px;margin:0">Memuat daftar kategori dari sheet… tekan tombol muat ulang jika tidak muncul.</p>') +
      cats.map((c) => '<button class="pick' + (c === f.category ? ' active' : '') + '" data-cat="' + esc(c) + '" type="button"><span class="em">' + catEmoji(c, f.type) + '</span>' + esc(c) + '</button>').join('') +
      '</div>' + (e.category ? '<p class="err">' + e.category + '</p>' : '') + '</div>';

    html += '<div class="field pick-group' + (e.method ? ' invalid' : '') + '"><div class="field-label">Metode bayar</div><div class="pick-row">' +
      methods.map((m) => '<button class="chip' + (m === f.method ? ' active' : '') + '" data-method="' + esc(m) + '" type="button"><span class="em">' + methodEmoji(m) + '</span>' + esc(m) + '</button>').join('') +
      '</div>' + (e.method ? '<p class="err">' + e.method + '</p>' : '') + '</div>';

    const t = today(), y = addDays(t, -1);
    html += '<div class="field"><div class="field-label">Tanggal <em>' + fmtLong(f.date) + '</em></div><div class="date-quick">' +
      '<button class="chip' + (f.date === t ? ' active' : '') + '" data-date="' + t + '" type="button">Hari ini</button>' +
      '<button class="chip' + (f.date === y ? ' active' : '') + '" data-date="' + y + '" type="button">Kemarin</button></div>' +
      '<input id="f-date" class="input' + (e.date ? ' invalid' : '') + '" type="date" value="' + f.date + '" max="' + addDays(t, 366) + '"></div>';

    html += '<div class="field"><label for="f-note">Catatan <em>opsional</em></label><input id="f-note" class="input" maxlength="200" placeholder="Contoh: makan siang di kantin" value="' + esc(f.note) + '" enterkeyhint="done"></div>';

    body.innerHTML = html;

    $$('[data-type]', body).forEach((b) => b.addEventListener('click', () => {
      if (f.type === b.dataset.type) return;
      f.type = b.dataset.type;
      const list = f.type === 'in' ? state.settings.in : state.settings.out;
      if (list.indexOf(f.category) < 0) f.category = '';
      f.errors = {};
      renderFormBody();
    }));
    const amt = $('#f-amount', body);
    amt.addEventListener('input', () => {
      const digits = amt.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 13);
      f.amount = digits ? Number(digits) : 0;
      amt.value = digits ? nf.format(f.amount) : '';
      if (f.errors.amount && f.amount > 0) { delete f.errors.amount; $('.amount-box', body).classList.remove('invalid'); const er = $('.amount-box + .err', body); if (er) er.remove(); }
    });
    $$('[data-cat]', body).forEach((b) => b.addEventListener('click', () => {
      f.category = b.dataset.cat; delete f.errors.category;
      $$('[data-cat]', body).forEach((x) => x.classList.toggle('active', x === b));
      const g = b.closest('.pick-group'); g.classList.remove('invalid'); const er = $('.err', g); if (er) er.remove();
    }));
    $$('[data-method]', body).forEach((b) => b.addEventListener('click', () => {
      f.method = b.dataset.method; delete f.errors.method;
      $$('[data-method]', body).forEach((x) => x.classList.toggle('active', x === b));
      const g = b.closest('.pick-group'); g.classList.remove('invalid'); const er = $('.err', g); if (er) er.remove();
    }));
    $$('[data-date]', body).forEach((b) => b.addEventListener('click', () => { f.date = b.dataset.date; renderFormBody(); }));
    $('#f-date', body).addEventListener('change', (ev) => { if (ev.target.value) { f.date = ev.target.value; renderFormBody(); } });
    const note = $('#f-note', body);
    note.addEventListener('input', () => { f.note = note.value; });
    note.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { note.blur(); } });
    $$('[data-scan]', body).forEach((b) => b.addEventListener('click', () => pickFile(b.dataset.scan)));
    const rs = $('[data-rescan]', body);
    if (rs) rs.addEventListener('click', () => pickFile('camera'));
    const btn = $('#f-save');
    if (btn) btn.disabled = f.scanning;
  }

  function validateForm(f) {
    const e = {};
    if (!f.amount || f.amount <= 0) e.amount = 'Nominal wajib diisi dan harus lebih dari 0.';
    if (!f.category) e.category = 'Pilih kategori dulu.';
    if (!f.method) e.method = 'Pilih metode bayar dulu.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) e.date = 'Tanggal tidak valid.';
    return e;
  }

  async function saveForm() {
    const f = state.form;
    if (!f || f.scanning) return;
    f.errors = validateForm(f);
    if (Object.keys(f.errors).length) {
      renderFormBody();
      const first = $('.invalid', $('#f-body'));
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (navigator.vibrate) navigator.vibrate(30);
      toast(Object.values(f.errors)[0], 'error');
      return;
    }
    const btn = $('#f-save');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2.5px;border-color:rgba(255,255,255,.4);border-top-color:#fff"></span>Menyimpan…';
    const payload = { type: f.type, amount: f.amount, category: f.category, method: f.method, date: f.date, note: f.note.trim(), receipt: f.receipt };

    try {
      if (f.mode === 'add') {
        payload.id = newId(f.type);
        try {
          const saved = await api('add', payload);
          state.tx.push(Object.assign({}, payload, saved));
          toast('Tersimpan ke Google Sheets', 'success');
        } catch (err) {
          if (!err.network) throw err;
          setQueue(queue().concat([payload]));
          state.tx.push(Object.assign({}, payload, { pending: true, created: new Date().toISOString() }));
          toast('Sedang offline. Disimpan di HP dan dikirim otomatis saat online.', 'info');
        }
      } else if (f.pending) {
        // Transaksi offline yang belum terkirim: ubah langsung di antrean
        const q = queue().map((x) => (x.id === f.id ? Object.assign({}, x, payload, { id: f.id }) : x));
        setQueue(q);
        const i = state.tx.findIndex((x) => x.id === f.id);
        if (i >= 0) state.tx[i] = Object.assign({}, state.tx[i], payload, { id: f.id });
        toast('Perubahan disimpan (menunggu online)', 'info');
      } else {
        payload.id = f.id;
        payload.originalType = f.originalType;
        const saved = await api('update', payload);
        const i = state.tx.findIndex((x) => x.id === f.id);
        const next = Object.assign({}, state.tx[i], payload, saved);
        delete next.originalType;
        if (i >= 0) state.tx[i] = next;
        toast('Perubahan tersimpan', 'success');
      }
      f.saved = true;
      saveCache();
      closeSheet();
      renderPage();
    } catch (err) {
      toast(err.network ? 'Tidak ada koneksi. Edit butuh internet, coba lagi nanti.' : err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = icon('check') + (f.mode === 'add' ? 'Simpan' : 'Simpan perubahan');
    }
  }

  async function deleteTx(t) {
    const ok = await confirmDialog('Hapus transaksi ini?', (t.type === 'in' ? 'Pemasukan ' : 'Pengeluaran ') + rp(t.amount) + ' (' + (t.category || '-') + ', ' + fmtDay(t.date) + ') akan dihapus dari Google Sheets. Tindakan ini tidak bisa dibatalkan.', 'Hapus', true);
    if (!ok) return;
    try {
      if (t.pending) setQueue(queue().filter((q) => q.id !== t.id));
      else await api('delete', { id: t.id, type: t.type });
      state.tx = state.tx.filter((x) => x.id !== t.id);
      saveCache();
      if (state.form) state.form.saved = true;
      closeSheet();
      renderPage();
      toast('Transaksi dihapus', 'success');
    } catch (err) {
      toast(err.network ? 'Tidak ada koneksi. Hapus butuh internet.' : err.message, 'error');
    }
  }

  /* ---------- Detail transaksi ---------- */
  function openDetail(t) {
    const sh = openSheet(
      '<div class="sheet-head"><h3>Detail transaksi</h3><button class="icon-btn" data-close type="button" aria-label="Tutup">' + icon('x') + '</button></div>' +
      '<div class="sheet-body"><div class="detail-amt"><div class="tx-ico ' + t.type + '">' + catEmoji(t.category, t.type) + '</div>' +
      '<b class="num" style="color:' + (t.type === 'in' ? 'var(--income-ink)' : 'var(--text)') + '">' + (t.type === 'in' ? '+' : '-') + rp(t.amount).replace('-', '') + '</b>' +
      '<span class="muted">' + (t.type === 'in' ? 'Pemasukan' : 'Pengeluaran') + (t.pending ? ' · belum terkirim' : '') + '</span></div>' +
      '<div class="kv"><div><span>Kategori</span><b>' + esc(t.category || '-') + '</b></div>' +
      '<div><span>Metode bayar</span><b>' + esc(t.method || '-') + '</b></div>' +
      '<div><span>Tanggal</span><b>' + fmtLong(t.date) + '</b></div>' +
      '<div><span>Catatan</span><b>' + esc(t.note || '-') + '</b></div>' +
      (t.receipt ? '<div><span>Struk</span><b><a href="' + esc(t.receipt) + '" target="_blank" rel="noopener">Lihat foto</a></b></div>' : '') +
      '</div></div>' +
      '<div class="sheet-foot"><button class="btn btn-danger" id="d-del" type="button">' + icon('trash') + 'Hapus</button><button class="btn btn-primary" id="d-edit" type="button">' + icon('edit') + 'Edit</button></div>'
    );
    $('[data-close]', sh).addEventListener('click', closeSheet);
    $('#d-del', sh).addEventListener('click', () => deleteTx(t));
    $('#d-edit', sh).addEventListener('click', () => {
      hideSheet();
      if (history.state && history.state.sheet) history.replaceState(null, '');
      setTimeout(() => openForm({ tx: t }), 120);
    });
  }

  /* ---------- Struk ---------- */
  function startScan(src) {
    if (!state.form) openForm({ noFocus: true });
    pickFile(src);
  }
  function pickFile(src) {
    if (!state.receiptEnabled && !DEMO) { toast('Fitur struk belum aktif. Isi GEMINI_API_KEY di Code.gs.', 'error'); return; }
    const inp = $(src === 'camera' ? '#file-camera' : '#file-gallery');
    inp.value = '';
    inp.click();
  }
  async function onFilePicked(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!state.form) openForm({ noFocus: true });
    const f = state.form;
    if (f.receiptId && f.mode === 'add') { api('discardReceipt', { fileId: f.receiptId }).catch(() => {}); f.receiptId = ''; f.receipt = ''; }
    try {
      const img = await compressImage(file, 1600, 0.82);
      f.thumb = img.thumb;
      f.scanning = true; f.hint = '';
      renderFormBody();
      const res = await api('scan', { image: img.base64, mimeType: 'image/jpeg', type: f.type }, null, 90000);
      if (state.form !== f) { if (res.receiptId) api('discardReceipt', { fileId: res.receiptId }).catch(() => {}); return; }
      f.scanning = false;
      f.receipt = res.receiptUrl || '';
      f.receiptId = res.receiptId || '';
      const p = res.parsed;
      if (p) {
        if (p.total > 0) f.amount = Math.round(p.total);
        if (p.date && p.date <= addDays(today(), 1) && p.date >= addDays(today(), -365)) f.date = p.date;
        const list = f.type === 'in' ? state.settings.in : state.settings.out;
        if (p.category && list.indexOf(p.category) >= 0) f.category = p.category;
        if (p.method && state.settings.methods.indexOf(p.method) >= 0) f.method = p.method;
        if (p.merchant && !f.note) f.note = p.merchant;
        f.errors = {};
        f.hint = res.warning || 'Terisi otomatis dari struk' + (p.merchant ? ' ' + p.merchant : '') + '. Cek lagi nominal, kategori, dan metode bayar sebelum menyimpan.';
        toast('Struk terbaca', 'success');
      } else {
        f.hint = res.warning || 'Struk tersimpan. Isi data secara manual.';
      }
      renderFormBody();
    } catch (err) {
      f.scanning = false;
      renderFormBody();
      toast(err.network ? 'Butuh internet untuk membaca struk.' : 'Gagal membaca struk: ' + err.message, 'error');
    }
  }
  function compressImage(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const data = c.toDataURL('image/jpeg', quality);
        const tc = document.createElement('canvas');
        const ts = 120 / Math.max(w, h);
        tc.width = Math.round(w * ts); tc.height = Math.round(h * ts);
        tc.getContext('2d').drawImage(c, 0, 0, tc.width, tc.height);
        URL.revokeObjectURL(url);
        resolve({ base64: data.split(',')[1], thumb: tc.toDataURL('image/jpeg', 0.7) });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Format foto tidak didukung.')); };
      img.src = url;
    });
  }

  /* ================= Install ke layar utama ================= */
  function platform() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    return { ios, android: /Android/.test(ua), standalone };
  }
  function installBanner() {
    const p = platform();
    if (p.standalone || lsGet(LS.installHide, false) || DEMO) return '';
    return '<div class="card" style="display:flex;gap:12px;align-items:center;margin-bottom:12px;padding:12px 14px">' +
      '<span class="qi" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--grad-soft);color:var(--primary-ink);flex:none">' + icon('download') + '</span>' +
      '<div style="flex:1;font-size:13px"><b>Pasang ke layar utama</b><div class="muted">Buka seperti aplikasi, lebih cepat mencatat.</div></div>' +
      '<button class="btn btn-primary" data-act="install" type="button" style="height:38px;font-size:13px;padding:0 12px">Pasang</button>' +
      '<button class="icon-btn" data-act="install-hide" type="button" aria-label="Sembunyikan" style="width:32px;height:32px;box-shadow:none">' + icon('x') + '</button></div>';
  }
  async function showInstallGuide() {
    const p = platform();
    if (state.installEvt) {
      state.installEvt.prompt();
      const r = await state.installEvt.userChoice;
      state.installEvt = null;
      if (r.outcome === 'accepted') toast('Aplikasi terpasang di layar utama', 'success');
      return;
    }
    const steps = p.ios
      ? ['Pastikan halaman ini dibuka di <b>Safari</b> (bukan Chrome atau browser di dalam aplikasi lain).',
        'Tap tombol <b>Bagikan</b> ' + '<span style="display:inline-block;width:18px;vertical-align:-3px">' + icon('share') + '</span> di bar bawah Safari.',
        'Gulir ke bawah, pilih <b>Tambahkan ke Layar Utama</b> (Add to Home Screen).',
        'Pastikan "Buka sebagai Aplikasi Web" aktif jika muncul, lalu tap <b>Tambah</b>.',
        'Buka aplikasi dari ikon baru di layar utama, lalu login sekali lagi di sana.']
      : ['Buka halaman ini di <b>Google Chrome</b>.',
        'Tap menu <b>⋮</b> di kanan atas.',
        'Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.',
        'Tap <b>Instal</b>. Ikon akan muncul di layar utama dan laci aplikasi.',
        'Buka dari ikon tersebut. Login biasanya sudah tersimpan.'];
    const sh = openSheet('<div class="sheet-head"><h3>Pasang di ' + (p.ios ? 'iPhone' : 'Android') + '</h3><button class="icon-btn" data-close type="button" aria-label="Tutup">' + icon('x') + '</button></div>' +
      '<div class="sheet-body"><ol style="padding-left:20px;margin:6px 0 10px;display:grid;gap:12px;font-size:15px">' + steps.map((s) => '<li>' + s + '</li>').join('') + '</ol></div>');
    $('[data-close]', sh).addEventListener('click', closeSheet);
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); state.installEvt = e; });

  /* ================= Login ================= */
  function showLogin(msg) {
    $('#app').classList.add('hidden');
    $('#login').classList.remove('hidden');
    hideSplash();
    $('#login-error').textContent = msg || '';
    if (!CFG.GOOGLE_CLIENT_ID) {
      $('#gsi-button').innerHTML = '';
      $('#login-error').textContent = msg || 'GOOGLE_CLIENT_ID di config.js belum diisi. Gunakan kunci akses.';
      $('#key-form').classList.remove('hidden');
      return;
    }
    waitFor(() => window.google && google.accounts && google.accounts.id, 10000).then((ok) => {
      if (!ok) {
        $('#login-error').textContent = 'Tombol Google gagal dimuat. Cek internet atau gunakan kunci akses.';
        $('#key-form').classList.remove('hidden');
        return;
      }
      google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: onGoogleCredential, ux_mode: 'popup', auto_select: false, itp_support: true });
      const w = Math.min(320, $('.login-card').clientWidth - 48);
      google.accounts.id.renderButton($('#gsi-button'), { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', logo_alignment: 'left', locale: 'id', width: w });
    });
  }
  async function onGoogleCredential(resp) {
    $('#login-error').textContent = 'Memeriksa akun…';
    try {
      const d = await api('login.google', null, { idToken: resp.credential });
      onLoggedIn(d);
    } catch (e) {
      $('#login-error').textContent = e.message;
    }
  }
  async function onKeySubmit(ev) {
    ev.preventDefault();
    const key = $('#key-input').value.trim();
    if (!key) { $('#login-error').textContent = 'Kunci akses masih kosong.'; return; }
    $('#login-error').textContent = 'Memeriksa kunci…';
    try {
      const d = await api('login.key', null, { key });
      onLoggedIn(d);
    } catch (e) {
      $('#login-error').textContent = e.message;
    }
  }
  function onLoggedIn(d) {
    state.session = d.session;
    state.user = { email: d.email, name: d.name, picture: d.picture };
    lsSet(LS.session, d.session);
    lsSet(LS.user, state.user);
    $('#key-input').value = '';
    showApp();
    bootstrap(true);
  }
  async function confirmLogout() {
    const n = queue().length;
    const ok = await confirmDialog('Keluar dari aplikasi?', n ? 'Ada ' + n + ' transaksi offline yang belum terkirim dan akan ikut terhapus dari HP ini.' : 'Data tetap aman di Google Sheets. Kamu perlu login lagi untuk membuka aplikasi.', 'Keluar', !!n);
    if (!ok) return;
    if (!DEMO) api('logout').catch(() => {});
    forceLogout('');
  }
  function forceLogout(msg) {
    state.session = null; state.user = null; state.tx = []; state.loaded = false;
    [LS.session, LS.user, LS.cache, LS.queue].forEach(lsDel);
    try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) { /* abaikan */ }
    hideSheet();
    if (DEMO) { showApp(); bootstrap(true); return; }
    showLogin(msg);
  }

  /* ================= Start ================= */
  function waitFor(fn, ms) {
    return new Promise((res) => {
      const t0 = Date.now();
      (function loop() { if (fn()) res(true); else if (Date.now() - t0 > ms) res(false); else setTimeout(loop, 120); })();
    });
  }
  function hideSplash() {
    const s = $('#splash');
    if (!s) return;
    s.classList.add('fade');
    setTimeout(() => s.remove(), 400);
  }
  function showApp() {
    $('#login').classList.add('hidden');
    $('#app').classList.remove('hidden');
    hideSplash();
    greet();
    go(state.page || 'home');
  }
  function fillIcons() {
    $$('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
    $('#btn-refresh').innerHTML = icon('refresh');
  }

  function init() {
    fillIcons();
    $$('.nav-btn').forEach((b) => b.addEventListener('click', () => go(b.dataset.nav)));
    $('#fab').addEventListener('click', () => openForm({}));
    $('#btn-refresh').addEventListener('click', () => bootstrap(false));
    $('#overlay').addEventListener('click', () => { if (!$('#dialog').hidden) closeDialog(false); else closeSheet(); });
    $('#file-camera').addEventListener('change', onFilePicked);
    $('#file-gallery').addEventListener('change', onFilePicked);
    $('#btn-key-toggle').addEventListener('click', () => { $('#key-form').classList.toggle('hidden'); $('#key-input').focus(); });
    $('#key-form').addEventListener('submit', onKeySubmit);
    window.addEventListener('online', () => { toast('Kembali online', 'info'); flushQueue(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.session && state.loaded && !state.form) bootstrap(true);
    });

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    if (DEMO) { state.session = 'demo'; state.user = { name: 'Mode Demo', email: 'demo@contoh.id' }; }
    if (!state.session) { showLogin(''); return; }

    const cache = lsGet(LS.cache, null);
    if (cache && !DEMO) { applyBootstrap(cache); }
    showApp();
    bootstrap(true);
    if (new URLSearchParams(location.search).has('add')) {
      history.replaceState(null, '', location.pathname);
      setTimeout(() => openForm({ noFocus: true }), 300);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
