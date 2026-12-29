// A scenario supplies ordered rounds, an opening state, and a pure transition.
// State, rounds and decisions are plain data. Only confirmed decisions enter replay.
function createSimulation({id,version,rounds,opening,advance}){
  function freeze(value){
    if(value && typeof value==='object' && !Object.isFrozen(value)){
      Object.values(value).forEach(freeze)
      Object.freeze(value)
    }
    return value
  }
  if(!id || !Number.isInteger(version) || version<1 || typeof advance!=='function' ||
     !Array.isArray(rounds) || !rounds.length || rounds.some(r=>!r?.id) ||
     new Set(rounds.map(r=>r.id)).size!==rounds.length) throw Error('Invalid scenario')
  const plan=freeze(rounds)
  const initial=freeze(opening)

  function replay(decisions){
    if(!Array.isArray(decisions) || decisions.length>plan.length)throw Error('Invalid timeline')
    const history=[]
    let state=initial,points=0
    for(const [index,decision] of decisions.entries()){
      const round=plan[index]
      const result=advance(state,round,decision,index)
      if(!result?.state || !Number.isFinite(result.points))throw Error('Invalid transition')
      state=freeze(result.state)
      points+=result.points
      history.push(state)
    }
    const next=plan[history.length]??null
    return freeze({id,version,history,state,next,complete:!next,points,score:next?null:points})
  }

  function branch(decisions,roundId){
    const index=plan.findIndex(r=>r.id===roundId)
    if(index<0 || !Array.isArray(decisions) || index>=decisions.length)throw Error('Unknown checkpoint')
    replay(decisions)
    return structuredClone(decisions.slice(0,index))
  }
  return Object.freeze({id,version,rounds:plan,opening:initial,replay,branch})
}
