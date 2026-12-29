const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync('./public/economy.js','utf8')
const {run,moves,opening,actual}=vm.runInThisContext(source+';economy')
let cases=0,wins=0
for(let a of moves)for(let b of moves)for(let c of moves){
 const votes=[a,b,c].map(move=>({move,forecast:1}))
 const out=run(votes)
 assert.deepEqual(run(votes),out)
 assert.deepEqual(run(votes.slice(0,2)),out.slice(0,2))
 assert.deepEqual(out.map(r=>r.target),[525+a,525+a+b,525+a+b+c])
 assert.deepEqual(out.map(r=>r.loan),[750+a/2,750+a+b/2,775+a+b+c/2])
 for(let [i,r] of out.entries()){
  assert.equal(r.outcome,1+Math.sign(r.loan-(out[i-1]||opening).loan))
  assert.equal(r.annualLoan,10*r.loan)
  assert.equal(r.annualSaving,(r.target-100)*5)
  assert.equal(r.affordable,r.annualLoan<=7000)
 }
 if(out[2].affordable)wins++
 cases++
}
assert(wins>0&&wins<cases)
assert.deepEqual(run([-50,-25,-25].map(move=>({move,forecast:0}))).map(r=>r.target),actual)
for(let bad of [null,[{}],[{move:1,forecast:2}],Array(4).fill({move:0,forecast:1}),[{move:0,forecast:8}]])assert.throws(()=>run(bad))
console.log({cases,wins})
const noop=()=>{}
const el={classList:{toggle:noop},cloneNode:noop,replaceWith:noop,getContext:noop,focus:noop,showModal:noop,pause:noop}
const sent=[]
const parent={postMessage:m=>sent.push(m)}
let receive
const context=vm.createContext({document:{getElementById:()=>el,body:el,querySelector:()=>el,querySelectorAll:()=>[]},
  matchMedia:()=>({matches:true}),setInterval:noop,clearInterval:noop,crypto:require('node:crypto'),
  window:{parent,addEventListener:(_,listener)=>receive=listener},location:{origin:'https://class.test'}})
const evaluate=code=>vm.runInContext(code,context)
evaluate(source+'\n'+fs.readFileSync('./public/app.js','utf8'))
const notify=data=>receive({origin:'https://class.test',source:parent,data})
const init={type:'chairman:init',enabled:true,votes:[]}
receive({origin:'https://other.test',source:parent,data:init})
notify({...init,enabled:false})
evaluate('vote()')
assert.equal(evaluate('active'),null)
notify(init)
assert.equal(evaluate('actionLabel()'),'Start simulation')
for(let i=0;i<3;i++){
  evaluate('vote();choice=0;pred=1;castVote();castVote()')
  assert.equal(sent.length,i+1)
  assert.equal(sent[i].vote.meeting,i+1)
  assert.equal(sent[i].vote.concern,i===0?null:2)
  assert.equal(evaluate('active.votes.length'),i)
  notify({type:'chairman:receipt',id:sent[i].id,ok:true})
  assert.equal(evaluate('actionLabel()'),i<2?'Continue simulation':'Preview decisions')
  if(i===0)evaluate('revision=2;assess()')
}
evaluate('finishRun();branch(0);choice=2;pred=0;castVote()')
assert.equal(sent.length,3)
assert.equal(evaluate('archive[0].votes[1].move'),-50)
assert.equal(evaluate('active.votes[1].move'),0)
console.log('Preview, origin, receipts, retries, practice isolation passed')
evaluate('active=null;save();journal()')
assert.match(el.innerHTML,/Preview decisions/)
assert.doesNotMatch(el.innerHTML,/Start simulation/)
notify({...init,enabled:false,finished:true,assigned:true})
assert.equal(evaluate('actionLabel()'),'Preview decisions')
assert.equal(evaluate('allowed'),false)
notify({...init,enabled:false,teaching:true,assigned:true})
assert.equal(evaluate('actionLabel()'),'Manage assignment')
evaluate('start()')
assert.equal(sent.at(-1).type,'chairman:manage')
