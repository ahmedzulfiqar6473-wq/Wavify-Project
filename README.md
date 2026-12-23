# Wavyfy — Music Streaming Web App

Vanilla HTML5 / CSS3 / JavaScript SPA (no build tools). Open with VS Code **Live Server** or any static server.

## Files
- `index.html` + `script.js` + `style.css` — login / sign-up
- `dashboard.html` + `script2.js` + `style2.css` — the app

## Setup 
1. **Assets:** `songs/` and `images/` are included. There is no local audio file
   for **Tum** (`songs/tum.aac`) or **Bhool** (`songs/bhool.mp3`); add files with
   those names to play them locally.
2. **Artist page:** bio from Wikipedia, songs from Audius (add your free key as AUDIUS_API_KEY in script2.js).

## Optional
- `yt: "VIDEO_ID"` on any song in `songsDatabase` makes it play in the YouTube modal.
- `YOUTUBE_API_KEY` lets the app search YouTube automatically for songs with no
  local file (e.g. online artist tracks). Without it, a "Search on YouTube" link is shown.

## Notes
- Run it over `http://` (Live Server). YouTube playback does not work from a `file://` page.
- Educational and Documentary songs, and the fallback for "Believer", play through YouTube
  without any API key.
- Login / sign-up is a browser-only demo (not required by the SRS).

## Playback logic
Song with `src` -> HTML5 audio. If the file is missing/fails, or the song has no
`src` -> YouTube modal.
