/* MPA chat — функция графигін және жүйе қисықтарын canvas-қа салу */
(function (G) {
  'use strict';
  const AB = G.AB;
  let RED = '#A50F1E', DARK = '#24282B', GRID = '#ECECEC', AXIS = '#9A9EA3', BG = '#fff';
  function themeColors() {
    if (typeof getComputedStyle === 'undefined') return;
    const cs = getComputedStyle(document.documentElement); const v = n => cs.getPropertyValue(n).trim();
    const dark = document.documentElement.dataset.theme === 'dark';
    RED = v('--red') || RED; DARK = v('--mark-dark') || DARK; BG = v('--card') || BG;
    GRID = dark ? '#262A30' : '#ECECEC'; AXIS = dark ? '#6C737D' : '#9A9EA3';
  }

  function setup(canvas) {
    const dpr = (G.devicePixelRatio || 1);
    const w = canvas.clientWidth || 520, h = canvas.clientHeight || 300;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function niceStep(span) { const raw = span / 8; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }

  function frame(ctx, w, h, X0, X1, Y0, Y1) {
    const sx = x => (x - X0) / (X1 - X0) * w, sy = y => h - (y - Y0) / (Y1 - Y0) * h;
    ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1; ctx.font = '11px Segoe UI, sans-serif'; ctx.fillStyle = AXIS;
    const sxs = niceStep(X1 - X0), sys = niceStep(Y1 - Y0);
    ctx.strokeStyle = GRID;
    for (let x = Math.ceil(X0 / sxs) * sxs; x <= X1; x += sxs) { ctx.beginPath(); ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), h); ctx.stroke(); }
    for (let y = Math.ceil(Y0 / sys) * sys; y <= Y1; y += sys) { ctx.beginPath(); ctx.moveTo(0, sy(y)); ctx.lineTo(w, sy(y)); ctx.stroke(); }
    ctx.strokeStyle = AXIS; ctx.lineWidth = 1.2;
    const ax = Math.min(Math.max(sy(0), 0), h), ay = Math.min(Math.max(sx(0), 0), w);
    ctx.beginPath(); ctx.moveTo(0, ax); ctx.lineTo(w, ax); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ay, 0); ctx.lineTo(ay, h); ctx.stroke();
    const fmt = v => (Math.abs(v) < 1e-9 ? '0' : (+v.toFixed(2)).toString());
    for (let x = Math.ceil(X0 / sxs) * sxs; x <= X1; x += sxs) if (Math.abs(x) > 1e-9) ctx.fillText(fmt(x), sx(x) + 2, Math.min(ax + 12, h - 2));
    for (let y = Math.ceil(Y0 / sys) * sys; y <= Y1; y += sys) if (Math.abs(y) > 1e-9) ctx.fillText(fmt(y), Math.min(ay + 3, w - 30), sy(y) - 2);
    return { sx, sy };
  }

  function drawFn(canvas, g) {
    const { ctx, w, h } = setup(canvas);
    const r = g.roots.filter(isFinite);
    const iv = (g.intervals || []).flatMap(i => [i.lo, i.hi]).filter(isFinite);
    const pts = r.concat(iv);
    let c = pts.length ? (Math.min(...pts) + Math.max(...pts)) / 2 : 0;
    let span = pts.length ? Math.max(8, (Math.max(...pts) - Math.min(...pts)) * 2.2 + 4) : 12;
    const X0 = c - span / 2, X1 = c + span / 2;
    const ys = []; for (let i = 0; i <= 400; i++) { const x = X0 + (X1 - X0) * i / 400; const y = g.f(x); if (isFinite(y)) ys.push(y); }
    ys.sort((a, b) => a - b);
    let Y0 = ys[Math.floor(ys.length * 0.05)] || -10, Y1 = ys[Math.floor(ys.length * 0.95)] || 10;
    Y0 = Math.min(Y0, -1); Y1 = Math.max(Y1, 1); const pad = (Y1 - Y0) * 0.15; Y0 -= pad; Y1 += pad;
    const { sx, sy } = frame(ctx, w, h, X0, X1, Y0, Y1);
    // теңсіздік шешімдерін бояу
    (g.intervals || []).forEach(I => {
      const a = Math.max(I.lo, X0), b = Math.min(I.hi, X1);
      ctx.fillStyle = 'rgba(165,15,30,0.10)'; ctx.fillRect(sx(a), 0, Math.max(sx(b) - sx(a), 3), h);
      ctx.strokeStyle = RED; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(sx(a), sy(0)); ctx.lineTo(sx(b), sy(0)); ctx.stroke();
    });
    ctx.strokeStyle = RED; ctx.lineWidth = 2.4; ctx.beginPath(); let pen = false;
    for (let i = 0; i <= 600; i++) {
      const x = X0 + (X1 - X0) * i / 600; const y = g.f(x);
      if (!isFinite(y) || y > Y1 + (Y1 - Y0) * 3 || y < Y0 - (Y1 - Y0) * 3) { pen = false; continue; }
      if (pen) ctx.lineTo(sx(x), sy(y)); else { ctx.moveTo(sx(x), sy(y)); pen = true; }
    }
    ctx.stroke();
    r.forEach(x => { ctx.fillStyle = DARK; ctx.beginPath(); ctx.arc(sx(x), sy(0), 5, 0, 7); ctx.fill(); ctx.fillStyle = DARK; ctx.font = 'bold 12px Segoe UI, sans-serif'; ctx.fillText((+x.toFixed(2)).toString().replace('-', '−'), sx(x) - 8, sy(0) - 10); });
  }

  // Жасырын қисық F(x,y)=0: «шаршылар» әдісі (marching squares)
  function drawImplicit(canvas, g) {
    const { ctx, w, h } = setup(canvas);
    const P = g.points || [];
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const cx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0, cy = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : 0;
    const span = Math.max(10, ...xs.map(x => Math.abs(x - cx) * 2.6 + 4), ...ys.map(y => Math.abs(y - cy) * 2.6 + 4));
    const ratio = h / w;
    const X0 = cx - span / 2, X1 = cx + span / 2, Y0 = cy - span * ratio / 2, Y1 = cy + span * ratio / 2;
    const { sx, sy } = frame(ctx, w, h, X0, X1, Y0, Y1);
    const colors = [RED, DARK, '#8A9099'];
    g.curves.forEach((F, k) => {
      const N = 160, M = Math.round(160 * ratio); const dx = (X1 - X0) / N, dy = (Y1 - Y0) / M;
      const val = []; for (let i = 0; i <= N; i++) { val.push([]); for (let j = 0; j <= M; j++) val[i].push(F(X0 + i * dx, Y0 + j * dy)); }
      ctx.strokeStyle = colors[k % 3]; ctx.lineWidth = 2.2; ctx.beginPath();
      const lerp = (a, b, va, vb) => a + (b - a) * (va / (va - vb));
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const x0 = X0 + i * dx, y0 = Y0 + j * dy;
        const v = [val[i][j], val[i + 1][j], val[i + 1][j + 1], val[i][j + 1]];
        const c = [[x0, y0], [x0 + dx, y0], [x0 + dx, y0 + dy], [x0, y0 + dy]];
        const cut = [];
        for (let e = 0; e < 4; e++) { const a = e, b = (e + 1) % 4; if ((v[a] > 0) !== (v[b] > 0)) cut.push([lerp(c[a][0], c[b][0], v[a], v[b]), lerp(c[a][1], c[b][1], v[a], v[b])]); }
        if (cut.length >= 2) { ctx.moveTo(sx(cut[0][0]), sy(cut[0][1])); ctx.lineTo(sx(cut[1][0]), sy(cut[1][1])); }
        if (cut.length === 4) { ctx.moveTo(sx(cut[2][0]), sy(cut[2][1])); ctx.lineTo(sx(cut[3][0]), sy(cut[3][1])); }
      }
      ctx.stroke();
    });
    P.forEach(p => { ctx.fillStyle = BG; ctx.strokeStyle = DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx(p[0]), sy(p[1]), 6, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = DARK; ctx.font = 'bold 12px Segoe UI, sans-serif'; ctx.fillText('(' + p.map(v => +v.toFixed(2)).join('; ').replace(/-/g, '−') + ')', sx(p[0]) + 8, sy(p[1]) - 8); });
  }

  AB.drawGraph = function (canvas, g) { if (!g) return; themeColors(); if (g.type === 'implicit') drawImplicit(canvas, g); else drawFn(canvas, g); };
})(typeof window !== 'undefined' ? window : globalThis);
