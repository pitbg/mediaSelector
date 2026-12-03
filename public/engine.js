// Preferencias estrictas: formato y tiempo. El resto ordena, no elimina.
export const moods = [
  {id:'fun',label:'Reírme un rato',icon:'😄',genres:['comedy']},
  {id:'thrill',label:'Tensión y adrenalina',icon:'⚡',genres:['action','thriller','crime','adventure']},
  {id:'feel',label:'Algo que me emocione',icon:'💙',genres:['drama','romance']},
  {id:'escape',label:'Escapar de la realidad',icon:'✨',genres:['fantasy','science fiction','animation','adventure']},
  {id:'dark',label:'Algo oscuro o inquietante',icon:'🌒',genres:['horror','mystery','thriller']},
  {id:'learn',label:'Descubrir algo nuevo',icon:'🌍',genres:['documentary','history']}
];
const translations={'action':'Acción','adventure':'Aventura','animation':'Animación','comedy':'Comedia','crime':'Crimen','documentary':'Documental','drama':'Drama','family':'Familiar','fantasy':'Fantasía','history':'Historia','horror':'Terror','music':'Música','mystery':'Misterio','romance':'Romance','science fiction':'Ciencia ficción','thriller':'Suspense','war':'Bélico','western':'Western','science-fiction':'Ciencia ficción','sci-fi':'Ciencia ficción'};
export const genreKey=g=>String(g).trim().toLowerCase().replace(/[-_]/g,' ').replace(/^sci fi$/,'science fiction');
export const genreLabel=g=>translations[genreKey(g)]||g;
export function eligible(items,a={}) {
  return items.filter(i=>(!a.type||a.type==='any'||i.type===a.type)&&
    (!a.time||a.time==='any'||(i.runtime!=null && i.runtime<=Number(a.time))));
}
const opts=(...entries)=>entries.map(([value,label,icon])=>({value,label,icon}));
const any={value:'any',label:'Me da igual',icon:'🎲'};
export function nextQuestion(items,a={}) {
  const pool=eligible(items,a);
  if (!pool.length) return null;
  if (!a.type && new Set(pool.map(i=>i.type)).size>1) return {
    id:'type',title:'¿Qué te apetece ver?',subtitle:'Empecemos por el formato.',
    options:opts(['movie','Una película','🎬'],['series','Una serie','📺'],['any','Me da igual','🎲'])
  };
  if (!a.time && pool.length>3 && pool.some(i=>i.runtime!=null)) {
    const limits=[30,60,90,120].filter(n=>pool.some(i=>i.runtime!=null&&i.runtime<=n)&&pool.some(i=>i.runtime==null||i.runtime>n));
    if (limits.length) return {id:'time',title:'¿Cuánto tiempo tienes?',subtitle:'En series contamos la duración aproximada de un episodio.',options:[...limits.map(n=>({value:String(n),label:'Hasta '+n+' min',icon:'⏱️'})),any]};
  }
  if (pool.length<=3) return null;
  if (!a.mood) {
    const options=moods.filter(m=>pool.some(i=>i.genres.some(g=>m.genres.includes(genreKey(g))))).map(m=>({value:m.id,label:m.label,icon:m.icon}));
    if (options.length>1) return {id:'mood',title:'¿Qué te pide el cuerpo?',subtitle:'Elige cómo te gustaría sentirte hoy.',options:[...options,any]};
  }
  const ranked=rank(pool,a);
  const moodMatches=a.mood&&a.mood!=='any'?ranked.filter(i=>i.reasons.some(r=>r.startsWith('Encaja'))):ranked;
  const focus=moodMatches.length>=3?moodMatches:ranked;
  if (!a.genre && focus.length>5) {
    const counts=new Map();
    for(const i of focus) for(const g of new Set(i.genres.map(genreKey))) counts.set(g,(counts.get(g)||0)+1);
    const options=[...counts].filter(([,n])=>n<focus.length).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([g])=>({value:g,label:genreLabel(g),icon:'🎞️'}));
    if (options.length>1) return {id:'genre',title:'¿Algún género en particular?',subtitle:'Afinemos un poquito más.',options:[...options,any]};
  }
  if (!a.era && focus.length>12 && focus.some(i=>i.year>=2015)&&focus.some(i=>i.year>0&&i.year<2015)) return {
    id:'era',title:'¿De qué época?',subtitle:'¿Algo reciente o un clásico?',
    options:opts(['recent','Desde 2015','🆕'],['classic','Antes de 2015','📼'],['any','Me da igual','🎲'])
  };
  if (!a.priority && focus.length>12 && focus.some(i=>i.rating!=null)) return {
    id:'priority',title:'¿Cómo elegimos?',subtitle:'Último toque antes de sacar las recomendaciones.',
    options:opts(['quality','Lo mejor valorado','⭐'],['surprise','Sorpréndeme','🎲'],['any','Equilibrado','👌'])
  };
  return null;
}
function jitter(id,seed) {
  let h=2166136261;
  for(const c of id+':'+seed) h=Math.imul(h^c.charCodeAt(0),16777619);
  return (h>>>0)/4294967296;
}
export function rank(items,a={},seed=0,excluded=[]) {
  const mood=moods.find(m=>m.id===a.mood);
  return eligible(items,a).filter(i=>!excluded.includes(i.id)).map(i=>{
    let score=(i.rating??6.5)*(a.priority==='quality'?1.5:0.65);
    const reasons=[], genres=i.genres.map(genreKey);
    if(mood&&genres.some(g=>mood.genres.includes(g))) {score+=15; reasons.push('Encaja con tu estado de ánimo');}
    if(a.genre&&a.genre!=='any'&&genres.includes(a.genre)) {score+=10; reasons.push('Género que te apetece');}
    if(i.year&&((a.era==='recent'&&i.year>=2015)||(a.era==='classic'&&i.year<2015))) {score+=6; reasons.push('De la época que prefieres');}
    if(a.time&&a.time!=='any') reasons.push('Dentro de tu tiempo disponible');
    if(i.rating>=8) reasons.push('Muy buena valoración');
    score+=jitter(i.id,seed)*(a.priority==='surprise'?5:0.8);
    return {...i,score,reasons};
  }).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
}
