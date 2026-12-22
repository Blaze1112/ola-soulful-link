import { afterEach,describe,expect,it,vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { sendMetaPurchase } from './meta-conversions.server';
type Row=Record<string,unknown>;
async function fixture(currency='ZAR', notice_version='meta-purchase-v1') {
  vi.stubEnv('SELLER_META_TOKEN_ENCRYPTION_KEY','fixture-key-not-a-provider-credential');
  const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode('fixture-key-not-a-provider-credential')),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode('fixture-token'));
  const consent:Row={id:'c',user_id:'seller',product_id:'p',accepted:true,notice_version,accepted_at:new Date(Date.now()-60000).toISOString(),expires_at:new Date(Date.now()+86400000).toISOString(),client_user_agent:'Fixture browser',payment_kind:'international',payment_id:'tx'};
  const payment:Row={id:'tx',user_id:'seller',product_id:'p',status:'paid',paid_at:new Date(Date.now()-30000).toISOString(),amount_minor:59900,currency,customer_email:' Buyer@Example.test '};
  const config:Row={user_id:'seller',scope_key:'p',pixel_id:'12345',eligible_for_ads:true,token_ciphertext:JSON.stringify({iv:[...iv],data:[...new Uint8Array(encrypted)]})};
  const tables:Record<string,Row[]>={international_payments:[payment],transactions:[],meta_checkout_consents:[consent],seller_meta_settings:[config],products:[{id:'p',user_id:'seller',slug:'fixture-product'}],meta_conversion_events:[]};
  class Query {
    filters:((r:Row)=>boolean)[]=[];patch:Row|null=null;added:Row|null=null;
    constructor(public table:string){}
    select(){return this;}eq(k:string,v:unknown){this.filters.push(r=>r[k]===v);return this;}neq(k:string,v:unknown){this.filters.push(r=>r[k]!==v);return this;}
    or(){this.filters.push(r=>!r['claim_until']||Date.parse(String(r['claim_until']))<Date.now());return this;}
    update(patch:Row){this.patch=patch;return this;}insert(added:Row){this.added=added;return this;}
    exec(){let rows=tables[this.table]??[];if(this.added){if(rows.some(r=>r['event_id']===this.added?.['event_id']))return {data:null,error:{code:'23505'}};const row={id:'event',status:'pending',attempts:0,next_attempt_at:new Date(Date.now()-1000).toISOString(),claim_until:null,...this.added};rows.push(row);return {data:structuredClone(row),error:null};}rows=rows.filter(r=>this.filters.every(f=>f(r)));if(this.patch)for(const row of rows)Object.assign(row,this.patch);return {data:rows[0]?structuredClone(rows[0]):null,error:null};}
    maybeSingle(){return Promise.resolve(this.exec());}single(){return this.maybeSingle();}
    then(resolve:(value:ReturnType<Query['exec']>)=>unknown,reject:(error:unknown)=>unknown){return Promise.resolve(this.exec()).then(resolve,reject);}
  }
  return {client:{from:(table:string)=>new Query(table)} as unknown as SupabaseClient<Database>,payment,consent,config,tables};
}
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('private verified Meta transport',()=>{
 it('sends the persisted amount/currency and hashed email once across repeated confirmations',async()=>{
  const f=await fixture();const transport=vi.fn(async()=>Response.json({events_received:1}));vi.stubGlobal('fetch',transport);
  await sendMetaPurchase(f.client,'international','tx');await sendMetaPurchase(f.client,'international','tx');
  expect(transport).toHaveBeenCalledTimes(1);
  const call=transport.mock.calls[0] as unknown as [string,RequestInit];const body=JSON.parse(String(call[1].body));
  expect(body.data[0].custom_data).toEqual({value:599,currency:'ZAR'});
  expect(body.data[0].event_id).toBe('redox:international:tx:Purchase');
  expect(body.data[0].user_data.em[0]).toMatch(/^[a-f0-9]{64}$/);
  expect(body.data[0].user_data).not.toHaveProperty('ph');expect(String(call[1].body)).not.toContain('Buyer@Example.test');
  expect(f.tables['meta_conversion_events']?.[0]?.['status']).toBe('sent');
 });
 it('never asks the runtime for the unsupported redirect mode that blocked every published send',async()=>{
  const f=await fixture();const transport=vi.fn(async(_url:string,init:RequestInit)=>{if(init.redirect==='error')throw new TypeError('Invalid redirect value');return Response.json({events_received:1});});vi.stubGlobal('fetch',transport);
  await sendMetaPurchase(f.client,'international','tx');
  expect(f.tables['meta_conversion_events']?.[0]?.['status']).toBe('sent');
 });
 it('does not count a redirect as a delivered sale',async()=>{
  const f=await fixture();vi.stubGlobal('fetch',vi.fn(async()=>new Response(null,{status:302,headers:{location:'https://example.test/'}})));
  await sendMetaPurchase(f.client,'international','tx');
  expect(f.tables['meta_conversion_events']?.[0]).toMatchObject({status:'failed',http_status:302});
 });
 it('does not contact Meta for a withdrawn consent or undeclared product',async()=>{
  const f=await fixture();const transport=vi.fn();vi.stubGlobal('fetch',transport);f.consent['accepted']=false;
  await sendMetaPurchase(f.client,'international','tx');f.consent['accepted']=true;f.config['eligible_for_ads']=false;
  await sendMetaPurchase(f.client,'international','tx');expect(transport).not.toHaveBeenCalled();
 });
 it('deduplicates concurrent confirmations without changing persisted balances or payments',async()=>{
  const f=await fixture();const transport=vi.fn(async()=>Response.json({events_received:1}));vi.stubGlobal('fetch',transport);
  await Promise.all([sendMetaPurchase(f.client,'international','tx'),sendMetaPurchase(f.client,'international','tx')]);expect(transport).toHaveBeenCalledTimes(1);expect(f.payment['status']).toBe('paid');
 });
 it('sends the exact national MZN sale, not an international amount or TEST balance',async()=>{
  const f=await fixture();const {currency: ignoredCurrency,amount_minor: ignoredAmount,...national}=f.payment;f.tables['transactions']=[{...national,amount_mzn:300,is_test:false,metadata:{test_mode:false}}];f.consent['payment_kind']='national';
  const transport=vi.fn(async()=>Response.json({events_received:1}));vi.stubGlobal('fetch',transport);await sendMetaPurchase(f.client,'national','tx');
  const call=transport.mock.calls[0] as unknown as [string,RequestInit];expect(JSON.parse(String(call[1].body)).data[0].custom_data).toEqual({value:300,currency:'MZN'});
 });
 it('logs an invalid-token refusal without retrying it or claiming receipt',async()=>{
  const f=await fixture();const transport=vi.fn(async()=>Response.json({error:{code:190}},{status:401}));vi.stubGlobal('fetch',transport);
  await sendMetaPurchase(f.client,'international','tx');await sendMetaPurchase(f.client,'international','tx');
  expect(transport).toHaveBeenCalledTimes(1);expect(f.tables['meta_conversion_events']?.[0]).toMatchObject({status:'failed',attempts:2,meta_error_code:190});
 });
 it('sends regional ordinary Purchase without hashed email customer matching',async()=>{
  const f=await fixture('ZAR','meta-regional-ordinary-v1');const transport=vi.fn(async()=>Response.json({events_received:1}));vi.stubGlobal('fetch',transport);
  await sendMetaPurchase(f.client,'international','tx');
  expect(transport).toHaveBeenCalledTimes(1);
  const call=transport.mock.calls[0] as unknown as [string,RequestInit];const body=JSON.parse(String(call[1].body));
  expect(body.data[0].custom_data).toEqual({value:599,currency:'ZAR'});
  expect(body.data[0].user_data).not.toHaveProperty('em');
  expect(body.data[0].user_data.client_user_agent).toBe('Fixture browser');
  expect(f.tables['meta_conversion_events']?.[0]?.['status']).toBe('sent');
 });
});
