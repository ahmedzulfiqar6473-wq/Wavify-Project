// ==========================================================================
// WAVYFY — MAIN APPLICATION SCRIPT (dashboard.html)
// Vanilla ES6 SPA. Sections:
//   1. Configuration & constants
//   2. Safe storage helpers (LocalStorage)           NFR-11
//   3. Auth / session                                FR-02
//   4. Data: songs, artists, categories
//   5. Utilities (escape, format, toast)
//   6. Routing / view switching                      FR-03
//   7. Playback engine (HTML5 audio + YouTube)       FR-05..FR-10
//   8. Recently played history                       FR-28, FR-29
//   9. Home page rendering                           FR-11..FR-13
//  10. Browse + category pages                       FR-15, FR-16
//  11. Artist page (Wikipedia + Audius)                     FR-14, NFR-09
//  12. Search (dropdown, results page, clear)        FR-17..FR-20
//  13. Playlists (create, rename, cover, add, remove, play all)  FR-21..FR-27
//  14. Now Playing sidebar                           FR-10
//  15. Misc UI (scroll buttons, drag scroll, resize) FR-04
//  16. Boot
// ==========================================================================

// ==========================================================================
// 1. CONFIGURATION
// ==========================================================================

// Artist page data comes from Wikipedia (bio) and Audius (songs).

// OPTIONAL: YouTube Data API v3 key. Only needed for songs that have no
// local audio file AND no `yt` video id (e.g. online artist tracks), so that
// the app can search YouTube for them. Leave empty to disable the search.
const YOUTUBE_API_KEY = "";

// Audius: full-length audio for online artist songs. Paste your free API key here.
const AUDIUS_API_KEY = "";

const SESSION_KEY   = "waviify_session";
const MAX_HISTORY   = 20;

// ==========================================================================
// 2. SAFE STORAGE HELPERS  (NFR-11: empty / corrupted storage -> defaults)
// ==========================================================================
function storageGet(key, fallback, validator) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    if (validator && !validator(parsed)) return fallback;
    return parsed;
  } catch (e) {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (window.cloud) cloud.save(key, value);
    return true;
  } catch (e) {
    console.warn("LocalStorage write failed:", e);
    return false;
  }
}

// ==========================================================================
// 3. AUTH / SESSION
// ==========================================================================
const currentUser = storageGet(SESSION_KEY, null, v => v && typeof v === "object");
if (!currentUser) {
  window.location.replace("index.html");
}
const userEmail   = (currentUser && currentUser.email) || "guest";
const userName    = (currentUser && currentUser.name)  || "Guest";
const PLAYLISTS_KEY = "waviify_playlists_" + userEmail;
const HISTORY_KEY   = "waviify_recent_"    + userEmail;

// ==========================================================================
// 4. DATA
// ==========================================================================
// `src`  = local audio file (MP3/AAC)  -> HTML5 audio engine (FR-05)
// `yt`   = optional YouTube video id   -> YouTube modal engine (FR-06)
// If `src` is missing or fails to load, the app falls back to YouTube.
const songsDatabase = [
  // SEARCH ONLY
  { title: "Safar", artist: "Bayaan, Sherazam", category: "search-only", src: "songs/safar.aac", img: "images/safar.png" },
  { title: "Sapna", artist: "Bayaan, Sherazam, Rovalio", category: "search-only", src: "songs/sapna.aac", img: "images/sapna.png" },
  { title: "Nindiya-Re", artist: "Kaavish", category: "search-only", src: "songs/nindiyare.mp3", img: "images/nindiyare.png" },
  { title: "Inaam", artist: "Anuv Jain", category: "search-only", src: "songs/inaam.mp3", img: "images/inaam.png" },
  { title: "Beauty And A Beat", artist: "Justin Bieber, Nicki Minaj", category: "search-only", src: "songs/beautyansabeat.mp3", img: "images/beautyandbeat.png" },
  { title: "Spring Snow", artist: "10CM", category: "search-only", src: "songs/springsnow.mp3", img: "images/springsnow.png" },
  { title: "Sudden Shower", artist: "Eclipse", category: "search-only", src: "songs/suddenshower.mp3", img: "images/suddenshower.png" },
  { title: "Wildflower", artist: "Billie Eilish", category: "search-only", src: "songs/wildflower.aac", img: "images/wildflower.png" },
  { title: "Birds Of A Feather", artist: "Billie Eilish", category: "search-only", src: "songs/birdsofafeather.mp3", img: "images/birdsofafeather.png" },
  { title: "Sailor", artist: "Gigi Perez", category: "search-only", src: "songs/sailor.mp3", img: "images/sailor.png" },

  // MUSIC
  { title: "Arz Kia H", artist: "Anuv Jain", category: "music", src: "songs/arzkiahmusic.aac", img: "images/arzkiah.png" },
  { title: "Tum Hi Ho", artist: "Arijit Singh", category: "music", src: "songs/tumhihomusic.aac", img: "images/tumhiho.png" },
  { title: "Rockstar", artist: "Post Malone", category: "music", src: "songs/rockstar.aac", img: "images/rockstar.png" },

  // POP
  { title: "Night Changes", artist: "One Direction", category: "pop", src: "songs/nightchanges.mp3", img: "images/nightchanges.png" },
  { title: "Blinding Lights", artist: "The Weeknd", category: "pop", src: "songs/blindinglights.aac", img: "images/blindinglights.png" },
  { title: "Stay", artist: "The Kid Laroi", category: "pop", src: "songs/stay.aac", img: "images/stay.png" },
  { title: "Heat Waves", artist: "Glass Animals", category: "pop", src: "songs/heatwaves.aac", img: "images/heatwaves.png" },
  { title: "Believer", artist: "Imagine Dragons", category: "pop", src: "songs/believer.aac", yt: "7wtfhZwyrcc", img: "images/believer.png" },
  { title: "As It Was", artist: "Harry Styles", category: "pop", src: "songs/asitwas.aac", img: "images/as it was.png" },

  // MADE FOR YOU
  { title: "Hum", artist: "Murtaza Qizilbash", category: "made-for-you", src: "songs/hum.aac", img: "images/hum.png" },
  { title: "Tum", artist: "Murtaza Qizilbash", category: "made-for-you", src: "songs/tum.aac", img: "images/tum.png" },
  { title: "Bhool", artist: "Murtaza Qizilbash", category: "made-for-you", src: "songs/bhool.mp3", img: "images/bhool.png" },
  { title: "Khasara", artist: "Samar Jafri", category: "made-for-you", src: "songs/khasara.mp3", img: "images/khasara.png" },
  { title: "Kami", artist: "Samar Jafri", category: "made-for-you", src: "songs/kami.mp3", img: "images/kami.png" },
  { title: "Sun Sawariya", artist: "Achaa Insaan", category: "made-for-you", src: "songs/sunsawariya.mp3", img: "images/sunsawariya.png" },
  { title: "Har Baar", artist: "Samar Jafri, Murtaza Qizilbash", category: "made-for-you", src: "songs/harbaar.mp3", img: "images/harbaar.png" },
  { title: "Bairan", artist: "Banjaare", category: "made-for-you", src: "songs/bairan.aac", img: "images/bairan.png" },
  { title: "Khat", artist: "Navjot Ahuja", category: "made-for-you", src: "songs/khat.aac", img: "images/khat.png" },
  { title: "Sheesha", artist: "Mitta Ror, Swara Verma", category: "made-for-you", src: "songs/sheesha.mp3", img: "images/sheesha.png" },
  { title: "Yellow", artist: "Coldplay", category: "made-for-you", src: "songs/yellow.mp3", img: "images/yellow.png" },

  // DESI
  { title: "Sitaare", artist: "Arijit Singh", category: "desi", src: "songs/sitaare.mp3", img: "images/sitaaare.png" },
  { title: "Jhol", artist: "Maanu", category: "desi", src: "songs/jhol.aac", img: "images/jhol.png" },
  { title: "Pasoori", artist: "Ali Sethi & Shae Gill", category: "desi", src: "songs/pasoori.aac", img: "images/pasoori.png" },
  { title: "Raataan Lambiyan", artist: "Jubin Nautiyal", category: "desi", src: "songs/raatanlambiyan.aac", img: "images/raatanlambiyan.png" },
  { title: "Kesariya", artist: "Arijit Singh", category: "desi", src: "songs/kesariya.aac", img: "images/kesariya.png" },
  { title: "Woh Lamhe", artist: "Atif Aslam", category: "desi", src: "songs/wohlamhe.aac", img: "images/wohlamhe.png" },
  { title: "Ve Maahi", artist: "Arijit Singh & Asees Kaur", category: "desi", src: "songs/maahive.aac", img: "images/vemaahi.png" },

  // PUNJABI
  { title: "Excuses", artist: "AP Dhillon", category: "punjabi", src: "songs/excuses.aac", img: "images/excuses.png" },
  { title: "Brown Munde", artist: "AP Dhillon", category: "punjabi", src: "songs/brownmunde.aac", img: "images/brownmunde.png" },
  { title: "Lover", artist: "Diljit Dosanjh", category: "punjabi", src: "songs/lover.mp3", img: "images/lover.png" },
  { title: "G.O.A.T.", artist: "Diljit Dosanjh", category: "punjabi", src: "songs/goat.aac", img: "images/goat.png" },
  { title: "Illegal Weapon", artist: "Jasmine Sandlas", category: "punjabi", src: "songs/illegalweapon.aac", img: "images/illegalweapon.png" },

  // HIP-HOP
  { title: "Gods Plan", artist: "Drake", category: "hip-hop", src: "songs/god'splan.aac", img: "images/god'splan.png" },
  { title: "Sunflower", artist: "Post Malone & Swae Lee", category: "hip-hop", src: "songs/sunflower.aac", img: "images/sunflower.png" },

  // LIVE EVENTS
  { title: "Bohemian Rhapsody", artist: "Queen (Live)", category: "live-events", src: "songs/bohemianrhapsody.aac", img: "images/bohemianrhapsody.png" },
  { title: "Hotel California", artist: "Eagles (Live)", category: "live-events", src: "songs/hotelcalifornia.aac", img: "images/hotelcalifornia.png" },

  // EDUCATIONAL + DOCUMENTARY (YouTube only, FR-06)
  { title: "Why Does The Sun Shine?", artist: "They Might Be Giants", category: "educational", src: null, yt: "3JdWlSF195Y", img: "https://i.ytimg.com/vi/3JdWlSF195Y/hqdefault.jpg" },
  { title: "Why Does The Sun Really Shine?", artist: "They Might Be Giants", category: "educational", src: null, yt: "sLkGSV9WDMA", img: "https://i.ytimg.com/vi/sLkGSV9WDMA/hqdefault.jpg" },
  { title: "(Ocean) Bloom - Blue Planet II", artist: "Hans Zimmer, Radiohead", category: "documentary", src: null, yt: "Yhj3VxDnIls", img: "https://i.ytimg.com/vi/Yhj3VxDnIls/hqdefault.jpg" },
];

