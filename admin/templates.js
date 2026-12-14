/* ===========================================================================
   admin/templates.js — content (content/portfolio.json) → the site's HTML.

   This is the ONLY place where CMS-managed markup is defined. It is used by:
     • admin/admin.js               (preview + publish, in the browser)
     • admin/tools/regenerate.mjs   (rebuild pages after a design change)

   Design change to a CMS section? Edit its template below, then run
   `node admin/tools/regenerate.mjs`. Never hand-edit HTML between
   <!-- CMS:name --> markers in the pages: it is regenerated on every publish.
   =========================================================================== */

// ---------- escaping: everything coming from content is plain text ----------
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const attr = (s) => esc(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Links: https, mailto, in-page anchors or one of the site's own pages.
// Anything else (javascript:, data:, http:, typos) becomes "#".
export function href(u) {
  const s = String(u ?? '').trim();
  if (/^https:\/\/[^\s"'<>]+$/i.test(s) || /^mailto:[^\s"'<>]+$/i.test(s)) return attr(s);
  if (/^(#[\w-]*|(index|about|photos|work-[\w-]+)\.html(#[\w-]+)?)$/.test(s)) return s;
  return '#';
}

// Images: a file inside images/ or an https URL. Anything else renders as empty.
export function src(u) {
  const s = String(u ?? '').trim();
  if (/^images\/[\w.-]+\.(jpe?g|png|webp|pdf)$/i.test(s)) return s;
  if (/^https:\/\/[^\s"'<>()\\]+$/i.test(s)) return attr(s);
  return '';
}

export const pad = (n) => String(n).padStart(2, '0');
export const slugify = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';

// ---------- shared pieces ----------
const svg = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  code: svg('<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'),
  ext: svg('<path d="M7 17 17 7"/><path d="M7 7h10v10"/>'),
};

// Logos: a Simple Icons name (cdn.simpleicons.org/<name>) or one of the drawn Adobe marks.
export const BUILTIN_LOGOS = { 'adobe-photoshop': 'bi-ps', 'adobe-illustrator': 'bi-ai', 'adobe-lightroom': 'bi-lr' };
export const logoOk = (v) => Boolean(BUILTIN_LOGOS[v]) || /^[a-z0-9]+$/.test(String(v ?? ''));
function logo(s) {
  const name = attr(s.name);
  const bi = BUILTIN_LOGOS[s.logo];
  if (bi) return `<span class="brand-i ${bi}" role="img" aria-label="${name}" title="${name}"></span>`;
  const slug = /^[a-z0-9]+$/.test(String(s.logo ?? '')) ? s.logo : 'simpleicons';
  return `<span class="brand-i" role="img" aria-label="${name}" title="${name}" style="--src:url(https://cdn.simpleicons.org/${slug})"></span>`;
}
const lines = (...xs) => xs.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false).join('\n');

// ===========================================================================
// Section templates. Each returns the HTML that goes between its markers.
// ===========================================================================
export const R = {};

// ---- index: hero spec line + rotating word ----
// "Currently" line: role + where you work. Falls back to the older one-line `now` field.
R.heroSpec = (c) => {
  const b = c.basics || {}, role = b.role || b.now, org = b.org, link = href(b.orgUrl);
  if (!role && !org) return '';
  const orgHtml = !org ? '' : link && link !== '#'
    ? ` <span class="now-at">at</span> <a class="now-org" href="${attr(link)}" target="_blank" rel="noopener">${esc(org)}<span class="ar" aria-hidden="true">↗</span></a>`
    : ` <span class="now-at">at</span> <b class="now-org">${esc(org)}</b>`;
  return lines(
    '<p class="now-line">',
    `  <span class="now-tag"><span class="live-dot" aria-hidden="true"></span>Currently</span>`,
    `  <span class="now-what"><b>${esc(role)}</b>${orgHtml}</span>`,
    '</p>',
  );
};
R.rotFirst = (c) => esc((c.basics?.rotating || [])[0] || '');
R.badgeStatus = (c) => esc(c.basics?.status || 'Open to work');
// Profile photo (Admin → Basics). Falls back to the original file if empty.
const portrait = (c) => src(c.basics?.portrait) || 'images/portrait.jpg';
R.portrait = (c) => `<img src="${portrait(c)}" alt="Portrait of Daryll Celestial">`;
R.badgePhoto = (c) => `<img src="${portrait(c)}" alt="" draggable="false">`;
R.rot = (c) => `const rotList = ${JSON.stringify((c.basics?.rotating || []).map(String)).replace(/</g, '\\u003c')};`;

// ---- index: 01 Selected work (bento) ----
// Groups of four: hero (photo) · wide · dark · blue. A last, incomplete group uses full/half tiles.
const GROUP = ['w-hero', 'w-wide', 'w-dark', 'w-blue'];
const PARTIAL = { 1: ['w-wide w-full'], 2: ['w-wide w-half', 'w-dark w-half'], 3: ['w-wide w-full', 'w-dark w-half', 'w-blue w-half'] };
R.work = (c) => {
  const ps = c.projects || [];
  return lines(ps.map((p, i) => {
    const size = Math.min(4, ps.length - Math.floor(i / 4) * 4), pos = i % 4;
    const cls = size === 4 ? GROUP[pos] : PARTIAL[size][pos];
    const hero = cls === 'w-hero', photo = src(p.photo);
    const title = p.case?.file ? `<a href="${href(p.case.file)}">${esc(p.title)}</a>` : esc(p.title);
    const links = [
      p.code ? `<a href="${href(p.code)}" target="_blank" rel="noopener" class="ic sm" data-label="Code">${ICON.code}</a>` : '',
      p.live ? `<a href="${href(p.live)}" target="_blank" rel="noopener" class="ic sm" data-label="Live">${ICON.ext}</a>` : '',
    ].join('');
    return lines(
      `<article class="work-row ${cls}"${!hero && photo ? ` data-img="${photo}"` : ''}>`,
      hero && photo ? `  <div class="w-photo"><img src="${photo}" alt=""></div>` : null,
      `  <div class="w-top"><span class="num">W.${pad(i + 1)}</span>${p.role ? `<span class="w-role">${esc(p.role)}</span>` : ''}</div>`,
      '  <div>',
      `    <h3>${title}</h3>`,
      hero && p.desc ? `    <p class="desc">${esc(p.desc)}</p>` : null,
      p.outcome ? `    <p class="outcome">→ ${esc(p.outcome)}</p>` : null,
      '  </div>',
      `  <div class="w-foot"><span class="w-stack">${esc(p.stack)}</span>${links ? `<div class="links">${links}</div>` : ''}</div>`,
      '</article>',
    );
  }));
};

// ---- index: 02 Capabilities (logo carousel lanes) ----
R.cap = (c) => {
  const lane = (key, label, rev) => [
    `<div class="lane-track${rev ? ' rev' : ''}">`,
    `  <ul class="lane-set" aria-label="${label}">`,
    (c.skills || []).filter((s) => s.home === key).map((s) => `    <li>${logo(s)}</li>`),
    '  </ul>',
    '</div>',
  ];
  return lines(lane('dev', 'Development', false), lane('design', 'Design and photography', true));
};

// ---- index: 03 Credentials ----
R.creds = (c) => {
  const f = c.credentials?.featured;
  const feat = f && f.title ? [
    '<div class="cred-feat reveal">',
    '  <div class="doc">',
    `    <span class="corner tl">${esc(f.corner)}</span>`,
    src(f.image) ? `    <img src="${src(f.image)}" alt="${attr(f.imageAlt || f.title)}">` : null,
    '    <span class="corner br">Verified</span>',
    '  </div>',
    '  <div class="info">',
    `    <span class="note">${esc(f.label)}</span>`,
    `    <h3>${esc(f.title)}</h3>`,
    `    <span class="note-dim">${esc(f.sub)}</span>`,
    f.text ? `    <p>${esc(f.text)}</p>` : null,
    f.url ? `    <a href="${href(f.url)}" target="_blank" rel="noopener" class="btn btn-solid">Verify <span class="ar" aria-hidden="true">↗</span></a>` : null,
    '  </div>',
    '</div>',
    '',
  ] : [];
  return lines(feat, '<div class="cred-table reveal">', (c.credentials?.list || []).map((r) => [
    '  <div class="cred-row">',
    `    <span class="note-dim">${esc(r.issuer)}</span>`,
    `    <h4>${esc(r.title)}</h4>`,
    `    <span class="note-dim">${esc(r.date)}</span>`,
    r.url ? `    <a href="${href(r.url)}" target="_blank" rel="noopener" class="ic sm" data-label="View">${ICON.ext}</a>` : null,
    '  </div>',
  ]), '</div>');
};

// ---- index: 04 References ----
R.refs = (c) => lines((c.references || []).map((r, i) => [
  '<div class="quote">',
  `  <span class="qn">Ref. ${pad(i + 1)}</span>`,
  `  <p>"${esc(r.text)}"</p>`,
  `  <div class="who"><h4>${esc(r.name)}</h4><span>${esc(r.role)}</span></div>`,
  '</div>',
]));

// ---- about: A3 skill depth ----
const TIERS = [
  ['proficient', 't3', 'Proficient', 'note'],
  ['working', 't2', 'Working', 'note-dim'],
  ['exposure', 't1', 'Exposure', 'note-dim'],
];
R.depth = (c) => {
  let d = 0;
  return lines(TIERS.map(([level, cls, label, labelCls]) => {
    const items = (c.skills || []).filter((s) => s.level === level);
    if (!items.length) return null;
    return [
      `<div class="tier-col ${cls}" style="--d:${d++}">`,
      `  <ul class="tier-logos" aria-label="${label}">`,
      items.map((s, i) => `    <li style="--i:${i}">${logo(s)}</li>`),
      '  </ul>',
      '  <div class="tier-scale" aria-hidden="true"><i></i></div>',
      `  <span class="${labelCls} tlabel" aria-hidden="true">${label}</span>`,
      '</div>',
    ];
  }));
};

// ---- about: facts strip ----
R.facts = (c) => lines((c.basics?.facts || []).slice(0, 3).map((f) => `<div><small>${esc(f.label)}</small><b>${esc(f.value)}</b></div>`));

// ---- about: A4 experience accordion ----
R.exp = (c) => lines((c.experience || []).map((e, i) => [
  `<div class="acc-item${e.key ? ' key' : ''}">`,
  '  <h3 class="acc-h"><button class="acc-head" aria-expanded="false">',
  `    <span class="num">E.${pad(i + 1)}</span>`,
  `    <span class="acc-title">${esc(e.title)}${e.key ? ' <span class="acc-flag">Key</span>' : ''}</span>`,
  `    <span class="when">${esc(e.when)}</span>`,
  '    <span class="pm" aria-hidden="true">+</span>',
  '  </button></h3>',
  '  <div class="acc-body"><div class="acc-inner">',
  `    <span class="note">${esc([e.org, String(e.when || '').replace(/\bNow\b/, 'Present')].filter(Boolean).join(' · '))}</span>`,
  '    <ul>',
  (e.bullets || []).map((b) => `      <li>${esc(b)}</li>`),
  '    </ul>',
  '  </div></div>',
  '</div>',
]));

// ---- case-study pages (built from the work-portal.html template) ----
R.caseTitle = (c, p) => `<title>${esc(p.title)} — Case study — Daryll Celestial</title>`;
R.caseLoc = (c, p, i) => `W.${pad(i + 1)} / Case study`;
R.caseDoc = (c, p, i) => `Case study — sheet W.${pad(i + 1)}`;
R.caseMain = (c, p, i) => {
  const k = p.case, num = `W.${pad(i + 1)}`, ps = c.projects || [];
  const ni = (i + 1) % ps.length, next = ps[ni] || p;
  const paras = (arr, ind) => (arr || []).filter(Boolean).map((t) => `${ind}<p>${esc(t)}</p>`);
  const btns = [
    p.code ? `          <a href="${href(p.code)}" target="_blank" rel="noopener" class="btn btn-solid">${ICON.code} Code</a>` : null,
    p.live ? `          <a href="${href(p.live)}" target="_blank" rel="noopener" class="btn">Live <span class="ar" aria-hidden="true">↗</span></a>` : null,
  ].filter(Boolean);

  const secs = [{
    name: 'PROBLEM / SOLUTION', h: 'Problem → Solution', body: [
      '    <div class="two reveal">', '      <div>', '        <h3>The problem</h3>', paras(k.problem, '        '), '      </div>',
      '      <div>', '        <h3>The solution</h3>', paras(k.solution, '        '), '      </div>', '    </div>'],
  }];
  if ((k.screens || []).length) secs.push({
    name: 'SCREENS', h: 'The build', body: k.screens.map((s, j) => [
      '    <figure class="plate reveal">',
      `      <div class="ph"><img src="${src(s.image)}" alt="${attr(s.alt || s.caption)}"></div>`,
      `      <div class="cap"><b>${esc(s.caption)}</b><span class="note-dim">Fig. ${pad(j + 1)}</span></div>`,
      '    </figure>']),
  });
  if ((k.process || []).length) secs.push({
    name: 'PROCESS', h: 'Process notes', body: ['    <div class="plist reveal">',
      k.process.map((r, j) => `      <div class="prow"><span class="note">P.${pad(j + 1)}</span><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div>`),
      '    </div>'],
  });
  secs.push({
    name: 'OUTCOME', h: 'Outcome', id: 'outcome', body: [
      '    <div class="two reveal">', '      <div>', '        <h3>What changed</h3>', paras(k.changed, '        '), '      </div>',
      '      <div>', "        <h3>What I'd do next</h3>", paras(k.next, '        '),
      btns.length ? ['        <div style="display:flex; gap:14px; margin-top:22px; flex-wrap:wrap;">', btns, '        </div>'] : null,
      '      </div>', '    </div>'],
  });

  return lines(
    '<!-- ===== CASE HERO ===== -->',
    '<section class="chero" style="padding-bottom:40px;">',
    '  <div class="wrap">',
    `    <span class="ghost" aria-hidden="true">${num}</span>`,
    '    <div class="crumb">',
    '      <span class="note">Case study</span>',
    `      <span class="note-dim">Sheet ${num} — Rev 1.0</span>`,
    '    </div>',
    `    <h1>${esc(p.title)}</h1>`,
    `    <p class="sum">${esc(k.summary)}${k.templateNotice ? ' <em style="font-style:normal;color:var(--mist)">(All content on this page is a template — replace with your real project.)</em>' : ''}</p>`,
    '',
    '    <div class="meta reveal">',
    `      <div><small>Role</small><b>${esc(p.role)}</b></div>`,
    `      <div><small>Stack</small><b>${esc(p.stack)}</b></div>`,
    `      <div><small>Timeline</small><b>${esc(k.timeline)}</b></div>`,
    `      <div><small>For</small><b>${esc(k.client)}</b></div>`,
    `      <div><small>Year</small><b>${esc(k.year)}</b></div>`,
    '    </div>',
    (k.stats || []).length ? ['', '    <div class="stats reveal">',
      k.stats.slice(0, 3).map((s) => `      <div class="stat"><div class="big">${esc(s.big)}</div><p>${esc(s.label)}</p></div>`),
      '    </div>'] : null,
    '  </div>',
    '</section>',
    secs.map((s, j) => {
      const n = pad(j + 1);
      const bridge = j > 0 && secs[j + 1]?.id === 'outcome'
        ? `    <div class="bridge reveal"><a href="#outcome" aria-label="${pad(j + 2)} Outcome">${pad(j + 2)} <span class="ar" aria-hidden="true">↓</span></a></div>` : null;
      return ['', `<!-- ===== ${n} ${s.name} ===== -->`,
        `<section${s.id ? ` id="${s.id}"` : ''} style="padding-top:${j === 0 ? '60px' : '0'};">`,
        '  <div class="wrap">',
        `    <span class="ghost" aria-hidden="true">${n}</span>`,
        `    <div class="idx reveal"><span class="n">${n}</span><h2>${esc(s.h)}</h2></div>`,
        s.body, bridge, '  </div>', '</section>'];
    }),
    '',
    '<!-- ===== NEXT PROJECT ===== -->',
    '<section class="nextproj" style="padding-top:20px;">',
    '  <div class="wrap">',
    '    <span class="note reveal">Next sheet</span>',
    `    <h2 class="reveal">W.${pad(ni + 1)} —<br><span class="outline">${esc(next.title)}</span></h2>`,
    '    <div class="row2 reveal">',
    '      <a href="index.html#work" class="btn btn-solid"><span aria-hidden="true">←</span> All work</a>',
    '      <a href="index.html#contact" class="btn">Contact <span class="ar" aria-hidden="true">→</span></a>',
    '    </div>',
    '  </div>',
    '</section>',
  );
};

// ===========================================================================
// Photographs (photos.html) — the magazine. Content: c.photos (Admin → Photographs).
// The plates list is laid out automatically: "feature" = one photo + big word,
// "full" = full screen, two "pair" photos in a row = a two-photo spread.
// ===========================================================================
export const PHOTO_DEFAULTS = {
  masthead: 'Daryll', issue: 'No. 01', place: 'Philippines',
  cover: 'images/portrait.jpg', coverAlt: 'Self-portrait of Daryll holding a camera',
  coverWords: ['Seen,', '*not said.*'],
  foreword: ['I photograph the *quiet*', 'between moments.'], signature: '— D.C.',
  plates: [], sheet: true, sheetTitle: 'Contact sheet', sheetNote: 'Every roll, one keeper.', keepNote: 'the one.',
  aboutImage: '', aboutName: ['Daryll', '*Celestial*'], aboutText: '', tags: [],
  closing: ["Let's make", 'something', '*that stays.*'], email: '',
};
export const photosOf = (c) => ({ ...PHOTO_DEFAULTS, ...(c.photos || {}) });
// *word* → <em>word</em> (olive italic). Escaped first, so nothing else gets through.
const emph = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX'];
const roman = (n) => ROMAN[n] || String(n);
const masks = (rows, d0, step = 130) => rows.map((r, i) => `<span class="mask"><span style="--d:${d0 + i * step}">${emph(r)}</span></span>`).join('');
// split a photo list into spreads
export function photoSpreads(plates) {
  const list = plates.map((p, i) => ({ p, n: i + 1 })).filter((x) => src(x.p.image));
  const out = [];
  let pairs = 0, feats = 0;
  for (let i = 0; i < list.length; i++) {
    const a = list[i], b = list[i + 1];
    if (a.p.layout === 'pair' && b && b.p.layout === 'pair') { out.push({ kind: pairs++ % 2 ? 'duo' : 'dip', a, b }); i++; }
    else if (a.p.layout === 'full') out.push({ kind: 'full', a });
    else out.push({ kind: 'feat', a, flip: feats++ % 2 === 1 });
  }
  return out;
}

R.photos = (c) => {
  const P = photosOf(c);
  const plates = (P.plates || []).filter((p) => src(p.image));
  const title = (x) => x.p.title || `Plate ${roman(x.n)}`;
  const cap = (x) => [roman(x.n), x.p.title, x.p.caption].filter(Boolean).join(' — ');
  const img = (x, cls = 'px', lazy = true) => {
    const s = src(x.p.image), alt = attr(x.p.alt || x.p.title || '');
    return `<img class="${cls} bw" src="${s}" alt="${alt}"${lazy ? ' loading="lazy" decoding="async"' : ''}><img class="${cls} col" src="${s}" alt="" aria-hidden="true"${lazy ? ' loading="lazy" decoding="async"' : ''}>`;
  };
  const fig = (x, cls, d) => `<figure class="ph ${cls}" data-lb="${src(x.p.image)}" data-cap="${attr(cap(x))}">${img(x)}<span class="curtain" style="--d:${d}"></span></figure>`;
  const len = (s) => Math.max(4, String(s || '').length);

  const cover = src(P.cover) || 'images/portrait.jpg';
  const letters = [...String(P.masthead || 'Daryll').slice(0, 10)].map((ch, i) => `<span class="ch" style="--i:${i}">${esc(ch)}</span>`).join('');
  const out = [
    `<section class="spread dark s-cover" id="cover" data-title="Cover" data-thumb="${cover}" aria-label="Cover">`,
    '  <div class="stage">',
    `    <figure class="ph" id="coverph"><img class="px bw" src="${cover}" alt="${attr(P.coverAlt)}"><div class="spot" aria-hidden="true"><img class="px" src="${cover}" alt=""></div></figure>`,
    '    <div class="shade"></div>',
    '    <p class="cover-hint label rv" style="--d:1500">Move — find the colour</p>',
    `    <h1 class="mast" aria-label="${attr(P.masthead)}">${letters}</h1>`,
    '    <div class="cover-foot">',
    `      <p class="cover-line drift-s">${masks(P.coverWords || [], 700, 150)}</p>`,
    `      <p class="issue label rv" style="--d:1100"><span class="no">${esc(P.issue)}</span>Photographs${P.place ? `<br>${esc(P.place)}` : ''}</p>`,
    '    </div>',
    '  </div>',
    '</section>',
  ];
  if ((P.foreword || []).length) out.push(
    '<section class="spread light s-word" data-title="Foreword" aria-label="Foreword">',
    '  <div class="stage"><div class="wrap">',
    '    <p class="label rv">Foreword</p>',
    `    <h2 class="drift-s">${masks(P.foreword, 150, 150)}</h2>`,
    '    <span class="rule"></span>',
    P.signature ? `    <p class="sig rv" style="--d:1100">${esc(P.signature)}</p>` : null,
    '  </div></div>',
    '</section>');

  photoSpreads(plates).forEach((s, k) => {
    const tone = s.kind === 'full' ? 'dark' : k % 2 ? 'light' : 'dark';
    const a = s.a, b = s.b;
    if (s.kind === 'feat') out.push(
      `<section class="spread ${tone} s-feat${s.flip ? ' flip' : ''}" data-title="${attr(title(a))}" data-thumb="${src(a.p.image)}" aria-label="Plate ${roman(a.n)}">`,
      '  <div class="stage">',
      `    ${fig(a, 'main', 100)}`,
      `    <p class="num label rv">Plate ${roman(a.n)}</p>`,
      a.p.caption ? `    <p class="cap rv" style="--d:250">${esc(a.p.caption)}</p>` : null,
      a.p.title ? `    <p class="word drift" style="--len:${len(a.p.title)}"><span class="mask"><span style="--d:500">${esc(a.p.title)}</span></span></p>` : null,
      '  </div>',
      '</section>');
    else if (s.kind === 'full') out.push(
      `<section class="spread dark s-full" data-title="${attr(title(a))}" data-thumb="${src(a.p.image)}" aria-label="Plate ${roman(a.n)}">`,
      '  <div class="stage">',
      `    <figure class="ph main" data-lb="${src(a.p.image)}" data-cap="${attr(cap(a))}">${img(a)}</figure>`,
      a.p.title ? `    <p class="big drift" style="--len:${len(a.p.title)}"><span class="mask"><span style="--d:250">${esc(a.p.title)}</span></span></p>` : null,
      `    <p class="cap label rv" style="--d:900"><b>${roman(a.n)}</b>${a.p.caption ? ` &nbsp;·&nbsp; ${esc(a.p.caption)}` : ''}</p>`,
      '  </div>',
      '</section>');
    else if (s.kind === 'dip') out.push(
      `<section class="spread ${tone} s-dip" data-title="${attr(title(a))} / ${attr(title(b))}" data-thumb="${src(a.p.image)}" aria-label="Plates ${roman(a.n)} and ${roman(b.n)}">`,
      '  <div class="stage">',
      `    <p class="aside label">Plates ${roman(a.n)} — ${roman(b.n)}</p>`,
      `    <figure class="drift-s">${fig(a, '', 100).replace(/^<figure/, '<div').replace(/<\/figure>$/, '</div>')}<figcaption class="rv" style="--d:700"><span class="serif">${esc(a.p.title)}</span><span class="label">${roman(a.n)}</span></figcaption></figure>`,
      `    <figure>${fig(b, '', 350).replace(/^<figure/, '<div').replace(/<\/figure>$/, '</div>')}<figcaption class="rv" style="--d:950"><span class="serif">${esc(b.p.title)}</span><span class="label">${roman(b.n)}</span></figcaption></figure>`,
      '  </div>',
      '</section>');
    else out.push(
      `<section class="spread ${tone} s-duo" data-title="${attr(title(a))} / ${attr(title(b))}" data-thumb="${src(a.p.image)}" aria-label="Plates ${roman(a.n)} and ${roman(b.n)}">`,
      '  <div class="stage">',
      `    ${fig(a, 'a', 100)}`,
      `    ${fig(b, 'b drift-s', 450)}`,
      `    <p class="t1 rv" style="--d:600"><span class="label">${roman(a.n)}</span><span class="serif">${esc(a.p.title)}</span></p>`,
      `    <p class="t2 rv" style="--d:850"><span class="label">${roman(b.n)}</span><span class="serif">${esc(b.p.title)}</span></p>`,
      '  </div>',
      '</section>');
  });

  if (P.sheet && plates.length >= 4) {
    const frames = plates.slice(0, 8).map((p, k) => {
      const n = `${12 + Math.floor(k / 2)}${k % 2 ? 'A' : ''}`, s = src(p.image);
      const keep = p.keep ? `\n    <svg class="pencil" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M58 9C30 6 8 20 9 48c1 27 25 44 50 43 25-1 37-21 33-44C88 24 70 9 46 11 30 12 20 18 16 24"/></svg>\n    <span class="keep">${esc(P.keepNote)}</span>` : '';
      return `  <div class="fr"><div class="ph" data-lb="${s}" data-cap="Frame ${n}${p.title ? ' — ' + attr(p.title) : ''}"><img src="${s}" alt="${attr(p.alt || p.title || '')}" loading="lazy" decoding="async"></div><span class="n">${n}</span>${keep}</div>`;
    });
    out.push(
      `<section class="spread dark s-sheet" data-title="${attr(P.sheetTitle)}" data-thumb="${src(plates[0].image)}" aria-label="${attr(P.sheetTitle)}">`,
      '  <div class="stage">',
      `    <div class="head rv"><span class="serif">${esc(P.sheetTitle)}</span><span class="label">Roll 01 · 36 exp.</span></div>`,
      `    <div class="film rv" style="--d:150;--cols:${frames.length <= 6 ? 3 : 4}">`,
      ...frames.map((f) => '  ' + f),
      '    </div>',
      P.sheetNote ? `    <p class="foot label rv" style="--d:400">${esc(P.sheetNote)}</p>` : null,
      '  </div>',
      '</section>');
  }

  const me = src(P.aboutImage) || portrait(c);
  out.push(
    `<section class="spread dark s-me" data-title="Behind the lens" data-thumb="${me}" aria-label="Behind the lens">`,
    '  <div class="stage">',
    `    <figure class="ph" data-lb="${me}" data-cap="${attr((P.aboutName || []).join(' ').replace(/\*/g, ''))}"><img class="px bw" src="${me}" alt="Portrait of Daryll Celestial" loading="lazy" decoding="async"><img class="px col" src="${me}" alt="" aria-hidden="true" loading="lazy" decoding="async"><span class="curtain" style="--d:100"></span></figure>`,
    '    <div class="txt">',
    '      <p class="label rv" style="--d:300">Behind the lens</p>',
    `      <h2>${masks(P.aboutName || [], 450)}</h2>`,
    P.aboutText ? `      <p class="rv" style="--d:850">${esc(P.aboutText)}</p>` : null,
    (P.tags || []).length ? `      <div class="tags rv" style="--d:1000">${P.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : null,
    '      <p class="hint-col label rv" style="--d:1150">Hover the photo — colour</p>',
    '    </div>',
    '  </div>',
    '</section>');

  const mail = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(P.email || '') ? P.email : '';
  out.push(
    '<section class="spread olive s-end" data-title="Contact" aria-label="Contact">',
    '  <div class="stage">',
    `    <h2>${masks(P.closing || [], 100)}</h2>`,
    '    <div class="row rv" style="--d:800">',
    mail ? `      <a class="btn" href="mailto:${attr(mail)}">${esc(mail)} <span class="arr" aria-hidden="true">→</span></a>` : null,
    '      <a class="lnk" href="index.html">Back to portfolio</a>',
    '    </div>',
    `    <div class="colo label rv" style="--d:1000"><span>Photographs · ${esc(P.issue)}</span><span>© Daryll Celestial</span></div>`,
    '  </div>',
    '</section>');

  if (plates.some((p) => /photo-sample-/.test(p.image))) out.push('<p class="sample label">Sample photos</p>');
  return lines(out);
};

// ===========================================================================
// Region engine: <!-- CMS:name --> … <!-- /CMS:name -->  (or /* CMS:name */ in scripts)
// ===========================================================================
const rx = (name) => new RegExp(`([ \\t]*)(<!-- CMS:${name} -->|/\\* CMS:${name} \\*/)([\\s\\S]*?)(<!-- /CMS:${name} -->|/\\* /CMS:${name} \\*/)`);

export function getRegion(html, name) {
  const m = String(html ?? '').match(rx(name));
  return m ? m[3] : null;
}
export function setRegion(html, name, content) {
  const re = rx(name), m = html.match(re);
  if (!m) throw new Error(`CMS region "${name}" not found`);
  const [, indent, open, inner, close] = m;
  const nl = html.includes('\r\n') ? '\r\n' : '\n'; // keep the file's own line endings
  const body = /\n/.test(inner)
    ? nl + content.split('\n').map((l) => (l ? indent + l : l)).join(nl) + nl + indent
    : content;
  return html.replace(re, () => indent + open + body + close);
}
export const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

// Which regions live on which page, and which template renders them.
export const PAGES = {
  'index.html': { portrait: 'portrait', heroSpec: 'hero-spec', rotFirst: 'rot-first', rot: 'rot', work: 'work', cap: 'cap', creds: 'creds', refs: 'refs' },
  'about.html': { badgePhoto: 'badge-photo', badgeStatus: 'badge-status', depth: 'depth', facts: 'facts', exp: 'exp' },
  'photos.html': { photos: 'photos' },
};
export const CASE_TEMPLATE = 'work-portal.html';
const CASE_REGIONS = { caseTitle: 'case-title', caseLoc: 'case-loc', caseMain: 'case-main', caseDoc: 'case-doc' };

export const caseFiles = (c) => (c.projects || []).map((p, i) => ({ p, i })).filter((x) => x.p.case && x.p.case.file);

// Render every CMS region. files = { path: current text }. Returns { path: new text }.
// New case-study pages start from the work-portal.html template.
export function buildPages(c, files) {
  const out = {};
  for (const [path, regions] of Object.entries(PAGES)) {
    let html = files[path];
    if (html == null) throw new Error(`${path} is missing`);
    for (const [fn, name] of Object.entries(regions)) html = setRegion(html, name, R[fn](c));
    out[path] = html;
  }
  for (const { p, i } of caseFiles(c)) {
    let html = files[p.case.file] ?? files[CASE_TEMPLATE];
    if (html == null) throw new Error(`${CASE_TEMPLATE} (case-study template) is missing`);
    for (const [fn, name] of Object.entries(CASE_REGIONS)) html = setRegion(html, name, R[fn](c, p, i));
    out[p.case.file] = html;
  }
  return out;
}

// Regions that no longer match what the content would produce = edited outside the admin
// (or a template changed without regenerating). Publishing would overwrite them.
export function drift(c, files) {
  const issues = [];
  const check = (path, name, expected) => {
    const cur = getRegion(files[path], name);
    if (cur == null) issues.push(`${path}: section "${name}" is missing its CMS markers`);
    else if (norm(cur) !== norm(expected)) issues.push(`${path}: section "${name}" was changed outside the admin`);
  };
  for (const [path, regions] of Object.entries(PAGES)) {
    if (files[path] == null) continue;
    for (const [fn, name] of Object.entries(regions)) check(path, name, R[fn](c));
  }
  for (const { p, i } of caseFiles(c)) {
    if (files[p.case.file] == null) continue;
    for (const [fn, name] of Object.entries(CASE_REGIONS)) check(p.case.file, name, R[fn](c, p, i));
  }
  return issues;
}
