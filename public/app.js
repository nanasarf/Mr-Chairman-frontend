const get=id=>document.getElementById(id),box=get('box'),inside=get('inside');
const paths={play:'M6 4L20 12 6 20Z',pause:'M6 4h4v16H6z M14 4h4v16h-4z',arrow:'M3 12h18m-7-7 7 7-7 7',out:'M5 19 19 5M5 5h14v14',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7'};
function icon(k){return '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'"><path d="'+paths[k]+'"/></svg>'}
let choice=null,pred=null
const pct=n=>(n/100).toFixed(n%1===0?2:3)+'%'
const rate=n=>n===25?'0–0.25%':pct(n)

// Opening context only. Never use the current meeting's historical vote or a future shock.
const openers={
 '2007-10-31':['Riverside Printing Company is waiting for a better loan offer.','September’s rate cut is still working through the bank.',
   'The first jobs report suggested hiring had stalled.','A revision now puts August payroll growth at 89,000.'],
 '2007-12-11':['Riverside Printing Company needs to replace its press.','Its bank wants a bigger cushion against losses.',
   'Lower rates could help the company borrow.','But a retiree depends on interest from the same bank.'],
 '2008-01-22':['Riverside Printing Company has a week to renew a credit line.','The bank is looking more closely at the risk.',
   'The economic outlook has weakened.','The Fed is meeting before its scheduled decision.'],
 '2008-01-30':['Eight days ago, the Fed cut rates.','Riverside Printing Company is still waiting for the full effect.',
   'More borrowers are struggling to qualify.','Would another cut reach them in time?'],
 '2008-03-18':['Riverside Printing Company wants a new press.','Its lender wants a bigger cushion against losses.',
   'JPMorgan has agreed to buy Bear Stearns.','Banks are asking which borrowers can repay them.'],
 '2008-04-30':['Riverside Printing Company faces a higher delivery bill.','A cheaper loan would cover only part of the problem.',
   'Spending is weak.','Energy prices are climbing.'],
 '2008-09-16':['Riverside Printing Company needs credit to replace a press.','The bank wants more protection against losses.',
   'Lehman Brothers filed for bankruptcy yesterday.','Inflation is still a concern.'],
 '2008-10-08':['Riverside Printing Company’s customers are delaying orders.','The shop still needs to borrow.',
   'Central banks are discussing how to respond.','Could tighter lending terms offset a rate cut?'],
 '2008-10-29':['Orders have slowed at the company.','A cheaper loan might help pay for a press.',
   'Households are cutting back.','What good is a new press without customers?'],
 '2008-12-16':['Riverside Printing Company faces a choice.','Replace the press now or wait for more orders?',
   'Production and employment are falling.','There is little room left to cut rates.'],
 '2009-03-18':['Riverside Printing Company still needs a loan.','The bank still charges a premium for risk.',
   'The Fed has reached the bottom of its rate range.','It can also buy longer-term securities.'],
 '2009-06-24':['Riverside Printing Company is looking again at its loan.','The bank is easing its terms.',
   'The downturn appears to be slowing.','Should the Fed continue buying securities?'],
 '2009-12-16':['Riverside Printing Company must decide whether to order a press.','The next loan quote could tip the balance.',
   'Activity is picking up.','Employers are still reluctant to hire.']
}
function openingBrief(model){
 const {opening:o,rounds:[first]}=model
 const previous=calendar[calendar.findIndex(r=>r.id===first.id)-1]
 if(!previous)return null
 const lead=openers[first.id]
 const carry=o.move?'Half of the last rate cut is still passing through.':'The policy rate held steady at the last meeting.'
 const instrument=first.qe?'In this model, purchases trim the bank’s margin by 25 basis points.':
   'The bank can change its margin immediately.'
 const source='https://www.federalreserve.gov/newsevents/pressreleases/monetary'+previous.source+'.htm'
 const lines=[
   ...lead,
   'You take the chair on '+first.date+'.',
   'The Fed’s target is '+rate(o.target)+'.',
   carry,'The bank adds its own margin for risk.',
   'The last loan quote was '+pct(o.loan)+'.',
   'That is what the company will compare with the next offer.',
   'The bank averages the old and new policy rates.',instrument,
   first.qe?'Will you support securities purchases?':'How much of your decision will reach the shop today?',
   'Check the bank’s terms before you vote.',
   'Then forecast the company’s new loan rate.',
   'Will it fall, stay flat or rise?'
 ]
 const files=[
   [2,'Economy',first.title,first.date,lead.join(' '),'Opening situation'],
   [0,'Earlier Fed decision','The rate you inherit',rate(o.target)+' target',carry+' '+instrument,'Fed · '+previous.date,source],
   [1,'Print shop','The last quote',pct(o.loan)+' loan','The bank averages consecutive policy rates, then adds its margin. Compare the new quote with this one.','Classroom model']
 ]
 return {lines,files,source,carry,previous:previous.date}
}
const periodBrief=openingBrief(economy)
const reports=periodBrief?.files??[
[2,'Labor market','Hiring stalls','−4,000 jobs','The first August estimate shows a small fall in nonfarm payrolls. Unemployment holds at 4.6%. How much weight would you give one preliminary report?','BLS · September 7','https://www.bls.gov/news.release/archives/empsit_09072007.pdf'],
[0,'Monetary policy','The rate decision','5.25% target','The federal funds target influences overnight borrowing between banks. A business loan can still be expensive when lenders worry about repayment.','Policy brief · September 18'],
[1,'Federal Reserve','Inside the meeting','Two views, one vote','An adviser wants to ease now, before tighter credit slows hiring. Another wants to wait because inflation risks remain. Which risk matters more today?','Dramatized perspectives']]
const predict=['Fall','Stay flat','Rise'];
const cueSeconds=4
let pendingCaptions
function captions(){
 if(periodBrief)return Promise.resolve(periodBrief.lines)
 return pendingCaptions ??= fetch('brief.json?v=2').then(r=>r.json()).catch(error=>{
   pendingCaptions=null
   throw error
 })
}
function mountEpisode(){
 get('home').innerHTML=`
<section class="episode-film" aria-label="The Financial Crisis">
 <div class="film-frame"><video id="ambient" muted loop playsinline preload="metadata" poster="0.webp" src="brief.mp4?v=2" aria-label="${economy.dates[0]} briefing, muted"></video><div class="subtitles"><span id="caption"></span></div></div>
 <div class="film-bar">
  <div><h1>The Financial Crisis · 2007–2009</h1><span>${economy.dates[0]}${economy.dates.length>1?' – '+economy.dates.at(-1):''} · ${economy.rounds.length} meeting${economy.rounds.length===1?'':'s'}</span></div>
  <div class="film-buttons">
   <button id="auto" class="ghost" onclick="toggle()" aria-label="Play briefing"></button>
   <button class="ghost" onclick="trailer()">Watch briefing · 1:04</button>
   <button class="primary" id="launch" onclick="start()" disabled>Preview only ${icon('arrow')}</button>
  </div>
 </div>
</section>
<section id="files" class="brief"><div class="row"><h2>Your briefing</h2><small>03 files &nbsp; / &nbsp; Pre-vote</small></div><div class="cards">${reports.map(([img,k,title],i)=>`<button class="card" onclick="report(${i})"><img class="photo" src="${img}.webp" alt=""><span class="circle">${icon('out')}</span><small>${k}</small><strong>${title}</strong></button>`).join('')}</div></section>
<footer class="row">Principia College · Economics <span>Monetary policy</span></footer>`
 const film=get('ambient'),caption=get('caption')
 if(film?.addEventListener) captions().then(lines=>{
   function update(){
     const line=lines[Math.floor(film.currentTime/cueSeconds)] || ''
     if(caption.textContent!==line)caption.textContent=line
   }
   film.addEventListener('timeupdate',update)
   film.addEventListener('seeked',update)
   update()
 }).catch(()=>{caption.textContent='Captions unavailable'})
}
let wantsPlayback=!matchMedia('(prefers-reduced-motion:reduce)').matches
let onScreen=typeof IntersectionObserver==='undefined'
let playRequest=0
function toggle(){
 wantsPlayback=!wantsPlayback
 sync()
}
function sync(){
 const film=get('ambient'),control=get('auto')
 const request=++playRequest
 const active=wantsPlayback && onScreen && !document.hidden && !box.open
 control.innerHTML=icon(active?'pause':'play')
 control.ariaLabel=active?'Pause briefing':'Play briefing'
 if(!active){film.pause?.();return}
 film.muted=true
 film.play?.().catch(()=>{
   if(request!==playRequest)return
   wantsPlayback=false
   sync()
 })
}
function panel(s,kind="film"){++playRequest;get("ambient").pause?.();box.className=kind;stopVideo();inside.innerHTML=s;if(!box.open)box.showModal();window.parent.postMessage({type:'chairman:workspace',active:true},location.origin);box.scrollTop=0;get('close').focus({preventScroll:true})}
box.onclose=()=>{stopVideo();sync();window.parent.postMessage({type:'chairman:workspace',active:false},location.origin)}
function primary(title,action){return '<button class="primary" onclick="'+action+'">'+title+icon('arrow')+'</button>'}
function stopVideo(){get('cinema')?.pause()}
function trailer(){watch(false)}
async function watch(enterMeeting){
 const label='Chair’s briefing · '+economy.dates[0]
 panel(`<div class="screen">
 <video id="cinema" playsinline controls aria-label="${label}, on-screen text with instrumental music" src="brief.mp4?v=2" poster="0.webp">Use the text version below.</video>
 <div class="transport"><button id="reader" aria-expanded="false" aria-controls="copy">Read text</button>
 ${enterMeeting?primary('Enter the meeting','vote()'):entryAction()}</div>
 <div id="copy" hidden></div></div>`)
 const player=get('cinema'),copy=get('copy'),reader=get('reader')
 player.volume=.62
 player.play().catch(()=>{})
 reader.onclick=()=>{copy.hidden=!copy.hidden;reader.textContent=copy.hidden?'Read text':'Hide text';reader.setAttribute('aria-expanded',!copy.hidden);if(!copy.hidden){player.pause();copy.scrollIntoView({block:'start'})}else player.scrollIntoView({block:'center'})}
 player.onended=()=>{if(box.open&&player.isConnected){if(enterMeeting&&allowed)vote()}}
 try {
 const scenes=await captions()
 const track=player.addTextTrack?.('captions','English','en')
 if(track && typeof VTTCue!=='undefined'){
   scenes.forEach((line,i)=>track.addCue(new VTTCue(i*cueSeconds,(i+1)*cueSeconds,line)))
   track.mode='showing'
 }
 for(let i=0;i<scenes.length;i+=2){
   const p=document.createElement('p')
   p.textContent=scenes.slice(i,i+2).join(' ')
   copy.append(p)
 }
 {let refs=document.createElement('p')
 if(periodBrief){
   const link=document.createElement('a')
   link.href=periodBrief.source
   link.target='_blank'
   link.rel='noopener'
   link.textContent='Earlier Fed decision · '+periodBrief.previous+' ↗'
   refs.append(link)
 }else refs.innerHTML='<a target="_blank" rel="noopener" href="https://www.federalreserve.gov/newsevents/pressreleases/monetary20070807a.htm">Aug 7 · Fed ↗</a> &nbsp; <a target="_blank" rel="noopener" href="https://www.federalreserve.gov/newsevents/pressreleases/monetary20070817b.htm">Aug 17 · Fed ↗</a> &nbsp; <a target="_blank" rel="noopener" href="https://www.bls.gov/news.release/archives/empsit_09072007.pdf">Sep 7 · BLS ↗</a>'
 copy.append(refs)}
 }catch{copy.innerHTML='<button onclick="start()">Read the newspaper briefing</button>'}
}

const sep='September 18, 2007', bls='https://www.bls.gov/news.release/archives/empsit_10052007.pdf'
function page(k,content,kind='print'){
 panel(`<div class="page"><div class="mast"><span>The Financial Crisis</span><span>${k}</span></div>${content}</div>`,kind)
}
function report(i){
 const [img,k,title,v,t,src,url]=reports[i]
 page('File 0'+(i+1)+' / 03',`<div class="article"><img src="${img}.webp" alt=""><section><small>${k}</small><h2>${v}</h2><p>${t}</p><p>${url?'<a target="_blank" rel="noopener" href="'+url+'">'+src+' ↗</a>':src}</p><div class="actions">${entryAction()}<button class="link" onclick="report(${(i+1)%3})">Next file</button></div></section></div>`)
}
function briefing(){
 if(!allowed)return trailer()
 choice=pred=null
 if(periodBrief){
   page('Briefing · '+dates[0],`<h2 class="headline">${rounds[0].title}</h2>
     <div class="filmchoice"><button class="primary" onclick="watch(true)">${icon('play')} Watch briefing · 1:04</button>
     <button onclick="vote()">Enter the meeting ${icon('arrow')}</button></div>
     <div class="article"><img src="1.webp" alt=""><section>
     <p>${rounds[0].scene}</p>
     ${line('Opening target',rate(opening.target))}${line('Last loan quote',pct(opening.loan))}
     <p>${periodBrief.carry}</p>
</section></div>`)
   return
 }
 page('Briefing · '+dates[0],`<div class="dateline">Washington, D.C. &nbsp; · &nbsp; ${sep}</div><h2 class="headline">Credit tightens as hiring stalls</h2>
 <div class="article"><img src="2.webp" alt="Illustrated Wall Street"><section><small>The first estimate &nbsp; / &nbsp; August</small>
 <div class="figures"><div>−4,000<em>Payroll change</em></div><div>4.6%<em>Unemployment</em></div></div>
 <p>Credit conditions are tightening as the housing downturn weakens economic activity. A policy rate reduction could support investment and employment, but inflation and financial risk complicate the decision.</p><p>You chair the monetary policy meeting. Use the evidence available at this date to choose a policy stance, then forecast how the decision and the bank’s risk premium affect Riverside Printing Company’s borrowing cost.</p>
 <div class="filmchoice"><button class="primary" onclick="watch(true)">${icon('play')} Watch briefing · 1:04</button><button onclick="vote()">Enter the meeting ${icon('arrow')}</button></div></section></div>`)
}
mountEpisode()
sync()
document.addEventListener?.('visibilitychange',sync)
if(typeof IntersectionObserver!=='undefined'){
 const observer=new IntersectionObserver(([entry])=>{
   onScreen=entry.isIntersecting
   sync()
 },{threshold:0.1})
 observer.observe(get('ambient'))
}
const {moves,actual,dates,opening}=economy
let {rounds,run,replay}=economy
let liveShocks={},macroShocks={}
const cash=n=>'$'+n.toLocaleString('en-US',{maximumFractionDigits:2})
const stepName=m=>m===0?'Hold':(m<0?'Cut ':'Raise ')+(Math.abs(m)/100).toFixed(2)
const views=['Less concerned','Just as concerned','More concerned']
let available=moves,purchases=null
let archive=[],active=null,revision=null,allowed=false,pending=null
let teaching=false,assigned=false,finished=false
// A workbook only contains optional inputs. Official votes always come from /mine.
let practiceRevision=null,writing=null,queued=false,blocked=false
function practiceLabel(){
 if(!allowed)return 'Practice · Read only'
 return practiceRevision===null?'Practice · Resets on reload':'Ungraded · Professor sees a summary'
}
function packAttempt(a,original=false){
 a.learningSeed??=Math.floor(Math.random()*81)
 return {from:a.from??0,stress:!!a.stress,
   votes:original?[]:a.votes.map(({meeting,move,forecast,concern,purchases})=>({meeting,move,forecast,concern,purchases})),
   reasons:a.reasons??{},pulses:a.pulses??{},learningSeed:a.learningSeed,answers:a.answers?.slice()??[],
   focus:a.focus?.metric==='loan'?3:a.focus?.metric??(a.focus?4:null)}
}
function restorePractice(msg){
 if(teaching||practiceRevision!==null||!Number.isInteger(msg.practiceRevision))return
 practiceRevision=msg.practiceRevision
 const book=msg.workbook,base=archive[0]??active
 if(!book||!base)return
 const replays=book.replays.map(entry=>{
   const {focus, ...a}=entry
   attemptRows(a)
   a.view=a.votes.at(-1)?.concern??null
   a.stage=rounds[a.votes.length-1].after
   if(focus!=null)a.focus={n:a.from,title:focus===3?'Loan forecast':indicators[focus]??'Policy review',
      metric:focus===3?'loan':focus===4?null:focus,hint:'Revisit your earlier forecast and compare the outcome.'}
   return a
 })
 const {reasons,pulses,learningSeed,answers}=book.original
 Object.assign(base,{reasons,pulses,learningSeed,answers})
 for(const a of replays){
   if(a.votes.length===rounds.length)archive.push(a)
   else if(allowed)active=a
 }
}
function persistPractice(){
 if(practiceRevision===null||teaching||!allowed||blocked)return
 if(writing){queued=true;return}
 const base=archive[0]??active
 if(!base?.votes.length)return
 const runs=archive.slice(1)
 if(archive.length&&active?.votes.length>active?.from)runs.push(active)
 writing={type:'chairman:practice',id:crypto.randomUUID(),body:{revision:practiceRevision,meetings:base.votes.length,
   work:{original:packAttempt(base,true),replays:runs.slice(-10).map(a=>packAttempt(a))}}}
 window.parent.postMessage(writing,location.origin)
}
function practiceReceipt(msg){
 if(!writing||writing.id!==msg.id)return
 if(msg.conflict){blocked=true;return}
 if(msg.revision!==practiceRevision+1)return
 practiceRevision=msg.revision
 writing=null
 if(queued){queued=false;persistPractice()}
}

function actionLabel(){
 if(teaching)return assigned?(finished?'View results':'Manage assignment'):'Assign simulation'
 if(archive.length && active&&allowed)return 'Continue practice'
 if(archive.length||active?.votes.length===rounds.length)return 'Preview decisions'
 if(!allowed)return active?.votes.length?'Preview decisions':finished?'Finished':assigned?'Paused':'Preview only'
 return active?'Continue simulation':'Start simulation'
}
function canOpen(){return teaching||allowed||archive.length||active?.votes.length}
function entryAction(){return canOpen()?primary(actionLabel(),'start()'):primary('Back','box.close()')}
function save(){
 const launch=get('launch')
 launch.disabled=!canOpen()
 launch.innerHTML=actionLabel()+' '+icon('arrow')
 get('history').hidden=teaching||!canOpen()
}
save()
window.addEventListener('message', event=>{
 if(window.parent===window || event.origin!==location.origin || event.source!==window.parent)return
 const msg=event.data
 if(msg?.type==='chairman:exit-workspace'){stopVideo();if(box.open)box.close();return}
 if(msg?.type==='chairman:practice-receipt'){practiceReceipt(msg);return}
 if(msg?.type==='chairman:pause-preview'){stopVideo();return}
 if(msg?.type==='chairman:init'){
   const wasAllowed=allowed
   teaching=!!msg.teaching
   assigned=!!msg.assigned
   finished=!!msg.finished
   allowed=!teaching && !finished && !!msg.enabled
   const votes=teaching?[]:(msg.votes||[])
   try{
     if(!Array.isArray(votes)||votes.some((v,i)=>v?.meeting!==i+1))throw Error('Invalid saved order')
     // Only committed shocks are sent. Never remove one on an older polling response.
     const changes=Object.entries(msg.live||{}).filter(([key])=>!liveShocks[key])
     const newsEvents=Object.entries(msg.macroShocks||{}).filter(([key])=>!macroShocks[key])
     if(changes.length||newsEvents.length){
       const updated={...liveShocks,...Object.fromEntries(changes)}
       const incoming={...macroShocks,...Object.fromEntries(newsEvents)}
       const revised=creditModel(assignmentRules,updated,incoming)
       revised.replay(votes)
       macroShocks=incoming
       liveShocks=updated
       economy=revised
       ;({rounds,run,replay}=economy)
       if(!pending&&active?.stage==='meeting'&&box.open&&box.className==='meeting'&&
          changes.concat(newsEvents).some(([key])=>Number(key)===active.votes.length+1))vote()
     }
     replay(votes)
   }catch{
     allowed=false
     save()
     page('Saved decisions','<h2>Unable to load your votes</h2><button onclick="window.parent.location.reload()">Reload</button>')
     return
   }
   if(pending&&votes.length>=pending.vote.meeting){
     // A read can beat the receipt, or another tab may have saved a different vote.
     const attempted=pending.vote,reason=pending.reason
     const saved=votes[attempted.meeting-1]
     pending=null
     if(votes.length===attempted.meeting&&allowed&&
        ['move','forecast','concern','purchases'].every(key=>(saved[key]??null)===(attempted[key]??null))){
       accept(saved,reason)
       return
     }
   }
   if(pending?.failed&&changedTerms(pending.vote)){
     pending=null
     if(allowed)vote()
   }
   if(!pending&&!archive.length&&votes.length>(active?.votes.length||0)){
     active={votes,stage:rounds[votes.length-1].after||'effect',view:votes.at(-1).concern}
     if(votes.length===rounds.length){archive=[active];active=null}
     if(box.open)box.close()
   }
   restorePractice(msg)
   if(wasAllowed!==allowed&&box.open&&!pending){
     const reviewIndex=get('learning')?.dataset?.review
     if(reviewIndex!=null&&archive[reviewIndex])review(Number(reviewIndex))
     else if(!allowed)box.close()
   }
   save()
 }
 if(msg?.type==='chairman:receipt'&&pending&&msg.id===pending.id){
   const {vote:ballot,reason}=pending
   if(!msg.ok){
     pending.failed=true
     if(changedTerms(ballot)){pending=null;if(allowed)vote();return}
     showUnconfirmed()
     return
   }
   pending=null
   accept(ballot,reason)
 }
})
function changedTerms(ballot){
 const round=rounds[ballot.meeting-1]
 return round.liveBp!==ballot.liveBp||round.macroShock?.kind!==ballot.macroShock?.kind||
   round.macroShock?.bp!==ballot.macroShock?.bp
}
function showUnconfirmed(){
 const ballot=pending.vote
 page(dates[ballot.meeting-1],`<h2>Checking your vote</h2>
 <p>${stepName(ballot.move)} · Loan forecast · ${predict[ballot.forecast]}${ballot.purchases==null?'':ballot.purchases?' · Buy securities':' · No purchases'}</p>
 <p role="status">Waiting for confirmation. You can retry this same vote when connected.</p>
 ${primary('Retry same vote','retryVote()')}`)
}
function retryVote(){
 if(!allowed||!pending?.failed)return
 const ballot=pending.vote
 if(changedTerms(ballot)){pending=null;vote();return}
 sendVote(ballot,pending.reason)
}
function start(){
 if(teaching){
   if(box.open)box.close()
   window.parent.postMessage({type:'chairman:manage'},location.origin)
   return
 }
 if(pending){if(pending.failed)showUnconfirmed();return}
 if(archive.length&&(!active||!allowed))return review(0)
 if(active?.votes.length===rounds.length)return finishRun()
 if(!allowed){
   if(active?.votes.length)page('Recorded decisions','<h2>Saved votes</h2>'+forecastTrack(attemptRows(active),active)+attemptRows(active).map((r,i)=>line(dates[i],rate(r.target)+' · '+predict[r.forecast])).join(''))
   return
 }
 if(!active)return briefing()
 if(active.stage==='news')return news()
 if(active.stage==='effect')return effect()
 vote()
}
function options(j,items){
 return '<div class="options" role="group" aria-label="'+['Policy rate decision','Loan interest rate forecast','Employment outlook','Asset purchases'][j]+'" data-group="'+j+'">'+items.map((s,i)=>`<button aria-pressed="false" onclick="pick(${j},${i})"><span>${s}</span></button>`).join('')+'</div>'
}
function pick(j,i){
 if(pending)return
 if(j===2)revision=i
 else if(j===3)purchases=!!i
 else if(j===0)choice=i
 else pred=i
 const rows=document.querySelectorAll('.options')
 rows.forEach((o,k)=>[...o.children].forEach((b,n)=>{
  const on=([choice,pred,revision,Number(purchases??-1)][Number(o.dataset.group)])===n
  b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)
 }))
 get('cast').disabled=j===2?revision===null:choice===null||pred===null||(rounds[active.votes.length]?.qe&&purchases===null)
}
// Jobs as first reported, never a later revision. Release date, survey month,
// payroll change (thousands), unemployment in tenths of a percentage point.
const jobsWire=[
 ['2007-09-07','Aug 2007',-4,46],['2007-10-05','Sep 2007',110,47],
 ['2007-12-07','Nov 2007',94,47],['2008-01-04','Dec 2007',18,50],
 ['2008-03-07','Feb 2008',-63,48],['2008-04-04','Mar 2008',-80,51],
 ['2008-09-05','Aug 2008',-84,61],['2008-10-03','Sep 2008',-159,61],
 ['2008-12-05','Nov 2008',-533,67],['2009-03-06','Feb 2009',-651,81],
 ['2009-06-05','May 2009',-345,94],['2009-12-04','Nov 2009',-11,100]
].map(([date,month,jobs,rate10])=>{
 const [year,m,d]=date.split('-')
 return {date,month,jobs,unemployment:(rate10/10).toFixed(1)+'%',
   stamp:new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}),
   url:'https://www.bls.gov/news.release/archives/empsit_'+m+d+year+'.pdf'}
})
function reportsBy(day){return jobsWire.filter(item=>item.date<day)}
function jobsUpdate(plan,n){
 const available=reportsBy(plan[n].id),latest=available.at(-1)
 const repeated=n>0&&latest.date<plan[n-1].id
 const count=x=>signed(x,0)+',000'
 const history=available.slice().reverse().map(report=>
   `<a href="${report.url}" target="_blank" rel="noopener" aria-label="${report.month}, payrolls ${count(report.jobs)}, unemployment ${report.unemployment}, released ${report.stamp}, PDF">
    <span>${report.month}</span><span>${count(report.jobs)}</span><span>${report.unemployment} ↗</span></a>`).join('')
 return `<section class="jobs-wire" aria-label="Historical employment data">
   <div class="wire-label"><b>U.S. jobs · ${latest.month}</b><span>${repeated?'No new report':latest.stamp}</span></div>
   <div class="wire-numbers"><div><strong>${count(latest.jobs)}</strong>Payroll change</div>
   <div><strong>${latest.unemployment}</strong>Unemployment</div></div>
   <details><summary>Jobs reports · ${available.length}</summary>
   <p>U.S. Bureau of Labor Statistics · First estimates. Open a monthly report (PDF) to see what was known then.</p>
   ${history}</details></section>`
}
// Describe the shop's last quote without forecasting this vote. The opening
// quote belongs to the inherited scenario, never to the student's streak.
function shopDispatch(history,previous){
 const gap=7000-previous.loan*10
 const room=gap===0?'right at the limit':cash(Math.abs(gap))+(gap>0?' under budget':' over budget')
 if(!history.length)return 'Riverside Printing Company needs a $100,000 loan. The last quote was '+room+'.'
 const before=previous.previous.loan*10
 const delta=previous.annualLoan-before
 let streak=0
 for(let i=history.length-1;i>=0&&history[i].affordable===previous.affordable;i--)streak++
 if(before>7000&&gap>=0)return 'The new press is back in reach. The last quote was '+room+'.'
 if(before<=7000&&gap<0)return 'The shop put the order on hold. The last quote was '+room+'.'
 if(streak>=2&&gap!==0){
   const side=gap>0?'within':'over'
   return 'The shop has had '+streak+' quotes '+side+' budget in a row. The last was '+room+'.'
 }
 if(!delta)return 'The bank repeated its offer. The shop is still '+room+'.'
 return 'Yearly interest '+(delta<0?'fell ':'rose ')+cash(Math.abs(delta))+'. The shop is '+room+'.'
}
function shopUpdate(history,previous,margin){
 const budget=7000,amount=previous.loan*10
 // A shared scale across the displayed offers. Keep the budget line visible.
 const recent=history.length?history.slice(-5).map(row=>row.annualLoan):[amount]
 const max=Math.max(budget,...recent)*1.08
 return `<section class="shop-wire" aria-label="Print shop simulation">
   <small>Print shop · Simulation</small><p>${shopDispatch(history,previous)}</p>
   <div class="offer-plot" role="img" aria-label="Annual interest, oldest to newest: ${recent.map(cash).join(', ')}" style="--budget:${budget/max*100}%">
    ${recent.map(v=>`<i class="${v>budget?'too-high':''}" style="width:${v/max*100}%"></i>`).join('')}
   </div>
   <div class="offer-key"><span>Yearly interest <b>${cash(amount)}</b></span><span>Limit <b>$7,000</b></span></div>
   ${line('Savings rate',pct(previous.deposit))}${line('Margin before purchases',pct(margin))}
   </section>`
}

