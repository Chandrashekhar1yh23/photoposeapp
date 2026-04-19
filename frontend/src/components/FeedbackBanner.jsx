/**
 * FeedbackBanner.jsx — Real-time pose correction hints
 *
 * Cycles through feedback strings from the pose matcher.
 * Shows one hint at a time with a fade-rotate transition.
 *
 * Design decision: showing ONE hint at a time is better UX than
 * a list — users can only fix one thing at a time, so don't
 * overwhelm them with a wall of corrections.
 */
import { useState, useEffect, useRef } from 'react'

export default function FeedbackBanner({ feedback = [], score = 0 }) {
  const [displayed, setDisplayed] = useState('')
  const [visible,   setVisible]   = useState(true)
  const idxRef   = useRef(0)
  const timerRef = useRef(null)

  useEffect(() => {
    if (!feedback.length) {
      setDisplayed('')
      return
    }

    // Immediately show first hint
    idxRef.current = 0
    setDisplayed(feedback[0])
    setVisible(true)

    // Cycle through hints every 2.5 seconds
    timerRef.current = setInterval(() => {
      setVisible(false)

      setTimeout(() => {
        idxRef.current = (idxRef.current + 1) % feedback.length
        setDisplayed(feedback[idxRef.current])
        setVisible(true)
      }, 300) // crossfade duration
    }, 2500)

    return () => clearInterval(timerRef.current)
  }, [feedback.join('|')]) // re-run only when hints actually change

  if (!displayed) return null

  // Color based on score
  const isGood = score >= 65
  const bgColor    = isGood ? 'rgba(16,185,129,0.1)'  : 'rgba(124,58,237,0.1)'
  const borderColor = isGood ? 'rgba(16,185,129,0.3)' : 'rgba(124,58,237,0.3)'
  const textColor  = isGood ? 'var(--success)' : 'var(--primary-light)'

  return (
    <div style={{
      width:         '100%',
      maxWidth:      720,
      borderRadius:  'var(--radius-md)',
      background:    bgColor,
      border:        `1px solid ${borderColor}`,
      padding:       'var(--sp-3) var(--sp-5)',
      display:       'flex',
      alignItems:    'center',
      gap:           'var(--sp-3)',
      backdropFilter: 'blur(8px)',
    }}>
      {/* Icon */}
      <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>
        {score >= 85 ? '🎯' : score >= 65 ? '👍' : '💡'}
      </span>

      {/* Hint text with fade animation */}
      <span style={{
        fontSize:   'var(--text-sm)',
        fontWeight: 500,
        color:      textColor,
        flex:       1,
        opacity:    visible ? 1 : 0,
        transform:  visible ? 'translateY(0)' : 'translateY(-4px)',
        transition: 'opacity 0.25s ease, transform 0.25s ease',
      }}>
        {displayed}
      </span>

      {/* Cycle indicator dots */}
      {feedback.length > 1 && (
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {feedback.map((_, i) => (
            <div key={i} style={{
              width:        i === idxRef.current % feedback.length ? 12 : 5,
              height:       5,
              borderRadius: 3,
              background:   i === idxRef.current % feedback.length
                              ? textColor
                              : 'var(--border)',
              transition:   'all 0.3s ease',
            }} />
          ))}
        </div>
      )}
    </div>
  )
}