// Categories that are curated lists of titles rather than a single `category` value
const curatedCategories = {
  "new-releases": ["Khasara", "Kami", "Sitaare", "Sheesha", "Hum", "Har Baar", "Sailor"],
  "k-pop":        ["Spring Snow", "Sudden Shower"],
  "fresh-finds":  ["Safar", "Sapna", "Nindiya-Re", "Inaam", "Wildflower", "Birds Of A Feather", "Sailor"],
};

const categoryColors = {
  "music": "#d90368", "live-events": "#7b00ff", "made-for-you": "#233b7a",
  "new-releases": "#6b8e00", "desi": "#f24c00", "pop": "#5b8fa8",
  "hip-hop": "#4d8ca3", "punjabi": "#b12aa9", "educational": "#233b7a",
  "documentary": "#4d8ca3", "k-pop": "#1c5f3d", "fresh-finds": "#b12aa9",
};

// Home page curated lists
const featuredTitles = ["Khasara", "Sun Sawariya", "Tum", "Bairan", "Har Baar", "Sailor"];
const trendingTitles = ["Khasara", "Kami", "Bairan", "Sitaare", "Khat", "Sheesha", "Hum", "Har Baar"];

// Popular artists (FR-13). `lastfm` is the search name used for online lookups.
const popularArtists = [
  { name: "Asim Azhar",     lastfm: "Asim Azhar",     img: "images/asimazhar.png" },
  { name: "Billie Eilish",  lastfm: "Billie Eilish",  img: "images/billieellish.png" },
  { name: "Arijit Singh",   lastfm: "Arijit Singh",   img: "images/arijitsingh.png" },
  { name: "Anuv Jain",      lastfm: "Anuv Jain",      img: "images/anuvjain.png" },
  { name: "Annural Khalid", lastfm: "Annural Khalid", img: "images/annuralkhalid.png" },
  { name: "Maanu",          lastfm: "Maanu",          img: "images/maanu.png" },
  { name: "Samar Jafri",    lastfm: "Samar Jafri",    img: "images/samarjaffri.png" },
];

// ---- lookup helpers ----
const songKey = s => (s.title + "|" + s.artist).toLowerCase();

function findSongByTitle(title) {
  return songsDatabase.find(s => s.title === title);
}

function songsForCategory(cat) {
  if (curatedCategories[cat]) {
    return curatedCategories[cat].map(findSongByTitle).filter(Boolean);
  }
  return songsDatabase.filter(s => s.category === cat);
}

// Every distinct artist (popular ones first, then derived from the song list)
function getAllArtists() {
  const list = popularArtists.slice();
  const seen = new Set(list.map(a => a.name.toLowerCase()));
  songsDatabase.forEach(song => {
    song.artist.split(/,|&/).map(n => n.replace(/\(.*?\)/g, "").trim()).filter(Boolean).forEach(n => {
      if (!seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        list.push({ name: n, lastfm: n, img: song.img });
      }
    });
  });
  return list;
}

function songsByArtist(name) {
  const q = name.toLowerCase();
  return songsDatabase.filter(s => s.artist.toLowerCase().includes(q));
}

function searchSongs(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return songsDatabase.filter(s =>
    s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q));
}

function searchArtists(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return getAllArtists().filter(a => a.name.toLowerCase().includes(q));
}

// ==========================================================================
// 5. UTILITIES
// ==========================================================================
const $ = id => document.getElementById(id);

function esc(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function pad2(n) { return n < 10 ? "0" + n : "" + n; }

// MM:SS (FR-08)
function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return "00:00";
  return pad2(Math.floor(sec / 60)) + ":" + pad2(Math.floor(sec % 60));
}

function showToast(message) {
  let toast = $("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast-notification";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("toast-visible");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("toast-visible"), 2800);
}

// NFR-10: broken images are hidden instead of showing the broken-image icon.
// `error` doesn't bubble, so listen in the capture phase.
document.addEventListener("error", e => {
  if (e.target && e.target.tagName === "IMG") {
    e.target.style.visibility = "hidden";
  }
}, true);
document.addEventListener("load", e => {
  if (e.target && e.target.tagName === "IMG") {
    e.target.style.visibility = "";
  }
}, true);

function emptyMessage(text) {
  const p = document.createElement("p");
  p.className = "empty-msg";
  p.textContent = text;
  return p;
}

function loadingIndicator(text) {
  const d = document.createElement("div");
  d.className = "loading-indicator";
  d.innerHTML = '<div class="spinner"></div><span>' + esc(text || "Loading…") + "</span>";
  return d;
}

// ==========================================================================
// 6. ROUTING / VIEW SWITCHING  (FR-03) — client-side only, no page reloads
// ==========================================================================
const views = {
  home:     { el: $("Homepage"),     display: "flex"  },
  browse:   { el: $("searchPage"),   display: "block" },
  category: { el: $("categoryPage"), display: "block" },
  artist:   { el: $("artistPage"),   display: "block" },
  playlist: { el: $("playlistPage"), display: "flex"  },
  results:  { el: $("searchResults"), display: "flex" },
};
let currentView = "home";

function showView(name) {
  Object.keys(views).forEach(k => {
    views[k].el.style.display = (k === name) ? views[k].display : "none";
  });
  currentView = name;

  // Highlight sidebar menu
  document.querySelectorAll(".menu-item").forEach(m => {
    const active = (name === "home" && m.dataset.page === "home") ||
                   ((name === "browse" || name === "category") && m.dataset.page === "search");
    m.classList.toggle("active", active);
  });
  // Highlight active playlist in sidebar
  document.querySelectorAll(".playlist-item").forEach(p => {
    p.classList.toggle("active", name === "playlist" && Number(p.dataset.playlistId) === currentPlaylistId);
  });

  const scroller = views[name].el;
  if (scroller) scroller.scrollTop = 0;
}

// navigate(view, param, push) — opens a view and (optionally) records history
function navigate(view, param, push = true) {
  switch (view) {
    case "home":     renderHome(); showView("home"); break;
    case "browse":   openBrowse(); break;
    case "category": openCategory(param); break;
    case "artist":   openArtist(param); break;
    case "playlist": openPlaylist(param); break;
    case "results":  openResults(param); break;
    default:         renderHome(); showView("home"); view = "home";
  }
  if (push) history.pushState({ view, param: param === undefined ? null : param }, "");
}

window.addEventListener("popstate", e => {
  const st = e.state || { view: "home" };
  navigate(st.view, st.param, false);
});
history.replaceState({ view: "home", param: null }, "");

