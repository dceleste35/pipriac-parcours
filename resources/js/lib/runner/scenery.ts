import {
    AdditiveBlending,
    DoubleSide,
    Box3,
    Sphere,
    BoxGeometry,
    CatmullRomCurve3,
    Quaternion,
    TubeGeometry,
    Vector3,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Color,
    ConeGeometry,
    CylinderGeometry,
    Group,
    IcosahedronGeometry,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    Object3D,
    PlaneGeometry,
    SRGBColorSpace,
} from 'three';
import type { ColorRepresentation, Material, Texture } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { readableOn } from '../colors';
import { airy } from './air';
import { beside, forwardAt, pathFinder, pointAt } from './path';
import type { PathSide, RunnerPath, Vec3 } from './path';
import { SHADED } from './shade';
import type { Spot, Standing } from './shade';
import { CLOTH, FIR, GRASS, HALO, RIDGE, SHAFT, SOIL, gravel } from './surfaces';
import { firPicture, gritTexture, haloPicture, sequence, soilTexture } from './textures';
import { ease } from './timeline';

/** What stands beside the path at a stop. */
export type StageProp = 'flags' | 'lanterns' | 'refreshments';

export const PALETTE = {
    brand: '#9c0e0e',
    brandBright: '#ff5a4d',
    paper: '#f6f3ee',
    ink: '#0d0d0f',
    grass: ['#4a6340', '#46603c', '#374a31'],
    plain: '#3a4e35',
    canvas: '#d6cfc1',
    bulb: '#ffcf87',
};

const EARTH = {
    moss: new Color('#63803f'),
    litter: new Color('#5b4a36'),
    earth: new Color('#5a4c3a'),
    plain: new Color(PALETTE.plain),
};

const TRACK_HALF_WIDTH = 2.2;
/** The ground is level with the path this far from it, rolls freely past the second distance. */
const LEVEL = { until: 7.5, free: 34 };
/** The ground sinks to the level of the plain between these distances from the path, and stops there: past it, mist. */
const EDGE = { from: 85, to: 115 };
const HILL_HEIGHT = 3.5;
const PLAIN_DEPTH = 5;
const GROUND_CELL = 3;
/** Metres of ground one tile of the soil texture covers. */
const SOIL_TILE = 5;
/** Length of each stretch of grass. */
const GRASS_STRETCH = 36;
/** A shaft of sunlight every so many metres of path. */
const SHAFT_EVERY = 6;
const TREE_CELL = 5;
/** Young firs come closer to the path than grown ones, and only there: further off nobody would see them. */
const SAPLING = { from: 3.9, to: 16 };
/** No tree closer to the path than this, so props and the runner have room. */
const TREE_CLEARANCE = 6.2;

/** How much is modelled, to suit the device: what a computer draws without effort would stall a modest phone. */
export interface Detail {
    /** Firs closer to the path than this have fuller crowns. */
    modelledWithin: number;
    /** A tuft of grass every so many metres, as far as this either side of the path. */
    grassEvery: number;
    grassReach: number;
    /** Pictures of the foliage and the ground at full size. */
    fineTextures: boolean;
}

export const DETAIL: Record<'full' | 'light', Detail> = {
    full: { modelledWithin: 21, grassEvery: 0.7, grassReach: 10, fineTextures: true },
    light: { modelledWithin: 13, grassEvery: 1.05, grassReach: 7, fineTextures: false },
};

export interface Ground {
    mesh: Group;
    stands: Stand[];
    sideAt: (x: number, z: number) => PathSide;
    /** Height of the ground at a point of the scene. */
    heightAt: (x: number, z: number, side?: PathSide) => number;
    /** Height of the plain the scenery stands on, far from the path. */
    plain: number;
    /** A point the scenery is roughly centred on, and how far it reaches from there. */
    centre: Vec3;
    reach: number;
}

/** An 84 m square is small enough to hide behind the fog without drawing the hill a cell at a time. */
const TILE_CELLS = 28;

export function buildGround(path: RunnerPath, detail: Detail): Ground {
    const find = pathFinder(path);
    const xs = path.points.map((point) => point[0]);
    const zs = path.points.map((point) => point[2]);
    const mean = path.points.reduce((sum, point) => sum + point[1], 0) / path.points.length;
    const plain = mean - PLAIN_DEPTH;

    const heightAt = (x: number, z: number, side = find(x, z)) => {
        if (side.gap <= LEVEL.until) {
            return side.height;
        }

        if (side.gap >= EDGE.to) {
            return plain;
        }

        const rolling = mean + hills(x, z);
        const nearPath =
            side.height + (rolling - side.height) * ease((side.gap - LEVEL.until) / (LEVEL.free - LEVEL.until));

        return nearPath + (plain - nearPath) * ease((side.gap - EDGE.from) / (EDGE.to - EDGE.from));
    };

    const [minX, minZ] = [Math.min(...xs) - EDGE.to - GROUND_CELL, Math.min(...zs) - EDGE.to - GROUND_CELL];
    const columns = Math.ceil((Math.max(...xs) + EDGE.to - minX) / GROUND_CELL) + 1;
    const rows = Math.ceil((Math.max(...zs) + EDGE.to - minZ) / GROUND_CELL) + 1;
    const count = (rows + 1) * (columns + 1);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const gaps = new Float32Array(count);
    const tone = new Color();

    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            const [gridX, gridZ] = [minX + column * GROUND_CELL, minZ + row * GROUND_CELL];
            const index = row * (columns + 1) + column;
            const side = find(gridX, gridZ);

            gaps[index] = side.gap;

            // No face reaches this far out: see below.
            if (side.gap > EDGE.to + GROUND_CELL * 2) {
                continue;
            }

            const loose = side.gap > LEVEL.until + GROUND_CELL;
            // Away from the path the grid is shaken, so the ground doesn't show its squares.
            const x = gridX + (loose ? (noise(gridX, gridZ) - 0.5) * GROUND_CELL * 0.6 : 0);
            const z = gridZ + (loose ? (noise(gridZ, gridX) - 0.5) * GROUND_CELL * 0.6 : 0);
            // Small bumps everywhere but on the path, so light catches the ground unevenly.
            const bumps = ease((side.gap - 2.5) / 4) * (drift(x / 3.1, z / 3.1) - 0.5) * 0.5;

            const color = side.gap >= EDGE.to ? EARTH.plain : soil(tone, x, z, side.gap);
            positions.set([x, heightAt(x, z, side) + bumps, z], index * 3);
            colors.set([color.r, color.g, color.b], index * 3);
            uvs.set([x / SOIL_TILE, z / SOIL_TILE], index * 2);
        }
    }

    const tiles: number[][] = [];
    const tilesAcross = Math.ceil(columns / TILE_CELLS);

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const corner = row * (columns + 1) + column;
            const [right, below, across] = [corner + 1, corner + columns + 1, corner + columns + 2];

            if (Math.min(gaps[corner], gaps[right], gaps[below], gaps[across]) > EDGE.to) {
                continue;
            }

            const tile = Math.floor(row / TILE_CELLS) * tilesAcross + Math.floor(column / TILE_CELLS);
            const faces = (tiles[tile] ??= []);

            if ((row + column) % 2 === 0) {
                faces.push(corner, below, right, right, below, across);
            } else {
                faces.push(corner, below, across, corner, across, right);
            }
        }
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
    geometry.setIndex(tiles.flat());
    geometry.computeVertexNormals();

    const material = airy(
        new MeshLambertMaterial({ vertexColors: true, map: soilTexture(detail.fineTextures) }),
        SHADED,
        SOIL,
    );
    const centre: Vec3 = [(Math.min(...xs) + Math.max(...xs)) / 2, plain, (Math.min(...zs) + Math.max(...zs)) / 2];

    return {
        ...groundTiles(geometry, tiles, material),
        sideAt: find,
        heightAt,
        plain,
        centre,
        reach: Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + EDGE.to,
    };
}

