import {
    AdditiveBlending,
    DoubleSide,
    Sprite,
    SpriteMaterial,
    BoxGeometry,
    CatmullRomCurve3,
    Quaternion,
    RepeatWrapping,
    Shape,
    ShapeGeometry,
    TubeGeometry,
    Vector3,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    CircleGeometry,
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
    PointLight,
    SRGBColorSpace,
} from 'three';
import type { ColorRepresentation, Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { readableOn } from '../colors';
import { ease } from './timeline';
import { beside, forwardAt, pathFinder, pointAt } from './path';
import type { PathSide, RunnerPath, Vec3 } from './path';

/** What stands beside the path at a stop. */
export type StageProp = 'flags' | 'lanterns' | 'refreshments';

export const PALETTE = {
    brand: '#9c0e0e',
    brandBright: '#ff5a4d',
    paper: '#f6f3ee',
    ink: '#0d0d0f',
    grass: ['#4a6340', '#46603c', '#374a31'],
    plain: '#3a4e35',
    track: ['#a08c72', '#94816a'],
    trunk: '#241c17',
    fir: ['#173326', '#1c3d2c', '#234a34'],
    ridge: '#1b2729',
    canvas: '#d6cfc1',
    bulb: '#ffcf87',
};

const SOIL = {
    moss: new Color('#63803f'),
    litter: new Color('#5b4a36'),
    earth: new Color('#5a4c3a'),
    plain: new Color(PALETTE.plain),
};

const TRACK_HALF_WIDTH = 2.2;
/** The ground is level with the path this far from it, rolls freely past the second distance. */
const LEVEL = { until: 7.5, free: 34 };
/** The modelled ground sinks into the plain between these distances from the path. */
const EDGE = { from: 85, to: 115 };
const HILL_HEIGHT = 3.5;
const PLAIN_DEPTH = 5;
const GROUND_CELL = 3;
/** Metres of ground one tile of the soil texture covers, and metres of path one tile of gravel. */
const SOIL_TILE = 5;
const TRACK_TILE = 9;
/** Grass grows this far either side of the path, and is laid in stretches of path this long. */
const GRASS_STRETCH = 36;
const TREE_CELL = 5;
/** No tree closer to the path than this, so props and the runner have room. */
const TREE_CLEARANCE = 6.2;

/** How much is modelled, to suit the device: what a computer draws without effort would stall a modest phone. */
export interface Detail {
    /** Firs closer to the path than this are modelled; beyond, a picture does. */
    modelledWithin: number;
    /** A tuft of grass every so many metres, as far as this either side of the path. */
    grassEvery: number;
    grassReach: number;
    /** Whether the ground's grain also catches the light, which costs a little on every pixel of it. */
    relief: boolean;
}

export const DETAIL: Record<'full' | 'light', Detail> = {
    full: { modelledWithin: 21, grassEvery: 0.7, grassReach: 13, relief: true },
    light: { modelledWithin: 13, grassEvery: 1.05, grassReach: 8, relief: false },
};

export interface Ground {
    mesh: Mesh;
    /** Height of the ground at a point of the scene. */
    heightAt: (x: number, z: number) => number;
    /** Height of the plain the scenery stands on, far from the path. */
    plain: number;
    /** A point the scenery is roughly centred on, and how far it reaches from there. */
    centre: Vec3;
    reach: number;
}

export function buildGround(path: RunnerPath, detail: Detail): Ground {
    const find = pathFinder(path);
    const xs = path.points.map((point) => point[0]);
    const zs = path.points.map((point) => point[2]);
    const mean = path.points.reduce((sum, point) => sum + point[1], 0) / path.points.length;
    const plain = mean - PLAIN_DEPTH;

    const heightFor = (x: number, z: number, side: PathSide) => {
        const rolling = mean + hills(x, z);
        const nearPath =
            side.height + (rolling - side.height) * ease((side.gap - LEVEL.until) / (LEVEL.free - LEVEL.until));

        return nearPath + (plain - nearPath) * ease((side.gap - EDGE.from) / (EDGE.to - EDGE.from));
    };

    const [minX, minZ] = [Math.min(...xs) - EDGE.to - GROUND_CELL, Math.min(...zs) - EDGE.to - GROUND_CELL];
    const columns = Math.ceil((Math.max(...xs) + EDGE.to - minX) / GROUND_CELL) + 1;
    const rows = Math.ceil((Math.max(...zs) + EDGE.to - minZ) / GROUND_CELL) + 1;
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const gaps: number[] = [];
    const tone = new Color();

    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            const [gridX, gridZ] = [minX + column * GROUND_CELL, minZ + row * GROUND_CELL];
            const loose = find(gridX, gridZ).gap > LEVEL.until + GROUND_CELL;
            // Away from the path the grid is shaken, so the ground doesn't show its squares.
            const x = gridX + (loose ? (noise(gridX, gridZ) - 0.5) * GROUND_CELL * 0.6 : 0);
            const z = gridZ + (loose ? (noise(gridZ, gridX) - 0.5) * GROUND_CELL * 0.6 : 0);
            const side = find(x, z);
            // Small bumps everywhere but on the path, so light catches the ground unevenly.
            const bumps = ease((side.gap - 2.5) / 4) * (drift(x / 3.1, z / 3.1) - 0.5) * 0.5;

            soil(tone, x, z, side.gap);
            positions.push(x, heightFor(x, z, side) + bumps, z);
            colors.push(tone.r, tone.g, tone.b);
            uvs.push(x / SOIL_TILE, z / SOIL_TILE);
            gaps.push(side.gap);
        }
    }

    const faces: number[] = [];

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const corner = row * (columns + 1) + column;
            const [right, below, across] = [corner + 1, corner + columns + 1, corner + columns + 2];

            if (Math.min(gaps[corner], gaps[right], gaps[below], gaps[across]) > EDGE.to) {
                continue;
            }

            if ((row + column) % 2 === 0) {
                faces.push(corner, below, right, right, below, across);
            } else {
                faces.push(corner, below, across, corner, across, right);
            }
        }
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();

    const grain = soilTexture();
    const centre: Vec3 = [(Math.min(...xs) + Math.max(...xs)) / 2, plain, (Math.min(...zs) + Math.max(...zs)) / 2];

    return {
        mesh: new Mesh(
            geometry,
            new MeshLambertMaterial({
                vertexColors: true,
                map: grain,
                bumpMap: detail.relief ? grain : null,
                bumpScale: 1.2,
            }),
        ),
        heightAt: (x, z) => heightFor(x, z, find(x, z)),
        plain,
        centre,
        reach: Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + EDGE.to,
    };
}

