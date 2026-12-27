import { Hourglass } from 'lucide-react'
export function PendingApprovalPage() {
  return (
    <div className="intro">
      <Hourglass className="mx-auto mb-5 text-gold" />
      <h1>Pending owner approval</h1>
      <p>
        Email verified. An owner or manager must approve your account before you can sign in. We’ll
        email you when they decide.
      </p>
    </div>
  )
}
