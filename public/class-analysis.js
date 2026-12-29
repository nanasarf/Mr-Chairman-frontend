// Run the same scripts as the student episode off the gradebook's UI thread.
importScripts('simulation.js','economy.js','macro.js')

function analyzeClass({rules,live,macroShocks,votes,scores={}}){
  const scenario=creditModel(rules,live,macroShocks)
  const meetings=scenario.rounds.map(r=>({
    date:r.date,fed:r.actual,count:0,cut:0,hold:0,raise:0,buys:r.qe?0:null,hits:0,target:0
  }))
  const ballots=new Map()
  for(const vote of votes){
    if(!ballots.has(vote.student))ballots.set(vote.student,[])
    ballots.get(vote.student).push(vote)
  }
  const runs=[]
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
    replay.history.forEach((state,i)=>{
      const m=meetings[i]
      m.count++
      m[state.move<0?'cut':state.move>0?'raise':'hold']++
      if(state.purchases)m.buys++
      m.hits+=Number(state.forecast===state.outcome)
      m.target+=state.target
    })
    if(!replay.complete)continue
    // The gradebook remains authoritative. Don't mix mismatched replays into the comparison.
    if(scores[id]!==replay.score){skipped++;continue}
    runs.push({id,score:scores[id],path:macro.path(scenario.rounds,replay.history)})
  }
  for(const m of meetings)if(m.count)m.target/=m.count
  const average=values=>values.reduce((a,b)=>a+b,0)/values.length
  const quarters=runs.length?runs[0].path.map((point,q)=>({
    label:point.label,actual:point.actual,imposed:point.imposed,
    metrics:point.model.map((_,i)=>{
      const values=runs.map(run=>run.path[q].model[i])
      return {mean:average(values),low:Math.min(...values),high:Math.max(...values),
        policy:average(runs.map(run=>run.path[q].policy[i]))}
    })
  })):[]
  return {meetings,quarters,skipped,score:runs.length?average(runs.map(r=>r.score)):null,
    students:runs.map(r=>({id:r.id,values:r.path.map(p=>p.model)}))}
}

self.onmessage=({data})=>self.postMessage(analyzeClass(data))
