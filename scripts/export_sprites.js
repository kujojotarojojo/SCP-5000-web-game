(async () => {
  const waitFor = async (fn, timeout) => {
    timeout = timeout || 10000;
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { const v = fn(); if (v) return v; } catch (e) {}
      await new Promise(r => setTimeout(r, 200));
    }
    throw new Error('timeout');
  };
  const SPR = await waitFor(() => window.__spr);
  const keys = ['wilson_down_0', 'wilsonciv_down_0', 'mtf_down_0', 'npc_gale', 'npc_cook', 'npc_sara'].filter(k => SPR[k]);
  const cv = document.createElement('canvas');
  const cell = 84, pad = 14, cols = keys.length;
  cv.width = (cell + pad) * cols + pad;
  cv.height = cell + 2 * pad;
  const g = cv.getContext('2d');
  g.fillStyle = '#1a1f26';
  g.fillRect(0, 0, cv.width, cv.height);
  keys.forEach((k, i) => {
    const s = SPR[k];
    const sc = Math.min(cell / s.width, cell / s.height);
    const w = s.width * sc, h = s.height * sc;
    g.imageSmoothingEnabled = false;
    g.drawImage(s, pad + i * (cell + pad) + (cell - w) / 2, pad + (cell - h) / 2, w, h);
  });
  return { keys: keys.join(','), url: cv.toDataURL('image/png') };
})()
