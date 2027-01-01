import { Link } from "react-router-dom";

export function TermsPage() {
  return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-display text-4xl">Terms</h1><p className="mt-5 text-zinc-400">Add approved SPECXY SMP terms before production launch.</p></main>;
}

export function PrivacyPage() {
  return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-display text-4xl">Privacy</h1><p className="mt-5 text-zinc-400">Add approved SPECXY SMP privacy policy before production launch.</p></main>;
}

export function SupportPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-4xl">Support</h1>
      <section className="mt-8 border border-brand-border bg-[#160826] p-6">
        <h2 className="font-display text-xl text-specxy-400">2-minute refund policy</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-400">
          Refund requests are eligible only within 2 minutes of successful payment verification.
          After the 2-minute window closes, refunds cannot be self-serviced. Contact support before
          the window expires and provide the Razorpay payment ID and Minecraft IGN.
        </p>
      </section>
    </main>
  );
}

export function NotFoundPage() {
  return <main className="grid min-h-[60vh] place-items-center text-center"><div><h1 className="font-display text-6xl">404</h1><Link className="mt-5 inline-block text-specxy-400" to="/">Back to store</Link></div></main>;
}
