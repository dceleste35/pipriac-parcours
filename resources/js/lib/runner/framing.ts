import { ease } from './timeline';

/** How the scene sits in its box. */
export interface Framing {
    /** Vertical field of view, in degrees. */
    fov: number;
    /** How far the whole view is moved to the right and up, in shares of the box. */
    right: number;
    up: number;
    /** How far to the left of the start arch the runner looks before setting off, in degrees. */
    aside: number;
}

/** What stays free above the start arch, in shares of the box: enough for the moon to show whole over the finish. */
const HEADROOM = 0.06;

/**
 * Frames the scene away from where the panels sit. `crown` is how steeply the runner looks up at the top of the start
 * arch from the first stop, as a slope: it is what limits how high the view can go.
 */
export function framing(width: number, height: number, panels: 'side' | 'below', crown: number): Framing {
    const aspect = width / height;
    // Wide boxes keep a natural field of view; narrow ones open up so the path still has its sides.
    const open = degrees(2 * Math.atan(Math.tan(radians(31)) / aspect));

    if (panels === 'side') {
        return { fov: Math.min(Math.max(open, 54), 78), right: 0.15, up: 0, aside: 0 };
    }

    // Only the top of the box shows above the panels, and the whole arch has to fit there.
    const fov = Math.min(Math.max(open, 62), 78);

    return {
        fov,
        right: 0,
        up: Math.min(0.25, 0.5 - HEADROOM - crown / (2 * Math.tan(radians(fov / 2)))),
        // In a box wider than tall the title comes up beside the arch rather than below it.
        aside: 15 * ease((aspect - 0.9) / 0.3),
    };
}

export function radians(value: number) {
    return (value * Math.PI) / 180;
}

function degrees(value: number) {
    return (value * 180) / Math.PI;
}
