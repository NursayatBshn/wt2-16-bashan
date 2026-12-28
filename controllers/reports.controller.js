import * as reportsService from "../services/reports.service.js";

export async function playlistsSummaryJson(req, res) {
  const report = await reportsService.getPlaylistsSummary(req.query);
  res.status(200).json(report);
}
