import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Gift } from "lucide-react";
import { useCartStore } from "../store/cartStore";
import { formatPrice } from "../utils/formatPrice";
import { useAuthStore } from "../store/authStore";
import { API_URL } from "../utils/constants";

export default function CheckoutPage() {
  const { items, total, clear } = useCartStore();
  const [username, setUsername] = useState("");
  const [processing, setProcessing] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [paymentPending, setPaymentPending] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [giftThis, setGiftThis] = useState(Boolean(user?.giftThis));
  const [giftRecipient, setGiftRecipient] = useState(user?.giftRecipient || "");
  const [giftRecipientEdition, setGiftRecipientEdition] = useState<"Java" | "Bedrock">(user?.giftRecipientEdition || "Java");
  const navigate = useNavigate();

  const checkoutName = user?.minecraftUsername || "";
  const checkoutEdition = user?.edition || "Java";
  const [edition, setEdition] = useState<"Java" | "Bedrock">(checkoutEdition);

  useEffect(() => {
    const updateConnection = () => setOffline(!navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    setUsername(user?.minecraftUsername || "");
  }, [checkoutName]);

  useEffect(() => {
    setGiftThis(Boolean(user?.giftThis));
    setGiftRecipient(user?.giftRecipient || "");
    setGiftRecipientEdition(user?.giftRecipientEdition || "Java");
  }, [user?.giftThis, user?.giftRecipient, user?.giftRecipientEdition]);

  function updateCheckoutPlayer() {
    const name = username.trim();
    if (!name) return;
    setUser({ id: `${edition}-${name}`, name, minecraftUsername: name, edition, giftThis, giftRecipient, giftRecipientEdition });
  }

  const purchaserName = username.trim() || checkoutName;
  const purchaserSkin = username.trim()
    ? `https://mc-heads.net/body/${encodeURIComponent(purchaserName)}/220`
    : "/assets/images/steve.png";
  const recipientName = giftRecipient.trim();
  const recipientSkin = recipientName
    ? `https://mc-heads.net/body/${encodeURIComponent(recipientName)}/220`
    : "/assets/images/steve.png";

  if (!items.length) {
    return (
      <main className="mx-auto grid min-h-[65vh] max-w-2xl place-items-center px-5 text-center">
        <div>
          <p className="font-display text-[8px] text-amber-300">TEST CHECKOUT</p>
          <h1 className="mt-4 font-display text-3xl md:text-4xl">No items in your cart</h1>
          <p className="mt-4 text-sm text-zinc-400">Add a store product before opening the payment page.</p>
          <Link to="/" className="mt-7 inline-block bg-specxy-500 px-6 py-3 text-sm font-bold">Back to shop</Link>
        </div>
      </main>
    );
  }

  async function loadRazorpayScript() {
    if (document.querySelector("script[data-razorpay-checkout]")) return;
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.dataset.razorpayCheckout = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
      document.head.appendChild(script);
    });
  }

  async function pay() {
    if (!username.trim() || !items.length) return;
    if (!navigator.onLine) {
      setPaymentPending(true);
      return;
    }
    setProcessing(true);
    setPaymentError("");
    try {
      const baseUrl = API_URL.replace(/\/$/, "");
      const playerResponse = await fetch(`${baseUrl}/players/verify/${encodeURIComponent(username.trim())}`);
      const playerVerification = await playerResponse.json();
      if (!playerResponse.ok) throw new Error(playerVerification.message || "Player verification failed");
      if (giftThis && recipientName) {
        const recipientResponse = await fetch(`${baseUrl}/players/verify/${encodeURIComponent(recipientName)}`);
        if (!recipientResponse.ok) throw new Error("Gift recipient must join the SPECXY server at least once.");
      }
      const limitTarget = giftThis && recipientName ? recipientName : username.trim();
      const limitResponse = await fetch(`${baseUrl}/purchase-limits/check/${encodeURIComponent(limitTarget)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((entry) => ({
            id: entry.product.id,
            quantity: entry.quantity,
          })),
        }),
      });
      const limitCheck = await limitResponse.json();
      if (!limitResponse.ok || !limitCheck.ok)
        throw new Error(limitCheck.message || "Your purchase limit for this item has been reached.");
      await loadRazorpayScript();
      const orderResponse = await fetch(`${baseUrl}/payments/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ign: username.trim(),
          edition,
          giftRecipient: giftThis ? recipientName : null,
          items: items.map((entry) => ({
            id: entry.product.id,
            name: entry.product.name,
            price: entry.product.price,
            quantity: entry.quantity,
          }))
        })
      });
      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.message || "Could not create payment order");
      const RazorpayConstructor = (window as unknown as { Razorpay: new (options: Record<string, unknown>) => { open: () => void } }).Razorpay;
      if (!RazorpayConstructor) throw new Error("Razorpay Checkout did not initialize");
      const checkout = new RazorpayConstructor({
        key: order.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: order.currency,
        name: "SPECXY Store",
        description: "Store purchase",
        order_id: order.orderId,
        prefill: { name: username.trim() },
        handler: async (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            const verifyResponse = await fetch(`${baseUrl}/payments/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpayOrderId: payment.razorpay_order_id,
                razorpayPaymentId: payment.razorpay_payment_id,
                razorpaySignature: payment.razorpay_signature
              })
            });
            const verification = await verifyResponse.json();
            if (!verifyResponse.ok || !verification.verified) throw new Error(verification.message || "Payment verification failed");
            clear();
            navigate("/order/success");
          } catch (error) {
            setPaymentError(error instanceof Error ? error.message : "Payment verification failed");
          } finally {
            setProcessing(false);
          }
        },
        modal: { ondismiss: () => setProcessing(false) }
      });
      checkout.open();
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Payment could not be started");
      setProcessing(false);
    }
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-5 py-12 lg:grid-cols-[220px_1fr_360px]">
      <aside className="h-fit border border-brand-border bg-[#160826] p-5">
        {giftThis ? (
          <>
            <p className="mb-3 text-center text-[9px] uppercase tracking-[2px] text-specxy-400">Gift purchase</p>
            <div className="grid grid-cols-[1fr_44px_1fr] items-center gap-2">
              <div className="text-center">
                <img src={purchaserSkin} alt={`${purchaserName} character`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/assets/images/steve.png"; }} className="mx-auto h-52 object-contain" />
                <p className="mt-2 truncate font-display text-[10px]">{purchaserName}</p>
              </div>
              <div className="grid h-12 w-12 place-items-center rounded-lg border border-specxy-400/50 bg-specxy-500/20 text-specxy-300">
                <Gift size={24} />
              </div>
              <div className="text-center">
                {giftRecipientEdition === "Java" ? (
                  <img src={recipientSkin} alt={recipientName ? `${recipientName} character` : "Steve character"} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/assets/images/steve.png"; }} className="mx-auto h-52 object-contain" />
                ) : (
                  recipientName ? <div className="grid h-52 place-items-center font-display text-xs text-specxy-400">{recipientName}</div> : null
                )}
                {recipientName && <p className="mt-2 truncate font-display text-[10px]">{recipientName}</p>}
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="mb-3 text-[9px] uppercase tracking-[2px] text-specxy-400">{edition} character</p>
            <img src={purchaserSkin} alt={`${purchaserName} Minecraft character`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/assets/images/steve.png"; }} className="mx-auto h-64 object-contain" />
            <p className="mt-3 text-center font-display text-sm">{purchaserName}</p>
          </>
        )}
      </aside>

      <section>
        <h1 className="font-display text-4xl font-bold">Checkout</h1>
        <div className="mb-3 mt-5 inline-block border border-emerald-400/50 bg-emerald-400/10 px-2 py-1 font-display text-[8px] text-emerald-300">RAZORPAY SECURED</div>
        <p className="text-sm text-zinc-500">Payments are securely processed by Razorpay.</p>
        <div className="mt-4 border border-brand-border bg-[#160826] p-4">
          <p className="text-[9px] uppercase tracking-[2px] text-zinc-500">Minecraft player</p>
          <p className="mt-2 font-display text-sm">{purchaserName}</p>
          <p className="mt-1 text-xs text-specxy-400">{edition} Edition</p>
          {giftThis && <p className="mt-3 text-xs text-amber-300">Gift purchase{recipientName ? ` for ${recipientName}` : ""}</p>}
        </div>
        {offline && <p role="alert" className="mt-4 border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">You appear to be offline. Keep this page open and reconnect before continuing.</p>}
        {paymentPending && <p role="status" className="mt-4 border border-specxy-500/40 bg-specxy-500/10 p-3 text-sm">Payment status could not be confirmed because the connection was interrupted. Do not retry; reconnect and verify the order before checking out again.</p>}
        {paymentError && <p role="alert" className="mt-4 border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{paymentError}</p>}
        <label className="mt-5 block text-xs uppercase tracking-wider text-zinc-500">Minecraft username</label>
        <input value={username} onChange={(event) => { setUsername(event.target.value); }} onBlur={updateCheckoutPlayer} className="mt-2 h-12 w-full border border-brand-border bg-[#160826] px-4 outline-none focus:border-specxy-500" placeholder="Your IGN" />
        <label className="mt-4 block text-[10px] uppercase tracking-wider text-zinc-500">Edition</label>
        <div className="mt-2 grid grid-cols-2 border border-brand-border">
          {(["Java", "Bedrock"] as const).map((item) => (
            <button key={item} onClick={() => { setEdition(item); updateCheckoutPlayer(); }} className={`h-10 text-sm ${edition === item ? "bg-specxy-500" : "text-zinc-400"}`}>{item}</button>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={giftThis} onChange={(event) => setGiftThis(event.target.checked)} />
          <Gift size={14} /> Gift this
        </label>
        {giftThis && (
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_45px_45px] gap-1">
            <input value={giftRecipient} onChange={(event) => setGiftRecipient(event.target.value)} onBlur={updateCheckoutPlayer} className="h-10 min-w-0 border border-brand-border bg-[#160826] px-3 text-sm" placeholder="Recipient IGN" />
            {(["Java", "Bedrock"] as const).map((item) => (
              <button key={item} onClick={() => { setGiftRecipientEdition(item); updateCheckoutPlayer(); }} className={`h-10 px-1 text-[8px] ${giftRecipientEdition === item ? "bg-specxy-500" : "border border-brand-border text-zinc-400"}`}>{item === "Java" ? "JAVA" : "BE"}</button>
            ))}
          </div>
        )}
      </section>

      <aside className="h-fit border border-brand-border bg-[#160826] p-6">
        <h2 className="mb-5 font-display text-xl">Order summary</h2>
        {items.map((item) => <div key={item.product.id} className="flex justify-between py-2 text-sm"><span>{item.product.name}</span><b>{formatPrice(item.product.price * item.quantity)}</b></div>)}
        <div className="mt-5 flex justify-between border-t border-brand-border pt-5"><span>Total</span><strong className="font-display text-2xl">{formatPrice(total)}</strong></div>
        <button disabled={!username.trim() || !items.length || processing} onClick={pay} className="mt-6 h-12 w-full bg-specxy-500 font-bold disabled:cursor-not-allowed disabled:opacity-40">{processing ? "Processing..." : "Pay securely"}</button>
        <Link to="/" className="mt-3 block w-full border border-brand-border py-3 text-center text-sm text-zinc-300 transition hover:border-white/30 hover:bg-white/[.03] active:scale-[.99]">Cancel — back to store</Link>
      </aside>
    </main>
  );
}
