import {
    AdditiveBlending,
    DoubleSide,
    Sprite,
    SpriteMaterial,
    BoxGeometry,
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
    grass: ['#3d5236', '#46603c', '#374a31'],
    plain: '#3a4e35',
    track: ['#a08c72', '#94816a'],
    trunk: '#241c17',
    fir: ['#173326', '#1c3d2c', '#234a34'],
    ridge: '#1b2729',
    canvas: '#d6cfc1',
    bulb: '#ffcf87',
};

const TRACK_HALF_WIDTH = 1.7;
/** The ground is level with the path this far from it, rolls freely past the second distance. */
const LEVEL = { until: 7.5, free: 34 };
/** The modelled ground sinks into the plain between these distances from the path. */
const EDGE = { from: 85, to: 115 };
const HILL_HEIGHT = 3.5;
const PLAIN_DEPTH = 5;
const GROUND_CELL = 4;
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

export function buildGround(path: RunnerPath, material: Material): Ground {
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
    const corners: { position: Vec3; gap: number }[] = [];

    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            const [gridX, gridZ] = [minX + column * GROUND_CELL, minZ + row * GROUND_CELL];
            const loose = find(gridX, gridZ).gap > LEVEL.until + GROUND_CELL;
            // Away from the path the grid is shaken, so the facets don't line up like tiles.
            const x = gridX + (loose ? (noise(gridX, gridZ) - 0.5) * GROUND_CELL * 0.7 : 0);
            const z = gridZ + (loose ? (noise(gridZ, gridX) - 0.5) * GROUND_CELL * 0.7 : 0);
            const side = find(x, z);

            corners.push({ position: [x, heightFor(x, z, side), z], gap: side.gap });
        }
    }

    const positions: number[] = [];
    const colors: number[] = [];
    const grass = PALETTE.grass.map((tone) => new Color(tone));
    const faded = new Color(PALETTE.plain);

    const face = (a: number, b: number, c: number) => {
        const [first, second, third] = [corners[a], corners[b], corners[c]];
        const gap = Math.min(first.gap, second.gap, third.gap);

        if (gap > EDGE.to) {
            return;
        }

        const [x, , z] = first.position;
        const tone = grass[Math.floor(noise(x + second.position[0], z + third.position[2]) * grass.length)]
            .clone()
            .lerp(faded, ease((gap - EDGE.from) / (EDGE.to - EDGE.from)));

        for (const corner of [first, second, third]) {
            positions.push(...corner.position);
            colors.push(tone.r, tone.g, tone.b);
        }
    };

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const corner = row * (columns + 1) + column;
            const [right, below, across] = [corner + 1, corner + columns + 1, corner + columns + 2];

            if ((row + column) % 2 === 0) {
                face(corner, below, right);
                face(right, below, across);
            } else {
                face(corner, below, across);
                face(corner, across, right);
            }
        }
    }

    const centre: Vec3 = [(Math.min(...xs) + Math.max(...xs)) / 2, plain, (Math.min(...zs) + Math.max(...zs)) / 2];

    return {
        mesh: new Mesh(painted(positions, colors), material),
        heightAt: (x, z) => heightFor(x, z, find(x, z)),
        plain,
        centre,
        reach: Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + EDGE.to,
    };
}

/** The plain the modelled ground sits on, out to the horizon. */
export function buildPlain(ground: Ground, material: Material) {
    const disc = part(new CircleGeometry(2600, 20).rotateX(-Math.PI / 2), PALETTE.plain);
    const mesh = new Mesh(disc, material);

    mesh.position.set(ground.centre[0], ground.plain - 0.3, ground.centre[2]);

    return mesh;
}

/** The path itself, with a white line across it at the start and at the finish. */
export function buildTrack(path: RunnerPath) {
    const positions: number[] = [];
    const colors: number[] = [];
    const tones = PALETTE.track.map((tone) => new Color(tone));
    const white = new Color(PALETTE.paper);
    const lines = path.loop ? [path.start] : [path.start, path.finish];

    for (let distance = 0; distance < path.points.length - 1; distance++) {
        const [nearLeft, nearRight] = [
            beside(path, distance, -TRACK_HALF_WIDTH, 0.06),
            beside(path, distance, TRACK_HALF_WIDTH, 0.06),
        ];
        const [farLeft, farRight] = [
            beside(path, distance + 1, -TRACK_HALF_WIDTH, 0.06),
            beside(path, distance + 1, TRACK_HALF_WIDTH, 0.06),
        ];
        const tone = lines.includes(distance) ? white : tones[distance % tones.length];

        for (const corner of [nearLeft, nearRight, farLeft, nearRight, farRight, farLeft]) {
            positions.push(...corner);
            colors.push(tone.r, tone.g, tone.b);
        }
    }

    const material = facetedMaterial();

    // The path lies on the ground it was cut into: the offset keeps the two from flickering far away.
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;

    return new Mesh(painted(positions, colors), material);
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

function painted(positions: number[], colors: number[]) {
    const geometry = new BufferGeometry();

    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    geometry.computeVertexNormals();

    return geometry;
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
