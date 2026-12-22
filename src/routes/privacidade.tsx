import { useEffect, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { onConsentChange, readChoice, saveChoices, type Choice } from '@/lib/consent';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/privacidade')({
  head: () => pageHead('Privacidade e publicidade', 'Informações sobre medição publicitária com a Meta e controlo de preferências.'),
  component: Privacy,
});

function Privacy() {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [gpc, setGpc] = useState(false);

  useEffect(() => {
    const sync = () => {
      setGpc((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
      setChoice(readChoice('advertising'));
    };
    sync();
    return onConsentChange(sync);
  }, []);

  return (
    <main className="mx-auto max-w-3xl px-6 py-12 space-y-5">
      <h1 className="text-2xl font-semibold">Privacidade · Privacy</h1>
      <p>O pagamento funciona sem rastreamento publicitário. O vendedor só pode ativar sinais para a Meta (Facebook/Instagram) em produtos elegíveis segundo as restrições da Meta, nunca para informação financeira sensível, saúde ou crianças.</p>
      <p>Fora das regiões com consentimento prévio obrigatório (UE/EEE, Reino Unido, Suíça e Canadá), quando o navegador não ativa Global Privacy Control nem recusa publicidade, a loja pode partilhar com a Meta o evento de compra confirmada, valor, moeda, endereço público do checkout, identificadores publicitários do navegador e tipo de navegador, para medição e otimização de anúncios. O envio no servidor recupera apenas eventos permitidos que o navegador não entregou e nunca contorna uma recusa. Dados de correspondência de clientes (como e-mail em SHA-256) só são enviados quando existe aceitação explícita.</p>
      <p>Nas regiões com consentimento obrigatório ou quando a localização não pode ser confirmada, o rastreamento publicitário da Meta permanece bloqueado por omissão. Pode recusar ou retirar a permissão abaixo neste navegador, ou contactar o vendedor após a compra para revogar envios pendentes.</p>
      <section className="rounded-lg border border-border p-4 space-y-3">
        <h2 className="text-base font-semibold">Preferência de publicidade · Advertising preference</h2>
        <p className="text-sm text-muted-foreground">
          {gpc
            ? 'Global Privacy Control ativo no navegador: o rastreamento publicitário está bloqueado.'
            : choice === 'denied'
              ? 'Publicidade recusada neste navegador.'
              : choice === 'granted'
                ? 'Publicidade autorizada neste navegador.'
                : 'Sem escolha guardada (bloqueado na UE/EEE, Reino Unido, Suíça e Canadá).'}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" disabled={gpc} onClick={() => saveChoices({ advertising: 'denied' })}>Recusar publicidade / Opt out</Button>
          <Button type="button" variant="secondary" disabled={gpc} onClick={() => saveChoices({ advertising: 'granted' })}>Autorizar publicidade / Allow</Button>
        </div>
      </section>
      <h2 className="text-lg font-semibold">English</h2>
      <p>Advertising measurement is never required to pay. Outside regions requiring prior consent (EU/EEA, UK, Switzerland and Canada), unless Global Privacy Control or an opt-out applies, the seller may share confirmed Purchase events, value, currency, public checkout URL, advertising browser identifiers and browser user agent with Meta (Facebook/Instagram) for ad measurement and optimization. Customer matching data (such as SHA-256 hashed email) is only sent with explicit advertising acceptance. Server delivery only recovers permitted events and never bypasses a refusal.</p>
      <p>Os vendedores devem confirmar as restrições do seu conjunto de dados no Gestor de Eventos, manter provas de consentimento quando aplicável e cumprir os <a className="underline" href="https://www.facebook.com/legal/technology_terms" target="_blank" rel="noreferrer">Termos das Ferramentas Empresariais da Meta</a>.</p>
    </main>
  );
}
