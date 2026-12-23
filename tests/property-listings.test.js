import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {onRequestGet} from '../functions/api/properties.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('public property detail lookup is scoped to published records and requested id',async()=>{
 let query='';let params=[];
 const DB={prepare(sql){query=sql;return {bind(...values){params=values;return {all:async()=>({results:[{id:'home-1',status:'published'}]})};}};}};
 const response=await onRequestGet({request:new Request('https://kin.example/api/properties?id=home-1&type=sale'),env:{DB}});
 assert.equal(response.status,200);
 assert.match(query,/status='published'/);
 assert.match(query,/id=\?/);
 assert.deepEqual(params,['home-1','sale']);
 assert.equal((await response.json()).properties[0].id,'home-1');
});

test('sale and rental pages load the database listing renderer and property cards link to ids',async()=>{
 for(const page of ['properties-sale.html','properties-rent.html']){
  const html=await fs.readFile(path.join(root,page),'utf8');
  assert.match(html,/data-property-listing="(?:sale|rent)"/);
  assert.match(html,/js\/property-listings\.js/);
 }
 const renderer=await fs.readFile(path.join(root,'js/property-listings.js'),'utf8');
 assert.match(renderer,/\/api\/properties\?/);
 assert.match(renderer,/property-detail\.html\?id=/);
 const details=await fs.readFile(path.join(root,'js/property-detail.js'),'utf8');
 assert.match(details,/\/api\/properties\?id=/);
});
