/**
 * KeypointDebug.jsx — Step 3 visualization
 *
 * Displays all 33 MediaPipe keypoints in a structured grid.
 * This is a development/educational tool that shows:
 *   - normalized x, y coordinates
 *   - z depth (relative, not metric)
 *   - visibility confidence with a mini bar
 *
 * Why this matters for ML engineers:
 *   Reading raw keypoint data builds intuition about:
 *   - Which joints are reliably detected (high visibility)
 *   - How coordinates change with movement
 *   - Where occlusion causes failures (low visibility)
 *
 * In production, this panel is hidden. It's a dev diagnostic.
 */
import { useMemo } from 'react'
import { LANDMARK_DISPLAY } from '../ml/keypointUtils'

// Only show these joints in the debug panel (body joints, skip face)
const DISPLAY_INDICES = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

export default function KeypointDebug({ keypoints, totalCount }) {
  const displayKps = useMemo(() => {
    if (!keypoints.length) return []
    // Show selected key joints, not all 33 (face is noisy)
    return DISPLAY_INDICES
      .filter((i) => i < keypoints.length)
      .map((i) => keypoints[i])
  }, [keypoints])

  const visibilityStats = useMemo(() => {
    if (!keypoints.length) return null
    const visible = keypoints.filter((kp) => kp.visibility >= 0.5).length
    const avg = keypoints.reduce((s, kp) => s + kp.visibility, 0) / keypoints.length
    return { visible, avg: avg.toFixed(2) }
  }, [keypoints])

  return (
    <div className="debug-panel">
      {/* Header */}
      <div className="debug-header">
        <div className="debug-title">
          <span>🔬</span>
          <span>Keypoint Debug — Phase 1, Step 3</span>
        </div>
        {visibilityStats && (
          <div style={{ display: 'flex', gap: 12, fontSize: 'var(--text-xs)' }}>
            <span style={{ color: 'var(--success)' }}>
              👁 {visibilityStats.visible}/{totalCount} visible
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              avg conf: {visibilityStats.avg}
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="debug-body">
        {keypoints.length === 0 ? (
          <div style={{
            padding: 'var(--sp-6)',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: 'var(--text-sm)',
          }}>
            No pose detected — stand in frame
          </div>
        ) : (
          <>
            {/* Summary row */}
            <div style={{
              display: 'flex',
              gap: 8,
              marginBottom: 'var(--sp-3)',
              fontSize: 'var(--text-xs)',
              color: 'var(--text-muted)',
              fontFamily: 'monospace',
              padding: '4px 8px',
              background: 'var(--bg-elevated)',
              borderRadius: 'var(--radius-sm)',
            }}>
              <span>Format: <span style={{ color: 'var(--accent)' }}>x, y</span> (normalized 0–1)</span>
              <span>·</span>
              <span>z = depth (relative)</span>
              <span>·</span>
              <span>vis = visibility [0–1]</span>
            </div>

            {/* Key joints grid */}
            <div className="keypoint-grid">
              {displayKps.map((kp) => (
                <KeypointItem key={kp.index} kp={kp} />
              ))}
            </div>

            {/* Full data export hint */}
            <div style={{
              marginTop: 'var(--sp-3)',
              padding: '8px 12px',
              background: 'var(--bg-card)',
              borderRadius: 'var(--radius-sm)',
              fontSize: 'var(--text-xs)',
              color: 'var(--text-muted)',
              fontFamily: 'monospace',
            }}>
              💡 Open DevTools Console → see <code style={{ color: 'var(--accent)' }}>window._poseKP</code> for full 33-landmark array
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function KeypointItem({ kp }) {
  const confidenceClass =
    kp.visibility >= 0.7 ? 'high-confidence' :
    kp.visibility >= 0.4 ? '' :
    'low-confidence'

  return (
    <div className={`keypoint-item ${confidenceClass}`}>
      <div className="keypoint-name">
        #{kp.index} {kp.displayName}
      </div>
      <div className="keypoint-coords">
        x: {kp.x.toFixed(3)}  y: {kp.y.toFixed(3)}
      </div>
      <div className="keypoint-visibility">
        vis: {(kp.visibility * 100).toFixed(0)}%
      </div>
      <div className="visibility-bar">
        <div
          className="visibility-fill"
          style={{ width: `${kp.visibility * 100}%` }}
        />
      </div>
    </div>
  )
}
