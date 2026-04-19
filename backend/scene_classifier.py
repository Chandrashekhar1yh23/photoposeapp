"""
scene_classifier.py — MobileNetV2 scene classification

ARCHITECTURE:
  - Uses Keras MobileNetV2 (ImageNet pretrained) via TensorFlow
  - Lazy loads on first request (avoids ~3s startup delay)
  - Thread-safe singleton pattern (model loaded once, shared across requests)
  - Keyword voting: maps 1000 ImageNet labels → 6 scene categories

WHY KEYWORD VOTING INSTEAD OF FINE-TUNING?
  Fine-tuning on Places365 would give better accuracy (~85% vs ~65%)
  but requires a training pipeline and labeled dataset.
  For a resume project, keyword voting on MobileNet demonstrates
  the architecture cleanly without requiring a custom training run.
  The approach is also interpretable (you can see which labels voted).

PRODUCTION UPGRADE PATH:
  1. Download Places365 model weights (tensorflow-hub)
  2. Replace predict() call with Places365 inference
  3. Remove keyword map — direct output is scene category
"""
import time
import base64
import threading
import numpy  as np
from io     import BytesIO
from PIL    import Image
from typing import Tuple, List

# Lazy TF import — reduces startup time if classify route never called
_tf      = None
_model   = None
_lock    = threading.Lock()  # guard model init

# ── Scene keyword map ──────────────────────────────────────────────────────
# (keyword_fragment, scene, weight)
KEYWORD_MAP: List[Tuple[str, str, float]] = [
    # BEACH
    ("seashore",     "beach",    3.0), ("coast",       "beach",    3.0),
    ("beach",        "beach",    3.0), ("ocean",        "beach",    2.0),
    ("sandbar",      "beach",    2.0), ("sunbather",    "beach",    2.0),
    ("coral reef",   "beach",    2.0), ("lakeside",     "beach",    1.0),
    ("swimming",     "beach",    1.0), ("dock",         "beach",    1.0),
    # MOUNTAIN
    ("mountain",     "mountain", 3.0), ("peak",         "mountain", 3.0),
    ("cliff",        "mountain", 2.0), ("volcano",      "mountain", 2.0),
    ("alp",          "mountain", 2.0), ("ridge",        "mountain", 2.0),
    ("valley",       "mountain", 1.0), ("canyon",       "mountain", 2.0),
    ("butte",        "mountain", 2.0), ("highland",     "mountain", 1.0),
    # CITY
    ("street",       "city",     2.0), ("skyscraper",   "city",     3.0),
    ("downtown",     "city",     3.0), ("traffic",      "city",     2.0),
    ("plaza",        "city",     2.0), ("crosswalk",    "city",     2.0),
    ("cinema",       "city",     1.0), ("bus",          "city",     1.0),
    # CAFE
    ("restaurant",   "cafe",     3.0), ("coffee",       "cafe",     3.0),
    ("espresso",     "cafe",     2.0), ("bistro",       "cafe",     2.0),
    ("bakery",       "cafe",     2.0), ("dining",       "cafe",     2.0),
    ("tableware",    "cafe",     1.0), ("menu",         "cafe",     2.0),
    # NATURE
    ("forest",       "nature",   3.0), ("jungle",       "nature",   3.0),
    ("garden",       "nature",   2.0), ("meadow",       "nature",   2.0),
    ("woodland",     "nature",   2.0), ("geyser",       "nature",   2.0),
    ("marsh",        "nature",   1.0),
    # INDOOR
    ("living room",  "indoor",   3.0), ("bedroom",      "indoor",   3.0),
    ("office",       "indoor",   2.0), ("library",      "indoor",   2.0),
    ("lobby",        "indoor",   2.0), ("studio",       "indoor",   2.0),
    ("gymnasium",    "indoor",   2.0), ("locker room",  "indoor",   2.0),
    ("corridor",     "indoor",   1.0), ("classroom",    "indoor",   2.0),
    ("keyboard",     "indoor",   1.0),
]

SCENE_KEYS = ["beach", "mountain", "city", "cafe", "nature", "indoor"]


def _load_model():
    """Lazy-load TF and MobileNetV2. Thread-safe via lock."""
    global _tf, _model
    with _lock:
        if _model is not None:
            return  # already loaded

        print("[SceneClassifier] Loading TensorFlow + MobileNetV2…")
        t0 = time.perf_counter()

        import tensorflow as tf
        from tensorflow.keras.applications          import MobileNetV2
        from tensorflow.keras.applications.mobilenet_v2 import preprocess_input

        _tf = tf
        _model = {
            "net":        MobileNetV2(weights="imagenet", include_top=True),
            "preprocess": preprocess_input,
        }

        elapsed = time.perf_counter() - t0
        print(f"[SceneClassifier] MobileNetV2 ready in {elapsed:.1f}s ✓")


def _decode_image(data_url: str) -> Image.Image:
    """Decode base64 data URL to PIL Image."""
    if "," in data_url:
        data_url = data_url.split(",", 1)[1]
    raw = base64.b64decode(data_url)
    img = Image.open(BytesIO(raw)).convert("RGB")
    return img


def _vote_scene(predictions: list) -> dict:
    """
    Keyword voting: each prediction contributes weight×probability
    to the scene(s) it matches.
    Returns dict { scene: score, ... } sorted descending.
    """
    scores = {s: 0.0 for s in SCENE_KEYS}

    for pred in predictions:
        label = pred[1].lower()
        prob  = float(pred[2])

        for kw, scene, weight in KEYWORD_MAP:
            if kw in label:
                scores[scene] += prob * weight

    return dict(sorted(scores.items(), key=lambda x: x[1], reverse=True))


def classify_scene(data_url: str) -> dict:
    """
    Classify a camera frame into one of 6 scene categories.

    Args:
        data_url: base64 JPEG data URL

    Returns:
        {
          scene:       str,
          confidence:  float (0.0–1.0),
          top_labels:  List[str],   top 5 raw ImageNet labels
          duration_ms: float
        }
    """
    _load_model()  # no-op if already loaded

    t0 = time.perf_counter()

    # Resize to 224×224 (MobileNetV2 input size) and preprocess
    img = _decode_image(data_url)
    img = img.resize((224, 224), Image.BILINEAR)
    arr = np.array(img, dtype=np.float32)[np.newaxis, ...]   # (1, 224, 224, 3)
    arr = _model["preprocess"](arr)

    # Run inference
    preds = _model["net"].predict(arr, verbose=0)

    # Decode top 10 ImageNet predictions
    from tensorflow.keras.applications.mobilenet_v2 import decode_predictions
    decoded = decode_predictions(preds, top=10)[0]  # [(class_id, label, prob), ...]

    # Vote for scene
    votes      = _vote_scene(decoded)
    top_scene  = next(iter(votes))
    top_votes  = votes[top_scene]
    total      = sum(votes.values())

    confidence = (top_votes / total) if total > 0 else 0.0
    # If total votes too low → unknown
    if total < 0.1:
        top_scene  = "unknown"
        confidence = 0.0

    duration_ms = (time.perf_counter() - t0) * 1000

    return {
        "scene":       top_scene,
        "confidence":  round(min(1.0, confidence), 3),
        "top_labels":  [f"{p[1]} ({p[2]:.2%})" for p in decoded[:5]],
        "duration_ms": round(duration_ms, 1),
    }


def is_model_loaded() -> bool:
    return _model is not None
