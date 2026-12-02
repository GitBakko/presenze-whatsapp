import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface PageTitleProps {
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}

export function PageTitle({
  icon: Icon,
  children,
  className = "font-display text-2xl font-semibold tracking-tight text-primary",
}: PageTitleProps) {
  return (
    <h1 className={`flex items-center gap-2 ${className}`}>
      <Icon className="h-6 w-6 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </h1>
  );
}
