import { supabase } from "./supabase.js";

export async function writeAuditLog({
    actorProfileId = null,
    actionType,
    targetType = null,
    targetId = null,
    summary,
    metadata = {},
}) {
    const { error } = await supabase.from("admin_action_logs").insert({
        actor_profile_id: actorProfileId,
        action_type: actionType,
        target_type: targetType,
        target_id: targetId,
        summary,
        metadata,
    });

    if (error) {
        console.error("Audit log write failed:", error.message);
        throw new Error("The action could not be recorded in the audit log.");
    }
}
