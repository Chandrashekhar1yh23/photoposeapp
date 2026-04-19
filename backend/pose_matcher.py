"""
pose_matcher.py — Server-side cosine similarity engine

Mirrors the frontend poseMatcher.js exactly so results are consistent
whether the client uses on-device matching or delegates to the API.

WHY HAVE BOTH CLIENT AND SERVER MATCHING?
  - Client: zero latency, works offline (best for real-time UX)
  - Server: useful for batch analysis, audit trail, more compute
  - Having both also lets you A/B test: network overhead worth it?

This module also exposes per-joint feedback generation.
"""
import numpy as np
from typing import List, Dict, Optional, Tuple

# Indices of joints used in matching (mirrors poseNormalizer.js)
MATCHING_JOINT_INDICES = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

JOINT_NAMES = {
    11: "Left Shoulder",  12: "Right Shoulder",
    13: "Left Elbow",     14: "Right Elbow",
    15: "Left Wrist",     16: "Right Wrist",
    23: "Left Hip",       24: "Right Hip",
    25: "Left Knee",      26: "Right Knee",
    27: "Left Ankle",     28: "Right Ankle",
}

MISMATCH_THRESHOLD = 0.18  # normalized units


def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    """
    Cosine similarity between two pose vectors.

    Range: [-1, 1]  where 1 = identical direction.

    Note: Using numpy for vectorized efficiency — critical when this
    function is called thousands of times in batch processing.
    """
    a = np.array(vec_a, dtype=np.float64)
    b = np.array(vec_b, dtype=np.float64)

    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)

    if norm_a < 1e-8 or norm_b < 1e-8:
        return 0.0

    return float(np.dot(a, b) / (norm_a * norm_b))


def _generate_hint(joint_name: str, user: dict, template: dict) -> Optional[str]:
    """Generate a directional correction hint for a single misaligned joint."""
    dx = template.get("x", 0) - user.get("x", 0)  # positive → move right
    dy = template.get("y", 0) - user.get("y", 0)  # positive → move down
    abs_x, abs_y = abs(dx), abs(dy)

    if abs_x < 0.05 and abs_y < 0.05:
        return None

    name = joint_name.lower()
    if abs_y >= abs_x:
        return f"⬆️ Raise your {name}" if dy < -0.05 else f"⬇️ Lower your {name}"
    else:
        return f"➡️ Move your {name} out" if dx > 0.05 else f"⬅️ Bring your {name} in"


def match_pose(
    user_vector:     List[float],
    template_vector: List[float],
    user_joints:     Optional[Dict] = None,
    template_joints: Optional[Dict] = None,
) -> dict:
    """
    Compare user pose against a template using cosine similarity.

    Args:
        user_vector:     normalized pose vector from client (hip-centered)
        template_vector: stored template vector (same format)
        user_joints:     optional {index → {x, y, visibility}} for feedback
        template_joints: optional {index → {x, y}} for feedback

    Returns:
        {
          score:       int    0–100
          grade:       str    Excellent / Good / Fair / Keep Trying
          feedback:    List[str]
          joint_scores: {str(index) → {distance, matched}}
        }
    """
    if not user_vector or not template_vector:
        return {
            "score":        0,
            "grade":        "No Pose",
            "feedback":     ["Stand in frame to begin matching"],
            "joint_scores": {},
        }

    cosine = cosine_similarity(user_vector, template_vector)
    raw    = ((cosine + 1) / 2) * 100
    score  = int(max(0, min(100, round(raw))))

    grade = (
        "Excellent"   if score >= 85 else
        "Good"        if score >= 65 else
        "Fair"        if score >= 40 else
        "Keep Trying"
    )

    # Per-joint analysis
    joint_scores: Dict[str, dict] = {}
    feedback: List[str] = []

    if user_joints and template_joints:
        for idx in MATCHING_JOINT_INDICES:
            key  = str(idx)
            u    = user_joints.get(key) or user_joints.get(idx)
            t    = template_joints.get(key) or template_joints.get(idx)
            if not u or not t:
                continue

            dist    = float(np.sqrt((u["x"] - t["x"])**2 + (u["y"] - t["y"])**2))
            matched = dist < MISMATCH_THRESHOLD
            joint_scores[key] = {"distance": round(dist, 3), "matched": matched}

            if not matched and len(feedback) < 3:
                name = JOINT_NAMES.get(idx, f"Joint {idx}")
                hint = _generate_hint(name, u, t)
                if hint:
                    feedback.append(hint)

    if not feedback:
        if score >= 85: feedback = ["🎯 Perfect! Hold this pose!"]
        elif score >= 65: feedback = ["👍 Great form, fine-tune your position"]
        else: feedback = ["📐 Adjust your pose to match the guide"]

    return {
        "score":        score,
        "grade":        grade,
        "feedback":     feedback,
        "joint_scores": joint_scores,
    }
