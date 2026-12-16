import {expect, test, type Page} from '@playwright/test';
import {defaults} from '../../src/storage';
import {buildTraining} from '../../src/training';
import {createReview, makeReviewMoment} from '../../src/review';

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});

async function openEnding(page:Page) {
  await page.goto('/');
  const data=defaults();
  data.current.initialFen='7k/8/5K2/6Q1/8/8/8/8 w - - 0 1';
  data.current.moves=['g5h6','h8g8','h6g7'];
  const review=createReview(data.current);
  const fast={move:'g5g7',pv:['g5g7'],mate:1,depth:16};
  const slower={move:'g5h6',pv:data.current.moves,mate:2,depth:16};
  const finish={move:'h6g7',pv:['h6g7'],mate:1,depth:16};
  data.current.moments=[makeReviewMoment(review,0,fast,slower),makeReviewMoment(review,2,finish,finish)];
  data.training=buildTraining(data);
  data.training.cursor=3;
  await button(page,'Restore a backup').click();
  await page.locator('input[type=file]').setInputFiles({name:'cached.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await button(page,'Review this game').click();
  await expect(page.getByText('All comparisons saved.')).toBeVisible();
  await expect(page.locator('.review-decision')).toContainText('Faster checkmate');
}

test('a cached faster mate can be retried, replayed and practiced without altering results',async({page})=>{
  const requests:string[]=[];
  page.on('request',request=>{if(request.url().includes('/engine/'))requests.push(request.url());});
  await openEnding(page);
  await expect(page.locator('.review-page .candidate')).toHaveCount(0);
  await page.locator('[data-square=g5]').click();
  await page.locator('[data-square=g7]').click();
  await expect(page.locator('.review-retry')).toContainText('Qg7#');
  await button(page,'Reveal comparison').click();
  await expect(page.locator('.review-decision')).toContainText('Stockfish found mate in 1');
  await expect(page.locator('.review-page .candidate')).toHaveCount(2);
  await expect(page.locator('.review-page .comparison-arrow')).toHaveCount(2);
  await button(page,'Watch line').last().click();
  await expect(page.getByRole('dialog',{name:'Quick replay'})).toContainText('Qg7#');
  await button(page,'Back to review').click();
  await button(page,'Save for later').click();
  await expect(button(page,'Saved for later')).toBeDisabled();
  await button(page,'Practice now').click();
  await button(page,'Back to review').click();
  await expect(page.locator('.review-decision')).toContainText('You played Qh6+');
  await button(page,'Back to results').click();
  await expect(page.locator('.final-summary')).toContainText('White wins by checkmate');
  await expect(page.locator('.result-details tbody tr').first().locator('td')).toHaveText(['1','0','0']);
  expect(requests).toEqual([]);
});

test('every move shows both sides, supports keyboard navigation and keeps the selected decision',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await openEnding(page);
  await button(page,'Review every move').click();
  await button(page,'Next game move').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.review-decision')).toContainText('They played Kg8');
  await button(page,'Next game move').click();
  await expect(page.locator('.review-decision')).toContainText('You played Qg7#');
  await button(page,'Reveal comparison').click();
  await expect(page.locator('.review-page .candidate')).toHaveCount(1);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await expect(button(page,'Back to results')).toBeInViewport();
  await button(page,'Back to results').click();
  await button(page,'Review this game').click();
  await expect(page.locator('.review-decision')).toContainText('You played Qg7#');
  await button(page,'Highlights').click();
  await expect(page.locator('.review-decision')).toContainText('You played Qh6+');
  await button(page,'Reveal comparison').click();
  await button(page,'Explore engine candidate').click();
  await button(page,'Next').click();
  await expect(page.locator('[data-square=g7]')).toHaveAttribute('aria-label','g7 White queen');
  await button(page,'Return to review').click();
  await expect(page.locator('[data-square=g5]')).toHaveAttribute('aria-label','g5 White queen');
});