/** Compute normals across tile boundaries and share all buffers. Only the visible index range differs. */
function groundTiles(ground: BufferGeometry, tiles: number[][], material: MeshLambertMaterial) {
    const mesh = new Group();
    const stands: Stand[] = [];
    const position = ground.getAttribute('position');
    const vertex = new Vector3();
    let start = 0;

    tiles.forEach((faces) => {
        // Automatic bounds would include every vertex of the shared grid.
        const bounds = new Box3();

        for (const index of faces) {
            bounds.expandByPoint(vertex.fromBufferAttribute(position, index));
        }

        const sphere = bounds.getBoundingSphere(new Sphere());
        const tile = new BufferGeometry();

        tile.attributes = ground.attributes;
        tile.setIndex(ground.index);
        tile.setDrawRange(start, faces.length);
        tile.boundingSphere = sphere;
        start += faces.length;

        const patch = new Mesh(tile, material);

        mesh.add(patch);
        stands.push({ object: patch, centre: [sphere.center.x, sphere.center.z], radius: sphere.radius });
    });

    return { mesh, stands };
}

/** The path, and a white line at each end. */
export function buildTrack(path: RunnerPath, sheets: Texture, detail: Detail) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const faces: number[] = [];
    const last = path.points.length - 1;

    for (let distance = 0; distance <= last; distance++) {
        positions.push(
            ...beside(path, distance, -TRACK_HALF_WIDTH, 0.05),
            ...beside(path, distance, TRACK_HALF_WIDTH, 0.05),
        );
        uvs.push(0, distance, 1, distance);

        if (distance < last) {
            const near = distance * 2;

            faces.push(near, near + 1, near + 2, near + 1, near + 3, near + 2);
        }
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();

    // The path lies on the ground it was cut into: the offset keeps the two from flickering far away.
    const material = airy(
        new MeshLambertMaterial({
            map: gritTexture(detail.fineTextures),
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
        }),
        SHADED,
        gravel(sheets),
    );
    const group = new Group();
    const track = new Mesh(geometry, material);

    group.add(track);

    for (const line of path.loop ? [path.start] : [path.start, path.finish]) {
        const paint = new Mesh(
            new PlaneGeometry(TRACK_HALF_WIDTH * 1.5, 0.28).rotateX(-Math.PI / 2),
            airy(
                new MeshLambertMaterial({
                    color: PALETTE.paper,
                    polygonOffset: true,
                    polygonOffsetFactor: -4,
                    polygonOffsetUnits: -4,
                }),
            ),
        );

        place(paint, path, line, 0);
        paint.position.y += 0.06;
        group.add(paint);
    }

    return group;
}

/** Tufts of grass and stones along the path, where the runner's eyes are: what makes a ground a place. */
export function buildUndergrowth(path: RunnerPath, ground: Ground, detail: Detail) {
    const [every, reach] = [detail.grassEvery, detail.grassReach];
    const stretches: { tufts: Rooted[]; stones: Rooted[] }[] = [];

    // Walked along the path rather than over the whole ground: only its sides are seen this close.
    for (let distance = 0; distance < path.points.length - 1; distance += every) {
        const stretch = (stretches[Math.floor(distance / GRASS_STRETCH)] ??= { tufts: [], stones: [] });

        for (let lateral = -reach; lateral <= reach; lateral += every) {
            const [x, , z] = beside(
                path,
                distance + noise(distance, lateral) * every,
                lateral + noise(lateral, distance) * every,
            );
            const side = ground.sideAt(x, z);
            const { gap } = side;

            if (gap < TRACK_HALF_WIDTH - 0.35) {
                continue;
            }

            const seed = noise(x * 2.3, z * 1.9);
            const position: Vec3 = [x, ground.heightAt(x, z, side), z];

            // A fringe eats into the edge of the path; further out grass grows in patches, sparser under the firs.
            if (seed < (gap < 3.1 ? 0.9 : (gap < 5 ? 0.8 : 0.5) * (0.3 + 0.7 * drift(x / 6, z / 6)))) {
                stretch.tufts.push({ position, seed, gap });
            } else if (seed > 0.992 && gap > TRACK_HALF_WIDTH + 0.6) {
                stretch.stones.push({ position, seed, gap });
            }
        }
    }

    const group = new Group();
    const placement = new Object3D();
    const tint = new Color();
    const [fresh, dry] = [new Color('#5f7a3c'), new Color('#8d8855')];
    const { geometry: blades, material: turf } = tuft();
    const [pebble, granite] = [stone(), airy(new MeshLambertMaterial({ color: '#625f54' }), SHADED)];
    const stands: Stand[] = [];

    // They are only seen close by: laid in stretches of path, each drawn only when the runner is near it.
    stretches.forEach(({ tufts, stones }, index) => {
        const stretch = new Group();
        const grass = new InstancedMesh(blades, turf, tufts.length);
        const rocks = new InstancedMesh(pebble, granite, stones.length);
        const [x, , z] = pointAt(path, (index + 0.5) * GRASS_STRETCH);

        tufts.forEach(({ position, seed, gap }, instance) => {
            // Trodden short at the edge of the path, taller where nobody runs.
            const size = (0.5 + noise(seed * 41, 7) * 0.62) * (0.62 + 0.38 * ease((gap - 2.2) / 1.6));

            placement.position.set(...position);
            placement.rotation.set(0, seed * 97, 0);
            placement.scale.set(size, size * (0.7 + noise(seed * 43, 9) * 0.8), size);
            placement.updateMatrix();
            grass.setMatrixAt(instance, placement.matrix);
            grass.setColorAt(instance, tint.copy(fresh).lerp(dry, noise(seed * 47, 3) ** 2));
        });
        stones.forEach(({ position, seed }, instance) => {
            const size = 0.1 + noise(seed * 53, 1) ** 2 * 0.4;

            placement.position.set(position[0], position[1] + size * 0.12, position[2]);
            placement.rotation.set(seed * 11, seed * 71, seed * 5);
            placement.scale.set(size, size * 0.62, size * (0.7 + noise(seed * 59, 2) * 0.6));
            placement.updateMatrix();
            rocks.setMatrixAt(instance, placement.matrix);
            rocks.setColorAt(instance, tint.setScalar(0.65 + noise(seed * 61, 4) * 0.5));
        });

        // Empty, a mesh would still have three compile a shader of its own for it.
        stretch.add(...[grass, rocks].filter((mesh) => mesh.count > 0));
        group.add(stretch);
        stands.push({ object: stretch, centre: [x, z], radius: GRASS_STRETCH / 2 + reach, within: 41 });
    });

    return { group, stands };
}

