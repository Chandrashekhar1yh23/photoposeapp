/**
 * AutoCaptureCountdown.jsx — Step 9: Auto-capture UI
 *
 * Shows on the camera when score >= 85% for AUTO_TRIGGER_MS duration.
 * Displays large countdown, then fires onCapture callback.
 *
 * DESIGN: We use a 2-second hold (HOLD_MS) before starting the countdown.
 * This prevents false triggers when pose briefly hits 85% and drops back.
 * Only show countdown if the user maintains the pose.
 */
import { useState, useEffect, useRef } from 'react'

const HOLD_MS        = 1200   // ms to hold 85%+ before countdown starts
const COUNTDOWN_SECS = 3      // countdown from 3 to 1

export default function AutoCaptureCountdown({ score, onCapture }) {
  const [phase,     setPhase]     = useState('idle')   // idle | holding | countdown | captured
  const [countdown, setCountdown] = useState(COUNTDOWN_SECS)
  const holdTimerRef  = useRef(null)
  const countdownRef  = useRef(null)
  const firedRef      = useRef(false)

  useEffect(() => {
    const isMatch = score >= 85

    if (!isMatch) {
      // Score dropped — reset everything
      clearTimeout(holdTimerRef.current)
      clearInterval(countdownRef.current)
      if (phase !== 'captured') {
        setPhase('idle')
        setCountdown(COUNTDOWN_SECS)
        firedRef.current = false
      }
      return
    }

    // Score >= 85 ─────────────────────────────────────────────────────
    if (phase === 'idle') {
      setPhase('holding')
      holdTimerRef.current = setTimeout(() => {
        setPhase('countdown')
        setCountdown(COUNTDOWN_SECS)

        let remaining = COUNTDOWN_SECS
        countdownRef.current = setInterval(() => {
          remaining--
          setCountdown(remaining)

          if (remaining <= 0) {
            clearInterval(countdownRef.current)
            if (!firedRef.current) {
              firedRef.current = true
              setPhase('captured')
              onCapture()
              // Reset after 2s
              setTimeout(() => {
                setPhase('idle')
                setCountdown(COUNTDOWN_SECS)
                firedRef.current = false
              }, 2000)
            }
          }
        }, 1000)
      }, HOLD_MS)
    }

    return () => {
      clearTimeout(holdTimerRef.current)
      clearInterval(countdownRef.current)
    }
  }, [score >= 85]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'idle') return null

  return (
    <div style={{
      position:       'absolute',
      inset:          0,
      display:        'flex',
      alignItems:     'center',
      justifyContent: 'center',
      flexDirection:  'column',
      gap:            'var(--sp-3)',
      zIndex:         20,
      pointerEvents:  'none',
    }}>
      {/* Backdrop pulse ring */}
      <div style={{
        position:     'absolute',
        width:        phase === 'captured' ? '120%' : '30%',
        aspectRatio:  '1 / 1',
        borderRadius: '50%',
        border:       '3px solid #10B981',
        opacity:      phase === 'captured' ? 0 : 0.5,
        transition:   phase === 'captured'
          ? 'all 0.6s ease'
          : 'width 0.8s ease, opacity 0.5s ease',
        boxShadow:    '0 0 30px rgba(16,185,129,0.4)',
      }} />

      {phase === 'holding' && (
        <div style={{
          background:   'rgba(16,185,129,0.9)',
          borderRadius: 'var(--radius-full)',
          padding:      '6px 16px',
          fontSize:     'var(--text-sm)',
          fontWeight:   700,
          color:        'white',
          backdropFilter: 'blur(4px)',
        }}>
          🎯 Hold pose…
        </div>
      )}

      {phase === 'countdown' && (
        <div style={{
          fontFamily:  'var(--font-display)',
          fontSize:    '6rem',
          fontWeight:  900,
          color:       '#10B981',
          lineHeight:  1,
          textShadow:  '0 0 30px rgba(16,185,129,0.8)',
          animation:   'count-pop 0.3s var(--ease-out)',
        }}>
          {countdown}
        </div>
      )}

      {phase === 'captured' && (
        <div style={{
          fontFamily:   'var(--font-display)',
          fontSize:     'var(--text-2xl)',
          fontWeight:   800,
          color:        'white',
          background:   'rgba(16,185,129,0.9)',
          borderRadius: 'var(--radius-lg)',
          padding:      'var(--sp-3) var(--sp-6)',
          backdropFilter: 'blur(8px)',
          animation:    'fade-in 0.2s ease',
        }}>
          📸 Captured!
        </div>
      )}

      <style>{`
        @keyframes count-pop {
          from { transform: scale(1.4); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
      `}</style>
    </div>
  )
}
