import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { fetchProduct } from "../features/products/product.service";
import { useCartStore } from "../store/cartStore";
import { formatPrice } from "../utils/formatPrice";
import type { Product } from "../types/product.types";

export default function ProductPage() {
  const { productId } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const add = useCartStore((state) => state.add);

  useEffect(() => {
    if (!productId) return;
    fetchProduct(productId).then(setProduct).finally(() => setLoading(false));
  }, [productId]);

  if (loading) return <div className="grid min-h-[60vh] place-items-center">Loading item...</div>;
  if (!product) return <div className="grid min-h-[60vh] place-items-center"><div>Product not found · <Link className="text-specxy-400" to="/">Back to store</Link></div></div>;
  return (
    <main className="mx-auto max-w-5xl px-5 py-16">
      <Link to="/" className="text-sm text-zinc-500">← Back to store</Link>
      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <div className="grid h-[420px] place-items-center border border-brand-border bg-[radial-gradient(circle,rgba(128,0,255,.35),transparent_55%),#12071F]">{product.image ? <img src={product.image} alt={product.name} className="h-72 w-72 object-contain" /> : <strong className="font-display text-9xl">{product.name.charAt(0)}</strong>}</div>
        <div><p className="text-xs tracking-[2px] text-specxy-400">{product.category}</p><h1 className="my-3 font-display text-5xl font-bold">{product.name}</h1><p className="text-zinc-400">{product.description}</p><ul className="my-6 space-y-2 text-sm text-zinc-300">{product.features.map((feature) => <li key={feature}>✓ {feature}</li>)}</ul><strong className="block font-display text-3xl">{formatPrice(product.price)}</strong><button onClick={() => add(product)} className="mt-6 h-12 w-full bg-specxy-500 font-bold">Add to cart</button></div>
      </div>
    </main>
  );
}