/** Something small that grows or lies by the path. */
interface Rooted {
    position: Vec3;
    seed: number;
    /** Metres from the path. */
    gap: number;
}

/** A part of the scenery drawn in one go, which the scene hides when it is out of sight. */
export interface Stand {
    object: Object3D;
    /** Where it is on the ground, and how far its trees reach from there. */
    centre: [number, number];
    radius: number;
    /** How far it can be seen from at most, when that is less than what the fog allows. */
    within?: number;
}

/**
 * One cutout shared by the forest. Close up, six staggered fans of branches give the crown
 * depth as we run past it. Further back two crossed planes suffice.
 */
export function buildFirs(ground: Ground, clearings: Vec3[], detail: Detail, smoothed: boolean) {
    const find = ground.sideAt;
    const firs: Standing['firs'] = [];
    const span = ground.reach + TREE_CELL;
    const plots = new Map<string, { near: Fir[]; far: Fir[] }>();

    for (let x = ground.centre[0] - span; x < ground.centre[0] + span; x += TREE_CELL) {
        for (let z = ground.centre[2] - span; z < ground.centre[2] + span; z += TREE_CELL) {
            const [treeX, treeZ] = [x + noise(x, z) * TREE_CELL, z + noise(z, x) * TREE_CELL];
            const side = find(treeX, treeZ);
            const { gap } = side;
            const seed = noise(treeX * 1.7, treeZ * 1.3);
            // Where a full-grown fir would crowd the path, a young one may still grow.
            const young = gap < TREE_CLEARANCE || seed > density(treeX, treeZ, gap);

            if (gap < SAPLING.from || gap > (young ? SAPLING.to : EDGE.to - 8) || (young && noise(seed, 91) > 0.3)) {
                continue;
            }

            if (clearings.some((spot) => Math.hypot(spot[0] - treeX, spot[2] - treeZ) < (young ? 5 : 8))) {
                continue;
            }

            const key = `${Math.floor(treeX / PLOT)}:${Math.floor(treeZ / PLOT)}`;
            const plot = plots.get(key) ?? { near: [], far: [] };
            const cluster = gap < detail.modelledWithin ? plot.near : plot.far;

            cluster.push({
                position: [treeX, ground.heightAt(treeX, treeZ, side) - 0.2, treeZ],
                seed,
                young,
                distance: side.distance,
            });
            plots.set(key, plot);
        }
    }

    const crown = firPicture(detail.fineTextures ? 1 : 0.5);
    const map = new CanvasTexture(crown);

    map.colorSpace = SRGBColorSpace;

    const material = airy(
        new MeshBasicMaterial({
            map,
            alphaTest: 0.38,
            // Where solid edges are smoothed, the same samples smooth those of the cutouts.
            alphaToCoverage: smoothed,
            vertexColors: true,
            side: DoubleSide,
            toneMapped: false,
        }),
        FIR,
    );
    const [near, far] = [firCrown(true), firCrown(false)];
    const group = new Group();
    const stands: Stand[] = [];
    const placement = new Object3D();
    const tint = new Color();

    for (const [key, plot] of plots) {
        const [column, row] = key.split(':').map(Number);
        const stand = new Group();

        for (const plotted of [plot.near, plot.far]) {
            if (!plotted.length) {
                continue;
            }

            const mesh = new InstancedMesh(plotted === plot.near ? near : far, material, plotted.length);

            plotted.forEach(({ position, seed, young, distance }, instance) => {
                const kind = young
                    ? FIRS.length - 1
                    : Math.min(Math.floor(noise(seed * 3, 11) * FIRS.length * 1.15), FIRS.length - 1);
                const size = (0.8 + noise(seed * 31, seed * 57) * 0.7) * (young ? 0.45 + 0.3 * noise(seed, 93) : 1);
                const width = FIRS[kind].radius * 2.6 * size;
                const height = FIRS[kind].height * size * (0.9 + noise(seed * 13, 2) * 0.4);

                firs.push({ position, height, width, distance });
                placement.position.set(...position);
                placement.rotation.set((noise(seed, 3) - 0.5) * 0.08, seed * 61, (noise(seed, 4) - 0.5) * 0.08);
                placement.scale.set(width, height, width);
                placement.updateMatrix();
                mesh.setMatrixAt(instance, placement.matrix);
                const shade = 0.67 + noise(seed * 7, 5) * 0.6;
                mesh.setColorAt(instance, tint.setRGB(shade * (0.8 + noise(seed, 7) * 0.55), shade, shade));
            });

            stand.add(mesh);
        }

        group.add(stand);
        stands.push({ object: stand, centre: [(column + 0.5) * PLOT, (row + 0.5) * PLOT], radius: PLOT * 0.75 + 4 });
    }

    return { group, stands, firs, crown };
}

/** Undulating, overlapping skylines. Darker at the crest, fading into the colour of the mist at their feet. */
export function buildRidges(ground: Ground) {
    const steps = 384;
    const positions: number[] = [];
    const colors: number[] = [];
    const faces: number[] = [];

    for (let ring = 0; ring < 3; ring++) {
        const radius = ground.reach + 110 + ring * 155;
        const shade = 0.7 + ring * 0.09;

        for (let i = 0; i <= steps; i++) {
            const angle = (i / steps) * Math.PI * 2;
            const [x, z] = [Math.cos(angle), Math.sin(angle)];
            // The low, wooded hills of Brittany: long curves, with the tops of trees for an edge.
            const hill = drift(x * 3.4 + ring * 32, z * 3.4);
            const height = 15 + ring * 12 + hill * (22 + ring * 13) + noise(i % steps, ring) * 1.8;
            const index = positions.length / 3;

            // They start above the plain: below, the sky itself is the mist that hides their feet.
            for (const y of [10, height]) {
                positions.push(ground.centre[0] + x * radius, ground.plain + y, ground.centre[2] + z * radius);
            }
            colors.push(1, 1, 1, shade * 0.94, shade, shade * 1.04);

            if (i < steps) {
                faces.push(index, index + 2, index + 1, index + 1, index + 2, index + 3);
            }
        }
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    geometry.setIndex(faces);

    return new Mesh(geometry, airy(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), RIDGE));
}

/** Halos around things that shine, brighter than the scene's lighting alone would make them, drawn in one go. */
function glows(spots: Vec3[], size: number) {
    const halos = new InstancedMesh(
        new PlaneGeometry(size, size),
        airy(
            new MeshBasicMaterial({
                map: haloPicture(),
                transparent: true,
                blending: AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
            }),
            HALO,
        ),
        spots.length,
    );

    spots.forEach((spot, index) => halos.setMatrixAt(index, new Matrix4().makeTranslation(...spot)));

    return halos;
}

