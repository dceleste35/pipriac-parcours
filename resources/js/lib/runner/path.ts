import type { OutlinePoint } from '../../types';

/** A point of the scene in metres: x to the east, y up, z to the south, as Three.js lays out its axes. */
export type Vec3 = [number, number, number];

export interface RunnerPath {
    /** Points one metre apart, from the lead-in before the start line to the run-out past the finish line. */
    points: Vec3[];
    /** Distance along `points` of the start line and of the finish line. */
    start: number;
    finish: number;
    /** The course comes back to its start, so one line is both. */
    loop: boolean;
}

/** A course of several kilometres becomes a path this long, in metres, from one line to the other. */
const COURSE_LENGTH = 440;
const LEAD_IN = 34;
const RUN_OUT = 48;
/** The tightest bend an eye-level camera takes without lurching. */
const MIN_RADIUS = 16;
/** Shrunk as much as the distance, climbs would vanish: they are stretched back, up to a grade that still runs. */
const RELIEF = 6;
const MAX_GRADE = 0.1;
/** A course whose ends are this close, as a share of its length, is a loop. */
const LOOP_GAP = 0.03;
const CONTROL_POINTS = 64;
const SPLINE_STEPS = 12;

export function pathFromOutline(outline: OutlinePoint[]): RunnerPath {
    return shape(outline.map(([east, north, up]): Vec3 => [east, up, -north]));
}

/** A winding path for when no race has a course yet. Always the same one, so the home page doesn't change between visits. */
export function proceduralPath(): RunnerPath {
    const raw: Vec3[] = [[0, 0, 0]];

    for (let index = 1; index < CONTROL_POINTS; index++) {
        const along = index / (CONTROL_POINTS - 1);
        const heading = 0.9 * Math.sin(along * 9.4 + 0.6) + 0.5 * Math.sin(along * 20.7 + 2.1);
        const [x, , z] = raw[index - 1];

        raw.push([
            x + Math.sin(heading) * 80,
            11 + 9 * Math.sin(along * 7.5 - 1.2) + 4 * Math.sin(along * 17 + 1),
            z - Math.cos(heading) * 80,
        ]);
    }

    return shape(raw);
}

/** The point `distance` metres along the path, held at its ends. */
export function pointAt(path: RunnerPath, distance: number): Vec3 {
    const last = path.points.length - 1;
    const clamped = Math.min(Math.max(distance, 0), last);
    const index = Math.min(Math.floor(clamped), last - 1);

    return mix(path.points[index], path.points[index + 1], clamped - index);
}

/** The direction of travel on the ground at `distance`, as a unit `[x, z]`. */
export function forwardAt(path: RunnerPath, distance: number): [number, number] {
    const [fromX, , fromZ] = pointAt(path, distance - 1);
    const [toX, , toZ] = pointAt(path, distance + 1);
    const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;

    return [(toX - fromX) / length, (toZ - fromZ) / length];
}

/** A point `lateral` metres to the right of the path (left when negative) and `lift` metres above it. */
export function beside(path: RunnerPath, distance: number, lateral: number, lift = 0): Vec3 {
    const [x, y, z] = pointAt(path, distance);
    const [forwardX, forwardZ] = forwardAt(path, distance);

    return [x - forwardZ * lateral, y + lift, z + forwardX * lateral];
}

export interface PathSide {
    /** Metres to the nearest point of the path, on the ground. */
    gap: number;
    /** Height of the path there. Between two stretches of it at different heights, somewhere in between. */
    height: number;
    /** Metres along the path to that point. */
    distance: number;
}

