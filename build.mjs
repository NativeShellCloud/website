// Builds the Native Shell Cloud website into dist/: one page in English (/) and in
// Chinese (/zh-CN/). No dependencies: `node build.mjs`.
//
// Words live in copy/<lang>.json, with the same keys in both. Numbers,
// commands and code stay in this file, the same in every language.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AREAS, CATEGORIES_OF, ORG, PROJECTS } from './ecosystem.mjs';
import { CATEGORIES, CODE as DOC_CODE, FARM_OUT, FARM_TEST, FEATURES, PAGES as DOC_PAGES, REF as DOC_REF, pagesOf } from './docs.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const SITE = 'https://nativeshell.cloud';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

// Escaped words in which a flag, with the command before it and the target after it, is set
// as code: `--target`, `nshc migrate --to aws`. It never breaks at its dashes.
const say = (s) => esc(s).replace(/(?:nshc [a-z]+ (?:[a-z]+-\d+ )?)?--[a-z][a-z-]*(?: (?:cf|aws(?:\/[a-z]+)?|docker|\d+)\b)?/g, '<code class="flag">$&</code>');
// A line of parts keeps each dot with the part before it when it wraps.
const dotted = (s) => esc(s).replaceAll(' · ', '&nbsp;· ');

// What cloud.ts declares and the service behind it on each cloud, written by
// `make services` from the lists nshc deploy decides by.
const SERVICES = JSON.parse(await readFile(here('services.json'), 'utf8'));
for (const s of SERVICES) if (!DOC_PAGES.includes(FEATURES[s.name])) throw new Error(`docs: no page about ${s.name} (FEATURES in docs.mjs)`);

// ---- measured data -------------------------------------------------------
// One write a second to the fixed address during the Cloudflare -> AWS run of
// 2026-12-22 (docs/verification.md). [seconds since `nshc migrate` started, answer].
// A second with no entry is one where the previous request was still in flight.
const PROBE = [[-3,'ok'],[-1,'ok'],[0,'ok'],[1,'ok'],[3,'ok'],[4,'ok'],[5,'ok'],[7,'ok'],[8,'ok'],[10,'ok'],[11,'ok'],[13,'ok'],[14,'ok'],[15,'ok'],[17,'ok'],[18,'ok'],[19,'ok'],[21,'ok'],[22,'ok'],[24,'ok'],[25,'ok'],[26,'ok'],[28,'ok'],[29,'frozen'],[31,'frozen'],[32,'frozen'],[33,'frozen'],[35,'frozen'],[36,'frozen'],[37,'frozen'],[39,'frozen'],[40,'frozen'],[42,'frozen'],[43,'frozen'],[44,'frozen'],[46,'moved'],[47,'moved'],[48,'moved'],[50,'gap'],[51,'gap'],[53,'relogin'],[54,'relogin'],[55,'gap'],[57,'relogin'],[58,'relogin'],[59,'relogin'],[61,'relogin'],[62,'relogin'],[63,'relogin'],[65,'relogin'],[66,'relogin'],[67,'relogin'],[69,'relogin'],[70,'relogin']];
const T0 = -3, T1 = 70;
const LEGEND = [['ok', '0–28 s', '200'], ['frozen', '29–44 s', '409 frozen'], ['moved', '46–48 s', '409 moved'], ['gap', '50–55 s', '522'], ['relogin', '53 s →', '401']];
const SWATCH = { ok: 'var(--t-ok)', frozen: 'var(--t-frozen)', moved: 'var(--t-moved)', gap: 'var(--t-gap)', relogin: 'var(--t-relogin)' };

// The hosts the app test passed on live in copy/<lang>.json under clients.hosts.
// The last three ran through `nshc farm`: EC2 machines and a Device Farm phone.

// ---- code ----------------------------------------------------------------
const CMD = `nshc init todo --owner you@example.com
cd todo
nshc dev                       # run it on this machine

# deploy it: nshc alone lets cloud.ts pick, or say where
nshc deploy --target cf        # Worker + D1
nshc deploy --target aws       # Lambda + DynamoDB
nshc deploy --target docker    # a container + your PostgreSQL

# later, move the users and the data
nshc migrate --to aws`;

const CLOUD_TS = `import { app, auth, collection, field } from 'nsh-cloud'

export default app({
  auth: auth.emailOTP(),
  todos: collection({
    title: field.string().trim().min(1).max(200),
    done: field.boolean(false)
  }).owner()
})`;


// `nshc conformance https://nativeshell.cloud`, 2026-12-30, as printed.
const CONFORMANCE = `$ nshc conformance https://nativeshell.cloud
✓ health answers {ok, write_state, mail} without a token
✓ no token is 401 unauthenticated
✓ an unknown token is 401 unauthenticated
✓ signing out an unknown token is 200
✓ a code nobody was sent is 401 invalid_code
✓ a code request by a stranger answers 200 {ok} and nothing else
✓ a code request is held for at least 1.5s
✓ the site's home page is served as HTML
✓ a page the site does not have is 404
✓ a dot file is never served
✓ a collection without a token is 401 unauthenticated
✓ creating without a token is 401 unauthenticated
✓ updating without a token is 401 unauthenticated
✓ deleting without a token is 401 unauthenticated
– sign-in, reads and writes as a member  (not run: no sign-in given (--email or --token))

14 passed, 0 failed, 1 not run`;

// What a stranger's browser may send to this site's backend, and what the
// protocol says comes back. The page sends them when asked and shows the answer.
const PROBES = [
  ['GET', '/api/health', 'none', 200, ''],
  ['GET', '/api/notes', 'none', 401, 'unauthenticated'],
  ['POST', '/api/notes', 'none', 401, 'unauthenticated'],
  ['GET', '/api/notes', 'made-up', 401, 'unauthenticated'],
  ['DELETE', '/api/notes/<id>', 'none', 401, 'unauthenticated'],
];

function probe(c) {
  const p = c.probe;
  return `
      <div class="split probe" data-probe data-pass="${esc(p.pass)}" data-fail="${esc(p.fail)}" data-offline="${esc(p.offline)}" data-again="${esc(p.again)}">
        <div>
          <h3>${esc(p.title)}</h3>
          <p class="lead">${esc(p.lead)}</p>
          <p style="margin-top:1.25rem"><button class="button button--accent" type="button" data-probe-run hidden>${esc(p.run)}</button></p>
          <p class="note">${esc(p.note)}</p>
        </div>
        <ol class="probe__list">${PROBES.map(([m, path, token, status, code], i) => `
          <li data-method="${m}" data-path="${esc(path)}" data-token="${token}" data-status="${status}">
            <code>${m} ${esc(path)}${token === 'made-up' ? ' <i>+ Bearer ????</i>' : ''}</code>
            <span>${esc(p.says[i])}</span>
            <small>${esc(p.expect)} <b>${status}${code ? ' ' + code : ''}</b></small>
            <em data-got></em>
          </li>`).join('')}
        </ol>
      </div>`;
}

// A small highlighter: comments, strings, numbers, and a few words per language.
function highlight(code, lang) {
  if (lang === 'plain' || lang === 'log') return esc(code);
  const words = lang === 'ts' ? /^(import|from|export|default|const|let|for|if|break|try|catch|switch|case|throw|class|extends|interface|type|readonly|instanceof|await|true|false|null)$/ : /^(nshc|nsh|nsh-chaos|cargo|bun|cd|go|make|git|curl|export|scripts\/demo\.sh)$/;
  const re = lang === 'ts'
    ? /(\/\/[^\n]*)|('[^'\n]*')|(\b\d+\b)|([A-Za-z_]\w*(?=\())|([A-Za-z_]\w*)/g
    : /(#[^\n]*)|('[^'\n]*')|(--[a-z-]+)|()([A-Za-z_][\w./-]*)/g;
  let out = '', last = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(last, m.index));
    last = m.index + m[0].length;
    const [all, comment, string, third, call, word] = m;
    if (comment) out += `<span class="c">${esc(all)}</span>`;
    else if (string) out += `<span class="s">${esc(all)}</span>`;
    else if (third) out += `<span class="${lang === 'ts' ? 'n' : 'k'}">${esc(all)}</span>`;
    else if (call) out += `<span class="f">${esc(all)}</span>`;
    else if (word && words.test(word)) out += `<span class="${lang === 'ts' ? 'k' : 'f'}">${esc(all)}</span>`;
    else out += esc(all);
  }
  return out + esc(code.slice(last));
}

