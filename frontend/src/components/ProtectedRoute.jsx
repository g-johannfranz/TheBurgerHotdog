import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ roles = [] }) {
    const { session, profile, loading } = useAuth();
    const location = useLocation();

    if (loading) return null;

    if (!session || !profile) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (roles.length > 0 && !roles.includes(profile.role)) {
        const fallback =
            profile.role === "admin"
                ? "/admin/dashboard"
                : "/employee/ordering";
        return <Navigate to={fallback} replace />;
    }

    return <Outlet />;
}
