"""
🎵 Music Recommender API - Updated for 1.2M Kaggle Dataset + iTunes
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import pandas as pd
import numpy as np
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import StandardScaler
import os
import re
import httpx

ITUNES_BASE = "https://itunes.apple.com/search"

# ============================================
# Pydantic Models
# ============================================
class SongSearchResult(BaseModel):
    id: int
    track_name: str
    artists: str
    year: Optional[int] = None
    image_url: Optional[str] = None
    preview_url: Optional[str] = None
    spotify_url: Optional[str] = None

class RecommendationResponse(BaseModel):
    rank: int
    track_name: str
    artists: str
    similarity: float
    popularity: float
    image_url: Optional[str] = None
    preview_url: Optional[str] = None
    spotify_url: Optional[str] = None

class ArtistRecommendation(BaseModel):
    artist: str
    song: str
    similarity: float
    image_url: Optional[str] = None

# ============================================
# Global Variables
# ============================================
df_clean = None
features_scaled = None
knn_model = None

# All available audio features for better recommendations
feature_cols = [
    'Danceability', 'Energy', 'Valence', 'Acousticness', 'BPM',
    'Loudness', 'Speechiness', 'Instrumentalness', 'Liveness'
]

# ============================================
# iTunes Enrichment (no API key needed!)
# ============================================
async def get_itunes_data(track: str, artist: str) -> dict:
    """Fetch album art + 30s preview URL from iTunes — free, no key required."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(ITUNES_BASE, params={
                "term": f"{artist} {track}",
                "media": "music",
                "entity": "song",
                "limit": 1
            })
            results = r.json().get("results", [])
            if results:
                return {
                    "image_url":   results[0]["artworkUrl100"].replace("100x100bb", "600x600bb"),
                    "preview_url": results[0].get("previewUrl"),
                }
    except Exception:
        pass
    return {"image_url": None, "preview_url": None}

async def get_itunes_artist_image(artist: str) -> Optional[str]:
    """Fetch artist image from iTunes — uses best matching song artwork."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(ITUNES_BASE, params={
                "term": artist,
                "media": "music",
                "entity": "song",
                "limit": 1
            })
            results = r.json().get("results", [])
            if results:
                return results[0]["artworkUrl100"].replace("100x100bb", "600x600bb")
    except Exception:
        pass
    return None

# ============================================
# Helper Functions
# ============================================
def clean_artist_name(name):
    """Clean artist name - handles Kaggle's list format ['Artist One', 'Artist Two']"""
    if pd.isna(name):
        return ""
    cleaned = str(name).lower()
    cleaned = re.sub(r"[\[\]'\"]", "", cleaned)
    return cleaned.strip()

def artists_match(artist1_clean: str, artist2_clean: str) -> bool:
    """Match artists by whole-word tokens."""
    if not artist1_clean or not artist2_clean:
        return False

    def tokenize(name):
        return set(re.split(r'[\s,&]+|feat\.?|ft\.?|vs\.?', name))

    tokens1 = tokenize(artist1_clean)
    tokens2 = tokenize(artist2_clean)
    tokens1.discard('')
    tokens2.discard('')

    return bool(tokens1.intersection(tokens2))

def get_primary_artist(artists_str: str) -> str:
    """Extract the first/primary artist from a list string."""
    cleaned = re.sub(r"[\[\]'\"]", "", str(artists_str))
    parts = [p.strip() for p in cleaned.split(',') if p.strip()]
    return parts[0] if parts else cleaned.strip()