function meetingStory(round,prev,margin){
 // Don't describe a cut or a tighter lending margin when the actual path differs.
 switch(round.id){
  case '2007-10-31':return 'Employers added 110,000 jobs in September. The August estimate just swung from a loss to a gain.'
  case '2007-12-11':return 'Riverside Printing Company needs credit. A retiree relies on interest from the same bank.'
  case '2008-01-30':return 'Only eight days have passed. More borrowers are struggling to qualify, and there’s no new jobs report.'
  case '2008-03-18':return 'JPMorgan has agreed to buy Bear Stearns. Lenders are questioning who can repay their loans.'
  case '2008-09-16':return 'Lehman Brothers filed for bankruptcy yesterday. Inflation is still a concern.'
  case '2008-10-08':return 'Central banks are weighing a joint response. Customers are delaying orders.'+
    (margin>prev.margin?' Will a cut reach the shop?':'')
  case '2008-10-29':return 'Riverside Printing Company’s order book is thinning. What good is a new press without customers?'
  case '2008-12-16':return 'Production is falling. Employers shed more than half a million jobs in November.'+
    (prev.target===25?' Your rate is already at the floor.':'')
  case '2009-03-18':return 'February brought another 651,000 job losses. You can now buy securities as well as set rates.'
  case '2009-06-24':return 'Job losses have slowed, yet unemployment is climbing. How much support should stay in place?'
  case '2009-12-16':return 'Payrolls are nearly flat. One in ten people in the labor force is unemployed. The shop needs a final quote.'
  default:return round.scene
 }
}
function focusBallot(){
 const ballot=document.querySelector('.ballot')
 ballot?.scrollIntoView({block:'start'})
 ballot?.querySelector('button')?.focus({preventScroll:true})
}
function trail(n){
 return `<div class="meetings"><span class="now">Meeting ${n+1} / ${rounds.length}</span><span>${dates[n]}</span></div>`
}
function eventName({kind,bp}){
 const label={inflation:'CPI inflation',unemployment:'Unemployment',demand:'Demand · real GDP'}[kind]
 return label+' '+signed(bp/100)+(kind==='demand'?'%':' pp')
}
function bulletin(event){
 if(!event)return ''
 const {kind,bp}=event
 const story={
   demand:['Customers cancel orders. Firms cut production.','New orders arrive faster than expected. Firms expand production.'],
   unemployment:['Employers fill more vacancies than expected.','Layoffs leave more people looking for work.'],
   inflation:['Price growth slows as shipping costs ease.','Higher shipping costs push consumer prices up faster.']
 }[kind][Number(bp>0)]
 return `<aside class="bulletin" role="alert"><small>Classroom shock · This quarter</small><strong>${eventName(event)}</strong>${story} ${kind==='demand'?'':'The change is in percentage points.'} The bank’s margin is unchanged by this shock.</aside>`
}
// The rationale stays with this run in memory. It never changes the ballot or grade.
const policyGoals=[
 {goal:'Support jobs',risk:'Higher unemployment',label:'Unemployment · 2Q',value:r=>macro.impulse(r).unemployment},
 {goal:'Slow inflation',risk:'Higher inflation',label:'CPI inflation · 2Q',value:r=>macro.impulse(r).prices},
 {goal:'Ease borrowing costs',risk:'Costlier loans',label:'Shop interest · yearly',value:r=>r.annualLoan},
 {goal:'Protect savings income',risk:'Less savings income',label:'Saver income · yearly',value:r=>r.annualSaving}
]
function priorities(){
 return `<fieldset class="priorities"><legend>Why this vote? · ${practiceLabel()}</legend>
 <label>Priority<select id="priority" onchange="updateRisk(this.value)"><option value="">Choose a goal</option>
 ${policyGoals.map((g,i)=>`<option value="${i}">${g.goal}</option>`).join('')}</select></label>
 <label>Risk to watch<select id="risk" disabled><option value="">Choose a risk</option></select></label>
 </fieldset>`
}
function updateRisk(value){
 const risk=get('risk'),before=risk.value
 risk.disabled=value===''
 risk.innerHTML='<option value="">Choose a risk</option>'+policyGoals.map((g,i)=>
   String(i)===value?'':`<option value="${i}">${g.risk}</option>`).join('')
 if(value!==''&&before!==value)risk.value=before
}
function readPriority(){
 const raw=get('priority')?.value,risk=get('risk')?.value
 if(!raw||!policyGoals[raw])return null
 return {goal:Number(raw),risk:risk&&risk!==raw&&policyGoals[risk]?Number(risk):null}
}
// Prefer unchanged policy, then nearby alternatives that move the goal. At the rate
// floor a policy menu may leave only one feasible action.
function policyAlternative(model,votes,n,goal){
 const prefix=votes.slice(0,n),vote=votes[n],row=model.run([...prefix,vote])[n]
 const candidates=[]
 for(const move of model.moves){
   if(row.previous.target+move<25)continue
   for(const purchases of model.rounds[n].qe?[false,true]:[null]){
     if(move===vote.move&&purchases===(vote.purchases??null))continue
     const other=model.run([...prefix,{...vote,move,purchases}])[n]
     const same=policyGoals[goal].value(row)===policyGoals[goal].value(other)
     const distance=Math.abs(move-vote.move)+(purchases!==(vote.purchases??null)?25:0)
     const baseline=move===0&&!!purchases===!!row.previous.purchases
     candidates.push({other,same,baseline,distance})
   }
 }
 candidates.sort((a,b)=>Number(a.same)-Number(b.same)||Number(b.baseline)-Number(a.baseline)||a.distance-b.distance)
 return candidates[0]?.other
}
function policyReason(attempt,n,row){
 const reason=attempt.reasons?.[n]
 if(!reason||n<(attempt.from??0))return ''
 const {goal,risk}=reason
 const other=policyAlternative(attemptModel(attempt),attempt.votes,n,goal)
 const heading='<strong>'+policyGoals[goal].goal+'</strong>'+(risk===null?'':' · Watch for '+policyGoals[risk].risk.toLowerCase())
 if(!other)return heading+'<p>The rate floor leaves no alternative under these class rules.</p>'
 const name=r=>rate(r.target)+(r.purchases==null?'':r.purchases?' with purchases':' without purchases')
 function difference(i){
   const metric=policyGoals[i],delta=metric.value(row)-metric.value(other)
   const amount=i<2?signed(delta,3)+' pp':(delta>0?'+':'−')+cash(Math.abs(delta))
   const better=i===3?delta>0:delta<0
   const meaning=i===goal?(better?'Supports goal':'Works against goal'):(better?'Risk falls':'Risk rises')
   return line(metric.label,delta===0?'No change':amount+' · '+meaning)
 }
 return heading+'<p>Your '+name(row)+' compared with '+name(other)+'. Same shocks.</p>'+
   difference(goal)+(risk===null?'':difference(risk))+
   ([goal,risk].some(i=>i!==null&&i<2)?'<p>Model differences after two quarters in percentage points (pp). Both policies stay in place.</p>':'')
}
function reasonSummary(attempt,rows){
 const items=rows.map((r,n)=>{
   const body=policyReason(attempt,n,r)
   return body?`<details><summary>${dates[n]} · ${policyGoals[attempt.reasons[n].goal].goal}</summary>${body}</details>`:''
 }).join('')
 return items?'<section class="reason-log"><small>Policy trade-offs · Practice only</small>'+items+'</section>':''
}
function revealedReason(row,n){
 const text=policyReason(active,n,row)
 return text?'<aside class="tradeoff"><small>Another available vote</small>'+text+'</aside>':''
}

