import { z } from 'zod';
export const metaConsentFields = {
  meta_consent_id: z.string().uuid().optional(),
  meta_consent_token: z.string().regex(/^[a-f0-9]{64}$/).optional(),
};
export const META_NOTICE_VERSION = 'meta-purchase-v1';
export const META_REGIONAL_NOTICE_VERSION = 'meta-regional-ordinary-v1';
const META_CONSENT_COUNTRIES = new Set('AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE,IS,LI,NO,GB,CH,RE,GP,MQ,GF,YT,MF,AX,CA,XX,T1'.split(','));
export function isMetaConsentCountry(country: string | null | undefined) { return !!country && META_CONSENT_COUNTRIES.has(country.trim().toUpperCase()); }
export function allowsMetaCustomerMatching(noticeVersion: string | null | undefined) { return noticeVersion === META_NOTICE_VERSION; }
export function metaPurchaseId(kind: 'national'|'international', id: string) { return `redox:${kind}:${id}:Purchase`; }
export function canSendMetaPurchase(payment: { status:string; is_test?:boolean; metadata?:unknown; paid_at?:string|null }, consent: { accepted:boolean; accepted_at:string|null; expires_at:string }, eligible:boolean, now=Date.now()) {
  const metadata = payment.metadata && typeof payment.metadata==='object' ? payment.metadata as Record<string,unknown> : {};
  const paid = Date.parse(payment.paid_at ?? '');
  const accepted = Date.parse(consent.accepted_at ?? '');
  return eligible && consent.accepted && payment.status==='paid' && payment.is_test!==true && ![true,'true'].includes(metadata['test_mode'] as boolean|string)
    && Number.isFinite(paid) && Number.isFinite(accepted) && accepted<=paid && paid<=now && now-paid<7*86400000 && Date.parse(consent.expires_at)>now;
}
export async function metaHash(value:string) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(v=>v.toString(16).padStart(2,'0')).join(''); }
