import type { DefaultSession } from "next-auth";

type TenantRole = "OWNER" | "ADMIN" | "EMPLOYEE" | "VIEWER" | null;
type PlatformRole = "USER" | "ROOT";

declare module "next-auth" {
  interface User {
    id: string;
    email: string;
    name: string;
    role: "ADMIN" | "EMPLOYEE";
    active: boolean;
    employeeId: string | null;
    activeTenantId: string;
    tenantRole: TenantRole;
    platformRole: PlatformRole;
    mustChangePassword: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: "ADMIN" | "EMPLOYEE";
      active: boolean;
      employeeId: string | null;
      activeTenantId: string;
      tenantRole: TenantRole;
      platformRole: PlatformRole;
    mustChangePassword: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "ADMIN" | "EMPLOYEE";
    active: boolean;
    employeeId: string | null;
    activeTenantId: string;
    tenantRole: TenantRole;
    platformRole: PlatformRole;
    mustChangePassword: boolean;
    releaseId?: string;
  }
}
