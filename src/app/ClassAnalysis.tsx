import {useEffect,useState} from 'react';
import type {Progress} from './Chairman';

type Meeting={date:string;fed:number;count:number;cut:number;hold:number;raise:number;buys:number|null;hits:number;target:number};
type Quarter={label:string;actual:number[];imposed:number[];metrics:{mean:number;low:number;high:number;policy:number}[]};
type Student={id:string;values:number[][]};
type Report={meetings:Meeting[];quarters:Quarter[];students:Student[];score:number|null;skipped:number};
type Names=Map<string,string>;
const metrics=['Real GDP','CPI inflation','Unemployment'];
const units=['Billions of chained 2017 dollars · annual rate','Year-over-year change in average CPI-U','Quarterly average unemployment rate'];
const rate=(bp:number)=>(bp/100).toFixed(2)+'%';
function format(value:number,index:number,delta=false){
  const amount=Math.abs(value).toLocaleString('en-US',{minimumFractionDigits:index?2:1,maximumFractionDigits:index?2:1});
  const sign=Number(value.toFixed(index?2:1))===0?'':value<0?'−':delta?'+':'';
  return sign+(index?amount+(delta?' pp':'%'):'$'+amount+'B');
}

export function ClassAnalysis({data,names}:{data:Progress;names:Names}){
  const [report,setReport]=useState<Report>();
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!data.votes.length){setReport(undefined);return}
    setFailed(false);
    let worker:Worker;
    try{
      worker=new Worker('/class-analysis.js');
      worker.onmessage=({data:result}:{data:Report})=>{setReport(result);worker.terminate()};
      worker.onerror=()=>{setFailed(true);worker.terminate()};
      const {votes,rules,scores,live,macroShocks}=data;
      worker.postMessage({votes,rules,scores,live,macroShocks});
    }catch{setFailed(true)}
    return ()=>worker?.terminate();
  },[data,attempt]);
  if(!data.votes.length)return null;
  if(failed)return <p role="alert">Class analysis unavailable. <button onClick={()=>retry(n=>n+1)}>Retry analysis</button></p>;
  if(!report)return <p role="status">Calculating class results…</p>;
  return <section className="analysis" aria-label="Class analysis">
    <div className="analysis-title"><h3>Class analysis</h3>
      <span>{report.students.length} completed{report.score!==null&&<> · Mean score <b>{report.score.toFixed(1)} / {report.meetings.length}</b></>}</span>
    </div>
    {!!report.skipped&&<p role="alert">{report.skipped} runs could not be verified for comparison.</p>}
    <MeetingSummary meetings={report.meetings}/>
    {report.students.length?<Comparison report={report} names={names}/>:<p>Economic comparisons appear after the first completed submission.</p>}
  </section>;
}

function MeetingSummary({meetings}:{meetings:Meeting[]}){
  const [selected,select]=useState(-1);
  const latest=meetings.reduce((last,m,i)=>m.count?i:last,0);
  const m=meetings[selected]??meetings[latest];
  return <div className="analysis-meeting">
    <label>Votes by meeting<select value={selected} onChange={e=>select(+e.target.value)}>
      <option value={-1}>Latest · {meetings[latest].date}</option>
      {meetings.map((row,i)=><option key={row.date} value={i}>{row.date} · {row.count} vote{row.count===1?'':'s'}</option>)}
    </select></label>
    {!m.count?<p>No votes yet.</p>:<div aria-live="polite">
      <div className="vote-split">{(['cut','hold','raise'] as const).map(k=><span key={k} style={{width:100*m[k]/m.count+'%'}}/>)}</div>
      <div className="vote-key"><b>Cut {m.cut}</b><b>Hold {m.hold}</b><b>Raise {m.raise}</b>{m.buys!==null&&<b>Buy securities {m.buys}/{m.count}</b>}</div>
      <p>{m.hits} of {m.count} loan forecast{m.count===1?'':'s'} correct · Mean target {rate(m.target)} · Fed {rate(m.fed)}</p>
    </div>}
  </div>;
}

