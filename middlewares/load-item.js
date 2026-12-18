import { getTrackById } from "../services/tracks.service.js";

export async function loadItem(req, res, next) {
  const track = await getTrackById(req.params.id);

  if (!track) {
    const err = new Error(`Track "${req.params.id}" not found`);
    err.status = 404;
    err.code = "NOT_FOUND";
    return next(err);
  }

  req.item = track;
  res.locals.item = track;
  res.locals.track = track;
  next();
}
