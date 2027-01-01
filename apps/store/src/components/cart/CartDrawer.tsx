import { Minus, Plus, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useCartStore } from "../../store/cartStore";
import { useUiStore } from "../../store/uiStore";
import { formatPrice } from "../../utils/formatPrice";

export default function CartDrawer() {
  const open = useUiStore((state) => state.cartOpen);
  const setOpen = useUiStore((state) => state.setCartOpen);
  const { items, remove, decrease, add, total } = useCartStore();

  return (
    <>
      {open && <button aria-label="Close cart" className="fixed inset-0 z-40 bg-black/65" onClick={() => setOpen(false)} />}
      <aside className={`fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-[410px] flex-col border-l border-brand-border bg-[#160826] transition-transform ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex h-[76px] items-center justify-between border-b border-brand-border px-6">
          <h2 className="font-display text-xl font-bold">Your cart</h2>
          <button onClick={() => setOpen(false)} aria-label="Close cart"><X /></button>
        </div>
        <div className="flex-1 overflow-auto p-6">
          {!items.length && <p className="mt-12 text-center text-sm text-zinc-500">Your cart is empty</p>}
          {items.map((item) => (
            <div key={item.product.id} className="flex items-center gap-3 border-b border-brand-border py-4 text-sm">
              <div className="flex-1"><b>{item.product.name}</b>{item.quantity > 1 && <small className="ml-2 text-zinc-500">× {item.quantity}</small>}</div>
              <div className="flex items-center gap-2">
                <button onClick={() => decrease(item.product.id)} className="grid h-7 w-7 place-items-center border border-brand-border" aria-label={`Decrease ${item.product.name}`}><Minus size={13} /></button>
                <strong>{formatPrice(item.product.price * item.quantity)}</strong>
                <button onClick={() => add(item.product)} className="grid h-7 w-7 place-items-center border border-brand-border" aria-label={`Increase ${item.product.name}`}><Plus size={13} /></button>
              </div>
              <button onClick={() => remove(item.product.id)} className="text-zinc-500" aria-label={`Remove ${item.product.name}`}><X size={16} /></button>
            </div>
          ))}
        </div>
        <div className="border-t border-brand-border p-6">
          <div className="mb-4 flex justify-between"><span>Total</span><strong className="font-display text-2xl">{formatPrice(total)}</strong></div>
          <Link onClick={() => setOpen(false)} to="/checkout" className="grid h-12 place-items-center bg-specxy-500 font-bold">Checkout →</Link>
          <p className="mt-3 text-center text-[9px] text-zinc-500">Test storefront · no real payment</p>
        </div>
      </aside>
    </>
  );
}
