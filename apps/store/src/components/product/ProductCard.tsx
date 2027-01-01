import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Product } from "../../types/product.types";
import { formatPrice } from "../../utils/formatPrice";
import { useCartStore } from "../../store/cartStore";
import { useUiStore } from "../../store/uiStore";

export default function ProductCard({ product }: { product: Product }) {
  const add = useCartStore((state) => state.add);
  const showToast = useUiStore((state) => state.showToast);
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);

  function addProduct() {
    add(product);
    showToast(`${product.name} added to cart`);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 900);
  }

  return (
    <>
    <article
      role="button"
      tabIndex={0}
      onClick={() => setOpen(true)}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setOpen(true); }}
      className="relative cursor-pointer overflow-hidden border border-brand-border bg-[#160826] transition-all duration-300 hover:-translate-y-1 hover:border-specxy-500/60 active:scale-[.99]"
    >
      {product.badge && <span className="absolute right-3 top-3 z-10 bg-specxy-500 px-2 py-1 text-[8px] font-bold">{product.badge}</span>}
      <div className="grid h-44 place-items-center bg-[radial-gradient(circle,rgba(128,0,255,.35),transparent_55%),#12071F]">
        {product.image ? <img src={product.image} alt="" className="h-36 w-36 object-contain" /> : <strong className="font-display text-5xl">{product.name.charAt(0)}</strong>}
      </div>
      <div className="p-5">
        <p className="text-[8px] uppercase tracking-[2px] text-specxy-400">{product.category}</p>
        <h3 className="mt-1 font-display text-xl font-bold">{product.name}</h3>
        {product.purchase_limit && !/no\s*limits?/i.test(product.purchase_limit) && (
          <p className="mt-2 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] text-amber-300">Limit: {product.purchase_limit}</p>
        )}
        <ul className="my-3 min-h-16 text-xs leading-6 text-zinc-400">
          {product.features.slice(0, 3).map((feature) => <li key={feature}>✓ {feature}</li>)}
        </ul>
        <div className="flex items-center justify-between border-t border-brand-border pt-4">
          <strong className="font-display text-xl">{formatPrice(product.price)}</strong>
          <button onClick={(event) => { event.stopPropagation(); addProduct(); }} className={`flex h-9 min-w-20 items-center justify-center gap-2 px-3 text-xs font-bold text-black transition-all duration-200 active:scale-90 ${added ? "bg-emerald-400" : "bg-white"}`}>
            {added ? "Added ✓" : "Add"} {!added && <Plus size={14} />}
          </button>
        </div>
      </div>
    </article>
    {open && (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
        <div className="relative max-h-[90vh] w-full max-w-2xl overflow-auto border border-brand-border bg-[#160826] p-6 md:p-8" onClick={(event) => event.stopPropagation()}>
          <button onClick={() => setOpen(false)} className="absolute left-4 top-4 grid h-9 w-9 place-items-center border border-brand-border bg-black/40" aria-label="Close product details"><X size={18} /></button>
          <div className="grid gap-6 pt-10 md:grid-cols-[220px_1fr] md:pt-4">
            <div className="grid min-h-52 place-items-center bg-[radial-gradient(circle,rgba(128,0,255,.35),transparent_55%),#050308]">
              {product.image && <img src={product.image} alt={product.name} className="h-44 w-44 object-contain" />}
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-[2px] text-specxy-400">{product.category}</p>
              <h2 className="mt-2 font-display text-2xl md:text-3xl">{product.name}</h2>
              <p className="mt-3 text-sm text-zinc-400">{product.description}</p>
              {product.purchase_limit && !/no\s*limits?/i.test(product.purchase_limit) && (
                <p className="mt-3 text-xs text-amber-300">Purchase limit: {product.purchase_limit}</p>
              )}
              <strong className="mt-4 block font-display text-xl">{formatPrice(product.price)}</strong>
            </div>
          </div>
          <div className="mt-6 border-t border-brand-border pt-5">
            <h3 className="font-display text-sm text-specxy-400">WHAT'S INCLUDED</h3>
            <ul className="mt-4 grid gap-2 text-sm text-zinc-300 sm:grid-cols-2">
              {(product.includes ?? product.features).map((item) => <li key={item} className="border border-brand-border bg-white/[0.03] p-3">✓ {item}</li>)}
            </ul>
            <button onClick={() => { addProduct(); setOpen(false); }} className="mt-6 flex h-11 w-full items-center justify-center gap-3 bg-specxy-500 font-bold transition active:scale-[.98]">Add to cart <Plus size={16} /></button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
