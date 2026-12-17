/* MPA chat — қосымша тілдік модель (LLM) режимі.
   Тек мұғалім өз API кілтін енгізгенде қосылады; кілт тек осы браузердің localStorage-інде сақталады.
   Гибридті принцип: есептің дұрыс шешімін символдық модуль береді, ал LLM тек түсіндіреді. */
(function (G) {
  'use strict';
  const AB = G.AB;
  const KEY = 'mpa_llm_key', MODEL = 'mpa_llm_model';
  const SYSTEM = 'Сен — MPA chat, 7–9-сынып оқушыларына алгебраны түсіндіретін мейірімді ұстаз-көмекшісің. ' +
    'Әрқашан қазақ тілінде, қысқа (5–8 сөйлем), қарапайым әрі нақты жауап бер. Формулаларды жай мәтінмен жаз (x², √, ±). ' +
    'Егер саған символдық модуль тексерген шешім берілсе, сандарды өзгертпе — тек түсіндір. Математикадан тыс тақырыптарға сыпайы түрде бас тарт.';

  AB.llm = {
    enabled() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } },
    setKey(k) { if (k) localStorage.setItem(KEY, k.trim()); else localStorage.removeItem(KEY); },
    model() { return localStorage.getItem(MODEL) || 'claude-opus-5-5'; },
    setModel(m) { localStorage.setItem(MODEL, m); },
    async ask(question, context) {
      const key = localStorage.getItem(KEY);
      if (!key) throw new Error('API кілті енгізілмеген');
      const content = context ? 'Символдық модуль тексерген шешім:\n' + context + '\n\nОқушының сұрағы: ' + question : question;
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-beta': 'server-side-fallback-2026-07-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: this.model(), max_tokens: 2000, system: SYSTEM,
          output_config: { effort: 'low' }, fallbacks: 'default',
          messages: [{ role: 'user', content }]
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data.error && data.error.message) || ('HTTP ' + res.status));
      if (data.stop_reason === 'refusal') throw new Error('Модель бұл сұраққа жауап беруден бас тартты.');
      return (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
