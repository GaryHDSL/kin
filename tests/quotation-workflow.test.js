import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeDraft,onRequestPost as createQuote,onRequestPatch as changeQuote,onRequestGet as getQuotes} from '../functions/api/finance/quotations.js';
import {onRequestPost as createInvoice} from '../functions/api/finance/invoices.js';
import {createQuotationPdf} from '../functions/_lib/quotation-pdf.js';
import {sendClientEmail} from '../functions/_lib/email.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const engineer={id:'engineer-1',full_name:'A. Engineer',email:'engineer@example.test',phone:'0110000000',role:'engineer',status:'active'};
const client={id:'client-1',full_name:'Client One',email:'client@example.test',phone:'0820000000',role:'client',status:'active'};
const request=(method,body)=>new Request('https://kin.test/api/finance/quotations',{method,headers:{cookie:'kin_session=test-session','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});

function financeDb(){
  const state={user:engineer,quote:null,items:[],notifications:[],invoice:null,transactions:[]};
  const DB={
    prepare(sql){return{bind(...params){return{
      first:async()=>{
        if(sql.includes('FROM sessions'))return state.user;
        if(sql.includes('FROM users WHERE lower(email)'))return params[0]?.toLowerCase()===client.email?client:null;
        if(sql.includes('FROM users WHERE (id=? OR lower(email)'))return params[0]===client.id||params[1]?.toLowerCase()===client.email?client:null;
        if(sql.includes('SELECT * FROM quotations'))return state.quote?.id===params[0]?state.quote:null;
        if(sql.includes('SELECT id,invoice_number,status,total FROM invoices'))return state.invoice?.quotation_id===params[0]?state.invoice:null;
        if(sql.includes('FROM users WHERE id'))return params[0]===client.id?client:null;
        return null;
      },
      all:async()=>({results:sql.includes('FROM quotation_items')?state.items:sql.includes('FROM quotations')&&state.quote?[state.quote]:[]}),
      run:async()=>({success:true})
    };}};},
    pool:{async connect(){return{
      async query(sql,params=[]){
        state.transactions.push(sql);
        if(sql.startsWith('INSERT INTO quotations')){
          state.quote={id:params[0],quote_number:params[1],user_id:params[2],created_by:params[3],status:'draft',currency:'ZAR',subtotal:params[4],tax_amount:params[5],total:params[6],notes:params[7],valid_until:params[8],project_name:params[9],project_description:params[10],project_location:params[11],client_name:params[12],client_email:params[13],client_phone:params[14],engineer_name:params[15],engineer_company:params[16],engineer_email:params[17],engineer_phone:params[18],vat_registered:params[19],vat_number:params[20],vat_rate:params[21],terms:params[22],created_at:'2026-12-22T00:00:00.000Z',updated_at:'2026-12-22T00:00:00.000Z'};
        }else if(sql.startsWith('INSERT INTO quotation_items'))state.items.push({id:params[0],quotation_id:params[1],description:params[2],quantity:params[3],unit_price:params[4],line_total:params[5]});
        else if(sql.startsWith('DELETE FROM quotation_items'))state.items=[];
        else if(sql.includes("SET user_id=$2,status='sent'")){state.quote.user_id=params[1];state.quote.status='sent';state.quote.sent_at='2026-12-22T00:00:00.000Z';state.quote.issued_at=state.quote.sent_at;state.quote.delivery_status='dashboard_sent';return{rows:[{id:state.quote.id}]};}
        else if(sql.includes('SET status=$1,responded_at=now()')){state.quote.status=params[0];state.quote.responded_at='2026-12-22T00:00:00.000Z';return{rows:[{id:state.quote.id}]};}
        else if(sql.startsWith('INSERT INTO notifications'))state.notifications.push(params);
        else if(sql.startsWith('INSERT INTO invoices'))state.invoice={id:params[0],invoice_number:params[1],quotation_id:params[2],user_id:params[3],created_by:params[4],status:'draft',total:params[8]};
        else if(sql.startsWith('INSERT INTO invoice_items')){}
        else if(sql.startsWith('SELECT description,quantity,unit_price,line_total FROM quotation_items'))return{rows:state.items};
        return{rows:[],rowCount:1};
      },release(){}
    };}}
  };
  return{DB,state};
}

test('server calculates item totals and VAT itself and permits VAT-free drafts',()=>{
  const result=normalizeDraft({items:[{description:'Inspection',quantity:2,unit_price:125.5},{description:'Materials',quantity:1,unit_price:80}],vat_registered:true,vat_number:'4123456789',vat_rate:15});
  assert.equal(result.subtotal,331);assert.equal(result.tax_amount,49.65);assert.equal(result.total,380.65);
  assert.equal(result.vat_number,'4123456789');
  assert.throws(()=>normalizeDraft({items:[{description:'VAT',quantity:1,unit_price:10}],vat_registered:true,vat_number:'1234567890',vat_rate:15}),/10-digit South African VAT registration number/);
  const noVat=normalizeDraft({items:[],vat_registered:false,vat_rate:0});
  assert.equal(noVat.tax_amount,0);assert.equal(noVat.vat_rate,0);
  assert.throws(()=>normalizeDraft({items:[{description:'Invalid',quantity:-1,unit_price:15}]}),/Check each item/);
  assert.throws(()=>normalizeDraft({items:[{description:'VAT',quantity:1,unit_price:10}],vat_registered:false,vat_rate:15}),/VAT rate must be zero/);
});

test('engineer can save an incomplete draft, send it, client can accept, and accepted quote converts to one invoice',async()=>{
  const {DB,state}=financeDb(),env={DB};
  const draftResponse=await createQuote({request:request('POST',{items:[{description:'Site inspection',quantity:2,unit_price:125.5},{description:'Materials',quantity:1,unit_price:80}],client_email:client.email,client_name:client.full_name,project_name:'Riverside repair',project_location:'Johannesburg',vat_registered:true,vat_number:'4123456789',vat_rate:15}),env});
  assert.equal(draftResponse.status,201);const draft=await draftResponse.json();assert.equal(draft.total,380.65);assert.equal(state.items.length,2);
  const incompleteDb=financeDb();const incomplete=await createQuote({request:request('POST',{items:[]}),env:{DB:incompleteDb.DB}});assert.equal(incomplete.status,201);
  const sentResponse=await changeQuote({request:request('PATCH',{id:draft.id,action:'send'}),env});assert.equal(sentResponse.status,200);const sent=await sentResponse.json();assert.equal(sent.status,'sent');assert.equal(sent.email_sent,false);assert.equal(state.quote.status,'sent');assert.equal(state.quote.user_id,client.id);
  state.user=client;
  const accepted=await changeQuote({request:request('PATCH',{id:draft.id,action:'accept'}),env});assert.equal(accepted.status,200);assert.equal(state.quote.status,'accepted');assert.equal(state.notifications.length,2);
  state.user=engineer;
  const invoiceResponse=await createInvoice({request:request('POST',{quotation_id:draft.id}),env});assert.equal(invoiceResponse.status,201);const invoice=await invoiceResponse.json();assert.equal(invoice.total,380.65);assert.equal(state.invoice.quotation_id,draft.id);
  const existingResponse=await createInvoice({request:request('POST',{quotation_id:draft.id}),env});assert.equal(existingResponse.status,200);assert.equal((await existingResponse.json()).existing,true);
});

test('PDF output is a valid downloadable document with KIN and quotation identifiers',()=>{
  const pdf=createQuotationPdf({quote_number:'KIN-Q-2026-ABC123',project_name:'Workshop fit-out',client_name:'Client One',client_email:client.email,items:[{description:'Engineering work',quantity:2,unit_price:100,line_total:200}],subtotal:200,tax_amount:0,total:200});
  assert.equal(pdf.subarray(0,8).toString('ascii'),'%PDF-1.4');assert.match(pdf.toString('ascii'),/Place to Find Properties/);assert.match(pdf.toString('ascii'),/KIN-Q-2026-ABC123/);assert.match(pdf.toString('ascii'),/startxref/);
});

test('client PDF downloads are restricted to quotations addressed to that account',async()=>{
  const {DB,state}=financeDb();state.quote={id:'quote-1',quote_number:'KIN-Q-OWN',user_id:client.id,created_by:engineer.id,status:'sent',subtotal:1,tax_amount:0,total:1,items:[]};
  const download=new Request('https://kin.test/api/finance/quotations?download=quote-1',{headers:{cookie:'kin_session=test-session'}});
  state.user=client;const allowed=await getQuotes({request:download,env:{DB}});assert.equal(allowed.status,200);assert.equal(allowed.headers.get('content-type'),'application/pdf');
  state.user={id:'client-2',role:'client',status:'active'};const denied=await getQuotes({request:download,env:{DB}});assert.equal(denied.status,404);
});

test('existing email service receives a base64 PDF attachment and reports provider confirmation',async()=>{
  const oldKey=process.env.RESEND_API_KEY,oldFrom=process.env.KIN_EMAIL_FROM,oldFetch=globalThis.fetch;let payload;
  process.env.RESEND_API_KEY='test-key';process.env.KIN_EMAIL_FROM='KIN <quotes@example.test>';
  globalThis.fetch=async(_url,options)=>{payload=JSON.parse(options.body);return{ok:true};};
  try{
    const result=await sendClientEmail({to:client.email,subject:'KIN quotation',text:'Quotation attached.',attachments:[{filename:'KIN-Q-TEST.pdf',content:Buffer.from('%PDF-test').toString('base64')}]});
    assert.equal(result.sent,true);assert.equal(payload.to[0],client.email);assert.equal(payload.attachments[0].filename,'KIN-Q-TEST.pdf');assert.equal(Buffer.from(payload.attachments[0].content,'base64').toString(),'%PDF-test');
  }finally{globalThis.fetch=oldFetch;if(oldKey===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=oldKey;if(oldFrom===undefined)delete process.env.KIN_EMAIL_FROM;else process.env.KIN_EMAIL_FROM=oldFrom;}
});

test('engineer form, management actions, client response, VAT disclosure and mobile layouts are present',async()=>{
  const [html,script,css]=await Promise.all([fs.readFile(path.join(root,'engineer-dashboard.html'),'utf8'),fs.readFile(path.join(root,'js/engineer-dashboard.js'),'utf8'),fs.readFile(path.join(root,'quotation.css'),'utf8')]);
  assert.equal((html.match(/id="quoteForm"/g)||[]).length,1);assert.match(html,/id="quoteItemsBody"/);assert.match(html,/id="quoteVatRegistered"/);assert.match(html,/name="vat_number"/);
  for(const token of ['action:\'save\'','action:\'duplicate\'','action:\'send\'','data-quote-action="invoice"','data-quote-action="edit"'])assert.ok(script.includes(token),token);
  assert.match(css,/@media\(max-width:700px\)/);assert.match(css,/@media\(max-width:430px\)/);
});
