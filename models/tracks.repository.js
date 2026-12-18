import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

let writeQueue = Promise.resolve();

function getDataFilePath() {
  return process.env.TRACKS_DATA_FILE || path.resolve("data", "tracks.json");
}

async function readTracksFile() {
  const filePath = getDataFilePath();
  try {
    const raw = await readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

function enqueueWrite(task) {
  const next = writeQueue.then(async () => {
    const filePath = getDataFilePath();
    await mkdir(path.dirname(filePath), { recursive: true });
    return task(filePath);
  });
  writeQueue = next.catch(() => {});
  return next;
}

export async function findAll() {
  return readTracksFile();
}

export async function findById(id) {
  const tracks = await readTracksFile();
  return tracks.find((track) => track.id === id) ?? null;
}

export function create(trackData) {
  return enqueueWrite(async (filePath) => {
    const tracks = await readTracksFile();
    const now = new Date().toISOString();
    const newTrack = {
      id: randomUUID(),
      ...trackData,
      createdAt: now,
      updatedAt: now,
    };
    tracks.push(newTrack);
    await writeFile(filePath, JSON.stringify(tracks, null, 2), "utf-8");
    return newTrack;
  });
}

export function update(id, trackData) {
  return enqueueWrite(async (filePath) => {
    const tracks = await readTracksFile();
    const index = tracks.findIndex((track) => track.id === id);
    if (index === -1) {
      return null;
    }
    const existing = tracks[index];
    const updatedTrack = {
      ...existing,
      ...trackData,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    tracks[index] = updatedTrack;
    await writeFile(filePath, JSON.stringify(tracks, null, 2), "utf-8");
    return updatedTrack;
  });
}

export function remove(id) {
  return enqueueWrite(async (filePath) => {
    const tracks = await readTracksFile();
    const index = tracks.findIndex((track) => track.id === id);
    if (index === -1) {
      return false;
    }
    tracks.splice(index, 1);
    await writeFile(filePath, JSON.stringify(tracks, null, 2), "utf-8");
    return true;
  });
}
