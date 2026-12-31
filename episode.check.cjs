const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const source=['simulation','economy','macro'].map(name=>fs.readFileSync('./public/'+name+'.js','utf8')).join('\n')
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
// Presentation events are separate from the ballot/practice write protocol.
const workspaceEvents=[]
const parent={postMessage:m=>m.type==='chairman:workspace'?workspaceEvents.push(m):sent.push(m)}
let receive
const context=vm.createContext({structuredClone,document:{getElementById:()=>el,body:el,querySelector:()=>el,querySelectorAll:()=>[]},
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

// A different subject and timeline must work without monetary policy fields.
const factory=vm.runInNewContext(source+';createSimulation',{structuredClone})
const rounds=Array.from({length:8},(_,i)=>({id:'week-'+i,delivery:i===3?0:10}))
const inventory=factory({id:'stock',version:1,opening:{units:0},rounds,
  advance(previous,round,sold){
    const units=previous.units+round.delivery-sold
    if(units<0)throw Error('insufficient stock')
    return {state:{units},points:sold}
  }})
const sales=Array(8).fill(8)
assert.equal(inventory.replay(sales.slice(0,3)).score,null)
assert.equal(inventory.replay(sales.slice(0,3)).next.id,'week-3')
assert.throws(()=>inventory.replay(sales),/insufficient/)
sales[3]=6
assert.equal(inventory.replay(sales).score,62)
const practice=inventory.branch(sales,'week-3')
practice.push(0)
assert.equal(inventory.replay(practice).state.units,6)
assert.equal(inventory.replay(sales).state.units,8)
assert.throws(()=>inventory.branch(sales,'unknown'))
assert.throws(()=>factory({id:'x',version:1,rounds:[{id:'a'},{id:'a'}],advance:noop}))

const simulation=evaluate('economy')
let paths=0
for(const a of moves)for(const b of moves)for(const c of moves)for(let code=0;code<27;code++){
  const votes=[a,b,c].map((move,i)=>({meeting:i+1,move,forecast:Math.floor(code/3**i)%3,concern:i?1:null}))
  const quotes=[725,750+a/2,750+a+b/2,775+a+b+c/2]
  const score=votes.filter((v,i)=>Math.sign(quotes[i+1]-quotes[i])+1===v.forecast).length
  const result=simulation.replay(votes)
  assert.equal(result.score,score)
  assert.equal(result.next,null)
  assert.equal(result.state.loan,quotes[3])
  paths++
}
const first={meeting:1,move:0,forecast:1,concern:null}
const second={...first,meeting:2,concern:0}
assert.throws(()=>simulation.replay([second]))
assert.throws(()=>simulation.replay([first,second,{...second,meeting:3,concern:2}]))
assert.equal(simulation.replay([first,second]).score,null)
console.log(paths,'ballot paths and eight-round inventory replay passed')

const configure=evaluate('creditModel')
let configurations=0
for(let first=1;first<=3;first++)for(let last=first;last<=3;last++)
for(const policy of [6,7,12,14,15])for(let n=first;n<=last;n++)
for(const shockBp of [-50,-25,0,25,50]){
 const model=configure({first,last,policy,shockMeeting:shockBp?n:0,shockBp})
 const votes=model.rounds.map((r,i)=>({meeting:i+1,move:0,forecast:1,concern:first===1&&i?2:null}))
 const result=model.replay(votes)
 assert.equal(result.complete,true)
 assert.equal(result.state.target,[525,475,450][first-1])
 assert.equal(result.history.length,last-first+1)
 result.history.forEach((r,i)=>assert.equal(r.margin,(first+i===3?250:225)+(first+i===n?shockBp:0)))
 if(policy===6)assert.throws(()=>model.run([{move:25,forecast:0}]))
 configurations++
}
assert.throws(()=>configure({first:3,last:1}))
assert.throws(()=>configure({first:2,shockMeeting:1,shockBp:25}))
console.log(configurations,'configuration checks passed')

const full=configure({first:1,last:14,policy:31})
const historyMoves=[-50,-25,-25,-75,-50,-75,-25,0,-50,-50,-75,0,0,0]
const historic=historyMoves.map((move,i)=>({meeting:i+1,move,forecast:0,concern:i?1:null,purchases:i>=11?true:null}))
const end=full.replay(historic)
assert.equal(end.score,8)
assert.equal(end.state.loan,375)
assert.equal(end.state.deposit,0)
assert.deepEqual(Array.from(end.history,r=>r.target),Array.from(full.actual))
assert.throws(()=>full.run([...historic.slice(0,11),{...historic[11],move:-25}]))
assert.throws(()=>full.run([...historic.slice(0,11),{...historic[11],purchases:null}]))
for(let i=0;i<14;i++){
 const start=configure({first:i+1,last:14,policy:31}).opening
 const prior=full.replay(historic.slice(0,i)).state
 for(const key of ['target','loan','deposit','margin'])assert.equal(start[key],prior[key])
}
console.log('All historical starts, floor, purchase choices and full replay passed')

const indicators=evaluate('macro')
const benchmark=indicators.path(full.rounds,end.history)
assert.equal(benchmark[0].label,'2007 Q2')
assert.equal(benchmark.at(-1).label,'2010 Q3')
for(const point of benchmark)assert.deepEqual(point.actual,point.model)
const trough=benchmark.find(x=>x.label==='2009 Q2')
assert.equal(trough.actual[0],16269.145)
assert.equal(trough.actual[1].toFixed(2),'-1.15')
assert.equal(trough.actual[2].toFixed(1),'9.3')
assert.equal(trough.actual[3],11075.748)
assert.equal(trough.actual[4],1705.141)
const holdAll=full.run(historic.map(v=>({...v,move:0})))
const tight=indicators.path(full.rounds,holdAll)
assert.ok(tight.at(-1).model[0]<tight.at(-1).actual[0])
assert.ok(tight.at(-1).model[1]<tight.at(-1).actual[1])
assert.ok(tight.at(-1).model[2]>tight.at(-1).actual[2])
assert.equal(tight[1].model[0],tight[1].actual[0])
assert.equal(tight[2].model[2],tight[2].actual[2])
assert.equal(indicators.impulse(holdAll[0]).output,0)
for(let i=0;i<14;i++)for(let j=i;j<14;j++){
 const subset=configure({first:i+1,last:j+1,policy:31})
 const decisions=historic.slice(i,j+1).map((v,k)=>({...v,meeting:k+1,concern:i?null:v.concern}))
 const points=indicators.path(subset.rounds,subset.run(decisions))
 for(const p of points)assert.deepEqual(p.model,p.actual)
 assert.ok(points.every(p=>p.actual.every(Number.isFinite)))
}
console.log('Macro baseline, lags and 105 assignment windows passed')

const shockModel=evaluate('creditModel({first:8,last:10,shockMeeting:10,shockBp:25},{2:-50})')
const cleanModel=evaluate('creditModel({first:8,last:10,shockMeeting:10,shockBp:25})')
const held=[1,2,3].map(meeting=>({meeting,move:0,forecast:2,concern:null}))
const before=cleanModel.run(held),after=shockModel.run(held)
assert.deepEqual(after.map((row,i)=>row.loan-before[i].loan).join(','),'0,-50,0')
assert.throws(()=>evaluate('creditModel({shockMeeting:2,shockBp:25},{2:25})'))
assert.throws(()=>evaluate('creditModel({},{1:75})'))
evaluate('active=null;archive=[];pending=null')
notify(init)
evaluate('vote();choice=2;pred=2;box.open=true')
notify({...init,live:{1:-50}})
assert.equal(evaluate('choice'),null)
assert.equal(evaluate('pred'),null)
assert.equal(evaluate("rounds[0].liveBp"),-50)
evaluate('choice=2;pred=0')
notify({...init,live:{1:-50}})
assert.equal(evaluate('pred'),0)
evaluate('castVote()')
assert.equal(sent.at(-1).vote.liveBp,-50)
notify({type:'chairman:receipt',id:sent.at(-1).id,ok:true})
assert.equal(evaluate('run(active.votes)[0].loan'),700)
console.log('Live repricing, unchanged polls and server acknowledgement passed')

for(const [kind,index] of [['demand',0],['inflation',1],['unemployment',2]]){
 for(const bp of [-50,-25,25,50]){
  const event={kind,bp}
  const scenario=configure({first:1,last:14,policy:31},{},{1:event})
  const replay=scenario.replay(historic)
  assert.equal(replay.score,end.score)
  assert.deepEqual(replay.history,end.history)
  const points=indicators.path(scenario.rounds,replay.history)
  assert.deepEqual(points[0].model,points[0].actual)
  const change=bp/100
  assert.ok(Math.abs(points[1].imposed[index]-(index?change:points[1].actual[0]*change/100))<1e-8)
  assert.ok(points[1].policy.every(v=>v===0))
  assert.ok(Math.abs(points[2].imposed[index]-(index?change*.6:points[2].actual[0]*change*.6/100))<1e-8)
  if(!index){
   assert.ok(points[2].imposed[1]*bp>0)
   assert.ok(points[2].imposed[2]*bp<0)
  }
  const mixed=indicators.path(scenario.rounds,holdAll)
  mixed.forEach((p,q)=>p.model.slice(0,5).forEach((v,i)=>{
   assert.ok(Math.abs(v-tight[q].model[i]-points[q].imposed[i])<1e-8)
  }))
  for(const path of [points,mixed,tight,benchmark])path.forEach((p,q)=>{
   assert.equal(p.model.length,6)
   if(q)assert.ok(Math.abs(p.model[5]-100*(p.model[0]/path[q-1].model[0]-1))<1e-9)
   assert.ok(Math.abs(p.model[5]-p.actual[5]-p.imposed[5]-p.policy[5])<1e-9)
   const gap=p.model[0]/p.actual[0]-1
   assert.ok(Math.abs(p.model[3]/p.actual[3]-1-gap*.5)<1e-9)
   assert.ok(Math.abs(p.model[4]/p.actual[4]-1-gap*2)<1e-9)
  })
  mixed.forEach((p,q)=>assert.ok(Math.abs(p.imposed[5]-points[q].imposed[5])<1e-9))
 }
}
const double=configure({first:4,last:5,policy:31},{},{1:{kind:'inflation',bp:50},2:{kind:'inflation',bp:-25}})
const sameQuarter=indicators.path(double.rounds,double.run(held.slice(0,2)))
assert.equal(sameQuarter[1].imposed[1],.25)
assert.equal(sameQuarter[1].events.length,2)
assert.throws(()=>configure({},{1:25},{1:{kind:'demand',bp:25}}))
assert.throws(()=>configure({},{},{1:{kind:'invalid',bp:25}}))
assert.throws(()=>configure({},{},{1:{kind:'demand',bp:100}}))
console.log('Macro events, policy attribution, same-quarter shocks and score isolation passed')
const effects=configure({first:2,last:5},{},{1:{kind:'demand',bp:-50},3:{kind:'unemployment',bp:50}})
const combined=indicators.path(effects.rounds,effects.run([...held,{meeting:4,move:0,forecast:2,concern:null}]))
const hiring=combined.find(p=>p.label==='2008 Q1')
assert.equal(hiring.imposed[2],.7)
assert.match(evaluate('readout')(hiring,2),/New shocks \+0.50 pp · Earlier shocks \+0.20 pp/)
evaluate('active=null;archive=[];pending=null;liveShocks={};economy=creditModel();({rounds,run,replay}=economy);vote();choice=2;pred=2')
const notice={...init,macroShocks:{1:{kind:'inflation',bp:25}}}
notify(notice)
assert.equal(evaluate('pred'),null)
evaluate('choice=2;pred=2')
notify(notice)
assert.equal(evaluate('choice'),2)
evaluate('castVote()')
assert.equal(sent.at(-1).vote.macroShock.kind,'inflation')
assert.equal(sent.at(-1).vote.macroShock.bp,25)
console.log('Open ballot refresh and shock carryover passed')

// Use the actual worker body with the student scripts already loaded in this VM.
evaluate('const self={}, importScripts=()=>{};\n'+fs.readFileSync('./public/class-analysis.js','utf8'))
const analyze=evaluate('analyzeClass')
const cohortRules={first:2,last:5}
const cohortShocks={1:{kind:'demand',bp:-50},3:{kind:'unemployment',bp:50}}
const exercise=configure(cohortRules,{2:25},cohortShocks)
const studentVotes=(student,count,move)=>Array.from({length:count},(_,i)=>({student,move,forecast:0,meeting:i+1,concern:null}))
const easy=studentVotes('a',4,-25),steady=studentVotes('b',4,0),partial=studentVotes('c',1,25)
const inputs={rules:cohortRules,macroShocks:cohortShocks,live:{2:25},votes:[...steady,...partial,...easy].reverse(),
 scores:{a:exercise.replay(easy).score,b:exercise.replay(steady).score}}
const report=analyze(inputs)
assert.equal(report.students.length,2)
assert.equal(report.skipped,0)
assert.equal(report.meetings[0].count,3)
assert.equal(report.meetings[0].cut,1)
assert.equal(report.meetings[0].hold,1)
assert.equal(report.meetings[0].raise,1)
assert.equal(report.meetings[3].count,2)
assert.equal(report.score,(inputs.scores.a+inputs.scores.b)/2)
const classPaths=[easy,steady].map(v=>indicators.path(exercise.rounds,exercise.run(v)))
report.quarters.forEach((q,i)=>q.metrics.forEach((metric,j)=>{
 const [a,b]=classPaths.map(path=>path[i].model[j])
 assert.equal(metric.mean,(a+b)/2)
 assert.equal(metric.high,Math.max(a,b))
 assert.equal(metric.low,Math.min(a,b))
 assert.equal(report.students.find(s=>s.id==='a').values[i][j],a)
 assert.ok(Math.abs(metric.mean-q.actual[j]-q.imposed[j]-metric.policy)<1e-8)
}))
assert.equal(analyze({...inputs,scores:{a:-1,b:inputs.scores.b}}).skipped,1)
assert.equal(analyze({...inputs,votes:partial}).quarters.length,0)
assert.equal(analyze({...inputs,votes:[]}).score,null)
const qeReport=analyze({rules:{first:1,last:14,policy:31},votes:historic.map(v=>({...v,student:'chair'})),scores:{chair:8}})
assert.equal(qeReport.meetings[10].buys,null)
assert.equal(qeReport.meetings[11].buys,1)
assert.equal(qeReport.meetings.reduce((n,m)=>n+m.hits,0),8)
console.log('Class means, ranges, live voting, student parity and score checks passed')

const progressOf=evaluate('forecastProgress'),explain=evaluate('quoteReason')
for(let size=1;size<=14;size++){
 const rows=Array.from({length:size},(_,i)=>({forecast:i%4?1:2,outcome:1}))
 for(let from=0;from<=size;from++){
  const stats=progressOf(rows,from)
  const pattern=rows.slice(from).map(row=>row.forecast===row.outcome?'1':'0').join('')
  const streaks=pattern.split('0')
  assert.equal(stats.points,pattern.replaceAll('0','').length)
  assert.equal(stats.streak,streaks.at(-1).length)
  assert.equal(stats.best,Math.max(...streaks.map(s=>s.length)))
  assert.equal(stats.firstMiss,pattern.includes('0')?from+pattern.indexOf('0'):null)
 }
}
assert.equal(progressOf(end.history).points,end.score)
assert.equal(progressOf([{forecast:1,outcome:1}]).firstMiss,null)
assert.match(explain(simulation.run([{move:-50,forecast:1}])[0]),/offset it exactly/)
assert.match(explain(simulation.run([{move:-25,forecast:2}])[0]),/down 12.5 bp.*up 25 bp/)
assert.match(explain(simulation.run([{move:0,forecast:2},{move:0,forecast:1}])[1]),/unchanged/)
for(const row of end.history)assert.doesNotMatch(explain(row),/undefined|NaN/)
const recorded=sent.length
evaluate('active=null;archive=[];pending=null;liveShocks={};macroShocks={};economy=creditModel();({rounds,run,replay}=economy);box.open=false')
const saved=[2,1,0].map((forecast,i)=>({meeting:i+1,move:0,forecast,concern:i?0:null}))
notify({...init,votes:saved})
const summary=evaluate('forecastReview(0,run(archive[0].votes))')
assert.match(summary,/Forecast score · 2 \/ 3/)
assert.match(summary,/Best streak · 2/)
assert.match(summary,/branch\(0,2\)/)
evaluate('branch(0,2);choice=2;pred=2;castVote();finishRun()')
const practiceReview=evaluate('forecastReview(1,run(archive[1].votes))')
assert.match(practiceReview,/Practice 1 · 1 \/ 1/)
assert.match(practiceReview,/Perfect loan forecasts/)
assert.match(practiceReview,/\+1 point/)
assert.equal(evaluate('archive[0].votes[2].forecast'),0)
assert.equal(sent.length,recorded)
notify({...init,votes:saved,enabled:false,finished:true})
assert.doesNotMatch(evaluate('forecastReview(0,run(archive[0].votes))'),/Practice from here/)
console.log('Forecast feedback, streaks, checkpoint scoring and classroom isolation passed')

for(const summary of [report,qeReport]){
 for(const m of summary.meetings){
  assert.equal(m.cases.reduce((n,c)=>n+c.count,0),m.count)
  assert.equal(m.cases.reduce((n,c)=>n+c.misses,0),m.count-m.hits)
  m.cases.forEach((c,i)=>{
   assert.equal(c.forecasts.reduce((a,b)=>a+b,0),c.count)
   assert.equal(c.forecasts[c.outcome],c.count-c.misses)
   assert.equal(Math.sign(c.policy+c.margin)+1,c.outcome)
   assert.ok(!i||m.cases[i-1].misses>=c.misses)
   assert.ok(!('student' in c))
  })
 }
}
const discussion=analyze({rules:{last:3},votes:[-50,0,-50].flatMap((move,i)=>[
 {student:String(i),move,meeting:1,forecast:i,concern:null},
 {student:String(i),move:0,meeting:2,forecast:1,concern:1}
])})
assert.equal(discussion.meetings[1].cases.length,2)
assert.equal(discussion.meetings[1].cases[0].policy,-25)
assert.equal(discussion.meetings[1].cases[0].misses,2)
assert.equal(discussion.meetings[2].cases.length,0)
assert.equal(analyze({...inputs,scores:{a:-1,b:inputs.scores.b}}).meetings[0].count,2)
console.log('Discussion grouping, delayed transmission and score mismatch checks passed')

const makeBrief=evaluate('openingBrief')
const formatTarget=evaluate('rate'),formatQuote=evaluate('pct')
let windowsChecked=0
for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
 const lesson=configure({first,last,policy:31})
 const brief=makeBrief(lesson)
 windowsChecked++
 if(first===1){assert.equal(brief,null);continue}
 assert.equal(brief.lines.length,16)
 assert.equal(brief.files.length,3)
 assert.ok(brief.lines.every(line=>typeof line==='string'&&line.length>0&&line.length<=82))
 assert.ok(brief.lines[4].includes(lesson.dates[0]))
 assert.ok(brief.lines[5].includes(formatTarget(lesson.opening.target)))
 assert.ok(brief.lines[8].includes(formatQuote(lesson.opening.loan)))
 assert.equal(brief.previous,full.dates[first-2])
 assert.ok(brief.source.endsWith(full.rounds[first-2].source+'.htm'))
 assert.equal(brief.files[0][2],lesson.rounds[0].title)
 assert.equal(brief.lines.join(' ').includes('securities'),first>=12)
 assert.doesNotMatch(JSON.stringify(brief),/undefined|NaN|5\.25% target/)
 const revised=configure({first,last,policy:31,shockMeeting:first,shockBp:50})
 assert.deepEqual(makeBrief(revised),brief)
}
console.log(windowsChecked,'briefing windows passed')

const compareMeeting=evaluate('meetingComparison')
const holdQuote=full.run([{move:0,forecast:2}])[0]
const cutQuote=full.run([{move:-50,forecast:2}])[0]
const costs=compareMeeting(holdQuote,cutQuote)
assert.equal(costs.split('−$250').length-1,2)
assert.match(compareMeeting(cutQuote,holdQuote),/\+\$250/)
assert.match(compareMeeting(holdQuote,holdQuote),/No change/)
assert.match(evaluate('forecastReview(1,run(archive[1].votes))'),/How this meeting changed/)
assert.doesNotMatch(evaluate('forecastReview(0,run(archive[0].votes))'),/How this meeting changed/)
const practicePath=indicators.path(full.rounds,full.run(historic.map(v=>({...v,move:0}))))
const chart=evaluate('chartMarkup')
const originalSnapshot=JSON.stringify(benchmark)
for(let i=0;i<6;i++){
 for(let q=0;q<benchmark.length;q++){
  const html=chart(practicePath,i,q,benchmark)
  assert.match(html,/Practice minus your original submission/)
  assert.ok(html.includes(evaluate('measure')(benchmark[q].model[i],i)))
  assert.doesNotMatch(html,/NaN|undefined|Historical/)
  assert.match(chart(practicePath,i,q),/Historical/)
 }
}
assert.equal(JSON.stringify(benchmark),originalSnapshot)
console.log('Original submission, practice and history comparisons passed')
const samePractice=chart(practicePath,0,practicePath.length-1,practicePath)
assert.match(samePractice,/Difference<b>0\.0B/)
assert.equal([...samePractice.matchAll(/polyline points="([^"]+)"/g)][0][1],
  [...samePractice.matchAll(/polyline points="([^"]+)"/g)][1][1])
assert.notEqual(practicePath.at(-1).model[0],practicePath.at(-1).actual[0])

// Lost receipts, out-of-order notices and retries must never advance twice.
function attemptVote(){
 evaluate('active=null;archive=[];pending=null;liveShocks={};macroShocks={};economy=creditModel();({rounds,run,replay}=economy);box.open=false')
 notify(init)
 evaluate('vote();choice=2;pred=2;castVote()')
 return sent.at(-1)
}
const uncertain=attemptVote()
const failReceipt=message=>notify({type:'chairman:receipt',id:message.id,ok:false})
const confirmReceipt=message=>notify({type:'chairman:receipt',id:message.id,ok:true})
failReceipt(uncertain)
assert.match(el.innerHTML,/Retry same vote/)
const initialPosts=sent.length
notify(init)
assert.equal(sent.length,initialPosts)
evaluate('retryVote();retryVote()')
assert.equal(sent.length,initialPosts+1)
const retry=sent.at(-1)
assert.notEqual(retry.id,uncertain.id)
assert.deepEqual(retry.vote,uncertain.vote)
confirmReceipt(uncertain)
assert.equal(evaluate('active.votes.length'),0)
notify({...init,votes:[retry.vote]})
failReceipt(retry)
assert.equal(evaluate('active.votes.length'),1)
assert.equal(evaluate('pending'),null)
const late=attemptVote()
notify({...init,votes:[late.vote]})
confirmReceipt(late)
assert.equal(evaluate('active.votes.length'),1)
const elsewhere=attemptVote()
notify({...init,votes:[{...elsewhere.vote,move:-25}]})
confirmReceipt(elsewhere)
assert.equal(evaluate('active.votes[0].move'),-25)
for(const update of [{live:{1:25}},{macroShocks:{1:{kind:'demand',bp:-50}}}]){
 const old=attemptVote()
 failReceipt(old)
 notify({...init,...update})
 const count=sent.length
 evaluate('retryVote()')
 assert.equal(sent.length,count)
 assert.equal(evaluate('pending'),null)
 assert.equal(evaluate('choice'),null)
 assert.equal(evaluate('pred'),null)
}
console.log('Lost responses, duplicate taps, competing votes and shock recovery passed')

const learning=evaluate('learningCase')
const support=creditModel({first:12,last:14,policy:31})
let fallPaths=0
function checkPurchases(votes){
 const rows=support.run(votes)
 if(rows.length<3){
   for(const move of support.moves)if((rows.at(-1)??support.opening).target+move>=25)
     for(const purchases of [true,false])checkPurchases([...votes,{move,purchases,forecast:0}])
   return
 }
 fallPaths++
 const r=rows.at(-1)
 assert.ok(rows.every(row=>row.outcome===0))
 const result=learning(rows,0,fallPaths%81)
 assert.equal(result.forecast,25)
 const keys=result.cards.map(c=>c.options[c.slot])
 assert.deepEqual(Array.from(keys),[r.purchases?'Rise':'Fall',r.target===100?'Earns more':'No change','Under budget',
   ['Fall','Stay flat','Rise'][Math.sign((r.previous.move+r.move)/2)+1]])
 assert.equal(result.cards.reduce((sum,c)=>sum+c.weight,result.forecast),100)
}
checkPurchases([])
assert.equal(fallPaths,112)
const practiceRows=run([0,0,0].map(move=>({move,forecast:1})))
assert.equal(learning(practiceRows).index,0)
assert.equal(learning(practiceRows,1).index,2)
assert.equal(learning(practiceRows,1).forecast,13)
const posted=sent.length
evaluate('archive=[{votes:[0,0,0].map(move=>({move,forecast:1}))}];learningPanel(0,run(archive[0].votes))')
for(let i=0;i<4;i++){
 evaluate('answerLearning(0,'+i+',learningCase(run(archive[0].votes),0,archive[0].learningSeed).cards['+i+'].slot)')
 evaluate('answerLearning(0,'+i+',0)')
 assert.equal(evaluate('archive[0].answers.length'),i+1)
}
assert.match(evaluate('learningPanel(0,run(archive[0].votes))'),/Learning score · 83 \/ 100/)
assert.equal(sent.length,posted)
console.log('112 purchase paths, practice boundaries, answer locks and grade isolation passed')

const project=evaluate('projection')
const vector=(row,h)=>Array.from(project(row,h),x=>x.direction)
for(const move of [-50,-25,0,25]){
 const row=run([{move,forecast:0}])[0]
 const d=Math.sign(move)
 assert.deepEqual(vector(row,1),[1-d,1,1])
 assert.deepEqual(vector(row,2),[1-d,1-d,1+d])
 assert.deepEqual(indicators.impulse(row),indicators.impulse(row,2))
 assert.throws(()=>indicators.impulse(row,3))
}
const offset=support.run([{move:25,purchases:true,forecast:0},{move:0,purchases:false,forecast:1}])
assert.deepEqual(vector(offset[0],2),[1,1,1])
assert.deepEqual(vector(offset[1],2),[0,0,2])
evaluate("archive=[];active={votes:[{move:-25,forecast:0}],stage:'effect'}")
assert.doesNotMatch(evaluate('policyPulse(run(active.votes)[0])'),/0\.055|correct|Output moves first/)
evaluate('recordPulse(0,[2,1]);recordPulse(0,[2,9,1]);recordPulse(1,[2,1,1])')
assert.equal(evaluate('active.pulses'),undefined)
evaluate('recordPulse(0,[2,1,1]);recordPulse(0,[0,0,0])')
assert.match(evaluate('policyPulse(run(active.votes)[0])'),/3 \/ 3 correct/)
evaluate('active.votes.push({move:25,forecast:0});recordPulse(1,[0,2,2])')
assert.match(evaluate('policyPulse(run(active.votes)[1])'),/2 \/ 3 correct/)
evaluate('active.votes.push({move:0,forecast:1});recordPulse(2,null);recordPulse(2,[1,1,1])')
const tally=evaluate('pulseSummary(active,run(active.votes))')
assert.equal(tally.match(/2 \/ 2 correct/g).length,2)
assert.match(tally,/1 \/ 2 correct/)
assert.doesNotMatch(tally,/Dec 11/)
assert.equal(evaluate('pulseSummary({...active,from:2},run(active.votes))'),'')
assert.equal(sent.length,posted)
console.log('Forecast horizons, purchase offsets, skipped meetings, replay and grade isolation passed')

// Counterfactuals must remain inside the professor's policy menu.
const alternative=evaluate('policyAlternative')
for(const policy of [31,15,14,7,6,12]){
 for(let first=1;first<=14;first++){
   const model=creditModel({first,last:first,policy},{1:25})
   const feasible=model.moves.filter(move=>model.opening.target+move>=25)
   for(const move of feasible)for(const purchases of model.rounds[0].qe?[false,true]:[null]){
     const votes=[{move,purchases,forecast:0}]
     for(let goal=0;goal<4;goal++){
       const alt=alternative(model,votes,0,goal)
       if(!alt){
         assert.equal(feasible.length,1)
         assert.equal(purchases,null)
         continue
       }
       assert.ok(feasible.includes(alt.move))
       assert.ok(alt.move!==move||alt.purchases!==purchases)
       assert.equal(alt.margin,model.rounds[0].margin-(alt.purchases?25:0))
       assert.equal(alt.previous,model.opening)
     }
   }
 }
}
const rationaleBefore=sent.length
el.value='0'
const withReason=attemptVote()
delete el.value
assert.equal(sent.length,rationaleBefore+1)
assert.equal('reason' in withReason.vote,false)
assert.equal(evaluate('pending.reason.goal'),0)
failReceipt(withReason)
evaluate('retryVote()')
confirmReceipt(sent.at(-1))
assert.equal(evaluate('active.reasons[0].goal'),0)
assert.doesNotMatch(evaluate('policyPulse(run(active.votes)[0])'),/Another available vote/)
evaluate("active.stage='effect';active.reasons[0].risk=1;recordPulse(0,null)")
assert.match(el.innerHTML,/Another available vote/)
assert.match(el.innerHTML,/Risk falls/)
assert.equal(evaluate('reasonSummary({...active,from:1},run(active.votes))'),'')
assert.equal(evaluate('reasonSummary({votes:active.votes},run(active.votes))'),'')
el.value='2'
const conflictReason=attemptVote()
delete el.value
notify({...init,votes:[{...conflictReason.vote,move:-25}]})
assert.equal(evaluate('active.reasons'),undefined)
console.log('Policy menus, rate floor, shocks, reasoning retries, delayed reveal and competing votes passed')
assert.equal(alternative(creditModel({policy:31}),[{move:-50,forecast:0}],0,0).move,0)
// A rate increase offset by purchases matches the baseline macro stance.
// Choose an alternative that produces a different employment outcome.
const qeComparison=alternative(support,[{move:25,purchases:true,forecast:0}],0,0)
assert.notEqual(indicators.impulse(qeComparison).unemployment,0)

// Practice events use the prior state only. A bank shock changes the current
// quote, not the target, the next margin or the submitted macroeconomic path.
let stressWindows=0
for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
 const model=creditModel({first,last,policy:31})
 const votes=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
 const before=model.run(votes),after=model.stress.run(votes)
 assert.ok(after.some(r=>r.event))
 assert.deepEqual(macro.path(model.rounds,before),macro.path(model.rounds,after))
 for(const [n,row] of after.entries()){
   assert.deepEqual(row.event??null,model.stress.eventAt(row.previous,n))
   assert.equal(row.annualLoan-before[n].annualLoan,(row.event?.bp??0)*10)
   assert.equal(row.annualSaving,before[n].annualSaving)
   assert.ok(!row.event||!row.previous.event)
   assert.deepEqual(model.stress.run(votes.slice(0,n+1))[n],row)
 }
 assert.deepEqual(model.run(votes),before)
 stressWindows++
}
assert.equal(stressWindows,105)
const stressRun=(move,model=creditModel())=>model.stress.run([move,0,0].map(move=>({move,forecast:1})))
assert.equal(stressRun(-50)[1].event.bp,50)
assert.equal(stressRun(25)[1].event.bp,25)
assert.equal(stressRun(0)[1].event.bp,-50)
assert.equal(stressRun(0,creditModel({first:8,last:10}))[1].event.bp,-25)
assert.equal(support.stress.run([{move:0,purchases:true,forecast:0},{move:0,purchases:true,forecast:0}])[1].event.title,'Investors return')
for(const model of [creditModel({shockMeeting:2,shockBp:-25}),creditModel({},{2:50}),creditModel({},{},{2:{kind:'demand',bp:-25}})]){
 const rows=stressRun(-50,model)
 assert.equal(rows[1].event,undefined)
 assert.ok(rows[2].event)
}
assert.equal(canStress(creditModel({first:8,last:8},{1:25}).rounds),false)
const beforeStressPosts=sent.length
evaluate("pending=null;active=null;archive=[{votes:[0,0,0].map(move=>({move,forecast:1}))}];allowed=false;stressTest()")
assert.equal(evaluate('active'),null)
evaluate("allowed=true;stressTest();choice=0;pred=0;castVote();revision=0;assess();vote()")
assert.match(el.innerHTML,/Refinancing rush/)
evaluate('choice=2;pred=2;castVote();vote();choice=2;pred=1;castVote();finishRun()')
assert.equal(evaluate('archive.length'),2)
assert.match(evaluate('stressPanel(1,attemptRows(archive[1]))'),/500 more/)
evaluate('branch(1,1)')
assert.match(el.innerHTML,/Refinancing rush/)
assert.equal(evaluate('archive[0].votes[0].move'),0)
assert.equal(sent.length,beforeStressPosts)
console.log('105 stress windows, class overrides, deterministic retries and grade isolation passed')

// Guided practice uses only evidence from the selected run.
const focusFor=evaluate('nextFocus')
const repeated=run([0,0,0].map(move=>({move,forecast:0})))
const priority=focusFor({},repeated)
assert.equal(priority.title,'Bank margins')
assert.equal(priority.count,2)
assert.equal(priority.n,2)
assert.equal(focusFor({from:2},repeated).count,1)
const perfect=run([2,1,2].map(forecast=>({move:0,forecast})))
const optional={pulses:{0:{answers:null},1:{answers:[1,1,1]}}}
assert.equal(focusFor(optional,perfect).title,'Explore a trade-off')
const calls={pulses:{0:{answers:[1,2,1]},2:{answers:[1,0,1]}},learningSeed:0,answers:[1]}
assert.equal(focusFor(calls,perfect).title,'CPI inflation')
assert.equal(focusFor(calls,perfect).n,2)
assert.equal(focusFor({...calls,from:1},perfect).title,'Transmission')
assert.equal(focusFor({learningSeed:0,answers:[0,1]},perfect).title,'Trade-offs')
assert.equal(focusFor({learningSeed:0,answers:[0,0,1]},perfect).title,'Adaptation')
assert.equal(focusFor({learningSeed:0,answers:[0,0,0,1]},perfect).title,'Consistency')
const postedBeforeCoach=sent.length
evaluate("archive=[{view:0,votes:[0,0,0].map((move,i)=>({move,forecast:0,meeting:i+1,concern:i?0:null}))}];active=null;allowed=false;guidedReplay(0)")
assert.equal(evaluate('active'),null)
assert.doesNotMatch(evaluate('coaching(0,attemptRows(archive[0]))'),/guidedReplay/)
evaluate('allowed=true;guidedReplay(0)')
assert.equal(evaluate('active.from'),2)
assert.match(el.innerHTML,/replay-hint/)
evaluate('choice=2;pred=2;castVote();finishRun()')
assert.match(evaluate('coaching(1,attemptRows(archive[1]))'),/matched on replay/)
assert.equal(evaluate('archive[0].votes[2].forecast'),0)
assert.equal(sent.length,postedBeforeCoach)
console.log('Targeted feedback, skipped forecasts, closed assignments and guided retries passed')

// Persist inputs, not scores or HTML. Coalesce responses while the previous
// revision is in flight. Reopening a completed assignment stays read-only.
const classVotes=evaluate('archive[0].votes')
evaluate('archive=[];active=null;pending=null;practiceRevision=null')
notify({...init,votes:classVotes,practiceRevision:0})
evaluate('review(0);answerLearning(0,0,0);answerLearning(0,1,1)')
const initialWrite=sent.at(-1)
assert.equal(initialWrite.type,'chairman:practice')
assert.equal(initialWrite.body.work.original.votes.length,0)
assert.equal(initialWrite.body.work.original.answers.length,1)
assert.equal('score' in initialWrite.body.work.original,false)
notify({type:'chairman:practice-receipt',id:'old',revision:1})
assert.equal(sent.at(-1),initialWrite)
notify({type:'chairman:practice-receipt',id:initialWrite.id,revision:1})
const nextWrite=sent.at(-1)
assert.notEqual(nextWrite.id,initialWrite.id)
assert.equal(nextWrite.body.revision,1)
assert.equal(nextWrite.body.work.original.answers.length,2)
notify({type:'chairman:practice-receipt',id:nextWrite.id,revision:2})
const savedWorkbook=structuredClone(nextWrite.body.work)
evaluate('archive=[];active=null;practiceRevision=null')
notify({...init,votes:classVotes,practiceRevision:2,workbook:savedWorkbook})
assert.equal(evaluate('archive[0].answers.length'),2)
assert.equal(evaluate('archive[0].learningSeed'),savedWorkbook.original.learningSeed)
for(const finished of [false,true]){
 notify({...init,votes:classVotes,enabled:false,finished,practiceRevision:2,workbook:savedWorkbook})
 assert.doesNotMatch(evaluate('learningPanel(0,run(archive[0].votes))'),/learning-options/)
 evaluate('answerLearning(0,2,2)')
 assert.equal(evaluate('archive[0].answers.length'),2)
}
notify({...init,votes:classVotes,practiceRevision:2,workbook:savedWorkbook})
evaluate('answerLearning(0,2,2)')
const lastWrite=sent.at(-1)
notify({type:'chairman:practice-receipt',id:lastWrite.id,conflict:true})
evaluate('answerLearning(0,3,2)')
assert.equal(sent.at(-1),lastWrite)
assert.equal(evaluate('blocked'),true)
console.log('Workbook restoration, save ordering and stale-tab protection passed')

// Rate comparisons replay the prefix, keeping purchases and all shocks fixed.
{
 const countBefore=sent.length
 const check=evaluate(`(function(){
   const original=economy
   let checks=0
   try{
     for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
       const length=last-first+1
       economy=creditModel({first,last,policy:31},{[length]:25})
       for(const stress of [true,false]){
         const attempt={stress,votes:economy.rounds.map((round,i)=>({
           meeting:i+1,move:0,forecast:1,purchases:round.qe?true:null,concern:first===1&&i?1:null
         }))}
         const snapshot=JSON.stringify(attempt)
         const actual=attemptRows(attempt).at(-1),cases=rateCases(attempt)
         if(cases.length!==economy.moves.filter(m=>actual.previous.target+m>=25).length)return false
         for(const row of cases){
           if(row.margin!==actual.margin||row.purchases!==actual.purchases||
              row.annualLoan-actual.annualLoan!==row.move*5||
              row.annualSaving!==Math.max(0,row.target-100)*5)return false
           if(row.loan-row.previous.loan!==(row.previous.move??0)/2+row.move/2+row.margin-row.previous.margin)return false
         }
         if(snapshot!==JSON.stringify(attempt))return false
         checks++
       }
     }
     economy=creditModel({first:12,last:12,policy:7})
     const floor={votes:[{move:0,purchases:false,forecast:0}]}
     if(rateLab(floor,attemptRows(floor)[0]).includes('rate-switch'))return false
     return checks
   }finally{economy=original}
 })()`)
 assert.equal(check,210)
 assert.equal(sent.length,countBefore)
 console.log('Rate comparisons passed across all 105 windows in both regular and stress runs')
}

// Repeated reports and late starts are different. Only label a report as
// unchanged if the student saw it during this assignment.
{
 const reportDays=['2007-09-07','2007-10-05','2007-12-07','2008-01-04','2008-01-04',
   '2008-03-07','2008-04-04','2008-09-05','2008-10-03','2008-10-03',
   '2008-12-05','2009-03-06','2009-06-05','2009-12-04']
 const wire=evaluate('jobsUpdate'),known=evaluate('reportsBy'),dispatch=evaluate('shopDispatch')
 let meetings=0
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
   const model=configure({first,last})
   model.rounds.forEach((r,n)=>{
     const items=known(r.id),index=first+n-1
     const html=wire(model.rounds,n)
     assert.equal(items.at(-1).date,reportDays[index])
     assert.equal(html.includes('No new report'),n>0&&reportDays[index-1]===reportDays[index])
     assert.equal((html.match(/href=/g)||[]).length,items.length)
     for(const report of items){
       assert.ok(report.date<r.id)
       assert.ok(html.includes(report.url))
     }
     meetings++
   })
 }
 const cheap=run([-50,-50].map(move=>({move,forecast:1})))
 const costly=run([25,25].map(move=>({move,forecast:1})))
 assert.match(dispatch(cheap,cheap.at(-1)),/back in reach.*\$250 under budget/)
 assert.match(dispatch(costly,costly.at(-1)),/2 quotes over budget/)
 assert.match(dispatch([],opening),/\$250 over budget/)
 console.log(meetings,'dated briefings checked, including inherited rates and repeated releases')
}

