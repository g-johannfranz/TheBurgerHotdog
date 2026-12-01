import { supabase } from "../lib/supabase.js";
import { HttpError } from "../lib/httpError.js";

export async function authenticate(request, _response, next) {
    try {
        const authorization = request.get("authorization") || "";
        const match = /^Bearer\s+(.+)$/i.exec(authorization);
        if (!match) {
            throw new HttpError(401, "Please sign in to continue.", "UNAUTHENTICATED");
        }

        const accessToken = match[1];
        const {
            data: { user },
            error: userError,
        } = await supabase.auth.getUser(accessToken);

        if (userError || !user) {
            throw new HttpError(401, "Your session has expired. Please sign in again.", "UNAUTHENTICATED");
        }

        const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("id, employee_code, role, full_name, email, phone, station, is_active")
            .eq("id", user.id)
            .maybeSingle();

        if (profileError) throw profileError;
        if (!profile || !profile.is_active) {
            throw new HttpError(403, "This account is inactive.", "ACCOUNT_INACTIVE");
        }

        request.authToken = accessToken;
        request.user = profile;
        next();
    } catch (error) {
        next(error);
    }
}

export function requireRole(...roles) {
    return (request, _response, next) => {
        if (!request.user || !roles.includes(request.user.role)) {
            next(new HttpError(403, "You do not have permission to do that.", "FORBIDDEN"));
            return;
        }
        next();
    };
}
