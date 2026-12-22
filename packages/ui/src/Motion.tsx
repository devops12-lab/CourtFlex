import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "./cn";
import { CourtFlexPreloader } from "./CourtFlexPreloader";

/**
 * The single brand loader: animated 2-paddle pickleball rally over a minimalist
 * court with the official CourtFlex wordmark. Shown while the session and route
 * chunks load.
 */
export function PageLoader({ label = "Loading CourtFlex" }: { label?: string }) {
  return <CourtFlexPreloader fullScreen label={label} size="md" showWordmark />;
}

/**
 * Eases its content in the first time it scrolls into view. Content is
 * never hidden for people who prefer reduced motion (theme.css).
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  children: ReactNode;
} & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setShown(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      ref={ref}
      className={cn("reveal", className)}
      data-shown={shown || undefined}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}
