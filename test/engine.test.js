import test from 'node:test';
import assert from 'node:assert/strict';
import {eligible,nextQuestion,rank,genreKey} from '../public/engine.js';
const items=[
 {id:'movie:1',type:'movie',title:'A',runtime:100,genres:['Comedy'],rating:7,year:2020},
 {id:'movie:2',type:'movie',title:'B',runtime:120,genres:['Horror'],rating:9,year:1990},
 {id:'series:1',type:'series',title:'C',runtime:25,genres:['Comedy'],rating:8,year:2022},
 {id:'series:2',type:'series',title:'D',runtime:null,genres:['Drama'],rating:null,year:2024}
];
test('first question distinguishes formats',()=>assert.equal(nextQuestion(items).id,'type'));
test('hard filters and unknown runtime',()=>assert.deepEqual(eligible(items,{type:'series',time:'30'}).map(x=>x.id),['series:1']));
test('mood outranks unrelated high rating',()=>assert.equal(rank(items,{type:'movie',mood:'fun'})[0].id,'movie:1'));
test('excluded suggestions never repeat',()=>assert.ok(!rank(items,{},0,['movie:1']).some(x=>x.id==='movie:1')));
test('small pool finishes early',()=>assert.equal(nextQuestion(items,{type:'movie'}),null));
test('genre aliases normalize',()=>assert.equal(genreKey('Sci-Fi'),'science fiction'));
