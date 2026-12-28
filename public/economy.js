// Teaching scenario v1. Rates are in basis points. All dollar amounts are annualized.
const economy=(()=>{
 const moves=[-50,-25,0,25],margins=[225,225,250],actual=[475,450,425],dates=['September 18','October 31','December 11']
 const opening={target:525,loan:725,margin:200,deposit:425}
 function run(decisions){
  if(!Array.isArray(decisions)||decisions.length>3)throw Error('Invalid timeline')
  let previous=opening
  return decisions.map(({move,forecast},i)=>{
   if(!moves.includes(move)||![0,1,2].includes(forecast))throw Error('Invalid choice')
   const target=previous.target+move
   const margin=margins[i]
   // Half the change affects this quote. The balance arrives next meeting.
   const loan=(target+previous.target)/2+margin
   const deposit=target-100
   const annualLoan=loan*10,annualSaving=deposit*5
   const outcome=Math.sign(loan-previous.loan)+1
   const row={target,margin,loan,deposit,annualLoan,annualSaving,outcome,forecast,move,previous,affordable:annualLoan<=7000}
   previous=row
   return row
  })
 }
 return {moves,margins,actual,dates,opening,run}
})()
if(typeof module!=='undefined')module.exports=economy
