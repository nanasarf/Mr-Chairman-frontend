const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const source=['simulation','economy','macro','app'].map(name=>fs.readFileSync('public/'+name+'.js','utf8')).join('\n').replace('mountEpisode()\nsync()','').replace('\nsave()\n','\n');
const dom=new JSDOM('<body><main id="home"></main><dialog id="box"><div id="inside"></div></dialog><main id="fixture"></main></body>',{url:'https://class.test/?first=8&last=10&policy=31',runScripts:'dangerously',pretendToBeVisual:true});
const win=dom.window;
const errors=[];win.addEventListener('error',event=>errors.push(event.message));
const messages=[];win.postMessage=(...args)=>messages.push(args);
win.matchMedia=()=>({matches:true});
win.HTMLElement.prototype.scrollIntoView=function(options){this.scrollRequest=options};
vm.runInContext(source,dom.getInternalVMContext());
const evaluate=code=>vm.runInContext(code,dom.getInternalVMContext());
evaluate(`
 var fixtureModel=creditModel({first:8,last:10,policy:31});
 var fixtureVotes=fixtureModel.rounds.map(()=>({move:0,forecast:1}));
 var fixtureRows=fixtureModel.run(fixtureVotes);
 document.getElementById('fixture').innerHTML=district(fixtureModel,fixtureRows);
`);
const root=win.document.getElementById('fixture');
assert.equal(root.querySelectorAll('.district-trace details').length,8);
for(const [id,name] of [['household','Household'],['shop','Print works'],['cafe','Café'],['markets','Stock and bond markets'],['trade','Trading partner']]){
 const link=root.querySelector('[aria-label="Explore '+name+'"]');
 const click=new win.MouseEvent('click',{bubbles:true,cancelable:true});
 link.dispatchEvent(click);
 assert.equal(click.defaultPrevented,true);
 const details=root.querySelector('[data-participant="'+id+'"]');
 assert.equal(details.open,true);
 assert.equal(win.document.activeElement,details.querySelector('summary'));
 assert.equal(details.scrollRequest.block,'nearest');
}
root.querySelector('.district-zoom').click();
root.querySelector('.district-scroll').scrollLeft=73;
evaluate(`updateDistrict(document.getElementById('fixture'),district(fixtureModel,fixtureRows.slice(0,1)))`);
assert.equal(root.querySelector('[data-participant="trade"]'),null);
assert.equal(root.querySelector('[data-participant="household"]').open,true);
assert.equal(root.querySelector('.district-zoom').getAttribute('aria-expanded'),'true');
assert.equal(root.querySelector('.district-scroll').scrollLeft,73);
assert.equal(root.querySelectorAll('.district-hotspot').length,4);
// Exercise the actual input handler, rather than calling the redraw directly.
evaluate(`archive=[{votes:fixtureVotes}];document.getElementById('fixture').innerHTML=districtReview(0,fixtureModel,fixtureRows)`);
const replayState=evaluate('JSON.stringify(archive)');
root.querySelector('[aria-label="Explore Household"]').dispatchEvent(new win.MouseEvent('click',{bubbles:true,cancelable:true}));
const slider=root.querySelector('input[type="range"]');
for(const n of [1,3,2]){
 slider.value=String(n);
 slider.dispatchEvent(new win.Event('input',{bubbles:true}));
 assert.equal(slider.getAttribute('aria-valuetext'),evaluate('dates['+(n-1)+']'));
 assert.equal(!!root.querySelector('[data-participant="trade"]'),n>=2);
 assert.equal(root.querySelector('[data-participant="household"]').open,true);
 assert.equal(evaluate('JSON.stringify(archive)'),replayState);
}
// Rate previews must use the candidate decision and never save a second vote.
evaluate(`active={stage:'effect',votes:fixtureVotes};document.getElementById('fixture').innerHTML=rateLab(active,fixtureRows.at(-1))+'<section class="reactions" id="reactions">'+reactionMap(active,fixtureRows.at(-1))+'</section>'`);
const comparisonState=evaluate('JSON.stringify({active,archive})');
root.querySelector('[aria-label="Explore Household"]').dispatchEvent(new win.MouseEvent('click',{bubbles:true,cancelable:true}));
const candidates=evaluate('rateCases(active).map(row=>({loan:row.loan,annualLoan:row.annualLoan,target:row.target}))');
const rateButtons=Array.from(root.querySelectorAll('.rate-switch button'));
for(const [i,button] of rateButtons.entries()){
 button.click();
 assert.equal(button.getAttribute('aria-pressed'),'true');
 const text=root.querySelector('[data-participant="bank"]').textContent;
 assert.ok(text.includes(evaluate('pct('+candidates[i].loan+')')));
 assert.ok(root.querySelector('#slip').textContent.includes(evaluate('cash('+candidates[i].annualLoan+')')));
 assert.equal(root.querySelector('[data-participant="household"]').open,true);
 assert.equal(evaluate('JSON.stringify({active,archive})'),comparisonState);
}
assert.equal(messages.length,0);
assert.deepEqual(errors,[]);
console.log('Real DOM: scene links, focus, zoom, replay input and rate preview controls passed without ballot or network writes');
dom.window.close();
