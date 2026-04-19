/**
 * useSceneClassifier.js — Step 8: TF.js MobileNet scene classification
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  HOW MobileNet SCENE CLASSIFICATION WORKS                   ║
 * ╠══════════════════════════════════════════════════════════════╣
 * ║                                                              ║
 * ║  MobileNet is trained on ImageNet (1000 object categories). ║
 * ║  It was NOT trained as a scene classifier — but its labels  ║
 * ║  contain strong scene signals:                              ║
 * ║    "seashore" → beach                                       ║
 * ║    "alp"      → mountain                                    ║
 * ║    "street"   → city                                        ║
 * ║                                                              ║
 * ║  We take the TOP-5 predictions and do keyword matching      ║
 * ║  against our 6 scene categories. Each keyword hit adds      ║
 * ║  a weighted vote. The scene with most votes wins.           ║
 * ║                                                              ║
 * ║  For production: replace with Places365 CNN (trained on     ║
 * ║  365 scene categories directly). MobileNet gives ~70%       ║
 * ║  accuracy for our 6 scenes; Places365 gives ~85-90%.        ║
 * ║                                                              ║
 * ║  Performance: we classify ONE frame every INTERVAL_MS       ║
 * ║  (default 3000ms) since scenes don't change frame-by-frame. ║
 * ║  This keeps GPU budget free for MediaPipe pose detection.   ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * @param {Object} params
 * @param {React.RefObject} params.videoRef   — video element to classify
 * @param {boolean}         params.enabled    — whether to run classification
 * @param {number}          params.intervalMs — ms between classifications (default 3500)
 * @returns {{ scene, confidence, isLoading, lastPredictions }}
 */
import { useState, useEffect, useRef, useCallback } from 'react'

