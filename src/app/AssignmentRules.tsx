export const defaults={first:1,last:3,policy:15,shockMeeting:0,shockBp:0};
export type Rules=typeof defaults;
const policies=new Map([
  [31,'Crisis · −75, −50, −25, hold, +25 bp'],
  [15,'Standard · −50, −25, hold, +25 bp'],
  [14,'Small moves · −25, hold, +25 bp'],
  [7,'Easing · −50, −25 or hold'],
  [6,'Gradual easing · −25 or hold'],
  [12,'Tightening · hold or +25 bp']
]);
export function describe(r:Rules,dates:string[]){
  const period=dates.slice(r.first-1,r.last);
  const shock=r.shockBp?' · '+dates[r.shockMeeting-1]+' margin '+(r.shockBp>0?'+':'')+r.shockBp+' bp':'';
  return (period.length===1?period[0]:period[0]+' – '+period.at(-1))+' · '+policies.get(r.policy)?.split(' · ')[0]+shock;
}
export function AssignmentRules({value:r,change,dates,locked}:{value:Rules;change:(r:Rules)=>void;dates:string[];locked:boolean}){
  const count=r.last-r.first+1;
  function window(first:number,last:number){
    change({...r,first,last,shockMeeting:r.shockBp?Math.max(first,Math.min(last,r.shockMeeting)):0});
  }
  return <>
    <fieldset className="rule-editor" disabled={locked}>
      <legend>{count} meeting{count===1?'':'s'} · {count} forecast point{count===1?'':'s'}</legend>
      <label className="wide">Meeting preset<select value={r.first===1&&r.last===14?'full':r.first===1&&r.last===3?'intro':r.first===8&&r.last===11?'panic':r.first===12&&r.last===14?'qe':''}
        onChange={e=>{
          const [first,last]=e.target.value==='full'?[1,14]:e.target.value==='intro'?[1,3]:e.target.value==='panic'?[8,11]:[12,14];
          window(first,last);
        }}>
        <option value="" disabled>Custom dates</option><option value="full">Full crisis · 2007–09</option>
        <option value="intro">First warnings · 2007</option><option value="panic">Market panic · Fall 2008</option>
        <option value="qe">Asset purchases · 2009</option>
      </select></label>
      <label>Start<select value={r.first} onChange={e=>window(+e.target.value,Math.max(+e.target.value,r.last))}>
        {dates.map((d,i)=><option key={d} value={i+1}>{d}</option>)}
      </select></label>
      <label>End<select value={r.last} onChange={e=>window(r.first,+e.target.value)}>
        {dates.map((d,i)=><option key={d} value={i+1} disabled={i+1<r.first}>{d}</option>)}
      </select></label>
      <label className="wide">Rate decisions<select value={r.policy} onChange={e=>change({...r,policy:+e.target.value})}>
        {Array.from(policies,([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <label className={r.shockBp?'':'wide'}>Bank margin shock<select value={r.shockBp}
        onChange={e=>change({...r,shockBp:+e.target.value,shockMeeting:+e.target.value?r.shockMeeting||r.first:0})}>
        <option value={0}>None</option>
        {[-50,-25,25,50].map(n=><option key={n} value={n}>{n>0?'+':''}{n} bp</option>)}
      </select></label>
      {!!r.shockBp&&<label>Shock meeting<select value={r.shockMeeting} onChange={e=>change({...r,shockMeeting:+e.target.value})}>
        {dates.slice(r.first-1,r.last).map((d,i)=><option key={d} value={r.first+i}>{d}</option>)}
      </select></label>}
      {r.last>=12&&<small className="wide">2009 votes also include an asset purchase decision.</small>}
    </fieldset>
    <p className="rule-hint">{locked?'Rules locked after the first saved vote.':r.shockBp?
      'The bank changes its lending margin for one meeting. 25 bp = 0.25 percentage points.':
      'Later starts use previous Fed decisions. Rules lock with the first saved vote.'}</p>
  </>;
}
