// Rates and fictional lending margins in basis points. After December 2008
// the comparison series uses the upper bound of the federal funds range.
const calendar=[
 ['2007-09-18',1,'Housing cracks',475,225,'Riverside Printing Company plans to finance a new production press, but its lender is reassessing credit risk as the housing market weakens. Set monetary policy while weighing investment and employment against inflation risk.'],
 ['2007-10-31',1,'A second look',450,225,'Revised employment data suggest stronger hiring than initially reported. Assess whether this changes your policy judgment while the previous rate decision continues to pass through to commercial borrowing costs.'],
 ['2007-12-11',2,'Credit tightens',425,250,'The lender increases its credit risk premium, raising the cost of financing Riverside Printing Company’s equipment investment. Consider how monetary easing would affect the company, while reducing interest income for deposit-dependent households.'],
 ['2008-01-22',2,'An emergency call',350,300,'The economic outlook has deteriorated before the scheduled policy meeting. Riverside Printing Company must renew its credit line within a week; weigh the case for an emergency rate reduction against the limits of monetary transmission.'],
 ['2008-01-30',2,'Eight days later',300,325,'Credit standards continue to tighten while the previous policy decision is still passing through to borrowing rates. Distinguish a lower policy target from an immediate improvement in firms’ access to finance.'],
 ['2008-03-18',3,'Bear Stearns',225,425,'JPMorgan has agreed to acquire Bear Stearns, intensifying concern about counterparty risk. Riverside Printing Company’s lender raises its risk premium; assess whether a policy rate reduction can offset that tightening.'],
 ['2008-04-30',3,'A costly pause',200,400,'Weak expenditure and rising energy prices create a conflict between output stabilization and inflation control. Riverside Printing Company faces higher delivery costs, so cheaper credit would address only part of its operating pressure.'],
 ['2008-09-16',4,'After Lehman',200,500,'Lehman Brothers filed for bankruptcy yesterday, and the company’s lender demands a larger credit risk premium. Weigh financial instability and weakening activity against the continuing inflation concern.'],
 ['2008-10-08',5,'A coordinated response',150,575,'Central banks are consulting across borders as customers postpone orders and bank lending margins widen. Consider whether coordinated monetary easing can support investment when private credit conditions are tightening.'],
 ['2008-10-29',5,'Orders dry up',100,600,'Households are reducing consumption, weakening demand for Riverside Printing Company’s output. Evaluate the distinction between making equipment investment affordable and giving the company sufficient orders to expand production.'],
 ['2008-12-16',6,'The lower bound',25,575,'Production and employment are contracting as the policy target approaches its effective lower bound. The lowest setting represents the upper bound of the 0–0.25% target range; assess the remaining scope for conventional monetary policy.'],
 ['2009-03-18',7,'Beyond rate cuts',25,525,'With the policy rate at its lower bound, the Federal Reserve can purchase longer-term securities to ease financial conditions. Evaluate asset purchases alongside your rate decision and forecast their effect on the company’s borrowing cost.'],
 ['2009-06-24',7,'Signs of stability',25,450,'The contraction appears to be moderating and the lender is reducing its credit premium. Assess whether continued asset purchases remain justified while distinguishing early stabilization from a sustained recovery.'],
 ['2009-12-16',8,'A fragile recovery',25,375,'Economic activity is improving, but employers remain reluctant to hire. Riverside Printing Company is reconsidering its equipment investment; evaluate how financing conditions and expected demand influence the decision.']
].map(([id,chapter,title,actual,margin,scene],i)=>({
 id,chapter,title,actual,margin,scene,qe:i>=11,
 fiscal:id>='2008-09-16',trade:id>='2008-10-08',
 date:new Date(id+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}),
 source:id.replaceAll('-','')+(['2008-01-22','2008-12-16'].includes(id)?'b':'a')
}))