// Participant views must describe the same confirmed path in all assignment
// windows. A what-if quote may change the view, never a saved ballot or score.
{
 const snapshot=sent.length
 assert.equal(evaluate(`(()=>{
   const initial=economy
   let checked=0
   try{
     for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
       economy=creditModel({first,last,policy:31})
       for(const stress of [false,true]){
         const attempt={stress,votes:economy.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))}
         const scenario=attemptModel(attempt),prior=JSON.stringify(scenario.replay(attempt.votes))
         for(const row of rateCases(attempt)){
           const map=scenario.reactions(row,scenario.rounds.at(-1),true)
           const [bank,shop,saver]=map.nodes
           if(map.actor.value!==row.target||bank.from!==map.actor.id||shop.from!==bank.id||saver.from!==bank.id)return false
           if(bank.value!==row.loan||bank.change!==bank.pass+bank.carry+bank.margin)return false
           if(shop.value!==row.annualLoan||shop.change!==bank.change*10||(shop.room>=0)!==row.affordable)return false
           if(saver.value!==row.annualSaving||saver.change!==row.annualSaving-row.previous.deposit*5)return false
           if(bank.shock!==(row.event?.bp??0))return false
           const view=reactionMap(attempt,row,row.move!==0,'shop')
           if(/undefined|NaN|Historical|Your score/.test(view)||!view.includes('data-reaction="shop" aria-pressed="true"'))return false
         }
         if(prior!==JSON.stringify(scenario.replay(attempt.votes)))return false
         checked++
       }
     }
     economy=creditModel({first:12,last:12},{1:50})
     const attempt={votes:[{move:0,forecast:1,purchases:true}]}
     const row=attemptRows(attempt)[0],view=reactionMap(attempt,row)
     if(!view.includes('+50 bp lending shock')||!view.includes('Purchases reduce')||row.deposit!==0)return false
     economy={...economy,reactions:null}
     if(reactionMap(attempt,row)!=='')return false
     economy={...economy,reactions:()=>({actor:{id:'policy',value:25,label:'Your rate',change:0},nodes:[{id:'bank',from:'policy',label:'Bank',unit:'rate',value:500,change:0,pass:0,carry:0,margin:0}]})}
     if(/Retiree|Print shop/.test(reactionMap(attempt,row)))return false
     return checked
   }finally{economy=initial}
 })()`),210)
 assert.equal(sent.length,snapshot)
 console.log('Participant selection, credit paths, shocks and replay isolation passed across 210 runs')
}