function attemptModel(attempt){return attempt.stress?economy.stress:economy}
function attemptRows(attempt){return attemptModel(attempt).run(attempt.votes)}
function stressTest(){
 if(!allowed||teaching||active||pending||!archive[0]||!canStress(rounds))return
 active={stage:'meeting',stress:true,from:0,votes:[],view:null}
 vote()
}
function eventNotice(event){
 if(!event)return ''
 return `<aside class="bulletin bank-news" role="status"><small>Practice · This meeting only</small>
 <strong>${event.title} · ${signed(event.bp,0)} bp</strong>${event.story} The posted margin includes this change.</aside>`
}
function eventResult(row){
 if(!row.event)return ''
 const {title,bp}=row.event
 const without=row.annualLoan-bp*10
 const switchBudget=row.affordable===(without<=7000)?'':row.affordable?' That brings the quote within budget.':' That puts the quote over budget.'
 return `<p class="bank-result"><b>${title}</b> · ${cash(Math.abs(bp)*10)} ${bp>0?'more':'less'} per year. With the same vote, the bill would have been ${cash(without)} without this event.${switchBudget}</p>`
}
function stressPanel(k,rows){
 if(archive[k].stress){
   return '<section class="stress-panel"><small>Bank stress test · Practice</small>'+
     rows.map((row,i)=>row.event?`<details><summary>${dates[i]} · ${row.event.title} · ${signed(row.event.bp,0)} bp</summary><p>${row.event.story}</p>${eventResult(row)}</details>`:'').join('')+
     '<p>These fictional events affect the shop’s loan only. Each lasts one meeting. The next forecast starts from the resulting quote.</p></section>'
 }
 if(k||!allowed||active||!canStress(rounds))return ''
 return `<section class="stress-panel"><div><small>${practiceLabel()}</small><h3>Bank stress test</h3>
 <p>Replay from the start. ${rounds.length===1?'A funding freeze changes the bank’s quote.':'The bank reacts to your decisions.'} Your class score stays saved.</p></div>
 ${primary('Start stress test','stressTest()')}</section>`
}