/** The plain the modelled ground sits on, out to the horizon, in the same soil. */
export function buildPlain(ground: Ground) {
    const disc = new CircleGeometry(2600, 20).rotateX(-Math.PI / 2);
    const count = disc.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const { r, g, b } = new Color(PALETTE.plain);

    for (let index = 0; index < count; index++) {
        colors.set([r, g, b], index * 3);
        uvs.set(
            [
                disc.getAttribute('position').getX(index) / SOIL_TILE,
                disc.getAttribute('position').getZ(index) / SOIL_TILE,
            ],
            index * 2,
        );
    }

    disc.setAttribute('color', new BufferAttribute(colors, 3));
    disc.setAttribute('uv', new BufferAttribute(uvs, 2));

    const mesh = new Mesh(disc, ground.mesh.material);

    mesh.position.set(ground.centre[0], ground.plain - 0.3, ground.centre[2]);

    return mesh;
}

/** The path: gravel with two worn ruts, its ragged edges melting into the ground, and a white line at each end. */
export function buildTrack(path: RunnerPath) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const faces: number[] = [];
    const last = path.points.length - 1;

    for (let distance = 0; distance <= last; distance++) {
        positions.push(
            ...beside(path, distance, -TRACK_HALF_WIDTH, 0.05),
            ...beside(path, distance, TRACK_HALF_WIDTH, 0.05),
        );
        uvs.push(0, distance / TRACK_TILE, 1, distance / TRACK_TILE);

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

    const gravel = gravelTexture();
    // The path lies on the ground it was cut into: the offset keeps the two from flickering far away.
    const material = new MeshLambertMaterial({
        map: gravel,
        bumpMap: gravel,
        bumpScale: 3,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
    });
    const group = new Group();
    const track = new Mesh(geometry, material);

    track.receiveShadow = true;
    group.add(track);

    for (const line of path.loop ? [path.start] : [path.start, path.finish]) {
        const paint = new Mesh(
            new PlaneGeometry(TRACK_HALF_WIDTH * 1.5, 0.28).rotateX(-Math.PI / 2),
            new MeshLambertMaterial({
                color: PALETTE.paper,
                polygonOffset: true,
                polygonOffsetFactor: -4,
                polygonOffsetUnits: -4,
            }),
        );

        place(paint, path, line, 0);
        paint.position.y += 0.06;
        group.add(paint);
    }

    return group;
}

