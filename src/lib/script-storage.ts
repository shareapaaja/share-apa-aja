export type ScriptVersion = {
  id: string;
  label: string;
  script: string;
  draft: any;
  createdAt: string;
};

export type ScriptRecord = {
  id: string;
  title: string;
  idea: any;
  draft: any;
  scriptOverride: string | null;
  durationSeconds: number;
  approved: boolean;
  aiGenerated: boolean;
  createdAt: string;
  updatedAt: string;
  versions: ScriptVersion[];
};

const DATABASE_NAME = "share-apa-aja-local";
const DATABASE_VERSION = 2;
const STORE_NAME = "scripts";
const WORKSPACE_STORE_NAME = "workspace";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("Penyimpanan lokal tidak tersedia di browser ini."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!database.objectStoreNames.contains(WORKSPACE_STORE_NAME)) {
        database.createObjectStore(WORKSPACE_STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Gagal membuka penyimpanan naskah."));
    request.onblocked = () => reject(new Error("Penyimpanan sedang dipakai tab lain. Tutup tab Share Apa Aja lain lalu coba lagi."));
  });
}

export async function listScripts(): Promise<ScriptRecord[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve((request.result as ScriptRecord[]).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    request.onerror = () => reject(request.error || new Error("Gagal membaca riwayat naskah."));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Gagal membaca riwayat naskah.")); };
  });
}

export async function saveScript(record: ScriptRecord): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Gagal menyimpan naskah.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Penyimpanan naskah dibatalkan.")); };
  });
}

export async function deleteScript(id: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Gagal menghapus naskah.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Penghapusan naskah dibatalkan.")); };
  });
}


export async function saveWorkspace<T>(id: string, value: T): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(WORKSPACE_STORE_NAME, "readwrite");
    transaction.objectStore(WORKSPACE_STORE_NAME).put({ id, value, updatedAt: new Date().toISOString() });
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Gagal menyimpan pemulihan proyek.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Penyimpanan pemulihan proyek dibatalkan.")); };
  });
}

export async function loadWorkspace<T>(id: string): Promise<T | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(WORKSPACE_STORE_NAME, "readonly");
    const request = transaction.objectStore(WORKSPACE_STORE_NAME).get(id);
    request.onsuccess = () => resolve((request.result?.value as T | undefined) ?? null);
    request.onerror = () => reject(request.error || new Error("Gagal memulihkan proyek."));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Gagal membaca pemulihan proyek.")); };
  });
}