function vote(){
 if(!allowed||pending||(!active&&archive.length))return
 if(!active)active={votes:[],stage:'meeting',view:null}
 const {state:prev,next,history}=attemptModel(active).replay(active.votes),n=history.length
 if(!next)return effect()
 active.stage='meeting';choice=pred=null;save()
 const event=active.stress?economy.stress.eventAt(prev,n):null
 const {title}=next,margin=next.margin+(event?.bp??0)
 const scene=meetingStory(next,prev,margin)
 const local=attemptModel(active).neighborhood?.(history).at(-1)
 purchases=null
 available=moves.filter(m=>prev.target+m>=25)
 page((active.stress?'Stress test · ':'')+'Policy meeting',`<div class="cabinet dispatch"><div class="desk meeting-lead">${trail(n)}<h2>${title}</h2>
 ${active.focus?.n===n?`<aside class="bulletin replay-hint"><small>Practice · ${active.focus.title}</small><br>${active.focus.hint}</aside>`:''}
 ${eventNotice(event)}${bulletin(next.macroShock)}<p>${scene}</p>
 ${next.shock?`<p><b role="alert">${next.liveBp?'Live credit update · Review your vote':'Credit shock'}</b> · The bank’s margin is ${Math.abs(next.shock)} bp ${next.shock>0?'above':'below'} baseline for this meeting only. The quote includes it.</p>`:''}</div>
 <aside class="docket">
 <button class="to-ballot" onclick="focusBallot()">Go to vote ↓</button>
 ${marketBrief(attemptModel(active),history)}
 ${local?.cafe?`<p class="cafe-carry">Café · ${cash(local.cafe.nextPrice)} base price · ${local.cafe.expanded?14:10} seats. ${local.cafe.helper?'A helper brings home $20.':'The owner works alone.'}</p>`:''}
 ${jobsUpdate(rounds,n)}
 ${shopUpdate(history,prev,margin)}
 ${local?`<p class="local-carry">${local.shift?'Last shift’s wages brought in a flyer order.':'No extra shift last time. No new order from worker spending.'} ${local.streak===1?'One more affordable quote brings back a client.':local.streak>1?'Another affordable quote keeps the returning client.':''}</p>`:''}
 <details><summary>How this model works</summary><p>The bank averages the last and new policy rates, then adds its margin. Savings pay one percentage point below the new target, down to zero. The lowest target uses the top of the 0–0.25% range.</p></details>
 ${forecastTrack(history,active)}</aside>
 <div class="desk ballot"><small>Federal funds target · ${rate(prev.target)}</small>
 ${options(0,available.map(m=>stepName(m)+'<br>'+rate(prev.target+m)))}
 ${next.qe?`<p>Quantitative easing (QE) · Buy longer-term securities? In this model, purchases reduce the margin by 25 bp for this round only.</p>${options(3,['No purchases','Buy securities'])}`:''}
 <div class="carry"><span>Last loan <b>${pct(prev.loan)}</b></span><span>From prior rate change <b>${signed((prev.move??0)/2,Number.isInteger((prev.move??0)/2)?0:1)} bp</b></span></div>
 <p>Given your policy decision, how will Riverside Printing Company’s borrowing rate change relative to ${n?'its previous loan quote':'the opening loan quote'}? Account for monetary transmission and the bank’s credit risk premium.</p>
 ${options(1,predict)}
 ${priorities()}
 <div class="actions"><button class="primary" id="cast" disabled onclick="castVote()">Cast vote ${icon('arrow')}</button>${n?'<button onclick="ledger()">Previous votes</button>':'<button onclick="briefing()">Review briefing</button>'}</div></div>
</div>`,'meeting')
}
function line(name,value){return `<div class="ledger"><span>${name}</span><b>${value}</b></div>`}
function castVote(){
 if(!active||active.stage!=='meeting'||choice===null||pred===null||(rounds[active.votes.length]?.qe&&purchases===null))return
 if(!allowed||pending)return
 const vote={meeting:active.votes.length+1,liveBp:rounds[active.votes.length].liveBp,macroShock:rounds[active.votes.length].macroShock,move:available[choice],purchases,forecast:pred,concern:active.view}
 const reason=readPriority()
 if(archive.length)return accept(vote,reason)
 sendVote(vote,reason)
}
function sendVote(vote,reason){
 const id=crypto.randomUUID()
 pending={id,vote,reason}
 if(!get('cast')){
   page(dates[vote.meeting-1],'<h2 role="status">Saving your vote…</h2>')
 }else{
 get('cast').disabled=true
 get('cast').textContent='Saving…'
 }
 window.parent.postMessage({type:'chairman:vote',id,vote},location.origin)
}
function accept(vote,reason){
 if(reason){
   active.reasons??={}
   active.reasons[active.votes.length]=reason
 }
 active.votes.push(vote)
 if(reason||archive.length)persistPractice()
 active.stage=rounds[active.votes.length-1].after||'effect';save();if(active.votes.length===rounds.length)effect();else start()
}
function news(){
 revision=null
 page('October 5, 2007 · New release',`<div class="desk"><small>Labor market · August payrolls</small><h2>August looks different now.</h2>
 <p>A revised estimate changes the picture of hiring before your September vote.</p>
 <div class="bars"><div>Sept 7 <b style="--w:4%;--x:6%;transform-origin:right;background:#ff885b"></b> −4,000</div><div>Oct 5 <b style="--w:89%;--x:10%"></b> +89,000</div></div>
 <small>August payroll change · jobs</small><p>How concerned are you about weak hiring now?</p>${options(2,views)}
 <button class="primary" id="cast" disabled onclick="assess()">See the bank’s quote ${icon('arrow')}</button></div>`,'breaking')
}
function assess(){if(revision===null)return;active.view=revision;active.stage='effect';save();effect()}
// Rebuild progress from confirmed votes. A practice checkpoint carries economic
// state forward, but copied ballots never earn points or extend a streak.
function forecastProgress(rows,from=0){
 const hits=rows.slice(from).map(r=>r.forecast===r.outcome)
 let points=0,streak=0,best=0
 for(const hit of hits){
   if(hit){points++;streak++}else streak=0
   best=Math.max(best,streak)
 }
 const miss=hits.indexOf(false)
 return {hits,points,streak,best,firstMiss:miss<0?null:from+miss}
}
function quoteReason(r){
 const lag=(r.previous.move||0)/2,now=r.move/2,margin=r.margin-r.previous.margin
 const total=r.loan-r.previous.loan
 const amount=v=>Math.abs(v)+' bp'
 const direction=v=>v>0?'up':'down'
 const parts=[]
 if(now)parts.push(['Your rate decision',now])
 if(lag)parts.push(['The previous rate change',lag])
 if(margin)parts.push(['The net bank margin',margin])
 if(!parts.length)return 'Both rate decisions and the net bank margin were unchanged.'
 parts.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
 const [name,value]=parts[0]
 if(!total)return name+' pushed the quote '+direction(value)+' '+amount(value)+'. The other changes offset it exactly.'
 const opposing=parts.filter(([,v])=>v*total<0)
 if(opposing.length){
   const offset=opposing.reduce((sum,[,v])=>sum+v,0)
   return (opposing.length===1?opposing[0][0]:'Two changes')+' pushed the quote '+direction(offset)+' '+amount(offset)+
    ', but '+(parts.length-opposing.length===1?parts.find(([,v])=>v*total>0)[0].toLowerCase():'the other changes')+
    ' pushed it '+direction(total)+' '+amount(total-offset)+'.'
 }
 if(parts.length===1)return name+' alone moved the quote '+direction(value)+' '+amount(value)+'.'
 return parts.map(([key,v],i)=>(i?key.toLowerCase():key)+' ('+amount(v)+')').join(' + ')+' moved the quote '+direction(total)+' together.'
}
function forecastTrack(rows,session,justVoted=false){
 const from=session.from??0
 const {hits,points,streak,best}=forecastProgress(rows,from)
 const latest=hits.at(-1)
 const result=justVoted?(latest?'+1 point':'Miss'):''
 const status=!hits.length?'1 point per match':streak?streak+' in a row':
   justVoted&&hits.at(-2)?'Streak reset':justVoted?'':'Best streak · '+best
 const tally=hits.length?points+' / '+hits.length:'0 points'
 return `<div class="forecast-track" role="status">
 <div><b>${session.from!=null?'Practice':'Forecasts'} · ${tally}</b>
 <span>${[result,status].filter(Boolean).join(' · ')}</span></div>
 <div class="forecast-strip" aria-hidden="true">${rounds.slice(from).map((_,i)=>`<i class="${i>=hits.length?'':hits[i]?'hit':'miss'}${justVoted&&i===hits.length-1?' newest':''}">${i>=hits.length?'':hits[i]?'✓':'×'}</i>`).join('')}</div></div>`
}
function meetingComparison(original,practice){
 const dollars=v=>v===0?'No change':(v>0?'+':'−')+cash(Math.abs(v))
 const rows=[
   ['Target rate',rate(original.target),rate(practice.target),signed(practice.target-original.target,0)+' bp'],
   ...(practice.purchases==null?[]:[['Buy securities',original.purchases?'Yes':'No',practice.purchases?'Yes':'No',
     original.purchases===practice.purchases?'No change':practice.purchases?'Started':'Stopped']]),
   ['Loan interest',cash(original.annualLoan),cash(practice.annualLoan),dollars(practice.annualLoan-original.annualLoan)],
   ['Savings income',cash(original.annualSaving),cash(practice.annualSaving),dollars(practice.annualSaving-original.annualSaving)]
 ]
 const budget=practice.affordable===original.affordable?'':practice.affordable?
   ' The new quote fits the company’s $7,000 budget.':' The new quote exceeds the company’s $7,000 budget.'
 return `<div class="practice-costs"><table>
 <caption>How this meeting changed</caption>
 <thead><tr><th scope="col">Measure</th><th scope="col">Original</th><th scope="col">Practice</th><th scope="col">Change</th></tr></thead>
 <tbody>${rows.map(([name,...values])=>`<tr><th scope="row">${name}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody>
 </table><p>Annual amounts on a $100,000 loan and $50,000 in savings.${budget}</p></div>`
}
function forecastDetail(k,index,rows){
 const r=rows[index]
 const matched=r.forecast===r.outcome
 return `<div><b>${dates[index]} · ${matched?'Correct':'Missed'}</b> &nbsp; ${pct(r.previous.loan)} → ${pct(r.loan)}
 <p>You expected the rate to ${predict[r.forecast].toLowerCase()}. ${quoteReason(r)}</p></div>
 ${eventResult(r)}
 ${k?meetingComparison(run(archive[0].votes)[index],r):''}
 ${allowed&&!active?`<div class="practice-action">${primary(archive[k].stress?'Retry stress test from here':'Practice from here','branch('+k+','+index+')')}<span>Class score stays saved</span></div>`:''}`
}
function selectForecast(button,k,index){
 const rows=attemptRows(archive[k])
 button.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===button))
 get('forecast-detail').innerHTML=forecastDetail(k,index,rows)
}
function forecastReview(k,rows){
 const from=archive[k].from??0
 const {hits,points,best,firstMiss}=forecastProgress(rows,from)
 const focus=firstMiss??from
 const baseline=k?forecastProgress(run(archive[0].votes),from).points:0
 const gains=points-baseline
 const label=firstMiss===null?'Perfect loan forecasts':best?'Best streak · '+best:'Review your forecasts'
 return `<section class="forecast-review" aria-label="Forecast review">
 <div class="forecast-top"><strong>${k?'Practice '+k:'Forecast score'} · ${points} / ${hits.length}</strong>
 <b>${label}</b><span>${archive[k].stress?'Bank events can change the forecast outcome':k?(gains===0?'Same score':signed(gains,0)+' point'+(Math.abs(gains)===1?'':'s'))+' vs. your original votes for these dates':'One point per correct loan forecast'}</span></div>
 <div class="forecast-picks" role="group" aria-label="Review a meeting">${hits.map((ok,j)=>{
   const i=j+from
   return `<button class="${ok?'hit':'miss'}" aria-label="${dates[i]}, ${ok?'correct':'missed'}" aria-pressed="${i===focus}" onclick="selectForecast(this,${k},${i})">${ok?'✓':'×'} ${i+1}</button>`
 }).join('')}</div>
 <div id="forecast-detail" aria-live="polite">${forecastDetail(k,focus,rows)}</div>
 </section>`
}
// Replay only the current meeting. Never append a ballot, change the practice
// workbook or send a second choice to the classroom.
function rateCases(attempt){
 const model=attemptModel(attempt),votes=attempt.votes,last=votes.at(-1)
 const prefix=votes.slice(0,-1),before=model.replay(prefix).state
 return model.moves.filter(move=>before.target+move>=25).map(move=>
   model.run([...prefix,{...last,move}]).at(-1))
}
function rateDrivers(r){
 const parts=[['Earlier move',(r.previous.move??0)/2],['Your move',r.move/2],
   ['Bank margin',r.margin-r.previous.margin],['Loan change',r.loan-r.previous.loan]]
 const scale=Math.max(1,...parts.map(([,value])=>Math.abs(value)))
 return '<div class="drivers">'+parts.map(([label,value])=>
   `<div><span>${label}</span><i aria-hidden="true"><em class="${value<0?'down':'up'}" style="width:${Math.abs(value)*50/scale}%"></em></i><b>${signed(value,Number.isInteger(value)?0:1)} bp</b></div>`
 ).join('')+'</div>'
}
function shopHeadline(r,final){
 if(final)return r.affordable?'The shop orders the press.':'The press stays on hold.'
 const was=r.previous.loan<=700
 if(was!==r.affordable)return r.affordable?'The press is back in reach.':'The loan slips out of reach.'
 if(!r.affordable&&r.loan<r.previous.loan)return 'Cheaper, but still over budget.'
 if(r.move<0&&r.loan>r.previous.loan)return 'A rate cut. A pricier loan.'
 if(r.move<0&&r.loan===r.previous.loan)return 'A cut, but no savings for the shop.'
 return ['Borrowing gets cheaper.','The loan rate holds.','Borrowing gets pricier.'][r.outcome]
}
function quoteSlip(row,saved){
 const gap=7000-row.annualLoan
 const delta=v=>v===0?'No change':cash(Math.abs(v))+(v<0?' less':' more')
 const compare=row.move!==saved.move
 const takeaway=!compare?'$100,000 loan · $50,000 savings · $7,000 interest budget':
   row.affordable!==saved.affordable?(row.affordable?'The shop could now afford the press.':'The press would fall outside the shop’s budget.'):
   row.annualSaving===saved.annualSaving?'The savings rate stays at zero.':
   row.move<saved.move?'The shop pays less, but the saver earns less.':'The saver earns more, but the shop pays more.'
 const item=(label,amount,prior)=>`<div class="slip-item"><span>${label}</span><b>${cash(amount)}</b>
   <span>${compare?delta(amount-prior)+' vs. your vote':''}</span></div>`
 return `<div class="slip-head"><b>${compare?'What if':'Your vote'} · ${rate(row.target)}</b><span>Loan · ${pct(row.loan)}</span></div>
 ${item('Shop pays',row.annualLoan,saved.annualLoan)}
 ${item('Saver earns',row.annualSaving,saved.annualSaving)}
 <div class="budget-line ${gap<0?'over':''}">${gap===0?'Exactly on budget':cash(Math.abs(gap))+(gap>0?' under budget':' over budget')}</div>
 <p>${takeaway}</p>`
}
function rateLab(attempt,r){
 const cases=rateCases(attempt)
 return `<aside class="rate-lab" aria-label="Compare annual interest">
 <small>Annual interest · Model</small>
 <div id="slip" aria-live="polite" aria-atomic="true">${quoteSlip(r,r)}</div>
 ${cases.length===1?'<p>Only one rate is available at the policy floor.</p>':
 `<div class="try-rate"><b>Try another rate</b><span>Comparison only</span></div>
 <div class="rate-switch" role="group" aria-label="Compare policy rates">${cases.map(c=>
   `<button aria-pressed="${c.move===r.move}" onclick="compareRate(this,${c.move})">${rate(c.target)}${c.move===r.move?'<span>Your vote</span>':''}</button>`).join('')}</div>`}
 ${r.purchases==null?'':'<p>Purchases stay '+(r.purchases?'on':'off')+'.</p>'}</aside>`
}
function shiftLabel(local){
 return local.shift?'Extra shift booked':'Regular hours'
}
function marketBrief(model,history){
 if(!model.markets)return ''
 const move=model.markets.expected(history)
 return `<p class="market-brief"><b>Market expectation · Model</b> ${move===0?'No rate change':Math.abs(move)+' bp '+(move<0?'cut':'increase')}. ${history.length?'Investors price in half your last move, within today’s limits.':'Investors start by expecting a hold.'}</p>`
}
function spilloverPanel(model,rows){
 const s=model.spillovers?.path(rows).at(-1)
 if(!s)return ''
 const t=s.trade
 const bar=(label,value,base=0)=>{
   const gap=value-base,width=Math.min(50,Math.abs(gap)*12)
   return `<div class="flow-bar"><span>${label}</span><i aria-hidden="true"><em style="width:${width}%;left:${gap<0?50-width:50}%"></em></i><b>${base?value.toFixed(2):signed(value)}</b></div>`
 }
 const shocks=s.privateGap-s.policy+s.stress-s.carry
 const response=s.support?'Spending and tax relief offset part of the shortfall.':'No shortfall triggered fiscal support.'
 const foreign=t?.foreignMove
 return `<details class="spillovers">
 <summary>${t?'Government & trade':'Government'} · Demand ${s.demand.toFixed(2)}</summary>
 <small>Classroom model · Ungraded</small>
 <p>${response} ${t?(s.net>0.005?'Trade added to demand.':s.net<-.005?'Trade reduced demand.':'Trade was roughly balanced.'):''}</p>
 <div class="flow-columns"><div>
 <h4>Demand changes · points</h4>
 ${bar('Private demand',s.privateGap)}
 ${bar('Public spending',s.spending)}
 ${bar('Tax relief spent',.8*s.taxCut)}
 ${t?bar('Net trade',s.net):''}
 <p>Carried over ${signed(s.carry)} · Policy ${signed(s.policy)} · Credit pressure ${signed(-s.stress)}${Math.abs(shocks)>.001?' · Shocks '+signed(shocks):''} · Tax cut ${s.taxCut.toFixed(2)}</p>
 </div>
 ${t?`<div><h4>Trade indices · start at 100</h4>
 ${bar('Dollar',t.dollar,100)}${bar('Exports',t.exports,100)}${bar('Imports',t.imports,100)}
 <p>${foreign?('Our earlier imports were '+(foreign<0?'weak. The partner cut':'strong. The partner raised')+' its rate by 25 bp.'):'The trading partner held its rate.'} ${Math.abs(t.dollar-100)<.005?'':t.dollar>100?'A stronger dollar favors imports.':'A weaker dollar favors exports.'}</p></div>`:''}</div>
 <details><summary>How the model works</summary>
 <p>This separate demand index starts at 100. Half the last gap carries forward. A rate cut or new purchases lift demand. A credit premium above 4% weighs on it. Demand and unemployment shocks act in opposite directions.</p>
 <p>For each of the first two points of shortfall, government adds 0.50 in purchases and cuts taxes by 0.25. Households spend 80% of tax relief.</p>
 ${t?'<p>The partner sells what we import. Half the previous import gap affects its demand. Beyond a quarter point it adjusts rates. Relative rate moves and purchase changes move the dollar, with 60% of the previous gap retained. Exports follow partner demand and imports follow domestic demand. Each dollar index point subtracts 0.8 from exports and adds 0.6 to imports. Net trade contributes 15% of the difference.</p>':''}
 <p>These are fictional policy responses. The historical GDP chart and graded loan forecasts stay separate.</p></details></details>`
}
function marketTape(model,rows){
 if(!model.markets)return ''
 const tape=model.markets.path(rows),m=tape.at(-1)
 if(!m)return ''
 const bp=v=>signed(v,Number.isInteger(v)?0:1)+' bp'
 const surprise=m.surprise?Math.abs(m.surprise)+' bp '+(m.surprise<0?'below':'above')+' expectations':'As expected'
 const impact=m.change===0?'Flat':signed(m.change,3)+'%'
 const prices=[100,...tape.map(t=>t.stocks)]
 const low=Math.min(...prices)-.1,high=Math.max(...prices)+.1
 const line=prices.map((v,i)=>[2+146*i/(prices.length-1),35-32*(v-low)/(high-low)].join(',')).join(' ')
 return `<div class="market-tape">
 <small>Markets · Classroom model</small>
 <strong>${surprise}</strong>
 <div class="market-quotes">
 <div>Stocks <b>${m.stocks.toFixed(2)}</b><span>${impact} this round</span>
 <svg viewBox="0 0 150 38" role="img" aria-label="Stock index since the start, ${prices.map(v=>v.toFixed(2)).join(', ')}"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${line}"/></svg></div>
 <div>2-year yield <b>${pct(m.yieldBp)}</b><span>From ${pct(m.before)}</span></div>
 <div>Bond price <b>$${m.price.toFixed(2)}</b><span>From $${m.prePrice.toFixed(2)}</span></div>
 <div>Credit premium <b>${pct(m.premium)}</b><span>${bp(m.risk)} this round</span></div>
 </div>
 <p>${m.yieldBp===m.before?'The bond price held steady.':m.yieldBp<m.before?'The yield fell, so the same $100 payoff costs more.':'The yield rose, so the same $100 payoff costs less.'} ${m.risk>0?'Higher credit risk weighed on stocks.':m.risk<0?'Lower credit risk supported stocks.':''}</p>
 <details><summary>What moved prices?</summary>
 <p>Expected move ${bp(m.forecast)} · Vote ${bp(rows.at(-1).move)} · Surprise ${bp(m.surprise)}. Investors expect purchases to continue at their previous setting.</p>
 <p>Stock return in percentage points · Yield ${signed(m.policyReturn,3)} · Credit ${signed(m.riskReturn,3)} · Demand ${signed(m.demandReturn,3)}.</p>
 <p>The model prices a $100 zero-coupon bond two years from maturity before and after each vote. Yield tracks the expected or chosen rate plus 50 bp, less 25 bp during purchases. The credit premium uses the bank’s margin before purchase support.</p>
 <p>Stocks start at 100. A one-point rise in yield costs 2% and a one-point rise in the premium costs 1.5%. A demand shock adds its signed size in percent. These fictional prices are ungraded.</p></details></div>`
}
function cafeView(c){
 if(!c)return ''
 const capacity=c.invest?'Four more seats next round':c.expanded?'Expanded café':c.ready?'Sold out twice, but borrowing costs exceed 7%':c.full?'First sellout':''
 const action=c.helper?'Books a helper':'Owner works alone'
 const price=c.nextPrice===c.price?'Price holds at':c.nextPrice>c.price?'Price rises to':'Price falls to'
 return `<section class="cafe-week" aria-label="Household and café">
 <div><small>Household · Weekly budget</small><strong>${cash(c.spent)} spent · ${cash(c.saved)} saved</strong>
 <div class="budget-meter" aria-hidden="true"><i style="width:${100*c.spent/c.budget}%"></i></div>
 <span>${cash(c.budget)} available · ${c.meals} meals at ${cash(c.price)}</span></div>
 <div><small>Neighborhood café</small><strong>${c.sales} of ${c.seats} seats · ${action}</strong>
 <div class="seat-meter" aria-hidden="true">${Array.from({length:c.seats},(_,i)=>`<i class="${i<c.meals?'family':i<c.sales?'other':''}"></i>`).join('')}</div>
 <span>${c.meals} household + ${c.other} other diners · ${price} ${cash(c.nextPrice)}${capacity?' · '+capacity:''}</span></div>
 <details><summary>Follow the money</summary>
 <p>${c.wages?'Last round’s work added '+cash(c.wages)+' to the $80 budget.':'The household starts with $80 and no extra wages.'} It reserves ${cash(c.reserve)} and saves what’s left after buying whole meals. ${c.meals<c.wanted?'The café ran out of seats.':''}</p>
 <details><summary>Classroom rules · Ungraded</summary>
 <p>One sample week per meeting. Each print or café shift adds $20 next time. Savings start at $20, plus $15 for deposit rates of 3% or more. An unemployment shock moves the reserve by $10.</p>
 <p>Two other diners get priority. Demand shocks change that count by one. Inflation shocks move prices by $1. Sellouts raise the next base price by $1. At 70% occupancy or less it falls $1, within $5–$8.</p>
 <p>Ten diners trigger a shift. After two straight sellouts, a loan rate of 7% or less lets the café add four seats once.</p></details></details></section>`
}
function localResult(row,m){
 if(!m)return ''
 const reason=!row.affordable?'The loan exceeds the shop’s budget.':
   m.shift?'The loan fits the budget and there’s enough work.':'The loan fits the budget, but the shop needs two orders.'
 const orders=['Standing order',m.saver&&'Retiree',m.workers&&'Worker spending',m.repeat&&'Returning client',m.demand>0&&'Demand boost'].filter(Boolean)
 return `<div class="local-result">
 <div><small>Print orders · Classroom model</small><strong>${m.orders} ${m.orders===1?'order':'orders'} · ${shiftLabel(m)}</strong>
 <div class="order-strip">${orders.map(label=>`<span>+1 ${label}</span>`).join('')}${m.demand<0?'<span class="lost">−1 Cancellation</span>':''}</div></div>
 <div><p>${reason} ${m.workers?'Last meeting’s extra shift brought in an order from a local merchant.':''}</p>
 <details><summary>Where orders come from</summary>
 <p>Each meeting starts with one order. The retiree places another at $1,000 or more in annual interest. Two or more consecutive affordable quotes bring back a client. After an extra shift, workers spend locally and a merchant orders flyers at the next meeting. A demand shock adds or cancels one order.</p>
 <p>These fictional orders affect shifts and local spending. The press still depends on the $7,000 interest limit. Staffing is ungraded.</p></details></div></div>${cafeView(m.cafe)}`
}
function neighborhoodReview(rows,timeline){
 if(!rows.length||!timeline)return ''
 const shifts=timeline.filter(m=>m.shift).length
 return `<details class="local-history"><summary>Print shop · ${shifts} extra ${shifts===1?'shift':'shifts'} in ${rows.length} ${rows.length===1?'meeting':'meetings'}</summary>
 ${rows.map((r,i)=>`<details><summary>${dates[i]} · ${shiftLabel(timeline[i])}</summary>${localResult(r,timeline[i])}</details>`).join('')}</details>`
}
function reactionReason(node){
 const bp=v=>signed(v,Number.isInteger(v)?0:1)+' bp'
 if(node.id==='bank'){
   const terms=['This vote '+bp(node.pass),'earlier vote '+bp(node.carry),'bank margin '+bp(node.margin)]
   return terms.join(' · ')+'.'+(node.shock?' The margin includes a '+bp(node.shock)+' lending shock.':'')+
    (node.purchases?' Purchases reduce the margin by 25 bp.':'')
 }
 if(node.id==='shop'){
   const room=node.room===0?'exactly at':cash(Math.abs(node.room))+(node.room>0?' below':' above')
   return 'Interest on $100,000 is '+room+' the $7,000 budget. '+
    (node.final?(node.room>=0?'The shop orders the press.':'The order stays on hold.'):
     (node.room>=0?'The press is within reach.':'The press is out of reach.'))
 }
 if(node.id==='saver')return 'The bank pays '+pct(node.deposit)+' on $50,000. The savings rate follows your rate minus one percentage point, with a floor of zero.'
 return ''
}
// A single meeting in the fictional district. Replays only provide the prefix
// ending at the selected vote. No timers, mutable animation state or network.
function districtTrace(model,rows){
 if(!rows.length)return ''
 const row=rows.at(-1),local=model.neighborhood(rows).at(-1),c=local.cafe
 const market=model.markets.path(rows).at(-1),spill=model.spillovers?.path(rows).at(-1)
 const round=model.rounds[rows.length-1]
 const vote=`Your rate ${rate(row.target)} · move ${signed(row.move)} bp.`
 const bank=`Bank quote ${pct(row.loan)}. Half this vote (${signed(row.move/2)} bp), half the earlier vote (${signed((row.previous.move??0)/2)} bp), and the margin change (${signed(row.margin-row.previous.margin)} bp) explain the change from the previous quote.`
 const chains=[
  ['bank','Bank',[vote,bank]],
  ['shop','Print works',[vote,bank,`Riverside Printing Company faces annual interest of ${cash(row.annualLoan)} against a $7,000 financing budget. ${row.affordable?'Financing fits.':'Financing exceeds the budget.'}`,`${local.orders} orders; at least two and affordable financing are required for an extra shift. ${shiftLabel(local)}.`]],
  ['saver','Retiree',[vote,`Deposit rate ${pct(row.deposit)} pays ${cash(row.annualSaving)} annually on $50,000.`,`At least $1,000 in annual interest adds one print order. ${local.saver?'That order is present.':'That order is absent.'}`]],
  ['household','Household',[`Earlier print and café shifts add ${cash(c.wages)} to this week’s $80 budget.`,`The household reserves ${cash(c.reserve)}. Deposit rates and any unemployment shock affect this reserve.`,`At ${cash(c.price)} per meal it wants ${c.wanted} meals; available café seats limit purchases to ${c.meals}.`,`${cash(c.spent)} spent and ${cash(c.saved)} saved from ${cash(c.budget)} available.`]],
  ['cafe','Café',[`Household buys ${c.meals} meals; ${c.other} other diners get priority.`,`${c.sales} of ${c.seats} seats filled. ${c.helper?'Ten or more diners book a helper for next time.':'Fewer than ten diners leave the owner working alone.'}`,`Next base price ${cash(c.nextPrice)} follows occupancy. ${c.invest?'Two sellouts and affordable credit add four seats next meeting.':c.expanded?'Earlier investment has added four seats.':'Expansion requires two consecutive sellouts and affordable credit.'}`]],
  ['markets','Stock & bond markets',[vote,`Expected move ${signed(market.forecast)} bp; surprise ${signed(market.surprise)} bp. Changes in purchases also affect yields.`,`Yield ${pct(market.before)} → ${pct(market.yieldBp)}; the same $100 payoff has price $${market.prePrice.toFixed(2)} → $${market.price.toFixed(2)}.`,`Stocks: yield ${signed(market.policyReturn,3)}, credit risk ${signed(market.riskReturn,3)}, demand shock ${signed(market.demandReturn,3)} percentage points. Index ${market.stocks.toFixed(2)}.`]]
 ]
 if(spill)chains.push(['government','Government',[
  `Policy, credit pressure, earlier demand and shocks produce a private demand gap of ${signed(spill.privateGap)} points.`,
  `The shortfall rule produces ${spill.spending.toFixed(2)} spending and ${spill.taxCut.toFixed(2)} tax relief points.`,
  `Households spend 80% of tax relief. Total fiscal support ${spill.support.toFixed(2)}; domestic demand ${spill.domestic.toFixed(2)}.`]])
 if(spill?.trade){const t=spill.trade;chains.push(['trade','Trading partner',[
  `Earlier imports produce a partner demand gap of ${signed(t.foreignGap)}. Its rate move is ${signed(t.foreignMove)} bp.`,
  `Relative rate moves, purchases and the earlier dollar level produce dollar index ${t.dollar.toFixed(2)}.`,
  `Partner demand and the dollar produce exports ${t.exports.toFixed(2)}. Domestic demand and the dollar produce imports ${t.imports.toFixed(2)}.`,
  `Net trade adds ${signed(spill.net)} demand points. Combined demand ${spill.demand.toFixed(2)}.`]])}
 return `<section class="district-trace" aria-label="Explore cause and effect"><h4>Why did they react?</h4><p>${round.date} · Fictional, ungraded model. Follow the transmission from your policy decision to financing, expenditure and production. Some household income and international effects reflect earlier meetings.</p>${chains.map(([id,label,steps])=>`<details data-participant="${id}"><summary>${label}</summary><ol>${steps.map(step=>`<li>${step}</li>`).join('')}</ol></details>`).join('')}<small>Earlier shifts and foreign responses arrive in a later meeting. This view explains only the selected replay prefix.</small></section>`
}
function district(model,rows){
 const local=model.neighborhood?.(rows).at(-1)
 if(!local?.cafe||!model.markets)return ''
 const c=local.cafe,tape=model.markets.path(rows),m=tape.at(-1)
 const trade=model.spillovers?.path(rows).at(-1)?.trade
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
 const rect=(x,y,w,h,color,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" ${extra}/>`
 const ink='#101e31',light='#ffdb8e',teal='#70edcf',rose='#ff927e'
 const title=(x,y,label,size=24,fill='#fff0c6')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="middle" font-size="${size}">${label}</text>`
 const prices=[100,...tape.map(t=>t.stocks)],low=Math.min(...prices),high=Math.max(...prices)
 const chart=prices.map((v,i)=>[696+112*i/(prices.length-1),147-34*(v-low)/Math.max(.25,high-low)].join(',')).join(' ')
 const ticker=m.change<0?rose:teal
 const sky=repeat(29,i=>{
   const x=i*35-8,h=30+(i*47)%85
   return rect(x,182-h,33,h,'#433752')+rect(x+4,177-h,22,5,'#433752')+
     repeat(Math.floor(h/12),j=>rect(x+5,186-h+j*12,20,4,(i+j)%3?'#77516a':'#ffc576'))
 })
 const house=repeat(3,i=>{
   const x=28+46*i
   return rect(x,120,29,35,'#19283d')+rect(x+3,123,23,29,i===1||c.wages>=(i===0?20:40)?light:'#b87760',`class="district-window" style="--delay:${i*.2}s"`)+
    `<path stroke="#412e40" stroke-width="3" d="M${x+14} 121v34m-14-19h28"/>`
 })
 const seats=repeat(c.seats,i=>{
   const x=408+i*224/c.seats
   return `<g class="district-seat" transform="translate(${x} 0)">
    ${rect(-5,216,10,4,'#703d41')}
    ${i<c.sales?`<g class="district-arrival" style="--delay:${i*.09}s"><circle cy="199" r="5" fill="${ink}"/><path d="M-6 215v-6q0-9 12-3v9" fill="${i<c.meals?'#14505a':'#ac4735'}"/></g>`:''}</g>`
 })
 const vessel=(x,y,direction,index,color)=>{
   const loads=Math.max(1,Math.min(9,5+Math.round((index-100)*2)))
   return `<g transform="translate(${x} ${y}) scale(${direction} 1)"><g class="district-ship">
     <path fill="#101d32" d="M0 0h159l-14 13H14Z"/><path stroke="${color}" stroke-width="3" d="M13 9h134"/>
     ${rect(12,-19,27,19,'#ffdbac')}${rect(18,-27,17,8,'#fff3cb')}${rect(15,-15,20,5,ink)}
     ${repeat(loads,i=>rect(43+i%5*19,-10-11*Math.floor(i/5),18,10,i%2?color:'#e4a452'))}
     <path d="M-24 14H81m-91 4h50" stroke="#96bfba" stroke-width="2"/></g></g>`
 }
 const shift=local.shift?'Extra shift':'Regular hours'
 const summary=`${local.orders} print orders. ${shift}. Household spent ${cash(c.spent)}. Café served ${c.sales} of ${c.seats} seats. Stocks ${signed(m.change,3)}%.${trade?' Export index '+trade.exports.toFixed(2)+', import index '+trade.imports.toFixed(2)+'.':''}`
 return `<figure class="district">
 <div class="district-scroll" role="region" aria-label="Neighborhood scene" tabindex="0">
 <svg viewBox="0 0 960 ${trade?328:262}" role="group" aria-label="${summary}" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="district-sky" x2="0" y2="1"><stop stop-color="#393057"/><stop offset=".44" stop-color="#ed765c"/><stop offset="1" stop-color="#ffda83"/></linearGradient>
 <linearGradient id="district-water" x2="0" y2="1"><stop stop-color="#245264"/><stop offset="1" stop-color="#0f223b"/></linearGradient></defs>
 ${rect(0,0,960,240,'url(#district-sky)')}<circle cx="574" cy="85" r="54" fill="#ffe69d"/>
 <path d="M0 66h330l-108 6H0M466 85h262l-79 6H501M375 35h137l-49 5h-49" fill="#ffb487" opacity=".65"/>
 ${sky}
 <path d="M0 224V107l90-54 87 54v117" fill="#9e5053"/><path d="M-4 105l94-55 92 56" fill="none" stroke="${ink}" stroke-width="12"/>
 ${house}${rect(15,166,142,59,ink)}${title(86,190,'HOUSEHOLD',20)}${title(86,215,cash(c.spent)+' SPENT',22,teal)}
 ${rect(175,106,204,121,'#c77a50')}${rect(170,101,214,10,ink)}${rect(184,119,184,35,ink)}
 ${title(276,145,'PRINT WORKS',27)}${rect(186,162,180,62,local.shift?light:'#6d5551')}
 ${rect(197,179,62,45,ink)}${rect(204,169,46,12,'#435867')}
 ${repeat(local.orders,i=>rect(264+19*i,190,15,21,'#fff3d6',`class="district-page" style="--delay:${i*.32}s"`))}
 ${rect(253,212,107,12,ink)}<circle cx="226" cy="200" r="9" fill="${local.shift?teal:rose}"/>
 ${rect(390,132,256,94,'#125257')}${rect(398,181,240,43,light)}
 ${rect(432,99,171,36,ink,'rx="5"')}${title(518,126,'CAFÉ · '+c.sales+' / '+c.seats,26,light)}
 ${repeat(16,i=>rect(387+i*16,146,16,36,i%2?'#ffdb9a':'#c34745','rx="4"'))}
 ${seats}
 ${rect(657,56,192,170,'#20374a')}${rect(649,50,208,10,ink)}${rect(668,68,170,97,'#081723')}
 ${title(753,97,'STOCKS '+m.stocks.toFixed(2),25,ticker)}
 <polyline class="district-chart" fill="none" stroke="${ticker}" stroke-width="4" pathLength="1" points="${chart}"/>
 ${rect(668,177,170,47,ink)}${title(753,208,'2Y  '+pct(m.yieldBp),27)}
 ${rect(859,128,101,97,'#805260')}${repeat(6,i=>rect(869+i%3*30,142+Math.floor(i/3)*40,17,25,light))}
 ${rect(0,224,960,38,ink)}${title(275,250,shift.toUpperCase(),23,local.shift?teal:light)}
 ${title(518,250,c.helper?'HELPER BOOKED':'OWNER ONLY',23,light)}${title(753,250,signed(m.change,3)+'%',23,ticker)}
 ${trade?`${rect(0,262,960,66,'url(#district-water)')}${repeat(26,i=>rect(i*39,268+i*17%58,9+i%6*7,2,'#487687'))}
 ${vessel(223,300,1,trade.exports,teal)}${vessel(735,300,-1,trade.imports,rose)}
 ${title(106,304,'EXPORTS '+trade.exports.toFixed(2),24,teal)}${title(855,304,'IMPORTS '+trade.imports.toFixed(2),24,light)}`:''}
 ${[['household','Household',0,80,170,144],['shop','Print works',175,101,204,123],['cafe','Café',390,99,256,125],['markets','Stock and bond markets',657,50,192,174],...(trade?[['trade','Trading partner',0,262,960,66]]:[])].map(([id,label,x,y,w,h])=>`<a href="#" class="district-hotspot" aria-label="Explore ${label}" onclick="event.preventDefault();selectDistrict(this,'${id}')"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/></a>`).join('')}
 </svg></div>
 <figcaption><button class="district-zoom" type="button" aria-expanded="false" onclick="zoomDistrict(this)">Zoom in</button>${model.rounds[rows.length-1].date} · Classroom model${trade?' · Trade indices start at 100':''}</figcaption></figure>${districtTrace(model,rows)}`
}
function selectDistrict(link,id){
 const panel=link?.closest('.district')?.nextElementSibling
 if(!panel)return
 const details=Array.from(panel.querySelectorAll('details')).find(node=>node.dataset.participant===id)
 if(!details)return
 details.open=true
 details.querySelector('summary')?.focus({preventScroll:true})
 details.scrollIntoView({block:'nearest',behavior:'instant'})
}
function zoomDistrict(button){
 const figure=button.closest('.district')
 const large=figure.classList.toggle('is-large')
 button.setAttribute('aria-expanded',String(large))
 button.textContent=large?'Fit scene':'Zoom in'
}
function updateDistrict(root,html){
 const expanded=Array.from(root.querySelectorAll('.district-trace details[open]'),node=>node.dataset.participant)
 const old=root.querySelector('.district.is-large .district-scroll')
 const offset=old?.scrollLeft
 root.innerHTML=html
 root.querySelectorAll('.district-trace details').forEach(node=>{node.open=expanded.includes(node.dataset.participant)})
 if(old&&root.querySelector('.district-zoom')){
   zoomDistrict(root.querySelector('.district-zoom'))
   root.querySelector('.district-scroll').scrollLeft=offset
 }
}
function districtReview(k,model,rows){
 const scene=district(model,rows)
 if(!scene)return ''
 return `<section class="district-review" aria-label="Neighborhood replay"><div aria-live="polite">${scene}</div>
 ${rows.length>1?`<label>Replay meetings<input type="range" min="1" max="${rows.length}" value="${rows.length}" aria-valuetext="${dates[rows.length-1]}" oninput="seekDistrict(this,${k})"></label>`:''}</section>`
}
function seekDistrict(slider,k){
 const attempt=archive[k],n=Number(slider.value)
 if(!attempt||!Number.isInteger(n)||n<1||n>attempt.votes.length)return
 const model=attemptModel(attempt)
 slider.setAttribute('aria-valuetext',dates[n-1])
 updateDistrict(slider.closest('.district-review').querySelector('div'),district(model,model.run(attempt.votes.slice(0,n))))
}
function reactionMap(attempt,row,compare=false,focus=null){
 const scenario=attemptModel(attempt),i=attempt.votes.length-1
 if(!scenario.reactions||i<0)return ''
 const {actor,nodes}=scenario.reactions(row,scenario.rounds[i],i===scenario.rounds.length-1)
 if(!nodes.length)return ''
 // Preview only the last decision. Earlier meetings use the saved path.
 const prefix=scenario.run(attempt.votes.slice(0,-1))
 const local=scenario.neighborhood?.([...prefix,row]).at(-1)
 const selected=nodes.find(n=>n.id===focus)||nodes[0]
 function branch(n,depth){
   const kids=nodes.filter(child=>child.from===n.id)
   const change=n.change===0?'Unchanged':(n.change<0?'↓ ':'↑ ')+(n.unit==='cash'?cash(Math.abs(n.change)):Math.abs(n.change)+' bp')
   const content=`<span>${n.label}</span><b>${n.unit==='cash'?cash(n.value):pct(n.value)}</b><em>${change}</em>`
   const card=n===actor?`<div class="origin">${content}</div>`:
    `<button type="button" data-reaction="${n.id}" aria-pressed="${n===selected}" onclick="inspectReaction(this)">${content}</button>`
   return `<div class="reaction-step" style="--step:${depth}">${card}${kids.length?`<div class="reaction-fork">${kids.map(k=>branch(k,depth+1)).join('')}</div>`:''}</div>`
 }
 return `<small>${compare?'What if':'Your vote'} · Change since the last quote</small>
 ${local&&nodes.some(n=>n.id==='shop')&&nodes.some(n=>n.id==='saver')?district(scenario,[...prefix,row]):''}
 ${branch(actor,0)}
 <div aria-live="polite">${nodes.map(n=>`<p data-reason="${n.id}" ${n===selected?'':'hidden'}>${n.label} · ${reactionReason(n)}</p>`).join('')}</div>
 ${nodes.some(n=>n.id==='shop')&&nodes.some(n=>n.id==='saver')?localResult(row,local):''}
 ${spilloverPanel(scenario,[...prefix,row])}
 ${marketTape(scenario,[...prefix,row])}`
}
function inspectReaction(button){
 const root=button.closest('.reactions')
 for(const option of root.querySelectorAll('[data-reaction]'))option.setAttribute('aria-pressed',String(option===button))
 for(const text of root.querySelectorAll('[data-reason]'))text.hidden=text.dataset.reason!==button.dataset.reaction
}
function compareRate(button,move){
 if(!active||active.stage!=='effect'||!active.votes.length)return
 const cases=rateCases(active),selected=cases.find(c=>c.move===move)
 if(!selected)return
 const saved=cases.find(c=>c.move===active.votes.at(-1).move)
 for(const option of button.parentElement.children)option.setAttribute('aria-pressed',String(option===button))
 get('slip').innerHTML=quoteSlip(selected,saved)
 const map=get('reactions')
 if(map?.querySelector){
   const expanded=['.spillovers','.spillovers details'].filter(key=>map.querySelector(key)?.open)
   updateDistrict(map,reactionMap(active,selected,selected.move!==saved.move,
     map.querySelector('[aria-pressed=true]')?.dataset.reaction))
   for(const key of expanded){
     const panel=map.querySelector(key)
     if(panel)panel.open=true
   }
 }
}
function effect(){
 const rows=attemptRows(active),n=rows.length-1,r=rows[n],p=r.previous,final=n===rounds.length-1
 page(dates[n]+' · Model result',`<div class="aftermath">
 <section class="outcome"><small>Print shop · ${rounds[n].title}</small>
 <h2>${shopHeadline(r,final)}</h2>
 ${forecastTrack(rows,active,true)}
 <div class="quote-pair"><strong>${pct(p.loan)} → ${pct(r.loan)}</strong><span>You predicted<br><b>${predict[r.forecast]}</b></span></div>
 ${rateDrivers(r)}
 <p>${quoteReason(r)}</p>
 ${rounds[n].liveBp?`<p>Live shock · ${cash(Math.abs(rounds[n].liveBp)*10)} ${rounds[n].liveBp>0?'more':'less'} in yearly interest.</p>`:''}
 ${eventResult(r)}
 ${r.purchases==null?'':`<p>${r.purchases?'Purchases cut':'Purchases would cut'} yearly interest by $250.</p>`}
 <details><summary>How the loan changes</summary><p>Half of each rate move reaches the shop now. The rest arrives one meeting later. The bank’s margin changes immediately and includes any purchase support. 100 bp = 1 percentage point.</p></details>
 </section>
 ${rateLab(active,r)}
 <section class="reactions" id="reactions" aria-label="Who reacted">${reactionMap(active,r)}</section>
 <div class="follow-up">
 ${primary(final?'Reveal history':'Next meeting · '+dates[n+1],final?'finishRun()':'vote()')}
 <details class="extra-forecast" ${active.pulses?.[n]?'open':''}><summary>Forecast the wider impact · Optional</summary>
 ${rounds[n].macroShock?`<p>Classroom shock · ${eventName(rounds[n].macroShock)}. The comparison holds that shock constant.</p>`:''}
 ${policyPulse(r)}</details></div></div>`,'breaking')
}
function finishRun(){
 if(active?.votes.length!==rounds.length)return
 archive.push(active);active=null;save();review(archive.length-1)
}
function ledger(){
 page('Current run',`<h2>Previous votes</h2>${forecastTrack(attemptRows(active),active)}${attemptRows(active).map((r,i)=>line(dates[i],rate(r.target)+' · Loan '+pct(r.loan))).join('')}<div class="actions">${primary('Back to the meeting','start()')}</div>`)
}
function graph(rows){
 const data=[opening.target,...rows.map(r=>r.target)],fed=[opening.target,...actual]
 const top=Math.ceil(Math.max(...data,...fed)/200)*200
 const y=v=>175-v/top*150
 const coords=a=>a.map((v,j)=>[58+468/rounds.length*j,y(v)])
 function curve(a,c,d){
 const xy=coords(a)
 return `<polyline points="${xy.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="4" stroke-dasharray="${d}"/>${xy.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="${c}"/>`).join('')}`
 }
 return `<figure class="compare"><figcaption>Federal funds target &nbsp; · &nbsp; <b style="color:#a0331d">Your votes</b> &nbsp; / &nbsp; <b style="color:#185c68">Fed (dashed)</b></figcaption>
 <svg viewBox="0 0 562 220" role="img" aria-label="Target rates by meeting. Exact values follow.">${[top,top/2,0].map(v=>`<text x="5" y="${y(v)+5}">${v/100}%</text><path d="M48 ${y(v)}h492" stroke="#bbb3a6"/>`).join('')}
 ${curve(data,'#a0331d','none')}${curve(fed,'#185c68','7 6')}${['Start',...dates.map((d,i)=>rounds.length>5?String(i+1):d.split(',')[0])].map((s,i)=>`<text x="${58+468/rounds.length*i}" y="211" text-anchor="middle">${s}</text>`).join('')}</svg></figure>`
}
// Formative only. The gradebook and the submitted votes never receive these answers.
function learningCase(rows,from=0,seed=0){
 const {points,hits,firstMiss}=forecastProgress(rows,from)
 const index=firstMiss??(rows.length-1),r=rows[index],p=r.previous
 const purchase=r.purchases!=null
 const depositGain=Math.max(0,r.target+25-100)-r.deposit
 const shock=r.loan<=700?50:-50
 const revised=r.loan+shock
 const fixed=(p.target+r.target)/2+p.margin
 const cards=[]
 function add(skill,weight,prompt,choices,key,why){
   // Each question keeps its answer order when the review is reopened.
   const slot=Math.floor(seed/3**cards.length)%3
   const options=choices.filter((_,i)=>i!==key)
   options.splice(slot,0,choices[key])
   cards.push({skill,weight,prompt,options,slot,why})
 }
 const directions=['Fall','Stay flat','Rise']
 const shift=purchase?(r.purchases?25:-25):12.5
 add('Transmission',25,purchase?
   'Keep your target. If you '+(r.purchases?'stop':'start')+' purchases instead, what happens to the shop’s quote compared with yours?':
   'Set the target a quarter point higher than your vote. How much reaches the shop’s loan rate immediately?',
   purchase?directions:['None','Half','All'],purchase?Math.sign(shift)+1:1,
   (purchase?'Purchases narrow the bank’s margin by 25 bp.':'The bank averages two targets, so only half the increase passes through now.')+
   ' The quote moves from '+pct(r.loan)+' to '+pct(r.loan+shift)+'.')
 add('Trade-offs',20,'With the same bank margin and a target a quarter point higher, the shop pays more. What happens to the retiree’s interest?',
   ['Earns less','No change','Earns more'],depositGain?2:1,
   depositGain?'The savings rate rises from '+pct(r.deposit)+' to '+pct(r.deposit+depositGain)+'. The saver gains while the borrower pays more.':
   'Savings stay at zero. The target must exceed 1% before the saver earns interest in this model.')
 add('Adaptation',20,'The bank '+(shock>0?'widens':'narrows')+' its margin by half a point. Your vote stands. Where does that leave the shop’s $7,000 annual interest budget?',
   ['Under budget','Exactly at budget','Over budget'],Math.sign(revised-700)+1,
   'On $100,000, half a point changes annual interest by $500. The revised bill is '+cash(revised*10)+'.')
 add('Consistency',10,'You predicted “'+predict[r.forecast]+'.” If the bank had kept its previous net margin, what would the loan rate have done compared with the prior quote?',
   directions,Math.sign(fixed-p.loan)+1,
   'With the margin fixed, the quote goes from '+pct(p.loan)+' to '+pct(fixed)+'. Your forecast '+(r.forecast===Math.sign(fixed-p.loan)+1?'fits':'doesn’t fit')+' that alternative.')
 return {index,forecast:Math.round(25*points/hits.length),cards}
}
function learningPanel(k,rows){
 const a=archive[k],answers=a.answers??[]
 if(!allowed&&answers.length<4)return '<small>Practice · Read only</small><p>'+answers.length+' of 4 questions answered.</p>'
 a.learningSeed??=Math.floor(Math.random()*81)
 const {index,forecast,cards}=learningCase(rows,a.from,a.learningSeed)
 const r=rows[index]
 const marks=cards.map((c,i)=>answers[i]===c.slot?c.weight:0)
 const total=forecast+marks.reduce((sum,v)=>sum+v,0)
 const title='<small>'+practiceLabel()+' · '+dates[index]+'</small>'
 if(answers.length===cards.length)return title+'<h3>Learning score · '+total+' / 100</h3>'+
   line('Loan forecasts',forecast+' / 25')+cards.map((c,i)=>
   '<details><summary>'+c.skill+' · '+marks[i]+' / '+c.weight+'</summary><p>'+c.prompt+'</p><p>You chose '+c.options[answers[i]]+'. '+c.why+'</p></details>').join('')
 const i=answers.length,c=cards[i]
 return title+'<h3>'+c.skill+' · '+(i+1)+' of 4</h3>'+
   line('Target',pct(r.previous.target)+' → '+pct(r.target))+line('Loan',pct(r.previous.loan)+' → '+pct(r.loan))+
   '<p>'+c.prompt+'</p>'+
   '<div class="learning-options">'+c.options.map((option,j)=>
   '<button onclick="answerLearning('+k+','+i+','+j+')">'+option+'</button>').join('')+'</div>'+
   '<p>Forecasts earned '+forecast+' / 25. These four questions are worth another 75 points. Your class grade stays the same.</p>'
}
function answerLearning(k,i,j){
 if(!allowed)return
 const a=archive[k]
 if(!a||i!==(a.answers?.length??0)||!Number.isInteger(j)||j<0||j>2)return
 const rows=attemptRows(a),c=learningCase(rows,a.from,a.learningSeed).cards[i]
 if(!c)return
 a.answers??=[]
 a.answers.push(j)
 persistPractice()
 const panel=get('learning')
 panel.innerHTML='<p><strong>'+(j===c.slot?'Correct · +'+c.weight:'Answer · '+c.options[c.slot])+'</strong> '+c.why+'</p>'+learningPanel(k,rows)
 get('coach').innerHTML=coaching(k,rows)
 panel.focus()
}

