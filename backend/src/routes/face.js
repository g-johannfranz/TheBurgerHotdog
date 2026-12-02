import { Router } from "express";
import { writeAuditLog } from "../lib/audit.js";
import {
    FACE_LOCKOUT_MINUTES,
    FACE_MAX_FAILED_ATTEMPTS,
    descriptorDistance,
    faceMatchThreshold,
    parseDescriptor,
} from "../lib/face.js";
import {
    openVerificationSession,
    recordFaceEvent,
    saveFaceTemplate,
} from "../lib/faceStore.js";
import { HttpError } from "../lib/httpError.js";
import { supabase } from "../lib/supabase.js";
import { authenticateUnverified } from "../middleware/auth.js";

const router = Router();

router.use(authenticateUnverified);

function requireAuthSession(request) {
    if (!request.authSessionId) {
        throw new HttpError(400, "Sign in again to continue.", "UNAUTHENTICATED");
    }
}

router.post("/verify", async (request, response) => {
    requireAuthSession(request);
    const descriptor = parseDescriptor(request.body?.descriptor);
    const profileId = request.user.id;

    const since = new Date(
        Date.now() - FACE_LOCKOUT_MINUTES * 60_000,
    ).toISOString();
    const { count, error: countError } = await supabase
        .from("admin_verification_events")
        .select("id", { count: "exact", head: true })
        .eq("admin_profile_id", profileId)
        .eq("check_type", "face_check")
        .eq("result", "failed")
        .gte("created_at", since);
    if (countError) throw countError;
    if (count >= FACE_MAX_FAILED_ATTEMPTS) {
        throw new HttpError(
            429,
            `Too many failed face checks. Try again in ${FACE_LOCKOUT_MINUTES} minutes or ask an Admin to help.`,
            "FACE_LOCKED",
        );
    }

    const { data: template, error: templateError } = await supabase
        .from("face_templates")
        .select("descriptor")
        .eq("profile_id", profileId)
        .maybeSingle();
    if (templateError) throw templateError;
    if (!template) {
        throw new HttpError(409, "No face is enrolled for this account yet.", "FACE_NOT_ENROLLED");
    }

    const distance = descriptorDistance(descriptor, template.descriptor);
    if (distance > faceMatchThreshold()) {
        await recordFaceEvent(request, { profileId, result: "failed" });
        throw new HttpError(401, "The face did not match this account. Please try again.", "FACE_MISMATCH");
    }

    const expiresAt = await openVerificationSession({
        profileId,
        authSessionId: request.authSessionId,
    });
    await recordFaceEvent(request, { profileId, result: "passed" });
    await writeAuditLog({
        actorProfileId: profileId,
        actionType: "face.verified",
        targetType: "profile",
        targetId: profileId,
        summary: `${request.user.role} passed face verification.`,
    });
    response.json({ verified: true, expiresAt });
});

// First-time self enrollment. Replacing an existing face needs an Admin.
router.post("/enroll", async (request, response) => {
    requireAuthSession(request);
    const descriptor = parseDescriptor(request.body?.descriptor);
    if (request.face.enrolled) {
        throw new HttpError(
            409,
            "A face is already enrolled. Ask an Admin to reset it first.",
            "FACE_ALREADY_ENROLLED",
        );
    }

    await saveFaceTemplate({
        profileId: request.user.id,
        descriptor,
        enrolledBy: request.user.id,
    });
    const expiresAt = await openVerificationSession({
        profileId: request.user.id,
        authSessionId: request.authSessionId,
    });
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "face.enrolled",
        targetType: "profile",
        targetId: request.user.id,
        summary: `${request.user.role} enrolled their face.`,
        metadata: { self: true },
    });
    response.status(201).json({ verified: true, expiresAt });
});

export default router;
