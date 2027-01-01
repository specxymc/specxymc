import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  return useAuthStore((state) => state.user) ? children : <Navigate to="/login" replace />;
}
