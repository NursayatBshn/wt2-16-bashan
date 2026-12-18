function parseValidDate(str) {
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      return Number.NaN;
    }
    return dt.getTime();
  }

  if (!/^\d{4}-\d{2}-\d{2}[T ]/.test(str)) {
    return Number.NaN;
  }

  return Date.parse(str);
}

export function validate(schema) {
  return (req, res, next) => {
    const source = req.body ?? {};
    const errors = {};
    const cleaned = {};

    for (const [field, rules] of Object.entries(schema)) {
      const rawValue = source[field];
      const isEmpty =
        rawValue === undefined ||
        rawValue === null ||
        (typeof rawValue === "string" && rawValue.trim() === "");

      if (isEmpty) {
        if (rules.required) {
          errors[field] = `${field} is required`;
        } else {
          cleaned[field] = null;
        }
        continue;
      }

      if (rules.type === "string") {
        const str = String(rawValue).trim();
        if (rules.min !== undefined && str.length < rules.min) {
          errors[field] = `${field} must be at least ${rules.min} character(s)`;
        } else if (rules.max !== undefined && str.length > rules.max) {
          errors[field] = `${field} must be at most ${rules.max} character(s)`;
        } else {
          cleaned[field] = str;
        }
      } else if (rules.type === "number") {
        const str = String(rawValue).trim();
        const num = Number(str);
        if (!Number.isFinite(num)) {
          errors[field] = `${field} must be a valid number`;
        } else if (rules.min !== undefined && num < rules.min) {
          errors[field] = `${field} must be at least ${rules.min}`;
        } else if (rules.max !== undefined && num > rules.max) {
          errors[field] = `${field} must be at most ${rules.max}`;
        } else {
          cleaned[field] = num;
        }
      } else if (rules.type === "integer") {
        const str = String(rawValue).trim();
        const num = Number(str);
        if (!Number.isInteger(num)) {
          errors[field] = `${field} must be an integer`;
        } else if (rules.min !== undefined && num < rules.min) {
          errors[field] = `${field} must be at least ${rules.min}`;
        } else if (rules.max !== undefined && num > rules.max) {
          errors[field] = `${field} must be at most ${rules.max}`;
        } else {
          cleaned[field] = num;
        }
      } else if (rules.type === "enum") {
        const allowed = rules.values ?? rules.enum ?? [];
        const str = String(rawValue).trim();
        if (!allowed.includes(str)) {
          errors[field] = `${field} must be one of: ${allowed.join(", ")}`;
        } else {
          cleaned[field] = str;
        }
      } else if (rules.type === "date") {
        const str = String(rawValue).trim();
        const ts = parseValidDate(str);
        if (Number.isNaN(ts)) {
          errors[field] = `${field} must be a valid date (YYYY-MM-DD)`;
        } else if (
          rules.min !== undefined &&
          ts < parseValidDate(String(rules.min))
        ) {
          errors[field] = `${field} must be on or after ${rules.min}`;
        } else if (
          rules.max !== undefined &&
          ts > parseValidDate(String(rules.max))
        ) {
          errors[field] = `${field} must be on or before ${rules.max}`;
        } else {
          cleaned[field] = str;
        }
      } else {
        cleaned[field] = rawValue;
      }
    }

    if (Object.keys(errors).length > 0) {
      const err = new Error("Validation failed");
      err.status = 400;
      err.code = "VALIDATION_ERROR";
      err.errors = errors;
      return next(err);
    }

    req.validated = cleaned;
    res.locals.validated = cleaned;
    next();
  };
}
