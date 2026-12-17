import { padColumns } from "../model/score";
import type { Score, ScoreSummary } from "../model/types";

const DB_NAME = "sanshin-online";
const STORE = "scores";
const VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("無法開啟本機儲存"));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("本機儲存讀寫失敗"));
  });
}

export async function listScores(): Promise<ScoreSummary[]> {
  const db = await openDb();
  const rows = await requestToPromise(db.transaction(STORE, "readonly").objectStore(STORE).getAll() as IDBRequest<Score[]>);
  db.close();
  return rows
    .map((score) => ({
      id: score.id ?? "",
      title: score.title,
      updatedAt: score.updatedAt ?? "",
      basePitch: score.tuning?.basePitch ?? "C3",
    }))
    .filter((row) => row.id)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export async function getScore(id: string): Promise<Score | null> {
  const db = await openDb();
  const score = await requestToPromise(db.transaction(STORE, "readonly").objectStore(STORE).get(id) as IDBRequest<Score | undefined>);
  db.close();
  if (!score) return null;
  padColumns(score);
  return score;
}

export async function putScore(score: Score): Promise<void> {
  if (!score.id) throw new Error("曲目缺少 id");
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put(score);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("儲存失敗"));
  });
  db.close();
}

export async function deleteScore(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("刪除失敗"));
  });
  db.close();
}

export async function existingIds(): Promise<Set<string>> {
  const rows = await listScores();
  return new Set(rows.map((row) => row.id));
}
