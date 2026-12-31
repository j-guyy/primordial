// Builds the trial into one page: node trials/coral-chase/build.mjs out.html (run in game/)
import { build } from 'vite'; import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { tmpdir } from 'node:os';
const dir = mkdtempSync(join(tmpdir(), 'chase-')); await build({ configFile: false, root: 'trials/coral-chase', base: './', logLevel: 'warn', build: { outDir: dir, target: 'es2022', chunkSizeWarningLimit: 2000 } });
const js = readdirSync(join(dir, 'assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dir, 'assets', f), 'utf8')).join('\n').replace(/<\/script/g, '<\\/script');
let page = readFileSync(join(dir, 'index.html'), 'utf8').replace(/<script type="module"[^>]*><\/script>\s*/, ''); const css = readdirSync(join(dir, 'assets')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dir, 'assets', f), 'utf8')).join('\n');
if (css) page = page.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`); writeFileSync(process.argv[2], page.replace('</body>', () => `<script type="module">${js}</script>\n</body>`)); console.log('wrote', process.argv[2]);
