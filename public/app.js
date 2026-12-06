import {nextQuestion,rank,eligible,genreLabel} from './engine.js';
const tvMode=/QueverTV\//i.test(navigator.userAgent);
const screen=document.querySelector('#screen'), library=document.querySelector('#library'), refresh=document.querySelector('#refresh');
const search=document.querySelector('#search'), nav=document.querySelector('#navigation');
let view='selector', query='', browseLimit=48;
let plexEnabled=false;
let catalog=[], sources=[], answers={}, history=[], excluded=[], seed=Date.now(), mode='quiz', selected=null, busy=false;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const button=(text,action,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b;};
function setView(next){
  view=next;query='';search.value='';browseLimit=48;
  if(next==='selector' && mode==='chosen' && selected?.fromBrowse){selected=null;mode='quiz';}
  render();
}
function updateNav(){
  for(const b of nav.querySelectorAll('[data-view]')){
    const active=b.dataset.view===view;
    b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    b.disabled=busy;
  }
}
function reset(){view='selector';query='';search.value='';answers={};history=[];excluded=[];seed=Date.now();selected=null;mode='quiz';render();}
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
  if(busy)return;busy=true;refresh.disabled=true;search.disabled=true;updateNav();screen.setAttribute('aria-busy','true');
  screen.dataset.mode='loading';screen.replaceChildren(el('div','loading','Buscando en tu biblioteca…'));
  try{
    const r=await fetch('/api/catalog'+(force?'?refresh=1':''));if(!r.ok)throw Error();
    const data=await r.json();catalog=data.items;sources=data.sources;plexEnabled=data.plexEnabled===true;showLibrary();reset();
  }catch{screen.replaceChildren();screen.dataset.mode='error';header('Sin conexión','No hemos podido cargar la biblioteca','Comprueba que quéver está en marcha y vuelve a intentarlo.');actions(button('Reintentar',()=>load(true),'primary'));}
  finally{busy=false;refresh.disabled=false;search.disabled=!catalog.length;updateNav();screen.setAttribute('aria-busy','false');}
}
function render(){
  updateNav();
  screen.replaceChildren();
  screen.dataset.mode=view==='selector'?mode:'browse';
  if(!catalog.length){
    screen.dataset.mode='empty';
    header('Tu biblioteca','No hay títulos disponibles','Configura Sonarr o Radarr, o comprueba que tienes contenido descargado. Solo mostramos contenido con archivos registrados.');
    actions(button('Volver a consultar',()=>load(true),'primary'));return;
  }
  if(view!=='selector'){renderBrowse();return;}
  if(mode==='chosen'&&selected){
    screen.append(el('div','selection','🍿'));
    header('Decisión tomada',selected.title,plexEnabled?'¡A disfrutar! Abre el título en Plex con tu cuenta o perfil.':'¡A disfrutar! Busca este título en tu reproductor habitual.');
    if(selected.poster){const img=el('img','selection-poster');img.src=selected.poster;img.alt='';img.onerror=()=>img.remove();screen.append(img);}
    if(plexEnabled)screen.append(plexAction(selected));
    actions(button('Elegir otra cosa',()=>{if(selected?.fromBrowse){const type=selected.type;selected=null;mode='quiz';setView(type);}else{mode='results';render();}},plexEnabled?'secondary':'primary'),button('Empezar de nuevo',reset));
    if(tvMode){
      const layout=el('div','tv-chosen'), body=el('div','tv-chosen-body');
      const poster=screen.querySelector('.selection-poster');
      if(poster){
        poster.onerror=()=>{poster.remove();layout.classList.add('no-poster');};
        layout.append(poster);
      }else layout.classList.add('no-poster');
      for(const child of [...screen.children]){
        if(!child.classList.contains('selection'))body.append(child);
      }
      layout.append(body);screen.replaceChildren(layout);
    }
    return;
  }
  const pool=eligible(catalog,answers);
  if(!pool.length){
    screen.dataset.mode='empty';
    header('Sin coincidencias','Hoy lo estamos poniendo difícil','No hay títulos que cumplan el formato y tiempo elegidos. Puedes cambiar la última respuesta.');
    actions(button('Cambiar respuesta',back,'primary'),button('Empezar de nuevo',reset));return;
  }
  const q=mode==='quiz'?nextQuestion(catalog,answers):null;
  if(q){
    const progress=el('div','progress');progress.setAttribute('aria-label',history.length+' respuestas completadas');
    for(let i=0;i<6;i++)progress.append(el('span',i<=history.length?'done':''));
    screen.append(progress);
    header('Tu plan de hoy · Pregunta '+(history.length+1),q.title,q.subtitle);
    const options=el('div','options');
    for(const o of q.options){const b=button('',()=>{answers[q.id]=o.value;history.push(q.id);render();},'option');b.append(el('span','emoji',o.icon),el('span','',o.label),el('span','arrow','›'));options.append(b);}
    screen.append(options);
    if(history.length)actions(button('← Atrás',back),button('Ver sugerencias ya',()=>{mode='results';render();}));
    return;
  }
  mode='results';screen.dataset.mode='results';renderResults();
}
function mobilePlexHref(appUrl,webUrl){
  if(typeof appUrl!=='string'||!/^plex:\/\/libraries\/[a-zA-Z0-9_-]+\/unmatched\/(?:tv\/)?%2Flibrary%2Fmetadata%2F\d+$/.test(appUrl))return null;
  const ua=navigator.userAgent||'';
  if(/QueverTV\//i.test(ua))return appUrl;
  const android=/Android/i.test(ua);
  const apple=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!android&&!apple)return null;
  // Android Chromium supports explicit package targeting and a browser fallback.
  if(android&&/Chrome\//i.test(ua)&&!/\bwv\b/i.test(ua)){
    return 'intent://'+appUrl.slice('plex://'.length)+'#Intent;scheme=plex;package=com.plexapp.android;S.browser_fallback_url='+encodeURIComponent(webUrl)+';end';
  }
  return appUrl;
}
function plexAction(item){
  const area=el('div','plex-action');
  area.setAttribute('aria-live','polite');
  const message=el('p','plex-note','Buscando el título en Plex…');
  area.append(message);
  async function resolve(){
    area.replaceChildren(message);message.textContent='Buscando el título en Plex…';
    try{
      const response=await fetch('/api/plex-link?id='+encodeURIComponent(item.id));
      const data=await response.json();
      if(data.state==='ok'&&typeof data.url==='string'&&data.url.startsWith('https://app.plex.tv/desktop/#!/server/')){
        const link=el('a','primary plex-link','▶ Ver en Plex');
        const mobileHref=mobilePlexHref(data.appUrl,data.url);
        link.href=mobileHref||data.url;
        link.rel='noopener noreferrer';
        if(!mobileHref)link.target='_blank';
        if(mobileHref){
          const fallback=el('a','plex-web-fallback','Abrir en Plex Web');
          fallback.href=data.url;fallback.target='_blank';fallback.rel='noopener noreferrer';
          area.replaceChildren(link,fallback,el('p','plex-note','Se intentará abrir la app con tu perfil activo. Si no se abre, usa Plex Web.'));
        }else{
          area.replaceChildren(link,el('p','plex-note','Se abrirá Plex con tu cuenta o perfil activo.'));
        }
      }else if(data.state==='missing'){
        message.textContent='No se ha encontrado una coincidencia única en Plex.';
      }else{
        message.textContent='No se ha podido conectar con Plex.';
        area.append(button('Reintentar',resolve));
      }
    }catch{message.textContent='No se ha podido conectar con Plex.';area.append(button('Reintentar',resolve));}
  }
  resolve();
  return area;
}
function mediaCard(item,index,browsing=false){
  const card=el('article','media'+(!browsing&&index===0?' hero':''));
  const poster=el('div','poster');poster.append(el('span','placeholder',item.type==='movie'?'🎬':'📺'));
  if(item.poster){const img=el('img');img.src=item.poster;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();poster.append(img);}
  if(!browsing&&index===0)poster.append(el('span','ribbon','Nuestra elección'));
  const body=el('div','body');body.append(el('h2','',item.title));
  const meta=[item.type==='movie'?'Película':'Serie',item.year,item.runtime?item.runtime+' min'+(item.type==='series'?'/ep.':''):null,item.rating?'★ '+item.rating+'/10':null,item.episodes?item.episodes+' ep. disponibles':null].filter(Boolean);
  body.append(el('div','meta',meta.join(' · ')));
  const genres=item.genres.length?el('div','genres',item.genres.map(genreLabel).join(' · ')):null;
  const why=!browsing?el('p','why',item.reasons?.length?item.reasons.join(' · '):'Una alternativa de tu biblioteca que cumple los filtros.'):null;
  if(tvMode&&!browsing){
    const detail=el('details','overview');
    detail.append(el('summary','',item.overview?'Sinopsis y detalles':'Detalles'));
    if(item.overview)detail.append(el('p','',item.overview));
    if(genres)detail.append(genres);
    if(why)detail.append(why);
    body.append(detail);
  }else{
    if(genres)body.append(genres);
    if(why)body.append(why);
    if(item.overview){const detail=el('details','overview');detail.append(el('summary','','Sinopsis'),el('p','',item.overview));body.append(detail);}
  }
  body.append(button('¡Me quedo con esta!',()=>{selected={...item,fromBrowse:browsing};view='selector';query='';search.value='';mode='chosen';render();},!browsing&&index===0?'primary':'secondary'));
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
function renderBrowse(){
  const normalize=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const term=normalize(query.trim());
  const items=catalog.filter(i=>(view==='search'||i.type===view)&&(!term||normalize(i.title).includes(term))).sort((a,b)=>a.title.localeCompare(b.title,'es'));
  const name=view==='movie'?'Películas':view==='series'?'Series':'Resultados de búsqueda';
  header('Tu biblioteca',name,items.length+' '+(items.length===1?'título disponible':'títulos disponibles'));
  if(!items.length){screen.append(el('p','sub','No se han encontrado títulos.'));return;}
  const grid=el('div','grid browse-grid');
  items.slice(0,browseLimit).forEach(i=>grid.append(mediaCard(i,-1,true)));
  screen.append(grid);
  if(items.length>browseLimit)actions(button('Mostrar más',()=>{
    const top=window.scrollY;browseLimit+=48;render();window.scrollTo(0,top);
  }));
}
nav.addEventListener('click',e=>{
  const b=e.target.closest('[data-view]');if(!b||busy)return;
  setView(b.dataset.view);
});
search.addEventListener('input',()=>{
  if(busy)return;
  query=search.value;
  view=query.trim()?'search':'selector';
  browseLimit=48;render();
});
refresh.addEventListener('click',()=>load(true));
load();
