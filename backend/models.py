"""
models.py — Pydantic request/response schemas + SQLAlchemy table definitions

DESIGN PATTERN: Separate input/output schemas from DB models.
  - *Request schemas: validate incoming API data (strict types)
  - *Response schemas: shape what the client receives
  - DB models: SQLAlchemy ORM (used internally only)

This prevents accidentally exposing internal fields (passwords, raw IDs)
and makes API contract clear and testable.
"""
from __future__ import annotations
from datetime import datetime
from typing    import Optional, List
from pydantic  import BaseModel, Field, field_validator
from sqlalchemy import Column, String, Integer, Float, Text, DateTime, func
from sqlalchemy.orm import DeclarativeBase


# ── SQLAlchemy Base ────────────────────────────────────────────────────────
class Base(DeclarativeBase):
    pass


# ─────────────────────────────────────────────────────────────────────────────
# DATABASE TABLES
# ─────────────────────────────────────────────────────────────────────────────

class SessionRecord(Base):
    """Stores each pose practice session (one entry per pose attempt)."""
    __tablename__ = "sessions"

    id              = Column(String, primary_key=True)
    scene           = Column(String, nullable=False, default="unknown")
    pose_id         = Column(String, nullable=False)
    pose_name       = Column(String, nullable=False)
    pose_emoji      = Column(String, default="🧍")
    max_score       = Column(Integer, default=0)   # Best score in this session
    avg_score       = Column(Float,   default=0.0) # Rolling avg
    duration_secs   = Column(Integer, default=0)   # How long they practiced
    captured_photo  = Column(Integer, default=0)   # 1 if photo was taken
    created_at      = Column(DateTime, server_default=func.now())


class PhotoRecord(Base):
    """Stores metadata for each captured photo."""
    __tablename__ = "photos"

    id          = Column(String, primary_key=True)
    filename    = Column(String, nullable=False)   # stored on disk
    scene       = Column(String, default="unknown")
    pose_name   = Column(String, nullable=False)
    pose_emoji  = Column(String, default="🧍")
    score       = Column(Integer, default=0)
    captured_at = Column(String,  nullable=False)  # ISO timestamp from client
    created_at  = Column(DateTime, server_default=func.now())


# ─────────────────────────────────────────────────────────────────────────────
# PYDANTIC SCHEMAS — API REQUEST / RESPONSE
# ─────────────────────────────────────────────────────────────────────────────

# ── Scene Classification ──────────────────────────────────────────────────

class SceneClassifyRequest(BaseModel):
    """Client sends a base64 data URL of the camera frame."""
    image_data_url: str = Field(..., description="base64 data URL (data:image/jpeg;base64,...)")

    @field_validator("image_data_url")
    @classmethod
    def must_be_dataurl(cls, v: str) -> str:
        if not v.startswith("data:image"):
            raise ValueError("image_data_url must be a data: URL")
        return v


class SceneClassifyResponse(BaseModel):
    scene:        str
    confidence:   float        # 0.0 – 1.0
    top_labels:   List[str]    # raw ImageNet labels for transparency
    duration_ms:  float        # inference time


# ── Pose Matching ──────────────────────────────────────────────────────────

class PoseMatchRequest(BaseModel):
    """
    Both vectors are flat arrays: [x0,y0, x1,y1, ..., xN,yN]
    They must be hip-center normalized (same normalization as frontend).
    """
    user_vector:     List[float]
    template_id:     str
    user_joints:     Optional[dict] = None   # for per-joint feedback
    template_joints: Optional[dict] = None


class JointScore(BaseModel):
    distance: float
    matched:  bool


class PoseMatchResponse(BaseModel):
    score:        int           # 0–100
    grade:        str           # Excellent / Good / Fair / Keep Trying
    feedback:     List[str]     # directional hints
    joint_scores: dict          # index → JointScore


# ── Sessions ──────────────────────────────────────────────────────────────

class SessionCreateRequest(BaseModel):
    id:             str
    scene:          str          = "unknown"
    pose_id:        str
    pose_name:      str
    pose_emoji:     str          = "🧍"
    max_score:      int          = 0
    avg_score:      float        = 0.0
    duration_secs:  int          = 0
    captured_photo: bool         = False


class SessionResponse(BaseModel):
    id:             str
    scene:          str
    pose_id:        str
    pose_name:      str
    pose_emoji:     str
    max_score:      int
    avg_score:      float
    duration_secs:  int
    captured_photo: bool
    created_at:     str


# ── Photos ────────────────────────────────────────────────────────────────

class PhotoCreateRequest(BaseModel):
    id:           str
    data_url:     str = Field(..., description="JPEG data URL")
    scene:        str = "unknown"
    pose_name:    str
    pose_emoji:   str = "🧍"
    score:        int = 0
    captured_at:  str


class PhotoResponse(BaseModel):
    id:           str
    url:          str    # served as /api/photos/{id}/image
    scene:        str
    pose_name:    str
    pose_emoji:   str
    score:        int
    captured_at:  str


# ── Analytics ────────────────────────────────────────────────────────────

class AnalyticsResponse(BaseModel):
    total_sessions:     int
    total_photos:       int
    avg_score:          float
    best_score:         int
    most_used_pose:     str
    most_used_scene:    str
    score_over_time:    List[dict]   # [{date, avg_score}]
    scene_distribution: dict         # {scene: count}
    pose_distribution:  dict         # {pose_name: count}


# ── Health ────────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status:        str
    version:       str
    model_loaded:  bool
    db_connected:  bool
    uptime_secs:   float
