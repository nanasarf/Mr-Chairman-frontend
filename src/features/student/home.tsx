import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate,useParams } from 'react-router-dom';
import { useAuth, useRuntime } from '../../app/runtime';
import { courseService } from '../courses/service';
import { keys } from '../../lib/api/query';
import { AdmissionStatusCard } from './admission';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { getClassroomAdmissionMessage, getSessionAdmissionMessage } from '../../lib/errors/admission';
const norm = (v: string) => v.trim().toLowerCase();

export function StudentHome() {
  const { api } = useRuntime(); const { user } = useAuth(); const qc = useQueryClient();
  const [classCode, setClassCode] = useState('');
  const req = useQuery({ queryKey: keys.myClassroomJoinRequests(user!.id), queryFn: ({ signal }) => courseService(api).myClassroomJoinRequests(signal), refetchOnWindowFocus: true, refetchOnReconnect: true });
  const classes = useQuery({ queryKey: keys.myClassrooms(user!.id), queryFn: ({ signal }) => courseService(api).myClassrooms(signal), refetchOnWindowFocus: true, refetchOnReconnect: true });
  const classroomJoin = useMutation({ mutationFn: () => courseService(api).requestClassroomJoin(classCode.trim()), onSuccess: async () => { setClassCode(''); await Promise.all([qc.invalidateQueries({ queryKey: keys.myClassroomJoinRequests(user!.id) }), qc.invalidateQueries({ queryKey: keys.myClassrooms(user!.id) })]); } });
  const latest = req.data?.[0]; const member = classes.data?.find(x => latest && x.classroomId === latest.classroomId) ?? classes.data?.[0];
  return <><header className="page-heading"><p className="eyebrow">Student workspace</p><h1>Class access</h1></header><section className="card"><h2>Join a classroom</h2><p>Use the <strong>classroom code</strong> shared by your instructor.</p>{req.isPending || classes.isPending ? <LoadingState label="Checking classroom access"/> : member && latest?.status==='Approved' ? <AdmissionStatusCard title="Classroom access" status="Approved">You are a member of {member.name}.</AdmissionStatusCard> : latest && norm(latest.status) === 'pending' ? <AdmissionStatusCard title="Classroom access" status="Pending">Waiting for instructor approval.</AdmissionStatusCard> : <form className="input-row" onSubmit={e => { e.preventDefault(); if (classCode.trim()) classroomJoin.mutate(); }}><label htmlFor="classroom-code">Classroom code</label><input id="classroom-code" value={classCode} onChange={e => setClassCode(e.target.value.toUpperCase())} required/><button disabled={classroomJoin.isPending}>{classroomJoin.isPending ? 'Sending…' : 'Request to join'}</button></form>}{!member && latest && norm(latest.status) === 'rejected' && <p role="status">Your classroom request was not approved. Check the code with your instructor and submit a new request.</p>}{classroomJoin.error && <p role="alert">{getClassroomAdmissionMessage(classroomJoin.error)}</p>}</section><Link to="/student">Browse episodes</Link></>;
}
export function StudentClassroomsPage(){
  const {api}=useRuntime();const {user}=useAuth();const classes=useQuery({queryKey:keys.myClassrooms(user!.id),queryFn:({signal})=>courseService(api).myClassrooms(signal)});
  return <><header className="page-heading"><h1>My classrooms</h1><p>Select a class to see your assignment.</p><Link to="/student/join">Classroom access</Link></header>{classes.isPending?<LoadingState label="Loading your classrooms"/>:classes.isError?<ErrorState error={classes.error} retry={()=>void classes.refetch()}/>:!classes.data.length?<EmptyState title="No classrooms yet"><p>Use your instructor’s classroom code to request membership.</p></EmptyState>:<div className="card-grid">{classes.data.map(c=><article className="card" key={c.classroomId}><h2>{c.name}</h2><Link className="button-link" to={`/student/classrooms/${c.classroomId}`}>Open classroom</Link></article>)}</div>}</>;
}
export function StudentClassroomPage(){
  const {classroomId=''}=useParams();const {api}=useRuntime();const {user}=useAuth();
  const classes=useQuery({queryKey:keys.myClassrooms(user!.id),queryFn:({signal})=>courseService(api).myClassrooms(signal)});
  if(classes.isPending)return <LoadingState label="Confirming classroom membership"/>;
  if(classes.isError)return <ErrorState error={classes.error} retry={()=>void classes.refetch()}/>;
  const classroom=classes.data.find(c=>c.classroomId===classroomId);
  if(!classroom)return <section className="state"><h1>Classroom unavailable</h1><p>Join this classroom and wait for instructor approval before entering.</p><Link to="/student">Return to your workspace</Link></section>;
  return <><header className="page-heading"><Link to="/student/classrooms">← My classrooms</Link><h1>{classroom.name}</h1></header><Link to={`/student?room=${classroomId}`}>View episode</Link></>;
}

export function SessionsPage(){return <Link to="/student">View assigned episodes</Link>}
