import {expect,it} from 'vitest';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {AppRoutes} from '../src/app/router';
import {RuntimeProvider} from '../src/app/runtime';
import {ApiClient} from '../src/lib/api/client';
import {AuthSession} from '../src/lib/auth/session';
import {createQueryClient} from '../src/lib/api/query';
import {json,sessionTransport,tokens,vault} from './helpers';

function mount(path:string, role='Student', assigned=false){
  const calls:string[]=[];
  const api=new ApiClient('',undefined,sessionTransport(async(input,init)=>{
    const p=String(input);
    calls.push(p);
    if(p.endsWith('/auth/refresh'))return json(tokens(role));
    if(p.endsWith('/learning')||p.endsWith('/teaching'))return json([{id:'room',name:'Economics'}]);
    if(p.endsWith('/mine')||p.endsWith('/results'))return json({enabled:assigned,votes:[]});
    if(p.endsWith('/assignment')){assigned=JSON.parse(String(init?.body)).enabled;return json({enabled:assigned})}
    if(p.endsWith('/roster'))return json([]);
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
  const child=(screen.getByTitle('Before the Vote') as HTMLIFrameElement).contentWindow;
  window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:child,data:{type:'chairman:vote'}}));
  expect(calls.some(p=>p.endsWith('/votes')||p.endsWith('/teaching'))).toBe(false);
});
it('uses only the assigned frame and the selected classroom for a ballot',async()=>{
  const calls=mount('/student','Student',true);
  await screen.findByText('0 / 3 votes saved');
  const child=(screen.getByTitle('Before the Vote') as HTMLIFrameElement).contentWindow;
  const send=(origin:string)=>window.dispatchEvent(new MessageEvent('message',{source:child,origin,data:{type:'chairman:vote',id:'one',vote:{meeting:1,move:0,forecast:1,concern:null}}}));
  send('https://other.invalid');
  send(location.origin);
  await waitFor(()=>expect(calls.filter(p=>p.endsWith('/votes'))).toEqual(['/api/v1/chairman/2007/room/votes']));
});
it('lets a professor assign and pause the episode',async()=>{
  const calls=mount('/instructor','Instructor');
  fireEvent.click(await screen.findByText('Assign Before the Vote'));
  fireEvent.click(await screen.findByText('Pause assignment'));
  await screen.findByText('Assign Before the Vote');
  expect(calls.filter(p=>p.endsWith('/assignment'))).toHaveLength(2);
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
