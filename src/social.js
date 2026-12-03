const title='quéver · Menos buscar, más ver';
const description='¿No sabes qué ver? Responde unas preguntas y encuentra la película o serie perfecta para tu plan de hoy, directamente de tu biblioteca.';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicOrigin(value){
  if(!value)return null;
  try{
    const url=new URL(value);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)return null;
    return url.origin;
  }catch{return null;}
}
export function socialTags(origin,path='/'){
  const image=origin?origin+'/share-card.png?v=1':'/share-card.png?v=1';
  const page=origin?origin+path:path;
  const meta=(key,value,property=false)=>'<meta '+(property?'property':'name')+'="'+escape(key)+'" content="'+escape(value)+'">';
  return [
    meta('description',description),
    meta('og:type','website',true),
    meta('og:site_name','quéver',true),
    meta('og:locale','es_ES',true),
    meta('og:title',title,true),
    meta('og:description',description,true),
    meta('og:url',page,true),
    meta('og:image',image,true),
    meta('og:image:type','image/png',true),
    meta('og:image:width','1200',true),
    meta('og:image:height','630',true),
    meta('og:image:alt','quéver · Menos buscar, más ver. ¿Qué vemos hoy?',true),
    meta('twitter:card','summary_large_image'),
    meta('twitter:title',title),
    meta('twitter:description',description),
    meta('twitter:image',image),
    meta('twitter:image:alt','quéver · Menos buscar, más ver.'),
    '<link rel="canonical" href="'+escape(page)+'">'
  ].join('\n');
}
