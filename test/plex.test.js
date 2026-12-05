import test from 'node:test';
import assert from 'node:assert/strict';
import {indexPlex,matchPlex,plexLink,plexAppLink,createPlex} from '../src/plex.js';
const items=[
 {type:'movie',ratingKey:101,Guid:[{id:'tmdb://42'},{id:'imdb://tt0001'}]},
 {type:'show',ratingKey:202,guid:'com.plexapp.agents.thetvdb://42?lang=en'},
 {type:'movie',ratingKey:303,Guid:[{id:'tmdb://99'}]},
 {type:'movie',ratingKey:304,Guid:[{id:'tmdb://99'}]}
];
test('exact type-aware matching and legacy TVDB',()=>{
 const index=indexPlex(items);
 assert.equal(matchPlex({type:'movie',tmdbId:42},index),'101');
 assert.equal(matchPlex({type:'series',tvdbId:42},index),'202');
 assert.equal(matchPlex({type:'movie',tmdbId:99},index),null);
 assert.equal(matchPlex({type:'movie',tmdbId:88},index),null);
});
test('links contain no token and use metadata detail URL',()=>{
 assert.equal(plexLink('server123',101),'https://app.plex.tv/desktop/#!/server/server123/details?key=%2Flibrary%2Fmetadata%2F101');
 assert.equal(plexLink('evil/abc',101),null);
});
test('native detail links distinguish movies from shows and contain no token',()=>{
 assert.equal(plexAppLink('server123',101,'movie'),'plex://libraries/server123/unmatched/%2Flibrary%2Fmetadata%2F101');
 assert.equal(plexAppLink('server123',202,'series'),'plex://libraries/server123/unmatched/tv/%2Flibrary%2Fmetadata%2F202');
 assert.equal(plexAppLink('evil/abc',101,'movie'),null);
 assert.equal(plexAppLink('server123',101,'episode'),null);
});
test('optional integration and cached lookup',async()=>{
 assert.deepEqual(await createPlex({}).resolve({}),{state:'disabled'});
 let calls=0;
 const plex=createPlex({PLEX_URL:'http://plex:32400',PLEX_TOKEN:'secret'},async(url,options)=>{
   calls++;assert.equal(options.headers['X-Plex-Token'],'secret');assert.ok(!url.includes('secret'));
   const u=new URL(url);
   const payload=u.pathname==='/identity'?{machineIdentifier:'server123'}:u.pathname==='/library/sections'?{Directory:[{type:'movie',key:'1'}]}:{Metadata:items,totalSize:items.length};
   return {ok:true,json:async()=>({MediaContainer:payload})};
 });
 const result=await plex.resolve({type:'movie',tmdbId:42});
 assert.equal(result.state,'ok');assert.equal(result.appUrl,'plex://libraries/server123/unmatched/%2Flibrary%2Fmetadata%2F101');assert.ok(!JSON.stringify(result).includes('secret'));
 assert.equal((await plex.resolve({type:'movie',tmdbId:42})).state,'ok');assert.equal(calls,3);
});
