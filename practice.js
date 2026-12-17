/* MPA chat — жаттығу модулі: есеп генерациясы (3 деңгей), жауапты тексеру, типтік қателерді диагностикалау */
(function (G) {
  'use strict';
  const AB = G.AB; const { Q } = AB;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const nz = (a, b) => { let x = 0; while (x === 0) x = rnd(a, b); return x; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const sgn = (n, first) => (n < 0 ? (first ? '-' : ' - ') + Math.abs(n) : (first ? '' : ' + ') + n);
  function lin(a, v = 'x') { return a === 1 ? v : a === -1 ? '-' + v : a + v; }
  function polyStr(c2, c1, c0, v = 'x') {
    let s = '';
    if (c2) s += (c2 === 1 ? '' : c2 === -1 ? '-' : c2) + v + '^2';
    if (c1) s += (s ? (c1 < 0 ? ' - ' : ' + ') : (c1 < 0 ? '-' : '')) + (Math.abs(c1) === 1 ? '' : Math.abs(c1)) + v;
    if (c0) s += (s ? (c0 < 0 ? ' - ' : ' + ') : (c0 < 0 ? '-' : '')) + Math.abs(c0);
    return s || '0';
  }

  const TOPICS = {
    linear: 'Сызықтық теңдеу', quadratic: 'Квадрат теңдеу', system: 'Теңдеулер жүйесі', inequality: 'Теңсіздік'
  };
  AB.TOPICS = TOPICS;
  const br = (p, v = 'x') => (p === 0 ? v : '(' + v + sgn(p) + ')');          // (x + 3), (x - 2) немесе x
  const OPS = ['>', '<', '>=', '<='];
  /* Деңгейлер бір-бірінен есептің құрылымымен ажыратылады:
     A — бір-екі амалмен шығатын стандарт түр; B — қосымша бір түрлендіру (жақша, теріс коэффициент, толымсыз түр);
     C — бірнеше түрлендіру (бөлшек коэффициенттер, жақшаларды ашу, алмастыру, бөлшек-рационал өрнек). */
  const GEN = {
    linear: [
      // A: ax + b = c
      () => { const a = nz(2, 9), x = nz(-9, 9), b = nz(-15, 15); return { text: lin(a) + sgn(b) + ' = ' + (a * x + b), meta: { a, b, c: a * x + b } }; },
      // B: жақша және екі жақта да белгісіз: a(x + p) = bx + q
      () => { const a = nz(2, 6), p = nz(-7, 7), b = nz(-5, 5), x = nz(-8, 8); let bb = b === a ? b + 1 : b; const q = a * (x + p) - bb * x; return { text: a + br(p) + ' = ' + lin(bb) + sgn(q), meta: {} }; },
      // C: бөлшек коэффициенттер немесе бірнеше жақша
      () => pick([
        () => { const a = pick([2, 3, 4, 5]); let b = pick([3, 4, 5, 6]); if (b === a) b = a + 1; const x = a * b * nz(-3, 3); return { text: 'x/' + a + ' + x/' + b + ' = ' + (x / a + x / b), meta: {} }; },
        () => { const a = pick([2, 3, 4]); let b = pick([3, 5, 6]); if (b === a) b = 5; const m = nz(-4, 4), n = nz(-4, 4), x = nz(-9, 9); const p = a * m - x, q = b * n - x; return { text: br(p) + '/' + a + ' - ' + br(q) + '/' + b + ' = ' + (m - n), meta: {} }; },
        () => { const a = nz(2, 6), b = nz(2, 5); let c = nz(-4, 4); if (a - b - c === 0) c += 1; const p = nz(-5, 5), q = nz(-5, 5), r = nz(-5, 5), x = nz(-7, 7); const d = a * (x + p) - b * (x + q) - c * (x + r); return { text: a + br(p) + ' - ' + b + br(q) + ' = ' + (c === 1 ? '' : c === -1 ? '-' : c) + br(r) + (d ? sgn(d) : ''), meta: {} }; }
      ])()
    ],
    quadratic: [
      // A: келтірілген квадрат теңдеу, бүтін түбірлер
      () => { const r1 = nz(-6, 6), r2 = nz(-6, 6); return { text: polyStr(1, -(r1 + r2), r1 * r2) + ' = 0', meta: { roots: [r1, r2] } }; },
      // B: бас коэффициенті 1-ден өзге немесе толымсыз квадрат теңдеу
      () => pick([
        () => { const a = pick([2, 3, -1, -2]), r1 = nz(-5, 5), r2 = nz(-5, 5); return { text: polyStr(a, -a * (r1 + r2), a * r1 * r2) + ' = 0', meta: {} }; },
        () => { const a = nz(1, 5), r = nz(1, 6); return { text: polyStr(a, 0, -a * r * r) + ' = 0', meta: {} }; },
        () => { const a = nz(1, 5), r = nz(-6, 6); return { text: polyStr(a, -a * r, 0) + ' = 0', meta: {} }; }
      ])(),
      // C: бөлшек түбір, биквадрат теңдеу немесе жақшаларды ашуды талап ететін түр
      () => pick([
        () => { const p = pick([2, 3, 5]); let q = nz(-7, 7); if (q % p === 0) q += 1; const r = nz(-5, 5); return { text: polyStr(p, -(q + p * r), q * r) + ' = 0', meta: {} }; },
        () => { const b = pick([4, 9, 16]), c = pick([1, 4, 9]); return { text: 'x^4 - ' + (b + c) + 'x^2 + ' + b * c + ' = 0', meta: {} }; },
        () => { const r1 = nz(-5, 5); let r2 = nz(-5, 5); if (r2 === r1) r2 = r1 + 2; const t = nz(-3, 3); const m = r1 + t, n = r2 - t, c = m * n - r1 * r2; if (c === 0 || m === 0 || n === 0) return { text: '(x' + sgn(-r1 - 1) + ')^2 = 16', meta: {} }; return { text: br(-m) + br(-n) + ' = ' + c, meta: {} }; },
        () => { const r1 = nz(-4, 4), k = nz(1, 5); return { text: '(x' + sgn(-r1) + ')^2 = ' + k * k, meta: {} }; }
      ])()
    ],
    system: [
      // A: қосу тәсілімен бірден шығатын жүйе
      () => { const x = nz(-6, 6), y = nz(-6, 6); return { text: 'x + y = ' + (x + y) + '; x - y = ' + (x - y) }; },
      // B: жалпы түрдегі сызықтық жүйе
      () => { let a1, b1, a2, b2; do { a1 = nz(-5, 5); b1 = nz(-5, 5); a2 = nz(-5, 5); b2 = nz(-5, 5); } while (a1 * b2 - a2 * b1 === 0); const x = nz(-5, 5), y = nz(-5, 5); return { text: lin(a1) + sgn(b1, false).replace(/(\d+)$/, '$1') + 'y = ' + (a1 * x + b1 * y) + '; ' + lin(a2) + sgn(b2, false) + 'y = ' + (a2 * x + b2 * y) }; },
      // C: сызықтық емес жүйе (квадрат теңдеуге келтіріледі)
      () => pick([
        () => { const x = nz(-9, 9), y = nz(-9, 9); return { text: 'x + y = ' + (x + y) + '; xy = ' + x * y }; },
        () => { const x = nz(-8, 8), y = nz(-8, 8); return { text: 'x - y = ' + (x - y) + '; xy = ' + x * y }; },
        () => { const x = nz(-6, 6), y = nz(-6, 6); return { text: 'x + y = ' + (x + y) + '; x^2 + y^2 = ' + (x * x + y * y) }; }
      ])()
    ],
    inequality: [
      // A: оң коэффициентті сызықтық теңсіздік
      () => { const a = nz(2, 7), b = nz(-9, 9), c = nz(-10, 10); return { text: lin(a) + sgn(b) + ' ' + pick(OPS) + ' ' + c }; },
      // B: теріс коэффициент — таңбаны аудару керек
      () => { const a = -nz(2, 6), b = nz(-9, 9), c = nz(-10, 10); return { text: lin(a) + sgn(b) + ' ' + pick(OPS) + ' ' + c, meta: { neg: true } }; },
      // C: квадрат (оның ішінде теріс бас коэффициентті) немесе бөлшек-рационал теңсіздік — интервалдар әдісі
      () => pick([
        () => { const r1 = nz(-5, 3), r2 = r1 + nz(1, 5); return { text: polyStr(1, -(r1 + r2), r1 * r2) + ' ' + pick(OPS) + ' 0' }; },
        () => { const r1 = nz(-5, 3), r2 = r1 + nz(1, 5); return { text: polyStr(-1, r1 + r2, -r1 * r2) + ' ' + pick(OPS) + ' 0' }; },
        () => { const a = nz(-5, 5); let b = nz(-5, 5); if (b === a) b = a + 2; return { text: br(-a) + '/' + br(-b) + ' ' + pick(OPS) + ' 0' }; }
      ])()
    ]
  };
  // Мысалдағы «1y», «+ -3y» сияқты жазуларды тазалау
  function tidy(s) { return s.replace(/\b1y/g, 'y').replace(/\+ -/g, '- ').replace(/- -/g, '+ ').replace(/ \+ 1y/g, ' + y').replace(/ - 1y/g, ' - y'); }

  AB.makeProblem = function (topic, level) {
    topic = TOPICS[topic] ? topic : pick(Object.keys(TOPICS));
    level = Math.min(3, Math.max(1, level || 1));
    for (let tries = 0; tries < 30; tries++) {
      const g = GEN[topic][level - 1]();
      const text = tidy(g.text);
      try {
        const sol = AB.solve(text, topic === 'system' ? { method: 'sub' } : {});
        if (topic === 'quadratic' && (!sol.roots || !sol.roots.length || sol.roots.some(r => !AB.rootHelpers.rIsRat(r)))) continue;
        if (topic === 'system' && (!sol.sols || sol.sols.length === 0)) continue;
        return { topic, level, text, sol, meta: g.meta || {}, hints: 0, attempts: 0 };
      } catch (e) { /* қайта генерациялау */ }
    }
    throw new Error('Есеп құрастыру сәтсіз болды');
  };

  /* ===== Оқушы жауабын талдау ===== */
  // Оқушы жазған санды оқу: «2/3», «-1,5», «0.333…» (ұзын ондық бөлшектер де жарайды)
  function num(t) { t = String(t).replace(/\s/g, '').replace(',', '.').replace('−', '-'); if (t.includes('/')) { const [a, b] = t.split('/'); return parseFloat(a) / parseFloat(b); } return parseFloat(t); }
  function parseNumbers(s) {
    s = String(s).replace(/−/g, '-').replace(/±\s*(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)/g, '$1; -$1').replace(/[a-zху]\s*_?[0-9₀-₉]*\s*(?==)/gi, ' ').replace(/(\d),(\d)/g, '$1.$2');   // «±3» → 3 және −3
    const out = []; const re = /-?\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g; let m;
    while ((m = re.exec(s))) { try { out.push(num(m[0].replace(/\s/g, ''))); } catch (e) { /* */ } }
    return out;
  }
  function emptyAns(s) { return /жоқ|нет|∅|шешімі жоқ|түбірі жоқ/i.test(s); }
  const near = (a, b) => a === b || Math.abs(a - b) < 1e-6;
  function sameSet(A, B) { if (A.length !== B.length) return false; const b = B.slice(); return A.every(x => { const i = b.findIndex(y => near(x, y)); if (i < 0) return false; b.splice(i, 1); return true; }); }
  function uniqNums(a) { return a.filter((x, i) => a.findIndex(y => near(x, y)) === i); }

  function parseIneqAnswer(s) { // «x > 3», «x<=-2», «(3; +∞)», «[−2; 5)», «(-∞;2]U[3;+∞)», «x<-2 немесе x>2», «x>1 және x<5»
    const raw = String(s).replace(/−/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=');
    const simple = /^\s*[a-zх]\s*(>=|<=|>|<)\s*-?[\d.,/]+\s*$/i;
    const orParts = raw.split(/\s*(?:немесе|или|;|∪|\bU\b)\s*/i).filter(Boolean);
    if (orParts.length > 1 && orParts.every(p => simple.test(p))) {   // бірігу: әр бөлік — жай теңсіздік
      const ivs = orParts.map(p => parseIneqAnswer(p)[0]).sort((a, b) => a.lo - b.lo); return ivs;
    }
    const andParts = raw.split(/\s*(?:және|мен|и)\s*/i).filter(Boolean);
    if (andParts.length === 2 && andParts.every(p => simple.test(p))) {   // қиылысу: «x>1 және x<5» → (1; 5)
      const [a, b] = andParts.map(p => parseIneqAnswer(p)[0]); const lo = a.lo > b.lo || (a.lo === b.lo && !a.lc) ? a : b, hi = a.hi < b.hi || (a.hi === b.hi && !a.hc) ? a : b;
      return [{ lo: lo.lo, hi: hi.hi, lc: !!lo.lc, hc: !!hi.hc }];
    }
    s = String(s).replace(/−/g, '-').replace(/\s+/g, '').replace(/inf|∞/gi, '∞').replace(/∈/g, '∈').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/(\d),(\d)/g, '$1.$2');
    if (/жоқ|∅|нет/.test(s)) return [];
    let m = s.match(/^[a-zх](>=|<=|>|<)(-?[\d./]+)$/i);
    if (m) { const v = num(m[2]); const c = m[1].length === 2; return m[1][0] === '>' ? [{ lo: v, hi: Infinity, lc: c }] : [{ lo: -Infinity, hi: v, hc: c }]; }
    m = s.match(/^(-?[\d./]+)(<=|<)[a-zх](<=|<)(-?[\d./]+)$/i);
    if (m) return [{ lo: num(m[1]), hi: num(m[4]), lc: m[2] === '<=', hc: m[3] === '<=' }];
    const parts = s.replace(/^[a-zх]∈/i, '').split(/[U∪]/i); const out = [];
    for (const p of parts) {
      const k = p.match(/^([(\[])([+-]?∞|-?[\d./]+);([+-]?∞|-?[\d./]+)([)\]])$/);
      if (!k) return null;
      const val = t => (t.includes('∞') ? (t.startsWith('-') ? -Infinity : Infinity) : num(t));
      out.push({ lo: val(k[2]), hi: val(k[3]), lc: k[1] === '[', hc: k[4] === ']' });
    }
    return out;
  }
  function sameIntervals(A, B) {
    if (!A || !B || A.length !== B.length) return false;
    return A.every((a, i) => { const b = B[i]; return near(a.lo, b.lo) && near(a.hi, b.hi) && (!isFinite(a.lo) || !!a.lc === !!b.lc) && (!isFinite(a.hi) || !!a.hc === !!b.hc); });
  }

  AB.checkAnswer = function (prob, ansText) {
    const sol = prob.sol;
    const res = { correct: false, feedback: '', diag: null };
    if (sol.kind === 'inequality') {
      const st = parseIneqAnswer(ansText);
      if (st === null) { res.feedback = 'Жауапты «x > 3» немесе «(3; +∞)» түрінде жазыңыз.'; res.format = true; return res; }
      res.correct = sameIntervals(st, sol.intervals || []);
      if (!res.correct && st.length === 1 && (sol.intervals || []).length === 1) {
        const a = st[0], b = sol.intervals[0];
        if ((near(a.lo, b.lo) || near(a.hi, b.hi) || near(a.lo, b.hi) || near(a.hi, b.lo)) && (isFinite(a.lo) !== isFinite(b.lo))) res.diag = 'Шекаралық сан дұрыс, бірақ бағыты қате. Теріс санға көбейткенде/бөлгенде теңсіздік таңбасы қарама-қарсыға өзгеретінін тексеріңіз.';
        else if (near(a.lo, b.lo) && near(a.hi, b.hi)) res.diag = 'Аралық дұрыс, бірақ шеткі нүктенің кіретін-кірмейтінін тексеріңіз: қатаң теңсіздікте (&lt;, &gt;) — дөңгелек жақша, қатаң еместе (≤, ≥) — квадрат жақша.';
      }
      return res;
    }
    if (sol.kind === 'system') {
      const exp = sol.sols.map(s => s.map(AB.rootVal));
      let given;
      const named = {}; String(ansText).replace(/−/g, '-').replace(/([a-z])\s*=\s*(-?[\d./,]+)/gi, (_, v, n) => { named[v.toLowerCase()] = num(n.replace(',', '.')); });
      if (Object.keys(named).length === sol.vars.length) given = [sol.vars.map(v => named[v])];
      else { const nums = parseNumbers(ansText); given = []; for (let i = 0; i + sol.vars.length <= nums.length; i += sol.vars.length) given.push(nums.slice(i, i + sol.vars.length)); }
      if (!given.length) { res.feedback = 'Жауапты (x; y) немесе x = 2, y = 3 түрінде жазыңыз.'; res.format = true; return res; }
      const key = t => t.map(x => x.toFixed(6)).join('|');
      const E = new Set(exp.map(key)), Gs = new Set(given.map(key));
      res.correct = E.size === Gs.size && [...E].every(k => Gs.has(k));
      if (!res.correct) {
        const isSol = g => exp.some(e => near(g[0], e[0]) && near(g[1], e[1]));
        if (given.length < exp.length && given.every(isSol)) res.diag = 'Бір жұп дұрыс, бірақ жүйенің тағы шешімі бар. Екінші шешімді де жазыңыз.';
        else if (given.some(g => !isSol(g) && exp.some(e => near(g[0], e[1]) && near(g[1], e[0])))) res.diag = 'Сандарыңыз дұрыс, бірақ ' + sol.vars[0] + ' пен ' + sol.vars[1] + '-тің орнын ауыстырып алғансыз. Жауапты (' + sol.vars[0] + '; ' + sol.vars[1] + ') ретімен жазыңыз.';
        else if (given.some(g => exp.some(e => near(g[0], e[0]) || near(g[1], e[1])))) res.diag = 'Бір айнымалының мәні дұрыс. Екіншісін табу үшін табылған мәнді теңдеуге қайта қойып, есептеуді тексеріңіз.';
      }
      return res;
    }
    // теңдеу
    if (sol.all) {   // тепе-теңдік: кез келген сан шешім болады
      res.correct = /кез\s*келген|барлық|шексіз|любо|∈\s*r\b/i.test(String(ansText));
      if (!res.correct) res.diag = 'Бұл теңдік айнымалының кез келген мәнінде орындалады, яғни шешімі шексіз көп. Жауапты «кез келген сан» деп жазыңыз.';
      return res;
    }
    const exp = (sol.roots || []).map(AB.rootVal);
    if (emptyAns(ansText)) { res.correct = exp.length === 0 && !sol.all; if (!res.correct) res.diag = 'Теңдеудің түбірі бар. Дискриминантты/есептеулерді қайта тексеріңіз.'; return res; }
    const giv = uniqNums(parseNumbers(ansText));
    if (!giv.length) { res.feedback = 'Жауапта сан таппадым. Мысалы: «x = 3» немесе «2; −5».'; res.format = true; return res; }
    res.correct = sameSet(giv, uniqNums(exp));
    // «2,3» жазуы: бірнеше түбір күтілсе, үтір түбірлерді бөлуші ретінде де оқылады («2; 3» деп жазған дұрыс)
    if (!res.correct && exp.length > 1 && /^[^;]*\d\s*,\s*-?\d[^;]*$/.test(String(ansText))) { const alt = uniqNums(parseNumbers(String(ansText).replace(/,/g, ';'))); if (sameSet(alt, uniqNums(exp))) res.correct = true; }
    if (res.correct) return res;
    res.diag = diagnose(prob, giv, exp);
    return res;
  };

  function diagnose(prob, giv, exp) {
    const t = prob.text; const P = AB.parseRelation(t);
    if (exp.length === 0) return 'Бұл теңдеудің нақты түбірі жоқ. Дискриминанттың таңбасын тексеріңіз.';
    if (giv.length < exp.length && giv.every(g => exp.some(e => near(e, g)))) return 'Табылған түбір дұрыс, бірақ толық емес — теңдеудің ' + exp.length + ' түбірі бар. Квадрат түбір алғанда «±» таңбасын немесе екінші түбірді ұмытпаңыз.';
    if (exp.length > 1 && sameSet(giv, exp.map(x => -x))) return 'Түбірлердің таңбасы керісінше шықты. Түбірлер формуласындағы «−b» бөлігін немесе Виет теоремасын (x₁ + x₂ = −b/a) тексеріңіз.';
    try {
      const Pl = AB.toPoly(P.left), Pr = AB.toPoly(P.right); const D = Pl.sub(Pr); const v = D.vars()[0];
      const c = D.coeffs(v).map(q => q.val());
      if (c.length === 2) { // Pl = Pr, сызықтық
        const a = c[1], lc = Pl.constVal().val(), rc = Pr.constVal().val(); const right = rc - lc;
        if (near(giv[0], (rc + lc) / a) || near(giv[0], -right / a)) return 'Таңба қатесі: мүшені теңдеудің бір жағынан екінші жағына көшіргенде оның таңбасы қарама-қарсыға өзгереді.';
        if (near(giv[0], right)) return 'Соңғы қадамды ұмытқансыз: теңдеудің екі жағын да x-тің коэффициентіне (' + a + ') бөлу керек.';
        if (near(giv[0], a / right) || near(giv[0], right * a)) return 'Бөлу қатесі: x = b/a, яғни бос мүшені x-тің коэффициентіне бөлеміз (керісінше емес).';
      }
      if (c.length === 3) {
        const [cc, b, a] = c; const Dw = b * b + 4 * a * cc;
        if (Dw >= 0) { const s = Math.sqrt(Dw); if (sameSet(giv, uniqNums([(-b - s) / (2 * a), (-b + s) / (2 * a)]))) return 'Дискриминантты есептеуде қате: D = b² − 4ac (сіз 4ac-ты қосып жіберген сияқтысыз). c-ның таңбасына назар аударыңыз.'; }
        const D0 = b * b - 4 * a * cc; if (D0 >= 0 && a !== 1) { const s = Math.sqrt(D0); if (sameSet(giv, uniqNums([(-b - s) / 2, (-b + s) / 2]))) return 'Формулада бөлім — 2a = ' + 2 * a + ', ал сіз 2-ге ғана бөлгенсіз.'; }
      }
    } catch (e) { /* */ }
    if (exp.length === 1 && giv.length === 1 && near(giv[0], -exp[0])) return 'Таңба қатесі: жауаптың таңбасы керісінше шықты. Мүшені теңдеудің екінші жағына көшіргенде оның таңбасы қарама-қарсыға өзгеретінін тексеріңіз.';
    return null;
  }
  // Оқушы хабарламасы жаттығу есебіне жауап па, әлде жаңа сұрақ па?
  // Жауап: «x = 3», «x1=2, x2=3», «2; 3», «±3», «(3; 2)», «x > 4», «x>=-5/3», «2<x<3», «x ∈ (2; 3)», «(-∞; -3]∪[2; +∞)», «жоқ».
  // Жаңа есеп: «2x+3=7» сияқты өрнек (айнымалының алдында коэффициент, амал немесе екі жақта да өрнек бар).
  AB.looksLikeAnswer = function (text) {
    const t = String(text).trim().replace(/>=/g, '≥').replace(/<=/g, '≤').replace(/−/g, '-').replace(/inf/gi, '∞').replace(/\s+(?:және|мен|и|немесе|или)\s+/gi, '; ').replace(/\s+(?=[xyzх](?:\s*[₁₂12])?\s*[=<>≤≥])/gi, '; ');   // «x=6 y=-2», «x1=-3 x2=-2»
    if (/жоқ|∅|нет/i.test(t)) return t.length < 25;
    if (!/^[\s()\[\]{}xyzх0-9\-+±.,;:/=<>≤≥∞U∪∈₁₂]*$/i.test(t)) return false;
    const V = '[xyzх](?:\\s*[₁₂12])?', NUM = '[-+±]?\\s*[\\d.,/]+';
    const parts = t.split(/[;,](?![\d])/).map(s => s.trim()).filter(Boolean);
    const one = s => new RegExp('^' + V + '\\s*[=<>≤≥]\\s*' + NUM + '$', 'i').test(s)                   // x = 3, x > 4
      || new RegExp('^' + NUM + '\\s*[<≤]\\s*' + V + '\\s*[<≤]\\s*' + NUM + '$', 'i').test(s)             // 2 < x < 3
      || /^[-+±]?\s*[\d.,/]+$/.test(s);                                                                  // 3, -2/3, ±3
    if (parts.length && parts.every(one)) return true;
    if (/^[-±\d.,;/\s]+$/.test(t)) return true;                                                           // «2; 3», «2 3»
    const iv = t.replace(/^[xyzх]\s*∈\s*/i, '');
    return /^[(\[]/.test(iv) && /[)\]]$/.test(iv) && !/[xyzх]/i.test(iv);                                 // аралықтар мен (x; y) жұптары
  };
  AB.parseIneqAnswer = parseIneqAnswer;
  AB.parseNumbers = parseNumbers;
})(typeof window !== 'undefined' ? window : globalThis);
