import {expect,it,vi} from 'vitest';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {AppRoutes} from '../src/app/router';
import {RuntimeProvider} from '../src/app/runtime';
import {ApiClient} from '../src/lib/api/client';
import {AuthSession} from '../src/lib/auth/session';
import {createQueryClient} from '../src/lib/api/query';
import {json,sessionTransport,tokens,vault} from './helpers';

function mount(path:string, role='Student', assigned=false,history:unknown[]=[],report:object={},ready?:Promise<void>){
  const calls:string[]=[];
  let exists=assigned,finished=false;
  const api=new ApiClient('',undefined,sessionTransport(async(input,init)=>{
    const p=String(input);
    calls.push(p);
    if(p.endsWith('/auth/refresh'))return json(tokens(role));
    if(p.endsWith('/learning')||p.endsWith('/teaching'))return json([{id:'room',name:'Economics'}]);
    if(p.endsWith('/progress'))return json(history);
    if(p.endsWith('/profile'))return json({displayName:'Student'});
    if(p.endsWith('/mine')||p.endsWith('/results')){await ready;return json({assigned:exists,enabled:assigned,finished,votes:[],...report})}
    if(p.endsWith('/assignment')){exists=true;assigned=JSON.parse(String(init?.body)).enabled;finished=!!JSON.parse(String(init?.body)).finished;return json({enabled:assigned})}
    if(p.endsWith('/roster'))return json([]);
    if(p.endsWith('/practice'))return json({revision:1});
    if(p.endsWith('/votes'))return json({meeting:1});
    throw new Error(p);
  }));
  const auth=new AuthSession(api,vault(tokens(role))),queries=createQueryClient();
  render(<RuntimeProvider runtime={{api,auth,queries}}><MemoryRouter initialEntries={[path]}><AppRoutes/></MemoryRouter></RuntimeProvider>);
  return calls;
}

