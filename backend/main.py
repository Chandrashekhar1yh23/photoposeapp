"""
main.py — AI Pose Guide FastAPI Backend

Step 11: Optional Backend (Production-Grade)

WHAT THIS BACKEND ADDS OVER ON-DEVICE ML:
  ┌──────────────────────────────────────────────────────────────┐
  │ On-Device (Frontend)          │ Backend (This file)          │
  ├──────────────────────────────────────────────────────────────┤
  │ Real-time pose matching       │ Pose history & analytics     │
  │ On-device scene detection     │ Heavier server-side ML       │
  │ localStorage photo storage    │ Persistent photo storage     │
  │ No server needed              │ Multi-device sync possible   │
  └──────────────────────────────────────────────────────────────┘

API ROUTES:
  GET  /health                  — Server status
  POST /api/classify-scene      — MobileNetV2 scene classification
  GET  /api/poses               — All pose templates
  GET  /api/poses/scene/{scene} — Poses recommended for a scene
  GET  /api/poses/{id}          — Single pose template
  POST /api/match-pose          — Server-side cosine similarity matching
  POST /api/sessions            — Save a pose practice session
  GET  /api/sessions            — Get session history
  GET  /api/sessions/stats      — Aggregated session statistics
  POST /api/photos              — Store a captured photo
  GET  /api/photos              — List all photos
  GET  /api/photos/{id}/image   — Serve a photo file
  DELETE /api/photos/{id}       — Delete a photo
  GET  /api/analytics           — Full analytics dashboard data

START:
  uvicorn main:app --reload --port 8000
"""
import os
import time
import base64
import uuid
from datetime  import datetime, timedelta
from pathlib   import Path
from typing    import List, Optional
from io        import BytesIO

from fastapi                 import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses       import FileResponse, JSONResponse
from fastapi.staticfiles     import StaticFiles
from sqlalchemy.orm          import Session
from sqlalchemy              import func, desc
from dotenv                  import load_dotenv
from PIL                     import Image

load_dotenv()

import database       as db
import scene_classifier
import pose_matcher
import pose_templates as pt
from models import (
    SessionRecord, PhotoRecord,
    SceneClassifyRequest, SceneClassifyResponse,
    PoseMatchRequest, PoseMatchResponse,
    SessionCreateRequest, SessionResponse,
    PhotoCreateRequest, PhotoResponse,
    AnalyticsResponse, HealthResponse,
)

# ── Config ────────────────────────────────────────────────────────────────
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
UPLOAD_DIR      = Path(os.getenv("UPLOAD_DIR",  "./data/photos"))
VERSION         = "1.0.0"
START_TIME      = time.time()


# ── App ───────────────────────────────────────────────────────────────────
app = FastAPI(
    title       = "AI Pose Guide API",
    description = "Backend for pose detection, scene classification, and analytics",
    version     = VERSION,
    docs_url    = "/docs",    # Swagger UI at /docs
    redoc_url   = "/redoc",
)

# ── CORS ──────────────────────────────────────────────────────────────────
# Allow the Vite dev server + any local origins
app.add_middleware(
    CORSMiddleware,
    allow_origins     = [FRONTEND_ORIGIN, "http://localhost:5174", "http://127.0.0.1:5173"],
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)


# ── Startup ───────────────────────────────────────────────────────────────
@app.on_event("startup")
async def startup():
    db.init_db()
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    print(f"[API] AI Pose Guide Backend v{VERSION} running")
    print(f"[API] Docs -> http://localhost:8000/docs")


# ═══════════════════════════════════════════════════════════════════════════
# HEALTH
# ═══════════════════════════════════════════════════════════════════════════

@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check(db_sess: Session = Depends(db.get_db)):
    """Quick server health check. Use as liveness probe in Docker/K8s."""
    try:
        db_sess.execute(db.engine.dialect.has_table.__class__.__mro__[0].__init__.__doc__ and
                        db_sess.query(SessionRecord).limit(1).all() and True or True)
        db_ok = True
    except Exception:
        db_ok = False

    return {
        "status":        "ok",
        "version":       VERSION,
        "model_loaded":  scene_classifier.is_model_loaded(),
        "db_connected":  db_ok,
        "uptime_secs":   round(time.time() - START_TIME, 1),
    }


