import {
    AdditiveBlending,
    DoubleSide,
    Sprite,
    SpriteMaterial,
    BoxGeometry,
    RepeatWrapping,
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
    TorusGeometry,
} from 'three';
import type { ColorRepresentation, Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
const TUFT_CELL = 0.7;
const TREE_CELL = 5;
/** No tree closer to the path than this, so props and the runner have room. */
const TREE_CLEARANCE = 6.2;

/** One material for everything that is lit: faceted, coloured per vertex. */
export function facetedMaterial() {
    return new MeshLambertMaterial({ vertexColors: true, flatShading: true });
}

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

export function buildGround(path: RunnerPath): Ground {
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
            new MeshLambertMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 1.2 }),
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
export function buildUndergrowth(path: RunnerPath, ground: Ground) {
    const find = pathFinder(path);
    const tufts: { position: Vec3; seed: number }[] = [];
    const stones: { position: Vec3; seed: number }[] = [];

    // Walked along the path rather than over the whole ground: only its sides are seen this close.
    for (let distance = 0; distance < path.points.length - 1; distance += TUFT_CELL) {
        for (let lateral = -30; lateral <= 30; lateral += TUFT_CELL) {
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
                tufts.push({ position, seed });
            } else if (seed > 0.992 && gap > TRACK_HALF_WIDTH + 0.6) {
                stones.push({ position, seed });
            }
        }
    }

    const group = new Group();
    const placement = new Object3D();
    const tint = new Color();
    const [fresh, dry] = [new Color('#5d7a3c'), new Color('#8a8250')];
    const grass = new InstancedMesh(
        tuft(),
        new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
        tufts.length,
    );

    tufts.forEach(({ position, seed }, instance) => {
        const size = 0.45 + noise(seed * 41, 7) * 0.6;

        placement.position.set(...position);
        placement.rotation.set(0, seed * 97, 0);
        placement.scale.set(size, size * (0.7 + noise(seed * 43, 9) * 0.8), size);
        placement.updateMatrix();
        grass.setMatrixAt(instance, placement.matrix);
        grass.setColorAt(instance, tint.copy(fresh).lerp(dry, noise(seed * 47, 3) * 0.8));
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

    rocks.castShadow = true;
    rocks.receiveShadow = grass.receiveShadow = true;
    group.add(grass, rocks);

    return group;
}

/** A forest of tall firs on both sides of the path, in clumps, leaving the path and the given spots clear. */
export function buildFirs(path: RunnerPath, ground: Ground, clearings: Vec3[]) {
    const find = pathFinder(path);
    const shapes = [fir(7, 2.0, 11.5), fir(6, 1.5, 8.5), fir(4, 1.4, 4.8)];
    const spots: { position: Vec3; seed: number }[][] = shapes.map(() => []);
    const span = ground.reach + TREE_CELL;

    for (let x = ground.centre[0] - span; x < ground.centre[0] + span; x += TREE_CELL) {
        for (let z = ground.centre[2] - span; z < ground.centre[2] + span; z += TREE_CELL) {
            const [treeX, treeZ] = [x + noise(x, z) * TREE_CELL, z + noise(z, x) * TREE_CELL];
            const { gap } = find(treeX, treeZ);
            const seed = noise(treeX * 1.7, treeZ * 1.3);

            if (gap < TREE_CLEARANCE || gap > EDGE.to - 8 || seed > density(treeX, treeZ, gap)) {
                continue;
            }

            if (clearings.some((spot) => Math.hypot(spot[0] - treeX, spot[2] - treeZ) < 5.5)) {
                continue;
            }

            spots[Math.min(Math.floor(noise(seed * 3, 11) * 3.4), 2)].push({
                position: [treeX, ground.heightAt(treeX, treeZ) - 0.2, treeZ],
                seed,
            });
        }
    }

    // The tiers are open underneath, and the runner looks up into them: both faces are drawn.
    const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide });
    const group = new Group();
    const placement = new Object3D();
    const tint = new Color();

    shapes.forEach((shape, index) => {
        const firs = new InstancedMesh(shape, material, spots[index].length);

        spots[index].forEach(({ position, seed }, instance) => {
            const size = 0.8 + noise(seed * 31, seed * 57) * 0.7;

            placement.position.set(...position);
            placement.rotation.set((noise(seed, 3) - 0.5) * 0.06, seed * 61, (noise(seed, 4) - 0.5) * 0.06);
            placement.scale.set(size, size * (0.9 + noise(seed * 13, 2) * 0.4), size);
            placement.updateMatrix();
            firs.setMatrixAt(instance, placement.matrix);
            firs.setColorAt(instance, tint.setScalar(0.7 + noise(seed * 7, 5) * 0.6));
        });

        firs.castShadow = true;
        group.add(firs);
    });

    return group;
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
    banner: MeshLambertMaterial;
    halo: SpriteMaterial | null;
    /** Bulbs and the light they throw, for arches that are reached at night. */
    bulbs: MeshBasicMaterial | null;
    light: PointLight | null;
}