/** Tufts of grass and stones along the path, where the runner's eyes are: what makes a ground a place. */
export function buildUndergrowth(path: RunnerPath, ground: Ground, detail: Detail) {
    const [TUFT_CELL, GRASS_REACH] = [detail.grassEvery, detail.grassReach];
    const find = pathFinder(path);
    const stretches: { position: Vec3; seed: number }[][] = [];
    const stones: { position: Vec3; seed: number }[] = [];

    // Walked along the path rather than over the whole ground: only its sides are seen this close.
    for (let distance = 0; distance < path.points.length - 1; distance += TUFT_CELL) {
        for (let lateral = -GRASS_REACH; lateral <= GRASS_REACH; lateral += TUFT_CELL) {
            const [alongX, , alongZ] = beside(
                path,
                distance + noise(distance, lateral) * TUFT_CELL,
                lateral + noise(lateral, distance) * TUFT_CELL,
            );
            const { gap } = find(alongX, alongZ);

            if (gap < TRACK_HALF_WIDTH - 0.15) {
                continue;
            }

            const seed = noise(alongX * 2.3, alongZ * 1.9);
            const position: Vec3 = [alongX, ground.heightAt(alongX, alongZ), alongZ];

            // Thick on the verge, sparser under the firs, and in patches rather than evenly.
            if (seed < (gap < 5 ? 0.8 : gap < 14 ? 0.5 : 0.22) * (0.3 + 0.7 * drift(alongX / 6, alongZ / 6))) {
                (stretches[Math.floor(distance / GRASS_STRETCH)] ??= []).push({ position, seed });
            } else if (seed > 0.992 && gap > TRACK_HALF_WIDTH + 0.6) {
                stones.push({ position, seed });
            }
        }
    }

    const group = new Group();
    const placement = new Object3D();
    const tint = new Color();
    const [fresh, dry] = [new Color('#5d7a3c'), new Color('#8a8250')];
    const blades = tuft();
    const turf = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    const stands: Stand[] = [];

    // Grass is only seen close by: it is laid in stretches of path, each drawn only when the runner is near it.
    stretches.forEach((tufts, stretch) => {
        const grass = new InstancedMesh(blades, turf, tufts.length);
        const [x, , z] = pointAt(path, (stretch + 0.5) * GRASS_STRETCH);

        tufts.forEach(({ position, seed }, instance) => {
            const size = 0.45 + noise(seed * 41, 7) * 0.6;

            placement.position.set(...position);
            placement.rotation.set(0, seed * 97, 0);
            placement.scale.set(size, size * (0.7 + noise(seed * 43, 9) * 0.8), size);
            placement.updateMatrix();
            grass.setMatrixAt(instance, placement.matrix);
            grass.setColorAt(instance, tint.copy(fresh).lerp(dry, noise(seed * 47, 3) * 0.8));
        });

        grass.receiveShadow = true;
        group.add(grass);
        stands.push({ object: grass, centre: [x, z], radius: GRASS_STRETCH / 2 + GRASS_REACH, within: 55 });
    });

    const rocks = new InstancedMesh(stone(), new MeshLambertMaterial({ color: '#6f6c66' }), stones.length);

    stones.forEach(({ position, seed }, instance) => {
        const size = 0.18 + noise(seed * 53, 1) * 0.55;

        placement.position.set(position[0], position[1] + size * 0.15, position[2]);
        placement.rotation.set(seed * 11, seed * 71, seed * 5);
        placement.scale.set(size, size * 0.6, size * (0.7 + noise(seed * 59, 2) * 0.6));
        placement.updateMatrix();
        rocks.setMatrixAt(instance, placement.matrix);
        rocks.setColorAt(instance, tint.setScalar(0.7 + noise(seed * 61, 4) * 0.5));
    });

    rocks.receiveShadow = true;
    group.add(rocks);

    return { group, stands };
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
 * A forest of tall firs on both sides of the path, in clumps, leaving the path and the given spots clear.
 * Those the runner passes close to are modelled branch by branch and cast shadows; the many behind them are
 * two crossed pictures of a fir each, which mist and distance make indistinguishable from the real thing.
 */
export function buildFirs(path: RunnerPath, ground: Ground, clearings: Vec3[], detail: Detail) {
    const find = pathFinder(path);
    const span = ground.reach + TREE_CELL;
    const plots = new Map<string, { near: Fir[][]; far: Fir[] }>();

    for (let x = ground.centre[0] - span; x < ground.centre[0] + span; x += TREE_CELL) {
        for (let z = ground.centre[2] - span; z < ground.centre[2] + span; z += TREE_CELL) {
            const [treeX, treeZ] = [x + noise(x, z) * TREE_CELL, z + noise(z, x) * TREE_CELL];
            const { gap } = find(treeX, treeZ);
            const seed = noise(treeX * 1.7, treeZ * 1.3);

            if (gap < TREE_CLEARANCE || gap > EDGE.to - 8 || seed > density(treeX, treeZ, gap)) {
                continue;
            }

            if (clearings.some((spot) => Math.hypot(spot[0] - treeX, spot[2] - treeZ) < 8)) {
                continue;
            }

            const key = `${Math.floor(treeX / PLOT)}:${Math.floor(treeZ / PLOT)}`;
            const plot = plots.get(key) ?? { near: FIRS.map(() => []), far: [] };
            const kind = Math.min(Math.floor(noise(seed * 3, 11) * FIRS.length * 1.15), FIRS.length - 1);
            const size = 0.8 + noise(seed * 31, seed * 57) * 0.7;
            const fir: Fir = {
                position: [treeX, ground.heightAt(treeX, treeZ) - 0.2, treeZ],
                seed,
                kind,
                size,
                stretch: 0.9 + noise(seed * 13, 2) * 0.4,
            };

            plots.set(key, plot);

            if (gap < detail.modelledWithin) {
                plot.near[kind].push(fir);
            } else {
                plot.far.push(fir);
            }
        }
    }

    // The skirts of needles are open underneath, and the runner looks up into them: both faces are drawn.
    const modelled = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide });
    const pictured = new MeshLambertMaterial({ map: firPicture(), alphaTest: 0.4 });
    const shapes = FIRS.map((shape, kind) => modelledFir(shape.tiers, shape.radius, shape.height, kind));
    const card = firCard();
    const group = new Group();
    const stands: Stand[] = [];
    const placement = new Object3D();
    const tint = new Color();

    for (const [key, plot] of plots) {
        const [column, row] = key.split(':').map(Number);
        const stand = new Group();

        plot.near.forEach((firs, kind) => {
            if (firs.length === 0) {
                return;
            }

            const mesh = new InstancedMesh(shapes[kind], modelled, firs.length);

            firs.forEach((fir, instance) => {
                placement.position.set(...fir.position);
                placement.rotation.set(
                    (noise(fir.seed, 3) - 0.5) * 0.06,
                    fir.seed * 61,
                    (noise(fir.seed, 4) - 0.5) * 0.06,
                );
                placement.scale.set(fir.size, fir.size * fir.stretch, fir.size);
                placement.updateMatrix();
                mesh.setMatrixAt(instance, placement.matrix);
                mesh.setColorAt(instance, tint.setScalar(0.7 + noise(fir.seed * 7, 5) * 0.6));
            });

            mesh.castShadow = true;
            stand.add(mesh);
        });

        if (plot.far.length > 0) {
            const mesh = new InstancedMesh(card, pictured, plot.far.length);

            plot.far.forEach((fir, instance) => {
                const shape = FIRS[fir.kind];

                placement.position.set(...fir.position);
                placement.rotation.set(0, fir.seed * 61, 0);
                placement.scale.set(
                    shape.radius * 2.3 * fir.size,
                    shape.height * fir.size * fir.stretch,
                    shape.radius * 2.3 * fir.size,
                );
                placement.updateMatrix();
                mesh.setMatrixAt(instance, placement.matrix);
                mesh.setColorAt(instance, tint.setScalar(0.7 + noise(fir.seed * 7, 5) * 0.6));
            });

            stand.add(mesh);
        }

        group.add(stand);
        stands.push({ object: stand, centre: [(column + 0.5) * PLOT, (row + 0.5) * PLOT], radius: PLOT * 0.75 + 4 });
    }

    return { group, stands };
}