// The three dots mark a terminal; a file or an output has only its name.
const LIGHTS = '<span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>';

const codePanel = (file, code, lang, c, copy = false) => `
        <div class="panel">
          <div class="panel__bar">${file === 'Terminal' ? LIGHTS : ''}<b>${esc(file)}</b>${copy ? `<button class="copy" type="button" data-copy data-done="${esc(c.closing.copied)}" data-failed="${esc(c.closing.failed)}">${esc(c.closing.copy)}</button>` : ''}</div>
          <pre><code>${highlight(code, lang)}</code></pre>
        </div>`;

// The mark: a cloud with a command prompt in it. nshc is a command line that
// makes clouds, and that is all the mark says.
const LOGO = `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M9.1 26A6.5 6.5 0 0 1 7.19 13.29A8.6 8.6 0 0 1 24.03 12.37A6.9 6.9 0 0 1 22.5 26Z" fill="#93c821"/><path d="M11.7 13.4l3.9 3.7-3.9 3.7M17.8 20.8h3.9" stroke="#17181c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function timeline(c) {
  const seen = new Map(PROBE);
  const n = T1 - T0 + 1;
  let cells = '';
  for (let t = T0; t <= T1; t++) {
    const k = seen.get(t);
    cells += k ? `<i data-k="${k}" data-t="${t} s" data-say="${esc(c.timeline.says[k])}"></i>` : '<i></i>';
  }
  const tick = (t) => `<span style="left:${(((t - T0 + 0.5) / n) * 100).toFixed(2)}%">${t} s</span>`;
  const legend = LEGEND.map(([k, range, code], i) => `
            <li><i style="background:${SWATCH[k]}" aria-hidden="true"></i><span>${range}</span><code>${code}</code><span>${esc(c.timeline.legend[i])}</span></li>`).join('');
  return `
      <figure class="panel timeline" style="margin:0" data-timeline>
        <div class="panel__bar"><b>probe.log</b><span>${esc(c.timeline.bar)}</span><span class="tag">${esc(c.timeline.tag)}</span></div>
        <div class="panel__body">
          <figcaption class="timeline__head">${esc(c.timeline.title)}</figcaption>
          <div class="timeline__cells" role="img" aria-label="${esc(c.timeline.title)}" data-cells>${cells}</div>
          <div class="timeline__axis" aria-hidden="true">${[0, 29, 46, 57].map(tick).join('')}</div>
          <p class="timeline__readout" data-readout aria-live="polite">${esc(c.timeline.idle)}</p>
          <ul class="timeline__legend">${legend}
          </ul>
          <p class="note" style="margin-top:0.9rem">${esc(c.timeline.source)}</p>
        </div>
      </figure>`;
}


const GITHUB = 'https://github.com/NativeShellCloud/nshc';
const OCTOCAT = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.19c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"/></svg>';

const table = (cols, rows, strongLast = false) => `
      <div class="table-wrap">
        <table>
          <thead><tr>${cols.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map((r) => `
            <tr>${r.map((d, i) => `<td class="is-prose" data-th="${esc(cols[i])}">${strongLast && i === r.length - 1 ? `<strong>${esc(d)}</strong>` : esc(d)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>`;

// Loaded without blocking: where Google's font server is slow or blocked, the page shows in the system font.
const BARS = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 7h14M3 13h14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

// The frame every page shares. path is '' for the home page, and 'docs/' or
// 'docs/<page>/' for the docs, any number of directories deep; links are relative, so the site works under any address.
const OUT = '<svg viewBox="0 0 12 12" width="0.6em" height="0.6em" aria-hidden="true"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// One entry of the top navigation that opens a panel as wide as the page:
// columns of [heading, [[href, label, current?], ...]].
const CHEVRON = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function drop(label, cols, here = false) {
  return `
      <details class="drop" name="site-drop" data-drop>
        <summary${here ? ' class="is-here"' : ''}>${esc(label)}${CHEVRON}</summary>
        <div class="drop__panel">
          <div class="drop__inner">${cols.map(([head, links]) => `
            <div>
              <p>${esc(head)}</p>${links.map(([href, text, now]) => `
              <a href="${href}"${now ? ' aria-current="page"' : ''}${/^https:/.test(href) ? ' rel="noopener"' : ''}>${esc(text)}${/^https:/.test(href) ? OUT : ''}</a>`).join('')}
            </div>`).join('')}
          </div>
        </div>
      </details>`;
}

// What nshc does, in the categories of the docs: [category, documents]. Deploy, Farm
// and Watch lead to their pages, the others to their documents.
const MENU = [['ship', ['deploy', 'package', 'migration']], ['check', ['farm', 'watch']], ['build', ['auth', 'data', 'storage', 'hosting']]];

function frame(c, lang, path, title, description, main, ld = null) {
  const zh = lang === 'zh-CN';
  const depth = path.split('/').filter(Boolean).length;
  const section = path.split('/')[0];
  const up = '../'.repeat((zh ? 1 : 0) + depth);
  const home = '../'.repeat(depth) || './';
  const at = path ? home : '';
  const other = up + (zh ? '' : 'zh-CN/') + path;
  const enUrl = `${SITE}/${path}`;
  const zhUrl = `${SITE}/zh-CN/${path}`;
  const canonical = zh ? zhUrl : enUrl;
  const current = (s) => (section === s ? ' aria-current="page"' : '');
  const inDocs = section === 'docs';
  const feature = (g) => (PRODUCTS.includes(g) ? [`${at}${g}/`, c.products[g].name, section === g] : [`${at}docs/${g}/`, c.docs.guides[g][0]]);
  const doc = (s) => [`${at}docs/${s}/`, s.includes('/') ? c.docs.pages[s].h1 : c.docs.guides[s][0]];
  const pages = PRODUCTS.map((k) => `
      <a href="${at}${k}/"${current(k)}>${esc(c.products[k].name)}</a>`).join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0e1016" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="zh-CN" href="${zhUrl}">
<link rel="alternate" hreflang="x-default" href="${enUrl}">
<meta property="og:site_name" content="Native Shell Cloud">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:locale" content="${zh ? 'zh_CN' : 'en_US'}">
<meta property="og:locale:alternate" content="${zh ? 'en_US' : 'zh_CN'}">
<meta property="og:image" content="${SITE}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/assets/og.png">
<link rel="icon" href="${up}assets/favicon.svg" type="image/svg+xml">
<script>(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(!d)document.documentElement.classList.add('light')}catch(e){}})()</script>
<link rel="preload" href="${up}assets/figtree-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/site.css">${ld ? `\n${jsonLd(ld)}` : ''}
</head>
<body>
<a class="skip" href="#main">${esc(c.skip)}</a>
<header class="site-nav">
  <div class="site-nav__inner">
    <a class="brand" href="${home}" aria-label="Native Shell Cloud">${LOGO}<span>Native Shell Cloud</span></a>
    ${inDocs ? `<a class="brand__sub" href="${at}docs/">${esc(c.docs.nav)}</a>` : `<nav class="site-nav__links" aria-label="Native Shell Cloud">${drop(c.menu.features, MENU.map(([key, list]) => [c.docs.categories[key], list.map(feature)]), PRODUCTS.includes(section))}${drop(c.menu.resources, [
        [c.docs.nav, [[`${at}docs/`, c.docs.overview], doc('start'), doc('start/services')]],
        [c.docs.categories.lookup, ['cloud-ts', 'client', 'protocol', 'cli'].map(doc)],
        [c.menu.project, [[`${at}deploy/#status`, c.nav.status], [`${GITHUB}/blob/main/docs/verification.md`, c.nav.record], [GITHUB, 'GitHub'], ['https://nsh.dev', c.nav.nsh]]],
      ])}
      <a href="${at}ecosystem/"${current('ecosystem')}>${esc(c.nav.ecosystem)}</a>
    </nav>`}
    <div class="site-nav__end">
      <a class="icon-link" href="${GITHUB}" rel="noopener" aria-label="${esc(c.nav.github)}">${OCTOCAT}</a>
      <a class="lang-link" href="${other}" lang="${zh ? 'en' : 'zh-CN'}">${esc(c.nav.otherLang)}</a>
      ${inDocs ? '' : `<a class="nav-btn nav-btn--docs" href="${at}docs/">${esc(c.docs.nav)}</a>`}
      <a class="nav-btn nav-btn--primary" href="${at}docs/start/">${esc(c.start)}</a>
      <details class="nav-menu" data-menu>
        <summary aria-label="${esc(c.nav.menu)}">${BARS}</summary>
        <nav aria-label="${esc(c.nav.menu)}">${pages}
          <a class="is-first" href="${at}docs/"${current('docs')}>${esc(c.docs.nav)}</a>
          <a href="${at}ecosystem/"${current('ecosystem')}>${esc(c.nav.ecosystem)}</a>
          <a class="is-first" href="${GITHUB}" rel="noopener">GitHub</a>
          <a href="${other}" lang="${zh ? 'en' : 'zh-CN'}">${esc(c.nav.otherLang)}</a>
        </nav>
      </details>
    </div>
  </div>
</header>

<main id="main">${main}</main>

<footer class="footer">
  <div class="footer__cols">
    <div class="footer__about">
      <a class="brand" href="${home}">${LOGO}<span>Native Shell Cloud</span></a>
      <p>${esc(c.footer.line)}</p>
    </div>
    <nav aria-label="${esc(c.footer.cols[0])}">
      <h2>${esc(c.footer.cols[0])}</h2>${pages}
      <a href="${at}ecosystem/"${current('ecosystem')}>${esc(c.nav.ecosystem)}</a>
    </nav>
    <nav aria-label="${esc(c.footer.cols[1])}">
      <h2>${esc(c.footer.cols[1])}</h2>${['start', 'cloud-ts', 'deploy', 'package', 'migration', 'protocol', 'cli'].map((g) => `
      <a href="${at}docs/${g}/">${esc(c.docs.guides[g][0])}</a>`).join('')}
    </nav>
    <nav aria-label="${esc(c.footer.cols[2])}">
      <h2>${esc(c.footer.cols[2])}</h2>
      <a href="${at}deploy/#status">${esc(c.nav.status)}</a>
      <a href="${at}deploy/#security">${esc(c.nav.security)}</a>
      <a href="${GITHUB}/blob/main/docs/verification.md" rel="noopener">${esc(c.nav.record)}</a>
      <a href="${GITHUB}" rel="noopener">GitHub</a>
      <a href="https://nsh.dev" rel="noopener">${esc(c.nav.nsh)}</a>
    </nav>
  </div>
  <div class="footer__inner">
    <span>${esc(c.badge)}</span>
    <span>${esc(c.footer.independent)}</span>
    <div class="segmented footer__end" role="group" aria-label="${esc(c.nav.theme)}">
      <button type="button" data-theme="system" aria-pressed="true">${esc(c.nav.system)}</button>
      <button type="button" data-theme="light" aria-pressed="false">${esc(c.nav.light)}</button>
      <button type="button" data-theme="dark" aria-pressed="false">${esc(c.nav.dark)}</button>
    </div>
  </div>
</footer>
<script type="module" src="${up}assets/site.js"></script>
</body>
</html>
`;
}

const MOVE_CMD = `nshc migrate --to aws --dry-run
nshc migrate --to aws
nshc status

# when the old end is no longer needed
nshc destroy cf-01`;

const rowList = (rows) => `
          <ul class="rows rows--guide">${rows.map(([k, v]) => `
            <li><b>${esc(k)}</b><span>${say(v)}</span></li>`).join('')}
          </ul>`;

// ---- the features with a page of their own: deploy/, farm/, watch/ ---------------------------------
// The words are c.products[key] (copy/<lang>.json). A section may have a panel
// here, by its position: [file, code, language].
const PRODUCTS = ['deploy', 'package', 'farm', 'watch'];
const PRODUCT_CODE = {
  deploy: [
    ['Terminal', `nshc init todo --owner you@example.com
cd todo
nshc dev                       # http://127.0.0.1:8787, code 123456`, 'sh'],
  ],
  package: [
    ['Terminal', DOC_CODE['package.origin'][2], 'sh'],
    ['Terminal', `${DOC_CODE['package.push'][2]}

${DOC_CODE['package.release'][2]}`, 'sh'],
    ['Terminal', DOC_CODE['package.stop'][2], 'sh'],
  ],
  farm: [
    ['Terminal', FARM_OUT, 'log'],
    ['App.test.tsx', FARM_TEST, 'ts'],
    ['Terminal', `nshc farm                                # headless, on this machine
nshc farm --on headless,web,tui,macos    # the devices this machine has
NSHC_AWS_REMOTE=1 nshc farm --on linux,windows,android`, 'sh'],
  ],
  watch: [
    ['Terminal', DOC_CODE['watch.out'][2], 'log'],
    ['Terminal', DOC_CODE['watch.cloud'][2], 'sh'],
    ['Terminal', `nshc dev --watch                 # serve the app, record requests and checks
nshc watch dashboard | pbcopy    # the dashboard, to paste into GrepDash`, 'sh'],
  ],
};
const PRODUCT_LINKS = {
  deploy: [['docs/deploy/', (c) => c.products.docs], ['docs/start/', (c) => c.start]],
  package: [['docs/package/', (c) => c.products.docs], ['docs/package/start/', (c) => c.start]],
  farm: [['docs/farm/', (c) => c.products.docs], ['docs/start/', (c) => c.start]],
  watch: [['docs/watch/', (c) => c.products.docs], ['docs/start/', (c) => c.start]],
};

function product(c, lang, key) {
  const p = c.products[key];
  // The five sections of deployBands end on a tinted one.
  const shift = key === 'deploy' ? 1 : 0;
  const band = (s, i) => {
    const code = PRODUCT_CODE[key][i];
    const bars = PRODUCT_BARS[key]?.[i];
    return `
  <section class="band${(i + shift) % 2 === 0 ? ' band--tinted' : ''}">
    <div class="band__inner beside">
      <div class="beside__say">
        <h2>${esc(s.title)}</h2>
        <p class="lead">${say(s.lead)}</p>
      </div>
      <div class="stack">${code ? codePanel(code[0], code[1], code[2], c, code[2] === 'sh') : ''}${bars ? barList(s.rows, bars) : rowList(s.rows)}
      </div>
    </div>
  </section>`;
  };
  const others = PRODUCTS.filter((k) => k !== key);
  const main = `
  <section class="hero hero--page hero--product">
    <div class="band__inner">
      <div class="hero__split">
      <div>
      <p class="product__kicker"><b>${esc(p.name)}</b></p>
      <h1>${esc(p.h1)}</h1>
      <p class="hero__lead">${say(p.lead)}</p>
      <div class="hero__actions">${PRODUCT_LINKS[key].map(([href, label], i) => `
        <a class="button ${i === 0 ? 'button--accent' : 'button--secondary'}" href="../${href}">${esc(label(c))}</a>`).join('')}
      </div>
      </div>
      <figure class="board" aria-label="${esc(p.board.title)}">
        <figcaption><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><code>${esc(p.board.title)}</code></figcaption>
        <ul>${p.board.rows.map(([state, name, detail, value]) => `
          <li${state === 'todo' ? ' class="todo"' : ''}><i aria-hidden="true"></i><b>${esc(name)}</b><span>${esc(detail)}</span><em>${esc(value)}</em></li>`).join('')}
        </ul>
      </figure>
      </div>${p.facts.length ? `
      <dl class="facts">${p.facts.map(([n, unit, what]) => `
        <div><dt>${esc(what)}</dt><dd>${esc(n)}<small>${esc(unit)}</small></dd></div>`).join('')}
      </dl>` : ''}
    </div>
  </section>
${key === 'deploy' ? deployBands(c) : ''}${p.sections.map(band).join('\n')}

  <section class="band${(p.sections.length + shift) % 2 === 0 ? ' band--tinted' : ''}" id="status">
    <div class="band__inner">
      <h2>${esc(c.status.title)}</h2>
      <p class="lead">${esc(c.status.lead)}</p>
      <div class="split">
        <div>
          <h3>${esc(c.status.doneTitle)}</h3>
          <ul class="points">${p.done.map((x) => `
            <li>${say(x)}</li>`).join('')}
          </ul>
        </div>
        <div>
          <h3>${esc(c.status.openTitle)}</h3>
          <ul class="points points--open">${p.open.map((x) => `
            <li>${say(x)}</li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  </section>

  <section class="band">
    <div class="band__inner">
      <div class="products products--rest">${others.map((k) => productCard(c, k, '../')).join('')}
      </div>
    </div>
  </section>

  <section class="band band--tinted closing closing--plain">
    <div class="band__inner">
      <h2>${esc(p.cta.title)}</h2>
      <p class="lead">${esc(p.cta.body)}</p>
      <div class="closing__actions">
        <a class="button button--accent button--big" href="../${PRODUCT_LINKS[key][1][0]}">${esc(c.start)}</a>
        <a class="button button--secondary button--big" href="${GITHUB}" rel="noopener">GitHub</a>
      </div>
    </div>
  </section>
`;
  const hero = `
  <script type="module" src="${lang === 'zh-CN' ? '../../' : '../'}assets/hero.js"></script>
`;
  const rootUrl = `${SITE}/${lang === 'zh-CN' ? 'zh-CN/' : ''}`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: p.title, description: p.description, url: `${rootUrl}${key}/`, inLanguage: lang },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Native Shell Cloud', item: rootUrl },
        { '@type': 'ListItem', position: 2, name: p.name, item: `${rootUrl}${key}/` },
      ] },
    ],
  };
  return frame(c, lang, `${key}/`, p.title, p.description, main + (key === 'deploy' ? hero : ''), ld);
}

// Rows of a section drawn with a bar each: how long a run took, in seconds.
const PRODUCT_BARS = { farm: { 3: [146, 159, 140, 13] } };
function barList(rows, values) {
  const most = Math.max(...values);
  return `
        <ul class="bars">${rows.map(([name, text], i) => `
          <li><b>${esc(name)}</b><span class="bars__track"><i style="width:${Math.max(2, Math.round((values[i] / most) * 100))}%"></i></span><span>${esc(text)}</span></li>`).join('')}
        </ul>`;
}

function productCard(c, key, at) {
  const p = c.products[key];
  return `
        <a class="product" href="${at}${key}/">
          <span class="product__top"><b>${esc(p.name)}</b></span>
          <span class="product__line">${esc(p.line)}</span>
          <span class="product__more">${esc(c.products.more)} →</span>
        </a>`;
}

// ---- the docs: docs/, docs/<document>/ and docs/<document>/<page>/ ---------
// The words are c.docs (copy/<lang>.json); code, output and the code columns
// of tables are in docs.mjs. A page is sections of blocks:
//   ['p', text] ['h', text] ['note', text] ['list', items] ['steps', items]
//   ['code', key]                  a panel from DOC_CODE
//   ['table', cols, rows]          words only
//   ['ref', key, cols, rows]       code cells from DOC_REF[key], then the words
//   ['map']                        every feature, and the service behind it on each cloud
//   ['clouds', service, rows]      one service of services.json, a column a cloud; the first row is the product
// Text may hold `code`, **strong** and [links](doc:deploy/reference#env | home:#status | repo:docs/x.md | https://... | #id).
function rich(s, home, docs, here) {
  const href = (to) => {
    if (to.startsWith('#')) {
      if (!sectionIds[here]?.includes(to.slice(1))) throw new Error(`docs: ${here} links to its section ${to}, which it does not have`);
      return to;
    }
    if (to.startsWith('https://')) return to;
    const [kind, rest] = [to.slice(0, to.indexOf(':')), to.slice(to.indexOf(':') + 1)];
    if (kind === 'doc') {
      const [slug, frag] = rest.split('#');
      if (!DOC_PAGES.includes(slug)) throw new Error(`docs: link to unknown page ${to}`);
      if (frag && !sectionIds[slug].includes(frag)) throw new Error(`docs: link to unknown section ${to}`);
      return `${docs}${slug}/${frag ? '#' + frag : ''}`;
    }
    if (kind === 'home') return `${home}${rest}`;
    if (kind === 'repo') return `${GITHUB}/blob/main/${rest}`;
    throw new Error(`docs: unknown link ${to}`);
  };
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, to) => {
      const target = href(to);
      return `<a href="${target}"${target.startsWith('https://') ? ' rel="noopener"' : ''}>${text}</a>`;
    });
}

// The products behind a service on one cloud, in the page's language.
function productsOn(on, c) {
  return on.native.map((name) => {
    if (!c.docs.products[name]) throw new Error(`docs: docs.products has no name for "${name}"`);
    return `<b>${esc(c.docs.products[name])}</b>`;
  }).join(` ${esc(c.docs.or)} `);
}

function featureMap(c, r) {
  const m = c.docs.map;
  return `
        <div class="table-wrap">
          <table class="map">
            <thead><tr>${m.cols.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
            <tbody>${SERVICES.map((s) => {
              const [title, what] = c.docs.features[s.name];
              return `
              <tr><td>${r(`[${title}](doc:${FEATURES[s.name]})`)}<span>${esc(what)}</span>${s.declared === 'generated' ? `<small>${esc(m.generated)}</small>` : `<code>${esc(s.declared)}</code>`}</td>${s.on.map((on, i) => `<td data-th="${esc(m.cols[i + 1])}">${productsOn(on, c)}</td>`).join('')}</tr>`;
            }).join('')}
            </tbody>
          </table>
        </div>`;
}

function docBlock(block, c, r) {
  const [kind, a, b, d] = block;
  // A cell of sentences needs room; a cell of code or a word does not. On a
  // phone each row becomes a block and data-th labels its cells.
  const prose = (x) => x.replace(/<code>.*?<\/code>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '.').length > 40;
  const tableOf = (cols, rows) => {
    if (rows.some((cells) => cells.length !== cols.length)) throw new Error(`docs: a row under "${cols.join(' | ')}" does not have ${cols.length} cells`);
    return `
        <div class="table-wrap">
          <table>
            <thead><tr>${cols.map((x) => `<th scope="col">${esc(x).replace(/`([^`]+)`/g, '<code>$1</code>')}</th>`).join('')}</tr></thead>
            <tbody>${rows.map((cells) => `
              <tr>${cells.map((x, i) => `<td data-th="${esc(cols[i].replaceAll('`', ''))}"${prose(x) ? ' class="is-prose"' : ''}>${x}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </div>`;
  };
  switch (kind) {
    case 'p': return `
        <p>${r(a)}</p>`;
    case 'h': return `
        <h3>${r(a)}</h3>`;
    case 'note': return `
        <p class="callout">${r(a)}</p>`;
    case 'list': return `
        <ul>${a.map((x) => `<li>${r(x)}</li>`).join('')}</ul>`;
    case 'steps': return `
        <ol>${a.map((x) => `<li>${r(x)}</li>`).join('')}</ol>`;
    case 'code': {
      if (!DOC_CODE[a]) throw new Error(`docs: no code sample ${a}`);
      const [file, lang, text, copy] = DOC_CODE[a];
      return codePanel(c.docs.labels[file] ?? file, text, lang, c, copy);
    }
    case 'table': return tableOf(a, b.map((cells) => cells.map(r)));
    case 'map': return featureMap(c, r);
    case 'clouds': {
      const { on } = SERVICES.find((s) => s.name === a);
      if (b.some((row) => row.length !== on.length + 1)) throw new Error(`docs: a row about ${a} does not have a cell for each cloud`);
      const rows = [[esc(c.docs.map.row), ...on.map((x) => productsOn(x, c))], ...b.map((cells) => cells.map(r))];
      return tableOf(['', ...c.docs.map.cols.slice(1)], rows).replace('<table>', '<table class="clouds">');
    }
    case 'ref': {
      const codes = DOC_REF[a];
      if (!codes || codes.length !== d.length) throw new Error(`docs: table ${a} has ${codes?.length} code rows and ${d.length} rows of words`);
      const cell = (x) => (x ? x.split('\n').map((line) => `<code>${esc(line)}</code>`).join('<br>') : '');
      return tableOf(b, codes.map((row, i) => [...row.map(cell), ...d[i].map(r)]));
    }
  }
  throw new Error(`docs: unknown block ${kind}`);
}

// Plain text of a line that may hold code and links, for <meta>.
const plain = (s) => s.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

// The sidebar: every document by category, and under the one being read its pages.
// base leads to docs/ from the page.
function docNav(c, slug, base) {
  const d = c.docs;
  const guide = slug.split('/')[0] || 'start';
  const link = (s, label) => `<a href="${base}${s}/"${s === slug ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
  return `
      <nav class="docs__nav" aria-label="${esc(d.nav)}">${CATEGORIES.map(([key, guides]) => `
        <p>${esc(d.categories[key])}</p>
        <ul>${guides.map((g) => `
          <li${g === guide ? ' class="is-open"' : ''}>${link(g, d.guides[g][0])}${g === guide ? `
            <ul>${pagesOf(g).slice(1).map((s) => `<li>${link(s, d.pages[s].h1)}</li>`).join('')}</ul>` : ''}</li>`).join('')}
        </ul>`).join('')}
      </nav>`;
}

// The frame of a docs page: the sidebar (a menu on a narrow screen), the text, and what is on the page.
const docFrame = (c, nav, [name, title], article, toc) => `
  <div class="docs">
    <aside class="docs__side">${nav}
    </aside>
    <article class="docs__main">
      <details class="docs__menu" data-menu>
        <summary><span>${esc(name)}</span><b>${esc(title)}</b></summary>${nav}
      </details>${article}
    </article>${toc.length > 1 ? `
    <nav class="docs__toc" aria-label="${esc(c.docs.onPage)}">
      <p>${esc(c.docs.onPage)}</p>
      <ul>${toc.map(([id, title]) => `<li><a href="#${id}">${esc(title)}</a></li>`).join('')}</ul>
    </nav>` : ''}
  </div>
`;

// slug is one of DOC_PAGES, or '' for the index, which lists the documents and what each is for.
function docPage(c, lang, slug) {
  const d = c.docs;
  const guide = slug.split('/')[0];
  const base = '../'.repeat(slug.split('/').filter(Boolean).length) || './';
  const home = base === './' ? '../' : `../${base}`;
  const r = (s) => rich(s, home, base, slug);
  const nav = docNav(c, slug, base);
  if (!slug) {
    const article = `
      <h1>${esc(d.index.h1)}</h1>
      <p class="docs__lead">${r(d.index.lead)}</p>${CATEGORIES.map(([key, guides]) => `
      <section id="${key}">
        <h2><a href="#${key}">${esc(d.categories[key])}</a></h2>
        <div class="docs__index">${guides.map((g) => `
          <a href="${g}/"><b>${esc(d.guides[g][0])}</b><span>${r(d.guides[g][1])}</span></a>`).join('')}
        </div>
      </section>`).join('')}
      <section id="before">
        <h2><a href="#before">${esc(d.index.statusTitle)}</a></h2>
        <ul>${d.index.status.map((x) => `<li>${r(x)}</li>`).join('')}</ul>
      </section>`;
    const toc = [...CATEGORIES.map(([key]) => [key, d.categories[key]]), ['before', d.index.statusTitle]];
    const rootUrl = `${SITE}/${lang === 'zh-CN' ? 'zh-CN/' : ''}`;
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: d.index.title, description: d.index.description, url: `${rootUrl}docs/`, inLanguage: lang },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Native Shell Cloud', item: rootUrl },
          { '@type': 'ListItem', position: 2, name: d.nav, item: `${rootUrl}docs/` },
        ] },
      ],
    };
    return frame(c, lang, 'docs/', d.index.title, d.index.description, docFrame(c, nav, [d.nav, d.overview], article, toc), ld);
  }
  const pg = d.pages[slug];
  const name = d.guides[guide][0];
  const category = CATEGORIES.find(([, guides]) => guides.includes(guide))[0];
  // The pager follows the sidebar, from one document into the next.
  const i = DOC_PAGES.indexOf(slug);
  const turn = (s, label, cls = '') => `
        <a${cls} href="${base}${s}/"><small>${label}</small><b>${esc(s.split('/')[0] === guide ? d.pages[s].h1 : s.includes('/') ? `${d.guides[s.split('/')[0]][0]} · ${d.pages[s].h1}` : d.guides[s][0])}</b></a>`;
  const [prev, next] = [DOC_PAGES[i - 1], DOC_PAGES[i + 1]];
  const article = `
      <nav class="docs__crumbs" aria-label="${esc(d.crumbs)}"><a href="${base}#${category}">${esc(d.categories[category])}</a>${slug === guide ? '' : `<a href="${base}${guide}/">${esc(name)}</a>`}</nav>
      <h1>${esc(pg.h1)}</h1>
      <p class="docs__lead">${r(pg.lead)}</p>${pg.sections.map((s) => `
      <section id="${s.id}">
        <h2><a href="#${s.id}">${esc(s.title)}</a></h2>${s.blocks.map((b) => docBlock(b, c, r)).join('')}
      </section>`).join('')}
      <nav class="docs__pager" aria-label="${esc(d.prev)} / ${esc(d.next)}">${prev ? turn(prev, `← ${esc(d.prev)}`) : ''}${next ? turn(next, `${esc(d.next)} →`, ' class="is-next"') : ''}
      </nav>`;
  const rootUrl = `${SITE}/${lang === 'zh-CN' ? 'zh-CN/' : ''}`;
  const pageUrl = `${rootUrl}docs/${slug}/`;
  const crumbs = [
    { '@type': 'ListItem', position: 1, name: 'Native Shell Cloud', item: rootUrl },
    { '@type': 'ListItem', position: 2, name: d.nav, item: `${rootUrl}docs/` },
    ...(slug === guide ? [] : [{ '@type': 'ListItem', position: 3, name, item: `${rootUrl}docs/${guide}/` }]),
    { '@type': 'ListItem', position: slug === guide ? 3 : 4, name: pg.h1, item: pageUrl },
  ];
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'TechArticle', headline: pg.h1, description: plain(pg.lead), url: pageUrl, inLanguage: lang },
      { '@type': 'BreadcrumbList', itemListElement: crumbs },
    ],
  };
  const docTitle = pg.h1 === name ? `${pg.h1} · ${d.nav} — Native Shell Cloud` : `${pg.h1} · ${name} — Native Shell Cloud`;
  return frame(c, lang, `docs/${slug}/`, docTitle, plain(pg.lead), docFrame(c, nav, [name, pg.h1], article, pg.sections.map((s) => [s.id, s.title])), ld);
}

// The docs of both languages must have the same sections, samples and tables.
function docOutline(c) {
  return DOC_PAGES.map((s) => c.docs.pages[s].sections.map((x) => [x.id, x.blocks.map((b) => (b[0] === 'code' || b[0] === 'ref' ? `${b[0]}:${b[1]}` : b[0]))]));
}

// The way of a request: the app, its one address, and the clouds that may be behind it.
const pathFigure = (c) => `
        <div class="path" data-path>
          <div class="path__node"><b>${esc(c.clouds.path.app)}</b><span>${esc(c.clouds.path.appSub)}</span></div>
          <span class="path__link" aria-hidden="true"></span>
          <div class="path__node is-accent"><b>${esc(c.clouds.path.entry)}</b><span>${esc(c.clouds.path.entrySub)}</span></div>
          <span class="path__link path__link--fork" aria-hidden="true"></span>
          <div class="path__ends">
            <div class="path__node" data-cloud="cf"><b>${esc(c.clouds.path.cf)}</b><div><span>${dotted(c.clouds.path.cfSub)}</span><em>${esc(c.tree.here)}</em></div></div>
            <div class="path__node" data-cloud="aws"><b>${esc(c.clouds.path.aws)}</b><div><span>${dotted(c.clouds.path.awsSub)}</span><em>${esc(c.tree.here)}</em></div></div>
            <div class="path__node" data-cloud="docker"><b>${esc(c.clouds.path.docker)}</b><div><span>${dotted(c.clouds.path.dockerSub)}</span><em>${esc(c.tree.here)}</em></div></div>
          </div>
        </div>`;

// Package: the way of a build from its signature to the installed apps.
const flowFigure = (c) => `
      <div class="path path--flow" data-flow>${c.products.package.flow.map(([name, what], i) => `${i ? `
        <div class="path__link" aria-hidden="true"></div>` : ''}
        <div class="path__node"><i class="flow__stage" aria-hidden="true"></i><b>${esc(name)}</b><span>${esc(what)}</span></div>`).join('')}
      </div>`;

// Farm: every test on every device. The three tests are those of the Todo app, and
// all of them passed on these seven devices (docs/verification.md).
function matrixFigure(c) {
  const { tests, devices, here, there } = c.products.farm.matrix;
  return `
      <div class="matrix" data-matrix role="img" aria-label="${esc(`${tests.join(', ')} × ${devices.join(', ')}`)}">
        <span class="matrix__group" style="--from:0;--n:4">${esc(here)}</span><span class="matrix__group" style="--from:4;--n:3">${esc(there)}</span>${devices.map((d, i) => `
        <b class="matrix__device" style="--d:${i}">${esc(d)}</b>`).join('')}${tests.map((t, i) => `
        <span class="matrix__test" style="--t:${i}">${esc(t)}</span>${devices.map((_, d) => `<i style="--d:${d};--t:${i}" data-key="${d}.${i}">✓</i>`).join('')}`).join('')}
      </div>`;
}

// Watch: checks along a line, and what is checked.
const scopeFigure = (c) => `
      <div class="scope" data-scope>
        <div class="scope__screen" aria-hidden="true"><svg viewBox="0 0 600 200" preserveAspectRatio="none"><path d="M0 120C40 100 70 135 110 118S180 104 220 122 290 128 320 112 350 40 380 42 410 116 440 120 520 104 600 116"/></svg></div>
        <ul>${c.products.watch.sections[0].rows.map(([name, what]) => `
          <li><b>${esc(name)}</b><span>${esc(what)}</span></li>`).join('')}
        </ul>
      </div>`;

// ---- the home page: one section a product ---------------------------------
// The cards above say what each is for; a section shows it and gives its measured
// numbers. The rest, and what is not there yet, is on the product's own page.
function homeProduct(c, key, tinted, show) {
  const p = c.products[key];
  return `
  <section class="band${tinted ? ' band--tinted' : ''} intro" id="${key}">
    <div class="band__inner">
      <h2>${esc(p.name)}</h2>${show}
      <dl class="numbers__row">${p.facts.map(([n, unit, what]) => `
        <div><dt>${esc(what)}</dt><dd>${esc(n)}<small>${esc(unit)}</small></dd></div>`).join('')}
      </dl>
      <p class="intro__foot"><a href="${key}/">${esc(c.products.about.replace('{name}', p.name))} →</a></p>
    </div>
  </section>`;
}
const homeDeploy = (c) => homeProduct(c, 'deploy', true, pathFigure(c));
const homePackage = (c) => homeProduct(c, 'package', false, flowFigure(c));
const homeFarm = (c) => homeProduct(c, 'farm', true, matrixFigure(c));
const homeWatch = (c) => homeProduct(c, 'watch', false, scopeFigure(c));

// ---- the ecosystem: ecosystem/ ---------------------------------------------
// The organization's projects (ecosystem.mjs) as a map: an area a box, a category a
// row of tiles. A tile opens a card (a popover, no script) with what the project is and
// the way to its own page. The words are c.ecosystem; a project's id is its key.
const ecoTag = (c, version) => (!version ? '' : `<span class="tag">${esc(/^\d/.test(version) ? version : c.ecosystem[version])}</span>`);

const featureIcon = (d) => `<svg viewBox="0 0 32 32" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const FEATURE_ICONS = {
  deploy: featureIcon('M16 21V6M10 12l6-6 6 6M6 20v5h20v-5'),
  package: featureIcon('M16 4l11 6v12l-11 6-11-6V10zM5 10l11 6 11-6M16 16v12'),
  farm: featureIcon('M4 7h16v11H4zM9 23h6M12 18v5M23 11h5v14h-5z'),
  watch: featureIcon('M3 17h6l3-9 6 17 3-8h8'),
};

function ecosystem(c, lang) {
  const e = c.ecosystem;
  const zh = lang === 'zh-CN';
  const up = zh ? '../../' : '../';
  const mark = (icon) => (icon.includes('.') ? `<img src="${up}assets/${icon}" width="44" height="44" loading="lazy" decoding="async" alt="">` : `<i class="tile__letters" aria-hidden="true">${esc(icon)}</i>`);
  const link = (href, label) => (/^https:/.test(href) ? `<a href="${href}" rel="noopener">${esc(label)}${OUT}</a>` : `<a href="../${href}">${esc(label)} →</a>`);
  const project = ([key, name, version, icon, page, repo, zhPage]) => {
    const [short, about] = e.projects[key];
    const targetPage = zh && zhPage ? zhPage : page;
    return `
            <li id="${key}">
              <button class="tile" type="button" popovertarget="about-${key}">${mark(icon)}<b>${esc(name)}</b><span>${esc(short)}</span></button>
              <div class="about" id="about-${key}" popover role="dialog" aria-label="${esc(name)}">
                <p class="about__name">${mark(icon)}<b>${esc(name)}</b>${ecoTag(c, version)}</p>
                <p>${esc(about)}</p>
                <p class="about__links">${targetPage ? link(targetPage, e.visit.replace('{name}', name)) : ''}${link(`${ORG}/${repo}`, 'GitHub')}</p>
              </div>
            </li>`;
  };
  // The features of nshc that have a page of their own: tiles like the projects', but links.
  const parts = `
          <div class="map__category">
            <h3>${esc(c.menu.features)}</h3>
            <ul class="map__features">${PRODUCTS.map((k) => `
            <li><a class="tile" href="../${k}/">${FEATURE_ICONS[k]}<b>${esc(c.products[k].name)}</b><span>${esc(c.products[k].h1)}</span></a></li>`).join('')}
            </ul>
          </div>`;
  const main = `
  <section class="hero hero--page">
    <div class="band__inner">
      <h1>${esc(e.h1)}</h1>
      <p class="hero__lead">${esc(e.lead)}</p>
    </div>
  </section>
  <section class="band">
    <div class="band__inner map">${AREAS.map(([a, list]) => `
      <section class="map__area map__area--${a}" id="${a}">
        <header><h2>${esc(e.areas[a][0])}</h2><p>${esc(e.areas[a][1])}</p></header>
        <div class="map__body">${list.map(([k, projects]) => `
          <div class="map__category">
            <h3>${esc(e.categories[k])}</h3>
            <ul>${projects.map(project).join('')}
            </ul>
          </div>`).join('')}${a === 'cloud-for-nsh' ? parts : ''}
        </div>
      </section>`).join('')}
    </div>
  </section>
`;
  const rootUrl = `${SITE}/${lang === 'zh-CN' ? 'zh-CN/' : ''}`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', name: e.title, description: e.description, url: `${rootUrl}ecosystem/`, inLanguage: lang },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Native Shell Cloud', item: rootUrl },
        { '@type': 'ListItem', position: 2, name: e.name, item: `${rootUrl}ecosystem/` },
      ] },
    ],
  };
  return frame(c, lang, 'ecosystem/', e.title, e.description, main, ld);
}

// On the home page, which is nshc's: a card for each of the other areas of the map.
const homeEcosystem = (c) => `
  <section class="band band--tinted intro" id="ecosystem">
    <div class="band__inner">
      <h2>${esc(c.ecosystem.home.title)}</h2>
      <p class="lead">${esc(c.ecosystem.home.lead)}</p>
      <div class="products products--two">${AREAS.filter(([a]) => a !== 'cloud-for-nsh').map(([a]) => `
        <a class="product" href="ecosystem/#${a}">
          <span class="product__top"><b>${esc(c.ecosystem.areas[a][0])}</b></span>
          <span class="product__line">${esc(c.ecosystem.home[a])}</span>
          <span class="product__more">${esc(c.ecosystem.home.more)} →</span>
        </a>`).join('')}
      </div>
    </div>
  </section>`;

// ---- the Deploy page: what the command does, on each cloud, and the proof ---
const deployBands = (c) => `
  <section class="band band--tinted pillar" id="how">
    <div class="band__inner">
      <h2>${say(c.cmd.title)}</h2>
      <div class="pillar__grid">
        <div class="pillar__show">${codePanel('Terminal', CMD, 'sh', c, true)}
          <p class="note">${esc(c.cmd.note)}</p>
        </div>
        <aside>
          <p class="pillar__say">${say(c.cmd.lead)}</p>
          <p class="pillar__label">${esc(c.pillar.targets)}</p>
          <ul class="pillar__list">${c.cmd.rows.map((r) => `
            <li><b>${esc(r[0])}</b><span>${say(r[1])}</span><small>${esc(r[2])}</small></li>`).join('')}
          </ul>
          <p class="pillar__more"><a href="../docs/deploy/">${esc(c.cmd.more)} →</a><a href="../docs/cli/">${esc(c.docs.guides.cli[0])} →</a></p>
        </aside>
      </div>
    </div>
  </section>

  <section class="band">
    <div class="band__inner">
      <h2>${esc(c.clouds.title)}</h2>
      <p class="lead">${esc(c.clouds.lead)}</p>${pathFigure(c)}${table(c.clouds.cols, c.clouds.rows)}
      <p class="note">${esc(c.clouds.note)}</p>
      <p class="pillar__more"><a href="../docs/start/services/">${esc(c.clouds.more)} →</a></p>
    </div>
  </section>

  <section class="band band--tinted pillar pillar--flip">
    <div class="band__inner">
      <h2>${esc(c.project.title)}</h2>
      <div class="pillar__grid">
        <div class="pillar__show">${codePanel('cloud.ts', CLOUD_TS, 'ts', c, true)}
          <ul class="chips">${c.clients.hosts.map((h) => `
            <li><i aria-hidden="true"></i>${esc(h)} <small>${esc(c.clients.ran)}</small></li>`).join('')}
          </ul>
          <p class="note">${esc(c.clients.note)}</p>
        </div>
        <aside>
          <p class="pillar__say">${esc(c.project.lead)}</p>
          <p class="pillar__label">${esc(c.pillar.files)}</p>
          <ul class="pillar__list">${c.project.files.map(([f, d]) => `
            <li><b><code>${esc(f)}</code></b><span>${esc(d)}</span></li>`).join('')}
          </ul>
          <p class="pillar__more"><a href="../docs/cloud-ts/">${esc(c.docs.guides['cloud-ts'][0])} →</a><a href="../docs/client/">${esc(c.docs.guides.client[0])} →</a></p>
        </aside>
      </div>
    </div>
  </section>

  <section class="band pillar" id="migration">
    <div class="band__inner">
      <h2>${esc(c.migrate.title)}</h2>
      <div class="pillar__grid">
        <div class="pillar__show">
          <div class="measured">${timeline(c)}
          </div>${codePanel('Terminal', MOVE_CMD, 'sh', c, true)}
        </div>
        <aside>
          <p class="pillar__say">${esc(c.migrate.lead)}</p>
          <p class="pillar__label">${esc(c.pillar.stages)}</p>
          <ol class="pillar__list pillar__list--steps">${c.migrate.steps.map((s) => `
            <li><b>${esc(s.title)}</b><span>${esc(s.body)}</span></li>`).join('')}
          </ol>
          <p class="pillar__more"><a href="../docs/migration/">${esc(c.docs.guides.migration[0])} →</a></p>
        </aside>
      </div>
    </div>
  </section>

  <section class="band band--tinted pillar pillar--flip" id="security">
    <div class="band__inner">
      <h2>${esc(c.security.title)}</h2>
      <div class="pillar__grid">
        <div class="pillar__show">${codePanel('Terminal', CONFORMANCE, 'log', c)}
          <p class="note">${esc(c.conform.lead)}</p>
        </div>
        <aside>
          <p class="pillar__say">${esc(c.security.lead)}</p>
          <p class="pillar__label">${esc(c.pillar.rules)}</p>
          <ul class="pillar__list">${c.security.cards.map((s) => `
            <li><b>${esc(s.title)}</b><span>${esc(s.body)}</span></li>`).join('')}
          </ul>
          <p class="pillar__more"><a href="../docs/protocol/">${esc(c.docs.guides.protocol[0])} →</a></p>
        </aside>
      </div>${probe(c)}
    </div>
  </section>
`;

function page(c, lang) {
  const zh = lang === 'zh-CN';
  const main = `
  <section class="hero">
    <div class="band__inner hero__inner">
      <div>
        <span class="badge rise"><i aria-hidden="true"></i>${esc(c.badge)}</span>
        <h1 class="rise" style="--i:1"><span>${esc(c.hero.title[0])}</span><span>${esc(c.hero.title[1])}</span></h1>
        <p class="hero__lead rise" style="--i:2">${esc(c.hero.lead)}</p>
        <div class="hero__actions rise" style="--i:3">
          <a class="button button--accent" href="docs/start/">${esc(c.start)}</a>
          <a class="button button--secondary" href="docs/">${esc(c.docs.nav)}</a>
        </div>
      </div>
      <figure class="mark rise" style="--i:3" data-mark aria-hidden="true">${LOGO}</figure>
    </div>
  </section>
  <script type="module" src="${zh ? '../' : ''}assets/hero.js"></script>

  <section class="band intro" id="products">
    <div class="band__inner">
      <h2>${esc(c.products.title)}</h2>
      <div class="products products--four">${PRODUCTS.map((k) => productCard(c, k, '')).join('')}
      </div>
    </div>
  </section>

${homeDeploy(c)}
${homePackage(c)}
${homeFarm(c)}
${homeWatch(c)}
${homeEcosystem(c)}

  <section class="band closing" id="start" data-ground>
    <div class="band__inner">
      <h2>${esc(c.closing.title)}</h2>
      <p class="lead">${esc(c.closing.body)}</p>
      <div class="closing__actions">
        <a class="button button--accent button--big" href="docs/start/">${esc(c.start)}</a>
        <a class="button button--secondary button--big" href="${GITHUB}" rel="noopener">GitHub</a>
      </div>
    </div>
    <svg class="closing__tree" viewBox="0 0 560 150" aria-hidden="true">
      <defs>
        <linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="150"><stop offset="0" stop-color="#5f8a10"/><stop offset="0.45" stop-color="#93c821"/><stop offset="1" stop-color="#c9f060" stop-opacity="0"/></linearGradient>
      </defs>
      <path d="M280 8V150M280 52H150a30 30 0 0 0-30 30V150M280 52H410a30 30 0 0 1 30 30V150"/>
    </svg>
  </section>
`;
  const rootUrl = `${SITE}/${zh ? 'zh-CN/' : ''}`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE}/#org`,
        name: 'Native Shell Cloud',
        url: `${SITE}/`,
        logo: `${SITE}/assets/favicon.svg`,
        sameAs: ['https://github.com/NativeShellCloud', GITHUB],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE}/#website`,
        name: 'Native Shell Cloud',
        url: rootUrl,
        inLanguage: lang,
        description: c.description,
        publisher: { '@id': `${SITE}/#org` },
      },
      {
        '@type': 'SoftwareApplication',
        name: 'nshc',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'macOS, Linux, Windows',
        url: rootUrl,
        description: c.description,
        codeRepository: GITHUB,
        publisher: { '@id': `${SITE}/#org` },
      },
    ],
  };
  return frame(c, lang, '', c.title, c.description, main, ld);
}

