import * as reportsRepo from "../models/reports.repository.js";

function parseStrictIsoDate(str) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));

  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  return dt.getTime();
}

export async function getPlaylistsSummary(query = {}) {
  const errors = {};
  const from = String(query.from ?? "").trim();
  const to = String(query.to ?? "").trim();

  const fromTs = from ? parseStrictIsoDate(from) : null;
  const toTs = to ? parseStrictIsoDate(to) : null;

  if (from && fromTs === null) {
    errors.from = "from must be a valid date in YYYY-MM-DD format";
  }

  if (to && toTs === null) {
    errors.to = "to must be a valid date in YYYY-MM-DD format";
  }

  if (fromTs !== null && toTs !== null && fromTs > toTs) {
    errors.from = "from date must be on or before to date";
  }

  if (Object.keys(errors).length > 0) {
    const err = new Error("Invalid report date range");
    err.code = "VALIDATION_ERROR";
    err.errors = errors;
    throw err;
  }

  const rows = await reportsRepo.getPlaylistsSummaryReport({
    from: from || null,
    to: to || null,
  });

  return {
    data: rows,
    filters: {
      from: from || null,
      to: to || null,
    },
  };
}