function Comparison({report,names}:{report:Report;names:Names}){
  const [index,setMetric]=useState(0);
  const [position,seek]=useState<number|null>(null);
  const [id,choose]=useState('');
  const {quarters,students}=report;
  const q=Math.min(position??quarters.length-1,quarters.length-1);
  const point=quarters[q],stat=point.metrics[index];
  const student=students.find(s=>s.id===id);
  const value=(n:number)=>format(n,index);
  const delta=(n:number)=>format(n,index,true);
  return <div className="analysis-chart">
    <div className="analysis-title">
      <div><h4>Economic outcomes</h4><p>Completed runs only · Ungraded model</p></div>
      <label>Compare a student<select value={student?.id??''} onChange={e=>choose(e.target.value)}>
        <option value="">Class only</option>
        {students.map(s=><option key={s.id} value={s.id}>{names.get(s.id)}</option>)}
      </select></label>
    </div>
    <div className="metric-tabs">{metrics.map((name,i)=><button key={name} aria-pressed={index===i} onClick={()=>setMetric(i)}>{name}</button>)}</div>
    <p>{units[index]}</p>
    <div className="analysis-key" aria-live="polite">
      <span>Class mean<b>{value(stat.mean)}</b></span>
      <span>Historical<b>{value(point.actual[index])}</b></span>
      {student&&<span className="student-line">{names.get(student.id)}<b>{value(student.values[q][index])}</b></span>}
      <span className="range-line">Class range<b>{value(stat.low)}{stat.high>stat.low?' – '+value(stat.high):''}</b></span>
    </div>
    <Trend quarters={quarters} index={index} q={q} student={student}/>
    <label className="analysis-slider">{point.label}<input type="range" min={0} max={quarters.length-1} value={q}
      aria-label="Outcome quarter" aria-valuetext={point.label} onChange={e=>seek(+e.target.value)}/></label>
    <p>Mean difference from history <strong>{delta(stat.mean-point.actual[index])}</strong> · Student policies {delta(stat.policy)} · Class shocks {delta(point.imposed[index])}{index!==0?' · pp = percentage points':''}</p>
  </div>;
}

function Trend({quarters,index,q,student}:{quarters:Quarter[];index:number;q:number;student?:Student}){
  const series=quarters.map(p=>p.metrics[index]);
  const history=quarters.map(p=>p.actual[index]);
  const low=Math.min(...history,...series.map(s=>s.low));
  const high=Math.max(...history,...series.map(s=>s.high));
  const x=(i:number)=>104+604*i/(quarters.length-1);
  const tick=(value:number)=>index?value.toFixed(2)+'%':Math.round(value).toLocaleString('en-US');
  const y=(v:number)=>160-140*(v-low)/(high-low||1);
  const points=(values:number[])=>values.map((v,i)=>x(i)+','+y(v));
  const upper=points(series.map(s=>s.high)),lower=points(series.map(s=>s.low));
  return <svg preserveAspectRatio="none" viewBox="0 0 720 204" role="img" aria-label={metrics[index]+'. Shading shows the class range. Dashed line shows history. Use the quarter slider for values.'}>
    {[high,(high+low)/2,low].map((v,i)=><g key={i}>
      <path d={'M104 '+y(v)+'H708'} stroke="#373d48"/>
      <text x="92" y={y(v)+6} textAnchor="end">{tick(v)}</text>
    </g>)}
    <polygon points={upper.concat(lower.reverse()).join(' ')} fill="#edac4933"/>
    <polyline points={points(series.map(s=>s.mean)).join(' ')} stroke="#ffc366" strokeWidth="4"/>
    {student&&<polyline points={points(student.values.map(v=>v[index])).join(' ')} stroke="#c1abff" strokeWidth="3"/>}
    <polyline points={points(history).join(' ')} stroke="#72dacf" strokeWidth="3" strokeDasharray="8 6"/>
    <path d={'M'+x(q)+' 8V172'} stroke="#fffb" strokeDasharray="3 3"/>
    <circle cx={x(q)} cy={y(series[q].mean)} r="5" fill="#ffc366"/>
    {student&&<circle cx={x(q)} cy={y(student.values[q][index])} r="4" fill="#c1abff"/>}
    <text x="104" y="198">{quarters[0].label}</text>
    <text x="708" y="198" textAnchor="end">{quarters.at(-1)!.label}</text>
  </svg>;
}