it('keeps student previews available while blocking unassigned writes',async()=>{
  const calls=mount('/student');
  await screen.findByText('Unassigned');
  const child=(screen.getByTitle('The Financial Crisis') as HTMLIFrameElement).contentWindow;
  window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:child,data:{type:'chairman:vote'}}));
  expect(calls.some(p=>p.endsWith('/votes')||p.endsWith('/teaching'))).toBe(false);
});
it('uses only the assigned frame and the selected classroom for a ballot',async()=>{
  const calls=mount('/student','Student',true);
  await screen.findByText('0 / 3 votes saved');
  const child=(screen.getByTitle('The Financial Crisis') as HTMLIFrameElement).contentWindow;
  const send=(origin:string)=>window.dispatchEvent(new MessageEvent('message',{source:child,origin,data:{type:'chairman:vote',id:'one',vote:{meeting:1,move:0,forecast:1,concern:null}}}));
  send('https://other.invalid');
  send(location.origin);
  await waitFor(()=>expect(calls.filter(p=>p.endsWith('/votes'))).toEqual(['/api/v1/chairman/2007/room/votes']));
});
function dialogSupport(){
  HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
  HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
}
it('expands the scenario and exits without replacing the player or writing a vote',async()=>{
  const calls=mount('/student','Student',true);
  await screen.findByText('0 / 3 votes saved');
  const player=screen.getByTitle('The Financial Crisis') as HTMLIFrameElement;
  const message=(source:Window|null,origin:string)=>window.dispatchEvent(new MessageEvent('message',{
    source,origin,data:{type:'chairman:workspace',active:true}
  }));
  message(player.contentWindow,'https://other.invalid');
  expect(screen.queryByRole('region',{name:'Scenario workspace'})).toBeNull();
  message(player.contentWindow,location.origin);
  await screen.findByRole('region',{name:'Scenario workspace'});
  await waitFor(()=>expect(document.body.style.overflow).toBe('hidden'));
  fireEvent.click(screen.getByRole('button',{name:'Exit scenario'}));
  await waitFor(()=>expect(screen.queryByRole('region',{name:'Scenario workspace'})).toBeNull());
  expect(screen.getByTitle('The Financial Crisis')).toBe(player);
  await waitFor(()=>expect(document.body.style.overflow).not.toBe('hidden'));
  expect(calls.some(p=>p.endsWith('/votes'))).toBe(false);
});
it('waits for assignment data before mounting professor actions',async()=>{
  let release!:()=>void;
  const ready=new Promise<void>(resolve=>{release=resolve});
  const calls=mount('/instructor','Instructor',false,[],{},ready);
  await waitFor(()=>expect(calls).toContain('/api/v1/chairman/2007/room/results'));
  expect(screen.getByText('Loading assignment…')).toHaveAttribute('role','status');
  expect(screen.queryByTitle('The Financial Crisis')).toBeNull();
  release();
  await screen.findByTitle('The Financial Crisis');
  expect(screen.queryByText('Loading assignment…')).toBeNull();
});
it('assigns through the correct episode frame and keeps professors in preview',async()=>{
  dialogSupport();
  const calls=mount('/instructor','Instructor');
  await screen.findByText('Economics');
  await waitFor(()=>expect(calls.some(p=>p.endsWith('/results'))).toBe(true));
  const child=(screen.getByTitle('The Financial Crisis') as HTMLIFrameElement).contentWindow;
  const send=(type:string)=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:child,data:{type}}));
  send('chairman:vote');
  await waitFor(()=>{send('chairman:manage');expect(screen.getByRole('dialog')).toBeVisible()});
  fireEvent.click(screen.getByText('Assign simulation'));
  await waitFor(()=>expect(calls).toContain('/api/v1/chairman/2007/room/assignment'));
  expect(calls.some(p=>p.endsWith('/votes'))).toBe(false);
});
it('pauses, resumes and closes a specific assignment',async()=>{
  dialogSupport();
  mount('/instructor/assignments','Instructor',true);
  for(const button of ['Pause','Resume','Mark as finished']){
    fireEvent.click(await screen.findByRole('button',{name:button}));
    fireEvent.click(screen.getByRole('dialog').querySelector('button:last-child')!);
    await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  }
  await screen.findByText('Final rankings');
  expect(screen.queryByText('Resume')).toBeNull();
});
it('blocks students from professor actions',async()=>{
  const calls=mount('/instructor');
  await screen.findByText('This workspace is unavailable to your account');
  expect(calls.some(p=>p.includes('/chairman/'))).toBe(false);
});
it.each(['/simulation/123','/student/sessions/123/world','/instructor/scenarios'])('retires %s',async path=>{
  const calls=mount(path);
  await screen.findByText('Page not found');
  expect(calls.filter(p=>!p.includes('/auth/'))).toEqual([]);
});

