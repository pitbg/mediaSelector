import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {timingSafeEqual, createHash} from 'node:crypto';
import {createCatalog} from './catalog.js';
import {createPlex} from './plex.js';
const plex=createPlex();
import {publicOrigin,socialTags} from './social.js';
const configuredOrigin=publicOrigin(process.env.PUBLIC_URL);
if(process.env.PUBLIC_URL&&!configuredOrigin) throw Error('PUBLIC_URL debe ser una URL HTTP(S) sin ruta, credenciales ni parámetros');
const getCatalog=createCatalog();
const port=Number(process.env.PORT||8080);
const user=process.env.APP_USER||'', password=process.env.APP_PASSWORD||'';
if (Boolean(user)!==Boolean(password)) throw Error('Configura APP_USER y APP_PASSWORD juntos');
const hash=s=>createHash('sha256').update(s).digest();
const expected=hash('Basic '+Buffer.from(user+':'+password).toString('base64'));
const files=new Map([
  ['/',['index.html','text/html; charset=utf-8']],
  ['/style.css',['style.css','text/css; charset=utf-8']],
  ['/tv.css',['tv.css','text/css; charset=utf-8']],
  ['/tv.js',['tv.js','text/javascript; charset=utf-8']],
  ['/app.js',['app.js','text/javascript; charset=utf-8']],
  ['/engine.js',['engine.js','text/javascript; charset=utf-8']],
  ['/icon.svg',['icon.svg','image/svg+xml']],
  ['/share',['share.html','text/html; charset=utf-8']],
  ['/share.css',['share.css','text/css; charset=utf-8']],
  ['/share-card.png',['share-card.png','image/png']]
]);
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  res.setHeader('Cache-Control','no-store');
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try {
    const url=new URL(req.url,'http://localhost');
    if (!['GET','HEAD'].includes(req.method)) return json(405,{error:'Método no permitido'});
    if (url.pathname==='/health') return json(200,{ok:true});
    const publicShare=['/share','/share.css','/share-card.png','/icon.svg'].includes(url.pathname);
    if (user && !publicShare && !timingSafeEqual(hash(req.headers.authorization||''),expected)) {
      res.setHeader('WWW-Authenticate','Basic realm="quever", charset="UTF-8"');
      return json(401,{error:'Autenticación requerida'});
    }
    if (url.pathname==='/api/catalog') {
      const data=await getCatalog(url.searchParams.get('refresh')==='1');
      return json(200,{...data,plexEnabled:plex.enabled});
    }
    if(url.pathname==='/api/plex-link'){
      if(!plex.enabled)return json(200,{state:'disabled'});
      const id=url.searchParams.get('id');
      if(!/^(movie|series):\d+$/.test(id||''))return json(400,{error:'ID inválido'});
      const {items}=await getCatalog();
      const item=items.find(i=>i.id===id);
      if(!item)return json(404,{state:'missing'});
      return json(200,await plex.resolve(item));
    }
    const file=files.get(url.pathname);
    if (!file) return json(404,{error:'No encontrado'});
    let content=await readFile(new URL('../public/'+file[0],import.meta.url));
    if(file[1].startsWith('text/html')){
      // No confiar en cabeceras X-Forwarded-* de clientes; configurar PUBLIC_URL detrás de proxy.
      const origin=configuredOrigin||publicOrigin((req.socket.encrypted?'https://':'http://')+(req.headers.host||''));
      content=content.toString('utf8').replace('<!-- SOCIAL_META -->',socialTags(origin,url.pathname));
    }
    if(url.pathname==='/share-card.png')res.setHeader('Cache-Control','public, max-age=86400');
    res.writeHead(200,{'Content-Type':file[1],'Content-Length':Buffer.byteLength(content)});
    res.end(req.method==='HEAD'?undefined:content);
  } catch { if(!res.headersSent) json(500,{error:'Error interno'});else res.end(); }
});
server.listen(port,'0.0.0.0',()=>console.log('quéver escucha en puerto '+port));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>process.exit(0)));
