import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center gap-3 px-5 py-12 text-center"><span className="grid size-10 place-items-center rounded-lg bg-secondary text-muted-foreground"><Icon className="size-5" /></span><div><p className="text-sm font-medium">{title}</p>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>{action && <div className="mt-2">{action}</div>}</div>;
}