/**
 * Ridges around the scenery, one behind the other. Each is its own mesh, so the sky can wash the far ones
 * out more than the near ones.
 */
export function buildRidges(ground: Ground) {
    return [150, 300, 480].map((away, ring) => {
        const parts: BufferGeometry[] = [];
        const peaks = 26 + ring * 8;

        for (let index = 0; index < peaks; index++) {
            const turn = (index / peaks) * Math.PI * 2 + noise(index, ring) * 0.2;
            const distance = ground.reach + away + noise(index, ring + 9) * 90;
            const [radius, height] = [
                70 + noise(index, ring + 17) * 110,
                (26 + noise(index, ring + 23) * 60) * (1 + ring * 0.45),
            ];

            parts.push(
                part(
                    new ConeGeometry(radius, height, 4 + Math.floor(noise(index, ring + 29) * 3)),
                    PALETTE.ridge,
                    new Matrix4()
                        .makeTranslation(
                            ground.centre[0] + Math.cos(turn) * distance,
                            ground.plain + height / 2 - 6,
                            ground.centre[2] + Math.sin(turn) * distance,
                        )
                        .multiply(new Matrix4().makeRotationY(noise(index, ring + 31) * 6)),
                ),
            );
        }

        // Too far for the fog to treat them like the rest: their haze is set by the sky instead.
        return new Mesh(
            mergeGeometries(parts),
            new MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }),
        );
    });
}

/** Banks of mist lying among the firs, which take the colour of the horizon. */
export function buildMist(path: RunnerPath, ground: Ground) {
    const material = new SpriteMaterial({
        map: softDisc(),
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        fog: false,
    });
    const group = new Group();

    for (let distance = 10; distance < path.points.length - 10; distance += 13) {
        const side = noise(distance, 71) > 0.5 ? 1 : -1;
        const [x, , z] = beside(path, distance, side * (20 + noise(distance, 73) * 38));
        const bank = new Sprite(material);

        bank.position.set(x, ground.heightAt(x, z) + 1.6 + noise(distance, 79) * 1.6, z);
        bank.scale.set(46 + noise(distance, 83) * 40, 5 + noise(distance, 89) * 4, 1);
        group.add(bank);
    }

    return { group, material };
}

/** A soft halo around something that shines, brighter than the scene's lighting alone would make it. */
export function glow(color: ColorRepresentation, size: number) {
    const halo = new Sprite(
        new SpriteMaterial({
            map: softDisc(),
            color,
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
            fog: false,
        }),
    );

    halo.scale.set(size, size, 1);

    return halo;
}

export interface Arch {
    group: Group;
    halo: SpriteMaterial | null;
    /** Bulbs and the light they throw, for arches that are reached at night. */
    bulbs: MeshBasicMaterial | null;
    light: PointLight | null;
}

/**
 * An inflatable arch across the path at `distance`, as at a real start line: guyed and weighted, a timing mat
 * under it, barriers leading up to it, and its name on its feet.
 */
