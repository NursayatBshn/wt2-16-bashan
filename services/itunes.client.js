const DEFAULT_BASE_URL = "https://itunes.apple.com";
const DEFAULT_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// In-memory cache: cacheKey -> { data, fetchedAt }
const responseCache = new Map();

function createClientError(code, message, details = null) {
  const err = new Error(message);
  err.code = code;
  if (details) {
    err.errors = details;
  }
  return err;
}

function formatDuration(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return null;
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function getBaseUrl() {
  return (process.env.ITUNES_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function getTimeoutMs() {
  const parsed = Number(process.env.ITUNES_API_TIMEOUT_MS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_TIMEOUT_MS;
}

function cleanItunesTrack(item) {
  const durationSec =
    typeof item.trackTimeMillis === "number"
      ? Math.round(item.trackTimeMillis / 1000)
      : null;

  const releaseYear =
    typeof item.releaseDate === "string" && /^\d{4}/.test(item.releaseDate)
      ? Number(item.releaseDate.slice(0, 4))
      : null;

  const artworkUrl =
    typeof item.artworkUrl100 === "string"
      ? item.artworkUrl100.replace("100x100bb", "300x300bb")
      : null;

  // Exactly 10 cleaned fields, including server-computed durationSec & durationFormatted
  return {
    itunesTrackId: item.trackId ?? null,
    title: item.trackName ?? null,
    artist: item.artistName ?? null,
    album: item.collectionName ?? null,
    genre: item.primaryGenreName ?? null,
    releaseYear,
    durationSec,
    durationFormatted: durationSec !== null ? formatDuration(durationSec) : null,
    artworkUrl,
    previewUrl: item.previewUrl ?? null,
  };
}

export function clearCache() {
  responseCache.clear();
}

export async function searchItunesTracks(rawQuery, rawLimit = 5) {
  const q = String(rawQuery ?? "").trim();
  const errors = {};

  if (!q) {
    errors.q = "Search query 'q' is required";
  } else if (q.length > 200) {
    errors.q = "Search query 'q' must be at most 200 characters";
  }

  let limit = 5;
  if (rawLimit !== undefined && String(rawLimit).trim() !== "") {
    const parsed = Number(String(rawLimit).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
      errors.limit = "Limit must be an integer between 1 and 10";
    } else {
      limit = parsed;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createClientError(
      "VALIDATION_ERROR",
      "Invalid external search parameters",
      errors,
    );
  }

  const baseUrl = getBaseUrl();
  const cacheKey = `${baseUrl}::${q.toLowerCase()}::${limit}`;
  const cachedEntry = responseCache.get(cacheKey);
  const now = Date.now();

  if (cachedEntry && now - cachedEntry.fetchedAt < CACHE_TTL_MS) {
    return {
      data: cachedEntry.data,
      meta: {
        query: q,
        count: cachedEntry.data.length,
        cached: true,
        fetchedAt: new Date(cachedEntry.fetchedAt).toISOString(),
      },
    };
  }

  const url = `${baseUrl}/search?term=${encodeURIComponent(q)}&entity=song&limit=${limit}`;
  const timeoutMs = getTimeoutMs();

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      throw createClientError(
        "GATEWAY_TIMEOUT",
        `External iTunes API timed out after ${timeoutMs}ms`,
      );
    }
    throw createClientError(
      "BAD_GATEWAY",
      "Failed to reach external iTunes API",
    );
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw createClientError("NOT_FOUND", `No songs found in iTunes for "${q}"`);
    }
    throw createClientError(
      "BAD_GATEWAY",
      `External iTunes API responded with status ${response.status}`,
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw createClientError(
      "BAD_GATEWAY",
      "External iTunes API returned invalid JSON",
    );
  }

  if (!payload || !Array.isArray(payload.results)) {
    throw createClientError(
      "BAD_GATEWAY",
      "External iTunes API returned an unexpected payload shape",
    );
  }

  const cleaned = payload.results
    .filter((item) => item && item.kind === "song" || item?.trackName)
    .map(cleanItunesTrack);

  if (cleaned.length === 0) {
    throw createClientError("NOT_FOUND", `No songs found in iTunes for "${q}"`);
  }

  responseCache.set(cacheKey, {
    data: cleaned,
    fetchedAt: now,
  });

  return {
    data: cleaned,
    meta: {
      query: q,
      count: cleaned.length,
      cached: false,
      fetchedAt: new Date(now).toISOString(),
    },
  };
}

/**
 * Enrichment helper (R8.4): looks up top match for a track by title + artist.
 * Returns cleaned metadata or null if not found / upstream unavailable.
 */
export async function lookupTrackMetadata(title, artist) {
  const query = `${title} ${artist}`.trim();
  if (!query) return null;

  try {
    const result = await searchItunesTracks(query, 1);
    const match = result.data[0];
    if (!match) return null;
    return {
      ...match,
      cached: result.meta.cached,
    };
  } catch {
    return null;
  }
}
