import { useEffect, useRef } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { saveMetaConsent } from '@/lib/meta-consent.functions';
import { canTrack, onConsentChange, readChoice } from '@/lib/consent';
type Pixel = ((...args:unknown[])=>void) & {callMethod?:(...args:unknown[])=>void;queue:unknown[][];push?:Pixel;loaded?:boolean;version?:string};
type MetaWindow = Window & {fbq?:Pixel;_fbq?:Pixel};
function metaAllowed() { return (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl!==true; }
export function initializeMetaPixel(pixel:string) {
  if(!metaAllowed())return;
  const host=window as MetaWindow;
  if(!host.fbq) {
    const fbq=function(...args:unknown[]){fbq.callMethod?fbq.callMethod(...args):fbq.queue.push(args);} as Pixel;
    fbq.queue=[];fbq.push=fbq;fbq.loaded=true;fbq.version='2.0';host.fbq=host._fbq=fbq;
    const script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';document.head.appendChild(script);
  }
  host.fbq('consent','grant');host.fbq('set','autoConfig',false,pixel);host.fbq('init',pixel,{}, {agent:'lovable'});
}
function cookies() {
  const get=(name:string)=>document.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(`${name}=`))?.slice(name.length+1);
  const valid=(v:string|undefined)=>v&&/^fb\.\d\.\d{10,16}\.[A-Za-z0-9_-]+$/.test(v)&&v.length<=200?v:undefined;
  const fbp=valid(get('_fbp'));let fbc=valid(get('_fbc'));
  const click=new URLSearchParams(window.location.search).get('fbclid');
  if(!fbc&&click&&/^[A-Za-z0-9_-]{1,150}$/.test(click))fbc=`fb.1.${Date.now()}.${click}`;
  return {...(fbp?{fbp}:{}),...(fbc?{fbc}:{})};
}
export function useMetaConsent(productId:string|undefined,pixelId:string|null|undefined) {
  const save=useServerFn(saveMetaConsent);
  const capability=useRef<{id:string;token:string}|null>(null);
  const queue=useRef<Promise<void>>(Promise.resolve());
  const acceptedRef=useRef(false);
  const pageViewSentRef=useRef(false);

  useEffect(() => {
    if(!productId||!pixelId)return;
    let cancelled=false;
    const sync=() => {
      queue.current=queue.current.catch(()=>{}).then(async()=>{
        const permitted=metaAllowed()&&(await canTrack('advertising'));
        if(cancelled)return;
        acceptedRef.current=permitted;
        if(!permitted){
          (window as MetaWindow).fbq?.('consent','revoke');
          if(capability.current){
            await save({data:{product_id:productId,...capability.current,accepted:false,explicit_matching:false,gpc:!metaAllowed()}});
          }
          return;
        }
        initializeMetaPixel(pixelId);
        if(!pageViewSentRef.current){
          pageViewSentRef.current=true;
          (window as MetaWindow).fbq?.('trackSingle',pixelId,'PageView');
        }
        const explicit=readChoice('advertising')==='granted';
        const result=await save({data:{product_id:productId,accepted:true,explicit_matching:explicit,gpc:!metaAllowed(),...(capability.current??{}),...cookies()}});
        if(cancelled)return;
        capability.current={id:result.id,token:result.token};
        acceptedRef.current=result.accepted;
        if(!result.accepted)(window as MetaWindow).fbq?.('consent','revoke');
      }).catch(()=>{acceptedRef.current=false;(window as MetaWindow).fbq?.('consent','revoke');});
    };
    sync();
    const stop=onConsentChange(sync);
    return ()=>{cancelled=true;stop();};
  },[productId,pixelId,save]);

  async function forPayment() {
    await queue.current;
    if(!productId||!pixelId)return {};
    const permitted=metaAllowed()&&(await canTrack('advertising'));
    acceptedRef.current=permitted;
    if(!permitted&&!capability.current)return {};
    try {
      const explicit=readChoice('advertising')==='granted';
      const result=await save({data:{product_id:productId,...(capability.current??{}),accepted:permitted,explicit_matching:explicit,gpc:!metaAllowed(),...(permitted?cookies():{})}});
      capability.current={id:result.id,token:result.token};
      return result.accepted?{meta_consent_id:result.id,meta_consent_token:result.token}:{};
    } catch{return {};}
  }
  function track(name:string,params:Record<string,unknown>,eventId?:string) {
    if(!acceptedRef.current||!pixelId||!metaAllowed())return;
    (window as MetaWindow).fbq?.('trackSingle',pixelId,name,params,...(eventId?[{eventID:eventId}]:[]));
  }
  return {available:!!pixelId,forPayment,track};
}
export function fireVerifiedMetaPurchase(data:{pixel_id:string;event_id:string;value:number;currency:string}|null|undefined) {
  if(!data||!metaAllowed())return;
  initializeMetaPixel(data.pixel_id);
  (window as MetaWindow).fbq?.('trackSingle',data.pixel_id,'Purchase',{value:data.value,currency:data.currency},{eventID:data.event_id});
}
