/**
 * Guide.jsx — Complete AI Pose Guide (Phases 1–5)
 *
 * FULL DATA FLOW:
 *
 *   ┌──────────────────────────────────────────────────────────┐
 *   │  Camera frame (30fps)                                    │
 *   │    ↓                                                     │
 *   │  MediaPipe Pose → 33 landmarks → draw skeleton          │
 *   │    ↓                                                     │
 *   │  normalizePose() → hip-center + scale invariant vector  │
 *   │    ↓                                                     │
 *   │  matchPose()    → cosine similarity → score 0-100%      │
 *   │    ↓                                                     │
 *   │  score >= 85%   → AutoCaptureCountdown → captureFrame() │
 *   │    ↓                                                     │
 *   │  savePhoto()    → localStorage                          │
 *   └──────────────────────────────────────────────────────────┘
 *
 *   ┌──────────────────────────────────────────────────────────┐
 *   │  Every 3.5 seconds (parallel)                           │
 *   │    ↓                                                     │
 *   │  MobileNet classifies video frame → scene               │
 *   │    ↓                                                     │
 *   │  getRecommendedPoses(scene) → update pose suggestions   │
 *   └──────────────────────────────────────────────────────────┘
 */
import { useRef, useCallback, useState, useEffect } from 'react'
import { usePoseDetector }        from '../hooks/usePoseDetector'
import { useSceneClassifier }     from '../hooks/useSceneClassifier'
import { extractKeypoints }       from '../ml/keypointUtils'
import { normalizePose }          from '../ml/poseNormalizer'
import { matchPose }              from '../ml/poseMatcher'
import { PRESET_TEMPLATES }       from '../ml/poseTemplates'
import { getRecommendedPoses,
         SCENE_INFO }             from '../ml/scenePoses'
import { captureFrame }           from '../utils/captureUtils'
import { savePhoto, getPhotos }   from '../utils/photoStorage'
import LoadingOverlay             from '../components/LoadingOverlay'
import KeypointDebug              from '../components/KeypointDebug'
import MatchScoreRing             from '../components/MatchScoreRing'
import FeedbackBanner             from '../components/FeedbackBanner'
import PoseSelector               from '../components/PoseSelector'
import SceneBadge                 from '../components/SceneBadge'
import AutoCaptureCountdown       from '../components/AutoCaptureCountdown'

// ── Static drawing config (outside component = stable references) ──────────
const CONN_NORMAL  = { color: '#00F5FF', lineWidth: 2.5 }
const CONN_GOOD    = { color: '#10B981', lineWidth: 3   }
const LANDMARK_CFG = { color: '#FF006E', lineWidth: 1, radius: 5, fillColor: 'rgba(255,0,110,0.25)' }

