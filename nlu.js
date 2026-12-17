/* MPA chat — табиғи тілді түсіну (NLU): токенизация, қазақ стеммері, математиканы бөліп алу,
   көпмүшелік (multinomial) Naive Bayes интент-классификаторы */
(function (G) {
  'use strict';
  const AB = G.AB;

  /* ===== 1. Оқыту корпусы (интент → фразалар). {eq} {ineq} {sys} {expr} — математикалық бөліктің орны ===== */
  const CORPUS = {
    solve: [
      '{eq} теңдеуін шеш', '{eq} шешіңізші', 'мына теңдеуді шешіп берші {eq}', '{eq} теңдеуінің түбірлерін тап', 'x-ті табыңыз {eq}',
      '{eq} қалай шығарамын', 'көмектесші {eq} шыға алмай отырмын', '{eq} шешу жолын көрсет', '{eq} кезең-кезеңімен түсіндір', 'түбірін табу керек {eq}',
      '{ineq} теңсіздігін шеш', '{ineq} шешімдер жиынын тап', '{ineq} теңсіздікті шешіңіз', 'мына теңсіздікті шығарып бер {ineq}',
      '{sys} жүйесін шеш', '{sys} теңдеулер жүйесін шешіңіз', '{sys} жүйені ауыстыру тәсілімен шеш', '{sys} қосу тәсілімен шығар', '{sys} крамер әдісімен шеш',
      'реши уравнение {eq}', 'решите {eq}', 'найди корни {eq}', 'реши неравенство {ineq}', 'реши систему {sys}', '{eq}', '{ineq}', '{sys}',
      '{eq} осы есепті түсінбей тұрмын', 'үй тапсырмасы {eq} шығарып берші', '{eq} жауабы қандай', 'шығаршы {eq}', '{eq} = ? шеш',
      '{eq} графигін сал', '{eq} графикпен көрсет', 'график салып бер {eq}'
    ],
    simplify: [
      '{expr} өрнегін ықшамда', '{expr} ықшамдаңыз', 'жақшаларды аш {expr}', '{expr} жақшаны ашып ықшамда', '{expr} көпмүше түріне келтір',
      'мына өрнекті ықшамдап берші {expr}', '{expr} ұқсас мүшелерді біріктір', '{expr} есепте', '{expr} мәнін тап', 'упрости {expr}', 'раскрой скобки {expr}', 'упростите выражение {expr}',
      '{expr} қысқаша көбейту формуласымен аш', '{expr} стандарт түрге келтір'
    ],
    factor: [
      '{expr} көбейткіштерге жікте', '{expr} көбейткішке жіктеңіз', 'мына көпмүшені көбейткіштерге жікте {expr}', '{expr} жіктеп бер', '{expr} ортақ көбейткішті жақша сыртына шығар',
      'разложи на множители {expr}', 'разложите {expr}', '{expr} квадрат үшмүшені жікте', '{expr} топтау арқылы жікте', 'жікте {expr}', '{expr} көбейтінді түрінде жаз'
    ],
    theory: [
      'дискриминант деген не', 'виет теоремасы қандай', 'квадрат теңдеу дегеніміз не', 'сызықтық теңдеу деген не', 'интервалдар әдісін түсіндірші',
      'теңсіздік таңбасы қашан өзгереді', 'қысқаша көбейту формулалары', 'квадраттар айырмасы формуласы', 'горнер схемасы деген не', 'бөгде түбір деген не',
      'мүмкін мәндер жиыны қалай табылады', 'теңдеулер жүйесін шешудің қандай тәсілдері бар', 'крамер әдісі туралы айтшы', 'парабола тармақтары қайда бағытталады',
      'биквадрат теңдеу қалай шешіледі', 'толымсыз квадрат теңдеу деген не', 'түбірлер формуласын айтшы', 'что такое дискриминант', 'теорема виета', 'объясни метод интервалов',
      'ережесін түсіндір', 'анықтамасын айт', 'формуласы қандай', 'қалай есептеледі', 'неге дискриминант теріс болса түбір жоқ', 'ұқсас мүшелер деген не', 'көпмүше дегеніміз не',
      'сен қалай жұмыс істейсің', 'жасанды интеллект қалай жұмыс істейді', 'naive bayes деген не'
    ],
    practice: [
      'маған есеп бер', 'жаттығу берші', 'тапсырма бер', 'тест бер', 'өзімді тексергім келеді', 'квадрат теңдеуге есеп бер', 'жеңіл есеп бер', 'қиын есеп берші',
      'орташа деңгейдегі тапсырма', 'жаттығайық', 'тағы бір есеп', 'келесі есеп', 'ұқсас есеп бер', 'дай задачу', 'дай задание', 'хочу потренироваться', 'сызықтық теңдеуге тапсырма бер', 'жүйеге есеп бер', 'теңсіздікке есеп бер', 'практика'
    ],
    check: [
      'менің жауабым {ans}', 'жауабым {ans} дұрыс па', '{eq} жауабы {ans} ме', '{eq} мен {ans} деп шығардым', 'тексерші {eq} {ans}', '{ans} дұрыс па', 'менің шешімім дұрыс па {ans}',
      'проверь ответ {ans}', 'ответ {ans} правильно', '{ans} деп ойлаймын', 'жауап {ans}', '{ans} шықты'
    ],
    greet: ['доброе утро', 'добрый вечер', 'привет бот', 'сәлем достым', 'амансың ба',  'сәлем', 'сәлеметсіз бе', 'сәлем бот', 'қайырлы күн', 'қайырлы таң', 'привет', 'здравствуйте', 'салам', 'армысың', 'ассалаумағалейкум', 'хай', 'кеш жарық'],
    thanks: ['рахмет', 'көп рахмет', 'рақмет саған', 'спасибо', 'керемет түсіндім', 'түсінікті болды рахмет', 'жарайсың', 'супер', 'тамаша', 'ок түсіндім'],
    help: ['қолдану жолы қандай', 'бұл бот не үшін керек', 'что ты можешь', 'как пользоваться', 'қалай пайдалану керек', 'сен не істей аласың', 'не істей аласың', 'сен кімсің', 'өзің туралы айтшы', 'қандай мүмкіндіктер бар', 'не білесің', 'қалай жұмыс істеймін саған', 'нені шеше аласың', 'көмек', 'қалай қолданамын', 'не сұрауға болады', 'мүмкіндіктерің қандай', 'что ты умеешь', 'помощь', 'нұсқаулық', 'мысал көрсет', 'қандай есептер шығарасың', 'бастау'],
    stats: ['шешкен есептерімнің саны', 'нәтижелерімді айтшы', 'менің ұпайым', 'неше есеп шығардым', 'менің нәтижем', 'менің нәтижем қандай', 'нәтижем', 'қанша ұпай жинадым', 'жетістіктерім', 'прогресс', 'мой результат', 'статистикамды көрсет', 'статистика', 'қанша есеп шығардым', 'прогресім қандай', 'менің үлгерімім', 'нәтижелерімді көрсет', 'қанша дұрыс жауап бердім'],
    clarify: ['басқа жолмен айтшы', 'тағы бір рет түсіндірші', 'жеңілірек түсіндір', 'түсінбедім', 'түсінбей қалдым', 'түк түсінбедім', 'тағы түсіндір', 'қарапайым тілмен айт', 'анығырақ', 'бұл жерін түсінбедім', 'жартылай түсіндім', 'непонятно', 'не түсінікті', 'шатастым', 'толығырақ түсіндірші', 'қайтадан түсіндір', 'неге олай', 'бұл қадам неге', 'қарапайымырақ айтшы', 'не понял', 'объясни подробнее', 'неге таңба өзгерді', 'мұны қайдан алдық']
  };

  /* ===== 2. Мәтінді алдын ала өңдеу ===== */
  const SYN = {
    'реши': 'шеш', 'решить': 'шеш', 'решите': 'шеш', 'решения': 'шеш', 'решение': 'шеш', 'уравнение': 'теңдеу', 'уравнения': 'теңдеу', 'неравенство': 'теңсіздік', 'неравенства': 'теңсіздік',
    'систему': 'жүйе', 'система': 'жүйе', 'упрости': 'ықшамда', 'упростите': 'ықшамда', 'разложи': 'жікте', 'разложите': 'жікте', 'множители': 'көбейткіш', 'корни': 'түбір', 'корень': 'түбір', 'найди': 'тап',
    'привет': 'сәлем', 'здравствуйте': 'сәлем', 'спасибо': 'рахмет', 'рақмет': 'рахмет', 'задачу': 'есеп', 'задание': 'тапсырма', 'дай': 'бер', 'ответ': 'жауап', 'проверь': 'тексер', 'правильно': 'дұрыс',
    'что': 'не', 'такое': 'деген', 'объясни': 'түсіндір', 'помощь': 'көмек', 'умеешь': 'істей', 'график': 'график', 'теорема': 'теорема', 'виета': 'виет',
    // қазақ әріптерінсіз немесе латынша жазылған сөздер
    'тендеу': 'теңдеу', 'тендеуди': 'теңдеу', 'тенсиздик': 'теңсіздік', 'tendeu': 'теңдеу', 'tensizdik': 'теңсіздік', 'shesh': 'шеш', 'zhuie': 'жүйе'
  };
  // Қазақ тілінің жиі кездесетін жұрнақ-жалғаулары (ұзыннан қысқаға қарай)
  const SUFFIXES = ['ларымыздың', 'леріміздің', 'ларыңыз', 'леріңіз', 'дарыңыз', 'деріңіз', 'ымыздың', 'іміздің', 'сеңізші', 'саңызшы', 'ыңызшы', 'іңізші',
    'ларды', 'лерді', 'дарды', 'дерді', 'тарды', 'терді', 'ларға', 'лерге', 'дарға', 'дерге', 'тарға', 'терге', 'лардың', 'лердің', 'ларда', 'лерде', 'лардан', 'лерден',
    'ыңыз', 'іңіз', 'ыңдар', 'іңдер', 'ымыз', 'іміз', 'сыңдар', 'сіңдер', 'ндағы', 'ндегі', 'дағы', 'дегі', 'тағы', 'тегі',
    'ның', 'нің', 'дың', 'дің', 'тың', 'тің', 'нан', 'нен', 'дан', 'ден', 'тан', 'тен', 'мен', 'бен', 'пен', 'нда', 'нде',
    'лар', 'лер', 'дар', 'дер', 'тар', 'тер', 'шы', 'ші', 'сы', 'сі', 'ға', 'ге', 'қа', 'ке', 'на', 'не', 'ны', 'ні', 'ды', 'ді', 'ты', 'ті', 'да', 'де', 'та', 'те',
    'сын', 'сін', 'ың', 'ің', 'ын', 'ін', 'ым', 'ім', 'ы', 'і'];
  function stem(w) {
    if (/[a-z0-9<]/.test(w)) return w;
    for (let k = 0; k < 3; k++) {
      let changed = false;
      for (const s of SUFFIXES) {
        if (w.length - s.length >= 3 && w.endsWith(s)) { w = w.slice(0, -s.length); changed = true; break; }
      }
      if (!changed) break;
    }
    // дауыссыздардың алмасуы: теңсіздіг → теңсіздік, тұрағ → тұрақ
    return w.replace(/г$/, 'к').replace(/ғ$/, 'қ').replace(/б$/, 'п');
  }
  AB.stem = stem;

  /* ===== 3. Хабарламадан математикалық бөлікті бөліп алу ===== */
  const MATH_CH = /^[0-9a-zA-Zхуа-яА-Я()+\-*/^=<>≤≥≠.,;²³⁴√·:−–\[\]{}|]+$/;
  const FUNC_WORD = /^-?\d*(sqrt|sin|cos|tan|ctg|cot|tg|log|ln|lg|abs|exp)\(/i;   // «sqrt(x)=3», «sin(x)=1»: шешуші «қамтылмаған түр» деп жауап беруі үшін өрнек ретінде танылады
  function isMathWord(w) {
    if (!w) return false;
    if (!MATH_CH.test(w)) return false;
    if (/[а-яәіңғүұқөһё]{2,}/i.test(w)) return false; // қатар тұрған кириллица әріптері — бұл сөз
    if (FUNC_WORD.test(w)) return true;
    if (/[a-z]{4,}/i.test(w)) return false; // ағылшын сөзі
    if (/[0-9+\-*/^=<>≤≥≠()²³⁴−–|√]/.test(w)) return true;
    return /^[a-zA-Zху]{1,3}$/.test(w);   // x, y, сондай-ақ xy, ab сияқты әріптік көбейтінділер
  }
  function extractMath(text) {
    const words = String(text).replace(/[?!«»"“”]/g, ' ').split(/\s+/);
    const runs = []; let cur = [];
    const push = (arr) => { let s = arr.join(' ').replace(/^[.,:;]+|[.,:;]+$/g, ''); if (s && (/[0-9=<>≤≥]/.test(s) || /[+\-*^/]/.test(s))) runs.push(s); };
    const REL = /[=<>≤≥]/, OPSTART = /^[=<>≤≥+\-*/^−·)]/, OPEND = /[=<>≤≥+\-*/^−·(]$/;
    const flush = () => {
      // «3x=12 x=4» — толық қатынастан кейін жаңа қатынас басталса, екі бөлек өрнек
      let grp = [];
      cur.forEach((w, i) => {
        const hasRel = grp.some(g => REL.test(g)) && !OPEND.test(grp[grp.length - 1] || '');
        const prev = grp[grp.length - 1] || '', nxt = cur[i + 1] || '';
        // «3x=12 x=4» немесе бос орынмен «3x = 12 x = 4»: толық қатынастан кейін жаңа қатынас басталса, екі бөлек өрнек
        const newRel = (REL.test(w) && !REL.test(w[w.length - 1])) || /^[=<>≤≥]/.test(nxt);
        if (grp.length && hasRel && newRel && !OPSTART.test(w) && !OPEND.test(prev)) { push(grp); grp = []; }
        grp.push(w);
      });
      if (grp.length) push(grp); cur = [];
    };
    for (let w of words) {
      const sepEnd = /;$/.test(w);
      const wc = w.replace(/^[:;]+/, '').replace(/[.;:]+$/, '');
      const trailingComma = (/,$/.test(wc) && !/\d,\d/.test(wc)) || sepEnd;
      const core = wc.replace(/,$/, '');
      if (isMathWord(core)) { cur.push(core); if (trailingComma) flush(); }
      else flush();
    }
    flush();
    return runs;
  }
  AB.extractMath = extractMath;
  function classifyMath(runs) {
    const t = runs.join(' ; ');
    const rels = runs.filter(r => /[=<>≤≥]/.test(r));
    const eqs = runs.filter(r => /=/.test(r) && !/[<>≤≥]/.test(r));
    if (eqs.length >= 2 || (runs.length === 1 && AB.splitSystem(runs[0]).filter(p => /=/.test(p)).length >= 2)) return 'sys';
    if (rels.some(r => /[<>≤≥]/.test(r))) return 'ineq';
    if (eqs.length) return 'eq';
    return runs.length ? 'expr' : null;
  }

  const OPT = { stem: true };   // абляциялық тәжірибе үшін: стеммерді өшіріп, модельді қайта оқытуға болады (tests/eval.js)
  AB.nluOptions = OPT;
  function tokenize(text) {
    const runs = extractMath(text);
    let t = String(text).toLowerCase();
    runs.forEach(r => { t = t.split(r.toLowerCase()).join(' '); });
    const toks = t.replace(/[^a-zа-яәіңғүұқөһё0-9\s]/gi, ' ').split(/\s+/).filter(w => w && w.length > 1 && !/^\d+$/.test(w)).map(w => SYN[w] || w).map(w => (OPT.stem ? stem(w) : w));
    const mk = classifyMath(runs);
    if (mk) toks.push('<' + mk + '>');
    if (runs.length > 1) toks.push('<multi>');
    if (!runs.length) toks.push('<nomath>');
    return { toks, runs, mathKind: mk };
  }
  AB.nluTokenize = tokenize;
  AB.nluSyn = SYN;   // білім қорынан іздеу де осы синонимдер сөздігін қолданады

  /* ===== 4. Көпмүшелік Naive Bayes ===== */
  function fillTemplate(s) {
    return s.replace('{eq}', '2x+3=7').replace('{ineq}', '3x-1>5').replace('{sys}', 'x+y=5; x-y=1').replace('{expr}', '(a+b)^2').replace('{ans}', 'x=2');
  }
  class NaiveBayes {
    constructor(alpha = 1) { this.alpha = alpha; }
    train(samples) { // [{text, label}]
      this.classes = [...new Set(samples.map(s => s.label))];
      this.docCount = {}; this.wordCount = {}; this.total = {}; this.vocab = new Set();
      this.classes.forEach(c => { this.docCount[c] = 0; this.wordCount[c] = {}; this.total[c] = 0; });
      samples.forEach(({ text, label }) => {
        this.docCount[label]++;
        tokenize(text).toks.forEach(w => { this.vocab.add(w); this.wordCount[label][w] = (this.wordCount[label][w] || 0) + 1; this.total[label]++; });
      });
      this.N = samples.length; return this;
    }
    scores(text) {
      const { toks } = tokenize(text); const V = this.vocab.size; const out = {};
      this.classes.forEach(c => {
        let s = Math.log(this.docCount[c] / this.N);
        toks.forEach(w => { if (!this.vocab.has(w)) return; s += Math.log(((this.wordCount[c][w] || 0) + this.alpha) / (this.total[c] + this.alpha * V)); });
        out[c] = s;
      });
      return out;
    }
    predict(text) {
      const sc = this.scores(text); const mx = Math.max(...Object.values(sc));
      let Z = 0; const p = {}; for (const c in sc) { p[c] = Math.exp(sc[c] - mx); Z += p[c]; }
      for (const c in p) p[c] /= Z;
      const best = Object.keys(p).sort((a, b) => p[b] - p[a]);
      return { label: best[0], conf: p[best[0]], probs: p, ranking: best };
    }
  }
  AB.NaiveBayes = NaiveBayes;
  AB.CORPUS = CORPUS;
  function corpusSamples(corpus = CORPUS) {
    const out = []; for (const lab in corpus) corpus[lab].forEach(t => out.push({ text: fillTemplate(t), label: lab })); return out;
  }
  AB.corpusSamples = corpusSamples;
  let model = new NaiveBayes(1).train(corpusSamples());
  AB.nluModel = model;
  AB.retrainNLU = function () { model = new NaiveBayes(1).train(corpusSamples()); AB.nluModel = model; return model; };

  /* ===== 5. Гибрид шешім: Naive Bayes + анықтық ережелері ===== */
  const ANSWER_RE = /^[a-zху]\s*[₁₂12]?\s*(=|<=|>=|<|>|≤|≥)\s*[−\-]?\s*[\d.,/]+$/i;   // «x = 4», сондай-ақ теңсіздік жауабы «x > 4»
  AB.understand = function (text) {
    const pred = model.predict(text);
    const { runs, mathKind } = tokenize(text);
    let intent = pred.label; const rules = [];
    const low = text.toLowerCase();
    // Ереже 1: математика бар, бірақ сөйлесу интенті шықса → есеп шығару
    if (runs.length && ['greet', 'thanks', 'help', 'stats', 'clarify', 'practice'].includes(intent) && pred.conf < 0.9) { intent = mathKind === 'expr' ? 'simplify' : 'solve'; rules.push('R1: математика табылды'); }
    // Ереже 2: математика жоқ, бірақ шешу интенті → теория
    if (!runs.length && ['solve', 'simplify', 'factor', 'check'].includes(intent)) { intent = 'theory'; rules.push('R2: математика жоқ'); }
    // Ереже 3: теңдеу белгісі жоқ өрнек «шешу» ретінде келсе → ықшамдау
    if (intent === 'solve' && mathKind === 'expr') { intent = /жікте|көбейткіш|разлож|множит/.test(low) ? 'factor' : 'simplify'; rules.push('R3: теңдік белгісі жоқ'); }
    // Ереже 4: теңдік белгісі бар есеп «ықшамдау/жіктеу» ретінде келсе → шешу
    if ((intent === 'simplify' || intent === 'factor') && (mathKind === 'eq' || mathKind === 'ineq' || mathKind === 'sys')) { intent = 'solve'; rules.push('R4: теңдеу/теңсіздік'); }
    // Тексеру: есеп + жауап
    let problem = null, answer = null;
    const assigns = runs.filter(r => ANSWER_RE.test(r.replace(/\s/g, '')));
    const askCheck = /дұрыс па|дұрыс ба|(ме|ма|ба|бе|па|пе)(\s|\?|$)|тексер|шықты|правильно|деп|жауаб|таптым|шығардым|ответ/.test(low);
    if (intent === 'check' || (assigns.length && runs.length > assigns.length && askCheck)) {
      const prob = runs.filter(r => !ANSWER_RE.test(r.replace(/\s/g, '')) && /[=<>≤≥]/.test(r));
      const ans = runs.filter(r => !prob.includes(r));
      if (prob.length && ans.length) { intent = 'check'; problem = prob.join('; '); answer = ans.join('; '); rules.push('R5: есеп+жауап'); }
      else if (prob.length) { intent = mathKind === 'expr' ? 'simplify' : 'solve'; rules.push('R6: жауап жоқ — шешеміз'); }
      else { intent = 'check'; answer = runs.join('; '); }
    }
    const eqRuns = runs.filter(r => /[=<>≤≥]/.test(r));
    const math = intent === 'check' ? problem : (mathKind === 'sys' ? (eqRuns.length ? eqRuns : runs).join('; ') : (eqRuns.length ? eqRuns.sort((a, b) => b.length - a.length)[0] : runs.sort((a, b) => b.length - a.length)[0]));
    let method;
    if (/ауыстыр|алмастыр|подстанов/.test(low)) method = 'sub'; else if (/қосу|сложени/.test(low)) method = 'add'; else if (/крамер|анықтауыш|определит/.test(low)) method = 'cramer';
    const wantGraph = /графи[кг]|(^|\s)(сал|салшы|салып|сыз|сызшы|сызып)(?=\s|$|[.!?,])/.test(low);   // \b кириллицамен жұмыс істемейді, сондықтан шекара бос орынмен тексеріледі
    return { intent, conf: pred.conf, probs: pred.probs, ranking: pred.ranking, nbLabel: pred.label, rules, runs, math, mathKind, answer, method, wantGraph };
  };
})(typeof window !== 'undefined' ? window : globalThis);
