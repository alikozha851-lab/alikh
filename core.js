/* MPA chat — математикалық ядро: рационал сандар, парсер, көпмүшелер, форматтау */
(function (G) {
  'use strict';
  const AB = (G.AB = G.AB || {});

  class MathError extends Error {
    constructor(msg) { super(msg); this.name = 'MathError'; }
  }
  AB.MathError = MathError;

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; }
  function lcm(a, b) { return a === 0 || b === 0 ? 0 : Math.abs(a / gcd(a, b) * b); }
  AB.gcd = gcd; AB.lcm = lcm;

  function safe(n) {
    if (!Number.isSafeInteger(n)) throw new MathError('Сандар тым үлкен болып кетті, есепті ықшамырақ жазып көріңіз.');
    return n;
  }

  /* ---------- Рационал сан ---------- */
  class Q {
    constructor(n, d = 1) {
      if (d === 0) throw new MathError('Нөлге бөлуге болмайды.');
      if (d < 0) { n = -n; d = -d; }
      const g = gcd(n, d) || 1;
      this.n = safe(n / g) || 0; this.d = safe(d / g);
    }
    static of(x) {
      if (x instanceof Q) return x;
      if (typeof x === 'number' && Number.isInteger(x)) return new Q(x, 1);
      return Q.parse(String(x));
    }
    static parse(s) {
      s = String(s).trim().replace(',', '.').replace('−', '-');
      let m = s.match(/^([+-]?)(\d+)\/(\d+)$/);
      if (m) return new Q((m[1] === '-' ? -1 : 1) * parseInt(m[2], 10), parseInt(m[3], 10));
      m = s.match(/^([+-]?)(\d*)\.?(\d*)$/);
      if (!m || (m[2] === '' && m[3] === '')) throw new MathError('Санды оқи алмадым: ' + s);
      const frac = m[3] || '';
      const num = parseInt((m[2] || '0') + frac, 10);
      return new Q((m[1] === '-' ? -1 : 1) * num, Math.pow(10, frac.length));
    }
    add(o) { o = Q.of(o); return new Q(safe(this.n * o.d + o.n * this.d), safe(this.d * o.d)); }
    sub(o) { o = Q.of(o); return this.add(o.neg()); }
    mul(o) { o = Q.of(o); return new Q(safe(this.n * o.n), safe(this.d * o.d)); }
    div(o) { o = Q.of(o); if (o.n === 0) throw new MathError('Нөлге бөлуге болмайды.'); return new Q(safe(this.n * o.d), safe(this.d * o.n)); }
    neg() { return new Q(-this.n, this.d); }
    abs() { return new Q(Math.abs(this.n), this.d); }
    inv() { return new Q(this.d, this.n); }
    pow(k) { let r = new Q(1); for (let i = 0; i < k; i++) r = r.mul(this); return r; }
    isZero() { return this.n === 0; }
    isOne() { return this.n === 1 && this.d === 1; }
    isInt() { return this.d === 1; }
    sign() { return Math.sign(this.n); }
    cmp(o) { o = Q.of(o); return Math.sign(this.n * o.d - o.n * this.d); }
    eq(o) { o = Q.of(o); return this.n === o.n && this.d === o.d; }
    val() { return this.n / this.d; }
    toString() { return this.d === 1 ? String(this.n) : this.n + '/' + this.d; }
  }
  Q.ZERO = new Q(0); Q.ONE = new Q(1);
  AB.Q = Q;

  /* ---------- Мәтінді қалыпқа келтіру ---------- */
  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
  function normalizeMath(s) {
    s = String(s);
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + m.split('').map(c => SUP[c]).join(''));
    s = s.replace(/[−–—]/g, '-').replace(/[×·∙✕]/g, '*').replace(/[÷:]/g, '/');
    s = s.replace(/≤|=<|⩽/g, '<=').replace(/≥|=>|⩾/g, '>=').replace(/≠|!=|<>/g, '≠');
    s = s.replace(/\*\*/g, '^');
    // кириллица әріптерін латынға (тек математикалық бөлікке қолданылады)
    const CYR = { 'х': 'x', 'Х': 'x', 'у': 'y', 'У': 'y', 'а': 'a', 'А': 'a', 'в': 'b', 'с': 'c', 'С': 'c', 'т': 't', 'р': 'p', 'к': 'k', 'м': 'm', 'п': 'n', 'з': 'z', 'е': 'e' };
    s = s.replace(/[хХуУаАвсСтркмпзе]/g, c => CYR[c]);
    s = s.replace(/(\d),(\d)/g, '$1.$2'); // 0,5 -> 0.5
    s = s.replace(/\s+/g, ' ').trim();
    return s;
  }
  AB.normalizeMath = normalizeMath;

  /* ---------- Токенизатор және парсер (рекурсивті түсу әдісі) ---------- */
  function tokenize(s) {
    const toks = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i++; continue; }
      if (/[0-9.]/.test(c)) {
        let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
        const txt = s.slice(i, j);
        if ((txt.match(/\./g) || []).length > 1 || txt === '.') throw new MathError('Санның жазылуы қате: ' + txt);
        toks.push({ t: 'num', v: Q.parse(txt) }); i = j; continue;
      }
      if (c === '√') throw new MathError(unsupported('иррационал (түбір таңбасы бар) өрнек'));
      if (c === '|') throw new MathError(unsupported('модуль таңбасы бар өрнек'));
      if (/[a-zA-Z]/.test(c)) {
        const fn = s.slice(i).toLowerCase().match(/^(sqrt|sin|cos|tan|ctg|cot|exp|abs|log|tg|ln|lg)\s*(?=\(|[a-z0-9])/);
        if (fn) throw new MathError(unsupported(FUNC_KIND[fn[1]]));
        toks.push({ t: 'var', v: c.toLowerCase() }); i++; continue;
      }
      if (c === '<' || c === '>') {
        if (s[i + 1] === '=') { toks.push({ t: 'rel', v: c + '=' }); i += 2; } else { toks.push({ t: 'rel', v: c }); i++; }
        continue;
      }
      if (c === '=' || c === '≠') { toks.push({ t: 'rel', v: c }); i++; continue; }
      if ('+-*/^()'.includes(c)) { toks.push({ t: c }); i++; continue; }
      if (c === '[' || c === '{') { toks.push({ t: '(' }); i++; continue; }
      if (c === ']' || c === '}') { toks.push({ t: ')' }); i++; continue; }
      throw new MathError('Таныс емес таңба: «' + c + '»');
    }
    return toks;
  }

  // Қамтылмаған есеп түрлеріне бірыңғай, анық жауап
  function unsupported(kind) { return 'Бұл есеп түрін әзірге шеше алмаймын: ' + kind + '. Мен көпмүшелік және бөлшек-рационал теңдеулерді, теңсіздіктерді және теңдеулер жүйесін шешемін.'; }
  const FUNC_KIND = { sqrt: 'иррационал (түбір таңбасы бар) өрнек', abs: 'модуль таңбасы бар өрнек', exp: 'көрсеткіштік өрнек',
    sin: 'тригонометриялық өрнек', cos: 'тригонометриялық өрнек', tan: 'тригонометриялық өрнек', tg: 'тригонометриялық өрнек', ctg: 'тригонометриялық өрнек', cot: 'тригонометриялық өрнек',
    log: 'логарифмдік өрнек', ln: 'логарифмдік өрнек', lg: 'логарифмдік өрнек' };
  AB.unsupported = unsupported;
  // AST түйіндері: num, var, add, sub, mul, div, neg, pow, par (жақша), poly (орнына қойылған көпмүше)
  function parseExpr(str) {
    const toks = tokenize(str); let p = 0;
    const peek = () => toks[p]; const next = () => toks[p++];
    function expect(t) { const k = next(); if (!k || k.t !== t) throw new MathError(t === ')' ? 'Жақша жабылмаған.' : 'Өрнекте қате бар.'); return k; }
    function expr() {
      let n = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t; const r = term();
        n = { t: op === '+' ? 'add' : 'sub', l: n, r };
      }
      return n;
    }
    function startsAtom(k) { return k && (k.t === 'num' || k.t === 'var' || k.t === '('); }
    function term() {
      let n = unary();
      for (;;) {
        const k = peek();
        if (k && (k.t === '*' || k.t === '/')) { next(); const r = unary(); n = { t: k.t === '*' ? 'mul' : 'div', l: n, r }; }
        else if (startsAtom(k)) {
          if (k.t === 'num' && (n.t === 'num' || n.t === 'pow' || n.t === 'var')) throw new MathError('Сан мен айнымалының ретін тексеріңіз (мысалы, 2x деп жазыңыз).');
          const r = power(); n = { t: 'mul', l: n, r, imp: true };
        } else break;
      }
      return n;
    }
    function unary() {
      const k = peek();
      if (k && k.t === '-') { next(); return { t: 'neg', e: unary() }; }
      if (k && k.t === '+') { next(); return unary(); }
      return power();
    }
    function power() {
      const b = atom();
      if (peek() && peek().t === '^') {
        next();
        if (peek() && peek().t === '-') throw new MathError(unsupported('теріс дәреже көрсеткіші (оны бөлшек түрінде жазыңыз, мысалы 1/x)'));
        const e = atom();
        if (astVars(e).size) throw new MathError(unsupported('көрсеткіштік теңдеу (айнымалы дәреже көрсеткішінде тұр)'));
        if (e.t !== 'num' || !e.v.isInt()) throw new MathError(unsupported('бөлшек дәреже көрсеткіші (иррационал өрнек)'));
        if (e.v.n > 12) throw new MathError('Дәреже тым үлкен (12-ден аспасын).');
        return { t: 'pow', b, n: e.v.n };
      }
      return b;
    }
    function atom() {
      const k = next();
      if (!k) throw new MathError('Өрнек толық емес.');
      if (k.t === 'num') return { t: 'num', v: k.v };
      if (k.t === 'var') return { t: 'var', v: k.v };
      if (k.t === '(') { const e = expr(); expect(')'); return { t: 'par', e }; }
      if (k.t === ')') throw new MathError('Артық жабылатын жақша бар.');
      throw new MathError('Өрнекте қате бар: «' + (k.v || k.t) + '» күтілмеген жерде тұр.');
    }
    if (toks.length === 0) throw new MathError('Өрнек бос.');
    const tree = expr();
    if (p < toks.length) {
      const k = toks[p];
      if (k.t === ')') throw new MathError('Артық жабылатын жақша бар.');
      throw new MathError('Өрнекті соңына дейін оқи алмадым.');
    }
    return tree;
  }

  // Теңдеу/теңсіздікті бөлу: «сол жақ  REL  оң жақ»
  function parseRelation(str) {
    const s = normalizeMath(str);
    const toks = tokenize(s);
    const rels = toks.filter(t => t.t === 'rel');
    if (rels.length === 0) return { rel: null, left: parseExpr(s), right: null, text: s };
    if (rels.length > 1) {
      const m = s.match(/^(.*?)(<=|>=|<|>)(.*?)(<=|>=|<|>)(.*)$/);
      if (m && m[2][0] === m[4][0]) {
        return { rel: 'double', parts: [parseExpr(m[1]), parseExpr(m[3]), parseExpr(m[5])], ops: [m[2], m[4]], text: s };
      }
      throw new MathError('Бір жолда бір ғана «=» немесе теңсіздік таңбасы болсын. Жүйе болса, теңдеулерді үтір не «;» арқылы бөліңіз.');
    }
    const re = /(<=|>=|≠|<|>|=)/;
    const idx = s.search(re); const op = s.match(re)[1];
    const L = s.slice(0, idx), R = s.slice(idx + op.length);
    if (!L.trim() || !R.trim()) throw new MathError('Теңдеудің бір жағы бос тұр.');
    return { rel: op, left: parseExpr(L), right: parseExpr(R), text: s };
  }
  AB.parseExpr = (s) => parseExpr(normalizeMath(s));
  AB.parseRelation = parseRelation;

  /* ---------- Көп айнымалылы көпмүше (рационал коэффициенттер) ---------- */
  function monoKey(m) { return Object.keys(m).filter(v => m[v] > 0).sort().map(v => v + (m[v] > 1 ? '^' + m[v] : '')).join('*'); }
  function parseKey(k) { const m = {}; if (!k) return m; k.split('*').forEach(p => { const [v, e] = p.split('^'); m[v] = e ? parseInt(e, 10) : 1; }); return m; }

  class Poly {
    constructor(terms) { this.t = new Map(); if (terms) for (const [k, c] of terms) if (!c.isZero()) this.t.set(k, c); }
    static c(q) { return new Poly([['', Q.of(q)]]); }
    static v(name, k = 1) { const m = {}; m[name] = k; return new Poly([[monoKey(m), Q.ONE]]); }
    static uni(arr, v) { const p = new Poly(); arr.forEach((c, k) => { c = Q.of(c); if (!c.isZero()) p.t.set(k === 0 ? '' : monoKey({ [v]: k }), c); }); return p; }
    clone() { return new Poly(this.t); }
    add(o) { const r = this.clone(); for (const [k, c] of o.t) { const s = (r.t.get(k) || Q.ZERO).add(c); if (s.isZero()) r.t.delete(k); else r.t.set(k, s); } return r; }
    neg() { const r = new Poly(); for (const [k, c] of this.t) r.t.set(k, c.neg()); return r; }
    sub(o) { return this.add(o.neg()); }
    scale(q) { q = Q.of(q); if (q.isZero()) return new Poly(); const r = new Poly(); for (const [k, c] of this.t) r.t.set(k, c.mul(q)); return r; }
    mul(o) {
      let r = new Poly();
      for (const [k1, c1] of this.t) for (const [k2, c2] of o.t) {
        const m = parseKey(k1), m2 = parseKey(k2);
        for (const v in m2) m[v] = (m[v] || 0) + m2[v];
        r = r.add(new Poly([[monoKey(m), c1.mul(c2)]]));
      }
      return r;
    }
    pow(n) { let r = Poly.c(1); for (let i = 0; i < n; i++) r = r.mul(this); return r; }
    isZero() { return this.t.size === 0; }
    isConst() { return this.t.size === 0 || (this.t.size === 1 && this.t.has('')); }
    constVal() { return this.t.get('') || Q.ZERO; }
    size() { return this.t.size; }
    vars() { const s = new Set(); for (const k of this.t.keys()) Object.keys(parseKey(k)).forEach(v => s.add(v)); return [...s].sort(); }
    deg(v) { if (this.isZero()) return -1; let d = 0; for (const k of this.t.keys()) { const m = parseKey(k); const e = v ? (m[v] || 0) : Object.values(m).reduce((a, b) => a + b, 0); if (e > d) d = e; } return d; }
    coeffs(v) { const d = Math.max(this.deg(v), 0); const a = []; for (let i = 0; i <= d; i++) a.push(Q.ZERO); for (const [k, c] of this.t) { const m = parseKey(k); a[m[v] || 0] = a[m[v] || 0].add(c); } return a; }
    coeffPoly(v, k) { const r = new Poly(); for (const [key, c] of this.t) { const m = parseKey(key); if ((m[v] || 0) === k) { delete m[v]; r.t.set(monoKey(m), c); } } return r; }
    subst(v, p) { let r = new Poly(); for (const [k, c] of this.t) { const m = parseKey(k); const e = m[v] || 0; delete m[v]; r = r.add(new Poly([[monoKey(m), c]]).mul(p.pow(e))); } return r; }
    evalAt(env) { let s = Q.ZERO; for (const [k, c] of this.t) { const m = parseKey(k); let t = c; for (const v in m) t = t.mul(Q.of(env[v]).pow(m[v])); s = s.add(t); } return s; }
    evalNum(env) { let s = 0; for (const [k, c] of this.t) { const m = parseKey(k); let t = c.val(); for (const v in m) t *= Math.pow(env[v], m[v]); s += t; } return s; }
    eq(o) { return this.sub(o).isZero(); }
    denLcm() { let l = 1; for (const c of this.t.values()) l = lcm(l, c.d); return l; }
    numGcd() { let g = 0; for (const c of this.t.values()) g = gcd(g, c.n); return g || 1; }
    sortedTerms() {
      const arr = [...this.t.entries()].map(([k, c]) => ({ k, c, m: parseKey(k) }));
      const tot = m => Object.values(m).reduce((a, b) => a + b, 0);
      const order = ['x', 'y', 'z', 'a', 'b', 'c'];
      const rank = v => { const i = order.indexOf(v); return i < 0 ? 10 + v.charCodeAt(0) : i; };
      arr.sort((A, B) => {
        const d = tot(B.m) - tot(A.m); if (d) return d;
        const vs = [...new Set([...Object.keys(A.m), ...Object.keys(B.m)])].sort((p, q) => rank(p) - rank(q));
        for (const v of vs) { const e = (B.m[v] || 0) - (A.m[v] || 0); if (e) return e; }
        return 0;
      });
      return arr;
    }
  }
  AB.Poly = Poly;
  AB.monoKey = monoKey; AB.parseKey = parseKey;

  /* ---------- Бөлшек-рационал өрнек: n/d ---------- */
  function frac(n, d) { if (d.isConst()) return { n: n.scale(Q.ONE.div(d.constVal())), d: Poly.c(1) }; return { n, d }; }
  function core(n) { while (n.t === 'par') n = n.e; return n; }
  function isParen(n) { return n.t === 'par' || (n.t === 'poly' && n.p.size() > 1); }
  const MINUS_RULE = 'Жақша алдында «−» таңбасы тұрса, жақшаны ашқанда ішіндегі барлық мүшенің таңбасы қарама-қарсыға өзгереді.';

  // AST -> бөлшек (жақшаларды ашу түсініктемелерімен)
  function toFrac(node, notes) {
    switch (node.t) {
      case 'num': return frac(Poly.c(node.v), Poly.c(1));
      case 'var': return frac(Poly.v(node.v), Poly.c(1));
      case 'poly': return frac(node.p, Poly.c(1));
      case 'par': return toFrac(node.e, notes);
      case 'neg': {
        const a = toFrac(node.e, notes);
        if (notes && a.d.isConst() && a.n.size() > 1 && isParen(node.e)) notes.push({ from: fmt(node), to: fmtPoly(a.n.neg()), rule: MINUS_RULE });
        return frac(a.n.neg(), a.d);
      }
      case 'add': case 'sub': {
        const a = toFrac(node.l, notes), b = toFrac(node.r, notes);
        if (node.t === 'sub' && notes && b.d.isConst() && b.n.size() > 1 && isParen(node.r)) notes.push({ from: '−' + fmt(node.r, 2), to: fmtPoly(b.n.neg()), rule: MINUS_RULE });
        const bn = node.t === 'add' ? b.n : b.n.neg();
        if (a.d.eq(b.d)) return frac(a.n.add(bn), a.d);
        if (a.d.isConst()) return frac(a.n.mul(b.d).add(bn), b.d);
        if (b.d.isConst()) return frac(a.n.add(bn.mul(a.d)), a.d);
        return frac(a.n.mul(b.d).add(bn.mul(a.d)), a.d.mul(b.d));
      }
      case 'mul': {
        const a = toFrac(node.l, notes), b = toFrac(node.r, notes);
        const res = frac(a.n.mul(b.n), a.d.mul(b.d));
        if (notes && a.d.isConst() && b.d.isConst() && (a.n.size() > 1 || b.n.size() > 1) && !(a.n.isConst() && b.n.isConst())) {
          notes.push({ from: fmt(node), to: fmtPoly(res.n), rule: mulRule(a.n, b.n) });
        }
        return res;
      }
      case 'div': {
        const a = toFrac(node.l, notes), b = toFrac(node.r, notes);
        if (b.n.isZero()) throw new MathError('Нөлге бөлуге болмайды.');
        return frac(a.n.mul(b.d), a.d.mul(b.n));
      }
      case 'pow': {
        const a = toFrac(node.b, notes);
        const res = frac(a.n.pow(node.n), a.d.pow(node.n));
        if (notes && a.d.isConst() && a.n.size() > 1 && node.n > 1) notes.push({ from: fmt(node), to: fmtPoly(res.n), rule: powRule(a.n, node.n) });
        return res;
      }
    }
    throw new MathError('Өрнекті түсінбедім.');
  }
  function twoSigns(A) { const s = A.sortedTerms().map(t => t.c.sign()); return s[0] !== s[1]; }
  function mulRule(A, B) {
    if (A.size() === 2 && B.size() === 2 && A.add(B).size() === 1 && A.sub(B).size() === 1) return 'Квадраттар айырмасының формуласы: (a − b)(a + b) = a² − b².';
    if (A.isConst() || B.isConst()) return 'Санды жақшадағы әр мүшеге көбейтеміз (көбейтудің үлестірімділік заңы).';
    if (A.size() === 1 || B.size() === 1) return 'Бірмүшені көпмүшенің әр мүшесіне көбейтеміз.';
    return 'Көпмүшені көпмүшеге көбейтеміз: бірінші жақшаның әр мүшесін екінші жақшаның әр мүшесіне көбейтеміз.';
  }
  function powRule(A, n) {
    if (A.size() === 2 && n === 2) return twoSigns(A) ? 'Айырманың квадраты: (a − b)² = a² − 2ab + b².' : 'Қосындының квадраты: (a + b)² = a² + 2ab + b².';
    if (A.size() === 2 && n === 3) return twoSigns(A) ? 'Айырманың кубы: (a − b)³ = a³ − 3a²b + 3ab² − b³.' : 'Қосындының кубы: (a + b)³ = a³ + 3a²b + 3ab² + b³.';
    return 'Дәрежені көбейтінді ретінде жазып, жақшаларды ретімен ашамыз.';
  }
  AB.toFrac = toFrac;
  AB.toPoly = function (node, notes) {
    const f = toFrac(node, notes);
    if (!f.d.isConst()) throw new MathError('Бөлімінде айнымалы бар өрнек.');
    return f.n;
  };
  function astVars(node, s = new Set()) {
    if (!node) return s;
    if (node.t === 'var') s.add(node.v);
    if (node.t === 'poly') node.p.vars().forEach(v => s.add(v));
    ['l', 'r', 'e', 'b'].forEach(k => node[k] && astVars(node[k], s));
    return s;
  }
  AB.astVars = astVars;
  AB.substAst = function substAst(node, v, p) {
    if (node.t === 'var' && node.v === v) return { t: 'poly', p };
    const r = Object.assign({}, node);
    ['l', 'r', 'e', 'b'].forEach(k => { if (node[k]) r[k] = substAst(node[k], v, p); });
    return r;
  };
  AB.hasVarDen = function hasVarDen(node) {
    if (!node) return false;
    if (node.t === 'div' && astVars(node.r).size > 0) return true;
    return ['l', 'r', 'e', 'b'].some(k => node[k] && hasVarDen(node[k]));
  };
  // Өрнекте жақша/көбейту/дәреже бар ма (яғни «жақшаны ашу» қадамы керек пе)
  AB.needsExpand = function needsExpand(node) {
    if (!node) return false;
    if (node.t === 'par' || (node.t === 'poly' && node.p.size() > 1)) return true;
    if (node.t === 'pow' && core(node.b).t !== 'var' && core(node.b).t !== 'num') return true;
    return ['l', 'r', 'e', 'b'].some(k => node[k] && needsExpand(node[k]));
  };
  AB.countTerms = function countTerms(node) {
    if (node.t === 'add' || node.t === 'sub') return countTerms(node.l) + countTerms(node.r);
    return 1;
  };

  /* ---------- HTML форматтау ---------- */
  const MINUS = '−';
  function fr(a, b) { return '<span class="fr"><span class="nu">' + a + '</span><span class="de">' + b + '</span></span>'; }
  function v(name) { return '<i>' + name + '</i>'; }
  function sup(k) { return '<sup>' + k + '</sup>'; }
  function fmtQ(q, opt = {}) {
    q = Q.of(q);
    const body = q.d === 1 ? String(Math.abs(q.n)) : fr(Math.abs(q.n), q.d);
    if (q.n < 0) return opt.paren ? '(' + MINUS + body + ')' : MINUS + body;
    return body;
  }
  function fmtMono(m) { return Object.keys(m).sort().map(k => v(k) + (m[k] > 1 ? sup(m[k]) : '')).join(''); }
  function fmtPoly(p, opt = {}) {
    if (p.isZero()) return '0';
    const terms = p.sortedTerms(); let s = '';
    terms.forEach((T, i) => {
      const neg = T.c.sign() < 0; const a = T.c.abs(); const mono = fmtMono(T.m);
      let body;
      if (!mono) body = fmtQ(a);
      else if (a.isOne()) body = mono;
      else body = fmtQ(a) + mono;
      if (i === 0) s += (neg ? MINUS : '') + body;
      else s += (neg ? ' ' + MINUS + ' ' : ' + ') + body;
    });
    if (opt.paren && (p.size() > 1 || terms[0].c.sign() < 0)) return '(' + s + ')';
    return s;
  }
  function prec(n) {
    switch (n.t) {
      case 'add': case 'sub': case 'neg': return 1;
      case 'mul': return 2;
      case 'pow': return 4;
      case 'poly': return n.p.size() > 1 ? 1 : (n.p.isZero() ? 5 : (n.p.sortedTerms()[0].c.sign() < 0 ? 1 : (n.p.isConst() ? 5 : 2)));   // нөлдік көпмүше — жай сан
      case 'num': return n.v.sign() < 0 ? 1 : 5;
      default: return 5;
    }
  }
  function fmt(n, need = 0) {
    let s;
    switch (n.t) {
      case 'num': s = fmtQ(n.v); break;
      case 'var': s = v(n.v); break;
      case 'poly': s = fmtPoly(n.p); break;
      case 'par': return '(' + fmt(n.e, 0) + ')';
      case 'add': s = fmt(n.l, 1) + ' + ' + fmt(n.r, 2); break;
      case 'sub': s = fmt(n.l, 1) + ' ' + MINUS + ' ' + fmt(n.r, 2); break;
      case 'neg': s = MINUS + fmt(n.e, 2); break;
      case 'mul': {
        const L = fmt(n.l, 2), R = fmt(n.r, 3);
        const rFirstNum = /^[0-9(−]/.test(R.replace(/<[^>]+>/g, '')) && !R.startsWith('(');
        s = rFirstNum ? L + '·' + R : L + R; break;
      }
      case 'div': s = fr(fmt(n.l, 0), fmt(n.r, 0)); break;
      case 'pow': s = fmt(n.b, 5) + sup(n.n); break;
      default: s = '?';
    }
    return prec(n) < need ? '(' + s + ')' : s;
  }
  const RELS = { '=': '=', '<': '&lt;', '>': '&gt;', '<=': '≤', '>=': '≥', '≠': '≠' };
  function fmtFrac(f) { return f.d.isConst() ? fmtPoly(f.n) : fr(fmtPoly(f.n), fmtPoly(f.d)); }
  AB.F = { q: fmtQ, poly: fmtPoly, ast: fmt, fr, v, sup, frac: fmtFrac, mono: fmtMono, rel: r => RELS[r] || r, MINUS };

  // HTML -> жай мәтін (тесттер мен тіл моделі үшін)
  AB.htmlToText = function (h) {
    let s = String(h);
    for (let i = 0; i < 4; i++) s = s.replace(/<span class="fr"><span class="nu">((?:(?!<span class="fr">).)*?)<\/span><span class="de">((?:(?!<span class="fr">).)*?)<\/span><\/span>/g, '($1)/($2)');
    return s.replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').trim();
  };
})(typeof window !== 'undefined' ? window : globalThis);
