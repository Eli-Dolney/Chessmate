import {DEFAULT_POSITION} from 'chess.js';
import {lineSan,positionKey} from './chess';
import {lastOpeningMatch,type OpeningEntry} from './openings';
import type {PositionHistory} from './types';

export interface OpeningSide {name:string; plan:string}
export interface OpeningTrail {
 entry?:OpeningEntry;
 exact:boolean;
 /** Zero at a named position. Intermediate positions in a reference may have no name. */
 pliesSinceMatch:number|null;
 white:OpeningSide;
 black:OpeningSide;
}

const side=(name:string,plan:string):OpeningSide=>({name,plan});
const whitePawn=side("King's Pawn Game",'White takes space with e4 and frees the bishop on f1. The next question is how to support the center.');
const queenPawn=side("Queen's Pawn Game",'White claims d4, opens a diagonal for the c1 bishop and keeps the e-pawn flexible.');
const gambit=side("Queen's Gambit",'White offers the c-pawn to draw Black’s d-pawn away from the center and make room for e4.');
const indian=side('Indian Defense','Black develops a knight to f6 to control e4 while keeping both central pawns flexible.');
const commonStarts:Record<string,OpeningSide>={
 e2e4:whitePawn,d2d4:queenPawn,
 c2c4:side('English Opening','White uses a flank pawn to control d5 and keeps a choice of central pawn structures.'),
 g1f3:side('Zukertort Opening','White develops toward the center and controls e5 before committing a central pawn.'),
 b2b3:side('Nimzo-Larsen Attack','White makes room for the bishop on b2 to look down the long diagonal.'),
 f2f4:side('Bird Opening','White controls e5 with a flank pawn at the cost of opening a diagonal near the king.'),
 g2g3:side('Hungarian Opening','White clears g2 for the bishop and can bring it to bear on the long diagonal.'),
 b1c3:side('Van Geet Opening','White brings a knight toward d5 and e4, but leaves less room for the c-pawn.'),
};
const commonReplies:Record<string,OpeningSide>={
 e7e5:side('1…e5','Black stakes a claim in the center and clears the f8 bishop’s diagonal.'),
 d7d5:side('1…d5','Black uses the d-pawn to control e4 and c4 and releases the c8 bishop.'),
 g8f6:side('1…Nf6','Black develops a knight toward the center and contests e4.'),
 c7c5:side('1…c5','Black uses a flank pawn to contest d4 and keeps the central pawns flexible.'),
 e7e6:side('1…e6','Black supports the d5 square and opens a diagonal for the f8 bishop.'),
 g7g6:side('1…g6','Black clears g7 for the bishop, aiming down the long diagonal.'),
};
const whiteFamilies:Record<string,string>={
 'Italian Game':'White develops the bishop to c4 with an eye on f7 and prepares to contest the center with d4.',
 'Ruy Lopez':'White puts pressure on the knight that defends e5. The threat to the pawn can tie Black’s pieces to its defense.',
 'Scotch Game':'White challenges e5 with an early d4, opening lines for rapid development.',
 'London System':'White develops the bishop to f4 before building a pawn chain with e3 and often c3.',
 'Rapport-Jobava System':'White pairs a knight on c3 with a bishop on f4 to put pressure on the queenside.',
 'Colle System':'White supports d4 with e3 and often c3, preparing to open the center with e4.',
 'Trompowsky Attack':'White challenges the f6 knight with a bishop and may trade to alter Black’s pawn structure.',
 'Torre Attack':'White develops the bishop to g5 to put pressure on f6, often supporting d4 with e3.',
 'Catalan Opening':'White combines d4 and c4 with a kingside bishop that can press down the long diagonal.',
 'Réti Opening':'White uses pieces and the c-pawn to challenge the center from the side.',
 "King's Indian Attack":'White develops the bishop on g2 and often builds toward a kingside attack behind the e-pawn.',
 "King's Knight Opening":'White attacks e5 with a developing move and clears a square for castling.',
 "Bishop's Opening":'White aims the bishop at f7 while keeping the g1 knight’s route flexible.',
 'Vienna Game':'White protects e4 with the queen’s knight and keeps the option of a quick f4.',
 'Four Knights Game':'White develops both knights to support e4 and cover the central squares.',
 'Three Knights Opening':'White brings both knights into play before deciding how to open the center.',
 "King's Gambit":'White offers the f-pawn to deflect Black’s e-pawn and build a larger center, exposing the king in the process.',
 'Center Game':'White strikes at e5 with d4 to open the center early.',
 'Danish Gambit':'White offers material for open diagonals and a lead in development.',
 'Blackmar-Diemer Gambit':'White offers a pawn to open the center and develop quickly, often with pressure along the f-file.',
 'Polish Opening':'White takes queenside space with b4 and can develop the bishop to b2.',
 'Grob Opening':'White gains kingside space at the cost of weakening the king’s shelter.',
 'Ponziani Opening':'White uses c3 to support a central advance with d4.',
};
const blackFamilies:Record<string,string>={
 'Sicilian Defense':'Black uses the c-pawn to fight for d4. A trade there can open the c-file for a rook.',
 'Caro-Kann Defense':'Black supports a challenge on d5 with the c-pawn, leaving the c8 bishop a route out.',
 'French Defense':'Black prepares …d5 with …e6. Against a white pawn chain, …c5 can attack its base on d4.',
 'Scandinavian Defense':'Black challenges e4 immediately. Recapturing with the queen can give White a chance to develop with tempo.',
 'Alekhine Defense':'Black attacks e4 with a knight, inviting White’s pawns forward to become targets.',
 'Pirc Defense':'Black lets White build a center and aims to undermine it after developing the kingside.',
 'Modern Defense':'Black prepares a bishop on g7 to pressure the center from a distance.',
 'Nimzowitsch Defense':'Black develops the queen’s knight to c6 and keeps a choice of ways to contest White’s center.',
 'Owen Defense':'Black prepares a bishop on b7 to put pressure on e4 from the long diagonal.',
 "Petrov's Defense":'Black answers the attack on e5 by developing a knight with a counterattack on e4.',
 'Philidor Defense':'Black protects e5 with a pawn, trading some space for a solid center.',
 'Dutch Defense':'Black fights for e4 with the f-pawn and accepts some risk along the king’s diagonal.',
 'Benoni Defense':'Black contests d4 with the c-pawn and looks for queenside play against White’s central space.',
 "King's Indian Defense":'Black prepares a bishop on g7 and looks for a timely …e5 or …c5 to challenge White’s center.',
 "Queen's Indian Defense":'Black prepares a bishop on b7 to add long-range pressure to the e4 square.',
 'Nimzo-Indian Defense':'Black uses the bishop on b4 to pressure the c3 knight and make e4 harder to achieve.',
 'Grünfeld Defense':'Black challenges the center with …d5 and uses the g7 bishop to put pressure on d4.',
 'Neo-Grünfeld Defense':'Black combines a kingside fianchetto with …d5 to contest White’s central space.',
 'Slav Defense':'Black supports d5 with …c6, keeping the c8 bishop free to develop.',
 'Semi-Slav Defense':'Black builds a triangle with c6, d5 and e6. The c8 bishop may need a pawn break to find room.',
 "Queen's Gambit Accepted":'Black trades the central d-pawn for White’s c-pawn and can challenge the center again after developing.',
 "Queen's Gambit Declined":'Black keeps a foothold on d5, usually with …e6, and looks for a break with …c5 or …e5.',
 'Tarrasch Defense':'Black challenges d4 with …c5, accepting the possibility of an isolated pawn in return for active pieces.',
};
const unnamedReply='Black can compare ways to contest the center while bringing the minor pieces into play.';
const unnamedStart='White can develop toward the center and look for a safe home for the king.';