// ── Keyword → scene vote map ─────────────────────────────────────────────
// Each keyword contributes a "weight" to the scene it belongs to.
// Weight 2 = strong indicator, Weight 1 = weak indicator
const KEYWORD_SCENE_MAP = [
  // BEACH
  { kw: 'seashore',       scene: 'beach',    w: 3 },
  { kw: 'coast',          scene: 'beach',    w: 3 },
  { kw: 'beach',          scene: 'beach',    w: 3 },
  { kw: 'ocean',          scene: 'beach',    w: 2 },
  { kw: 'sea',            scene: 'beach',    w: 2 },
  { kw: 'sand',           scene: 'beach',    w: 2 },
  { kw: 'sandbar',        scene: 'beach',    w: 2 },
  { kw: 'sunbather',      scene: 'beach',    w: 2 },
  { kw: 'coral reef',     scene: 'beach',    w: 2 },
  { kw: 'lakeside',       scene: 'beach',    w: 1 },
  { kw: 'swimming',       scene: 'beach',    w: 1 },
  { kw: 'dock',           scene: 'beach',    w: 1 },

  // MOUNTAIN
  { kw: 'mountain',       scene: 'mountain', w: 3 },
  { kw: 'peak',           scene: 'mountain', w: 3 },
  { kw: 'cliff',          scene: 'mountain', w: 2 },
  { kw: 'volcano',        scene: 'mountain', w: 2 },
  { kw: 'alp',            scene: 'mountain', w: 2 },
  { kw: 'ridge',          scene: 'mountain', w: 2 },
  { kw: 'valley',         scene: 'mountain', w: 1 },
  { kw: 'canyon',         scene: 'mountain', w: 2 },
  { kw: 'butte',          scene: 'mountain', w: 2 },
  { kw: 'crag',           scene: 'mountain', w: 2 },
  { kw: 'highland',       scene: 'mountain', w: 1 },

  // CITY
  { kw: 'street',         scene: 'city',     w: 2 },
  { kw: 'building',       scene: 'city',     w: 1 },
  { kw: 'skyscraper',     scene: 'city',     w: 3 },
  { kw: 'downtown',       scene: 'city',     w: 3 },
  { kw: 'traffic',        scene: 'city',     w: 2 },
  { kw: 'plaza',          scene: 'city',     w: 2 },
  { kw: 'market',         scene: 'city',     w: 1 },
  { kw: 'cinema',         scene: 'city',     w: 1 },
  { kw: 'theater',        scene: 'city',     w: 1 },
  { kw: 'bus',            scene: 'city',     w: 1 },
  { kw: 'crosswalk',      scene: 'city',     w: 2 },
  { kw: 'parking',        scene: 'city',     w: 1 },

  // CAFE
  { kw: 'restaurant',     scene: 'cafe',     w: 3 },
  { kw: 'cafe',           scene: 'cafe',     w: 3 },
  { kw: 'coffee',         scene: 'cafe',     w: 3 },
  { kw: 'espresso',       scene: 'cafe',     w: 2 },
  { kw: 'bar',            scene: 'cafe',     w: 2 },
  { kw: 'bistro',         scene: 'cafe',     w: 2 },
  { kw: 'bakery',         scene: 'cafe',     w: 2 },
  { kw: 'dining',         scene: 'cafe',     w: 2 },
  { kw: 'tableware',      scene: 'cafe',     w: 1 },
  { kw: 'menu',           scene: 'cafe',     w: 2 },

  // NATURE
  { kw: 'forest',         scene: 'nature',   w: 3 },
  { kw: 'jungle',         scene: 'nature',   w: 3 },
  { kw: 'garden',         scene: 'nature',   w: 2 },
  { kw: 'park',           scene: 'nature',   w: 2 },
  { kw: 'meadow',         scene: 'nature',   w: 2 },
  { kw: 'tree',           scene: 'nature',   w: 1 },
  { kw: 'grass',          scene: 'nature',   w: 1 },
  { kw: 'flower',         scene: 'nature',   w: 1 },
  { kw: 'woodland',       scene: 'nature',   w: 2 },
  { kw: 'geyser',         scene: 'nature',   w: 2 },
  { kw: 'marsh',          scene: 'nature',   w: 1 },
  { kw: 'delta',          scene: 'nature',   w: 1 },
  { kw: 'leaf',           scene: 'nature',   w: 1 },

  // INDOOR
  { kw: 'living room',    scene: 'indoor',   w: 3 },
  { kw: 'bedroom',        scene: 'indoor',   w: 3 },
  { kw: 'office',         scene: 'indoor',   w: 2 },
  { kw: 'library',        scene: 'indoor',   w: 2 },
  { kw: 'home',           scene: 'indoor',   w: 1 },
  { kw: 'hall',           scene: 'indoor',   w: 1 },
  { kw: 'lobby',          scene: 'indoor',   w: 2 },
  { kw: 'studio',         scene: 'indoor',   w: 2 },
  { kw: 'gymnasium',      scene: 'indoor',   w: 2 },
  { kw: 'locker room',    scene: 'indoor',   w: 2 },
  { kw: 'corridor',       scene: 'indoor',   w: 1 },
  { kw: 'classroom',      scene: 'indoor',   w: 2 },
  { kw: 'monitor',        scene: 'indoor',   w: 1 },
  { kw: 'keyboard',       scene: 'indoor',   w: 1 },
  // 7. GYM
  { kw: 'dumbbell',       scene: 'gym',      w: 3 },
  { kw: 'barbell',        scene: 'gym',      w: 3 },
  { kw: 'punching bag',   scene: 'gym',      w: 3 },
  { kw: 'gymnasium',      scene: 'gym',      w: 2 },
  { kw: 'treadmill',      scene: 'gym',      w: 3 },

  // 8. PARK
  { kw: 'park bench',     scene: 'park',     w: 3 },
  { kw: 'swing',          scene: 'park',     w: 2 },
  { kw: 'slide',          scene: 'park',     w: 2 },
  { kw: 'fountain',       scene: 'park',     w: 1 },

  // 9. CAR
  { kw: 'steering wheel', scene: 'car',      w: 3 },
  { kw: 'minivan',        scene: 'car',      w: 2 },
  { kw: 'sports car',     scene: 'car',      w: 2 },
  { kw: 'jeep',           scene: 'car',      w: 2 },
  { kw: 'cab',            scene: 'car',      w: 2 },
  { kw: 'seat belt',      scene: 'car',      w: 3 },

  // 10. LIBRARY
  { kw: 'bookcase',       scene: 'library',  w: 3 },
  { kw: 'bookshelf',      scene: 'library',  w: 3 },
  { kw: 'library',        scene: 'library',  w: 3 },
  { kw: 'book',           scene: 'library',  w: 2 },

  // 11. RESTAURANT
  { kw: 'dining table',   scene: 'restaurant',w: 3 },
  { kw: 'goblet',         scene: 'restaurant',w: 2 },
  { kw: 'menu',           scene: 'restaurant',w: 2 },
  { kw: 'plate',          scene: 'restaurant',w: 1 },
  { kw: 'tray',           scene: 'restaurant',w: 1 },

  // 12. STREET
  { kw: 'traffic light',  scene: 'street',   w: 3 },
  { kw: 'street sign',    scene: 'street',   w: 3 },
  { kw: 'pole',           scene: 'street',   w: 1 },
  { kw: 'crosswalk',      scene: 'street',   w: 2 },
  
  // 13. SNOW
  { kw: 'snowplow',       scene: 'snow',     w: 3 },
  { kw: 'ski',            scene: 'snow',     w: 3 },
  { kw: 'snowboard',      scene: 'snow',     w: 3 },
  { kw: 'sled',           scene: 'snow',     w: 3 },

  // 14. POOL
  { kw: 'swimming trunks',scene: 'pool',     w: 3 },
  { kw: 'bikini',         scene: 'pool',     w: 2 },
  { kw: 'pool',           scene: 'pool',     w: 3 },

  // 15. STAGE
  { kw: 'microphone',     scene: 'stage',    w: 3 },
  { kw: 'stage',          scene: 'stage',    w: 3 },
  { kw: 'guitar',         scene: 'stage',    w: 2 },
  { kw: 'theater curtain',scene: 'stage',    w: 3 },
]