it('filters by concept and overlapping years without launching planned simulations',async()=>{
  const calls=mount('/student?view=library');
  await screen.findByText('Unassigned');
  const search=screen.getByRole('searchbox');
  fireEvent.change(search,{target:{value:'1974'}});
  expect(screen.getByText('Stagflation')).toBeVisible();
  expect(screen.getByText('Global Oil Crisis')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Concept'),{target:{value:'International Trade'}});
  expect(screen.queryByText('Stagflation')).toBeNull();
  expect(screen.getByText('Global Oil Crisis')).toBeVisible();
  fireEvent.click(screen.getByLabelText('Released only'));
  expect(screen.getByText('No matches')).toBeVisible();
  fireEvent.click(screen.getByText('Reset filters'));
  fireEvent.change(search,{target:{value:'housing 2008'}});
  fireEvent.click(screen.getByText('View scenario →'));
  expect(screen.getByTitle('The Financial Crisis')).toBeVisible();
  expect(calls.some(p=>p.includes('/oil/')||p.includes('/stagflation/'))).toBe(false);
});

it('keeps saved work visible without counting partial runs or joining streaks across classes',async()=>{
  const row={scenario:'2007',enabled:true,finished:false,first:2,last:3,room:'a',classroom:'Macro',
    score:2,forecasts:[{predicted:0,outcome:0},{predicted:2,outcome:2}]};
  const calls=mount('/student/progress','Student',false,[
    row,
    {...row,room:'b',classroom:'Trade',score:0,last:2,forecasts:[{predicted:0,outcome:1}],finished:true,enabled:false},
    {...row,room:'c',classroom:'Money',score:null,forecasts:[{predicted:1,outcome:1}]},
  ]);
  await screen.findByText('67%');
  expect(screen.getByText('2 / 3')).toBeVisible();
  expect(screen.getByText('0 / 1 correct')).toBeVisible();
  expect(screen.getByText('1 / 2 saved')).toBeVisible();
  expect(screen.getByText('Best streak').querySelector('strong')).toHaveTextContent('2');
  expect(calls.filter(p=>p.includes('/chairman/'))).not.toContainEqual(expect.stringMatching(/results|votes|teaching/));
  fireEvent.change(screen.getByRole('combobox',{name:'Class'}),{target:{value:'c'}});
  expect(screen.getByText('Forecast accuracy')).toBeVisible();
  expect(screen.getByRole('link',{name:'Open scenario →'})).toHaveAttribute('href','/student?room=c&scenario=2007');
  fireEvent.click(screen.getByText(/Review forecasts/));
  expect(screen.getByText('Oct 31, 2007')).toBeVisible();
  expect(screen.getByText('✓ Stayed flat')).toBeVisible();
});
it('shows a useful empty profile without making classroom requests',async()=>{
  const calls=mount('/student/progress');
  await screen.findByText('No assignments yet');
  expect(calls).toContain('/api/v1/chairman/progress');
  expect(calls.some(p=>p.endsWith('/learning'))).toBe(false);
});
it('keeps the student progress page out of the professor workspace',async()=>{
  const calls=mount('/student/progress','Instructor');
  await screen.findByText('This workspace is unavailable to your account');
  expect(calls).not.toContain('/api/v1/chairman/progress');
});

it('finds a short 2009 lesson, prefills it and waits for professor confirmation',async()=>{
  dialogSupport();
  const calls=mount('/instructor?view=library','Instructor');
  await screen.findByText('Economics');
  fireEvent.change(screen.getByLabelText('Estimated time'),{target:{value:'10'}});
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'2009 easing'}});
  expect(screen.queryByText('First warnings')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/Asset purchases/}));
  await screen.findByRole('dialog');
  expect(screen.getByLabelText('Start')).toHaveValue('12');
  expect(screen.getByLabelText('End')).toHaveValue('14');
  expect(calls.some(p=>p.endsWith('/assignment'))).toBe(false);
  fireEvent.change(screen.getByLabelText('Meeting preset'),{target:{value:'emergency'}});
  expect(screen.getByLabelText('Start')).toHaveValue('4');
  expect(screen.getByLabelText('End')).toHaveValue('7');
  fireEvent.click(screen.getByText('Cancel'));
  expect(calls.some(p=>p.endsWith('/assignment'))).toBe(false);
});
it('keeps existing assignments intact when a professor picks another period',async()=>{
  const calls=mount('/instructor?view=library','Instructor',true);
  fireEvent.click(await screen.findByRole('link',{name:/Manage assignment/}));
  await screen.findByText('Class progress');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls.some(p=>p.endsWith('/assignment'))).toBe(false);
});
it('shows lesson duration matches without offering student setup',async()=>{
  mount('/student?view=library');
  await screen.findByText('Unassigned');
  fireEvent.change(screen.getByLabelText('Estimated time'),{target:{value:'10'}});
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'2008'}});
  expect(screen.getByText('No matches')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Estimated time'),{target:{value:'20'}});
  expect(screen.getByText(/Emergency cuts/)).toBeVisible();
  expect(screen.queryByRole('button',{name:/Set up/})).toBeNull();
});

