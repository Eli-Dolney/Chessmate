import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const {version,license}=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
await mkdir(path.join(root,'public/engine'),{recursive:true});
await mkdir(path.join(root,'public/licenses'),{recursive:true});
for(const ext of ['js','wasm'])await copyFile(path.join(root,`node_modules/stockfish/bin/stockfish-18-lite-single.${ext}`),path.join(root,`public/engine/stockfish-18-lite-single.${ext}`));
for(const [name,file] of [['stockfish','Copying.txt'],['chess.js','LICENSE'],['react','LICENSE'],['react-dom','LICENSE'],['three','LICENSE']])await copyFile(path.join(root,`node_modules/${name}/${file}`),path.join(root,`public/licenses/${name.replace('.','-')}.txt`));
await copyFile(path.join(root,'node_modules/stockfish/Copying.txt'),path.join(root,'LICENSE'));
await writeFile(path.join(root,'public/licenses/NOTICE.txt'),`Chessmate ${version} — ${license}
Original application, lessons, and SVG pieces.
Stockfish.js 18.0.8 — GPL-3.0: https://github.com/nmrugg/stockfish.js/tree/v18.0.8
Exact upstream source archive: vendor/stockfish-source-v18.0.8.zip (includes build scripts).
Browser engine files are unmodified. Build the lite single-threaded engine following upstream README.
Lichess chess-openings — CC0; pinned source and revision in vendor/chess-openings.
chess.js — BSD-2-Clause; React, React DOM, and Three.js — MIT.
Node.js runtime licenses are in the downloaded .runtime/node-v22.23.4-<platform>-<architecture>/LICENSE.
See adjacent license files and project THIRD-PARTY-NOTICES.md.
`);
console.log('Local engine assets and licenses prepared.');