// ==========================================================================
// 7. PLAYBACK ENGINE — HTML5 audio (FR-05) + YouTube modal (FR-06)
//    One unified control surface (player bar) drives both engines.
// ==========================================================================
const audioPlayer     = $("audioPlayer");
const playerBar       = $("playerBar");
const playerThumb     = $("playerThumb");
const playerTitle     = $("playerTitle");
const playerArtist    = $("playerArtist");
const playerPlayPause = $("playerPlayPause");
const playerPrev      = $("playerPrev");
const playerNext      = $("playerNext");
const progressBar     = $("progressBar");
const playerCurrent   = $("playerCurrent");
const playerDuration  = $("playerDuration");
const volumeBar       = $("volumeBar");
const volumeIcon      = $("volumeIcon");
const ytModal         = $("ytModal");
const ytStatus        = $("ytStatus");

const Player = {
  queue: [],
  index: -1,
  current: null,
  mode: null,        // "audio" | "yt" | null
  token: 0,          // invalidates stale async YouTube lookups
  volume: 1,
  prevVolume: 1,
  yt: null,          // YT.Player instance
  ytReady: false,
  ytTimer: null,
  ytVideoId: null,
  seeking: false,
};

const ICON_PLAY  = '<i class="fa-solid fa-play"></i>';
const ICON_PAUSE = '<i class="fa-solid fa-pause"></i>';

function setPlayIcon(isPlaying) {
  playerPlayPause.innerHTML = isPlaying ? ICON_PAUSE : ICON_PLAY;
  document.body.classList.toggle("is-playing", isPlaying);
  refreshPlayingHighlights();
}

function isPlaying() {
  if (Player.mode === "audio") return !audioPlayer.paused;
  if (Player.mode === "yt" && Player.ytReady && Player.yt && Player.yt.getPlayerState) {
    return Player.yt.getPlayerState() === 1;
  }
  return false;
}

function resetProgressUI() {
  progressBar.value = 0;
  playerCurrent.textContent = "00:00";
  playerDuration.textContent = "00:00";
}

// ---- public API ----
// Play queue[index] and keep the whole list as the playback queue.
function playQueue(list, index) {
  if (!list || !list.length || index < 0 || index >= list.length) return;
  Player.queue = list.slice();
  Player.index = index;
  startCurrent();
}

function startCurrent() {
  const song = Player.queue[Player.index];
  if (!song) return;

  stopEngines();
  Player.current = song;
  Player.token++;

  // UI (the Now Playing panel opens only when the player first appears)
  const firstOpen = playerBar.style.display === "none";
  playerBar.style.display = "flex";
  document.body.classList.add("player-visible");
  playerThumb.src          = song.img || "";
  playerTitle.textContent  = song.title || "Unknown";
  playerArtist.textContent = song.artist || "";
  resetProgressUI();
  updateNowPlaying();
  if (firstOpen) $("nowPlayingSidebar").classList.add("open");

  // History (FR-28)
  addToHistory(song);

  if (song.src) playAudio(song);
  else playYouTube(song);
}

function stopEngines() {
  // HTML5 audio
  audioPlayer.pause();
  if (audioPlayer.getAttribute("src")) {
    audioPlayer.removeAttribute("src");
    audioPlayer.load();
  }
  // YouTube
  clearInterval(Player.ytTimer);
  Player.ytTimer = null;
  if (Player.yt && Player.ytReady) {
    try { Player.yt.stopVideo(); } catch (e) {}
  }
  Player.ytVideoId = null;
  hideYtModal();
  Player.mode = null;
}

// ---- HTML5 audio engine ----
function playAudio(song) {
  Player.mode = "audio";
  audioPlayer.volume = Player.volume;
  audioPlayer.src = song.src;
  audioPlayer.load();
  const p = audioPlayer.play();
  if (p && p.catch) {
    p.catch(err => {
      // Autoplay policy blocks are not file errors — let the user press play.
      if (err && err.name === "NotAllowedError") setPlayIcon(false);
    });
  }
}

audioPlayer.addEventListener("play",  () => { if (Player.mode === "audio") setPlayIcon(true); });
audioPlayer.addEventListener("pause", () => { if (Player.mode === "audio") setPlayIcon(false); });
audioPlayer.addEventListener("timeupdate", () => {
  if (Player.mode !== "audio" || Player.seeking) return;
  updateProgress(audioPlayer.currentTime, audioPlayer.duration);
});
audioPlayer.addEventListener("loadedmetadata", () => {
  if (Player.mode === "audio") playerDuration.textContent = formatTime(audioPlayer.duration);
});
audioPlayer.addEventListener("ended", () => { if (Player.mode === "audio") playNext(true); });
audioPlayer.addEventListener("error", () => {
  if (Player.mode !== "audio" || !audioPlayer.getAttribute("src")) return;
  // Local file missing / unsupported -> fall back to YouTube (FR-06)
  showToast("Audio unavailable — trying YouTube…");
  const song = Player.current;
  Player.mode = null;
  if (song) playYouTube(song);
});

function updateProgress(cur, dur) {
  playerCurrent.textContent = formatTime(cur);
  if (dur && isFinite(dur)) {
    playerDuration.textContent = formatTime(dur);
    progressBar.value = (cur / dur) * 100;
  }
}

// ---- YouTube engine ----
let ytApiPromise = null;
function loadYouTubeApi() {
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { ytApiPromise = null; reject(new Error("YouTube API failed to load")); };
    document.head.appendChild(s);
  });
  return ytApiPromise;
}

const ytIdCache = {};
const ytBackups = {};
async function resolveVideoId(song) {
  if (song.yt) return song.yt;
  const key = songKey(song);
  if (ytIdCache[key]) return ytIdCache[key];
  if (!YOUTUBE_API_KEY) return null;

  const q = encodeURIComponent(song.artist + " " + song.title + " audio");
  const url = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5&videoEmbeddable=true&videoSyndicated=true&q="
            + q + "&key=" + YOUTUBE_API_KEY;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(res.status + ": " + ((body && body.error && body.error.message) || "YouTube search failed"));
  }
  const data = await res.json();
  const ids = (data.items || []).map(item => item.id && item.id.videoId).filter(Boolean);
  if (!ids.length) return null;
  ytIdCache[key] = ids[0];
  ytBackups[key] = ids.slice(1);   // tried in turn if a video refuses to play here
  return ids[0];
}

function youtubeSearchLink(song) {
  return "https://www.youtube.com/results?search_query=" + encodeURIComponent(song.artist + " " + song.title);
}

function showYtModal(song) {
  $("ytModalTitle").textContent = song.title + " — " + song.artist;
  ytModal.classList.add("show");
  ytModal.setAttribute("aria-hidden", "false");
}

function hideYtModal() {
  ytModal.classList.remove("show");
  ytModal.setAttribute("aria-hidden", "true");
  ytStatus.innerHTML = "";
  ytStatus.style.display = "none";
}

function setYtStatus(html) {
  ytStatus.innerHTML = html;
  ytStatus.style.display = html ? "flex" : "none";
}

async function playYouTube(song) {
  const token = ++Player.token;
  Player.mode = "yt";
  showYtModal(song);
  setYtStatus('<div class="spinner"></div><span>Finding this song on YouTube…</span>');
  setPlayIcon(false);

  let videoId = null;
  try {
    videoId = await resolveVideoId(song);
  } catch (e) {
    if (token !== Player.token) return;
    console.warn("YouTube:", e);
    setYtStatus("<span>Couldn't search YouTube right now.<br><small>" + esc(e.message) + "</small></span>" +
      '<a target="_blank" rel="noopener" href="' + youtubeSearchLink(song) + '">Search on YouTube</a>');
    return;
  }
  if (token !== Player.token) return;

  if (!videoId) {
    setYtStatus("<span>No YouTube video is linked to this song yet.</span>" +
      '<a target="_blank" rel="noopener" href="' + youtubeSearchLink(song) + '">Search on YouTube</a>');
    return;
  }

  try {
    await loadYouTubeApi();
  } catch (e) {
    if (token !== Player.token) return;
    setYtStatus("<span>Couldn't load the YouTube player. Check your internet connection.</span>");
    return;
  }
  if (token !== Player.token) return;

  setYtStatus("");
  Player.ytVideoId = videoId;

  if (Player.yt && Player.ytReady) {
    Player.yt.setVolume(Player.volume * 100);
    Player.yt.loadVideoById(videoId);
    startYtTimer();
    return;
  }

  if (!Player.yt) {
    Player.yt = new YT.Player("ytPlayerMount", {
      width: "100%",
      height: "100%",
      videoId,
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
      events: {
        onReady: () => {
          Player.ytReady = true;
          Player.yt.setVolume(Player.volume * 100);
          if (Player.mode !== "yt" || !ytModal.classList.contains("show")) { Player.yt.stopVideo(); return; }
          // the user may have picked another song while the player was loading
          if (Player.ytVideoId && Player.ytVideoId !== videoId) Player.yt.loadVideoById(Player.ytVideoId);
          else Player.yt.playVideo();
          startYtTimer();
        },
        onStateChange: onYtStateChange,
        onError: () => {
          if (Player.mode !== "yt" || !Player.current) return;
          const key = songKey(Player.current);
          const next = (ytBackups[key] || []).shift();
          if (next) {
            ytIdCache[key] = Player.ytVideoId = next;
            Player.yt.loadVideoById(next);
            return;
          }
          setYtStatus("<span>This video can't be played here.</span>" +
            '<a target="_blank" rel="noopener" href="' +
            (Player.current ? youtubeSearchLink(Player.current) : "https://www.youtube.com") +
            '">Open on YouTube</a>');
        },
      },
    });
  }
}

