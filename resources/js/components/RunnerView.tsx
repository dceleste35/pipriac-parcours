import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import type { RaceFlag, RunnerScene, StageProp } from '../lib/runner/scene';
import { presenceAt, progressAt } from '../lib/runner/timeline';
import type { Hold } from '../lib/runner/timeline';
import type { RunnerCourse } from '../types';
import { ArrowDownIcon } from './icons';

export interface RunnerStage {
    /** Anchor of the stage on the page. */
    id: string;
    /** Its name in the stage rail. */
    label: string;
    /** What stands beside the path where the run stops for this stage. */
    prop?: StageProp;
    content: ReactNode;
}

interface Props {
    stages: RunnerStage[];
    /** The course the path follows. Without one the run takes a made-up path. */
    course: RunnerCourse | null;
    /** The races whose flags line the path at the stage whose prop is `flags`. */
    flags: RaceFlag[];
    /** Id of what follows the run on the page, for those who would rather skip it. */
    skipTo: string;
}

const ImmersiveContext = createContext(false);

/** Whether a stage is shown as a panel over the 3D run, rather than as a plain section of the page. */
export function useImmersive() {
    return useContext(ImmersiveContext);
}

/**
 * A run through the forest, driven by scroll, that stops at each stage. Without WebGL, or when the
 * visitor asked for less motion, the stages are simply the sections of the page, one after the other.
 */
export function RunnerView({ stages, course, flags, skipTo }: Props) {
    const [immersive, setImmersive] = useState(false);
    const failed = useRef(false);

    // Decided before the first paint, so the page doesn't show one layout and then jump to the other.
    useLayoutEffect(() => {
        const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const decide = () => setImmersive(!failed.current && !lessMotion.matches && hasWebGL());

        decide();
        lessMotion.addEventListener?.('change', decide);

        return () => lessMotion.removeEventListener?.('change', decide);
    }, []);

    if (!immersive) {
        return (
            <ImmersiveContext value={false}>
                {stages.map((stage) => (
                    <div key={stage.id} id={stage.id} className="scroll-mt-18">
                        {stage.content}
                    </div>
                ))}
            </ImmersiveContext>
        );
    }

    return (
        <ImmersiveContext value={true}>
            <Run
                stages={stages}
                course={course}
                flags={flags}
                skipTo={skipTo}
                onFailure={() => {
                    failed.current = true;
                    setImmersive(false);
                }}
            />
        </ImmersiveContext>
    );
}

/** How quickly the camera catches up with scroll, per second: high enough to feel direct, low enough to smooth a wheel. */
const RESPONSE = 7;
/** Closer than this to where scroll says it should be, in stages, the camera is there. */
const SETTLED = 0.0004;
/** Over this many frames in a row, an average above this many milliseconds each is a device struggling. */
const PACE = { frames: 16, slow: 30 };