it('rehearses a draft without writing votes or losing the setup',async()=>{
  dialogSupport();
  const calls=mount('/instructor?view=library','Instructor');
  fireEvent.click(await screen.findByRole('button',{name:/Market panic/}));
  const setup=await screen.findByRole('dialog');
  fireEvent.change(screen.getByLabelText('Class instructions (optional)'),{target:{value:'Watch credit.'}});
  fireEvent.change(screen.getByLabelText('Bank margin shock'),{target:{value:'50'}});
  fireEvent.click(screen.getByText('Try as student'));
  expect(setup).toHaveAccessibleName('Student preview');
  expect(screen.queryByRole('button',{name:'Assign simulation'})).toBeNull();
  const preview=screen.getByTitle('Lesson preview') as HTMLIFrameElement;
  expect(preview.src).toContain('first=8&last=11&policy=31&shockMeeting=8&shockBp=50');
  const child=preview.contentWindow!;
  const reply=vi.spyOn(child,'postMessage');
  const send=(origin:string,type:string)=>window.dispatchEvent(new MessageEvent('message',{source:child,origin,data:{type,id:'trial'}}));
  send('https://other.invalid','chairman:vote');
  send(location.origin,'chairman:manage');
  expect(reply).not.toHaveBeenCalled();
  send(location.origin,'chairman:vote');
  expect(reply).toHaveBeenCalledWith({type:'chairman:receipt',id:'trial',ok:true},location.origin);
  fireEvent.click(screen.getByText('Restart'));
  expect(screen.getByTitle('Lesson preview')).not.toBe(preview);
  fireEvent.click(screen.getByText('Back to setup'));
  expect(screen.getByLabelText('Class instructions (optional)')).toHaveValue('Watch credit.');
  expect(screen.getByLabelText('Bank margin shock')).toHaveValue('50');
  expect(screen.getByLabelText('Meeting preset')).toHaveValue('panic');
  expect(calls.some(p=>/\/(votes|assignment)$/.test(p))).toBe(false);
});

import {gradebook,gradeCsv} from '../src/app/Chairman';
const sampleGrades=[
  {id:'first1',name:'Sam',score:2,votes:[]},
  {id:'second',name:'Sam',score:2,votes:[]},
  {id:'third3',name:'Ana',score:0,votes:[]},
  {id:'fourth',name:'=SUM(1,2)',votes:[{student:'fourth',meeting:2,move:-25,forecast:1,purchases:false,concern:2}]},
  {id:'fifth5',name:'Jo',votes:[]}
];
it('keeps competition ranks, zero scores and distinct names when filtering the gradebook',()=>{
  const rows=gradebook(sampleGrades,'','All students');
  expect(rows.map(r=>r.rank)).toEqual([1,1,3,undefined,undefined]);
  expect(rows[0].name).not.toBe(rows[1].name);
  expect(gradebook(sampleGrades,' ANA ','Submitted')[0]).toMatchObject({score:0,rank:3});
  expect(gradebook(sampleGrades,'','Not started').map(r=>r.name)).toEqual(['Jo']);
  expect(gradebook(sampleGrades,'Sam','In progress')).toHaveLength(0);
});
it('exports only the selected rows and aligns decisions by meeting without scoring partial work',()=>{
  const csv=gradeCsv(gradebook(sampleGrades,'','In progress'),['Day 1','Day 2'],'Econ "A"','Crisis','Active');
  expect(csv.trim().split('\r\n')).toHaveLength(2);
  expect(csv).not.toContain('Ana');
  expect(csv).toContain('"Econ ""A"""');
  expect(csv).toContain("'=SUM(1,2)");
  expect(csv).toContain('"In progress",1,"",2,"","","","","",-25,"Flat","No","Higher"');
  expect(csv).not.toContain('fourth');
});
it('sends optional practice only from the assigned frame and keeps it separate from votes',async()=>{
  const calls=mount('/student','Student',true,[],{practiceRevision:0});
  await screen.findByText('0 / 3 votes saved');
  const source=(screen.getByTitle('The Financial Crisis') as HTMLIFrameElement).contentWindow;
  const send=(origin:string)=>window.dispatchEvent(new MessageEvent('message',{origin,source,
    data:{type:'chairman:practice',id:'save',body:{revision:0,meetings:1,work:{}}}}));
  send('https://invalid.test');
  send(location.origin);
  await screen.findByText('Practice saved');
  expect(calls.filter(p=>p.endsWith('/practice'))).toEqual(['/api/v1/chairman/2007/room/practice']);
  expect(calls.some(p=>p.endsWith('/votes'))).toBe(false);
});
it('reports accuracy only for answered prompts and leaves rankings separate',async()=>{
  mount('/instructor/assignments','Instructor',true,[],{practice:{
    one:{answered:2,hits:[2,0,1],checks:[false],replays:1,stress:0,guided:1,reasons:{}},
    two:{answered:0,hits:[0,0,0],checks:[],replays:0,stress:0,guided:0,reasons:{}}
  }});
  const report=await screen.findByRole('region',{name:'Practice insights'});
  expect(report).toHaveTextContent('2 / 2');
  expect(report).toHaveTextContent('0 / 1');
  expect(report).toHaveTextContent('1 guided');
});

