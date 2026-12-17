import {test,expect,type Page} from '@playwright/test';
import {defaults,importPgn} from '../../src/storage';
import {createReview,makeReviewMoment} from '../../src/review';
import {buildTraining} from '../../src/training';

async function move(page:Page,from:string,to:string){
  await page.locator('[data-square='+from+']').click();
  await page.locator('[data-square='+to+']').click();
}
async function academy(page:Page){
  await page.getByRole('button',{name:'Opening practice'}).click();
  await page.getByRole('button',{name:'Browse academy'}).click();
}

test('goal and bonus persist while a guided session waits, with a real local Stockfish reply',async({page})=>{
  const requests:string[]=[];
  page.on('request',request=>{if(/^https?:/.test(request.url())&&!request.url().startsWith('http://127.0.0.1:'))requests.push(request.url());});
  await page.goto('/');
  await page.getByRole('button',{name:'Opening practice'}).click();
  await page.getByRole('button',{name:'Start guided practice'}).click();
  for(let i=0;i<3;i++)await page.getByRole('button',{name:'Skip position'}).click();
  await page.getByRole('button',{name:'Pause session'}).click();
  await page.getByRole('button',{name:'Browse academy'}).click();
  await page.getByLabel('Search academy').fill('Leave no escape');
  await page.getByRole('button',{name:/Leave no escape/}).click();
  await move(page,'g5','g6');
  await expect(page.locator('.academy-outcome')).toContainText('stalemate');
  await page.getByRole('button',{name:'Retry position'}).click();
  await move(page,'g5','h6');
  await expect(page.locator('[data-square=g8]')).toHaveAttribute('aria-label','g8 Black king',{timeout:25000});
  await move(page,'h6','g7');
  await expect(page.locator('.academy-outcome')).toContainText('Goal met');
  await page.getByRole('button',{name:'Try the bonus'}).click();
  await move(page,'g5','g7');
  await expect(page.locator('.academy-outcome')).toContainText('Bonus earned');
  await page.getByRole('button',{name:'Back to academy'}).click();
  await expect(page.locator('.academy-intro')).toContainText('1 goal met');
  await page.reload();
  await page.getByRole('button',{name:'Opening practice'}).click();
  await expect(page.locator('.academy-intro')).toContainText('1 bonus earned');
  await page.getByRole('button',{name:'Resume guided practice'}).click();
  await expect(page.locator('.session-banner')).toContainText('4 of 6');
  expect(requests).toEqual([]);
});

test('academy search, topic, format, keyboard controls and restart fit a phone viewport',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await academy(page);
  await page.getByLabel('Practice format').selectOption('quick');
  const topic=page.getByRole('group',{name:'Academy topics'}).getByRole('button',{name:'Checkmates'});
  await topic.focus();
  await page.keyboard.press('Enter');
  await expect(topic).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.academy-pick').first()).toContainText('Quick puzzle');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'.runtime/academy-phone.png',animations:'disabled'});
  await page.locator('.academy-pick').first().click();
  await page.getByRole('button',{name:'Give me a hint'}).click();
  await expect(page.locator('.hint-box')).toContainText('Hint 1');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Back to academy'}).click();
  await page.getByRole('button',{name:/Resume drill/}).click();
  await expect(page.locator('.hint-box')).toContainText('Hint 1');
});

test('a review drill returns to its exact move and keeps a guided session at position four',async({page})=>{
  const d=defaults();
  const game=importPgn('1. a3 e5 2. h3 d5 *');
  const review=createReview(game,'w');
  const line=(move:string,cp:number)=>({move,pv:[move],depth:20,cp});
  review.entries=[
    {ply:0,moment:makeReviewMoment(review,0,line('e2e4',20),line('a2a3',-20))},
    {ply:2,moment:makeReviewMoment(review,2,line('e2e4',50),line('h2h3',-240))},
  ];
  review.selectedPly=2;
  d.games=[game]; d.reviews=[review];
  d.training=buildTraining(d); d.training.cursor=3;
  await page.goto('/');
  await page.getByRole('button',{name:'Restore a backup',exact:true}).click();
  await page.locator('input[type=file]').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
  await expect(page.getByRole('status')).toContainText('Backup restored');
  await page.getByRole('button',{name:'Your library'}).click();
  await page.getByRole('button',{name:'Review →',exact:true}).click();
  await page.getByRole('button',{name:'Review White',exact:true}).click();
  await page.getByRole('button',{name:'Reveal comparison'}).click();
  await page.getByRole('button',{name:'Save for later'}).click();
  await page.getByRole('button',{name:'Practice now'}).click();
  await expect(page.locator('.academy-coach')).toContainText('You played h3');
  await move(page,'e2','e4');
  await page.getByRole('button',{name:'Next position'}).click();
  await page.getByRole('button',{name:'Back to review'}).click();
  await expect(page.locator('.review-board-label')).toContainText('2. h3');
  await page.getByRole('button',{name:'Opening practice'}).click();
  await expect(page.locator('.academy-saved')).toHaveCount(0);
  await page.getByRole('button',{name:'Resume guided practice'}).click();
  await expect(page.locator('.session-banner')).toContainText('4 of 6');
});
