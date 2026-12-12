// Copies the browser builds of GSAP and Lenis into js/vendor, so pages load them without a bundler.
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('js/vendor', { recursive: true });
const files = [
  ['node_modules/gsap/dist/gsap.min.js', 'js/vendor/gsap.min.js'],
  ['node_modules/gsap/dist/ScrollTrigger.min.js', 'js/vendor/ScrollTrigger.min.js'],
  ['node_modules/gsap/dist/SplitText.min.js', 'js/vendor/SplitText.min.js'],
  ['node_modules/lenis/dist/lenis.min.js', 'js/vendor/lenis.min.js'],
];
for (const [from, to] of files) { copyFileSync(from, to); console.log('copied', to); }
