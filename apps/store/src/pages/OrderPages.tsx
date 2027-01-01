import { Link } from "react-router-dom";

export function OrderSuccessPage() {
  return <main className="grid min-h-[60vh] place-items-center text-center"><div><p className="text-sm text-emerald-400">TEST PAYMENT SUCCESSFUL</p><h1 className="my-3 font-display text-4xl">Order complete</h1><p className="text-zinc-500">No real charge or in-game delivery occurred.</p><Link className="mt-6 inline-block bg-specxy-500 px-5 py-3 text-sm font-bold" to="/">Return to store</Link></div></main>;
}

export function OrderFailedPage() {
  return <main className="grid min-h-[60vh] place-items-center text-center"><div><h1 className="font-display text-4xl">Payment failed</h1><div className="mt-5 flex justify-center gap-5"><Link className="text-specxy-400" to="/checkout">Try again</Link><Link className="text-white" to="/">Back to shop</Link></div></div></main>;
}

export function MyOrdersPage() {
  return <main className="mx-auto max-w-4xl px-5 py-16"><h1 className="font-display text-4xl">My orders</h1><p className="mt-5 text-zinc-500">No test orders found.</p></main>;
}

export function OrderDetailsPage() {
  return <main className="mx-auto max-w-4xl px-5 py-16"><h1 className="font-display text-4xl">Order details</h1></main>;
}
