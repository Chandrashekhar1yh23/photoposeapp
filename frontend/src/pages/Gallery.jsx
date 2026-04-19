/**
 * Gallery.jsx — Photo gallery with download/share
 *
 * Displays all auto-captured and manually captured photos.
 * Each card shows: photo, scene badge, pose name, match score, timestamp.
 *
 * Features:
 *   - Masonry-style responsive grid
 *   - Download (anchor data URL trick)
 *   - Share (Web Share API on mobile, clipboard fallback)
 *   - Delete with confirmation
 *   - Empty state with CTA
 */
import { useState, useCallback } from 'react'
import { getPhotos, deletePhoto, downloadPhoto, sharePhoto } from '../utils/photoStorage'
import { SCENE_INFO } from '../ml/scenePoses'

export default function Gallery({ onBack }) {
  const [photos,    setPhotos]    = useState(getPhotos)
  const [shareMsg,  setShareMsg]  = useState('')
  const [deleteId,  setDeleteId]  = useState(null)  // pending delete confirmation

  const handleDelete = useCallback((id) => {
    if (deleteId === id) {
      setPhotos(deletePhoto(id))
      setDeleteId(null)
    } else {
      setDeleteId(id)
      setTimeout(() => setDeleteId(null), 3000) // auto-cancel
    }
  }, [deleteId])

  const handleShare = useCallback(async (photo) => {
    try {
      const wasNative = await sharePhoto(
        photo.dataUrl,
        `Check out my ${photo.poseName} pose! Score: ${photo.score}% 📸 #AIPoseGuide`
      )
      setShareMsg(wasNative ? '✅ Shared!' : '📋 Copied to clipboard!')
    } catch {
      setShareMsg('❌ Share failed')
    }
    setTimeout(() => setShareMsg(''), 2500)
  }, [])

  const handleDownload = useCallback((photo) => {
    const date = new Date(photo.capturedAt).toISOString().split('T')[0]
    downloadPhoto(photo.dataUrl, `pose-guide-${photo.poseName.replace(/\s/g, '-')}-${date}.jpg`)
  }, [])

  return (
    <div style={{
      minHeight:      '100dvh',
      display:        'flex',
      flexDirection:  'column',
      position:       'relative',
      zIndex:         1,
    }}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="guide-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
          <button
            className="btn btn-ghost"
            onClick={onBack}
            style={{ padding: '5px 10px', fontSize: 'var(--text-xs)' }}
          >
            ← Back
          </button>
          <div className="logo" style={{ fontSize: 'var(--text-base)' }}>
            <span>📸</span>
            <span>My Gallery</span>
          </div>
        </div>
        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          {photos.length} photo{photos.length !== 1 ? 's' : ''} saved
        </div>
      </header>

      {/* ── Share message toast ─────────────────────────────────── */}
      {shareMsg && (
        <div style={{
          position:     'fixed',
          top:          70,
          left:         '50%',
          transform:    'translateX(-50%)',
          background:   'var(--bg-elevated)',
          border:       '1px solid var(--border)',
          borderRadius: 'var(--radius-full)',
          padding:      '8px 18px',
          fontSize:     'var(--text-sm)',
          color:        'var(--text-primary)',
          zIndex:       200,
          animation:    'fade-in 0.2s ease',
          boxShadow:    'var(--shadow-md)',
        }}>
          {shareMsg}
        </div>
      )}

      {/* ── Main ───────────────────────────────────────────────── */}
      <main style={{
        flex:       1,
        padding:    'var(--sp-6) var(--sp-4)',
        maxWidth:   800,
        width:      '100%',
        margin:     '0 auto',
      }}>

        {photos.length === 0 ? (
          /* Empty state */
          <div style={{
            display:        'flex',
            flexDirection:  'column',
            alignItems:     'center',
            justifyContent: 'center',
            minHeight:      '60vh',
            gap:            'var(--sp-4)',
            textAlign:      'center',
          }}>
            <div style={{ fontSize: '4rem' }}>📷</div>
            <div style={{
              fontFamily: 'var(--font-display)',
              fontSize:   'var(--text-xl)',
              fontWeight: 700,
              color:      'var(--text-primary)',
            }}>
              No photos yet
            </div>
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', maxWidth: 300 }}>
              Match a pose at 85%+ and it will be auto-captured here.
              Or click "Capture" manually on the Guide screen.
            </div>
            <button className="btn btn-primary" onClick={onBack}>
              ⚡ Start Posing
            </button>
          </div>
        ) : (
          /* Photo grid */
          <div style={{
            display:               'grid',
            gridTemplateColumns:   'repeat(auto-fill, minmax(230px, 1fr))',
            gap:                   'var(--sp-4)',
          }}>
            {photos.map((photo) => (
              <PhotoCard
                key={photo.id}
                photo={photo}
                isDeletePending={deleteId === photo.id}
                onDelete={handleDelete}
                onDownload={handleDownload}
                onShare={handleShare}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

// ── Individual photo card ─────────────────────────────────────────────────
function PhotoCard({ photo, isDeletePending, onDelete, onDownload, onShare }) {
  const scene = SCENE_INFO[photo.scene] ?? SCENE_INFO.unknown
  const date  = new Date(photo.capturedAt)
  const rel   = formatRelativeTime(date)

  return (
    <div style={{
      background:     'var(--bg-card)',
      border:         '1px solid var(--border)',
      borderRadius:   'var(--radius-lg)',
      overflow:       'hidden',
      backdropFilter: 'blur(8px)',
      transition:     'transform 0.2s, box-shadow 0.2s',
      animation:      'fade-in 0.3s ease',
    }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform   = 'translateY(-3px)'
        e.currentTarget.style.boxShadow   = 'var(--shadow-lg)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform   = ''
        e.currentTarget.style.boxShadow   = ''
      }}
    >
      {/* Photo */}
      <div style={{ position: 'relative', aspectRatio: '4/3', overflow: 'hidden' }}>
        <img
          src={photo.dataUrl}
          alt={`${photo.poseName} at ${scene.label}`}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          loading="lazy"
        />

        {/* Score badge overlay */}
        <div style={{
          position:       'absolute',
          top:            8,
          right:          8,
          background:     'rgba(10,10,20,0.85)',
          backdropFilter: 'blur(6px)',
          borderRadius:   'var(--radius-full)',
          padding:        '3px 10px',
          fontSize:       'var(--text-xs)',
          fontWeight:     700,
          color:          photo.score >= 85 ? '#10B981' : photo.score >= 65 ? '#F59E0B' : '#A78BFA',
          border:         '1px solid var(--border)',
        }}>
          {photo.score}%
        </div>

        {/* Scene badge overlay */}
        <div style={{
          position:       'absolute',
          bottom:         8,
          left:           8,
          background:     'rgba(10,10,20,0.85)',
          backdropFilter: 'blur(6px)',
          borderRadius:   'var(--radius-full)',
          padding:        '2px 8px',
          fontSize:       10,
          color:          scene.color,
          border:         `1px solid ${scene.border}`,
        }}>
          {scene.emoji} {scene.label}
        </div>
      </div>

      {/* Info */}
      <div style={{ padding: 'var(--sp-3)' }}>
        <div style={{
          fontWeight: 600,
          color:      'var(--text-primary)',
          fontSize:   'var(--text-sm)',
          display:    'flex',
          alignItems: 'center',
          gap:        6,
        }}>
          <span>{photo.poseEmoji}</span>
          <span>{photo.poseName}</span>
        </div>
        <div style={{
          fontSize:   'var(--text-xs)',
          color:      'var(--text-muted)',
          marginTop:  2,
        }}>
          {rel}
        </div>

        {/* Action buttons */}
        <div style={{
          display:   'flex',
          gap:       'var(--sp-2)',
          marginTop: 'var(--sp-3)',
        }}>
          <button
            onClick={() => onDownload(photo)}
            className="btn btn-ghost"
            style={{ flex: 1, fontSize: 11, padding: '4px 0', justifyContent: 'center' }}
            title="Download photo"
          >
            ⬇ Save
          </button>
          <button
            onClick={() => onShare(photo)}
            className="btn btn-accent"
            style={{ flex: 1, fontSize: 11, padding: '4px 0', justifyContent: 'center' }}
            title="Share photo"
          >
            ↗ Share
          </button>
          <button
            onClick={() => onDelete(photo.id)}
            className="btn"
            style={{
              padding:    '4px 8px',
              fontSize:   11,
              background: isDeletePending ? 'var(--danger-dim)' : 'transparent',
              color:      isDeletePending ? 'var(--danger)' : 'var(--text-muted)',
              border:     `1px solid ${isDeletePending ? 'rgba(255,0,110,0.3)' : 'var(--border)'}`,
              transition: 'all 0.2s',
            }}
            title={isDeletePending ? 'Click again to confirm delete' : 'Delete photo'}
          >
            {isDeletePending ? '⚠ Confirm' : '🗑'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Relative time formatter ───────────────────────────────────────────────
function formatRelativeTime(date) {
  const secs = Math.floor((Date.now() - date) / 1000)
  if (secs < 60)   return 'Just now'
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`
  return date.toLocaleDateString()
}
