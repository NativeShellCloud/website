// Theme switch, copy buttons, the timeline's readout, the menu and the docs' lists. The page reads without this file.

const root = document.documentElement;

function applyTheme(choice) {
  const dark = choice === 'dark' || (choice !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('light', !dark);
  for (const b of document.querySelectorAll('[data-theme]')) {
    b.setAttribute('aria-pressed', String(b.dataset.theme === (choice || 'system')));
  }
}

function storedTheme() {
  try { return localStorage.getItem('theme'); } catch { return null; }
}

applyTheme(storedTheme());
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(storedTheme()));
for (const b of document.querySelectorAll('[data-theme]')) {
  b.addEventListener('click', () => {
    const choice = b.dataset.theme === 'system' ? null : b.dataset.theme;
    try { choice ? localStorage.setItem('theme', choice) : localStorage.removeItem('theme'); } catch {}
    applyTheme(choice);
  });
}

for (const b of document.querySelectorAll('[data-copy]')) {
  const label = b.textContent;
  let timer = 0;
  b.addEventListener('click', async () => {
    const pre = b.closest('.panel')?.querySelector('pre');
    if (!pre) return;
    clearTimeout(timer);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pre.textContent);
      } else {
        const ta = document.createElement('textarea');
        ta.value = pre.textContent;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (!ok) throw new Error('copy failed');
      }
      b.textContent = b.dataset.done;
    } catch {
      b.textContent = b.dataset.failed;
    }
    timer = setTimeout(() => { b.textContent = label; }, 1400);
  });
}

// Horizontally overflowing code blocks become keyboard-focusable so arrow keys can scroll them.
{
  const syncScrollable = () => {
    for (const pre of document.querySelectorAll('pre')) {
      if (pre.scrollWidth > pre.clientWidth + 1) pre.tabIndex = 0;
      else pre.removeAttribute('tabindex');
    }
  };
  syncScrollable();
  addEventListener('resize', syncScrollable, { passive: true });
}

// The timeline reads as a slider: pointing at it, dragging a finger over it or
// the arrow keys pick the nearest second that has an answer, and say what it was.
for (const t of document.querySelectorAll('[data-timeline]')) {
  const readout = t.querySelector('[data-readout]'), strip = t.querySelector('[data-cells]');
  const idle = readout.textContent;
  const cells = [...strip.querySelectorAll('i[data-k]')];
  let at = 0;
  const show = (i) => {
    cells.forEach((c, n) => c.classList.toggle('is-on', n === i));
    if (i < 0) { readout.textContent = idle; return; }
    at = i;
    const { t: second, say } = cells[i].dataset, b = document.createElement('b');
    b.textContent = second;
    readout.replaceChildren(b, ' ', say);
    strip.setAttribute('aria-valuenow', String(i + 1));
    strip.setAttribute('aria-valuetext', `${second}: ${say}`);
  };
  const nearest = (x) => {
    let best = 0, gap = Infinity;
    cells.forEach((c, i) => {
      const r = c.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x);
      if (d < gap) { gap = d; best = i; }
    });
    return best;
  };
  strip.setAttribute('role', 'slider');
  strip.tabIndex = 0;
  strip.setAttribute('aria-valuemin', '1');
  strip.setAttribute('aria-valuemax', String(cells.length));
  strip.setAttribute('aria-valuenow', '1');
  strip.setAttribute('aria-valuetext', `${cells[0].dataset.t}: ${cells[0].dataset.say}`);
  readout.removeAttribute('aria-live');
  for (const type of ['pointermove', 'pointerdown']) strip.addEventListener(type, (e) => show(nearest(e.clientX)));
  // A mouse that leaves clears the reading; after a tap it stays, or nobody could read it.
  strip.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(-1); });
  strip.addEventListener('focus', () => { if (strip.matches(':focus-visible')) show(at); });
  strip.addEventListener('blur', () => show(-1));
  strip.addEventListener('keydown', (e) => {
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: cells.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(Math.max(0, Math.min(cells.length - 1, to)));
  });
}

// The menu of a narrow screen closes on a choice, on Escape, on focus leaving it and on a press outside it.
for (const menu of document.querySelectorAll('[data-menu]')) {
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
  menu.addEventListener('focusout', (e) => { if (menu.open && !menu.contains(e.relatedTarget)) menu.open = false; });
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
}