// The two languages must hold the same keys, in the same shape.
function shape(v) {
  if (Array.isArray(v)) return v.map(shape);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])]));
  return typeof v;
}

const copy = {};
for (const lang of ['en', 'zh-CN']) copy[lang] = JSON.parse(await readFile(here(`copy/${lang}.json`), 'utf8'));
if (JSON.stringify(shape(copy.en)) !== JSON.stringify(shape(copy['zh-CN']))) {
  console.error('copy/en.json and copy/zh-CN.json differ in keys or shape');
  process.exit(1);
}

for (const lang of ['en', 'zh-CN']) {
  const { guides, categories, pages } = copy[lang].docs;
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  if (!same(Object.keys(pages), DOC_PAGES) || !same(Object.keys(guides), CATEGORIES.flatMap(([, g]) => g)) || !same(Object.keys(categories), CATEGORIES.map(([k]) => k))) {
    console.error(`docs: the pages, documents or categories in copy/${lang}.json are not those of docs.mjs`);
    process.exit(1);
  }
}
if (JSON.stringify(docOutline(copy.en)) !== JSON.stringify(docOutline(copy['zh-CN']))) {
  console.error('the docs in copy/en.json and copy/zh-CN.json differ in section ids, code samples or tables');
  process.exit(1);
}
for (const lang of ['en', 'zh-CN']) {
  const e = copy[lang].ecosystem;
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  if (!same(Object.keys(e.projects), PROJECTS.map(([key]) => key)) || !same(Object.keys(e.areas), AREAS.map(([a]) => a)) || !same(Object.keys(e.categories), CATEGORIES_OF.map(([k]) => k))) {
    console.error(`ecosystem: the projects, areas or categories in copy/${lang}.json are not those of ecosystem.mjs`);
    process.exit(1);
  }
}
// Words no page shows go stale unseen, so the build notes what the templates read
// and fails, at the end, for what is left.
const words = new Set(), read = new Set();
function watched(v, path) {
  if (!v || typeof v !== 'object') return v;
  for (const k of Object.keys(v)) if (typeof v[k] === 'string') words.add(`${path}${k}`);
  const inner = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, watched(x, `${path}${k}.`)]));
  return new Proxy(Array.isArray(v) ? Object.assign([], inner) : inner, { get: (o, k) => { if (typeof o[k] === 'string') read.add(`${path}${String(k)}`); return o[k]; } });
}
for (const lang of ['en', 'zh-CN']) copy[lang] = watched(copy[lang], '');

