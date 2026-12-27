// 3D 화면 묶기: 3d/*.js + Three.js → ../view3d.js (전역 BB_3D). 3d 폴더를 고쳤을 때만 실행하고, 그다음 build.py
//   cd _src/3d && npm install && node build3d.mjs
import { build } from 'esbuild';
await build({
  entryPoints: ['view3d.js'], outfile: '../view3d.js', bundle: true, minify: true,
  format: 'iife', globalName: 'BB_3D', target: 'es2021', charset: 'utf8', legalComments: 'inline',
});
