import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { getUnscopedPrisma } from "./db";
import { DEFAULT_TENANT_ID } from "./tenant-context";

type TenantRole = "OWNER" | "ADMIN" | "EMPLOYEE" | "VIEWER" | null;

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

        const memberships = await prisma.tenantMembership.findMany({
          where: { userId: user.id, active: true },
          select: { tenantId: true, role: true, employeeId: true },
        });
        const membership = memberships.find((item) => item.tenantId === DEFAULT_TENANT_ID) ?? memberships[0] ?? null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role === "ADMIN" ? "ADMIN" : "EMPLOYEE",
          active: user.active,
          employeeId: membership?.employeeId ?? user.employeeId,
          activeTenantId: membership?.tenantId ?? DEFAULT_TENANT_ID,
          tenantRole: (membership?.role as TenantRole | undefined) ?? null,
          platformRole: user.platformRole === "ROOT" ? "ROOT" : "USER",
        };
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      const updatedTenant = session?.activeTenantId ? session : session?.user;
      if (trigger === "update" && updatedTenant?.activeTenantId) {
        token.activeTenantId = updatedTenant.activeTenantId;
        token.tenantRole = updatedTenant.tenantRole;
        token.employeeId = updatedTenant.employeeId;
      }
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.active = user.active;
        token.employeeId = user.employeeId;
        token.activeTenantId = user.activeTenantId;
        token.tenantRole = user.tenantRole;
        token.platformRole = user.platformRole;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.active = token.active;
        session.user.employeeId = token.employeeId;
        session.user.activeTenantId = token.activeTenantId;
        session.user.tenantRole = token.tenantRole;
        session.user.platformRole = token.platformRole;
      }
      return session;
    },
  },
});
