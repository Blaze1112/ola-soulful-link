import { Activity, BarChart3, Bell, Code2, FileClock, LayoutDashboard, Link2, Mail, MessageSquare, Package, Plug, PlusCircle, Receipt, RotateCcw, Shield, Users, Wallet } from "lucide-react";
const groups = [
  { label: "Principal", items: [
    { to: "/dashboard", label: "Visão geral", icon: LayoutDashboard, exact: true },
    { to: "/dashboard/operation", label: "Operação", icon: Activity },
    { to: "/dashboard/transactions", label: "Transações", icon: Receipt },
    { to: "/dashboard/customers", label: "Clientes", icon: Users },
  ] },
  { label: "Vender", items: [
    { to: "/dashboard/products", label: "Produtos", icon: Package },
    { to: "/dashboard/payment-links", label: "Links de pagamento", icon: Link2 },
    { to: "/dashboard/subscriptions", label: "Recorrência", icon: RotateCcw },
    { to: "/dashboard/new-transaction", label: "Nova transacção", icon: PlusCircle },
  ] },
  { label: "Dinheiro", items: [
    { to: "/dashboard/withdrawals", label: "Saques", icon: Wallet },
    { to: "/dashboard/reports", label: "Relatórios", icon: BarChart3 },
  ] },
  { label: "Crescimento", items: [
    { to: "/dashboard/notifications", label: "Notificações", icon: Bell },
    { to: "/dashboard/sms", label: "SMS", icon: MessageSquare },
    { to: "/dashboard/integrations", label: "Integrações", icon: Plug },
  ] },
  { label: "Desenvolvedor", items: [{ to: "/dashboard/api", label: "API", icon: Code2 }] },
  { label: "Admin", items: [
    { to: "/dashboard/admin", label: "Admin", icon: Shield },
    { to: "/dashboard/email-logs", label: "Emails", icon: Mail },
    { to: "/dashboard/integration-logs", label: "Logs de integração", icon: FileClock },
  ] },
] as const;
export type WorkspaceNavItem = typeof groups[number]["items"][number];
export function workspaceNavigation(isAdmin: boolean): { label: string; items: readonly WorkspaceNavItem[] }[] {
  return groups.filter(group => group.label !== "Admin" || isAdmin).map(group => ({ label: group.label, items: group.items }));
}