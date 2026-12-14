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
// Photographs (photos.html) — the darrarfs magazine. Content: c.photos (Admin → Photographs).
// Pages: cover · foreword · collections directory · one page per collection · behind the lens (profile) · contact.
// Each collection picks a style: "stack" (print stack — portraits), "sheet" (contact sheet with
// filters + loupe — events), "cinema" (full-screen slideshow that develops into colour — landscapes),
// "street" (tilted wall of photo columns drifting up and down — street photography),
// "gallery" (one framed print at a time on a lit gallery wall, with a museum label — still life).
// ===========================================================================
export const PHOTO_DEFAULTS = {
  masthead: 'darrarfs', issue: 'No. 01', place: 'Philippines',
  cover: '', coverAlt: '', coverWords: ['Seen,', '*not said.*'],
  foreword: ['I photograph the *quiet*', 'between moments.'], signature: '— D.C.',
  albums: [],
  aboutImage: '', aboutName: ['Daryll', '*Celestial*'], aboutText: '', story: '', quote: '', tags: [],
  closing: ["Let's make", 'something', '*that stays.*'], email: '',
};
export const ALBUM_STYLES = ['stack', 'sheet', 'cinema', 'street', 'gallery'];
export const photosOf = (c) => ({ ...PHOTO_DEFAULTS, ...(c.photos || {}) });
// *word* → <em>word</em> (olive italic). Escaped first, so nothing else gets through.
const emph = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const masks = (rows, d0, step = 130) => rows.map((r, i) => `<span class="mask"><span style="--d:${d0 + i * step}">${emph(r)}</span></span>`).join('');
export const albumId = (a, i) => `c${i + 1}-${slugify(a.title || "collection")}`;
const albumPhotos = (a) => (a.photos || []).filter((p) => src(p.image));
const albumCover = (a) => src(a.cover) || src(albumPhotos(a)[0]?.image) || '';
const pics = (s, alt, cls = '', lazy = true) => {
  const l = lazy ? ' loading="lazy" decoding="async"' : '';
  return `<img class="${cls} bw" src="${s}" alt="${attr(alt)}"${l}><img class="${cls} col" src="${s}" alt="" aria-hidden="true"${l}>`;
};
const capOf = (p) => [p.title, p.caption].filter(Boolean).join(' — ');