function onYtStateChange(e) {
  if (Player.mode !== "yt") return;
  const S = YT.PlayerState;
  if (e.data === S.PLAYING) { setPlayIcon(true); startYtTimer(); }
  else if (e.data === S.PAUSED) { setPlayIcon(false); }
  else if (e.data === S.ENDED) { setPlayIcon(false); playNext(true); }
}

function startYtTimer() {
  clearInterval(Player.ytTimer);
  Player.ytTimer = setInterval(() => {
    if (Player.mode !== "yt" || !Player.ytReady || Player.seeking) return;
    try {
      updateProgress(Player.yt.getCurrentTime(), Player.yt.getDuration());
    } catch (e) {}
  }, 500);
}

$("ytModalClose").addEventListener("click", () => {
  // Closing the modal stops YouTube playback
  if (Player.mode === "yt") {
    Player.token++; // cancel a video that is still loading
    clearInterval(Player.ytTimer);
    if (Player.yt && Player.ytReady) { try { Player.yt.stopVideo(); } catch (e) {} }
    setPlayIcon(false);
  }
  hideYtModal();
});
ytModal.addEventListener("click", e => { if (e.target === ytModal) $("ytModalClose").click(); });

// ---- unified controls (FR-07, FR-08, FR-09) ----
function togglePlay() {
  if (!Player.current) return;
  if (Player.mode === "audio") {
    if (audioPlayer.paused) audioPlayer.play().catch(() => {}); else audioPlayer.pause();
  } else if (Player.mode === "yt" || Player.mode === null) {
    if (Player.mode === "yt" && Player.ytReady && ytModal.classList.contains("show")) {
      if (isPlaying()) Player.yt.pauseVideo(); else Player.yt.playVideo();
    } else {
      startCurrent(); // modal was closed -> reopen & replay
    }
  }
}

function playNext(auto) {
  if (Player.index < Player.queue.length - 1) {
    Player.index++;
    startCurrent();
  } else if (auto) {
    // end of queue
    setPlayIcon(false);
    resetProgressUI();
    if (Player.mode === "yt") hideYtModal();
  } else {
    showToast("This is the last song in the queue.");
  }
}

function playPrev() {
  let pos = 0;
  if (Player.mode === "audio") pos = audioPlayer.currentTime;
  else if (Player.mode === "yt" && Player.ytReady) { try { pos = Player.yt.getCurrentTime(); } catch (e) {} }

  if (pos > 3 || Player.index <= 0) {
    // restart the current song
    if (Player.mode === "audio") audioPlayer.currentTime = 0;
    else if (Player.mode === "yt" && Player.ytReady) Player.yt.seekTo(0, true);
    return;
  }
  Player.index--;
  startCurrent();
}

function closePlayer() {
  stopEngines();
  Player.token++;
  Player.current = null;
  Player.queue = [];
  Player.index = -1;
  playerBar.style.display = "none";
  document.body.classList.remove("player-visible");
  $("nowPlayingSidebar").classList.remove("open");
  setPlayIcon(false);
}

function applyVolume(v) {
  Player.volume = Math.max(0, Math.min(1, v));
  audioPlayer.volume = Player.volume;
  if (Player.yt && Player.ytReady) { try { Player.yt.setVolume(Player.volume * 100); } catch (e) {} }
  volumeBar.value = Player.volume * 100;
  const icon = Player.volume === 0 ? "fa-volume-xmark" : Player.volume < 0.5 ? "fa-volume-low" : "fa-volume-high";
  volumeIcon.innerHTML = '<i class="fa-solid ' + icon + '"></i>';
}

playerPlayPause.addEventListener("click", togglePlay);
playerNext.addEventListener("click", () => playNext(false));
playerPrev.addEventListener("click", playPrev);
$("playerClose").addEventListener("click", closePlayer);

progressBar.addEventListener("input", () => {
  Player.seeking = true;
  let dur = 0;
  if (Player.mode === "audio") dur = audioPlayer.duration;
  else if (Player.mode === "yt" && Player.ytReady) { try { dur = Player.yt.getDuration(); } catch (e) {} }
  if (dur && isFinite(dur)) playerCurrent.textContent = formatTime((progressBar.value / 100) * dur);
});
progressBar.addEventListener("change", () => {
  let dur = 0;
  if (Player.mode === "audio") dur = audioPlayer.duration;
  else if (Player.mode === "yt" && Player.ytReady) { try { dur = Player.yt.getDuration(); } catch (e) {} }
  if (dur && isFinite(dur)) {
    const t = (progressBar.value / 100) * dur;
    if (Player.mode === "audio") audioPlayer.currentTime = t;
    else Player.yt.seekTo(t, true);
  }
  Player.seeking = false;
});

volumeBar.addEventListener("input", () => applyVolume(parseFloat(volumeBar.value) / 100));
volumeIcon.addEventListener("click", () => {
  if (Player.volume > 0) { Player.prevVolume = Player.volume; applyVolume(0); }
  else applyVolume(Player.prevVolume || 1);
});

$("npToggleBtn").addEventListener("click", () => {
  if (!Player.current) { showToast("Play a song first."); return; }
  $("nowPlayingSidebar").classList.toggle("open");
});

// Space bar toggles play/pause (when not typing)
document.addEventListener("keydown", e => {
  const tag = (e.target.tagName || "").toLowerCase();
  if (e.code === "Space" && tag !== "input" && tag !== "textarea" && tag !== "button") {
    if (Player.current) { e.preventDefault(); togglePlay(); }
  }
});

// Mark the currently playing song in lists
function refreshPlayingHighlights() {
  const cur = Player.current ? songKey(Player.current) : null;
  document.querySelectorAll("[data-key]").forEach(el => {
    el.classList.toggle("now-playing", !!cur && el.dataset.key === cur && document.body.classList.contains("is-playing"));
  });
}

// ==========================================================================
// 8. RECENTLY PLAYED HISTORY  (FR-28, FR-29)
// ==========================================================================
let history_ = storageGet(HISTORY_KEY, [], Array.isArray);

function slimSong(s) {
  return { title: s.title, artist: s.artist, img: s.img || "", src: s.src || null, yt: s.yt || null, category: s.category || "" };
}

function addToHistory(song) {
  const k = songKey(song);
  history_ = history_.filter(s => songKey(s) !== k);
  history_.unshift(slimSong(song));
  history_ = history_.slice(0, MAX_HISTORY);
  storageSet(HISTORY_KEY, history_);
  if (currentView === "home") renderRecentSections();
}

function getHistory() {
  return history_.filter(s => s && s.title);
}

// ==========================================================================
// 9. HOME PAGE  (FR-11, FR-12, FR-13, FR-29)
// ==========================================================================
function makeSongCard(song, list, index) {
  const div = document.createElement("div");
  div.className = "card";
  div.dataset.key = songKey(song);
  div.innerHTML =
    '<div class="image-box"><img src="' + esc(song.img) + '" alt="' + esc(song.title) + '" />' +
    '<div class="play-btn"><i class="fa-solid fa-play"></i></div></div>' +
    "<h4>" + esc(song.title) + "</h4><p>" + esc(song.artist) + "</p>";
  div.addEventListener("click", () => {
    if (suppressClick) return;
    div.classList.add("card-pressed");
    setTimeout(() => div.classList.remove("card-pressed"), 150);
    playQueue(list, index);
  });
  return div;
}

function makeArtistCard(artist) {
  const div = document.createElement("div");
  div.className = "artist-card";
  div.innerHTML =
    '<div class="image-box"><img src="' + esc(artist.img) + '" alt="' + esc(artist.name) + '" />' +
    '<div class="play-btn"><i class="fa-solid fa-play"></i></div></div>' +
    "<h4>" + esc(artist.name) + "</h4>";
  div.addEventListener("click", () => { if (!suppressClick) navigate("artist", artist.name); });
  return div;
}

