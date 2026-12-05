// Read-only lookup. No playback, user identity or watch-state operations.
const safeId = value => /^[a-zA-Z0-9_-]+$/.test(String(value||''));
const numeric = value => /^\d+$/.test(String(value||'')) && Number(value)>0;
function baseUrl(value){
  try{
    const u=new URL(value);
    return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!u.search&&!u.hash?u.href.replace(/\/+$/,''):null;
  }catch{return null;}
}
function canonicalGuid(value){
  const m=String(value||'').match(/^(?:com\.plexapp\.agents\.)?(tmdb|themoviedb|tvdb|thetvdb|imdb):\/\/(tt\d+|\d+)(?:\?.*)?$/i);
  if(!m)return null;
  const provider=m[1].toLowerCase().replace('themoviedb','tmdb').replace('thetvdb','tvdb');
  const id=m[2].toLowerCase();
  if(provider==='imdb'?!/^tt\d+$/.test(id):!numeric(id))return null;
  return provider+'://'+id;
}
export function indexPlex(items){
  const index=new Map();
  for(const item of items){
    const type=item.type==='show'?'series':item.type==='movie'?'movie':null;
    if(!type||!numeric(item.ratingKey))continue;
    const guids=[item.guid,...(Array.isArray(item.Guid)?item.Guid.map(g=>g.id):[])];
    for(const raw of guids){
      const guid=canonicalGuid(raw);if(!guid)continue;
      const key=type+':'+guid;
      const keys=index.get(key)||new Set();keys.add(String(item.ratingKey));index.set(key,keys);
    }
  }
  return index;
}
export function matchPlex(item,index){
  const ids=item.type==='movie'?[['tmdb',item.tmdbId],['imdb',item.imdbId]]:[['tvdb',item.tvdbId],['tmdb',item.tmdbId],['imdb',item.imdbId]];
  let matches=null;
  for(const [provider,id] of ids){
    if(!id)continue;
    const keys=index.get(item.type+':'+provider+'://'+id);
    if(!keys?.size)continue;
    matches=matches===null?new Set(keys):new Set([...matches].filter(k=>keys.has(k)));
  }
  // Ambiguous duplicates or conflicting external IDs: do not guess.
  return matches?.size===1?[...matches][0]:null;
}
export function plexLink(serverId,ratingKey){
  if(!safeId(serverId)||!numeric(ratingKey))return null;
  return 'https://app.plex.tv/desktop/#!/server/'+encodeURIComponent(serverId)+'/details?key='+encodeURIComponent('/library/metadata/'+ratingKey);
}
export function plexAppLink(serverId,ratingKey,type){
  if(!safeId(serverId)||!numeric(ratingKey)||!['movie','series'].includes(type))return null;
  const prefix=type==='series'?'unmatched/tv/':'unmatched/';
  return 'plex://libraries/'+encodeURIComponent(serverId)+'/'+prefix+encodeURIComponent('/library/metadata/'+ratingKey);
}
export function createPlex(env=process.env,fetcher=fetch){
  const base=baseUrl(env.PLEX_URL),token=env.PLEX_TOKEN;
  const enabled=Boolean(base&&token);
  const ttl=Math.max(60,Number(env.PLEX_CACHE_SECONDS)||600)*1000;
  let cache=null,pending=null,retryAfter=0;
  async function get(path,params={}){
    const u=new URL(base+path);
    for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
    const r=await fetcher(u.href,{headers:{Accept:'application/json','X-Plex-Token':token,'X-Plex-Client-Identifier':'quever-link-resolver','X-Plex-Product':'quever'},signal:AbortSignal.timeout(10000),redirect:'error'});
    if(!r.ok)throw Error('Plex HTTP error');
    const data=await r.json();
    if(!data?.MediaContainer)throw Error('Invalid Plex response');
    return data.MediaContainer;
  }
  async function load(){
    const identity=await get('/identity');
    const serverId=identity.machineIdentifier;
    if(!safeId(serverId))throw Error('Invalid Plex server ID');
    const sections=await get('/library/sections');
    if(!Array.isArray(sections.Directory)&&Number(sections.size)!==0)throw Error('Invalid Plex sections');
    const index=new Map();
    for(const section of sections.Directory||[]){
      if(!['movie','show'].includes(section.type)||!numeric(section.key))continue;
      let start=0;
      const size=250;
      for(let page=0;page<400;page++){
        const data=await get('/library/sections/'+section.key+'/all',{includeGuids:1,'X-Plex-Container-Start':start,'X-Plex-Container-Size':size});
        const rows=data.Metadata||[];
        if(!Array.isArray(rows)||(!data.Metadata&&Number(data.size)>0))throw Error('Invalid Plex metadata');
        // Retain only external identifiers and rating keys. Ignore all user-specific fields.
        for(const [k,keys] of indexPlex(rows)){
          const existing=index.get(k)||new Set();
          for(const key of keys)existing.add(key);
          index.set(k,existing);
        }
        start+=rows.length;
        const total=Number(data.totalSize);
        if(!rows.length||(Number.isFinite(total)&&start>=total)||(!Number.isFinite(total)&&rows.length<size))break;
        if(page===399)throw Error('Plex pagination limit');
      }
    }
    return {serverId,index,at:Date.now()};
  }
  async function getIndex(){
    if(cache&&Date.now()-cache.at<ttl)return cache;
    if(pending)return pending;
    if(Date.now()<retryAfter)throw Error('Plex temporarily unavailable');
    pending=load().then(result=>{cache=result;return result;}).catch(err=>{retryAfter=Date.now()+15000;throw err;}).finally(()=>{pending=null;});
    return pending;
  }
  return {enabled,async resolve(item){
    if(!enabled)return {state:'disabled'};
    try{
      const data=await getIndex();
      const key=matchPlex(item,data.index);
      return key?{state:'ok',url:plexLink(data.serverId,key),appUrl:plexAppLink(data.serverId,key,item.type)}:{state:'missing'};
    }catch{return {state:'unavailable'};}
  }};
}
