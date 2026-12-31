import {useEffect,useState,useRef} from 'react';
import type {Progress} from './Chairman';

type LoanCase={move:number;policy:number;margin:number;outcome:number;forecasts:number[];misses:number;count:number};
type Reactions={financed:number;shifts:number;spent:number;saved:number;cafeSales:number;stockReturn:number;bondYield:number;governmentCount:number;support:number;tradeCount:number;netTrade:number};
type Meeting={cases:LoanCase[];date:string;fed:number;count:number;cut:number;hold:number;raise:number;buys:number|null;hits:number;target:number;reactions?:Reactions};
type Quarter={label:string;actual:number[];imposed:number[];metrics:{mean:number;low:number;high:number;policy:number}[]};
type Student={id:string;values:number[][]};
type Participant={id:string;complete:boolean;score:number|null;meetings:{target:number;correct:boolean;reactions:Reactions}[]};
type Report={meetings:Meeting[];quarters:Quarter[];students:Student[];participants?:Participant[];score:number|null;skipped:number};
type Names=Map<string,string>;
const metrics=['Real GDP','CPI inflation','Unemployment','Consumer spending','Business investment','GDP growth'];
const units=['Billions of chained 2017 dollars · annual rate','Year-over-year change in average CPI-U','Quarterly average unemployment rate',
  'Real personal consumption · billions of chained 2017 dollars at an annual rate',
  'Real private nonresidential fixed investment · billions of chained 2017 dollars at an annual rate',
  'Real GDP change from the previous quarter · not annualized'];
const outputTrend=(rate:number)=>Number(rate.toFixed(2))<0?'shrank':Number(rate.toFixed(2))>0?'grew':'was flat';
const percentMetric=(index:number)=>index===1||index===2||index===5;
const rate=(bp:number)=>(bp/100).toFixed(2)+'%';
function format(value:number,index:number,delta=false){
  const amount=Math.abs(value).toLocaleString('en-US',{minimumFractionDigits:percentMetric(index)?2:1,maximumFractionDigits:percentMetric(index)?2:1});
  const sign=Number(value.toFixed(percentMetric(index)?2:1))===0?'':value<0?'−':delta?'+':'';
  return sign+(percentMetric(index)?amount+(delta?' pp':'%'):'$'+amount+'B');
}

export function ClassAnalysis({data,names}:{data:Progress;names:Names}){
  const [report,setReport]=useState<Report>();
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!data.votes.length){setReport(undefined);return}
    setFailed(false);
    setReport(undefined);
    let current=true;
    let worker:Worker;
    try{
      worker=new Worker('/class-analysis.js');
      worker.onmessage=({data:result}:{data:Report})=>{if(current)setReport(result);worker.terminate()};
      worker.onerror=()=>{if(current)setFailed(true);worker.terminate()};
      const {votes,rules,scores,live,macroShocks}=data;
      worker.postMessage({votes,rules,scores,live,macroShocks});
    }catch{setFailed(true)}
    return ()=>{current=false;worker?.terminate()};
  },[data,attempt]);
  if(!data.votes.length)return null;
  if(failed)return <p role="alert">Class analysis unavailable. <button onClick={()=>retry(n=>n+1)}>Retry analysis</button></p>;
  if(!report)return <p role="status">Calculating class results…</p>;
  return <section className="analysis" aria-label="Class analysis">
    <div className="analysis-title"><h3>Class analysis</h3>
      <span>{report.students.length} completed{report.score!==null&&<> · Mean score <b>{report.score.toFixed(1)} / {report.meetings.length}</b></>}</span>
    </div>
    {!!report.skipped&&<p role="alert">{report.skipped} runs could not be verified for comparison.</p>}
    <Discussion meetings={report.meetings}/>
    <MeetingSummary meetings={report.meetings} participants={report.participants??[]} names={names}/>
    {report.students.length?<Comparison report={report} names={names}/>:<p>Economic comparisons appear after the first completed submission.</p>}
  </section>;
}

