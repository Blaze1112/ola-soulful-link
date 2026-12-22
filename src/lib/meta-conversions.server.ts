import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { allowsMetaCustomerMatching, canSendMetaPurchase, metaHash, metaPurchaseId } from './meta-conversions';
type Client = SupabaseClient<Database>;
export async function productMetaConfig(client:Client,userId:string,productId:string) {
  const {data,error}=await client.from('seller_meta_settings').select('pixel_id,token_ciphertext,eligible_for_ads').eq('user_id',userId).eq('scope_key',productId).maybeSingle();
  if(error) throw new Error('Meta configuration unavailable');
  return data?.eligible_for_ads ? data : null;
}
export async function bindMetaConsent(client:Client,userId:string,productId:string,kind:'national'|'international',paymentId:string,input:{meta_consent_id?:string;meta_consent_token?:string}) {
  if(!input.meta_consent_id||!input.meta_consent_token) return;
  const {error}=await client.from('meta_checkout_consents').update({payment_kind:kind,payment_id:paymentId})
    .eq('id',input.meta_consent_id).eq('token_hash',await metaHash(input.meta_consent_token)).eq('user_id',userId).eq('product_id',productId)
    .eq('accepted',true).is('payment_id',null).gt('expires_at',new Date().toISOString());
  if(error) console.error('[meta] consent binding unavailable'); // Never fail or retry a charge because tracking failed.
}
async function decryptToken(ciphertext:string) {
  const secret=process.env['SELLER_META_TOKEN_ENCRYPTION_KEY'];
  if(!secret) throw new Error('Meta encryption unavailable');
  const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)),'AES-GCM',false,['decrypt']);
  const parsed=JSON.parse(ciphertext) as {iv:number[];data:number[]};
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(parsed.iv)},key,new Uint8Array(parsed.data)));
}
export async function sendMetaPurchase(client:Client,kind:'national'|'international',paymentId:string) {
  const paymentResult=kind==='national'
    ? await client.from('transactions').select('id,user_id,product_id,status,is_test,metadata,paid_at,customer_email,amount_mzn').eq('id',paymentId).maybeSingle()
    : await client.from('international_payments').select('id,user_id,product_id,status,paid_at,customer_email,amount_minor,currency').eq('id',paymentId).maybeSingle();
  const payment=paymentResult.data;
  if(paymentResult.error||!payment?.product_id) return;
  const {data:consent}=await client.from('meta_checkout_consents').select('*').eq('payment_kind',kind).eq('payment_id',paymentId).eq('user_id',payment.user_id).eq('product_id',payment.product_id).maybeSingle();
  if(!consent) return;
  const config=await productMetaConfig(client,payment.user_id,payment.product_id);
  const valid=canSendMetaPurchase(payment,consent,!!config) && !!consent.client_user_agent;
  const eventId=metaPurchaseId(kind,paymentId);
  if(!valid||!config) {
    await client.from('meta_conversion_events').update({status:'skipped',reason:'Consentimento retirado, produto não elegível ou pagamento não LIVE'}).eq('event_id',eventId).neq('status','sent');
    return;
  }
  const {data:product}=await client.from('products').select('slug').eq('id',payment.product_id).eq('user_id',payment.user_id).maybeSingle();
  if(!product) return;
  const insert=await client.from('meta_conversion_events').insert({user_id:payment.user_id,product_id:payment.product_id,consent_id:consent.id,payment_kind:kind,payment_id:paymentId,pixel_id:config.pixel_id,event_id:eventId,event_time:payment.paid_at!});
  if(insert.error && insert.error.code!=='23505') throw new Error('Meta event registration failed');
  const {data:event}=await client.from('meta_conversion_events').select('*').eq('event_id',eventId).maybeSingle();
  if(!event||event.status==='sent'||event.status==='skipped'||event.attempts>=2||Date.parse(event.next_attempt_at)>Date.now()) return;
  const now=new Date().toISOString();
  const {data:claimed}=await client.from('meta_conversion_events').update({status:'sending',attempts:event.attempts+1,claim_until:new Date(Date.now()+30000).toISOString()})
    .eq('id',event.id).eq('attempts',event.attempts).neq('status','sent').or(`claim_until.is.null,claim_until.lt.${now}`).select('id').maybeSingle();
  if(!claimed) return;
  // Re-read the latest consent immediately before the delayed send; never replay refusals.
  const {data:latest}=await client.from('meta_checkout_consents').select('accepted,accepted_at,expires_at').eq('id',consent.id).maybeSingle();
  const latestConfig=await productMetaConfig(client,payment.user_id,payment.product_id);
  if(!latest||!latestConfig||latestConfig.pixel_id!==config.pixel_id||!canSendMetaPurchase(payment,latest,true)) {
    await client.from('meta_conversion_events').update({status:'skipped',reason:'Consentimento retirado',claim_until:null}).eq('id',event.id);return;
  }
  let stage='token';
  try {
    const access_token=await decryptToken(config.token_ciphertext);stage='transport';
    const currency='currency' in payment?payment.currency:'MZN';
    const value='amount_minor' in payment?Number(payment.amount_minor)/100:Number(payment.amount_mzn);
    const email=payment.customer_email?.trim().toLowerCase();
    const allowMatching=allowsMetaCustomerMatching(consent.notice_version);
    const user_data={client_user_agent:consent.client_user_agent,...(allowMatching&&email?{em:[await metaHash(email)]}:{}),...(consent.fbp?{fbp:consent.fbp}:{}),...(consent.fbc?{fbc:consent.fbc}:{})};
    const response=await fetch(`https://graph.facebook.com/v26.0/${config.pixel_id}/events`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({access_token,partner_agent:'lovable',data:[{event_name:'Purchase',event_id:eventId,event_time:Math.floor(Date.parse(payment.paid_at!)/1000),action_source:'website',event_source_url:`https://www.redoxpay.site/c/${encodeURIComponent(product.slug)}`,user_data,custom_data:{value,currency}}]}),signal:AbortSignal.timeout(8000),redirect:'manual'});
    stage='response';
    const result=await response.json().catch(()=>({})) as {events_received?:number;error?:{code?:number;is_transient?:boolean}};
    const ok=response.ok && (result.events_received??0)>0;
    const retryable=response.status===429||response.status>=500||result.error?.is_transient===true;
    await client.from('meta_conversion_events').update({status:ok?'sent':'failed',sent_at:ok?new Date().toISOString():null,http_status:response.status,meta_error_code:result.error?.code??null,reason:ok?'Aceite pela Meta':`Meta rejeitou o evento${result.error?.code?` (código ${result.error.code})`:''}`,claim_until:null,attempts:!ok&&!retryable?2:event.attempts+1,next_attempt_at:new Date(Date.now()+(response.status===429?15*60000:60000)).toISOString()}).eq('id',event.id);
  } catch (cause) {
    // Never log the token or buyer data; the stage and error name are enough to diagnose.
    console.error('[meta] purchase delivery failed',stage,cause instanceof Error?cause.name:'unknown');
    await client.from('meta_conversion_events').update({status:'failed',reason:stage==='token'?'Token guardado ilegível; guarde o token novamente':'Não foi possível confirmar a receção pela Meta',claim_until:null,next_attempt_at:new Date(Date.now()+60000).toISOString()}).eq('id',event.id);
  }
}
export async function retryMetaPurchases(client:Client) {
  const {data}=await client.from('meta_conversion_events').select('payment_kind,payment_id').in('status',['pending','sending','failed']).lt('attempts',2).lte('next_attempt_at',new Date().toISOString()).order('next_attempt_at').limit(10);
  for(const row of data??[]) await sendMetaPurchase(client,row.payment_kind as 'national'|'international',row.payment_id);
}

export async function verifiedInternationalMetaBrowser(client:Client,reference:string) {
  const {data:payment}=await client.from('international_payments').select('id,user_id,product_id,status,paid_at,amount_minor,currency').eq('reference',reference).maybeSingle();
  if(!payment)return null;
  const {data:consent}=await client.from('meta_checkout_consents').select('accepted,accepted_at,expires_at').eq('payment_kind','international').eq('payment_id',payment.id).eq('user_id',payment.user_id).eq('product_id',payment.product_id).maybeSingle();
  const config=await productMetaConfig(client,payment.user_id,payment.product_id);
  if(!consent||!config||!canSendMetaPurchase(payment,consent,true))return null;
  return {pixel_id:config.pixel_id,event_id:metaPurchaseId('international',payment.id),value:Number(payment.amount_minor)/100,currency:payment.currency};
}
