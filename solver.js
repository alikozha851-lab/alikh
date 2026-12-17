/* MPA chat — символдық шешуші: әр есепті кезең-кезеңімен түсіндіретін ережеге негізделген эксперттік жүйе */
(function (G) {
  'use strict';
  const AB = G.AB;
  const { Q, Poly, F, MathError } = AB;
  const M = F.MINUS;

  /* ===== Түбір: a + b·√m (a, b — рационал, m — бүтін, квадратсыз) ===== */
  function root(a, b, m) { return { a: Q.of(a), b: b ? Q.of(b) : Q.ZERO, m: m || 1 }; }
  function rVal(r) { return r.a.val() + r.b.val() * Math.sqrt(r.m); }
  function rIsRat(r) { return r.b.isZero(); }
  function rAdd(r, s) { if (rIsRat(s)) return root(r.a.add(s.a), r.b, r.m); if (rIsRat(r)) return root(r.a.add(s.a), s.b, s.m); if (r.m !== s.m) throw new MathError('surd'); return root(r.a.add(s.a), r.b.add(s.b), r.m); }
  function rMul(r, s) {
    if (rIsRat(s)) return root(r.a.mul(s.a), r.b.mul(s.a), r.m);
    if (rIsRat(r)) return rMul(s, r);
    if (r.m !== s.m) throw new MathError('surd');
    return root(r.a.mul(s.a).add(r.b.mul(s.b).mul(r.m)), r.a.mul(s.b).add(r.b.mul(s.a)), r.m);
  }
  function rEvalPoly(P, v, r) { // P(r) нақты түрде
    const c = P.coeffs(v); let acc = root(0);
    for (let k = c.length - 1; k >= 0; k--) acc = rAdd(rMul(acc, r), root(c[k]));
    return acc;
  }
  function sq(m) { return '<span class="sq">√<span class="rad">' + m + '</span></span>'; }
  function rHTML(r) {
    if (rIsRat(r)) return F.q(r.a);
    const L = AB.lcm(r.a.d, r.b.d);
    let A = r.a.n * (L / r.a.d), B = r.b.n * (L / r.b.d);
    const g = AB.gcd(AB.gcd(Math.abs(A), Math.abs(B)), L) || 1; A /= g; B /= g; const C = L / g;
    const bpart = (Math.abs(B) === 1 ? '' : Math.abs(B)) + sq(r.m);
    let num;
    if (A === 0) num = (B < 0 ? M : '') + bpart;
    else num = (A < 0 ? M : '') + Math.abs(A) + (B < 0 ? ' ' + M + ' ' : ' + ') + bpart;
    return C === 1 ? num : F.fr(num, C);
  }
  function rText(r) { return AB.htmlToText(rHTML(r)).replace(/√/g, '√'); }
  function approx(x) { const s = (Math.round(x * 1000) / 1000).toString(); return s.replace('.', ',').replace('-', M); }
  function rApprox(r) { return rIsRat(r) ? '' : ' ≈ ' + approx(rVal(r)); }
  AB.rootHelpers = { root, rVal, rHTML, rIsRat, rText };

  function isqrt(n) { if (n < 0) return -1; const r = Math.round(Math.sqrt(n)); return r * r === n ? r : -1; }
  function sqrtQ(q) { const a = isqrt(q.n), b = isqrt(q.d); return a >= 0 && b >= 0 ? new Q(a, b) : null; }
  function surdSplit(n) { // n = k²·m
    let k = 1, m = n;
    for (let f = 2; f * f <= m; f++) while (m % (f * f) === 0) { m /= f * f; k *= f; }
    return { k, m };
  }
  // √q, q > 0 рационал: (k/d)·√m түріндегі түбір
  function sqrtRoot(q) {
    const s = sqrtQ(q); if (s) return root(s);
    const { k, m } = surdSplit(q.n * q.d); return root(0, new Q(k, q.d), m);
  }

  /* ===== Көмекші форматтау ===== */
  const SUBS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
  function xi(v, i) { return F.v(v) + '<sub>' + i + '</sub>'; }
  function par(q) { q = Q.of(q); return q.sign() < 0 ? '(' + F.q(q) + ')' : F.q(q); }
  function termsHTML(list) {
    if (!list.length) return '0';
    return list.map((p, i) => {
      const s = F.poly(p);
      if (i === 0) return s;
      return s.startsWith(M) ? ' ' + M + ' ' + s.slice(1) : ' + ' + s;
    }).join('');
  }
  function splitTerms(P) { return P.sortedTerms().map(T => new Poly([[T.k, T.c]])); }
  function relHTML(l, rel, r) { return l + ' ' + F.rel(rel) + ' ' + r; }
  const FLIP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=', '=': '=' };
  function dedupeNotes(notes) { const seen = new Set(); return notes.filter(n => { const k = n.from + n.to; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6); }
  function ordinal(i) { return ['бірінші', 'екінші', 'үшінші', 'төртінші'][i] || (i + 1) + '-'; }

  /* ===== 1. Теңдеудің екі жағын дайындау: жақшаларды ашу, бөлшектерден құтылу ===== */
  function prepare(L, R, rel, steps) {
    const notes = [];
    let Pl = AB.toPoly(L, notes), Pr = AB.toPoly(R, notes);
    const nd = dedupeNotes(notes);
    const astTerms = AB.countTerms(L) + AB.countTerms(R);
    if (nd.length) {
      steps.push({ title: 'Жақшаларды ашып, ұқсас мүшелерді біріктіреміз', notes: nd, math: relHTML(F.poly(Pl), rel, F.poly(Pr)) });
    } else if (astTerms > Math.max(Pl.size(), 1) + Math.max(Pr.size(), 1) || AB.needsExpand(L) || AB.needsExpand(R)) {
      steps.push({ title: 'Әр жақтағы ұқсас мүшелерді біріктіреміз', math: relHTML(F.poly(Pl), rel, F.poly(Pr)) });
    }
    const l = AB.lcm(Pl.denLcm(), Pr.denLcm());
    if (l > 1) {
      Pl = Pl.scale(l); Pr = Pr.scale(l);
      steps.push({ title: 'Бөлшектерден құтылу үшін екі жағын да бөлімдердің ең кіші ортақ еселігіне, яғни ' + l + '-ге көбейтеміз', math: relHTML(F.poly(Pl), rel, F.poly(Pr)) });
    }
    return { Pl, Pr };
  }

  /* ===== 2. Сызықтық теңдеу/теңсіздік: мүшелерді көшіру ===== */
  function linearSteps(Pl, Pr, v, rel, steps) {
    const lv = splitTerms(Pl).filter(t => !t.isConst()), lc = Pl.constVal();
    const rv = splitTerms(Pr).filter(t => !t.isConst()), rc = Pr.constVal();
    const left = lv.concat(rv.map(t => t.neg()));
    const right = (rc.isZero() ? [] : [Poly.c(rc)]).concat(lc.isZero() ? [] : [Poly.c(lc.neg())]);
    if (rv.length || !lc.isZero()) {
      steps.push({ title: 'Белгісізі бар мүшелерді сол жаққа, бос мүшелерді оң жаққа жинаймыз. Мүше теңдіктің бір жағынан екінші жағына өткенде таңбасы қарама-қарсыға өзгереді', math: relHTML(termsHTML(left), rel, termsHTML(right)) });
    }
    const a = Pl.coeffs(v)[1] ? Pl.coeffs(v)[1].sub(Pr.coeffs(v)[1] || Q.ZERO) : (Pr.coeffs(v)[1] || Q.ZERO).neg();
    const b = rc.sub(lc);
    if (left.length > 1 || right.length > 1) steps.push({ title: 'Ұқсас мүшелерді біріктіреміз', math: relHTML(F.poly(Poly.v(v).scale(a)), rel, F.q(b)) });
    return { a, b };
  }

  /* ===== 3. Көпмүшелік теңдеуді шешу: P(v) = 0 ===== */
  function solvePoly(P, v, steps) {
    // бүтін коэффициенттерге келтіру
    const l = P.denLcm(); if (l > 1) { P = P.scale(l); steps.push({ title: 'Бөлшектерден құтылу үшін теңдеуді ' + l + '-ге көбейтеміз', math: F.poly(P) + ' = 0' }); }
    const d = P.deg(v);
    if (d <= 0) {
      if (P.isZero()) { steps.push({ title: 'Теңдік кез келген ' + F.v(v) + ' үшін орындалады', math: '0 = 0' }); return { roots: [], all: true }; }
      steps.push({ title: 'Теңдік ешқашан орындалмайды, сондықтан теңдеудің шешімі жоқ', math: F.q(P.constVal()) + ' = 0 — жалған' }); return { roots: [], none: true };
    }
    if (d === 1) {
      const c = P.coeffs(v); const r = c[0].neg().div(c[1]);
      steps.push({ title: 'Сызықтық теңдеу: ' + F.v(v) + ' = −b/a', math: F.v(v) + ' = ' + F.fr(F.q(c[0].neg()), F.q(c[1])) + ' = ' + F.q(r) });
      return { roots: [root(r)] };
    }
    if (d === 2) return { roots: quadratic(P, v, steps) };
    return { roots: higher(P, v, steps) };
  }

  function normalizeInt(P, v, steps, label = 'теңдеу') {
    const c = P.coeffs(v);
    if (c[c.length - 1].sign() < 0) { P = P.neg(); steps.push({ title: 'Ыңғайлы болу үшін ' + label + 'дің екі жағын да −1-ге көбейтеміз', math: F.poly(P) + ' = 0' }); }
    const g = P.numGcd();
    if (g > 1) { P = P.scale(new Q(1, g)); steps.push({ title: 'Барлық коэффициенттер ' + g + '-ге бөлінеді, теңдеуді ' + g + '-ге бөлеміз', math: F.poly(P) + ' = 0' }); }
    return P;
  }

  function quadratic(P, v, steps) {
    P = normalizeInt(P, v, steps);
    const [c, b, a] = P.coeffs(v);
    const X = F.v(v);
    steps.push({ title: 'Бұл — квадрат теңдеу (a' + X + '² + b' + X + ' + c = 0). Коэффициенттерін анықтаймыз', math: 'a = ' + F.q(a) + ',&nbsp; b = ' + F.q(b) + ',&nbsp; c = ' + F.q(c) });
    if (b.isZero() && c.isZero()) {
      steps.push({ title: 'b = 0 және c = 0: ' + X + '² = 0, демек түбір біреу', math: X + ' = 0' });
      return [root(0)];
    }
    if (c.isZero()) {
      const r = b.neg().div(a);
      steps.push({ title: 'Толымсыз квадрат теңдеу (c = 0). Ортақ көбейткіш ' + X + '-ті жақша сыртына шығарамыз', math: X + '(' + F.poly(Poly.uni([b, a], v)) + ') = 0' });
      steps.push({ title: 'Көбейтінді нөлге тең болады, егер көбейткіштердің ең болмағанда біреуі нөлге тең болса', math: X + ' = 0 &nbsp;немесе&nbsp; ' + F.poly(Poly.uni([b, a], v)) + ' = 0 &nbsp;⇒&nbsp; ' + X + ' = ' + F.q(r) });
      return [root(0), root(r)].sort((p, q) => rVal(p) - rVal(q));
    }
    if (b.isZero()) {
      const t = c.neg().div(a);
      steps.push({ title: 'Толымсыз квадрат теңдеу (b = 0). Бос мүшені оң жаққа шығарып, ' + X + '²-ты табамыз', math: X + '² = ' + F.q(t) });
      if (t.sign() < 0) { steps.push({ title: 'Санның квадраты теріс бола алмайды, сондықтан нақты түбірлері жоқ', math: X + '² ≥ 0, ал ' + F.q(t) + ' &lt; 0' }); return []; }
      const s = sqrtRoot(t);
      steps.push({ title: 'Екі жағынан квадрат түбір аламыз (± таңбасын ұмытпаймыз!)', math: X + ' = ±' + (rIsRat(s) ? F.q(s.a) : sq(F.q(t))) + (rIsRat(s) ? '' : ' = ±' + rHTML(s)) });
      return [rMul(s, root(-1)), s];
    }
    const D = b.mul(b).sub(a.mul(c).mul(4));
    steps.push({ title: 'Дискриминантты есептейміз: D = b² − 4ac', math: 'D = ' + par(b) + '² ' + M + ' 4·' + par(a) + '·' + par(c) + ' = ' + F.q(b.mul(b)) + ' ' + (a.mul(c).mul(4).sign() < 0 ? '+ ' + F.q(a.mul(c).mul(4).neg()) : M + ' ' + F.q(a.mul(c).mul(4))) + ' = ' + F.q(D) });
    if (D.sign() < 0) { steps.push({ title: 'D &lt; 0, сондықтан теңдеудің нақты түбірлері жоқ', math: 'D = ' + F.q(D) + ' &lt; 0' }); return []; }
    if (D.isZero()) {
      const r = b.neg().div(a.mul(2));
      steps.push({ title: 'D = 0, демек теңдеудің бір ғана түбірі бар (екі түбір өзара тең)', math: X + ' = ' + F.fr(M + 'b', '2a') + ' = ' + F.fr(F.q(b.neg()), '2·' + par(a)) + ' = ' + F.q(r) });
      return [root(r)];
    }
    const s = sqrtQ(D);
    const twoA = a.mul(2);
    if (s) {
      steps.push({ title: 'D &gt; 0, теңдеудің екі түбірі бар. √D = ' + F.q(s) + '. Түбірлер формуласы: ' + X + '<sub>1,2</sub> = (−b ± √D) / 2a', math: xi(X.replace(/<\/?i>/g, ''), '1,2') + ' = ' + F.fr(F.q(b.neg()) + ' ± ' + F.q(s), F.q(twoA)) });
      const r1 = b.neg().sub(s).div(twoA), r2 = b.neg().add(s).div(twoA);
      steps.push({ title: 'Әр түбірді жеке есептейміз', math: xi(v, 1) + ' = ' + F.fr(F.q(b.neg()) + ' ' + M + ' ' + F.q(s), F.q(twoA)) + ' = ' + F.q(r1) + ', &nbsp;&nbsp;' + xi(v, 2) + ' = ' + F.fr(F.q(b.neg()) + ' + ' + F.q(s), F.q(twoA)) + ' = ' + F.q(r2) });
      steps.push({ title: 'Виет теоремасы бойынша тексереміз: ' + xi(v, 1) + ' + ' + xi(v, 2) + ' = −b/a, &nbsp;' + xi(v, 1) + '·' + xi(v, 2) + ' = c/a', math: F.q(r1) + ' + ' + par(r2) + ' = ' + F.q(r1.add(r2)) + (a.isOne() ? ' = −b' : '') + ' ✓, &nbsp;&nbsp;' + par(r1) + '·' + par(r2) + ' = ' + F.q(r1.mul(r2)) + (a.isOne() ? ' = c' : '') + ' ✓', check: true });
      return [root(r1), root(r2)].sort((p, q) => rVal(p) - rVal(q));
    }
    const { k, m } = surdSplit(D.n);
    const sD = (k > 1 ? k : '') + sq(m);
    steps.push({ title: 'D &gt; 0, бірақ D толық квадрат емес. Түбір астынан көбейткішті шығарамыз', math: sq(F.q(D)) + (k > 1 ? ' = ' + sq(k * k + '·' + m) + ' = ' + sD : '') });
    const A = b.neg().div(twoA), B = new Q(k).div(twoA).abs();
    const r1 = root(A, B.neg(), m), r2 = root(A, B, m);
    steps.push({ title: 'Түбірлер формуласы бойынша: ' + X + '<sub>1,2</sub> = (−b ± √D) / 2a', math: X + '<sub>1,2</sub> = ' + F.fr(F.q(b.neg()) + ' ± ' + sD, F.q(twoA)) + '&nbsp; ⇒ &nbsp;' + xi(v, 1) + ' = ' + rHTML(r1) + rApprox(r1) + ', &nbsp;' + xi(v, 2) + ' = ' + rHTML(r2) + rApprox(r2) });
    return [r1, r2];
  }

  function divisors(n) { n = Math.abs(n); const r = []; for (let i = 1; i <= n && r.length < 64; i++) if (n % i === 0) r.push(i); return r; }
  function hornerDiv(coeffs, r) { // coeffs: жоғарыдан төмен
    const out = [coeffs[0]];
    for (let i = 1; i < coeffs.length; i++) out.push(coeffs[i].add(out[i - 1].mul(r)));
    return out; // соңғысы — қалдық
  }
  function hornerTable(coeffs, r, out) {
    return '<table class="horner"><tr><td></td>' + coeffs.map(c => '<td>' + F.q(c) + '</td>').join('') + '</tr><tr><td class="hr">' + F.q(r) + '</td>' + out.map((c, i) => '<td' + (i === out.length - 1 ? ' class="rem"' : '') + '>' + F.q(c) + '</td>').join('') + '</tr></table>';
  }

  function higher(P, v, steps) {
    const X = F.v(v); let roots = [];
    P = normalizeInt(P, v, steps);
    // ортақ көбейткіш v^k
    let c = P.coeffs(v); let k = 0; while (c[k].isZero()) k++;
    if (k > 0) {
      const rest = Poly.uni(c.slice(k), v);
      steps.push({ title: 'Ортақ көбейткіш ' + X + (k > 1 ? F.sup(k) : '') + '-ті жақша сыртына шығарамыз. Көбейтінді нөлге тең, егер көбейткіштердің бірі нөлге тең болса', math: X + (k > 1 ? F.sup(k) : '') + '(' + F.poly(rest) + ') = 0 &nbsp;⇒&nbsp; ' + X + ' = 0 &nbsp;немесе&nbsp; ' + F.poly(rest) + ' = 0' });
      roots.push(root(0));
      const sub = solvePoly(rest, v, steps); return uniq(roots.concat(sub.roots));
    }
    const d = P.deg(v);
    // биквадрат теңдеу
    if (d === 4 && c[1].isZero() && c[3].isZero()) {
      const T = Poly.uni([c[0], c[2], c[4]], 't');
      steps.push({ title: 'Бұл — биквадрат теңдеу. Жаңа айнымалы енгіземіз: t = ' + X + '², мұнда t ≥ 0', math: F.poly(T) + ' = 0' });
      const tr = quadratic(T, 't', steps);
      for (const t of tr) {
        if (!rIsRat(t)) { const val = rVal(t); if (val < 0) { steps.push({ title: 't = ' + rHTML(t) + ' &lt; 0 — жарамсыз (' + X + '² теріс бола алмайды)', math: '' }); continue; } const s = Math.sqrt(val); roots.push({ a: new Q(0), b: Q.ZERO, m: 1, approx: -s }); roots.push({ a: new Q(0), b: Q.ZERO, m: 1, approx: s }); steps.push({ title: 'Кері алмастыру: ' + X + '² = ' + rHTML(t), math: X + ' ≈ ±' + approx(s) }); continue; }
        const tv = t.a;
        if (tv.sign() < 0) { steps.push({ title: 't = ' + F.q(tv) + ' &lt; 0 — бөгде мән, себебі ' + X + '² теріс бола алмайды', math: X + '² = ' + F.q(tv) + ' — шешімі жоқ' }); continue; }
        if (tv.isZero()) { roots.push(root(0)); steps.push({ title: 'Кері алмастыру', math: X + '² = 0 ⇒ ' + X + ' = 0' }); continue; }
        const s = sqrtRoot(tv);
        roots.push(rMul(s, root(-1)), s);
        steps.push({ title: 'Кері алмастыру: ' + X + '² = ' + F.q(tv), math: X + ' = ±' + rHTML(s) });
      }
      return uniq(roots);
    }
    // рационал түбірлер туралы теорема + Горнер схемасы
    let cur = c.slice().reverse(); // жоғарыдан төмен
    let deg = d; let explained = false;
    while (deg > 2) {
      const a0 = cur[cur.length - 1].n, an = cur[0].n;
      const cands = [];
      for (const p of divisors(a0)) for (const q of divisors(an)) { const r = new Q(p, q); if (!cands.some(x => x.eq(r))) cands.push(r); }
      const all = []; cands.forEach(r => { all.push(r, r.neg()); });
      if (!explained) {
        steps.push({ title: 'Рационал түбірлер туралы теорема: бүтін коэффициентті теңдеудің рационал түбірі p/q түрінде болады, мұндағы p — бос мүшенің (' + a0 + ') бөлгіші, q — бас коэффициенттің (' + an + ') бөлгіші. Тексерілетін сандар', math: all.slice(0, 16).map(r => F.q(r)).join(', ') + (all.length > 16 ? ', …' : '') });
        explained = true;
      }
      let found = null, out = null;
      for (const r of all) { const o = hornerDiv(cur, r); if (o[o.length - 1].isZero()) { found = r; out = o; break; } }
      if (!found) {
        steps.push({ title: 'Рационал түбір табылмады. Түбірлерді сандық әдіспен (Дюран–Кернер итерациясы) жуықтап табамыз', math: '' });
        const num = numericRoots(cur.map(q => q.val()));
        num.forEach(x => roots.push({ a: Q.ZERO, b: Q.ZERO, m: 1, approx: x }));
        if (num.length) steps.push({ title: 'Нақты түбірлердің жуық мәндері', math: num.map(x => X + ' ≈ ' + approx(x)).join(', &nbsp;') });
        else steps.push({ title: 'Нақты түбірлер жоқ', math: '' });
        return uniq(roots);
      }
      steps.push({ title: X + ' = ' + F.q(found) + ' — түбір, себебі P(' + F.q(found) + ') = 0. Горнер схемасы арқылы көпмүшені (' + X + ' ' + (found.sign() < 0 ? '+ ' + F.q(found.neg()) : M + ' ' + F.q(found)) + ')-ге бөлеміз', math: hornerTable(cur, found, out) });
      roots.push(root(found));
      cur = out.slice(0, -1); deg--;
      const Qp = Poly.uni(cur.slice().reverse(), v);
      steps.push({ title: 'Бөліндісі — дәрежесі бірге кем көпмүше. Енді мына теңдеуді шешеміз', math: F.poly(Qp) + ' = 0' });
    }
    const rest = Poly.uni(cur.slice().reverse(), v);
    const r2 = deg === 2 ? quadratic(rest, v, steps) : solvePoly(rest, v, steps).roots;
    return uniq(roots.concat(r2));
  }
  function uniq(rs) { const out = []; rs.forEach(r => { const val = r.approx !== undefined ? r.approx : rVal(r); if (!out.some(o => Math.abs((o.approx !== undefined ? o.approx : rVal(o)) - val) < 1e-9)) out.push(r); }); return out.sort((p, q) => val(p) - val(q)); }
  function val(r) { return r.approx !== undefined ? r.approx : rVal(r); }
  function rootHTML(r) { return r.approx !== undefined ? '≈ ' + approx(r.approx) : rHTML(r); }

  function numericRoots(c) { // Дюран–Кернер
    const n = c.length - 1; const a = c.map(x => x / c[0]);
    let z = []; for (let i = 0; i < n; i++) z.push({ re: Math.cos(2 * Math.PI * i / n + 0.4) * 1.3, im: Math.sin(2 * Math.PI * i / n + 0.4) * 1.3 });
    const mul = (p, q) => ({ re: p.re * q.re - p.im * q.im, im: p.re * q.im + p.im * q.re });
    const sub = (p, q) => ({ re: p.re - q.re, im: p.im - q.im });
    const div = (p, q) => { const d = q.re * q.re + q.im * q.im; return { re: (p.re * q.re + p.im * q.im) / d, im: (p.im * q.re - p.re * q.im) / d }; };
    for (let it = 0; it < 500; it++) {
      z = z.map((zi, i) => {
        let pv = { re: 1, im: 0 }; for (let k = 1; k <= n; k++) pv = { re: mul(pv, zi).re + a[k], im: mul(pv, zi).im };
        let den = { re: 1, im: 0 }; z.forEach((zj, j) => { if (j !== i) den = mul(den, sub(zi, zj)); });
        return sub(zi, div(pv, den));
      });
    }
    return z.filter(q => Math.abs(q.im) < 1e-7).map(q => q.re).sort((p, q) => p - q);
  }

  /* ===== Тексеру: түбірді бастапқы теңдеуге қою ===== */
  function checkStep(L, R, v, roots, steps) {
    const fL = AB.toFrac(L), fR = AB.toFrac(R); const lines = []; let ok = true;
    roots.slice(0, 4).forEach(r => {
      if (r.approx === undefined && rIsRat(r)) {
        const env = { [v]: r.a };
        const lv = fL.n.evalAt(env).div(fL.d.evalAt(env)), rv = fR.n.evalAt(env).div(fR.d.evalAt(env));
        const good = lv.eq(rv); ok = ok && good;
        lines.push(F.v(v) + ' = ' + F.q(r.a) + ': &nbsp;сол жағы = ' + F.q(lv) + ', оң жағы = ' + F.q(rv) + ' ' + (good ? '✓' : '✗'));
      } else {
        const x = val(r); const env = { [v]: x };
        const lv = fL.n.evalNum(env) / fL.d.evalNum(env), rv = fR.n.evalNum(env) / fR.d.evalNum(env);
        const good = Math.abs(lv - rv) < 1e-6 * Math.max(1, Math.abs(lv)); ok = ok && good;
        lines.push(F.v(v) + ' ≈ ' + approx(x) + ': &nbsp;сол жағы ≈ ' + approx(lv) + ', оң жағы ≈ ' + approx(rv) + ' ' + (good ? '✓' : '✗'));
      }
    });
    if (lines.length) steps.push({ title: 'Тексеру: табылған мәнді бастапқы теңдеуге қоямыз', math: lines.join('<br>'), check: true });
    return ok;
  }

  function rootsAnswer(v, roots) {
    const eq = r => (r.approx !== undefined ? ' ' : ' = ') + rootHTML(r);   // жуық түбір «x ≈ 1,325» түрінде жазылады
    if (roots.length === 1) return F.v(v) + eq(roots[0]);
    return roots.map((r, i) => xi(v, i + 1) + eq(r)).join('; &nbsp;');
  }

  /* ===== ТЕҢДЕУ ===== */
  function solveEquation(rel, opts = {}) {
    const steps = []; const L = rel.left, R = rel.right;
    const vars = [...new Set([...AB.astVars(L), ...AB.astVars(R)])];
    const input = relHTML(F.ast(L), '=', F.ast(R));
    if (vars.length === 0) {
      const a = AB.toFrac(L), b = AB.toFrac(R);
      const lv = a.n.constVal().div(a.d.constVal()), rv = b.n.constVal().div(b.d.constVal());
      const ok = lv.eq(rv);
      steps.push({ title: 'Екі жағын да есептейміз', math: F.q(lv) + (ok ? ' = ' : ' ≠ ') + F.q(rv) });
      return { kind: 'numeric', input, steps, answer: ok ? 'Теңдік дұрыс ✓' : 'Теңдік дұрыс емес ✗', ok };
    }
    if (vars.length > 1) throw new MathError('Бұл теңдеуде бірнеше айнымалы бар (' + vars.join(', ') + '). Бір айнымалысы бар теңдеу жазыңыз немесе жүйе ретінде екі теңдеуді «;» арқылы беріңіз.');
    const v = vars[0]; const X = F.v(v);
    steps.push({ title: 'Берілген теңдеу', math: input, given: true });
    let roots, extra = {};
    if (AB.hasVarDen(L) || AB.hasVarDen(R)) {
      // бөлшек-рационал теңдеу
      const dens = []; collectDens(L, dens); collectDens(R, dens);
      const bad = [];
      const dl = dens.map(dn => { const p = AB.toPoly(dn); const tmp = []; const rr = solvePoly(p, v, tmp).roots; rr.forEach(r => bad.push(r)); return F.ast(dn) + ' ≠ 0'; });
      const badU = uniq(bad);
      steps.push({ title: 'Мүмкін мәндер жиыны (ММЖ): бөлшектің бөлімі нөлге тең болмауы керек', math: dl.join(', &nbsp;') + (badU.length ? ' &nbsp;⇒&nbsp; ' + badU.map(r => X + ' ≠ ' + rootHTML(r)).join(', ') : '') });
      const fL = AB.toFrac(L), fR = AB.toFrac(R);
      const NL = { t: 'mul', l: { t: 'poly', p: fL.n }, r: { t: 'poly', p: fR.d } };
      const NR = { t: 'mul', l: { t: 'poly', p: fR.n }, r: { t: 'poly', p: fL.d } };
      const simpL = (fR.d.isConst() || fL.n.isZero()) ? { t: 'poly', p: fL.n.mul(fR.d) } : NL, simpR = (fL.d.isConst() || fR.n.isZero()) ? { t: 'poly', p: fR.n.mul(fL.d) } : NR;   // нөлдік алым: 0·D = 0
      steps.push({ title: 'Екі жағын да ортақ бөлімге көбейтіп, бөлшектерден құтыламыз (пропорцияның негізгі қасиеті: a/b = c/d ⇒ ad = bc)', math: relHTML(F.ast(simpL), '=', F.ast(simpR)) });
      const sub = solveEquation({ left: simpL, right: simpR, rel: '=' }, { noCheck: true, nested: true });
      steps.push({ title: 'Шыққан теңдеуді шешеміз', sub: sub.steps.filter(s => !s.given), math: sub.answer });
      const cand = sub.roots || [];
      roots = []; const rejected = [];
      cand.forEach(r => (badU.some(b => Math.abs(val(b) - val(r)) < 1e-9) ? rejected : roots).push(r));
      if (rejected.length) steps.push({ title: 'ММЖ-ға кірмейтін түбірді алып тастаймыз — бұл бөгде түбір', math: rejected.map(r => X + ' = ' + rootHTML(r) + ' — бөгде түбір').join(', ') });
      if (sub.all || (sub.kind === 'numeric' && sub.ok)) { extra.all = true; }   // 0 = 0: ММЖ-дағы кез келген сан
    } else {
      const { Pl, Pr } = prepare(L, R, '=', steps);
      const P = Pl.sub(Pr); const d = P.deg(v);
      if (d <= 1) {
        const { a, b } = linearSteps(Pl, Pr, v, '=', steps);
        if (a.isZero()) {
          if (b.isZero()) { steps.push({ title: '0·' + X + ' = 0 теңдігі ' + X + '-тің кез келген мәнінде орындалады', math: '0·' + X + ' = 0' }); extra.all = true; roots = []; }
          else { steps.push({ title: '0·' + X + ' = ' + F.q(b) + ' теңдігі ешқандай ' + X + ' үшін орындалмайды', math: '0 ≠ ' + F.q(b) }); extra.none = true; roots = []; }
        } else {
          const r = b.div(a);
          if (!a.isOne()) steps.push({ title: 'Теңдеудің екі жағын да ' + X + '-тің коэффициентіне, яғни ' + F.q(a) + '-ге бөлеміз', math: X + ' = ' + F.fr(F.q(b), F.q(a)) + ' = ' + F.q(r) });
          roots = [root(r)];
        }
      } else {
        let PP = P;
        if (!Pr.isZero()) steps.push({ title: 'Барлық мүшелерді сол жаққа көшіріп, теңдеуді стандарт түрге келтіреміз', math: F.poly(PP) + ' = 0' });
        const res = solvePoly(PP, v, steps); roots = res.roots; if (res.all) extra.all = true; if (res.none) extra.none = true;
      }
    }
    roots = roots || [];
    let ok = true;
    if (!opts.noCheck && roots.length) ok = checkStep(L, R, v, roots, steps);
    let answer;
    if (extra.all) answer = X + ' — кез келген сан' + (AB.hasVarDen(L) || AB.hasVarDen(R) ? ' (ММЖ-дан басқа)' : '');
    else if (!roots.length) answer = 'Теңдеудің нақты шешімі жоқ';
    else answer = rootsAnswer(v, roots);
    return { kind: 'equation', input, v, steps, answer, roots, all: !!extra.all, ok, graph: graphFor(L, R, v, roots) };
  }
  function collectDens(n, arr) {
    if (!n) return;
    if (n.t === 'div' && AB.astVars(n.r).size > 0) arr.push(n.r);
    ['l', 'r', 'e', 'b'].forEach(k => n[k] && collectDens(n[k], arr));
  }
  function graphFor(L, R, v, roots) {
    try {
      const fL = AB.toFrac(L), fR = AB.toFrac(R);
      const f = x => { const e = { [v]: x }; return fL.n.evalNum(e) / fL.d.evalNum(e) - fR.n.evalNum(e) / fR.d.evalNum(e); };
      const both = AB.toFrac({ t: 'sub', l: L, r: R });
      return { type: 'fn', f, v, roots: (roots || []).map(val), label: 'y = ' + F.frac(both) };
    } catch (e) { return null; }
  }

  /* ===== ТЕҢСІЗДІК ===== */
  function intervalHTML(lo, hi, lc, hc) {
    return (lc ? '[' : '(') + lo + '; ' + hi + (hc ? ']' : ')');
  }
  // Интервалдар әдісі: сындық нүктелер (labels/vals) мен аралықтардағы таңбалар (signs) бойынша жауапты құрастыру.
  // ptOk(i) — i-нүктенің өзі жауапқа кіре ме (қатаң емес теңсіздіктегі алым нөлі кіреді, бөлім нөлі ешқашан кірмейді).
  function assembleIntervals(X, labels, vals, signs, want, ptOk) {
    const segs = []; // {t:'I'|'P', ok}
    for (let i = 0; i < signs.length; i++) { segs.push({ t: 'I', i, ok: want(signs[i]) }); if (i < vals.length) segs.push({ t: 'P', i, ok: ptOk(i) }); }
    const parts = [], intervals = []; let i = 0;
    while (i < segs.length) {
      if (!segs[i].ok) { i++; continue; }
      let j = i; while (j + 1 < segs.length && segs[j + 1].ok) j++;
      const s = segs[i], e = segs[j];
      if (s.t === 'P' && e.t === 'P' && i === j) { parts.push('{' + labels[s.i + 1] + '}'); intervals.push({ lo: vals[s.i], hi: vals[s.i], lc: true, hc: true }); }
      else {
        const lo = s.t === 'I' ? labels[s.i] : labels[s.i + 1], lc = s.t === 'P';
        const hi = labels[e.i + 1], hc = e.t === 'P';
        parts.push(intervalHTML(lo, hi, lc, hc));
        intervals.push({ lo: s.t === 'I' ? (s.i === 0 ? -Infinity : vals[s.i - 1]) : vals[s.i], hi: e.t === 'I' ? (e.i < vals.length ? vals[e.i] : Infinity) : vals[e.i], lc, hc });
      }
      i = j + 1;
    }
    return { answer: parts.length ? X + ' ∈ ' + parts.join(' ∪ ') : 'Шешімі жоқ (∅)', intervals };
  }

  /* ===== БӨЛШЕК-РАЦИОНАЛ ТЕҢСІЗДІК: f(x) = N(x)/D(x) ∨ 0, интервалдар әдісі ===== */
  function solveRationalInequality(rel, v) {
    const steps = []; const L = rel.left, R = rel.right; const op = rel.rel; const X = F.v(v);
    const input = relHTML(F.ast(L), op, F.ast(R));
    steps.push({ title: 'Берілген теңсіздік', math: input, given: true });
    // 1. ММЖ: бөлімдердің нөлдері
    const dens = []; collectDens(L, dens); collectDens(R, dens);
    let bad = [];
    const dl = dens.map(dn => { const tmp = []; solvePoly(AB.toFrac(dn).n, v, tmp).roots.forEach(r => bad.push(r)); return F.ast(dn) + ' ≠ 0'; });
    bad = uniq(bad);
    steps.push({ title: 'Мүмкін мәндер жиыны (ММЖ): бөлшектің бөлімі нөлге тең болмауы керек', math: dl.join(', &nbsp;') + (bad.length ? ' &nbsp;⇒&nbsp; ' + bad.map(r => X + ' ≠ ' + rootHTML(r)).join(', ') : '') });
    // 2. Бір бөлшекке келтіру. Теңсіздікті бөлімге көбейтуге болмайды: бөлімнің таңбасы белгісіз
    const fr = AB.toFrac({ t: 'sub', l: L, r: R }); let N = fr.n, D = fr.d;
    const ln = N.denLcm(); if (ln > 1) { N = N.scale(ln); }            // оң санға көбейту таңбаны өзгертпейді
    const ld = D.denLcm(); if (ld > 1) { D = D.scale(ld); }
    const fHTML = F.fr(F.poly(N), F.poly(D));
    steps.push({ title: 'Барлық мүшелерді сол жаққа көшіріп, бір бөлшекке келтіреміз. Теңсіздіктің екі жағын бөлімге көбейтуге болмайды, өйткені бөлімнің таңбасы белгісіз', math: fHTML + ' ' + F.rel(op) + ' 0', warn: true });
    const f = x => N.evalNum({ [v]: x }) / D.evalNum({ [v]: x });
    const closed = op.length === 2;
    const graph = { type: 'fn', f, v, roots: [], label: 'y = ' + fHTML };
    if (N.isZero()) {                                                    // f(x) ≡ 0 (ММЖ-да)
      const all = closed; const vals0 = bad.map(val).sort((a, b) => a - b);
      steps.push({ title: 'Алым нөлге тең, яғни бөлшек ММЖ-дағы кез келген ' + X + ' үшін 0-ге тең', math: '0 ' + F.rel(op) + ' 0 — ' + (all ? 'ақиқат' : 'жалған') });
      if (!all) return { kind: 'inequality', input, v, steps, answer: 'Шешімі жоқ (∅)', intervals: [], graph };
      const sb = bad.slice().sort((a, b) => val(a) - val(b)); const lab = ['−∞'].concat(sb.map(rootHTML)).concat(['+∞']);
      const built0 = assembleIntervals(X, lab, vals0, vals0.map(() => 1).concat([1]), () => true, () => false);
      graph.intervals = built0.intervals;
      return { kind: 'inequality', input, v, steps, answer: built0.answer, intervals: built0.intervals, graph };
    }
    // 3. Алым мен бөлімнің нөлдері
    let zeros = [];
    if (N.deg(v) <= 0) steps.push({ title: 'Алым — тұрақты сан, ол нөлге айналмайды', math: F.poly(N) + ' ≠ 0' });
    else { const sub = []; zeros = uniq(solvePoly(N, v, sub).roots); steps.push({ title: 'Алымның нөлдерін табамыз: ' + F.poly(N) + ' = 0', sub, math: zeros.length ? rootsAnswer(v, zeros) : 'нақты түбірлері жоқ' }); }
    let poles = [];
    { const sub = []; poles = uniq(solvePoly(D, v, sub).roots); steps.push({ title: 'Бөлімнің нөлдерін табамыз: ' + F.poly(D) + ' = 0 (бұл нүктелерде бөлшек анықталмаған)', sub, math: poles.length ? rootsAnswer(v, poles) : 'нақты түбірлері жоқ' }); }
    const isBad = r => bad.concat(poles).some(b => Math.abs(val(b) - val(r)) < 1e-9);
    const pts = uniq(zeros.concat(poles).concat(bad)).map(r => ({ r, x: val(r), den: isBad(r) })).sort((a, b) => a.x - b.x);
    const vals = pts.map(p => p.x);
    const samples = [];
    if (!vals.length) samples.push(0); else { samples.push(vals[0] - 1); for (let i = 0; i < vals.length - 1; i++) samples.push((vals[i] + vals[i + 1]) / 2); samples.push(vals[vals.length - 1] + 1); }
    const signs = samples.map(x => Math.sign(f(x)));
    const want = s => (op[0] === '>' ? s > 0 : s < 0);
    const labels = ['−∞'].concat(pts.map(p => rootHTML(p.r))).concat(['+∞']);
    let table = '<table class="signs"><tr>';
    for (let i = 0; i < signs.length; i++) table += '<td class="pt">' + labels[i] + (i > 0 && pts[i - 1].den ? '°' : '') + '</td><td class="s ' + (signs[i] > 0 ? 'pos' : 'neg') + (want(signs[i]) ? ' sel' : '') + '">' + (signs[i] > 0 ? '+' : M) + '</td>';
    table += '<td class="pt">+∞</td></tr></table>';
    steps.push({ title: 'Интервалдар әдісі: алым мен бөлімнің нөлдерін сан осіне белгілеп, әр аралықтағы бөлшектің таңбасын анықтаймыз (° — бөлімнің нөлі, ашық нүкте)', math: table });
    steps.push({ title: closed ? 'Теңсіздік қатаң емес: алымның нөлдері жауапқа кіреді, ал бөлімнің нөлдері ешқашан кірмейді' : 'Теңсіздік қатаң: шеткі нүктелердің ешқайсысы жауапқа кірмейді', math: (closed && zeros.some(z => !isBad(z)) ? zeros.filter(z => !isBad(z)).map(z => X + ' = ' + rootHTML(z) + ' — кіреді').join(', ') + '; &nbsp;' : '') + pts.filter(p => p.den).map(p => X + ' ≠ ' + rootHTML(p.r)).join(', '), warn: true });
    const built = assembleIntervals(X, labels, vals, signs, want, i => closed && !pts[i].den);
    graph.intervals = built.intervals;
    return { kind: 'inequality', input, v, steps, answer: built.answer, intervals: built.intervals, graph };
  }

  function solveInequality(rel) {
    const steps = []; const L = rel.left, R = rel.right; let op = rel.rel;
    const vars = [...new Set([...AB.astVars(L), ...AB.astVars(R)])];
    if (vars.length !== 1) throw new MathError(vars.length ? 'Теңсіздікте бір ғана айнымалы болуы керек.' : 'Бұл сандық теңсіздік: ' + (AB.toPoly(L).constVal().cmp(AB.toPoly(R).constVal())));
    const v = vars[0], X = F.v(v);
    if (AB.hasVarDen(L) || AB.hasVarDen(R)) return solveRationalInequality(rel, v);
    const input = relHTML(F.ast(L), op, F.ast(R));
    steps.push({ title: 'Берілген теңсіздік', math: input, given: true });
    const { Pl, Pr } = prepare(L, R, op, steps);
    let P = Pl.sub(Pr); const d = P.deg(v);
    let answer, intervals = [];
    if (d <= 1) {
      const { a, b } = linearSteps(Pl, Pr, v, op, steps);
      if (a.isZero()) {
        const holds = { '<': 0 < b.val(), '>': 0 > b.val(), '<=': 0 <= b.val(), '>=': 0 >= b.val() }[op];
        steps.push({ title: '0·' + X + ' ' + F.rel(op) + ' ' + F.q(b) + ' — ' + (holds ? 'кез келген ' + X + ' үшін ақиқат' : 'ешқашан орындалмайды'), math: '0 ' + F.rel(op) + ' ' + F.q(b) });
        answer = holds ? X + ' ∈ (−∞; +∞)' : 'Шешімі жоқ (∅)';
        intervals = holds ? [{ lo: -Infinity, hi: Infinity }] : [];
      } else {
        const r = b.div(a);
        if (a.sign() < 0) {
          op = FLIP[op];
          steps.push({ title: 'Екі жағын да теріс санға (' + F.q(a) + ') бөлеміз. Теріс санға бөлгенде теңсіздік таңбасы қарама-қарсыға өзгереді!', math: X + ' ' + F.rel(op) + ' ' + F.fr(F.q(b), F.q(a)) + ' = ' + F.q(r), warn: true });
        } else if (!a.isOne()) {
          steps.push({ title: 'Екі жағын да оң санға (' + F.q(a) + ') бөлеміз, таңба өзгермейді', math: X + ' ' + F.rel(op) + ' ' + F.fr(F.q(b), F.q(a)) + ' = ' + F.q(r) });
        }
        const closed = op.length === 2, R0 = F.q(r);
        answer = (op[0] === '>') ? X + ' ∈ ' + intervalHTML(R0, '+∞', closed, false) : X + ' ∈ ' + intervalHTML('−∞', R0, false, closed);
        intervals = op[0] === '>' ? [{ lo: r.val(), hi: Infinity, lc: closed }] : [{ lo: -Infinity, hi: r.val(), hc: closed }];
        steps.push({ title: 'Жауапты сан аралығы түрінде жазамыз', math: X + ' ' + F.rel(op) + ' ' + R0 + ' &nbsp;⇔&nbsp; ' + answer.replace(X + ' ∈ ', '') });
      }
    } else {
      if (!Pr.isZero()) steps.push({ title: 'Барлық мүшелерді сол жаққа көшіреміз', math: F.poly(P) + ' ' + F.rel(op) + ' 0' });
      const l = P.denLcm(); if (l > 1) P = P.scale(l);
      if (P.coeffs(v)[d].sign() < 0) { P = P.neg(); op = FLIP[op]; steps.push({ title: 'Бас коэффициент теріс. Екі жағын да −1-ге көбейтеміз, сонда теңсіздік таңбасы қарама-қарсыға өзгереді', math: F.poly(P) + ' ' + F.rel(op) + ' 0', warn: true }); }
      const sub = []; const roots = solvePoly(P, v, sub).roots;
      steps.push({ title: 'Сәйкес теңдеуді шешеміз: ' + F.poly(P) + ' = 0', sub: sub, math: roots.length ? rootsAnswer(v, roots) : 'нақты түбірлері жоқ' });
      if (d === 2) steps.push({ title: 'y = ' + F.poly(P) + ' — параболаның тармақтары жоғары бағытталған (a &gt; 0)', math: roots.length ? 'Парабола <i>Ox</i>&nbsp;осін ' + roots.map(rootHTML).join(' және ') + ' нүктелерінде қияды' : 'Парабола <i>Ox</i>&nbsp;осін қимайды, яғни барлық жерде оң' });
      const vals = roots.map(val);
      const pts = [];
      if (!vals.length) pts.push(0); else { pts.push(vals[0] - 1); for (let i = 0; i < vals.length - 1; i++) pts.push((vals[i] + vals[i + 1]) / 2); pts.push(vals[vals.length - 1] + 1); }
      const signs = pts.map(x => Math.sign(P.evalNum({ [v]: x })));
      const want = s => (op[0] === '>' ? s > 0 : s < 0);
      const closed = op.length === 2;
      // интервалдар әдісі кестесі
      const labels = ['−∞'].concat(roots.map(rootHTML)).concat(['+∞']);
      let table = '<table class="signs"><tr>';
      for (let i = 0; i < signs.length; i++) table += '<td class="pt">' + labels[i] + '</td><td class="s ' + (signs[i] > 0 ? 'pos' : 'neg') + (want(signs[i]) ? ' sel' : '') + '">' + (signs[i] > 0 ? '+' : M) + '</td>';
      table += '<td class="pt">+∞</td></tr></table>';
      steps.push({ title: 'Интервалдар әдісі: түбірлерді сан осіне белгілеп, әр аралықтағы таңбаны анықтаймыз', math: table });
      const built = assembleIntervals(X, labels, vals, signs, want, () => closed);
      answer = built.answer; intervals = built.intervals;
    }
    const fL = AB.toPoly(L), fR = AB.toPoly(R);
    const F0 = fL.sub(fR);
    return { kind: 'inequality', input, v, steps, answer, intervals, graph: { type: 'fn', f: x => F0.evalNum({ [v]: x }), v, roots: [], label: 'y = ' + F.poly(F0), intervals } };
  }

  function solveDouble(rel) {
    const [A, E, B] = rel.parts; const [o1, o2] = rel.ops; const steps = [];
    const vars = [...AB.astVars(E)];
    if (vars.length !== 1 || AB.astVars(A).size || AB.astVars(B).size) throw new MathError('Қос теңсіздікте айнымалы тек ортаңғы бөлікте болсын.');
    const v = vars[0], X = F.v(v);
    let a = AB.toPoly(A).constVal(), b = AB.toPoly(B).constVal(), P = AB.toPoly(E);
    if (P.deg(v) !== 1) throw new MathError('Қос теңсіздікті тек сызықтық өрнек үшін шешемін.');
    const input = F.ast(A) + ' ' + F.rel(o1) + ' ' + F.ast(E) + ' ' + F.rel(o2) + ' ' + F.ast(B);
    steps.push({ title: 'Берілген қос теңсіздік', math: input, given: true });
    const k = P.coeffs(v)[1], m = P.constVal();
    if (!m.isZero()) { a = a.sub(m); b = b.sub(m); steps.push({ title: 'Теңсіздіктің үш бөлігінен де ' + F.q(m) + ' санын азайтамыз', math: F.q(a) + ' ' + F.rel(o1) + ' ' + F.poly(Poly.v(v).scale(k)) + ' ' + F.rel(o2) + ' ' + F.q(b) }); }
    let lo = a.div(k), hi = b.div(k), lop = o1, hop = o2;
    if (k.sign() < 0) { [lo, hi] = [hi, lo]; [lop, hop] = [hop, lop]; lop = FLIP[lop]; hop = FLIP[hop]; lop = FLIP[lop]; hop = FLIP[hop]; steps.push({ title: 'Үш бөлікті де теріс санға (' + F.q(k) + ') бөлеміз — таңбалар қарама-қарсыға өзгереді', math: F.q(lo) + ' ' + F.rel(lop) + ' ' + X + ' ' + F.rel(hop) + ' ' + F.q(hi), warn: true }); }
    else if (!k.isOne()) steps.push({ title: 'Үш бөлікті де ' + F.q(k) + '-ге бөлеміз', math: F.q(lo) + ' ' + F.rel(lop) + ' ' + X + ' ' + F.rel(hop) + ' ' + F.q(hi) });
    if (lo.cmp(hi) > 0 || (lo.eq(hi) && (lop.length < 2 || hop.length < 2))) return { kind: 'inequality', input, steps, answer: 'Шешімі жоқ (∅)', v };
    const answer = X + ' ∈ ' + intervalHTML(F.q(lo), F.q(hi), lop.length === 2, hop.length === 2);
    return { kind: 'inequality', input, steps, answer, v, intervals: [{ lo: lo.val(), hi: hi.val(), lc: lop.length === 2, hc: hop.length === 2 }], graph: { type: 'fn', f: x => P.evalNum({ [v]: x }), v, roots: [], label: 'y = ' + F.poly(P), intervals: [{ lo: lo.val(), hi: hi.val() }] } };
  }

  /* ===== ТЕҢДЕУЛЕР ЖҮЙЕСІ ===== */
  function sysHTML(lines) { return '<span class="sys">' + lines.map(l => '<span>' + l + '</span>').join('') + '</span>'; }
  const VORDER = ['x', 'y', 'z', 't', 'a', 'b', 'c', 'u', 'v', 'w'];
  function sortVars(vs) { return vs.sort((p, q) => (VORDER.indexOf(p) + 100 * (VORDER.indexOf(p) < 0)) - (VORDER.indexOf(q) + 100 * (VORDER.indexOf(q) < 0))); }
  function linForm(P, vars) { // a1x + a2y + ... = c
    return { a: vars.map(v => P.coeffPoly(v, 1).constVal()), c: P.constVal().neg() };
  }
  function linHTML(a, vars, c) { let p = new Poly(); vars.forEach((v, i) => { p = p.add(Poly.v(v).scale(a[i])); }); return F.poly(p) + ' = ' + F.q(c); }
  function det2(m) { return m[0][0].mul(m[1][1]).sub(m[0][1].mul(m[1][0])); }
  function det3(m) {
    return m[0][0].mul(m[1][1]).mul(m[2][2]).add(m[0][1].mul(m[1][2]).mul(m[2][0])).add(m[0][2].mul(m[1][0]).mul(m[2][1]))
      .sub(m[0][2].mul(m[1][1]).mul(m[2][0])).sub(m[0][0].mul(m[1][2]).mul(m[2][1])).sub(m[0][1].mul(m[1][0]).mul(m[2][2]));
  }
  function matHTML(m) { return '<span class="det"><table>' + m.map(r => '<tr>' + r.map(c => '<td>' + F.q(c) + '</td>').join('') + '</tr>').join('') + '</table></span>'; }
  function rank(m) {
    m = m.map(r => r.slice()); let rk = 0; const rows = m.length, cols = m[0].length;
    for (let c = 0; c < cols && rk < rows; c++) {
      let p = -1; for (let r = rk; r < rows; r++) if (!m[r][c].isZero()) { p = r; break; }
      if (p < 0) continue; [m[rk], m[p]] = [m[p], m[rk]];
      for (let r = 0; r < rows; r++) if (r !== rk && !m[r][c].isZero()) { const f = m[r][c].div(m[rk][c]); m[r] = m[r].map((x, j) => x.sub(m[rk][j].mul(f))); }
      rk++;
    }
    return rk;
  }

  function solveSystem(rels, opts = {}) {
    const steps = []; const eqs = [];
    rels.forEach(r => { if (r.rel !== '=') throw new MathError('Жүйеде тек теңдеулер болсын (« = » таңбасымен).'); eqs.push(r); });
    const notes = [];
    const Ps = eqs.map(e => { const l = AB.toPoly(e.left, notes), r = AB.toPoly(e.right, notes); let P = l.sub(r); const k = P.denLcm(); if (k > 1) P = P.scale(k); return P; });
    const vars = sortVars([...new Set(Ps.flatMap(P => P.vars()))]);
    const input = sysHTML(eqs.map(e => F.ast(e.left) + ' = ' + F.ast(e.right)));
    steps.push({ title: 'Берілген жүйе', math: input, given: true });
    if (vars.length !== eqs.length) throw new MathError('Жүйедегі теңдеулер саны (' + eqs.length + ') айнымалылар санына (' + vars.length + ': ' + vars.join(', ') + ') тең болсын.');
    if (eqs.length > 3) throw new MathError('Әзірге 2 немесе 3 теңдеуден тұратын жүйелерді шешемін.');
    const linear = Ps.every(P => P.deg() <= 1);
    let method = opts.method;
    let res;
    if (linear) {
      const forms = Ps.map(P => linForm(P, vars));
      const needStd = eqs.some((e, i) => !(e.right.t === 'num' || (e.right.t === 'neg' && e.right.e.t === 'num')) || AB.needsExpand(e.left) || notes.length);
      if (needStd) steps.push({ title: 'Әр теңдеуді стандарт түрге (' + (vars.length === 2 ? 'ax + by = c' : 'ax + by + cz = d') + ') келтіреміз', notes: dedupeNotes(notes), math: sysHTML(forms.map(f => linHTML(f.a, vars, f.c))) });
      if (vars.length === 3) method = 'cramer';
      if (!method) {
        const hasUnit = forms.some(f => f.a.some(a => a.abs().isOne()));
        method = hasUnit ? 'sub' : 'add';
      }
      if (method === 'cramer') res = cramer(forms, vars, steps);
      else if (method === 'add') res = addition(forms, vars, steps);
      else res = substitution(Ps, eqs, vars, steps, true);
    } else {
      if (vars.length !== 2) throw new MathError('Сызықтық емес жүйелерді тек екі айнымалы жағдайда шешемін.');
      res = substitution(Ps, eqs, vars, steps, false);
    }
    // тексеру
    if (res.sols && res.sols.length) {
      const lines = [];
      res.sols.slice(0, 4).forEach(s => {
        const allOk = Ps.every(P => { if (s.every(r => rIsRat(r) && r.approx === undefined)) { const env = {}; vars.forEach((v, i) => env[v] = s[i].a); return P.evalAt(env).isZero(); } const env = {}; vars.forEach((v, i) => env[v] = val(s[i])); return Math.abs(P.evalNum(env)) < 1e-6; });
        lines.push('(' + s.map(rootHTML).join('; ') + '): ' + (allOk ? 'барлық теңдеу орындалады ✓' : '✗'));
        res.ok = (res.ok !== false) && allOk;
      });
      steps.push({ title: 'Тексеру: табылған мәндерді жүйенің әр теңдеуіне қоямыз', math: lines.join('<br>'), check: true });
    }
    let answer;
    if (res.infinite) answer = 'Жүйенің шешімі шексіз көп';
    else if (!res.sols || !res.sols.length) answer = 'Жүйенің шешімі жоқ';
    else answer = res.sols.map(s => '(' + s.map(rootHTML).join('; ') + ')').join(', &nbsp;');
    const graph = vars.length === 2 ? { type: 'implicit', curves: Ps.map(P => ((x, y) => P.evalNum({ [vars[0]]: x, [vars[1]]: y }))), vars, points: (res.sols || []).map(s => s.map(val)), labels: eqs.map(e => F.ast(e.left) + ' = ' + F.ast(e.right)) } : null;
    return { kind: 'system', input, vars, steps, answer, sols: res.sols || [], infinite: !!res.infinite, ok: res.ok !== false, method: res.method, graph };
  }

  function substitution(Ps, eqs, vars, steps, linear) {
    // өрнектеуге ыңғайлы теңдеу мен айнымалыны таңдау
    let best = null;
    Ps.forEach((P, i) => vars.forEach(w => {
      if (P.deg(w) !== 1) return; const cp = P.coeffPoly(w, 1); if (!cp.isConst()) return;
      const score = (cp.constVal().abs().isOne() ? 0 : 10) + (P.deg() <= 1 ? 0 : 5) + (cp.constVal().isOne() ? 0 : 1) + i * 0.1 + vars.indexOf(w) * 0.01;
      if (!best || score < best.score) best = { i, w, coef: cp.constVal(), score };
    }));
    if (!best) throw new MathError('Бұл жүйеде бірде-бір айнымалыны басқасы арқылы өрнектеу оңай емес. Мен әзірге мұндай жүйелерді шеше алмаймын.');
    const { i, w, coef } = best; const W = F.v(w);
    const rest = Ps[i].sub(Poly.v(w).scale(coef));
    const expr = rest.neg().scale(Q.ONE.div(coef));
    steps.push({ title: 'Алмастыру тәсілі. ' + cap(ordinal(i)) + ' теңдеуден ' + W + ' айнымалысын өрнектейміз', math: W + ' = ' + F.poly(expr) });
    const j = i === 0 ? 1 : 0; const other = vars.find(x => x !== w);
    const Lj = AB.substAst(eqs[j].left, w, expr), Rj = AB.substAst(eqs[j].right, w, expr);
    steps.push({ title: 'Табылған өрнекті ' + ordinal(j) + ' теңдеудегі ' + W + '-тің орнына қоямыз', math: F.ast(Lj) + ' = ' + F.ast(Rj) });
    let sub;
    const vj = [...new Set([...AB.astVars(Lj), ...AB.astVars(Rj)])];
    if (vj.length === 0) {
      const l = AB.toPoly(Lj), r = AB.toPoly(Rj);
      if (l.eq(r)) { steps.push({ title: 'Ақиқат теңдік шықты: теңдеулер тең күшті, жүйенің шешімі шексіз көп', math: '' }); return { infinite: true, method: 'sub' }; }
      steps.push({ title: 'Жалған теңдік шықты, сондықтан жүйенің шешімі жоқ', math: F.poly(l) + ' ≠ ' + F.poly(r) }); return { sols: [], method: 'sub' };
    }
    sub = solveEquation({ left: Lj, right: Rj, rel: '=' }, { noCheck: true });
    steps.push({ title: 'Бір айнымалысы бар теңдеуді шешеміз', sub: sub.steps.filter(s => !s.given), math: sub.answer });
    if (sub.all) { steps.push({ title: 'Теңдеу кез келген мәнде орындалады — жүйенің шешімі шексіз көп', math: W + ' = ' + F.poly(expr) }); return { infinite: true, method: 'sub' }; }
    const sols = [];
    const back = [];
    (sub.roots || []).forEach(r => {
      let wr;
      if (r.approx !== undefined) wr = { a: Q.ZERO, b: Q.ZERO, m: 1, approx: expr.evalNum({ [other]: r.approx }) };
      else wr = rEvalPoly(expr, other, r);
      const pair = {}; pair[other] = r; pair[w] = wr;
      sols.push(vars.map(x => pair[x]));
      back.push(F.v(other) + ' = ' + rootHTML(r) + ' болса, &nbsp;' + W + ' = ' + rootHTML(wr));
    });
    if (back.length) steps.push({ title: 'Табылған мәнді ' + W + ' = ' + F.poly(expr) + ' өрнегіне қойып, ' + W + '-ті табамыз', math: back.join('<br>') });
    return { sols, method: 'sub' };
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function addition(forms, vars, steps) {
    const [f1, f2] = forms; const [x, y] = vars;
    // қай айнымалыны жою оңай: ЕКОЕ кіші болатынын таңдаймыз
    const cost = k => AB.lcm(Math.abs(f1.a[k].n * f2.a[k].d), Math.abs(f2.a[k].n * f1.a[k].d)) || Infinity;
    let k = cost(1) <= cost(0) ? 1 : 0; if (f1.a[k].isZero() || f2.a[k].isZero()) k = 1 - k;
    const e = vars[k], E = F.v(e);
    const a1 = f1.a[k], a2 = f2.a[k];
    const l = AB.lcm(Math.abs(a1.n), Math.abs(a2.n)) || 1;
    let m1 = new Q(l).div(a1).abs(), m2 = new Q(l).div(a2).abs();
    if (a1.sign() === a2.sign()) m2 = m2.neg();
    const g1 = { a: f1.a.map(c => c.mul(m1)), c: f1.c.mul(m1) }, g2 = { a: f2.a.map(c => c.mul(m2)), c: f2.c.mul(m2) };
    steps.push({ title: 'Қосу тәсілі. ' + E + '-тің коэффициенттерін қарама-қарсы сандар ету үшін бірінші теңдеуді ' + F.q(m1) + '-ге, екінші теңдеуді ' + F.q(m2) + '-ге көбейтеміз', math: sysHTML([linHTML(g1.a, vars, g1.c), linHTML(g2.a, vars, g2.c)]) });
    const s = { a: g1.a.map((c, i) => c.add(g2.a[i])), c: g1.c.add(g2.c) };
    const o = 1 - k, Ov = F.v(vars[o]);
    steps.push({ title: 'Теңдеулерді мүшелеп қосамыз — ' + E + ' жойылады', math: linHTML(s.a, vars, s.c) });
    if (s.a[o].isZero()) {
      if (s.c.isZero()) { steps.push({ title: '0 = 0 — теңдеулер тең күшті, шешімі шексіз көп', math: '' }); return { infinite: true, method: 'add' }; }
      steps.push({ title: '0 = ' + F.q(s.c) + ' — жалған теңдік, жүйенің шешімі жоқ', math: '' }); return { sols: [], method: 'add' };
    }
    const vo = s.c.div(s.a[o]);
    steps.push({ title: Ov + '-ті табамыз', math: Ov + ' = ' + F.fr(F.q(s.c), F.q(s.a[o])) + ' = ' + F.q(vo) });
    // кері қою
    const base = f1.a[k].isZero() ? f2 : f1;
    const ve = base.c.sub(base.a[o].mul(vo)).div(base.a[k]);
    steps.push({ title: 'Табылған мәнді ' + (base === f1 ? 'бірінші' : 'екінші') + ' теңдеуге қойып, ' + E + '-ті табамыз', math: F.poly(Poly.v(e).scale(base.a[k])) + ' ' + (base.a[o].mul(vo).sign() < 0 ? M + ' ' + F.q(base.a[o].mul(vo).neg()) : '+ ' + F.q(base.a[o].mul(vo))) + ' = ' + F.q(base.c) + ' &nbsp;⇒&nbsp; ' + E + ' = ' + F.q(ve) });
    const sol = []; sol[o] = root(vo); sol[k] = root(ve);
    return { sols: [sol], method: 'add' };
  }

  function cramer(forms, vars, steps) {
    const n = vars.length; const A = forms.map(f => f.a); const C = forms.map(f => f.c);
    const det = n === 2 ? det2 : det3;
    const D = det(A);
    steps.push({ title: 'Крамер ережесі. Жүйенің негізгі анықтауышын (Δ) есептейміз' + (n === 3 ? ' (Саррюс ережесі бойынша)' : ''), math: 'Δ = ' + matHTML(A) + ' = ' + F.q(D) });
    if (D.isZero()) {
      const aug = A.map((r, i) => r.concat([C[i]]));
      const r1 = rank(A), r2 = rank(aug);
      steps.push({ title: 'Δ = 0. Матрицалардың рангтерін салыстырамыз', math: 'rank A = ' + r1 + ', rank (A|b) = ' + r2 });
      if (r1 === r2) { steps.push({ title: 'Рангтер тең — жүйенің шешімі шексіз көп', math: '' }); return { infinite: true, method: 'cramer' }; }
      steps.push({ title: 'Рангтер тең емес — жүйе үйлесімсіз, шешімі жоқ', math: '' }); return { sols: [], method: 'cramer' };
    }
    const sol = [];
    vars.forEach((v, j) => {
      const Mj = A.map((r, i) => r.map((c, k) => (k === j ? C[i] : c)));
      const Dj = det(Mj);
      steps.push({ title: 'Δ<sub>' + v + '</sub> анықтауышы: ' + (j + 1) + '-бағанды бос мүшелер бағанымен алмастырамыз', math: 'Δ<sub>' + v + '</sub> = ' + matHTML(Mj) + ' = ' + F.q(Dj) + ' &nbsp;⇒&nbsp; ' + F.v(v) + ' = ' + F.fr('Δ<sub>' + v + '</sub>', 'Δ') + ' = ' + F.fr(F.q(Dj), F.q(D)) + ' = ' + F.q(Dj.div(D)) });
      sol.push(root(Dj.div(D)));
    });
    return { sols: [sol], method: 'cramer' };
  }

  /* ===== ӨРНЕКТІ ЫҚШАМДАУ ===== */
  function simplify(node) {
    const steps = []; const notes = [];
    const input = F.ast(node);
    steps.push({ title: 'Берілген өрнек', math: input, given: true });
    const f = AB.toFrac(node, notes);
    const nd = dedupeNotes(notes);
    nd.forEach(n => steps.push({ title: n.rule, math: n.from + ' = ' + n.to }));
    let result;
    if (f.d.isConst()) {
      result = F.poly(f.n);
      if (AB.countTerms(node) > f.n.size() || nd.length) steps.push({ title: nd.length ? 'Барлық бөліктерді біріктіріп, ұқсас мүшелерді жинаймыз' : 'Ұқсас мүшелерді біріктіреміз', math: input + ' = ' + result });
    } else {
      result = F.fr(F.poly(f.n), F.poly(f.d));
      if (AB.countTerms(node) > 2 || nd.length) steps.push({ title: 'Бөлшектерді ортақ бөлімге келтіреміз', math: input + ' = ' + result });
      // Алым мен бөлімнің ортақ сызықтық көбейткіштерін қысқарту (бір айнымалылы өрнек үшін)
      const vs = [...new Set([...f.n.vars(), ...f.d.vars()])];
      if (vs.length === 1 && !f.n.isZero()) {
        const v = vs[0]; let n = f.n, d = f.d; const cut = [];
        const ev = (P, r) => rEvalPoly(P, v, root(r));
        uniq(solvePoly(d, v, []).roots).filter(r => r.approx === undefined && rIsRat(r)).forEach(r => {
          while (d.deg(v) >= 1 && n.deg(v) >= 1 && rIsRat(ev(n, r.a)) && ev(n, r.a).a.isZero() && ev(d, r.a).a.isZero()) {
            n = Poly.uni(hornerDiv(n.coeffs(v).slice().reverse(), r.a).slice(0, -1).reverse(), v);
            d = Poly.uni(hornerDiv(d.coeffs(v).slice().reverse(), r.a).slice(0, -1).reverse(), v);
            cut.push(r.a);
          }
        });
        if (cut.length) {
          const lin = r => F.poly(Poly.uni([r.neg(), Q.ONE], v), { paren: true });
          const cond = [...new Set(cut.map(r => F.v(v) + ' ≠ ' + F.q(r)))].join(', ');
          if (d.isConst()) { n = n.scale(Q.ONE.div(d.constVal())); result = F.poly(n); } else result = F.fr(F.poly(n), F.poly(d));
          steps.push({ title: 'Алым мен бөлімді көбейткіштерге жіктеп, ортақ көбейткішке қысқартамыз: ' + cut.map(lin).join(', '), math: input + ' = ' + result + ' &nbsp;(' + cond + ')', warn: true });
          return { kind: 'simplify', input, steps, answer: result, poly: d.isConst() ? n : null, cond };
        }
      }
    }
    return { kind: 'simplify', input, steps, answer: result, poly: f.d.isConst() ? f.n : null };
  }

  /* ===== КӨБЕЙТКІШТЕРГЕ ЖІКТЕУ ===== */
  function factor(node) {
    const steps = []; const input = F.ast(node);
    steps.push({ title: 'Берілген өрнек', math: input, given: true });
    let P = AB.toPoly(node);
    if (AB.needsExpand(node)) steps.push({ title: 'Алдымен жақшаларды ашып, ықшамдаймыз', math: F.poly(P) });
    if (P.isZero() || P.isConst()) return { kind: 'factor', input, steps, answer: F.poly(P) };
    // ортақ сандық көбейткіш және ортақ бірмүше
    const L = P.denLcm(); const g = P.numGcd();
    let k = new Q(g, L); if (P.sortedTerms()[0].c.sign() < 0) k = k.neg();
    const common = {}; const vars = P.vars();
    vars.forEach(v => { let mn = Infinity; P.sortedTerms().forEach(T => { mn = Math.min(mn, T.m[v] || 0); }); if (mn > 0) common[v] = mn; });
    let R = P.scale(Q.ONE.div(k)); let monoP = Poly.c(1);
    Object.keys(common).forEach(v => { monoP = monoP.mul(Poly.v(v, common[v])); });
    if (Object.keys(common).length) { // R-ді бірмүшеге бөлу
      const R2 = new Poly(); R.sortedTerms().forEach(T => { const m = Object.assign({}, T.m); Object.keys(common).forEach(v => { m[v] -= common[v]; }); R2.t.set(AB.monoKey(m), T.c); }); R = R2;
    }
    const pre = (k.isOne() ? '' : (k.eq(-1) ? M : F.q(k))) + (Object.keys(common).length ? F.mono(common) : '');
    if (pre) steps.push({ title: 'Ортақ көбейткішті жақша сыртына шығарамыз', math: pre + '(' + F.poly(R) + ')' });
    if (pre && R.isConst()) { steps.push({ title: 'Бұл — бірмүше, ол көбейткіштерге одан әрі жіктелмейді', math: input + ' = ' + pre }); return { kind: 'factor', input, steps, answer: pre }; }
    const factors = []; // {html, pow}
    const rv = R.vars();
    if (rv.length === 1 && R.deg(rv[0]) >= 2) {
      const v = rv[0];
      const tmp = []; const roots = solvePoly(R, v, tmp).roots;
      const rat = roots.filter(r => r.approx === undefined && rIsRat(r));
      if (rat.length) {
        let rem = R; let lead = Q.ONE;
        const cntMap = [];
        rat.forEach(r => { // еселік ескеріліп бөлу
          let cnt = 0;
          for (;;) { const c = rem.coeffs(v).slice().reverse(); const o = hornerDiv(c, r.a); if (!o[o.length - 1].isZero() || rem.deg(v) < 1) break; rem = Poly.uni(o.slice(0, -1).reverse(), v); cnt++; }
          cntMap.push({ r: r.a, cnt });
        });
        const how = R.deg(v) === 2 ? 'Квадрат үшмүшені жіктеу формуласы: a' + F.v(v) + '² + b' + F.v(v) + ' + c = a(' + F.v(v) + ' − ' + xi(v, 1) + ')(' + F.v(v) + ' − ' + xi(v, 2) + '). Алдымен түбірлерін табамыз' : 'Көпмүшенің рационал түбірлерін табамыз (Горнер схемасы)';
        steps.push({ title: how, sub: tmp, math: rootsAnswer(v, roots) });
        cntMap.forEach(({ r, cnt }) => {
          // (q·v − p) түріне келтіру
          const lin = Poly.uni([r.n === 0 ? Q.ZERO : new Q(-r.n), new Q(r.d)], v);
          lead = lead.div(new Q(r.d).pow(cnt));
          factors.push({ html: F.poly(lin, { paren: true }), pow: cnt });
        });
        let remHtml = '';
        // rem құрамындағы тұрақты бас коэффициент
        const remLead = rem.coeffs(v)[rem.deg(v)];
        const remNorm = rem.scale(Q.ONE.div(remLead)); lead = lead.mul(remLead);
        if (!remNorm.isConst()) { const l2 = remNorm.denLcm(); remHtml = F.poly(remNorm.scale(l2), { paren: true }); lead = lead.div(new Q(l2)); factors.push({ html: remHtml, pow: 1 }); }
        if (!lead.isOne()) factors.unshift({ html: lead.eq(-1) ? M : F.q(lead, { paren: false }), pow: 1, coef: true });
      } else if (R.deg(v) === 2 && roots.length) {
        const a = R.coeffs(v)[2];
        steps.push({ title: 'Түбірлері иррационал. Квадрат үшмүшені жіктеу формуласын қолданамыз', sub: tmp, math: rootsAnswer(v, roots) });
        factors.push({ html: (a.isOne() ? '' : F.q(a)), pow: 1, coef: true });
        roots.forEach(r => { const pureNeg = r.a.isZero() && r.b.sign() < 0;   // x − (−√2) орнына x + √2
          factors.push({ html: '(' + F.v(v) + ' ' + (pureNeg ? '+ ' + rHTML(root(0, r.b.neg(), r.m)) : M + ' ' + (rHTML(r).startsWith(M) ? '(' + rHTML(r) + ')' : rHTML(r))) + ')', pow: 1 }); });
      } else {
        steps.push({ title: roots.length ? 'Рационал коэффициентті көбейткіштерге жіктелмейді' : 'Нақты түбірлері жоқ (D &lt; 0), сондықтан нақты коэффициентті сызықтық көбейткіштерге жіктелмейді', sub: tmp, math: F.poly(R) });
        factors.push({ html: F.poly(R, { paren: !!pre }), pow: 1 });
      }
    } else {
      const pat = patterns(R), grp = pat ? null : groupFactor(R);
      if (pat) { steps.push({ title: pat.rule, math: F.poly(R) + ' = ' + pat.html }); factors.push({ html: pat.html, pow: 1 }); }
      else if (grp) { steps.push({ title: 'Топтау тәсілі: мүшелерді жұптап, әр жұптан ортақ көбейткішті жақша сыртына шығарамыз', math: F.poly(R) + ' = ' + grp.mid }); steps.push({ title: 'Екі қосылғышта да бірдей жақша бар, оны ортақ көбейткіш ретінде шығарамыз', math: grp.html }); factors.push({ html: grp.html, pow: 1 }); }
      else if (!pre) { steps.push({ title: 'Бұл өрнекті қарапайым тәсілдермен (ортақ көбейткіш, қысқаша көбейту формулалары) жіктеу мүмкін болмады', math: F.poly(R) }); factors.push({ html: F.poly(R), pow: 1 }); }
      else factors.push({ html: F.poly(R, { paren: true }), pow: 1 });
    }
    let ans = pre;
    factors.forEach(f => { if (f.coef) ans = (ans === '' ? '' : ans) + f.html; else ans += f.html + (f.pow > 1 ? F.sup(f.pow) : ''); });
    if (factors.length === 1 && factors[0].coef) ans = pre + factors[0].html;
    steps.push({ title: 'Нәтиже', math: input + ' = ' + ans });
    return { kind: 'factor', input, steps, answer: ans };
  }
  // Топтау тәсілі: төрт мүшелі көпмүше, мысалы ax + ay + bx + by = a(x + y) + b(x + y) = (a + b)(x + y)
  function groupFactor(R) {
    const ts = R.sortedTerms(); if (ts.length !== 4) return null;
    const one = (m, c) => new Poly([[AB.monoKey(m), c]]);
    const gcdMono = (A, B) => { const m = {}; for (const v in A.m) { const e = Math.min(A.m[v] || 0, B.m[v] || 0); if (e > 0) m[v] = e; } return m; };
    const divMono = (t, m) => { const mm = Object.assign({}, t.m); for (const v in m) { mm[v] -= m[v]; if (!mm[v]) delete mm[v]; } return one(mm, t.c); };
    for (const [i, j, k, l] of [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]]) {
      const m1 = gcdMono(ts[i], ts[j]), m2 = gcdMono(ts[k], ts[l]);
      if (!Object.keys(m1).length && !Object.keys(m2).length) continue;
      const q1 = divMono(ts[i], m1).add(divMono(ts[j], m1)), q2 = divMono(ts[k], m2).add(divMono(ts[l], m2));
      const t1 = q1.sortedTerms(), t2 = q2.sortedTerms(); if (t1.length !== 2 || t2.length !== 2 || t1[0].k !== t2[0].k) continue;
      const lam = t2[0].c.div(t1[0].c);
      if (!q1.scale(lam).eq(q2)) continue;
      const outer = one(m1, Q.ONE).add(one(m2, lam));
      if (!outer.mul(q1).eq(R)) continue;
      const part = (m, q) => (Object.keys(m).length ? F.mono(m) : '') + F.poly(q, { paren: true });
      return { html: F.poly(outer, { paren: true }) + F.poly(q1, { paren: true }), mid: part(m1, q1) + (lam.sign() < 0 ? ' ' + M + ' ' : ' + ') + (lam.abs().isOne() ? '' : F.q(lam.abs())) + part(m2, q1) };
    }
    return null;
  }
  function monoSqrt(T) { // бірмүшенің квадрат түбірі
    const s = sqrtQ(T.c.abs()); if (!s) return null;
    const m = {}; for (const v in T.m) { if (T.m[v] % 2) return null; m[v] = T.m[v] / 2; }
    return new Poly([[AB.monoKey(m), s]]);
  }
  function monoCbrt(T) {
    const c = T.c.abs(); const a = Math.round(Math.cbrt(c.n)), b = Math.round(Math.cbrt(c.d));
    if (a * a * a !== c.n || b * b * b !== c.d) return null;
    const m = {}; for (const v in T.m) { if (T.m[v] % 3) return null; m[v] = T.m[v] / 3; }
    return new Poly([[AB.monoKey(m), new Q(a, b)]]);
  }
  function patterns(R) {
    const T = R.sortedTerms();
    if (T.length === 2) {
      const A = monoSqrt(T[0]), B = monoSqrt(T[1]);
      if (A && B && T[0].c.sign() !== T[1].c.sign()) {
        const pos = T[0].c.sign() > 0 ? A : B, neg = T[0].c.sign() > 0 ? B : A;
        return { rule: 'Квадраттар айырмасының формуласы: a² − b² = (a − b)(a + b)', html: '(' + F.poly(pos.sub(neg)) + ')(' + F.poly(pos.add(neg)) + ')' };
      }
      const Ac = monoCbrt(T[0]), Bc = monoCbrt(T[1]);
      if (Ac && Bc) {
        const a = T[0].c.sign() > 0 ? Ac : Ac.neg(), b = T[1].c.sign() > 0 ? Bc : Bc.neg();
        const s = a.add(b), q = a.mul(a).sub(a.mul(b)).add(b.mul(b));
        return { rule: 'Кубтар қосындысы/айырмасы формуласы: a³ ± b³ = (a ± b)(a² ∓ ab + b²)', html: '(' + F.poly(s) + ')(' + F.poly(q) + ')' };
      }
    }
    if (T.length === 3) {
      for (const [i, j, k] of [[0, 2, 1], [0, 1, 2], [1, 2, 0]]) {
        const A = monoSqrt(T[i]), B = monoSqrt(T[j]);
        if (A && B && T[i].c.sign() > 0 && T[j].c.sign() > 0) {
          const mid = new Poly([[T[k].k, T[k].c]]);
          if (A.mul(B).scale(2).eq(mid)) return { rule: 'Қосындының квадраты: a² + 2ab + b² = (a + b)²', html: '(' + F.poly(A.add(B)) + ')' + F.sup(2) };
          if (A.mul(B).scale(-2).eq(mid)) return { rule: 'Айырманың квадраты: a² − 2ab + b² = (a − b)²', html: '(' + F.poly(A.sub(B)) + ')' + F.sup(2) };
        }
      }
    }
    return null;
  }

  /* ===== Жалпы кіру нүктесі ===== */
  function splitSystem(text) {
    let parts = String(text).split(/;|\n|,\s+|\s+және\s+|\s+и\s+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    parts.forEach(p => {
      const eqCount = (p.match(/=/g) || []).length;
      if (eqCount > 1 && p.includes(',')) p.split(',').forEach(q => q.trim() && out.push(q.trim()));
      else out.push(p);
    });
    return out;
  }
  AB.splitSystem = splitSystem;

  AB.solve = function (text, opts = {}) {
    const parts = splitSystem(text).filter(p => /[=<>≤≥]/.test(p) || !opts.forceRel);
    const rels = parts.map(p => AB.parseRelation(p));
    if (rels.length > 1) {
      const eqRels = rels.filter(r => r.rel);
      if (eqRels.length < 2) throw new MathError('Жүйе үшін кемінде екі теңдеу керек.');
      return solveSystem(eqRels, opts);
    }
    const r = rels[0];
    if (!r) throw new MathError('Есепті таба алмадым.');
    if (r.rel === null) return opts.mode === 'factor' ? factor(r.left) : simplify(r.left);
    if (r.rel === 'double') return solveDouble(r);
    if (r.rel === '=') return solveEquation(r, opts);
    if (r.rel === '≠') throw new MathError('«≠» таңбалы есептерді шешпеймін. Теңдеу немесе теңсіздік жазыңыз.');
    return solveInequality(r);
  };
  AB.solveEquation = solveEquation; AB.solveSystem = solveSystem; AB.simplify = simplify; AB.factor = factor;
  AB.rootVal = val; AB.rootHTML = rootHTML; AB.approx = approx;
})(typeof window !== 'undefined' ? window : globalThis);
