import { useEffect, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** FR-5: scan the invite QR (token) with the tablet camera */
export function QrScannerDialog({ open, onOpenChange, onScan }: { open: boolean; onOpenChange: (o: boolean) => void; onScan: (text: string) => void }) {
  const scanner = useRef<Html5Qrcode | null>(null)

  useEffect(() => {
    if (!open) return
    let stopped = false
    const t = setTimeout(async () => {
      try {
        scanner.current = new Html5Qrcode('qr-reader')
        await scanner.current.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: 240 },
          (text) => {
            if (stopped) return
            stopped = true
            onScan(text)
          },
          () => undefined,
        )
      } catch {
        // camera unavailable / permission denied: dialog shows hint
      }
    }, 100)
    return () => {
      clearTimeout(t)
      stopped = true
      scanner.current?.stop().catch(() => undefined)
    }
  }, [open, onScan])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Scan visitor QR</DialogTitle>
          <DialogDescription>Point the camera at the QR code in the visitor’s invite email.</DialogDescription>
        </DialogHeader>
        <div id="qr-reader" className="aspect-square w-full overflow-hidden rounded-lg bg-muted" />
        <p className="text-xs text-muted-foreground">No camera? Close this and search by name, phone or visit ID instead.</p>
      </DialogContent>
    </Dialog>
  )
}