/** Sunlight coming down between the firs, along the first `until` metres of the path. */
export function buildShafts(path: RunnerPath, until: number) {
    const shafts = new InstancedMesh(
        new PlaneGeometry(1, 1),
        airy(
            new MeshBasicMaterial({
                transparent: true,
                opacity: 0.15,
                blending: AdditiveBlending,
                depthWrite: false,
                side: DoubleSide,
                toneMapped: false,
            }),
            SHAFT,
        ),
        Math.floor(until / SHAFT_EVERY),
    );

    for (let index = 0; index < shafts.count; index++) {
        const [x, y, z] = beside(path, (index + 1) * SHAFT_EVERY, (noise(index, 17) - 0.5) * 40, 2.4);

        shafts.setMatrixAt(index, new Matrix4().makeScale(0.8 + noise(index, 19) * 2, 17, 1).setPosition(x, y, z));
    }

    // The strips are laid out by the shader, where three's own bounds do not follow them.
    shafts.frustumCulled = false;

    return shafts;
}

/** A lamp among the props. One light serves them all, from the one the runner is nearest to. */
export interface Lamp {
    position: Vector3;
    power: number;
    range: number;
    /** How far along the path it hangs. */
    distance: number;
    /** Canvas it hangs under, which glows with it. */
    cloth?: MeshLambertMaterial;
}

export interface Arch {
    group: Group;
    outlines: Standing['outlines'];
    contacts: Spot[];
    /** Its string of bulbs, and the lamp they make together, for arches that are reached at night. */
    bulbs: MeshBasicMaterial | null;
    lamp: Lamp | null;
}

/** An arch, in metres: the radius of its curve and of its tube, and how high its legs go before they bend. */
export const ARCH = { radius: 3.7, tube: 0.55, leg: 1.7 };

/**
 * An inflatable arch across the path at `distance`, as at a real start line: guyed and weighted, a timing mat
 * under it and barriers leading up to it.
 */
export function buildArch(path: RunnerPath, distance: number, lit: boolean, skin: CanvasTexture): Arch {
    const { radius, tube, leg } = ARCH;
    const spine: Vector3[] = [new Vector3(radius, 0, 0), new Vector3(radius, leg * 0.5, 0)];

    for (let step = 0; step <= 14; step++) {
        const turn = (step / 14) * Math.PI;

        spine.push(new Vector3(Math.cos(turn) * radius, leg + Math.sin(turn) * radius, 0));
    }

    spine.push(new Vector3(-radius, leg * 0.5, 0), new Vector3(-radius, 0, 0));

    const body = new Mesh(
        new TubeGeometry(new CatmullRomCurve3(spine, false, 'catmullrom', 0.5), 72, tube, 16),
        airy(new MeshLambertMaterial({ map: skin, emissiveMap: skin, emissive: '#ffebe0', emissiveIntensity: 0.38 })),
    );
    const fittings: BufferGeometry[] = [
        part(new BoxGeometry(radius * 2 - 0.4, 0.03, 1.1), '#1b1b1f', new Matrix4().makeTranslation(0, 0.02, 0), false),
    ];

    for (const side of [-1, 1]) {
        // A weight at each foot, and two guy ropes from the shoulder down to their pegs.
        fittings.push(
            part(
                new CylinderGeometry(0.85, 0.95, 0.3, 14),
                '#26262b',
                new Matrix4().makeTranslation(side * radius, 0.15, 0),
                false,
            ),
        );

        for (const end of [-1, 1]) {
            fittings.push(
                strut(
                    [side * (radius + 0.2), leg + radius * 0.55, 0],
                    [side * (radius + 2.4), 0, end * 3],
                    0.018,
                    '#d8d2c4',
                ),
                part(
                    new CylinderGeometry(0.03, 0.02, 0.35, 5),
                    '#3a3a40',
                    new Matrix4().makeTranslation(side * (radius + 2.4), 0.12, end * 3),
                    false,
                ),
            );
        }

        for (let panel = 0; panel < 3; panel++) {
            fittings.push(
                barrier(
                    new Matrix4()
                        .makeTranslation(side * (radius - 0.55), 0, -2.3 - panel * 2.55)
                        .multiply(new Matrix4().makeRotationY(Math.PI / 2)),
                ),
            );
        }
    }

    const group = new Group();

    group.add(body, new Mesh(mergeGeometries(fittings), roundedMaterial()));

    let bulbs: MeshBasicMaterial | null = null;

    if (lit) {
        const hung = Array.from({ length: 19 }, (_, index): Vec3 => {
            const turn = (index / 18) * Math.PI;
            const reach = radius - tube - 0.1;

            return [Math.cos(turn) * reach, leg + Math.sin(turn) * reach, -0.3];
        });
        const string = glows(hung, 1.5);

        bulbs = string.material;
        group.add(string);
    }

    place(group, path, distance, 0);
    group.updateMatrixWorld();

    const outlines = [outline(group, distance, archOutline(radius, tube, leg))];
    const contacts: Spot[] = [];

    for (const side of [-1, 1]) {
        const { x, z } = group.localToWorld(new Vector3(side * radius, 0, 0));

        contacts.push({ x, z, radius: 1.7, strength: 0.75 });

        for (let panel = 0; panel < 3; panel++) {
            const [near, far] = [-1.1 - panel * 2.55, -3.5 - panel * 2.55];
            const across = side * (radius - 0.55);

            outlines.push(
                outline(group, distance, [
                    [across, 0.3, near],
                    [across, 1.05, near],
                    [across, 1.05, far],
                    [across, 0.3, far],
                ]),
            );
        }
    }

    const lamp = lit
        ? { position: group.localToWorld(new Vector3(0, 3.2, -2.4)), power: 40, range: 30, distance }
        : null;

    return { group, outlines, contacts, bulbs, lamp };
}

/** The outline of an arch seen from the front: up its outer side and back down its inner one. */
function archOutline(radius: number, tube: number, leg: number): Vec3[] {
    const side = (reach: number) => [
        [reach, 0, 0] as Vec3,
        ...Array.from({ length: 15 }, (_, step): Vec3 => {
            const turn = (step / 14) * Math.PI;

            return [Math.cos(turn) * reach, leg + Math.sin(turn) * reach, 0];
        }),
        [-reach, 0, 0] as Vec3,
    ];

    return [...side(radius + tube), ...side(radius - tube).reverse()];
}

/** A flat outline of an object, taken from its own axes to the ground it stands on. */
function outline(object: Object3D, distance: number, corners: Vec3[]): Standing['outlines'][number] {
    return {
        distance,
        corners: corners.map(([across, height, along]) => {
            const { x, z } = object.localToWorld(new Vector3(across, height, along));

            return [x, height, z];
        }),
    };
}

/** A race named on the flag that flies its colour. */
export interface RaceFlag {
    name: string;
    color: string;
    /** Address of the race's logo, printed at the head of its flag when it has one. */
    logo: string | null;
}

