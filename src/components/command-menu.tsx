import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Moon, Plus, Wallet } from "lucide-react";
import { type WorkspaceNavItem } from "@/lib/workspace-navigation";
import { useTheme } from "@/components/theme-toggle";

export function CommandMenu({ open, onOpenChange, items }: { open: boolean; onOpenChange: (value: boolean) => void; items: WorkspaceNavItem[] }) {
  const router = useRouter();
  const { toggle } = useTheme();
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); onOpenChange(!open); } };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onOpenChange]);
  const go = (to: WorkspaceNavItem["to"]) => { onOpenChange(false); void router.navigate({ to }); };
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="saas-command max-w-[640px] overflow-hidden p-0"><DialogTitle className="sr-only">Pesquisar na Redox Pay</DialogTitle><Command>
    <CommandInput placeholder="Pesquisar páginas e ações…" aria-label="Pesquisar páginas e ações" className="h-14 text-[15px]" />
    <CommandList className="max-h-[420px] p-2"><CommandEmpty>Nenhum resultado encontrado.</CommandEmpty><CommandGroup heading="Ir para">{items.map(item => <CommandItem key={item.to} onSelect={() => go(item.to)} className="h-10 gap-3"><item.icon className="size-4" />{item.label}</CommandItem>)}</CommandGroup><CommandSeparator /><CommandGroup heading="Ações">
      <CommandItem onSelect={() => go("/dashboard/new-transaction")} className="h-10 gap-3"><Plus className="size-4" />Nova cobrança</CommandItem>
      <CommandItem onSelect={() => go("/dashboard/products")} className="h-10 gap-3"><Plus className="size-4" />Novo produto</CommandItem>
      <CommandItem onSelect={() => go("/dashboard/payment-links")} className="h-10 gap-3"><Plus className="size-4" />Novo link de pagamento</CommandItem>
      <CommandItem onSelect={() => go("/dashboard/withdrawals")} className="h-10 gap-3"><Wallet className="size-4" />Pedir saque</CommandItem>
      <CommandItem onSelect={() => { toggle(); onOpenChange(false); }} className="h-10 gap-3"><Moon className="size-4" />Alternar tema</CommandItem>
    </CommandGroup></CommandList></Command>
  </DialogContent></Dialog>;
}