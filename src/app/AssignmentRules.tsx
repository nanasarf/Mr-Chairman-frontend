import type {Lesson} from './scenarios';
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
export function AssignmentRules({value:r,change,dates,locked,lessons}:{lessons:Lesson[];value:Rules;change:(r:Rules)=>void;dates:string[];locked:boolean}){
  const count=r.last-r.first+1;
  function window(first:number,last:number){
    change({...r,first,last,shockMeeting:r.shockBp?Math.max(first,Math.min(last,r.shockMeeting)):0});
  }
  return <>
    <fieldset className="rule-editor" disabled={locked}>
      <legend>{count} meeting{count===1?'':'s'} · {count} forecast point{count===1?'':'s'}</legend>
      <label className="wide">Meeting preset<select value={lessons.find(l=>l.first===r.first&&l.last===r.last)?.id??''}
        onChange={e=>{
          const lesson=lessons.find(l=>l.id===e.target.value);
          if(lesson)window(lesson.first,lesson.last);
        }}>
        <option value="" disabled>Custom dates</option>
        {lessons.map(l=><option key={l.id} value={l.id}>{l.title} · ~{l.minutes} min</option>)}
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
