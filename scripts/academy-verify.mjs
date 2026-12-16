// Run from the project root with Node 22. See docs/ACADEMY.md.
import { Chess } from 'chess.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { engines } from './academy-engine.mjs';

const ids = process.argv[2]?.split(',');
const catalog = JSON.parse(readFileSync('src/data/academy.json', 'utf8'))
  .filter(e => !ids || ids.includes(e.id));
if (!catalog.length || (ids && catalog.length !== new Set(ids).size)) throw Error('Unknown exercise ID.');

const nodes = 525000;
const rows = await engines(catalog, async (exercise, analyze) => {
  const {id, fen, accepted, category, goal} = exercise;
  const chosen = new Chess(fen).move(accepted[0], {strict: true}).lan;
  const best = await analyze(fen, nodes);
  const played = best.pv[0] === chosen ? best : await analyze(fen, nodes, chosen);

  // The example is a teaching move. Other moves may also meet the objective.
  // Mate exercises must have a positive engine mate score within the bonus limit.
  // For other exercises flag a lost forced mate or a substantial evaluation drop.
  const needsReview = category === 'mate'
    ? !(played.mate > 0 && played.mate <= (goal?.bonusMoves ?? 1))
    : (best.mate > 0 && !(played.mate > 0)) || played.mate < 0 || best.cp - played.cp > 85;
  return {id, chosen, needsReview, best, played};
});
mkdirSync('.runtime', {recursive: true});
const report = '.runtime/academy-verification.json';
writeFileSync(report, JSON.stringify({engine: 'Stockfish 18 lite single', nodes, rows}, null, 2));
console.log(rows.length, 'positions rechecked. Minimum depth', Math.min(...rows.map(r => r.played.depth)));
for (const {id, chosen, played, best} of rows.filter(r => r.needsReview)) {
  console.log(id, chosen, played, 'alternative', best);
}
console.log('Report saved to', report);
if (rows.some(r => r.needsReview)) process.exitCode = 1;
