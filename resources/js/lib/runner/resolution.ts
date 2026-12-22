/** Limit the whole frame as well as pixel density, including on 4K displays at native scale. */
export function renderRatio(width: number, height: number, density: number, detail: 'full' | 'light', step: number) {
    // The light scene spends on smoothed edges what it saves on sharpness: a phone shows the first far better.
    const budget = detail === 'full' ? 2_100_000 : 1_000_000;
    const sharpness = detail === 'full' ? 2 : 1.25;
    const ratio = Math.min(density, sharpness, Math.sqrt(budget / (width * height)));

    // Apply each reduction to the actual resolution, even when pixel density is already 1.
    return ratio * 0.8 ** step;
}

/** Over this many frames in a row, an average above this many milliseconds each is a device struggling. */
const PACE = { frames: 16, slow: 30 };
const LAST_STEP = 2;

/**
 * Follows the pace of the frames and says how many steps of sharpness to give up for speed. A step that buys none is
 * taken back for good: the pace is then set elsewhere, as on a phone that draws thirty frames a second to save power.
 */
export function watchPace() {
    let [step, taken, frames] = [0, 0, 0];
    let before: number | null = null;
    let settled = false;

    return {
        /** Counts a frame that followed another after `elapsed` milliseconds. */
        frame(elapsed: number) {
            taken += elapsed;
            frames++;

            if (settled || frames < PACE.frames) {
                return step;
            }

            const pace = taken / frames;

            [taken, frames] = [0, 0];

            if (before !== null && pace > before * 0.9) {
                step--;
                settled = true;
            } else if (pace > PACE.slow && step < LAST_STEP) {
                step++;
                before = pace;
            } else {
                before = null;
            }

            return step;
        },
        /** Forgets the frames being counted: time spent away isn't a slow frame. */
        pause() {
            [taken, frames] = [0, 0];
        },
    };
}