{
 const base={first:8,last:10,policy:31}
 const votes=[-75,-50,0].map(move=>({move,forecast:1}))
 const ordinary=configure(base)
 const path=ordinary.run(votes)
 const memory=ordinary.neighborhood(path)
 assert.deepEqual(Array.from(memory,m=>m.orders),[1,2,3])
 assert.deepEqual(Array.from(memory,m=>m.shift),[false,true,true])
 assert.equal(memory[2].workers,1)
 const boost=configure(base,{},{1:{kind:'demand',bp:25}})
 const slump=configure(base,{},{2:{kind:'demand',bp:-25}})
 for(const alternative of [boost,slump]){
   assert.deepEqual(alternative.replay(votes),ordinary.replay(votes))
 }
 const strong=boost.neighborhood(path)
 assert.equal(strong[0].shift,true)
 assert.equal(strong[1].workers,1)
 assert.equal(strong[1].demand,0)
 const weak=slump.neighborhood(path)
 assert.equal(weak[1].shift,false)
 assert.equal(weak[2].workers,0)
 assert.equal(weak[2].orders,2)
 const branch=ordinary.branch(votes,ordinary.rounds[1].id)
 const changed=ordinary.neighborhood(ordinary.run([...branch,{move:25,forecast:1}]))
 assert.equal(changed[1].streak,0)
 assert.equal(changed[1].shift,false)
 assert.deepEqual(ordinary.neighborhood(path),memory)
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
   const setup=configure({first,last,policy:31})
   for(const model of [setup,setup.stress]){
     const choices=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
     const before=model.replay(choices)
     const timeline=model.neighborhood(before.history)
     timeline.forEach((m,i)=>{
       const r=before.history[i]
       assert.equal(m.saver,Number(r.annualSaving>=1000))
       assert.equal(m.workers,Number(!!timeline[i-1]?.shift))
       assert.equal(m.shift,m.orders>=2&&r.affordable)
       assert.deepEqual(model.neighborhood(model.run(choices.slice(0,i+1))),timeline.slice(0,i+1))
     })
     assert.deepEqual(model.replay(choices),before)
   }
 }
 console.log('Local orders, delayed spending, recovery, branching and 210 regular/stress replays passed')
}

