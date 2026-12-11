import { TeamManagerClient } from "@/components/admin/TeamManagerClient";
import { requirePermissionOrRedirect } from "@/lib/auth/guards";
import { getAdminTeamAndRolesData } from "@/lib/services/admin.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Team & Roles | ELEVANTE Admin",
};

export default async function AdminTeamPage() {
  const actor = await requirePermissionOrRedirect("team.manage", { nextPath: "/admin/team" });
  const data = await getAdminTeamAndRolesData();

  return (
    <TeamManagerClient
      teamMembers={data.teamMembers}
      users={data.users}
      roles={data.roles}
      permissions={data.permissions}
      rolePermissions={data.rolePermissions}
      actorId={actor.id}
      actorRole={actor.role}
    />
  );
}
