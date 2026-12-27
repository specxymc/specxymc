import { Routes, Route, Navigate } from 'react-router-dom'
import { lazy } from 'react'
import { navigation } from './routePaths'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage'
import { TwoFactorPage } from '@/pages/TwoFactorPage'
import { PendingApprovalPage } from '@/pages/PendingApprovalPage'
import { UnauthorizedPage } from '@/pages/UnauthorizedPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
const Details = lazy(() =>
  import('@/pages/PlayerDetailsPage').then((m) => ({ default: m.PlayerDetailsPage })),
)
export function AppRouter() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="verify-2fa" element={<TwoFactorPage />} />
        <Route path="pending-approval" element={<PendingApprovalPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          {navigation.map(({ path, component: View, permission }) => (
            <Route
              key={path}
              path={path}
              element={
                <RoleRoute permission={permission}>
                  <View />
                </RoleRoute>
              }
            />
          ))}
          <Route
            path="/players/:id"
            element={
              <RoleRoute permission="players">
                <Details />
              </RoleRoute>
            }
          />
        </Route>
      </Route>
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="/not-found" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/not-found" replace />} />
    </Routes>
  )
}