/** An inflatable arch across the path at `distance`, its banner facing the runners who come to it. */
export function buildArch(path: RunnerPath, distance: number, label: string, lit: boolean, material: Material): Arch {
    const [radius, tube, leg] = [3.6, 0.52, 1.5];
    const parts = [
        part(new TorusGeometry(radius, tube, 6, 10, Math.PI), PALETTE.brand, new Matrix4().makeTranslation(0, leg, 0)),
    ];

    for (const side of [-1, 1]) {
        parts.push(
            part(
                new CylinderGeometry(tube, tube, leg, 6),
                PALETTE.brand,
                new Matrix4().makeTranslation(side * radius, leg / 2, 0),
            ),
            part(new BoxGeometry(1.7, 0.3, 1.7), PALETTE.paper, new Matrix4().makeTranslation(side * radius, 0.15, 0)),
        );
    }

    const group = new Group();
    const banner = new Mesh(
        new PlaneGeometry(4.6, 1.15),
        new MeshLambertMaterial({ map: lettering(label), emissive: '#ffffff', emissiveIntensity: 0.25 }),
    );

    banner.material.emissiveMap = banner.material.map;
    banner.position.set(0, leg + radius + 0.1, -tube - 0.06);
    banner.rotation.y = Math.PI;
    group.add(new Mesh(mergeGeometries(parts), material), banner);

    let bulbs: MeshBasicMaterial | null = null;
    let light: PointLight | null = null;

    if (lit) {
        const string: BufferGeometry[] = [];

        for (let index = 0; index <= 12; index++) {
            const turn = (index / 12) * Math.PI;

            string.push(
                new IcosahedronGeometry(0.11, 0).applyMatrix4(
                    new Matrix4().makeTranslation(
                        Math.cos(turn) * (radius - tube - 0.12),
                        leg + Math.sin(turn) * (radius - tube - 0.12),
                        -0.2,
                    ),
                ),
            );
        }

        bulbs = new MeshBasicMaterial({ color: PALETTE.bulb, fog: false });
        light = new PointLight(PALETTE.bulb, 0, 30, 1.6);
        light.position.set(0, 3.2, -2.4);
        group.add(new Mesh(mergeGeometries(string), bulbs), light);
    }

    let halo: SpriteMaterial | null = null;

    if (lit) {
        const around = glow(PALETTE.bulb, 15);

        around.position.set(0, leg + radius * 0.55, -0.4);
        halo = around.material;
        group.add(around);
    }

    group.traverse((child) => {
        child.castShadow = child instanceof Mesh;
    });
    place(group, path, distance, 0);

    return { group, banner: banner.material, halo, bulbs, light };
}

