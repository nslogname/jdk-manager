/**
 * CopyButton — small icon button that copies a text to the clipboard and
 * briefly shows a check mark. Needed because the app disables text selection
 * and the context menu globally, so users cannot copy text manually.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import './CopyButton.css'

/** How long the "copied" state stays visible, in milliseconds */
const COPIED_RESET_MS = 1500

interface CopyButtonProps {
  /** Text written to the clipboard on click */
  text: string
}

export function CopyButton({ text }: CopyButtonProps) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), COPIED_RESET_MS)
  }

  const label = copied ? t('common.copied') : t('common.copy')

  return (
    <button type="button" className="copy-btn" onClick={handleCopy} aria-label={label} title={label}>
      {copied ? '✓' : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  )
}
