import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost,onRequestPatch} from '../functions/api/marketplace.js';

const request=(body,cookie='kin_session=test')=>new Request('http://localhost/api/marketplace',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
const patchRequest=body=>new Request('http://localhost/api/marketplace',{method:'PATCH',headers:{cookie:'kin_session=test','content-type':'application/json'},body:JSON.stringify(body)});
function envFor(user){const DB={prepare(sql){return {bind(){return {first:async()=>sql.includes('FROM sessions')?user:null,run:async()=>({})};}};}};return {DB};}

test('marketplace requires a signed-in session for lead requests',async()=>{
 const response=await onRequestPost({request:request({action:'lead-request'},''),env:envFor(null)});assert.equal(response.status,401);
});
test('engineers cannot publish company opportunities',async()=>{
 const user={id:'eng-1',full_name:'Engineer',email:'eng@example.com',role:'engineer',status:'active'};
 const response=await onRequestPost({request:request({action:'opportunity',title:'Project',industry:'Construction',description:'A sufficiently detailed description.',location:'Cape Town'}),env:envFor(user)});assert.equal(response.status,403);
});
test('active clients can apply for approved marketplace jobs',async()=>{
 const user={id:'client-1',full_name:'Client',email:'client@example.com',role:'client',status:'active'};
 const DB={prepare(sql){return {bind(){return {first:async()=>sql.includes('FROM sessions')?user:sql.includes('FROM marketplace_opportunities')?{id:'opp-1',posted_by:'employer-1'}:null,run:async()=>({success:true})};}};}};
 const response=await onRequestPost({request:request({action:'apply',opportunity_id:'opp-1',message:'I have the relevant experience for this role.'}),env:{DB}});
 assert.equal(response.status,201);
});
test('only administrators can approve a marketplace opportunity',async()=>{
 const user={id:'client-1',full_name:'Client',email:'client@example.com',role:'client',status:'active'};
 const response=await onRequestPatch({request:patchRequest({id:'opp-1',kind:'opportunity',status:'approved'}),env:envFor(user)});assert.equal(response.status,403);
});
test('company lead requests validate required business information',async()=>{
 const user={id:'client-1',full_name:'Client',email:'client@example.com',role:'client',status:'active'};
 const response=await onRequestPost({request:request({action:'lead-request',company_name:'Acme'}),env:envFor(user)});assert.equal(response.status,400);
});
test('marketplace reports require a useful reason',async()=>{
 const user={id:'client-1',full_name:'Client',email:'client@example.com',role:'client',status:'active'};
 const response=await onRequestPost({request:request({action:'report',opportunity_id:'opp-1',reason:'spam'}),env:envFor(user)});assert.equal(response.status,400);
});
