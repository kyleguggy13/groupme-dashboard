"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { LayoutGrid, Pause, Play } from "lucide-react";
import { RecapSlideView } from "@/components/recap/recap-slide";
import { useReducedMotion } from "@/components/recap/use-motion";
import type { RecapSlide } from "@/lib/recap-slides";

/** How long each slide stays up when the story plays on its own. */
const SLIDE_MS = 7000;
const HOLD_MS = 220;
const SWIPE_PX = 48;

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("input, select, textarea, [contenteditable='true']"));
}

export function RecapStory({ slides, groupName, periodLabel, adminHref, title = `${periodLabel} Recap`, header }: { slides: RecapSlide[]; groupName: string; periodLabel: string; adminHref: string; /** Defaults to "2026 Recap". */ title?: string; /** Shown above the story, such as the Group / You switch. */ header?: ReactNode }) {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<"story" | "grid">("story");
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reducedMotion = useReducedMotion();
  const gesture = useRef<{ x: number; y: number; timer: number | null; held: boolean } | null>(null);
  const suppressClick = useRef(false);

  const last = slides.length - 1;
  const slide = slides[Math.min(index, last)];
  const autoplay = !reducedMotion;
  const running = autoplay && !paused && !held && !hidden && index < last;

  const go = useCallback((next: number) => setIndex(Math.max(0, Math.min(last, next))), [last]);
  const next = useCallback(() => setIndex((value) => Math.min(last, value + 1)), [last]);
  const previous = useCallback(() => setIndex((value) => Math.max(0, value - 1)), []);

  // Keep the story still while the tab is in the background.
  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (mode !== "story") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return;
      if (event.key === "ArrowRight") { event.preventDefault(); next(); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); previous(); }
      else if (event.key === " " && !(event.target instanceof HTMLElement && event.target.closest("button, a"))) { event.preventDefault(); setPaused((value) => !value); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, next, previous]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // Controls and links keep their own taps; only the slide itself pauses or swipes.
    if (event.target instanceof Element && event.target.closest(".recap-stage-head, .recap-slide a, .recap-slide button")) return;
    const state = { x: event.clientX, y: event.clientY, timer: null as number | null, held: false };
    state.timer = window.setTimeout(() => { state.held = true; setHeld(true); }, HOLD_MS);
    gesture.current = state;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const state = gesture.current;
    gesture.current = null;
    if (!state) return;
    if (state.timer) window.clearTimeout(state.timer);
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      suppressClick.current = true;
      if (dx < 0) next(); else previous();
    } else if (state.held) {
      suppressClick.current = true;
    }
    if (state.held) setHeld(false);
  }

  function onPointerCancel() {
    const state = gesture.current;
    gesture.current = null;
    if (state?.timer) window.clearTimeout(state.timer);
    if (state?.held) setHeld(false);
  }

  function tap(direction: 1 | -1) {
    if (suppressClick.current) { suppressClick.current = false; return; }
    if (direction === 1) next(); else previous();
  }

  function openSlide(target: number) {
    go(target);
    setPaused(false);
    setMode("story");
  }

  return (
    <div className="recap-page">
      {header}
      {mode === "grid" && (
        <header className="recap-toolbar">
          <div>
            <span className="eyebrow">{groupName}</span>
            <h1>{title}</h1>
          </div>
          <button type="button" className="recap-toggle" onClick={() => setMode("story")}>
            <Play size={16} aria-hidden="true" />Play story
          </button>
        </header>
      )}

      {mode === "story" ? (
        <section className="recap-story" aria-roledescription="carousel" aria-label={title}>
          <div
            className={`recap-stage tone-${slide.tone}${held ? " is-held" : ""}`}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onPointerLeave={onPointerCancel}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div className="recap-progress" aria-hidden="true">
              {slides.map((item, position) => (
                <span key={item.id} className="recap-progress-track">
                  {position < index && <i className="is-done" />}
                  {position === index && (
                    autoplay && index < last
                      ? <i key={index} className="is-running" style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: running ? "running" : "paused" }} onAnimationEnd={next} />
                      : <i className="is-done" />
                  )}
                </span>
              ))}
            </div>
            <div className="recap-stage-head">
              <h1><span className="sr-only">{groupName}: </span>{title}</h1>
              <div className="recap-stage-actions">
                {autoplay && (
                  <button type="button" className="recap-icon-button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Play the story" : "Pause the story"} aria-pressed={paused}>
                    {paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className="recap-icon-button" onClick={() => setMode("grid")} aria-label="See all slides">
                  <LayoutGrid size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
            <article key={slide.id} className="recap-slide" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`}>
              <RecapSlideView slide={slide} active adminHref={adminHref} />
            </article>
            <button type="button" className="recap-zone recap-zone-prev" aria-label="Previous slide" disabled={index === 0} onClick={() => tap(-1)} />
            <button type="button" className="recap-zone recap-zone-next" aria-label="Next slide" disabled={index === last} onClick={() => tap(1)} />
          </div>
          <p className="sr-only" aria-live="polite">Slide {index + 1} of {slides.length}: {slide.title}</p>
        </section>
      ) : (
        <ol className="recap-grid" aria-label={`All ${slides.length} slides of ${title}`}>
          {slides.map((item, position) => (
            <li key={item.id}>
              <article className={`recap-tile tone-${item.tone}`} aria-label={item.title}>
                <RecapSlideView slide={item} active={false} adminHref={adminHref} />
                <button type="button" className="recap-tile-open" onClick={() => openSlide(position)}>
                  <span className="sr-only">Play the story from “{item.title}”</span>
                </button>
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
