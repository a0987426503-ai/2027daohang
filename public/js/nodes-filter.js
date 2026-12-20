(() => {
  const q = document.getElementById('node-filter-q');
  const proto = document.getElementById('node-filter-proto');
  const cycle = document.getElementById('node-filter-cycle');
  const count = document.getElementById('node-filter-count');
  if (!q || !proto || !cycle || !count) return;
  const cards = Array.from(document.querySelectorAll('[data-brand-card]'));
  function apply() {
    const kw = (q.value || '').trim().toLowerCase();
    const p = proto.value;
    const c = cycle.value;
    let visible = 0;
    for (const el of cards) {
      const okKw = !kw || (el.dataset.text || '').includes(kw);
      const okP = !p || (el.dataset.proto || '').split(',').includes(p);
      const okC = !c || (el.dataset.cycles || '').split(',').includes(c);
      const show = okKw && okP && okC;
      el.style.display = show ? '' : 'none';
      if (show) visible++;
    }
    count.textContent = `显示 ${visible} 家`;
  }
  q.addEventListener('input', apply);
  proto.addEventListener('change', apply);
  cycle.addEventListener('change', apply);
})();
