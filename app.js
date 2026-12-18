/* MPA chat — интерфейс: чат, шешім карталары, жаттығу режимі, прогресс, ЖИ талдау панелі */
(function () {
  'use strict';
  const AB = window.AB;
  const $ = s => document.querySelector(s);
  const chat = $('#chat'), inp = $('#inp');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MARK = '<svg viewBox="0 0 48 60"><use href="#mpa-mark"/></svg>';
  const KIND = { equation: 'Теңдеу', inequality: 'Теңсіздік', system: 'Теңдеулер жүйесі', simplify: 'Ықшамдау', factor: 'Көбейткіштерге жіктеу', numeric: 'Сандық теңдік' };
  const INTENT_KZ = { solve: 'есеп шығару', simplify: 'ықшамдау', factor: 'жіктеу', theory: 'теория', practice: 'жаттығу', check: 'жауапты тексеру', greet: 'сәлемдесу', thanks: 'алғыс', help: 'көмек', stats: 'статистика', clarify: 'нақтылау' };

  const state = { practice: null, level: 1, last: null, lastText: '', showAI: localStorage.getItem('mpa_ai') === '1' };

  /* ---------- Статистика (localStorage) ---------- */
  function loadStats() { try { return JSON.parse(localStorage.getItem('mpa_stats')) || null; } catch (e) { return null; } }
  let stats = loadStats() || { solved: 0, correct: 0, streak: 0, best: 0, byTopic: {}, ts: null };
  function saveStats() { stats.ts = new Date().toISOString(); localStorage.setItem('mpa_stats', JSON.stringify(stats)); renderStats(); }
  function renderStats() {
    $('#sSolved').textContent = stats.solved;
    $('#sAcc').textContent = stats.solved ? Math.round(100 * stats.correct / stats.solved) + '%' : '—';
    $('#sStreak').textContent = stats.streak;
    $('#sBars').innerHTML = Object.keys(AB.TOPICS).map(t => { const b = stats.byTopic[t] || { s: 0, c: 0 }; const p = b.s ? Math.round(100 * b.c / b.s) : 0; return '<div class="bar">' + AB.TOPICS[t] + ' — ' + b.c + '/' + b.s + '<div class="t"><i style="width:' + p + '%"></i></div></div>'; }).join('');
  }

  /* ---------- Хабарлама қосу ---------- */
  function add(role, html) {
    const m = document.createElement('div'); m.className = 'msg ' + role;
    m.innerHTML = '<div class="av">' + (role === 'bot' ? MARK : 'Сіз') + '</div><div class="bubble">' + html + '</div>';
    chat.appendChild(m); scrollDown(); return m.querySelector('.bubble');
  }
  /* Жауап мазмұны (шешім, график) кейін толатындықтан, әр өзгерістен кейін төменге түсеміз */
  function scrollDown() { requestAnimationFrame(() => requestAnimationFrame(() => { chat.scrollTop = chat.scrollHeight; })); }
  let stick = true;   // пайдаланушы жоғары айналдырып оқып отырса, оны мазаламаймыз
  chat.addEventListener('scroll', () => { stick = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 120; });
  new MutationObserver(ms => { if (stick || ms.some(x => x.target === chat)) scrollDown(); }).observe(chat, { childList: true, subtree: true });
  function typing() { return add('bot', '<span class="typing"><span></span><span></span><span></span></span>'); }

  function stepsHTML(steps) {
    return '<ol class="steps">' + steps.map((s, idx) => {
      let h = '<li class="step' + (s.check ? ' chk' : '') + (s.warn ? ' warn' : '') + '" style="--i:' + idx + '"><div class="st">' + s.title + '</div>';
      if (s.notes && s.notes.length) h += '<div class="notes">' + s.notes.map(n => '<div class="note">' + n.rule + '<span class="nm">' + n.from + ' = ' + n.to + '</span></div>').join('') + '</div>';
      if (s.math) h += '<div class="sm">' + s.math + '</div>';
      if (s.sub && s.sub.length) h += '<details class="sub"><summary>Толық шешімін ашу (' + s.sub.length + ' қадам)</summary>' + stepsHTML(s.sub) + '</details>';
      return h + '</li>';
    }).join('') + '</ol>';
  }
  function aiPanel(u) {
    if (!u) return '';
    const top = u.ranking.slice(0, 4);
    return '<div class="ai" style="display:' + (state.showAI ? 'block' : 'none') + '"><h4>ЖИ талдауы: сұрағыңызды қалай түсіндім</h4>' +
      top.map((c, i) => '<div class="row' + (i === 0 ? ' lead' : '') + '"><span>' + (INTENT_KZ[c] || c) + '</span><span class="t"><i style="width:' + Math.round(u.probs[c] * 100) + '%"></i></span><span>' + (u.probs[c] * 100).toFixed(1) + '%</span></div>').join('') +
      '<div style="margin-top:6px">Naive Bayes нәтижесі: <b>' + (INTENT_KZ[u.nbLabel] || u.nbLabel) + '</b>' + (u.rules.length ? ' → ережелер: <code>' + esc(u.rules.join('; ')) + '</code>' : '') + ' → соңғы шешім: <b>' + (INTENT_KZ[u.intent] || u.intent) + '</b></div>' +
      '<div>Белгілер (стемминг): ' + AB.nluTokenize(state.lastText).toks.map(t => '<code>' + esc(t) + '</code>').join(' ') + '</div>' +
      (u.runs.length ? '<div>Бөліп алынған өрнек: <code>' + esc(u.runs.join(' | ')) + '</code></div>' : '') + '</div>';
  }

  function solutionCard(r, u) {
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    let h = '<div class="sol"><div class="sol-h"><span class="tag">' + (KIND[r.kind] || 'Шешім') + '</span>' + (r.method ? '<span class="tag dk">' + ({ sub: 'Алмастыру тәсілі', add: 'Қосу тәсілі', cramer: 'Крамер ережесі' }[r.method]) + '</span>' : '') + '</div>';
    const steps = r.steps.filter(s => !s.given);
    h += '<div class="sol-in">' + r.input + '</div>' + stepsHTML(steps);
    h += '<div class="answer" style="--n:' + steps.length + '"><div class="l">Жауабы</div><div class="r">' + r.answer + '</div></div>';
    h += '<div class="actions">' + (r.graph ? '<button data-act="graph" data-id="' + id + '">📈 График</button>' : '') +
      (r.kind === 'system' && r.vars && r.vars.length === 2 ? '<button data-act="method" data-m="sub">Алмастыру тәсілі</button><button data-act="method" data-m="add">Қосу тәсілі</button><button data-act="method" data-m="cramer">Крамер ережесі</button>' : '') +
      '<button data-act="similar">🔁 Ұқсас есеп</button><button data-act="why">❓ Түсінбедім</button><button data-act="print">🖨 Басып шығару</button>' +
      (AB.llm.enabled() ? '<button data-act="llm">✨ ЖИ-ден қарапайым түсіндірме</button>' : '') + '</div>';
    h += '<canvas class="graph" id="' + id + '" style="display:none"></canvas>' + aiPanel(u) + '</div>';
    return h;
  }

  /* ---------- Мысалдар, пернетақта, теория тізімі ---------- */
  const EXAMPLES = [['2x + 3 = 7', 'теңдеу'], ['3(x − 2) = 2x + 1', 'теңдеу'], ['x² − 5x + 6 = 0', 'теңдеу'], ['2x² + 3x − 2 = 0', 'теңдеу'], ['x² − 2x − 1 = 0', 'теңдеу'], ['x³ − 6x² + 11x − 6 = 0', 'теңдеу'], ['x⁴ − 5x² + 4 = 0', 'теңдеу'],
    ['(x + 1)/(x − 2) = 3', 'теңдеу'], ['−3x + 1 ≤ 7', 'теңсіздік'], ['x² − 5x + 6 < 0', 'теңсіздік'], ['x + y = 5; x − y = 1', 'жүйе'], ['x + y = 5; xy = 6', 'жүйе'], ['x+y+z=6; x−y+z=2; 2x+y−z=1', 'жүйе'], ['(a + b)² − 2ab ықшамда', ''], ['x² − 5x + 6 көбейткіштерге жікте', '']];
  $('#examples').innerHTML = EXAMPLES.map(e => '<button class="chip" data-q="' + e[0] + (e[1] && !/[а-я]/.test(e[0]) ? '' : '') + '">' + e[0] + '</button>').join('') + '<button class="chip txt" data-q="Дискриминант деген не?">Дискриминант деген не?</button><button class="chip txt" data-q="Виет теоремасы">Виет теоремасы</button>';
  const KEYS = ['x', 'y', '²', '³', '^', '(', ')', '/', '·', '=', '<', '>', '≤', '≥', ';', '−'];
  $('#kbd').innerHTML = KEYS.map(k => '<button data-k="' + k + '">' + k + '</button>').join('');
  $('#kbList').innerHTML = AB.KB.map(d => '<button data-kb="' + d.id + '">' + d.title + '</button>').join('');

  /* ---------- Негізгі өңдеу ---------- */
  function handle(text) {
    text = text.trim(); if (!text) return;
    add('user', esc(text));
    state.lastText = text;
    const t = typing();
    setTimeout(() => { t.closest('.msg').remove(); respond(text); }, 260);
  }

  const looksLikeAnswer = AB.looksLikeAnswer;   // жауап пішінін тану — practice.js (бірлік тесттермен тексерілген)

  async function respond(text) {
    // Жаттығу режимінде жауап күтіліп тұрса
    if (state.practice && /кеңес|подсказ|көмектес|қиналып/i.test(text) && !/[=<>]/.test(text)) return hint();   // жаттығу кезінде кеңес сұрау
    if (state.practice && looksLikeAnswer(text) && !/[a-z]\s*[\^²]/i.test(text)) return checkPractice(text);
    const u = AB.understand(text);
    const off = !u.math && ['practice', 'solve', 'simplify', 'factor'].includes(u.intent) ? AB.outOfScope(text) : null;
    if (off) return reply('<div class="fb bad"><b>Бұл тақырып әзірге қамтылмаған: ' + off + '</b>Мен 7–9-сынып алгебрасындағы теңдеулерді, теңсіздіктерді және теңдеулер жүйесін шешемін, солар бойынша жаттығу беремін.</div>' + aiPanel(u));
    try {
      switch (u.intent) {
        case 'solve': case 'simplify': case 'factor': {
          if (!u.math) return reply('<p>Есептің өзін таба алмадым. Мысалы: <b>2x + 3 = 7 шеш</b>.</p>' + aiPanel(u));
          const r = AB.solve(u.math, { method: u.method, mode: u.intent === 'factor' ? 'factor' : undefined });
          state.last = { r, text: u.math };
          const b = bind(add('bot', solutionCard(r, u)), r);
          if (u.wantGraph && r.graph) toggleGraph(b.querySelector('[data-act=graph]'));
          return;
        }
        case 'check': {
          if (!u.math || !u.answer) return reply('<p>Тексеру үшін есепті де, жауабыңызды да жазыңыз. Мысалы: <b>2x + 3 = 7, жауабым x = 2 дұрыс па?</b></p>' + aiPanel(u));
          const sol = AB.solve(u.math, {});
          const res = AB.checkAnswer({ text: u.math, sol }, u.answer);
          state.last = { r: sol, text: u.math };
          return bind(reply('<div class="fb ' + (res.correct ? 'ok' : 'bad') + '"><b>' + (res.correct ? '✓ Дұрыс! Жарайсыз.' : '✗ Жауап дұрыс емес.') + '</b>' + (res.diag || res.feedback || '') + '</div>' + (res.correct ? '' : '<p style="margin-top:10px">Дұрыс шешімі төменде:</p>') + solutionCard(sol, u)), sol);
        }
        case 'theory': return theory(text, u);
        case 'practice': {
          const low = text.toLowerCase();
          let topic = /квадрат/.test(low) ? 'quadratic' : /жүйе|систем/.test(low) ? 'system' : /теңсіздік|неравен/.test(low) ? 'inequality' : /сызықтық|линей/.test(low) ? 'linear' : (state.practice ? state.practice.topic : $('#pTopic').value);
          let lvl = /қиын|күрделі|сложн|c деңгей/.test(low) ? 3 : /орта|средн|b деңгей/.test(low) ? 2 : /жеңіл|легк|a деңгей/.test(low) ? 1 : state.level;
          return newTask(topic, lvl);
        }
        case 'greet': return reply('<p>Сәлеметсіз бе! Мен — <b>MPA chat</b>, алгебра бойынша көмекшіңізбін 👋 Теңдеуді жазыңыз, мен оны қадам-қадаммен шешіп, әр қадамды түсіндіремін.</p>' + aiPanel(u));
        case 'thanks': return reply('<p>Әрқашан көмектесуге дайынмын! 😊 Тағы бір есеппен жаттығып көрейік пе? <button class="try" data-q="маған есеп бер">▶ Есеп алу</button></p>' + aiPanel(u));
        case 'help': return reply(helpHTML() + aiPanel(u));
        case 'stats': return reply(statsHTML() + aiPanel(u));
        case 'clarify': return clarify(u);
      }
    } catch (e) {
      if (e instanceof AB.MathError || e.name === 'MathError') return reply('<div class="fb bad"><b>Есепті шеше алмадым</b>' + esc(e.message) + '</div><p style="margin-top:8px">Жазылу үлгілері: <code>2x+3=7</code>, <code>x^2-5x+6=0</code> немесе <code>x²−5x+6=0</code>, <code>x+y=5; x−y=1</code>.</p>' + aiPanel(u));
      console.error(e); return reply('<div class="fb bad"><b>Күтпеген қате</b>' + esc(e.message) + '</div>');
    }
  }
  function reply(html) { return add('bot', html); }
  function bind(bubble, r) { bubble.querySelectorAll('.sol').forEach(el => { if (!el._r) el._r = r; }); return bubble; }

  async function theory(text, u) {
    const kb = AB.kbAnswer(text), hits = kb.hits, best = hits[0];
    // Сенімсіз жағдайда бөтен мақала берілмейді (kb.js: kbAnswer — сөздік, тақырып және ұқсастық шарттары)
    if (!kb.ok && best && best.score >= 0.12 && !AB.llm.enabled()) return reply('<p>Білім қорынан бұл сұраққа сенімді жауап таба алмадым. Мүмкін, мына тақырыптардың бірі керек шығар: ' + hits.filter(h => h.score >= 0.12).map(h => '<a href="#" data-kb="' + h.doc.id + '">' + h.doc.title + '</a>').join(', ') + '.</p>' + aiPanel(u));
    if (kb.ok) {
      const rel = hits.slice(1).filter(h => h.score > 0.08);
      return reply('<div class="sol-h"><span class="tag">Теория</span><span class="tag dk">' + best.doc.title + '</span></div>' + best.doc.html +
        (rel.length ? '<p style="margin-top:10px;font-size:13px;color:var(--mute)">Байланысты тақырыптар: ' + rel.map(h => '<a href="#" data-kb="' + h.doc.id + '">' + h.doc.title + '</a>').join(', ') + '</p>' : '') +
        '<div class="ai" style="display:' + (state.showAI ? 'block' : 'none') + '"><h4>Іздеу (TF-IDF + косинустық ұқсастық)</h4>' + hits.map(h => '<div class="row"><span>' + h.doc.id + '</span><span class="t"><i style="width:' + Math.min(100, h.score * 150) + '%"></i></span><span>' + h.score.toFixed(2) + '</span></div>').join('') + '</div>' + aiPanel(u));
    }
    if (AB.llm.enabled()) return llmReply(text, null);
    return reply('<p>Бұл сұрақ бойынша білім қорымда дайын жауап жоқ 🤔 Мен алгебрадағы теңдеулер, теңсіздіктер, жүйелер және формулалар туралы жақсы білемін. Мына тақырыптардың бірін таңдап көріңіз:</p><div class="chips">' + AB.KB.slice(0, 8).map(d => '<button class="chip txt" data-kb="' + d.id + '">' + d.title + '</button>').join('') + '</div>' + aiPanel(u));
  }

  async function llmReply(q, ctx) {
    const b = typing();
    try { const a = await AB.llm.ask(q, ctx); b.innerHTML = '<div class="sol-h"><span class="tag dk">LLM · ' + esc(AB.llm.model()) + '</span></div>' + esc(a).replace(/\n/g, '<br>'); }
    catch (e) { b.innerHTML = '<div class="fb bad"><b>Тілдік модельге қосыла алмадым</b>' + esc(e.message) + '. Интернетті немесе API кілтін тексеріңіз. Негізгі модульдер бұрынғыдай жұмыс істейді.</div>'; }
  }

  function clarify(u) {
    if (!state.last) return reply('<p>Қай жерін түсіндірейін? Алдымен есеп жіберіңіз — мен оны қадамдап шешемін.</p>' + aiPanel(u));
    const r = state.last.r;
    const topicMap = { equation: (r.roots && r.roots.length === 2) || /D =/.test(AB.htmlToText(r.steps.map(s => s.math || '').join(' '))) ? 'disc' : 'linear', inequality: r.intervals && /Интервал/.test(r.steps.map(s => s.title).join(' ')) ? 'interval' : 'lineq', system: r.method === 'add' ? 'addition' : r.method === 'cramer' ? 'cramer' : 'subst', simplify: 'formulas', factor: 'trinomial' };
    const doc = AB.KB.find(d => d.id === topicMap[r.kind]) || AB.KB[0];
    const plan = r.steps.filter(s => !s.given).map(s => '<li>' + s.title.replace(/<[^>]+>/g, '').split('.')[0] + '</li>').join('');
    reply('<p>Жақсы, қарапайым тілмен қайталайын. Біз мына жоспар бойынша жүрдік:</p><ol>' + plan + '</ol><p>Осы есептің негізгі ережесі:</p><div class="sol-h"><span class="tag">Теория</span><span class="tag dk">' + doc.title + '</span></div>' + doc.html + aiPanel(u));
    if (AB.llm.enabled()) llmReply('Осы шешімді 7-сынып оқушысына өте қарапайым тілмен түсіндір', AB.htmlToText(r.steps.map(s => s.title + ': ' + (s.math || '')).join('\n')) + '\nЖауабы: ' + AB.htmlToText(r.answer));
  }

  function helpHTML() {
    return '<p><b>Мен не істей аламын:</b></p><ul>' +
      '<li>📐 <b>Теңдеулерді шешемін</b>: сызықтық, квадрат, биквадрат, жоғары дәрежелі, бөлшек-рационал теңдеулер. Әр қадамды түсіндіріп, жауапты тексеремін.</li>' +
      '<li>⚖️ <b>Теңсіздіктер</b>: сызықтық, қос, квадрат, жоғары дәрежелі және бөлшек-рационал теңсіздіктер (интервалдар әдісімен).</li>' +
      '<li>🔗 <b>Теңдеулер жүйесі</b>: алмастыру, қосу және Крамер тәсілдерімен (2–3 айнымалы).</li>' +
      '<li>✂️ <b>Ықшамдау және көбейткіштерге жіктеу</b>: қысқаша көбейту формулаларын атап көрсетемін.</li>' +
      '<li>📚 <b>Теория</b>: «Дискриминант деген не?», «Виет теоремасы» сияқты сұрақтарға жауап беремін.</li>' +
      '<li>🎯 <b>Жаттығу</b>: 3 деңгейлі есеп беріп, жауабыңызды тексеремін және қатеңіздің себебін айтамын.</li>' +
      '<li>📈 <b>График</b>: шешімді графикпен көрсетемін.</li></ul><p>Есепті қалай жазсаңыз да болады: <code>x^2</code> немесе <code>x²</code>, <code>*</code> немесе <code>·</code>, кириллица <i>х</i> да жарайды.</p>';
  }
  function statsHTML() {
    if (!stats.solved) return '<p>Сіз әлі жаттығу есептерін шығармадыңыз. <button class="try" data-q="маған есеп бер">▶ Бірінші есепті алу</button></p>';
    const weak = Object.keys(stats.byTopic).filter(t => stats.byTopic[t].s >= 2).sort((a, b) => stats.byTopic[a].c / stats.byTopic[a].s - stats.byTopic[b].c / stats.byTopic[b].s)[0];
    return '<p>Барлығы <b>' + stats.solved + '</b> есеп, оның <b>' + stats.correct + '</b> дұрыс (' + Math.round(100 * stats.correct / stats.solved) + '%). Ең ұзақ дұрыс жауаптар тізбегі: <b>' + stats.best + '</b>.</p>' + (weak ? '<p>Ұсыныс: <b>' + AB.TOPICS[weak] + '</b> тақырыбын қайталаған жөн. <button class="try" data-practice="' + weak + '">▶ Осы тақырыптан есеп алу</button></p>' : '');
  }

  /* ---------- Жаттығу ---------- */
  function newTask(topic, level) {
    if (topic === 'mix') topic = Object.keys(AB.TOPICS)[Math.floor(Math.random() * 4)];
    const p = AB.makeProblem(topic, level); state.practice = p;
    const fmtd = p.sol.input;
    const how = p.sol.kind === 'inequality' ? 'Жауапты <code>x &gt; 3</code> немесе <code>(3; +∞)</code> түрінде жазыңыз.' : p.sol.kind === 'system' ? 'Жауапты <code>(2; 3)</code> немесе <code>x = 2, y = 3</code> түрінде жазыңыз.' : p.topic === 'linear' ? 'Жауапты <code>x = 3</code> түрінде жазыңыз.' : 'Түбірлерді жазыңыз: <code>x = 3</code> немесе <code>2; −5</code>. Түбірі жоқ болса — «жоқ».';
    add('bot', '<div class="task"><div class="th"><span>🎯 ' + AB.TOPICS[topic] + '</span><span class="lvl">Деңгей ' + ['A', 'B', 'C'][level - 1] + ' ' + '■'.repeat(level) + '□'.repeat(3 - level) + '</span></div><div class="tb"><div class="q">' + fmtd + '</div><p style="text-align:center;font-size:13px;color:var(--mute)">' + how + '</p><div class="actions" style="justify-content:center"><button data-act="hint">💡 Кеңес</button><button data-act="show">👁 Шешімін көрсету</button><button data-act="next">⏭ Басқа есеп</button><button data-act="stop">■ Тоқтату</button></div></div></div>');
  }
  function checkPractice(text) {
    const p = state.practice; p.attempts++;
    const res = AB.checkAnswer(p, text);
    if (res.format) return reply('<div class="fb bad"><b>Жауапты түсінбедім</b>' + res.feedback + '</div>');
    const tb = stats.byTopic[p.topic] = stats.byTopic[p.topic] || { s: 0, c: 0 };
    if (p.attempts === 1) { stats.solved++; tb.s++; }
    if (res.correct) {
      if (p.attempts === 1) { stats.correct++; tb.c++; stats.streak++; stats.best = Math.max(stats.best, stats.streak); }
      saveStats();
      const praise = ['Тамаша! ✓', 'Дұрыс! Жарайсыз 👏', 'Керемет, дәл таптыңыз! ✓', 'Дұрыс! Сіз бұл тақырыпты меңгеріп келесіз 💪'][Math.floor(Math.random() * 4)];
      const up = stats.streak >= 3 && p.level < 3 && p.attempts === 1;
      state.practice = null; state.lastPractice = p;
      return reply('<div class="fb ok"><b>' + praise + '</b>' + (p.attempts > 1 ? p.attempts + '-әрекеттен таптыңыз.' : 'Бірінші әрекеттен!') + (stats.streak > 1 ? ' Қатарынан ' + stats.streak + ' дұрыс жауап.' : '') + '</div>' +
        '<div class="actions"><button data-act="newtask" data-t="' + p.topic + '" data-l="' + (up ? p.level + 1 : p.level) + '">⏭ Келесі есеп' + (up ? ' (деңгей жоғарылады ⬆)' : '') + '</button><button data-act="showlast">👁 Шешімін салыстыру</button></div>');
    }
    if (p.attempts === 1) { stats.streak = 0; saveStats(); }
    reply('<div class="fb bad"><b>Әзірге дұрыс емес — тағы байқап көріңіз.</b>' + (res.diag ? '🔍 ' + res.diag : 'Есептеулерді қайта тексеріп шығыңыз.') + '</div><div class="actions"><button data-act="hint">💡 Кеңес</button><button data-act="show">👁 Шешімін көрсету</button></div>');
  }
  function hint() {
    const p = state.practice; if (!p) return;
    p.hints++;
    const steps = p.sol.steps.filter(s => !s.given);
    if (p.hints === 1) {
      const tip = { linear: 'Белгісізі бар мүшелерді бір жаққа, сандарды екінші жаққа жинаңыз. Көшкен мүшенің таңбасы өзгереді.', quadratic: 'Алдымен a, b, c коэффициенттерін анықтап, D = b² − 4ac табыңыз. Толымсыз теңдеу болса, ортақ көбейткішті шығарыңыз.', system: 'Бір теңдеуден бір айнымалыны өрнектеп, екіншісіне қойыңыз (алмастыру тәсілі) немесе теңдеулерді қосыңыз.', inequality: 'Теңдеу сияқты шешіңіз, бірақ теріс санға бөлгенде таңбаны өзгертуді ұмытпаңыз. Квадрат теңсіздікте интервалдар әдісін қолданыңыз.' }[p.topic];
      return reply('<p>💡 <b>1-кеңес.</b> ' + tip + '</p>');
    }
    if (p.hints === 2 && steps.length) return reply('<p>💡 <b>2-кеңес — бірінші қадам:</b></p>' + stepsHTML(steps.slice(0, Math.min(2, steps.length - 1))));
    return showSolution();
  }
  function showSolution() {
    const p = state.practice || state.lastPractice; if (!p) return;
    state.last = { r: p.sol, text: p.text };
    if (state.practice && state.practice.attempts === 0) { stats.solved++; const tb = stats.byTopic[p.topic] = stats.byTopic[p.topic] || { s: 0, c: 0 }; tb.s++; stats.streak = 0; saveStats(); }
    state.practice = null;
    bind(add('bot', solutionCard(p.sol, null) + '<div class="actions"><button data-act="newtask" data-t="' + p.topic + '" data-l="' + p.level + '">⏭ Келесі есеп</button></div>'), p.sol);
  }

  /* ---------- Оқиғалар ---------- */
  function toggleGraph(btn) {
    const c = document.getElementById(btn.dataset.id);
    if (!c) return;
    if (c.style.display === 'none') { c.style.display = 'block'; const card = btn.closest('.sol'); const r = card._r || (state.last && state.last.r); try { AB.drawGraph(c, r.graph); } catch (e) { c.style.display = 'none'; } }
    else c.style.display = 'none';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a[data-kb]'); if (!b) return;
    if (b.dataset.q) { e.preventDefault(); handle(b.dataset.q); return; }
    if (b.dataset.kb) { e.preventDefault(); const d = AB.KB.find(x => x.id === b.dataset.kb); add('user', esc(d.title)); reply('<div class="sol-h"><span class="tag">Теория</span><span class="tag dk">' + d.title + '</span></div>' + d.html); return; }
    if (b.dataset.k) { const k = b.dataset.k; const s = inp.selectionStart, en = inp.selectionEnd; inp.value = inp.value.slice(0, s) + k + inp.value.slice(en); inp.focus(); inp.selectionStart = inp.selectionEnd = s + k.length; return; }
    if (b.dataset.practice) { newTask(b.dataset.practice, state.level); return; }
    const a = b.dataset.act; if (!a) return;
    if (a === 'graph') toggleGraph(b);
    if (a === 'method') handle(state.last.text + ' — ' + ({ sub: 'алмастыру тәсілімен шеш', add: 'қосу тәсілімен шеш', cramer: 'Крамер ережесімен шеш' }[b.dataset.m]));
    if (a === 'similar') { const r = state.last && state.last.r; const topic = !r ? 'linear' : r.kind === 'system' ? 'system' : r.kind === 'inequality' ? 'inequality' : (r.roots && r.roots.length > 1) ? 'quadratic' : 'linear'; newTask(topic, state.level); }
    if (a === 'why') { add('user', 'Түсінбедім'); clarify(AB.understand('түсінбедім')); }
    if (a === 'llm') { const card = b.closest('.sol'); const r = (card && card._r) || state.last.r; /* батырма басылған картаның өз шешімі */ llmReply('Осы шешімді оқушыға қарапайым тілмен түсіндір, әр қадамның неге жасалатынын айт.', AB.htmlToText(r.steps.map(s => s.title + ': ' + (s.math || '')).join('\n')) + '\nЖауабы: ' + AB.htmlToText(r.answer)); }
    if (a === 'print') window.print();
    if (a === 'hint') hint();
    if (a === 'show' || a === 'showlast') showSolution();
    if (a === 'next') newTask(state.practice ? state.practice.topic : $('#pTopic').value, state.level);
    if (a === 'newtask') newTask(b.dataset.t, +b.dataset.l);
    if (a === 'stop') { state.practice = null; reply('<p>Жаттығу тоқтатылды. Нәтижеңіз сол жақтағы «Менің прогрессім» бөлімінде сақталды.</p>'); }
  });
  document.querySelectorAll('#pLevel button').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#pLevel button').forEach(x => x.classList.remove('on')); b.classList.add('on'); state.level = +b.dataset.l; }));
  $('#pStart').addEventListener('click', () => newTask($('#pTopic').value, state.level));
  $('#send').addEventListener('click', () => { const v = inp.value; inp.value = ''; autosize(); handle(v); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#send').click(); } });
  function autosize() { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 140) + 'px'; }
  inp.addEventListener('input', autosize);
  $('#clearBtn').addEventListener('click', () => { chat.innerHTML = ''; state.practice = null; state.last = null; welcome(); });
  function applyTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem('mpa_theme', t); $('#themeBtn').textContent = t === 'dark' ? '☀' : '☾'; document.querySelectorAll('canvas.graph').forEach(c => { if (c.style.display !== 'none' && c.closest('.sol')._r) AB.drawGraph(c, c.closest('.sol')._r.graph); }); }
  $('#themeBtn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('#sideBtn').addEventListener('click', () => document.querySelector('aside').classList.toggle('open'));
  document.addEventListener('keydown', e => { if (e.altKey && (e.key === 't' || e.key === 'е')) { e.preventDefault(); $('#themeBtn').click(); } });
  function syncPills() { $('#aiToggle').classList.toggle('on', state.showAI); $('#llmBtn').classList.toggle('on', AB.llm.enabled()); }
  $('#aiToggle').addEventListener('click', () => { state.showAI = !state.showAI; localStorage.setItem('mpa_ai', state.showAI ? '1' : '0'); document.querySelectorAll('.ai').forEach(x => { x.style.display = state.showAI ? 'block' : 'none'; }); syncPills(); });
  const modal = $('#llmModal');
  $('#llmBtn').addEventListener('click', () => { $('#llmModel').value = AB.llm.model(); $('#llmKey').value = ''; modal.classList.add('show'); });
  $('#llmClose').addEventListener('click', () => modal.classList.remove('show'));
  $('#llmSave').addEventListener('click', () => { const k = $('#llmKey').value.trim(); if (k) AB.llm.setKey(k); AB.llm.setModel($('#llmModel').value); modal.classList.remove('show'); syncPills(); });
  $('#llmOff').addEventListener('click', () => { AB.llm.setKey(''); modal.classList.remove('show'); syncPills(); });

  // Дауыспен енгізу (Web Speech API, қазақ тілі)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) $('#mic').style.display = 'none';
  else {
    let rec = null;
    $('#mic').addEventListener('click', () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = 'kk-KZ'; rec.interimResults = false;
      $('#mic').classList.add('rec');
      rec.onresult = ev => { inp.value += (inp.value ? ' ' : '') + ev.results[0][0].transcript; autosize(); };
      rec.onend = () => { $('#mic').classList.remove('rec'); rec = null; };
      rec.onerror = () => { $('#mic').classList.remove('rec'); rec = null; };
      rec.start();
    });
  }

  function welcome() {
    add('bot', '<p><b>Сәлеметсіз бе! Мен — MPA chat</b> 👋 Алгебралық есептерді <b>кезең-кезеңімен</b> түсіндіретін интеллектуалды көмекшімін.</p>' +
      '<p>Теңдеуді, теңсіздікті немесе теңдеулер жүйесін жазыңыз. Мен оны мектеп ережелері бойынша шешіп, әр қадамды түсіндіремін және жауапты тексеремін. Сұрақ қойсаңыз — теориясын айтамын, жаттыққыңыз келсе — есеп беремін.</p>' +
      '<div class="hero"><div class="f"><span class="ic">🪜</span><b>Кезең-кезеңімен</b><span>Әр қадам мектеп ережесімен түсіндіріледі</span></div><div class="f"><span class="ic">✅</span><b>Өзін-өзі тексереді</b><span>Түбірді теңдеуге қойып, Виет арқылы тексереді</span></div><div class="f"><span class="ic">🎯</span><b>Жаттықтырады</b><span>3 деңгейлі есептер және қатені талдау</span></div><div class="f"><span class="ic">🧠</span><b>Офлайн ЖИ</b><span>Naive Bayes + символдық шешуші, интернетсіз</span></div></div>' +
      '<div class="chips" style="margin-top:8px"><button class="chip" data-q="x² − 5x + 6 = 0 шеш">x² − 5x + 6 = 0</button><button class="chip" data-q="x + y = 5; x − y = 1">x + y = 5; x − y = 1</button><button class="chip" data-q="−3x + 1 ≤ 7">−3x + 1 ≤ 7</button><button class="chip txt" data-q="Дискриминант деген не?">Дискриминант деген не?</button><button class="chip txt" data-q="маған есеп бер">🎯 Маған есеп бер</button><button class="chip txt" data-q="сен не істей аласың">Не істей аласың?</button></div>');
  }
  renderStats(); syncPills(); applyTheme(document.documentElement.dataset.theme || 'light'); welcome(); inp.focus();
  window.MPA = { handle, state };
})();