/** Answers "how far is the path from here?" for the many points of the scenery. */
export function pathFinder(path: RunnerPath): (x: number, z: number) => PathSide {
    const CELL = 36;
    const [xs, ys, zs] = [0, 1, 2].map((axis) => Float64Array.from(path.points, (point) => point[axis]));
    const cells = new Map<string, number[]>();
    const sparse = path.points.map((_, index) => index).filter((index) => index % 6 === 0);

    // Each point can be seen from its cell and the eight around it. Index them once for the many ground samples.
    path.points.forEach((point, index) => {
        const [column, row] = [Math.floor(point[0] / CELL), Math.floor(point[2] / CELL)];

        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const key = `${column + dx}:${row + dz}`;
                const cell = cells.get(key);

                if (cell) {
                    cell.push(index);
                } else {
                    cells.set(key, [index]);
                }
            }
        }
    });

    return (x, z) => {
        // Far from the path an approximate answer is enough, so only one point in six is looked at.
        const nearby = cells.get(`${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`) ?? sparse;
        let closest = Infinity;
        let distance = 0;
        let [weights, heights] = [0, 0];

        for (const index of nearby) {
            const dx = xs[index] - x;
            const dz = zs[index] - z;
            const squared = dx * dx + dz * dz;
            // The nearest points decide, but not alone: that would leave a cliff halfway between two stretches.
            const weight = 1 / ((squared + 1) * (squared + 1));

            weights += weight;
            heights += weight * ys[index];

            if (squared < closest) {
                closest = squared;
                distance = index;
            }
        }

        return { gap: Math.sqrt(closest), height: heights / weights, distance };
    };
}

function shape(raw: Vec3[]): RunnerPath {
    const loop = groundDistance(raw[0], raw[raw.length - 1]) < groundLength(raw) * LOOP_GAP;
    const scale = COURSE_LENGTH / groundLength(raw);
    const scaled = raw.map(([x, y, z]): Vec3 => [x * scale, y * scale * RELIEF, z * scale]);
    const controls = limitGrade(relax(loop ? [...scaled.slice(0, -1), scaled[0]] : scaled, loop));

    const before = loop ? wrap(controls, -LEAD_IN) : extend(controls[0], controls[1], LEAD_IN).reverse();
    const after = loop
        ? wrap(controls, RUN_OUT)
        : extend(controls[controls.length - 1], controls[controls.length - 2], RUN_OUT);
    const points = everyMetre(spline([...before, ...controls, ...after]));
    const start = nearestIndex(points, controls[0], 0);

    return {
        points,
        start,
        finish: nearestIndex(points, controls[controls.length - 1], start + COURSE_LENGTH / 2),
        loop,
    };
}

/** Rounds the bends off until none is tighter than `MIN_RADIUS`, keeping the length of the course. */
function relax(points: Vec3[], loop: boolean): Vec3[] {
    let current = resample(points, CONTROL_POINTS);

    for (let pass = 0; pass < 400 && tightestRadius(current, loop) < MIN_RADIUS; pass++) {
        const last = current.length - 1;
        const smoothed = current.map((point, index): Vec3 => {
            if (!loop && (index === 0 || index === last)) {
                return point;
            }

            // On a loop the first and last points are the same place, so each has the other's neighbour.
            const previous = current[index === 0 ? last - 1 : index - 1];
            const next = current[index === last ? 1 : index + 1];

            return mix(point, mix(previous, next, 0.5), 0.5);
        });

        const stretch = COURSE_LENGTH / groundLength(smoothed);
        const [originX, , originZ] = smoothed[0];

        current = resample(
            smoothed.map(([x, y, z]): Vec3 => [
                originX + (x - originX) * stretch,
                y,
                originZ + (z - originZ) * stretch,
            ]),
            CONTROL_POINTS,
        );
    }

    return current;
}

function tightestRadius(points: Vec3[], loop: boolean) {
    const last = points.length - 1;
    let tightest = Infinity;

    for (let index = loop ? 0 : 1; index < last; index++) {
        const [a, b, c] = [points[index === 0 ? last - 1 : index - 1], points[index], points[index + 1]];
        const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;

        if (area > 1e-9) {
            const radius = (groundDistance(a, b) * groundDistance(b, c) * groundDistance(a, c)) / (4 * area);
            tightest = Math.min(tightest, radius);
        }
    }

    return tightest;
}

function limitGrade(points: Vec3[]): Vec3[] {
    let steepest = 0;

    for (let index = 1; index < points.length; index++) {
        const run = groundDistance(points[index - 1], points[index]);
        steepest = Math.max(steepest, run > 0 ? Math.abs(points[index][1] - points[index - 1][1]) / run : 0);
    }

    const flatten = steepest > MAX_GRADE ? MAX_GRADE / steepest : 1;
    const lowest = Math.min(...points.map((point) => point[1]));

    return points.map(([x, y, z]): Vec3 => [x, (y - lowest) * flatten, z]);
}

