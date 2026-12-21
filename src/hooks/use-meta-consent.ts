import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { saveMetaConsent } from '@/lib/meta-consent.functions';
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
  const [accepted,setAccepted]=useState(false);const [pending,setPending]=useState(false);const [error,setError]=useState(false);
  const capability=useRef<{id:string;token:string}|null>(null);
  const queue=useRef<Promise<void>>(Promise.resolve());
  const acceptedRef=useRef(false);
  function choose(value:boolean) {
    if(!productId||!pixelId)return;
    acceptedRef.current=value&&metaAllowed();setAccepted(acceptedRef.current);setError(false);setPending(true);
    if(!acceptedRef.current)(window as MetaWindow).fbq?.('consent','revoke');
    queue.current=queue.current.catch(()=>{}).then(async()=>{
      const result=await save({data:{product_id:productId,accepted:acceptedRef.current,gpc:!metaAllowed(),...(capability.current??{}),...(acceptedRef.current?cookies():{})}});
      capability.current={id:result.id,token:result.token};
      acceptedRef.current=result.accepted;setAccepted(result.accepted);
      if(result.accepted){initializeMetaPixel(pixelId);(window as MetaWindow).fbq?.('trackSingle',pixelId,'PageView');}
    }).catch(()=>{acceptedRef.current=false;setAccepted(false);setError(true);(window as MetaWindow).fbq?.('consent','revoke');}).finally(()=>setPending(false));
  }
  async function forPayment() {
    await queue.current;
    if(!productId||!capability.current)return {};
    const permitted=acceptedRef.current&&metaAllowed();
    try {
      const result=await save({data:{product_id:productId,...capability.current,accepted:permitted,gpc:!metaAllowed(),...(permitted?cookies():{})}});
      return result.accepted?{meta_consent_id:result.id,meta_consent_token:result.token}:{};
    } catch{return {};}
  }
  function track(name:string,params:Record<string,unknown>,eventId?:string) {
    if(!acceptedRef.current||!pixelId||!metaAllowed())return;
    (window as MetaWindow).fbq?.('trackSingle',pixelId,name,params,...(eventId?[{eventID:eventId}]:[]));
  }
  return {available:!!pixelId,accepted,pending,error,choose,forPayment,track};
}
export function fireVerifiedMetaPurchase(data:{pixel_id:string;event_id:string;value:number;currency:string}|null|undefined) {
  if(!data||!metaAllowed())return;
  initializeMetaPixel(data.pixel_id);
  (window as MetaWindow).fbq?.('trackSingle',data.pixel_id,'Purchase',{value:data.value,currency:data.currency},{eventID:data.event_id});
}
