# AI Pose Guide — Python FastAPI Backend

> Step 11: Optional persistence, server-side ML, and analytics

---

## ⚡ Quick Start

```bash
cd backend

# 1. Create virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# 2. Install dependencies (tensorflow-cpu = ~400MB, one-time)
pip install -r requirements.txt

# 3. Copy env
copy .env.example .env

# 4. Start server
python main.py
# OR:
uvicorn main:app --reload --port 8000
```

Then open **http://localhost:8000/docs** for Swagger UI.

---

## 📁 Structure

```
backend/
├── main.py              # FastAPI app + all 13 routes
├── scene_classifier.py  # MobileNetV2 lazy-loaded inference
├── pose_matcher.py      # Cosine similarity engine (mirrors frontend)
├── pose_templates.py    # Preset pose data (same as poseTemplates.js)
├── database.py          # SQLite + SQLAlchemy setup
├── models.py            # Pydantic schemas + ORM models
├── requirements.txt
├── .env.example
└── data/                # Auto-created on first run
    ├── pose_guide.db    # SQLite database
    └── photos/          # Saved JPEG photos
```

---

## 🔌 API Reference

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/health` | Server health + model status |
| POST | `/api/classify-scene` | MobileNetV2 scene classification |
| GET | `/api/poses` | All pose templates |
| GET | `/api/poses/scene/{scene}` | Poses for a scene |
| GET | `/api/poses/{id}` | Single pose template |
| POST | `/api/match-pose` | Server-side pose matching |
| POST | `/api/sessions` | Save practice session |
| GET | `/api/sessions` | Get session history |
| GET | `/api/sessions/stats` | Quick stats |
| POST | `/api/photos` | Upload captured photo |
| GET | `/api/photos` | List all photos |
| GET | `/api/photos/{id}/image` | Serve photo file |
| DELETE | `/api/photos/{id}` | Delete photo |
| GET | `/api/analytics?days=30` | Full analytics dashboard |

---

## 🧠 Scene Classification

**First call:** ~3–5 seconds (downloads MobileNetV2 weights ~14MB)  
**Subsequent calls:** ~200–400ms CPU / ~50ms GPU

```python
# Test via curl:
curl -X POST http://localhost:8000/api/classify-scene \
  -H "Content-Type: application/json" \
  -d '{"image_data_url": "data:image/jpeg;base64,..."}'

# Response:
{
  "scene": "indoor",
  "confidence": 0.72,
  "top_labels": ["monitor (45.2%)", "desktop (12.1%)", ...],
  "duration_ms": 287.4
}
```

---

## 📊 Analytics Example

```bash
curl http://localhost:8000/api/analytics?days=7
```

```json
{
  "total_sessions": 42,
  "total_photos": 18,
  "avg_score": 67.3,
  "best_score": 94,
  "most_used_pose": "Victory V",
  "most_used_scene": "indoor",
  "score_over_time": [
    {"date": "2026-04-10", "avg_score": 52.0},
    {"date": "2026-04-11", "avg_score": 61.5},
    ...
  ],
  "scene_distribution": {"indoor": 28, "city": 9, "beach": 5},
  "pose_distribution":  {"Victory V": 18, "T-Pose": 14, ...}
}
```

---

## ⚠️ Common Issues

| Issue | Fix |
|-------|-----|
| `ModuleNotFoundError: tensorflow` | Run `pip install -r requirements.txt` |
| `libGL.so.1 not found` (Linux) | `apt install libgl1-mesa-glx` |
| `tensorflow-cpu` vs `tensorflow` | Use `tensorflow-cpu` for servers (smaller, no GPU driver needed) |
| Port 8000 in use | `uvicorn main:app --port 8001` + update `FRONTEND_ORIGIN` |
| CORS errors | Make sure `FRONTEND_ORIGIN=http://localhost:5173` in `.env` |

---

## 🔜 Production Upgrade Path

1. **Database**: Change `DB_URL` to `postgresql://...` — zero code change needed (SQLAlchemy)
2. **Scene Model**: Replace MobileNetV2 with Places365 for ~85% scene accuracy
3. **Auth**: Add OAuth2 + JWT using `fastapi-users`
4. **Deployment**: Dockerfile + `gunicorn -k uvicorn.workers.UvicornWorker main:app`
5. **Scale**: Add Redis cache for scene predictions (same scene == same result)
