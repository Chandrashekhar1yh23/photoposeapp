/**
 * photoStorage.js — localStorage-based photo persistence
 *
 * WHY localStorage instead of IndexedDB?
 * - IndexedDB is async, requires more setup, overkill for <50 photos
 * - localStorage is synchronous, simple, universal
 *
 * LIMITATION: localStorage is limited to ~5MB per origin.
 * A JPEG at 640×480 quality 0.85 ≈ 50-80KB → supports ~50-80 photos.
 *
 * PRODUCTION PATH: Swap this module for an IndexedDB adapter if
 * you need 200+ photos, or use a cloud storage API.
 *
 * Stored format:
 * {
 *   id:          string (timestamp)
 *   dataUrl:     string (JPEG base64)
 *   scene:       string
 *   poseName:    string
 *   poseEmoji:   string
 *   score:       number (0–100)
 *   capturedAt:  string (ISO)
 * }
 */

const STORAGE_KEY = 'ai_pose_guide_photos'
const MAX_PHOTOS  = 30

/** Get all saved photos (newest first) */
export function getPhotos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

/** Save a new photo, returns updated array */
export function savePhoto(photo) {
  try {
    const existing = getPhotos()
    const updated  = [photo, ...existing].slice(0, MAX_PHOTOS)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    return updated
  } catch (err) {
    // Storage full — remove oldest and retry
    if (err.name === 'QuotaExceededError') {
      const trimmed = getPhotos().slice(0, MAX_PHOTOS - 5)
      const updated  = [photo, ...trimmed]
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return updated
    }
    console.error('[photoStorage] Save failed:', err)
    return getPhotos()
  }
}

/** Delete a photo by id */
export function deletePhoto(id) {
  const updated = getPhotos().filter((p) => p.id !== id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  return updated
}

/** Download a photo data URL as a file */
export function downloadPhoto(dataUrl, filename = 'ai-pose-guide.jpg') {
  const a      = document.createElement('a')
  a.href       = dataUrl
  a.download   = filename
  a.click()
}

/** Share a photo using Web Share API (mobile) or copy to clipboard */
export async function sharePhoto(dataUrl, text = 'Check out my pose! 📸') {
  // Convert data URL to Blob for sharing
  const res   = await fetch(dataUrl)
  const blob  = await res.blob()
  const file  = new File([blob], 'ai-pose-guide.jpg', { type: 'image/jpeg' })

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text })
    return true
  }

  // Fallback: copy data URL to clipboard
  await navigator.clipboard.writeText(dataUrl)
  return false
}
