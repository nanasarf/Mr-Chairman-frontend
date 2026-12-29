// 2007 teaching model, version 1. Rates in basis points. Interest is annualized.
const economy=(()=>{
 const moves=Object.freeze([-50,-25,0,25])
 const opening={target:525,loan:725,margin:200,deposit:425}
 const rounds=[
  {id:'2007-09-18',date:'September 18',margin:225,actual:475,after:'news',
   title:'Set the rate.',scene:'A printer needs a new press. Its bank is adding a quarter point to its margin as credit tightens.'},
  {id:'2007-10-31',date:'October 31',margin:225,actual:450,
   title:'Stay the course?',scene:'The jobs revision suggests stronger hiring. The bank keeps its margin steady. Any remaining effect from September reaches the printer now.'},
  {id:'2007-12-11',date:'December 11',margin:250,actual:425,
   title:'One last vote.',scene:'The bank adds another quarter point to its margin. The printer needs a final quote. A retiree also depends on deposit interest.'}
 ]
 function advance(previous,round,decision,index){
   const {move,forecast,meeting,concern}=decision
   if(!moves.includes(move)||![0,1,2].includes(forecast))throw Error('Invalid choice')
   // Pure rate projections can omit meeting metadata. Saved ballots must be ordered.
   if(meeting!==undefined && (meeting!==index+1 ||
      (index===0 ? concern!=null : ![0,1,2].includes(concern)) ||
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
})()
