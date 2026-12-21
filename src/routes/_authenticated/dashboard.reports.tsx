import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard as SharedStatCard } from "@/components/dashboard/stat-card";
import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useWorkspaceCurrency, useWorkspaceFinance } from "@/components/workspace-currency";
import { currencyLabel } from "@/lib/workspace-currency";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMemo, useState } from "react";
import {
  CircleDollarSign, ShoppingBag, CheckCircle2, Tag, Download,
  TrendingUp, TrendingDown, Activity,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";

export const Route = createFileRoute("/_authenticated/dashboard/reports")({
  head: () => pageHead('Relatórios por moeda', 'Consulte relatórios por moeda na Redox Pay com segurança.'),
  component: ReportsPage,
});

const fmt = (n: number) =>
  new Intl.NumberFormat("pt-MZ", { maximumFractionDigits: 0 }).format(n);

const PERIODS = [
  { id: "today", label: "Hoje", days: 1 },
  { id: "7", label: "7 dias", days: 7 },
  { id: "30", label: "30 dias", days: 30 },
  { id: "90", label: "90 dias", days: 90 },
  { id: "12m", label: "12 meses", days: 365 },
] as const;

type PeriodId = typeof PERIODS[number]["id"];


const EMOLA_COLOR = "var(--chart-4)";

function ReportsPage() {
  const { currency } = useWorkspaceCurrency();
  const unit = currencyLabel(currency);
  const MPESA_COLOR = currency === "MZN" ? "var(--chart-1)" : "var(--chart-2)";
  const { data: finance } = useWorkspaceFinance();
  const txs = (finance?.payments ?? []).map(row => ({ ...row, amount_mzn: row.amount, net_mzn: row.net }));
  const [period, setPeriod] = useState<PeriodId>("30");

  const days = (PERIODS.find((p) => p.id === period)?.days ?? 30);

  const filtered = useMemo(() => {
    const cutoff = Date.now() - days * 86400_000;
    return txs.filter((t) => new Date(t.created_at).getTime() >= cutoff);
  }, [txs, days]);

  const paid = filtered.filter((t) => t.status === "paid");
  const totalVol = paid.reduce((s, t) => s + Number(t.amount_mzn), 0);
  const liquid = paid.reduce((s, t) => s + Number(t.net_mzn ?? t.amount_mzn), 0);
  const conv = filtered.length ? Math.round((paid.length / filtered.length) * 1000) / 10 : 0;
  const ticket = paid.length ? Math.round(totalVol / paid.length) : 0;
  const mpesa = paid.filter((t) => (t.method === "mpesa" || t.method === "card"));
  const emola = paid.filter((t) => t.method === "emola");
  const mpesaSum = mpesa.reduce((s, t) => s + Number(t.amount_mzn), 0);
  const emolaSum = emola.reduce((s, t) => s + Number(t.amount_mzn), 0);

  // previous period for delta comparison
  const prevCutoffStart = Date.now() - days * 2 * 86400_000;
  const prevCutoffEnd = Date.now() - days * 86400_000;
  const prev = txs.filter((t) => {
    const ts = new Date(t.created_at).getTime();
    return ts >= prevCutoffStart && ts < prevCutoffEnd && t.status === "paid";
  });
  const prevVol = prev.reduce((s, t) => s + Number(t.amount_mzn), 0);
  const deltaVol = delta(totalVol, prevVol);
  const deltaLiq = delta(liquid, prev.reduce((s, t) => s + Number(t.net_mzn ?? t.amount_mzn), 0));
  const deltaTicket = delta(ticket, prev.length ? Math.round(prevVol / prev.length) : 0);
  const deltaConv = delta(conv, txs.length ? Math.round((prev.length / Math.max(1, filtered.length)) * 1000) / 10 : 0);

  const series = useMemo(() => buildSeries(paid, days), [paid, days]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeader title="Relatórios" description={`Análise financeira · ${unit} · ${PERIODS.find(p => p.id === period)?.label}`} />

      {/* Period selector */}
      <Card className="rounded-2xl saas-surface p-2 flex items-center gap-1.5 flex-wrap">
        {PERIODS.map((p) => (
          <Button
            key={p.id}
            onClick={() => setPeriod(p.id)}
            className={`shrink-0 px-4 h-9 rounded-xl text-xs font-mono uppercase tracking-wider transition-all ${
              period === p.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-foreground/70 hover:bg-white/5 border border-white/5"
            }`}
          >
            {p.label}
          </Button>
        ))}
        <Button onClick={() => { const csv = ["referencia;moeda;valor;taxa;liquido;estado;data", ...filtered.map(t => [t.external_ref || t.id, currency, t.amount, t.fee, t.net, t.status, t.created_at].join(";"))].join("\n"); const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); const link = document.createElement("a"); link.href = url; link.download = `redox-${currency}-relatorio.csv`; link.click(); URL.revokeObjectURL(url); }} className="ml-auto shrink-0 px-3 h-9 rounded-xl text-xs font-mono border border-white/10 bg-white/5 hover:bg-white/10 flex items-center gap-1.5">
          <Download className="h-3.5 w-3.5" /> EXPORT
        </Button>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={CircleDollarSign} label="Volume" value={`${fmt(totalVol)} ${unit}`} delta={deltaVol} />
        <StatCard icon={ShoppingBag} label={currency === "MZN" ? "Receita líq." : "Líquido contabilístico"} value={`${liquid.toFixed(2)} ${unit}`} delta={deltaLiq} />
        <StatCard icon={CheckCircle2} label="Conversão" value={`${conv}%`} delta={deltaConv} />
        <StatCard icon={Tag} label="Ticket médio" value={`${fmt(ticket)} ${unit}`} delta={deltaTicket} />
      </div>

      {/* Main chart */}
      <Card className="rounded-2xl saas-surface  p-5 relative overflow-hidden">
        
        <div className="relative flex items-center justify-between mb-4">
          <div>
            <h3 className="text-[10px] font-mono uppercase tracking-[0.28em] text-muted-foreground flex items-center gap-2">
              <Activity className="h-3 w-3 text-primary-glow" /> Volume por canal
            </h3>
            <p className="text-xs text-muted-foreground/70 mt-1">Série temporal · {series.length} pontos</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: MPESA_COLOR, boxShadow: `0 0 8px ${MPESA_COLOR}` }} />
              {currency === "MZN" ? "M-PESA" : "CARTÃO"}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: EMOLA_COLOR, boxShadow: `0 0 8px ${EMOLA_COLOR}` }} />
              {currency === "MZN" ? "E-MOLA" : ""}
            </span>
          </div>
        </div>
        <div className="relative h-64 w-full">
          <ResponsiveContainer>
            <AreaChart data={series} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gMpesa" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={MPESA_COLOR} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={MPESA_COLOR} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gEmola" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={EMOLA_COLOR} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={EMOLA_COLOR} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeOpacity={0.15} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontFamily: "monospace" }} axisLine={false} tickLine={false} width={50} tickFormatter={(v) => fmt(v)} />
              <Tooltip content={<HudTooltip suffix={unit} />} />
              <Area type="monotone" dataKey="mpesa" stroke={MPESA_COLOR} strokeWidth={2} fill="url(#gMpesa)" />
              <Area type="monotone" dataKey="emola" stroke={EMOLA_COLOR} strokeWidth={2} fill="url(#gEmola)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Split: donut + bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="rounded-2xl saas-surface p-5">
          <h3 className="text-[10px] font-mono uppercase tracking-[0.28em] text-muted-foreground">Métodos de pagamento</h3>
          <div className="mt-4 flex items-center gap-4">
            <div className="relative h-48 w-48 shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={[
                    { name: currency === "MZN" ? "M-Pesa" : "Cartão", value: mpesaSum },
                    { name: "e-Mola", value: emolaSum },
                  ]} innerRadius={58} outerRadius={82} paddingAngle={2} dataKey="value" stroke="none">
                    <Cell fill={MPESA_COLOR} />
                    <Cell fill={EMOLA_COLOR} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-muted-foreground">Volume</p>
                <p className="text-xl font-semibold num ">{fmt(mpesaSum + emolaSum)}</p>
                <p className="text-[9px] font-mono text-muted-foreground">{unit}</p>
              </div>
            </div>
            <div className="flex-1 space-y-3 text-sm">
              <LegendRow color={MPESA_COLOR} label={currency === "MZN" ? "M-Pesa" : "Cartão"} value={mpesaSum} total={mpesaSum + emolaSum} count={mpesa.length} />
              <LegendRow color={EMOLA_COLOR} label={currency === "MZN" ? "e-Mola" : "Outros"} value={emolaSum} total={mpesaSum + emolaSum} count={emola.length} />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl saas-surface p-5">
          <h3 className="text-[10px] font-mono uppercase tracking-[0.28em] text-muted-foreground mb-3">Transações por dia</h3>
          <div className="h-48 w-full">
            <ResponsiveContainer>
              <BarChart data={series} margin={{ top: 10, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeOpacity={0.15} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12, fontFamily: "monospace" }} axisLine={false} tickLine={false} width={40} />
                <Tooltip content={<HudTooltip suffix="tx" />} />
                <Bar dataKey="mpesaCount" stackId="c" fill={MPESA_COLOR} radius={[0, 0, 0, 0]} />
                <Bar dataKey="emolaCount" stackId="c" fill={EMOLA_COLOR} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}

