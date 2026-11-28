import "server-only";
import { execRun, isD1Configured } from "@/lib/db/d1";
import type { Json } from "@/types/database";

export async function recordAuditLog(params: {
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Json | null;
  newValues?: Json | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  if (!(await isD1Configured())) {
    return;
  }

  try {
    await execRun(
      `INSERT INTO audit_logs (
         id, actor_id, actor_email, action, entity_type, entity_id,
         old_values, new_values, ip_address, user_agent
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
      [
        crypto.randomUUID(),
        params.actorId,
        params.actorEmail,
        params.action,
        params.entityType,
        params.entityId ?? null,
        params.oldValues !== undefined && params.oldValues !== null
          ? JSON.stringify(params.oldValues)
          : null,
        params.newValues !== undefined && params.newValues !== null
          ? JSON.stringify(params.newValues)
          : null,
        params.ipAddress ?? null,
        params.userAgent ? params.userAgent.slice(0, 300) : null,
      ]
    );
  } catch (err) {
    console.error("Audit logging exception:", err);
  }
}
