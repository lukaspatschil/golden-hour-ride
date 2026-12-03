// DESIGN.md, enforced: outside the token block, UI colours come only from CSS variables.
// Reads the source files, so it sees exactly what a person edits. 3D textures drawn on canvases are not UI and not checked.
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures/test';

const VAR = /var\(--[\w-]+(?:,(?:[^()]|\([^()]*\))*)?\)/g;               // var(--x) and var(--x, rgba(…)) fallbacks are fine
const COLOUR = /(?<=[:\s,(])#[0-9a-f]{3,8}\b|\brgba?\(/gi;

export function colourLiterals(file: string, text: string) {
  const html = file.endsWith('.html');
  const style = html ? text.match(/<style>([\s\S]*?)<\/style>/)![1] : '';
  const tokens = style.match(/\/\* tokens:start \*\/[\s\S]*?\/\* tokens:end \*\//)?.[0] ?? '';
  const pieces = [
    ...[...style.replace(tokens, '').matchAll(/\{([^}]*)\}/g)].map(m => m[1]),   // declarations, not selectors
    ...(html ? [...text.matchAll(/style="([^"]*)"/g)].map(m => m[1]) : []),
    ...text.split('\n').filter(l => /cssText|\.style\./.test(l)),
  ];
  return pieces.flatMap(p => p.replace(VAR, '').match(COLOUR) ? [`${file}: ${p.trim().slice(0, 160)}`] : []);
}

test('Farben nur über Variablen aus DESIGN.md', () => {
  const found = ['index.html', 'remote/remote-laptop.js'].flatMap(f => colourLiterals(f, readFileSync(f, 'utf8')));
  expect(found).toEqual([]);
});

test('Die Prüfung erkennt Farben und lässt Variablen durch', () => {
  const page = (css: string, js = '') => `<style>/* tokens:start */:root{--a:#fff}/* tokens:end */ #c { ${css} }</style><script>${js}</script>`;
  expect(colourLiterals('x.html', page('color: var(--a); border: 1px solid var(--b, rgba(0,0,0,.5))'))).toEqual([]);
  expect(colourLiterals('x.html', page('color: #fff'))).toHaveLength(1);
  expect(colourLiterals('x.html', page('background: rgba(20,16,12,.8)'))).toHaveLength(1);
  expect(colourLiterals('x.js', "b.style.cssText = 'color:#ffcf8f'")).toHaveLength(1);
  expect(colourLiterals('x.js', "b.style.cssText = 'color:var(--c-accent, #ffcf8f)'; $('#add')")).toEqual([]);
});