export function buildArch(
    path: RunnerPath,
    distance: number,
    label: string,
    lit: boolean,
    logo: HTMLImageElement | null,
): Arch {
    const [radius, tube, leg] = [3.7, 0.55, 1.7];
    const spine: Vector3[] = [new Vector3(radius, 0, 0), new Vector3(radius, leg * 0.5, 0)];

    for (let step = 0; step <= 14; step++) {
        const turn = (step / 14) * Math.PI;

        spine.push(new Vector3(Math.cos(turn) * radius, leg + Math.sin(turn) * radius, 0));
    }

    spine.push(new Vector3(-radius, leg * 0.5, 0), new Vector3(-radius, 0, 0));

    const skin = archSkin(logo, label);
    const body = new Mesh(
        new TubeGeometry(new CatmullRomCurve3(spine, false, 'catmullrom', 0.15), 72, tube, 16),
        new MeshLambertMaterial({ map: skin, bumpMap: skin, bumpScale: 1.5 }),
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
    let light: PointLight | null = null;
    let halo: SpriteMaterial | null = null;

    if (lit) {
        const string: BufferGeometry[] = [];

        for (let index = 0; index <= 16; index++) {
            const turn = (index / 16) * Math.PI;

            string.push(
                new IcosahedronGeometry(0.09, 1).applyMatrix4(
                    new Matrix4().makeTranslation(
                        Math.cos(turn) * (radius - tube - 0.1),
                        leg + Math.sin(turn) * (radius - tube - 0.1),
                        -0.15,
                    ),
                ),
            );
        }

        const around = glow(PALETTE.bulb, 15);

        around.position.set(0, leg + radius * 0.55, -0.4);
        halo = around.material;
        bulbs = new MeshBasicMaterial({ color: PALETTE.bulb, fog: false });
        light = new PointLight(PALETTE.bulb, 0, 30, 1.6);
        light.position.set(0, 3.2, -2.4);
        group.add(new Mesh(mergeGeometries(string), bulbs), light, around);
    }

    group.traverse((child) => {
        child.castShadow = child instanceof Mesh;
    });
    place(group, path, distance, 0);

    return { group, halo, bulbs, light };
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
    const lights: SpriteMaterial[] = [];
    const lamps: PointLight[] = [];
    const material = roundedMaterial();

    if (kind === 'flags') {
        const flown = flags.length > 0 ? flags : [{ name: '', color: PALETTE.brand, logo: null }];

        flown.slice(0, 10).forEach((flag, index) => {
            const feather = featherFlag(flag, emblems[index] ?? null, material);

            place(feather, path, stop + 8 + index * 2.7, index % 2 === 0 ? 2.9 : -2.9);
            // Each is planted a little differently, as by hand.
            feather.rotation.y += (noise(index, 5) - 0.5) * 0.5;
            feather.rotation.z = (noise(index, 6) - 0.5) * 0.06;
            group.add(feather);
        });
    }

    if (kind === 'lanterns') {
        for (let index = 0; index < 8; index++) {
            const lantern = hangingLantern(material);
            const halo = glow(PALETTE.bulb, 2.4);

            place(lantern, path, stop + 6.5 + index * 3.1, index % 2 === 0 ? 2.75 : -2.75);
            lantern.rotation.y += (index % 2 === 0 ? Math.PI : 0) + (noise(index, 8) - 0.5) * 0.4;
            halo.position.copy(lantern.position).setY(lantern.position.y + 1.32);
            lights.push(halo.material);
            group.add(lantern, halo);
        }

        const warmth = new PointLight(PALETTE.bulb, 0, 26, 1.5);

        warmth.position.set(...beside(path, stop + 13, 0, 1.6));
        lamps.push(warmth);
        group.add(warmth);
    }

    if (kind === 'refreshments') {
        const table = refreshmentStand(material);

        stand(table, path, stop, 14, 4.3, 4.4);

        // A lamp hung under the canopy: the stand is reached at dusk.
        const lamp = new PointLight(PALETTE.bulb, 0, 14, 1.4);
        const halo = glow(PALETTE.bulb, 1.6);

        lamp.position.set(0, 2.05, 0);
        halo.position.set(0, 2.1, 0);
        table.add(lamp, halo);
        lamps.push(lamp);
        lights.push(halo.material);
        clearings.push([table.position.x, table.position.y, table.position.z]);
        group.add(table);
    }

    group.traverse((child) => {
        child.castShadow = child instanceof Mesh;
    });

    return { group, clearings, lights, lamps };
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
    kind: number;
    size: number;
    stretch: number;
}

/** The firs of this forest: an old one, a slender one and a young one. */
const FIRS = [
    { tiers: 11, radius: 2.1, height: 12 },
    { tiers: 9, radius: 1.5, height: 9 },
    { tiers: 6, radius: 1.4, height: 5 },
];
/** The forest is cut into squares this wide, each drawn or skipped as a whole. */
const PLOT = 48;

/**
 * A fir modelled as the eye reads one up close: a bare foot of trunk with dead stubs, then skirts of branches,
 * each a ring of boughs that droop to pointed tips with gaps between them, no two skirts quite alike.
 */
function modelledFir(tiers: number, radius: number, height: number, kind: number) {
    const positions: number[] = [];
    const colors: number[] = [];
    const [dark, mid, light] = PALETTE.fir.map((tone) => new Color(tone));
    const bare = height * 0.13;
    const rise = (height - bare) / tiers;
    const boughs = 7;

    const corner = (point: Vec3, tone: Color) => {
        positions.push(...point);
        colors.push(tone.r, tone.g, tone.b);
    };

    for (let tier = 0; tier < tiers; tier++) {
        const share = tier / tiers;
        const reach = radius * (1 - share) ** 0.85 * (0.86 + noise(tier, kind + 40) * 0.28) + 0.12;
        const top = bare + rise * (tier + 1.55);
        const turn = tier * 0.9 + noise(tier, kind + 41) * 0.6;
        const rim: Vec3[] = [];

        for (let step = 0; step < boughs * 2; step++) {
            const angle = turn + (step / (boughs * 2)) * Math.PI * 2;
            const tip = step % 2 === 0;
            const out = reach * (tip ? 0.9 + noise(step, tier * 7 + kind) * 0.25 : 0.5);
            // Tips hang lower than the hollows between them, the lower skirts most of all.
            const drop = rise * (tip ? 1.75 + (1 - share) * 0.5 + noise(step, tier * 3 + kind) * 0.4 : 1.2);

            rim.push([Math.cos(angle) * out, top - drop, Math.sin(angle) * out]);
        }

        for (let step = 0; step < rim.length; step++) {
            corner([0, top, 0], light);
            corner(rim[step], step % 2 === 0 ? dark : mid);
            corner(rim[(step + 1) % rim.length], step % 2 === 0 ? mid : dark);
        }
    }

    const needles = new BufferGeometry();

    needles.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    needles.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    needles.computeVertexNormals();

    const wood = [
        part(
            new CylinderGeometry(0.05, 0.085 + radius * 0.07, height * 0.94, 6),
            PALETTE.trunk,
            new Matrix4().makeTranslation(0, height * 0.47, 0),
        ),
    ];

    for (let stub = 0; stub < 4; stub++) {
        const angle = stub * 1.9 + kind;
        const y = bare * (0.45 + stub * 0.2);

        wood.push(strut([0, y, 0], [Math.cos(angle) * 0.55, y + 0.08, Math.sin(angle) * 0.55], 0.018, PALETTE.trunk));
    }

    return mergeGeometries([needles, ...wood.map((piece) => piece.deleteAttribute('uv'))]);
}

/** Two upright squares crossed at right angles, a metre wide and tall, each drawn from both sides. */
function firCard() {
    const positions: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];

    for (const [x, z] of [
        [0.5, 0],
        [0, 0.5],
    ]) {
        const corners: [number, number, number, number, number][] = [
            [-x, 0, -z, 0, 0],
            [x, 0, z, 1, 0],
            [x, 1, z, 1, 1],
            [-x, 1, -z, 0, 1],
        ];

        for (const face of [
            [0, 1, 2, 0, 2, 3],
            [0, 2, 1, 0, 3, 2],
        ]) {
            for (const index of face) {
                const [px, py, pz, u, v] = corners[index];

                positions.push(px, py, pz);
                uvs.push(u, v);
                // Lit as the ground is, whichever way the picture faces.
                normals.push(0, 1, 0);
            }
        }
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));

    return geometry;
}