/** What stands beside the path a few metres past a stop, for the runner to look at while the stage holds. */
export function buildProp(kind: StageProp, path: RunnerPath, stop: number, flagColors: string[], material: Material) {
    const group = new Group();
    const clearings: Vec3[] = [];
    const lights: SpriteMaterial[] = [];
    const lamps: PointLight[] = [];

    if (kind === 'flags') {
        const colors = flagColors.length > 0 ? flagColors : [PALETTE.brand];

        colors.slice(0, 10).forEach((color, index) => {
            const flag = new Mesh(featherFlag(color), material);

            place(flag, path, stop + 8 + index * 2.6, index % 2 === 0 ? 2.7 : -2.7);
            group.add(flag);
        });
    }

    if (kind === 'lanterns') {
        for (let index = 0; index < 7; index++) {
            const lantern = new Mesh(lanternOnAPost(), material);
            const halo = glow(PALETTE.bulb, 2.6);

            place(lantern, path, stop + 7 + index * 3.4, index % 2 === 0 ? 2.5 : -2.5);
            halo.position.copy(lantern.position).setY(lantern.position.y + 1.25);
            lights.push(halo.material);
            group.add(lantern, halo);
        }

        const warmth = new PointLight(PALETTE.bulb, 0, 26, 1.5);

        warmth.position.set(...beside(path, stop + 13, 0, 1.6));
        lamps.push(warmth);
        group.add(warmth);
    }

    if (kind === 'refreshments') {
        const table = new Mesh(refreshmentStand(), material);

        stand(table, path, stop, 13, 5.2, 4.4);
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

/** A fir of `tiers` drooping skirts of needles, `height` metres tall and `radius` wide at its foot. */
function fir(tiers: number, radius: number, height: number) {
    const bare = height * 0.14;
    const parts = [
        part(
            new CylinderGeometry(0.1, 0.24, height * 0.5, 5),
            PALETTE.trunk,
            new Matrix4().makeTranslation(0, height * 0.25, 0),
        ),
    ];

    for (let tier = 0; tier < tiers; tier++) {
        const share = tier / tiers;
        const [width, tall] = [radius * (1 - share * 0.86), ((height - bare) / tiers) * 1.9];

        parts.push(
            part(
                new ConeGeometry(width, tall, 7, 1, true),
                PALETTE.fir[tier % PALETTE.fir.length],
                new Matrix4()
                    .makeTranslation(0, bare + (height - bare) * share + tall / 2, 0)
                    .multiply(new Matrix4().makeRotationY(tier * 0.7)),
            ),
        );
    }

    return mergeGeometries(parts);
}

/** A tall banner on a pole, the kind that lines a race course. */
function featherFlag(color: string) {
    return mergeGeometries([
        part(new CylinderGeometry(0.045, 0.045, 3.6, 5), PALETTE.paper, new Matrix4().makeTranslation(0, 1.8, 0)),
        part(new BoxGeometry(0.46, 2.7, 0.04), color, new Matrix4().makeTranslation(0.27, 2.2, 0)),
        part(new ConeGeometry(0.3, 0.12, 6), PALETTE.ink, new Matrix4().makeTranslation(0, 0.06, 0)),
    ]);
}

/** A lantern on a short post, of the kind that marks a path at dusk. */
function lanternOnAPost() {
    return mergeGeometries([
        part(new CylinderGeometry(0.035, 0.045, 1.05, 5), PALETTE.ink, new Matrix4().makeTranslation(0, 0.525, 0)),
        part(new BoxGeometry(0.26, 0.34, 0.26), PALETTE.bulb, new Matrix4().makeTranslation(0, 1.25, 0)),
        part(
            new ConeGeometry(0.26, 0.16, 4),
            PALETTE.ink,
            new Matrix4().makeTranslation(0, 1.5, 0).multiply(new Matrix4().makeRotationY(Math.PI / 4)),
        ),
    ]);
}

/** A canopy with a table of cups under it, as at a refreshment point. */
function refreshmentStand() {
    const parts = [
        part(
            new ConeGeometry(2.5, 1.1, 4),
            PALETTE.canvas,
            new Matrix4().makeTranslation(0, 3.0, 0).multiply(new Matrix4().makeRotationY(Math.PI / 4)),
        ),
        part(new BoxGeometry(3.4, 0.32, 3.4), PALETTE.brand, new Matrix4().makeTranslation(0, 2.36, 0)),
        part(new BoxGeometry(2.6, 0.08, 0.9), PALETTE.paper, new Matrix4().makeTranslation(-0.2, 0.86, 0)),
        part(new CylinderGeometry(0.16, 0.16, 0.42, 6), '#3d7bd9', new Matrix4().makeTranslation(0.75, 1.11, 0.1)),
        part(new CylinderGeometry(0.16, 0.16, 0.42, 6), '#3d7bd9', new Matrix4().makeTranslation(0.35, 1.11, -0.12)),
    ];

    for (const [x, z] of [
        [-1.6, -1.6],
        [1.6, -1.6],
        [-1.6, 1.6],
        [1.6, 1.6],
    ]) {
        parts.push(
            part(new CylinderGeometry(0.06, 0.06, 2.4, 5), PALETTE.paper, new Matrix4().makeTranslation(x, 1.2, z)),
        );
    }

    for (const [x, z] of [
        [-1.4, -0.4],
        [1.0, -0.4],
        [-1.4, 0.4],
        [1.0, 0.4],
    ]) {
        parts.push(
            part(new CylinderGeometry(0.04, 0.04, 0.84, 4), PALETTE.ink, new Matrix4().makeTranslation(x, 0.42, z)),
        );
    }

    for (let cup = 0; cup < 10; cup++) {
        parts.push(
            part(
                new CylinderGeometry(0.06, 0.045, 0.13, 5),
                cup % 3 === 0 ? PALETTE.brandBright : PALETTE.paper,
                new Matrix4().makeTranslation(-1.3 + (cup % 5) * 0.32, 0.97, cup < 5 ? -0.2 : 0.2),
            ),
        );
    }

    return mergeGeometries(parts);
}

/** White lettering on ink for an arch's banner, in the site's display face once it has loaded. */
function lettering(label: string) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = 1024;
    canvas.height = 256;

    if (context) {
        context.fillStyle = PALETTE.ink;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = PALETTE.paper;
        context.font = '800 176px "Barlow Condensed", "Arial Narrow", sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(label.toUpperCase(), canvas.width / 2, canvas.height / 2 + 10, canvas.width - 80);
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;

    return texture;
}

/** A geometry cut into flat facets and painted one colour, ready to merge with others. */
function part(geometry: BufferGeometry, color: ColorRepresentation, matrix?: Matrix4) {
    const faceted = geometry.index ? geometry.toNonIndexed() : geometry;

    if (matrix) {
        faceted.applyMatrix4(matrix);
    }

    faceted.deleteAttribute('uv');
    faceted.computeVertexNormals();

    const { r, g, b } = new Color(color);
    const count = faceted.getAttribute('position').count;
    const colors = new Float32Array(count * 3);

    for (let index = 0; index < count; index++) {
        colors.set([r, g, b], index * 3);
    }

    return faceted.setAttribute('color', new BufferAttribute(colors, 3));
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
    const geometry = new IcosahedronGeometry(1, 1);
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
