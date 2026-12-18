const CODE_TO_STATUS = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
};

const STATUS_TO_ERROR_NAME = {
  400: "ValidationError",
  404: "NotFound",
  409: "ConflictError",
  500: "InternalServerError",
};

export function errorHandler(err, req, res, _next) {
  const status =
    err.status || err.statusCode || CODE_TO_STATUS[err.code] || 500;
  const errorName = STATUS_TO_ERROR_NAME[status] || "Error";

  if (status >= 500) {
    console.error(err.stack || err);
  }

  const clientMessage =
    status >= 500
      ? "Something went wrong on the server"
      : err.message || "Request failed";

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
