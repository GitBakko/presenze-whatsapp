import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import { DashboardShell } from "@/components/DashboardShell";
import { getTenantBrandingById } from "@/lib/tenant-branding";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) {
    redirect("/login");
  }

  const brand = await getTenantBrandingById(session.user.activeTenantId);

  return (
    <SessionProvider>
      <DashboardShell brand={brand}>{children}</DashboardShell>
    </SessionProvider>
  );
}