{
 const settings={first:8,last:10,policy:31}
 const credit=configure(settings)
 const votes=[-50,-25,0].map(move=>({move,forecast:1}))
 const rows=credit.run(votes)
 const [cut,expected,hold]=credit.markets.path(rows)
 assert.equal(cut.forecast,0)
 assert.equal(cut.change,-.5)
 assert.ok(cut.price>cut.prePrice)
 assert.equal(expected.forecast,-25)
 assert.equal(expected.price,expected.prePrice)
 assert.equal(hold.surprise,12.5)
 assert.ok(hold.price<hold.prePrice)
 const shock=configure(settings,{},{1:{kind:'demand',bp:-50}})
 assert.equal(shock.markets.path(shock.run(votes))[0].stocks,99)
 const floor=configure({first:12,last:13,policy:31})
 const qe=floor.markets.path(floor.run([true,false].map(purchases=>({purchases,move:0,forecast:1}))))
 assert.equal(qe[0].yieldBp-qe[0].before,-25)
 assert.equal(qe[1].yieldBp-qe[1].before,25)
 assert.equal(qe[0].premium,525)
 assert.equal(qe[1].risk,-75)
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
   const standard=configure({first,last,policy:31})
   for(const model of [standard,standard.stress]){
     const ballots=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
     const before=model.replay(ballots)
     const tape=model.markets.path(before.history)
     tape.forEach((m,i)=>{
       assert.ok(Object.values(m).every(Number.isFinite))
       assert.equal(Math.sign(m.price-m.prePrice),Math.sign(m.before-m.yieldBp))
       assert.ok(Math.abs(m.price*(1+m.yieldBp/10000)**2-100)<1e-9)
       assert.equal(m.stocks,(i?tape[i-1].stocks:100)*(1+m.change/100))
       assert.deepEqual(model.markets.path(model.run(ballots.slice(0,i+1))),tape.slice(0,i+1))
     })
     assert.deepEqual(model.replay(ballots),before)
   }
 }
 console.log('Market expectations, bond repricing, risk, purchases and 210 market timelines passed')
}