/** What stands beside the path a few metres past a stop, for the runner to look at while the stage holds. */
export function buildProp(
    kind: StageProp,
    path: RunnerPath,
    stop: number,
    flags: RaceFlag[],
    emblems: (HTMLImageElement | null)[],
) {
    const group = new Group();
    const clearings: Vec3[] = [];
    const lights: MeshBasicMaterial[] = [];
    const lamps: Lamp[] = [];
    const standing: Standing = { firs: [], outlines: [], contacts: [], lamps: [] };
    const material = roundedMaterial();

    if (kind === 'flags') {
        const flown = flags.length > 0 ? flags : [{ name: '', color: PALETTE.brand, logo: null }];

        flown.slice(0, 10).forEach((flag, index) => {
            const feather = featherFlag(flag, emblems[index] ?? null, material);

            place(feather, path, stop + 8 + index * 2.7, index % 2 === 0 ? 2.9 : -2.9);
            // Each is planted a little differently, as by hand.
            feather.rotation.y += (noise(index, 5) - 0.5) * 0.5;
            feather.rotation.z = (noise(index, 6) - 0.5) * 0.06;
            feather.updateMatrixWorld();
            group.add(feather);
            standing.outlines.push(
                outline(feather, stop + 8 + index * 2.7, [
                    ...SAIL.map(([height, from]): Vec3 => [from, height, 0]),
                    ...SAIL.map(([height, , to]): Vec3 => [to, height, 0]).reverse(),
                ]),
            );
            standing.contacts.push({ x: feather.position.x, z: feather.position.z, radius: 0.5, strength: 0.7 });
        });
    }

    if (kind === 'lanterns') {
        const count = 8;
        const lantern = new Object3D();
        const bodies = new InstancedMesh(lanternFrame(), material, count);
        const flames = new InstancedMesh(
            new CylinderGeometry(0.075, 0.085, 0.26, 10).translate(0, 1.32, 0),
            airy(new MeshBasicMaterial({ color: '#ffe0a0', toneMapped: false })),
            count,
        );
        const lit: Vec3[] = [];

        for (let index = 0; index < count; index++) {
            const side = index % 2 === 0 ? -1 : 1;

            // The nearest stands on the left: on the right it would hide behind the page's rail of stages.
            place(lantern, path, stop + 6.5 + index * 3.1, side * 2.75);
            lantern.rotation.y += (side > 0 ? Math.PI : 0) + (noise(index, 8) - 0.5) * 0.4;
            lantern.updateMatrix();
            bodies.setMatrixAt(index, lantern.matrix);
            flames.setMatrixAt(index, lantern.matrix);

            const { x, y, z } = lantern.position;

            lit.push([x, y + 1.32, z]);
            standing.lamps.push({ x, z, radius: 4.6, strength: 0.9 });
            standing.contacts.push({ x, z, radius: 0.4, strength: 0.6 });
        }

        const halos = glows(lit, 3.4);

        lights.push(halos.material);
        group.add(bodies, flames, halos);
    }

    if (kind === 'refreshments') {
        const { stand: table, canopy } = refreshmentStand(material);

        stand(table, path, stop, 14, 4.3, 4.4);

        // A lamp hung under the canopy: the stand is reached at dusk.
        const halo = glows([[0, 2.0, -0.4]], 2.6);

        table.add(halo);
        table.updateMatrixWorld();
        lamps.push({
            position: table.localToWorld(new Vector3(0.2, 1.95, -0.2)),
            power: 9,
            range: 13,
            distance: stop + 14,
            cloth: canopy,
        });
        lights.push(halo.material);
        standing.contacts.push({ x: table.position.x, z: table.position.z, radius: 3, strength: 0.5 });
        clearings.push([table.position.x, table.position.y, table.position.z]);
        group.add(table);
    }

    return { group, clearings, lights, lamps, standing };
}

/** Stands an object on the path's level at `distance`, `lateral` metres to its right, facing the way the runners go. */
function place(object: Object3D, path: RunnerPath, distance: number, lateral: number) {
    const [forwardX, forwardZ] = forwardAt(path, distance);

    object.position.set(...beside(path, distance, lateral));
    object.position.y = pointAt(path, distance)[1];
    object.rotation.y = Math.atan2(forwardX, forwardZ);
}

/**
 * Stands an object where the runner stopped at `stop` is looking: `ahead` metres into the view and `right` of its
 * middle, pushed further out if a bend would put it less than `clearance` metres from the path.
 */
function stand(object: Object3D, path: RunnerPath, stop: number, ahead: number, right: number, clearance: number) {
    const find = pathFinder(path);
    const [eyeX, , eyeZ] = pointAt(path, stop);
    const [targetX, , targetZ] = pointAt(path, stop + 14);
    const reach = Math.hypot(targetX - eyeX, targetZ - eyeZ) || 1;
    const [lookX, lookZ] = [(targetX - eyeX) / reach, (targetZ - eyeZ) / reach];
    let [x, z] = [0, 0];

    for (let out = right; out < right + 8; out += 0.5) {
        [x, z] = [eyeX + lookX * ahead - lookZ * out, eyeZ + lookZ * ahead + lookX * out];

        if (find(x, z).gap >= clearance) {
            break;
        }
    }

    object.position.set(x, find(x, z).height, z);
    object.rotation.y = Math.atan2(lookX, lookZ);
}

interface Fir {
    position: Vec3;
    seed: number;
    young: boolean;
    /** How far along the path it stands. */
    distance: number;
}

const FIRS = [
    { radius: 2.1, height: 12 },
    { radius: 1.5, height: 9 },
    { radius: 1.4, height: 5 },
];
const PLOT = 56;

