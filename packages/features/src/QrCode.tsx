import { useEffect, useState, type ComponentPropsWithoutRef } from "react";
import QRCode from "qrcode";
import { cn } from "@courtflex/ui";

/**
 * Black-on-white QR image that a phone screen can show to a camera. The white
 * tile and quiet zone keep the modules readable against the dark court theme.
 */
export function QrCode({
  value,
  size = 256,
  className,
  alt,
  ...rest
}: {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
} & Omit<ComponentPropsWithoutRef<"span">, "children">) {
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    if (!value) return;
    let active = true;
    void QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <span
      {...rest}
      className={cn(
        "inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5",
        className,
      )}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={alt ?? `QR code for ${value}`}
          width={size}
          height={size}
          className="size-full"
          draggable={false}
        />
      ) : (
        <span className="size-full animate-pulse rounded-lg bg-black/10" aria-hidden />
      )}
    </span>
  );
}