function MeetingSummary({meetings,participants,names}:{meetings:Meeting[];participants:Participant[];names:Names}){
  const [selected,select]=useState(-1);
  const [student,choose]=useState('');
  const latest=meetings.reduce((last,m,i)=>m.count?i:last,0);
  const index=meetings[selected]?selected:latest;
  const m=meetings[index];
  const person=participants.find(p=>p.id===student),row=person?.meetings[index];
  const name=(id:string)=>names.get(id)||'Student · '+id.slice(0,6).toUpperCase();
  return <div className="analysis-meeting">
    <label>Votes by meeting<select value={selected} onChange={e=>select(+e.target.value)}>
      <option value={-1}>Latest · {meetings[latest].date}</option>
      {meetings.map((row,i)=><option key={row.date} value={i}>{row.date} · {row.count} vote{row.count===1?'':'s'}</option>)}
    </select></label>
    {!m.count?<p>No votes yet.</p>:<div aria-live="polite">
      <div className="vote-split">{(['cut','hold','raise'] as const).map(k=><span key={k} style={{width:100*m[k]/m.count+'%'}}/>)}</div>
      <div className="vote-key"><b>Cut {m.cut}</b><b>Hold {m.hold}</b><b>Raise {m.raise}</b>{m.buys!==null&&<b>Buy securities {m.buys}/{m.count}</b>}</div>
      <p>{m.hits} of {m.count} loan forecast{m.count===1?'':'s'} correct · Mean target {rate(m.target)} · Fed {rate(m.fed)}</p>
      {m.reactions&&<ParticipantSummary meeting={m}/>}
      {!!participants.length&&<label>Review participant outcomes<select value={person?.id??''} onChange={e=>choose(e.target.value)}>
        <option value="">Whole class</option>
        {participants.map(p=><option key={p.id} value={p.id}>{name(p.id)}{p.complete?'':' · In progress'}</option>)}
      </select></label>}
      {person&&(row?<ParticipantSummary meeting={{...m,count:1,reactions:row.reactions}}
        student={{name:name(person.id),complete:person.complete,score:person.score,saved:person.meetings.length,total:meetings.length,target:row.target,correct:row.correct}}/>:
        <p role="status">No saved vote for {name(person.id)} at this meeting.</p>)}
    </div>}
  </div>;
}

function ParticipantSummary({meeting:m,student}:{meeting:Meeting;student?:{name:string;complete:boolean;score:number|null;saved:number;total:number;target:number;correct:boolean}}){
  const r=m.reactions!;
  const money=(v:number)=>v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
  const signed=(v:number)=>`${v>0?'+':''}${v.toFixed(2)}`;
  const mean=student?'':'Mean ';
  return <section className="participant-summary" aria-label={student?'Individual participant consequences':'Participant consequences'}>
    <h4>{student?student.name+' · '+m.date:'Who was affected?'}</h4>
    {student?<><p>{student.complete?'Forecast score '+student.score+' / '+student.total:'In progress · '+student.saved+' / '+student.total+' votes saved'}</p>
      <p>Target {rate(student.target)} · Loan forecast {student.correct?'correct':'missed'} · Consequences ungraded</p></>:
      <p>Saved votes · {m.count} runs, including unfinished submissions · Classroom model · Ungraded</p>}
    <dl>
      <div><dt>Print works</dt><dd>{student?(r.financed?'Financing fits the budget':'Financing exceeds the budget'):r.financed+' / '+m.count+' can afford financing'} · {student?(r.shifts?'Extra shift booked':'Regular hours'):r.shifts+' / '+m.count+' book an extra shift'}</dd></div>
      <div><dt>Households</dt><dd>{mean}spent {money(r.spent)} · saved {money(r.saved)}</dd></div>
      <div><dt>Cafés</dt><dd>{mean}diners {r.cafeSales.toFixed(1)} per run</dd></div>
      <div><dt>Markets</dt><dd>{mean}stock return {signed(r.stockReturn)}% · 2-year yield {rate(r.bondYield)}</dd></div>
      {!!r.governmentCount&&<div><dt>Government</dt><dd>{mean}fiscal support {r.support.toFixed(2)} demand points{student?'':' · '+r.governmentCount+' runs'}</dd></div>}
      {!!r.tradeCount&&<div><dt>Trade</dt><dd>{mean}demand contribution {signed(r.netTrade)} points{student?'':' · '+r.tradeCount+' runs'}</dd></div>}
    </dl>
    <p>These outcomes support discussion. Forecast accuracy determines the existing score; prosperity and market returns do not add points.</p>
  </section>;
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
    {(index===3||index===4)&&<p>Each 1% GDP gap implies {index===3?'a 0.5% spending':'a 2% investment'} gap in this classroom model.</p>}
    <div className="analysis-key" aria-live="polite">
      <span>Class mean<b>{value(stat.mean)}</b></span>
      <span>Historical<b>{value(point.actual[index])}</b></span>
      {student&&<span className="student-line">{names.get(student.id)}<b>{value(student.values[q][index])}</b></span>}
      <span className="range-line">Class range<b>{value(stat.low)}{stat.high>stat.low?' – '+value(stat.high):''}</b></span>
    </div>
    {index===5&&<p>Output {outputTrend(stat.mean)} on average across student runs and {outputTrend(point.actual[index])} historically.</p>}
    <Trend quarters={quarters} index={index} q={q} student={student}/>
    <label className="analysis-slider">{point.label}<input type="range" min={0} max={quarters.length-1} value={q}
      aria-label="Outcome quarter" aria-valuetext={point.label} onChange={e=>seek(+e.target.value)}/></label>
    <p>Mean difference from history <strong>{delta(stat.mean-point.actual[index])}</strong> · Student policies {delta(stat.policy)} · Class shocks {delta(point.imposed[index])}{percentMetric(index)?' · pp = percentage points':''}</p>
  </div>;
}

