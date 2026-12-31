export type Lesson={id:string;title:string;first:number;last:number;minutes:number;focus:string};
export type Listing = {
  id: string;
  title: string;
  concepts: string[];
  years: [number, number];
  keywords: string;
  episode?: {
    lessons: Lesson[];
    src: string;
    meetings: string[];
    scope: string;
    difficulty: string;
    minutes: number;
  };
};

export const library: Listing[] = [
  {
    id:'2007', title:'The Financial Crisis', concepts:['Monetary Policy'], years:[2007,2009],
    keywords:'housing bubble subprime bank crash Fed Federal Reserve Before the Vote Great Recession Bear Stearns Lehman quantitative easing',
    episode:{lessons:[
      {id:'full',title:'Full crisis',first:1,last:14,minutes:40,focus:'From the housing bubble to the recovery'},
      {id:'intro',title:'First warnings',first:1,last:3,minutes:10,focus:'Housing and the lag between rate cuts and loan quotes'},
      {id:'emergency',title:'Emergency cuts',first:4,last:7,minutes:15,focus:'Bear Stearns and tightening credit'},
      {id:'panic',title:'Market panic',first:8,last:11,minutes:15,focus:'Lehman Brothers and the lower bound'},
      {id:'qe',title:'Asset purchases',first:12,last:14,minutes:10,focus:'Quantitative easing and the cost of borrowing'}
    ],src:'/before-the-vote.html', meetings:['Sep 18, 2007','Oct 31, 2007','Dec 11, 2007',
      'Jan 22, 2008','Jan 30, 2008','Mar 18, 2008','Apr 30, 2008','Sep 16, 2008','Oct 8, 2008',
      'Oct 29, 2008','Dec 16, 2008','Mar 18, 2009','Jun 24, 2009','Dec 16, 2009'],
      scope:'8 chapters', difficulty:'Introductory', minutes:40}
  },
  {id:'depression', title:'The Great Depression', concepts:['Monetary Policy'], years:[1929,1933], keywords:'bank runs deflation'},
  {id:'stagflation', title:'Stagflation', concepts:['Monetary Policy'], years:[1973,1975], keywords:'inflation unemployment'},
  {id:'volcker', title:'The Volcker Shock', concepts:['Monetary Policy'], years:[1979,1982], keywords:'inflation interest rates'},
  {id:'inflation', title:'Post-Pandemic Inflation', concepts:['Monetary Policy'], years:[2021,2023], keywords:'covid Fed'},
  {id:'new-deal', title:'The New Deal', concepts:['Fiscal Policy'], years:[1933,1939], keywords:'government spending Great Depression'},
  {id:'tariffs', title:'US–China Trade War', concepts:['International Trade'], years:[2018,2020], keywords:'tariffs imports exports'},
  {id:'oil', title:'Global Oil Crisis', concepts:['Demand and Supply','International Trade'], years:[1973,1974], keywords:'supply shock embargo OPEC'},
  {id:'labor', title:'The Great Resignation', concepts:['Labor Markets'], years:[2021,2022], keywords:'quits wages employment'}
];

export const playable = library.filter((item): item is Listing & {episode: NonNullable<Listing['episode']>} =>
  !!item.episode).map(({episode,...item})=>({...item,...episode}));
export const concepts = [...new Set(library.flatMap(item=>item.concepts))];
export const initialFilters = {search:'',concept:'',decade:'',difficulty:'',duration:'',available:false};
const words=(s:string)=>s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export function matchingLessons(item:Listing,filters:typeof initialFilters){
  const episode=item.episode;
  if(!episode)return [];
  const start=Number(filters.decade);
  const terms=words(filters.search);
  return episode.lessons.filter(lesson=>{
    const dates=episode.meetings.slice(lesson.first-1,lesson.last);
    const from=Number(dates[0].slice(-4)),to=Number(dates.at(-1)!.slice(-4));
    const full=lesson.first===1&&lesson.last===episode.meetings.length;
    const text=words([item.title,...item.concepts,full?item.keywords+' '+episode.lessons.map(l=>l.title+' '+l.focus).join(' '):'Fed Federal Reserve',
      lesson.title,lesson.focus,...dates].join(' ')).join(' ');
    return (!filters.duration||lesson.minutes<=Number(filters.duration))
      && (!start||from<=start+9&&to>=start)
      && terms.every(term=>/^\d{4}$/.test(term)?+term>=from&&+term<=to:text.includes(term));
  });
}

export function findScenarios(filters:typeof initialFilters){
  const terms=words(filters.search);
  const start=Number(filters.decade);
  return library.filter(item=>{
    const {title,keywords,concepts,years:[from,to],episode}=item;
    if(filters.concept&&!concepts.includes(filters.concept))return false;
    if(filters.difficulty&&episode?.difficulty!==filters.difficulty)return false;
    if(episode)return matchingLessons(item,filters).length>0;
    const text=words([title,keywords,...concepts].join(' ')).join(' ');
    return !filters.available&&!filters.duration&&(!start||from<=start+9&&to>=start)
      && terms.every(term=>/^\d{4}$/.test(term)?+term>=from&&+term<=to:text.includes(term));
  });
}