{
 const settings={first:8,last:10,policy:31}
 const standard=configure(settings)
 const play=(model,moves)=>model.neighborhood(model.run(moves.map(move=>({move,forecast:1})))).map(m=>m.cafe)
 const original=play(standard,[-50,0,0])
 const preview=play(standard,[-50,-75,0])
 assert.equal(original[0].spent,48)
 assert.equal(original[0].saved,32)
 assert.equal(original[1].budget,100)
 assert.equal(original[1].price,7)
 assert.equal(original[1].full,true)
 assert.equal(original[1].invest,false)
 assert.equal(preview[1].invest,true)
 assert.equal(preview[1].seats,10)
 assert.equal(preview[2].seats,14)
 assert.equal(preview[2].wages,40)
 assert.deepEqual(original,play(standard,[-50,0,0]))
 for(const [kind,key] of [['inflation','price'],['unemployment','reserve'],['demand','other']]){
   for(const sign of [-1,1]){
     const model=configure(settings,{},{1:{kind,bp:25*sign}})
     const c=play(model,[-50])[0]
     assert.equal(c[key]-original[0][key],sign*(kind==='unemployment'?10:1))
   }
 }
 const early=configure({first:4,last:4,policy:31})
 assert.equal(play(early,[0])[0].helper,false)
 assert.equal(play(early,[-50])[0].helper,true)
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
   const base=configure({first,last,policy:31})
   for(const model of [base,base.stress]){
     const ballots=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
     const before=model.replay(ballots)
     const timeline=model.neighborhood(before.history)
     timeline.forEach(({cafe:c},i)=>{
       const prev=timeline[i-1]
       assert.equal(c.budget,c.spent+c.saved)
       assert.ok(c.saved>=c.reserve&&c.meals>=0&&c.sales<=c.seats)
       assert.equal(c.sales,c.meals+c.other)
       assert.equal(c.seats,prev?.cafe.expanded?14:10)
       assert.equal(c.budget,80+(prev?.shift?20:0)+(prev?.cafe.helper?20:0))
       assert.equal(c.price,prev?.cafe.nextPrice??6)
       assert.ok(c.nextPrice>=5&&c.nextPrice<=8)
       if(c.invest)assert.ok(prev.cafe.full&&c.full&&!prev.cafe.expanded&&before.history[i].affordable)
     })
     assert.deepEqual(model.replay(ballots),before)
   }
 }
 console.log('Household budgets, café investment, wage feedback, shocks and 210 staffing timelines passed')
}

