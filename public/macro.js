// US historical observations via FRED. Index 0 = 2007 Q2 (April for monthly series).
// Real GDP in billions of chained 2017 dollars, seasonally adjusted annual rate.
// CPI-U is unadjusted and begins 12 months earlier for the year-over-year change.
const macro = (()=>{
  const gdp=[16713.314,16809.587,16915.191,16843.003,16943.291,16854.295,16485.35,16298.262,16269.145,16326.281,16502.754,16582.71,16743.162,16872.266,16960.864]
  const jobless=[4.5,4.4,4.6,4.7,4.6,4.7,4.7,4.7,5,5,4.9,5.1,5,5.4,5.6,5.8,6.1,6.1,6.5,6.8,7.3,7.8,8.3,8.7,9,9.4,9.5,9.5,9.6,9.8,10,9.9,9.9,9.8,9.8,9.9,9.9,9.6,9.4,9.4,9.5,9.5,9.4,9.8,9.3]
  const cpi=[201.5,202.5,202.9,203.5,203.9,202.9,201.8,201.5,201.8,202.416,203.499,205.352,206.686,207.949,208.352,208.299,207.917,208.49,208.936,210.177,210.036,211.08,211.693,213.528,214.823,216.632,218.815,219.964,219.086,218.783,216.573,212.425,210.228,211.143,212.193,212.709,213.24,213.856,215.693,215.351,215.834,215.969,216.177,216.33,215.949,216.687,216.741,217.631,218.009,218.178,217.965,218.011,218.312,218.439,218.711,218.803,219.179]
  const mean=(a,i)=>(a[i]+a[i+1]+a[i+2])/3
  const start=q=>Date.UTC(2007,3+3*q,1)
  const label=q=>new Date(start(q)).getUTCFullYear()+' Q'+((q+1)%4+1)
  const history=gdp.map((output,q)=>[output,100*(mean(cpi,3*q+12)/mean(cpi,3*q)-1),mean(jobless,3*q)])
  const quarter=date=>Math.floor((date.getUTCFullYear()-2007)*4+date.getUTCMonth()/3)-1

  // Illustrative deviations, not estimated coefficients. A positive spread
  // means easier credit. GDP moves first, prices and employment follow.
  const initial={output:0,prices:0,unemployment:0}
  function step(prev,spread){
    return {
      output:0.6*prev.output+0.22*spread,
      prices:0.6*prev.prices+0.16*prev.output,
      unemployment:-0.4*prev.output
    }
  }
  const stance=(target,buy)=>target-(buy?25:0)
  function impulse(row,horizon=2){
    if(horizon!==1&&horizon!==2)throw Error("Invalid forecast horizon")
    const gap=(stance(row.previous.target,row.previous.purchases)-stance(row.target,row.purchases))/100
    const first=step(initial,gap)
    return horizon===1?first:step(first,gap)
  }
  function path(rounds,rows){
    if(!rows.length||rows.length>rounds.length)throw Error('Missing policy history')
    const votes=rows.map((row,i)=>{
      const r=rounds[i]
      return {day:Date.parse(r.id),event:r.macroShock,gap:(stance(r.actual,r.qe)-stance(row.target,row.purchases))/100}
    })
    const first=quarter(new Date(votes[0].day)),last=quarter(new Date(votes.at(-1).day))
    if(first<1||last+3>=history.length)throw Error('Outside historical series')
    const result=[]
    // Track imposed shocks separately so the review can isolate student policy.
    let state=initial,external=initial,labor=0
    const hasEvents=votes.some(v=>v.event)
    for(let q=first-1;q<=last+3;q++){
      const actual=history[q]
      const events=[]
      for(const {day,event} of votes){
        if(!event||day<start(q)||day>=start(q+1))continue
        events.push(event)
        const amount=event.bp/100
        if(event.kind==='unemployment')labor+=amount
        if(event.kind==='demand')external={...external,output:external.output+amount}
        if(event.kind==='inflation')external={...external,prices:external.prices+amount}
      }
      const policy=[actual[0]*state.output/100,state.prices,state.unemployment]
      const imposed=[actual[0]*external.output/100,external.prices,external.unemployment+labor]
      const model=actual.map((value,i)=>value+policy[i]+imposed[i])
      result.push({label:label(q),actual,model,policy,imposed,events,hasEvents})
      external=step(external,0)
      labor*=0.6
      // Weight by days, so two votes eight days apart do not each count as a quarter.
      let spread=0
      for(const [i,vote] of votes.entries()){
        const end=Math.min(start(q+1),votes[i+1]?.day??start(last+3))
        const days=Math.max(0,end-Math.max(start(q),vote.day))
        spread+=vote.gap*days/(start(q+1)-start(q))
      }
      state=step(state,spread)
    }
    return result
  }
  return {path,impulse}
})()
