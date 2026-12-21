import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Wallet, Activity, Plus, Receipt, TrendingUp, ArrowUpRight, CreditCard, Percent } from "lucide-react";
import { useWorkspaceCurrency, useWorkspaceFinance } from "@/components/workspace-currency";
import { currencyLabel } from "@/lib/workspace-currency";
import { FinanceCurrencyTabs } from "@/components/finance-currency-tabs";
import { financePeriod } from "@/lib/finance-period";
import { dashboardVariation, previousDashboardPeriod } from "@/lib/dashboard-presentation";
export const Route = createFileRoute("/_authenticated/dashboard/")({
  head: () => ({ meta: [
    { title: "Visão geral · Redox Pay" },
    { name: "description", content: "Acompanhe o seu saldo, vendas e pagamentos M-Pesa e e-Mola na Redox Pay." },
    { property: "og:title", content: "Visão geral · Redox Pay" },
    { property: "og:description", content: "Saldo, vendas e desempenho dos seus pagamentos na Redox Pay." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Overview,
});
const money = (n: number, decimals = 0) => new Intl.NumberFormat("pt-MZ", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
const percent = (n: number, total: number) => total ? Math.round(n / total * 1000) / 10 : 0;
const periods = [{ label: "Hoje", days: 1 }, { label: "Ontem", days: -1 }, { label: "7 dias", days: 7 }, { label: "30 dias", days: 30 }, { label: "Tudo", days: 0 }];

function Overview() {
  const [days, setDays] = useState(30);
  const [greeting, setGreeting] = useState("Bem-vindo");
  useEffect(() => { const hour = new Date().getHours(); setGreeting(hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"); }, []);
  const { currency } = useWorkspaceCurrency();
  const unit = currencyLabel(currency);
  const national = currency === "MZN";
  const { data: finance, isLoading: statsLoading, isError: statsError, refetch: retryStats } = useWorkspaceFinance();
  const stats = finance ? { ...finance.totals, total_volume: finance.totals.volume, total_tx: finance.totals.count, profile: finance.profile, balance: finance.balance ?? finance.providerReceipts ?? 0 } : undefined;
  const txs = (finance?.payments ?? []).map(row => ({ ...row, amount_mzn: row.amount, net_mzn: row.net }));
  const txLoading = statsLoading, txError = statsError, retryTx = retryStats;
  const range = financePeriod(days);
  const selected = txs.filter(t => range.includes(t.created_at));
  const outgoing = (finance?.outgoing ?? []).filter(row => range.includes(row.created_at));
  const outgoingTotal = outgoing.reduce((sum, row) => sum + row.amount, 0);
  const paid = selected.filter(t => t.status === "paid");
  const volume = paid.reduce((sum, t) => sum + Number(t.amount_mzn), 0);
  const net = paid.reduce((sum, t) => sum + Number(t.net_mzn ?? 0), 0);
  const fees = volume - net;
  const channels = national ? [
    { name: "M-Pesa", sub: "Vodacom", method: "mpesa", logo: "/brands/mpesa.png", tone: "red", color: "var(--dash-red)" },
    { name: "e-Mola", sub: "Movitel", method: "emola", logo: "/brands/emola.png", tone: "amber", color: "var(--dash-amber)" },
    { name: "Todos os pagamentos", sub: "Redox Pay", method: "all", logo: "", tone: "cyan", color: "var(--dash-cyan)" },
  ] : [
    { name: "Cartão", sub: currency === "ZAR" ? "Paystack" : "Stripe · Em breve", method: "card", logo: "", tone: "cyan", color: "var(--dash-cyan)" },
    { name: "Todos os pagamentos", sub: unit, method: "all", logo: "", tone: "red", color: "var(--dash-red)" },
  ];
  const today = new Date().toDateString();
  const todayNet = txs.filter(t => t.status === "paid" && new Date(t.created_at).toDateString() === today).reduce((sum, t) => sum + Number(t.net_mzn ?? 0), 0);
  const seriesDays = days === -1 ? 1 : days || 30;
  const series = Array.from({ length: seriesDays }, (_, i) => {
    const date = days === -1 ? new Date(range.start) : new Date(); date.setHours(0,0,0,0); if (days !== -1) date.setDate(date.getDate() - seriesDays + i + 1);
    const sameDay = (created: string) => new Date(created).toDateString() === date.toDateString();
    return { gross: paid.filter(t => sameDay(t.created_at)).reduce((sum, t) => sum + Number(t.amount_mzn), 0), count: paid.filter(t => sameDay(t.created_at)).length, label: date.toLocaleDateString("pt-MZ", { day: "2-digit", month: "2-digit" }), value: paid.filter(t => sameDay(t.created_at)).reduce((sum, t) => sum + Number(t.net_mzn ?? 0), 0), outgoing: outgoing.filter(row => sameDay(row.created_at)).reduce((sum, row) => sum + row.amount, 0) };
  });
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ label: `${String(hour).padStart(2,"0")}h`, value: paid.filter(t => new Date(t.created_at).getHours() === hour).length }));
  const weekday = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((label, day) => ({ label, value: paid.filter(t => new Date(t.created_at).getDay() === day).reduce((sum, t) => sum + Number(t.amount_mzn), 0) }));
  const previousRange = previousDashboardPeriod(days);
  const previous = previousRange ? txs.filter(t => t.status === "paid" && previousRange.includes(t.created_at)) : [];
  const prevVolume = previous.reduce((sum, t) => sum + t.amount_mzn, 0);
  const prevNet = previous.reduce((sum, t) => sum + t.net_mzn, 0);
  const firstName = (stats?.profile?.full_name || stats?.profile?.business_name || "").trim().split(/\s+/)[0];
  const spark = series.slice(-7);
  if (statsLoading || txLoading) return <div className="space-y-6"><Skeleton className="h-16 w-72" /><Skeleton className="h-56 w-full" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0,1,2,3].map(i => <Skeleton key={i} className="h-36 w-full" />)}</div><Skeleton className="h-72 w-full" /></div>;
  if (statsError || txError) return <div className="rounded-xl border border-border bg-card p-8"><PageHeader title="Não foi possível carregar a visão geral" description="Tente novamente para consultar os valores da sua operação." actions={<Button variant="secondary" onClick={() => { void retryStats(); void retryTx(); }}>Tentar novamente</Button>} /></div>;
  return <div className="dash-overview space-y-6">
    <PageHeader title={`${greeting}${firstName ? `, ${firstName}` : ""}`} description="Aqui está o resumo da sua operação." actions={<><div className="dash-period flex items-center" aria-label="Período das vendas">{periods.map(p => <Button key={p.days} size="sm" variant="ghost" aria-pressed={days === p.days} onClick={() => setDays(p.days)} className={days === p.days ? "dash-period-active" : "text-muted-foreground"}>{p.label}</Button>)}</div><Button asChild size="sm"><Link to="/dashboard/new-transaction"><Plus className="size-3.5" />Nova cobrança</Link></Button></>} />
    <FinanceCurrencyTabs />
    {!national && <p className="rounded-lg border border-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground">{currency === "ZAR" ? "ZAR · Paystack: recebimentos separados de MT; taxa de 8% contabilística, não retida pelo split atual." : `${unit} · Stripe ainda não ativado. Nenhuma conversão de outras moedas.`}</p>}
    <section className="saas-reveal grid gap-8 rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-sm)] lg:grid-cols-2">
      <div className="min-w-0"><p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Wallet className="size-3.5" />{national ? "Saldo disponível" : "Recebimentos confirmados"}</p><p className="num mt-3 break-words text-[40px] font-semibold leading-tight tracking-tight">{money(stats?.balance ?? 0,2)} <span className="text-xl font-normal text-muted-foreground">{unit}</span></p><p className="num mt-2 text-sm text-success">+{money(todayNet,2)} {unit} hoje</p><p className="mt-1 text-xs text-muted-foreground">{national ? "Disponível para saque" : "Liquidação na conta do provedor · não é saldo nacional"}</p><div className="mt-5 flex gap-2">{(national || currency === "ZAR") && <Button asChild size="sm"><Link to="/dashboard/withdrawals">Levantar<ArrowUpRight className="size-3.5" /></Link></Button>}<Button asChild variant="secondary" size="sm"><Link to="/dashboard/transactions">Ver extrato</Link></Button></div></div>
      <div className="flex min-w-0 flex-col justify-center"><p className="mb-4 text-xs text-muted-foreground">Volume diário · {days === 0 ? "últimos 30 dias" : periods.find(p => p.days === days)?.label}</p><div className="h-28"><ResponsiveContainer width="100%" height="100%"><AreaChart data={series}><defs><linearGradient id="premium-volume" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={.2}/><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0}/></linearGradient></defs><Tooltip content={<ChartTooltip suffix={unit} />} /><Area dataKey="gross" type="monotone" stroke="var(--chart-1)" strokeWidth={1.5} fill="url(#premium-volume)" isAnimationActive={false} /></AreaChart></ResponsiveContainer></div></div>
    </section>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Volume bruto" value={`${money(volume,2)} ${unit}`} icon={TrendingUp} delta={dashboardVariation(volume,prevVolume)} sparkline={spark.map(p=>p.gross)} />
      <StatCard label={national ? "Receita líquida" : "Líquido contabilístico"} value={`${money(net,2)} ${unit}`} icon={Wallet} delta={dashboardVariation(net,prevNet)} sparkline={spark.map(p=>p.value)} />
      <StatCard label={national ? "Taxas" : "Taxas contabilísticas"} value={`${money(fees,2)} ${unit}`} icon={Percent} delta={dashboardVariation(fees,prevVolume-prevNet)} sparkline={spark.map(p=>p.gross-p.value)} />
      <StatCard label="Transações pagas" value={String(paid.length)} icon={Receipt} delta={dashboardVariation(paid.length,previous.length)} sparkline={spark.map(p=>p.count)} />
    </div>
    <p className="text-xs text-muted-foreground">Variação face ao período anterior equivalente. — indica ausência de base de comparação.</p>
    <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <div className="min-w-0 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-sm)]"><h2>Volume por dia</h2><p className="mt-1 text-xs text-muted-foreground">Vendas confirmadas em {unit}</p><div className="mt-6 h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={series} margin={{left:-15,right:4}}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" /><XAxis dataKey="label" tick={{fill:"var(--muted-foreground)",fontSize:12}} axisLine={false} tickLine={false} minTickGap={24}/><YAxis tick={{fill:"var(--muted-foreground)",fontSize:12}} axisLine={false} tickLine={false}/><Tooltip content={<ChartTooltip suffix={unit}/>} cursor={{fill:"var(--secondary)"}}/><Bar dataKey="gross" fill="var(--chart-1)" fillOpacity={.85} radius={[4,4,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div></div>
      <div className="min-w-0 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-sm)]"><h2>Por método de pagamento</h2><p className="mt-1 text-xs text-muted-foreground">Distribuição do volume confirmado</p><div className="mt-6 space-y-6">{channels.filter(ch=>ch.method!=="all").map(ch=>{const rows=paid.filter(t=>t.method===ch.method);const sum=rows.reduce((sum,t)=>sum+t.amount_mzn,0);return <div key={ch.method}><div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2">{ch.logo?<img src={ch.logo} alt="" className="size-5 shrink-0 rounded"/>:<CreditCard className="size-5 shrink-0 text-info"/>}<div><p className="text-sm font-medium">{ch.name}</p><p className="text-xs text-muted-foreground">{ch.sub}</p></div></div><div className="text-right"><p className="num text-sm">{money(sum,2)} {unit}</p><p className="num text-xs text-muted-foreground">{percent(sum,volume)}%</p></div></div><div className="mt-3 h-1 overflow-hidden rounded-full bg-secondary"><div className={`h-full dash-bar-${ch.tone}`} style={{width:`${percent(sum,volume)}%`}} /></div></div>})}</div><div className="mt-6 space-y-3 border-t border-border pt-5"><FinancialRow label="Taxa de sucesso" value={`${percent(paid.length,selected.length)}%`}/><FinancialRow label="Pendentes" value={String(selected.filter(t=>t.status==="pending").length)}/><FinancialRow label="Não concluídos" value={String(selected.filter(t=>t.status==="failed").length)}/></div></div>
    </section>
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-sm)]"><div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4"><h2>Transações recentes</h2><Button asChild variant="ghost" size="sm"><Link to="/dashboard/transactions">Ver todas →</Link></Button></div>{!selected.length ? <EmptyState icon={Receipt} title="Ainda sem vendas neste período" description="Partilhe um link para começar a receber pagamentos." action={<Button asChild variant="secondary" size="sm"><Link to="/dashboard/payment-links">Criar link de pagamento</Link></Button>}/> : <Table><TableHeader><TableRow><TableHead className="pl-5">Cliente</TableHead><TableHead>Método</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Valor</TableHead><TableHead className="pr-5 text-right">Data</TableHead></TableRow></TableHeader><TableBody>{selected.slice(0,8).map(t=><TableRow key={t.id}><TableCell className="pl-5"><div className="flex items-center gap-3"><span className="dash-avatar shrink-0">{(t.customer_name||"Cliente").split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase()}</span><p className="max-w-40 truncate font-medium">{t.customer_name||"Cliente"}</p></div></TableCell><TableCell><span className="flex items-center gap-2 whitespace-nowrap">{t.method==="mpesa"||t.method==="emola"?<img src={`/brands/${t.method}.png`} alt="" className="size-5 rounded"/>:<CreditCard className="size-4 text-info"/>}{t.method==="mpesa"?"M-Pesa":t.method==="emola"?"e-Mola":"Cartão"}</span></TableCell><TableCell><Badge variant={t.status==="paid"?"success":t.status==="failed"?"destructive":t.status==="test_paid"?"neutral":"warning"}>{t.status==="paid"?"Recebido":t.status==="failed"?"Falhou":t.status==="test_paid"?"Teste":"Pendente"}</Badge></TableCell><TableCell className="num whitespace-nowrap text-right">{money(t.amount_mzn,2)} {unit}</TableCell><TableCell className="whitespace-nowrap pr-5 text-right text-xs text-muted-foreground">{relativeDate(t.created_at)}</TableCell></TableRow>)}</TableBody></Table>}</section>
    <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]"><div className="rounded-xl border border-border bg-card p-5"><h2>Fluxo de caixa</h2><div className="mt-3 flex flex-wrap gap-4 text-xs"><span className="num text-success">Entradas líquidas · {money(net,2)} {unit}</span><span className="num text-muted-foreground">{national?`Saídas · ${money(outgoingTotal,2)} ${unit}`:"Saídas · sem dados de liquidação do provedor"}</span></div><div className="mt-5 h-44"><ResponsiveContainer width="100%" height="100%"><AreaChart data={series}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5"/><XAxis dataKey="label" tick={{fill:"var(--muted-foreground)",fontSize:12}} axisLine={false} tickLine={false} minTickGap={30}/><Tooltip content={<ChartTooltip suffix={unit}/>}/>{national&&<Area name="Saídas" dataKey="outgoing" type="monotone" stroke="var(--chart-4)" fill="none" isAnimationActive={false}/>}<Area name="Entradas líquidas" dataKey="value" type="monotone" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={.08} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div></div><div className="rounded-xl border border-border bg-card p-5"><h2>Por dia da semana</h2><div className="mt-5 space-y-3">{weekday.map(d=><div key={d.label} className="grid grid-cols-[28px_1fr_auto] items-center gap-3 text-xs"><span className="text-muted-foreground">{d.label}</span><div className="h-1 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-info" style={{width:`${d.value/Math.max(1,...weekday.map(d=>d.value))*100}%`}}/></div><span className="num text-muted-foreground">{money(d.value)} {unit}</span></div>)}</div></div></section>
    <section className="rounded-xl border border-border bg-card p-5"><h2>Horário de pico de vendas</h2><div className="mt-5 h-32"><ResponsiveContainer width="100%" height="100%"><BarChart data={hourly}><XAxis dataKey="label" interval={5} axisLine={false} tickLine={false} tick={{fill:"var(--muted-foreground)",fontSize:12}}/><Tooltip content={<ChartTooltip suffix="vendas"/>}/><Bar dataKey="value" fill="var(--chart-2)" radius={[3,3,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div></section>
    <section className="rounded-xl border border-border bg-card p-6 sm:p-8"><h2>Resumo financeiro</h2><div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"><BigMetric label="Total transacionado" value={money(stats?.total_volume??0)} suffix={unit}/><BigMetric label="Total de transações" value={String(stats?.total_tx??0)}/><BigMetric label="Receita do período" value={money(net,2)} suffix={unit}/><BigMetric label={national?"Saldo disponível":"Recebimentos no provedor"} value={money(stats?.balance??0,2)} suffix={unit}/></div></section>
  </div>;
}
function BigMetric({label,value,suffix}:{label:string;value:string;suffix?:string}){return <div className="min-w-0 border-l-2 border-primary/60 pl-4"><p className="text-xs text-muted-foreground">{label}</p><p className="num mt-2 break-words text-2xl font-semibold">{value} <span className="text-sm font-normal text-muted-foreground">{suffix}</span></p></div>}
function FinancialRow({label,value}:{label:string;value:string}){return <div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">{label}</span><span className="num">{value}</span></div>}
function relativeDate(date:string){const minutes=Math.max(0,Math.floor((Date.now()-Date.parse(date))/60000));if(minutes<1)return "agora";if(minutes<60)return `há ${minutes} min`;if(minutes<1440)return `há ${Math.floor(minutes/60)} h`;return new Date(date).toLocaleDateString("pt-MZ");}
function ChartTooltip({active,payload,label,suffix}:{active?:boolean;payload?:{value?:number;name?:string}[];label?:string;suffix:string}){if(!active||!payload?.length)return null;return <div className="rounded-lg border border-border bg-popover p-3 text-xs shadow-[var(--shadow-md)]"><p className="mb-2 text-muted-foreground">{label}</p>{payload.map((p,i)=><p key={i} className="num font-medium">{p.name&&payload.length>1?`${p.name} · `:""}{money(Number(p.value??0),2)} {suffix}</p>)}</div>}
