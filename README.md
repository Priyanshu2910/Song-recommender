# 🎵 Song Recommender

A content-based music recommender that finds similar songs using **K-Nearest Neighbors** on Spotify audio features, enriched with **iTunes album art** and **30-second previews** — no API key required.

---

## 🚀 Features

- 🔍 Search from a dataset of 1.2M+ songs
- 🎯 Get song recommendations based on audio similarity (danceability, energy, valence, BPM, acousticness)
- 🎨 Album art and 30s previews via iTunes API (free, no key needed)
- 👥 Discover artists with a similar sound
- ⚡ Fast KNN inference using Ball Tree algorithm

---

## 🛠 Tech Stack

| Layer | Tech |
|-------|------|
| Backend | FastAPI, scikit-learn, pandas, NumPy |
| ML Model | K-Nearest Neighbors (euclidean distance) |
| Data | 1.2M song Kaggle dataset (`tracks_features.csv`) |
| Enrichment | iTunes Search API |
| Frontend | React |

---

## 📁 Project Structure

```
song-recommender/
├── backend/
│   ├── main.py           # FastAPI app + KNN model
│   ├── requirements.txt  # Python dependencies
│   └── .gitignore
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .gitignore
└── README.md
```

---

## ⚙️ Setup & Run

### 1. Clone the repo

```bash
git clone https://github.com/your-username/song-recommender.git
cd song-recommender
```

### 2. Download the dataset

Download the dataset from Kaggle:
👉 [Kaggle - Spotify 1.2M+ Songs](https://www.kaggle.com/datasets/rodolfofigueroa/spotify-12m-songs)

Rename the file to `tracks_features.csv` and place it inside the `backend/` folder:

```
backend/
└── tracks_features.csv
```

### 3. Run the backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# or
source venv/bin/activate     # Mac/Linux

pip install -r requirements.txt
uvicorn main:app --reload
```

Backend runs at: `http://localhost:8000`
API docs at: `http://localhost:8000/docs`

### 4. Run the frontend

```bash
cd frontend
npm install
npm start
```

Frontend runs at: `http://localhost:3000`

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| GET | `/search?q=song_name` | Search songs by name |
| GET | `/recommend/{song_id}` | Get recommendations by song ID |
| GET | `/recommend-by-name?song_name=X` | Get recommendations by song name |
| GET | `/discover-artists?artist=X` | Find artists with similar sound |

---

## 📌 Notes

- `tracks_features.csv` is not included in this repo due to its size (337MB). Download it from Kaggle (link above).
- `.env` files are gitignored — create your own if needed.

---

## 👤 Author

**Priyanshu** — [GitHub](https://github.com/your-username)
