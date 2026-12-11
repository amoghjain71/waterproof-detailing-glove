"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

const LOOP_MS = 28_500;
const CONTROLS_HIDE_MS = 3_000;
/** Playback speed for the opening glove video (1.0 = normal, 1.5 = 1.5x faster). */
const HERO_VIDEO_SPEED = 1;

const SCENE_STARTS = [0, 3_000, 10_000, 15_500, 23_000] as const;
const SCENE_COUNT = SCENE_STARTS.length;

const SNAP_EASE = [0.22, 1, 0.36, 1] as const;

const SPECS = [
  {
    title: "1.0 mm CR Neoprene",
    detail: "≤ 1.8 mm thin",
    delay: 0.4,
  },
  {
    title: "Silicone Cuff Seal",
    detail: "water locked out",
    delay: 1.4,
  },
  {
    title: "Swap Any Mitt",
    detail: "stays on all wash",
    delay: 2.4,
  },
] as const;

function sceneForTime(ms: number): number {
  for (let i = SCENE_COUNT - 1; i >= 0; i -= 1) {
    if (ms >= SCENE_STARTS[i]) return i;
  }
  return 0;
}

export function BoothCommercial() {
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const playingRef = useRef(true);
  const controlsHoverRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [playing, setPlaying] = useState(true);
  const [scene, setScene] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const syncProgressBar = useCallback((ms: number) => {
    if (!progressRef.current) return;
    const ratio = Math.min(1, Math.max(0, ms / LOOP_MS));
    progressRef.current.style.transform = `scaleX(${ratio})`;
  }, []);

  const scheduleHideControls = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!controlsHoverRef.current) {
        setControlsVisible(false);
      }
    }, CONTROLS_HIDE_MS);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleHideControls();
  }, [scheduleHideControls]);

  const jumpToScene = useCallback(
    (index: number) => {
      const wrapped = ((index % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT;
      elapsedRef.current = SCENE_STARTS[wrapped];
      lastFrameRef.current = null;
      setScene(wrapped);
      syncProgressBar(elapsedRef.current);
      revealControls();
    },
    [revealControls, syncProgressBar],
  );

  const togglePlay = useCallback(() => {
    setPlaying((prev) => {
      const next = !prev;
      playingRef.current = next;
      lastFrameRef.current = null;
      return next;
    });
    revealControls();
  }, [revealControls]);

  const toggleFullscreen = useCallback(async () => {
    revealControls();
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
      }
    } catch {
      // Ignore browser fullscreen rejection when triggered without gesture.
    }
  }, [revealControls]);

  // Continuous 10-second loop driven by requestAnimationFrame.
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      if (playingRef.current) {
        if (lastFrameRef.current !== null) {
          const dt = Math.min(now - lastFrameRef.current, 100);
          elapsedRef.current = (elapsedRef.current + dt) % LOOP_MS;
        }
        lastFrameRef.current = now;
        syncProgressBar(elapsedRef.current);

        const nextScene = sceneForTime(elapsedRef.current);
        setScene((prev) => (prev === nextScene ? prev : nextScene));
      } else {
        lastFrameRef.current = null;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncProgressBar]);

  // Auto-hide controls after 3 seconds of mouse inactivity.
  useEffect(() => {
    scheduleHideControls();
    const onActivity = () => revealControls();
    window.addEventListener("mousemove", onActivity, { passive: true });
    window.addEventListener("mousedown", onActivity, { passive: true });
    window.addEventListener("touchstart", onActivity, { passive: true });

    return () => {
      window.removeEventListener("mousemove", onActivity);
      window.removeEventListener("mousedown", onActivity);
      window.removeEventListener("touchstart", onActivity);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [revealControls, scheduleHideControls]);

  // Keyboard shortcuts: Space, Left/Right arrows, F.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.code === "Space") {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        jumpToScene(sceneForTime(elapsedRef.current) + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        jumpToScene(sceneForTime(elapsedRef.current) - 1);
      } else if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        void toggleFullscreen();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [jumpToScene, toggleFullscreen, togglePlay]);

  // Sync fullscreen button state.
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Keep opening cinematic video in sync with play/pause state.
  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    if (playing && scene === 0) {
      video.playbackRate = HERO_VIDEO_SPEED;
      void video.play().catch(() => {
        /* ignore autoplay rejection */
      });
    } else {
      video.pause();
    }
  }, [playing, scene]);

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative flex h-screen w-screen select-none items-center justify-center overflow-hidden bg-band text-on-band",
        !controlsVisible && playing && "cursor-none",
      )}
      role="region"
      aria-label="2HANDS promotional booth display"
    >
      {/* Preload real product assets so transitions never flash or stall */}
      <div className="pointer-events-none fixed h-0 w-0 overflow-hidden opacity-0" aria-hidden>
        <Image src="/images/brand/logo-mark.png" alt="" width={128} height={120} priority />
        <Image src="/images/glove/04-water-beading.jpg" alt="" width={1200} height={1500} priority />
        <Image src="/images/glove/09-material-layers.jpg" alt="" width={1200} height={1500} priority />
        <Image src="/images/glove/07-cuff-strap.jpg" alt="" width={1200} height={1500} priority />
      </div>

      {/* Top-right auto-hiding playback controls */}
      <div
        onMouseEnter={() => {
          controlsHoverRef.current = true;
          setControlsVisible(true);
          if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        }}
        onMouseLeave={() => {
          controlsHoverRef.current = false;
          revealControls();
        }}
        className={cn(
          "fixed right-6 top-6 z-40 flex items-center gap-1 rounded border border-rule-on-band bg-band-raised p-1 transition-opacity duration-200 ease-wash",
          controlsVisible ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-label="Playback controls"
      >
        <span className="px-3 text-label text-on-band opacity-75">
          {scene + 1}/{SCENE_COUNT}
        </span>

        <button
          type="button"
          onClick={() => jumpToScene(scene - 1)}
          aria-label="Previous scene (Left arrow)"
          title="Previous scene (Left arrow)"
          className="inline-flex h-10 w-10 items-center justify-center rounded border border-transparent text-on-band transition-colors duration-200 hover:border-rule-on-band hover:bg-band"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause (Space)" : "Play (Space)"}
          title={playing ? "Pause (Space)" : "Play (Space)"}
          className="inline-flex h-10 w-10 items-center justify-center rounded border border-rule-on-band bg-brand text-on-brand transition-colors duration-200 hover:bg-brand-hover"
        >
          {playing ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={() => jumpToScene(scene + 1)}
          aria-label="Next scene (Right arrow)"
          title="Next scene (Right arrow)"
          className="inline-flex h-10 w-10 items-center justify-center rounded border border-transparent text-on-band transition-colors duration-200 hover:border-rule-on-band hover:bg-band"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? "Exit fullscreen (F)" : "Enter fullscreen (F)"}
          title={isFullscreen ? "Exit fullscreen (F)" : "Enter fullscreen (F)"}
          className="inline-flex h-10 w-10 items-center justify-center rounded border border-transparent text-on-band transition-colors duration-200 hover:border-rule-on-band hover:bg-band"
        >
          {isFullscreen ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M8 3v3a2 2 0 0 1-2 2H3" />
              <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
              <path d="M3 16h3a2 2 0 0 1 2 2v3" />
              <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M3 8V5a2 2 0 0 1 2-2h3" />
              <path d="M16 3h3a2 2 0 0 1 2 2v3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
              <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
            </svg>
          )}
        </button>
      </div>

      {/* Main 16:9 Stage */}
      <AnimatePresence mode="wait">
        {scene === 0 && (
          <motion.section
            key="scene-0-cinematic-glove"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: SNAP_EASE }}
            className="relative flex h-full w-full items-center justify-center overflow-hidden bg-band"
          >
            <motion.div
              initial={{ scale: 1.0 }}
              animate={{ scale: 1.08 }}
              transition={{ duration: 4.0, ease: "easeOut" }}
              className="relative h-full w-full"
            >
              <video
                ref={heroVideoRef}
                className="h-full w-full object-cover"
                src="/videos/hero-droplets.mp4"
                poster="/images/glove/04-water-beading.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                aria-label="Cinematic close-up of the matte-black 2HANDS waterproof glove"
              />
            </motion.div>

            <div
              className="booth-media-vignette pointer-events-none absolute inset-0"
              aria-hidden
            />

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.65, ease: SNAP_EASE }}
              className="pointer-events-none absolute bottom-12 left-14 z-20 flex items-center gap-4"
            >
              <Image
                src="/images/brand/logo-mark.png"
                alt="2HANDS logo"
                width={80}
                height={75}
                className="h-12 w-auto object-contain"
                priority
              />
              <span className="h-1 w-8 bg-brand-on-band" aria-hidden />
              <span className="booth-signoff text-on-band">2HANDS</span>
            </motion.div>
          </motion.section>
        )}

        {scene === 1 && (
          <motion.section
            key="scene-1-hook"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.65, ease: SNAP_EASE }}
            className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-12 text-center"
          >
            {/* Subtle animated cold-blue ripple glow */}
            <div
              className="booth-ripple-glow pointer-events-none absolute inset-0"
              aria-hidden
            />

            <motion.div
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1.18, opacity: 0.28 }}
              transition={{ duration: 5.5, ease: "easeOut" }}
              className="pointer-events-none absolute h-96 w-96 border border-brand-on-band"
              aria-hidden
            />

            <div className="relative z-10 flex max-w-6xl flex-col items-center">
              <motion.h1
                initial={{ opacity: 0, y: 44, scale: 1.05 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.9, ease: SNAP_EASE }}
                className="booth-display-xl text-on-band"
              >
                YOUR WASH MITT{" "}
                <span className="text-brand-on-band">SOAKS THROUGH</span> IN
                SECONDS.
              </motion.h1>

              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.4, duration: 0.8, ease: SNAP_EASE }}
                className="mt-10 flex flex-col items-start gap-3 border-l-4 border-brand-on-band bg-band-raised px-8 py-4 text-left"
              >
                <p className="booth-stat text-on-band">
                  <span className="text-brand-on-band">91%</span> of detailers
                  deal with cold, wet hands.
                </p>
                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 2.4, duration: 0.7, ease: SNAP_EASE }}
                  className="booth-stat text-on-band"
                >
                  <span className="text-brand-on-band">64%</span> call chemical
                  skin exposure a meaningful problem.
                </motion.p>
              </motion.div>
            </div>
          </motion.section>
        )}

        {scene === 2 && (
          <motion.section
            key="scene-2-reveal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: SNAP_EASE }}
            className="relative grid h-full w-full grid-cols-12 items-center overflow-hidden"
          >
            {/* Left column: Logo + Kinetic Reveal Copy */}
            <div className="relative z-20 col-span-6 flex h-full flex-col justify-center pl-16 pr-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease: SNAP_EASE }}
                className="flex items-center gap-4"
              >
                <Image
                  src="/images/brand/logo-mark.png"
                  alt="2HANDS logo"
                  width={96}
                  height={90}
                  className="h-16 w-auto object-contain"
                  priority
                />
                <span className="booth-signoff text-brand-on-band">2HANDS</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, x: -36 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35, duration: 0.9, ease: SNAP_EASE }}
                className="booth-display-xl mt-6 text-on-band"
              >
                MEET <span className="text-brand-on-band">2HANDS.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.95, duration: 0.8, ease: SNAP_EASE }}
                className="booth-sub-lg mt-6 max-w-2xl text-on-band"
              >
                The waterproof inner glove worn{" "}
                <span className="text-brand-on-band">UNDER</span> your wash
                mitt.
              </motion.p>
            </div>

            {/* Right column: Smooth zoom-in on hero matte-black 2HANDS glove */}
            <div className="relative col-span-6 h-full w-full overflow-hidden">
              <motion.div
                initial={{ scale: 0.94, opacity: 0.45 }}
                animate={{ scale: 1.09, opacity: 1 }}
                transition={{ duration: 6.5, ease: SNAP_EASE }}
                className="relative h-full w-full"
              >
                <Image
                  src="/images/glove/04-water-beading.jpg"
                  alt="Matte-black 2HANDS waterproof inner glove with water beading"
                  fill
                  sizes="55vw"
                  className="object-cover object-center"
                  priority
                />
              </motion.div>
              <div
                className="booth-media-edge-left pointer-events-none absolute inset-0"
                aria-hidden
              />
              <div
                className="booth-media-vignette pointer-events-none absolute inset-0"
                aria-hidden
              />
            </div>
          </motion.section>
        )}

        {scene === 3 && (
          <motion.section
            key="scene-3-specs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: SNAP_EASE }}
            className="relative grid h-full w-full grid-cols-12 items-center overflow-hidden"
          >
            {/* Left column: 3-layer material diagram + cuff close-up inset */}
            <div className="relative col-span-6 h-full w-full overflow-hidden">
              <motion.div
                initial={{ scale: 1.0, opacity: 0.5 }}
                animate={{ scale: 1.1, opacity: 1 }}
                transition={{ duration: 6.5, ease: SNAP_EASE }}
                className="relative h-full w-full"
              >
                <Image
                  src="/images/glove/09-material-layers.jpg"
                  alt="3-layer waterproof glove laminate: matte nylon, 1.0 mm CR neoprene, and tricot"
                  fill
                  sizes="50vw"
                  className="object-cover object-center"
                  priority
                />
              </motion.div>
              <div
                className="booth-media-edge-right pointer-events-none absolute inset-0"
                aria-hidden
              />
              <div
                className="booth-media-vignette pointer-events-none absolute inset-0"
                aria-hidden
              />

              {/* Cuff close-up inset */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.75, ease: SNAP_EASE }}
                className="absolute bottom-10 left-10 z-20 overflow-hidden border border-rule-on-band bg-band"
              >
                <div className="relative h-60 w-80 lg:h-72 lg:w-96">
                  <Image
                    src="/images/glove/07-cuff-strap.jpg"
                    alt="Sealed silicone cuff lip and 25 mm wrist strap"
                    fill
                    sizes="400px"
                    className="object-cover object-center"
                    priority
                  />
                </div>
                <p className="border-t border-rule-on-band bg-band-raised px-4 py-3 text-body font-medium text-on-band">
                  Silicone Cuff + 25 mm Strap
                </p>
              </motion.div>
            </div>

            {/* Right column: 3 bold staggered pop-in spec pills */}
            <div className="relative z-20 col-span-6 flex h-full flex-col justify-center gap-6 pl-8 pr-16">
              {SPECS.map((item) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: 48, scale: 0.94 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  transition={{
                    delay: item.delay,
                    duration: 0.7,
                    ease: SNAP_EASE,
                  }}
                  className="flex flex-col gap-1 rounded border border-rule-on-band border-l-4 border-l-brand-on-band bg-band-raised px-8 py-6"
                >
                  <p className="booth-spec-title text-on-band">{item.title}</p>
                  <p className="booth-spec-sub text-brand-on-band">
                    {item.detail}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {scene === 4 && (
          <motion.section
            key="scene-4-cta"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: SNAP_EASE }}
            className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-12 text-center"
          >
            <div
              className="booth-cta-glow pointer-events-none absolute inset-0"
              aria-hidden
            />

            <div className="relative z-10 flex max-w-6xl flex-col items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, ease: SNAP_EASE }}
              >
                <Image
                  src="/images/brand/logo-mark.png"
                  alt="2HANDS logo"
                  width={112}
                  height={105}
                  className="h-20 w-auto object-contain"
                  priority
                />
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 36, scale: 1.04 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.25, duration: 0.8, ease: SNAP_EASE }}
                className="booth-display-xl mt-6 text-on-band"
              >
                STOP &amp; FEEL{" "}
                <span className="text-brand-on-band">THE MATERIAL.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.85, duration: 0.7, ease: SNAP_EASE }}
                className="booth-sub-lg mt-6 text-on-band"
              >
                Try the prototype right here{" "}
                <span className="px-3 text-brand-on-band" aria-hidden>
                  •
                </span>{" "}
                Starting at{" "}
                <span className="text-brand-on-band">$29.99</span>
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.45, duration: 0.7, ease: SNAP_EASE }}
                className="mt-12 flex items-center gap-4 border-t border-rule-on-band pt-6"
              >
                <span className="booth-signoff text-on-band">2HANDS</span>
                <span
                  className="h-1 w-8 bg-brand-on-band"
                  aria-hidden
                />
                <span className="booth-signoff text-brand-on-band">
                  Stay in the wash.
                </span>
              </motion.div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Bottom 10-second electric-blue progress bar */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 h-1 bg-band-raised"
        aria-hidden
      >
        <div
          ref={progressRef}
          className="h-full w-full origin-left bg-brand-on-band"
          style={{ transform: "scaleX(0)" }}
        />
      </div>
    </div>
  );
}
