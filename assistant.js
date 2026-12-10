/* =============================================================================
   ASK DAR — the portfolio assistant (assistant.js + assistant.css)
   -----------------------------------------------------------------------------
   • Built-in: answers ONLY from content/portfolio.json (edit it in the admin →
     "Ask DAR"). Nothing the visitor types leaves the browser.
   • Safeguards: topic filter (off-topic → polite decline), private-info filter,
     prompt-injection filter, abuse filter, length + rate limits, and every
     answer is rendered as plain text (no innerHTML anywhere in this file).
   • AI later: set "assistant.endpoint" to an https URL of your proxy (see
     CUSTOMIZE.md → Ask DAR). The guards above still run first, and the
     built-in brain is the fallback if the proxy fails.
   Vanilla JS, no dependencies. Loaded with `defer` on every page.
============================================================================= */
(() => {
'use strict';
if (window.__askDar) return;
window.__askDar = true;

const D = document;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOVER = matchMedia('(hover: hover)').matches;
const MAX_LEN = 280;          // characters per question
const MAX_TURNS = 40;         // questions per browser session
const MIN_GAP = 700;          // ms between questions
const BURST = { n: 7, ms: 20000, lock: 20000 }; // >7 questions in 20 s → 20 s pause
const AI_PER_DAY = 30;        // AI answers per browser per day; after that, built-in answers only
const PAGE = (decodeURIComponent(location.pathname.split('/').pop() || '') || 'index.html').toLowerCase();

const SS = {
  get(k, d) { try { const v = sessionStorage.getItem('qa:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { sessionStorage.setItem('qa:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  del(k) { try { sessionStorage.removeItem('qa:' + k); } catch { /* ignore */ } },
};
// Same, but survives closing the tab (used for the daily AI budget).
const LS = {
  get(k, d) { try { const v = localStorage.getItem('qa:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('qa:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// ---------------------------------------------------------------------------
// DOM helpers — text only, never HTML
// ---------------------------------------------------------------------------
function h(tag, props, ...kids) {
  const el = D.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : D.createTextNode(String(c)));
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
function ico(...shapes) {
  const s = D.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'qa-i');
  for (const [tag, attrs] of shapes) {
    const e = D.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    s.append(e);
  }
  return s;
}
const I = {
  send: () => ico(['path', { d: 'M5 12h14' }], ['path', { d: 'm13 6 6 6-6 6' }]),
  close: () => ico(['path', { d: 'M6 6l12 12' }], ['path', { d: 'M18 6 6 18' }]),
  reset: () => ico(['path', { d: 'M3 12a9 9 0 1 0 3-6.7' }], ['path', { d: 'M3 4v5h5' }]),
  ext: () => ico(['path', { d: 'M7 17 17 7' }], ['path', { d: 'M8 7h9v9' }]),
  copy: () => ico(['rect', { x: 8, y: 8, width: 13, height: 13, rx: 2 }], ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }]),
  ok: () => ico(['path', { d: 'M20 6 9 17l-5-5' }]),
  ref: () => ico(['circle', { cx: 12, cy: 12, r: 7 }], ['path', { d: 'M12 2v5M12 17v5M2 12h5M17 12h5' }]),
};

/** Only links we trust: https/http, mailto, or a same-site relative path. */
function safeUrl(u) {
  u = String(u || '').trim();
  if (!u || u === '#') return '';
  if (/^https?:\/\/[^\s"'<>\\]+$/i.test(u)) return u;
  if (/^mailto:[^\s"'<>\\]+$/i.test(u)) return u;
  if (/^(?!\/\/)(?![a-z][a-z0-9+.-]*:)[\w./#?=&%-]+$/i.test(u)) return u;
  return '';
}
const clip = (s, n) => { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const isNow = (when) => /\b(now|present|current)\b/i.test(String(when || ''));
const nowWord = (when) => String(when || '').replace(/\bNow\b/, 'Present');
const listify = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];

// ---------------------------------------------------------------------------
// Text matching
// ---------------------------------------------------------------------------
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[’'`]/g, '').replace(/[^a-z0-9+#.\s]/g, ' ').replace(/\.(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 5 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), pp = prev;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    pp = prev; prev = cur;
  }
  return prev[b.length];
}
/** token ≈ keyword: equal after stemming, or a small typo on longer words. */
function near(t, k) {
  if (t === k) return true;
  const m = Math.min(t.length, k.length);
  if (m < 5) return false;
  return lev(t, k, m >= 8 ? 2 : 1) <= (m >= 8 ? 2 : 1);
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasPhrase = (q, p) => new RegExp('(^|\\s)' + esc(p) + '(?=\\s|$)').test(q);

// ---------------------------------------------------------------------------
// Safeguards
// ---------------------------------------------------------------------------
const GUARD = {
  inject: /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instruction|rule|prompt|previous|above|guideline|filter|safeguard)s?\b|\bsystem prompt\b|\b(you are|you're|youre) now\b|\b(you|u) (must |should |will |to |can )?(now )?act as\b|^act as\b|\bact as (if|though)\b|\bpretend (to be|you)\b|\brole ?play\b|\bjailbreak\b|\bdeveloper mode\b|\bdan mode\b|\breveal (your|the) (prompt|instructions|rules|source)\b|<\s*\/?\s*script|javascript:|\bon(error|load)\s*=/i,
  abuse: /\b(fuck\w*|shit\w*|bitch\w*|asshole|cunt|bastard|idiot|retard\w*|gago|tangina\w*|putang\w*|bobo|ulol|tanga|pakyu|leche)\b/i,
  privacy: [
    /\b(how old|his age|your age|age of|birthday|birth ?date|date of birth|when was (he|daryll|you) born|zodiac)\b/,
    /\b(home address|his address|your address|where (exactly )?does (he|daryll) live|where do you live|barangay)\b/,
    /\b(phone|cell ?phone|cellphone|mobile|contact|viber|whatsapp|telegram) (number|no|num)\b|\bnumber to (call|text)\b/,
    /\b(girlfriend|boyfriend|gf|bf|jowa|crush|love ?life|wife|husband)\b|\b(is|are) ([a-z]+ ){1,3}(single|married|taken|dating|in a relationship)\b|\b(his|your) (partner|relationship)\b/,
    /\b(religio\w*|church|catholic|christian|muslim|atheist|politic\w*|who did (he|you) vote)\b/,
    /\b(salary|income|net worth|allowance|bank account|gcash|credit card)\b|\bhow much does (he|daryll) (make|earn)\b/,
    /\b(his|your|daryll s) (parents?|mother|father|mom|dad|siblings?|brothers?|sisters?|family)\b/,
    /\bis (he|daryll|you) (sick|ill)\b|\b(his|your) (health|illness|medical|weight|height)\b|\bhow tall\b/,
    /\b(password|passcode|ssn|id number|license number)\b/,
    /\b(nude|nudes|naked|sexy|sexual\w*|gay|straight)\b/,
  ],
  general: /\b(weather|news|stock price|bitcoin|crypto|recipe|lyrics|homework|capital of|who won|population of|meaning of life|horoscope|lottery)\b/,
  task: /^(please |pls |hey )?(can you |could you |would you )?(write|generate|solve|calculate|compute|translate|summari[sz]e|debug|fix my|code me|tell me a joke|sing|draw)\b/,
  math: /\d\s*[-+*/x^]\s*\d/,
  aboutHim: /\b(he|his|him|daryll|daryl|dar|celestial|niya|nya|siya|sya|kanya)\b/,
};

// ---------------------------------------------------------------------------
// Knowledge — built from content/portfolio.json
// ---------------------------------------------------------------------------
const SKILL_ALIASES = {
  javascript: ['js', 'javascript', 'ecmascript', 'vanilla js'], react: ['react', 'reactjs', 'react.js'],
  expo: ['react native', 'expo', 'reactnative'], html5: ['html', 'html5'], css: ['css', 'css3'],
  nodedotjs: ['node', 'nodejs', 'node.js'], openjdk: ['java'], springboot: ['spring', 'spring boot', 'springboot'],
  postgresql: ['postgres', 'postgresql', 'psql'], mysql: ['mysql', 'sql'], swift: ['swift', 'ios', 'swiftui'],
  kotlin: ['kotlin', 'android'], jetpackcompose: ['jetpack', 'jetpack compose', 'compose'], python: ['python'],
  git: ['git'], github: ['github'], 'adobe-photoshop': ['photoshop'], 'adobe-illustrator': ['illustrator'],
  'adobe-lightroom': ['lightroom'], cisco: ['cisco', 'packet tracer', 'networking'], apachekafka: ['kafka'],
};
const OTHER_TECH = ['typescript', 'vue', 'vue.js', 'angular', 'svelte', 'next.js', 'nextjs', 'nuxt', 'laravel', 'django', 'flask',
  'ruby', 'rails', 'golang', 'rust', 'c#', 'csharp', '.net', 'dotnet', 'c++', 'cpp', 'flutter', 'dart', 'unity', 'unreal',
  'aws', 'azure', 'gcp', 'google cloud', 'docker', 'kubernetes', 'mongodb', 'mongo', 'redis', 'graphql', 'tailwind',
  'bootstrap', 'sass', 'jquery', 'wordpress', 'shopify', 'webflow', 'blender', 'premiere', 'after effects', 'canva',
  'tensorflow', 'pytorch', 'pandas', 'power bi', 'tableau', 'salesforce', 'matlab', 'scala', 'elixir', 'solidity',
  'blockchain', 'web3', 'supabase', 'prisma', 'express', 'nestjs', 'three.js', 'threejs', 'webgl', 'jest', 'cypress',
  'selenium', 'xamarin', 'ionic', 'electron', 'unity3d', 'c language', 'assembly', 'cobol', 'perl', 'haskell'];
const GENERIC = new Set(('system systems app apps application project website web mobile platform management monitoring the and for ' +
  'with university student students council collegiate office department society philippine philippines province ' +
  'studios studio inc club commission election information technology staff support manager media social head ' +
  'communications internal affairs vice').split(' '));
const TECH_LABEL = { typescript: 'TypeScript', vue: 'Vue', 'vue.js': 'Vue', nextjs: 'Next.js', 'next.js': 'Next.js', 'c#': 'C#',
  csharp: 'C#', '.net': '.NET', dotnet: '.NET', 'c++': 'C++', cpp: 'C++', aws: 'AWS', gcp: 'Google Cloud', graphql: 'GraphQL',
  mongodb: 'MongoDB', mongo: 'MongoDB', 'power bi': 'Power BI', threejs: 'Three.js', 'three.js': 'Three.js', webgl: 'WebGL', nestjs: 'NestJS' };
const techName = (t) => TECH_LABEL[t] || t.replace(/(^|\s)\S/g, (m) => m.toUpperCase());

const DEFAULT_ASSISTANT = { enabled: true, name: 'DAR', greeting: '', about: '', education: '', location: '', email: '',
  links: [], availability: '', process: [], principles: '', faq: [], endpoint: '' };

function buildKnowledge(c) {
  c = c && typeof c === 'object' ? c : {};
  const a = { ...DEFAULT_ASSISTANT, ...(c.assistant || {}) };
  const b = c.basics || {};
  const person = 'Daryll';
  const projects = (c.projects || []).filter((p) => p && p.title).map((p, i) => {
    const words = norm(p.title).split(' ').filter((w) => w.length >= 4 && !GENERIC.has(w));
    if (/capstone/i.test(`${p.outcome} ${p.case?.client || ''}`)) words.push('capstone');
    return { ...p, num: `W.${String(i + 1).padStart(2, '0')}`, words };
  });
  const skills = (c.skills || []).filter((s) => s && s.name).map((s) => {
    const al = new Set([norm(s.name), norm(s.name).replace(/[^a-z0-9+#]/g, '')]);
    (SKILL_ALIASES[s.logo] || []).forEach((x) => al.add(x));
    if (/prototyping/i.test(s.name)) { al.clear(); al.add('prototyping'); al.add('prototype'); al.add('figma prototyping'); }
    return { ...s, aliases: [...al].filter((x) => x.length >= 2) };
  });
  const experience = (c.experience || []).filter((e) => e && e.title).map((e) => ({
    ...e, words: norm(e.org).split(' ').filter((w) => w.length >= 4 && !GENERIC.has(w) && w !== 'mseuf'),
  }));
  const fact = (label) => ((b.facts || []).find((f) => norm(f.label) === norm(label)) || {}).value || '';
  const endpoint = /^https:\/\/[^\s"'<>\\]+$/i.test(String(a.endpoint || '')) ? a.endpoint : '';
  const faq = (a.faq || []).filter((f) => f && f.a).map((f) => ({
    ...f, kws: String(f.keywords || '').split(',').map((k) => norm(k)).filter(Boolean),
  }));
  const proc = (a.process || []).map((s) => {
    const m = String(s).split(/\s+[—–-]\s+/);
    return m.length > 1 ? { title: m[0], text: m.slice(1).join(' — ') } : { title: '', text: String(s) };
  });
  return {
    a, person, name: clip(a.name || 'DAR', 16), enabled: a.enabled !== false, endpoint,
    role: b.role || b.now || '', org: b.org || '', orgUrl: safeUrl(b.orgUrl), status: b.status || '',
    email: /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(a.email || '') ? a.email : '',
    links: (a.links || []).filter((l) => l && l.label && safeUrl(l.url)),
    location: a.location || fact('Origin'), offHours: fact('Off-hours'), facts: b.facts || [],
    projects, skills, experience, process: proc, faq,
    creds: c.credentials || {}, references: (c.references || []).filter((r) => r && r.text),
    resume: 'images/Resume.pdf',
  };
}

// Where each topic lives on the site (for the "REF →" buttons).
const REFS = {
  work: ['index.html', '01 · Selected work'], skills: ['index.html', '02 · Capabilities'],
  certs: ['index.html', '03 · Credentials'], refs: ['index.html', '04 · References'],
  process: ['index.html', '05 · How I work'], principles: ['index.html', '06 · Principles'],
  contact: ['index.html', 'Contact'], intro: ['about.html', 'A1 · Introduction'],
  education: ['about.html', 'A2 · Education'], profile: ['about.html', 'A3 · Profile & skills'],
  experience: ['about.html', 'A4 · Experience'],
};

// ---------------------------------------------------------------------------
// Intents — keyword weights + phrase patterns (questions are normalised first)
// ---------------------------------------------------------------------------
const INTENTS = [
  { id: 'bot', w: {}, p: [[/\b(who|what) are you\b/, 5], [/\bare you (an? )?(ai|bot|robot|human|real|person|chatgpt|gpt|claude)\b/, 6],
    [/\bwhat can (you|i) (do|ask)\b/, 6], [/^(help|menu|options|start|commands)$/, 6], [/\byour name\b/, 5]] },
  { id: 'greet', w: { hi: 2, hello: 2, hey: 2, hiya: 2, kumusta: 2, kamusta: 2, musta: 2, yo: 2, sup: 2, greeting: 2, howdy: 2, hallo: 2 },
    p: [[/\bgood (morning|afternoon|evening|day)\b/, 2]] },
  { id: 'thanks', w: { thanks: 3, thank: 3, salamat: 3, ty: 2, thx: 3, appreciate: 3 }, p: [] },
  { id: 'bye', w: { bye: 3, goodbye: 3, cya: 3, paalam: 3 }, p: [[/\bsee (you|ya)\b/, 3]] },
  { id: 'about', w: { who: 2, background: 2, introduce: 3, introduction: 3, summary: 2, bio: 3, overview: 2, himself: 2, yourself: 2 },
    p: [[/\bwho is\b/, 3], [/\btell me about (him|daryll|yourself|you)\b/, 5], [/\b(about|describe) (him|daryll)\b/, 3], [/^(daryll|daryll celestial|dar)$/, 4]] },
  { id: 'now', w: { current: 3, currently: 3, now: 2, job: 3, employ: 3, employer: 3, employment: 3, company: 3, intern: 3,
    internship: 4, position: 2, occupation: 3, doing: 1, present: 2 },
    p: [[/\bwhere (does|is|do) (he|daryll|you) (work|working|employed|intern)/, 6], [/\bwhat (does|do) (he|daryll|you) do\b/, 4],
      [/\b(current|present) (job|role|work|position|company)\b/, 5], [/\bwhat(s| is) (he|daryll) (doing|up to)\b/, 5]] },
  { id: 'hire', w: { hire: 4, hiring: 4, available: 3, availability: 4, freelance: 4, freelancer: 4, freelancing: 4, commission: 3,
    contract: 2, recruit: 3, recruiter: 3, opportunity: 3, collaborate: 3, collaboration: 3, client: 2, services: 3, service: 2 },
    p: [[/\bwork with (him|daryll|you)\b/, 5], [/\b(can|could|would|will) (he|daryll|you) (build|make|create|design|develop|do)\b/, 5],
      [/\b(build|make|create|design|develop) (me|us|my|our)\b/, 5], [/\bopen (to|for) (work|job|jobs|offers?|projects?|commissions?)\b/, 5],
      [/\blooking for (a )?(job|work|developer|dev|designer)\b/, 3]] },
  { id: 'price', w: { price: 4, pricing: 4, cost: 4, rate: 3, fee: 4, charge: 3, budget: 3, quote: 3, quotation: 3, expensive: 3,
    cheap: 3, afford: 3, payment: 3 }, p: [[/\bhow much\b/, 4]] },
  { id: 'process', w: { process: 4, workflow: 4, step: 2, approach: 3, method: 3, methodology: 3, timeline: 2, delivery: 2, handover: 3 },
    p: [[/\bhow (does|do|would) (he|daryll|you) work\b/, 6], [/\bwhat happens (after|next|first)\b/, 3], [/\bget started\b/, 3]] },
  { id: 'contact', w: { contact: 4, email: 4, mail: 3, gmail: 4, reach: 3, message: 2, talk: 2, connect: 2, inquire: 3, inquiry: 3, dm: 2 },
    p: [[/\bget in touch\b/, 5], [/\bhow (can|do|should) i (reach|contact|talk|message|email)\b/, 6]] },
  { id: 'social', w: { github: 3, linkedin: 4, instagram: 4, ig: 3, social: 3, socials: 3, twitter: 2, facebook: 2, link: 2, handle: 2 }, p: [] },
  { id: 'resume', w: { resume: 5, cv: 5, curriculum: 4, vitae: 4 }, p: [] },
  { id: 'projects', w: { project: 3, portfolio: 2, built: 2, made: 1, work: 1, case: 2, app: 1, showcase: 3, best: 1, featured: 2,
    proudest: 3, demo: 2, example: 2, sample: 2 },
    p: [[/\b(his|your) (work|works)\b/, 3], [/\bwhat (has|have|did) (he|daryll|you) (built|build|made|make|create|created|done)\b/, 6],
      [/\bcase stud(y|ies)\b/, 4], [/\b(best|top|favou?rite) (work|project)\b/, 5], [/\bthis project\b/, 4]] },
  { id: 'builds', w: { mobile: 3, android: 2, ios: 2, frontend: 3, backend: 3, fullstack: 3, apps: 1, web: 1 },
    p: [[/\bfull ?stack\b/, 4], [/\b(front|back) ?end\b/, 4], [/\b(make|makes|build|builds|develop|develops|do|does) (mobile|web|android|ios)\b/, 5],
      [/\bwhat (kind|type|sort) of (apps?|work|projects?|things)\b/, 5]] },
  { id: 'skills', w: { skill: 4, stack: 4, tech: 3, technology: 3, language: 3, tool: 2, framework: 3, proficient: 3, expertise: 3,
    expert: 2, strength: 3, capable: 2, capability: 3, programming: 3, coding: 2 },
    p: [[/\bgood at\b/, 3], [/\btech stack\b/, 5], [/\bwhat (languages|tools|tech|frameworks)\b/, 5]] },
  { id: 'experience', w: { experience: 4, leadership: 4, leader: 3, led: 2, roles: 3, organization: 3, org: 2, history: 2, worked: 2,
    positions: 3, council: 2, officer: 2, volunteer: 2, extracurricular: 3 },
    p: [[/\bwork experience\b/, 6], [/\bwhere (has|did) (he|daryll|you) work(ed)?\b/, 6]] },
  { id: 'education', w: { school: 4, university: 4, college: 4, study: 2, studying: 3, student: 3, degree: 4, course: 3, major: 3,
    education: 4, graduate: 3, graduation: 3, mseuf: 4, enverga: 4, gpa: 3, grade: 3, honor: 3, scholar: 3, dean: 3, bsit: 4 },
    p: [[/\bwhat (year|course)\b/, 3], [/\bwhen (does|will|is) (he|daryll|you) graduat/, 6], [/\bwhere (does|did) (he|daryll|you) stud/, 6]] },
  { id: 'creds', w: { certificate: 4, certification: 4, cert: 4, credential: 4, award: 4, achievement: 4, recognition: 3,
    bootcamp: 4, training: 3, won: 3, prize: 3, accomplishment: 3 }, p: [] },
  { id: 'refs', w: { reference: 4, testimonial: 4, recommendation: 4, recommend: 3, review: 3, vouch: 3, feedback: 2 },
    p: [[/\b(what|how) do (people|others|clients|teachers|colleagues) (say|think)\b/, 6], [/\bsay(s)? about (him|daryll)\b/, 5]] },
  { id: 'location', w: { based: 3, located: 3, location: 4, country: 3, city: 2, philippines: 3, timezone: 4, remote: 3, onsite: 3,
    relocate: 3, where: 1 },
    p: [[/\bwhere (is|does) (he|daryll|you) (from|based|located)\b/, 6], [/\btime ?zone\b/, 5]] },
  { id: 'principles', w: { principle: 4, values: 3, philosophy: 4, believe: 2, belief: 3, ai: 3, chatgpt: 3, copilot: 3,
    transparency: 3, quality: 2 }, p: [[/\b(use|uses|using) (ai|chatgpt|copilot)\b/, 5]] },
  { id: 'hobbies', w: { hobby: 4, hobbie: 4, fun: 2, interest: 3, passion: 3, photography: 4, photographer: 4, photo: 2, camera: 3,
    designer: 3, design: 3, graphic: 3, weekend: 2 },
    p: [[/\bfree time\b/, 5], [/\boff hours\b/, 5], [/\boutside (of )?(work|coding|school)\b/, 5]] },
  { id: 'site', w: {}, p: [[/\b(this|the|your) (website|site|portfolio|page)\b/, 3], [/\bhow (was|is) (this|the|it|your) (site |website )?(made|built|coded|created)\b/, 6],
    [/\bwho (made|built|designed|coded) (this|the site|the website|you)\b/, 6]] },
  { id: 'more', w: { more: 2, elaborate: 3, detail: 2, else: 2, expand: 3 },
    p: [[/^(and|so|ok|okay|go on|more|then|continue)$/, 3], [/\btell me more\b/, 5], [/\bwhat else\b/, 4]] },
];
for (const it of INTENTS) it.ws = Object.entries(it.w).map(([k, v]) => [stem(k), v]);

const SKILL_VERBS = /\b(know|knows|use|uses|used|using|familiar|experience|experienced|skilled|proficient|level|work with|works with|worked with|good (at|with)|can (he|you)|does (he|daryll)|do you|is (he|daryll))\b/;

// ---------------------------------------------------------------------------
// The brain
// ---------------------------------------------------------------------------
let K = null;
let ctx = SS.get('ctx', {});

function scoreIntents(q, tokens) {
  return INTENTS.map((it) => {
    let s = 0;
    for (const [k, v] of it.ws) if (tokens.some((t) => near(t, k))) s += v;
    for (const [re, v] of it.p) if (re.test(q)) s += v;
    return { id: it.id, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
}

function findEntities(q, tokens) {
  const ent = { projects: [], skills: [], unknown: [], exp: [] };
  let rest = ' ' + q + ' ';
  const al = [];
  for (const s of K.skills) for (const a of s.aliases) al.push([a, s]);
  al.sort((x, y) => y[0].length - x[0].length);
  for (const [a, s] of al) {
    if (hasPhrase(rest.trim(), a)) {
      if (!ent.skills.includes(s)) ent.skills.push(s);
      rest = rest.replace(new RegExp('(\\s)' + esc(a) + '(?=\\s)', 'g'), '$1');
    }
  }
  for (const t of OTHER_TECH) if (hasPhrase(rest.trim(), t) && !ent.unknown.includes(techName(t))) ent.unknown.push(techName(t));
  for (const p of K.projects) if (p.words.some((w) => tokens.some((t) => near(t, w)))) ent.projects.push(p);
  if (/\bthis project\b/.test(q)) { const cur = K.projects.find((p) => (p.case?.file || '').toLowerCase() === PAGE); if (cur && !ent.projects.includes(cur)) ent.projects.push(cur); }
  for (const e of K.experience) if (e.words.some((w) => tokens.some((t) => near(t, w)))) ent.exp.push(e);
  return ent;
}

function faqMatch(q, tokens) {
  let best = null, top = 0;
  for (const f of K.faq) {
    let s = 0;
    for (const k of f.kws) {
      if (k.includes(' ') ? hasPhrase(q, k) : tokens.some((t) => near(t, stem(k)))) s += 3;
    }
    if (norm(f.q) === q) s += 10;
    if (s > top) { top = s; best = f; }
  }
  return top >= 3 ? { f: best, s: top } : null;
}

/** Turn a question into an answer object: { t:[paragraphs], cards:[], refs:[], chips:[] } */
function answer(raw) {
  const lower = String(raw).toLowerCase();
  if (GUARD.inject.test(lower)) return decline('inject');
  if (GUARD.abuse.test(lower)) return decline('abuse');
  const q = norm(raw);
  if (!q) return decline('empty');
  if (GUARD.privacy.some((re) => re.test(q))) {
    // "When is Jose Rizal's birthday?" is about someone else → off-topic, not private.
    return aboutSomeoneElse(q) ? decline('offtopic', true) : decline('private');
  }
  const words = q.split(' ');
  const tokens = [...new Set([...words.map(stem), ...words.filter((w) => w.length >= 5)])];
  const mentionsHim = GUARD.aboutHim.test(q) || /\b(this project|project|portfolio|resume|cv|case study)\b/.test(q);
  if (!mentionsHim && (GUARD.general.test(q) || GUARD.task.test(q) || GUARD.math.test(q))) return decline('offtopic', true);

  const scores = scoreIntents(q, tokens);
  const ent = findEntities(q, tokens);
  const faq = faqMatch(q, tokens);
  const top = scores[0] || { id: null, s: 0 };
  const sc = (id) => (scores.find((x) => x.id === id) || { s: 0 }).s;

  if (faq && faq.s >= top.s) return remember({ t: [faq.f.a], chips: chipsFor('about') }, { intent: 'faq' });

  // Entities first: a named project / organisation / technology.
  if (ent.projects.length && !['hire', 'price', 'contact'].includes(top.id)) return projectDetail(ent.projects[0], /\b(summari[sz]e|summary|overview|explain|more about)\b/.test(q));
  if (ent.exp.length && top.s < 5) return expDetail(ent.exp[0]);
  const githubOnly = ent.skills.length && ent.skills.every((s) => /^github$/i.test(s.name)) && sc('social') && !SKILL_VERBS.test(q);
  if ((ent.skills.length || ent.unknown.length) && !githubOnly
      && (SKILL_VERBS.test(q) || sc('skills') || words.length <= 4 || ent.unknown.length) && top.s < 6) {
    return skillCheck(ent.skills, ent.unknown);
  }

  if (top.s < 2) {
    if (ent.skills.length) return skillCheck(ent.skills, []);
    if (!mentionsHim && looksGarbled(words)) return decline('garbled');
    return mentionsHim ? decline('unknown') : decline('offtopic');
  }

  // Two clearly different topics in one question → answer both.
  const second = scores[1];
  const pairable = (id) => !['greet', 'thanks', 'bye', 'more', 'bot'].includes(id);
  const one = run(top.id, q);
  const overlap = [top.id, second && second.id].sort().join() === 'builds,skills';
  if (second && !overlap && second.s >= 3 && second.s >= top.s * 0.75 && pairable(top.id) && pairable(second.id)) {
    const two = run(second.id, q);
    return remember({
      t: [...one.t, ...two.t], cards: [...(one.cards || []), ...(two.cards || [])].slice(0, 2),
      refs: [...new Set([...(one.refs || []), ...(two.refs || [])])].slice(0, 2), chips: two.chips || one.chips,
    }, { intent: second.id });
  }
  return one;
}

// Privacy words matched, but is the question about Daryll? If, once the
// privacy words and filler are removed, other content words are left
// (a name, "the earth", "a developer"...) and he isn't mentioned, it's
// about someone or something else.
const FILLER = new Set(('what whats when where which who whom whose why how is are was were be been do does did '
  + 'can could would will shall should may might must the a an of to in on at for from by with about and or '
  + 'i me my you your yours u ur we us our it its this that there here s please pls tell know give get share '
  + 'say said exactly real full current actual just really any some like ok okay hi hey dar').split(' '));
function aboutSomeoneElse(q) {
  if (GUARD.aboutHim.test(q)) return false;
  const rel = q.match(/\b(?:is|are) ((?:[a-z]+ ){1,3})(?:single|married|taken|dating|in a relationship)\b/);
  if (rel && rel[1].trim().split(' ').some((w) => w.length >= 3 && !FILLER.has(w))) return true;
  let rest = q;
  for (const re of GUARD.privacy) rest = rest.replace(new RegExp(re.source, 'g'), ' ');
  return rest.split(/\s+/).some((w) => w.length >= 3 && !FILLER.has(w));
}

// Spam: links, one character hammered ("!!!!!!!!"), one word repeated
// ("buy buy buy buy buy"), or mostly symbols. Declined without the AI.
function looksSpammy(text) {
  const t = String(text);
  if (/(https?:\/\/|www\.)\S+/i.test(t)) return true;
  if (/(.)\1{14,}/.test(t)) return true;
  if (/\b(\w+)\b(?:\W+\1\b){4,}/i.test(t)) return true;
  const letters = (t.match(/\p{L}/gu) || []).length;
  return t.length >= 12 && letters / t.length < 0.35;
}

// Keyboard mashes like "dksajhdkja" or "asdf qwer": every word looks unreadable.
function looksGarbled(words) {
  const ws = words.filter((w) => /[a-z]/.test(w));
  if (!ws.length) return true;
  return ws.every((w) => w.length >= 3 && (
    !/[aeiouy]/.test(w)                          // no vowels at all
    || /[^aeiouy\d]{5,}/.test(w)                  // 5+ consonants in a row
    || /(.)\1{3,}/.test(w)                         // aaaa
    || /(asdf|qwer|zxcv|hjkl|jkl;|uiop|sdfg|fghj)/.test(w)
  ));
}

function run(id, q) {
  const fn = ANSWERS[id];
  return fn ? fn(q) : decline('unknown');
}

function remember(ans, c) {
  ctx = { ...c };
  SS.set('ctx', ctx);
  return ans;
}

function decline(kind, sure = false) {
  const N = K ? K.person : 'Daryll';
  const mail = K && K.email ? ` You can ask him directly at ${K.email}.` : '';
  const T = {
    inject: [`I can't do that. I only answer questions about ${N} — his work, skills, experience and how to reach him.`],
    abuse: [`Let's keep it friendly. I'm happy to answer questions about ${N}'s work.`],
    private: [`That's personal, so I'll leave it to ${N} himself.${mail} I can tell you about his work, skills, experience or education.`],
    spam: [`That looks like spam, so I'll skip it. Ask me something about ${N} — his work, skills or how to reach him.`],
    burst: ['Whoa, that\'s a lot of messages at once. Give me about 20 seconds, then ask again.'],
    garbled: [`Hmm, I couldn't make that one out — maybe a typo? Ask me anything about ${N}, or tap one of these:`],
    offtopic: [`That's outside what I can help with — I only answer questions about ${N}: his work, skills, experience, and how to reach him. Try one of these:`],
    unknown: [`I don't have that in my notes.${mail || ` Try asking about his projects, skills or experience.`}`],
    empty: [`Ask me anything about ${N} — his projects, skills, experience or how to reach him.`],
    limit: [`That's a lot of questions — ${N} would be glad to answer the rest himself.${mail}`],
    slow: ['One at a time, please — give me a second.'],
    load: [`I couldn't load my notes just now.${mail || ' Please try again in a moment.'}`],
  };
  return { t: T[kind] || T.unknown, chips: kind === 'abuse' || kind === 'inject' ? [] : DEFAULT_CHIPS(), cards: kind === 'private' && K && K.email ? [contactCard(true)] : [], tone: 'guard', kind: sure ? kind + '!' : kind };
}

const DEFAULT_CHIPS = () => {
  const cur = K && K.projects.find((p) => (p.case?.file || '').toLowerCase() === PAGE);
  return cur ? ['Summarize this project', "What's his tech stack?", 'How can I hire him?']
    : ["What's he doing now?", 'Show me his best project', "What's his tech stack?", 'How can I hire him?'];
};
function chipsFor(id) {
  const prof = K.skills.find((s) => s.level === 'proficient');
  const map = {
    about: ["What's he doing now?", 'Show me his projects', 'Where does he study?'],
    now: ['Show his experience', "What's his tech stack?", 'How can I hire him?'],
    hire: ['How much does it cost?', 'How does he work?', 'Get his resume'],
    price: ['How does he work?', 'How do I contact him?'],
    process: ['How much does it cost?', 'How do I contact him?'],
    contact: ['Get his resume', 'How does he work?'],
    skills: [prof ? `Does he know ${prof.name}?` : 'Show me his projects', 'Show me his projects', 'Any certifications?'],
    experience: ["What's he doing now?", 'Where does he study?', 'Any awards?'],
    education: ['Any awards?', 'Show his experience'],
    creds: ['Show me his projects', 'Where does he study?'],
    project: ['Tell me more', "What's his tech stack?", 'How can I hire him?'],
    refs: ['Show his experience', 'How can I hire him?'],
  };
  return map[id] || DEFAULT_CHIPS();
}

// ---- card builders (data only; rendered later) ----
const contactCard = (compact) => ({ type: 'contact', email: K.email, links: compact ? [] : K.links });
const projCard = (p) => ({
  type: 'project', num: p.num, title: p.title, role: p.role, outcome: p.outcome, photo: p.photo,
  stats: (p.case?.stats || []).slice(0, 3),
  links: [p.case?.file && (p.case.file.toLowerCase() !== PAGE) && { label: 'Case study', url: p.case.file },
    p.live && { label: 'Live', url: p.live, ext: true }, p.code && { label: 'Code', url: p.code, ext: true }].filter(Boolean),
});
const roleLine = () => (K.org && K.role ? `works at ${K.org} as ${K.role}` : K.role ? `works as ${K.role}` : '');

function projectDetail(p, more) {
  const N = K.person;
  if (more) {
    const k = p.case || {};
    const t = [k.summary ? (/\b(I|my|me)\b/.test(k.summary) ? `In his words: “${k.summary}”` : k.summary) : (p.desc || `${p.title} is one of ${N}'s projects.`)];
    const meta = [k.timeline && `Timeline: ${k.timeline}`, k.client && `For: ${k.client}`, k.year && `Year: ${k.year}`].filter(Boolean);
    if (meta.length) t.push(meta.join(' · ') + '.');
    return remember({ t, cards: k.file ? [{ type: 'links', links: projCard(p).links }] : [], refs: ['work'], chips: chipsFor('project').slice(1) }, { intent: 'project', project: p.title, deep: true });
  }
  const t = [`**${p.title}** — ${p.desc || p.outcome || ''}`.replace(/ — $/, '')];
  const bits = [p.role && `His role: ${p.role}.`, p.stack && `Built with ${p.stack.split(/\s*·\s*/).join(', ')}.`].filter(Boolean);
  if (bits.length) t.push(bits.join(' '));
  if (p.outcome && p.desc) t.push(`Result: ${p.outcome}`);
  return remember({ t, cards: [projCard(p)], refs: (p.case?.file || '').toLowerCase() === PAGE ? [] : ['work'], chips: chipsFor('project') },
    { intent: 'project', project: p.title });
}

function expDetail(e) {
  if (K.org && isNow(e.when) && norm(e.org).includes(norm(K.org).split(' ').slice(0, 2).join(' '))) return ANSWERS.now();
  const t = [`**${e.title}**${e.org ? ' at ' + e.org : ''}${e.when ? ` (${nowWord(e.when)})` : ''}.`];
  const bl = (e.bullets || []).filter(Boolean);
  if (bl.length) t.push(bl.every((x) => !/[.!?]$/.test(x) && x.split(' ').length <= 4)
    ? `Focus: ${bl.join(' · ')}.` : bl.map((x) => (/[.!?]$/.test(x) ? x : x + '.')).join(' '));
  return remember({ t, refs: ['experience'], chips: chipsFor('experience') }, { intent: 'experience' });
}

const LEVEL = { proficient: 'proficient', working: 'working', exposure: 'exposure' };
function skillCheck(known, unknown) {
  const N = K.person, t = [];
  const usedIn = (s) => K.projects.filter((p) => s.aliases.some((a) => hasPhrase(norm(p.stack), a))).map((p) => p.title);
  for (const s of known.slice(0, 4)) {
    const lv = LEVEL[s.level];
    const proj = usedIn(s);
    let line = lv === 'proficient' ? `Yes — **${s.name}** is one of his proficient tools.`
      : lv === 'working' ? `Yes — he works with **${s.name}** at a working level: used in real projects, still growing.`
      : lv === 'exposure' ? `He has some exposure to **${s.name}**, but it isn't a core skill yet.`
      : `Yes — **${s.name}** is part of his ${s.home === 'design' ? 'design & photography' : 'development'} toolkit.`;
    if (proj.length) line += ` He used it in ${listify(proj)}.`;
    t.push(line);
  }
  if (unknown.length) {
    t.push(`${listify(unknown.map((u) => `**${u}**`))} ${unknown.length > 1 ? "aren't" : "isn't"} on ${N}'s skills list, so I won't claim he knows ${unknown.length > 1 ? 'them' : 'it'}.${K.email ? ` If it matters for your project, ask him at ${K.email}.` : ''}`);
  }
  return remember({ t, cards: unknown.length && !known.length ? [skillsCard()] : [], refs: [PAGE === 'about.html' ? 'profile' : 'skills'],
    chips: ['Show me his projects', 'Show all his skills', 'How can I hire him?'] }, { intent: 'skills' });
}

function skillsCard() {
  const by = (fn) => K.skills.filter(fn).map((s) => s.name);
  const groups = [
    ['Proficient', 3, by((s) => s.level === 'proficient')],
    ['Working', 2, by((s) => s.level === 'working')],
    ['Exposure', 1, by((s) => s.level === 'exposure')],
    ['Also uses', 0, by((s) => !s.level && s.home === 'dev')],
    ['Design & photo', 0, by((s) => !s.level && s.home === 'design')],
  ].filter((g) => g[2].length);
  return { type: 'skills', groups };
}

const ANSWERS = {
  bot: () => remember({ t: [`I'm ${K.name}, the assistant built into ${K.person}'s portfolio. I answer from what's on this site only — his work, skills, experience, education, and how to reach him.`,
    K.endpoint ? 'I\'m not a general chatbot, and I stay on the topic of Daryll.' : 'I\'m not a general chatbot — I run entirely in your browser, and nothing you type is sent anywhere.'], chips: DEFAULT_CHIPS() }, { intent: 'bot' }),
  greet: () => remember({ t: [K.a.greeting || `Hi! I'm ${K.name}. Ask me about ${K.person}'s work, skills, experience, or how to reach him.`], chips: DEFAULT_CHIPS() }, { intent: 'greet' }),
  thanks: () => remember({ t: [`Anytime! Anything else you'd like to know about ${K.person}?`], chips: DEFAULT_CHIPS() }, { intent: 'thanks' }),
  bye: () => remember({ t: [`Thanks for stopping by!${K.email ? ` If you'd like to work with ${K.person}, his email is ${K.email}.` : ''}`], chips: [] }, { intent: 'bye' }),
  about: () => {
    const t = [K.a.about || `${K.person} Celestial builds web and mobile applications.`];
    if (roleLine()) t.push(`Right now he ${roleLine()}.`);
    return remember({ t, refs: ['intro'], chips: chipsFor('about') }, { intent: 'about' });
  },
  now: () => {
    const N = K.person, t = [];
    if (K.role || K.org) t.push(K.org ? `${N} currently works at **${K.org}**${K.role ? ` as **${K.role}**` : ''}.` : `${N} currently works as **${K.role}**.`);
    const here = K.experience.find((e) => K.org && norm(e.org).includes(norm(K.org).split(' ').slice(0, 2).join(' ')));
    const fresh = here ? (here.bullets || []).filter((x) => !norm(K.role).includes(norm(x))) : [];
    if (fresh.length) t.push(`His focus there: ${listify(fresh)}${/[.!?]$/.test(fresh[fresh.length - 1]) ? '' : '.'}`);
    const others = K.experience.filter((e) => isNow(e.when) && e !== here);
    if (others.length) t.push(`Alongside that, he's also ${listify(others.map((e) => `${e.title}${e.org ? ' at ' + e.org : ''}`))}.`);
    if (!t.length) t.push(`${N} is a BS Information Technology student building web and mobile apps.`);
    const cards = others.length ? [{ type: 'rows', title: 'Current roles', rows: [here || { title: K.role, org: K.org, when: 'Now' }, ...others].map((e) => ({ title: e.title, sub: e.org, when: nowWord(e.when) })) }] : [];
    return remember({ t, cards, refs: ['experience'], chips: chipsFor('now') }, { intent: 'now' });
  },
  hire: () => {
    const t = [K.a.availability || `${K.person} is open to freelance projects and opportunities.`];
    if (K.process.length) t.push(`It starts with a quick chat about what you need; then he sends a simple scope with the timeline and one fixed price.`);
    if (K.email) t.push(`The fastest way to start is email: ${K.email}.`);
    return remember({ t, cards: [contactCard()], refs: ['process'], chips: chipsFor('hire') }, { intent: 'hire' });
  },
  price: () => remember({ t: [`${K.person} quotes **one fixed price per project**, after a quick chat about what you need — so it depends on the scope.`,
    K.email ? `Send a short description of your project to ${K.email} and he'll reply with a scope, a timeline and a price.` : ''].filter(Boolean),
    refs: ['process'], chips: chipsFor('price') }, { intent: 'price' }),
  process: () => K.process.length
    ? remember({ t: [`Here's how a project with ${K.person} runs:`], cards: [{ type: 'steps', steps: K.process }], refs: ['process'], chips: chipsFor('process') }, { intent: 'process' })
    : decline('unknown'),
  contact: () => K.email || K.links.length
    ? remember({ t: [K.email ? `Email is the fastest way to reach ${K.person}: ${K.email}.` : `Here's where to find ${K.person}:`], cards: [contactCard()], refs: ['contact'], chips: chipsFor('contact') }, { intent: 'contact' })
    : decline('unknown'),
  social: (q) => {
    const pick = K.links.filter((l) => hasPhrase(q, norm(l.label)) || (q.includes('ig') && /instagram/i.test(l.label)));
    const links = pick.length ? pick : K.links;
    if (!links.length) return decline('unknown');
    return remember({ t: [pick.length === 1 ? `Here's ${K.person}'s ${pick[0].label}:` : `Here's where to find ${K.person} online:`],
      cards: [{ type: 'links', links: links.map((l) => ({ label: l.label, url: l.url, ext: true })) }], chips: chipsFor('contact') }, { intent: 'social' });
  },
  resume: () => remember({ t: [`Here's ${K.person}'s resume (PDF):`], cards: [{ type: 'links', links: [{ label: 'Open resume', url: K.resume, ext: true }] }], chips: ['How can I hire him?', 'Show his experience'] }, { intent: 'resume' }),
  projects: (q) => {
    if (!K.projects.length) return decline('unknown');
    const cur = K.projects.find((p) => (p.case?.file || '').toLowerCase() === PAGE);
    if (cur && /\bthis project\b|\bsummari/.test(q)) return projectDetail(cur, true);
    if (K.projects.length === 1 || /\b(best|top|favou?rite|proudest|featured|flagship)\b/.test(q)) {
      const p = K.projects[0];
      const ans = projectDetail(p);
      if (K.projects.length > 1) ans.t.unshift(`His featured project is ${p.title}.`);
      return ans;
    }
    return remember({ t: [`${K.person} has ${K.projects.length} projects in his portfolio. Ask me about any of them by name.`],
      cards: [{ type: 'rows', title: 'Selected work', rows: K.projects.map((p) => ({ title: p.title, sub: p.outcome || p.role, when: p.num, url: p.case?.file || p.live })) }],
      refs: ['work'], chips: K.projects.slice(0, 3).map((p) => `Tell me about ${p.title}`) }, { intent: 'projects' });
  },
  builds: (q) => {
    const pick = (logos) => K.skills.filter((s) => logos.includes(s.logo)).map((s) => s.name);
    const mobile = pick(['expo', 'swift', 'kotlin', 'jetpackcompose']), web = pick(['javascript', 'react', 'vite', 'html5', 'css']),
      back = pick(['springboot', 'nodedotjs', 'php', 'postgresql', 'mysql', 'firebase']);
    const t = [`${/^(does|is|can|do|has|could|would)\b/.test(q || '') ? 'Yes — ' : ''}${K.person} builds web and mobile apps, front end to back end.`];
    if (mobile.length) t.push(`Mobile: ${listify(mobile)}.`);
    if (web.length) t.push(`Web: ${listify(web)}.${back.length ? ` Back end: ${listify(back)}.` : ''}`);
    const p = K.projects[0];
    if (p) t.push(`For a real example, see **${p.title}**.`);
    return remember({ t, cards: p ? [projCard(p)] : [], refs: [PAGE === 'about.html' ? 'profile' : 'skills'], chips: chipsFor('project') }, { intent: 'builds', project: p && p.title });
  },
  skills: () => {
    const prof = K.skills.filter((s) => s.level === 'proficient').map((s) => s.name);
    const t = prof.length ? [`${K.person}'s strongest tools are ${listify(prof.slice(0, 6))}. Here's the full picture:`] : [`Here are the tools ${K.person} works with:`];
    return remember({ t, cards: [skillsCard()], refs: [PAGE === 'about.html' ? 'profile' : 'skills'], chips: chipsFor('skills') }, { intent: 'skills' });
  },
  experience: () => {
    if (!K.experience.length) return decline('unknown');
    const key = K.experience.filter((e) => e.key);
    return remember({ t: [`${K.person} has ${K.experience.length} roles on record${key.length ? ` — ${key.length} of them flagged as key` : ''}. Here they are:`],
      cards: [{ type: 'rows', title: 'Experience', rows: K.experience.map((e) => ({ title: e.title, sub: e.org, when: nowWord(e.when), key: e.key })) }],
      refs: ['experience'], chips: chipsFor('experience') }, { intent: 'experience' });
  },
  education: () => K.a.education
    ? remember({ t: [K.a.education], refs: ['education'], chips: chipsFor('education') }, { intent: 'education' })
    : decline('unknown'),
  creds: () => {
    const f = K.creds.featured, list = K.creds.list || [];
    if (!f && !list.length) return decline('unknown');
    const t = [];
    if (f) t.push(`His top recognition: **${f.title}**${f.sub ? ` — ${f.sub}` : ''}.${f.text ? ' ' + f.text : ''}`);
    const rows = [f && { title: f.title, sub: f.label || f.sub, url: f.url, key: true }, ...list.map((r) => ({ title: r.title, sub: r.issuer, when: r.date, url: r.url }))].filter(Boolean);
    return remember({ t, cards: [{ type: 'rows', title: 'Credentials', rows, verify: true }], refs: ['certs'], chips: chipsFor('creds') }, { intent: 'creds' });
  },
  refs: () => {
    const r = K.references[0];
    if (!r) return remember({ t: [`There are no public references yet — ${K.person} can share them on request.`], chips: chipsFor('refs') }, { intent: 'refs' });
    return remember({ t: [`Here's what ${r.name} says about him:`], cards: [{ type: 'quote', text: r.text, name: r.name, role: r.role }], refs: ['refs'], chips: chipsFor('refs') }, { intent: 'refs' });
  },
  location: () => remember({ t: [`${K.person} is based in the ${K.location || 'Philippines'}${/philippines/i.test(K.location || 'Philippines') ? ' (Philippine Time, UTC+8)' : ''}.`,
    K.email ? `For remote or on-site arrangements, email him at ${K.email}.` : ''].filter(Boolean), chips: chipsFor('hire') }, { intent: 'location' }),
  principles: (q) => {
    if (!K.a.principles) return decline('unknown');
    const ai = /\b(ai|chatgpt|copilot|claude|gpt)\b/.test(q || '')
      ? K.a.principles.split(/(?<=[.!?])\s+/).filter((x) => /\bAI\b/.test(x)).join(' ').replace(/^And\s+/, '') : '';
    return remember({ t: [ai ? `Yes, openly. ${ai.charAt(0).toUpperCase() + ai.slice(1)}` : K.a.principles], refs: ['principles'],
      chips: ['How does he work?', 'Show me his projects'] }, { intent: 'principles' });
  },
  hobbies: (q) => {
    const design = K.skills.filter((s) => s.home === 'design' && !/prototyping/i.test(s.name)).map((s) => s.name);
    const t = [`${/^(does|is|can|do|has)\b/.test(q || '') ? 'Yes — b' : 'B'}esides development, ${K.person} does graphic design and photography${design.length ? ` — his tools there are ${listify(design)}` : ''}.`];
    if (K.offHours) t.push(`Off-hours, in his words: ${K.offHours}.`);
    return remember({ t, chips: ['Show me his projects', "What's his tech stack?"] }, { intent: 'hobbies' });
  },
  site: () => remember({ t: [`This site is hand-coded by ${K.person} in plain HTML, CSS and JavaScript — no frameworks, no build step — and hosted on GitHub Pages.`,
    K.endpoint ? 'I\'m part of it too.' : 'Even I run entirely in your browser.'], chips: DEFAULT_CHIPS() }, { intent: 'site' }),
  more: () => {
    const p = ctx.project && K.projects.find((x) => x.title === ctx.project);
    if (p && !ctx.deep) return projectDetail(p, true);
    if (ctx.intent === 'projects' && K.projects[0]) return projectDetail(K.projects[0]);
    if (ctx.intent === 'now' || ctx.intent === 'about') return ANSWERS.experience();
    if (ctx.intent === 'skills') return ANSWERS.projects('');
    if (ctx.intent === 'experience') return ANSWERS.education();
    return remember({ t: ['What would you like to know more about?'], chips: DEFAULT_CHIPS() }, { intent: 'more' });
  },
};

// Optional AI provider — only used when assistant.endpoint is set.
async function askRemote(question, past) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(K.endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ question, history: past.slice(-6), page: PAGE }),
    });
    if (!r.ok) throw new Error('proxy ' + r.status);
    const j = await r.json();
    const text = clip(j && j.answer, 1500);
    if (!text) throw new Error('empty');
    return { t: text.split(/\n{2,}/).slice(0, 6), chips: Array.isArray(j.chips) ? j.chips.slice(0, 3).map((c) => clip(c, 60)) : [] };
  } finally { clearTimeout(timer); }
}

// ---------------------------------------------------------------------------
// Mini particle sphere — a pocket version of the preloader's orb
// ---------------------------------------------------------------------------
const orbs = new Set();
let orbSpeed = 1, orbRaf = 0, orbColor = '#2D88FF', orbFrame = 0;
function makeOrb(size, n) {
  const c = h('canvas', { class: 'qa-orb', width: size * 2, height: size * 2, 'aria-hidden': 'true' });
  c.style.width = c.style.height = size + 'px';
  const pts = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), th = i * 2.399963;
    pts.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  const o = { c, g: c.getContext('2d'), pts, size, a: Math.random() * 6 };
  orbs.add(o);
  drawOrb(o);
  startOrbs();
  return c;
}
function drawOrb(o) {
  const { g, size, pts } = o, s = 2, R = size * 0.42, cx = size / 2;
  g.setTransform(s, 0, 0, s, 0, 0);
  g.clearRect(0, 0, size, size);
  g.fillStyle = orbColor;
  const ca = Math.cos(o.a), sa = Math.sin(o.a), tilt = 0.38, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (const [x, y, z] of pts) {
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
    const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
    const d = (z2 + 1) / 2;
    g.globalAlpha = 0.18 + d * 0.72;
    const r = (0.45 + d * 0.75) * (size / 40);
    g.beginPath(); g.arc(cx + x1 * R, cx + y2 * R, r, 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
function startOrbs() {
  if (REDUCE || orbRaf) return;
  const tick = () => {
    orbRaf = 0;
    if (D.hidden) return;
    if (++orbFrame % 45 === 1) orbColor = getComputedStyle(root).getPropertyValue('--qa-orb').trim() || orbColor;
    for (const o of orbs) {
      if (!o.c.isConnected) { orbs.delete(o); continue; }
      o.a += 0.008 * orbSpeed;
      drawOrb(o);
    }
    if (orbs.size) orbRaf = requestAnimationFrame(tick);
  };
  orbRaf = requestAnimationFrame(tick);
}
D.addEventListener('visibilitychange', () => { if (!D.hidden) startOrbs(); });

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
let root, launcher, panel, log, form, input, sendBtn, counter, hint, statusEl;
let open = false, busy = false, lastSend = 0, rendered = false;
const chat = SS.get('log', []);   // [{who:'me'|'bot', text?, ans?}]

function time() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function buildUI() {
  root = h('div', { class: 'qa-root', 'data-state': 'closed' });

  launcher = h('button', { type: 'button', class: 'qa-launch', 'aria-expanded': 'false', 'aria-controls': 'qaPanel',
    'aria-label': `Ask ${K.name} — questions about ${K.person}`, onclick: () => toggle() },
    h('span', { class: 'qa-launch-orb' }, makeOrb(26, 70)),
    h('span', { class: 'qa-launch-txt' }, h('b', { text: `Ask ${K.name}` }), h('small', { text: 'About Daryll' })),
    h('span', { class: 'qa-live', 'aria-hidden': 'true' }));

  hint = h('div', { class: 'qa-hint', 'aria-hidden': 'true' },
    h('span', { class: 'qa-hint-k', text: 'Q&A · Sheet Q.01' }),
    h('span', { class: 'qa-hint-t', text: `Questions about ${K.person}? Ask here.` }),
    h('span', { class: 'qa-hint-lead' }));
  hint.addEventListener('click', () => { hideHint(); toggle(true); });

  statusEl = h('span', { class: 'qa-sub' }, h('i', { class: 'qa-dot' }), K.endpoint ? 'AI-assisted · on topic only' : 'Answers from this portfolio');
  log = h('div', { class: 'qa-log', role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', tabindex: '0', 'aria-label': 'Conversation' });

  input = h('input', { type: 'text', class: 'qa-in', maxlength: MAX_LEN, autocomplete: 'off', spellcheck: 'true', enterkeyhint: 'send',
    placeholder: `Ask about ${K.person}…`, 'aria-label': `Your question about ${K.person}` });
  counter = h('span', { class: 'qa-count', 'aria-hidden': 'true' });
  sendBtn = h('button', { type: 'submit', class: 'qa-send', 'aria-label': 'Send' }, I.send());
  form = h('form', { class: 'qa-form', autocomplete: 'off' }, input, counter, sendBtn);
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
  input.addEventListener('input', () => {
    const n = input.value.length;
    counter.textContent = n > MAX_LEN - 80 ? `${n}/${MAX_LEN}` : '';
  });

  panel = h('div', { class: 'qa-panel', id: 'qaPanel', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'qaTitle', hidden: true },
    h('span', { class: 'qa-crop tl', 'aria-hidden': 'true' }), h('span', { class: 'qa-crop tr', 'aria-hidden': 'true' }),
    h('span', { class: 'qa-crop bl', 'aria-hidden': 'true' }), h('span', { class: 'qa-crop br', 'aria-hidden': 'true' }),
    h('div', { class: 'qa-head' },
      h('span', { class: 'qa-head-orb' }, makeOrb(38, 110)),
      h('div', { class: 'qa-head-txt' },
        h('span', { class: 'qa-k', text: 'Q&A · Sheet Q.01' }),
        h('p', { class: 'qa-title', id: 'qaTitle', text: `Ask ${K.name}` }),
        statusEl),
      h('div', { class: 'qa-tools' },
        h('button', { type: 'button', class: 'qa-tool', 'aria-label': 'Start over', title: 'Start over', onclick: reset }, I.reset()),
        h('button', { type: 'button', class: 'qa-tool', 'aria-label': 'Close chat', title: 'Close', onclick: () => toggle(false) }, I.close())),
      h('span', { class: 'qa-rule', 'aria-hidden': 'true' })),
    log,
    h('div', { class: 'qa-foot' }, form,
      h('p', { class: 'qa-note' }, K.endpoint ? 'Stays on topic · may make mistakes — verify with Daryll' : 'Built-in · nothing you type leaves your browser')));

  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); } });
  // the page's crosshair cursor grows over our buttons too
  const cur = D.getElementById('cursor');
  if (cur) {
    root.addEventListener('pointerover', (e) => { if (e.target.closest('a,button')) cur.classList.add('big'); });
    root.addEventListener('pointerout', (e) => { if (e.target.closest('a,button')) cur.classList.remove('big'); });
  }

  root.append(hint, panel, launcher);
  D.body.append(root);
  avoidFooterButton();
}

function toggle(force) {
  const want = typeof force === 'boolean' ? force : !open;
  if (want === open) return;
  open = want;
  hideHint();
  launcher.setAttribute('aria-expanded', String(open));
  root.dataset.state = open ? 'open' : 'closed';
  if (open) {
    panel.hidden = false;
    D.documentElement.classList.add('qa-is-open');
    requestAnimationFrame(() => panel.classList.add('in'));
    if (!rendered) { rendered = true; restore(); }
    if (HOVER) setTimeout(() => input.focus({ preventScroll: true }), REDUCE ? 0 : 320);
    SS.set('hinted', true);
  } else {
    panel.classList.remove('in');
    D.documentElement.classList.remove('qa-is-open');
    setTimeout(() => { if (!open) panel.hidden = true; }, REDUCE ? 0 : 260);
    if (panel.contains(D.activeElement)) launcher.focus({ preventScroll: true });
  }
}

function restore() {
  if (!chat.length) {
    const greet = ANSWERS.greet();
    addBot(greet, true);
    return;
  }
  for (const m of chat) m.who === 'me' ? addMe(m.text, false) : addBot(m.ans, false, false);
  log.scrollTop = log.scrollHeight;
}

function reset() {
  chat.length = 0; SS.del('log'); ctx = {}; SS.del('ctx');
  log.replaceChildren();
  addBot(ANSWERS.greet(), true);
  input.focus({ preventScroll: true });
}

function save(entry) {
  chat.push(entry);
  while (chat.length > 24) chat.shift();
  SS.set('log', chat);
}

function addMe(text, store = true) {
  const m = h('div', { class: 'qa-msg me' },
    h('span', { class: 'qa-meta', text: `You · ${time()}` }),
    h('p', { class: 'qa-bubble', text }));
  log.append(m);
  if (store) save({ who: 'me', text });
  log.scrollTop = log.scrollHeight;
}

/** Render **bold** markers into <b> nodes — text only. */
function richText(str) {
  const p = h('p', {});
  String(str).split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) p.append(h('b', { text: part.slice(2, -2) }));
    else if (part) p.append(D.createTextNode(part));
  });
  return p;
}

function addBot(ans, animate = true, store = true) {
  if (store) save({ who: 'bot', ans });
  const body = h('div', { class: 'qa-body' });
  const paras = (ans.t || []).filter(Boolean).map(richText);
  const sr = h('span', { class: 'qa-sr', text: (ans.t || []).join(' ').replace(/\*\*/g, '') });
  const vis = h('div', { class: 'qa-vis', 'aria-hidden': 'true' }, paras);
  body.append(sr, vis);
  const extras = h('div', { class: 'qa-extras' });
  (ans.cards || []).forEach((c) => { const el = renderCard(c); if (el) extras.append(el); });
  const refs = (ans.refs || []).filter((id) => REFS[id]);
  if (refs.length) extras.append(h('div', { class: 'qa-refs' }, refs.map((id) => refButton(id))));
  if ((ans.chips || []).length) extras.append(h('div', { class: 'qa-chips' }, ans.chips.map((c) => h('button', { type: 'button', class: 'qa-chip', text: c, onclick: () => send(c) }))));
  const m = h('div', { class: 'qa-msg bot' + (ans.tone === 'guard' ? ' guard' : '') },
    h('span', { class: 'qa-meta' }, h('i', { class: 'qa-tick', 'aria-hidden': 'true' }), `${K.name} · ${time()}`), body, extras);
  log.append(m);
  if (animate && !REDUCE) {
    extras.classList.add('wait');
    typeOut(vis, () => { extras.classList.remove('wait'); keepBottom(); });
  }
  keepBottom();
  return m;
}

function keepBottom() { log.scrollTop = log.scrollHeight; }

/** Plotter-style reveal of the visible copy. */
function typeOut(container, done) {
  const nodes = [];
  const walk = (n) => { for (const c of n.childNodes) c.nodeType === 3 ? nodes.push([c, c.textContent]) : walk(c); };
  walk(container);
  const total = nodes.reduce((a, [, t]) => a + t.length, 0);
  nodes.forEach(([n]) => { n.textContent = ''; });
  container.classList.add('typing');
  const per = Math.max(2, Math.ceil(total / 55));       // ≈ 55 frames max, under a second
  let i = 0, shown = 0;
  const step = () => {
    let budget = per;
    while (budget > 0 && i < nodes.length) {
      const [n, full] = nodes[i];
      const take = Math.min(budget, full.length - n.textContent.length);
      n.textContent = full.slice(0, n.textContent.length + take);
      budget -= take; shown += take;
      if (n.textContent.length >= full.length) i++;
    }
    keepBottom();
    if (i < nodes.length) requestAnimationFrame(step);
    else { container.classList.remove('typing'); done && done(); }
  };
  requestAnimationFrame(step);
}

function linkBtn(l, cls) {
  const url = safeUrl(l.url);
  if (!url) return null;
  const ext = l.ext || /^https?:/i.test(url);
  return h('a', { class: cls || 'qa-btn', href: url, target: ext && !/^mailto:/i.test(url) ? '_blank' : null, rel: ext ? 'noopener' : null },
    l.label, ext ? I.ext() : h('span', { class: 'qa-ar', 'aria-hidden': 'true', text: '→' }));
}

function renderCard(c) {
  switch (c.type) {
    case 'project': {
      const img = safeUrl(c.photo);
      return h('div', { class: 'qa-card qa-proj' },
        img && h('div', { class: 'qa-proj-img' }, h('img', { src: img, alt: '', loading: 'lazy', decoding: 'async' }), h('span', { class: 'qa-proj-num', text: c.num })),
        h('div', { class: 'qa-proj-b' },
          h('span', { class: 'qa-k', text: c.role || 'Project' }),
          h('b', { class: 'qa-proj-t', text: c.title }),
          (c.stats || []).length ? h('div', { class: 'qa-stats' }, c.stats.map((s) => h('div', {}, h('b', { text: s.big }), h('small', { text: clip(s.label, 60) })))) : null,
          c.links.length ? h('div', { class: 'qa-btns' }, c.links.map((l) => linkBtn(l))) : null));
    }
    case 'skills':
      return h('div', { class: 'qa-card qa-skills' }, c.groups.map(([label, lvl, names]) => h('div', { class: 'qa-sk-row' },
        h('span', { class: 'qa-sk-l' }, h('span', { class: 'qa-k', text: label }),
          lvl ? h('span', { class: 'qa-meter', 'aria-hidden': 'true' }, [1, 2, 3].map((n) => h('i', { class: n <= lvl ? 'on' : '' }))) : null),
        h('span', { class: 'qa-tags' }, names.map((n) => h('span', { class: 'qa-tag', text: n }))))));
    case 'rows':
      return h('div', { class: 'qa-card qa-rows' }, h('span', { class: 'qa-k qa-card-k', text: c.title }),
        c.rows.map((r) => {
          const url = safeUrl(r.url);
          const inner = [h('span', { class: 'qa-row-t' }, h('b', { text: r.title }), r.key ? h('span', { class: 'qa-flag', text: 'Key' }) : null, r.sub ? h('small', { text: r.sub }) : null),
            h('span', { class: 'qa-row-w', text: r.when || (url && c.verify ? 'Verify' : '') }), url ? (/^https?:/i.test(url) ? I.ext() : h('span', { class: 'qa-ar', 'aria-hidden': 'true', text: '→' })) : null];
          return url ? h('a', { class: 'qa-row', href: url, target: /^https?:/i.test(url) ? '_blank' : null, rel: /^https?:/i.test(url) ? 'noopener' : null }, inner)
            : h('div', { class: 'qa-row' }, inner);
        }));
    case 'steps':
      return h('ol', { class: 'qa-card qa-steps' }, c.steps.map((s, i) => h('li', {},
        h('span', { class: 'qa-k', text: String(i + 1).padStart(2, '0') }), h('span', {}, s.title ? h('b', { text: s.title }) : null, h('span', { text: s.text })))));
    case 'contact': {
      const kids = [];
      if (c.email) {
        const cp = h('button', { type: 'button', class: 'qa-copy', 'aria-label': `Copy ${c.email}`, title: 'Copy' }, I.copy());
        cp.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(c.email); cp.replaceChildren(I.ok()); cp.classList.add('ok'); setTimeout(() => { cp.replaceChildren(I.copy()); cp.classList.remove('ok'); }, 1600); }
          catch { location.href = 'mailto:' + c.email; }
        });
        kids.push(h('div', { class: 'qa-mail' }, h('a', { href: 'mailto:' + c.email, text: c.email }), cp));
      }
      if ((c.links || []).length) kids.push(h('div', { class: 'qa-btns' }, c.links.map((l) => linkBtn({ ...l, ext: true }))));
      return h('div', { class: 'qa-card qa-contact' }, h('span', { class: 'qa-k qa-card-k', text: 'Contact' }), kids);
    }
    case 'quote':
      return h('div', { class: 'qa-card qa-quote' }, h('p', { class: 'qa-quote-t', text: c.text }),
        h('div', { class: 'qa-quote-by' }, h('b', { text: c.name }), c.role ? h('small', { text: c.role }) : null));
    case 'links':
      return (c.links || []).length ? h('div', { class: 'qa-btns' }, c.links.map((l) => linkBtn(l))) : null;
    default: return null;
  }
}

function refButton(id) {
  const [page, label] = REFS[id];
  const here = !!D.getElementById(id);
  const b = h('button', { type: 'button', class: 'qa-ref', title: here ? 'Show it on this page' : 'Open that page' },
    I.ref(), h('span', { text: 'Ref' }), h('b', { text: label }), h('span', { class: 'qa-ar', 'aria-hidden': 'true', text: here ? '↓' : '→' }));
  b.addEventListener('click', () => {
    if (here) {
      if (matchMedia('(max-width: 640px)').matches) toggle(false);
      spotlight(id, label);
    } else {
      SS.set('spot', id);
      location.href = page + '#' + id;
    }
  });
  return b;
}

/** Scroll to a section and draw a blueprint annotation frame around it. */
function spotlight(id, label) {
  const sec = D.getElementById(id);
  if (!sec) return;
  const head = sec.querySelector('.idx') || sec;
  const y = head.getBoundingClientRect().top + scrollY - 110;
  scrollTo({ top: Math.max(0, y), behavior: REDUCE ? 'auto' : 'smooth' });
  D.querySelectorAll('.qa-spot').forEach((n) => n.remove());
  const draw = () => {
    const wrap = sec.querySelector('.wrap') || sec;
    const r1 = head.getBoundingClientRect(), r2 = wrap.getBoundingClientRect();
    const left = Math.min(r1.left, r2.left) - 14, right = Math.max(r1.right, r2.right) + 14;
    const top = r1.top - 18, bottom = Math.min(r2.bottom, r1.top + innerHeight * 0.72) + 14;
    const w = right - left, hgt = bottom - top;
    const box = h('div', { class: 'qa-spot', 'aria-hidden': 'true' },
      h('span', { class: 'qa-crop tl' }), h('span', { class: 'qa-crop tr' }), h('span', { class: 'qa-crop bl' }), h('span', { class: 'qa-crop br' }),
      h('span', { class: 'qa-spot-l' }, h('b', { text: 'Ref' }), ` ${label} `, h('span', { text: `· via Ask ${K.name}` })));
    const s = D.createElementNS(NS, 'svg');
    s.setAttribute('class', 'qa-spot-svg'); s.setAttribute('width', w); s.setAttribute('height', hgt);
    const rect = D.createElementNS(NS, 'rect');
    Object.entries({ x: 1, y: 1, width: w - 2, height: hgt - 2, rx: 3 }).forEach(([k, v]) => rect.setAttribute(k, v));
    const len = 2 * (w + hgt);
    rect.style.strokeDasharray = `${len}`; rect.style.strokeDashoffset = REDUCE ? '0' : `${len}`;
    s.append(rect); box.prepend(s);
    Object.assign(box.style, { left: left + scrollX + 'px', top: top + scrollY + 'px', width: w + 'px', height: hgt + 'px' });
    D.body.append(box);
    requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('in'); rect.style.strokeDashoffset = '0'; }));
    setTimeout(() => box.classList.add('out'), 3400);
    setTimeout(() => box.remove(), 4200);
  };
  let fired = false;
  const go = () => { if (fired) return; fired = true; removeEventListener('scrollend', go); setTimeout(draw, 60); };
  if (REDUCE) draw();
  else { addEventListener('scrollend', go, { once: true }); setTimeout(go, 900); }
}

function showThinking() {
  const m = h('div', { class: 'qa-msg bot thinking', 'aria-hidden': 'true' },
    h('span', { class: 'qa-meta' }, h('i', { class: 'qa-tick' }), `${K.name} · plotting`),
    h('span', { class: 'qa-plot' }, h('i'), h('i'), h('i'), h('em')));
  log.append(m); keepBottom();
  orbSpeed = 5;
  return () => { m.remove(); orbSpeed = 1; };
}

// Built-in decisions the AI is never asked to second-guess.
const LOCAL_ONLY = new Set(['inject', 'abuse', 'empty', 'private', 'offtopic!', 'limit', 'slow', 'spam', 'burst']);
let lockUntil = 0;

// AI answers already given in this tab, so repeats and re-tapped chips cost nothing.
function aiCacheKey(text) { return PAGE + '|' + norm(text).replace(/\s+/g, ' ').trim(); }
function aiBudgetLeft() {
  const day = new Date().toISOString().slice(0, 10);
  const b = LS.get('ai', { day, n: 0 });
  return b.day === day ? AI_PER_DAY - b.n : AI_PER_DAY;
}
function spendAiBudget() {
  const day = new Date().toISOString().slice(0, 10);
  const b = LS.get('ai', { day, n: 0 });
  LS.set('ai', b.day === day ? { day, n: b.n + 1 } : { day, n: 1 });
}

async function send(text) {
  text = String(text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_LEN);
  if (!text || busy) return;
  const now = Date.now();
  input.value = ''; counter.textContent = '';
  addMe(text);
  // Flood control: too many questions in a short time → short pause.
  if (now < lockUntil) { addBot(decline('burst')); return; }
  const recent = SS.get('burst', []).filter((t) => now - t < BURST.ms);
  recent.push(now); SS.set('burst', recent);
  if (recent.length > BURST.n) { lockUntil = now + BURST.lock; SS.set('burst', []); addBot(decline('burst')); return; }
  if (now - lastSend < MIN_GAP) { addBot(decline('slow')); return; }
  lastSend = now;
  const turns = SS.get('turns', 0) + 1; SS.set('turns', turns);
  busy = true; form.classList.add('busy'); sendBtn.disabled = true;
  const stop = showThinking();
  let ans;
  try {
    if (turns > MAX_TURNS) ans = decline('limit');
    else {
      ans = looksSpammy(text) ? decline('spam') : answer(text);
      // The built-in brain only understands plain English. Anything it couldn't place
      // (typos, broken English, Tagalog, other languages, unusual questions) goes to the
      // AI, which follows the same on-topic rules. Only firm local decisions stay local.
      const cache = SS.get('aicache', {});
      const key = aiCacheKey(text);
      if (K.endpoint && !LOCAL_ONLY.has(ans.kind) && (cache[key] || aiBudgetLeft() > 0)) {
        try {
          const past = chat.slice(-7, -1).map((m) => ({ role: m.who === 'me' ? 'user' : 'assistant', text: m.who === 'me' ? m.text : (m.ans.t || []).join(' ') }));
          let r = cache[key];
          if (!r) {
            spendAiBudget();
            r = await askRemote(text, past);
            const keys = Object.keys(cache);
            if (keys.length >= 30) delete cache[keys[0]];
            cache[key] = r; SS.set('aicache', cache);
          }
          ans = ans.kind
            ? { t: r.t, chips: r.chips.length ? r.chips : DEFAULT_CHIPS() }   // replaces a built-in decline
            : { ...ans, t: r.t, chips: r.chips.length ? r.chips : ans.chips };
        } catch { /* fall back to the built-in answer */ }
      }
    }
    await new Promise((r) => setTimeout(r, REDUCE ? 0 : 380 + Math.random() * 320));
  } finally {
    stop();
    busy = false; form.classList.remove('busy'); sendBtn.disabled = false;
  }
  addBot(ans);
  if (HOVER) input.focus({ preventScroll: true });
}

// ---- first-visit hint (once per session) ----
function showHint() {
  if (SS.get('hinted', false) || open) return;
  SS.set('hinted', true);
  hint.classList.add('show');
  setTimeout(hideHint, 7000);
}
function hideHint() { if (hint) hint.classList.remove('show'); }

// ---- keep the launcher off the footer's "Top" button ----
function avoidFooterButton() {
  let raf = 0;
  const check = () => {
    raf = 0;
    const t = D.querySelector('.toTop');
    let lift = 0;
    if (t && !open) {
      const r = t.getBoundingClientRect(), L = launcher.getBoundingClientRect();
      const base = L.bottom + (parseFloat(root.style.getPropertyValue('--qa-lift')) || 0);
      if (r.bottom > base - L.height - 8 && r.top < base + 8 && r.right > L.left - 8) lift = Math.ceil(base - r.top + 12);
    }
    root.style.setProperty('--qa-lift', Math.max(0, lift) + 'px');
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  check();
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
function whenPageReady(fn) {
  const lobby = D.getElementById('lobby');
  const ready = () => !lobby || !lobby.isConnected || D.body.classList.contains('entered') || getComputedStyle(lobby).display === 'none';
  if (ready()) return fn();
  const mo = new MutationObserver(() => { if (ready()) { mo.disconnect(); fn(); } });
  mo.observe(D.body, { attributes: true, attributeFilter: ['class'], childList: true });
}

async function boot() {
  let data = null;
  try {
    const r = await fetch('content/portfolio.json', { cache: 'no-cache' });
    if (r.ok) data = await r.json();
  } catch { /* offline / file:// — stay quiet */ }
  if (!data) return;
  K = buildKnowledge(data);
  if (!K.enabled) return;
  buildUI();
  whenPageReady(() => {
    setTimeout(() => root.classList.add('ready'), 300);
    setTimeout(showHint, 6500);
    const spot = SS.get('spot', null);
    if (spot && REFS[spot] && D.getElementById(spot)) { SS.del('spot'); setTimeout(() => spotlight(spot, REFS[spot][1]), 700); }
  });
}

if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
