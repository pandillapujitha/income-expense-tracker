(() => {
  const CATS = {
    income: { Salary:'💰', Freelance:'💻', Business:'🏢', Investments:'📊', Gift:'🎁', Other:'✨' },
    expense: { Food:'🍔', Rent:'🏠', Transport:'🚌', Shopping:'🛍️', Bills:'💡', Health:'💊', Entertainment:'🎬', Education:'🎓', Other:'📦' }
  };
  const $ = id => document.getElementById(id);
  const KEY = 'ledgerly_tx', THEME = 'ledgerly_theme';
  const fmt = n => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let tx = [];
  try { tx = JSON.parse(localStorage.getItem(KEY)) || []; } catch { tx = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tx)); } catch {} };
  const today = () => new Date().toISOString().slice(0, 10);
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const curType = () => document.querySelector('input[name=type]:checked').value;

  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200); }

  // Theme
  function setTheme(t) { document.documentElement.dataset.theme = t; $('themeBtn').textContent = t === 'dark' ? '☀️' : '🌙'; try { localStorage.setItem(THEME, t); } catch {} }
  let saved = null; try { saved = localStorage.getItem(THEME); } catch {}
  setTheme(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

  // Categories
  function fillCats() {
    $('category').innerHTML = Object.keys(CATS[curType()]).map(c => `<option>${c}</option>`).join('');
  }
  const all = [...new Set([...Object.keys(CATS.income), ...Object.keys(CATS.expense)])];
  $('fCat').innerHTML = '<option value="all">All categories</option>' + all.map(c => `<option>${c}</option>`).join('');
  document.querySelectorAll('input[name=type]').forEach(r => r.onchange = fillCats);
  fillCats(); $('date').value = today();

  // Validation
  function setErr(id, msg) { $(id).textContent = msg; $(id).parentElement.classList.toggle('bad', !!msg); return !msg; }
  function validate() {
    const title = $('title').value.trim(), amt = parseFloat($('amount').value), d = $('date').value;
    const a = setErr('eTitle', title.length < 2 ? 'Enter a title of at least 2 characters.' : '');
    const b = setErr('eAmount', !(amt > 0) ? 'Enter an amount greater than 0.' : amt > 1e9 ? 'Amount is too large.' : '');
    const c = setErr('eDate', !d ? 'Choose a date.' : d > today() ? 'Date cannot be in the future.' : '');
    return a && b && c;
  }

  $('form').addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) return;
    tx.unshift({ id: Date.now() + Math.random().toString(16).slice(2), type: curType(), title: $('title').value.trim(),
      amount: Math.round(parseFloat($('amount').value) * 100) / 100, category: $('category').value, date: $('date').value });
    save(); e.target.reset(); fillCats(); $('date').value = today(); render(); toast('Transaction added');
  });

  // Filters
  ['search', 'fType', 'fCat', 'fMonth'].forEach(id => $(id).addEventListener('input', render));
  $('reset').onclick = () => { $('search').value = ''; $('fType').value = 'all'; $('fCat').value = 'all'; $('fMonth').value = ''; render(); };
  const filtered = () => {
    const q = $('search').value.trim().toLowerCase(), t = $('fType').value, c = $('fCat').value, m = $('fMonth').value;
    return tx.filter(x => (t === 'all' || x.type === t) && (c === 'all' || x.category === c) && (!m || x.date.startsWith(m)) && (!q || x.title.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  // Render
  function render() {
    const inc = tx.filter(x => x.type === 'income').reduce((s, x) => s + x.amount, 0);
    const exp = tx.filter(x => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    $('income').textContent = fmt(inc); $('expense').textContent = fmt(exp); $('balance').textContent = (inc - exp < 0 ? '-' : '') + fmt(Math.abs(inc - exp));
    const rows = filtered();
    $('empty').hidden = rows.length > 0;
    $('empty').textContent = tx.length ? 'No transactions match your filters.' : 'No transactions yet. Add your first one to get started.';
    $('list').innerHTML = rows.map(x => `<li class="tx" data-id="${x.id}">
      <span class="ic">${CATS[x.type][x.category] || '📦'}</span>
      <div class="info"><b>${esc(x.title)}</b><small>${x.category} • ${new Date(x.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>
      <span class="amt ${x.type}">${x.type === 'income' ? '+' : '-'}${fmt(x.amount)}</span>
      <button class="del" aria-label="Delete ${esc(x.title)}">🗑️</button></li>`).join('');
  }
  $('list').addEventListener('click', e => {
    const btn = e.target.closest('.del'); if (!btn) return;
    const li = btn.closest('.tx');
    if (!confirm('Delete this transaction?')) return;
    li.classList.add('out');
    setTimeout(() => { tx = tx.filter(x => x.id !== li.dataset.id); save(); render(); toast('Transaction deleted'); }, 230);
  });

  // CSV export
  $('exportBtn').onclick = () => {
    const rows = filtered();
    if (!rows.length) return toast('Nothing to export');
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const csv = ['Date,Type,Category,Title,Amount', ...rows.map(x => [x.date, x.type, x.category, q(x.title), x.amount.toFixed(2)].join(','))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `transactions-${today()}.csv`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('CSV exported');
  };

  render();
})();