const sectionIds = Object.fromEntries(DOC_PAGES.map((s) => [s, copy.en.docs.pages[s].sections.map((x) => x.id)]));

await rm(here('dist/'), { recursive: true, force: true });
await mkdir(here('dist/zh-CN/'), { recursive: true });
await cp(here('assets/'), here('dist/assets/'), { recursive: true });
await writeFile(here('dist/index.html'), page(copy.en, 'en'));
await writeFile(here('dist/zh-CN/index.html'), page(copy['zh-CN'], 'zh-CN'));
await mkdir(here('dist/guide/'), { recursive: true });
await mkdir(here('dist/zh-CN/guide/'), { recursive: true });
// The deploy guide was a page of its own once. Its address leads to the Deploy document.
for (const [lang, root, prefix] of [['en', 'dist/', ''], ['zh-CN', 'dist/zh-CN/', 'zh-CN/']]) {
  await writeFile(here(`${root}guide/index.html`), `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(copy[lang].docs.guides.deploy[0])} · Native Shell Cloud</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=../docs/deploy/">
<link rel="canonical" href="${SITE}/${prefix}docs/deploy/">
</head>
<body>
<p><a href="../docs/deploy/">${esc(copy[lang].docs.guides.deploy[0])}</a></p>
</body>
</html>
`);
}
for (const [lang, root] of [['en', 'dist/'], ['zh-CN', 'dist/zh-CN/']]) {
  for (const key of PRODUCTS) {
    await mkdir(here(`${root}${key}/`), { recursive: true });
    await writeFile(here(`${root}${key}/index.html`), product(copy[lang], lang, key));
  }
}
for (const [lang, root] of [['en', 'dist/'], ['zh-CN', 'dist/zh-CN/']]) {
  await mkdir(here(`${root}ecosystem/`), { recursive: true });
  await writeFile(here(`${root}ecosystem/index.html`), ecosystem(copy[lang], lang));
}
for (const [lang, root] of [['en', 'dist/'], ['zh-CN', 'dist/zh-CN/']]) {
  for (const slug of ['', ...DOC_PAGES]) {
    await mkdir(here(`${root}docs/${slug}`), { recursive: true });
    await writeFile(here(`${root}docs/${slug}${slug ? '/' : ''}index.html`), docPage(copy[lang], lang, slug));
  }
}
const unread = [...words].filter((w) => !read.has(w));
if (unread.length) {
  console.error(`copy: no page shows ${unread.join(', ')}`);
  process.exit(1);
}
// Sitemap and robots.txt for search engines.
const routes = ['', ...PRODUCTS.map((k) => `${k}/`), 'ecosystem/', 'docs/', ...DOC_PAGES.map((s) => `docs/${s}/`)];
const sitemapEntries = routes.flatMap((p) => {
  const en = `${SITE}/${p}`;
  const zh = `${SITE}/zh-CN/${p}`;
  const alts = `    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>\n    <xhtml:link rel="alternate" hreflang="zh-CN" href="${zh}"/>\n    <xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>`;
  return [
    `  <url>\n    <loc>${en}</loc>\n${alts}\n  </url>`,
    `  <url>\n    <loc>${zh}</loc>\n${alts}\n  </url>`,
  ];
});
await writeFile(here('dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries.join('\n')}
</urlset>
`);
await writeFile(here('dist/robots.txt'), `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);

// What the entry answers for a path the site does not have. Paths are absolute:
// the page is served under whatever address was asked for.
await writeFile(here('dist/404.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not found · Native Shell Cloud</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script>(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(!d)document.documentElement.classList.add('light')}catch(e){}})()</script>
<style>
  html { background: #0e1016; color: #eceef1; font: 16px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color-scheme: dark; }
  html.light { background: #fff; color: #17181c; color-scheme: light; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; text-align: center; padding: 24px; }
  h1 { margin: 0 0 8px; font: 500 13px/1.4 ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .08em; color: #c8f26d; }
  p { margin: 0 0 10px; }
  a { color: #c8f26d; text-underline-offset: 3px; }
  a:focus-visible { outline: 2px solid #7ea8ff; outline-offset: 2px; border-radius: 4px; }
  html.light h1, html.light a { color: #4f6e0c; }
  html.light a:focus-visible { outline-color: #3d63d1; }
</style>
</head>
<body>
<main>
  <h1>404</h1>
  <p>This page does not exist. <span lang="zh-CN">没有这个页面。</span></p>
  <p><a href="/">Native Shell Cloud</a> · <a href="/docs/">Docs</a> · <a href="/zh-CN/" lang="zh-CN">简体中文</a></p>
</main>
</body>
</html>
`);
console.log(`built ${sitemapEntries.length} pages, dist/sitemap.xml, dist/robots.txt and dist/404.html`);
