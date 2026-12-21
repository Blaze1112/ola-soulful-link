import { createFileRoute, getRouteApi, Outlet, redirect, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, Menu, Plus, Search, Settings, User, Wallet, X } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";
import { FloatingSaleNotification } from "@/components/floating-sale-notification";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { WorkspaceCurrencyProvider, WorkspaceCurrencySelector, useWorkspaceFinance } from "@/components/workspace-currency";
import { CommandMenu } from "@/components/command-menu";
import { workspaceNavigation } from "@/lib/workspace-navigation";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { sendAccountWelcome } from "@/lib/account-email.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location, context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    let workspaceName = "Redox Pay";
    // Existing profile-completion gate is preserved.
    if (location.pathname !== "/dashboard/complete-profile") {
      const { data: p } = await supabase.from("profiles").select("full_name,business_name,whatsapp,birth_date,province,neighborhood").eq("id", data.user.id).maybeSingle();
      const missing = !p || !p.full_name || !p.whatsapp || !p.birth_date || !p.province || !p.neighborhood;
      if (missing) throw redirect({ to: "/dashboard/complete-profile" });
      workspaceName = p.business_name || p.full_name || workspaceName;
    }
    const userId = data.user.id;
    const isAdmin = await context.queryClient.ensureQueryData({ queryKey: ["workspace-admin", userId], staleTime: 60000, queryFn: async () => {
      const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
      return !error && !!roles?.some(row => row.role === "admin");
    } });
    return { isAdmin, workspaceName };
  },
  component: AuthedShell,
});

