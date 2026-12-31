import {ApiProblem} from '../lib/errors/problem';
import {ClassAnalysis} from './ClassAnalysis';
import {useRef,useEffect,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {useQuery,useMutation} from '@tanstack/react-query';
import {useAuth,useRuntime} from './runtime';
import {courseService} from '../features/courses/service';
import './chairman.css';

import {AssignmentRules,defaults,describe,type Rules} from './AssignmentRules';
import {Library} from './Library';
import {playable} from './scenarios';
type Scenario=typeof playable[number];
type Room={id:string;name:string};
type Vote={purchases?:boolean|null;student:string;meeting:number;move:number;forecast:number;concern:number|null};
const shockLabels={credit:'Bank margin',inflation:'CPI inflation',unemployment:'Unemployment',demand:'Demand'};
type ShockKind=keyof typeof shockLabels;
type MacroShock={kind:Exclude<ShockKind,'credit'>;bp:number};
export type Progress={practiceRevision?:number;workbook?:unknown;practice?:Record<string,PracticeSummary>;macroShocks?:Record<number,MacroShock>;live?:Record<number,number>;rules?:Rules;assigned:boolean;enabled:boolean;finished:boolean;instructions:string;votes:Vote[];scores?:Record<string,number>};
type Member={participantUserId:string;displayName?:string|null;userName:string|null};
export function studentName(m:Member){
  const name=m.displayName?.trim()||m.userName?.trim();
  return name&&!name.includes('@')?name:'Student · '+m.participantUserId.slice(0,6).toUpperCase();
}

export function Profile(){
  const {api}=useRuntime();
  const {user}=useAuth();
  const url='/api/v1/chairman/profile';
  const profile=useQuery({queryKey:['user',user!.id,'className'],queryFn:({signal})=>api.json<{displayName:string}>(url,{signal})});
  const [editing,edit]=useState(false);
  const save=useMutation({mutationFn:(displayName:string)=>api.json(url,{method:'PUT',body:{displayName}}),
    onSuccess:async()=>{await profile.refetch();edit(false)}});
  if(!editing)return <button className="quiet" onClick={()=>edit(true)}>{profile.data?.displayName||'Set display name'}</button>;
  return <form className="mc-actions" onSubmit={e=>{e.preventDefault();save.mutate(String(new FormData(e.currentTarget).get('name')).trim())}}>
    <input aria-label="Display name across classes" name="name" placeholder="Your name" defaultValue={profile.data?.displayName} maxLength={80} pattern="[^@]+" required/>
    <button disabled={save.isPending}>Save name</button><button type="button" className="quiet" onClick={()=>edit(false)}>Cancel</button>
    {save.isError&&<span role="alert">Could not save name.</span>}
  </form>;
}

export function Chairman({teaching=false,results=false}:{teaching?:boolean;results?:boolean}){
  const {api}=useRuntime();
  const {user}=useAuth();
  const [params,setParams]=useSearchParams();
  const [request,setRequest]=useState<{scenario:string;room:string;lesson:string}>();
  const browsing=!results && params.get('view')==='library';
  const current=playable.find(s=>s.id===params.get('scenario'))??playable[0];
  function change(key:string,value:string){
    setRequest(undefined);
    const next=new URLSearchParams(params);
    next.set(key,value);
    if(key==='scenario')next.delete('view');
    setParams(next);
  }
  const path=teaching?'teaching':'learning';
  const rooms=useQuery({queryKey:['user',user!.id,'rooms',path],
    queryFn:({signal})=>api.json<Room[]>('/api/v1/chairman/2007/'+path,{signal}),refetchInterval:30000});
  const room=rooms.data?.find(r=>r.id===params.get('room'))??rooms.data?.[0];
  // Subscribe to the current trailer's cached assignment without polling other episodes.
  const currentUrl='/api/v1/chairman/'+current.id+'/'+room?.id;
  const cached=useQuery<Progress>({queryKey:['user',user!.id,currentUrl,teaching],enabled:false,
    queryFn:({signal})=>api.json<Progress>(currentUrl+(teaching?'/results':'/mine'),{signal})});
  return <section className={'chairman'+(results?' book':'')}>
    {results&&<header><p className="eyebrow">Professor / Gradebook</p><h1>Assignments</h1></header>}
    <div className="controls">
      {!results&&<button className="browse" onClick={()=>browsing?change('scenario',current.id):change('view','library')}>
        {browsing?'← Back to trailer':'Browse scenarios'}
      </button>}
      {room&&<label>Class <select aria-label="Classroom" value={room.id} onChange={e=>change('room',e.target.value)}>
        {rooms.data?.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
      </select></label>}
      {!teaching&&<><Link to="/student/join">Join a class</Link><Profile/></>}
      {teaching&&!room&&<Link to="/instructor/classrooms">Manage classes</Link>}
      {rooms.isError&&<button onClick={()=>void rooms.refetch()}>Retry classes</button>}
      {results&&<Link to={'/instructor?view=library&room='+(room?.id??'')}>Browse scenarios ↗</Link>}
    </div>
    {browsing&&<Library assigned={teaching&&room&&cached.data?.assigned?
      {id:current.id,url:'/instructor/assignments?room='+room.id+'#'+current.id}:undefined} select={id=>change('scenario',id)} setup={teaching&&room?(id,lesson)=>{
      change('scenario',id);
      setRequest({scenario:id,room:room.id,lesson});
    }:undefined}/>}
    <div hidden={browsing}>
    {(results?playable:[current]).map(s=><Entry key={[user!.id,path,room?.id,s.id,results].join('/')}
      lessonId={!browsing&&request?.scenario===s.id&&request.room===room?.id?request.lesson:undefined}
      handled={()=>setRequest(undefined)} scenario={s} room={room} teaching={teaching} results={results}/>)}
    </div>
  </section>;
}

type Action='assign'|'edit'|'pause'|'resume'|'finish';
function Entry({scenario,room,teaching,results,lessonId,handled}:{lessonId?:string;handled:()=>void;scenario:Scenario;room?:Room;teaching:boolean;results:boolean}){
  const {api}=useRuntime();
  const {user}=useAuth();
  const navigate=useNavigate();
  const url='/api/v1/chairman/'+scenario.id+'/'+room?.id;
  const query=useQuery({queryKey:['user',user!.id,url,teaching],enabled:!!room,
    queryFn:({signal})=>api.json<Progress>(url+(teaching?'/results':'/mine'),{signal}),refetchInterval:q=>q.state.data?.enabled?5000:15000});
  // A failed background refresh must not discard the student's in-flight decision.
  const transient=query.isError&&(!(query.error instanceof ApiProblem)||query.error.status>=500);
  const data=query.isSuccess||(!teaching&&transient)?query.data:undefined;
  const [action,setAction]=useState<Action>('assign');
  const rules=data?.rules??defaults;
  const [draft,setDraft]=useState(defaults);
  const locked=!!data?.votes.length||Object.keys(data?.live??{}).length>0||Object.keys(data?.macroShocks??{}).length>0;
  const dates=scenario.meetings.slice(rules.first-1,rules.last);
  const modal=useRef<HTMLDialogElement>(null);
  const [trial,setTrial]=useState<Trial>();
  const tryButton=useRef<HTMLButtonElement>(null);
  function backToSetup(){
    setTrial(undefined);
    requestAnimationFrame(()=>tryButton.current?.focus());
  }
  const update=useMutation({
    mutationFn:(instructions?:string)=>api.json(url+'/assignment',{method:'PUT',body:{
      enabled:action==='assign'||action==='resume'||(action==='edit'&&data?.enabled),
      finished:action==='finish',instructions,rules:instructions!==undefined&&!locked?draft:undefined}}),
    onSuccess:async()=>{await query.refetch();modal.current?.close()}
  });
  const open=(next:Action)=>{update.reset();setDraft(next==='assign'?{...defaults,last:scenario.meetings.length,policy:31}:rules);setAction(next);modal.current?.showModal()};
  useEffect(()=>{
    if(!teaching||results||!room||!data||!lessonId)return;
    const lesson=scenario.lessons.find(l=>l.id===lessonId);
    handled();
    if(!lesson)return;
    if(data.assigned){
      navigate('/instructor/assignments?room='+room.id+'#'+scenario.id);
      return;
    }
    open('assign');
    setDraft({...defaults,policy:31,first:lesson.first,last:lesson.last});
  },[lessonId,room,data,scenario,teaching,results]);
  const editing=action==='assign'||action==='edit';
  const label={assign:'Assign simulation',edit:'Save changes',pause:'Pause assignment',resume:'Resume assignment',finish:'Mark as finished'}[action];
  const status=data?.finished?'Finished':data?.enabled?'Active':data?.assigned?'Paused':'Unassigned';
  return <article className="mc-entry">
    {query.isError&&<button onClick={()=>void query.refetch()}>Retry assignment</button>}
    {results?data&&room&&(data.assigned?
      <Results scenario={scenario} room={room} data={data} refresh={()=>query.refetch()} status={status} open={open}/>:
      <p className="empty-book">No assignment for {scenario.title} in {room.name}. <Link to={'/instructor?view=library&room='+room.id}>Choose a scenario</Link></p>):
      <>
        {!teaching&&data&&<div className="mc-status">
          {data.votes.length===dates.length?'Submitted':data.enabled?data.votes.length+' / '+dates.length+' votes saved':status}
          {data.instructions&&<span>{data.instructions}</span>}
        </div>}
        {teaching&&!data&&<p role="status">{query.isError?'Assignment unavailable.':'Loading assignment…'}</p>}
        {!trial&&(!teaching||data)&&<Episode key={status+JSON.stringify(rules)} url={url} scenario={scenario} teaching={teaching} progress={data}
          refresh={()=>void query.refetch()} manage={()=>{
            if(!room)return navigate('/instructor/classrooms');
            if(data?.assigned)return navigate('/instructor/assignments?room='+room.id+'#'+scenario.id);
            if(data)open('assign');
          }}/>}
      </>}
    {teaching&&room&&<dialog className={trial?'trial-modal':'mc-modal'} ref={modal} aria-label={trial?'Student preview':label}
      onClose={()=>setTrial(undefined)} onCancel={e=>{if(trial){e.preventDefault();backToSetup()}}}>
      {trial&&<TrialPlayer scenario={scenario} trial={trial} exit={backToSetup}/>}
      <form hidden={!!trial} key={action+data?.instructions} onSubmit={e=>{e.preventDefault();if(trial)return;update.mutate(editing?String(new FormData(e.currentTarget).get('note')).trim():undefined)}}>
        <p className="eyebrow">{room.name} / {status}</p><h2>{scenario.title}</h2>
        {editing?<><AssignmentRules lessons={scenario.lessons} value={locked?rules:draft} change={setDraft} dates={scenario.meetings} locked={locked}/><label>Class instructions (optional)<textarea name="note" maxLength={240} defaultValue={data?.instructions} rows={2}/></label></>:
          <p>{action==='finish'?'This closes voting permanently. Students can review saved decisions. Incomplete attempts stay unranked.':
            action==='pause'?'Voting stops until you resume. Saved decisions stay available.':'Students can continue from their last saved vote.'}</p>}
        {update.isError&&<p role="alert">Could not save. Refresh to check for new votes or assignment changes.</p>}
        <div className="mc-actions"><button type="button" className="quiet" onClick={()=>modal.current?.close()}>Cancel</button>
          {editing&&<button type="button" ref={tryButton} className="quiet" disabled={update.isPending||!data}
            onClick={e=>setTrial({rules:locked?rules:draft,live:data?.live,macroShocks:data?.macroShocks,
              note:String(new FormData(e.currentTarget.form!).get('note')??'').trim()})}>Try as student</button>}
          <button disabled={update.isPending}>{label}</button></div>
      </form>
    </dialog>}
  </article>;
}

type PracticeSummary={
  answered:number;hits:number[];checks:boolean[];replays:number;stress:number;guided:number;
  reasons:Record<number,{goal:number;risk:number|null}>;
};
const focusLabels=['Jobs','Inflation','Borrowing','Savings'];
const skills=['Transmission','Trade-offs','Adaptation','Consistency'];
const series=['Real GDP','Inflation','Unemployment'];
function PracticeOverview({reports}:{reports:PracticeSummary[]}){
  if(!reports.length)return null;
  const attempts=reports.reduce((total,r)=>total+r.answered,0);
  const count=(key:'replays'|'stress'|'guided')=>reports.reduce((total,r)=>total+r[key],0);
  return <section aria-label="Practice insights" className="practice-report">
    <h3>Practice insights</h3>
    <p>Ungraded · {reports.length} students with saved activity. Accuracy uses first-run responses only. Skips are excluded.</p>
    <div>{series.map((name,i)=><span key={name}>{name}<b>{attempts?reports.reduce((total,r)=>total+r.hits[i],0)+' / '+attempts:'—'}</b></span>)}</div>
    <div>{skills.map((label,i)=>{
      const answered=reports.filter(r=>r.checks.length>i);
      return <span key={label}>{label}<b>{answered.length?answered.filter(r=>r.checks[i]).length+' / '+answered.length:'—'}</b></span>;
    })}</div>
    <p>Completed replays · {count('replays')} total · {count('guided')} guided · {count('stress')} stress tests. Categories can overlap. Latest 10 runs per student.</p>
  </section>;
}
function PracticeDetail({report,dates,score}:{report:PracticeSummary;dates:readonly string[];score?:number|null}){
  const points=score!=null&&report.checks.length===4?Math.round(25*score/dates.length)+
    report.checks.reduce((total,hit,i)=>total+(hit?[25,20,20,10][i]:0),0):null;
  return <section className="practice-report">
    <h4>Ungraded practice{points!=null?' · '+points+' / 100':''}</h4>
    <p>{report.replays} completed · {report.guided} guided · {report.stress} stress tests</p>
    {report.answered>0&&<div>{series.map((label,i)=><span key={label}>{label}<b>{report.hits[i]} / {report.answered}</b></span>)}</div>}
    {report.checks.length>0&&<p>{report.checks.map((hit,i)=>skills[i]+(hit?' ✓':' · revisit')).join(' / ')}</p>}
    {Object.entries(report.reasons).map(([n,r])=><p key={n}>{dates[Number(n)]} · Priority {focusLabels[r.goal]}{r.risk!=null?' · Watch '+focusLabels[r.risk]:''}</p>)}
  </section>;
}

type Grade={id:string;name:string;score?:number|null;votes:Vote[]};
const stages=['All students','Submitted','In progress','Not started'] as const;
function stage(row:Grade){
  return row.score!=null?'Submitted':row.votes.length?'In progress':'Not started';
}

export function gradebook(rows:Grade[],search:string,filter:string){
  const query=search.toLowerCase().trim();
  const scores=rows.flatMap(r=>r.score==null?[]:[r.score]).sort((a,b)=>b-a);
  const ranks=new Map<number,number>();
  scores.forEach((score,i)=>{if(!ranks.has(score))ranks.set(score,i+1)});
  const counts=new Map<string,number>();
  for(const row of rows)counts.set(row.name,(counts.get(row.name)??0)+1);
  return rows.map(row=>({...row,
    name:counts.get(row.name)!>1?row.name+' · '+row.id.slice(0,6):row.name,
    rank:row.score==null?undefined:ranks.get(row.score),status:stage(row)
  })).filter(row=>(filter===stages[0]||filter===row.status)&&row.name.toLowerCase().includes(query));
}

function csvCell(value:string|number|undefined|null){
  if(typeof value==='number')return String(value);
  const text=(value??'').replace(/[\r\n\t]+/g,' ');
  // Keep user-provided labels as text when opened in a spreadsheet.
  const safe=/^[\s\u200B]*[=+@\-]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
}
export function gradeCsv(rows:ReturnType<typeof gradebook>,dates:string[],className:string,title:string,status:string){
  const header=['Class','Scenario','Assignment','Student','Progress','Meetings saved','Score','Possible','Class rank',
    ...dates.flatMap(d=>['Rate change (bp)','Loan forecast','Buy securities','Hiring concern'].map(k=>d+' · '+k))];
  const body=rows.map(r=>{
    const byMeeting=new Map(r.votes.map(v=>[v.meeting,v]));
    return [className,title,status,r.name,r.status,r.votes.length,r.score,dates.length,r.rank,
      ...dates.flatMap((_,i)=>{
        const v=byMeeting.get(i+1);
        return v?[v.move,['Fall','Flat','Rise'][v.forecast],v.purchases==null?'':v.purchases?'Yes':'No',
          i===1&&v.concern!=null?['Lower','Unchanged','Higher'][v.concern]:'']:['','','',''];
      })];
  });
  return '\uFEFF'+[header,...body].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}

function downloadGrades(csv:string,scenario:string,filtered:boolean){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  link.download='Mr-Chairman-'+scenario+'-'+(filtered?'filtered-':'')+new Date().toISOString().slice(0,10)+'.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

function Results({room,scenario,data,status,open,refresh}:{refresh:()=>Promise<unknown>;room:Room;scenario:Scenario;data:Progress;status:string;open:(a:Action)=>void}){
  const {api}=useRuntime();
  const {user}=useAuth();
  const rules=data.rules??defaults;
  const dates=scenario.meetings.slice(rules.first-1,rules.last);
  const roster=useQuery({queryKey:['user',user!.id,'episodeRoster',room.id],
    queryFn:({signal})=>courseService(api).roster(room.id,signal),refetchInterval:15000});
  const members=new Map<string,Member>(roster.data?.map(p=>[p.participantUserId,p]));
  for(const v of data.votes)if(!members.has(v.student))members.set(v.student,{participantUserId:v.student,userName:null});
  const rows=Array.from(members,([id,person])=>({id,name:studentName(person),score:data.scores?.[id],
    votes:data.votes.filter(v=>v.student===id)})).sort((a,b)=>(b.score??-1)-(a.score??-1)||b.votes.length-a.votes.length||a.name.localeCompare(b.name));
  const done=rows.filter(r=>r.score!=null);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState<string>(stages[0]);
  const visible=gradebook(rows,search,filter);
  const filtered=!!search.trim()||filter!==stages[0];
  const list=useRef<HTMLHeadingElement>(null);
  return <section className="mc-results" id={scenario.id}>
    <header><small>{status} · {room.name}</small><h2>{scenario.title}</h2><p>{describe(rules,scenario.meetings)}</p>
      <p>{done.length} of {rows.length} submitted</p>
      <button className="quiet" onClick={()=>{list.current?.focus();list.current?.scrollIntoView({block:'start'})}}>Jump to students ↓</button>
      {data.instructions&&<p>{data.instructions}</p>}
      {!data.finished&&<div className="mc-actions">
        <button onClick={()=>open('edit')}>Edit assignment</button>
        <button className="quiet" onClick={()=>open(data.enabled?'pause':'resume')}>{data.enabled?'Pause':'Resume'}</button>
        <button className="quiet" onClick={()=>open('finish')}>Mark as finished</button>
      </div>}
    </header>
    {data.live&&<LiveDesk room={room} scenario={scenario} data={data} refresh={refresh}/>}
    {scenario.id==="2007"&&<ClassAnalysis data={data} names={new Map(rows.map(r=>[r.id,r.name]))}/>}
    <PracticeOverview reports={Object.values(data.practice??{})}/>
    <h3 className="grade-heading" ref={list} tabIndex={-1}>{data.finished?'Final rankings':'Class progress'}</h3>
    <p>One point per correct loan forecast. Equal scores share a rank. Only completed submissions count.</p>
    {roster.isError&&<button onClick={()=>void roster.refetch()}>Retry roster</button>}
    {roster.isSuccess&&!rows.length&&<p>No students enrolled.</p>}
    {!!rows.length&&<>
      <div className="grade-tools">
        <input type="search" aria-label="Search students" placeholder="Search students" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Submission status" value={filter} onChange={e=>setFilter(e.target.value)}>
          {stages.map(s=><option key={s} value={s}>{s} ({s===stages[0]?rows.length:rows.filter(r=>stage(r)===s).length})</option>)}
        </select>
        <button disabled={!roster.isSuccess||!visible.length}
          onClick={()=>downloadGrades(gradeCsv(visible,dates,room.name,scenario.title,status),scenario.id,filtered)}>
          {filtered?'Export filtered CSV':'Export class CSV'}
        </button>
      </div>
      <div className="grade-count"><span role="status">{visible.length?'Showing '+visible.length+' of '+rows.length:'No matching students'}</span>
        {filtered&&<button onClick={()=>{setSearch('');setFilter(stages[0])}}>Clear filters</button>}
      </div>
    </>}
    {visible.map(r=><details key={r.id}>
      <summary><span>{r.rank==null?'—':'#'+r.rank}</span>
        <b>{r.name}</b><span>{r.status==='In progress'?r.votes.length+' / '+dates.length+' saved':r.status}</span>
        <strong>{r.score==null?'—':r.score+' / '+dates.length}</strong></summary>
      {data.practice?.[r.id]&&<PracticeDetail report={data.practice[r.id]} dates={dates} score={r.score}/>}
      {r.votes.length===0&&<p>No recorded decisions.</p>}
      {r.votes.map(v=><div className="mc-ballot" key={v.meeting}>
        <b>{dates[v.meeting-1]}{eventLabel(data,v.meeting)&&<small> · {eventLabel(data,v.meeting)}</small>}</b>
        <span>{v.move===0?'Hold':(v.move>0?'Raise ':'Cut ')+Math.abs(v.move)+' bp'}</span>
        <span>Loan forecast · {['Fall','Flat','Rise'][v.forecast]}</span>
        {v.purchases!=null&&<span>Purchases · {v.purchases?'Active':'Off'}</span>}
        {v.meeting===2&&v.concern!=null&&<span>Hiring concern · {['Lower','Unchanged','Higher'][v.concern]}</span>}
      </div>)}
    </details>)}
  </section>;
}

type Trial=Pick<Progress,'live'|'macroShocks'>&{rules:Rules;note:string};
function episodeUrl(scenario:Scenario,rules:Rules){
  return scenario.src+'?'+new URLSearchParams(Object.entries(rules).map(([k,v])=>[k,String(v)]));
}

// This frame has no classroom URL, API client or access to the roster.
function TrialPlayer({scenario,trial,exit}:{scenario:Scenario;trial:Trial;exit:()=>void}){
  const frame=useRef<HTMLIFrameElement>(null);
  const [attempt,restart]=useState(0);
  const back=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    back.current?.focus();
    function receive(e:MessageEvent){
      const child=frame.current?.contentWindow;
      if(!child||e.source!==child||e.origin!==location.origin)return;
      if(e.data?.type==='chairman:vote'&&typeof e.data.id==='string'){
        child.postMessage({type:'chairman:receipt',id:e.data.id,ok:true},location.origin);
      }
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[]);
  return <>
    <div className="trial-bar">
      <strong>Student preview · Nothing saved</strong>
      <button className="quiet" onClick={()=>restart(n=>n+1)}>Restart</button>
      <button ref={back} onClick={exit}>Back to setup</button>
    </div>
    {trial.note&&<div className="trial-note">{trial.note}</div>}
    <iframe key={attempt} title="Lesson preview" ref={frame} src={episodeUrl(scenario,trial.rules)}
      onLoad={()=>frame.current?.contentWindow?.postMessage({type:'chairman:init',teaching:false,
        enabled:true,assigned:true,finished:false,votes:[],live:trial.live,macroShocks:trial.macroShocks},location.origin)}/>
  </>;
}

function Episode({url,scenario,teaching,progress,manage,refresh}:{url:string;scenario:Scenario;teaching:boolean;progress?:Progress;manage:()=>void;refresh:()=>void}) {
  const frame=useRef<HTMLIFrameElement>(null);
  const workspace=useRef<HTMLDivElement>(null);
  const [expanded,setExpanded]=useState(false);
  function exit(){
    frame.current?.contentWindow?.postMessage({type:'chairman:exit-workspace'},location.origin);
    setExpanded(false);
    frame.current?.focus();
  }
  useEffect(()=>{
    if(!expanded)return;
    const changed:Element[]=[];
    let node:Element|null=workspace.current;
    while(node&&node.parentElement&&node!==document.body){
      for(const sibling of Array.from(node.parentElement.children))if(sibling!==node&&!sibling.hasAttribute('inert')){
        sibling.setAttribute('inert','');changed.push(sibling);
      }
      node=node.parentElement;
    }
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{changed.forEach(el=>el.removeAttribute('inert'));document.body.style.overflow=overflow};
  },[expanded]);
  const [params]=useSearchParams();
  const browsing=params.get('view')==='library';
  useEffect(()=>{
    if(browsing)frame.current?.contentWindow?.postMessage({type:'chairman:pause-preview'},location.origin);
  },[browsing]);
  const {api}=useRuntime();
  const rules=progress?.assigned?progress.rules??defaults:{...defaults,last:scenario.meetings.length,policy:31};
  const [syncState,setSyncState]=useState<'saving'|'saved'|'failed'|'conflict'>();
  const retry=useRef<(()=>void)|undefined>(undefined);
  const latest=useRef({manage,refresh,rules});
  latest.current={manage,refresh,rules};
  const src=episodeUrl(scenario,rules);
  const enabled=!teaching&&!!progress?.enabled;
  useEffect(()=>{
    const controller=new AbortController();
    async function receive(e:MessageEvent){
      const child=frame.current?.contentWindow;
      if(!child||e.source!==child||e.origin!==location.origin)return;
      if(e.data?.type==='chairman:workspace'){setExpanded(e.data.active===true);return}
      if(teaching&&e.data?.type==='chairman:manage'){latest.current.manage();return}
      if(enabled&&!teaching&&e.data?.type==='chairman:practice'){
        const {id,body}=e.data;
        const store=async()=>{
          if(controller.signal.aborted||frame.current?.contentWindow!==child)return;
          setSyncState('saving');
          retry.current=undefined;
          try{
            const response=await api.json<{revision:number}>(url+'/practice',{method:'PUT',body,
              signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
            if(controller.signal.aborted||frame.current?.contentWindow!==child)return;
            setSyncState('saved');
            child.postMessage({type:'chairman:practice-receipt',id,revision:response.revision},location.origin);
            latest.current.refresh();
          }catch(error){
            if(controller.signal.aborted)return;
            if(error instanceof ApiProblem&&error.status===409){
              setSyncState('conflict');
              child.postMessage({type:'chairman:practice-receipt',id,conflict:true},location.origin);
            }else{
              retry.current=()=>void store();
              setSyncState('failed');
            }
          }
        };
        await store();
        return;
      }
      if(!enabled||e.data?.type!=='chairman:vote')return;
      const {id,vote}=e.data;
      const request=new AbortController();
      const cancel=()=>request.abort();
      const timeout=window.setTimeout(cancel,15000);
      controller.signal.addEventListener('abort',cancel);
      let ok=false;
      try{
        await api.json(url+'/votes',{method:'POST',body:{...vote,rules:latest.current.rules},signal:request.signal});
        ok=true;
      }catch{ /* Confirm against /mine. Never automatically repeat a POST. */ }
      finally{
        window.clearTimeout(timeout);
        controller.signal.removeEventListener('abort',cancel);
      }
      if(controller.signal.aborted||frame.current?.contentWindow!==child)return;
      child.postMessage({type:'chairman:receipt',id,ok},location.origin);
      latest.current.refresh();
    }
    window.addEventListener('message',receive);
    return ()=>{window.removeEventListener('message',receive);controller.abort()};
  },[api,url,teaching,enabled,src]);
  function sync(){
    frame.current?.contentWindow?.postMessage({type:'chairman:init',teaching,enabled,
      practiceRevision:teaching?undefined:progress?.practiceRevision,workbook:teaching?undefined:progress?.workbook,
      macroShocks:progress?.macroShocks,live:progress?.live,assigned:!!progress?.assigned,finished:!!progress?.finished,
      votes:teaching?[]:progress?.votes??[]},location.origin);
  }
  useEffect(sync,[progress,enabled,teaching]);
  return <div ref={workspace} className={expanded?'episode-workspace expanded':'episode-workspace'}
    role={expanded?'region':undefined} aria-label={expanded?'Scenario workspace':undefined}>
    {expanded&&<div className="episode-workspace-bar"><strong>{scenario.title}</strong><button onClick={exit}>Exit scenario</button></div>}
    {syncState&&<div role="status" className="practice-sync">
      {syncState==='saving'?'Saving practice…':syncState==='saved'?'Practice saved':syncState==='failed'?
        <>Practice not saved. <button onClick={()=>retry.current?.()}>Retry save</button></>:
        <>Another tab saved different practice. <button onClick={()=>location.reload()}>Reload saved work</button></>}
    </div>}
    <iframe title={scenario.title} ref={frame} src={src} onLoad={sync}/>
  </div>;
}

function changeLabel(kind:ShockKind,bp:number){
  const sign=bp>0?'+':'−';
  return sign+(kind==='credit'?Math.abs(bp)+' bp':(Math.abs(bp)/100).toFixed(2)+(kind==='demand'?'%':' pp'));
}
function eventLabel(data:Progress,n:number){
  const event=data.macroShocks?.[n];
  if(event)return shockLabels[event.kind]+' '+changeLabel(event.kind,event.bp);
  return data.live?.[n]?'Bank margin '+changeLabel('credit',data.live[n]):'';
}

function LiveDesk({room,scenario,data,refresh}:{room:Room;scenario:Scenario;data:Progress;refresh:()=>Promise<unknown>}){
  const {api}=useRuntime();
  const rules=data.rules??defaults;
  const dates=scenario.meetings.slice(rules.first-1,rules.last);
  const latest=data.votes.reduce((n,v)=>Math.max(n,v.meeting),0);
  const events=dates.map((date,i)=>({date,label:eventLabel(data,i+1)})).filter(e=>e.label);
  const [kind,setKind]=useState<ShockKind>('credit');
  const choices=dates.map((_,i)=>i+1).filter(n=>n>latest&&!eventLabel(data,n)&&rules.first+n-1!==rules.shockMeeting);
  const [meeting,select]=useState(0);
  const [bp,adjust]=useState(25);
  const send=useMutation({
    mutationFn:()=>api.json('/api/v1/chairman/'+scenario.id+'/'+room.id+'/shocks',{
      method:'POST',body:{meeting,bp,rules,kind}}),
    onSuccess:()=>select(0),
    onSettled:async()=>{await refresh()}
  });
  return <section className="live-desk" aria-label="Live shocks">
    <h3>Live shocks</h3>
    {events.map(e=><p key={e.date}><strong>{e.date}</strong> · {e.label}</p>)}
    {data.enabled&&!data.finished?choices.length?<form onSubmit={event=>{
      event.preventDefault();
      if(choices.includes(meeting)&&!send.isPending)send.mutate();
    }}>
      <p>One meeting, same terms for everyone. The first vote locks that meeting.</p>
      <label>Meeting<select value={choices.includes(meeting)?meeting:0} disabled={send.isPending} onChange={e=>{send.reset();select(+e.target.value)}}>
        <option value={0} disabled>Choose date</option>
        {choices.map(n=><option key={n} value={n}>{dates[n-1]}</option>)}
      </select></label>
      {data.macroShocks&&<label>Shock type<select value={kind} disabled={send.isPending} onChange={e=>{send.reset();setKind(e.target.value as ShockKind)}}>
        {Object.entries(shockLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>}
      <label>Change<select value={bp} disabled={send.isPending} onChange={e=>{send.reset();adjust(+e.target.value)}}>
        {[-50,-25,25,50].map(n=><option value={n} key={n}>{changeLabel(kind,n)}</option>)}
      </select></label>
      <button disabled={!choices.includes(meeting)||send.isPending}>{send.isPending?'Sending…':'Send shock'}</button>
      <p>{kind==='credit'?<>The printer pays ${Math.abs(bp)*10} {bp>0?'more':'less'} per year at the same policy rate.</>:
        <>{kind==='demand'?'Real GDP':shockLabels[kind]} {bp>0?'rises':'falls'} by {Math.abs(bp)/100} {kind==='demand'?'%':'percentage points'} this quarter. Loan terms stay unchanged.</>} Sent shocks are permanent.</p>
    </form>:<p>All meetings have a vote or a shock.</p>:!data.finished?<p>Resume voting to send a shock.</p>:!events.length?<p>No live shocks sent.</p>:null}
    {send.isError&&<p role="alert">Shock unconfirmed. Check the meeting list before retrying.</p>}
    {send.isSuccess&&<p role="status">Shock sent.</p>}
  </section>;
}