/** The picture of a fir that stands in for the far ones: the same skirts and colours as the modelled trees. */
function firPicture() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(31);
    const [width, height, tiers] = [256, 512, 11];

    canvas.width = width;
    canvas.height = height;

    if (context) {
        const [middle, foot] = [width / 2, height * 0.87];
        const rise = (foot - 6) / tiers;

        context.fillStyle = PALETTE.trunk;
        context.fillRect(middle - 5, foot - 20, 10, height - foot + 20);

        for (let tier = tiers - 1; tier >= 0; tier--) {
            const share = (tiers - 1 - tier) / tiers;
            const reach = (width / 2 - 6) * (1 - share) ** 0.85 * (0.88 + next() * 0.2) + 7;
            const top = 6 + rise * tier * 0.94;
            const bottom = top + rise * 2.1;
            const shade = context.createLinearGradient(0, top, 0, bottom);

            shade.addColorStop(0, PALETTE.fir[2]);
            shade.addColorStop(0.55, PALETTE.fir[1]);
            shade.addColorStop(1, PALETTE.fir[0]);
            context.fillStyle = shade;
            context.beginPath();
            context.moveTo(middle, top);

            for (let step = 0; step <= 10; step++) {
                const x = middle + reach - (step / 10) * reach * 2;
                const tip = step % 2 === 0;

                context.lineTo(x + (next() - 0.5) * 5, bottom - (tip ? 0 : rise * 0.55) + next() * rise * 0.25);
            }

            context.closePath();
            context.fill();
        }
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

/** A feather flag in a race's colour, its name down the cloth, on a pole that bends under it. */
function featherFlag(flag: RaceFlag, emblem: HTMLImageElement | null, material: Material) {
    const pole = new CatmullRomCurve3([
        new Vector3(0, 0, 0),
        new Vector3(0, 2.4, 0),
        new Vector3(0.1, 3.5, 0),
        new Vector3(0.36, 4.05, 0),
        new Vector3(0.62, 4.12, 0),
    ]);
    const cloth = new Shape();

    cloth.moveTo(0.02, 0.95);
    cloth.lineTo(0.02, 2.4);
    cloth.quadraticCurveTo(0.03, 3.6, 0.36, 4.03);
    cloth.quadraticCurveTo(0.56, 4.14, 0.66, 4.05);
    cloth.quadraticCurveTo(0.95, 3.3, 0.86, 2.2);
    cloth.lineTo(0.78, 0.95);
    cloth.closePath();

    const sail = new ShapeGeometry(cloth, 6);
    const position = sail.getAttribute('position');
    const uv = sail.getAttribute('uv');

    for (let index = 0; index < position.count; index++) {
        // Mirrored, so the name reads the right way round from where the runners come.
        uv.setXY(index, 1 - position.getX(index) / 0.95, (position.getY(index) - 0.95) / 3.2);
    }

    const group = new Group();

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
        new Mesh(sail, new MeshLambertMaterial({ map: flagCloth(flag, emblem), side: DoubleSide })),
    );

    return group;
}

