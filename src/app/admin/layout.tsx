import { requirePageAdmin } from "@/lib/auth-guards";
import { CrmShell } from "@/components/layout/crm-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requirePageAdmin();

  return (
    <CrmShell
      mode="admin"
      user={{ name: admin.name, email: admin.email, role: admin.role }}
    >
      {children}
    </CrmShell>
  );
}
