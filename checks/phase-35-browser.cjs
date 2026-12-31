const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const results=[];
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/before-the-vote.html');
  await page.evaluate(()=>{
   const model=creditModel({first:8,last:10,policy:31});
   const votes=model.rounds.map(()=>({move:0,forecast:1}));
   window.traceFixture={model,votes};
   const fixture=document.createElement('main');
   fixture.id='trace-test';
   fixture.className='district-review';
   fixture.innerHTML=district(model,model.run(votes));
   document.body.append(fixture);
  });
  const root=page.locator('#trace-test');
  assert.equal(await root.locator('.district-trace details').count(),8);
  for(const [id,name] of [['household','Household'],['shop','Print works'],['cafe','Café'],['markets','Stock and bond markets'],['trade','Trading partner']]){
   await page.getByRole('link',{name:'Explore '+name,exact:true}).click();
   assert.equal(await page.locator('[data-participant="'+id+'"]').getAttribute('open'),'');
   assert.equal(await page.evaluate(()=>document.activeElement.tagName),'SUMMARY');
  }
  await page.getByRole('link',{name:'Explore Household',exact:true}).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.parentElement.dataset.participant),'household');
  if(width<=1100)await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  else assert.equal(await page.getByRole('button',{name:'Zoom in',exact:true}).isVisible(),false);
  await page.evaluate(()=>{
   const {model,votes}=window.traceFixture;
   updateDistrict(document.querySelector('#trace-test'),district(model,model.run(votes.slice(0,1))));
  });
  assert.equal(await root.locator('[data-participant="household"][open]').count(),1);
  assert.equal(await root.locator('[data-participant="trade"]').count(),0);
  if(width<=1100){
   assert.equal(await page.getByRole('button',{name:'Fit scene'}).getAttribute('aria-expanded'),'true');
   await page.getByRole('button',{name:'Fit scene'}).click();
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  assert.equal(overflow,false,'page overflow at '+width);
  assert.deepEqual(errors,[]);
  results.push({width,participants:8,keyboard:true,replay:true,zoom:width<=1100?'verified':'not offered at desktop width',pageOverflow:false});
  await page.close();
 }
 await browser.close();console.log(JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exit(1)});
