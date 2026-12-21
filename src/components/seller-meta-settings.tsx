import { useServerFn } from "@tanstack/react-start";
import { useState } from 'react';
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSellerMetaSettings, saveSellerMetaSettings, removeSellerMetaSettings, revokeMetaPurchaseConsent } from '@/lib/seller-tools.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export const sellerMetaQuery = (product_id?:string) => queryOptions({queryKey:['seller-meta',product_id??'account'],queryFn:()=>getSellerMetaSettings({data:{product_id}})});
export function SellerMetaSettings({productId}:{productId?:string}){
  const qc=useQueryClient();
  const {data}=useSuspenseQuery(sellerMetaQuery(productId));
  const [pixel,setPixel]=useState(data.pixel_id);
  const [token,setToken]=useState('');
  const [eligible,setEligible]=useState(data.eligible_for_ads);
  const save=useServerFn(saveSellerMetaSettings), removeSettings=useServerFn(removeSellerMetaSettings), revoke=useServerFn(revokeMetaPurchaseConsent);
  const revokeM=useMutation({mutationFn:(event_id:string)=>revoke({data:{event_id}}),onSuccess:()=>{qc.invalidateQueries({queryKey:['seller-meta']});toast.success('Consentimento retirado; envios pendentes bloqueados');},onError:(e)=>toast.error(e.message)});
  const mutation=useMutation({mutationFn:()=>save({data:{product_id:productId,pixel_id:pixel,token,eligible_for_ads:eligible}}),onSuccess:()=>{setToken('');toast.success('Token Meta guardado com segurança');qc.invalidateQueries({queryKey:['seller-meta']});},onError:(e)=>toast.error(e.message)});
  const remove=useMutation({mutationFn:()=>removeSettings({data:{product_id:productId}}),onSuccess:()=>{setToken('');setPixel('');qc.invalidateQueries({queryKey:['seller-meta']});toast.success('Configuração removida');},onError:(e)=>toast.error(e.message)});
  return <section className="border-y border-border py-6 space-y-4">
    <h2 className="font-semibold flex gap-2 items-center"><ShieldCheck className="size-5 text-primary"/>Facebook · Pixel e API de Conversões</h2>
    <p role="status" className="text-sm text-muted-foreground">{data.sync_enabled?'API de Conversões ativa · apenas compras consentidas':data.configured?'Token guardado · declare a elegibilidade em cada produto':'Sem token configurado'}</p>
    <div className="grid sm:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="meta-account-pixel">Pixel ID</Label><Input id="meta-account-pixel" value={pixel} onChange={e=>setPixel(e.target.value)} inputMode="numeric"/></div><div className="space-y-2"><Label htmlFor="meta-account-token">Token de API do Facebook</Label><Input id="meta-account-token" type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder={data.configured?'Introduzir novo token':'Token da API de Conversões'}/></div></div>
    {productId?<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={eligible} onChange={e=>setEligible(e.target.checked)} className="mt-1 shrink-0"/><span>Declaro que este produto não envolve dados sensíveis financeiros, saúde ou crianças e que o Pixel permite estes eventos segundo as restrições da Meta.</span></label>:<p className="text-sm text-muted-foreground">O token da conta pode ser reutilizado. Abra cada produto e declare a elegibilidade para ativar os sinais nesse checkout.</p>}
    <p className="text-xs text-muted-foreground">Só envia Purchase após pagamento LIVE confirmado e consentimento explícito. E-mail transformado em SHA-256; tokens nunca aparecem no checkout. Mantenha provas de consentimento, confirme as restrições no Gestor de Eventos e aceite os Termos das Ferramentas Empresariais da Meta. Uma receção aceite não garante atribuição a anúncios.</p>
    <div className="flex gap-3"><Button onClick={()=>mutation.mutate()} disabled={mutation.isPending||!pixel||(!token&&!data.configured)}>{mutation.isPending?'A guardar…':'Guardar configuração Meta'}</Button>{data.configured&&<Button variant="outline" size="icon" aria-label="Remover configuração Meta" title="Remover configuração Meta" onClick={()=>remove.mutate()} disabled={remove.isPending}><Trash2 className="size-4"/></Button>}</div>
    <div className="space-y-2"><h3 className="font-medium text-sm">Sinais de compra recentes</h3>{!data.events.length?<p className="text-sm text-muted-foreground">Nenhum sinal registado. Não são reenviadas vendas antigas sem consentimento.</p>:data.events.map(event=><div key={event.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"><div><p>{event.status==='sent'?'Aceite pela Meta':event.status==='failed'?'Falhou':event.status==='skipped'?'Bloqueado':'Pendente'} · {new Date(event.event_time).toLocaleString('pt-MZ')}</p><p className="text-xs text-muted-foreground">{event.reason??'A aguardar envio'}</p></div><Button variant="outline" size="sm" disabled={revokeM.isPending} onClick={()=>revokeM.mutate(event.id)}>Retirar consentimento</Button></div>)}</div>
  </section>;
}