import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import CartDrawer from "../cart/CartDrawer";
import { useUiStore } from "../../store/uiStore";
import { useEffect } from "react";
import { ScrollProgressBar } from "../ui/ScrollProgressBar";
import { registerGlobalClickSound } from "../../utils/sound";

export default function StoreLayout() {
  const toast = useUiStore((state) => state.toast);
  const clearToast = useUiStore((state) => state.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(clearToast, 2200);
    return () => window.clearTimeout(timeout);
  }, [toast, clearToast]);

  useEffect(() => registerGlobalClickSound(), []);

  return (
    <div className="min-h-screen">
      <ScrollProgressBar />
      <Navbar />
      <Outlet />
      <CartDrawer />
      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[90] -translate-x-1/2 animate-[toast-in_.25s_ease-out] border border-specxy-400/40 bg-[#1F0C36] px-5 py-3 text-sm shadow-[0_10px_35px_rgba(0,0,0,.55)]">
          ✓ {toast}
        </div>
      )}
    </div>
  );
}
