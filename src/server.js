import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {timingSafeEqual, createHash} from 'node:crypto';
import {createCatalog} from './catalog.js';
const getCatalog=createCatalog();
const port=Number(process.env.PORT||8080);
const user=process.env.APP_USER||'', password=process.env.APP_PASSWORD||'';
if (Boolean(user)!==Boolean(password)) throw Error('Configura APP_USER y APP_PASSWORD juntos');
const hash=s=>createHash('sha256').update(s).digest();
const expected=hash('Basic '+Buffer.from(user+':'+password).toString('base64'));
const files=new Map([
  ['/',['index.html','text/html; charset=utf-8']],
  ['/style.css',['style.css','text/css; charset=utf-8']],
  ['/app.js',['app.js','text/javascript; charset=utf-8']],
  ['/engine.js',['engine.js','text/javascript; charset=utf-8']],
  ['/icon.svg',['icon.svg','image/svg+xml']]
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
    if (req.method!=='GET') return json(405,{error:'Método no permitido'});
    if (url.pathname==='/health') return json(200,{ok:true});
    if (user && !timingSafeEqual(hash(req.headers.authorization||''),expected)) {
      res.setHeader('WWW-Authenticate','Basic realm="mediaSelector", charset="UTF-8"');
      return json(401,{error:'Autenticación requerida'});
    }
    if (url.pathname==='/api/catalog') {
      const data=await getCatalog(url.searchParams.get('refresh')==='1');
      return json(200,data);
    }
    const file=files.get(url.pathname);
    if (!file) return json(404,{error:'No encontrado'});
    const content=await readFile(new URL('../public/'+file[0],import.meta.url));
    res.writeHead(200,{'Content-Type':file[1]});res.end(content);
  } catch { if(!res.headersSent) json(500,{error:'Error interno'});else res.end(); }
});
server.listen(port,'0.0.0.0',()=>console.log('mediaSelector escucha en puerto '+port));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>process.exit(0)));