# ═══════════════════════════════════════════════════════════════════════════
# SCENE CLASSIFICATION
# ═══════════════════════════════════════════════════════════════════════════

@app.post("/api/classify-scene", response_model=SceneClassifyResponse, tags=["ML"])
def classify_scene(req: SceneClassifyRequest):
    """
    Classify a camera frame into a scene category using MobileNetV2.

    The model loads lazily on the first call (~3s on CPU).
    Subsequent calls are fast (~200-400ms on CPU, ~50ms GPU).

    Frontend can use this as a fallback when on-device TF.js is unavailable.
    """
    try:
        result = scene_classifier.classify_scene(req.image_data_url)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Classification failed: {str(e)}")


# ═══════════════════════════════════════════════════════════════════════════
# POSE TEMPLATES
# ═══════════════════════════════════════════════════════════════════════════

@app.get("/api/poses", tags=["Poses"])
def list_all_poses():
    """Return all preset pose templates (omitting large vector arrays for brevity)."""
    return [
        {k: v for k, v in t.items() if k != "joints"}
        for t in pt.POSE_TEMPLATES
    ]


@app.get("/api/poses/scene/{scene}", tags=["Poses"])
def poses_for_scene(scene: str):
    """Return the 3 recommended pose templates for a given scene."""
    templates = pt.get_templates_for_scene(scene)
    if not templates:
        raise HTTPException(status_code=404, detail=f"No poses for scene: {scene}")
    return templates


@app.get("/api/poses/{template_id}", tags=["Poses"])
def get_pose(template_id: str):
    """Return a single pose template including its vector (for server-side matching)."""
    t = pt.get_template_by_id(template_id)
    if not t:
        raise HTTPException(status_code=404, detail=f"Template not found: {template_id}")
    return t


# ═══════════════════════════════════════════════════════════════════════════
# POSE MATCHING
# ═══════════════════════════════════════════════════════════════════════════

@app.post("/api/match-pose", response_model=PoseMatchResponse, tags=["ML"])
def match_pose(req: PoseMatchRequest):
    """
    Server-side cosine similarity pose matching.

    Use when you want to:
    - Log match attempts server-side
    - Run matching on low-power clients
    - Compare results vs on-device matching (A/B test)

    For real-time UX, use frontend matching (zero network latency).
    """
    template = pt.get_template_by_id(req.template_id)
    if not template:
        raise HTTPException(status_code=404, detail=f"Template not found: {req.template_id}")

    result = pose_matcher.match_pose(
        user_vector     = req.user_vector,
        template_vector = template["vector"],
        user_joints     = req.user_joints,
        template_joints = template["joints"],
    )
    return result


# ═══════════════════════════════════════════════════════════════════════════
# SESSION HISTORY
# ═══════════════════════════════════════════════════════════════════════════

@app.post("/api/sessions", tags=["Sessions"])
def create_session(req: SessionCreateRequest, db_sess: Session = Depends(db.get_db)):
    """
    Save a completed pose practice session.
    Call this when the user ends a session or navigates away.
    """
    record = SessionRecord(
        id             = req.id,
        scene          = req.scene,
        pose_id        = req.pose_id,
        pose_name      = req.pose_name,
        pose_emoji     = req.pose_emoji,
        max_score      = req.max_score,
        avg_score      = req.avg_score,
        duration_secs  = req.duration_secs,
        captured_photo = 1 if req.captured_photo else 0,
    )
    db_sess.merge(record)   # upsert — safe if same id sent twice
    db_sess.commit()
    return {"status": "saved", "id": record.id}


