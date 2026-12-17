import {test,expect,chromium,type Page} from '@playwright/test';
import {Chess} from 'chess.js';
import {defaults,importPgn} from '../../src/storage';
import {buildTraining,exerciseFor} from '../../src/training';
import type {AppData} from '../../src/types';
async function read(page:Page):Promise<AppData>{return page.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('ltw-chess',1);r.onsuccess=()=>{const db=r.result,t=db.transaction('state'),q=t.objectStore('state').get('app');q.onsuccess=()=>resolve(q.result);t.oncomplete=()=>db.close();};r.onerror=()=>reject(r.error);}));}
async function restore(page:Page,data:unknown){await page.getByRole('button',{name:'Restore a backup',exact:true}).click();await page.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await expect(page.getByRole('status')).toContainText('Backup restored');}
async function move(page:Page,uci:string){await page.locator(`[data-square=${uci.slice(0,2)}]`).click();await page.locator(`[data-square=${uci.slice(2,4)}]`).click();if(uci[4])await page.getByRole('button',{name:`Promote to ${{q:'queen',r:'rook',b:'bishop',n:'knight'}[uci[4]]}`,exact:true}).click();}
async function start(page:Page){await page.getByRole('button',{name:/Opening practice/}).click();await page.getByRole('button',{name:/Start guided practice|Resume guided practice/}).click();}
test.beforeEach(async({page})=>{await page.goto('/');});
test('guided practice retains misses, skips, and exploration through reload',async({page})=>{
 const d=defaults();d.current.moves=['e2e4'];d.current.pending=true;d.training=buildTraining(d);await restore(page,d);await start(page);
 const e=exerciseFor(d.training.items[0].record)!,c=new Chess(e.fen),wrong=c.moves({verbose:true}).find(m=>!e.accepted.includes(m.san))!.lan;
 await move(page,wrong);await page.getByRole('button',{name:'Retry position'}).click();await move(page,new Chess(e.fen).move(e.accepted[0]).lan);await expect(page.getByText('This idea will return next session, even if you solve it now.')).toBeVisible();await page.getByRole('button',{name:'Next position',exact:true}).click();await page.getByRole('button',{name:'Skip position'}).click();
 await page.getByRole('button',{name:'Reveal and explore the lesson line'}).click();await page.getByRole('button',{name:'Next',exact:true}).click();await expect.poll(async()=>!!(await read(page)).training?.study).toBe(true);await page.reload();await start(page);await expect(page.getByText('Exploring · practice paused')).toBeVisible();await page.getByRole('button',{name:'Return to practice'}).click();await expect(page.locator('.hint-box')).toContainText('Hint 3');await page.getByRole('button',{name:'Pause session'}).click();await page.getByRole('button',{name:'Play & learn'}).click();await expect(page.getByRole('button',{name:'Let the computer reply'})).toBeVisible();const saved=await read(page);expect(saved.current).toEqual(d.current);expect(saved.training!.items[0].result).toBe('assisted');expect(saved.training!.items[1].result).toBe('skipped');
});
test('guided practice keyboard controls, summary, and narrow reduced-motion layout',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await start(page);await page.getByRole('button',{name:'Give me a hint',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.locator('.hint-box')).toContainText('Hint 1');await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);for(let i=0;i<6;i++)await page.getByRole('button',{name:'Skip position'}).click();await expect(page.getByText('SESSION COMPLETE',{exact:true})).toBeVisible();await expect(page.locator('.session-summary')).toContainText('6 skipped');expect((await read(page)).practice).toHaveLength(0);
});
test('capture inspection leaves the pending game unchanged and stale lines disappear',async({page})=>{
 const d=defaults(),c=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Nd4'])c.move(m);d.current.initialFen=c.fen();d.settings.coach.enabled=true;await restore(page,d);await page.getByLabel('Capture to examine').selectOption('f3e5');await page.getByRole('button',{name:'Check this capture',exact:true}).click();await expect(page.getByRole('button',{name:'Explore this capture'})).toBeVisible({timeout:25000});expect((await read(page)).current).toEqual(d.current);await page.getByRole('button',{name:'Explore this capture'}).click();await expect(page.locator('.explore-banner')).toBeVisible();await expect(page.getByRole('button',{name:'Explore this capture'})).toHaveCount(0);await page.getByRole('button',{name:'Next →',exact:true}).click();await page.getByRole('button',{name:'Back to my game'}).click();await expect(page.locator('[data-square=f3]')).toHaveAttribute('aria-label','f3 White knight');expect((await read(page)).current).toEqual(d.current);
});
test('attacker target defender highlights clear without revealing suggestions',async({page})=>{
 const d=defaults();d.current.initialFen='4k3/8/8/3r4/3N4/8/3R4/4K3 w - - 0 1';d.settings.coach.enabled=true;await restore(page,d);await page.getByRole('button',{name:'attacker: d5',exact:true}).first().click();await expect(page.locator('[data-square=d5]')).toHaveClass(/marked/);await page.getByRole('button',{name:'defender: d2',exact:true}).first().click();await expect(page.locator('[data-square=d2]')).toHaveClass(/marked/);await page.getByRole('button',{name:'Clear coach highlights'}).click();await expect(page.locator('.square.marked')).toHaveCount(0);await expect(page.getByLabel('Suggested moves',{exact:true})).not.toBeChecked();
});
test('review imported game, cancel and resume, save once, return to exact pending game',async({page})=>{
 const d=defaults();
 d.current.moves=['d2d4'];d.current.pending=true;
 d.games=[importPgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 *')];
 await restore(page,d);
 await page.getByRole('button',{name:'Your library'}).click();
 await page.getByRole('button',{name:'Review →',exact:true}).click();
 await page.getByRole('button',{name:'Review Black',exact:true}).click();
 await expect.poll(async()=>(await read(page)).reviews[0]?.entries.length,{timeout:30000}).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Cancel analysis'}).click();
 const partial=(await read(page)).reviews[0].entries;
 await expect(page.getByText(/Analysis paused/)).toBeVisible();
 await page.getByRole('button',{name:'Review every move',exact:true}).click();
 await expect(page.locator('.review-decision')).toContainText('They played e4');
 await page.getByRole('button',{name:'Next game move'}).click();
 await expect(page.locator('.review-decision')).toContainText('You played e5');
 await expect(page.getByRole('button',{name:'Cancel analysis'})).toHaveCount(0);
 await page.getByRole('button',{name:'Resume analysis'}).click();
 await expect(page.getByText('All comparisons saved.')).toBeVisible({timeout:30000});
 const complete=(await read(page)).reviews[0];
 expect(complete.entries).toHaveLength(3);
 expect(complete.entries.slice(0,partial.length)).toEqual(partial);
 expect(complete.selectedPly).toBe(1);
 await expect(page.getByRole('button',{name:'Save for later'})).toHaveCount(0);
 await page.getByRole('button',{name:'Reveal comparison'}).click();
 await expect(page.locator('.review-page .candidate').first()).toBeVisible();
 await page.getByRole('button',{name:'Save for later',exact:true}).click();
 await expect(page.getByRole('button',{name:'Saved for later',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Explore your move'}).click();
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Return to review',exact:true}).click();
 await page.getByRole('button',{name:'Back to my game',exact:true}).click();
 await expect(page.getByRole('button',{name:'Let the computer reply'})).toBeVisible();
 const saved=await read(page);
 expect(saved.current).toEqual(d.current);
 expect(saved.practice.filter(r=>r.moment)).toHaveLength(1);
});
test('review engine failure is recoverable and leaving review cancels results',async({page})=>{
 const d=defaults();d.games=[importPgn('1. e4 e5 *')];
 await restore(page,d);
 await page.getByRole('button',{name:'Your library'}).click();
 await page.getByRole('button',{name:'Review →',exact:true}).click();
 await page.route('**/engine/*.js',r=>r.abort());
 await page.getByRole('button',{name:'Review White',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('could not start',{timeout:25000});
 await page.unroute('**/engine/*.js');
 await page.getByRole('button',{name:'Restart engine',exact:true}).click();
 await page.getByRole('button',{name:'Back to library',exact:true}).click();
 await page.getByRole('button',{name:'Play & learn'}).click();
 await page.getByRole('button',{name:'Try moves',exact:false}).click();
 await move(page,'d2d4');
 await page.getByRole('button',{name:'Find candidates here'}).click();
 await expect(page.locator('.coach-detail .candidate')).toHaveCount(3,{timeout:25000});
 expect((await read(page)).reviews[0].entries).toHaveLength(0);
});
test('returning from review closes historical inspection and restores pending play',async({page})=>{
 const d=defaults();d.current.moves=['e2e4'];d.current.pending=true;await restore(page,d);await page.getByRole('button',{name:'Try a different move',exact:true}).click();await move(page,'d2d4');await page.getByRole('button',{name:'Your library'}).click();await page.getByRole('button',{name:'Review current game'}).click();await page.getByRole('button',{name:'Back to my game',exact:true}).click();await expect(page.locator('.explore-banner')).toHaveCount(0);await expect(page.locator('[data-square=e4]')).toHaveAttribute('aria-label','e4 White pawn');await expect(page.getByRole('button',{name:'Let the computer reply'})).toBeVisible();expect((await read(page)).current).toEqual(d.current);
});
test('complete offline guided session and review persist across actual browser reopen',async({},info)=>{
 test.setTimeout(90000);const remote:string[]=[],profile=info.outputPath('profile'),baseURL=process.env.CHESSMATE_TEST_URL||'http://127.0.0.1:4173';
 const open=async()=>{const context=await chromium.launchPersistentContext(profile,{channel:'msedge',headless:true,baseURL,viewport:{width:1440,height:1050}});context.on('request',r=>{if(new URL(r.url()).hostname!=='127.0.0.1')remote.push(r.url());});await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());return context;};let context=await open();try{let page=context.pages()[0];await page.goto('/');const d=defaults();d.games=[importPgn('1. e4 *')];d.training=buildTraining(d);await restore(page,d);await start(page);for(let i=0;i<6;i++){const e=exerciseFor(d.training.items[i].record)!;await move(page,new Chess(e.fen).move(e.accepted[0]).lan);await page.getByRole('button',{name:'Next position',exact:true}).click();}await expect(page.locator('.session-summary')).toContainText('6 solved');await page.getByRole('button',{name:'Your library'}).click();await page.getByRole('button',{name:'Review →',exact:true}).click();await page.getByRole('button',{name:'Review White',exact:true}).click();await expect(page.getByText('All comparisons saved.')).toBeVisible({timeout:30000});await expect(page.getByRole('button',{name:'Cancel analysis'})).toHaveCount(0,{timeout:25000});await page.getByRole('button',{name:'Reveal comparison'}).click();await page.screenshot({path:info.outputPath('chessmate-review.png'),fullPage:true});await expect.poll(async()=>(await read(page)).reviews[0].entries.length).toBe(1);await context.close();context=await open();page=context.pages()[0];await page.goto('/');await page.getByRole('button',{name:'Your library'}).click();await page.getByRole('button',{name:'Review →',exact:true}).click();await page.getByRole('button',{name:'Review White',exact:true}).click();await expect(page.getByText('All comparisons saved.')).toBeVisible();const saved=await read(page);expect(saved.training?.cursor).toBe(6);expect(saved.practice).toHaveLength(6);expect(remote).toEqual([]);}finally{await context.close();}
});