function makeRecentItem(song, list, index) {
  const div = document.createElement("div");
  div.className = "recent-item";
  div.dataset.key = songKey(song);
  div.innerHTML =
    '<img src="' + esc(song.img) + '" alt="' + esc(song.title) + '" /><span>' + esc(song.title) + "</span>" +
    '<div class="recent-play-btn"><i class="fa-solid fa-play"></i></div>';
  div.addEventListener("click", () => playQueue(list, index));
  return div;
}

function renderRecentSections() {
  const hist = getHistory();

  // FR-11: quick-access grid -> recently played, topped up with featured songs
  const featured = featuredTitles.map(findSongByTitle).filter(Boolean);
  const grid = [];
  const seen = new Set();
  hist.concat(featured).forEach(s => {
    const k = songKey(s);
    if (!seen.has(k) && grid.length < 6) { seen.add(k); grid.push(s); }
  });
  const recentGrid = $("recentGrid");
  recentGrid.innerHTML = "";
  grid.forEach((s, i) => recentGrid.appendChild(makeRecentItem(s, grid, i)));

  // FR-29: Recently Played row — dynamic from stored history
  const rc = $("recentCards");
  rc.innerHTML = "";
  if (hist.length === 0) {
    rc.appendChild(emptyMessage("Songs you play will show up here."));
  } else {
    hist.forEach((s, i) => rc.appendChild(makeSongCard(s, hist, i)));
  }
  refreshPlayingHighlights();
}

function renderHome() {
  const hour = new Date().getHours();
  $("greeting").textContent = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + ", " + userName;

  // Trending (FR-12)
  const trending = trendingTitles.map(findSongByTitle).filter(Boolean);
  const tc = $("trendingCards");
  tc.innerHTML = "";
  trending.forEach((s, i) => tc.appendChild(makeSongCard(s, trending, i)));

  // Popular artists (FR-13)
  const ac = $("artistCards");
  ac.innerHTML = "";
  popularArtists.forEach(a => ac.appendChild(makeArtistCard(a)));

  renderRecentSections();
}

// ==========================================================================
// 10. BROWSE + CATEGORY PAGES  (FR-15, FR-16)
// ==========================================================================
function openBrowse() {
  resetBrowseSearch();
  showView("browse");
  $("searchPageInput").focus();
}

document.querySelectorAll(".browse-card").forEach(card => {
  card.addEventListener("click", () => navigate("category", card.dataset.category));
});

function openCategory(cat) {
  const card  = document.querySelector('.browse-card[data-category="' + cat + '"]');
  const name  = card ? card.querySelector("h3").textContent : cat;
  const color = categoryColors[cat] || "#d956dd";

  $("categoryHeader").style.background = "linear-gradient(to bottom, " + color + " 0%, #252525 100%)";
  $("categoryHeader").innerHTML = "<h1>" + esc(name) + "</h1>";
  document.querySelector(".category-content").style.background =
    "linear-gradient(to bottom, " + color + "33 0%, #121212 60%)";
  $("categoryTitle").textContent = name;

  const box = $("categoryCards");
  box.innerHTML = "";
  const songs = songsForCategory(cat);
  if (songs.length === 0) box.appendChild(emptyMessage("No songs available in this category yet."));
  else songs.forEach((s, i) => box.appendChild(makeSongCard(s, songs, i)));

  showView("category");
  refreshPlayingHighlights();
}

// ==========================================================================
// 11. ARTIST PAGE — Wikipedia + Audius  (FR-14, NFR-03, NFR-09)
// ==========================================================================
const artistCache = {};

async function fetchWikiBio(name) {
  const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*" +
    "&generator=search&gsrlimit=5&prop=extracts&exintro=1&explaintext=1&exlimit=max" +
    "&gsrsearch=" + encodeURIComponent(name + " singer");
  const res = await fetch(url);
  if (!res.ok) throw new Error("Wikipedia request failed (" + res.status + ")");
  const data = await res.json();
  const pages = Object.values((data.query && data.query.pages) || {});
  // Only accept a page titled after the artist, so we never show someone else's bio
  const page = pages.find(p => p.title.replace(/\s*\(.*\)$/, "").toLowerCase() === name.toLowerCase());
  return (page && page.extract) || "";
}

async function fetchAudiusTracks(name) {
  const key = AUDIUS_API_KEY ? "&api_key=" + encodeURIComponent(AUDIUS_API_KEY) : "";
  const res = await fetch("https://api.audius.co/v1/tracks/search?query=" + encodeURIComponent(name) + key);
  if (!res.ok) throw new Error("Audius request failed (" + res.status + ")");
  const data = await res.json();
  return (data.data || [])
    .filter(t => t.is_streamable !== false && !t.is_stream_gated)
    .map(t => ({
      name: t.title,
      artist: (t.user && t.user.name) || name,
      img: (t.artwork && t.artwork["150x150"]) || "",
      stream: "https://api.audius.co/v1/tracks/" + t.id + "/stream" + (key ? "?" + key.slice(1) : ""),
    }));
}

// Both calls run in parallel; a missing bio must not hide the songs
async function fetchArtistData(name) {
  if (artistCache[name]) return artistCache[name];
  const [bio, tracks] = await Promise.allSettled([fetchWikiBio(name), fetchAudiusTracks(name)]);
  if (tracks.status === "rejected") throw tracks.reason;
  const result = { bio: bio.status === "fulfilled" ? bio.value : "", tracks: tracks.value };
  if (bio.status === "fulfilled") artistCache[name] = result;
  return result;
}

let artistPageSongs = [];
let artistRequestId = 0;

function makeTrackRow(song, list, index, num) {
  const row = document.createElement("div");
  row.className = "pl-track-row artist-track-row";
  row.dataset.key = songKey(song);
  row.innerHTML =
    '<span class="pl-track-num">' + num + "</span>" +
    '<img class="pl-track-img" src="' + esc(song.img) + '" alt="" />' +
    '<div class="pl-track-info"><div class="pl-track-title">' + esc(song.title) + "</div>" +
    '<div class="pl-track-artist">' + esc(song.artist) + (song.plays ? " • " + esc(song.plays) + " plays" : "") + "</div></div>" +
    '<button class="pl-track-play"><i class="fa-solid fa-play"></i></button>';
  row.addEventListener("click", () => playQueue(list, index));
  return row;
}

async function openArtist(name) {
  const artist = getAllArtists().find(a => a.name.toLowerCase() === String(name).toLowerCase())
              || { name, lastfm: name, img: "" };
  const reqId = ++artistRequestId;

  // Header
  $("artistHeroName").textContent = artist.name;
  $("artistHeroImg").src = artist.img || "";
  $("artistListeners").textContent = "";
  $("artistBio").textContent = "";
  $("artistAboutTitle").style.display = "none";
  $("artistTracks").innerHTML = "";
  $("artistTracks").appendChild(loadingIndicator("Loading songs…"));
  $("artistLocal").innerHTML = "";
  $("artistLocalTitle").style.display = "none";
  artistPageSongs = [];
  showView("artist");

  // Songs of this artist already available in Wavyfy
  const local = songsByArtist(artist.name);
  if (local.length) {
    $("artistLocalTitle").style.display = "";
    local.forEach((s, i) => $("artistLocal").appendChild(makeTrackRow(s, local, i, i + 1)));
  }

  try {
    const data = await fetchArtistData(artist.lastfm || artist.name);
    if (reqId !== artistRequestId) return; // user navigated away

    // Bio
    if (data.bio) {
      $("artistAboutTitle").style.display = "";
      $("artistBio").textContent = data.bio;
    }

    // Top 10 tracks
    const box = $("artistTracks");
    box.innerHTML = "";
    const tracks = data.tracks.slice(0, 10);
    if (tracks.length === 0) {
      box.appendChild(emptyMessage("No songs found for this artist."));
      return;
    }
    artistPageSongs = tracks.map(t => {
      const match = songsDatabase.find(s => s.title.toLowerCase() === String(t.name).toLowerCase() &&
                                            s.artist.toLowerCase().includes(artist.name.toLowerCase()));
      if (match) return match;
      return {
        title: t.name, artist: t.artist || artist.name,
        img: t.img || artist.img, src: t.stream, yt: null, category: "online",
      };
    });
    artistPageSongs.forEach((s, i) => box.appendChild(makeTrackRow(s, artistPageSongs, i, i + 1)));
    refreshPlayingHighlights();
  } catch (err) {
    if (reqId !== artistRequestId) return;
    console.warn("Artist page:", err);
    // NFR-09: friendly error, app keeps working
    const box = $("artistTracks");
    box.innerHTML = "";
    const msg = emptyMessage("We couldn't load this artist's songs right now. Please check your internet connection and try again.");
    box.appendChild(msg);
    const retry = document.createElement("button");
    retry.className = "retry-btn";
    retry.textContent = "Try again";
    retry.addEventListener("click", () => openArtist(artist.name));
    box.appendChild(retry);
  }
}

