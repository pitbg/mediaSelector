import test from 'node:test';
import assert from 'node:assert/strict';
import {publicOrigin,socialTags} from '../src/social.js';
test('public origin accepts only HTTP(S) origins',()=>{
 assert.equal(publicOrigin('https://quever.example.com/'),'https://quever.example.com');
 for(const url of ['javascript:alert(1)','https://example.com/path','https://user:pass@example.com','https://example.com/?x=1'])assert.equal(publicOrigin(url),null);
});
test('absolute metadata for shared link',()=>{
 const html=socialTags('https://quever.example.com','/share');
 assert.match(html,/property="og:image" content="https:\/\/quever.example.com\/share-card.png\?v=1"/);
 assert.match(html,/property="og:url" content="https:\/\/quever.example.com\/share"/);
 assert.match(html,/property="og:image:width" content="1200"/);
 assert.match(html,/property="og:image:height" content="630"/);
 assert.match(html,/name="twitter:card" content="summary_large_image"/);
});
test('metadata escapes HTML',()=>assert.ok(!socialTags('https://example.com','/"><script>').includes('<script>')));