{
 const run=(model,moves)=>model.spillovers.path(model.run(moves.map(move=>({move,forecast:1}))))
 const scenario=configure({first:7,last:10,policy:31})
 const path=run(scenario,[0,-50,0,0])
 assert.equal(path[0],null)
 const fiscal=path[1]
 assert.equal(fiscal.trade,null)
 assert.equal(fiscal.spending,.25)
 assert.equal(fiscal.taxCut,.125)
 assert.equal(fiscal.demand,99.85)
 assert.equal(path[2].trade.foreignMove,0)
 assert.equal(path[3].trade.foreignMove,-25)
 assert.equal(path[3].trade.foreignGap,(path[2].trade.imports-100)/2)
 const start=configure({first:9,last:10,policy:31})
 const cut=run(start,[-50,0]),hike=run(start,[25,0])
 assert.ok(cut[0].trade.dollar<100&&hike[0].trade.dollar>100)
 assert.ok(cut[0].trade.exports>hike[0].trade.exports)
 assert.ok(cut[0].support<hike[0].support)
 assert.deepEqual(run(start,[-50,0]),cut)
 const relief=configure({first:8,last:8,policy:31},{},{1:{kind:'demand',bp:50}})
 assert.equal(run(relief,[-75])[0].support,0)
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
   const setup=configure({first,last,policy:31})
   for(const model of [setup,setup.stress]){
     const votes=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
     const before=model.replay(votes)
     const timeline=model.spillovers.path(before.history)
     timeline.forEach((s,i)=>{
       assert.deepEqual(model.spillovers.path(model.run(votes.slice(0,i+1))),timeline.slice(0,i+1))
       assert.equal(!!s,first+i>=8)
       if(!s)return
       assert.equal(!!s.trade,first+i>=9)
       assert.ok(s.taxCut>=0&&s.taxCut<=.5)
       assert.ok(Math.abs(s.demand-(100+s.privateGap+s.spending+s.taxCut*.8+s.net))<1e-9)
       if(s.trade){
         assert.ok(Object.values(s.trade).every(Number.isFinite))
         assert.equal(s.net,.15*(s.trade.exports-s.trade.imports))
       }
     })
     assert.deepEqual(model.replay(votes),before)
   }
 }
 console.log('Fiscal relief, currency, delayed foreign responses and 210 scenario timelines passed')
}

