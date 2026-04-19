/**
 * captureUtils.js — Step 9: Composite frame capture
 *
 * CHALLENGE: The video and canvas use CSS transform: scaleX(-1) for
 * a natural "mirror" selfie view. But CSS transforms are NOT applied
 * to the actual pixel data — drawImage() reads RAW pixels, not CSS-transformed ones.
 *
 * SOLUTION: Manually apply the horizontal flip inside the capture canvas
 * using ctx.translate(width, 0) + ctx.scale(-1, 1) before drawing.
 * This makes the output image match exactly what the user sees on screen.
 *
 * OUTPUT: JPEG data URL at 0.85 quality
 * Typical size: ~30-80KB depending on scene complexity.
 */

/**
 * captureFrame — captures video + skeleton overlay into a single JPEG
 *
 * @param {HTMLVideoElement} videoEl         — source video element
 * @param {HTMLCanvasElement} skeletonCanvas — pose skeleton canvas
 * @returns {string} JPEG data URL  (or null on failure)
 */
export function captureFrame(videoEl, skeletonCanvas) {
  try {
    const w = videoEl.videoWidth  || 640
    const h = videoEl.videoHeight || 480

    const out = document.createElement('canvas')
    out.width  = w
    out.height = h
    const ctx = out.getContext('2d')

    // ── Step 1: Draw video frame (horizontally flipped) ─────────────
    // The CSS mirror (scaleX(-1)) only affects rendering.
    // To match what the user sees, we flip manually here.
    ctx.save()
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(videoEl, 0, 0, w, h)
    ctx.restore()

    // ── Step 2: Overlay drawing removed per user request ────────────
    // The photo will now correctly be a clean snapshot from the camera
    // without AR lines burned onto it.

    // ── Step 3: Encode as JPEG ──────────────────────────────────────
    return out.toDataURL('image/jpeg', 0.85)

  } catch (err) {
    console.error('[captureFrame] Error:', err)
    return null
  }
}

/**
 * captureVideoOnly — capture video frame without skeleton overlay
 * Used when user manually captures without active pose matching.
 */
export function captureVideoOnly(videoEl) {
  return captureFrame(videoEl, { width: 0, height: 0, getContext: () => null })
}
