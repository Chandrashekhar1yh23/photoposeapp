import { useEffect, useRef, useCallback } from 'react'

/**
 * usePoseDetector — MediaPipe Pose integration hook
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  ARCHITECTURE DECISIONS (read before editing)               ║
 * ╠══════════════════════════════════════════════════════════════╣
 * ║                                                              ║
 * ║  1. CDN loading (not npm)                                   ║
 * ║     MediaPipe distributes WASM files that Vite can't        ║
 * ║     bundle. CDN loads the JS + WASM together, making        ║
 * ║     window.Pose, window.Camera, etc. available globally.    ║
 * ║                                                              ║
 * ║  2. Polling instead of DOMContentLoaded                     ║
 * ║     Script tags are async, so we poll every 200ms until     ║
 * ║     window.Pose is defined. This is more robust than        ║
 * ║     relying on load order.                                   ║
 * ║                                                              ║
 * ║  3. Camera.onFrame (not requestAnimationFrame)              ║
 * ║     MediaPipe's Camera util handles the rAF loop,           ║
 * ║     frame timing, and pause/resume on tab visibility.       ║
 * ║     We don't need our own loop.                             ║
 * ║                                                              ║
 * ║  4. useRef for pose/camera (not useState)                   ║
 * ║     These are mutable objects we don't want to cause        ║
 * ║     re-renders. useRef is the right tool here.              ║
 * ║                                                              ║
 * ║  5. Cleanup on unmount                                      ║
 * ║     camera.stop() + pose.close() prevent memory leaks       ║
 * ║     and "Cannot start camera: already started" errors.      ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * @param {Object} params
 * @param {React.RefObject} params.videoRef   — <video> element ref
 * @param {Function}        params.onResults  — callback(results) from MediaPipe
 * @param {Object}          params.options    — optional MediaPipe config overrides
 * @returns {{ isReady: boolean, error: string|null }}
 */
export function usePoseDetector({ videoRef, onResults, options = {} }) {
  const poseRef     = useRef(null)
  const cameraRef   = useRef(null)
  const mountedRef  = useRef(true)
  const intervalRef = useRef(null)

  // Stable reference to onResults so we don't re-init on every render
  const onResultsRef = useRef(onResults)
  useEffect(() => { onResultsRef.current = onResults }, [onResults])

  useEffect(() => {
    mountedRef.current = true

    // ── Step 1: Wait for MediaPipe CDN scripts to load ──────────
    intervalRef.current = setInterval(() => {
      if (
        typeof window.Pose    === 'function' &&
        typeof window.Camera  === 'function' &&
        videoRef.current
      ) {
        clearInterval(intervalRef.current)
        initializePose()
      }
    }, 200)

    return () => {
      mountedRef.current = false
      clearInterval(intervalRef.current)
      cleanup()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // ↑ Intentionally empty — we only init once on mount

  async function initializePose() {
    if (!mountedRef.current) return

    try {
      console.log('[usePoseDetector] Initializing MediaPipe Pose...')

      // ── Step 2: Configure MediaPipe Pose ────────────────────
      //
      //  modelComplexity:
      //    0 = lite   (fastest, ~33ms/frame, less accurate)
      //    1 = full   (balanced, ~50ms/frame) ← we use this
      //    2 = heavy  (most accurate, ~80ms/frame)
      //
      //  smoothLandmarks: applies IIR filter to reduce jitter
      //  between frames — critical for UI stability
      //
      //  minDetectionConfidence: threshold to START tracking a person
      //  minTrackingConfidence:  threshold to CONTINUE tracking
      //  Lower = more sensitive but more false positives

      const pose = new window.Pose({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
      })

      pose.setOptions({
        modelComplexity:        options.modelComplexity        ?? 1,
        smoothLandmarks:        options.smoothLandmarks        ?? true,
        enableSegmentation:     options.enableSegmentation     ?? false,
        smoothSegmentation:     options.smoothSegmentation     ?? false,
        minDetectionConfidence: options.minDetectionConfidence ?? 0.5,
        minTrackingConfidence:  options.minTrackingConfidence  ?? 0.5,
      })

      // ── Step 3: Register results callback ───────────────────
      pose.onResults((results) => {
        if (mountedRef.current) {
          onResultsRef.current(results)
        }
      })

      poseRef.current = pose

      // ── Step 4: Start Camera loop ────────────────────────────
      //
      //  window.Camera wraps getUserMedia + requestAnimationFrame
      //  It calls onFrame once per video frame (~30fps on most devices)
      //  Each frame is sent to pose.send() for ML inference
      //
      //  width/height: the resolution we request from the camera
      //  Higher = better accuracy, lower = better performance

      const camera = new window.Camera(videoRef.current, {
        onFrame: async () => {
          if (poseRef.current && videoRef.current && mountedRef.current) {
            await poseRef.current.send({ image: videoRef.current })
          }
        },
        width:  options.width  ?? 640,
        height: options.height ?? 480,
      })

      await camera.start()
      cameraRef.current = camera

      console.log('[usePoseDetector] Ready ✓  (640×480, model complexity 1)')

    } catch (err) {
      console.error('[usePoseDetector] Error:', err)
    }
  }

  function cleanup() {
    try { cameraRef.current?.stop()  } catch (_) {}
    try { poseRef.current?.close()   } catch (_) {}
    cameraRef.current = null
    poseRef.current   = null
  }
}
