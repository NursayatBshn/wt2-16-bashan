import * as tracksRepo from "../models/tracks.repository.js";

export const TRACK_GENRES = [
  "Pop",
  "Rock",
  "Electronic",
  "Hip-Hop",
  "Jazz",
  "Classical",
  "Indie",
  "R&B",
];

export const ALLOWED_SORT_FIELDS = [
  "title",
  "artist",
  "durationSec",
  "releaseYear",
  "bpm",
  "createdAt",
];

export const trackSchema = {
  title: { type: "string", required: true, min: 1, max: 200 },
  artist: { type: "string", required: true, min: 1, max: 150 },
  album: { type: "string", required: true, min: 1, max: 150 },
  durationSec: { type: "integer", required: true, min: 1, max: 3600 },
  genre: { type: "enum", required: true, values: TRACK_GENRES },
  bpm: { type: "number", required: false, min: 40, max: 240 },
  releaseYear: { type: "integer", required: true, min: 1900, max: 2027 },
};

function createDomainError(code, message, errors = null) {
  const err = new Error(message);
  err.code = code;
  if (errors) {
    err.errors = errors;
  }
  return err;
}

function normalizeCompositeKey(track) {
  return [
    String(track.title ?? "").trim().toLowerCase(),
    String(track.artist ?? "").trim().toLowerCase(),
    String(track.album ?? "").trim().toLowerCase(),
  ].join("::");
}

function compareTracks(a, b, sortField, sortOrder) {
  const aVal = a[sortField];
  const bVal = b[sortField];

  if (aVal === null || aVal === undefined) {
    return bVal === null || bVal === undefined ? 0 : 1;
  }
  if (bVal === null || bVal === undefined) {
    return -1;
  }

  let cmp;
  if (typeof aVal === "number" && typeof bVal === "number") {
    cmp = aVal - bVal;
  } else {
    cmp = String(aVal).localeCompare(String(bVal), undefined, {
      sensitivity: "base",
    });
  }

  return sortOrder === "desc" ? -cmp : cmp;
}

export async function listTracks(
  query = {},
  { paginateByDefault = false, defaultLimit = 6 } = {},
) {
  const errors = {};

  const q = String(query.q ?? "").trim();
  const genre = String(query.genre ?? "").trim();
  const rawSort = String(query.sort ?? "").trim();
  const rawOrder = String(query.order ?? "").trim();

  if (genre && !TRACK_GENRES.includes(genre)) {
    errors.genre = `Genre must be one of: ${TRACK_GENRES.join(", ")}`;
  }

  if (rawSort && !ALLOWED_SORT_FIELDS.includes(rawSort)) {
    errors.sort = `Sort field must be one of: ${ALLOWED_SORT_FIELDS.join(", ")}`;
  }

  if (rawOrder && rawOrder !== "asc" && rawOrder !== "desc") {
    errors.order = "Order must be 'asc' or 'desc'";
  }

  const hasPageParam =
    query.page !== undefined && String(query.page).trim() !== "";
  const hasLimitParam =
    query.limit !== undefined && String(query.limit).trim() !== "";
  const shouldPaginate = paginateByDefault || hasPageParam || hasLimitParam;

  let page = 1;
  let limit = defaultLimit;

  if (shouldPaginate) {
    if (hasPageParam) {
      const parsedPage = Number(String(query.page).trim());
      if (!Number.isInteger(parsedPage) || parsedPage < 1) {
        errors.page = "Page must be a positive integer (at least 1)";
      } else {
        page = parsedPage;
      }
    }

    if (hasLimitParam) {
      const parsedLimit = Number(String(query.limit).trim());
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
        errors.limit = "Limit must be an integer between 1 and 100";
      } else {
        limit = parsedLimit;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createDomainError(
      "VALIDATION_ERROR",
      "Invalid query parameters",
      errors,
    );
  }

  let items = await tracksRepo.findAll();

  if (q) {
    const qLower = q.toLowerCase();
    items = items.filter(
      (track) =>
        track.title.toLowerCase().includes(qLower) ||
        track.artist.toLowerCase().includes(qLower) ||
        track.album.toLowerCase().includes(qLower),
    );
  }

  if (genre) {
    items = items.filter((track) => track.genre === genre);
  }

  const sortField = rawSort || "createdAt";
  const sortOrder = rawOrder || (rawSort ? "asc" : "desc");

  items = items
    .slice()
    .sort((a, b) => compareTracks(a, b, sortField, sortOrder));

  if (!shouldPaginate) {
    return {
      items,
      totalItems: items.length,
    };
  }

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const offset = (page - 1) * limit;
  const pagedItems = items.slice(offset, offset + limit);

  return {
    items: pagedItems,
    totalItems,
    page,
    limit,
    totalPages,
    hasPrev: page > 1,
    hasNext: page < totalPages,
  };
}

export async function getTrackById(id) {
  return tracksRepo.findById(id);
}

export async function createTrack(data) {
  const existingTracks = await tracksRepo.findAll();
  const candidateKey = normalizeCompositeKey(data);
  const duplicate = existingTracks.find(
    (track) => normalizeCompositeKey(track) === candidateKey,
  );

  if (duplicate) {
    const message =
      "A track with this title by the same artist already exists on this album";
    throw createDomainError("CONFLICT", message, { title: message });
  }

  return tracksRepo.create(data);
}

export async function updateTrack(id, data) {
  const existing = await tracksRepo.findById(id);
  if (!existing) {
    throw createDomainError("NOT_FOUND", `Track "${id}" not found`);
  }

  const allTracks = await tracksRepo.findAll();
  const candidateKey = normalizeCompositeKey(data);
  const duplicate = allTracks.find(
    (track) =>
      track.id !== id && normalizeCompositeKey(track) === candidateKey,
  );

  if (duplicate) {
    const message =
      "A track with this title by the same artist already exists on this album";
    throw createDomainError("CONFLICT", message, { title: message });
  }

  return tracksRepo.update(id, data);
}

export async function deleteTrack(id) {
  const removed = await tracksRepo.remove(id);
  if (!removed) {
    throw createDomainError("NOT_FOUND", `Track "${id}" not found`);
  }
  return true;
}
