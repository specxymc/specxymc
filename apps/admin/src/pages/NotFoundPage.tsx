import { Link } from 'react-router-dom'
export function NotFoundPage() {
  return (
    <main className="min-h-screen grid place-content-center text-center stack">
      <h1>404 · Page not found</h1>
      <p>This address does not exist.</p>
      <Link to="/">Return to dashboard</Link>
    </main>
  )
}
