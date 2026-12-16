import { redirect } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { auth } from "@/lib/auth";
import { getTenantBrandingById } from "@/lib/tenant-branding";

export default async function ChangePasswordPage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (!session.user.mustChangePassword) redirect("/");
  const brand = await getTenantBrandingById(session.user.activeTenantId);

  return (
    <SessionProvider session={session}>
      <ChangePasswordForm brand={brand} />
    </SessionProvider>
  );
}
