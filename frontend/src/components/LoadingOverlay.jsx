/**
 * LoadingOverlay.jsx
 *
 * Shows while MediaPipe WASM is downloading and initializing.
 * MediaPipe takes 2–5 seconds on first load (downloads ~10MB WASM).
 * After that, the model is cached by the browser.
 *
 * Design decision: Show progressive loading steps so the user
 * understands what's happening, not just a blank spinner.
 */
import { useState, useEffect } from 'react'

const STEPS = [
  { label: 'Loading MediaPipe WASM',  duration: 1500 },
  { label: 'Downloading pose model',  duration: 2000 },
  { label: 'Starting camera',         duration: 500  },
]

export default function LoadingOverlay() {
  const [stepIndex, setStepIndex] = useState(0)
  const [dots, setDots]           = useState('')

  useEffect(() => {
    // Animated dots
    const dotInterval = setInterval(() => {
      setDots((d) => (d.length >= 3 ? '' : d + '.'))
    }, 400)

    // Progress through steps
    let current = 0
    const advance = () => {
      if (current < STEPS.length - 1) {
        current++
        setStepIndex(current)
        setTimeout(advance, STEPS[current].duration)
      }
    }
    const t = setTimeout(advance, STEPS[0].duration)

    return () => {
      clearInterval(dotInterval)
      clearTimeout(t)
    }
  }, [])

  return (
    <div className="loading-overlay">
      {/* Spinner */}
      <div style={{ position: 'relative', width: 64, height: 64 }}>
        <div className="loading-spinner" />
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.4rem',
        }}>
          🧠
        </div>
      </div>

      {/* Current step */}
      <div style={{ textAlign: 'center' }}>
        <div style={{
          fontSize: 'var(--text-sm)',
          color: 'var(--text-primary)',
          fontWeight: 600,
          marginBottom: 4,
        }}>
          Initializing AI{dots}
        </div>
        <div style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--text-secondary)',
        }}>
          {STEPS[stepIndex].label}
        </div>
      </div>

      {/* Progress steps */}
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        {STEPS.map((step, i) => (
          <div
            key={step.label}
            style={{
              width: 32,
              height: 3,
              borderRadius: 2,
              background: i <= stepIndex
                ? 'var(--accent)'
                : 'var(--border)',
              transition: 'background 0.4s',
            }}
          />
        ))}
      </div>

      <div style={{
        fontSize: 'var(--text-xs)',
        color: 'var(--text-muted)',
        marginTop: 4,
      }}>
        First load downloads ~10MB — cached after that
      </div>
    </div>
  )
}