{
 const render=evaluate('district'),reviewCity=evaluate('districtReview')
 const snapshot=sent.length
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
   const base=configure({first,last,policy:31})
   for(const model of [base,base.stress]){
     const votes=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
     const before=model.replay(votes)
     const timeline=model.neighborhood(before.history)
     const prices=model.markets.path(before.history)
     timeline.forEach(({orders,cafe,shift},i)=>{
       const rows=before.history.slice(0,i+1)
       const html=render(model,rows)
       assert.doesNotMatch(html,/undefined|NaN|Infinity|Historical/)
       assert.equal((html.match(/class="district-arrival"/g)||[]).length,cafe.sales)
       assert.equal((html.match(/class="district-seat"/g)||[]).length,cafe.seats)
       assert.equal((html.match(/class="district-page"/g)||[]).length,orders)
       assert.equal((html.match(/class="district-ship"/g)||[]).length,first+i>=9?2:0)
       assert.ok(html.includes('STOCKS '+prices[i].stocks.toFixed(2)))
       assert.ok(html.includes(shift?'EXTRA SHIFT':'REGULAR HOURS'))
       assert.equal(html,render(model,model.run(votes.slice(0,i+1))))
     })
     assert.equal(reviewCity(0,model,before.history).includes('type="range"'),last>first)
     assert.deepEqual(model.replay(votes),before)
   }
 }
 assert.equal(sent.length,snapshot)
 console.log('Waterfront rendering, conditional trade, replay and score isolation passed across 210 timelines')
}


