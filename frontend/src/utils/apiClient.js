/**
 * apiClient.js — Frontend ↔ Backend HTTP client
 *
 * WHY A DEDICATED CLIENT MODULE?
 *   - Single place to set base URL, auth headers, error handling
 *   - Easily swap between on-device and server ML
 *   - Type-safe wrappers document the API contract
 *
 * USAGE PATTERN:
 *   All functions return { data, error } — never throw.
 *   Caller decides how to handle errors.
 *
 * OFFLINE STRATEGY:
 *   If fetch fails (network down / backend not running),
 *   we return { data: null, error: 'offline' }.
 *   The frontend falls back to on-device ML gracefully.
 */

const BASE_URL = '/api'   // proxied to http://localhost:8000 by Vite

// ── Generic fetch wrapper ──────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    })

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return { data: null, error: body.detail || `HTTP ${res.status}` }
    }

    const data = await res.json()
    return { data, error: null }
  } catch (err) {
    // Network error = backend offline; frontend should degrade gracefully
    return { data: null, error: 'offline' }
  }
}

// ── Health ────────────────────────────────────────────────────────────────
export async function checkHealth() {
  return apiFetch('/health'.replace('/api', ''))   // /health not under /api
}

// ── Scene Classification (server-side) ───────────────────────────────────
/**
 * classifySceneServer — calls backend MobileNetV2
 * Use as fallback when TF.js is slow or fails on device.
 *
 * @param {string} imageDataUrl - base64 JPEG data URL
 * @returns {{ data: {scene, confidence, top_labels}, error }}
 */
export async function classifySceneServer(imageDataUrl) {
  return apiFetch('/classify-scene', {
    method: 'POST',
    body:   JSON.stringify({ image_data_url: imageDataUrl }),
  })
}

// ── Pose Templates ────────────────────────────────────────────────────────
export async function fetchAllPoses() {
  return apiFetch('/poses')
}

export async function fetchPosesForScene(scene) {
  return apiFetch(`/poses/scene/${scene}`)
}

// ── Pose Matching (server-side) ───────────────────────────────────────────
/**
 * matchPoseServer — cosine similarity via API
 * Use for audit logging or low-power client devices.
 */
export async function matchPoseServer({ userVector, templateId, userJoints, templateJoints }) {
  return apiFetch('/match-pose', {
    method: 'POST',
    body:   JSON.stringify({
      user_vector:     userVector,
      template_id:     templateId,
      user_joints:     userJoints,
      template_joints: templateJoints,
    }),
  })
}

// ── Sessions ──────────────────────────────────────────────────────────────
/**
 * saveSession — record a completed pose practice session
 * Call on unmount or when user switches away from Guide page.
 */
export async function saveSession(session) {
  return apiFetch('/sessions', {
    method: 'POST',
    body:   JSON.stringify(session),
  })
}

export async function fetchSessions({ limit = 50, offset = 0 } = {}) {
  return apiFetch(`/sessions?limit=${limit}&offset=${offset}`)
}

export async function fetchSessionStats() {
  return apiFetch('/sessions/stats')
}

// ── Photos ────────────────────────────────────────────────────────────────
/**
 * uploadPhoto — save a captured photo to the server
 * Server stores as JPEG file + metadata in DB.
 */
export async function uploadPhoto(photo) {
  return apiFetch('/photos', {
    method: 'POST',
    body:   JSON.stringify({
      id:          photo.id,
      data_url:    photo.dataUrl,
      scene:       photo.scene,
      pose_name:   photo.poseName,
      pose_emoji:  photo.poseEmoji,
      score:       photo.score,
      captured_at: photo.capturedAt,
    }),
  })
}

export async function fetchPhotos({ limit = 30, offset = 0 } = {}) {
  return apiFetch(`/photos?limit=${limit}&offset=${offset}`)
}

export async function deletePhotoServer(id) {
  return apiFetch(`/photos/${id}`, { method: 'DELETE' })
}

// ── Analytics ────────────────────────────────────────────────────────────
export async function fetchAnalytics(days = 30) {
  return apiFetch(`/analytics?days=${days}`)
}

// ── Backend status helper ─────────────────────────────────────────────────
/**
 * isBackendAvailable — quick check if the backend is reachable.
 * Returns fast (< 500ms) since it just hits /health.
 */
export async function isBackendAvailable() {
  try {
    const res = await fetch('/health', { signal: AbortSignal.timeout(1500) })
    return res.ok
  } catch {
    return false
  }
}
