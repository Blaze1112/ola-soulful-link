import { Link } from '@tanstack/react-router';
import type { useMetaConsent } from '@/hooks/use-meta-consent';
export function CheckoutMetaConsent({meta,language}:{meta:ReturnType<typeof useMetaConsent>;language:string}) {
  if(!meta.available)return null;
  const en=language==='en';
  return <div className="space-y-2 text-xs"><label className="flex items-start gap-2 cursor-pointer"><input type="checkbox" checked={meta.accepted} disabled={meta.pending} onChange={e=>meta.choose(e.target.checked)} className="mt-0.5 size-4 shrink-0"/><span>{en?'Optional: I agree to share this purchase, currency, hashed email and browser identifiers with Meta (Facebook/Instagram) for advertising measurement and optimization.':'Opcional: autorizo partilhar esta compra, moeda, e-mail codificado e identificadores do navegador com a Meta (Facebook/Instagram), para medição e otimização de publicidade.'}</span></label><p>{en?'You can buy without accepting and withdraw consent here before purchase.':'Pode comprar sem aceitar e retirar o consentimento aqui antes de pagar.'} <Link to="/privacidade" target="_blank" className="underline">{en?'Privacy and withdrawal':'Privacidade e revogação'}</Link></p>{meta.error&&<p role="status">{en?'Your choice could not be saved. Advertising tracking stays off.':'Não foi possível guardar a escolha. O rastreamento publicitário fica desligado.'}</p>}</div>;
}
