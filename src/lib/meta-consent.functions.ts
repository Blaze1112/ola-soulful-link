import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { isMetaConsentCountry, metaHash, META_NOTICE_VERSION, META_REGIONAL_NOTICE_VERSION } from './meta-conversions';
export const saveMetaConsent = createServerFn({method:'POST'})
  .inputValidator((v:unknown)=>z.object({product_id:z.string().uuid(),accepted:z.boolean(),explicit_matching:z.boolean().default(false),id:z.string().uuid().optional(),token:z.string().regex(/^[a-f0-9]{64}$/).optional(),gpc:z.boolean().default(false),fbp:z.string().max(200).regex(/^fb\.\d\.\d{10,16}\.[A-Za-z0-9_-]+$/).optional(),fbc:z.string().max(200).regex(/^fb\.\d\.\d{10,16}\.[A-Za-z0-9_-]+$/).optional()}).parse(v))
  .handler(async({data})=>{
    const {supabaseAdmin:client}=await import('@/integrations/supabase/client.server');
    const request=getRequest();
    const country=request.headers.get('cf-ipcountry');
    const blockedByRegion=!data.explicit_matching&&isMetaConsentCountry(country);
    const accepted=data.accepted&&!data.gpc&&request.headers.get('sec-gpc')!=='1'&&!blockedByRegion;
    const noticeVersion=data.explicit_matching?META_NOTICE_VERSION:META_REGIONAL_NOTICE_VERSION;
    if(data.id&&data.token){
      const {data:old}=await client.from('meta_checkout_consents').select('id,user_id,accepted,accepted_at,first_accepted_at').eq('id',data.id).eq('product_id',data.product_id).eq('token_hash',await metaHash(data.token)).gt('expires_at',new Date().toISOString()).maybeSingle();
      if(!old) throw new Error('Consentimento inválido');
      if(accepted){const {productMetaConfig}=await import('./meta-conversions.server');if(!await productMetaConfig(client,old.user_id,data.product_id))throw new Error('Publicidade não disponível neste produto');}
      const {error}=await client.from('meta_checkout_consents').update({accepted,notice_version:noticeVersion,accepted_at:accepted?(old.accepted?old.accepted_at:new Date().toISOString()):old.accepted_at,updated_at:new Date().toISOString(),...(accepted&&!old.first_accepted_at?{first_accepted_at:new Date().toISOString()}:{}),...(!accepted?{revoked_at:new Date().toISOString()}:{}),fbp:accepted?data.fbp??null:null,fbc:accepted?data.fbc??null:null}).eq('id',old.id);
      if(error)throw new Error('Não foi possível guardar a escolha');
      return {id:old.id,token:data.token,accepted};
    }
    const {data:product}=await client.from('products').select('id,user_id').eq('id',data.product_id).eq('active',true).eq('approval_status','approved').maybeSingle();
    if(!product)throw new Error('Produto indisponível');
    const {productMetaConfig}=await import('./meta-conversions.server');
    if(accepted&&!await productMetaConfig(client,product.user_id,product.id))throw new Error('Publicidade não disponível neste produto');
    const token=[...crypto.getRandomValues(new Uint8Array(32))].map(v=>v.toString(16).padStart(2,'0')).join('');
    const {data:row,error}=await client.from('meta_checkout_consents').insert({user_id:product.user_id,product_id:product.id,token_hash:await metaHash(token),accepted,accepted_at:accepted?new Date().toISOString():null,first_accepted_at:accepted?new Date().toISOString():null,notice_version:noticeVersion,client_user_agent:accepted?request.headers.get('user-agent')?.slice(0,1000)??null:null,fbp:accepted?data.fbp??null:null,fbc:accepted?data.fbc??null:null}).select('id').single();
    if(error||!row)throw new Error('Não foi possível guardar a escolha');
    return {id:row.id,token,accepted};
  });
