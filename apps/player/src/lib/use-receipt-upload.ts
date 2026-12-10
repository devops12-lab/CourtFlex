import { useRef, useState } from "react";
import { extractReference, readReceipt } from "./receipt-ocr";

/** What the API accepts as a receipt, matching the server's rules. */
export const RECEIPT_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_RECEIPT_BYTES = 5_000_000;

export type ReceiptUploadStatus = "idle" | "reading" | "ready" | "unreadable";

export interface ReceiptUpload {
  /** The screenshot as a data URL, ready to send. */
  image: string | null;
  /** The text read from it; empty until the phone finishes reading. */
  text: string;
  status: ReceiptUploadStatus;
  /** 0–1 while `status` is "reading". */
  progress: number;
  /** The reference found on the screenshot, if any. */
  detected: string | null;
  /** The reference field: what OCR filled in, or what the player typed over it. */
  reference: string;
  setReference: (value: string) => void;
  /** Why the image was refused or could not be read. */
  problem: string | null;
  /** True while the OCR engine is working, so a form can wait before sending. */
  busy: boolean;
  select: (file: File | undefined) => void;
  reset: () => void;
}

/**
 * Owns one receipt upload: the preview, the text lifted off it, and the
 * reference field. The phone reads the screenshot when it is picked, fills the
 * reference if the player left it blank, and keeps the text for the server to
 * validate the upload against the booking.
 */
export function useReceiptUpload(): ReceiptUpload {
  const [image, setImage] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<ReceiptUploadStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [detected, setDetected] = useState<string | null>(null);
  const [reference, setReferenceState] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const run = useRef(0);
  /** The value currently in the field because OCR put it there. */
  const autoFilled = useRef<string | null>(null);

  const setReference = (value: string) => {
    autoFilled.current = null;
    setReferenceState(value);
  };

  const reset = () => {
    run.current += 1;
    setImage(null);
    setText("");
    setStatus("idle");
    setProgress(0);
    setDetected(null);
    setReferenceState("");
    setProblem(null);
    autoFilled.current = null;
  };

  const select = (file: File | undefined) => {
    if (!file) {
      return;
    }

    if (!RECEIPT_TYPES.includes(file.type)) {
      setProblem("Use a PNG, JPG or WebP image.");
      return;
    }

    if (file.size > MAX_RECEIPT_BYTES) {
      setProblem("That image is over 5 MB. Use a smaller one.");
      return;
    }

    const token = ++run.current;
    const previousAutoFill = autoFilled.current;
    setProblem(null);
    setStatus("reading");
    setProgress(0);
    setText("");
    setDetected(null);
    autoFilled.current = null;
    // A new screenshot replaces the reference the old one filled in, but never
    // wipes a reference the player typed themselves.
    setReferenceState((current) => (current !== "" && current === previousAutoFill ? "" : current));

    const reader = new FileReader();

    reader.onload = () => {
      if (token !== run.current) {
        return;
      }

      const dataUrl = String(reader.result);
      setImage(dataUrl);

      void readReceipt(dataUrl, {
        onProgress: (value) => {
          if (token === run.current) {
            setProgress(value);
          }
        },
      })
        .then((read) => {
          if (token !== run.current) {
            return;
          }

          const found = extractReference(read);
          setText(read);
          setStatus(read.trim() === "" ? "unreadable" : "ready");
          setProgress(1);

          if (!found) {
            return;
          }

          setDetected(found);
          setReferenceState((current) => {
            if (current.trim() === "" || current === autoFilled.current) {
              autoFilled.current = found;
              return found;
            }

            return current;
          });
        })
        .catch(() => {
          if (token !== run.current) {
            return;
          }

          setStatus("unreadable");
          setProblem(
            "We couldn't read this screenshot on your phone. Check your connection, then try another clear screenshot.",
          );
        });
    };

    reader.onerror = () => {
      if (token === run.current) {
        setStatus("idle");
        setProblem("That image could not be read. Try another one.");
      }
    };

    reader.readAsDataURL(file);
  };

  return {
    image,
    text,
    status,
    progress,
    detected,
    reference,
    setReference,
    problem,
    busy: status === "reading",
    select,
    reset,
  };
}
