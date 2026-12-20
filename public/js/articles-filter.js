(() => {
  const q = document.getElementById('art-q');
  const cat = document.getElementById('art-cat');
  const count = document.getElementById('art-count');
  if (!q || !cat || !count) return;
  const cards = Array.from(document.querySelectorAll('[data-article-card]'));
  function apply() {
    const kw = (q.value || '').trim().toLowerCase();
    const c = cat.value;
    let vis = 0;
    for (const el of cards) {
      const okKw = !kw || (el.dataset.text || '').includes(kw);
      const okC = !c || el.dataset.cat === c;
      const show = okKw && okC;
      el.style.display = show ? '' : 'none';
      if (show) vis++;
    }
    count.textContent = `显示 ${vis} 篇`;
  }
  q.addEventListener('input', apply);
  cat.addEventListener('change', apply);
})();
