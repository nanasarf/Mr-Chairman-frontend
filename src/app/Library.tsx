import {Link} from 'react-router-dom';
import {useState} from 'react';
import {matchingLessons,concepts,findScenarios,initialFilters,library,playable} from './scenarios';

const decades=[...new Set(library.flatMap(({years:[a,b]})=>
  Array.from({length:Math.floor(b/10)-Math.floor(a/10)+1},(_,i)=>(Math.floor(a/10)+i)*10)))].sort();
const levels=[...new Set(playable.map(s=>s.difficulty))];

export function Library({select,setup,assigned}:{assigned?:{id:string;url:string};select:(id:string)=>void;setup?:(id:string,lesson:string)=>void}){
  const [filters,set]=useState(initialFilters);
  const matches=findScenarios(filters);
  const groups=concepts.map(name=>({
    name,items:matches.filter(s=>(filters.concept||s.concepts[0])===name)
  }));
  return <section className="catalog" aria-label="Scenario library">
    <h1>Scenario library</h1>
    <input type="search" aria-label="Search scenarios" placeholder="Search by event, concept or year" value={filters.search}
      onChange={e=>set({...filters,search:e.target.value})}/>
    <div className="facets">
      <select aria-label="Concept" value={filters.concept} onChange={e=>set({...filters,concept:e.target.value})}>
        <option value="">All concepts</option>{concepts.map(c=><option key={c}>{c}</option>)}
      </select>
      <select aria-label="Period" value={filters.decade} onChange={e=>set({...filters,decade:e.target.value})}>
        <option value="">All periods</option>{decades.map(d=><option key={d} value={d}>{d}s</option>)}
      </select>
      <select aria-label="Difficulty" value={filters.difficulty} onChange={e=>set({...filters,difficulty:e.target.value})}>
        <option value="">All levels</option>{levels.map(d=><option key={d}>{d}</option>)}
      </select>
      <select aria-label="Estimated time" value={filters.duration} onChange={e=>set({...filters,duration:e.target.value})}>
        <option value="">Any length</option>{[10,20,45].map(t=><option key={t} value={t}>Up to {t} min</option>)}
      </select>
    </div>
    <div className="catalog-tools">
      <label><input type="checkbox" checked={filters.available} onChange={e=>set({...filters,available:e.target.checked})}/>Released only</label>
      <span role="status">{matches.length ? matches.length+' scenario'+(matches.length===1?'':'s'):'No matches'}</span>
      <button onClick={()=>set(initialFilters)}>Reset filters</button>
    </div>
    {groups.map(({name,items})=>items.length>0&&<section key={name}>
      <h2>{name}</h2>
      {items.map(item=>{
        const {id,title,years,episode}=item;
        const lessons=matchingLessons(item,filters);
        return episode?<div key={id}>
        <button className="catalog-row released" onClick={()=>select(id)}>
          <span>{years.join('–')}</span><strong>{title}
            <small>{episode.scope} · {episode.meetings.length} meetings · {episode.difficulty} · Full scenario ~{episode.minutes} min</small>
          </strong><span>View scenario →</span>
        </button>
        {assigned?.id===id?<p>Already assigned · <Link to={assigned.url}>Manage assignment →</Link></p>:setup&&<div className="lesson-list">
          {lessons.map(l=><button key={l.id} onClick={()=>setup(id,l.id)}>
            <span><b>{l.title}</b> · ~{l.minutes} min
              <small>{episode.meetings[l.first-1]} – {episode.meetings[l.last-1]} · {l.last-l.first+1} meetings</small>
              <small>{l.focus}</small>
            </span>
            <strong>Set up →</strong>
          </button>)}
        </div>}
        {!setup&&filters.duration&&<p>{lessons.map(l=>l.title+' · ~'+l.minutes+' min').join(' / ')}</p>}
        </div>:
        <div key={id} className="catalog-row"><span>{years.join('–')}</span><strong>{title}</strong><span>Planned</span></div>})}
    </section>)}
  </section>;
}
