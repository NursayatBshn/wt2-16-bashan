import * as tracksService from "../services/tracks.service.js";
import * as itunesClient from "../services/itunes.client.js";

const FLASH_MESSAGES = {
  created: "Track created successfully.",
  updated: "Track updated successfully.",
  deleted: "Track deleted successfully.",
};

export async function listPage(req, res) {
  const data = await tracksService.listTracks(req.query, {
    paginateByDefault: true,
    defaultLimit: 6,
  });

  const filters = {
    q: String(req.query.q ?? "").trim(),
    genre: String(req.query.genre ?? "").trim(),
    sort: String(req.query.sort ?? "").trim(),
    order: String(req.query.order ?? "").trim(),
    limit: data.limit,
  };

  res.render("tracks/list", {
    title: "Tracks Library",
    tracks: data.items,
    pagination: {
      page: data.page,
      limit: data.limit,
      totalItems: data.totalItems,
      totalPages: data.totalPages,
      hasPrev: data.hasPrev,
      hasNext: data.hasNext,
    },
    filters,
    genres: tracksService.TRACK_GENRES,
    sortFields: tracksService.ALLOWED_SORT_FIELDS,
    flashMessage: FLASH_MESSAGES[req.query.msg] || null,
  });
}

export async function listJson(req, res) {
  const data = await tracksService.listTracks(req.query, {
    defaultLimit: 20,
  });
  res.status(200).json({
    data: data.items,
    meta: {
      page: data.page,
      limit: data.limit,
      total: data.totalItems,
    },
  });
}

export function newForm(req, res) {
  res.render("tracks/form", {
    title: "Add New Track",
    isEdit: false,
    track: null,
    values: {},
    errors: {},
    formError: null,
    genres: tracksService.TRACK_GENRES,
  });
}

export async function createPage(req, res) {
  const created = await tracksService.createTrack(req.validated);
  res.redirect(303, `/tracks/${created.id}?msg=created`);
}

export async function showPage(req, res) {
  const includeExternal = req.query.include === "external";
  const external = includeExternal
    ? await itunesClient.lookupTrackMetadata(req.item.title, req.item.artist)
    : null;

  res.render("tracks/show", {
    title: req.item.title,
    track: req.item,
    external,
    includeExternal,
    flashMessage: FLASH_MESSAGES[req.query.msg] || null,
  });
}

export async function showJson(req, res) {
  if (req.query.include === "external") {
    const external = await itunesClient.lookupTrackMetadata(
      req.item.title,
      req.item.artist,
    );
    return res.status(200).json({
      ...req.item,
      external,
    });
  }
  return res.status(200).json(req.item);
}

export function editForm(req, res) {
  res.render("tracks/form", {
    title: `Edit: ${req.item.title}`,
    isEdit: true,
    track: req.item,
    values: req.item,
    errors: {},
    formError: null,
    genres: tracksService.TRACK_GENRES,
  });
}

export async function updatePage(req, res) {
  const updated = await tracksService.updateTrack(req.item.id, req.validated);
  res.redirect(303, `/tracks/${updated.id}?msg=updated`);
}

export async function deletePage(req, res) {
  await tracksService.deleteTrack(req.item.id);
  res.redirect(303, "/tracks?msg=deleted");
}

export async function createJson(req, res) {
  const created = await tracksService.createTrack(req.validated);
  res
    .status(201)
    .location(`/api/tracks/${created.id}`)
    .json(created);
}

export async function updateJson(req, res) {
  const updated = await tracksService.updateTrack(req.params.id, req.validated);
  res.status(200).json(updated);
}

export async function deleteJson(req, res) {
  await tracksService.deleteTrack(req.params.id);
  res.status(204).send();
}