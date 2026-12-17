// Keep the historic names and game settings stable. Finished games use the
// name as their record key. The order here is the order shown in the app.
export const opponents = {
  Starter:     {skill:0,  multi:16, time:650,  tip:'Get your pieces out and castle. Stockfish picks from a wider range of moves, giving you more chances to recover.'},
  Gentle:      {skill:0,  multi:1,  time:650,  tip:'Start here. Before every move, check which of your pieces your opponent can take.'},
  Casual:      {skill:2,  multi:1,  time:650,  tip:'A small step up from Gentle. Look for checks, captures and threats on both sides.'},
  Steady:      {skill:5,  multi:1,  time:650,  tip:'Before you capture, picture their best recapture and decide what you would do next.'},
  Focused:     {skill:8,  multi:1,  time:650,  tip:'Look for a fork or a pin. Check whether your opponent can turn the same idea against you.'},
  Challenging: {skill:12, multi:1,  time:650,  tip:'Compare two candidate moves and calculate a strong reply to each before you commit.'},
  Expert:      {skill:15, multi:1,  time:900,  tip:'Find the strongest defense to your plan. Can you still make progress if they spot it?'},
  Elite:       {skill:18, multi:1,  time:1300, tip:'Test a prepared opening or endgame. Try playing without hints and review your decisions afterward.'},
  Maximum:     {skill:20, multi:1,  time:2000, tip:'Stockfish searches at full skill for up to two seconds. Try holding a difficult position or testing a sacrifice.'},
} as const;

export type Difficulty = keyof typeof opponents;
export const levels = Object.keys(opponents) as Difficulty[];
export function isDifficulty(value:unknown):value is Difficulty {
  return typeof value==='string' && Object.hasOwn(opponents,value);
}
export function levelLabel(level:Difficulty){
  return `Level ${levels.indexOf(level)+1} of ${levels.length}`;
}
