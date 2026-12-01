import { Router } from "express";
import { writeAuditLog } from "../lib/audit.js";
import { HttpError } from "../lib/httpError.js";
import {
    optionalEmail,
    requiredEmail,
    requiredString,
    oneOf,
    strongPassword,
} from "../lib/validation.js";
import { createAuthClient, supabase } from "../lib/supabase.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

async function findProfileById(id) {
    const { data, error } = await supabase
        .from("profiles")
        .select("id, employee_code, role, full_name, email, phone, station, is_active")
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    return data;
}

async function recordAuthEvent({ profileId = null, role = null, eventType }) {
    const { error } = await supabase.from("auth_audit_events").insert({
        profile_id: profileId,
        attempted_role: role,
        event_type: eventType,
    });
    if (error) throw error;
}

router.post("/login", async (request, response) => {
    const role = oneOf(request.body?.role, "Role", ["admin", "employee"]);
    const identifier = requiredString(request.body?.identifier, "Email or staff ID", {
        maxLength: 254,
    });
    const password = strongPassword(request.body?.password);

    let email = null;
    if (identifier.includes("@")) {
        email = requiredEmail(identifier, "Email");
    } else {
        const { data: profile, error: lookupError } = await supabase
            .from("profiles")
            .select("email")
            .eq("employee_code", identifier.toUpperCase())
            .maybeSingle();
        if (lookupError) throw lookupError;
        email = profile?.email || null;
    }

    if (!email) {
        await recordAuthEvent({ role, eventType: "sign_in_failed" });
        throw new HttpError(401, "Email/ID or password is incorrect.", "INVALID_CREDENTIALS");
    }

    const authClient = createAuthClient();
    const { data, error: signInError } =
        await authClient.auth.signInWithPassword({
            email,
            password,
        });

    if (signInError || !data.user || !data.session) {
        await recordAuthEvent({ role, eventType: "sign_in_failed" });
        throw new HttpError(401, "Email/ID or password is incorrect.", "INVALID_CREDENTIALS");
    }

    const profile = await findProfileById(data.user.id);
    if (!profile || !profile.is_active) {
        await recordAuthEvent({
            profileId: data.user.id,
            role,
            eventType: profile ? "account_locked" : "sign_in_failed",
        });
        throw new HttpError(403, "This account is inactive or not set up for staff access.", "ACCOUNT_INACTIVE");
    }
    if (profile.role !== role) {
        await recordAuthEvent({
            profileId: profile.id,
            role,
            eventType: "sign_in_failed",
        });
        throw new HttpError(
            403,
            `This account is registered as ${profile.role === "admin" ? "Admin" : "Employee"}.`,
            "ROLE_MISMATCH",
        );
    }

    const { error: updateError } = await supabase
        .from("profiles")
        .update({ last_login_at: new Date().toISOString() })
        .eq("id", profile.id);
    if (updateError) throw updateError;

    await recordAuthEvent({
        profileId: profile.id,
        role,
        eventType: "sign_in_succeeded",
    });
    await writeAuditLog({
        actorProfileId: profile.id,
        actionType: "auth.sign_in",
        targetType: "profile",
        targetId: profile.id,
        summary: `${profile.role} signed in.`,
        metadata: { role: profile.role },
    });

    response.json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        profile,
    });
});

router.post("/refresh", async (request, response) => {
    const refreshToken = requiredString(
        request.body?.refreshToken,
        "Refresh token",
        { maxLength: 4096 },
    );
    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.refreshSession({
        refresh_token: refreshToken,
    });
    if (error || !data.session || !data.user) {
        throw new HttpError(401, "Your session has expired. Please sign in again.", "UNAUTHENTICATED");
    }

    const profile = await findProfileById(data.user.id);
    if (!profile || !profile.is_active) {
        throw new HttpError(403, "This account is inactive.", "ACCOUNT_INACTIVE");
    }
    response.json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        profile,
    });
});

router.get("/me", authenticate, (request, response) => {
    response.json({ profile: request.user });
});

router.post("/logout", authenticate, async (request, response) => {
    const { error } = await supabase.auth.admin.signOut(
        request.authToken,
        "local",
    );
    if (error) {
        throw new HttpError(503, "Unable to end the server session. Please try again.", "SIGN_OUT_FAILED");
    }
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "auth.sign_out",
        targetType: "profile",
        targetId: request.user.id,
        summary: `${request.user.role} signed out.`,
    });
    response.status(204).end();
});

export default router;
