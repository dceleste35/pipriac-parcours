import type { TrackPoint } from '../types';

const EARTH_RADIUS_M = 6_371_008.8;

export type LngLat = [number, number];

/** A course with the distance from the start, in metres, at each of its points. */
export interface CourseLine {
    points: TrackPoint[];
    distances: number[];
    total: number;
}

export interface CoursePosition {
    position: LngLat;
    elevation: number;
}

export function measure(track: TrackPoint[]): CourseLine {
    const distances = [0];

    for (let index = 1; index < track.length; index++) {
        distances.push(distances[index - 1] + distanceBetween(track[index - 1], track[index]));
    }

    return { points: track, distances, total: distances[distances.length - 1] };
}

/** Where a runner is after `metres`, interpolated between the two surrounding points. */
export function positionAt(line: CourseLine, metres: number): CoursePosition {
    const target = Math.min(Math.max(metres, 0), line.total);
    const next = Math.max(1, firstIndexAtOrAfter(line.distances, target));
    const [from, to] = [line.points[next - 1], line.points[next]];
    const span = line.distances[next] - line.distances[next - 1];
    const ratio = span === 0 ? 0 : (target - line.distances[next - 1]) / span;

    return {
        position: [from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio],
        elevation: from[2] + (to[2] - from[2]) * ratio,
    };
}

/** Compass bearing in degrees from one point to another. */
export function bearingBetween(from: LngLat, to: LngLat) {
    const [fromLat, toLat] = [radians(from[1]), radians(to[1])];
    const deltaLon = radians(to[0] - from[0]);
    const y = Math.sin(deltaLon) * Math.cos(toLat);
    const x = Math.cos(fromLat) * Math.sin(toLat) - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(deltaLon);

    return (degrees(Math.atan2(y, x)) + 360) % 360;
}

/** Turns from one bearing towards another by `amount` (0 to 1), taking the short way round. */
export function turnTowards(current: number, target: number, amount: number) {
    const difference = ((target - current + 540) % 360) - 180;

    return (current + difference * amount + 360) % 360;
}

export function kilometreMarks(line: CourseLine) {
    const marks: { km: number; position: LngLat }[] = [];

    for (let km = 1; km * 1000 < line.total; km++) {
        marks.push({ km, position: positionAt(line, km * 1000).position });
    }

    return marks;
}

/** The point `metres` away from `from` in the compass direction `bearing`, on the small scale of a course. */
export function offset(from: LngLat, bearing: number, metres: number): LngLat {
    const [north, east] = [Math.cos(radians(bearing)) * metres, Math.sin(radians(bearing)) * metres];

    return [
        from[0] + degrees(east / (EARTH_RADIUS_M * Math.cos(radians(from[1])))),
        from[1] + degrees(north / EARTH_RADIUS_M),
    ];
}

/** A block of a gate: its outline on the ground, and the heights in metres it stands between. */
export interface GateBlock {
    outline: LngLat[];
    base: number;
    height: number;
}

const GATE = { width: 16, pillar: 3, height: 13, lintel: 3 };

/** An arch across the course at `position`, for a runner heading `bearing`: two pillars and the beam they carry. */
export function gate(position: LngLat, bearing: number): GateBlock[] {
    const block = (across: number, wide: number, base: number, height: number): GateBlock => {
        const middle = offset(position, bearing + 90, across);
        const corners = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
            [-1, -1],
        ].map(([side, along]) =>
            offset(offset(middle, bearing + 90, (side * wide) / 2), bearing, (along * GATE.pillar) / 2),
        );

        return { outline: corners, base, height };
    };

    return [
        block(-GATE.width / 2, GATE.pillar, 0, GATE.height),
        block(GATE.width / 2, GATE.pillar, 0, GATE.height),
        block(0, GATE.width + GATE.pillar, GATE.height - GATE.lintel, GATE.height),
    ];
}

function distanceBetween(from: TrackPoint, to: TrackPoint) {
    const [fromLat, toLat] = [radians(from[1]), radians(to[1])];
    const halfLat = (toLat - fromLat) / 2;
    const halfLon = radians(to[0] - from[0]) / 2;
    const a = Math.sin(halfLat) ** 2 + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(halfLon) ** 2;

    return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

function firstIndexAtOrAfter(sorted: number[], value: number) {
    let [low, high] = [0, sorted.length - 1];

    while (low < high) {
        const middle = (low + high) >> 1;

        if (sorted[middle] < value) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }

    return low;
}

function radians(value: number) {
    return (value * Math.PI) / 180;
}

function degrees(value: number) {
    return (value * 180) / Math.PI;
}
