const CODE_TO_STATUS = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  BAD_GATEWAY: 502,
  GATEWAY_TIMEOUT: 504,
};

const STATUS_TO_ERROR_NAME = {
  400: "ValidationError",
  404: "NotFound",
  409: "ConflictError",
  500: "InternalServerError",
  502: "BadGateway",
  504: "GatewayTimeout",
};

const UNIQUE_CONSTRAINT_MESSAGES = {
  uq_tracks_title_artist_album:
    "A track with this title by the same artist already exists on this album",
  uq_playlist_position:
    "Another track already occupies this position in the playlist",
  uq_playlist_track: "This track is already in the playlist",
  playlists_name_key: "A playlist with this name already exists",
};

function mapPgError(err, req) {
  if (!err || typeof err.code !== "string") {
    return null;
  }

  if (err.code === "23505") {
    console.error("PostgreSQL unique violation:", {
      code: err.code,
      constraint: err.constraint,
      detail: err.detail,
    });
    const message =
      UNIQUE_CONSTRAINT_MESSAGES[err.constraint] ||
      "A record with this unique value already exists";
    return { status: 409, message };
  }

    if (err.code === "23503" || err.code === "23001") {
    console.error("PostgreSQL foreign key violation:", {
      code: err.code,
      constraint: err.constraint,
      detail: err.detail,
    });
    const isReferencedDelete =
      err.code === "23001" ||
      req.method === "DELETE" ||
      /referenced/i.test(err.detail || "");
    if (isReferencedDelete) {
      return {
        status: 409,
        message: "Cannot delete this record because it is referenced by related records",
      };
    }
    return {
      status: 400,
      message: "Referenced record does not exist",
    };
  }

  if (err.code === "23514") {
    console.error("PostgreSQL check violation:", {
      code: err.code,
      constraint: err.constraint,
      detail: err.detail,
    });
    return {
      status: 400,
      message: "Submitted data violates validation rules",
    };
  }

  if (err.code === "22P02") {
    console.error("PostgreSQL invalid input syntax:", {
      code: err.code,
      message: err.message,
    });
    return {
      status: 400,
      message: "Invalid identifier or input format",
    };
  }

  return null;
}

export function errorHandler(err, req, res, _next) {
  const pgMapped = mapPgError(err, req);

  const status = pgMapped
    ? pgMapped.status
    : err.status || err.statusCode || CODE_TO_STATUS[err.code] || 500;
  const errorName = STATUS_TO_ERROR_NAME[status] || "Error";

  if (!pgMapped && status >= 500) {
    console.error(err.stack || err);
  }

  let clientMessage;
  if (pgMapped) {
    clientMessage = pgMapped.message;
  } else if (status === 500) {
    clientMessage = "Something went wrong on the server";
  } else {
    clientMessage = err.message || "Request failed";
  }

  const isApiRequest =
    req.originalUrl === "/api" ||
    req.originalUrl.startsWith("/api/") ||
    req.originalUrl.startsWith("/api?");

  if (isApiRequest) {
    const payload = {
      error: errorName,
      message: clientMessage,
    };
    if (status < 500 && err.errors) {
      payload.details = err.errors;
    }
    return res.status(status).json(payload);
  }

  if (res.locals.formContext && (status === 400 || status === 409)) {
    const submittedValues = req.method === "GET" ? req.query : req.body || {};
    return res.status(status).render(res.locals.formContext.view, {
      ...res.locals.formContext,
      values: submittedValues,
      errors: err.errors || {},
      formError: status === 409 ? clientMessage : null,
      result: null,
    });
  }

  return res.status(status).render("error", {
    title: `${status} ${errorName}`,
    status,
    message: clientMessage,
    details: status < 500 ? err.errors || null : null,
  });
}