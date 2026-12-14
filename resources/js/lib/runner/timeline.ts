/** The stretch of scroll, in pixels from the top of the page, during which a stage's panel stays in place. */
export interface Hold {
    start: number;
    end: number;
}

/** While a stage holds, the runner still creeps this share of the way to the next stop, so scroll never feels dead. */
export const CREEP = 0.05;

/** A panel starts to fade this share of the viewport away from its hold, and is gone at the second one. */
const FADE = { near: 0.12, far: 0.5 };

/**
 * How far through the stages the runner is at a scroll position: `2` is the third stop, `2.5` halfway from it
 * to the fourth. The run eases out of a stop and into the next, and waits (almost) while a stage holds.
 */
export function progressAt(scroll: number, holds: Hold[]) {
    for (let index = 0; index < holds.length; index++) {
        const hold = holds[index];

        if (scroll < hold.start) {
            if (index === 0) {
                return 0;
            }

            const left = holds[index - 1].end;

            return index - 1 + CREEP + (1 - CREEP) * ease((scroll - left) / (hold.start - left));
        }

        if (scroll <= hold.end) {
            const span = hold.end - hold.start;

            return index + CREEP * (span > 0 ? (scroll - hold.start) / span : 1);
        }
    }

    return holds.length - 1 + CREEP;
}

/** How present a stage's panel is, from 0 (gone) to 1 (in place), given how far scroll is from its hold. */
export function presenceAt(scroll: number, hold: Hold, viewport: number) {
    const away = scroll < hold.start ? hold.start - scroll : Math.max(0, scroll - hold.end);

    return 1 - ease((away - viewport * FADE.near) / (viewport * (FADE.far - FADE.near)));
}

/** Smoothstep, held at 0 and 1 outside that range. */
export function ease(ratio: number) {
    const clamped = Math.min(Math.max(ratio, 0), 1);

    return clamped * clamped * (3 - 2 * clamped);
}
