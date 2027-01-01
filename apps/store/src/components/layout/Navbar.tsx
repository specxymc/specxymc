import { useEffect, useState } from "react";
import { Menu, ShoppingCart, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useCartStore } from "../../store/cartStore";
import { useUiStore } from "../../store/uiStore";
import { getHomeServerUrl } from "../../utils/constants";

export default function Navbar() {
  const count = useCartStore((state) => state.items.reduce((sum, item) => sum + item.quantity, 0));
  const setCartOpen = useUiStore((state) => state.setCartOpen);
  const [playersOnline, setPlayersOnline] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const homeServerUrl = getHomeServerUrl();

  useEffect(() => {
    let active = true;
    fetch("https://api.mcsrvstat.us/3/mc.specxy.net")
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data) => {
        if (active && typeof data.players?.online === "number") setPlayersOnline(data.players.online);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-[#07040c]/78 backdrop-blur-[22px]">
      <nav aria-label="Primary navigation" className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" onClick={() => setMobileOpen(false)} className="group flex items-center gap-3 rounded-lg">
          <div className="relative h-10 w-10 overflow-hidden rounded-xl border border-[#B026FF]/40 bg-[#050308] shadow-[0_0_20px_rgba(128,0,255,.35)] transition-transform duration-300 group-hover:scale-105">
            <img src="/assets/images/specxy.jpg" alt="SPECXY MC logo" className="h-full w-full object-cover" />
          </div>
          <span className="font-minecraft text-sm tracking-wider text-white sm:text-base">SPECXY <span className="text-[#DCA5FF]">MC</span></span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          <li><a href={homeServerUrl} className="group relative rounded-lg px-4 py-2 text-sm font-medium text-[#C9B8DC] hover:text-white">Home<span className="absolute inset-x-4 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#8000FF] to-[#DCA5FF] transition-transform group-hover:scale-x-100" /></a></li>
          <li><Link to="/#" className="group relative rounded-lg px-4 py-2 text-sm font-medium text-[#C9B8DC] hover:text-white">Store<span className="absolute inset-x-4 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#8000FF] to-[#DCA5FF] transition-transform group-hover:scale-x-100" /></Link></li>
          <li><Link to="/#products" className="group relative rounded-lg px-4 py-2 text-sm font-medium text-[#C9B8DC] hover:text-white">Products<span className="absolute inset-x-4 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#8000FF] to-[#DCA5FF] transition-transform group-hover:scale-x-100" /></Link></li>
          <li><Link to="/#support" className="group relative rounded-lg px-4 py-2 text-sm font-medium text-[#C9B8DC] hover:text-white">Support<span className="absolute inset-x-4 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#8000FF] to-[#DCA5FF] transition-transform group-hover:scale-x-100" /></Link></li>
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          <button onClick={() => setCartOpen(true)} className="relative grid h-10 w-12 place-items-center rounded-xl border border-[#8000FF]/35 bg-[#160826]/80" aria-label="Open cart">
            <ShoppingCart size={18} />
            <span key={count} className="absolute -right-1 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-specxy-500 px-1 text-[10px] animate-[cart-pop_.28s_ease-out]">{count}</span>
          </button>
          <div className="flex h-10 cursor-default items-center gap-2 rounded-xl border border-[#8000FF]/35 bg-[#160826]/80 px-3 text-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {playersOnline === null ? "—" : playersOnline} online
          </div>
        </div>

        <button type="button" onClick={() => setMobileOpen((open) => !open)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#8000FF]/35 bg-[#160826]/80 md:hidden" aria-label="Toggle navigation">
          {mobileOpen ? <X /> : <Menu />}
        </button>
      </nav>
      {mobileOpen && (
        <div className="border-t border-[#8000FF]/20 bg-[#050308]/95 px-4 pb-5 pt-3 md:hidden">
          <a onClick={() => setMobileOpen(false)} href={homeServerUrl} className="block rounded-xl px-4 py-3 text-sm text-[#C9B8DC]">Home</a>
          <Link onClick={() => setMobileOpen(false)} to="/#store" className="block rounded-xl px-4 py-3 text-sm text-[#C9B8DC]">Store</Link>
          <Link onClick={() => setMobileOpen(false)} to="/#products" className="block rounded-xl px-4 py-3 text-sm text-[#C9B8DC]">Products</Link>
          <Link onClick={() => setMobileOpen(false)} to="/#support" className="block rounded-xl px-4 py-3 text-sm text-[#C9B8DC]">Support</Link>
        </div>
      )}
    </header>
  );
}
