import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,normalizeRating,createCatalog} from '../src/catalog.js';
test('only downloaded movies and series',()=>{
 assert.equal(normalize({id:1,title:'A',hasFile:false},'movie'),null);
 assert.equal(normalize({id:1,title:'A',statistics:{episodeFileCount:0}},'series'),null);
 assert.equal(normalize({id:1,title:'A',hasFile:true},'movie').id,'movie:1');
 assert.equal(normalize({id:1,title:'A',seasons:[{statistics:{episodeFileCount:2}}]},'series').episodes,2);
});
test('ratings normalized and secrets not exposed',()=>{
 assert.equal(normalizeRating({imdb:{value:8,votes:10},tmdb:{value:80,votes:10}}),8);
 const item=normalize({id:1,title:'A',hasFile:true,path:'/secret',remotePoster:'http://internal/poster'},'movie');
 assert.equal(item.poster,null);assert.equal(item.path,undefined);
});
test('partial failure and stale cache',async()=>{
 let fail=false,calls=0;
 const get=createCatalog({RADARR_URL:'http://radarr:7878/base',RADARR_API_KEY:'secret',SONARR_URL:'http://sonarr:8989',SONARR_API_KEY:'secret'},async(url,options)=>{
   calls++;assert.equal(options.headers['X-Api-Key'],'secret');
   if(url.includes('sonarr')||fail)throw Error('offline');
   assert.equal(url,'http://radarr:7878/base/api/v3/movie');
   return {ok:true,json:async()=>[{id:1,title:'A',hasFile:true}]};
 });
 let r=await get();assert.equal(r.items.length,1);assert.equal(r.sources[1].state,'error');
 await get();assert.equal(calls,3);
 fail=true;r=await get(true);assert.equal(r.items.length,1);assert.equal(r.sources[0].state,'stale');
 assert.ok(!JSON.stringify(r).includes('secret'));
});