/** Both shapes use the same picture. Near the track each half is turned and shaded separately. */
function firCrown(close: boolean) {
    const positions: number[] = [];
    /** Which way the fan runs, where a normal would be: the shader tells from it when the fan is seen edge on. */
    const runs: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const faces: number[] = [];
    const fans = close ? 6 : 2;

    for (let fan = 0; fan < fans; fan++) {
        const angle = close ? (fan * Math.PI) / 3 + noise(fan, 12) * 0.28 : (fan * Math.PI) / 2;
        const height = close ? 0.89 + 0.11 * noise(fan, 45) : 1;
        const width = close ? 0.82 + 0.18 * noise(fan, 6) : 1;
        const index = positions.length / 3;
        const side = fan % 2 === 0 ? 1 : -1;
        const shade = close ? 0.75 + noise(fan, 17) * 0.5 : 1;

        for (const y of [0, 1]) {
            for (const edge of [close ? 0 : -0.5, 0.5]) {
                const offset = edge * width;
                const tone = shade * (y ? 1.35 : 0.65);

                positions.push(Math.cos(angle) * offset, y * height, Math.sin(angle) * offset);
                runs.push(Math.cos(angle), 0, Math.sin(angle));
                uvs.push(0.5 + side * edge, y);
                colors.push(tone, tone, tone);
            }
        }

        faces.push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(runs), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(faces);

    return geometry;
}

/** A feather flag's cloth, row by row from its foot up: the height, then where it leaves the pole and where it ends. */
const SAIL: [number, number, number][] = [
    [0.95, 0.02, 0.78],
    [1.45, 0.02, 0.82],
    [1.95, 0.02, 0.85],
    [2.4, 0.02, 0.88],
    [2.8, 0.03, 0.9],
    [3.15, 0.055, 0.9],
    [3.45, 0.095, 0.885],
    [3.7, 0.16, 0.85],
    [3.88, 0.24, 0.8],
    [4.0, 0.33, 0.73],
    [4.07, 0.43, 0.64],
];

/** A feather flag in a race's colour, its name down the cloth, on a pole that bends under it. */
function featherFlag(flag: RaceFlag, emblem: HTMLImageElement | null, material: Material) {
    const pole = new CatmullRomCurve3([
        new Vector3(0, 0, 0),
        new Vector3(0, 2.4, 0),
        new Vector3(0.1, 3.5, 0),
        new Vector3(0.36, 4.05, 0),
        new Vector3(0.62, 4.12, 0),
    ]);
    const sail = new PlaneGeometry(1, 1, 6, SAIL.length - 1);
    const [position, uv] = [sail.getAttribute('position'), sail.getAttribute('uv')];

    for (let index = 0; index < position.count; index++) {
        const [height, from, to] = SAIL[Math.round(uv.getY(index) * (SAIL.length - 1))];
        const across = from + (to - from) * uv.getX(index);

        position.setXYZ(index, across, height, 0);
        // Mirrored, so the name reads the right way round from where the runners come.
        uv.setXY(index, 1 - across / 0.95, (height - 0.95) / 3.2);
    }

    const group = new Group();
    const print = flagCloth(flag, emblem);

    group.add(
        new Mesh(
            mergeGeometries([
                part(new TubeGeometry(pole, 14, 0.022, 6), '#c9c9cc', undefined, false),
                part(
                    new CylinderGeometry(0.2, 0.24, 0.05, 12),
                    '#26262b',
                    new Matrix4().makeTranslation(0, 0.025, 0),
                    false,
                ),
            ]),
            material,
        ),
        new Mesh(
            sail,
            airy(
                new MeshLambertMaterial({
                    map: print,
                    emissiveMap: print,
                    emissive: '#ffffff',
                    emissiveIntensity: 0.22,
                    side: DoubleSide,
                }),
                CLOTH,
            ),
        ),
    );

    return group;
}

/** A storm lantern hanging from a crook on a wooden stake. */
function lanternFrame() {
    const parts = [
        part(new CylinderGeometry(0.035, 0.05, 1.75, 6), '#4a3a2a', new Matrix4().makeTranslation(0, 0.875, 0), false),
        strut([0, 1.72, 0], [0.3, 1.8, 0], 0.014, '#2b2b30'),
        strut([0.3, 1.8, 0], [0.3, 1.58, 0], 0.008, '#2b2b30'),
        part(new CylinderGeometry(0.03, 0.11, 0.09, 10), '#2b2b30', new Matrix4().makeTranslation(0.3, 1.53, 0), false),
        part(
            new CylinderGeometry(0.12, 0.12, 0.035, 10),
            '#2b2b30',
            new Matrix4().makeTranslation(0.3, 1.47, 0),
            false,
        ),
        part(new CylinderGeometry(0.12, 0.1, 0.05, 10), '#2b2b30', new Matrix4().makeTranslation(0.3, 1.16, 0), false),
    ];

    for (let cage = 0; cage < 4; cage++) {
        const turn = (cage / 4) * Math.PI * 2 + Math.PI / 4;
        const [x, z] = [0.3 + Math.cos(turn) * 0.105, Math.sin(turn) * 0.105];

        parts.push(strut([x, 1.18, z], [x, 1.46, z], 0.007, '#2b2b30'));
    }

    return mergeGeometries(parts).translate(-0.3, 0, 0);
}

/** A canopy over a trestle table of cups, water and oranges, with its sign: a refreshment point. */
function refreshmentStand(material: Material) {
    const [half, eave, peak] = [1.7, 2.25, 3.25];
    const canvas: BufferGeometry[] = [
        part(
            new ConeGeometry(half * 1.5, peak - eave, 4, 1, true),
            PALETTE.canvas,
            new Matrix4().makeTranslation(0, (peak + eave) / 2, 0).multiply(new Matrix4().makeRotationY(Math.PI / 4)),
            false,
        ),
    ];
    const parts: BufferGeometry[] = [
        // The table, its cloth down to the grass on the side the runners pass.
        part(new BoxGeometry(0.85, 0.05, 2.7), '#e9e4d8', new Matrix4().makeTranslation(0.95, 0.82, 0), false),
        part(new BoxGeometry(0.02, 0.8, 2.7), PALETTE.brand, new Matrix4().makeTranslation(1.37, 0.42, 0), false),
        // Water: two urns with their taps, and packs of bottles under the table.
        part(
            new CylinderGeometry(0.17, 0.17, 0.42, 14),
            '#3f78c9',
            new Matrix4().makeTranslation(0.8, 1.06, -1.0),
            false,
        ),
        part(
            new CylinderGeometry(0.17, 0.17, 0.42, 14),
            '#3f78c9',
            new Matrix4().makeTranslation(0.8, 1.06, -0.55),
            false,
        ),
        part(
            new CylinderGeometry(0.18, 0.18, 0.04, 14),
            '#e9e4d8',
            new Matrix4().makeTranslation(0.8, 1.29, -1.0),
            false,
        ),
        part(
            new CylinderGeometry(0.18, 0.18, 0.04, 14),
            '#e9e4d8',
            new Matrix4().makeTranslation(0.8, 1.29, -0.55),
            false,
        ),
        part(new BoxGeometry(0.5, 0.3, 0.75), '#9fc3e6', new Matrix4().makeTranslation(0.75, 0.15, 0.6), false),
        part(new BoxGeometry(0.5, 0.3, 0.75), '#9fc3e6', new Matrix4().makeTranslation(0.75, 0.15, -0.3), false),
        // A crate of oranges and a bin for the cups.
        part(new BoxGeometry(0.5, 0.12, 0.42), '#8a6a44', new Matrix4().makeTranslation(0.9, 0.91, 1.0), false),
        part(
            new CylinderGeometry(0.26, 0.21, 0.62, 12, 1, true),
            '#2f3338',
            new Matrix4().makeTranslation(1.2, 0.31, -2.2),
            false,
        ),
    ];

    for (const [x, z] of [
        [-half, -half],
        [half, -half],
        [-half, half],
        [half, half],
    ]) {
        parts.push(
            strut([x, 0, z], [x, eave, z], 0.028, '#d9d9dc'),
            strut([x, eave, z], [0, peak - 0.05, 0], 0.016, '#d9d9dc'),
        );
    }

    for (const [from, to] of [
        [
            [-half, -half],
            [half, -half],
        ],
        [
            [half, -half],
            [half, half],
        ],
        [
            [half, half],
            [-half, half],
        ],
        [
            [-half, half],
            [-half, -half],
        ],
    ]) {
        parts.push(strut([from[0], eave, from[1]], [to[0], eave, to[1]], 0.02, '#d9d9dc'));
        canvas.push(
            // The valance that hangs from the eave on each side.
            part(
                new BoxGeometry(Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]) + 0.04, 0.34, 0.02),
                PALETTE.canvas,
                new Matrix4()
                    .makeTranslation((from[0] + to[0]) / 2, eave - 0.14, (from[1] + to[1]) / 2)
                    .multiply(new Matrix4().makeRotationY(from[0] === to[0] ? Math.PI / 2 : 0)),
                false,
            ),
        );
    }

    for (const [x, z] of [
        [0.6, -1.25],
        [1.3, -1.25],
        [0.6, 1.25],
        [1.3, 1.25],
    ]) {
        parts.push(strut([x, 0, z], [x, 0.8, z], 0.02, '#8d9299'));
    }

    for (let cup = 0; cup < 21; cup++) {
        parts.push(
            part(
                new CylinderGeometry(0.038, 0.028, 0.095, 8),
                '#f4f1ea',
                new Matrix4().makeTranslation(0.72 + (cup % 3) * 0.2, 0.895, -0.2 + Math.floor(cup / 3) * 0.13),
                false,
            ),
        );
    }

    for (let orange = 0; orange < 9; orange++) {
        parts.push(
            part(
                new IcosahedronGeometry(0.055, 0),
                '#e8862a',
                new Matrix4().makeTranslation(0.76 + (orange % 3) * 0.14, 0.99, 0.87 + Math.floor(orange / 3) * 0.13),
                false,
            ),
        );
    }

    const group = new Group();
    // The back wall, away from the path, and the sign over the side the runners come from.
    const wall = new Mesh(
        new PlaneGeometry(half * 2, eave - 0.3),
        airy(new MeshLambertMaterial({ color: '#7a1512', side: DoubleSide })),
    );
    const sign = new Mesh(
        new PlaneGeometry(half * 2, 0.5),
        airy(
            new MeshLambertMaterial({
                map: lettering('Ravitaillement', PALETTE.brand, PALETTE.paper),
                side: DoubleSide,
                emissive: '#ffffff',
                emissiveIntensity: 0.45,
            }),
        ),
    );

    const roof = mergeGeometries(canvas);
    const [heights, tones] = [roof.getAttribute('position'), roof.getAttribute('color')];

    for (let index = 0; index < heights.count; index++) {
        const shade = 1 - 0.6 * ease((heights.getY(index) - eave) / (peak - eave));

        tones.setXYZ(index, tones.getX(index) * shade, tones.getY(index) * shade, tones.getZ(index) * shade);
    }

    const canopy = airy(
        new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive: PALETTE.bulb, emissiveIntensity: 0 }),
    );

    sign.material.emissiveMap = sign.material.map;
    wall.position.set(-half, (eave - 0.3) / 2 + 0.3, 0);
    wall.rotation.y = Math.PI / 2;
    sign.position.set(0, eave - 0.16, -half - 0.03);
    sign.rotation.y = Math.PI;
    group.add(new Mesh(mergeGeometries(parts), material), new Mesh(roof, canopy), wall, sign);

    return { stand: group, canopy };
}