$("artistPlayAll").addEventListener("click", () => {
  const list = artistPageSongs.length ? artistPageSongs : songsByArtist($("artistHeroName").textContent);
  if (!list.length) { showToast("No songs to play yet."); return; }
  playQueue(list, 0);
});

// ==========================================================================
// 12. SEARCH  (FR-17 .. FR-20)
// ==========================================================================
const mainSearchInput = $("mainSearchInput");
const searchClearBtn  = $("searchClearBtn");
const searchDropdown  = $("searchDropdown");
const searchPageInput = $("searchPageInput");
const searchPageClear = $("searchPageClear");

function highlight(text, query) {
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i === -1) return esc(text);
  return esc(text.slice(0, i)) + '<span class="bold-match">' + esc(text.slice(i, i + query.length)) + "</span>" + esc(text.slice(i + query.length));
}

// --- FR-17: live dropdown (songs + artists) ---
function renderDropdown(query) {
  const songs   = searchSongs(query).slice(0, 5);
  const artists = searchArtists(query).slice(0, 3);
  searchDropdown.innerHTML = "";

  artists.forEach(a => {
    const item = document.createElement("div");
    item.className = "dropdown-item";
    item.innerHTML =
      '<img class="dd-thumb dd-thumb-round" src="' + esc(a.img) + '" alt="" />' +
      '<div class="dd-text"><div class="dd-title">' + highlight(a.name, query) + '</div><div class="dd-sub">Artist</div></div>';
    item.addEventListener("click", () => {
      searchDropdown.classList.remove("visible");
      clearMainSearch(false);
      navigate("artist", a.name);
    });
    searchDropdown.appendChild(item);
  });

  songs.forEach((s, i) => {
    const item = document.createElement("div");
    item.className = "dropdown-item";
    item.innerHTML =
      '<img class="dd-thumb" src="' + esc(s.img) + '" alt="" />' +
      '<div class="dd-text"><div class="dd-title">' + highlight(s.title, query) + '</div><div class="dd-sub">Song • ' + esc(s.artist) + "</div></div>" +
      '<div class="dropdown-play-btn"><i class="fa-solid fa-play"></i></div>';
    item.addEventListener("click", () => {
      searchDropdown.classList.remove("visible");
      playQueue(songs, i);
    });
    searchDropdown.appendChild(item);
  });

  searchDropdown.classList.toggle("visible", !!(songs.length || artists.length));
  addDropdownOnline(query);
}

// Audius songs under the local matches in the dropdown
let ddOnlineId = 0;
let ddOnlineTimer = null;

function cancelDropdownOnline() {
  clearTimeout(ddOnlineTimer);
  ddOnlineId++;
}

function addDropdownOnline(query) {
  cancelDropdownOnline();
  const id = ddOnlineId;
  ddOnlineTimer = setTimeout(async () => {
    let tracks;
    try { tracks = await fetchAudiusTracks(query); }
    catch (e) { console.warn("Audius:", e); return; }
    if (id !== ddOnlineId || mainSearchInput.value.trim() !== query) return;
    const songs = tracks.slice(0, 5).map(t => ({
      title: t.name, artist: t.artist, img: t.img,
      src: t.stream, yt: null, category: "online",
    }));
    songs.forEach((s, i) => {
      const item = document.createElement("div");
      item.className = "dropdown-item";
      item.innerHTML =
        '<img class="dd-thumb" src="' + esc(s.img) + '" alt="" />' +
        '<div class="dd-text"><div class="dd-title">' + highlight(s.title, query) + '</div><div class="dd-sub">Online • ' + esc(s.artist) + "</div></div>" +
        '<div class="dropdown-play-btn"><i class="fa-solid fa-play"></i></div>';
      item.addEventListener("click", () => {
        searchDropdown.classList.remove("visible");
        playQueue(songs, i);
      });
      searchDropdown.appendChild(item);
    });
    if (songs.length) searchDropdown.classList.add("visible");
  }, 500);
}

mainSearchInput.addEventListener("input", () => {
  const q = mainSearchInput.value.trim();
  searchClearBtn.style.display = q ? "inline-flex" : "none";
  if (!q) { cancelDropdownOnline(); searchDropdown.classList.remove("visible"); searchDropdown.innerHTML = ""; return; }
  renderDropdown(q);
});

// Online songs from Audius for the results pages
let onlineSearchId = 0;
let onlineSearchTimer = null;

function addOnlineResults(box, query, isCurrent) {
  clearTimeout(onlineSearchTimer);
  const id = ++onlineSearchId;
  const section = document.createElement("div");
  section.appendChild(loadingIndicator("Searching online…"));
  box.appendChild(section);

  onlineSearchTimer = setTimeout(async () => {
    try {
      const tracks = await fetchAudiusTracks(query);
      if (id !== onlineSearchId || !isCurrent()) return;
      const songs = tracks.slice(0, 20).map(t => ({
        title: t.name, artist: t.artist, img: t.img,
        src: t.stream, yt: null, category: "online",
      }));
      section.innerHTML = "";
      if (!songs.length) { section.appendChild(emptyMessage("No online songs found.")); return; }
      const h = document.createElement("h2"); h.className = "results-heading"; h.textContent = "Online songs";
      const row = document.createElement("div"); row.className = "results-row";
      songs.forEach((s, i) => row.appendChild(makeSongCard(s, songs, i)));
      section.appendChild(h); section.appendChild(row);
      refreshPlayingHighlights();
    } catch (err) {
      if (id !== onlineSearchId) return;
      section.innerHTML = "";
      section.appendChild(emptyMessage("Online search is unavailable right now."));
    }
  }, 500);
}

// --- FR-18: Enter / submit -> full results page ---
$("mainSearchForm").addEventListener("submit", e => {
  e.preventDefault();
  const q = mainSearchInput.value.trim();
  if (!q) return;
  cancelDropdownOnline();
  searchDropdown.classList.remove("visible");
  navigate("results", q);
});

function openResults(query) {
  mainSearchInput.value = query;
  searchClearBtn.style.display = query ? "inline-flex" : "none";
  const box = $("searchResults");
  box.innerHTML = "";

  const songs   = searchSongs(query);
  const artists = searchArtists(query);

  if (artists.length) {
    const h = document.createElement("h2"); h.className = "results-heading"; h.textContent = "Artists";
    const row = document.createElement("div"); row.className = "results-row";
    artists.slice(0, 8).forEach(a => row.appendChild(makeArtistCard(a)));
    box.appendChild(h); box.appendChild(row);
  }
  if (songs.length) {
    const h = document.createElement("h2"); h.className = "results-heading"; h.textContent = "Songs";
    const row = document.createElement("div"); row.className = "results-row";
    songs.forEach((s, i) => row.appendChild(makeSongCard(s, songs, i)));
    box.appendChild(h); box.appendChild(row);
  }
  showView("results");
  addOnlineResults(box, query, () => mainSearchInput.value.trim() === query);
  refreshPlayingHighlights();
}

// --- FR-20: clear button resets search state ---
function clearMainSearch(goHome) {
  mainSearchInput.value = "";
  searchClearBtn.style.display = "none";
  searchDropdown.classList.remove("visible");
  searchDropdown.innerHTML = "";
  if (goHome && currentView === "results") navigate("home");
}
searchClearBtn.addEventListener("click", () => { clearMainSearch(true); mainSearchInput.focus(); });

document.addEventListener("click", e => {
  if (!e.target.closest(".search-wrapper")) searchDropdown.classList.remove("visible");
});

// --- FR-19: Browse page search input ---
function resetBrowseSearch() {
  searchPageInput.value = "";
  searchPageClear.style.display = "none";
  $("searchPageResults").style.display = "none";
  $("searchPageResults").innerHTML = "";
  $("browseSection").style.display = "";
}

searchPageInput.addEventListener("input", () => {
  const q = searchPageInput.value.trim();
  searchPageClear.style.display = q ? "inline-flex" : "none";
  const out = $("searchPageResults");
  if (!q) { resetBrowseSearch(); return; }

  $("browseSection").style.display = "none";
  out.style.display = "block";
  out.innerHTML = "";

  const songs = searchSongs(q), artists = searchArtists(q);
  if (artists.length) {
    const h = document.createElement("h2"); h.className = "results-heading"; h.textContent = "Artists";
    const row = document.createElement("div"); row.className = "results-row";
    artists.slice(0, 8).forEach(a => row.appendChild(makeArtistCard(a)));
    out.appendChild(h); out.appendChild(row);
  }
  if (songs.length) {
    const h = document.createElement("h2"); h.className = "results-heading"; h.textContent = "Songs";
    const row = document.createElement("div"); row.className = "results-row";
    songs.forEach((s, i) => row.appendChild(makeSongCard(s, songs, i)));
    out.appendChild(h); out.appendChild(row);
  }
  addOnlineResults(out, q, () => searchPageInput.value.trim() === q);
  refreshPlayingHighlights();
});
searchPageClear.addEventListener("click", () => { resetBrowseSearch(); searchPageInput.focus(); });

