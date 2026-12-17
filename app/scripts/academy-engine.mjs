// Shared offline verification worker. Use a fresh search for each exercise.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';

const enginePath = resolve('node_modules/stockfish/bin/stockfish-18-lite-single.js');

export async function engines(jobs, run) {
  let cursor = 0, done = 0;
  const results = Array(jobs.length);
  const workers = Number(process.env.ACADEMY_WORKERS ?? 4);
  if (!Number.isInteger(workers) || workers < 1 || workers > 8) {
    throw Error('Choose 1–8 ACADEMY_WORKERS.');
  }

  async function worker() {
    const engine = spawn(process.execPath, [enginePath], {stdio: ['pipe', 'pipe', 'inherit']});
    const output = createInterface({input: engine.stdout})[Symbol.asyncIterator]();
    async function until(command, prefix) {
      const timer = setTimeout(() => engine.kill(), 90000);
      let info;
      try {
        engine.stdin.write(command + '\n');
        for (;;) {
          const {value, done} = await output.next();
          if (done) throw Error('Stockfish stopped while processing ' + command);
          if (value.startsWith(prefix)) return info;
          // At the node limit a newer line may carry only an upper or lower bound.
          // Keep the last complete score and its own principal variation together.
          if (value.includes(' score ') && value.includes(' pv ') && !value.includes('bound ')) info = value;
        }
      } finally {
        clearTimeout(timer);
      }
    }

    async function evaluate(fen, nodes, move) {
      engine.stdin.write('position fen ' + fen + '\n');
      const info = await until('go nodes ' + nodes + (move ? ' searchmoves ' + move : ''), 'bestmove ');
      const [, depth, kind, value, line] = info?.match(/depth (\d+) .*score (cp|mate) (-?\d+) .*?pv (.*)/) ?? [];
      if (!line) throw Error('No stable score for ' + fen);
      const pv = line.trim().split(' ');
      if (move && move !== pv[0]) throw Error('Unexpected search result for ' + move);
      return {depth: +depth, [kind]: +value, pv};
    }

    try {
      await until('uci', 'uciok');
      await until('setoption name Hash value 32\nisready', 'readyok');
      while (cursor < jobs.length) {
        const i = cursor++;
        await until('ucinewgame\nisready', 'readyok');
        results[i] = await run(jobs[i], evaluate);
        if (++done % 50 === 0) console.log(done + '/' + jobs.length);
      }
    } finally {
      engine.kill();
    }
  }
  await Promise.all(Array.from({length: Math.min(jobs.length, workers)}, worker));
  return results;
}
