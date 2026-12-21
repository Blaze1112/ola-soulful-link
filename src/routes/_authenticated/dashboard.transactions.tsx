import { PageHeader } from "@/components/dashboard/page-header";
import { Receipt } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Badge } from "@/components/ui/badge";
import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useWorkspaceCurrency, useWorkspaceFinance } from "@/components/workspace-currency";
import { FinanceCurrencyTabs } from "@/components/finance-currency-tabs";
import { currencyLabel } from "@/lib/workspace-currency";
import { Button } from "@/components/ui/button";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Search, RefreshCw, Copy, TrendingUp, Activity, CheckCircle2, Clock, XCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard/transactions")({
  head: () => pageHead('Transações por moeda', 'Consulte transações por moeda na Redox Pay com segurança.'),
  component: TxPage,
});

const fmtMT2 = (n: number) => new Intl.NumberFormat("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

function TxPage() {
  const { currency } = useWorkspaceCurrency();
  const unit = currencyLabel(currency);
  const fmtMT = (n: number) => `${fmtMT2(n)} ${unit}`;
  const { data: finance, isLoading, refetch, isFetching } = useWorkspaceFinance();
  const data = (finance?.payments ?? []).map(row => ({ ...row, amount_mzn: row.amount, net_mzn: row.net }));
  const [filter, setFilter] = useState<"all" | "paid" | "pending" | "failed">("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.filter((t) => {
      if (filter !== "all" && t.status !== filter) return false;
      if (!term) return true;
      return (
        t.customer_name?.toLowerCase().includes(term) ||
        t.customer_phone?.toLowerCase().includes(term) ||
        t.customer_email?.toLowerCase().includes(term) ||
        t.external_ref?.toLowerCase().includes(term) ||
        t.id.toLowerCase().includes(term)
      );
    });
  }, [data, filter, q]);

  const stats = useMemo(() => {
    const paid = data.filter((t) => t.status === "paid");
    const pending = data.filter((t) => t.status === "pending");
    const failed = data.filter((t) => t.status === "failed");
    const volume = paid.reduce((s, t) => s + Number(t.amount_mzn), 0);
    const net = paid.reduce((s, t) => {
      return s + t.net;
    }, 0);
    return { paid: paid.length, pending: pending.length, failed: failed.length, volume, net };
  }, [data]);

  const counts = {
    all: data.length,
    paid: stats.paid,
    pending: stats.pending,
    failed: stats.failed,
  } as const;

  return (
    <div className="space-y-5">
      <PageHeader title={`Transações · ${unit}`} description={`Fluxo em tempo real · ${data.length} operações`} actions={<Button variant="secondary" onClick={() => refetch()}><RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />Atualizar</Button>} />

      <FinanceCurrencyTabs />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Volume pago" value={fmtMT(stats.volume)} icon={<TrendingUp className="h-4 w-4" />} tone="emerald" />
        <KpiCard label={currency === "MZN" ? "Líquido" : "Líquido contabilístico"} value={fmtMT(stats.net)} icon={<CheckCircle2 className="h-4 w-4" />} tone="primary" />
        <KpiCard label="Pendentes" value={String(stats.pending)} icon={<Clock className="h-4 w-4" />} tone="amber" />
        <KpiCard label="Falhadas" value={String(stats.failed)} icon={<XCircle className="h-4 w-4" />} tone="rose" />
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Pesquisar por cliente, telefone, ref…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl saas-surface text-sm outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {([
            ["all", "Todas"],
            ["paid", "Sucesso"],
            ["pending", "Pendente"],
            ["failed", "Falhou"],
          ] as const).map(([k, l]) => (
            <Button
              key={k}
              onClick={() => setFilter(k)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition ${
                filter === k
                  ? "bg-foreground text-background shadow-lg"
                  : "saas-surface hover:brightness-110"
              }`}
            >
              {l}
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${filter === k ? "bg-background/20" : "bg-muted/60 text-muted-foreground"}`}>
                {counts[k]}
              </span>
            </Button>
          ))}
        </div>
      </div>

      {/* Mobile — card list */}
      <div className="lg:hidden saas-surface  rounded-2xl divide-y divide-border/50 overflow-hidden">
        {isLoading && <p className="p-8 text-center text-muted-foreground text-sm">Carregando…</p>}
        {!isLoading && !filtered.length && <EmptyState icon={Receipt} title="Nenhuma transação" description="Os pagamentos desta moeda aparecem aqui." />}
        {filtered.map((t) => {
          const amt = Number(t.amount_mzn);
          const tFee = t.fee;
          const tNet = t.net;
          return (
            <div key={t.id} className="p-4 flex items-center gap-3 hover:bg-muted/20 transition">
              <MethodBadge method={t.method} />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{t.customer_name || "Pagamento internacional"}</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {t.customer_phone} · {new Date(t.created_at).toLocaleString("pt-MZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}
                </p>
                {t.status === "paid" && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Taxa -{fmtMT2(tFee)} · <span className="text-emerald-500 font-medium">+{fmtMT2(tNet)}</span>
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="font-semibold num">{fmtMT(amt)}</p>
                <StatusPill status={t.status} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop — full table */}
      <div className="hidden lg:block saas-surface  rounded-2xl overflow-hidden">
        {isLoading ? (
          <p className="p-10 text-center text-muted-foreground text-sm">Carregando…</p>
        ) : !filtered.length ? (
          <EmptyState icon={Receipt} title="Nenhuma transação" description="Ajuste os filtros ou partilhe um link de pagamento." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground border-b border-border/60 bg-muted/20">
                  <th className="text-left py-3 px-3 font-medium">ID</th>
                  <th className="text-left py-3 px-3 font-medium">Cliente</th>
                  <th className="text-left py-3 px-3 font-medium">Contacto</th>
                  <th className="text-left py-3 px-3 font-medium">Canal</th>
                  <th className="text-right py-3 px-3 font-medium">Valor</th>
                  <th className="text-right py-3 px-3 font-medium">Taxa</th>
                  <th className="text-right py-3 px-3 font-medium">Líquido</th>
                  <th className="text-left py-3 px-3 font-medium">Ref. Gateway</th>
                  <th className="text-left py-3 px-3 font-medium">Data</th>
                  <th className="text-center py-3 px-3 font-medium">Estado</th>
                  <th className="text-right py-3 px-3 font-medium">Acção</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const amt = Number(t.amount_mzn);
                  const tFee = t.fee;
                  const tNet = t.net;
                  const created = new Date(t.created_at);
                  return (
                    <tr key={t.id} className="border-b border-border/40 last:border-0 hover:bg-primary/5 transition">
                      <td className="py-3 px-3">
                        <code className="text-[11px] text-muted-foreground font-mono">{t.id.slice(0, 8)}</code>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium truncate max-w-[180px]">{t.customer_name || "Pagamento internacional"}</div>
                        {t.customer_email && <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">{t.customer_email}</div>}
                      </td>
                      <td className="py-3 px-3 num text-muted-foreground">{t.customer_phone || "—"}</td>
                      <td className="py-3 px-3"><MethodBadge method={t.method} compact /></td>
                      <td className="py-3 px-3 text-right num font-semibold ">{fmtMT(amt)}</td>
                      <td className="py-3 px-3 text-right num text-muted-foreground">
                        {t.status === "paid" ? <>-{fmtMT2(tFee)} {unit}</> : "—"}
                      </td>
                      <td className="py-3 px-3 text-right num">
                        {t.status === "paid" ? <span className="text-emerald-500 font-semibold">+{fmtMT2(tNet)} {unit}</span> : "—"}
                      </td>
                      <td className="py-3 px-3">
                        {t.external_ref ? (
                          <code className="text-[11px] font-mono text-muted-foreground" title={t.external_ref}>
                            {t.external_ref.slice(0, 14)}{t.external_ref.length > 14 ? "…" : ""}
                          </code>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-muted-foreground num whitespace-nowrap">
                        <div>{created.toLocaleDateString("pt-MZ")}</div>
                        <div className="opacity-70">{created.toLocaleTimeString("pt-MZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>
                      </td>
                      <td className="py-3 px-3 text-center"><StatusPill status={t.status} /></td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          onClick={() => { navigator.clipboard.writeText(t.id); toast.success("ID copiado"); }}
                          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-md border border-border/60 bg-card hover:bg-muted/40 transition"
                        >
                          <Copy className="h-3 w-3" /> ID
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({label,value,icon}:{label:string;value:string;icon:React.ReactNode;tone:string}) { return <StatCard label={label} value={value} iconNode={icon}/>; }

function MethodBadge({ method, compact }: { method: string; compact?: boolean }) {
  const map: Record<string, { label: string; short: string; cls: string }> = {
    mpesa:  { label: "M-PESA",  short: "MP", cls: "bg-rose-500/10 text-rose-500 border-rose-500/30" },
    emola:  { label: "E-MOLA",  short: "EM", cls: "bg-amber-500/10 text-amber-500 border-amber-500/30" },
    card:   { label: "CARTÃO",  short: "CC", cls: "bg-primary/10 text-primary border-primary/30" },
  };
  const m = map[method] ?? { label: method.toUpperCase(), short: method.slice(0, 2).toUpperCase(), cls: "bg-secondary text-foreground/70 border-border" };
  if (compact) {
    return <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-1 rounded-md border ${m.cls}`}>{m.label}</span>;
  }
  return (
    <div className={`h-10 w-10 rounded-xl border flex items-center justify-center text-xs font-bold ${m.cls}`}>
      {m.short}
    </div>
  );
}

function StatusPill({status}:{status:string}) { return <Badge variant={status === "paid" ? "success" : status === "failed" ? "destructive" : status === "test_paid" ? "neutral" : "warning"}>{status === "paid" ? "Sucesso" : status === "failed" ? "Falhou" : status === "test_paid" ? "Teste · não liquidado" : "Pendente"}</Badge>; }
