// Audit log: who viewed or changed health information, and when.
// Keep `detail` short and free of clinical content (no symptoms, notes or doses).

import "server-only";
import { db } from "@/db";
import * as t from "@/db/schema";

type Writer = Pick<typeof db, "insert">;

export interface AuditEntry {
  actorType: "patient" | "clinician" | "system";
  actorId: string | null;
  action: string;
  entityType: "appointment" | "patient" | "visit_summary" | "intake";
  entityId: string | null;
  detail?: string;
}

/** Write an audit entry. Pass a transaction so it commits or rolls back with the change. */
export function audit(entry: AuditEntry, writer: Writer = db) {
  writer
    .insert(t.auditLog)
    .values({ ...entry, detail: entry.detail ?? null, at: new Date().toISOString() })
    .run();
}