// ---- one collection page per style ----
const ALBUM = {};
ALBUM.stack = (a, i, ph, id) => {
  const rot = [-4, 3, -1.5, 5, -3, 2, -5, 1];
  return [
    `<section class="spread light s-stack" id="${id}" data-title="${attr(a.title)}" data-thumb="${albumCover(a)}" aria-label="${attr(a.title)}">`,
    '  <div class="stage">',
    `    <p class="ghost drift" aria-hidden="true">${esc(a.title)}</p>`,
    '    <div class="st-side">',
    `      <p class="label acc rv">Collection ${pad(i + 1)}${a.kicker ? ` · ${esc(a.kicker)}` : ''}</p>`,
    `      <h2 class="al-title">${masks([a.title || ''], 200)}</h2>`,
    a.blurb ? `      <p class="blurb rv" style="--d:500">${esc(a.blurb)}</p>` : null,
    `      <p class="st-count label rv" style="--d:650"><b class="st-i">01</b> / ${pad(ph.length)}</p>`,
    `      <p class="st-cap rv" style="--d:700" aria-live="polite">${esc(capOf(ph[0] || {}))}</p>`,
    '      <div class="st-btns rv" style="--d:800">',
    '        <button type="button" class="st-prev" aria-label="Previous print">←</button>',
    '        <button type="button" class="st-next" aria-label="Next print">→</button>',
    '        <button type="button" class="st-view label">View</button>',
    '      </div>',
    '    </div>',
    `    <div class="stack" tabindex="0" role="group" aria-roledescription="stack of prints" aria-label="${attr(a.title)} — press the arrow keys or tap to flip">`,
    ...ph.map((p, k) => `      <figure class="card" style="--rot:${rot[k % rot.length]}deg" data-src="${src(p.image)}" data-cap="${attr(capOf(p))}"><div class="print">${pics(src(p.image), p.alt || p.title || '')}</div></figure>`),
    '    </div>',
    '  </div>',
    '</section>'];
};
ALBUM.sheet = (a, i, ph, id) => {
  const tags = [...new Set(ph.map((p) => String(p.tag || '').trim()).filter(Boolean))];
  return [
    `<section class="spread dark s-sheet" id="${id}" data-title="${attr(a.title)}" data-thumb="${albumCover(a)}" aria-label="${attr(a.title)}">`,
    '  <div class="stage">',
    '    <div class="mo-side">',
    `      <p class="label acc rv">Collection ${pad(i + 1)}</p>`,
    `      <h2 class="al-title">${masks([a.title || ''], 200)}</h2>`,
    a.kicker ? `      <p class="kicker label rv" style="--d:400">${esc(a.kicker)}</p>` : null,
    a.blurb ? `      <p class="blurb rv" style="--d:500">${esc(a.blurb)}</p>` : null,
    tags.length > 1 ? `      <div class="chips rv" style="--d:650" role="group" aria-label="Show">${['All', ...tags].map((t, k) => `<button type="button" class="chip" data-f="${k ? attr(slugify(t)) : '*'}" aria-pressed="${k ? 'false' : 'true'}">${esc(t)}</button>`).join('')}</div>` : null,
    '      <p class="loupe-hint label rv" style="--d:800">Hover a frame — look closer</p>',
    '    </div>',
    `    <div class="film rv" style="--d:250;--cols:${ph.length <= 4 ? 2 : ph.length <= 9 ? 3 : 4}">`,
    ...ph.slice(0, 16).map((p, k) => {
      const n = `${12 + Math.floor(k / 2)}${k % 2 ? 'A' : ''}`;
      return `      <div class="fr" data-tag="${attr(slugify(p.tag || ''))}"><div class="ph" data-lb="${src(p.image)}" data-cap="${attr(capOf(p) || p.tag || '')}"><img src="${src(p.image)}" alt="${attr(p.alt || p.title || '')}" loading="lazy" decoding="async"></div><span class="n">${n}</span>${p.tag ? `<span class="tg">${esc(p.tag)}</span>` : ''}</div>`;
    }),
    '    </div>',
    '  </div>',
    '</section>'];
};
ALBUM.cinema = (a, i, ph, id) => [
  `<section class="spread dark s-cine" id="${id}" data-title="${attr(a.title)}" data-thumb="${albumCover(a)}" aria-label="${attr(a.title)}">`,
  '  <div class="stage">',
  '    <div class="cine">',
  ...ph.map((p, k) => `      <figure class="slide${k ? '' : ' on'}" data-lb="${src(p.image)}" data-cap="${attr(capOf(p))}" data-t="${attr(p.title || '')}" data-c="${attr(p.caption || '')}">${pics(src(p.image), p.alt || p.title || '', 'kb')}</figure>`),
  '    </div>',
  '    <div class="cine-shade"></div>',
  '    <div class="cine-head">',
  `      <p class="label acc rv">Collection ${pad(i + 1)}${a.kicker ? ` · ${esc(a.kicker)}` : ''}</p>`,
  `      <h2 class="al-title">${masks([a.title || ''], 200)}</h2>`,
  a.blurb ? `      <p class="blurb rv" style="--d:500">${esc(a.blurb)}</p>` : null,
  '    </div>',
  '    <div class="cine-foot rv" style="--d:700">',
  `      <p class="cine-cap"><span class="cine-n label">01</span><span class="cine-t">${esc(ph[0]?.title || '')}</span><span class="cine-c label">${esc(ph[0]?.caption || '')}</span></p>`,
  `      <div class="bars">${ph.map((p, k) => `<button type="button" aria-label="Photo ${k + 1}${p.title ? ': ' + attr(p.title) : ''}"><i></i></button>`).join('')}</div>`,
  '    </div>',
  '  </div>',
  '</section>'];