export default function Guide({ onOpenGallery }) {
  // ── Refs ────────────────────────────────────────────────────────────────
  const videoRef     = useRef(null)
  const canvasRef    = useRef(null)
  const fpsAccRef    = useRef({ frames: 0, lastTs: Date.now() })
  const normalRef    = useRef(null)           // latest normalized pose for capture button

  // ── State ────────────────────────────────────────────────────────────────
  const [isDetecting,       setIsDetecting]       = useState(false)
  const [keypoints,         setKeypoints]         = useState([])
  const [fps,               setFps]               = useState(0)
  const [showDebug,         setShowDebug]         = useState(false)
  const [canvasSize,        setCanvasSize]        = useState({ w: 640, h: 480 })
  const [activeTemplate,    setActiveTemplate]    = useState(PRESET_TEMPLATES[0])
  const [matchResult,       setMatchResult]       = useState({ score: 0, grade: '', feedback: [], jointScores: {} })
  const [photoCount,        setPhotoCount]        = useState(() => getPhotos().length)
  const [lastCapture,       setLastCapture]       = useState(null) // brief flash UI
  const [autoCapture,       setAutoCapture]       = useState(true)
  const [sceneEnabled,      setSceneEnabled]      = useState(true)
  const [sceneAutoSelect,   setSceneAutoSelect]   = useState(true) // auto-switch pose on scene change
  const [sceneAnnouncement, setSceneAnnouncement] = useState('')

  // ── Scene classification (Phase 4) ──────────────────────────────────────
  const { scene, confidence, isLoading: sceneLoading, isModelReady, lastPredictions } =
    useSceneClassifier({ videoRef, enabled: sceneEnabled })

  // Auto-select recommended pose when scene changes
  useEffect(() => {
    if (!sceneAutoSelect || scene === 'unknown') return
    const recommended = getRecommendedPoses(scene)
    if (recommended.length > 0) {
      setActiveTemplate(recommended[0])
      const sceneLabel = SCENE_INFO[scene]?.label || scene
      setSceneAnnouncement(`✨ Detected ${sceneLabel} background! We recommend practicing the ${recommended[0].name} pose.`)
      setTimeout(() => setSceneAnnouncement(''), 6000)
    }
  }, [scene]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Canvas resize observer ───────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const observer = new ResizeObserver((entries) => {
      for (const e of entries) {
        const { width, height } = e.contentRect
        setCanvasSize({ w: Math.round(width), h: Math.round(height) })
      }
    })
    observer.observe(video)
    return () => observer.disconnect()
  }, [])

  // ── Photo capture handler ────────────────────────────────────────────────
  const handleCapture = useCallback(() => {
    const video  = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    const dataUrl = captureFrame(video, canvas)
    if (!dataUrl) return

    const photo = {
      id:         String(Date.now()),
      dataUrl,
      scene,
      poseName:   activeTemplate?.name    ?? 'Unknown',
      poseEmoji:  activeTemplate?.emoji   ?? '🧍',
      score:      matchResult.score,
      capturedAt: new Date().toISOString(),
    }

    savePhoto(photo)
    setPhotoCount((c) => c + 1)
    setLastCapture(photo)
    setTimeout(() => setLastCapture(null), 2500)
  }, [scene, activeTemplate, matchResult.score])

  // ── MediaPipe results callback ───────────────────────────────────────────
  const handleResults = useCallback((results) => {
    // FPS counter
    const acc = fpsAccRef.current
    acc.frames++
    const now = Date.now()
    if (now - acc.lastTs >= 1000) {
      setFps(acc.frames)
      acc.frames = 0
      acc.lastTs = now
    }

    const canvas = canvasRef.current
    const ctx    = canvas?.getContext('2d')
    if (!ctx || !canvas) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (results.poseLandmarks) {
      if (!isDetecting) setIsDetecting(true)

      // ── Normalize + Match ────────────────────────────────────────────
      const normalized = normalizePose(results.poseLandmarks)
      normalRef.current = normalized

      let connStyle = CONN_NORMAL
      if (normalized.valid && activeTemplate) {
        const result = matchPose(
          normalized.vector,
          activeTemplate.vector,
          normalized.joints,
          activeTemplate.joints,
        )
        setMatchResult(result)
        if (result.score >= 65) connStyle = CONN_GOOD
      }

      // ── Draw AR Target Overlay ────────────────────────────────────────
      if (normalized.valid && activeTemplate?.joints) {
        drawTargetOverlay(ctx, activeTemplate.joints, normalized.anchor, normalized.scale, canvas.width, canvas.height)
      }

      // ── Draw live skeleton ────────────────────────────────────────────
      if (window.drawConnectors && window.POSE_CONNECTIONS) {
        window.drawConnectors(ctx, results.poseLandmarks, window.POSE_CONNECTIONS, connStyle)
      }
      if (window.drawLandmarks) {
        window.drawLandmarks(ctx, results.poseLandmarks, LANDMARK_CFG)
      }

      // ── Extract keypoints for debug panel ────────────────────────────
      const kps = extractKeypoints(results.poseLandmarks)
      setKeypoints(kps)
      window._poseKP = kps

    } else {
      setKeypoints([])
      setMatchResult({ score: 0, grade: '', feedback: ['Stand in frame to start matching'], jointScores: {} })
    }
  }, [isDetecting, activeTemplate])

  usePoseDetector({ videoRef, onResults: handleResults })

  // ── Derived ──────────────────────────────────────────────────────────────
  const poseDetected = keypoints.length > 0
  const visibleCount = keypoints.filter((kp) => kp.visibility >= 0.5).length
  const { score, grade, feedback } = matchResult
  const sceneInfo = SCENE_INFO[scene] ?? SCENE_INFO.unknown

  return (
    <div className="guide-page">

      {/* ══════ HEADER ══════════════════════════════════════════════════ */}
      <header className="guide-header">
        <div className="logo">
          <span className="logo-icon">⚡</span>
          <span>
            AI Pose{' '}
            <span style={{
              background: 'linear-gradient(135deg, #9F67FF, #00F5FF)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor:  'transparent',
              backgroundClip:       'text',
            }}>Guide</span>
          </span>
        </div>

        <div className="header-right">
          <div className="badge badge-fps">{fps} FPS</div>

          {/* Gallery button */}
          <button
            className="btn btn-ghost"
            onClick={onOpenGallery}
            style={{ fontSize: 'var(--text-xs)', padding: '5px 10px', position: 'relative' }}
          >
            📸 Gallery
            {photoCount > 0 && (
              <span style={{
                position:   'absolute',
                top:        -5,
                right:      -5,
                background: 'var(--primary)',
                color:      'white',
                borderRadius: '50%',
                width:      16,
                height:     16,
                fontSize:   9,
                fontWeight: 700,
                display:    'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>{photoCount > 99 ? '99+' : photoCount}</span>
            )}
          </button>

          <button
            className="btn btn-ghost"
            onClick={() => setShowDebug((v) => !v)}
            style={{ fontSize: 'var(--text-xs)', padding: '5px 10px' }}
          >
            {showDebug ? '🔬 Hide' : '🔬 Debug'}
          </button>
        </div>
      </header>

      {/* ══════ MAIN ════════════════════════════════════════════════════ */}
      <main className="guide-main">

        {/* ── Scene Auto-Select Announcement ────────────────────────────── */}
        {sceneAnnouncement && (
          <div style={{
            width:          '100%',
            maxWidth:       720,
            padding:        'var(--sp-3) var(--sp-4)',
            background:     'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(0,245,255,0.1))',
            border:         '1px solid rgba(16,185,129,0.3)',
            borderRadius:   'var(--radius-md)',
            fontSize:       'var(--text-sm)',
            fontWeight:     600,
            color:          'var(--text-primary)',
            display:        'flex',
            alignItems:     'center',
            gap:            'var(--sp-3)',
            animation:      'fade-in 0.4s ease',
            marginBottom:   'var(--sp-3)',
          }}>
            {sceneAnnouncement}
          </div>
        )}

        {/* ── Scene badge row ─────────────────────────────────────────── */}
        <div style={{
          width:          '100%',
          maxWidth:       720,
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'space-between',
          gap:            'var(--sp-3)',
          flexWrap:       'wrap',
        }}>
          <SceneBadge
            scene={scene}
            confidence={confidence}
            isLoading={sceneLoading}
            lastPredictions={showDebug ? lastPredictions : []}
            showDetail={showDebug}
          />

          <div style={{ display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Scene toggle */}
            <label style={{
              display:    'flex',
              alignItems: 'center',
              gap:        6,
              fontSize:   'var(--text-xs)',
              color:      'var(--text-muted)',
              cursor:     'pointer',
            }}>
              <ToggleSwitch
                checked={sceneEnabled}
                onChange={setSceneEnabled}
                color={sceneInfo.color}
              />
              Scene AI {!isModelReady && '(loading…)'}
            </label>

            {/* Auto-select toggle */}
            {sceneEnabled && (
              <label style={{
                display:    'flex',
                alignItems: 'center',
                gap:        6,
                fontSize:   'var(--text-xs)',
                color:      'var(--text-muted)',
                cursor:     'pointer',
              }}>
                <ToggleSwitch
                  checked={sceneAutoSelect}
                  onChange={setSceneAutoSelect}
                  color="#7C3AED"
                />
                Auto-pose
              </label>
            )}

            {/* Auto-capture toggle */}
            <label style={{
              display:    'flex',
              alignItems: 'center',
              gap:        6,
              fontSize:   'var(--text-xs)',
              color:      'var(--text-muted)',
              cursor:     'pointer',
            }}>
              <ToggleSwitch
                checked={autoCapture}
                onChange={setAutoCapture}
                color="#10B981"
              />
              Auto-capture
            </label>
          </div>
        </div>

        {/* ── Camera + Skeleton + Score Ring ──────────────────────────── */}
        <div style={{
          display:    'flex',
          gap:        'var(--sp-4)',
          width:      '100%',
          maxWidth:   720,
          alignItems: 'flex-start',
        }}>

          {/* Camera */}
          <div
            className={`camera-wrapper ${poseDetected ? 'active' : ''}`}
            style={{ flex: 1, minWidth: 0 }}
          >
            <video
              ref={videoRef}
              className="camera-video"
              autoPlay muted playsInline
            />
            <canvas
              ref={canvasRef}
              className="camera-canvas"
              width={canvasSize.w}
              height={canvasSize.h}
            />
            <div className="camera-corner tl" />
            <div className="camera-corner tr" />
            <div className="camera-corner bl" />
            <div className="camera-corner br" />
            {!isDetecting && <LoadingOverlay />}

            {/* Auto-capture layer (Phase 5) */}
            {autoCapture && poseDetected && (
              <AutoCaptureCountdown score={score} onCapture={handleCapture} />
            )}

            {/* Photo captured flash */}
            {lastCapture && (
              <div style={{
                position:       'absolute',
                inset:          0,
                background:     'rgba(255,255,255,0.12)',
                borderRadius:   'inherit',
                zIndex:         25,
                animation:      'fade-in 0.1s ease',
                pointerEvents:  'none',
              }} />
            )}

            {/* Status chip */}
            <div className="camera-status">
              <div style={{
                display:        'flex',
                alignItems:     'center',
                gap:            6,
                padding:        '4px 10px',
                background:     'rgba(10,10,20,0.8)',
                backdropFilter: 'blur(8px)',
                borderRadius:   'var(--radius-full)',
                border:         '1px solid var(--border)',
                fontSize:       'var(--text-xs)',
                color:          'var(--text-secondary)',
              }}>
                <span className={`status-dot ${
                  poseDetected ? 'detecting' : isDetecting ? '' : 'loading'
                }`} />
                {poseDetected
                  ? `${visibleCount}/33 keypoints`
                  : isDetecting ? 'No pose in frame' : 'Initializing…'}
              </div>
            </div>

            {/* Bottom HUD */}
            <div className="camera-hud" style={{ gap: 'var(--sp-2)' }}>
              {poseDetected && (
                <div className="badge badge-detected">🧍 Pose Detected</div>
              )}
              {/* Manual capture button */}
              <button
                onClick={handleCapture}
                className="btn btn-primary"
                style={{ padding: '5px 14px', fontSize: 'var(--text-xs)', gap: 4 }}
                disabled={!poseDetected}
                title="Manually capture this frame"
              >
                📸
              </button>
            </div>

            {/* In-camera score */}
            {poseDetected && score > 0 && (
              <div style={{
                position:       'absolute',
                bottom:         44,
                right:          12,
                background:     'rgba(10,10,20,0.85)',
                backdropFilter: 'blur(8px)',
                border:         '1px solid var(--border)',
                borderRadius:   'var(--radius-md)',
                padding:        '4px 10px',
                fontFamily:     'var(--font-display)',
                fontWeight:     800,
                fontSize:       'var(--text-sm)',
                color:          score >= 85 ? '#10B981' : score >= 65 ? '#F59E0B' : '#A78BFA',
              }}>
                {score}%
              </div>
            )}
          </div>

          {/* Score ring + active pose ─────────────────────────────────── */}
          <div style={{
            display:       'flex',
            flexDirection: 'column',
            alignItems:    'center',
            gap:           'var(--sp-3)',
            paddingTop:    'var(--sp-3)',
            flexShrink:    0,
          }}>
            <MatchScoreRing
              score={poseDetected ? score : 0}
              grade={poseDetected ? grade : ''}
              isActive={poseDetected}
            />
            {activeTemplate && (
              <div style={{ textAlign: 'center', maxWidth: 140 }}>
                <div style={{ fontSize: '1.5rem' }}>{activeTemplate.emoji}</div>
                <div style={{
                  fontSize:    'var(--text-xs)',
                  fontWeight:  600,
                  color:       'var(--text-secondary)',
                  marginTop:   4,
                  lineHeight:  1.3,
                }}>
                  {activeTemplate.name}
                </div>
                {activeTemplate.source === 'preset' && scene !== 'unknown' && (
                  <div style={{
                    fontSize:     10,
                    color:        sceneInfo.color,
                    marginTop:    4,
                    background:   sceneInfo.bgGradient,
                    borderRadius: 4,
                    padding:      '1px 6px',
                  }}>
                    {sceneInfo.emoji} Recommended
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Feedback Banner ──────────────────────────────────────────── */}
        {poseDetected && (
          <FeedbackBanner feedback={feedback} score={score} />
        )}

        {/* Photo captured notification */}
        {lastCapture && (
          <div style={{
            width:          '100%',
            maxWidth:       720,
            padding:        'var(--sp-3) var(--sp-5)',
            background:     'var(--success-dim)',
            border:         '1px solid rgba(16,185,129,0.3)',
            borderRadius:   'var(--radius-md)',
            fontSize:       'var(--text-sm)',
            color:          'var(--success)',
            display:        'flex',
            alignItems:     'center',
            gap:            'var(--sp-3)',
            animation:      'slide-down 0.3s ease',
          }}>
            <span>📸</span>
            <span>
              Photo saved! <strong>{lastCapture.poseName}</strong> — {lastCapture.score}% match
            </span>
            <button
              className="btn btn-ghost"
              onClick={onOpenGallery}
              style={{ marginLeft: 'auto', fontSize: 11, padding: '3px 8px' }}
            >
              View →
            </button>
          </div>
        )}

        {/* ── Pose Selector ────────────────────────────────────────────── */}
        <PoseSelector
          activeTemplateId={activeTemplate?.id}
          onSelect={setActiveTemplate}
          currentNormalized={normalRef.current}
          scene={scene}
          recommendedIds={getRecommendedPoses(scene).map((p) => p.id)}
        />

        {/* ── Stats Row ─────────────────────────────────────────────────── */}
        <div className="info-panel">
          <StatCard
            label="Match Score"
            value={`${poseDetected ? score : 0}%`}
            sub={poseDetected ? grade : 'No pose'}
            colorClass={score >= 85 ? 'success' : score >= 65 ? 'accent' : 'warning'}
          />
          <StatCard
            label="FPS"
            value={fps}
            sub="Pose inference / sec"
            colorClass={fps >= 20 ? 'accent' : 'warning'}
          />
          <StatCard
            label="Scene"
            value={sceneInfo.emoji}
            sub={`${sceneInfo.label} ${confidence > 0 ? `· ${confidence}%` : ''}`}
            colorClass="primary"
          />
          <StatCard
            label="Photos"
            value={photoCount}
            sub={`saved · ${30 - photoCount} remaining`}
            colorClass="success"
          />
        </div>

        {/* ── Debug Panel ───────────────────────────────────────────────── */}
        {showDebug && <KeypointDebug keypoints={keypoints} totalCount={33} />}

      </main>
    </div>
  )
}

// ── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, colorClass = '' }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${colorClass}`}>{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}

// ── Toggle Switch ────────────────────────────────────────────────────────────
function ToggleSwitch({ checked, onChange, color = 'var(--accent)' }) {
  return (
    <div
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      style={{
        width:        32,
        height:       18,
        borderRadius: 9,
        background:   checked ? color : 'var(--border)',
        cursor:       'pointer',
        position:     'relative',
        transition:   'background 0.25s ease',
        flexShrink:   0,
      }}
    >
      <div style={{
        position:     'absolute',
        top:          2,
        left:         checked ? 16 : 2,
        width:        14,
        height:       14,
        borderRadius: '50%',
        background:   'white',
        transition:   'left 0.25s var(--ease-out)',
        boxShadow:    '0 1px 3px rgba(0,0,0,0.4)',
      }} />
    </div>
  )
}

// ── AR Target Overlay Renderer ──────────────────────────────────────────────
function drawTargetOverlay(ctx, templateJoints, anchor, scale, width, height) {
  const getCanvasPt = (idx) => {
    const j = templateJoints[idx]
    if (!j) return null
    return {
      x: (j.x * scale + anchor.x) * width,
      y: (j.y * scale + anchor.y) * height
    }
  }

  ctx.save()
  // "Perfect angle and measure" AR style outline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
  ctx.lineWidth   = 5
  ctx.setLineDash([12, 8])
  ctx.lineCap     = 'round'
  ctx.lineJoin    = 'round'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur  = 6

  const TARGET_CONNECTIONS = [
    [11, 12], [23, 24], [11, 23], [12, 24], // torso
    [11, 13], [13, 15], // left arm
    [12, 14], [14, 16], // right arm
    [23, 25], [25, 27], // left leg
    [24, 26], [26, 28]  // right leg
  ]

  ctx.beginPath()
  for (const [a, b] of TARGET_CONNECTIONS) {
    const ptA = getCanvasPt(a)
    const ptB = getCanvasPt(b)
    if (ptA && ptB) {
      ctx.moveTo(ptA.x, ptA.y)
      ctx.lineTo(ptB.x, ptB.y)
    }
  }
  ctx.stroke()

  // Highlighting key nodes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.setLineDash([])
  const nodes = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
  for (const n of nodes) {
    const pt = getCanvasPt(n)
    if (pt) {
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, 4.5, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  ctx.restore()
}