/**
 * classifyScene — runs keyword voting against MobileNet top-N predictions
 * @param {Array} predictions - [{ className, probability }] from MobileNet
 * @returns {{ scene, confidence, votes }}
 */
function classifyScene(predictions) {
  const scores = {}
  for (const { scene } of KEYWORD_SCENE_MAP) scores[scene] = 0

  for (const pred of predictions) {
    const label = pred.className.toLowerCase()
    const prob  = pred.probability

    for (const { kw, scene, w } of KEYWORD_SCENE_MAP) {
      if (label.includes(kw)) {
        scores[scene] += prob * w
      }
    }
  }

  // Find winning scene
  const entries = Object.entries(scores)
  entries.sort((a, b) => b[1] - a[1])
  const [topScene, topScore] = entries[0]

  // If total votes are very low (nothing matched), return 'unknown'
  const totalVotes = entries.reduce((s, [, v]) => s + v, 0)
  if (totalVotes < 0.08) return { scene: 'unknown', confidence: 0, votes: scores }

  // Normalize confidence to 0–100
  const confidence = Math.min(100, Math.round((topScore / Math.max(totalVotes, 0.01)) * 100))

  return { scene: topScene, confidence, votes: scores }
}

const CLASSIFICATION_INTERVAL = 3500 // ms between frames — saves GPU

export function useSceneClassifier({ videoRef, enabled = true }) {
  const modelRef    = useRef(null)
  const timerRef    = useRef(null)
  const mountedRef  = useRef(true)

  const [scene,       setScene]       = useState('unknown')
  const [confidence,  setConfidence]  = useState(0)
  const [isLoading,   setIsLoading]   = useState(false)
  const [isModelReady, setIsModelReady] = useState(false)
  const [lastPredictions, setLastPredictions] = useState([])

  // ── Load MobileNet model once ──────────────────────────────────────
  useEffect(() => {
    mountedRef.current = true

    const checkAndLoad = setInterval(async () => {
      if (window.mobilenet && window.tf) {
        clearInterval(checkAndLoad)
        try {
          console.log('[SceneClassifier] Loading MobileNet v2…')
          // version: 2 = MobileNetV2 (more accurate), alpha: 1.0 = full width
          const model = await window.mobilenet.load({ version: 2, alpha: 1.0 })
          if (mountedRef.current) {
            modelRef.current = model
            setIsModelReady(true)
            console.log('[SceneClassifier] MobileNet ready ✓')
          }
        } catch (err) {
          console.error('[SceneClassifier] Model load failed:', err)
        }
      }
    }, 300)

    return () => {
      mountedRef.current = false
      clearInterval(checkAndLoad)
      clearInterval(timerRef.current)
    }
  }, [])

  // ── Classify one frame ─────────────────────────────────────────────
  const classify = useCallback(async () => {
    if (!modelRef.current || !videoRef.current || !mountedRef.current) return
    if (videoRef.current.readyState < 2) return  // video not ready

    try {
      setIsLoading(true)

      // topk: get top 10 predictions for better keyword coverage
      const predictions = await modelRef.current.classify(videoRef.current, 10)

      if (!mountedRef.current) return

      setLastPredictions(predictions.slice(0, 5))
      const result = classifyScene(predictions)
      setScene(result.scene)
      setConfidence(result.confidence)

    } catch (err) {
      console.warn('[SceneClassifier] Classification error:', err)
    } finally {
      if (mountedRef.current) setIsLoading(false)
    }
  }, [videoRef])

  // ── Start/stop periodic classification ────────────────────────────
  useEffect(() => {
    if (!isModelReady || !enabled) return

    // Classify immediately, then on interval
    classify()
    timerRef.current = setInterval(classify, CLASSIFICATION_INTERVAL)

    return () => clearInterval(timerRef.current)
  }, [isModelReady, enabled, classify])

  return { scene, confidence, isLoading, isModelReady, lastPredictions }
}