// Street: 3 columns that drift in opposite directions, forever. Each column is written twice so
// the loop is seamless; the viewer de-duplicates by data-k. Few photos → every column shows them all, offset.
ALBUM.street = (a, i, ph, id) => {
  const cols = [0, 1, 2].map((c) => {
    const list = ph.length < 9
      ? ph.map((_, k) => (k + c * Math.ceil(ph.length / 3)) % ph.length)
      : ph.map((_, k) => k).filter((k) => k % 3 === c);
    while (list.length < 4) list.push(...list);
    return list;
  });
  const tile = (k, n, dup) => {
    const p = ph[k];
    return `<figure class="sw-ph ph${n % 3 === 1 ? ' wide' : ''}" data-lb="${src(p.image)}" data-cap="${attr(capOf(p))}" data-k="${k}"${dup ? ' aria-hidden="true"' : ''}>${pics(src(p.image), dup ? '' : p.alt || p.title || '')}</figure>`;
  };
  return [
    `<section class="spread dark s-street" id="${id}" data-title="${attr(a.title)}" data-thumb="${albumCover(a)}" aria-label="${attr(a.title)}">`,
    '  <div class="stage">',
    '    <div class="sw-wall">',
    ...cols.map((list, c) => `      <div class="sw-col" style="--n:${list.length}"><div class="sw-run">${[...list.map((k, n) => tile(k, n, false)), ...list.map((k, n) => tile(k, n, true))].join('')}</div></div>`),
    '    </div>',
    '    <div class="sw-shade"></div>',
    '    <div class="sw-side">',
    `      <p class="label acc rv">Collection ${pad(i + 1)}${a.kicker ? ` · ${esc(a.kicker)}` : ''}</p>`,
    `      <h2 class="al-title">${masks([a.title || ''], 200)}</h2>`,
    a.blurb ? `      <p class="blurb rv" style="--d:500">${esc(a.blurb)}</p>` : null,
    `      <p class="sw-cap rv" style="--d:700" aria-live="polite"><span class="label acc">${pad(ph.length)} frames</span><span class="sw-t"></span></p>`,
    '      <p class="sw-hint label rv" style="--d:850">Hover to stop the street</p>',
    '    </div>',
    '  </div>',
    '</section>'];
};
// Gallery: a lit wall, one framed print at a time, a museum label beside it.
ALBUM.gallery = (a, i, ph, id) => [
  `<section class="spread light s-gal" id="${id}" data-title="${attr(a.title)}" data-thumb="${albumCover(a)}" aria-label="${attr(a.title)}">`,
  '  <div class="stage">',
  '    <div class="gal-light" aria-hidden="true"></div>',
  '    <div class="gal-side">',
  `      <p class="label acc rv">Collection ${pad(i + 1)}${a.kicker ? ` · ${esc(a.kicker)}` : ''}</p>`,
  `      <h2 class="al-title">${masks([a.title || ''], 200)}</h2>`,
  a.blurb ? `      <p class="blurb rv" style="--d:500">${esc(a.blurb)}</p>` : null,
  '      <div class="st-btns rv" style="--d:800">',
  '        <button type="button" class="gal-prev" aria-label="Previous piece">←</button>',
  '        <button type="button" class="gal-next" aria-label="Next piece">→</button>',
  '      </div>',
  '    </div>',
  '    <div class="gal-wall">',
  ...ph.map((p, k) => `      <figure class="piece${k ? '' : ' on'}" data-lb="${src(p.image)}" data-cap="${attr(capOf(p))}" data-t="${attr(p.title || 'Untitled')}" data-c="${attr(p.caption || '')}"><div class="frame"><div class="mat">${pics(src(p.image), p.alt || p.title || '', 'art')}</div></div></figure>`),
  '    </div>',
  '    <div class="plaque rv" style="--d:900" aria-live="polite">',
  `      <p class="label"><b class="gal-i">${pad(1)}</b> / ${pad(ph.length)}</p>`,
  `      <p class="pl-t">${esc(ph[0]?.title || 'Untitled')}</p>`,
  `      <p class="pl-c">${esc(ph[0]?.caption || '')}</p>`,
  '      <p class="pl-m label">Photograph · darrarfs</p>',
  '    </div>',
  '  </div>',
  '</section>'];

