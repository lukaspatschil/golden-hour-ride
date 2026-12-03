// DESIGN.md, enforced: outside the token block, UI colours come only from CSS variables.
// Reads the source files, so it sees exactly what a person edits. 3D textures drawn on canvases are not UI and not checked.
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures/test';

const VAR = /var\(--[\w-]+(?:,(?:[^()]|\([^()]*\))*)?\)/g;               // var(--x) and var(--x, rgba(…)) fallbacks are fine
const COLOUR = /(?<=[:\s,(])#[0-9a-f]{3,8}\b|\brgba?\(/gi;

function stylePieces(file: string, text: string) {
  const html = file.endsWith('.html');
  const style = html ? text.match(/<style>([\s\S]*?)<\/style>/)![1] : '';
  const tokens = style.match(/\/\* tokens:start \*\/[\s\S]*?\/\* tokens:end \*\//)?.[0] ?? '';
  const pieces = [
    ...[...style.replace(tokens, '').matchAll(/\{([^}]*)\}/g)].map(m => m[1]),   // declarations, not selectors
    ...(html ? [...text.matchAll(/style="([^"]*)"/g)].map(m => m[1]) : []),
    ...text.split('\n').filter(l => /cssText|\.style\./.test(l)),
  ];
  return { pieces, tokens };
}

export function colourLiterals(file: string, text: string) {
  return stylePieces(file, text).pieces.flatMap(p => p.replace(VAR, '').match(COLOUR) ? [`${file}: ${p.trim().slice(0, 160)}`] : []);
}

test('Farben nur über Variablen aus DESIGN.md', () => {
  const found = ['index.html', 'remote/remote-laptop.js'].flatMap(f => colourLiterals(f, readFileSync(f, 'utf8')));
  expect(found).toEqual([]);
});

test('Jede benutzte Variable steht im Token-Block', () => {
  const html = readFileSync('index.html', 'utf8');
  const defined = new Set(stylePieces('index.html', html).tokens.match(/--[\w-]+(?=:)/g));
  const used = ['index.html', 'remote/remote-laptop.js'].flatMap(f => stylePieces(f, readFileSync(f, 'utf8')).pieces)
    .flatMap(p => [...p.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]));
  expect([...new Set(used)].filter(v => !defined.has(v))).toEqual([]);
});

// The values DESIGN.md has to list. Run with DESIGN_VALUES=1 to print them.
test('Schrift, Radien und Abstände für DESIGN.md', () => {
  const props = ['font', 'font-size', 'font-weight', 'letter-spacing', 'line-height', 'border-radius', 'gap', 'padding', 'margin'];
  const values: Record<string, Set<string>> = Object.fromEntries(props.map(p => [p, new Set()]));
  for (const f of ['index.html', 'remote/remote-laptop.js'])
    for (const p of stylePieces(f, readFileSync(f, 'utf8')).pieces)
      for (const m of p.matchAll(/(?:^|[;{'\s])([a-z-]+)\s*:\s*([^;'`]+)/g))
        if (m[1] in values) values[m[1]].add(m[2].trim());
  const out = Object.fromEntries(props.map(p => [p, [...values[p]].sort()]));
  if (process.env.DESIGN_VALUES) console.log(JSON.stringify(out, null, 1));
  expect(out['font-size'].length).toBeGreaterThan(0);
});

test('Die Prüfung erkennt Farben und lässt Variablen durch', () => {
  const page = (css: string, js = '') => `<style>/* tokens:start */:root{--a:#fff}/* tokens:end */ #c { ${css} }</style><script>${js}</script>`;
  expect(colourLiterals('x.html', page('color: var(--a); border: 1px solid var(--b, rgba(0,0,0,.5))'))).toEqual([]);
  expect(colourLiterals('x.html', page('color: #fff'))).toHaveLength(1);
  expect(colourLiterals('x.html', page('background: rgba(20,16,12,.8)'))).toHaveLength(1);
  expect(colourLiterals('x.js', "b.style.cssText = 'color:#ffcf8f'")).toHaveLength(1);
  expect(colourLiterals('x.js', "b.style.cssText = 'color:var(--c-accent, #ffcf8f)'; $('#add')")).toEqual([]);
});
