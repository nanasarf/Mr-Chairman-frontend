import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth, useRuntime } from './runtime';
import { courseService } from '../features/courses/service';
import './chairman.css';

const root = '/api/v1/chairman/2007';
type Room = {id: string; name: string};
type Vote = {student: string; meeting: number; move: number; forecast: number; concern: number | null};
type Progress = {enabled: boolean; votes: Vote[]};

export function Chairman({teaching = false}: {teaching?: boolean}) {
  const {api} = useRuntime();
  const {user} = useAuth();
  const [params] = useSearchParams();
  const [selected, select] = useState(params.get('room') || '');
  const path = teaching ? 'teaching' : 'learning';
  const rooms = useQuery({
    queryKey: ['user', user!.id, '2007', path],
    queryFn: ({signal}) => api.json<Room[]>(root + '/' + path, {signal}),
    refetchInterval: 30000
  });
  const room = rooms.data?.find(r => r.id === selected) ?? rooms.data?.[0];
  const url = root + '/' + room?.id;
  const progress = useQuery({
    queryKey: ['user', user!.id, '2007', path, room?.id],
    enabled: !!room,
    queryFn: ({signal}) => api.json<Progress>(url + (teaching ? '/results' : '/mine'), {signal}),
    refetchInterval: 15000
  });
  const enabled = !!room && progress.isSuccess && progress.data.enabled;
  return <section className="chairman">
    <div className="controls">
      {room && <select aria-label="Classroom" value={room.id} onChange={e => select(e.target.value)}>
        {rooms.data?.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>}
      {!teaching && <Link to="/student/join">Join a class</Link>}
      {teaching && !room && <Link to="/instructor/classrooms">Manage classes</Link>}
      {rooms.isError || progress.isError ? <span role="alert">Class access unavailable. <button onClick={() => void (room ? progress : rooms).refetch()}>Retry</button></span>
      : room && progress.data && (teaching ?
        <Professor key={room.id} room={room.id} data={progress.data} refresh={() => void progress.refetch()}/>
        : <span>{enabled ? progress.data.votes.length + ' / 3 votes saved' : 'Unassigned'}</span>)}
    </div>
    <Episode key={[user!.id,path,room?.id,enabled].join('/')} url={url} progress={!teaching && enabled ? progress.data : undefined}
      refresh={() => void progress.refetch()}/>
  </section>;
}

function Professor({room, data, refresh}: {room:string; data:Progress; refresh:()=>void}) {
  const {api} = useRuntime();
  const {user} = useAuth();
  const roster = useQuery({queryKey:['user',user!.id,'episodeRoster',room],
    queryFn: ({signal}) => courseService(api).roster(room, signal), refetchInterval:30000});
  const assign = useMutation({
    mutationFn: () => api.json(root+'/'+room+'/assignment',{method:'PUT',body:{enabled:!data.enabled}}),
    onSuccess: refresh
  });
  return <>
    <button disabled={assign.isPending} onClick={() => assign.mutate()}>{data.enabled?'Pause assignment':'Assign Before the Vote'}</button>
    {assign.isError && <span role="alert">Could not update assignment.</span>}
    <details><summary>Class results · {data.votes.filter(v=>v.meeting===3).length} finished</summary>
      {roster.isError && <p>Roster unavailable.</p>}
      {roster.data?.map(person => {
        const votes = data.votes.filter(v=>v.student===person.participantUserId);
        return <div key={person.participantUserId}><b>{person.userName || person.email}</b> · {votes.length}/3
          {votes.map(v=><div key={v.meeting}>{['Sep','Oct','Dec'][v.meeting-1]} · {v.move} bp · Loan forecast {['down','flat','up'][v.forecast]}
            {v.meeting===2 && v.concern!==null && ' · Hiring concern '+['lower','unchanged','higher'][v.concern]}</div>)}
        </div>;
      })}
    </details>
  </>;
}

function Episode({url, progress, refresh}: {url:string; progress?:Progress; refresh:()=>void}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const {api} = useRuntime();
  useEffect(() => {
    if (!progress?.enabled) return;
    const controller = new AbortController();
    async function receive(e:MessageEvent) {
      const child = frame.current?.contentWindow;
      if(!child || e.source!==child || e.origin!==location.origin || e.data?.type!=='chairman:vote') return;
      const {id,vote} = e.data;
      let ok = false;
      try {
        await api.json(url+'/votes',{method:'POST', body:vote, signal:controller.signal});
        ok = true;
      } catch { /* The episode offers a reload to reconcile an uncertain write. */ }
      if(controller.signal.aborted) return;
      child.postMessage({type:'chairman:receipt',id,ok},location.origin);
      refresh();
    }
    window.addEventListener('message',receive);
    return () => {window.removeEventListener('message',receive);controller.abort()};
  },[api,url,progress?.enabled]);
  return <iframe title="Before the Vote" ref={frame} src="/before-the-vote.html"
    onLoad={() => frame.current?.contentWindow?.postMessage({
      type:'chairman:init',enabled:!!progress?.enabled,votes:progress?.votes ?? []
    },location.origin)}/>;
}
