import { useState, useRef, useEffect, useCallback, CSSProperties } from "react";

const API_BASE = "http://localhost:8000";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Song {
  id: number;
  track_name: string;
  artists: string;
  year?: number;
  image_url?: string;
  preview_url?: string;
  spotify_url?: string;
  similarity?: number;
  popularity?: number;
}

interface ArtistResult {
  artist: string;
  song: string;
  similarity: number;
  image_url?: string;
}

interface WaveformProps {
  progress: number;
  onSeek: (p: number) => void;
}

interface VinylProps {
  spinning: boolean;
}

interface SongCardProps {
  song: Song;
  active: boolean;
  onClick: () => void;
  style?: CSSProperties;
}

interface ArtistCardProps {
  result: ArtistResult;
  style?: CSSProperties;
}

// ── Styles ────────────────────────────────────────────────────────────────────
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,300;0,400;0,500;1,300&family=Playfair+Display:wght@400;700;900&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #f0ede8;
    --surface: #faf8f4;
    --border: #d8d4cc;
    --ink: #1a1814;
    --ink2: #5a5650;
    --ink3: #9a9690;
    --white: #ffffff;
  }

  body { background: var(--bg); font-family: 'DM Mono', monospace; }

  .app-shell {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background:
      radial-gradient(ellipse at 20% 50%, rgba(180,170,155,0.15) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(160,150,135,0.1) 0%, transparent 50%),
      var(--bg);
  }

  .card {
    width: 100%;
    max-width: 1120px;
    background: var(--surface);
    border-radius: 18px;
    border: 1.5px solid var(--border);
    box-shadow: 0 2px 0 rgba(255,255,255,0.8) inset, 0 24px 80px rgba(0,0,0,0.10), 0 4px 16px rgba(0,0,0,0.06);
    overflow: hidden;
    position: relative;
  }

  .card::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E");
    pointer-events: none;
    z-index: 10;
    border-radius: 18px;
  }

  .header {
    padding: 14px 28px;
    border-bottom: 1.5px solid var(--border);
    display: flex;
    align-items: center;
    gap: 24px;
    background: var(--surface);
    position: relative;
    z-index: 20;
  }

  .logo {
    font-family: 'Playfair Display', serif;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 2px;
    color: var(--ink);
    white-space: nowrap;
  }

  .search-wrap { flex: 1; max-width: 380px; position: relative; }

  .search-input {
    width: 100%;
    padding: 9px 18px 9px 36px;
    border: 1.5px solid var(--border);
    border-radius: 24px;
    background: var(--bg);
    font-family: 'DM Mono', monospace;
    font-size: 11.5px;
    color: var(--ink);
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
    letter-spacing: 0.3px;
  }
  .search-input::placeholder { color: var(--ink3); }
  .search-input:focus { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(26,24,20,0.06); }

  .search-icon {
    position: absolute; left: 12px; top: 50%; transform: translateY(-50%);
    color: var(--ink3); font-size: 15px; pointer-events: none;
  }

  .search-dropdown {
    position: absolute; top: calc(100% + 8px); left: 0; right: 0;
    background: var(--white); border-radius: 14px;
    border: 1.5px solid var(--border);
    box-shadow: 0 12px 40px rgba(0,0,0,0.12);
    z-index: 300; overflow: hidden;
  }

  .search-item {
    padding: 11px 18px; cursor: pointer;
    border-bottom: 1px solid var(--bg); transition: background 0.15s;
  }
  .search-item:last-child { border-bottom: none; }
  .search-item:hover { background: var(--bg); }
  .search-item-name { font-size: 12.5px; font-weight: 500; color: var(--ink); }
  .search-item-meta { font-size: 10.5px; color: var(--ink3); margin-top: 2px; }

  .header-actions { margin-left: auto; display: flex; align-items: center; gap: 14px; }

  .body { display: flex; min-height: 600px; position: relative; z-index: 15; }

  .sidebar {
    width: 54px; border-right: 1.5px solid var(--border);
    display: flex; flex-direction: column; align-items: center;
    padding: 28px 0; gap: 26px;
  }

  .nav-icon {
    width: 34px; height: 34px;
    display: flex; align-items: center; justify-content: center;
    border-radius: 10px; cursor: pointer; font-size: 15px;
    color: var(--ink3); transition: all 0.2s;
  }
  .nav-icon:hover, .nav-icon.active { background: var(--ink); color: white; }

  .player-panel {
    width: 290px; border-right: 1.5px solid var(--border);
    padding: 28px 24px; display: flex; flex-direction: column;
    gap: 22px; flex-shrink: 0;
  }

  .vinyl-stage {
    background: var(--ink); border-radius: 16px; aspect-ratio: 1;
    display: flex; align-items: center; justify-content: center;
    position: relative; overflow: hidden;
  }

  .vinyl-bg-art {
    position: absolute; inset: 0; width: 100%; height: 100%;
    object-fit: cover; opacity: 0.25; filter: blur(2px) saturate(0.3);
  }

  .vinyl {
    width: 200px; height: 200px; border-radius: 50%;
    background: radial-gradient(circle at 50% 50%,
      #111 0%, #111 22%, #222 23%, #111 24%,
      #1c1c1c 40%, #111 41%, #1a1a1a 55%, #0e0e0e 56%,
      #151515 70%, #0a0a0a 71%, #111 100%
    );
    box-shadow: 0 8px 40px rgba(0,0,0,0.6), inset 0 0 30px rgba(0,0,0,0.4);
    position: relative; flex-shrink: 0; border: 1px solid #2a2a2a;
  }

  .vinyl.spinning { animation: spin 3.5s linear infinite; }
  @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

  .vinyl-label {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: 54px; height: 54px; border-radius: 50%;
    background: linear-gradient(145deg, #d0cdc8, #e8e5e0);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    box-shadow: 0 2px 10px rgba(0,0,0,0.5); gap: 2px;
  }

  .vinyl-dot { width: 7px; height: 7px; border-radius: 50%; background: #2a2a2a; }
  .vinyl-rpm { font-size: 5px; color: #555; letter-spacing: 0.5px; font-family: 'DM Mono', monospace; }

  .now-playing-title {
    font-family: 'Playfair Display', serif;
    font-size: 20px; font-weight: 700; color: var(--ink); line-height: 1.25;
  }

  .now-playing-tag {
    display: inline-block; margin-top: 7px; padding: 3px 12px;
    border-radius: 20px; background: var(--ink); color: white;
    font-size: 9.5px; letter-spacing: 1.5px; text-transform: uppercase;
  }

  .progress-row { display: flex; align-items: center; gap: 8px; }

  .time-label {
    font-size: 10px; color: var(--ink3); min-width: 30px;
    font-variant-numeric: tabular-nums;
  }

  .waveform {
    display: flex; align-items: center; gap: 2px;
    height: 28px; flex: 1; cursor: pointer;
  }

  .wave-bar { border-radius: 2px; flex-shrink: 0; transition: background 0.05s; }

  .controls {
    display: flex; align-items: center;
    justify-content: center; gap: 18px; margin-top: 4px;
  }

  .ctrl-btn {
    background: none; border: 1.5px solid var(--border); border-radius: 50%;
    cursor: pointer; display: flex; align-items: center; justify-content: center;
    color: var(--ink2); transition: all 0.18s;
  }
  .ctrl-btn:hover { border-color: var(--ink); color: var(--ink); }
  .ctrl-btn.sm { width: 30px; height: 30px; font-size: 11px; }
  .ctrl-btn.md { width: 36px; height: 36px; font-size: 14px; }
  .ctrl-btn.lg {
    width: 46px; height: 46px; background: var(--ink);
    border-color: var(--ink); color: white; font-size: 16px;
  }
  .ctrl-btn.lg:hover { background: #333; border-color: #333; }

  .main-content { flex: 1; padding: 28px 30px; overflow-y: auto; max-height: 600px; }

  .section-header {
    display: flex; align-items: flex-end;
    justify-content: space-between; margin-bottom: 20px;
  }

  .section-title {
    font-family: 'Playfair Display', serif;
    font-size: 26px; font-weight: 900; color: var(--ink); line-height: 1.1;
  }

  .section-subtitle { font-size: 10px; color: var(--ink3); letter-spacing: 0.5px; margin-top: 4px; }

  .view-all {
    font-size: 10.5px; color: var(--ink3); cursor: pointer;
    text-decoration: underline; letter-spacing: 0.3px; transition: color 0.2s;
  }
  .view-all:hover { color: var(--ink); }

  .songs-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 6px;
  }

  .song-card {
    display: flex; align-items: center; gap: 12px;
    padding: 10px 12px; border-radius: 10px; cursor: pointer;
    border: 1.5px solid transparent; transition: all 0.18s;
    animation: fadeUp 0.3s ease both;
  }
  .song-card:hover { background: var(--bg); border-color: var(--border); }
  .song-card.active { background: var(--ink); border-color: var(--ink); }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .song-art {
    width: 46px; height: 46px; border-radius: 8px; flex-shrink: 0;
    background: var(--border); display: flex; align-items: center;
    justify-content: center; font-size: 18px; overflow: hidden;
  }
  .song-art img { width: 100%; height: 100%; object-fit: cover; border-radius: 8px; }

  .song-info { flex: 1; min-width: 0; }
  .song-name {
    font-size: 12px; font-weight: 500; color: var(--ink);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: 0.2px;
  }
  .song-card.active .song-name { color: white; }
  .song-artist {
    font-size: 10.5px; color: var(--ink3);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px;
  }
  .song-card.active .song-artist { color: rgba(255,255,255,0.6); }
  .song-pct { font-size: 9.5px; color: var(--ink3); flex-shrink: 0; letter-spacing: 0.3px; }
  .song-card.active .song-pct { color: rgba(255,255,255,0.5); }

  /* ── Artist Discovery ── */
  .discover-wrap { display: flex; flex-direction: column; gap: 24px; }

  .discover-search-row { display: flex; gap: 10px; }

  .discover-input {
    flex: 1;
    padding: 10px 18px;
    border: 1.5px solid var(--border);
    border-radius: 24px;
    background: var(--bg);
    font-family: 'DM Mono', monospace;
    font-size: 12px;
    color: var(--ink);
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .discover-input::placeholder { color: var(--ink3); }
  .discover-input:focus { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(26,24,20,0.06); }

  .discover-btn {
    padding: 10px 20px;
    border-radius: 24px;
    border: 1.5px solid var(--ink);
    background: var(--ink);
    color: white;
    font-family: 'DM Mono', monospace;
    font-size: 11px;
    letter-spacing: 1px;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .discover-btn:hover { opacity: 0.8; }
  .discover-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .artists-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
  }

  .artist-card {
    display: flex; flex-direction: column;
    border-radius: 14px; overflow: hidden;
    border: 1.5px solid var(--border);
    background: var(--surface);
    transition: all 0.18s;
    animation: fadeUp 0.3s ease both;
  }
  .artist-card:hover { border-color: var(--ink); box-shadow: 0 4px 20px rgba(0,0,0,0.08); }

  .artist-img {
    width: 100%; aspect-ratio: 1;
    background: var(--border);
    display: flex; align-items: center; justify-content: center;
    font-size: 40px; overflow: hidden;
  }
  .artist-img img { width: 100%; height: 100%; object-fit: cover; }

  .artist-info { padding: 12px 14px; }
  .artist-name {
    font-size: 12px; font-weight: 500; color: var(--ink);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    letter-spacing: 0.2px;
  }
  .artist-song {
    font-size: 10px; color: var(--ink3); margin-top: 3px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .artist-pct {
    font-size: 9.5px; color: var(--ink3); margin-top: 6px; letter-spacing: 0.3px;
  }

  .empty-state {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; height: 100%; gap: 14px; min-height: 400px;
  }

  .empty-vinyl {
    width: 90px; height: 90px; border-radius: 50%;
    background: var(--border); display: flex; align-items: center;
    justify-content: center; font-size: 36px;
    animation: float 3s ease-in-out infinite;
  }

  @keyframes float {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-8px); }
  }

  .empty-title {
    font-family: 'Playfair Display', serif;
    font-size: 18px; font-weight: 700; color: var(--ink2); letter-spacing: 1px;
  }

  .empty-sub {
    font-size: 11px; color: var(--ink3); text-align: center;
    max-width: 240px; line-height: 1.6;
  }

  .shimmer {
    background: linear-gradient(90deg, var(--bg) 25%, var(--border) 50%, var(--bg) 75%);
    background-size: 200% 100%; animation: shimmer 1.4s infinite; border-radius: 8px;
  }
  @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

  .shimmer-card { display: flex; align-items: center; gap: 12px; padding: 10px 12px; }
  .shimmer-artist { border-radius: 14px; overflow: hidden; border: 1.5px solid var(--border); }

  .main-content::-webkit-scrollbar { width: 4px; }
  .main-content::-webkit-scrollbar-track { background: transparent; }
  .main-content::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }

  .preview-badge {
    font-size: 9px; color: var(--ink3); text-align: center;
    margin-top: 6px; letter-spacing: 0.5px;
  }

  .error-msg {
    font-size: 11px; color: #c0392b; text-align: center; padding: 20px 0;
  }
`;

const WAVE_HEIGHTS: number[] = Array.from({ length: 38 }, (_, i) =>
  8 + Math.sin(i * 0.55) * 7 + Math.sin(i * 1.2) * 4 + Math.sin(i * 2.3) * 2
);
const PREVIEW_DURATION = 30;

function Waveform({ progress, onSeek }: WaveformProps) {
  return (
    <div className="waveform" onClick={(e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      onSeek((e.clientX - rect.left) / rect.width);
    }}>
      {WAVE_HEIGHTS.map((h, i) => (
        <div key={i} className="wave-bar" style={{
          width: 3, height: h,
          background: i / WAVE_HEIGHTS.length < progress ? "var(--ink)" : "var(--border)",
        }} />
      ))}
    </div>
  );
}

function VinylRecord({ spinning }: VinylProps) {
  return (
    <div className={`vinyl ${spinning ? "spinning" : ""}`}>
      {[55, 70, 85, 100, 115, 130, 145, 160, 175, 190].map((r) => (
        <div key={r} style={{
          position: "absolute", top: "50%", left: "50%",
          width: r, height: r, borderRadius: "50%",
          border: "1px solid rgba(255,255,255,0.035)",
          transform: "translate(-50%,-50%)",
        }} />
      ))}
      <div className="vinyl-label">
        <div className="vinyl-dot" />
        <div className="vinyl-rpm">33⅓ RPM</div>
      </div>
    </div>
  );
}

function SongCard({ song, active, onClick, style }: SongCardProps) {
  const artist = song.artists?.replace(/[\[\]'"]/g, "").split(",")[0].trim();
  return (
    <div className={`song-card ${active ? "active" : ""}`} onClick={onClick} style={style}>
      <div className="song-art">
        {song.image_url
          ? <img src={song.image_url} alt="" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; }} />
          : "🎵"}
      </div>
      <div className="song-info">
        <div className="song-name">{song.track_name}</div>
        <div className="song-artist">{artist}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
        {song.similarity !== undefined && <div className="song-pct">{Math.round(song.similarity * 100)}%</div>}
        {song.spotify_url && (
          <a href={song.spotify_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
            style={{ fontSize: 9, color: "#1DB954", textDecoration: "none", letterSpacing: 0.5, fontWeight: 600, opacity: 0.85 }}>
            ▶ Spotify
          </a>
        )}
        {song.preview_url && (
          <div style={{ fontSize: 8, color: active ? "rgba(255,255,255,0.4)" : "var(--ink3)", letterSpacing: 0.3 }}>♪ preview</div>
        )}
      </div>
    </div>
  );
}

function ArtistCard({ result, style }: ArtistCardProps) {
  const name = result.artist?.replace(/[\[\]'"]/g, "").split(",")[0].trim();
  return (
    <div className="artist-card" style={style}>
      <div className="artist-img">
        {result.image_url
          ? <img src={result.image_url} alt="" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; }} />
          : "🎤"}
      </div>
      <div className="artist-info">
        <div className="artist-name">{name}</div>
        <div className="artist-song">♪ {result.song}</div>
        <div className="artist-pct">{Math.round(result.similarity * 100)}% match</div>
      </div>
    </div>
  );
}

function ShimmerCard() {
  return (
    <div className="shimmer-card">
      <div className="shimmer" style={{ width: 46, height: 46, borderRadius: 8, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div className="shimmer" style={{ height: 11, width: "70%", marginBottom: 6 }} />
        <div className="shimmer" style={{ height: 9, width: "45%" }} />
      </div>
    </div>
  );
}

function ShimmerArtist() {
  return (
    <div className="shimmer-artist">
      <div className="shimmer" style={{ width: "100%", aspectRatio: "1" }} />
      <div style={{ padding: "12px 14px" }}>
        <div className="shimmer" style={{ height: 11, width: "70%", marginBottom: 6 }} />
        <div className="shimmer" style={{ height: 9, width: "50%", marginBottom: 6 }} />
        <div className="shimmer" style={{ height: 9, width: "30%" }} />
      </div>
    </div>
  );
}

export default function MusicApp() {
  const [activeTab, setActiveTab] = useState<"home" | "discover">("home");

  // Home state
  const [query, setQuery]           = useState<string>("");
  const [searchResults, setResults] = useState<Song[]>([]);
  const [showDrop, setShowDrop]     = useState<boolean>(false);
  const [searching, setSearching]   = useState<boolean>(false);
  const [selectedSong, setSelected] = useState<Song | null>(null);
  const [recommendations, setRecs]  = useState<Song[]>([]);
  const [activeSong, setActive]     = useState<Song | null>(null);
  const [isPlaying, setPlaying]     = useState<boolean>(false);
  const [progress, setProgress]     = useState<number>(0);
  const [loading, setLoading]       = useState<boolean>(false);

  // Discover state
  const [artistQuery, setArtistQuery]         = useState<string>("");
  const [artistResults, setArtistResults]     = useState<ArtistResult[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState<boolean>(false);
  const [discoverError, setDiscoverError]     = useState<string>("");

  const dropRef  = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setShowDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    return () => { if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; } };
  }, []);

  const playAudio = useCallback((song: Song) => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (!song.preview_url) { setPlaying(false); setProgress(0); return; }
    const audio = new Audio(song.preview_url);
    audioRef.current = audio;
    audio.play().catch(() => setPlaying(false));
    audio.ontimeupdate = () => { if (audio.duration) setProgress(audio.currentTime / audio.duration); };
    audio.onended = () => { setPlaying(false); setProgress(0); };
    audio.onerror = () => { setPlaying(false); setProgress(0); };
  }, []);

  const handleSeek = useCallback((p: number) => {
    setProgress(p);
    if (audioRef.current && audioRef.current.duration) audioRef.current.currentTime = p * audioRef.current.duration;
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); setShowDrop(false); return; }
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}`);
        const data = await r.json();
        setResults(data); setShowDrop(data.length > 0);
      } catch { setResults([]); }
      setSearching(false);
    }, 350);
    return () => clearTimeout(id);
  }, [query]);

  const pickSong = useCallback(async (song: Song) => {
    setSelected(song); setActive(song); setPlaying(false);
    setProgress(0); setShowDrop(false); setQuery(""); setResults([]);
    setLoading(true); setRecs([]);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    try {
      const r = await fetch(`${API_BASE}/recommend/${song.id}?n=12`);
      const recs: Song[] = await r.json();
      setRecs(recs);
      const playable = recs.find(r => r.preview_url);
      if (playable) {
        const songToPlay = { ...song, preview_url: playable.preview_url, image_url: playable.image_url || song.image_url };
        setSelected(songToPlay); setActive(songToPlay); setPlaying(true);
        playAudio(songToPlay);
      }
    } catch { setRecs([]); }
    setLoading(false);
  }, [playAudio]);

  const togglePlay = useCallback(() => {
    if (!audioRef.current) {
      if (activeSong?.preview_url) { playAudio(activeSong); setPlaying(true); }
      return;
    }
    if (isPlaying) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.play().catch(() => setPlaying(false)); setPlaying(true); }
  }, [isPlaying, activeSong, playAudio]);

  const pickRecommendation = useCallback((song: Song) => {
    setActive(song); setProgress(0);
    if (song.preview_url) { setPlaying(true); playAudio(song); }
    else { setPlaying(false); if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; } }
  }, [playAudio]);

  const discoverArtists = useCallback(async () => {
    if (!artistQuery.trim()) return;
    setDiscoverLoading(true); setDiscoverError(""); setArtistResults([]);
    try {
      const r = await fetch(`${API_BASE}/discover-artists?artist=${encodeURIComponent(artistQuery)}&n=8`);
      if (!r.ok) {
        const err = await r.json();
        setDiscoverError(err.detail || "Artist not found. Try a different name.");
      } else {
        setArtistResults(await r.json());
      }
    } catch { setDiscoverError("Could not connect to the server."); }
    setDiscoverLoading(false);
  }, [artistQuery]);

  const formatTime = (p: number) => {
    const cur = Math.round(p * PREVIEW_DURATION);
    const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    return { cur: fmt(cur), total: fmt(PREVIEW_DURATION) };
  };

  const { cur, total } = formatTime(progress);
  const displaySong = activeSong || selectedSong;
  const artist = displaySong?.artists?.replace(/[\[\]'"]/g, "").split(",")[0].trim() ?? "";

  return (
    <>
      <style>{STYLES}</style>
      <div className="app-shell">
        <div className="card">
          {/* Header */}
          <div className="header">
            <div className="logo">MUSIC2D</div>
            {activeTab === "home" && (
              <div className="search-wrap" ref={dropRef}>
                <span className="search-icon">⌕</span>
                <input
                  className="search-input" value={query}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                  onFocus={() => searchResults.length > 0 && setShowDrop(true)}
                  placeholder="Search for songs, artists..."
                />
                {searching && <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", fontSize: 10, color: "var(--ink3)" }}>···</span>}
                {showDrop && searchResults.length > 0 && (
                  <div className="search-dropdown">
                    {searchResults.map((s) => (
                      <div key={s.id} className="search-item" onClick={() => pickSong(s)}>
                        <div className="search-item-name">{s.track_name}</div>
                        <div className="search-item-meta">
                          {s.artists?.replace(/[\[\]'"]/g, "").split(",")[0].trim()}
                          {s.year ? ` · ${s.year}` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="header-actions"></div>
          </div>

          {/* Body */}
          <div className="body">
            {/* Sidebar */}
            <div className="sidebar">
              <div className={`nav-icon ${activeTab === "home" ? "active" : ""}`} onClick={() => setActiveTab("home")} title="Home">⌂</div>
              <div className={`nav-icon ${activeTab === "discover" ? "active" : ""}`} onClick={() => setActiveTab("discover")} title="Discover Artists">♫</div>
            </div>

            {/* Player */}
            <div className="player-panel">
              <div className="vinyl-stage">
                {displaySong?.image_url && <img className="vinyl-bg-art" src={displaySong.image_url} alt="" />}
                <VinylRecord spinning={isPlaying} />
              </div>
              <div>
                <div className="now-playing-title">{displaySong ? displaySong.track_name : "Select a Song"}</div>
                {artist && <div className="now-playing-tag">{artist.toUpperCase()}</div>}
              </div>
              <div>
                <div className="progress-row">
                  <span className="time-label">{cur}</span>
                  <Waveform progress={progress} onSeek={handleSeek} />
                  <span className="time-label" style={{ textAlign: "right" }}>{total}</span>
                </div>
                {displaySong?.preview_url && <div className="preview-badge">30s iTunes preview</div>}
                <div className="controls" style={{ marginTop: 16 }}>
                  <button className="ctrl-btn sm">⤢</button>
                  <button className="ctrl-btn md" onClick={() => { setProgress(0); if (audioRef.current) audioRef.current.currentTime = 0; }}>⏮</button>
                  <button className="ctrl-btn lg" onClick={togglePlay}>{isPlaying ? "⏸" : "▶"}</button>
                  <button className="ctrl-btn md">⏭</button>
                  <button className="ctrl-btn sm">⇄</button>
                </div>
                {displaySong?.spotify_url && (
                  <a href={displaySong.spotify_url} target="_blank" rel="noopener noreferrer"
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14, padding: "8px 0", borderRadius: 24, background: "#1DB954", color: "white", fontSize: 11, fontFamily: "'DM Mono', monospace", letterSpacing: 1, textDecoration: "none", fontWeight: 500, transition: "opacity 0.2s" }}
                    onMouseEnter={e => (e.currentTarget.style.opacity = "0.85")}
                    onMouseLeave={e => (e.currentTarget.style.opacity = "1")}>
                    ▶ LISTEN ON SPOTIFY
                  </a>
                )}
                {displaySong && !displaySong.preview_url && (
                  <div style={{ fontSize: 10, color: "var(--ink3)", textAlign: "center", marginTop: 10 }}>No preview available</div>
                )}
              </div>
            </div>

            {/* Main content */}
            <div className="main-content">

              {/* HOME TAB */}
              {activeTab === "home" && (
                <>
                  {!selectedSong ? (
                    <div className="empty-state">
                      <div className="empty-vinyl">🎵</div>
                      <div className="empty-title">What are you feeling?</div>
                      <div className="empty-sub">Search for any song and we'll find music that matches its energy, mood, and vibe.</div>
                    </div>
                  ) : (
                    <>
                      <div className="section-header">
                        <div>
                          <div className="section-title">Similar Songs</div>
                          <div className="section-subtitle">matched by · energy · danceability · mood · tempo</div>
                        </div>
                        {!loading && recommendations.length > 0 && <span className="view-all">{recommendations.length} tracks</span>}
                      </div>
                      {loading ? (
                        <div className="songs-grid">{Array.from({ length: 12 }).map((_, i) => <ShimmerCard key={i} />)}</div>
                      ) : (
                        <div className="songs-grid">
                          {recommendations.map((song, i) => (
                            <SongCard key={i} song={song}
                              active={activeSong?.track_name === song.track_name}
                              style={{ animationDelay: `${i * 40}ms` }}
                              onClick={() => pickRecommendation(song)} />
                          ))}
                          {recommendations.length === 0 && (
                            <div style={{ gridColumn: "1/-1", textAlign: "center", color: "var(--ink3)", fontSize: 12, padding: "40px 0" }}>
                              No recommendations found. Try a different song.
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {/* DISCOVER TAB */}
              {activeTab === "discover" && (
                <div className="discover-wrap">
                  <div className="section-header">
                    <div>
                      <div className="section-title">Discover Artists</div>
                      <div className="section-subtitle">find artists with a similar sound</div>
                    </div>
                  </div>
                  <div className="discover-search-row">
                    <input
                      className="discover-input"
                      value={artistQuery}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setArtistQuery(e.target.value)}
                      onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") discoverArtists(); }}
                      placeholder="Enter an artist name e.g. Ed Sheeran..."
                    />
                    <button className="discover-btn" onClick={discoverArtists} disabled={discoverLoading || !artistQuery.trim()}>
                      {discoverLoading ? "···" : "DISCOVER"}
                    </button>
                  </div>
                  {discoverError && <div className="error-msg">{discoverError}</div>}
                  {discoverLoading ? (
                    <div className="artists-grid">{Array.from({ length: 8 }).map((_, i) => <ShimmerArtist key={i} />)}</div>
                  ) : artistResults.length > 0 ? (
                    <div className="artists-grid">
                      {artistResults.map((r, i) => (
                        <ArtistCard key={i} result={r} style={{ animationDelay: `${i * 50}ms` }} />
                      ))}
                    </div>
                  ) : !discoverError ? (
                    <div className="empty-state">
                      <div className="empty-vinyl">🎤</div>
                      <div className="empty-title">Find Your Sound</div>
                      <div className="empty-sub">Type an artist name above and discover others with a similar musical style.</div>
                    </div>
                  ) : null}
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
    </>
  );
}