// Fictional, deterministic bank responses for a separate practice replay.
// No future votes, historical outcomes or random draws enter the trigger.
function bankEvent(previous,round,index){
 if(round.shock||round.macroShock||previous.event)return null
 if(index===0)return {title:'Funding freeze',bp:50,story:'The bank loses a short-term funding source and passes the extra cost on to borrowers.'}
 if(previous.purchases&&!previous.previous.purchases)
   return {title:'Investors return',bp:-25,story:'After your purchases, investors bid for bank debt. Cheaper funding reaches the shop.'}
 if(previous.move<=-50)
   return {title:'Refinancing rush',bp:50,story:'Your large cut brings a wave of applications. The bank raises its margin to ration credit.'}
 if(previous.move>0)
   return {title:'Repayment worries',bp:25,story:'After your rate increase, the bank expects more late payments and charges a larger risk premium.'}
 if(!previous.affordable)
   return {title:'A rival steps in',bp:-50,story:'The last quote exceeded the shop’s budget. A rival offers financing and the bank cuts its margin to keep the account.'}
 return {title:'A stronger application',bp:-25,story:'The last quote fit the shop’s budget. The bank accepts the press as collateral and trims its margin.'}
}
function canStress(rounds){
 return rounds.some((round,i)=>(i>0||rounds.length===1)&&!round.shock&&!round.macroShock)
}

// Fictional neighborhood orders per meeting, not national estimates. Rebuild
// from the ballot chain so previews, retries and branches cannot share state.
// One illustrative household and café week per meeting, not the elapsed time
// between meetings. Last round's work and equipment affect this week's sales.
function cafeWeek(row,round,prior){
 const last=prior?.cafe
 const shock=kind=>round.macroShock?.kind===kind?Math.sign(round.macroShock.bp):0
 const wages=20*Number(!!prior?.shift)+20*Number(!!last?.helper)
 const budget=80+wages
 const reserve=20+(row.deposit>=300?15:0)+10*shock('unemployment')
 const price=(last?.nextPrice??6)+shock('inflation')
 const seats=last?.expanded?14:10
 const other=2+shock('demand')
 const wanted=Math.floor((budget-reserve)/price)
 const meals=Math.min(wanted,seats-other)
 const spent=meals*price
 const sales=meals+other
 const full=sales===seats
 const ready=!last?.expanded&&full&&!!last?.full
 const invest=ready&&row.affordable
 const nextPrice=Math.max(5,Math.min(8,price+(full?1:sales<=seats*.7?-1:0)))
 return {wages,budget,reserve,price,seats,other,wanted,meals,spent,saved:budget-spent,
   sales,full,helper:sales>=10,ready,invest,expanded:invest||!!last?.expanded,nextPrice}
}

function localOrders(row,round,prior){
 const streak=row.affordable?(prior?.streak??0)+1:0
 const saver=row.annualSaving>=1000?1:0
 const workers=prior?.shift?1:0
 const repeat=streak>=2?1:0
 const demand=round.macroShock?.kind==='demand'?Math.sign(round.macroShock.bp):0
 const orders=1+saver+workers+repeat+demand
 return {streak,saver,workers,repeat,demand,orders,cafe:cafeWeek(row,round,prior),shift:row.affordable&&orders>=2}
}

// Scenario-owned relationships. A consumer only sees links whose endpoints
// participate in this meeting. Rates are basis points, cash is annual dollars.
function creditReactions(row,round,final){
 const p=row.previous
 const nodes=[
  {id:'bank',from:'policy',label:'Bank',unit:'rate',value:row.loan,change:row.loan-p.loan,
   margin:row.margin-p.margin,carry:(p.move??0)/2,pass:row.move/2,
   shock:round.shock||row.event?.bp||0,purchases:row.purchases},
  {id:'shop',from:'bank',label:'Print shop',unit:'cash',value:row.annualLoan,
   change:row.annualLoan-p.loan*10,room:7000-row.annualLoan,final},
  {id:'saver',from:'bank',label:'Retiree',unit:'cash',value:row.annualSaving,
   change:row.annualSaving-p.deposit*5,deposit:row.deposit}
 ]
 return {actor:{id:'policy',label:'Your rate',value:row.target,change:row.move,unit:'rate'},nodes}
}

