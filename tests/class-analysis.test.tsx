import {afterEach,expect,it,vi} from 'vitest';
import {act,fireEvent,render,screen,within} from '@testing-library/react';
import {ClassAnalysis} from '../src/app/ClassAnalysis';
import type {Progress} from '../src/app/Chairman';
class WorkerStub{
 static instances:WorkerStub[]=[];
 onmessage?:({data}:{data:unknown})=>void;
 onerror?:()=>void;
 postMessage=vi.fn();terminate=vi.fn();
 constructor(){WorkerStub.instances.push(this)}
 send(data:unknown){act(()=>this.onmessage?.({data}))}
}
afterEach(()=>{WorkerStub.instances=[];vi.unstubAllGlobals()});
const data:Progress={assigned:true,enabled:true,finished:false,instructions:'',votes:[{student:'one',meeting:1,move:0,forecast:1,concern:null}]};
const reaction={financed:1,shifts:0,spent:48,saved:32,cafeSales:10,stockReturn:-.25,bondYield:300,governmentCount:0,support:0,tradeCount:0,netTrade:0};
const meeting=(date:string)=>({date,fed:300,count:1,cut:0,hold:1,raise:0,buys:null,hits:1,target:300,cases:[],reactions:{...reaction}});
const report=()=>({students:[],quarters:[],skipped:0,score:null,meetings:[meeting('Sep 2008'),{...meeting('Oct 2008'),reactions:{...reaction,governmentCount:1,support:.5,tradeCount:1,netTrade:-.2}}]});
it('shows current-meeting consequences with their denominators and keeps fictional outcomes ungraded',()=>{
 vi.stubGlobal('Worker',WorkerStub);
 render(<ClassAnalysis data={data} names={new Map()}/>);
 WorkerStub.instances[0].send(report());
 let panel=screen.getByRole('region',{name:'Participant consequences'});
 expect(within(panel).getByText('Government')).toBeInTheDocument();
 expect(within(panel).getByText(/Mean demand contribution -0.20 points/)).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Votes by meeting'),{target:{value:'0'}});
 panel=screen.getByRole('region',{name:'Participant consequences'});
 expect(within(panel).queryByText('Government')).not.toBeInTheDocument();
 expect(within(panel).queryByText('Trade')).not.toBeInTheDocument();
 expect(within(panel).getByText(/1 \/ 1 can afford financing/)).toBeInTheDocument();
 expect(within(panel).getByText(/prosperity and market returns do not add points/)).toBeInTheDocument();
 expect(WorkerStub.instances[0].postMessage.mock.calls[0][0].votes).toEqual(data.votes);
});
it('discards old classroom reports while a new snapshot is being computed',()=>{
 vi.stubGlobal('Worker',WorkerStub);
 const view=render(<ClassAnalysis data={data} names={new Map()}/>);
 const old=WorkerStub.instances[0];old.send(report());
 expect(screen.getByText('Who was affected?')).toBeInTheDocument();
 view.rerender(<ClassAnalysis data={{...data,instructions:'New classroom snapshot'}} names={new Map()}/>);
 expect(screen.queryByText('Who was affected?')).not.toBeInTheDocument();
 old.send(report());
 expect(screen.queryByText('Who was affected?')).not.toBeInTheDocument();
 WorkerStub.instances[1].send(report());
 expect(screen.getByText('Who was affected?')).toBeInTheDocument();
 expect(old.terminate).toHaveBeenCalled();
});
it('offers retry after worker failure without keeping an earlier report visible',()=>{
 vi.stubGlobal('Worker',WorkerStub);
 render(<ClassAnalysis data={data} names={new Map()}/>);
 act(()=>WorkerStub.instances[0].onerror?.());
 expect(screen.getByRole('alert')).toHaveTextContent('Class analysis unavailable');
 fireEvent.click(screen.getByRole('button',{name:'Retry analysis'}));
 expect(WorkerStub.instances).toHaveLength(2);
 expect(screen.getByRole('status')).toHaveTextContent('Calculating class results');
});
it('compares an individual with the class and distinguishes unfinished votes from completed forecast scores',()=>{
 vi.stubGlobal('Worker',WorkerStub);
 render(<ClassAnalysis data={data} names={new Map([['one','Ama'],['partial','Kojo']])}/>);
 const output={...report(),participants:[
  {id:'one',complete:true,score:2,meetings:[{target:300,correct:true,reactions:{...reaction}},{target:275,correct:true,reactions:{...reaction,spent:60,saved:20}}]},
  {id:'partial',complete:false,score:null,meetings:[{target:325,correct:false,reactions:{...reaction,spent:30,saved:50}}]}
 ]};
 WorkerStub.instances[0].send(output);
 fireEvent.change(screen.getByLabelText('Review participant outcomes'),{target:{value:'partial'}});
 expect(screen.getByRole('status')).toHaveTextContent('No saved vote for Kojo at this meeting');
 expect(screen.queryByRole('region',{name:'Individual participant consequences'})).not.toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Votes by meeting'),{target:{value:'0'}});
 let person=screen.getByRole('region',{name:'Individual participant consequences'});
 expect(within(person).getByText('In progress · 1 / 2 votes saved')).toBeInTheDocument();
 expect(within(person).getByText(/spent \$30.00 · saved \$50.00/)).toBeInTheDocument();
 expect(within(person).queryByText(/Forecast score/)).not.toBeInTheDocument();
 expect(screen.getByRole('region',{name:'Participant consequences'})).toHaveTextContent('Mean spent $48.00');
 fireEvent.change(screen.getByLabelText('Review participant outcomes'),{target:{value:'one'}});
 person=screen.getByRole('region',{name:'Individual participant consequences'});
 expect(within(person).getByText('Forecast score 2 / 2')).toBeInTheDocument();
 expect(within(person).getByText(/Target 3.00% · Loan forecast correct/)).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Review participant outcomes'),{target:{value:''}});
 expect(screen.queryByRole('region',{name:'Individual participant consequences'})).not.toBeInTheDocument();
 expect(WorkerStub.instances[0].postMessage).toHaveBeenCalledTimes(1);
});
