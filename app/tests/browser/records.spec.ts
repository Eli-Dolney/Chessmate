import {expect,test,type Page} from '@playwright/test';
import {defaults,importPgn} from '../../src/storage';
import type {AppData} from '../../src/types';
import {newGame} from '../../src/chess';
import {createReview,makeReviewMoment} from '../../src/review';

async function read(page:Page):Promise<AppData>{
 return page.evaluate(()=>new Promise((resolve,reject)=>{
   const r=indexedDB.open('ltw-chess',1);
   r.onsuccess=()=>{const db=r.result;const t=db.transaction('state');const q=t.objectStore('state').get('app');
     q.onsuccess=()=>resolve(q.result);t.oncomplete=()=>db.close();};
   r.onerror=()=>reject(r.error);
 }));
}
async function restore(page:Page,data:unknown){
  await page.getByRole('button',{name:'Restore a backup',exact:true}).click();
  await page.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await expect(page.getByRole('status')).toContainText('Backup restored');
}
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true});
const mate=['f2f3','e7e5','g2g4','d8h4'];

test('legacy Gentle win survives retry, changed ending, archive and repeat restore without engine work',async({page},info)=>{
 const requests:string[]=[];
 page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')||r.url().includes('/engine/'))requests.push(r.url());});
 await page.goto('/');
 const d=defaults();d.current.player='b';d.settings.flipped=true;d.current.moves=mate;d.current.pending=true;
 d.games=[importPgn('1. f3 e5 2. g4 Qh4# 0-1'),{...newGame(),moves:['e2e4']}];
 await restore(page,{...d,version:3});
 await expect(page.locator('.final-summary')).toContainText('Black wins by checkmate');
 await expect(page.locator('.record-table tbody tr:first-child td').first()).toHaveText('1');
 await page.screenshot({path:info.outputPath('results.png')});
 await button(page,'Undo / retry ending').click();
 await expect(page.locator('.explore-banner')).toContainText('Retry ending');
 await page.locator('[data-square=b8]').click();await page.locator('[data-square=c6]').click();
 await expect(page.locator('[data-square=c6]')).toHaveAttribute('aria-label','c6 Black knight');
 await expect(button(page,'Use this move')).toHaveCount(0);
 await button(page,'Back to results').click();
 await expect(page.locator('[data-square=h4]')).toHaveAttribute('aria-label','h4 Black queen');
 await button(page,'Play another game').click();await page.getByRole('button',{name:'Start practicing'}).click();
 await expect.poll(async()=>(await read(page)).games.length).toBe(3);
 const backup=await read(page);
 for(let i=0;i<2;i++)await restore(page,backup);
 await page.reload();await button(page,'My Stats').click();
 await expect(page.locator('.record-figures')).toContainText('1 completed game');
 await expect(page.locator('.score-ring')).toContainText('100%');
 await expect(page.locator('.record-history .record-game')).toHaveCount(1);
 await expect(page.locator('.record-history')).toContainText('0 / 2 moves checked');
 await button(page,'Steady').click();
 await expect(page.locator('.record-figures')).toContainText('0 completed games');
 await button(page,'Gentle').click();
 await button(page,'Results').click();
 await expect(page.locator('.final-summary')).toContainText('Black wins by checkmate');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(requests).toEqual([]);
});

test('statistics link to opening results and exact reviewed decision without changing a pending game',async({page},info)=>{
 const d=defaults();
 d.current.pending=true;d.current.moves=['b2b4'];
 const g={...newGame(),moves:mate};
 const r=createReview(g);
 const candidate={move:'e2e4',depth:16,cp:40,pv:['e2e4','e7e5']};
 const played={move:'f2f3',depth:16,cp:-100,pv:['f2f3','e7e5']};
 const m=makeReviewMoment(r,0,candidate,played);
 r.entries=[{ply:0,moment:m}];
 const other={...newGame('b','Steady'),moves:mate};
 const draw={...newGame('w','Challenging'),moves:Array(2).fill(['g1f3','g8f6','f3g1','f6g8']).flat()};
 d.games=[g,other,draw];d.reviews=[r];
 await page.goto('/');await restore(page,d);await button(page,'My Stats').click();
 await expect(page.locator('.record-figures')).toContainText('3 completed games');
 await expect(page.locator('.opening-records button').first()).toBeVisible();
 await page.screenshot({path:info.outputPath('stats.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('mobile-stats.png'),fullPage:true});
 await page.getByLabel('Your color').selectOption('b');
 await expect(page.locator('.record-history .record-game')).toHaveCount(1);
 await page.getByLabel('Your color').selectOption('all');
 await page.getByRole('button',{name:/Review move 1 ·/}).first().click();
 await expect(page.locator('.review-decision')).toContainText('You played f3');
 await button(page,'Back to my game').click();
 await expect(page.locator('.move-feedback')).toContainText('Your move · b4');
 expect((await read(page)).current).toEqual(d.current);
});

test('retrying an archived ending returns to that board when the current game is also complete',async({page})=>{
 const d=defaults();
 d.current.moves=mate;
 d.games=[{...newGame('b','Steady'),archived:true,moves:['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7']}];
 await page.goto('/');await restore(page,d);
 await button(page,'My Stats').click();
 await button(page,'Steady').click();
 await button(page,'Results').click();
 await expect(page.locator('.final-summary')).toContainText('White wins by checkmate');
 await button(page,'Undo / retry ending').click();
 await button(page,'Back to results').click();
 await expect(page.locator('.final-summary')).toContainText('White wins by checkmate');
 await expect(page.locator('[data-square=f7]')).toHaveAttribute('aria-label','f7 White queen');
 expect((await read(page)).current.moves).toEqual(mate);
});

test('a stale tab offers a recovery backup and reloads the first result without overwriting it',async({page,context})=>{
 const d=defaults();d.current.player='b';d.current.moves=mate;
 await page.goto('/');
 await expect(page.locator('[data-square=e2]')).toHaveAttribute('aria-label','e2 White pawn');
 const other=await context.newPage();
 await other.goto('/');
 await expect(other.locator('[data-square=e2]')).toHaveAttribute('aria-label','e2 White pawn');
 await restore(page,d);
 await expect.poll(async()=>(await read(page)).current.finish?.outcome).toBe('win');
 await other.getByRole('button',{name:/Flip board/}).first().click();
 await expect(button(other,'Download recovery backup')).toBeVisible();
 await button(other,'Reload latest').click();
 await expect(other.locator('.final-summary')).toContainText('Black wins by checkmate');
 expect((await read(page)).current.moves).toEqual(mate);
});
