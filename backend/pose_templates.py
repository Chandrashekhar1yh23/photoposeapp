"""
pose_templates.py — Server-side pose template registry

Mirrors poseTemplates.js exactly so /api/poses/:scene returns
the same data the frontend uses for matching.

The vector format is flat [x11,y11, x12,y12, ...] for indices
[11,12,13,14,15,16,23,24,25,26,27,28] (12 joints × 2 = 24 values).
"""
from typing import Dict, List

# ── Joint coordinates in normalized space ─────────────────────────────────
# Units: fractions of torso height, centered at hip midpoint

_STANDING_NATURAL: Dict = {
    11: (-0.25, -0.90), 12: ( 0.25, -0.90),
    13: (-0.28, -0.50), 14: ( 0.28, -0.50),
    15: (-0.28, -0.05), 16: ( 0.28, -0.05),
    23: (-0.14,  0.02), 24: ( 0.14,  0.02),
    25: (-0.15,  0.60), 26: ( 0.15,  0.60),
    27: (-0.15,  1.15), 28: ( 0.15,  1.15),
}
_T_POSE: Dict = {
    11: (-0.25, -0.90), 12: ( 0.25, -0.90),
    13: (-0.55, -0.90), 14: ( 0.55, -0.90),
    15: (-0.90, -0.90), 16: ( 0.90, -0.90),
    23: (-0.14,  0.02), 24: ( 0.14,  0.02),
    25: (-0.15,  0.60), 26: ( 0.15,  0.60),
    27: (-0.15,  1.15), 28: ( 0.15,  1.15),
}
_VICTORY_V: Dict = {
    11: (-0.25, -0.90), 12: ( 0.25, -0.90),
    13: (-0.42, -1.20), 14: ( 0.42, -1.20),
    15: (-0.55, -1.55), 16: ( 0.55, -1.55),
    23: (-0.14,  0.02), 24: ( 0.14,  0.02),
    25: (-0.15,  0.60), 26: ( 0.15,  0.60),
    27: (-0.15,  1.15), 28: ( 0.15,  1.15),
}
_HANDS_ON_HIPS: Dict = {
    11: (-0.25, -0.90), 12: ( 0.25, -0.90),
    13: (-0.48, -0.45), 14: ( 0.48, -0.45),
    15: (-0.22, -0.05), 16: ( 0.22, -0.05),
    23: (-0.14,  0.02), 24: ( 0.14,  0.02),
    25: (-0.15,  0.60), 26: ( 0.15,  0.60),
    27: (-0.15,  1.15), 28: ( 0.15,  1.15),
}
_LEFT_ARM_RAISED: Dict = {
    11: (-0.25, -0.90), 12: ( 0.25, -0.90),
    13: (-0.35, -1.25), 14: ( 0.28, -0.50),
    15: (-0.30, -1.60), 16: ( 0.28, -0.05),
    23: (-0.14,  0.02), 24: ( 0.14,  0.02),
    25: (-0.15,  0.60), 26: ( 0.15,  0.60),
    27: (-0.15,  1.15), 28: ( 0.15,  1.15),
}

JOINT_ORDER = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]


def _joints_to_vector(joints: Dict) -> List[float]:
    vec = []
    for idx in JOINT_ORDER:
        x, y = joints.get(idx, (0, 0))
        vec += [x, y]
    return vec


def _joints_to_dict(joints: Dict) -> dict:
    return {str(k): {"x": v[0], "y": v[1]} for k, v in joints.items()}


POSE_TEMPLATES = [
    {
        "id":          "standing_natural",
        "name":        "Standing Natural",
        "emoji":       "🧍",
        "description": "Relaxed standing with arms at sides.",
        "difficulty":  "Easy",
        "scene":       ["indoor", "city", "cafe"],
        "vector":      _joints_to_vector(_STANDING_NATURAL),
        "joints":      _joints_to_dict(_STANDING_NATURAL),
        "source":      "preset",
    },
    {
        "id":          "t_pose",
        "name":        "T-Pose",
        "emoji":       "✈️",
        "description": "Arms stretched horizontally at shoulder height.",
        "difficulty":  "Easy",
        "scene":       ["beach", "mountain", "nature"],
        "vector":      _joints_to_vector(_T_POSE),
        "joints":      _joints_to_dict(_T_POSE),
        "source":      "preset",
    },
    {
        "id":          "victory_v",
        "name":        "Victory V",
        "emoji":       "✌️",
        "description": "Both arms raised in a V shape.",
        "difficulty":  "Easy",
        "scene":       ["beach", "mountain", "city"],
        "vector":      _joints_to_vector(_VICTORY_V),
        "joints":      _joints_to_dict(_VICTORY_V),
        "source":      "preset",
    },
    {
        "id":          "hands_on_hips",
        "name":        "Hands on Hips",
        "emoji":       "💪",
        "description": "Confident pose with hands resting on hips.",
        "difficulty":  "Easy",
        "scene":       ["city", "indoor", "cafe"],
        "vector":      _joints_to_vector(_HANDS_ON_HIPS),
        "joints":      _joints_to_dict(_HANDS_ON_HIPS),
        "source":      "preset",
    },
    {
        "id":          "left_arm_raised",
        "name":        "Left Arm Raised",
        "emoji":       "🙋",
        "description": "Left arm raised high, right arm relaxed.",
        "difficulty":  "Medium",
        "scene":       ["beach", "nature", "city"],
        "vector":      _joints_to_vector(_LEFT_ARM_RAISED),
        "joints":      _joints_to_dict(_LEFT_ARM_RAISED),
        "source":      "preset",
    },
]

SCENE_POSE_MAP = {
    "beach":    ["t_pose",            "victory_v",         "left_arm_raised"],
    "mountain": ["victory_v",         "t_pose",            "left_arm_raised"],
    "city":     ["hands_on_hips",     "standing_natural",  "victory_v"],
    "cafe":     ["standing_natural",  "hands_on_hips",     "left_arm_raised"],
    "nature":   ["t_pose",            "victory_v",         "standing_natural"],
    "indoor":   ["hands_on_hips",     "standing_natural",  "left_arm_raised"],
    "unknown":  ["standing_natural",  "t_pose",            "victory_v"],
}


def get_template_by_id(template_id: str) -> dict:
    return next((t for t in POSE_TEMPLATES if t["id"] == template_id), None)


def get_templates_for_scene(scene: str) -> list:
    ids = SCENE_POSE_MAP.get(scene, SCENE_POSE_MAP["unknown"])
    return [t for id_ in ids for t in POSE_TEMPLATES if t["id"] == id_]
