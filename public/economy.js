// 2007 teaching model, version 1. Rates in basis points. Interest is annualized.
function creditModel({first=1,last=3,policy=15,shockMeeting=0,shockBp=0}={}){
 if(![1,2,3].includes(first)||![1,2,3].includes(last)||last<first||
    ![15,14,7,6,12].includes(policy)||![-50,-25,0,25,50].includes(shockBp)||
    (shockBp ? !Number.isInteger(shockMeeting)||shockMeeting<first||shockMeeting>last : shockMeeting!==0))
   throw Error('Invalid assignment')
 const moves=Object.freeze([-50,-25,0,25].filter((_,i)=>policy & (1<<i)))
 const opening=[
   {target:525,loan:725,margin:200,deposit:425},
   {target:475,loan:725,margin:225,deposit:375,move:-50},
   {target:450,loan:687.5,margin:225,deposit:350,move:-25}
 ][first-1]
 const rounds=[
  {id:'2007-09-18',date:'September 18',margin:225,actual:475,
   scene:'A printer needs a loan for a new press. The bank is reconsidering its terms.'},
  {id:'2007-10-31',date:'October 31',margin:225,actual:450,
   scene:'The revised jobs estimate suggests stronger hiring. September’s decision can still affect the printer’s quote.'},
  {id:'2007-12-11',date:'December 11',margin:250,actual:425,
   scene:'The printer needs a final quote. A retiree also depends on deposit interest.'}
 ].slice(first-1,last).map((r,i)=>{
   const shock=first+i===shockMeeting?shockBp:0
   return {...r,shock,margin:r.margin+shock,
     title:i===0?'Set the rate.':i===last-first?'One last vote.':'Stay the course?',
     after:first+i===1 && last>1?'news':'effect'}
 })
 function advance(previous,round,decision,index){
   const {move,forecast,meeting,concern}=decision
   if(!moves.includes(move)||![0,1,2].includes(forecast))throw Error('Invalid choice')
   // Pure rate projections can omit meeting metadata. Saved ballots must be ordered.
   if(meeting!==undefined && (meeting!==index+1 ||
      (first!==1||index===0 ? concern!=null : ![0,1,2].includes(concern)) ||
      (index>1 && previous.concern!==concern)))throw Error('Invalid ballot')
   const target=previous.target+move
   const margin=round.margin
   const loan=(target+previous.target)/2+margin
   const deposit=target-100
   const annualLoan=loan*10,annualSaving=deposit*5
   const outcome=Math.sign(loan-previous.loan)+1
   return {state:{target,margin,loan,deposit,annualLoan,annualSaving,outcome,forecast,move,concern,
     previous,affordable:annualLoan<=7000},points:Number(outcome===forecast)}
 }
 const engine=createSimulation({id:'2007',version:1,opening,rounds,advance})
 return Object.freeze({...engine,moves,dates:rounds.map(r=>r.date),actual:rounds.map(r=>r.actual),
   run:decisions=>engine.replay(decisions).history})
}
const economy=creditModel(typeof location==='undefined'||!location.search?{}:
  Object.fromEntries(Array.from(new URLSearchParams(location.search),([key,value])=>[key,Number(value)])))
