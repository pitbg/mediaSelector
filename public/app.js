import {nextQuestion,rank,eligible,genreLabel} from './engine.js';
const screen=document.querySelector('#screen'), library=document.querySelector('#library'), refresh=document.querySelector('#refresh');
let catalog=[], sources=[], answers={}, history=[], excluded=[], seed=Date.now(), mode='quiz', selected=null, busy=false;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const button=(text,action,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b;};
function reset(){answers={};history=[];excluded=[];seed=Date.now();selected=null;mode='quiz';render();}
function back(){if(mode!=='quiz'){mode='quiz';selected=null;}const last=history.pop();if(last)delete answers[last];render();}
function header(k,title,sub){screen.append(el('p','eyebrow',k),el('h1','',title),el('p','sub',sub));}
function actions(...buttons){const row=el('div','actions');row.append(...buttons);screen.append(row);}
function showLibrary(){
  library.replaceChildren();
  for(const s of sources){
    if(s.state==='disabled')continue;
    library.append(el('span','chip',(s.name==='Radarr'?'🎬 ':'📺 ')+s.count+' '+(s.name==='Radarr'?'películas':'series')));
    if(s.state==='error'||s.state==='stale')library.append(el('div','warning',s.name+': '+s.message+(s.state==='stale'?' Mostrando la última copia disponible.':'')));
  }
}
async function load(force=false){
  if(busy)return;busy=true;refresh.disabled=true;screen.setAttribute('aria-busy','true');
  screen.replaceChildren(el('div','loading','Buscando en tu biblioteca…'));
  try{
    const r=await fetch('/api/catalog'+(force?'?refresh=1':''));if(!r.ok)throw Error();
    const data=await r.json();catalog=data.items;sources=data.sources;showLibrary();reset();
  }catch{screen.replaceChildren();header('Sin conexión','No hemos podido cargar la biblioteca','Comprueba que mediaSelector está en marcha y vuelve a intentarlo.');actions(button('Reintentar',()=>load(true),'primary'));}
  finally{busy=false;refresh.disabled=false;screen.setAttribute('aria-busy','false');}
}
function render(){
  screen.replaceChildren();
  if(!catalog.length){
    header('Tu biblioteca','No hay títulos disponibles','Configura Sonarr o Radarr, o comprueba que tienes contenido descargado. Solo mostramos contenido con archivos registrados.');
    actions(button('Volver a consultar',()=>load(true),'primary'));return;
  }
  if(mode==='chosen'&&selected){
    screen.append(el('div','selection','🍿'));
    header('Decisión tomada',selected.title,'¡A disfrutar! Busca este título en tu reproductor habitual.');
    if(selected.poster){const img=el('img','selection-poster');img.src=selected.poster;img.alt='';img.onerror=()=>img.remove();screen.append(img);}
    actions(button('Elegir otra cosa',()=>{mode='results';render();},'primary'),button('Empezar de nuevo',reset));return;
  }
  const pool=eligible(catalog,answers);
  if(!pool.length){
    header('Sin coincidencias','Hoy lo estamos poniendo difícil','No hay títulos que cumplan el formato y tiempo elegidos. Puedes cambiar la última respuesta.');
    actions(button('Cambiar respuesta',back,'primary'),button('Empezar de nuevo',reset));return;
  }
  const q=mode==='quiz'?nextQuestion(catalog,answers):null;
  if(q){
    const progress=el('div','progress');progress.setAttribute('aria-label',history.length+' respuestas completadas');
    for(let i=0;i<6;i++)progress.append(el('span',i<=history.length?'done':''));
    screen.append(progress);
    header('Tu sesión de hoy · '+(history.length+1),q.title,q.subtitle);
    const options=el('div','options');
    for(const o of q.options){const b=button('',()=>{answers[q.id]=o.value;history.push(q.id);render();},'option');b.append(el('span','emoji',o.icon),el('span','',o.label),el('span','arrow','›'));options.append(b);}
    screen.append(options);
    if(history.length)actions(button('← Atrás',back),button('Ver sugerencias ya',()=>{mode='results';render();}));
    return;
  }
  mode='results';renderResults();
}
function mediaCard(item,index){
  const card=el('article','media'+(index===0?' hero':''));
  const poster=el('div','poster');poster.append(el('span','placeholder',item.type==='movie'?'🎬':'📺'));
  if(item.poster){const img=el('img');img.src=item.poster;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();poster.append(img);}
  if(index===0)poster.append(el('span','ribbon','Nuestra elección'));
  const body=el('div','body');body.append(el('h2','',item.title));
  const meta=[item.type==='movie'?'Película':'Serie',item.year,item.runtime?item.runtime+' min'+(item.type==='series'?'/ep.':''):null,item.rating?'★ '+item.rating+'/10':null,item.episodes?item.episodes+' ep. disponibles':null].filter(Boolean);
  body.append(el('div','meta',meta.join(' · ')));
  if(item.genres.length)body.append(el('div','genres',item.genres.map(genreLabel).join(' · ')));
  body.append(el('p','why',item.reasons.length?item.reasons.join(' · '):'Una alternativa de tu biblioteca que cumple los filtros.'));
  if(item.overview){const detail=el('details','overview');detail.append(el('summary','','Sinopsis'),el('p','',item.overview));body.append(detail);}
  body.append(button('¡Me quedo con esta!',()=>{selected=item;mode='chosen';render();},index===0?'primary':'secondary'));
  card.append(poster,body);return card;
}
function renderResults(){
  const ranked=rank(catalog,answers,seed,excluded), shown=ranked.slice(0,3);
  header('Tu próxima historia',shown.length?'Hoy toca ver…':'¡Se acabaron las opciones!',shown.length?'De tu biblioteca, elegidas según lo que te apetece.':'Puedes volver a ver las sugerencias anteriores o cambiar tus respuestas.');
  if(shown.length){
    const grid=el('div','grid');shown.forEach((i,n)=>grid.append(mediaCard(i,n)));screen.append(grid);
  }
  const controls=[];
  if(ranked.length>shown.length)controls.push(button('Dame otras opciones',()=>{excluded.push(...shown.map(i=>i.id));render();},'primary'));
  if(excluded.length)controls.push(button('Recuperar descartadas',()=>{excluded=[];seed=Date.now();render();}));
  if(history.length)controls.push(button('Cambiar respuestas',()=>{excluded=[];back();}));
  controls.push(button('Empezar de nuevo',reset));
  actions(...controls);
}
refresh.addEventListener('click',()=>load(true));
load();
