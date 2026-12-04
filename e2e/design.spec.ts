// DESIGN.md, enforced: outside src/styles/tokens.css, UI colours come only from CSS variables.
// Reads the source files, so it sees exactly what a person edits. 3D textures drawn on canvases are not UI and not checked.
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect } from './fixtures/test';

const VAR = /var\(--[\w-]+(?:,(?:[^()]|\([^()]*\))*)?\)/g;               // var(--x) and var(--x, rgba(…)) fallbacks are fine
const COLOUR = /(?<=[:\s,(])#[0-9a-f]{3,8}\b|\brgba?\(/gi;

const TOKENS = 'src/styles/tokens.css';
// Everything that styles the UI: the CSS, the HTML, and the code that sets styles. src/scene draws the 3D world, which is not UI.
const SOURCES = [
  'index.html', 'public/remote-laptop.js',
  ...readdirSync('src', { recursive: true, encoding: 'utf8' }).map(f => 'src/' + f)
    .filter(f => /\.(css|ts)$/.test(f) && f !== TOKENS && !f.startsWith('src/scene/') && !f.endsWith('.test.ts')),
];

function stylePieces(file: string, text: string): string[] {
  if (file.endsWith('.css')) return [...text.matchAll(/\{([^}]*)\}/g)].map(m => m[1]!);   // declarations, not selectors
  return [
    ...(file.endsWith('.html') ? [...text.matchAll(/style="([^"]*)"/g)].map(m => m[1]!) : []),
    ...text.split('\n').filter(l => /cssText|\.style\./.test(l)),
  ];
}

export function colourLiterals(file: string, text: string) {
  return stylePieces(file, text).flatMap(p => p.replace(VAR, '').match(COLOUR) ? [`${file}: ${p.trim().slice(0, 160)}`] : []);
}

test('Farben nur über Variablen aus DESIGN.md', () => {
  const found = SOURCES.flatMap(f => colourLiterals(f, readFileSync(f, 'utf8')));
  expect(found).toEqual([]);
});

test('Jede benutzte Variable steht im Token-Block', () => {
  const defined = new Set(readFileSync(TOKENS, 'utf8').match(/--[\w-]+(?=:)/g));
  const used = SOURCES.flatMap(f => stylePieces(f, readFileSync(f, 'utf8')))
    .flatMap(p => [...p.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]));
  expect([...new Set(used)].filter(v => !defined.has(v))).toEqual([]);
});

// The values DESIGN.md has to list. Run with DESIGN_VALUES=1 to print them.
test('Schrift, Radien und Abstände für DESIGN.md', () => {
  const props = ['font', 'font-size', 'font-weight', 'letter-spacing', 'line-height', 'border-radius', 'gap', 'padding', 'margin'];
  const values: Record<string, Set<string>> = Object.fromEntries(props.map(p => [p, new Set()]));
  for (const f of SOURCES)
    for (const p of stylePieces(f, readFileSync(f, 'utf8')))
      for (const m of p.matchAll(/(?:^|[;{'\s])([a-z-]+)\s*:\s*([^;'`]+)/g))
        if (m[1] in values) values[m[1]].add(m[2].trim());
  const out = Object.fromEntries(props.map(p => [p, [...values[p]].sort()]));
  if (process.env.DESIGN_VALUES) console.log(JSON.stringify(out, null, 1));
  expect(out['font-size'].length).toBeGreaterThan(0);
});

test('Die Prüfung erkennt Farben und lässt Variablen durch', () => {
  const css = (decl: string) => `#c, #fade { ${decl} }`;
  expect(colourLiterals('x.css', css('color: var(--a); border: 1px solid var(--b, rgba(0,0,0,.5))'))).toEqual([]);
  expect(colourLiterals('x.css', css('color: #fff'))).toHaveLength(1);
  expect(colourLiterals('x.css', css('background: rgba(20,16,12,.8)'))).toHaveLength(1);
  expect(colourLiterals('x.html', '<div style="color:#fff">')).toHaveLength(1);
  expect(colourLiterals('x.js', "b.style.cssText = 'color:#ffcf8f'")).toHaveLength(1);
  expect(colourLiterals('x.js', "b.style.cssText = 'color:var(--c-accent, #ffcf8f)'; $('#add')")).toEqual([]);
});