function AuthedShell() {
  const welcome = useServerFn(sendAccountWelcome);
  useEffect(() => { welcome().catch(() => {}); }, []);
  return <WorkspaceCurrencyProvider><WorkspaceShell /></WorkspaceCurrencyProvider>;
}
function WorkspaceShell() {
  const { isAdmin, workspaceName } = getRouteApi("/_authenticated").useRouteContext();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const path = useRouterState({ select: state => state.location.pathname });
  const groups = workspaceNavigation(isAdmin);
  const items = groups.flatMap(group => [...group.items]);
  const activeItem = items.find(item => item.to === "/dashboard" ? path === item.to || path === `${item.to}/` : path.startsWith(item.to));
  const activeLabel = activeItem?.label ?? (path.includes("profile") ? "Meu perfil" : path.includes("settings") ? "Configurações" : "Redox Pay");
  const initials = workspaceName.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  useEffect(() => { document.body.classList.add("saas-active"); return () => document.body.classList.remove("saas-active"); }, []);
  async function signOut() { await supabase.auth.signOut(); void router.navigate({ to: "/auth", replace: true }); }
  function navigation(isCollapsed: boolean, close = () => {}) {
    return <nav aria-label="Menu principal" className="flex-1 min-h-0 overflow-y-auto py-2">{groups.map(group => <div key={group.label} className="mb-4">
      {!isCollapsed && <p className="mb-2 mt-3 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground/70">{group.label}</p>}
      <div className="space-y-0.5">{group.items.map(item => <Link key={item.to} to={item.to} onClick={close} title={item.label} activeOptions={{ exact: item.to === "/dashboard" }} className="dash-nav-link" activeProps={{ className: "dash-nav-link dash-nav-active" }}><item.icon className="size-4 shrink-0" strokeWidth={1.75} />{!isCollapsed && <span className="truncate">{item.label}</span>}</Link>)}</div>
    </div>)}</nav>;
  }
  function workspaceMenu() { return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" aria-label="Menu do espaço de trabalho" className="mt-5 mb-3 w-full justify-between border border-border bg-card px-2"><span className="flex min-w-0 items-center gap-2"><span className="dash-avatar size-6 shrink-0">{initials}</span><span className="truncate text-xs">{workspaceName}</span></span><ChevronDown className="size-3.5 shrink-0" /></Button></DropdownMenuTrigger><DropdownMenuContent align="start" className="w-56"><DropdownMenuItem asChild><Link to="/dashboard/profile"><User className="size-4" />Meu perfil</Link></DropdownMenuItem><DropdownMenuItem asChild><Link to="/dashboard/settings"><Settings className="size-4" />Configurações</Link></DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onClick={signOut}><LogOut className="size-4" />Sair</DropdownMenuItem></DropdownMenuContent></DropdownMenu>; }
  function searchButton(isCollapsed: boolean) { return <Button variant="ghost" aria-label="Pesquisar" onClick={() => setSearchOpen(true)} title="Pesquisar" className={`w-full border border-border bg-secondary/40 ${isCollapsed ? "px-0" : "justify-start"}`}><Search className="size-4 shrink-0" />{!isCollapsed && <><span className="flex-1 text-left text-xs text-muted-foreground">Pesquisar…</span><kbd className="rounded border border-border px-1 text-xs text-muted-foreground">⌘K</kbd></>}</Button>; }
  return <div className={`dash-shell min-h-screen text-foreground ${collapsed ? "dash-collapsed" : ""}`}>
    <aside className="dash-sidebar hidden lg:flex"><Link to="/dashboard" className="dash-brand"><span className="dash-brand-symbol">R</span>{!collapsed && <span>Redox Pay</span>}</Link>{!collapsed && workspaceMenu()}<div className={collapsed ? "mt-5 mb-3" : "mb-1"}>{searchButton(collapsed)}</div>{navigation(collapsed)}<div className="border-t border-border pt-3">{!collapsed && <SidebarBalance />}<Button variant="ghost" aria-label={collapsed ? "Expandir menu" : "Recolher menu"} title={collapsed ? "Expandir menu" : "Recolher menu"} onClick={() => setCollapsed(value => !value)} className="dash-nav-link mt-2 w-full justify-start">{collapsed ? <ChevronRight className="size-4" /> : <><ChevronLeft className="size-4" />Recolher menu</>}</Button></div></aside>
    <div className="dash-workspace min-h-screen min-w-0"><header className="dash-topbar sticky top-0 z-40 border-b border-border"><div className="mx-auto grid h-14 max-w-[1280px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 sm:px-6 lg:px-10"><div className="flex min-w-0 items-center gap-3"><Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="outline" size="icon" aria-label="Abrir menu" className="size-8 shrink-0 lg:hidden"><Menu className="size-4" /></Button></SheetTrigger><SheetContent side="left" className="saas-mobile-menu flex w-72 flex-col p-4 [&>button]:hidden"><SheetTitle className="sr-only">Menu Redox Pay</SheetTitle><div className="flex items-center justify-between"><Link to="/dashboard" onClick={() => setOpen(false)} className="dash-brand"><span className="dash-brand-symbol">R</span>Redox Pay</Link><Button variant="ghost" size="icon" aria-label="Fechar menu" onClick={() => setOpen(false)}><X className="size-4" /></Button></div>{workspaceMenu()}{searchButton(false)}{navigation(false, () => setOpen(false))}<SidebarBalance /></SheetContent></Sheet><span className="hidden text-xs text-muted-foreground sm:block">Redox Pay</span><span className="hidden text-muted-foreground/40 sm:block">/</span><span className="truncate text-[13px] font-medium">{activeLabel}</span></div><div className="flex shrink-0 items-center gap-2"><WorkspaceCurrencySelector /><NotificationBell /><ThemeToggle minimal /><Button asChild size="sm" className="hidden sm:inline-flex"><Link to="/dashboard/new-transaction"><Plus className="size-3.5" />Nova cobrança</Link></Button></div></div></header>
      <main className="saas-content mx-auto w-full max-w-[1280px] min-w-0 px-5 py-8 sm:px-6 lg:px-10"><Outlet /></main><FloatingSaleNotification />
    </div><CommandMenu open={searchOpen} onOpenChange={setSearchOpen} items={items} />
  </div>;
}
function SidebarBalance() {
  const { data: finance } = useWorkspaceFinance();
  const balance = finance?.profile?.balance_mzn;
  return <div className="rounded-lg border border-border bg-card p-3"><p className="text-xs text-muted-foreground">Saldo disponível · MT</p><p className="num my-2 text-base font-semibold">{balance == null ? "—" : new Intl.NumberFormat("pt-MZ", { minimumFractionDigits: 2 }).format(Number(balance))}</p><Button asChild variant="secondary" size="sm" className="w-full"><Link to="/dashboard/withdrawals"><Wallet className="size-3.5" />Levantar</Link></Button></div>;
}