/** A storm lantern hanging from a crook on a wooden stake. */
function hangingLantern(material: Material) {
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

    const group = new Group();
    const flame = new Mesh(new CylinderGeometry(0.075, 0.085, 0.26, 10), new MeshBasicMaterial({ color: '#ffe2ad' }));

    flame.position.set(0.3, 1.32, 0);
    group.add(new Mesh(mergeGeometries(parts), material), flame);
    // The halo and the light sit over the stake's foot: the lantern is turned so it hangs there.
    group.children.forEach((child) => child.position.setX(child.position.x - 0.3));

    return group;
}

/** A canopy over a trestle table of cups, water and oranges, with its sign: a refreshment point. */
function refreshmentStand(material: Material) {
    const [half, eave, peak] = [1.7, 2.25, 3.25];
    const parts: BufferGeometry[] = [
        part(
            new ConeGeometry(half * 1.5, peak - eave, 4, 1, true),
            PALETTE.canvas,
            new Matrix4().makeTranslation(0, (peak + eave) / 2, 0).multiply(new Matrix4().makeRotationY(Math.PI / 4)),
            false,
        ),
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
        parts.push(
            strut([from[0], eave, from[1]], [to[0], eave, to[1]], 0.02, '#d9d9dc'),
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
                new IcosahedronGeometry(0.055, 1),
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
        new MeshLambertMaterial({ color: PALETTE.brand, side: DoubleSide }),
    );
    const sign = new Mesh(
        new PlaneGeometry(half * 2, 0.5),
        new MeshLambertMaterial({
            map: lettering('Ravitaillement', PALETTE.brand, PALETTE.paper),
            side: DoubleSide,
            emissive: '#ffffff',
            emissiveIntensity: 0.45,
        }),
    );

    sign.material.emissiveMap = sign.material.map;
    wall.position.set(-half, (eave - 0.3) / 2 + 0.3, 0);
    wall.rotation.y = Math.PI / 2;
    sign.position.set(0, eave - 0.16, -half - 0.03);
    sign.rotation.y = Math.PI;
    group.add(new Mesh(mergeGeometries(parts), material), wall, sign);

    return group;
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
        new CylinderGeometry(radius, radius, along.length(), 6),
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
const LOGO_HEIGHT = 1.5;

/** The material of what is manufactured: coloured per vertex like the rest, but rounded where it is round. */
function roundedMaterial() {
    return new MeshLambertMaterial({ vertexColors: true });
}

/** The skin of an inflatable arch: the event's red, sewn in panels, its name and its logo printed along it. */
function archSkin(logo: HTMLImageElement | null, label: string) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = 2048;
    canvas.height = 256;

    if (context) {
        context.fillStyle = PALETTE.brand;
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

        // The event's name up both sides, and which line this is on each foot.
        for (const side of [0, 1]) {
            context.font = '800 112px "Barlow Condensed", "Arial Narrow", sans-serif';
            context.fillText('LA PERDRILAISE', canvas.width * (side === 0 ? 0.275 : 0.725), canvas.height * 0.51);
            context.font = '800 64px "Barlow Condensed", "Arial Narrow", sans-serif';
            context.fillText(
                label.toUpperCase(),
                canvas.width * (side === 0 ? 0.072 : 0.928),
                canvas.height * 0.51,
                canvas.width * 0.11,
            );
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
            context.roundRect(x - 12, y - 5, width + 24, height + 10, 10);
            context.fill();
            context.drawImage(logo, x, y, width, height);
        }
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;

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
            context.roundRect(x - 5, y - 5, width + 10, height + 10, 6);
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

/** A white disc that fades to nothing at its edge, shared by the mist and the halos. */
let disc: CanvasTexture | null = null;

function softDisc() {
    if (!disc) {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        canvas.width = canvas.height = 128;

        if (context) {
            const fade = context.createRadialGradient(64, 64, 0, 64, 64, 64);

            fade.addColorStop(0, 'rgba(255, 255, 255, 1)');
            fade.addColorStop(0.4, 'rgba(255, 255, 255, 0.45)');
            fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
            context.fillStyle = fade;
            context.fillRect(0, 0, 128, 128);
        }

        disc = new CanvasTexture(canvas);
    }

    return disc;
}

/** The colour of the soil at a place: moss, grass, bare earth worn beside the path, needles under the firs. */
function soil(target: Color, x: number, z: number, gap: number) {
    const moss = drift(x / 17, z / 17);
    const litter = drift(x / 7 + 40, z / 7 - 12);

    target.set(PALETTE.grass[0]).lerp(SOIL.moss, moss * 0.8);
    target.lerp(SOIL.litter, ease((litter - 0.45) / 0.3) * ease((gap - 5) / 8) * 0.75);
    target.lerp(SOIL.earth, (1 - ease((gap - 1.6) / 2.6)) * 0.7);

    return target.lerp(SOIL.plain, ease((gap - EDGE.from) / (EDGE.to - EDGE.from)));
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

/** A sequence of repeatable numbers between 0 and 1, for drawing the same texture on every visit. */
function sequence(seed: number) {
    let state = seed;

    return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;

        return state / 4294967296;
    };
}

function tiling(canvas: HTMLCanvasElement) {
    const texture = new CanvasTexture(canvas);

    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;

    return texture;
}

/** Speckled light and dark, to break up the ground's colour and give its surface a grain up close. */
function soilTexture() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(7);

    canvas.width = canvas.height = 512;

    if (context) {
        context.fillStyle = '#c9c9c9';
        context.fillRect(0, 0, 512, 512);

        for (let mark = 0; mark < 9000; mark++) {
            const [x, y, size, shade] = [next() * 512, next() * 512, 1 + next() * next() * 9, next()];

            context.fillStyle =
                shade > 0.5 ? `rgba(255, 255, 255, ${0.05 + next() * 0.16})` : `rgba(0, 0, 0, ${0.05 + next() * 0.2})`;

            // Drawn again across each edge, so the tile repeats without a seam.
            for (const [dx, dy] of [
                [0, 0],
                [512, 0],
                [-512, 0],
                [0, 512],
                [0, -512],
            ]) {
                context.beginPath();
                context.ellipse(x + dx, y + dy, size, size * (0.3 + next() * 0.5), next() * Math.PI, 0, Math.PI * 2);
                context.fill();
            }
        }
    }

    return tiling(canvas);
}

/** Gravel across the width of the path: stones, two darker ruts, a little grass down the middle, ragged edges. */
function gravelTexture() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(19);
    const [width, height] = [256, 1024];

    canvas.width = width;
    canvas.height = height;

    if (context) {
        context.fillStyle = PALETTE.track[0];
        context.fillRect(0, 0, width, height);

        for (const [rut, shade] of [
            [0.3, 'rgba(40, 32, 24, 0.3)'],
            [0.7, 'rgba(40, 32, 24, 0.3)'],
            [0.5, 'rgba(70, 92, 50, 0.3)'],
        ] as const) {
            const band = context.createLinearGradient((rut - 0.11) * width, 0, (rut + 0.11) * width, 0);

            band.addColorStop(0, 'rgba(0, 0, 0, 0)');
            band.addColorStop(0.5, shade);
            band.addColorStop(1, 'rgba(0, 0, 0, 0)');
            context.fillStyle = band;
            context.fillRect(0, 0, width, height);
        }

        for (let pebble = 0; pebble < 7000; pebble++) {
            const [x, y, size, shade] = [next() * width, next() * height, 0.6 + next() * next() * 3.4, next()];

            context.fillStyle =
                shade > 0.55
                    ? `rgba(236, 226, 208, ${0.15 + next() * 0.4})`
                    : `rgba(48, 40, 32, ${0.12 + next() * 0.35})`;

            for (const dy of [0, height, -height]) {
                context.beginPath();
                context.ellipse(x, y + dy, size, size * (0.5 + next() * 0.5), next() * Math.PI, 0, Math.PI * 2);
                context.fill();
            }
        }

        // The edges are rubbed out unevenly, in a pattern that comes round with the tile.
        context.globalCompositeOperation = 'destination-out';

        for (let y = 0; y < height; y += 2) {
            const turn = (y / height) * Math.PI * 2;

            for (const side of [0, 1]) {
                const reach =
                    width *
                    (0.13 +
                        0.05 * Math.sin(turn * 3 + side * 2) +
                        0.03 * Math.sin(turn * 11 + side) +
                        0.015 * Math.sin(turn * 29));
                const fade = context.createLinearGradient(
                    side === 0 ? 0 : width,
                    0,
                    side === 0 ? reach : width - reach,
                    0,
                );

                fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
                fade.addColorStop(0.35, 'rgba(0, 0, 0, 0.85)');
                fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
                context.fillStyle = fade;
                context.fillRect(side === 0 ? 0 : width - reach, y, reach, 2);
            }
        }
    }

    return tiling(canvas);
}

/** A clump of blades. Their normals point up, so grass takes the light as the ground under it does. */
function tuft() {
    const positions: number[] = [];
    const colors: number[] = [];
    const normals: number[] = [];

    for (let blade = 0; blade < 7; blade++) {
        const turn = blade * 2.4;
        const [away, lean, tall] = [
            0.03 + noise(blade, 1) * 0.1,
            0.06 + noise(blade, 2) * 0.14,
            0.22 + noise(blade, 3) * 0.3,
        ];
        const [x, z] = [Math.cos(turn) * away, Math.sin(turn) * away];
        const [sideX, sideZ] = [-Math.sin(turn) * 0.022, Math.cos(turn) * 0.022];

        positions.push(
            x - sideX,
            0,
            z - sideZ,
            x + sideX,
            0,
            z + sideZ,
            x + Math.cos(turn) * lean,
            tall,
            z + Math.sin(turn) * lean,
        );
        colors.push(0.62, 0.62, 0.62, 0.62, 0.62, 0.62, 1.15, 1.15, 1.15);
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }

    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));

    return geometry;
}

/** A stone: a ball knocked out of round, smooth enough to look worn. */
function stone() {
    const geometry = new IcosahedronGeometry(1, 0);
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
