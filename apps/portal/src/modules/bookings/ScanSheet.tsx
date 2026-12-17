import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Sheet, Button } from "@courtflex/ui";
import { XCircle } from "lucide-react";
import { parseScannedBookingCode } from "./scan-code";

interface ScanSheetProps {
  open: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
}

export function ScanSheet({ open, onClose, onScanned }: ScanSheetProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !videoRef.current) return;

    setError(null);

    const scanner = new QrScanner(
      videoRef.current,
      (result) => {
        const code = parseScannedBookingCode(result.data);
        if (code) {
          scanner.stop();
          onScanned(code);
        }
      },
      { preferredCamera: "environment", highlightScanRegion: true },
    );

    scanner.start().catch(() => {
      setError("Camera access was denied. Please type the booking code instead.");
    });

    return () => {
      scanner.destroy();
    };
  }, [open, onScanned]);

  return (
    <Sheet open={open} onClose={onClose} title="Scan booking code">
      {error ? (
        <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
          <XCircle className="size-10 text-signal-red" aria-hidden />
          <p className="text-sm text-line-dim">{error}</p>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 px-4 py-4">
          <p className="text-sm text-line-dim">
            Point your camera at the QR code on the player&apos;s booking pass.
          </p>
          <video ref={videoRef} muted playsInline className="w-full max-w-sm rounded-xl" />
        </div>
      )}
    </Sheet>
  );
}
