// Presentation acceptance with synthetic API fixtures, not backend authentication acceptance.
const {chromium,expect}=require('@playwright/test');
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const width of [390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const id='11111111-1111-1111-1111-111111111111';
   const claims={sub:id,'http://schemas.microsoft.com/ws/2008/06/identity/claims/role':'Student'};
   const tokens={accessToken:'header.'+Buffer.from(JSON.stringify(claims)).toString('base64')+'.signature',
    refreshToken:'presentation-fixture',accessTokenExpiresAt:new Date(Date.now()+600000).toISOString()};
   const writes=[];
   await page.addInitScript(value=>localStorage.setItem('simulation.auth.v1',JSON.stringify(value)),tokens);
   await page.route('**/api/**',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    let body;
    if(path.endsWith('/auth/refresh'))body=tokens;
    else if(path.endsWith('/auth/me'))body={id,email:null,platformRoles:['Student']};
    else if(path.endsWith('/learning'))body=[{id:'room',name:'Presentation classroom'}];
    else if(path.endsWith('/profile'))body={displayName:'Presentation student'};
    else if(path.endsWith('/mine'))body={assigned:true,enabled:true,finished:false,votes:[],
     rules:{first:8,last:9,policy:31,shockMeeting:0,shockBp:0},practiceRevision:0,workbook:null,live:{},macroShocks:{}};
    else{writes.push({path,method:request.method()});await route.fulfill({status:500,body:'Unexpected fixture request'});return}
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
   });
   await page.goto('http://127.0.0.1:5175/student?room=room&scenario=2007');
   await expect(page.getByText('0 / 2 votes saved',{exact:true})).toBeVisible();
   const player=page.locator('iframe[title="The Financial Crisis"]');
   const frame=page.frameLocator('iframe[title="The Financial Crisis"]');
   const original=await player.elementHandle();
   await expect(frame.locator('#launch')).toHaveText('Start simulation');
   await frame.locator('#launch').click();
   const workspace=page.getByRole('region',{name:'Scenario workspace'});
   await expect(workspace).toBeVisible();
   const bounds=await workspace.boundingBox();
   assert.equal(bounds.x,0);assert.equal(bounds.y,0);assert.equal(bounds.width,width);assert.equal(bounds.height,900);
   await frame.getByRole('button',{name:'Enter the meeting',exact:true}).click();
   await expect(frame.getByRole('group',{name:'Policy rate decision'})).toBeVisible();
   await expect(frame.getByText(/Riverside Printing Company’s borrowing rate/)).toBeVisible();
   await mkdir('acceptance-artifacts',{recursive:true});
   await page.screenshot({path:`acceptance-artifacts/workspace-${width}.png`,fullPage:true});
   await page.getByRole('button',{name:'Exit scenario',exact:true}).click();
   await expect(workspace).not.toBeVisible();
   assert.equal(await player.evaluate((element,previous)=>element===previous,original),true,'Player must remain mounted');
   await expect(frame.locator('#launch')).toHaveText('Continue simulation');
   await expect(page.getByRole('navigation',{name:'Primary navigation'})).toBeVisible();
   assert.deepEqual(writes,[],'Entering and exiting must not write ballots');
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({width,fullPage:true,exit:true,playerPreserved:true,ballotWrites:0}));
   await page.close();
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