/** A crowd barrier, two and a half metres of it, with a banner in the event's red across its bars. */
function barrier(matrix: Matrix4) {
    const [length, height, metal] = [2.4, 1.05, '#9aa0a8'];
    const parts = [
        strut([-length / 2, 0.12, 0], [-length / 2, height, 0], 0.02, metal),
        strut([length / 2, 0.12, 0], [length / 2, height, 0], 0.02, metal),
        strut([-length / 2, height, 0], [length / 2, height, 0], 0.02, metal),
        strut([-length / 2, 0.2, 0], [length / 2, 0.2, 0], 0.02, metal),
        strut([-length / 2, 0.02, -0.3], [-length / 2, 0.14, 0.3], 0.018, metal),
        strut([length / 2, 0.02, -0.3], [length / 2, 0.14, 0.3], 0.018, metal),
        part(
            new BoxGeometry(length - 0.2, 0.55, 0.015),
            PALETTE.brand,
            new Matrix4().makeTranslation(0, 0.62, 0.02),
            false,
        ),
    ];

    for (let bar = 1; bar < 9; bar++) {
        const x = -length / 2 + (bar * length) / 9;

        parts.push(strut([x, 0.2, 0], [x, height, 0], 0.009, metal));
    }

    return mergeGeometries(parts).applyMatrix4(matrix);
}

/** A rod from one point to another, for everything made of poles, bars and ropes. */
function strut(from: Vec3, to: Vec3, radius: number, color: ColorRepresentation) {
    const [start, end] = [new Vector3(...from), new Vector3(...to)];
    const along = end.clone().sub(start);

    return part(
        new CylinderGeometry(radius, radius, along.length(), 5, 1, true),
        color,
        new Matrix4().compose(
            start.clone().add(end).multiplyScalar(0.5),
            new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()),
            new Vector3(1, 1, 1),
        ),
        false,
    );
}

/** Pixels of an arch's skin per metre, along the arch and around its tube, and the printed logo's height in metres. */
const SKIN = { along: 136, around: 74 };
const LOGO_HEIGHT = 1.14;

/** The material of what is manufactured: coloured per vertex like the rest, but rounded where it is round. */
function roundedMaterial() {
    return airy(new MeshLambertMaterial({ vertexColors: true }));
}