// One recommendation per run. Count observable misses, never infer intent
// from a policy vote, and exclude copied meetings and unanswered prompts.
function nextFocus(a,rows){
 const from=a.from??0,misses=new Map()
 function miss(key,detail){
   const previous=misses.get(key)
   misses.set(key,{...detail,count:(previous?.count??0)+1})
 }
 for(let n=from;n<rows.length;n++){
   const r=rows[n],p=r.previous
   if(r.forecast!==r.outcome){
     const margin=r.margin-p.margin,lag=(p.move??0)/2
     const driver=Math.abs(margin)>=Math.max(Math.abs(lag),Math.abs(r.move/2))&&margin?'margin':
       lag&&Math.abs(lag)>=Math.abs(r.move/2)?'lag':'rate'
     const [title,hint]={
       margin:['Bank margins','Compare the bank’s margin with the last one before you forecast the loan.'],
       lag:['Delayed rate changes','Carry half the previous rate move into the next quote.'],
       rate:['Rate transmission','Combine half of each rate move with the change in the bank’s margin.']
     }[driver]
     miss(driver,{n,title,hint,metric:'loan',evidence:'You chose “'+predict[r.forecast]+'.” The quote went from '+pct(p.loan)+' to '+pct(r.loan)+'. '+quoteReason(r)})
   }
   const answers=a.pulses?.[n]?.answers
   if(!answers)continue
   const horizon=1+n%2
   projection(r,horizon).forEach(({direction},i)=>{
     if(answers[i]===direction)return
     const hint=['Compare the combined effect of the rate and purchases with the prior policy.',
       'Check the horizon. Prices respond to earlier output changes.',
       'Check the horizon. Hiring follows output, and unemployment moves the opposite way.'][i]
     miss('macro'+i,{n,metric:i,title:indicators[i],hint,
       evidence:'At '+(horizon===1?'one quarter':'two quarters')+', you chose “'+directionsMacro[answers[i]]+'.” The model showed “'+directionsMacro[direction]+'” relative to keeping the previous policy.'})
   })
 }
 const recurring=[...misses.values()].sort((a,b)=>b.count-a.count||b.n-a.n)[0]
 if(recurring?.count>1)return recurring
 if(a.answers?.length){
   const {index:n,cards}=learningCase(rows,from,a.learningSeed)
   const i=a.answers.findIndex((answer,i)=>answer!==cards[i].slot)
   if(i>=0)return {n,title:cards[i].skill,evidence:cards[i].why,hint:[
     'Trace how the bank turns your policy into a loan quote.',
     'Compare the saver’s income with the company’s costs.',
     'Check how much room the shop has in its $7,000 budget.',
     'Separate the effect of rate changes from the bank’s margin.'
   ][i]}
 }
 if(recurring)return recurring
 const n=rows.length-1,r=rows[n],goal=a.reasons?.[n]?.goal
 return {n,title:'Explore a trade-off',evidence:rows.length-from===1?'Your loan forecast matched the quote.':'Your loan forecasts matched all '+(rows.length-from)+' quotes in this run.',
   hint:goal!=null?'You chose “'+policyGoals[goal].goal+'.” Try a different priority and compare the risks.':
     r.purchases!=null?'Keep the rate fixed and switch purchases. Compare the loan quote with savings income.':
     'Choose a priority and a competing risk. Compare the shop’s borrowing costs with the saver’s income.'}
}
function coaching(k,rows){
 const a=archive[k],f=nextFocus(a,rows)
 const retry=allowed&&!active&&!teaching?primary('Replay from '+dates[f.n],'guidedReplay('+k+')'):''
 let progress=''
 if(a.focus?.metric!=null){
   const {n,metric,title}=a.focus,r=rows[n],answer=a.pulses?.[n]?.answers?.[metric]
   const result=metric==='loan'?r.forecast===r.outcome:
     answer==null?null:answer===projection(r,1+n%2)[metric].direction
   if(result!==null)progress='<p><b>'+title+' · '+dates[n]+'</b> · '+(result?'Your forecast matched on replay.':'Your replay forecast still differs from the model.')+'</p>'
 }
 return progress+'<small>Next focus · '+dates[f.n]+(f.count>1?' · '+f.count+' misses':'')+'</small>'+
   '<h3>'+f.title+'</h3><p>'+f.evidence+'</p><p><b>Try this</b> · '+f.hint+'</p>'+retry
}
function guidedReplay(k){
 const a=archive[k]
 if(!allowed||teaching||pending||active||!a)return
 const focus=nextFocus(a,attemptRows(a))
 branch(k,focus.n,focus)
}

