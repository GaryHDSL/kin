import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {onRequestPost as uploadDocument} from '../functions/api/documents/index.js';
import {onRequestPost as attachDocuments} from '../functions/api/attachments.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const user={id:'user-1',full_name:'Test User',email:'test@example.com',role:'client',status:'active'};
const sessionRequest=(body,cookie='kin_session=test-token')=>new Request('http://localhost/api/test',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
const png=()=>Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
function fakeDb({recordOwner=user.id,documentOwner=user.id}={}){
 const state={inserted:[],linked:[],propertyUpdates:[],connects:0};
 const DB={
  prepare(sql){
   const statement={sql,params:[],first:async()=>sql.includes('sessions')?user:sql.includes('FROM users')?{id:recordOwner}:sql.includes('FROM properties')?{owner_id:recordOwner}:null,
    all:async()=>sql.includes('FROM documents WHERE id IN')?{results:statement.params.map(id=>({id,user_id:documentOwner,file_name:id+'.png',mime_type:'image/png',file_size:12,purpose:'property'}))}:{results:[]},
    run:async()=>{if(sql.startsWith('INSERT INTO documents'))state.inserted.push({sql,params:statement.params});return {success:true};}};
   return {bind(...params){statement.params=params;return statement;}};
  },
  async batch(statements){for(const statement of statements){if(statement.sql.startsWith('INSERT INTO document_links'))state.linked.push({sql:statement.sql,params:statement.params});if(statement.sql.startsWith('UPDATE properties'))state.propertyUpdates.push({sql:statement.sql,params:statement.params});}}
 };
 return {DB,state};
}

test('all static dashboard forms load the shared uploader; admin dynamic edit forms are covered by its observer',async()=>{
 for(const page of ['client-dashboard.html','agent-dashboard.html','engineer-dashboard.html','admin.html']){
  const html=await fs.readFile(path.join(root,page),'utf8');
  assert.match(html,/js\\/file-upload\\.js/);
 }
 const uploader=await fs.readFile(path.join(root,'js/file-upload.js'),'utf8');
 assert.match(uploader,/input\\.multiple=true/);assert.match(uploader,/MutationObserver/);assert.match(uploader,/KINUpload=\\{attach,bind\\}/);
 for(const [page,count] of [['client-dashboard.html',4],['agent-dashboard.html',2],['engineer-dashboard.html',3]]){
  const html=await fs.readFile(path.join(root,page),'utf8');
  assert.equal((html.match(/<form\\b/g)||[]).length,count,page+' form count');
 }
 const admin=await fs.readFile(path.join(root,'js/admin-workspace.js'),'utf8');
 assert.match(admin,/id="recordForm"/);assert.match(admin,/const editing=Boolean\\(d\\.id\\)/);assert.match(admin,/saved\\.id\\|\\|d\\.id/);
});

test('shared file upload control is inserted before each form submit button',async()=>{
 const source=await fs.readFile(path.join(root,'js/file-upload.js'),'utf8');
 assert.match(source,/form\\.insertBefore\\(box,submitButton\\)/);
});
test('dashboard uploader exposes file validation, previews, remove controls, progress and attachment linking',async()=>{
 const source=await fs.readFile(path.join(root,'js/file-upload.js'),'utf8');
 for(const marker of ['maxSize=5*1024*1024','input.multiple=true','URL.createObjectURL',"Remove '",'xhr.upload.onprogress','/api/attachments'])assert.ok(source.includes(marker),marker);
});

test('private document upload stores a supported image in the existing database table',async()=>{
 const {DB,state}=fakeDb();const bytes=png();
 const response=await uploadDocument({request:sessionRequest({title:'Front photo',file_name:'front.png',mime_type:'image/png',file_base64:bytes.toString('base64')}),env:{DB}});
 assert.equal(response.status,201);assert.equal(state.inserted.length,1);assert.match(state.inserted[0].sql,/INSERT INTO documents/);
});

test('document upload rejects bytes that do not match the declared type',async()=>{
 const {DB,state}=fakeDb();
 const response=await uploadDocument({request:sessionRequest({file_name:'fake.png',mime_type:'image/png',file_base64:Buffer.from('not an image').toString('base64')}),env:{DB}});
 assert.equal(response.status,400);assert.equal(state.inserted.length,0);
});

test('document upload rejects files above the 5 MB limit',async()=>{
 const {DB,state}=fakeDb();const large=Buffer.alloc(5*1024*1024+1,0);
 const response=await uploadDocument({request:sessionRequest({file_name:'large.pdf',mime_type:'application/pdf',file_base64:large.toString('base64')}),env:{DB}});
 assert.equal(response.status,413);assert.equal(state.inserted.length,0);
});

test('attachment references are linked to the requested property record and populate its image fields',async()=>{
 const {DB,state}=fakeDb();
 const response=await attachDocuments({request:sessionRequest({entity_type:'property',entity_id:'property-1',document_ids:['doc-1']}),env:{DB}});
 assert.equal(response.status,200);
 assert.equal(state.linked.length,1);
 assert.equal(state.linked[0].params[2],'property');
 assert.equal(state.linked[0].params[3],'property-1');
 assert.equal(state.propertyUpdates.length,1);
 assert.match(state.propertyUpdates[0].sql,/SET image_url=/);
 assert.match(state.propertyUpdates[0].sql,/image_urls=/);
 assert.equal(state.propertyUpdates[0].params.at(-1),'property-1');
 assert.equal(state.propertyUpdates[0].params[0],'/api/documents?download=doc-1');
});

test('dashboard form handlers map uploaded files to their saved records',async()=>{
 const checks=[
  ['js/dashboard.js',"attach(form,'service_request',saved.id)","attach(testimonialForm,'testimonial',saved.id)","attach(jobApplicationForm,'opportunity_application',saved.id)"],
  ['js/agent-dashboard.js',"attach(form,'property',saved.id)"],
  ['js/engineer-dashboard.js',"attach(quoteForm,'quotation',result.id||id)","attach(invoiceForm,'invoice',result.id)"],
  ['js/admin-workspace.js',"attach(form,entity,saved.id||d.id)","attach(form,'engineering_job',saved.id)"]
 ];
 for(const [file,...mappings] of checks){const source=await fs.readFile(path.join(root,file),'utf8');for(const mapping of mappings)assert.ok(source.includes(mapping),file+': '+mapping);}
 const client=await fs.readFile(path.join(root,'client-dashboard.html'),'utf8');
 for(const formId of ['kinAssistantForm','jobApplicationForm','requestForm','testimonialForm'])assert.ok(client.includes('id="'+formId+'"'));
});

test('users cannot attach another account’s documents',async()=>{
 const {DB,state}=fakeDb({documentOwner:'another-user'});
 const response=await attachDocuments({request:sessionRequest({entity_type:'user',entity_id:user.id,document_ids:['doc-1']}),env:{DB}});
 assert.equal(response.status,403);assert.equal(state.connects,0);
});
