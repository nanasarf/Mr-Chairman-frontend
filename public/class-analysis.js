// Run the same scripts as the student episode off the gradebook's UI thread.
importScripts('simulation.js','economy.js','macro.js')

function analyzeClass({rules,live,macroShocks,votes,scores={}}){
  const scenario=creditModel(rules,live,macroShocks)
  const meetings=scenario.rounds.map(r=>({
    date:r.date,fed:r.actual,count:0,cut:0,hold:0,raise:0,buys:r.qe?0:null,hits:0,target:0,
    reactions:{financed:0,shifts:0,spent:0,saved:0,cafeSales:0,stockReturn:0,bondYield:0,
      governmentCount:0,support:0,tradeCount:0,netTrade:0}
  }))
  const groups=meetings.map(()=>new Map())
  const ballots=new Map()
  for(const vote of votes){
    if(!ballots.has(vote.student))ballots.set(vote.student,[])
    ballots.get(vote.student).push(vote)
  }
  const runs=[],participants=[]
  let skipped=0
  for(const [id,choices] of ballots){
    choices.sort((a,b)=>a.meeting-b.meeting)
    let replay
    try{
      replay=scenario.replay(choices)
    }catch{
      skipped++
      continue
    }
    if(replay.complete&&scores[id]!==replay.score){skipped++;continue}
    const neighborhood=scenario.neighborhood(replay.history)
    const markets=scenario.markets.path(replay.history)
    const spillovers=scenario.spillovers.path(replay.history)
    const individual=[]
    replay.history.forEach((state,i)=>{
      const m=meetings[i]
      m.count++
      m[state.move<0?'cut':state.move>0?'raise':'hold']++
      if(state.purchases)m.buys++
      m.hits+=Number(state.forecast===state.outcome)
      m.target+=state.target
      const r=m.reactions,local=neighborhood[i],market=markets[i],spill=spillovers[i]
      const reaction={financed:Number(state.affordable),shifts:Number(local.shift),
        spent:local.cafe.spent,saved:local.cafe.saved,cafeSales:local.cafe.sales,
        stockReturn:market.change,bondYield:market.yieldBp,governmentCount:Number(!!spill),
        support:spill?.support??0,tradeCount:Number(!!spill?.trade),netTrade:spill?.net??0}
      for(const key of Object.keys(reaction))r[key]+=reaction[key]
      individual.push({target:state.target,correct:state.forecast===state.outcome,reactions:reaction})
      // Group by the actual transmission path. Equal votes can have different outcomes.
      const margin=state.margin-state.previous.margin
      const policy=state.loan-state.previous.loan-margin
      const key=[state.move,policy,margin].join('/')
      const cases=groups[i]
      if(!cases.has(key))cases.set(key,{move:state.move,policy,margin,outcome:state.outcome,
        forecasts:[0,0,0],misses:0,count:0})
      const sample=cases.get(key)
      sample.forecasts[state.forecast]++
      sample.count++
      if(state.forecast!==state.outcome)sample.misses++
    })
    participants.push({id,complete:replay.complete,score:replay.complete?scores[id]:null,meetings:individual})
    if(!replay.complete)continue
    // The gradebook remains authoritative. Don't mix mismatched replays into the comparison.

    runs.push({id,score:scores[id],path:macro.path(scenario.rounds,replay.history)})
  }
  meetings.forEach((m,i)=>{
    if(m.count)m.target/=m.count
    if(m.count)for(const key of ['spent','saved','cafeSales','stockReturn','bondYield'])m.reactions[key]/=m.count
    if(m.reactions.governmentCount)m.reactions.support/=m.reactions.governmentCount
    if(m.reactions.tradeCount)m.reactions.netTrade/=m.reactions.tradeCount
    m.cases=Array.from(groups[i].values()).sort((a,b)=>
      b.misses-a.misses||b.count-a.count||a.move-b.move||a.policy-b.policy||a.margin-b.margin)
  })
  const average=values=>values.reduce((a,b)=>a+b,0)/values.length
  const quarters=runs.length?runs[0].path.map((point,q)=>({
    label:point.label,actual:point.actual,imposed:point.imposed,
    metrics:point.model.map((_,i)=>{
      const values=runs.map(run=>run.path[q].model[i])
      return {mean:average(values),low:Math.min(...values),high:Math.max(...values),
        policy:average(runs.map(run=>run.path[q].policy[i]))}
    })
  })):[]
  return {meetings,quarters,participants,skipped,score:runs.length?average(runs.map(r=>r.score)):null,
    students:runs.map(r=>({id:r.id,values:r.path.map(p=>p.model)}))}
}

self.onmessage=({data})=>self.postMessage(analyzeClass(data))

