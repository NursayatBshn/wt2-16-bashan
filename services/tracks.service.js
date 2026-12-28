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

export async function listTracks(query = {}, { defaultLimit = 20 } = {}) {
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

  let page = 1;
  let limit = defaultLimit;

  if (query.page !== undefined && String(query.page).trim() !== "") {
    const parsedPage = Number(String(query.page).trim());
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      errors.page = "Page must be a positive integer (at least 1)";
    } else {
      page = parsedPage;
    }
  }

  if (query.limit !== undefined && String(query.limit).trim() !== "") {
    const parsedLimit = Number(String(query.limit).trim());
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.limit = "Limit must be an integer between 1 and 50";
    } else {
      limit = parsedLimit;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createDomainError(
      "VALIDATION_ERROR",
      "Invalid query parameters",
      errors,
    );
  }

  const sortField = rawSort || "createdAt";
  const sortOrder = rawOrder || (rawSort ? "asc" : "desc");

  const { items, totalItems } = await tracksRepo.findAll({
    q,
    genre,
    sort: sortField,
    order: sortOrder,
    page,
    limit,
  });

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  return {
    items,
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
  return tracksRepo.create(data);
}

export async function updateTrack(id, data) {
  const updated = await tracksRepo.update(id, data);
  if (!updated) {
    throw createDomainError("NOT_FOUND", `Track "${id}" not found`);
  }
  return updated;
}

export async function deleteTrack(id) {
  const removed = await tracksRepo.remove(id);
  if (!removed) {
    throw createDomainError("NOT_FOUND", `Track "${id}" not found`);
  }
  return true;
}