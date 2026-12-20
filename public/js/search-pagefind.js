(() => {
  const input = document.getElementById('pf-input');
  const form = document.getElementById('pf-form');
  const status = document.getElementById('pf-status');
  const resultsEl = document.getElementById('pf-results');
  if (!input || !form || !status || !resultsEl) return;

  let pf = null;
  async function loadPagefind() {
    if (pf) return pf;
    try {
      pf = await import('/pagefind/pagefind.js');
      if (pf.init) await pf.init();
      return pf;
    } catch (err) {
      status.textContent = '搜索索引加载失败，请稍后刷新页面或直接通过节点名录与疑问汇编浏览。';
      return null;
    }
  }

  async function runSearch(raw) {
    const q = (raw || '').trim();
    resultsEl.innerHTML = '';
    if (!q) {
      status.textContent = '请输入关键词开始检索。';
      return;
    }
    status.textContent = '正在检索…';
    const mod = await loadPagefind();
    if (!mod) return;
    const res = await mod.search(q);
    if (!res.results.length) {
      status.textContent = `未找到与“${q}”相关的页面。`;
      return;
    }
    status.textContent = `共找到 ${res.results.length} 条相关结果。`;
    const top = res.results.slice(0, 20);
    const loaded = await Promise.all(top.map((r) => r.data()));
    for (const item of loaded) {
      const card = document.createElement('article');
      card.className = 'dh-folio';
      const h3 = document.createElement('h3');
      const a = document.createElement('a');
      a.href = item.url;
      a.textContent = (item.meta && item.meta.title) || item.url;
      h3.appendChild(a);
      const p = document.createElement('p');
      p.className = 'dh-folio-meta';
      p.textContent = (item.excerpt || '').replace(/<[^>]+>/g, '');
      card.appendChild(h3);
      card.appendChild(p);
      resultsEl.appendChild(card);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch(input.value);
  });

  const params = new URLSearchParams(window.location.search);
  const initQ = params.get('q');
  if (initQ) {
    input.value = initQ;
    runSearch(initQ);
  }
})();
