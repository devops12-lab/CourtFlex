import { useState } from "react";
import { Download } from "lucide-react";
import { Button, cn, Sheet } from "@courtflex/ui";
import {
  hideInstallAlert,
  installGuide,
  useInstallApp,
  waitForInstallPrompt,
} from "./install";

/**
 * On-demand "Install app" button for desktop sidebars and mobile topbars.
 * Automatically hides once CourtFlex is running as an installed app.
 */
export function InstallAppButton({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { canPrompt, installed, install } = useInstallApp();
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (installed) return null;

  const handleClick = async () => {
    hideInstallAlert();
    setInstalling(true);
    try {
      const ready = canPrompt || (await waitForInstallPrompt(600));
      if (ready) {
        const result = await install();
        if (result === "prompted") return;
      }
      setGuideOpen(true);
    } finally {
      setInstalling(false);
    }
  };

  const guide = installGuide();

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={handleClick}
          disabled={installing}
          aria-label="Install app"
          title="Install CourtFlex app"
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full border border-ball/25 bg-ball/8 text-accent transition-colors hover:bg-ball/15 disabled:opacity-60",
            className,
          )}
        >
          <Download className="size-4" aria-hidden />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          disabled={installing}
          className={cn(
            "flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-ball/25 bg-ball/8 px-3 text-xs font-semibold text-accent transition-colors hover:bg-ball/15 disabled:opacity-60",
            className,
          )}
        >
          <Download className="size-3.5" aria-hidden />
          {installing ? "Opening installer..." : "Install app"}
        </button>
      )}

      <Sheet
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Install CourtFlex"
        description={`Steps for ${guide.browser}`}
      >
        <ol className="flex flex-col gap-3">
          {guide.steps.map((step, index) => (
            <li
              key={step}
              className="flex items-start gap-3 rounded-xl border border-line/10 bg-court-deep/35 p-3.5 text-sm"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ball/15 text-xs font-bold text-accent">
                {index + 1}
              </span>
              <span className="leading-relaxed text-line">{step}</span>
            </li>
          ))}
        </ol>
        {guide.note && <p className="mt-4 text-xs leading-relaxed text-line-dim">{guide.note}</p>}
        <div className="mt-6 flex justify-end">
          <Button variant="primary" onClick={() => setGuideOpen(false)}>
            Got it
          </Button>
        </div>
      </Sheet>
    </>
  );
}
