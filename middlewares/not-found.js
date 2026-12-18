export function notFound(req, res, next) {
  const err = new Error(`Route ${req.method} ${req.originalUrl} not found`);
  err.status = 404;
  err.code = "NOT_FOUND";
  next(err);
}
