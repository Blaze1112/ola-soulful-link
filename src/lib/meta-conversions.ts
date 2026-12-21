import { z } from 'zod';
export const metaConsentFields = {
  meta_consent_id: z.string().uuid().optional(),
  meta_consent_token: z.string().regex(/^[a-f0-9]{64}$/).optional(),
};
export const META_NOTICE_VERSION = 'meta-purchase-v1';
export function metaPurchaseId(kind: 'national'|'international', id: string) { return `redox:${kind}:${id}:Purchase`; }
export function canSendMetaPurchase(payment: { status:string; is_test?:boolean; metadata?:unknown; paid_at?:string|null }, consent: { accepted:boolean; accepted_at:string|null; expires_at:string }, eligible:boolean, now=Date.now()) {
  const metadata = payment.metadata && typeof payment.metadata==='object' ? payment.metadata as Record<string,unknown> : {};
  const paid = Date.parse(payment.paid_at ?? '');
  const accepted = Date.parse(consent.accepted_at ?? '');
  return eligible && consent.accepted && payment.status==='paid' && payment.is_test!==true && ![true,'true'].includes(metadata['test_mode'] as boolean|string)
    && Number.isFinite(paid) && Number.isFinite(accepted) && accepted<=paid && paid<=now && now-paid<7*86400000 && Date.parse(consent.expires_at)>now;
}
export async function metaHash(value:string) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(v=>v.toString(16).padStart(2,'0')).join(''); }
