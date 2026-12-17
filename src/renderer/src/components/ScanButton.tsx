import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ScanLine, Image as ImageIcon, Clipboard, Loader2 } from 'lucide-react'
import { cx } from '../lib/cx'

/**
 * Pulls text out of a screenshot or photo with on-device OCR, then hands it to the caller.
 * Hidden entirely when the Tesseract binary isn't installed so it never dead-ends.
 */
export function ScanButton({
  onText,
  label = 'Scan',
  className
}: {
  onText: (text: string) => void
  label?: string
  className?: string
}): React.JSX.Element | null {
  const [available, setAvailable] = useState<boolean | null>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    window.api.ocrAvailable().then(setAvailable)
  }, [])

  useEffect(() => {
    const onDoc = (e: MouseEvent): void => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  if (!available) return null

  const run = async (kind: 'pick' | 'clipboard'): Promise<void> => {
    setOpen(false)
    setError(false)
    setBusy(true)
    try {
      const text = kind === 'pick' ? await window.api.ocrPick() : await window.api.ocrClipboard()
      if (text) onText(text)
      else if (text !== null || kind === 'clipboard') setError(true)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={box} className={cx('relative', className)}>
      <button
        onClick={() => setOpen(!open)}
        disabled={busy}
        className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-mist transition-colors hover:bg-white/[0.06] hover:text-sage-100 disabled:opacity-50"
        title="Read text from a screenshot or photo"
      >
        {busy ? <Loader2 size={13} className="animate-spin" /> : <ScanLine size={13} />}
        {label}
      </button>
      {error && <p role="alert">No text found. Try another image.</p>}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute top-full right-0 z-30 mt-1 w-44 rounded-xl border border-white/10 bg-black/90 p-1 backdrop-blur-md"
          >
            <button
              onClick={() => run('clipboard')}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-sage-200 hover:bg-white/[0.06]"
            >
              <Clipboard size={13} /> From clipboard
            </button>
            <button
              onClick={() => run('pick')}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-sage-200 hover:bg-white/[0.06]"
            >
              <ImageIcon size={13} /> Choose image…
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