R.photos = (c) => {
  const P = photosOf(c);
  const albums = (P.albums || []).filter((a) => albumPhotos(a).length);
  const cover = src(P.cover) || albums.map(albumCover).find(Boolean) || '';
  const mast = String(P.masthead || 'darrarfs').slice(0, 12);
  const letters = [...mast].map((ch, i) => `<span class="ch" style="--i:${i}">${esc(ch)}</span>`).join('');
  const out = [
    `<section class="spread dark s-cover" id="cover" data-title="Cover" data-thumb="${cover}" aria-label="Cover">`,
    '  <div class="stage">',
    cover ? `    <figure class="ph" id="coverph"><img class="px bw" src="${cover}" alt="${attr(P.coverAlt)}"><div class="spot" aria-hidden="true"><img class="px" src="${cover}" alt=""></div></figure>` : null,
    '    <div class="shade"></div>',
    '    <p class="cover-hint label rv" style="--d:1500">Move — find the colour</p>',
    `    <h1 class="mast" style="--len:${Math.max(5, [...mast].length)}" aria-label="${attr(mast)}">${letters}</h1>`,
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
    '    <p class="label acc rv">Foreword</p>',
    `    <h2 class="drift-s">${masks(P.foreword, 150, 150)}</h2>`,
    '    <span class="rule"></span>',
    P.signature ? `    <p class="sig rv" style="--d:1100">${esc(P.signature)}</p>` : null,
    '  </div></div>',
    '</section>');

  if (albums.length) {
    out.push(
      `<section class="spread dark s-dir" data-title="Collections" data-thumb="${albumCover(albums[0])}" aria-label="Collections">`,
      '  <div class="stage">',
      '    <div class="dir-side">',
      `      <p class="dir-head label rv"><span>Collections</span><span class="acc">${pad(albums.length)}</span></p>`,
      '      <ol class="dir-list" data-vscroll>',
      ...albums.map((a, i) => {
        const n = albumPhotos(a).length;
        return `        <li><a class="dir-row${i ? '' : ' on'}" href="#${albumId(a, i)}" data-i="${i}"><span class="dir-n label">${pad(i + 1)}</span><span class="dir-t">${esc(a.title)}</span><span class="dir-k label">${a.kicker ? esc(a.kicker) + ' · ' : ''}${n} photo${n === 1 ? '' : 's'}</span><span class="dir-go" aria-hidden="true">→</span></a></li>`;
      }),
      '      </ol>',
      '      <p class="dir-hint label rv" style="--d:900">Scroll the list · open a collection</p>',
      '    </div>',
      '    <div class="dir-view rv" style="--d:200" aria-hidden="true">',
      ...albums.map((a, i) => {
        const fan = albumPhotos(a).slice(1, 4).map((p, k) => `<img src="${src(p.image)}" alt="" loading="lazy" decoding="async" style="--k:${k}">`).join('');
        return `      <figure class="dir-img${i ? '' : ' on'}" data-i="${i}">${pics(albumCover(a), '', 'z', i > 0)}<figcaption class="dir-big">${esc(a.title)}</figcaption><div class="fan">${fan}</div></figure>`;
      }),
      `      <span class="dir-count label"><b>01</b> / ${pad(albums.length)}</span>`,
      '    </div>',
      '  </div>',
      '</section>');
    albums.forEach((a, i) => {
      const style = ALBUM_STYLES.includes(a.style) ? a.style : 'stack';
      out.push(...ALBUM[style](a, i, albumPhotos(a), albumId(a, i)));
    });
  }

  // Behind the lens: a magazine profile — portrait left, the story right (scrolls inside the page).
  const me = src(P.aboutImage);
  const who = (P.aboutName || []).map((x) => String(x).replace(/\*/g, '')).join(' ').trim();
  const paras = String(P.story || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const mins = Math.max(1, Math.round(paras.join(' ').split(/\s+/).length / 200));
  const body = paras.map((x, k) => `<p${k ? '' : ' class="lede"'}>${emph(x).replace(/\n/g, '<br>')}</p>`);
  if (P.quote && paras.length) body.splice(Math.ceil(paras.length / 2), 0, `<blockquote>${emph(P.quote)}</blockquote>`);
  const tags = (P.tags || []).length ? `<div class="tags">${P.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '';
  out.push(
    `<section class="spread light s-about" id="behind-the-lens" data-title="Behind the lens"${me ? ` data-thumb="${me}"` : ''} aria-label="Behind the lens">`,
    '  <div class="stage">',
    '    <div class="ab-fig">',
    me ? `      <figure class="ab-ph"><div class="ab-in">${pics(me, who ? `Portrait of ${who}` : 'Portrait', 'ab-img')}</div></figure>`
      : `      <div class="ab-ph ab-empty" aria-hidden="true"><span>${esc(mast)}</span></div>`,
    `      <p class="ab-cap label rv" style="--d:1200">${esc(who)}${P.place ? ` — ${esc(P.place)}` : ''}</p>`,
    '    </div>',
    '    <div class="ab-txt">',
    `      <p class="ab-kick label rv" style="--d:300"><span class="acc">Behind the lens</span>${paras.length ? `<span>${mins} min read</span>` : ''}</p>`,
    `      <h2>${masks(P.aboutName || [], 450)}</h2>`,
    P.aboutText ? `      <p class="ab-dek rv" style="--d:800">${emph(P.aboutText)}</p>` : null,
    paras.length
      ? `      <div class="ab-read rv" style="--d:950"><i class="ab-prog" aria-hidden="true"></i><div class="ab-body" data-vscroll tabindex="0" role="region" aria-label="The story">${body.join('')}${P.signature ? `<p class="ab-sign">${esc(P.signature)}</p>` : ''}${tags}</div></div>`
      : tags ? `      <div class="rv" style="--d:950">${tags}</div>` : null,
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
    `    <div class="colo label rv" style="--d:1000"><span>${esc(mast)} · Photographs · ${esc(P.issue)}</span><span>© Daryll Celestial</span></div>`,
    '  </div>',
    '</section>');

  const all = [P.cover, P.aboutImage, ...albums.flatMap((a) => [a.cover, ...albumPhotos(a).map((p) => p.image)])];
  if (all.some((x) => /photo-sample-/.test(x || ''))) out.push('<p class="sample label">Sample photos</p>');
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