// Fictional prices, never historical returns. Only the student's own prior
// vote informs the expected move. Clip to the available policy range.
function marketDesk(moves,rounds,opening){
 function expected(rows){
   const prev=rows.at(-1)??opening
   const allowed=moves.filter(m=>prev.target+m>=25)
   const drift=rows.length?prev.move/2:0
   return Math.min(Math.max(drift,Math.min(...allowed)),Math.max(...allowed))
 }
 const bond=y=>100/(1+y/10000)**2
 function path(rows){
   const tape=[]
   for(const [i,r] of rows.entries()){
     const prior=tape.at(-1),p=r.previous,event=rounds[i].macroShock
     const forecast=expected(rows.slice(0,i))
     const surprise=r.move-forecast
     const purchases=25*(Number(!!r.purchases)-Number(!!p.purchases))
     const before=p.target+forecast+50-(p.purchases?25:0)
     const yieldBp=before+surprise-purchases
     // Strip out purchase support so it isn't counted twice.
     const premium=r.margin+(r.purchases?25:0)
     const risk=premium-(p.margin+(p.purchases?25:0))
     const demand=event?.kind==='demand'?event.bp:0
     const policyReturn=-2*(yieldBp-before)/100
     const riskReturn=-1.5*risk/100
     const demandReturn=demand/100
     const change=policyReturn+riskReturn+demandReturn
     const stocks=(prior?.stocks??100)*(1+change/100)
     tape.push({forecast,surprise,purchases,before,yieldBp,price:bond(yieldBp),prePrice:bond(before),
       premium,risk,policyReturn,riskReturn,demandReturn,change,stocks})
   }
   return tape
 }
 return Object.freeze({expected,path})
}

// An ungraded two-economy illustration. All indices reset at 100 for a new
// assignment. Only observed votes, shocks and prior simulated flows enter it.
function spilloverDesk(rounds,markets){
 function path(rows){
   const tape=markets.path(rows),result=[]
   for(const [i,r] of rows.entries()){
     const round=rounds[i],prior=result.at(-1)
     if(!round.fiscal){result.push(null);continue}
     const {premium,purchases}=tape[i]
     const event=round.macroShock
     const shock=k=>event?.kind===k?event.bp/100:0
     const policy=-(r.move-purchases)/100
     const stress=Math.max(0,(premium-400)/100)
     const carry=((prior?.demand??100)-100)*.5
     const privateGap=carry+policy-stress+shock('demand')-shock('unemployment')
     // A shortfall triggers purchases and tax relief. Part of relief is saved.
     const relief=Math.min(2,Math.max(0,-privateGap))
     const spending=.5*relief,taxCut=.25*relief
     const support=spending+.8*taxCut
     const domestic=100+privateGap+support
     let trade=null,net=0
     if(round.trade){
       const last=prior?.trade
       // Our imports are the partner's exports. Its response arrives one
       // meeting later, so there is no circular dependence on today's vote.
       const foreignGap=.5*((last?.imports??100)-100)
       const foreignMove=foreignGap<-.25?-25:foreignGap>.25?25:0
       const foreignDemand=100+foreignGap-foreignMove/100
       const dollar=100+.6*((last?.dollar??100)-100)+(r.move-purchases-foreignMove)/100
       const exports=foreignDemand-.8*(dollar-100)
       const imports=domestic+.6*(dollar-100)
       net=.15*(exports-imports)
       trade={foreignGap,foreignMove,foreignDemand,dollar,exports,imports}
     }
     result.push({policy,stress,carry,privateGap,spending,taxCut,support,domestic,trade,net,
       demand:domestic+net})
   }
   return result
 }
 return Object.freeze({path})
}

