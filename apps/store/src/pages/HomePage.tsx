import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Copy, Gift } from "lucide-react";
import { Link } from "react-router-dom";
import ProductCard from "../components/product/ProductCard";
import { fetchProducts } from "../features/products/product.service";
import { useAuthStore } from "../store/authStore";
import type { Product } from "../types/product.types";
import { getHomeServerUrl } from "../utils/constants";

export default function HomePage() {
  const [category, setCategory] = useState("All");
  const [edition, setEdition] = useState<"Java" | "Bedrock">("Java");
  const [username, setUsername] = useState("");
  const [resolvedUsername, setResolvedUsername] = useState("");
  const [skinState, setSkinState] = useState<"idle" | "loading" | "found" | "error">("idle");
  const [giftThis, setGiftThis] = useState(false);
  const [giftRecipient, setGiftRecipient] = useState("");
  const [giftRecipientEdition, setGiftRecipientEdition] = useState<"Java" | "Bedrock">("Java");
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [videoError, setVideoError] = useState(false);
  const [backgroundShade, setBackgroundShade] = useState(0.46);
  const heroRef = useRef<HTMLElement>(null);
  const [serverCopied, setServerCopied] = useState(false);
  const [serverStatus, setServerStatus] = useState<"loading" | "online" | "offline">("loading");
  const [playersOnline, setPlayersOnline] = useState<number | null>(null);
  const [productsFromDb, setProductsFromDb] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const setUser = useAuthStore((state) => state.setUser);
  const homeServerUrl = getHomeServerUrl();

  const products = useMemo(
    () => category === "All" ? productsFromDb : productsFromDb.filter((product) => product.category === category),
    [category, productsFromDb]
  );
  const categories = ["All", "Ranks", "Keys", "Game Items"];

  useEffect(() => {
    const updateShade = () => {
      const heroHeight = heroRef.current?.offsetHeight || window.innerHeight;
      const progress = Math.min(1, Math.max(0, window.scrollY / heroHeight));
      setBackgroundShade(0.46 + progress * 0.32);
    };
    updateShade();
    window.addEventListener("scroll", updateShade, { passive: true });
    window.addEventListener("resize", updateShade);
    return () => {
      window.removeEventListener("scroll", updateShade);
      window.removeEventListener("resize", updateShade);
    };
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("https://api.mcsrvstat.us/3/mc.specxy.net")
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data) => {
        if (!active) return;
        setServerStatus(data.online ? "online" : "offline");
        setPlayersOnline(typeof data.players?.online === "number" ? data.players.online : null);
      })
      .catch(() => { if (active) setServerStatus("offline"); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((items) => { if (active) setProductsFromDb(items); })
      .catch(() => { if (active) setProductsError("Could not load store items."); })
      .finally(() => { if (active) setProductsLoading(false); });
    return () => { active = false; };
  }, []);

  async function fetchPlayerSkin(input = username.trim()) {
    if (!input) return;
    setSkinState("loading");
    if (edition === "Bedrock") {
      setResolvedUsername(input);
      setSkinState("found");
      setUser({ id: "bedrock-" + input, name: input, minecraftUsername: input, edition: "Bedrock", giftThis, giftRecipient, giftRecipientEdition });
      return;
    }
    try {
      const response = await fetch(`https://playerdb.co/api/player/minecraft/${encodeURIComponent(input)}`);
      if (!response.ok) throw new Error("Player lookup failed");
      const data = await response.json();
      if (!data.success || !data.data?.player?.username) throw new Error("Player not found");
      const name = data.data.player.username;
      setResolvedUsername(name);
      setSkinState("found");
      setUser({ id: data.data.player.id ?? name, name, minecraftUsername: name, edition: "Java", giftThis, giftRecipient, giftRecipientEdition });
    } catch {
      setResolvedUsername(input);
      setSkinState("error");
    }
  }

  useEffect(() => {
    if (!username.trim()) {
      setResolvedUsername("");
      setSkinState("idle");
      setUser(null);
      return;
    }
    if (edition === "Bedrock") {
      setResolvedUsername(username.trim());
      setSkinState("found");
      setUser({ id: "bedrock-" + username.trim(), name: username.trim(), minecraftUsername: username.trim(), edition: "Bedrock", giftThis, giftRecipient, giftRecipientEdition });
      return;
    }
    const timeout = window.setTimeout(() => void fetchPlayerSkin(username.trim()), 500);
    return () => window.clearTimeout(timeout);
  }, [username, edition, giftThis, giftRecipient, giftRecipientEdition]);

  async function copyIp() {
    const address = "mc.specxy.net";
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = address;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setServerCopied(true);
    window.setTimeout(() => setServerCopied(false), 2000);
  }

  const displayName = resolvedUsername || username;
  const skinUsername = resolvedUsername || username;

  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050308]">
        {!videoError ? (
          <video
            key={isMobile ? "mobile" : "desktop"}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            poster="/assets/images/starting-background.png"
            onError={() => setVideoError(true)}
            className="h-[112%] w-full object-cover object-center opacity-70"
          >
            <source src={isMobile ? "/assets/videos/hero-mobile.mp4" : "/assets/videos/hero-desktop.mp4"} type="video/mp4" />
          </video>
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top,_rgba(128,0,255,.28)_0%,_#090510_55%,_#050308_100%)]" />
        )}
        <div className="absolute inset-0 bg-[#050308] transition-opacity duration-100" style={{ opacity: backgroundShade }} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(128,0,255,.12)_0%,transparent_62%)]" />
      </div>
      <main className="relative z-10">
      <section ref={heroRef} id="home" className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 pb-16 pt-24 md:px-[9%]">
        <div aria-hidden="true" className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-[#8000FF]/20 blur-[120px] animate-[orb-one_8s_ease-in-out_infinite]" />
        <div aria-hidden="true" className="absolute -right-24 bottom-1/4 h-80 w-80 rounded-full bg-[#B026FF]/15 blur-[130px] animate-[orb-two_9s_ease-in-out_infinite]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,rgba(128,0,255,.08),transparent_28%)]" />
        <div className="absolute inset-0 opacity-[.08] [background-image:linear-gradient(rgba(255,255,255,.2)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.2)_1px,transparent_1px)] [background-size:64px_64px]" />
        <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center text-center animate-[hero-enter_.65s_cubic-bezier(.22,1,.36,1)_both]">
          <div className="mb-6 rounded-3xl border border-white/20 bg-white/[0.06] p-1.5 backdrop-blur-xl shadow-[0_0_55px_rgba(176,38,255,.45),inset_0_1px_0_rgba(255,255,255,.35)]">
            <img src="/assets/images/specxy.jpg" alt="SPECXY MC official emblem" className="mx-auto h-28 w-28 rounded-2xl object-cover sm:h-36 sm:w-36" />
          </div>
          <p className="font-minecraft text-[11px] tracking-[3px] text-[#DCA5FF]">SPECXY NETWORK · JAVA & BEDROCK</p>
          <h1 className="mt-5 font-minecraft text-3xl leading-tight tracking-wide text-white sm:text-5xl lg:text-6xl">
            ENTER THE WORLD OF <span className="text-[#DCA5FF]">SPECXY</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#D8CBE8] sm:text-lg md:text-xl">Explore the Store and collect ranks, crates and cosmetics for the SPECXY community.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#store" className="flex h-12 items-center gap-3 rounded-[3px] border-2 border-[#050308] bg-specxy-500 px-7 font-minecraft text-xs tracking-wider text-white">
              OPEN STORE <ArrowRight size={16} />
            </a>
            <button onClick={copyIp} className="flex h-12 items-center gap-2 rounded-[3px] border-2 border-[#8000FF]/50 bg-[#160826]/80 px-7 font-minecraft text-xs tracking-wider text-[#DCA5FF]">
              {serverCopied ? <span className="text-emerald-300">✓ COPIED</span> : <><Copy size={15} /> COPY mc.specxy.net</>}
            </button>
          </div>
        </div>
      </section>

      <section className="flex h-16 items-center justify-center gap-8 border-y border-brand-border bg-[#090410] font-display text-[10px] md:gap-16 md:text-xs">
        <div>
          <span className={`mr-2 inline-inline-block h-2 w-2 rounded-full ${serverStatus === "online" ? "bg-emerald-400" : "bg-amber-400"}`} />
          Server {serverStatus} {playersOnline !== null && <b className="ml-3 text-emerald-400">{playersOnline}</b>}
        </div>
        <div className="hidden border-l border-brand-border pl-8 md:block">mc.specxy.net <small className="ml-2 font-sans text-zinc-500">Java & Bedrock</small></div>
      </section>

      <section id="store" className="mx-auto grid max-w-[1320px] gap-9 px-5 py-14 lg:grid-cols-[220px_1fr]">
        <aside className="h-fit border border-brand-border bg-[#160826] p-4 lg:sticky lg:top-[95px]">
          <p className="mb-4 text-[9px] tracking-[2px] text-zinc-500">PLAYER ACCOUNT</p>
          {giftThis ? (
            <div className="grid h-40 grid-cols-[1fr_36px_1fr] items-center gap-1 overflow-hidden bg-[radial-gradient(circle,#2E1547,transparent_65%)]">
              <div className="text-center">
                {edition === "Java" ? <img src={username ? `https://mc-heads.net/body/${encodeURIComponent(skinUsername)}/120` : "/assets/images/steve.png"} alt={username ? `${displayName} character` : "Steve character"} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/assets/images/steve.png"; }} className="mx-auto h-36" /> : <div className="font-display text-xs text-specxy-400">{username}</div>}
              </div>
              <Gift size={28} className="mx-auto text-specxy-400" />
              <div className="text-center">
                {giftRecipientEdition === "Java" ? <img src={giftRecipient ? `https://mc-heads.net/body/${encodeURIComponent(giftRecipient)}/120` : "/assets/images/steve.png"} alt={giftRecipient ? `${giftRecipient} character` : "Steve character"} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/assets/images/steve.png"; }} className="mx-auto h-36" /> : <div className="font-display text-xs text-specxy-400">{giftRecipient}</div>}
              </div>
            </div>
          ) : (
            <div className="grid h-40 place-items-center overflow-hidden bg-[radial-gradient(circle,#2E1547,transparent_65%)]">
              {edition === "Java" ? (
                <img src={username ? `https://mc-heads.net/body/${encodeURIComponent(skinUsername)}/120` : "/assets/images/steve.png"} alt={username ? `${displayName} Minecraft skin` : "Steve character"} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/assets/images/steve.png"; }} className="h-36" />
              ) : (
                username ? <div className="font-display text-sm text-specxy-400">{username}</div> : null
              )}
            </div>
          )}
          {displayName && <h2 className="mt-2 text-center font-display text-sm">{displayName.toUpperCase()}</h2>}
          {username && (
            <p className="mb-4 text-center text-[11px] text-zinc-500">
              {skinState === "loading" ? "Looking up player..." : skinState === "found" ? `${edition} player confirmed` : ""}
            </p>
          )}

          <label htmlFor="minecraft-username" className="mb-2 block text-[10px] uppercase tracking-wider text-zinc-500">Minecraft username</label>
          <div className="grid grid-cols-[minmax(0,1fr)_45px_45px] gap-1">
            <input
              id="minecraft-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              maxLength={edition === "Java" ? 16 : 32}
              className="h-9 min-w-0 border border-brand-border bg-[#050308] px-3 text-sm outline-none focus:border-specxy-500"
              placeholder="Your IGN"
            />
            {(["Java", "Bedrock"] as const).map((item) => (
              <button key={item} onClick={() => setEdition(item)} title={item} className={`h-9 px-1 text-[8px] ${edition === item ? "bg-specxy-500 text-white" : "border border-brand-border text-zinc-400"}`}>{item === "Java" ? "JAVA" : "BE"}</button>
            ))}
          </div>
          {username && <button onClick={() => { setUsername(""); setResolvedUsername(""); setUser(null); }} className="mt-2 w-full text-[11px] text-zinc-500">Logout</button>}

          <label className="mt-4 flex h-10 w-full items-center gap-2 border border-brand-border px-3 text-xs text-zinc-300">
            <input type="checkbox" checked={giftThis} onChange={(event) => setGiftThis(event.target.checked)} />
            <Gift size={14} /> Gift this
          </label>
          {giftThis && (
            <>
              <label htmlFor="gift-recipient" className="mb-2 mt-3 block text-[10px] uppercase tracking-wider text-zinc-500">Gift recipient</label>
              <div className="grid grid-cols-[minmax(0,1fr)_45px_45px] gap-1">
                <input
                  id="gift-recipient"
                  value={giftRecipient}
                  onChange={(event) => setGiftRecipient(event.target.value)}
                  maxLength={giftRecipientEdition === "Java" ? 16 : 32}
                  className="h-9 min-w-0 border border-brand-border bg-[#050308] px-3 text-sm"
                  placeholder="Recipient IGN"
                />
                {(["Java", "Bedrock"] as const).map((item) => (
                  <button key={item} onClick={() => setGiftRecipientEdition(item)} title={item} className={`h-9 px-1 text-[8px] ${giftRecipientEdition === item ? "bg-specxy-500 text-white" : "border border-brand-border text-zinc-400"}`}>{item === "Java" ? "JAVA" : "BE"}</button>
                ))}
              </div>
            </>
          )}
        </aside>

        <div>
          <div id="products" className="mb-6 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="font-display text-[11px] font-bold tracking-[3px] text-specxy-400">POPULAR ITEMS</p>
              <h2 className="mt-2 font-display text-3xl">Choose your power</h2>
            </div>
            <div className="flex flex-wrap gap-1">
              {categories.map((item) => (
                <button key={item} onClick={() => setCategory(item)} className={`h-8 px-3 text-[11px] ${category === item ? "bg-white text-black" : "border border-brand-border text-zinc-400"}`}>{item}</button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {productsLoading && <p className="text-sm text-zinc-500">Loading store items...</p>}
            {!productsLoading && productsError && <p className="text-sm text-red-400">{productsError}</p>}
            {!productsLoading && !productsError && products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </div>
      </section>
      <section id="support" className="border-t border-[#2E1547]/70 bg-[#050308]/75 px-5 py-16 backdrop-blur-xl">
        <div className="mx-auto max-w-5xl text-center">
          <p className="font-minecraft text-[11px] tracking-[3px] text-[#DCA5FF]">STORE SUPPORT</p>
          <h2 className="mt-4 font-minecraft text-3xl text-white">Need help with your order?</h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#C9B8DC]">
            For missing deliveries, payment issues, gifts, or wrong Minecraft names, contact the SPECXY support team.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <a href="https://discord.gg/mEGt8c4Kj" target="_blank" rel="noreferrer" className="crystal-button-primary inline-flex h-12 items-center rounded-[3px] px-6 font-minecraft text-xs tracking-wider text-white">JOIN DISCORD</a>
            <Link to="/terms" className="inline-flex h-12 items-center rounded-[3px] border-2 border-[#8000FF]/50 bg-[#160826]/80 px-6 font-minecraft text-xs tracking-wider text-[#DCA5FF]">SUPPORT TERMS</Link>
          </div>
        </div>
      </section>
      <footer className="border-t border-[#2E1547]/70 bg-[#050308]/85 py-12 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:items-start">
            <div>
              <Link to="/#home" className="inline-flex items-center gap-3">
                <img src="/assets/images/logo.jpg" alt="SPECXY MC logo" className="h-10 w-10 rounded-xl border border-[#8000FF]/40 object-cover" />
                <span className="font-minecraft text-base text-white">SPECXY <span className="text-[#DCA5FF]">MC</span></span>
              </Link>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#8E7AA6]">A futuristic purple-crystal Minecraft SMP community built for Java Edition and Bedrock Edition players.</p>
            </div>
            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#DCA5FF]">Navigation</h3>
              <ul className="space-y-2 text-sm text-[#C9B8DC]">
                <li><a href={homeServerUrl}>Home</a></li>
                <li><Link to="/#store">Store</Link></li>
                <li><Link to="/#products">Products</Link></li>
                <li><Link to="/#support">Support</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#DCA5FF]">Community</h3>
              <a href="https://discord.gg/mEGt8c4Kj" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border-2 border-[#8000FF]/50 bg-[#160826]/80 px-4 py-2.5 text-sm font-medium text-white">Join Discord Server</a>
            </div>
          </div>
          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[#2E1547]/70 pt-6 text-center text-xs text-[#8E7AA6] sm:flex-row sm:text-left">
            <p>© 2026 SPECXY MC. All rights reserved.</p>
            <p>Not affiliated with or endorsed by Mojang Studios or Microsoft.</p>
          </div>
        </div>
      </footer>
      </main>
    </div>
  );
}
