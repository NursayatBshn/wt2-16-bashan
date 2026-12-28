import * as itunesClient from "../services/itunes.client.js";

export async function searchItunesJson(req, res) {
  const result = await itunesClient.searchItunesTracks(
    req.query.q,
    req.query.limit,
  );
  res.setHeader("X-Cache", result.meta.cached ? "HIT" : "MISS");
  res.status(200).json(result);
}
