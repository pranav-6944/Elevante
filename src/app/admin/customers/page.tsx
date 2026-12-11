import { CustomersManager } from "@/components/admin/CustomersManager";
import { requirePermissionOrRedirect } from "@/lib/auth/guards";
import { getAdminCustomers } from "@/lib/services/admin.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customers | ELEVANTE Admin",
};

export default async function AdminCustomersPage() {
  const actor = await requirePermissionOrRedirect("projects.read_all", {
    nextPath: "/admin/customers",
  });
  const customers = await getAdminCustomers();

  return <CustomersManager customers={customers} isSuperAdmin={actor.role === "super_admin"} />;
}
