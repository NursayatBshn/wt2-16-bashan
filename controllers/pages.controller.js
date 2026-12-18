import * as tracksService from "../services/tracks.service.js";

export async function homePage(req, res) {
  const { items } = await tracksService.listTracks();
  const genreCounts = {};
  for (const track of items) {
    genreCounts[track.genre] = (genreCounts[track.genre] || 0) + 1;
  }

  res.render("home", {
    title: "Music Library & Playlists",
    totalTracks: items.length,
    genreCount: Object.keys(genreCounts).length,
    recentTracks: items.slice(0, 3),
  });
}

export function aboutPage(req, res) {
  res.render("about", {
    title: "About",
    student: {
      name: "Nursayat Bashan",
      id: "253646",
      variant: 16,
      domain: "Music Library and Playlists",
      course: "Web Technologies 2 (Back End)",
    },
  });
}
