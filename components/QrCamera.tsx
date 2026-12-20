'use client'

import { useEffect, useRef, useState } from 'react'
import type QrScannerType from 'qr-scanner'
import { useT } from './I18n'

/**
 * Continuous rear-camera QR scanning.
 * Uses the native BarcodeDetector when available, otherwise qr-scanner's
 * WebWorker decoder (works on iPhone Safari and Android Chrome).
 */
export function QrCamera({ onScan }: { onScan: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<QrScannerType | null>(null)
  const onScanRef = useRef(onScan)
  const [error, setError] = useState<string | null>(null)
  const [hasFlash, setHasFlash] = useState(false)
  const [flashOn, setFlashOn] = useState(false)
  const t = useT()
  const tRef = useRef(t)
  tRef.current = t

  useEffect(() => {
    onScanRef.current = onScan
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!window.isSecureContext) {
        setError(tRef.current.camera.https)
        return
      }
      const { default: QrScanner } = await import('qr-scanner')
      if (cancelled || !videoRef.current) return
      const scanner = new QrScanner(videoRef.current, (r) => onScanRef.current(r.data), {
        preferredCamera: 'environment',
        maxScansPerSecond: 10,
        highlightScanRegion: true,
        highlightCodeOutline: true,
        returnDetailedScanResult: true,
      })
      scannerRef.current = scanner
      try {
        await scanner.start()
        if (!cancelled) setHasFlash(await scanner.hasFlash())
      } catch (e) {
        const msg = String(e)
        setError(
          /NotAllowed|Permission|denied/i.test(msg)
            ? tRef.current.camera.denied
            : /NotFound|no camera/i.test(msg)
              ? tRef.current.camera.notFound
              : tRef.current.camera.failed(msg),
        )
      }
    })()
    return () => {
      cancelled = true
      scannerRef.current?.destroy()
      scannerRef.current = null
    }
  }, [])

  async function toggleFlash() {
    await scannerRef.current?.toggleFlash()
    setFlashOn(!!scannerRef.current?.isFlashOn())
  }

  return (
    <div className="relative overflow-hidden rounded-md bg-black">
      <video ref={videoRef} className="aspect-[3/4] w-full object-cover" playsInline muted />
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/85 p-6 text-center text-lg text-white">
          {error}
        </div>
      )}
      {hasFlash && !error && (
        <button
          onClick={toggleFlash}
          className="absolute right-3 top-3 rounded-sm bg-black/60 px-3 py-2 font-mono text-xs text-white"
        >
          {flashOn ? t.camera.lightOff : t.camera.light}
        </button>
      )}
    </div>
  )
}
