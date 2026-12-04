// Copy only the public site files into dist/. No bundling or transforms.
import { rmSync, mkdirSync, cpSync } from 'node:fs';

const OUT = 'dist';
const FILES = ['index.html', 'styles.css', '_headers', 'src', 'icons', 'og.png'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const f of FILES) cpSync(f, `${OUT}/${f}`, { recursive: true });
console.log(`Copied ${FILES.join(', ')} to ${OUT}/`);