// ==========================================================================
// 13. PLAYLISTS  (FR-21 .. FR-27) — persisted in LocalStorage
// ==========================================================================
const validPlaylists = v => v && typeof v === "object" && !Array.isArray(v);
let playlists = storageGet(PLAYLISTS_KEY, {}, validPlaylists);
let currentPlaylistId = null;

// Sanitize anything read from storage (NFR-11)
Object.keys(playlists).forEach(id => {
  const p = playlists[id];
  if (!p || typeof p !== "object" || !Array.isArray(p.songs)) { delete playlists[id]; return; }
  p.id = Number(id);
  p.name = typeof p.name === "string" && p.name.trim() ? p.name : "My Playlist #" + id;
  p.songs = p.songs.filter(s => s && s.title);
  if (typeof p.cover !== "string") p.cover = null;
});

function savePlaylists() {
  const ok = storageSet(PLAYLISTS_KEY, playlists);
  if (!ok) showToast("Storage is full — couldn't save your playlists.");
}

function nextPlaylistId() {
  const ids = Object.keys(playlists).map(Number);
  return ids.length ? Math.max.apply(null, ids) + 1 : 1;
}

// ---- sidebar list (FR-01) ----
function renderSidebarPlaylists() {
  const box = $("playlistContainer");
  box.innerHTML = "";
  Object.values(playlists).sort((a, b) => b.id - a.id).forEach(pl => {
    const item = document.createElement("div");
    item.className = "playlist-item";
    item.dataset.playlistId = pl.id;
    const thumb = pl.cover
      ? '<img src="' + esc(pl.cover) + '" class="sidebar-thumb-img" alt="" />'
      : '<i class="fa-solid fa-music sidebar-thumb-icon"></i>';
    item.innerHTML =
      '<div class="sidebar-row">' +
      '<div class="sidebar-thumb">' + thumb + "</div>" +
      '<div class="sidebar-text"><h4>' + esc(pl.name) + '</h4>' +
      '<div class="playlist-song">Playlist • ' + esc(userName) + "</div></div>" +
      '<button class="sidebar-delete-btn" title="Delete"><i class="fa-solid fa-xmark"></i></button></div>';
    item.addEventListener("click", e => {
      if (e.target.closest(".sidebar-delete-btn")) return;
      navigate("playlist", pl.id);
    });
    item.querySelector(".sidebar-delete-btn").addEventListener("click", e => {
      e.stopPropagation();
      confirmDeletePlaylist(pl.id);
    });
    box.appendChild(item);
  });
}

// ---- FR-21: create ----
$("createPlaylistBtn").addEventListener("click", () => {
  const id = nextPlaylistId();
  playlists[id] = { id, name: "My Playlist #" + id, songs: [], cover: null };
  savePlaylists();
  renderSidebarPlaylists();
  navigate("playlist", id);
});

// ---- open playlist page ----
const playlistNameDisplay = $("playlistNameDisplay");
const playlistNameInput   = $("playlistNameInput");
const playlistCoverEl     = $("playlistCover");
const coverInput          = $("coverInput");
const playlistTracks      = $("playlistTracks");
const playlistFindBox     = $("playlistFindBox");
const playlistSearchInput = $("playlistSearchInput");
const playlistSearchResults = $("playlistSearchResults");

function openPlaylist(id) {
  id = Number(id);
  const pl = playlists[id];
  if (!pl) { showToast("That playlist no longer exists."); navigate("home", undefined, false); return; }
  currentPlaylistId = id;

  playlistNameDisplay.style.display = "";
  playlistNameInput.style.display = "none";
  renderPlaylistHeader();
  playlistSearchInput.value = "";
  playlistFindBox.style.display = "";
  renderPlaylistTracks();
  renderPlaylistSearch("");
  showView("playlist");
}

function renderPlaylistHeader() {
  const pl = playlists[currentPlaylistId];
  if (!pl) return;
  playlistNameDisplay.textContent = pl.name;
  playlistNameInput.value = pl.name;
  playlistCoverEl.innerHTML = "";
  if (pl.cover) {
    const img = document.createElement("img");
    img.src = pl.cover; img.alt = "";
    playlistCoverEl.appendChild(img);
  } else {
    playlistCoverEl.innerHTML = '<i class="fa-solid fa-music"></i>';
  }
  const ov = document.createElement("div");
  ov.className = "cover-overlay";
  ov.innerHTML = '<i class="fa-solid fa-pen"></i><span>Choose photo</span>';
  playlistCoverEl.appendChild(ov);
  const n = pl.songs.length;
  $("playlistOwner").textContent = userName + " • " + n + (n === 1 ? " song" : " songs");
}

function renderPlaylistTracks() {
  const pl = playlists[currentPlaylistId];
  playlistTracks.innerHTML = "";
  if (!pl) return;
  if (pl.songs.length === 0) {
    const p = document.createElement("p");
    p.className = "playlist-empty-msg";
    p.textContent = "Add songs to your playlist";
    playlistTracks.appendChild(p);
    return;
  }

  pl.songs.forEach((song, i) => {
    const row = document.createElement("div");
    row.className = "pl-track-row";
    row.dataset.key = songKey(song);
    row.innerHTML =
      '<span class="pl-track-num">' + (i + 1) + "</span>" +
      '<img class="pl-track-img" src="' + esc(song.img) + '" alt="" />' +
      '<div class="pl-track-info"><div class="pl-track-title">' + esc(song.title) + "</div>" +
      '<div class="pl-track-artist">' + esc(song.artist) + "</div></div>" +
      '<button class="pl-track-play" title="Play"><i class="fa-solid fa-play"></i></button>' +
      '<button class="pl-track-dots" title="More"><i class="fa-solid fa-ellipsis"></i></button>';

    row.addEventListener("click", e => {
      if (e.target.closest(".pl-track-dots")) return;
      playQueue(pl.songs, i);
    });

    // FR-25: remove song via the "..." menu
    row.querySelector(".pl-track-dots").addEventListener("click", e => {
      e.stopPropagation();
      document.querySelectorAll(".track-context-menu").forEach(m => m.remove());
      const menu = document.createElement("div");
      menu.className = "track-context-menu";
      menu.innerHTML = '<button class="track-menu-item"><i class="fa-solid fa-trash"></i> Remove from this playlist</button>';
      document.body.appendChild(menu);
      const rect = e.currentTarget.getBoundingClientRect();
      menu.style.top  = rect.bottom + 8 + "px";
      menu.style.left = Math.max(8, rect.left - menu.offsetWidth + rect.width) + "px";
      menu.querySelector(".track-menu-item").addEventListener("click", () => {
        removeSongFromPlaylist(i);
        menu.remove();
      });
      setTimeout(() => document.addEventListener("click", () => menu.remove(), { once: true }), 0);
    });

    playlistTracks.appendChild(row);
  });
  refreshPlayingHighlights();
}

// ---- FR-24: add songs ----
function addSongToPlaylist(song) {
  const pl = playlists[currentPlaylistId];
  if (!pl) return;
  if (pl.songs.some(s => songKey(s) === songKey(song))) return;
  pl.songs.push(slimSong(song));
  savePlaylists();
  renderPlaylistHeader();
  renderPlaylistTracks();
  renderSidebarPlaylists();
}

function removeSongFromPlaylist(index) {
  const pl = playlists[currentPlaylistId];
  if (!pl) return;
  pl.songs.splice(index, 1);
  savePlaylists();
  renderPlaylistHeader();
  renderPlaylistTracks();
  renderPlaylistSearch(playlistSearchInput.value);
  showToast("Song removed");
}

function renderPlaylistSearch(query) {
  const pl = playlists[currentPlaylistId];
  const q = query.trim();
  playlistSearchResults.innerHTML = "";

  let results;
  if (q) results = searchSongs(q);
  else results = songsDatabase.filter(s => s.category !== "search-only").slice(0, 12);

  if (results.length === 0) {
    playlistSearchResults.appendChild(emptyMessage("No results found."));
    return;
  }

  results.forEach(song => {
    const added = pl && pl.songs.some(s => songKey(s) === songKey(song));
    const row = document.createElement("div");
    row.className = "pl-result-row";
    row.innerHTML =
      '<img class="pl-result-img" src="' + esc(song.img) + '" alt="" />' +
      '<div class="pl-result-info"><div class="pl-result-title">' + esc(song.title) + "</div>" +
      '<div class="pl-result-artist">' + esc(song.artist) + "</div></div>" +
      '<button class="pl-add-btn' + (added ? " added" : "") + '">' + (added ? "Added" : "Add") + "</button>";
    const btn = row.querySelector(".pl-add-btn");
    btn.addEventListener("click", e => {
      e.stopPropagation();
      if (btn.classList.contains("added")) return;
      addSongToPlaylist(song);
      btn.textContent = "Added";
      btn.classList.add("added");
      showToast('"' + song.title + '" added');
    });
    playlistSearchResults.appendChild(row);
  });
}