/** A variation belongs to the position as a whole. Only assign names to a side
 * when its choice is known. Otherwise describe the actual setup or first move. */
function describe(entry:OpeningEntry){
 const {name,moves}=entry;
 const [family,detail='']=name.split(': ');
 const first=moves[0],reply=moves[1];
 let white=commonStarts[first]??side(moves.length===1?name:'Opening setup',unnamedStart);
 let black=commonReplies[reply]??side('Awaiting reply',unnamedReply);
 if(reply&&!commonReplies[reply])black=side('1…'+lineSan(DEFAULT_POSITION,moves,2)[1],unnamedReply);
 const whiteFamily=family.split(',')[0].replace(/ (Accepted|Declined)$/,'');
 if(whiteFamilies[whiteFamily])white=side(whiteFamily,whiteFamilies[whiteFamily]);
 if(blackFamilies[family])black=side(family,blackFamilies[family]);
 else if(family.endsWith(' Defense')||family==='Englund Gambit'||family==='Latvian Gambit')black=side(family,black.plan);
 else if(reply&&moves.length===2&&detail.endsWith(' Defense'))black=side(detail,blackFamilies[detail]??black.plan);

 if(whiteFamilies[whiteFamily]&&family.endsWith(' Accepted'))black=side(family,'Black takes the offered material and has to catch up in development before White can use the open lines.');
 if(whiteFamilies[whiteFamily]&&family.endsWith(' Declined'))black=side(family,'Black declines the offer to keep central control and avoid spending time holding an extra pawn.');
 if(/^(Queen's Gambit|(Semi-)?Slav Defense|Tarrasch Defense)/.test(family))white=gambit;
 if(family==='Indian Defense'||(first==='d2d4'&&reply==='g8f6'&&!blackFamilies[family]&&!family.endsWith(' Defense')))black=indian;
 if(/^(London System|Queen's Pawn Game: (Accelerated )?London System|Indian Defense: (Accelerated )?London System)/.test(name)){
  white=side('London System',whiteFamilies['London System']);
  if(moves.includes('d7d5'))black=side('…d5','Black meets d4 with a central pawn and can challenge its support with …c5.');
 }else if(family==="Queen's Pawn Game"&&whiteFamilies[detail.split(',')[0]]){
  const setup=detail.split(',')[0];white=side(setup,whiteFamilies[setup]);
 }
 if(family==='Four Knights Game')black=side('…Nc6 and …Nf6','Black develops both knights, defending e5 and putting pressure on e4.');
 if(family==='Italian Game'){
  if(detail.startsWith('Two Knights Defense'))black=side('Two Knights Defense','Black develops the second knight with an attack on e4. A central …d5 can disrupt pressure on f7.');
  else if(moves[5]==='f8c5')black=side('Giuoco Piano','Black develops the bishop to c5 to contest d4 and aim toward f2.');
  if(detail.startsWith('Evans Gambit'))white=side('Evans Gambit','White offers the b-pawn to divert the bishop from c5 and gain time for a central advance.');
 }
 if(family==='Ruy Lopez'){
  if(detail.startsWith('Berlin Defense'))black=side('Berlin Defense','Black counterattacks e4 with the knight and can seek a queen exchange in the open lines.');
  else if(moves[5]==='a7a6')black=side('Morphy Defense','Black questions the bishop on b5, making White choose between a retreat and a trade.');
 }
 if((family==='Ruy Lopez'||family==='Italian Game')&&detail.split(',')[0].endsWith(' Defense')&&black.name==='1…e5'){
  black=side(detail.split(',')[0],'Black balances pressure on e5 with the need to develop and protect the king.');
 }
 if(first==='e2e4'&&moves[2]==='g1f3'&&moves[3]==='b8c6'&&black.name==='1…e5'){
  black=side('…e5 and …Nc6','Black develops a knight to defend the e5 pawn, keeping the d-pawn free to advance.');
 }
 if(family==='English Opening'){
  if(reply==='e7e5')black=side("King's English Variation",'Black takes space with …e5 and contests d4, reversing the pawn structure of a Sicilian.');
  if(reply==='c7c5')black=side('Symmetrical Variation','Black mirrors the c-pawn advance and contests d4. Both sides can look for the right moment to break the symmetry.');
 }
 if(family==='Sicilian Defense'){
  if(/^(Delayed )?Alapin Variation/.test(detail))white=side('Alapin Variation','White plays c3 to support d4 with a pawn and build a broad center.');
  else if(detail.startsWith('Closed'))white=side('Closed Sicilian','White keeps the center closed at first and can build kingside pressure behind the pawns.');
  else if(detail.startsWith('Smith-Morra'))white=side('Smith-Morra Gambit','White offers a pawn for fast development and open lines on the c- and d-files.');
  else if(detail.startsWith('Grand Prix'))white=side('Grand Prix Attack','White uses f4 to gain space and prepare pressure on the kingside.');
  else if(detail.includes('Rossolimo'))white=side('Rossolimo Attack','White challenges the c6 knight with the bishop, often aiming to change Black’s pawn structure.');
  else if(moves[2]==='g1f3'&&moves[4]==='d2d4'&&!moves.includes('c2c3')){
   white=side('Open Sicilian','White challenges the c-pawn with d4, aiming for active pieces and open central lines.');
  }else white=side(white.name,'White can prepare d4 to open the center or keep the pawns in place and develop first.');
  if(detail.startsWith('Najdorf'))black=side('Sicilian · Najdorf','Black uses …a6 to control b5 and prepare possible queenside expansion.');
  else if(/^(Accelerated )?Dragon/.test(detail))black=side('Sicilian · Dragon','Black aims the g7 bishop down the long diagonal and often looks for play on the c-file.');
 }
 if(family==='French Defense'||family==='Caro-Kann Defense'){
  if(detail.startsWith('Advance Variation'))white=side('Advance Variation','White pushes e5 to gain space and uses d4 to support the advanced pawn.');
  else if(detail.startsWith('Exchange Variation'))white=side('Exchange Variation','White exchanges on d5 to resolve the central tension and open lines for development.');
  else white=side(white.name,'White can build a center with d4 and e4, then decide how to meet Black’s pressure on e4.');
  if(family==='French Defense'&&detail.startsWith('Winawer'))black=side('French · Winawer','Black pins the c3 knight with …Bb4, putting pressure on the defender of e4.');
 }
 return {white,black};
}

export function openingTrail(rows:OpeningEntry[],position:PositionHistory):OpeningTrail{
 const match=lastOpeningMatch(rows,position);
 const standard=positionKey(position.initialFen)===positionKey(DEFAULT_POSITION);
 const sides=match.entry?describe(match.entry):{
  white:side(standard?'First move':'No named setup',unnamedStart),
  black:side(standard?'Awaiting reply':'No named setup',unnamedReply),
 };
 // A first reply may lead to an unnamed position. Never attribute a new
 // defense to it just because a longer reference starts with the same move.
 if(standard&&position.moves.length&&(!match.entry||match.entry.moves.length===1)){
  const [first,reply]=lineSan(position.initialFen,position.moves,2);
  if(!match.entry)sides.white=side('1.'+first,unnamedStart);
  if(reply)sides.black=side('1…'+reply,unnamedReply);
 }
 // The catalog's move order may differ from the one on the board.
 if(sides.black.name.startsWith('1…')&&(!standard||position.moves[1]!==match.entry?.moves[1])&&match.entry?.moves[1]){
  sides.black=side(sides.black.name.slice(1),sides.black.plan);
 }
 return {...match,...sides};
}
