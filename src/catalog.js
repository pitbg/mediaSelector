const positive = value => Number.isFinite(Number(value)) && Number(value) > 0;
const number = value => positive(value) ? Number(value) : null;
const safeHttps = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
};
export function normalizeRating(raw) {
  const values = raw && typeof raw === 'object'
    ? (Object.hasOwn(raw, 'value') ? [raw] : Object.values(raw)) : [];
  const valid = values.flatMap(r => {
    if (!positive(r?.value) || Number(r.value) > 100) return [];
    return [{ score: Number(r.value) > 10 ? Number(r.value) / 10 : Number(r.value), votes: number(r.votes) || 1 }];
  });
  return valid.length ? Math.round(10 * valid.reduce((s,r)=>s+r.score*r.votes,0) / valid.reduce((s,r)=>s+r.votes,0))/10 : null;
}
export function normalize(raw, type) {
  if (!raw || !positive(raw.id) || typeof raw.title !== 'string') return null;
  const episodes = type === 'series' ? Number(raw.statistics?.episodeFileCount ?? (raw.seasons || []).reduce((n,s)=>n+(Number(s.statistics?.episodeFileCount)||0),0)) : null;
  if (type === 'movie' ? raw.hasFile !== true : !(episodes > 0)) return null;
  const image = (raw.images || []).find(i => i.coverType === 'poster');
  const poster = safeHttps(raw.remotePoster) || safeHttps(image?.remoteUrl) || safeHttps(image?.url);
  return {
    id: type + ':' + raw.id, type, title: raw.title,
    year: number(raw.year), runtime: number(raw.runtime),
    tmdbId: number(raw.tmdbId), tvdbId: number(raw.tvdbId), imdbId: /^tt\d+$/.test(raw.imdbId||'') ? raw.imdbId : null,
    genres: Array.isArray(raw.genres) ? raw.genres.filter(g=>typeof g==='string') : [],
    overview: typeof raw.overview === 'string' ? raw.overview : '',
    rating: normalizeRating(raw.ratings), poster,
    episodes, status: type === 'series' ? String(raw.status || '') : null
  };
}
export function createCatalog(env=process.env, fetcher=fetch) {
  const ttl = Math.max(10, Number(env.CACHE_SECONDS) || 300)*1000;
  const configs = [
    {name:'Radarr', type:'movie', url:env.RADARR_URL, key:env.RADARR_API_KEY, path:'movie'},
    {name:'Sonarr', type:'series', url:env.SONARR_URL, key:env.SONARR_API_KEY, path:'series'}
  ];
  const cache = new Map(), pending = new Map();
  async function source(c, force) {
    if (!c.url && !c.key) return {name:c.name,state:'disabled',items:[]};
    if (!c.url || !c.key) return {name:c.name,state:'error',items:[],message:'Configuración incompleta'};
    const old = cache.get(c.name);
    if (!force && old && Date.now()-old.at < ttl) return {...old,state:'ok',name:c.name};
    if (pending.has(c.name)) return pending.get(c.name);
    const task = (async ()=>{
      try {
        const base = new URL(c.url);
        if (!['http:','https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw Error('URL inválida');
        const url = base.href.replace(/\/+$/,'')+'/api/v3/'+c.path;
        const response = await fetcher(url, {headers:{'X-Api-Key':c.key,Accept:'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});
        if (!response.ok) throw Error('HTTP '+response.status);
        const data = await response.json();
        if (!Array.isArray(data)) throw Error('Formato inesperado');
        const result = {name:c.name,state:'ok',at:Date.now(),items:data.map(x=>normalize(x,c.type)).filter(Boolean)};
        cache.set(c.name,result);
        return result;
      } catch {
        return {name:c.name,state:old?'stale':'error',items:old?.items||[],at:old?.at,message:'No se pudo consultar la biblioteca. Revisa URL, API key y conexión.'};
      } finally { pending.delete(c.name); }
    })();
    pending.set(c.name,task);
    return task;
  }
  return async (force=false)=>{
    const results=await Promise.all(configs.map(c=>source(c,force)));
    return {
      items:results.flatMap(r=>r.items),
      sources:results.map(({items,...r})=>({...r,count:items.length}))
    };
  };
}
