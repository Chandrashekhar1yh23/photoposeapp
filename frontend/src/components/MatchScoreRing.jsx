/**
 * MatchScoreRing.jsx — SVG ring progress indicator
 *
 * Shows pose match score (0–100%) as an animated circular gauge.
 * Color transitions: gray → red → amber → green based on score.
 *
 * SVG Technique: stroke-dasharray + stroke-dashoffset
 *   - dasharray = full circumference (the "max" marker)
 *   - dashoffset = how much to "hide" (circumference × (1 - score/100))
 *   - Result: a partial arc that fills clockwise as score increases
 */
import { useMemo } from 'react'
import { scoreToColor } from '../ml/poseMatcher'

const SIZE   = 140  // SVG viewport
const RADIUS = 56   // circle radius
const STROKE = 9    // ring thickness

export default function MatchScoreRing({ score = 0, grade = '', isActive = false }) {
  const circumference = 2 * Math.PI * RADIUS

  const { offset, color } = useMemo(() => ({
    offset: circumference - (score / 100) * circumference,
    color:  scoreToColor(score),
  }), [score, circumference])

  const center = SIZE / 2

  return (
    <div style={{
      display:        'flex',
      flexDirection:  'column',
      alignItems:     'center',
      gap:            'var(--sp-2)',
    }}>
      {/* Ring SVG */}
      <div style={{ position: 'relative', width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{ transform: 'rotate(-90deg)' }}  // start arc at top
        >
          {/* Track (background ring) */}
          <circle
            cx={center} cy={center} r={RADIUS}
            fill="none"
            stroke="var(--border)"
            strokeWidth={STROKE}
          />

          {/* Progress arc */}
          <circle
            cx={center} cy={center} r={RADIUS}
            fill="none"
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition: 'stroke-dashoffset 0.35s cubic-bezier(0.16,1,0.3,1), stroke 0.4s ease',
              filter: isActive && score > 0 ? `drop-shadow(0 0 6px ${color})` : 'none',
            }}
          />

          {/* Tick marks at 25%, 50%, 75% */}
          {[25, 50, 75].map((pct) => {
            const angle = (pct / 100) * 2 * Math.PI
            const x1 = center + (RADIUS - 6)  * Math.cos(angle)
            const y1 = center + (RADIUS - 6)  * Math.sin(angle)
            const x2 = center + (RADIUS + 4)  * Math.cos(angle)
            const y2 = center + (RADIUS + 4)  * Math.sin(angle)
            return (
              <line
                key={pct}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />
            )
          })}
        </svg>

        {/* Center score text — counter-rotate to face forward */}
        <div style={{
          position:   'absolute',
          inset:      0,
          display:    'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
        }}>
          <span style={{
            fontFamily:  'var(--font-display)',
            fontSize:    score >= 100 ? '2rem' : '2.2rem',
            fontWeight:  800,
            color,
            lineHeight:  1,
            transition:  'color 0.4s ease',
            textShadow:  isActive && score > 0 ? `0 0 12px ${color}80` : 'none',
          }}>
            {score}
          </span>
          <span style={{
            fontSize:   '0.65rem',
            color:      'var(--text-muted)',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}>
            %
          </span>
        </div>
      </div>

      {/* Grade label */}
      <div style={{
        fontSize:    'var(--text-sm)',
        fontWeight:  600,
        color,
        letterSpacing: '0.02em',
        transition:  'color 0.4s ease',
        minHeight:   '1.4em',
        textAlign:   'center',
      }}>
        {grade || (isActive ? 'Analyzing…' : 'Select a Pose')}
      </div>

      {/* Auto-capture hint at 85+ */}
      {score >= 85 && (
        <div style={{
          fontSize:   'var(--text-xs)',
          color:      'var(--success)',
          background: 'var(--success-dim)',
          border:     '1px solid rgba(16,185,129,0.3)',
          borderRadius: 'var(--radius-full)',
          padding:    '3px 10px',
          animation:  'pulse-match 1s ease-in-out infinite',
        }}>
          📸 Auto-capturing…
        </div>
      )}

      <style>{`
        @keyframes pulse-match {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.6; }
        }
      `}</style>
    </div>
  )
}