{
 const trace=evaluate('districtTrace')
 const count=sent.length
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
  const setup=configure({first,last,policy:31})
  for(const model of [setup,setup.stress]){
   const votes=model.rounds.map(r=>({move:0,forecast:1,purchases:r.qe?true:null}))
   const before=model.replay(votes)
   before.history.forEach((row,i)=>{
    const rows=before.history.slice(0,i+1),html=trace(model,rows)
    assert.doesNotMatch(html,/undefined|NaN|Infinity/)
    for(const id of ['bank','shop','saver','household','cafe','markets'])assert.ok(html.includes('data-participant="'+id+'"'))
    assert.equal(html.includes('data-participant="government"'),first+i>=8)
    assert.equal(html.includes('data-participant="trade"'),first+i>=9)
    assert.ok(html.includes(cashForTest(row.annualLoan)))
    assert.equal(html,trace(model,model.run(votes.slice(0,i+1))))
   })
   assert.deepEqual(model.replay(votes),before)
  }
 }
 assert.equal(trace(configure({}),[]),'')
 assert.equal(sent.length,count)
 console.log('Participant cause-and-effect traces, conditional actors, prefix replay and grade isolation passed across 210 timelines')
 function cashForTest(n){return evaluate('cash') (n)}
}

{
 const select=evaluate('selectDistrict'),update=evaluate('updateDistrict')
 const events=[]
 const summary={focus:options=>events.push(['focus',options.preventScroll])}
 const household={dataset:{participant:'household'},open:false,querySelector:()=>summary,
  scrollIntoView:options=>events.push(['scroll',options.block])}
 const panel={querySelectorAll:()=>[household]}
 const link={closest:()=>({nextElementSibling:panel})}
 select(link,'household')
 assert.equal(household.open,true)
 assert.deepEqual(events.map(e=>e[0]),['focus','scroll'])
 assert.equal(events[0][1],true)
 select(link,'missing')
 assert.equal(events.length,2)
 select(null,'household')
 select({closest:()=>null},'household')
 select({closest:()=>({nextElementSibling:null})},'household')
 const replacement=[{dataset:{participant:'household'},open:false},{dataset:{participant:'shop'},open:true}]
 let replaced=false
 const root={querySelector:()=>null,
  querySelectorAll:selector=>selector.includes('[open]')?[household]:replacement,
  set innerHTML(html){assert.equal(html,'updated scene');replaced=true}}
 update(root,'updated scene')
 assert.equal(replaced,true)
 assert.deepEqual(replacement.map(n=>n.open),[true,false])
 const model=configure({first:8,last:9,policy:31})
 const rows=model.run([{move:0,forecast:1},{move:0,forecast:1}])
 const render=evaluate('district')
 assert.equal((render(model,rows).match(/class="district-hotspot"/g)||[]).length,5)
 assert.equal((render(model,rows.slice(0,1)).match(/class="district-hotspot"/g)||[]).length,4)
 assert.ok(render(model,rows).includes('role="group"'))
 console.log('Scene selection, focus transfer, expanded panel replay and conditional hotspots passed')
}

{
 for(let first=1;first<=14;first++)for(let last=first;last<=14;last++){
  const rules={first,last,policy:31},model=configure(rules);
  const votes=model.rounds.map((r,i)=>({student:'complete',meeting:i+1,move:0,forecast:1,concern:first===1&&i>0?0:null,purchases:r.qe?true:null}));
  const partial={...votes[0],student:'partial'};
  const score=model.replay(votes).score;
  const input={rules,votes:[...votes,partial],scores:{complete:score,...(votes.length===1?{partial:score}:{})}};
  const frozen=JSON.stringify(input),summary=analyze(input);
  assert.equal(JSON.stringify(input),frozen);
  summary.meetings.forEach((m,i)=>{
   const histories=[model.run(votes),...(i===0?[model.run([partial])]:[])];
   const locals=histories.map(rows=>model.neighborhood(rows)[i]);
   const market=histories.map(rows=>model.markets.path(rows)[i]);
   const r=m.reactions;
   assert.equal(m.count,histories.length);
   assert.equal(r.financed,histories.filter(rows=>rows[i].affordable).length);
   assert.equal(r.shifts,locals.filter(l=>l.shift).length);
   assert.equal(r.spent,locals.reduce((s,l)=>s+l.cafe.spent,0)/m.count);
   assert.equal(r.stockReturn,market.reduce((s,t)=>s+t.change,0)/m.count);
   assert.equal(r.bondYield,market.reduce((s,t)=>s+t.yieldBp,0)/m.count);
   assert.equal(r.governmentCount,first+i>=8?m.count:0);
   assert.equal(r.tradeCount,first+i>=9?m.count:0);
   assert.ok(Object.values(r).every(Number.isFinite));
  });
  assert.equal(summary.score,score);
  assert.equal(summary.participants.length,2);
  const person=summary.participants.find(p=>p.id==='complete');
  assert.equal(person.score,score);
  assert.equal(person.complete,true);
  person.meetings.forEach((entry,i)=>{
   const rows=model.run(votes),local=model.neighborhood(rows)[i];
   assert.equal(entry.reactions.spent,local.cafe.spent);
   assert.equal(entry.correct,rows[i].forecast===rows[i].outcome);
   assert.equal(entry.target,rows[i].target);
  });
  const unfinished=summary.participants.find(p=>p.id==='partial');
  assert.equal(unfinished.meetings.length,1);
  assert.equal(unfinished.score,votes.length===1?score:null);
  const rejected=analyze({...input,scores:{complete:-1,partial:-1}});
  assert.equal(rejected.participants.some(p=>p.id==='complete'),false);
  assert.equal(rejected.skipped,votes.length===1?2:1);
  assert.equal(rejected.meetings.at(-1).count,0);
 }
 console.log('Professor participant diagnostics: 105 assignment windows, partial denominators, grade isolation and rejected scores passed');
}
