import { Link } from 'react-router-dom'
export function UnauthorizedPage() {
  return (
    <main className="min-h-screen grid place-content-center text-center stack">
      <h1>403 · Access denied</h1>
      <p>Your role does not have permission for this page.</p>
      <Link to="/">Return to dashboard</Link>
    </main>
  )
}