function review(k){
 const a=archive[k],{history:rows,state:last}=attemptModel(a).replay(a.votes)
 page(k?'Practice '+k:'Class submission',`<div class="dateline">${dates.at(-1)} · Classroom scenario</div>
 <h2 class="headline">${last.affordable?'New press gets the green light':'Printer puts expansion on hold'}</h2>
 ${districtReview(k,attemptModel(a),rows)}
 <section id="coach" aria-label="Personalized feedback">${coaching(k,rows)}</section>
 ${forecastReview(k,rows)}
 ${stressPanel(k,rows)}
 <section id="learning" data-review="${k}" tabindex="-1" aria-label="Practice debrief" aria-live="polite">${learningPanel(k,rows)}</section>
 ${reasonSummary(a,rows)}
 ${pulseSummary(a,rows)}
 ${neighborhoodReview(rows,attemptModel(a).neighborhood?.(rows))}
 ${attemptModel(a).markets?`<details class="market-history"><summary>Market reactions by meeting</summary>
 ${rows.map((r,i)=>`<details><summary>${dates[i]} · ${rate(r.target)}</summary>${spilloverPanel(attemptModel(a),rows.slice(0,i+1))}${marketTape(attemptModel(a),rows.slice(0,i+1))}</details>`).join('')}</details>`:''}
 ${outlook(k,rows)}
 <div class="split"><section>${graph(rows)}
 ${rows.map((r,i)=>line(dates[i],rate(r.target)+' / '+rate(actual[i]))).join('')}
 ${rounds.some(r=>r.qe)?'<p>In 2009 the Fed kept its target range at 0–0.25% and supported credit through securities purchases. The chart tracks rates only.</p>':''}
 <p>Both paths began at ${rate(opening.target)}. Each decision sets the starting point for the next one. The Fed line uses the top of the target range from December 2008.</p></section>
 <section><small>Loan forecasts · Full timeline</small>
 <p>The bank quoted the company annual interest of <strong>${cash(last.annualLoan)}</strong>. The retiree would earn <strong>${cash(last.annualSaving)}</strong> a year at the final rate.</p>
 ${rows.map((r,i)=>line(dates[i]+(rounds[i].liveBp?' · Live margin '+signed(rounds[i].liveBp,0)+' bp':''),(r.purchases==null?'':r.purchases?'Buy · ':'No buys · ')+predict[r.forecast]+' forecast · '+pct(r.loan)+' loan')).join('')}
 ${a.view==null?'':`<p>After the revision you were <b>${views[a.view].toLowerCase()}</b> about hiring. The new estimate referred to August, before your first vote.</p>`}
 </section></div>
 <details><summary>Assumptions and historical sources</summary><p>Fed targets and published releases are historical. Jobs figures use the first estimates published before each meeting. The fictional bank adds the assigned margin (${rows.map(r=>pct(r.margin)).join(', ')}) to the average of consecutive targets. The 2009 purchase effect is illustrative. Deposit rates cannot fall below zero. The model does not predict recessions.</p>
 <a href="https://www.federalreservehistory.org/essays/great-recession-of-200709" target="_blank" rel="noopener">Crisis timeline ↗</a> &nbsp; <a href="${bls}" target="_blank" rel="noopener">Payroll revision ↗</a> &nbsp; ${rounds.map((r,i)=>`<a target="_blank" rel="noopener" href="https://www.federalreserve.gov/newsevents/pressreleases/monetary${r.source}.htm">${dates[i]} ↗</a>`).join(' &nbsp; ')}</details>
 <div class="actions">${allowed&&active?primary('Continue practice','start()'):''}<button onclick="journal()">My decisions</button><button onclick="box.close()">Finish</button></div>`)
}
function branch(k,index=rounds.length>1?1:0,focus=null){
 if(active||!allowed||!archive[k]||!Number.isInteger(index)||!rounds[index])return
 active={stage:'meeting',from:index,focus,stress:!!archive[k].stress,votes:attemptModel(archive[k]).branch(archive[k].votes,rounds[index].id),view:index?archive[k].view:null};vote()
}
function journal(){
 if(!allowed&&!archive.length)return start()
 page('Session history',`<div class="dateline">${practiceRevision===null?'Practice lasts until reload':'Last 10 practice runs saved while active'}</div><h2 class="headline">My decisions</h2>
 ${archive.map((a,i)=>{
   const rows=attemptRows(a),result=forecastProgress(rows,a.from)
   return `<button class="entry" onclick="review(${i})"><span>${i?(a.stress?'Stress test ':'Practice ')+i+' · '+dates[a.from]:'Class submission'}</span><span>${result.points} / ${result.hits.length} correct · Best streak ${result.best}</span>${icon('out')}</button>`
 }).join('')||'<p>Complete your assigned meetings to compare your decisions with history.</p>'}
 <div class="actions">${entryAction()}</div>`)
}