/** The skin of an inflatable arch: the event's red, sewn in panels, its name and its logo printed along it. */
export function archSkin(logo: HTMLImageElement | null) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = 2048;
    canvas.height = 256;

    if (context) {
        const fabric = context.createLinearGradient(0, 0, 0, canvas.height);

        fabric.addColorStop(0.25, '#570709');
        fabric.addColorStop(0.44, '#cc1916');
        fabric.addColorStop(0.54, '#b00c0f');
        fabric.addColorStop(0.75, '#5e0606');
        context.fillStyle = fabric;
        context.fillRect(0, 0, canvas.width, canvas.height);

        for (let seam = 0; seam <= 16; seam++) {
            context.fillStyle = 'rgba(0, 0, 0, 0.32)';
            context.fillRect((seam * canvas.width) / 16 - 2, 0, 4, canvas.height);
            context.fillStyle = 'rgba(255, 255, 255, 0.08)';
            context.fillRect((seam * canvas.width) / 16 + 3, 0, 5, canvas.height);
        }

        context.fillStyle = PALETTE.paper;
        context.textAlign = 'center';
        context.textBaseline = 'middle';

        // The event's name up both sides.
        context.font = '800 90px "Barlow Condensed", "Arial Narrow", sans-serif';

        for (const along of [0.275, 0.725]) {
            context.fillText('LA PERDRILAISE', canvas.width * along, canvas.height * 0.51, canvas.width * 0.32);
        }

        if (logo) {
            // The skin is stretched more along the arch than around it: the logo is drawn wide to come out true.
            const [width, height] = [
                (LOGO_HEIGHT * SKIN.along * logo.naturalWidth) / logo.naturalHeight,
                LOGO_HEIGHT * SKIN.around,
            ];
            // At the crown, where the arch runs level and the logo stands upright.
            const [x, y] = [canvas.width / 2 - width / 2, canvas.height / 2 - height / 2];

            context.fillStyle = '#ffffff';
            context.beginPath();
            context.rect(x - 12, y - 5, width + 24, height + 10);
            context.fill();
            context.drawImage(logo, x, y, width, height);
        }
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

/** The cloth of a feather flag: the race's colour, its logo at the head, its name running up it, a band at the foot. */
function flagCloth(flag: RaceFlag, emblem: HTMLImageElement | null) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const ink = readableOn(flag.color);

    canvas.width = 160;
    canvas.height = 512;

    if (context) {
        context.fillStyle = flag.color;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = ink;
        context.globalAlpha = 0.9;
        context.fillRect(0, canvas.height - 34, canvas.width, 12);
        context.globalAlpha = 1;

        if (emblem) {
            // Where the cloth is widest, on a white patch: the logos are drawn for a white ground.
            const width = canvas.width * 0.62;
            const height = (width * emblem.naturalHeight) / emblem.naturalWidth;
            const [x, y] = [canvas.width * 0.44 - width / 2, canvas.height * 0.31 - height / 2];

            context.fillStyle = '#ffffff';
            context.beginPath();
            context.rect(x - 5, y - 5, width + 10, height + 10);
            context.fill();
            context.drawImage(emblem, x, y, width, height);
        }

        // The name runs up the cloth, below the logo when there is one.
        context.fillStyle = ink;
        context.translate(canvas.width * 0.42, canvas.height * (emblem ? 0.7 : 0.52));
        context.rotate(-Math.PI / 2);
        context.font = `800 ${emblem ? 64 : 78}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(flag.name.toUpperCase(), 0, 0, canvas.height * (emblem ? 0.42 : 0.7));
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

/** A word painted on a board or a banner, in the site's display face once it has loaded. */
function lettering(label: string, background: string, color: string) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = 1024;
    canvas.height = label.length > 10 ? 160 : 256;

    if (context) {
        context.fillStyle = background;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = color;
        context.font = `800 ${canvas.height * 0.7}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(label.toUpperCase(), canvas.width / 2, canvas.height * 0.54, canvas.width - 80);
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

/**
 * A geometry painted one colour, ready to merge with others. Cut into flat facets unless `faceted` is off, which
 * keeps the roundness of what is round.
 */
function part(geometry: BufferGeometry, color: ColorRepresentation, matrix?: Matrix4, faceted = true) {
    const loose = geometry.index ? geometry.toNonIndexed() : geometry;

    if (matrix) {
        loose.applyMatrix4(matrix);
    }

    loose.deleteAttribute('uv');

    if (faceted) {
        loose.computeVertexNormals();
    }

    const { r, g, b } = new Color(color);
    const count = loose.getAttribute('position').count;
    const colors = new Float32Array(count * 3);

    for (let index = 0; index < count; index++) {
        colors.set([r, g, b], index * 3);
    }

    return loose.setAttribute('color', new BufferAttribute(colors, 3));
}

/** Firs gather in clumps, thickest a little way off the path, and thin out far from it. */
function density(x: number, z: number, gap: number) {
    const clump = 0.5 + 0.5 * Math.sin(x * 0.043 + 0.7) * Math.sin(z * 0.051 + 1.9);

    return (gap < 12 ? 0.5 : gap < 45 ? 0.85 : gap < 75 ? 0.6 : 0.35) * (0.35 + 0.65 * clump);
}

/** The colour of the soil at a place: moss, grass, bare earth worn beside the path, needles under the firs. */
function soil(target: Color, x: number, z: number, gap: number) {
    const moss = drift(x / 17, z / 17);
    const litter = drift(x / 7 + 40, z / 7 - 12);

    target.set(PALETTE.grass[0]).lerp(EARTH.moss, moss * 0.8);
    target.lerp(EARTH.litter, ease((litter - 0.45) / 0.3) * ease((gap - 5) / 8) * 0.75);
    target.lerp(EARTH.earth, (1 - ease((gap - 1.6) / 2.6)) * 0.7);

    return target.lerp(EARTH.plain, ease((gap - EDGE.from) / (EDGE.to - EDGE.from)));
}

/** Noise that changes smoothly from place to place, between 0 and 1: two octaves of it. */
function drift(x: number, z: number) {
    const smooth = (u: number, v: number) => {
        const [cellX, cellZ] = [Math.floor(u), Math.floor(v)];
        const [fx, fz] = [ease(u - cellX), ease(v - cellZ)];
        const top = noise(cellX, cellZ) + (noise(cellX + 1, cellZ) - noise(cellX, cellZ)) * fx;
        const bottom = noise(cellX, cellZ + 1) + (noise(cellX + 1, cellZ + 1) - noise(cellX, cellZ + 1)) * fx;

        return top + (bottom - top) * fz;
    };

    return smooth(x, z) * 0.65 + smooth(x * 2.7 + 5, z * 2.7 + 3) * 0.35;
}

/** A wisp of grass. The roots start below ground so they stay planted on slopes. */
function tuft() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(63);

    canvas.width = 256;
    canvas.height = 128;

    if (context) {
        for (let blade = 0; blade < 95; blade++) {
            const x = 74 + next() * 108;
            const lean = (x - 128) * 1.05 + (next() - 0.5) * 60;
            const tip = 6 + next() * 54 + Math.abs(x - 128) * 0.85;

            context.fillStyle = next() < 0.1 ? '#fff1be' : next() < 0.5 ? '#d2d2c8' : '#f5f5eb';
            context.beginPath();
            context.moveTo(x, 128);
            context.quadraticCurveTo(x + lean * 0.25, tip + 10, x + lean, tip);
            context.quadraticCurveTo(x + lean * 0.25 + 2.5, tip + 10, x + 4, 128);
            context.fill();
        }
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;

    // Three outward faces share upward normals. A double-sided plane flips its normal on the back,
    // leaving half the grass black in the headlamp.
    const front = new PlaneGeometry(1.18, 0.49).translate(0, 0.115, 0.035);
    const geometry = mergeGeometries([
        front,
        front.clone().rotateY((2 * Math.PI) / 3),
        front.clone().rotateY((-2 * Math.PI) / 3),
    ]);
    const normal = geometry.getAttribute('normal');
    const colors: number[] = [];

    for (let index = 0; index < normal.count; index++) {
        const shade = geometry.getAttribute('uv').getY(index) ? 1.35 : 0.3;

        colors.push(shade, shade, shade);
        normal.setXYZ(index, 0, 1, 0);
    }
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));

    const material = airy(
        new MeshLambertMaterial({ map: texture, alphaTest: 0.32, vertexColors: true }),
        SHADED,
        GRASS,
    );

    return { geometry, material };
}

/** A stone: a ball knocked out of round, smooth enough to look worn. */
function stone() {
    const geometry = mergeVertices(new IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal'));
    const position = geometry.getAttribute('position');

    for (let index = 0; index < position.count; index++) {
        const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)];
        const dent = 0.78 + noise(Math.round(x * 5) + Math.round(y * 5) * 3, Math.round(z * 5)) * 0.4;

        position.setXYZ(index, x * dent, y * dent, z * dent);
    }

    geometry.computeVertexNormals();

    return geometry;
}

function hills(x: number, z: number) {
    return (
        HILL_HEIGHT *
        (0.6 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.038 - 0.4) + 0.4 * Math.sin((x + z) * 0.083 + 2))
    );
}

/** A repeatable number between 0 and 1 for a place: the same scenery on every visit. */
function noise(x: number, z: number) {
    const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;

    return value - Math.floor(value);
}
