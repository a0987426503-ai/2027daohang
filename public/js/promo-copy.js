document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const text = btn.getAttribute('data-copy') || '';
    const state = btn.querySelector('[data-copy-state]');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        if (state) state.textContent = '已复制';
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      if (state) state.textContent = '请手动复制';
    }
    setTimeout(() => {
      if (state) state.textContent = '点击复制';
    }, 2200);
  });
});
