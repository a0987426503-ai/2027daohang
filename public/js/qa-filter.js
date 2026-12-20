(() => {
  const q = document.getElementById('qa-q');
  const grp = document.getElementById('qa-group');
  const count = document.getElementById('qa-count');
  if (!q || !grp || !count) return;
  const items = Array.from(document.querySelectorAll('.dh-faq-item'));
  function apply() {
    const kw = (q.value || '').trim().toLowerCase();
    const g = grp.value;
    let vis = 0;
    for (const el of items) {
      const text = (el.textContent || '').toLowerCase();
      const okKw = !kw || text.includes(kw);
      const okG = !g || el.dataset.group === g;
      const show = okKw && okG;
      el.style.display = show ? '' : 'none';
      if (show) vis++;
    }
    count.textContent = `显示 ${vis} 条`;
  }
  q.addEventListener('input', apply);
  grp.addEventListener('change', apply);
})();