function StatCard({icon: Icon,label,value,delta}:{icon:React.ElementType;label:string;value:string;delta:number}) { return <SharedStatCard iconNode={<Icon className="size-3.5" />} label={label} value={value} delta={delta}/>; }

function LegendRow({ color, label, value, total, count }: { color: string; label: string; value: number; total: number; count: number }) {
  const p = total ? (value / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-mono">
          <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
          {label} · {count}
        </span>
        <span className="font-mono num">
          <b className="text-foreground">{fmt(value)}</b>{" "}
          <span className="text-muted-foreground">({p.toFixed(1)}%)</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${p}%`, background: color, boxShadow: `0 0 10px ${color}` }} />
      </div>
    </div>
  );
}

function HudTooltip({ active, payload, label, suffix = "MT" }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-primary/30 bg-background/95 backdrop-blur-xl px-3 py-2 shadow-sm">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="text-xs font-mono num flex items-center gap-2 mt-1">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground uppercase">{p.dataKey}</span>
          <span className="ml-auto text-foreground">{fmt(p.value)} {suffix}</span>
        </p>
      ))}
    </div>
  );
}

function delta(curr: number, prev: number) {
  if (!prev) return curr ? 100 : 0;
  return ((curr - prev) / prev) * 100;
}

function buildSeries(paid: { created_at: string; amount_mzn: number; method: string }[], days: number) {
  const buckets = Math.min(days, days > 60 ? 12 : days);
  const useMonths = days > 90;
  const points = useMonths ? 12 : Math.min(days, 30);
  const out: { label: string; mpesa: number; emola: number; mpesaCount: number; emolaCount: number }[] = [];
  const today = new Date();

  for (let i = points - 1; i >= 0; i--) {
    const d = new Date(today);
    if (useMonths) d.setMonth(today.getMonth() - i);
    else d.setDate(today.getDate() - i);

    const label = useMonths
      ? d.toLocaleDateString("pt-MZ", { month: "short" })
      : d.toLocaleDateString("pt-MZ", { day: "2-digit", month: "2-digit" });

    const inBucket = paid.filter((p) => {
      const pd = new Date(p.created_at);
      return useMonths
        ? pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear()
        : pd.toDateString() === d.toDateString();
    });

    const mp = inBucket.filter((p) => (p.method === "mpesa" || p.method === "card"));
    const em = inBucket.filter((p) => p.method === "emola");
    out.push({
      label,
      mpesa: mp.reduce((s, p) => s + Number(p.amount_mzn), 0),
      emola: em.reduce((s, p) => s + Number(p.amount_mzn), 0),
      mpesaCount: mp.length,
      emolaCount: em.length,
    });
  }
  void buckets;
  return out;
}