# ============================================
# Load Data and Train Model
# ============================================
def load_model():
    global df_clean, features_scaled, knn_model

    print("🔄 Loading data and training model...")

    filename = 'tracks_features.csv'

    if not os.path.exists(filename):
        raise RuntimeError(f"❌ {filename} not found. Cannot start server.")

    print(f"✅ Using file: {filename}")

    df = pd.read_csv(filename, encoding='utf-8')
    print(f"✅ Loaded {len(df)} rows from CSV")

    # ── Rename Kaggle columns → internal names ──────────────────────
    df = df.rename(columns={
        'name':             'track_name',
        'tempo':            'BPM',
        'energy':           'Energy',
        'danceability':     'Danceability',
        'valence':          'Valence',
        'acousticness':     'Acousticness',
        'loudness':         'Loudness',
        'speechiness':      'Speechiness',
        'instrumentalness': 'Instrumentalness',
        'liveness':         'Liveness',
    })

    # ── Convert numeric columns ──────────────────────────────────────
    for col in ['BPM', 'Energy', 'Danceability', 'Valence', 'Acousticness',
                'Loudness', 'Speechiness', 'Instrumentalness', 'Liveness', 'year']:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')

    # ── Drop rows missing core features ─────────────────────────────
    df = df.dropna(subset=feature_cols)

    df['track_name']   = df['track_name'].astype(str)
    df['artists']      = df['artists'].astype(str)
    df['artist_clean'] = df['artists'].apply(clean_artist_name)
    df['Popularity']   = 50  # not in this dataset

    # ── Build clean dataframe ────────────────────────────────────────
    keep_cols = feature_cols + ['track_name', 'artists', 'artist_clean', 'Popularity']
    if 'year' in df.columns:
        keep_cols.append('year')
    if 'id' in df.columns:
        df['spotify_id'] = df['id'].astype(str)
        keep_cols.append('spotify_id')

    df_clean = df[keep_cols].copy()
    df_clean = df_clean.dropna()
    df_clean.reset_index(drop=True, inplace=True)

    print(f"✅ Cleaned data: {len(df_clean)} songs")
    print("\n📊 SAMPLE SONGS:")
    for i in range(min(5, len(df_clean))):
        print(f"   {i}: {df_clean.iloc[i]['track_name']} - {df_clean.iloc[i]['artists']}")

    # ── Normalise & train KNN ────────────────────────────────────────
    scaler = StandardScaler()
    features_scaled = scaler.fit_transform(df_clean[feature_cols])

    # ── Apply feature weights ─────────────────────────────────────────
    # Higher weight = more influence on recommendations
    feature_weights = np.array([
        3.0,  # Danceability
        3.0,  # Energy
        3.0,  # Valence
        2.5,  # Acousticness
        2.0,  # BPM
        1.5,  # Loudness
        1.0,  # Speechiness
        1.0,  # Instrumentalness
        0.5,  # Liveness
    ])
    features_scaled = features_scaled * feature_weights

    knn_model = NearestNeighbors(
        n_neighbors=min(1000, len(df_clean)),
        metric='euclidean',
        algorithm='ball_tree',
        n_jobs=-1
    )
    knn_model.fit(features_scaled)

    print(f"\n✅ Model ready! {len(df_clean)} songs loaded")
    print("=" * 50)

# ============================================
# Lifespan
# ============================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    load_model()
    yield

