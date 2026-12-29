export type Listing = {
  id: string;
  title: string;
  concepts: string[];
  years: [number, number];
  keywords: string;
  episode?: {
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
    episode:{src:'/before-the-vote.html', meetings:['Sep 18, 2007','Oct 31, 2007','Dec 11, 2007',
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

export function findScenarios(filters:typeof initialFilters){
  const terms=words(filters.search);
  const start=Number(filters.decade);
  return library.filter(({title,keywords,concepts,years:[from,to],episode})=>{
    const text=words([title,keywords,...concepts].join(' ')).join(' ');
    return (!filters.available || !!episode)
      && (!filters.concept || concepts.includes(filters.concept))
      && (!filters.decade || (from<=start+9 && to>=start))
      && (!filters.difficulty || episode?.difficulty===filters.difficulty)
      && (!filters.duration || (episode && episode.minutes<=Number(filters.duration)))
      && terms.every(term=>/^\d{4}$/.test(term) ? +term>=from && +term<=to : text.includes(term));
  });
}
