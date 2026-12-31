import type { Experiment } from "@/types";
import { fit } from "./image";
import { supabase } from "./supabase";

export interface Notes { question: string; hypothesis: string; method: string; conclusion: string }
export interface Project { notes: Notes }
export const emptyProject = (): Project => ({ notes: { question: "", hypothesis: "", method: "", conclusion: "" } });
export interface Store {
  where: "device" | "cloud";
  list(): Promise<Experiment[]>;
  save(e: Experiment): Promise<void>;
  remove(id: string): Promise<void>;
  project(): Promise<Project>;
  saveProject(p: Project): Promise<void>;
}

/* ---------- On this device (IndexedDB) ---------- */
let opened: Promise<IDBDatabase> | null = null;
const db = () => (opened ??= new Promise((ok, no) => {
  const r = indexedDB.open("foodguard", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("experiments", { keyPath: "id" }); r.result.createObjectStore("kv"); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { opened = null; no(new Error("This browser won't let FoodGuard save. Turn off private browsing.")); };
}));
async function run<T>(name: "experiments" | "kv", mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(name, mode), r = f(t.objectStore(name));
    t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(new Error(t.error?.name === "QuotaExceededError" ? "This device is out of space. Export your data, then delete old experiments." : "That didn't save. Try again."));
  });
}
export const device: Store = {
  where: "device",
  list: async () => (await run<Experiment[]>("experiments", "readonly", s => s.getAll())).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  save: async e => { await run("experiments", "readwrite", s => s.put(e)); },
  remove: async id => { await run("experiments", "readwrite", s => s.delete(id)); },
  project: async () => (await run<Project | undefined>("kv", "readonly", s => s.get("project"))) ?? emptyProject(),
  saveProject: async p => { await run("kv", "readwrite", s => s.put(p, "project")); },
};
/** Small things that always stay on this device, such as the unsaved experiment. */
export const local = {
  get: <T>(k: string) => run<T | undefined>("kv", "readonly", s => s.get(k)),
  set: (k: string, v: unknown) => run("kv", "readwrite", s => s.put(v, k)),
};

/* ---------- In the cloud (Supabase) ---------- */
async function toJpeg(dataUrl: string): Promise<Blob> {
  const c = fit(await createImageBitmap(await (await fetch(dataUrl)).blob()), 1280);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("That photo couldn't be saved."))), "image/jpeg", 0.8));
}
const check = (e: { message: string } | null) => { if (e) { console.error(e); throw new Error("The cloud didn't save or load that. Check your internet and try again."); } };
export function cloud(userId: string): Store {
  const sb = supabase!;
  return {
    where: "cloud",
    async list() {
      const out: Experiment[] = [];
      for (let from = 0; ; from += 500) {
        const { data, error } = await sb.from("experiments").select("data, photo_path, sample_path").order("created_at", { ascending: false }).range(from, from + 499);
        check(error);
        for (const r of data ?? []) out.push({ ...(r.data as Experiment), photo: r.photo_path ?? undefined, samplePhoto: r.sample_path ?? undefined });
        if ((data?.length ?? 0) < 500) break;
      }
      const paths = out.flatMap(e => [e.photo, e.samplePhoto]).filter((p): p is string => !!p);
      if (paths.length) {                                          // photos are private, so each gets a link that runs out
        const { data } = await sb.storage.from("photos").createSignedUrls(paths, 43_200), urls = new Map(data?.map(d => [d.path, d.signedUrl]));
        for (const e of out) { if (e.photo) e.photo = urls.get(e.photo) || undefined; if (e.samplePhoto) e.samplePhoto = urls.get(e.samplePhoto) || undefined; }
      }
      return out;
    },
    async save(e) {
      const { photo, samplePhoto, ...data } = e;
      const send = async (p: string | undefined, name: string) => {
        if (!p?.startsWith("data:")) return undefined;             // already in the cloud, or no photo
        const path = `${userId}/${name}.jpg`;
        check((await sb.storage.from("photos").upload(path, await toJpeg(p), { contentType: "image/jpeg", upsert: true })).error);
        return path;
      };
      const [photo_path, sample_path] = [await send(photo, e.id), await send(samplePhoto, `${e.id}-sample`)];
      check((await sb.from("experiments").upsert({ id: e.id, created_at: e.createdAt, kind: e.kind, food: e.food, data, ...(photo_path ? { photo_path } : {}), ...(sample_path ? { sample_path } : {}) })).error);
    },
    async remove(id) {
      check((await sb.from("experiments").delete().eq("id", id)).error);
      await sb.storage.from("photos").remove([`${userId}/${id}.jpg`, `${userId}/${id}-sample.jpg`]);
    },
    async project() { const { data, error } = await sb.from("project").select("data").maybeSingle(); check(error); return { ...emptyProject(), ...(data?.data as Partial<Project> | undefined) }; },
    async saveProject(p) { check((await sb.from("project").upsert({ user_id: userId, data: p, updated_at: new Date().toISOString() })).error); },
  };
}
