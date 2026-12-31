"use client";
import { Check, CloudUpload, Download, Minus } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp, words } from "@/components/app";
import { Button, Card, Field, Note, Title } from "@/components/ui";
import { download } from "@/lib/download";
import { oldExperiments } from "@/lib/legacy";
import { device, local } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Experiment } from "@/types";

function Account() {
  const { user, say } = useApp(), [email, setEmail] = useState(""), [pass, setPass] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  if (!supabase) return <Card><h2 className="text-xl font-bold">Cloud account</h2><p>The cloud isn&apos;t set up yet. Everything saves on this device.</p></Card>;
  const sb = supabase;
  if (user) return <Card><h2 className="text-xl font-bold">Cloud account</h2><p>Signed in as <b className="break-all">{user.email}</b>. Experiments and photos save to your private cloud.</p><div><Button onClick={() => void sb.auth.signOut().then(() => say("Signed out."))}>Sign out</Button></div></Card>;
  const go = async (make: boolean) => {
    setBusy(true); setMsg(null);
    const { data, error } = make ? await sb.auth.signUp({ email: email.trim(), password: pass, options: { emailRedirectTo: `${location.origin}/settings` } }) : await sb.auth.signInWithPassword({ email: email.trim(), password: pass });
    setBusy(false);
    if (error) setMsg({ bad: true, t: error.code === "email_not_confirmed" ? "Open the link in the email we sent you first, then sign in." : error.code === "invalid_credentials" ? "That email and password don't match an account." : error.code === "weak_password" ? "Use a longer password." : error.status === 429 ? "Too many tries. Wait an hour, then try again." : error.message });
    else if (!data.session) setMsg({ t: "Check your email and open the link. Then come back here and sign in." }); else { setPass(""); say("Signed in."); }
  };
  return <Card><h2 className="text-xl font-bold">Cloud account</h2><p className="text-soft">Optional. Sign in to save experiments online and open them on any device.</p>
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); void go(false); }}><Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /><Field id="pass" label="Password" type="password" autoComplete="current-password" minLength={8} required hint="At least 8 characters" value={pass} onChange={e => setPass(e.target.value)} />
      <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" look="main" disabled={busy || !email || pass.length < 8}>Sign in</Button><Button disabled={busy || !email.includes("@") || pass.length < 8} onClick={() => void go(true)}>Make an account</Button></div></form>{msg && <Note bad={msg.bad}>{msg.t}</Note>}</Card>;
}
export default function Settings() {
  const { status, store, all, saveMany, say } = useApp(), [here, setHere] = useState<Experiment[]>([]), [older, setOlder] = useState<Experiment[]>([]), [busy, setBusy] = useState(false);
  useEffect(() => { void device.list().then(setHere).catch(() => {}); void Promise.all([oldExperiments(), local.get<boolean>("old-done")]).then(([o, done]) => { if (!done) setOlder(o); }).catch(() => {}); }, [all]);
  const up = here.filter(h => !all.some(a => a.id === h.id)), run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { say(words(e), true); } setBusy(false); };
  const services: [string, boolean | undefined, string, string][] = [["Vision AI", status?.vision, `Ready, using ${status?.visionModel}`, "Not set up yet. Add GEMINI_API_KEY in Vercel. FoodGuard's own photo AI works without it."], ["Open Food Facts", true, "Ready. No key needed.", ""], ["USDA FoodData Central", status?.usdaKey, "Ready, with your own key.", "Works on the shared demo key, about 30 lookups an hour. Add USDA_API_KEY in Vercel for more."], ["FDA recalls", true, "Ready. No key needed.", ""], ["Supabase cloud", !!supabase, "Ready.", "Not set up."]];
  return <>
    <Title over="Your setup" sub="Your account, your data, and which services are working.">Settings</Title>
    <Account />
    <Card><h2 className="text-xl font-bold">Your data</h2><p>{all.length} experiment{all.length === 1 ? "" : "s"} {store.where === "cloud" ? "in the cloud." : "on this device. Clearing the browser's data deletes them, so keep a backup."}</p>
      <div className="flex flex-wrap gap-2"><Button disabled={!all.length} onClick={() => download("foodguard-backup.json", JSON.stringify(all), "application/json")}><Download size={18} aria-hidden />Download a backup</Button>
        {store.where === "cloud" && up.length > 0 && <Button look="main" disabled={busy} onClick={() => void run(async () => { await saveMany(up); say(`Copied ${up.length} to the cloud.`); })}><CloudUpload size={18} aria-hidden />{busy ? "Copying" : `Copy ${up.length} from this device to the cloud`}</Button>}
        {older.length > 0 && <Button disabled={busy} onClick={() => void run(async () => { await saveMany(older); await local.set("old-done", true); setOlder([]); say(`Added ${older.length} from the old website.`); })}>Add {older.length} from the old website</Button>}</div></Card>
    <Card><h2 className="text-xl font-bold">Services</h2><ul className="grid gap-3">{services.map(([n, ok, yes, no]) => <li key={n} className="flex gap-3">{ok ? <Check size={20} aria-hidden className="mt-0.5 shrink-0 text-brand" /> : <Minus size={20} aria-hidden className="mt-0.5 shrink-0 text-soft" />}<p><b>{n}.</b> <span className="text-soft">{ok == null ? "Checking" : ok ? yes : no}</span></p></li>)}</ul></Card>
    <Card><h2 className="text-xl font-bold">For the science fair</h2><p>AI tools (ChatGPT and Claude) wrote this website and the first version of the sensor program. Say that in the project report, along with what you did yourself. FoodGuard&apos;s photo AI starts from MobileNet, a network made by Google.</p></Card>
  </>;
}
