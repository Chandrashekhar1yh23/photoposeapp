/**
 * SceneBadge.jsx — Step 8 scene label UI
 *
 * Displays the currently detected scene with animated indicator.
 * Shows confidence percentage and last predictions for dev mode.
 */
import { SCENE_INFO } from '../ml/scenePoses'

export default function SceneBadge({ scene = 'unknown', confidence = 0, isLoading = false, lastPredictions = [], showDetail = false }) {
  const info = SCENE_INFO[scene] ?? SCENE_INFO.unknown

  return (
    <div style={{
      display:        'flex',
      flexDirection:  'column',
      gap:            'var(--sp-2)',
    }}>
      {/* Main badge */}
      <div style={{
        display:        'inline-flex',
        alignItems:     'center',
        gap:            'var(--sp-2)',
        padding:        '6px 14px',
        borderRadius:   'var(--radius-full)',
        background:     info.bgGradient,
        border:         `1px solid ${info.border}`,
        backdropFilter: 'blur(8px)',
        transition:     'all 0.5s ease',
      }}>
        {/* Scene icon */}
        <span style={{ fontSize: '1rem' }}>{info.emoji}</span>

        {/* Label */}
        <span style={{
          fontSize:   'var(--text-sm)',
          fontWeight: 600,
          color:      info.color,
          transition: 'color 0.5s ease',
        }}>
          {info.label}
        </span>

        {/* Confidence */}
        {scene !== 'unknown' && confidence > 0 && (
          <span style={{
            fontSize:   'var(--text-xs)',
            color:      'var(--text-muted)',
            fontFamily: 'monospace',
          }}>
            {confidence}%
          </span>
        )}

        {/* Loading spinner */}
        {isLoading && (
          <svg
            width={12} height={12}
            viewBox="0 0 12 12"
            style={{ animation: 'spin 0.8s linear infinite', flexShrink: 0 }}
          >
            <circle cx={6} cy={6} r={4.5} fill="none" stroke="var(--border)" strokeWidth={1.5} />
            <path d="M 6 1.5 A 4.5 4.5 0 0 1 10.5 6" fill="none" stroke={info.color} strokeWidth={1.5} strokeLinecap="round" />
          </svg>
        )}
      </div>

      {/* Confidence bar */}
      {scene !== 'unknown' && (
        <div style={{
          height:       3,
          background:   'var(--border)',
          borderRadius: 2,
          overflow:     'hidden',
          width:        '100%',
          maxWidth:     200,
        }}>
          <div style={{
            height:     '100%',
            width:      `${confidence}%`,
            background: info.color,
            borderRadius: 2,
            transition: 'width 0.8s ease, background 0.5s ease',
            boxShadow:  `0 0 6px ${info.color}60`,
          }} />
        </div>
      )}

      {/* Top predictions (debug) */}
      {showDetail && lastPredictions.length > 0 && (
        <div style={{
          fontSize:     10,
          fontFamily:   'monospace',
          color:        'var(--text-muted)',
          display:      'flex',
          flexDirection: 'column',
          gap:          2,
        }}>
          {lastPredictions.map((p, i) => (
            <div key={i}>
              {(p.probability * 100).toFixed(1)}% {p.className.split(',')[0].slice(0, 30)}
            </div>
          ))}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
