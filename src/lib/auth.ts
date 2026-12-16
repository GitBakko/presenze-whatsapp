import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { getUnscopedPrisma } from "./db";
import { DEFAULT_TENANT_ID } from "./tenant-context";
import { normalizeEffectiveRole, resolveTenantAccess, type TenantRole } from "./tenant-access";
import { getReleaseId } from "./release";

type JwtCallback = NonNullable<NonNullable<NextAuthConfig["callbacks"]>["jwt"]>;

export const jwtCallback: JwtCallback = async ({ token, user, trigger, session }) => {
  const updatedTenant = session?.activeTenantId ? session : session?.user;
  if (trigger === "update" && updatedTenant?.activeTenantId) {
    const access = await resolveTenantAccess(
      token.id,
      updatedTenant.activeTenantId,
      token.platformRole,
    );
    if (access) {
      token.activeTenantId = access.tenantId;
      token.tenantRole = access.tenantRole;
      token.employeeId = access.employeeId;
      token.role = access.role;
    }
  }
  if (trigger === "update" && session?.mustChangePassword === false) {
    const dbUser = await getUnscopedPrisma().user.findUnique({
      where: { id: token.id },
      select: { mustChangePassword: true },
    });
    token.mustChangePassword = dbUser?.mustChangePassword ?? true;
  }
  if (user) {
    token.id = user.id;
    token.role = user.role;
    token.active = user.active;
    token.employeeId = user.employeeId;
    token.activeTenantId = user.activeTenantId;
    token.tenantRole = user.tenantRole;
    token.platformRole = user.platformRole;
    token.mustChangePassword = user.mustChangePassword;
    token.releaseId = getReleaseId();
  }
  return token;
};

export const { handlers, signIn, signOut, auth, unstable_update } = NextAuth({
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const prisma = getUnscopedPrisma();
        const user = await prisma.user.findFirst({
          where: { email: credentials.email as string },
        });
        if (!user) return null;

        const isValid = await compare(credentials.password as string, user.passwordHash);
        if (!isValid) return null;
        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

        const memberships = await prisma.tenantMembership.findMany({
          where: { userId: user.id, active: true },
          select: { tenantId: true, role: true, employeeId: true },
        });
        const requestedTenantId = typeof (credentials as { activeTenantId?: unknown }).activeTenantId === "string" ? (credentials as { activeTenantId: string }).activeTenantId.trim() : "";
        const requestedAccess = requestedTenantId
          ? await resolveTenantAccess(user.id, requestedTenantId, user.platformRole === "ROOT" ? "ROOT" : "USER")
          : null;
        if (requestedTenantId && !requestedAccess) return null;

        const membership = requestedAccess
          ? { tenantId: requestedAccess.tenantId, role: requestedAccess.tenantRole, employeeId: requestedAccess.employeeId }
          : memberships.find((item) => item.tenantId === DEFAULT_TENANT_ID) ?? memberships[0] ?? null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: normalizeEffectiveRole(
            user.platformRole === "ROOT" ? "ROOT" : "USER",
            (membership?.role as TenantRole | undefined) ?? null,
          ),
          active: user.active,
          employeeId: membership?.employeeId ?? user.employeeId,
          activeTenantId: membership?.tenantId ?? DEFAULT_TENANT_ID,
          tenantRole: (membership?.role as TenantRole | undefined) ?? null,
          platformRole: user.platformRole === "ROOT" ? "ROOT" : "USER",
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  callbacks: {
    jwt: jwtCallback,
    async session({ session, token }) {
      if (!token.releaseId || token.releaseId !== getReleaseId()) {
        return null as never;
      }
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.active = token.active;
        session.user.employeeId = token.employeeId;
        session.user.activeTenantId = token.activeTenantId;
        session.user.tenantRole = token.tenantRole;
        session.user.platformRole = token.platformRole;
        session.user.mustChangePassword = token.mustChangePassword ?? false;
      }
      return session;
    },
  },
});
