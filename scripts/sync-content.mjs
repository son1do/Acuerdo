import fs from "node:fs";
import { DATA_PATH, formatDateJst, loadCurrentData, serializeDataJs } from "./sync/common.mjs";
import { fetchAllPublicRepos, fetchPinnedWorks } from "./sync/github.mjs";
import { fetchNoteArticles } from "./sync/notes.mjs";
import { fetchLetterboxdFilms } from "./sync/letterboxd.mjs";
import {
  scanLocalArt,
  scanLocalPhotos,
  scanLocalScreenshots,
  scanLocalWorlds,
} from "./sync/media.mjs";
import {
  fetchYoutubeChannelVideos,
  syncYoutubePlaylistTracks,
} from "./sync/youtube-music.mjs";
import {
  writeFeedIfChanged,
  writeSitemapIfChanged,
  writeSplitDataJsonIfChanged,
  writeSwVersionIfChanged,
} from "./sync/outputs.mjs";

async function main() {
  const current = loadCurrentData();
  let nextWorks = current.works || [];
  let nextAllWorks = current.allWorks || [];
  let nextNotes = current.notes || [];
  let nextFilms = current.films || [];
  let failures = 0;

  try {
    const fetchedWorks = await fetchPinnedWorks(nextWorks);
    if (fetchedWorks.length > 0) {
      nextWorks = fetchedWorks;
      console.log(`Synced ${fetchedWorks.length} pinned GitHub repositories.`);
    } else {
      console.warn("No pinned repositories returned; keeping existing works.");
    }
  } catch (err) {
    failures++;
    console.error("Failed to sync GitHub pinned repos:", err.message);
  }

  try {
    const fetchedAllWorks = await fetchAllPublicRepos(nextAllWorks, nextWorks);
    if (fetchedAllWorks.length > 0) {
      nextAllWorks = fetchedAllWorks;
      console.log(`Synced ${fetchedAllWorks.length} public GitHub repositories.`);
    }
  } catch (err) {
    console.error("Failed to sync all public GitHub repos:", err.message);
  }

  try {
    const fetchedNotes = await fetchNoteArticles(nextNotes);
    if (fetchedNotes.length > 0) {
      nextNotes = fetchedNotes;
      console.log(`Synced ${fetchedNotes.length} Note articles.`);
    } else {
      console.warn("No Note articles returned; keeping existing notes.");
    }
  } catch (err) {
    failures++;
    console.error("Failed to sync Note RSS:", err.message);
  }

  try {
    const fetchedFilms = await fetchLetterboxdFilms(nextFilms);
    if (fetchedFilms.length > 0) {
      nextFilms = fetchedFilms;
      console.log(`Synced ${fetchedFilms.length} Letterboxd films.`);
    } else {
      console.warn("No Letterboxd films returned; keeping existing films.");
    }
  } catch (err) {
    failures++;
    console.error("Failed to sync Letterboxd RSS:", err.message);
  }

  if (failures === 3) {
    process.exit(1);
  }

  let nextMovies = Array.isArray(current.movies) ? current.movies : [];
  try {
    const fetchedMovies = await fetchYoutubeChannelVideos(nextMovies);
    if (fetchedMovies.length > 0) {
      nextMovies = fetchedMovies;
      console.log(`Synced ${fetchedMovies.length} YouTube channel videos.`);
    }
  } catch (err) {
    console.warn("Failed to sync YouTube channel RSS:", err.message);
  }

  const nextScreenshots = scanLocalScreenshots(current.screenshots || []);
  const nextPhotos = scanLocalPhotos(current.photos || []);
  const nextArt = scanLocalArt(current.art || []);
  const nextWorlds = scanLocalWorlds(current.worlds || []);
  const nextPlaylists = await syncYoutubePlaylistTracks(current.site.spotifyPlaylists || []);

  const payloadWithoutSyncedAt = {
    site: { ...current.site, spotifyPlaylists: nextPlaylists },
    platforms: current.platforms,
    works: nextWorks,
    allWorks: nextAllWorks,
    notes: nextNotes,
    films: nextFilms,
    movies: nextMovies,
    screenshots: nextScreenshots,
    photos: nextPhotos,
    art: nextArt,
    worlds: nextWorlds,
  };
  delete payloadWithoutSyncedAt.site.syncedAt;

  const currentWithoutSyncedAt = {
    ...current,
    site: { ...current.site },
  };
  delete currentWithoutSyncedAt.site.syncedAt;

  const hasContentChange =
    JSON.stringify(payloadWithoutSyncedAt) !== JSON.stringify(currentWithoutSyncedAt);

  const syncedAt = hasContentChange
    ? formatDateJst(new Date().toISOString())
    : current.site.syncedAt || formatDateJst(new Date().toISOString());

  const updated = {
    site: {
      ...current.site,
      spotifyPlaylists: nextPlaylists,
      syncedAt,
    },
    platforms: current.platforms,
    works: nextWorks,
    allWorks: nextAllWorks,
    notes: nextNotes,
    films: nextFilms,
    movies: nextMovies,
    screenshots: nextScreenshots,
    photos: nextPhotos,
    art: nextArt,
    worlds: nextWorlds,
  };

  const nextContent = serializeDataJs(updated);
  const prevContent = fs.readFileSync(DATA_PATH, "utf8");

  writeFeedIfChanged(updated);
  writeSitemapIfChanged(updated);
  writeSplitDataJsonIfChanged(updated);
  writeSwVersionIfChanged();

  if (nextContent === prevContent) {
    console.log("No changes detected in data.js.");
    return;
  }

  fs.writeFileSync(DATA_PATH, nextContent, "utf8");
  console.log("Updated data.js successfully.");
}

main();