playlistSearchInput.addEventListener("input", () => renderPlaylistSearch(playlistSearchInput.value));
$("plFindClose").addEventListener("click", () => { playlistFindBox.style.display = "none"; });
$("addSongsBtn").addEventListener("click", () => {
  playlistFindBox.style.display = "";
  playlistSearchInput.focus();
});

// ---- FR-26: Play All ----
$("playAllBtn").addEventListener("click", () => {
  const pl = playlists[currentPlaylistId];
  if (!pl || pl.songs.length === 0) { showToast("Add some songs first."); return; }
  playQueue(pl.songs, 0);
});

// ---- FR-22: rename by clicking the title ----
playlistNameDisplay.addEventListener("click", () => {
  playlistNameDisplay.style.display = "none";
  playlistNameInput.style.display = "";
  playlistNameInput.value = playlistNameDisplay.textContent;
  playlistNameInput.focus();
  playlistNameInput.select();
});

function commitPlaylistName() {
  const pl = playlists[currentPlaylistId];
  const v = playlistNameInput.value.trim();
  if (pl && v && v !== pl.name) {
    pl.name = v;
    savePlaylists();
    renderSidebarPlaylists();
  }
  playlistNameDisplay.textContent = pl ? pl.name : "";
  playlistNameInput.style.display = "none";
  playlistNameDisplay.style.display = "";
}
playlistNameInput.addEventListener("blur", commitPlaylistName);
playlistNameInput.addEventListener("keydown", e => {
  if (e.key === "Enter") playlistNameInput.blur();
  if (e.key === "Escape") { playlistNameInput.value = playlistNameDisplay.textContent; playlistNameInput.blur(); }
});

// ---- FR-23: custom cover (resized to keep LocalStorage small) ----
playlistCoverEl.addEventListener("click", () => coverInput.click());

function resizeImageToDataUrl(file, maxSize) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("bad image"));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

coverInput.addEventListener("change", async e => {
  const file = e.target.files[0];
  coverInput.value = "";
  const pl = playlists[currentPlaylistId];
  if (!file || !pl) return;
  if (!file.type.startsWith("image/")) { showToast("Please choose an image file."); return; }
  try {
    pl.cover = await resizeImageToDataUrl(file, 400);
    savePlaylists();
    renderPlaylistHeader();
    renderSidebarPlaylists();
    showToast("Cover updated");
  } catch (err) {
    showToast("Couldn't use that image.");
  }
});

// ---- delete playlist ----
function confirmDeletePlaylist(id) {
  const pl = playlists[id];
  const overlay = document.createElement("div");
  overlay.className = "delete-popup-overlay";
  overlay.innerHTML =
    '<div class="delete-popup"><h3>Delete playlist?</h3>' +
    "<p>Are you sure you want to delete \u201C" + esc(pl ? pl.name : "this playlist") + "\u201D?</p>" +
    '<div class="delete-popup-btns"><button class="btn-quit">Cancel</button><button class="btn-delete">Delete</button></div></div>';
  document.body.appendChild(overlay);
  overlay.querySelector(".btn-quit").addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelector(".btn-delete").addEventListener("click", () => {
    delete playlists[id];
    savePlaylists();
    renderSidebarPlaylists();
    overlay.remove();
    if (currentPlaylistId === id) { currentPlaylistId = null; navigate("home"); }
    showToast("Playlist deleted");
  });
}

// ==========================================================================
// 14. NOW PLAYING SIDEBAR  (FR-10)
// ==========================================================================
const nowPlayingSidebar = $("nowPlayingSidebar");
$("npCloseBtn").addEventListener("click", () => nowPlayingSidebar.classList.remove("open"));

function updateNowPlaying() {
  const song = Player.current;
  if (!song) return;
  if (song.img) {
    $("npArt").src = song.img;
    $("npArt").style.display = "block";
    $("npArtPlaceholder").style.display = "none";
  } else {
    $("npArt").style.display = "none";
    $("npArtPlaceholder").style.display = "flex";
  }
  $("npTitle").textContent  = song.title || "Unknown";
  $("npArtist").textContent = song.artist || "—";

  // Up Next = everything after the current track
  const q = $("npQueue");
  q.innerHTML = "";
  const upcoming = Player.queue.slice(Player.index + 1);
  if (upcoming.length === 0) {
    q.appendChild(emptyMessage("Nothing up next."));
    return;
  }
  upcoming.forEach((track, k) => {
    const item = document.createElement("div");
    item.className = "np-queue-item";
    item.innerHTML =
      '<img class="np-queue-img" src="' + esc(track.img) + '" alt="" />' +
      '<div class="np-queue-info"><div class="np-queue-title">' + esc(track.title) + "</div>" +
      '<div class="np-queue-artist">' + esc(track.artist) + "</div></div>";
    item.addEventListener("click", () => { Player.index = Player.index + 1 + k; startCurrent(); });
    q.appendChild(item);
  });
}

// ==========================================================================
// 15. MISC UI  (scroll buttons FR-04, drag scroll, sidebar resize, nav)
// ==========================================================================
let suppressClick = false;

// FR-04: chevron scroll buttons
document.querySelectorAll("section").forEach(section => {
  const left = section.querySelector(".scroll-left");
  const right = section.querySelector(".scroll-right");
  const box = section.querySelector(".card-container");
  if (!box) return;
  if (left)  left.addEventListener("click",  () => box.scrollBy({ left: -320, behavior: "smooth" }));
  if (right) right.addEventListener("click", () => box.scrollBy({ left:  320, behavior: "smooth" }));
});

// Drag-to-scroll on card rows (a drag never counts as a click)
document.querySelectorAll(".card-container").forEach(box => {
  let down = false, startX = 0, startLeft = 0, moved = 0;
  box.addEventListener("mousedown", e => {
    down = true; moved = 0;
    startX = e.pageX; startLeft = box.scrollLeft;
  });
  window.addEventListener("mouseup", () => {
    if (!down) return;
    down = false;
    box.classList.remove("dragging");
    if (moved > 5) { suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); }
  });
  box.addEventListener("mousemove", e => {
    if (!down) return;
    const dx = e.pageX - startX;
    moved = Math.max(moved, Math.abs(dx));
    if (moved > 5) {
      box.classList.add("dragging");
      box.scrollLeft = startLeft - dx;
    }
  });
});

// Sidebar navigation
document.querySelectorAll(".menu-item").forEach(item => {
  item.addEventListener("click", () => navigate(item.dataset.page === "search" ? "browse" : "home"));
});
$("logo").addEventListener("click", () => navigate("home"));

// Logout (FR-02)
$("logoutBtn").addEventListener("click", () => {
  closePlayer();
  localStorage.removeItem(SESSION_KEY);
  window.location.href = "index.html";
});
$("userName").textContent = "Hi, " + userName;

// Sidebar drag-to-resize handle
(function setupSidebarResize() {
  const sidebar = $("sidebar");
  const handle = document.createElement("div");
  handle.className = "sidebar-resize-handle";
  document.body.appendChild(handle);

  const place = () => { handle.style.left = sidebar.getBoundingClientRect().right + "px"; };
  new ResizeObserver(place).observe(sidebar);
  window.addEventListener("resize", place);
  place();

  let resizing = false, startX = 0, startW = 0;
  handle.addEventListener("mousedown", e => {
    resizing = true; startX = e.clientX; startW = sidebar.offsetWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    handle.classList.add("active");
    e.preventDefault();
  });
  document.addEventListener("mousemove", e => {
    if (!resizing) return;
    sidebar.style.width = Math.min(400, Math.max(200, startW + e.clientX - startX)) + "px";
    place();
  });
  document.addEventListener("mouseup", () => {
    if (!resizing) return;
    resizing = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    handle.classList.remove("active");
  });
})();

// ==========================================================================
// 16. BOOT
// ==========================================================================
// Elements that start hidden
["searchPageClear", "searchPageResults", "categoryPage", "artistPage", "artistLocalTitle",
 "artistAboutTitle", "playlistPage", "playlistNameInput", "searchClearBtn", "searchResults",
 "npArt", "playerBar"].forEach(id => { $(id).style.display = "none"; });
// NFR-10: images that failed before the error listener was attached
document.querySelectorAll("img[src]").forEach(img => {
  if (img.getAttribute("src") && img.complete && img.naturalWidth === 0) img.style.visibility = "hidden";
});
applyVolume(1);
renderSidebarPlaylists();
renderHome();
showView("home");

// Sign out of Firebase too
$("logoutBtn").addEventListener("click", () => { if (window.cloud) cloud.logout(); }, true);
