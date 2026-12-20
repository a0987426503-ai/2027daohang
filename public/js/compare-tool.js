(() => {
  const pEl = document.getElementById('calc-price');
  const gEl = document.getElementById('calc-gb');
  const cEl = document.getElementById('calc-cycle');
  const out = document.getElementById('calc-out');
  if (pEl && gEl && cEl && out) {
    const calc = () => {
      const price = Math.max(0.01, Number(pEl.value) || 0);
      const gb = Math.max(0.01, Number(gEl.value) || 0);
      const mult = Number(cEl.value) || 1;
      out.textContent = `¥${(price / (gb * mult)).toFixed(3)} / GB`;
    };
    [pEl, gEl, cEl].forEach((el) => el.addEventListener('input', calc));
    calc();
  }

  const q = document.getElementById('tier-q');
  const cyc = document.getElementById('tier-cycle');
  const srt = document.getElementById('tier-sort');
  const tbody = document.getElementById('tier-tbody');
  const count = document.getElementById('tier-visible-count');
  if (!q || !cyc || !srt || !tbody || !count) return;

  const params = new URLSearchParams(window.location.search);
  if (params.get('cycle')) cyc.value = params.get('cycle');

  function apply() {
    const rows = Array.from(tbody.querySelectorAll('[data-tier-row]'));
    const sortMode = srt.value;
    rows.sort((a, b) => {
      if (sortMode === 'price-asc') return Number(a.dataset.price) - Number(b.dataset.price);
      if (sortMode === 'pergb-asc') return Number(a.dataset.pergb) - Number(b.dataset.pergb);
      return Number(a.dataset.rank) - Number(b.dataset.rank);
    });
    const kw = (q.value || '').trim().toLowerCase();
    const c = cyc.value;
    let vis = 0;
    for (const r of rows) {
      const ok = (!kw || (r.dataset.text || '').includes(kw)) && (!c || r.dataset.cycle === c);
      r.style.display = ok ? '' : 'none';
      if (ok) vis++;
      tbody.appendChild(r);
    }
    count.textContent = `显示 ${vis} 档`;
  }
  q.addEventListener('input', apply);
  cyc.addEventListener('change', apply);
  srt.addEventListener('change', apply);
  apply();
})();
