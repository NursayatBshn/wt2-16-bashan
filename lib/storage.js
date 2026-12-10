import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const DATA_DIR = path.resolve("data");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");

let writeQueue = Promise.resolve();

export async function readHistory() {
  try {
    const raw = await readFile(HISTORY_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === "ENOENT") {
      return [];
    }
    console.error("Failed to read history.json:", err.message);
    throw err;
  }
}

export async function appendHistory({ input, result }) {
  const entry = {
    id: randomUUID(),
    input,
    result,
    createdAt: new Date().toISOString(),
  };

  const next = writeQueue.then(async () => {
    await mkdir(DATA_DIR, { recursive: true });
    const history = await readHistory();
    history.push(entry);
    await writeFile(HISTORY_FILE, JSON.stringify(history, null, 2), "utf-8");
    return entry;
  });
  writeQueue = next.catch(() => {});
  return next;
}

export function clearHistory() {
  const next = writeQueue.then(async () => {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(HISTORY_FILE, "[]", "utf-8");
  });
  writeQueue = next.catch(() => {});
  return next;
}
