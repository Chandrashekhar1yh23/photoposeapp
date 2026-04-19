/**
 * PoseSelector.jsx — Horizontal scrollable pose selection cards
 *
 * Shows all available templates (presets + user-captured).
 * Clicking a card sets it as the active target for matching.
 *
 * Also contains the "Capture My Pose" button (Step 4) that
 * saves the current user pose as a new template.
 */
import { useState, useCallback } from 'react'
import {
  PRESET_TEMPLATES,
  loadCapturedTemplates,
  saveCapturedTemplate,
  deleteCapturedTemplate,
} from '../ml/poseTemplates'
import { serializePose } from '../ml/poseNormalizer'

export default function PoseSelector({ activeTemplateId, onSelect, currentNormalized, recommendedIds = [] }) {
  const [capturedTemplates, setCapturedTemplates] = useState(loadCapturedTemplates)
  const [capturing, setCapturing] = useState(false)
  const [captureMsg, setCaptureMsg] = useState('')

  // ── Capture current pose as new template ─────────────────────────────
  const handleCapture = useCallback(async () => {
    if (!currentNormalized?.valid) {
      setCaptureMsg('⚠️ No pose detected! Stand in frame first.')
      setTimeout(() => setCaptureMsg(''), 3000)
      return
    }

    setCapturing(true)

    // Countdown for user to hold pose
    for (let i = 3; i >= 1; i--) {
      setCaptureMsg(`📸 Capturing in ${i}…`)
      await new Promise((r) => setTimeout(r, 700))
    }

    const name     = `My Pose ${capturedTemplates.length + 1}`
    const template = serializePose(name, currentNormalized)
    template.emoji = '🤸'
    template.description = 'Captured from webcam'
    template.difficulty  = 'Custom'
    template.scene       = ['any']

    const updated = saveCapturedTemplate(template)
    setCapturedTemplates(updated)
    onSelect(template)   // immediately activate it
    setCaptureMsg(`✅ "${name}" saved!`)
    setCapturing(false)
    setTimeout(() => setCaptureMsg(''), 3000)
  }, [currentNormalized, capturedTemplates.length, onSelect])

  const handleDelete = useCallback((id, e) => {
    e.stopPropagation()
    const updated = deleteCapturedTemplate(id)
    setCapturedTemplates(updated)
  }, [])

  const allTemplates = [...PRESET_TEMPLATES, ...capturedTemplates]

  return (
    <div style={{ width: '100%', maxWidth: 720 }}>
      {/* Header row */}
      <div style={{
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'space-between',
        marginBottom:   'var(--sp-3)',
      }}>
        <div>
          <div style={{
            fontFamily:    'var(--font-display)',
            fontSize:      'var(--text-base)',
            fontWeight:    700,
            color:         'var(--text-primary)',
            marginBottom:  2,
          }}>
            Choose a Pose
          </div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            {allTemplates.length} templates available
          </div>
        </div>

        {/* Capture button */}
        <button
          className="btn btn-accent"
          onClick={handleCapture}
          disabled={capturing}
          style={{ fontSize: 'var(--text-xs)', gap: 6 }}
          title="Save your current pose as a new template"
        >
          {capturing ? '⏳ Hold still…' : '📸 Capture My Pose'}
        </button>
      </div>

      {/* Capture message */}
      {captureMsg && (
        <div style={{
          padding:      'var(--sp-2) var(--sp-4)',
          background:   'var(--bg-elevated)',
          border:       '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          fontSize:     'var(--text-sm)',
          color:        'var(--text-primary)',
          marginBottom: 'var(--sp-3)',
          textAlign:    'center',
          animation:    'fade-in 0.2s ease',
        }}>
          {captureMsg}
        </div>
      )}

      {/* Horizontal scroll list */}
      <div style={{
        display:          'flex',
        gap:              'var(--sp-3)',
        overflowX:        'auto',
        paddingBottom:    'var(--sp-2)',
        scrollbarWidth:   'thin',
        scrollbarColor:   'var(--border) transparent',
        WebkitOverflowScrolling: 'touch',
        paddingLeft:      2,
        paddingRight:     2,
      }}>
        {allTemplates.map((template) => (
          <PoseCard
            key={template.id}
            template={template}
            isActive={activeTemplateId === template.id}
            isRecommended={recommendedIds.includes(template.id)}
            onSelect={() => onSelect(template)}
            onDelete={template.source === 'captured' ? handleDelete : null}
          />
        ))}
      </div>
    </div>
  )
}

// ── Individual pose card ─────────────────────────────────────────────────
function PoseCard({ template, isActive, isRecommended, onSelect, onDelete }) {
  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onSelect()}
      style={{
        flexShrink:    0,
        width:         130,
        borderRadius:  'var(--radius-lg)',
        background:    isActive ? 'var(--bg-card-hover)' : 'var(--bg-card)',
        border:        `1px solid ${isActive ? 'var(--border-accent)' : 'var(--border)'}`,
        padding:       'var(--sp-3)',
        cursor:        'pointer',
        display:       'flex',
        flexDirection: 'column',
        gap:           'var(--sp-2)',
        transition:    'all 0.2s var(--ease-out)',
        boxShadow:     isActive ? 'var(--shadow-glow-accent)' : 'none',
        outline:       'none',
        position:      'relative',
        backdropFilter: 'blur(6px)',
      }}
    >
      {/* Active glow border */}
      {isActive && (
        <div style={{
          position:     'absolute',
          inset:        -1,
          borderRadius: 'var(--radius-lg)',
          background:   'linear-gradient(135deg, var(--accent), var(--primary))',
          zIndex:       -1,
          opacity:      0.35,
        }} />
      )}

      {/* Emoji icon */}
      <div style={{
        width:          52,
        height:         52,
        borderRadius:   'var(--radius-md)',
        background:     isActive ? 'var(--accent-dim)' : 'var(--bg-elevated)',
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        fontSize:       '1.8rem',
        margin:         '0 auto',
        transition:     'background 0.2s',
      }}>
        {template.emoji}
      </div>

      {/* Name */}
      <div style={{
        fontSize:   'var(--text-xs)',
        fontWeight: 700,
        color:      isActive ? 'var(--accent)' : 'var(--text-primary)',
        textAlign:  'center',
        transition: 'color 0.2s',
        lineHeight: 1.2,
      }}>
        {template.name}
      </div>

      {/* Difficulty / Recommended badge */}
      <div style={{
        fontSize:     10,
        padding:      '2px 6px',
        borderRadius: 4,
        background:   isRecommended ? 'rgba(16,185,129,0.15)' : 'var(--bg-elevated)',
        color:        isRecommended ? '#10B981' : 'var(--text-muted)',
        border:       isRecommended ? '1px solid rgba(16,185,129,0.3)' : '1px solid transparent',
        textAlign:    'center',
        alignSelf:    'center',
      }}>
        {isRecommended ? '⭐ Scene Pick' : template.difficulty}
      </div>

      {/* Delete button (captured templates only) */}
      {onDelete && (
        <button
          onClick={(e) => onDelete(template.id, e)}
          style={{
            position:   'absolute',
            top:        6,
            right:      6,
            background: 'var(--danger-dim)',
            border:     'none',
            borderRadius: 4,
            color:      'var(--danger)',
            fontSize:   10,
            padding:    '1px 5px',
            cursor:     'pointer',
            lineHeight: 1.5,
          }}
          title="Delete this template"
        >
          ✕
        </button>
      )}
    </div>
  )
}