function Run({ stages, course, flags, skipTo, onFailure }: Props & { onFailure: () => void }) {
    const rootRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const rulerRef = useRef<HTMLDivElement>(null);
    const failRef = useRef(onFailure);
    const [active, setActive] = useState(0);
    const [ready, setReady] = useState(false);

    // The scene only depends on what these hold, not on the arrays the page rebuilds at each render.
    const props = stages.map((stage) => stage.prop ?? '').join(',');
    const flown = JSON.stringify(flags);

    useEffect(() => {
        failRef.current = onFailure;
    });

    useEffect(() => {
        const [root, canvas, ruler] = [rootRef.current, canvasRef.current, rulerRef.current];

        if (!root || !canvas || !ruler) {
            return;
        }

        const blocks = [...root.querySelectorAll<HTMLElement>('[data-stage]')];
        const panels = blocks.map((block) => block.querySelector<HTMLElement>('[data-panel]'));
        const wide = window.matchMedia('(min-width: 64rem)');

        let scene: RunnerScene | null = null;
        let cancelled = false;
        let holds: Hold[] = [];
        let viewport = 0;
        let target = 0;
        let shown: number | null = null;
        let frame = 0;
        let previous = 0;
        let onScreen = false;
        let started = false;
        const pace: number[] = [];

        const draw = (now: number) => {
            frame = 0;

            if (!scene || shown === null) {
                return;
            }

            const elapsed = previous === 0 ? 1 / 60 : Math.min((now - previous) / 1000, 0.1);

            // Frames that follow one another tell how the device copes: when they drag, the scene gives up
            // some quality rather than stutter.
            if (previous !== 0) {
                pace.push(now - previous);

                if (pace.length === PACE.frames) {
                    if (pace.reduce((sum, frame) => sum + frame, 0) / pace.length > PACE.slow) {
                        scene.lighten();
                    }

                    pace.length = 0;
                }
            }

            shown += (target - shown) * (1 - Math.exp(-elapsed * RESPONSE));
            shown = Math.abs(target - shown) < SETTLED ? target : shown;
            scene.render(shown);

            // Nothing moves by itself: once the camera is where scroll put it, the loop stops.
            if (shown === target) {
                previous = 0;
            } else {
                previous = now;
                frame = requestAnimationFrame(draw);
            }
        };

        const follow = () => {
            if (!onScreen || document.hidden || holds.length === 0) {
                return;
            }

            const scroll = window.scrollY;

            target = progressAt(scroll, holds);
            if (shown === null || !scene) {
                shown = target;
            }

            panels.forEach((panel, index) => {
                const presence = presenceAt(scroll, holds[index], viewport);

                panel?.style.setProperty('--presence', presence.toFixed(3));
                panel?.toggleAttribute('data-away', presence < 0.5);
            });
            root.style.setProperty('--opening', presenceAt(scroll, holds[0], viewport).toFixed(3));
            setActive(Math.min(Math.round(target), blocks.length - 1));
            if (scene && !frame && shown !== target) {
                frame = requestAnimationFrame(draw);
            }
        };

        const measure = () => {
            // The ruler is as tall as the small viewport and as wide as the site header is tall.
            const header = ruler.offsetWidth;

            viewport = ruler.offsetHeight - header;
            holds = blocks.map((block) => {
                const [wrapper, pause] = [
                    block.firstElementChild as HTMLElement,
                    block.lastElementChild as HTMLElement,
                ];
                // A panel taller than the screen sticks by its bottom edge instead, so all of it can be read.
                const overflow = Math.max(0, wrapper.offsetHeight - viewport);
                const start = block.getBoundingClientRect().top + window.scrollY - header;

                wrapper.style.top = `${header - overflow}px`;

                return { start, end: start + overflow + pause.offsetHeight };
            });
        };

        const fit = () => {
            if (!onScreen || document.hidden || !canvas.clientWidth || !canvas.clientHeight) {
                return;
            }

            scene?.resize(canvas.clientWidth, canvas.clientHeight, wide.matches ? 'side' : 'below');
            measure();
            follow();

            // Resizing empties the canvas: it is redrawn at once, not a frame later, so it never shows blank.
            if (scene && shown !== null) {
                scene.render(shown);
            }
        };

        // Tabbing into a stage that has not arrived yet brings the run to its stop.
        const reach = (event: FocusEvent) => {
            const index = blocks.findIndex((block) => block.contains(event.target as Node));

            if (
                index >= 0 &&
                holds[index] &&
                (event.target as Element).matches(':focus-visible') &&
                presenceAt(window.scrollY, holds[index], viewport) < 1
            ) {
                window.scrollTo({ top: holds[index].start + 1 });
            }
        };

        const fail = () => failRef.current();

        const prepare = async () => {
            const { createRunnerScene } = await import('../lib/runner/scene');
            if (cancelled) {
                return;
            }

            const created = await createRunnerScene({
                canvas,
                detail: modest() ? 'light' : 'full',
                outline: course?.outline ?? null,
                props: props.split(',').map((prop) => (prop === '' ? null : (prop as StageProp))),
                flags: JSON.parse(flown) as RaceFlag[],
            });

            if (cancelled) {
                created.dispose();
                return;
            }

            scene = created;
            fit();
            setReady(true);
        };

        // A tab opened in the background doesn't need Three.js yet. Time away isn't a slow frame.
        const visibility = () => {
            if (!onScreen || document.hidden) {
                cancelAnimationFrame(frame);
                frame = 0;
                previous = 0;
                pace.length = 0;
                return;
            }

            if (!started) {
                started = true;
                void prepare().catch(() => {
                    if (!cancelled) {
                        fail();
                    }
                });
            }
            fit();
        };

        const resizes = new ResizeObserver(fit);
        const sightings = new IntersectionObserver(
            ([entry]) => {
                onScreen = entry.isIntersecting;
                visibility();
            },
            { rootMargin: '200px 0px' },
        );

        resizes.observe(root);
        resizes.observe(canvas);
        sightings.observe(root);
        window.addEventListener('scroll', follow, { passive: true });
        document.addEventListener('visibilitychange', visibility);
        root.addEventListener('focusin', reach);
        canvas.addEventListener('webglcontextlost', fail);

        return () => {
            cancelled = true;
            cancelAnimationFrame(frame);
            resizes.disconnect();
            sightings.disconnect();
            window.removeEventListener('scroll', follow);
            document.removeEventListener('visibilitychange', visibility);
            root.removeEventListener('focusin', reach);
            canvas.removeEventListener('webglcontextlost', fail);
            scene?.dispose();
        };
    }, [course, props, flown]);

    // What follows the run starts on a slanted edge, which rides up over the end of the scene: hence the pull.
    return (
        <div ref={rootRef} className="relative isolate -mb-[clamp(1.5rem,5vw,5rem)]">
            <div
                ref={rulerRef}
                aria-hidden="true"
                className="pointer-events-none invisible absolute top-0 left-0 h-svh w-18"
            />

            <div
                aria-hidden="true"
                className="pointer-events-none sticky top-18 -z-10 -mb-[calc(100lvh-4.5rem)] h-[calc(100lvh-4.5rem)] overflow-hidden bg-[radial-gradient(ellipse_at_75%_15%,#d1b594,transparent_37%),linear-gradient(#375462,#819495_36%,#233632_62%,#111c1a)]"
            >
                <canvas
                    ref={canvasRef}
                    className={`block h-full w-full transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
                />
                {/* A darker rim and a film grain: cheap in CSS, and they take the computer-drawn edge off the picture. */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(13,13,15,0.45))]" />
                <div className="absolute inset-0 opacity-20 mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
                <div className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/55 via-45% to-transparent to-85% opacity-(--opening) lg:bg-linear-to-r lg:from-ink/85 lg:via-ink/45 lg:via-40% lg:to-70%" />
            </div>

            <nav aria-label="Étapes de la course" className="pointer-events-none sticky top-18 z-20 h-0">
                <div className="pointer-events-auto absolute top-[calc((100svh-4.5rem)/2)] right-1.5 flex -translate-y-1/2 flex-col items-end lg:right-4">
                    <a
                        href={`#${skipTo}`}
                        aria-label="Passer la course"
                        title="Passer la course"
                        className="order-last mt-2 flex h-8 w-8 items-center justify-center rounded-full bg-ink/70 text-paper hover:bg-ink"
                    >
                        <ArrowDownIcon width={16} height={16} />
                    </a>
                    <ol className="flex flex-col items-end">
                        {stages.map((stage, index) => (
                            <li key={stage.id}>
                                <a
                                    href={`#${stage.id}`}
                                    aria-label={stage.label}
                                    aria-current={index === active ? 'step' : undefined}
                                    className="group flex h-8 items-center justify-end gap-2 pr-[0.6875rem] pl-3"
                                >
                                    <span className="eyebrow hidden bg-ink/85 px-2 py-1 text-xs text-paper opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 lg:block">
                                        {stage.label}
                                    </span>
                                    <span
                                        className={`block h-2.5 w-2.5 rounded-full border-2 border-paper shadow-[0_0_0_1px_rgba(13,13,15,0.5)] transition-transform ${index === active ? 'scale-140 bg-paper' : 'bg-ink/50'}`}
                                    />
                                </a>
                            </li>
                        ))}
                    </ol>
                </div>
            </nav>

            {stages.map((stage, index) => (
                <div key={stage.id} id={stage.id} data-stage className="scroll-mt-18">
                    <div className="sticky top-18 flex min-h-[calc(100svh-4.5rem)] flex-col justify-end py-6 pr-11 pl-5 lg:justify-center lg:px-8">
                        <div className="mx-auto w-full max-w-7xl">
                            <div
                                data-panel
                                className="translate-y-[calc((1-var(--presence,1))*1.5rem)] opacity-(--presence) focus-within:translate-y-0 focus-within:opacity-100 data-away:pointer-events-none"
                            >
                                {stage.content}
                            </div>
                        </div>
                    </div>
                    {/* The stretch of scroll during which the run waits at this stage. */}
                    <div aria-hidden="true" className={index === 0 ? 'h-[12svh]' : 'h-[45svh]'} />
                </div>
            ))}
        </div>
    );
}

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)'/%3E%3C/svg%3E")`;

/** A phone, or a machine with little memory or few cores: the scene is modelled lighter for it from the start. */
function modest() {
    const device = navigator as Navigator & { deviceMemory?: number };

    return (
        window.matchMedia('(pointer: coarse)').matches ||
        (device.deviceMemory ?? 8) <= 4 ||
        (device.hardwareConcurrency ?? 8) <= 4
    );
}

let webgl: boolean | null = null;

/** Whether this browser draws WebGL 2 on a real graphics card: a software renderer would run the scene too slowly. */
function hasWebGL() {
    if (webgl === null) {
        if (!window.ResizeObserver || !window.IntersectionObserver || !CSS.supports('height: 100svh')) {
            return false;
        }

        const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });

        webgl = context !== null;
        context?.getExtension('WEBGL_lose_context')?.loseContext();
    }

    return webgl;
}
