import { offset } from './course';
import type { LngLat } from './course';

/** The outline of a wood: an outer ring, then the rings of its clearings. */
export type WoodOutline = LngLat[][];

/** One storey of a tree: a six-sided block between two heights, in metres, and its colour. */
export interface TreeTier {
    outline: LngLat[];
    base: number;
    height: number;
    color: string;
}

export interface Planting {
    /** Trees are planted within this distance of the centre, in metres. */
    centre: LngLat;
    radius: number;
    /** No tree closer than this to the course, so it is never hidden. */
    course: LngLat[];
    clearance: number;
}

const SPACING = 15;
/** Storeys of a conifer and of a broadleaf: radius in metres, and the heights each stands between. */
const CONIFER = [
    { radius: 4.4, base: 2.5, height: 9 },
    { radius: 3.1, base: 8, height: 15 },
    { radius: 1.6, base: 14, height: 21 },
];
const BROADLEAF = [
    { radius: 2.2, base: 0, height: 5 },
    { radius: 5.4, base: 4, height: 11 },
    { radius: 3.8, base: 10, height: 15 },
];
const GREENS = ['#2c4f33', '#34603a', '#3d6b3f', '#2a4a35'];

/**
 * Trees for the woods around a point of the map, as storeys to extrude. They stand on a fixed grid of the
 * ground, so the same trees come back wherever the map is looked at from, and none grows on the course.
 */
export function plantTrees(woods: { outline: WoodOutline; conifers: boolean }[], planting: Planting): TreeTier[] {
    const { centre, radius, course, clearance } = planting;
    // Measured at the nearest whole degree of latitude, so the grid doesn't slide as the centre moves.
    const metresPerLng = 111_320 * Math.cos((Math.round(centre[1]) * Math.PI) / 180);
    const metresPerLat = 110_540;
    const flat = (point: LngLat): [number, number] => [point[0] * metresPerLng, point[1] * metresPerLat];
    const track = course.map(flat);
    const boxed = woods.map((wood) => ({ ...wood, box: boxOf(wood.outline[0]) }));
    const [centreX, centreY] = flat(centre);
    const tiers: TreeTier[] = [];

    for (let column = Math.ceil((centreX - radius) / SPACING); column * SPACING <= centreX + radius; column++) {
        for (let row = Math.ceil((centreY - radius) / SPACING); row * SPACING <= centreY + radius; row++) {
            const [jitterX, jitterY] = [chance(column, row) - 0.5, chance(row, column) - 0.5];
            const [x, y] = [(column + jitterX * 0.8) * SPACING, (row + jitterY * 0.8) * SPACING];

            if (Math.hypot(x - centreX, y - centreY) > radius || chance(column * 3, row * 7) > 0.78) {
                continue;
            }

            const spot: LngLat = [x / metresPerLng, y / metresPerLat];
            const wood = boxed.find((candidate) => inBox(spot, candidate.box) && inside(spot, candidate.outline));

            if (!wood || nearLine([x, y], track, clearance)) {
                continue;
            }

            const size = 0.75 + chance(column * 5, row * 11) * 0.6;
            const color = GREENS[Math.floor(chance(column * 13, row * 17) * GREENS.length)];

            for (const tier of wood.conifers ? CONIFER : BROADLEAF) {
                tiers.push({
                    outline: hexagon(spot, tier.radius * size),
                    base: tier.base * size,
                    height: tier.height * size,
                    color: tier.base === 0 ? '#4a3b2b' : color,
                });
            }
        }
    }

    return tiers;
}

function hexagon(centre: LngLat, radius: number): LngLat[] {
    const corners = [0, 60, 120, 180, 240, 300].map((bearing) => offset(centre, bearing, radius));

    return [...corners, corners[0]];
}

function inside(point: LngLat, outline: WoodOutline) {
    return inRing(point, outline[0]) && !outline.slice(1).some((clearing) => inRing(point, clearing));
}

function inRing([x, y]: LngLat, ring: LngLat[]) {
    let within = false;

    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
        const [[fromX, fromY], [toX, toY]] = [ring[index], ring[previous]];

        if (fromY > y !== toY > y && x < ((toX - fromX) * (y - fromY)) / (toY - fromY) + fromX) {
            within = !within;
        }
    }

    return within;
}

function boxOf(ring: LngLat[]): [number, number, number, number] {
    const [xs, ys] = [ring.map((point) => point[0]), ring.map((point) => point[1])];

    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function inBox([x, y]: LngLat, [west, south, east, north]: [number, number, number, number]) {
    return x >= west && x <= east && y >= south && y <= north;
}

function nearLine([x, y]: [number, number], line: [number, number][], distance: number) {
    for (let index = 1; index < line.length; index++) {
        const [[fromX, fromY], [toX, toY]] = [line[index - 1], line[index]];
        const [dx, dy] = [toX - fromX, toY - fromY];
        const length = dx * dx + dy * dy;
        const along = length === 0 ? 0 : Math.min(Math.max(((x - fromX) * dx + (y - fromY) * dy) / length, 0), 1);

        if (Math.hypot(x - fromX - along * dx, y - fromY - along * dy) < distance) {
            return true;
        }
    }

    return false;
}

/** A repeatable number between 0 and 1 for a square of the grid. */
function chance(column: number, row: number) {
    const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;

    return value - Math.floor(value);
}
