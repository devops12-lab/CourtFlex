import { type ReactNode, useCallback, useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { CircleHelp } from "lucide-react";
import { useMe } from "@courtflex/api";
import { Button } from "@courtflex/ui";
import { useGuideRow } from "./guide-row";
import type { GuideRole } from "./types";

function readAnswered(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? (saved as string[]) : [];
  } catch {
    return [];
  }
}

function saveAnswered(key: string, who: string) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify([...readAnswered(key).filter((w) => w !== who), who].slice(-50)),
    );
  } catch {
    // Without storage it asks again next time.
  }
}

/** Someone who opens the next page during the guide keeps it. */
const CARRY_MS = 60_000;
let carriedUntil = 0;

/**
 * The "How it works" button that is always there, and the question on someone's first visit. Both
 * go to the line at the top of the page.
 * The question comes once for each role, and not to visitors when `quiet`.
 */
export function GuideLauncher({
  storageKey,
  role,
  title,
  about,
  quiet,
  extra,
  tour,
}: {
  storageKey: string;
  role: GuideRole;
  title: string;
  about: string;
  /** Never asks by itself. */
  quiet?: boolean;
  /** Another choice in the card. */
  extra?: (answer: () => void) => ReactNode;
  tour: (close: () => void) => ReactNode;
}) {
  const row = useGuideRow();
  const me = useMe();
  const who = `${me.data?.id ?? "guest"}:${role}`;
  const [answered, setAnswered] = useState<string[]>(() => readAnswered(storageKey));
  const [asked, setAsked] = useState(false);
  const [touring, setTouring] = useState(() => Date.now() < carriedUntil);
  const buttonId = useId();
  const isNew = !quiet && !me.isPending && !answered.includes(who);
  const showCard = !touring && (asked || isNew);

  const answer = () => {
    setAsked(false);
    saveAnswered(storageKey, who);
    setAnswered(readAnswered(storageKey));
  };
  const stop = useCallback(() => {
    setTouring(false);
    document.getElementById(buttonId)?.focus();
  }, [buttonId]);

  // Closing the guide ends it. Only leaving the page carries it on, and the next page may be
  // drawn before this one is gone.
  useEffect(() => {
    carriedUntil = touring ? Infinity : 0;
    return () => {
      if (touring) carriedUntil = Date.now() + CARRY_MS;
    };
  }, [touring]);

  const button = (
    <Button
      id={buttonId}
      size="sm"
      variant="ghost"
      aria-expanded={showCard}
      onClick={() => (showCard ? answer() : (setTouring(false), setAsked(true)))}
    >
      <CircleHelp className="size-4" aria-hidden />
      How it works
    </Button>
  );

  const question = showCard && (
    <GuideCard
      title={isNew ? "New here? Take the tour" : title}
      about={about}
      onStart={() => {
        answer();
        setTouring(true);
      }}
      extra={extra?.(answer)}
      closeLabel={isNew ? "Not now" : "Close"}
      onClose={answer}
    />
  );

  return (
    <>
      {row.button && row.card ? (
        <>
          {createPortal(button, row.button)}
          {createPortal(question, row.card)}
        </>
      ) : (
        <div data-guide-launcher className="flex flex-col items-end gap-3">
          {button}
          {question}
        </div>
      )}
      {touring && tour(stop)}
    </>
  );
}

/** What "How it works" offers. */
export function GuideCard({
  title,
  about,
  onStart,
  extra,
  closeLabel,
  onClose,
}: {
  title: string;
  about: string;
  onStart: () => void;
  extra?: ReactNode;
  closeLabel: string;
  onClose: () => void;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-ball/45 bg-ball/8 p-4"
    >
      <div className="min-w-0 flex-1 basis-60">
        <h2 id={titleId} className="font-bold">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-line-dim">{about}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={onStart}>
          Start
        </Button>
        {extra}
        <Button size="sm" variant="ghost" onClick={onClose}>
          {closeLabel}
        </Button>
      </div>
    </section>
  );
}