// Outcome comparisons are ungraded. Only completed runs reveal revised US data.
function signed(value,places=2){
 const amount=Math.abs(value).toFixed(places)
 return (Number(amount)===0?'':value>0?'+':'−')+amount
}
const directionsMacro=['Lower','Same','Higher']
function projection(row,horizon){
 const d=macro.impulse(row,horizon)
 return [d.output,d.prices,d.unemployment].map((value,i)=>({
   direction:Math.sign(value)+1,value:signed(value,3)+(i?' pp':'%')
 }))
}
function pulseBody(row,n,entry){
 const horizon=1+n%2
 const heading='<small>Policy forecast · '+(horizon===1?'One quarter':'Two quarters')+' ahead</small>'
 const comparison=line('Policy rate',rate(row.previous.target)+' → '+rate(row.target))+
   (row.purchases==null?'':line('Purchases',(row.previous.purchases?'On':'Off')+' → '+(row.purchases?'On':'Off')))+
   '<p>Compared with keeping the previous policy, where will each indicator be? Hold both policies steady with identical shocks.</p>'
 if(!entry)return heading+comparison+`<form onsubmit="event.preventDefault();submitPulse(this,${n})">
   ${indicators.map((name,i)=>`<fieldset><legend>${name}</legend>${directionsMacro.map((label,j)=>`<label><input required type="radio" name="metric${i}" value="${j}"><span>${label}</span></label>`).join('')}</fieldset>`).join('')}
   <div class="pulse-actions"><button class="primary" type="submit">Check forecast</button>
   <button type="button" onclick="recordPulse(${n},null)">Skip &amp; reveal</button></div>
   <p>${practiceLabel()}</p></form>`
 const {answers}=entry
 const result=projection(row,horizon)
 const hits=result.filter((item,i)=>item.direction===answers?.[i]).length
 const explanation=result[0].direction===1?
   'The combined stance is unchanged.'+(row.purchases==null?'':' In this model, purchases have the same effect as a quarter-point cut.'):
   (result[0].direction===2?'Easier credit lifts spending.':'Tighter credit slows spending.')+
   ' Output moves first. Inflation follows output in the second quarter and unemployment moves the other way.'
 const spending=macro.spending(macro.impulse(row,horizon).output)
 return heading+comparison+(answers?'<strong>Practice · '+hits+' / 3 correct</strong>':'')+
   result.map(({direction,value},i)=>line(indicators[i]+(answers?' · You chose '+directionsMacro[answers[i]]:''),
    (answers?(direction===answers[i]?'✓ ':'× '):'')+directionsMacro[direction]+' · '+value)).join('')+
   '<p>'+explanation+'</p>'+line('Consumer spending',signed(spending.consumption,3)+'%')+
   line('Business investment',signed(spending.investment,3)+'%')+
   '<p>Model differences · pp = percentage points. Investment responds more strongly by design.</p>'
}
function policyPulse(row){
 const n=active.votes.length-1
 return '<section class="pulse" id="pulse" tabindex="-1" aria-live="polite">'+pulseBody(row,n,active.pulses?.[n])+(active.pulses?.[n]?revealedReason(row,n):'')+'</section>'
}
function submitPulse(form,n){
 const answers=indicators.map((_,i)=>form.elements.namedItem('metric'+i).value)
 if(answers.every(value=>value!==''))recordPulse(n,answers.map(Number))
}
function recordPulse(n,answers){
 if(!active||active.stage!=='effect'||n!==active.votes.length-1||active.pulses?.[n])return
 if(answers!==null&&(!Array.isArray(answers)||answers.length!==3||
   ![0,1,2].every(i=>[0,1,2].includes(answers[i]))))return
 const row=attemptRows(active)[n]
 active.pulses??={}
 active.pulses[n]={answers:answers?.slice()??null}
 persistPractice()
 const panel=get('pulse')
 panel.innerHTML=pulseBody(row,n,active.pulses[n])+revealedReason(row,n)
 panel.focus()
}
function pulseSummary(attempt,rows){
 const count=[0,0,0],log=[]
 rows.forEach((row,n)=>{
   const answers=attempt.pulses?.[n]?.answers
   if(!answers||n<(attempt.from??0))return
   const horizon=1+n%2
   const detail=projection(row,horizon).map(({direction,value},i)=>{
     if(direction===answers[i])count[i]++
     return line(indicators[i],directionsMacro[answers[i]]+' → '+directionsMacro[direction]+' ('+value+')')
   }).join('')
   log.push('<details><summary>'+dates[n]+' · '+horizon+'Q ahead</summary>'+detail+'</details>')
 })
 if(!log.length)return ''
 return '<section class="pulse-log"><small>Policy forecasts · Practice only</small>'+
   indicators.map((name,i)=>line(name,count[i]+' / '+log.length+' correct')).join('')+
   '<p>Your call → model difference from previous policy. Skipped meetings are excluded.</p>'+log.join('')+'</section>'
}
const indicators=['Real GDP','CPI inflation','Unemployment']
const outcomeNames=[...indicators,'Consumer spending','Business investment','GDP growth']
const dollars='Billions of chained 2017 dollars · annual rate'
const units=[dollars,'Year-over-year change in quarterly average CPI-U','Quarterly average of monthly unemployment rates',
 'Real personal consumption · '+dollars,'Real private nonresidential fixed investment · '+dollars,'Real GDP change from the previous quarter · not annualized']
