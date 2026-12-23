import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {onRequestPut} from '../functions/api/admin/enquiries.js';
import {onRequestPost as submitEnquiry} from '../functions/api/enquiries.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const request=body=>new Request('http://localhost/api/admin/enquiries',{method:'PUT',headers:{cookie:'kin_session=test','content-type':'application/json'},body:JSON.stringify(body)});
function environment(user){
 const state={updates:[],audit:[]};
 const DB={
 prepare(sql){return {bind(...params){return {first:async()=>{if(sql.includes('FROM sessions'))return user;if(sql.includes('SELECT assigned_agent_id FROM enquiries'))return {assigned_agent_id:null};if(sql.startsWith('UPDATE enquiries')){state.updates.push({sql,params});return {id:params[3],status:params[0]};}return null;},run:async()=>{state.audit.push({sql,params});return {success:true};}};}};},
  pool:{async query(sql,params){state.updates.push({sql,params});return {rowCount:1,rows:[{id:params[1]}]};}}
 };
 return {env:{DB},state};
}

test('administrator can update an enquiry status and the action is audited',async()=>{
 const {env,state}=environment({id:'admin-1',full_name:'Admin',email:'admin@example.com',role:'admin',status:'active'});
 const response=await onRequestPut({request:request({kind:'enquiry',id:'enquiry-1',status:'responded'}),env});
 assert.equal(response.status,200);assert.equal(state.updates.length,1);assert.match(state.updates[0].sql,/UPDATE enquiries SET status/);assert.equal(state.audit.length,1);
});

test('non-administrators cannot update enquiry status',async()=>{
 const {env,state}=environment({id:'client-1',full_name:'Client',email:'client@example.com',role:'client',status:'active'});
 const response=await onRequestPut({request:request({kind:'enquiry',id:'enquiry-1',status:'closed'}),env});
 assert.equal(response.status,403);assert.equal(state.updates.length,0);
});

test('enquiry status updates reject unknown states',async()=>{
 const {env,state}=environment({id:'admin-1',full_name:'Admin',email:'admin@example.com',role:'admin',status:'active'});
 const response=await onRequestPut({request:request({kind:'enquiry',id:'enquiry-1',status:'deleted'}),env});
 assert.equal(response.status,400);assert.equal(state.updates.length,0);
});

test('pending client dashboard state does not index absent data-load results',async()=>{
 const source=await fs.readFile(path.join(root,'js/dashboard.js'),'utf8');
 assert.match(source,/results\[0\]\?\.status/);assert.match(source,/results\[1\]\?\.status/);assert.match(source,/results\[2\]\?\.status/);
});

test('public enquiry validates required fields and inserts a database record',async()=>{
 const state={insert:null};
 const DB={prepare(sql){return {bind(...params){return {run:async()=>{if(sql.startsWith('INSERT INTO enquiries'))state.insert={sql,params};return {success:true};},all:async()=>({results:[]})};}};}};
 const invalid=await submitEnquiry({request:new Request('http://localhost/api/enquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({full_name:'Test',email:'bad',subject:'Farm',message:'A useful project enquiry'})}),env:{DB}});
 assert.equal(invalid.status,400);assert.equal(state.insert,null);
 const valid=await submitEnquiry({request:new Request('http://localhost/api/enquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({full_name:'Test User',email:'test@example.com',subject:'Poultry project',message:'Please discuss poultry housing.',location:'Gauteng'})}),env:{DB}});
 assert.equal(valid.status,201);assert.match(state.insert.sql,/INSERT INTO enquiries/);assert.equal(state.insert.params[1],null);assert.equal(state.insert.params[6],'Poultry project');
});

test('public service enquiry pages load the database enquiry submission handler',async()=>{
 for(const page of ['contact.html','construction.html','properties-rent.html','properties-sale.html','property-detail.html','sell.html']){
  const html=await fs.readFile(path.join(root,page),'utf8');assert.match(html,/class="inner-form"/);assert.match(html,/js\/public-enquiry\.js/,page);
 }
});