// A panel of the top navigation opens on a press, and on hover where there is
// a mouse. It closes on a choice, on Escape, on focus leaving it and on a press outside it.
{
  const drops = [...document.querySelectorAll('[data-drop]')];
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let closing;
  for (const d of drops) {
    d.addEventListener('click', (e) => { if (e.target.closest('a')) d.open = false; });
    d.addEventListener('focusout', (e) => { if (d.open && !d.contains(e.relatedTarget)) d.open = false; });
    if (!hover) continue;
    d.addEventListener('mouseenter', () => {
      clearTimeout(closing);
      for (const other of drops) other.open = other === d;
    });
    d.addEventListener('mouseleave', () => { closing = setTimeout(() => { d.open = false; }, 140); });
    // Hover has already opened it: a press with the mouse must not close it again.
    d.querySelector('summary').addEventListener('click', (e) => { if (e.detail > 0 && d.open) e.preventDefault(); });
  }
  if (drops.length) {
    document.addEventListener('pointerdown', (e) => { for (const d of drops) if (!d.contains(e.target)) d.open = false; });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const d of drops) if (d.open) { d.open = false; d.querySelector('summary').focus(); }
    });
  }
}

// The docs: the sidebar shows where the page is, and the list of the page's
// sections marks the one being read.
{
  const side = document.querySelector('.docs__side');
  const here = side?.querySelector('[aria-current]');
  if (here) {
    const box = side.getBoundingClientRect(), r = here.getBoundingClientRect();
    if (r.bottom > box.bottom - 40) side.scrollTop = r.top - box.top - box.height / 3;
  }
  const links = [...document.querySelectorAll('.docs__toc a')];
  const sections = links.map((a) => document.getElementById(a.hash.slice(1)));
  let now = -1, queued = false;
  const mark = () => {
    queued = false;
    const end = innerHeight + scrollY >= root.scrollHeight - 2;
    const i = end ? sections.length - 1 : sections.findLastIndex((s) => s && s.getBoundingClientRect().top < innerHeight * 0.3);
    if (i === now) return;
    links[now]?.removeAttribute('aria-current');
    links[now = i]?.setAttribute('aria-current', 'location');
  };
  if (links.length) {
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  }
}

// The path of a request: which cloud answers this very page, asked from its own backend.
// Runs without blocking the rest of the module (such as [data-probe] below).
const paths = document.querySelectorAll('[data-path]');
if (paths.length) {
  (async () => {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return;
      const state = (await res.json()).write_state;
      const home = res.headers.get('cf-ray') ? 'cf' : res.headers.get('x-amzn-requestid') || res.headers.get('x-amz-cf-id') ? 'aws' : null;
      if (state && home) for (const path of paths) path.dataset.home = home;
    } catch {}
  })();
}

// The security section's check: the visitor's own browser sends the requests
// a stranger could send, and each answer is put next to what the protocol says.
for (const box of document.querySelectorAll('[data-probe]')) {
  const run = box.querySelector('[data-probe-run]');
  const made = () => Array.from(crypto.getRandomValues(new Uint8Array(43)), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[b % 64]).join('');
  run.hidden = false;
  run.addEventListener('click', async () => {
    run.disabled = true;
    for (const li of box.querySelectorAll('li')) {
      const got = li.querySelector('[data-got]');
      li.classList.remove('is-pass', 'is-fail');
      got.textContent = '…';
      const { method, path, token, status } = li.dataset;
      let text = box.dataset.offline, ok = false;
      try {
        const res = await fetch(path.replace('<id>', crypto.randomUUID()), {
          method,
          headers: { 'content-type': 'application/json', ...(token === 'made-up' ? { authorization: 'Bearer ' + made() } : {}) },
          body: method === 'POST' ? JSON.stringify({ request_id: crypto.randomUUID(), fields: { text: 'from a stranger' } }) : undefined,
        });
        const body = await res.json().catch(() => ({}));
        ok = res.status === Number(status);
        text = `${res.status}${body.error ? ' ' + body.error : ''} · ${ok ? box.dataset.pass : box.dataset.fail}`;
      } catch {}
      li.classList.add(ok ? 'is-pass' : 'is-fail');
      got.textContent = text;
    }
    run.disabled = false;
    run.textContent = box.dataset.again;
  });
}
