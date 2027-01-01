import { Link } from "react-router-dom";
import { useCartStore } from "../store/cartStore";
import { formatPrice } from "../utils/formatPrice";

export default function CartPage() {
  const { items, remove, total } = useCartStore();
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="mb-8 font-display text-4xl font-bold">Your cart</h1>
      {!items.length && <p className="text-zinc-500">Your cart is empty. <Link className="text-specxy-400" to="/">Browse products</Link></p>}
      {items.map((item) => <div key={item.product.id} className="flex items-center border-b border-brand-border py-5"><b className="flex-1">{item.product.name}</b><span className="mr-6">{formatPrice(item.product.price * item.quantity)}</span><button onClick={() => remove(item.product.id)} className="text-zinc-500">Remove</button></div>)}
      {!!items.length && <><div className="mt-6 flex justify-end text-2xl"><strong>{formatPrice(total)}</strong></div><Link to="/checkout" className="mt-5 grid h-12 place-items-center bg-specxy-500 font-bold">Continue to checkout</Link></>}
    </main>
  );
}