# ============================================
# Initialize FastAPI
# ============================================
app = FastAPI(title="🎵 Music Recommender API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================
# Endpoints
# ============================================

@app.get("/")
def root():
    return {
        "message": "🎵 Music Recommender API",
        "status": "running",
        "songs_loaded": len(df_clean) if df_clean is not None else 0,
        "docs": "/docs"
    }


@app.get("/search", response_model=List[SongSearchResult])
async def search_songs(q: str = Query(..., min_length=1)):
    """Search for songs by name — now enriched with iTunes preview + art."""
    if df_clean is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    matches = df_clean[
        df_clean['track_name'].str.lower().str.contains(q.lower(), na=False, regex=False)
    ]

    results = []
    for idx, row in matches.head(10).iterrows():
        spotify_id = row.get('spotify_id', '')
        primary    = get_primary_artist(row['artists'])

        # Enrich with iTunes so the frontend gets preview_url immediately
        itunes = await get_itunes_data(row['track_name'], primary)

        results.append({
            "id":          int(idx),
            "track_name":  row['track_name'],
            "artists":     row['artists'],
            "year":        int(row['year']) if 'year' in row and pd.notna(row['year']) else None,
            "image_url":   itunes["image_url"],
            "preview_url": itunes["preview_url"],
            "spotify_url": f"https://open.spotify.com/track/{spotify_id}" if spotify_id else None,
        })

    print(f"\n🔍 Search '{q}': {len(results)} results")
    return results


@app.get("/recommend/{song_id}", response_model=List[RecommendationResponse])
async def get_recommendations(song_id: int, n: int = 10):
    """Get recommendations for a song ID, enriched with iTunes album art + preview."""
    if df_clean is None or knn_model is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    if song_id < 0 or song_id >= len(df_clean):
        raise HTTPException(status_code=404, detail=f"Song ID {song_id} not found")

    original_song         = df_clean.iloc[song_id]
    original_artist_clean = original_song['artist_clean']

    print(f"\n🎵 Recommendations for: {original_song['track_name']} - {original_song['artists']}")

    song_features      = features_scaled[song_id].reshape(1, -1)
    distances, indices = knn_model.kneighbors(song_features)

    candidates = []
    for i, idx in enumerate(indices[0][1:], 1):
        rec_song    = df_clean.iloc[idx]
        audio_score = 1 / (1 + distances[0][i])
        same_artist = artists_match(original_artist_clean, rec_song['artist_clean'])
        candidates.append({'song': rec_song, 'audio_score': audio_score, 'same_artist': same_artist})

    candidates.sort(
        key=lambda c: (100000 if c['same_artist'] else 0) + c['audio_score'],
        reverse=True
    )

    results = []
    for rank, cand in enumerate(candidates[:n], 1):
        song       = cand['song']
        primary    = get_primary_artist(song['artists'])
        itunes     = await get_itunes_data(song['track_name'], primary)
        spotify_id = song.get('spotify_id', '')

        results.append({
            "rank":        rank,
            "track_name":  song['track_name'],
            "artists":     song['artists'],
            "similarity":  round(cand['audio_score'], 3),
            "popularity":  float(song['Popularity']),
            "image_url":   itunes["image_url"],
            "preview_url": itunes["preview_url"],
            "spotify_url": f"https://open.spotify.com/track/{spotify_id}" if spotify_id else None,
        })

    return results


@app.get("/recommend-by-name", response_model=List[RecommendationResponse])
async def recommend_by_name(song_name: str = Query(...), n: int = 10):
    """Get recommendations by typing a song name."""
    if df_clean is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    matches = df_clean[
        df_clean['track_name'].str.lower().str.contains(song_name.lower(), na=False, regex=False)
    ]

    if len(matches) == 0:
        raise HTTPException(status_code=404, detail="Song not found")

    return await get_recommendations(int(matches.index[0]), n)


@app.get("/discover-artists", response_model=List[ArtistRecommendation])
async def discover_artists(artist: str = Query(...), n: int = 8):
    """Find artists with a similar sound."""
    if df_clean is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    artist_clean = clean_artist_name(artist)
    artist_songs = df_clean[
        df_clean['artist_clean'].str.contains(artist_clean, na=False, regex=False)
    ]

    if len(artist_songs) == 0:
        raise HTTPException(status_code=404, detail=f"Artist '{artist}' not found")

    avg_features = artist_songs[feature_cols].mean()

    sample_df   = df_clean.sample(n=min(5000, len(df_clean)), random_state=42)
    other_songs = sample_df[
        ~sample_df['artist_clean'].str.contains(artist_clean, na=False, regex=False)
    ].copy()

    diffs = np.linalg.norm(other_songs[feature_cols].values - avg_features.values, axis=1)
    other_songs['score'] = 1 / (1 + diffs)

    seen_artists = set()
    results      = []

    for _, song in other_songs.nlargest(n * 3, 'score').iterrows():
        artist_name = song['artists']
        if artist_name not in seen_artists:
            seen_artists.add(artist_name)
            primary   = get_primary_artist(artist_name)
            image_url = await get_itunes_artist_image(primary)
            results.append({
                "artist":     artist_name,
                "song":       song['track_name'],
                "similarity": round(float(song['score']), 3),
                "image_url":  image_url,
            })
        if len(results) >= n:
            break

    return results


# ============================================
# Run
# ============================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)