import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import {Profile} from './Chairman';
import {playable} from './scenarios';
import {useAuth,useRuntime} from './runtime';

type Forecast={predicted:number;outcome:number};
type RecordRow={
  scenario:string;room:string;classroom:string;enabled:boolean;finished:boolean;
  first:number;last:number;score:number|null;forecasts:Forecast[];
};
const correct=(f:Forecast)=>f.predicted===f.outcome;
const direction=['Fall','Flat','Rise'];
const outcomes=['Fell','Stayed flat','Rose'];
function bestRun(row:RecordRow){
  let best=0,streak=0;
  for(const f of row.forecasts){
    streak=correct(f)?streak+1:0;
    best=Math.max(best,streak);
  }
  return best;
}
function state(row:RecordRow){
  if(row.score!=null)return 'Submitted';
  if(row.finished)return 'Closed';
  if(!row.enabled)return 'Paused';
  return row.forecasts.length?'In progress':'Ready';
}
const priority=['In progress','Ready','Paused','Submitted','Closed'];
function Assignment({row}:{row:RecordRow}){
  const scenario=playable.find(s=>s.id===row.scenario);
  const dates=scenario?.meetings.slice(row.first-1,row.last)??[];
  const total=row.last-row.first+1;
  const date=(i:number)=>dates[i]??'Meeting '+(i+1);
  const url='/student?'+new URLSearchParams({room:row.room,scenario:row.scenario});
  return <article className="learning-record">
    <div className="learning-row">
      <div>
        <small>{row.classroom} · {state(row)}</small>
        <h3>{scenario?.title??'Simulation'}</h3>
        <p>{date(0)}{total>1?' – '+date(total-1):''}</p>
      </div>
      <div>
        <strong>{row.score==null?row.forecasts.length+' / '+total+' saved':row.score+' / '+total+' correct'}</strong>
        <div className="learning-track" aria-hidden="true">
          {Array.from({length:total},(_,i)=>{
            const f=row.forecasts[i];
            return <span key={i} className={!f?'':correct(f)?'right':'wrong'}>{f?correct(f)?'✓':'×':''}</span>;
          })}
        </div>
      </div>
      {scenario&&(row.score!=null||row.enabled&&!row.finished)&&<Link to={url}>Open scenario →</Link>}
    </div>
    {!!row.forecasts.length&&<details>
      <summary>Review forecasts · Best streak {bestRun(row)}</summary>
      <table>
        <thead><tr><th>Meeting</th><th>Forecast</th><th>Loan rate</th></tr></thead>
        <tbody>{row.forecasts.map((f,i)=><tr key={i}>
          <th scope="row">{date(i)}</th><td>{direction[f.predicted]}</td>
          <td className={correct(f)?'right':'wrong'}>{correct(f)?'✓':'×'} {outcomes[f.outcome]}</td>
        </tr>)}</tbody>
      </table>
    </details>}
  </article>;
}

function Overview({history}:{history:RecordRow[]}){
  const [room,setRoom]=useState('');
  const classes=new Map(history.map(r=>[r.room,r.classroom]));
  const selected=classes.has(room)?room:'';
  const rows=history.filter(r=>!selected||r.room===selected).sort((a,b)=>
    priority.indexOf(state(a))-priority.indexOf(state(b))||a.classroom.localeCompare(b.classroom));
  const done=rows.filter(r=>r.score!=null);
  const forecasts=done.flatMap(r=>r.forecasts);
  const points=done.reduce((sum,r)=>sum+(r.score??0),0);
  const streak=rows.reduce((max,r)=>Math.max(max,bestRun(r)),0);
  return <>
    <div className="learning-totals">
      <div><strong>{done.length} / {rows.length}</strong>Submitted</div>
      <div><strong>{forecasts.length?Math.round(100*points/forecasts.length)+'%':'—'}</strong>
        {forecasts.length?points+' of '+forecasts.length+' correct':'Forecast accuracy'}</div>
      <div><strong>{streak}</strong>Best streak</div>
    </div>
    <p>Accuracy uses submitted forecasts. Streaks count consecutive correct votes within one assignment. Practice stays separate.</p>
    {!!forecasts.length&&<section className="learning-mix" aria-label="Forecast accuracy by loan rate direction">
      <h2>Correct forecasts by loan rate movement</h2>
      {outcomes.map((label,i)=>{
        const group=forecasts.filter(f=>f.outcome===i);
        const hits=group.filter(correct).length;
        return <div key={label}>
          <b>{label}</b><span>{group.length?hits+' / '+group.length:'No cases'}</span>
          <div className="learning-bar"><div style={{width:100*hits/(group.length||1)+'%'}}/></div>
        </div>;
      })}
    </section>}
    <div className="learning-row learning-filter">
      <h2>Assignments</h2>
      {classes.size>1&&<label>Class <select value={selected} onChange={e=>setRoom(e.target.value)}>
        <option value="">All classes</option>
        {Array.from(classes,([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>}
    </div>
    {rows.map(row=><Assignment key={row.room+'/'+row.scenario} row={row}/>)}
  </>;
}

export function LearningProfile(){
  const {api}=useRuntime();
  const {user}=useAuth();
  const query=useQuery({queryKey:['user',user!.id,'learningHistory'],staleTime:0,gcTime:0,refetchInterval:30000,
    queryFn:({signal})=>api.json<RecordRow[]>('/api/v1/chairman/progress',{signal})});
  return <section className="chairman book learning-profile">
    <div className="learning-row"><h1>My progress</h1><Profile/></div>
    {query.isPending?<p role="status">Loading your assignments…</p>:query.isError?
      <p role="alert">Could not load progress. <button onClick={()=>void query.refetch()}>Retry</button></p>:
      query.data.length?<Overview key={user!.id} history={query.data}/>:
      <div className="learning-record"><h2>No assignments yet</h2>
        <p>Your first saved vote will appear here.</p>
        <Link to="/student/join">Join a class</Link> · <Link to="/student?view=library">Browse scenarios</Link>
      </div>}
  </section>;
}
