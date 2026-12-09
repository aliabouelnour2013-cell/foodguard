export type FoodGuardExperiment = {
  id: string;
  name: string;
  category: string;
  date: string;
  createdAt: string;
  notes: string;
  foodPhotoName: string;
  samplePhotoName: string;
  foodPhotoData: string | null;
  samplePhotoData: string | null;
  barcode: string;
  productName: string;
  productBrand: string;
  ingredientText: string;
  declaredAllergens: string;
  traces: string;
  productDataSnapshot: Record<string, unknown> | null;
  usdaDataSnapshot: Array<Record<string, unknown>>;
  fdaRecallSnapshot: Array<Record<string, unknown>>;
  dataSources: string[];
  dataRetrievedAt: string;
  sensorReadings: Array<Record<string, unknown>>;
  status: string;
};

const DB_NAME = "foodguard-research";
const DB_VERSION = 1;
const STORE = "experiments";

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not support IndexedDB."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the FoodGuard database."));
  });
}

export async function loadExperiments(): Promise<FoodGuardExperiment[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => {
      const rows = (request.result as FoodGuardExperiment[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(rows);
    };
    request.onerror = () => reject(request.error ?? new Error("Could not read saved experiments."));
    tx.oncomplete = () => db.close();
  });
}

export async function saveExperiment(item: FoodGuardExperiment): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Could not save the experiment.")); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Saving the experiment was cancelled.")); };
  });
}

export async function deleteExperiment(id: string): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Could not delete the experiment.")); };
  });
}