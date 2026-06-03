import React from 'react'

/**
 * Glossy monochrome app icon tile — iOS/SaaS-style mono glyph on glass surface.
 * @param {'xs'|'sm'|'md'|'lg'} size
 * @param {'mono'|'teal'|'gold'|'ghost'} variant
 */
export default function GlossIcon({
  children,
  size = 'md',
  variant = 'mono',
  className = '',
  label,
}) {
  return (
    <span
      className={`gloss-icon gloss-icon--${size} gloss-icon--${variant} ${className}`.trim()}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </span>
  )
}
