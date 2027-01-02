import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { matchPath, useLocation } from "react-router";
import { CircleHelp } from "lucide-react";
import { Button } from "@courtflex/ui";
import { placeButton, placeCard } from "./guide-row";
import { GuideCard, GuideLauncher } from "./GuideLauncher";
import { GuideTour } from "./GuideTour";
import { GuideVideo, WatchButton } from "./GuideVideo";
import { type GuideFilm, type GuideRole, type GuideSet, type GuideStep, stepsFor } from "./types";

/**
 * The words of an app's guides, fetched after the page so they don't slow it down. Without a
 * connection it tries again on the next page.
 */
function useGuides(load: () => Promise<GuideSet>, pathname: string) {
  const [guides, setGuides] = useState<GuideSet>();
  useEffect(() => {
    if (!guides) load().then(setGuides, () => undefined);
  }, [load, guides, pathname]);
  return guides;
}

/**
 * "How it works" for every page and side panel of one app. It belongs in the layout, at the top
 * of the page, and draws the line the button is on. Pages without a guide here don't get the
 * button; Open Play puts its own there.
 */
export function PageGuide({
  load,
  role,
  children,
}: {
  load: () => Promise<GuideSet>;
  role: GuideRole;
  /** The breadcrumbs, on the same line. */
  children?: ReactNode;
}) {
  const { pathname } = useLocation();
  const guides = useGuides(load, pathname);
  const found = guides?.pages.find(({ path }) => matchPath(path, pathname));
  const steps = useMemo(() => found && stepsFor(found.steps, role), [found, role]);
  const [watching, setWatching] = useState<GuideFilm>();
  const [film, setFilm] = useState<GuideFilm>();
  const watch = useCallback((video: GuideFilm) => {
    setFilm(video);
    setWatching(video);
  }, []);
  const video = found?.video;

  return (
    <>
      <div data-guide-launcher className="mb-3 flex flex-col gap-3">
        {/* As tall as the button, so the page doesn't move when it comes. */}
        <div className="flex min-h-10 items-start gap-3">
          {children}
          <div ref={placeButton} className="ml-auto shrink-0" />
        </div>
        <div ref={placeCard} className="empty:hidden" />
      </div>
      {steps && (
        <GuideLauncher
          key={pathname}
          storageKey="courtflex-page-guide"
          role={role}
          title="How this page works"
          about="It explains what everything on this page does. You can keep using the page while you read."
          quiet={role === "guest"}
          extra={
            video &&
            ((answer) => (
              <WatchButton
                onClick={() => {
                  answer();
                  watch(video);
                }}
              />
            ))
          }
          tour={(close) => <GuideTour steps={steps} onClose={close} />}
        />
      )}
      <SheetGuide guides={guides} role={role} watch={watch} />
      {film && (
        <GuideVideo key={film.file} video={film} open={!!watching} onClose={() => setWatching(undefined)} />
      )}
    </>
  );
}

const sheetGuide = (guides: GuideSet, name: string) =>
  guides.sheets.find(({ title }) => (typeof title === "string" ? title === name : title.test(name)));

/** Adds the button to the side panel that is open, when there is a guide for it. */
function SheetGuide({
  guides,
  role,
  watch,
}: {
  guides: GuideSet | undefined;
  role: GuideRole;
  watch: (video: GuideFilm) => void;
}) {
  const [open, setOpen] = useState<{
    sheet: HTMLDialogElement;
    slot: HTMLElement;
    from: GuideSet["sheets"][number];
    steps: GuideStep[];
  }>();
  const [touring, setTouring] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (!guides) return;
    const look = () => {
      const sheet = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);
      const slot = sheet?.querySelector<HTMLElement>("[data-guide-slot]");
      const from = slot && sheetGuide(guides, slot.dataset.guideSlot ?? "");
      setOpen((was) => {
        if (!sheet || !slot || !from) return undefined;
        // One panel can go on to something else, such as from a booking to its payment.
        return was?.slot === slot && was.from === from
          ? was
          : { sheet, slot, from, steps: stepsFor(from.steps, role) };
      });
    };
    look();
    const watcher = new MutationObserver(look);
    watcher.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "data-guide-slot"],
    });
    return () => watcher.disconnect();
  }, [guides, role]);

  const close = useCallback(() => {
    setTouring(false);
    document.querySelector<HTMLElement>("[data-guide-slot] button")?.focus();
  }, []);

  if (!open) {
    if (touring) setTouring(false);
    if (asked) setAsked(false);
    return null;
  }
  const { video } = open.from;
  const place = open.sheet.querySelector("[data-guide-question]");
  return (
    <>
      {createPortal(
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={touring || asked}
          onClick={() => {
            // With a film there is something to choose; without one it starts right away.
            setTouring(!touring && !video);
            setAsked(!asked && !!video);
          }}
        >
          <CircleHelp className="size-4" aria-hidden />
          How it works
        </Button>,
        open.slot,
      )}
      {asked &&
        video &&
        place &&
        createPortal(
          <GuideCard
            title="How this form works"
            about="It explains every field. What you typed stays here."
            onStart={() => {
              setAsked(false);
              setTouring(true);
            }}
            extra={
              <WatchButton
                onClick={() => {
                  setAsked(false);
                  watch(video);
                }}
              />
            }
            closeLabel="Close"
            onClose={() => setAsked(false)}
          />,
          place,
        )}
      {touring && <GuideTour steps={open.steps} sheet={open.sheet} onClose={close} />}
    </>
  );
}