/** Straight, level points leading away from `end`, in line with the path that reaches it. */
function extend(end: Vec3, inner: Vec3, length: number): Vec3[] {
    const reach = groundDistance(end, inner) || 1;
    const [awayX, awayZ] = [(end[0] - inner[0]) / reach, (end[2] - inner[2]) / reach];
    const points: Vec3[] = [];

    for (let metres = 7; metres < length + 7; metres += 7) {
        points.push([end[0] + awayX * metres, end[1], end[2] + awayZ * metres]);
    }

    return points;
}

/** On a loop, the way to the start line is the end of the course, and the way past the finish is its beginning. */
function wrap(controls: Vec3[], length: number): Vec3[] {
    const spacing = COURSE_LENGTH / (controls.length - 1);
    const count = Math.ceil(Math.abs(length) / spacing) + 1;

    return length < 0 ? controls.slice(-count - 1, -1) : controls.slice(1, count + 1);
}

/** A Catmull-Rom curve through the points, as a dense line. */
function spline(points: Vec3[]): Vec3[] {
    const line: Vec3[] = [];

    for (let index = 0; index < points.length - 1; index++) {
        const [before, from, to, after] = [
            points[Math.max(index - 1, 0)],
            points[index],
            points[index + 1],
            points[Math.min(index + 2, points.length - 1)],
        ];

        for (let step = 0; step < SPLINE_STEPS; step++) {
            const t = step / SPLINE_STEPS;

            line.push([0, 1, 2].map((axis) => catmullRom(before[axis], from[axis], to[axis], after[axis], t)) as Vec3);
        }
    }

    line.push(points[points.length - 1]);

    return line;
}

function catmullRom(before: number, from: number, to: number, after: number, t: number) {
    return (
        0.5 *
        (2 * from +
            (to - before) * t +
            (2 * before - 5 * from + 4 * to - after) * t * t +
            (3 * from - before - 3 * to + after) * t * t * t)
    );
}

function everyMetre(line: Vec3[]): Vec3[] {
    return resample(line, Math.floor(groundLength(line)) + 1);
}

/** `count` points at even distances along the line. */
function resample(line: Vec3[], count: number): Vec3[] {
    const travelled = [0];

    for (let index = 1; index < line.length; index++) {
        travelled.push(travelled[index - 1] + groundDistance(line[index - 1], line[index]));
    }

    const total = travelled[travelled.length - 1];
    const points: Vec3[] = [];
    let next = 1;

    for (let index = 0; index < count; index++) {
        const target = (total * index) / (count - 1);

        while (next < line.length - 1 && travelled[next] < target) {
            next++;
        }

        const span = travelled[next] - travelled[next - 1];

        points.push(mix(line[next - 1], line[next], span === 0 ? 0 : (target - travelled[next - 1]) / span));
    }

    return points;
}

/** The index of the point closest to `target`, looking from `from` on so a loop finds its second passage. */
function nearestIndex(points: Vec3[], target: Vec3, from: number) {
    let [nearest, gap] = [from, Infinity];

    for (let index = Math.floor(from); index < points.length; index++) {
        const distance = groundDistance(points[index], target);

        if (distance < gap) {
            [nearest, gap] = [index, distance];
        }
    }

    return nearest;
}

function groundLength(line: Vec3[]) {
    let total = 0;

    for (let index = 1; index < line.length; index++) {
        total += groundDistance(line[index - 1], line[index]);
    }

    return total;
}

function groundDistance(from: Vec3, to: Vec3) {
    return Math.hypot(to[0] - from[0], to[2] - from[2]);
}

function mix(from: Vec3, to: Vec3, ratio: number): Vec3 {
    return [
        from[0] + (to[0] - from[0]) * ratio,
        from[1] + (to[1] - from[1]) * ratio,
        from[2] + (to[2] - from[2]) * ratio,
    ];
}