function Trend({quarters,index,q,student}:{quarters:Quarter[];index:number;q:number;student?:Student}){
  const series=quarters.map(p=>p.metrics[index]);
  const history=quarters.map(p=>p.actual[index]);
  const low=Math.min(...history,...series.map(s=>s.low));
  const high=Math.max(...history,...series.map(s=>s.high));
  const x=(i:number)=>104+604*i/(quarters.length-1);
  const tick=(value:number)=>percentMetric(index)?value.toFixed(2)+'%':Math.round(value).toLocaleString('en-US');
  const y=(v:number)=>160-140*(v-low)/(high-low||1);
  const points=(values:number[])=>values.map((v,i)=>x(i)+','+y(v));
  const upper=points(series.map(s=>s.high)),lower=points(series.map(s=>s.low));
  return <svg preserveAspectRatio="none" viewBox="0 0 720 204" role="img" aria-label={metrics[index]+'. Shading shows the class range. Dashed line shows history. Use the quarter slider for values.'}>
    {[high,(high+low)/2,low].map((v,i)=><g key={i}>
      <path d={'M104 '+y(v)+'H708'} stroke="#373d48"/>
      <text x="92" y={y(v)+6} textAnchor="end">{tick(v)}</text>
    </g>)}
    {index===5&&low<0&&high>0&&<path d={'M104 '+y(0)+'H708'} stroke="#babec6" strokeDasharray="2 4"/>}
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

const change=(n:number)=>(n>0?'+':n<0?'−':'')+Math.abs(n)+' bp';
const movements=['Fell','Stayed flat','Rose'];
function Discussion({meetings}:{meetings:Meeting[]}){
  const dialog=useRef<HTMLDialogElement>(null);
  // Keep the projected case stable when live polling brings in another vote.
  const [snapshot,freeze]=useState<Meeting[]>([]);
  const [round,select]=useState(0);
  const [index,seek]=useState(0);
  const [visible,reveal]=useState(false);
  const ranked=meetings.filter(m=>m.count).sort((a,b)=>(b.count-b.hits)-(a.count-a.hits));
  if(!ranked.length&&!snapshot.length)return null;
  const meeting=snapshot[round],sample=meeting?.cases[index];
  function start(){
    freeze(ranked);select(0);seek(0);reveal(false);
    dialog.current?.showModal();
  }
  function jump(i:number){seek(i);reveal(false)}
  return <>
    <button className="quiet discuss-start" disabled={!ranked.length} onClick={start}>Start class discussion</button>
    <dialog ref={dialog} className="discussion" aria-label="Class discussion" onClose={()=>freeze([])}>
      {sample&&<div>
        <header>
          <label>Meeting · most missed first
            <select value={round} onChange={e=>{select(+e.target.value);jump(0)}}>
              {snapshot.map((m,i)=><option key={m.date} value={i}>{m.date} · {m.count-m.hits} of {m.count} missed</option>)}
            </select>
          </label>
          <button className="quiet" onClick={()=>dialog.current?.close()}>Close</button>
        </header>
        <small>Case {index+1} of {meeting.cases.length} · {sample.count} {sample.count===1?'vote':'votes'}</small>
        <h2>{sample.move===0?'The policy rate held steady.':'The policy rate '+(sample.move<0?'fell ':'rose ')+Math.abs(sample.move)+' bp.'}</h2>
        <h3>What happened to the printer’s loan rate?</h3>
        <div className="discussion-votes">
          {['Fall','Flat','Rise'].map((label,i)=><div key={label}>
            {label}<strong>{sample.forecasts[i]}</strong>
            <span style={{width:100*sample.forecasts[i]/sample.count+'%'}}/>
          </div>)}
        </div>
        <div aria-live="polite">
          {visible?<div className="discussion-answer">
            <h3>{movements[sample.outcome]} · {change(sample.policy+sample.margin)}</h3>
            <p>Policy contribution <b>{change(sample.policy)}</b> · Bank margin <b>{change(sample.margin)}</b></p>
            <p>The bank averages the current and previous policy rates, then adds its margin. The margin includes any credit shock and purchase support.</p>
          </div>:<p>What could make the bank’s quote move differently from the policy rate?</p>}
        </div>
        <footer>
          <button onClick={()=>reveal(!visible)}>{visible?'Hide outcome':'Reveal outcome'}</button>
          {meeting.cases.length>1&&<button className="quiet" onClick={()=>jump((index+1)%meeting.cases.length)}>Next case →</button>}
        </footer>
        <p>Saved votes at opening · Includes unfinished runs · 100 bp = 1 percentage point</p>
      </div>}
    </dialog>
  </>;
}

