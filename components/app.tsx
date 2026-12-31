"use client";
import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Board, type Hello, type Smell, type Values } from "@/lib/device";
import { cloud, device, emptyProject, local, type Project, type Store } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Draft, Experiment, LightReading, ServiceStatus } from "@/types";

export const blank = (): Draft => ({ kind: "test", food: "", notes: "", truth: {} });
export interface Zero { white?: LightReading; empty?: LightReading }
export interface Live { smell?: Smell; values: Record<string, Values["values"]>; at?: string }
interface App {
  ready: boolean; user: User | null; store: Store; all: Experiment[]; project: Project; status: ServiceStatus | null;
  draft: Draft; change: (p: Partial<Draft>) => void; clear: () => void;
  save: (e: Experiment) => Promise<void>; saveMany: (e: Experiment[]) => Promise<void>; remove: (id: string) => Promise<void>; saveProject: (p: Project) => Promise<void>; reload: () => Promise<void>;
  board: Board | null; hello: Hello | null; live: Live; connect: (how: "bluetooth" | "usb") => Promise<void>; disconnect: () => Promise<void>; refresh: () => Promise<void>;
  zero: Zero; setZero: (z: Zero) => void; say: (m: string, bad?: boolean) => void;
}
const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;
const words = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
export { words };

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(path, init); } catch { throw new Error("No internet right now. Check your connection and try again."); }
  const j = await r.json().catch(() => null) as (T & { error?: string }) | null;
  if (!r.ok || !j) throw new Error(j?.error ?? "The website had a problem. Try again.");
  return j;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false), [user, setUser] = useState<User | null>(null), [all, setAll] = useState<Experiment[]>([]), [project, setProject] = useState(emptyProject), [status, setStatus] = useState<ServiceStatus | null>(null);
  const [draft, setDraft] = useState<Draft>(blank), [zero, putZero] = useState<Zero>({}), [toast, setToast] = useState<{ m: string; bad?: boolean; n: number } | null>(null);
  const [board, setBoard] = useState<Board | null>(null), [hello, setHello] = useState<Hello | null>(null), [live, setLive] = useState<Live>({ values: {} });
  const loaded = useRef(false), store = useMemo(() => (user ? cloud(user.id) : device), [user]);
  const say = useCallback((m: string, bad?: boolean) => setToast({ m, bad, n: Date.now() }), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.bad ? 8000 : 4000); return () => clearTimeout(t); }, [toast]);

  useEffect(() => {
    void api<ServiceStatus>("/api/status").then(setStatus).catch(() => {});
    void Promise.all([local.get<Draft>("draft"), local.get<Zero>("zero")]).then(([d, z]) => { if (d) setDraft(d); if (z) putZero(z); }).catch(() => {}).finally(() => { loaded.current = true; });
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_, s) => setUser(u => (u?.id === s?.user.id ? u : s?.user ?? null)));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (loaded.current) void local.set("draft", draft).catch(() => {}); }, [draft]);

  const reload = useCallback(async () => { try { const [e, p] = await Promise.all([store.list(), store.project()]); setAll(e); setProject(p); } catch (e) { say(words(e), true); } setReady(true); }, [store, say]);
  useEffect(() => { void reload(); }, [reload]);

  const saveMany = useCallback(async (list: Experiment[]) => { for (const e of list) await store.save(e); setAll(a => [...list, ...a.filter(x => !list.some(l => l.id === x.id))].sort((x, y) => y.createdAt.localeCompare(x.createdAt))); }, [store]);
  const attach = async (b: Board) => {
    b.onPush = m => setLive(l => (m.type === "smell" ? { ...l, smell: m, at: new Date().toISOString() } : { ...l, values: { ...l.values, [m.sensor]: m.values }, at: new Date().toISOString() }));
    b.onClose = () => { setBoard(null); setHello(null); setLive({ values: {} }); say("The sensor box disconnected.", true); };
    setBoard(b); setHello(b.hello); say(`Connected to ${b.hello?.name ?? "the sensor box"} by ${b.how}.`);
  };
  const app: App = {
    ready, user, store, all, project, status, draft, zero, board, hello, live, say, reload, saveMany,
    change: p => setDraft(d => ({ ...d, ...p })), clear: () => setDraft(blank()),
    save: e => saveMany([e]), remove: async id => { await store.remove(id); setAll(a => a.filter(x => x.id !== id)); },
    saveProject: async p => { setProject(p); await store.saveProject(p); },
    connect: async how => { try { await attach(how === "usb" ? await Board.usb() : await Board.bluetooth()); } catch (e) { if (e instanceof DOMException && e.name === "NotFoundError") return; say(e instanceof DOMException ? "It didn't connect. Make sure the box is plugged in and close to you, and not open in another tab." : words(e), true); } },
    disconnect: async () => { if (board) { board.onClose = () => {}; await board.close(); setBoard(null); setHello(null); setLive({ values: {} }); } },
    refresh: async () => { if (board) { try { setHello({ ...(await board.refresh()) }); } catch (e) { say(words(e), true); } } },
    setZero: z => { putZero(z); void local.set("zero", z).catch(() => {}); },
  };
  return <Ctx value={app}>{children}
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 grid justify-items-center lg:bottom-8">{toast && <p key={toast.n} role={toast.bad ? "alert" : "status"} className={`pointer-events-auto max-w-md rounded-xl px-5 py-3 font-medium shadow-lg ${toast.bad ? "bg-bad text-white" : "bg-deep text-white"}`}>{toast.m}</p>}</div>
  </Ctx>;
}
