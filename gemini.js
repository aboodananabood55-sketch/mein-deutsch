// Gemini definitions for the translate bubble — Firebase AI Logic (Gemini Developer API) + App Check (reCAPTCHA Enterprise).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-ai.js';

const cfg = {apiKey:"AIzaSyA6DumJIweJoPkbypvGVCZaBlJxFmRa9Ew",authDomain:"mein-deutsch-4cbe1.firebaseapp.com",projectId:"mein-deutsch-4cbe1",storageBucket:"mein-deutsch-4cbe1.firebasestorage.app",messagingSenderId:"1002915810527",appId:"1:1002915810527:web:12f39050d007e330526d6a"};

const app = initializeApp(cfg, 'md-ai');
initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider('6LfNZ04uAAAAANJc8xg7a3-Ck3NzMavQCaYZmNMJ'), isTokenAutoRefreshEnabled: true });
const ai = getAI(app, { backend: new GoogleAIBackend() });
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const models = MODELS.map(m => getGenerativeModel(ai, { model: m, generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } }));

const prompt = (w, ctx) => `You are a German teacher for an A1-A2 learner whose own languages are Arabic and English.
German word or phrase: "${w}"${ctx ? `\nIt appears in this sentence: "${ctx}"` : ''}
Reply ONLY with JSON: {"lemma": base form with article for nouns (e.g. "der Schrank, -¨e") or infinitive for verbs, "definition": a short clear English definition (1-2 sentences, explain the meaning, not just a translation), "usage": 1-2 short English sentences on how / where it is used (register: everyday / formal / written, typical situations, typical partner words or prepositions, separable verb or case if relevant), "example": one simple German example sentence (A1-A2) with its English translation in brackets}.`;

window.mdDefine = async (w, ctx) => {
  let err;
  for (const m of models) {
    try {
      const r = await m.generateContent(prompt(w, ctx));
      const t = r.response.text().trim().replace(/^```(json)?|```$/g, '');
      const j = JSON.parse(t);
      if (j && j.definition) return { src: 'Gemini', ...j };
    } catch (e) { err = e; }
  }
  throw err || new Error('no answer');
};
window.dispatchEvent(new Event('md-ai-ready'));
