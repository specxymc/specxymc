import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export function LoginPage() {
  const [name, setName] = useState("");
  const setUser = useAuthStore((state) => state.setUser);
  const navigate = useNavigate();
  return <main className="mx-auto max-w-md px-5 py-16"><h1 className="font-display text-4xl">Login</h1><input value={name} onChange={(e) => setName(e.target.value)} className="mt-8 h-12 w-full border border-brand-border bg-[#160826] px-4" placeholder="Name" /><button onClick={() => { if (name.trim()) { setUser({ id: "test", name }); navigate("/profile"); } }} className="mt-3 h-12 w-full bg-specxy-500 font-bold">Continue (test)</button></main>;
}

export function RegisterPage() {
  return <main className="mx-auto max-w-md px-5 py-16"><h1 className="font-display text-4xl">Register</h1><p className="mt-5 text-zinc-500">Registration will use the central SPECXY authentication API.</p></main>;
}

export function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-display text-4xl">Profile</h1><p className="mt-5">{user?.name}</p></main>;
}