const percentMetric=i=>i===1||i===2||i===5
const measure=(number,index)=>percentMetric(index)?number.toFixed(2)+'%':'$'+number.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'B'
function originalPath(){
 return macro.path(rounds,run(archive[0].votes))
}
function outlook(runIndex,rows){
 const points=macro.path(rounds,rows)
 return `<section class="outlook" aria-label="Economic comparison" data-run="${runIndex}">
  <div class="outlook-top"><h3>The economy under your policy</h3><small>Classroom model · Ungraded</small></div>
  ${runIndex?`<div class="practice-against" role="group" aria-label="Compare practice with">
    Compare with
    <button aria-pressed="true" onclick="compareWith(this)">Original submission</button>
    <button aria-pressed="false" onclick="compareWith(this)">History</button>
  </div>`:''}
  <div class="metric-buttons" role="group" aria-label="Economic indicators">${outcomeNames.map((name,i)=>`<button aria-pressed="${!i}" onclick="plotMetric(${i})">${name}</button>`).join('')}</div>
  ${rounds.some(r=>r.macroShock)?`<div class="shock-dates">${rounds.map((r,n)=>r.macroShock?`<button onclick="jumpQuarter('${r.id}')">${dates[n]} · ${eventName(r.macroShock)}</button>`:'').join('')}</div>`:''}
  <div id="metric-chart">${chartMarkup(points,0,points.length-1,runIndex?originalPath():null)}</div>
  <label class="period-slider">Quarter<input aria-label="Comparison quarter" aria-valuetext="${points.at(-1).label}" type="range" min="0" max="${points.length-1}" value="${points.length-1}" oninput="inspectQuarter()"></label>
  <details><summary>How the comparison works</summary>
  <p>These are revised US data. Your line adds an illustrative policy effect to that history. It cannot tell us whether you would have prevented a recession.</p>
  <p>The model compares your rate with the Fed’s, weighted by days. It treats active purchases as 0.25 percentage points of easing on either path. The final gap lasts through two more quarters. Bank-specific shocks affect the company only.</p>
  <p>One percentage point of easier policy for a quarter raises next quarter’s modeled GDP level by 0.22%. A 1% output gain raises inflation by 0.16 percentage points and lowers unemployment by 0.40 points one quarter later. GDP and inflation effects retain 60% each quarter. These are teaching assumptions.</p>
  ${rounds.some(r=>r.macroShock)?'<p>Shocks enter once in their meeting quarter and add together. Demand moves GDP, then prices and hiring. Direct inflation and unemployment shocks affect only their own indicator. Each direct shock retains 60% per quarter. Loan forecast scores are independent of these shocks.</p>':''}
  <p>For each 1% gap in GDP, the model assumes a 0.5% gap in spending and a 2% gap in investment, in the same direction. These are illustrative responses, not extra amounts added to GDP. Growth compares consecutive quarters on each path. For growth, shocks are measured first, then the effect of policy with those shocks in place.</p>
  <p>US data via FRED · <a href="https://fred.stlouisfed.org/series/GDPC1" target="_blank" rel="noopener">BEA real GDP ↗</a> · <a href="https://fred.stlouisfed.org/series/PCECC96" target="_blank" rel="noopener">BEA consumption ↗</a> · <a href="https://fred.stlouisfed.org/series/PNFIC1" target="_blank" rel="noopener">BEA investment ↗</a> · <a href="https://fred.stlouisfed.org/series/CPIAUCNS" target="_blank" rel="noopener">BLS CPI-U ↗</a> · <a href="https://fred.stlouisfed.org/series/UNRATE" target="_blank" rel="noopener">BLS unemployment ↗</a></p>
  </details>
 </section>`
}
function jumpQuarter(day){
 const date=new Date(day)
 const label=date.getUTCFullYear()+' Q'+(1+Math.floor(date.getUTCMonth()/3))
 const root=document.querySelector('.outlook')
 const points=macro.path(rounds,attemptRows(archive[+root.dataset.run]))
 root.querySelector('input').value=points.findIndex(p=>p.label===label)
 const event=rounds.find(r=>r.id===day).macroShock
 plotMetric(['demand','inflation','unemployment'].indexOf(event.kind))
}
function compareWith(button){
 button.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===button))
 inspectQuarter()
}
function outputTrend(rate){
 const rounded=Number(rate.toFixed(2))
 return rounded<0?'shrank':rounded>0?'grew':'was flat'
}
function readout(point,i,original){
 const trend=i===5?`<p class="attribution">Output ${outputTrend(point.model[i])} in ${original?'practice':'your model'} and ${outputTrend(original?original.model[i]:point.actual[i])} ${original?'in your original run':'historically'}.</p>`:''
 const delta=value=>percentMetric(i)?signed(value)+' pp':signed(value,1)+'B'
 if(original){
   const diff=point.model[i]-original.model[i]
   return `<div class="macro-values"><strong>${point.label}</strong><div>Practice<b>${measure(point.model[i],i)}</b></div><div>Original<b>${measure(original.model[i],i)}</b></div><div>Difference<b>${delta(diff)}</b></div></div>
   ${trend}<p class="attribution">Practice minus your original submission. Both runs use the same class shocks.</p>`
 }
 const direct=point.events.filter(e=>e.kind===['demand','inflation','unemployment','demand','demand'][i])
   .reduce((total,e)=>total+e.bp/100,0)*([point.actual[0]/100,1,1,point.actual[3]/200,point.actual[4]/50,0][i])
 const carried=point.imposed[i]-direct
 const breakdown=i!==5&&Math.abs(carried)>=(percentMetric(i)?0.005:0.05)?
   `<br>New shocks ${delta(direct)} · Earlier shocks ${delta(carried)}`:''
 const attribution=point.hasEvents?`<p class="attribution">Your policy <b>${delta(point.policy[i])}</b> · Class shocks <b>${delta(point.imposed[i])}</b>${breakdown}</p>`:''

 const diff=point.model[i]-point.actual[i]
 return `<div class="macro-values"><strong>${point.label}</strong><div>Model<b>${measure(point.model[i],i)}</b></div><div>Historical<b>${measure(point.actual[i],i)}</b></div><div>Difference<b>${delta(diff)}</b></div></div>${trend}${attribution}`
}
function chartMarkup(points,i,q,original=null){
 const series=points.map((p,n)=>({...p,reference:original?original[n].model:p.actual}))
 const values=series.flatMap(p=>[p.model[i],p.reference[i]])
 const tick=percentMetric(i)?0.5:i===4?25:100
 const low=Math.floor(Math.min(...values)/tick)*tick-tick/2
 const high=Math.ceil(Math.max(...values)/tick)*tick+tick/2
 const x=n=>84+590*n/(points.length-1)
 const y=v=>20+167*(high-v)/(high-low)
 const curve=(key,color,dash)=>`<polyline points="${series.map((p,n)=>x(n)+','+y(p[key][i])).join(' ')}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-width="3.5" stroke-dasharray="${dash}"/>`
 return `<div class="macro-units">${units[i]}${percentMetric(i)?" · pp = percentage points":""}</div>
 <div id="macro-readout" aria-live="polite">${readout(points[q],i,original?.[q])}</div>
 <svg viewBox="0 0 720 229" role="img" aria-label="${outcomeNames[i]}. Solid line for ${original?'practice':'your model'}, dashed line for ${original?'your original submission':'historical data'}. Use the quarter slider for exact values.">
 ${[high,(high+low)/2,low].map(v=>`<path d="M84 ${y(v)}H674" stroke="#bbb2a1"/><text x="75" y="${y(v)+6}" text-anchor="end">${percentMetric(i)?v.toFixed(2)+'%':Math.round(v).toLocaleString('en-US')}</text>`).join('')}
 ${points.map((p,n)=>n===0||n===points.length-1||(n%3===0&&points.length-1-n>1)?`<text x="${x(n)}" y="217" text-anchor="middle">${p.label}</text>`:'').join('')}
 ${i===5&&low<0&&high>0?`<path d="M84 ${y(0)}H674" stroke="#40392f" stroke-dasharray="2 4"/>`:''}
 ${curve('model','#a0331d','none')}${curve('reference','#185c68','7 5')}
 <g id="macro-marker">${marker(series[q],i,x(q),y)}</g></svg>`
}
function marker(point,i,x,y){
 return `<line x1="${x}" x2="${x}" y1="12" y2="194" stroke="#302e27" stroke-dasharray="3 4"/>
 <circle cx="${x}" cy="${y(point.model[i])}" r="6" fill="#a0331d"/><circle cx="${x}" cy="${y(point.reference[i])}" r="4" fill="#185c68" stroke="#fff"/>`
}
function plotMetric(i){
 const root=document.querySelector('.outlook')
 const buttons=root.querySelectorAll('.metric-buttons button')
 buttons.forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
 const points=macro.path(rounds,attemptRows(archive[+root.dataset.run]))
 const slider=root.querySelector("input")
 slider.setAttribute("aria-valuetext",points[+slider.value].label)
 const compare=root.querySelector('.practice-against button')?.getAttribute('aria-pressed')==='true'
 get("metric-chart").innerHTML=chartMarkup(points,i,+slider.value,compare?originalPath():null)
}
function inspectQuarter(){
 const buttons=[...document.querySelectorAll('.metric-buttons button')]
 plotMetric(buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true'))
}