function creditModel({first=1,last=3,policy=15,shockMeeting=0,shockBp=0}={},live={},macroShocks={}){
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last>calendar.length||last<first||
    ![31,15,14,7,6,12].includes(policy)||![-50,-25,0,25,50].includes(shockBp)||
    (shockBp ? !Number.isInteger(shockMeeting)||shockMeeting<first||shockMeeting>last : shockMeeting!==0))
   throw Error('Invalid assignment')
 const moves=Object.freeze([-75,-50,-25,0,25].filter((_,i)=>policy & [16,1,2,4,8][i]))
 let opening={target:525,loan:725,margin:200,deposit:425}
 for(const r of calendar.slice(0,first-1)){
   const margin=r.margin-(r.qe?25:0)
   opening={target:r.actual,move:r.actual-opening.target,deposit:Math.max(0,r.actual-100),
     loan:(opening.target+r.actual)/2+margin,margin,purchases:r.qe||null}
 }
 const rounds=calendar.slice(first-1,last).map((r,i)=>{
   const liveBp=live[i+1]??0
   if(![-50,-25,0,25,50].includes(liveBp)||(liveBp&&first+i===shockMeeting))throw Error('Invalid live shock')
   const shock=first+i===shockMeeting?shockBp:liveBp
   const macroShock=macroShocks[i+1]??null
   if(macroShock&&(shock||!['inflation','unemployment','demand'].includes(macroShock.kind)||
      ![-50,-25,25,50].includes(macroShock.bp)))throw Error('Invalid economic shock')
   return {...r,shock,liveBp,macroShock,margin:r.margin+shock,after:first+i===1 && last>1?'news':'effect'}
 })
 function advance(previous,round,decision,index,event=null){
   const {move,forecast,meeting,concern,purchases}=decision
   const target=previous.target+move
   if(!moves.includes(move)||target<25||![0,1,2].includes(forecast)||
      (round.qe?typeof purchases!=='boolean':purchases!=null))throw Error('Invalid choice')
   if(meeting!==undefined && (meeting!==index+1 ||
      (first!==1||index===0 ? concern!=null : ![0,1,2].includes(concern)) ||
      (index>1 && previous.concern!==concern)))throw Error('Invalid ballot')
   const margin=round.margin+(event?.bp??0)-(purchases?25:0)
   const loan=(target+previous.target)/2+margin
   const deposit=Math.max(0,target-100)
   const annualLoan=loan*10,annualSaving=deposit*5
   const outcome=Math.sign(loan-previous.loan)+1
   const state={target,margin,loan,deposit,annualLoan,annualSaving,outcome,forecast,move,concern,purchases,
     previous,...(event?{event}:{}),affordable:annualLoan<=7000}
   return {state,points:Number(outcome===forecast)}
 }
 // Keep neighborhood behavior out of the canonical, graded credit history.
 function neighborhood(rows){
   const timeline=[]
   for(const row of rows)timeline.push(localOrders(row,rounds[timeline.length],timeline.at(-1)))
   return timeline
 }
 const engine=createSimulation({id:'2007',version:last>3||policy===31?2:1,opening,rounds,advance})
 function eventAt(previous,index){
   if(!rounds[index]||(!index&&rounds.length>1))return null
   return bankEvent(previous,rounds[index],index)
 }
 const practice=createSimulation({id:'bank-stress',version:1,opening,rounds,
   advance:(previous,round,decision,index)=>advance(previous,round,decision,index,eventAt(previous,index))})
 const markets=marketDesk(moves,rounds,opening)
 const spillovers=spilloverDesk(rounds,markets)
 const stress=Object.freeze({...practice,reactions:creditReactions,spillovers,markets,neighborhood,moves,eventAt,run:decisions=>practice.replay(decisions).history})
 return Object.freeze({...engine,reactions:creditReactions,spillovers,markets,neighborhood,stress,moves,dates:rounds.map(r=>r.date),actual:rounds.map(r=>r.actual),
   run:decisions=>engine.replay(decisions).history})
}
const assignmentRules=typeof location==='undefined'||!location.search?{}:
  Object.fromEntries(Array.from(new URLSearchParams(location.search),([key,value])=>[key,Number(value)]))
let economy=creditModel(assignmentRules)