@app.get("/api/sessions", tags=["Sessions"])
def get_sessions(
    limit:  int = 50,
    offset: int = 0,
    db_sess: Session = Depends(db.get_db),
):
    """Paginated session history, newest first."""
    rows = (
        db_sess.query(SessionRecord)
        .order_by(desc(SessionRecord.created_at))
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [_session_to_dict(r) for r in rows]


@app.get("/api/sessions/stats", tags=["Sessions"])
def session_stats(db_sess: Session = Depends(db.get_db)):
    """Quick stats: total sessions, best score, avg score, streak days."""
    total = db_sess.query(func.count(SessionRecord.id)).scalar() or 0
    best  = db_sess.query(func.max(SessionRecord.max_score)).scalar() or 0
    avg   = db_sess.query(func.avg(SessionRecord.avg_score)).scalar() or 0.0

    return {
        "total_sessions": total,
        "best_score":     best,
        "avg_score":      round(float(avg), 1),
    }


# ═══════════════════════════════════════════════════════════════════════════
# PHOTO STORAGE
# ═══════════════════════════════════════════════════════════════════════════

@app.post("/api/photos", tags=["Photos"])
def save_photo(req: PhotoCreateRequest, db_sess: Session = Depends(db.get_db)):
    """
    Save a captured photo to disk and record metadata in DB.
    Client sends base64 data URL; server stores as JPEG file.
    """
    # Decode image and save to disk
    filename = f"{req.id}.jpg"
    filepath = UPLOAD_DIR / filename

    try:
        data_url = req.data_url
        if "," in data_url:
            data_url = data_url.split(",", 1)[1]
        raw = base64.b64decode(data_url)
        img = Image.open(BytesIO(raw)).convert("RGB")
        img.save(filepath, format="JPEG", quality=85, optimize=True)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Image decode failed: {e}")

    # Save metadata to DB
    record = PhotoRecord(
        id          = req.id,
        filename    = filename,
        scene       = req.scene,
        pose_name   = req.pose_name,
        pose_emoji  = req.pose_emoji,
        score       = req.score,
        captured_at = req.captured_at,
    )
    db_sess.merge(record)
    db_sess.commit()

    return {
        "status":   "saved",
        "id":       req.id,
        "url":      f"/api/photos/{req.id}/image",
        "size_kb":  round(filepath.stat().st_size / 1024, 1),
    }


@app.get("/api/photos", tags=["Photos"])
def list_photos(
    limit:  int = 30,
    offset: int = 0,
    db_sess: Session = Depends(db.get_db),
):
    """List all saved photos with metadata, newest first."""
    rows = (
        db_sess.query(PhotoRecord)
        .order_by(desc(PhotoRecord.created_at))
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [_photo_to_dict(r) for r in rows]


@app.get("/api/photos/{photo_id}/image", tags=["Photos"])
def get_photo_image(photo_id: str):
    """Serve the actual JPEG file for a saved photo."""
    filepath = UPLOAD_DIR / f"{photo_id}.jpg"
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="Photo not found")
    return FileResponse(filepath, media_type="image/jpeg")


@app.delete("/api/photos/{photo_id}", tags=["Photos"])
def delete_photo(photo_id: str, db_sess: Session = Depends(db.get_db)):
    """Delete a photo from disk and DB."""
    record = db_sess.get(PhotoRecord, photo_id)
    if not record:
        raise HTTPException(status_code=404, detail="Photo not found")

    filepath = UPLOAD_DIR / record.filename
    if filepath.exists():
        filepath.unlink()

    db_sess.delete(record)
    db_sess.commit()
    return {"status": "deleted", "id": photo_id}


# ═══════════════════════════════════════════════════════════════════════════
# ANALYTICS
# ═══════════════════════════════════════════════════════════════════════════

@app.get("/api/analytics", response_model=AnalyticsResponse, tags=["Analytics"])
def get_analytics(
    days: int = 30,
    db_sess: Session = Depends(db.get_db),
):
    """
    Full analytics dashboard data.

    Returns:
    - total_sessions, total_photos
    - avg_score, best_score
    - most_used_pose, most_used_scene
    - score_over_time (last N days grouped by day)
    - scene_distribution, pose_distribution
    """
    total_sessions = db_sess.query(func.count(SessionRecord.id)).scalar() or 0
    total_photos   = db_sess.query(func.count(PhotoRecord.id)).scalar()   or 0
    avg_score      = db_sess.query(func.avg(SessionRecord.avg_score)).scalar() or 0.0
    best_score     = db_sess.query(func.max(SessionRecord.max_score)).scalar() or 0

    # Most used pose
    pose_row = (
        db_sess.query(SessionRecord.pose_name, func.count(SessionRecord.pose_name).label("cnt"))
        .group_by(SessionRecord.pose_name)
        .order_by(desc("cnt"))
        .first()
    )
    most_used_pose = pose_row[0] if pose_row else "—"

    # Most used scene
    scene_row = (
        db_sess.query(SessionRecord.scene, func.count(SessionRecord.scene).label("cnt"))
        .group_by(SessionRecord.scene)
        .order_by(desc("cnt"))
        .first()
    )
    most_used_scene = scene_row[0] if scene_row else "—"

    # Score over time: group by date
    cutoff = (datetime.utcnow() - timedelta(days=days)).isoformat()
    time_rows = (
        db_sess.query(
            func.date(SessionRecord.created_at).label("date"),
            func.avg(SessionRecord.avg_score).label("avg"),
        )
        .filter(SessionRecord.created_at >= cutoff)
        .group_by("date")
        .order_by("date")
        .all()
    )
    score_over_time = [
        {"date": str(r.date), "avg_score": round(float(r.avg or 0), 1)}
        for r in time_rows
    ]

    # Scene distribution
    scene_rows = (
        db_sess.query(SessionRecord.scene, func.count(SessionRecord.scene).label("cnt"))
        .group_by(SessionRecord.scene).all()
    )
    scene_dist = {r.scene: r.cnt for r in scene_rows}

    # Pose distribution
    pose_rows = (
        db_sess.query(SessionRecord.pose_name, func.count(SessionRecord.pose_name).label("cnt"))
        .group_by(SessionRecord.pose_name).all()
    )
    pose_dist = {r.pose_name: r.cnt for r in pose_rows}

    return {
        "total_sessions":     total_sessions,
        "total_photos":       total_photos,
        "avg_score":          round(float(avg_score), 1),
        "best_score":         best_score,
        "most_used_pose":     most_used_pose,
        "most_used_scene":    most_used_scene,
        "score_over_time":    score_over_time,
        "scene_distribution": scene_dist,
        "pose_distribution":  pose_dist,
    }


# ═══════════════════════════════════════════════════════════════════════════
# HELPERS
# ═══════════════════════════════════════════════════════════════════════════

def _session_to_dict(r: SessionRecord) -> dict:
    return {
        "id":             r.id,
        "scene":          r.scene,
        "pose_id":        r.pose_id,
        "pose_name":      r.pose_name,
        "pose_emoji":     r.pose_emoji,
        "max_score":      r.max_score,
        "avg_score":      r.avg_score,
        "duration_secs":  r.duration_secs,
        "captured_photo": bool(r.captured_photo),
        "created_at":     str(r.created_at),
    }


def _photo_to_dict(r: PhotoRecord) -> dict:
    return {
        "id":           r.id,
        "url":          f"/api/photos/{r.id}/image",
        "scene":        r.scene,
        "pose_name":    r.pose_name,
        "pose_emoji":   r.pose_emoji,
        "score":        r.score,
        "captured_at":  r.captured_at,
    }


# ═══════════════════════════════════════════════════════════════════════════
# SPA STATIC ASSETS (Monolith Rendering)
# ═══════════════════════════════════════════════════════════════════════════
STATIC_DIR = Path("static")
if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory="static/assets"), name="assets")

@app.exception_handler(404)
async def custom_404_handler(request, exc):
    """
    Fallback for SPA: If a route is not found and it's not an API route, 
    serve the React 'index.html' file so React Router can handle it.
    """
    if request.url.path.startswith("/api/") or request.url.path.startswith("/docs"):
        return JSONResponse({"detail": "Not Found"}, status_code=404)
    
    index_file = STATIC_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    
    return JSONResponse({"detail": "Not Found"}, status_code=404)

if STATIC_DIR.exists():
    # Mount the rest of the static directory at root, with html=True
    app.mount("/", StaticFiles(directory="static", html=True), name="static")


# ── Run directly (development) ─────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host    = os.getenv("HOST", "0.0.0.0"),
        port    = int(os.getenv("PORT", 8000)),
        reload  = True,
        workers = 1,  # Keep 1 worker: model is a process-level singleton
    )
