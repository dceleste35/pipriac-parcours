import {
    ACESFilmicToneMapping,
    Fog,
    InstancedMesh,
    Mesh,
    PCFSoftShadowMap,
    PerspectiveCamera,
    Points,
    Scene,
    WebGLRenderer,
} from 'three';
import type { Material, MeshLambertMaterial, PointLight, SpriteMaterial } from 'three';

import logoUrl from '../../../images/logo-perdrilaise.webp';
import type { OutlinePoint } from '../../types';
import { forwardAt, pathFromOutline, pointAt, proceduralPath } from './path';
import type { Vec3 } from './path';
import {
    DETAIL,
    PALETTE,
    buildArch,
    buildMist,
    buildRidges,
    buildFirs,
    buildGround,
    buildPlain,
    buildProp,
    buildTrack,
    buildUndergrowth,
} from './scenery';
import type { RaceFlag, StageProp } from './scenery';
import { buildSky } from './sky';
import { ease } from './timeline';

export type { RaceFlag, StageProp };

export interface RunnerSceneOptions {
    canvas: HTMLCanvasElement;
    /** The course to follow, or `null` to run a made-up path. */
    outline: OutlinePoint[] | null;
    /** What stands beside the path at each stage's stop, in stage order. */
    props: (StageProp | null)[];
    /** How much to model: `light` for phones and modest machines. */
    detail: 'full' | 'light';
    /** The races whose flags line the path at the `flags` stop. */
    flags: RaceFlag[];
    labels: { start: string; finish: string; loop: string };
}

export interface RunnerScene {
    /** Draws the view `progress` stages into the run: `2` from the third stop, `2.5` halfway to the fourth. */
    render: (progress: number) => void;
    /** Fits the view to its box. The vanishing point moves away from where the panels sit. */
    resize: (width: number, height: number, panels: 'side' | 'below') => void;
    /**
     * Gives up some quality for speed, one step at a time: cast shadows first, then sharpness. Returns `false`
     * when there is nothing left to give up.
     */
    lighten: () => boolean;
    /** What the last frame cost to draw, to keep the scene within what a phone can do. */
    cost: () => { triangles: number; calls: number };
    dispose: () => void;
}

const EYE_HEIGHT = 1.62;
const LOOK_AHEAD = 14;
/** The camera rises and falls a little with the ground covered, like a head does over a few strides. */
const SWAY = { height: 0.05, every: 9 };
/** How far before each line the run starts and ends, so the arch fills the view at both stops. */
const BEFORE_LINE = { start: 15, finish: 20 };
const PAST_LAST_STOP = 60;
/** The share of the run at which the sun touches the horizon (see the moments in `sky.ts`). */
const SUNSET_AT = 0.72;

export async function createRunnerScene({
    canvas,
    outline,
    props,
    flags,
    detail,
    labels,
}: RunnerSceneOptions): Promise<RunnerScene> {
    // Arches and flags are printed in the site's display face and with logos: worth a short wait, not a long one.
    const [logo, emblems] = await Promise.all([
        Promise.race([picture(logoUrl), pause(1500).then(() => null)]),
        Promise.all(
            flags.map((flag) => Promise.race([flag.logo ? picture(flag.logo) : null, pause(1500).then(() => null)])),
        ),
        Promise.race([document.fonts.load('800 176px "Barlow Condensed"'), pause(1200)]),
    ]);

    const level = DETAIL[detail];
    // Smoothed edges are a luxury of sharp, fast screens: the light scene draws fewer, larger pixels without them.
    const renderer = new WebGLRenderer({ canvas, antialias: detail === 'full', powerPreference: 'high-performance' });
    const quality = { sharpness: detail === 'full' ? 2 : 1.5, shadows: detail === 'full' };
    let box: [number, number, 'side' | 'below'] | null = null;
    const scene = new Scene();
    const camera = new PerspectiveCamera(58, 1, 0.3, 2400);
    const path = outline && outline.length > 1 ? pathFromOutline(outline) : proceduralPath();

    const [first, last] = [path.start - BEFORE_LINE.start, path.finish - BEFORE_LINE.finish];
    const legs = Math.max(props.length - 1, 1);
    const stops = [...props.map((_, stage) => first + ((last - first) * stage) / legs), last + PAST_LAST_STOP];

    const distanceAt = (progress: number) => {
        const stage = Math.min(Math.max(Math.floor(progress), 0), stops.length - 2);

        return stops[stage] + (stops[stage + 1] - stops[stage]) * Math.min(Math.max(progress - stage, 0), 1);
    };

    // Coming up to a line, the eyes go to its arch rather than to the bend before it.
    const lookAt = (distance: number) => {
        let target = distance + LOOK_AHEAD;

        for (const line of [path.start, path.finish]) {
            const gap = line - distance;

            target += (line - target) * ease((gap - 4) / 6) * ease((34 - gap) / 10);
        }

        return target;
    };

    renderer.shadowMap.enabled = quality.shadows;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;

    const ground = buildGround(path, level);

    await breath();
    const [plain, track] = [buildPlain(ground), buildTrack(path)];
    const clearings: Vec3[] = [];
    const lights: SpriteMaterial[] = [];
    const lamps: PointLight[] = [];

    ground.mesh.receiveShadow = plain.receiveShadow = true;
    scene.add(camera, ground.mesh, plain, track);

    props.forEach((kind, stage) => {
        if (kind) {
            const prop = buildProp(kind, path, stops[stage], flags, emblems);

            scene.add(prop.group);
            clearings.push(...prop.clearings);
            lights.push(...prop.lights);
            lamps.push(...prop.lamps);
        }
    });

    // From its two end stops the runner looks straight at an arch, across whatever bend lies between: no fir there.
    for (const [stop, line] of [
        [first, path.start],
        [last, path.finish],
    ]) {
        const [eye, arch] = [pointAt(path, stop), pointAt(path, line)];

        for (let share = 0; share <= 1; share += 0.2) {
            clearings.push([eye[0] + (arch[0] - eye[0]) * share, 0, eye[2] + (arch[2] - eye[2]) * share]);
        }
    }

    const arches = path.loop
        ? [buildArch(path, path.start, labels.loop, true, logo)]
        : [
              buildArch(path, path.start, labels.start, false, logo),
              buildArch(path, path.finish, labels.finish, true, logo),
          ];
    const [ridges, mist] = [buildRidges(ground), buildMist(path, ground)];
    const forest = buildFirs(path, ground, clearings, level);

    await breath();

    const undergrowth = buildUndergrowth(path, ground, level);

    await breath();
    const stands = [...forest.stands, ...undergrowth.stands];

    scene.add(...arches.map((arch) => arch.group), forest.group, undergrowth.group, ...ridges, mist.group);

    // The runner should face the sunset when it happens, and find the moon over the finish.
    const sky = buildSky(
        scene,
        camera,
        turned(forwardAt(path, distanceAt(SUNSET_AT * legs)), 16),
        turned(forwardAt(path, last), -32),
    );

    sky.shadows(quality.shadows);

    const resize = (width: number, height: number, panels: 'side' | 'below') => {
        box = [width, height, panels];
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.sharpness));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        // Wide screens keep a natural field of view; narrow ones open up so the path still has its sides.
        camera.fov = Math.min(Math.max(degrees(2 * Math.atan(Math.tan(radians(31)) / camera.aspect)), 54), 78);

        if (panels === 'side') {
            camera.setViewOffset(width, height, -width * 0.15, 0, width, height);
        } else {
            camera.setViewOffset(width, height, 0, height * 0.2, width, height);
        }
    };

    return {
        render(progress) {
            const distance = distanceAt(progress);
            const [x, y, z] = pointAt(path, distance);
            const [aheadX, aheadY, aheadZ] = pointAt(path, lookAt(distance));
            const sway = Math.sin((distance / SWAY.every) * Math.PI * 2) * SWAY.height;

            camera.position.set(x, y + EYE_HEIGHT + sway, z);
            camera.lookAt(aheadX, aheadY + EYE_HEIGHT - 0.35, aheadZ);
            sky.update(progress / legs, camera);

            // Past what the fog lets through, a part of the forest costs its triangles and shows nothing.
            const sight = scene.fog instanceof Fog ? scene.fog.far : Infinity;

            for (const stand of stands) {
                const away = Math.hypot(stand.centre[0] - x, stand.centre[1] - z);

                stand.object.visible = away < Math.min(sight, stand.within ?? Infinity) + stand.radius;
            }

            const dark = sky.darkness();
            // What shines comes on as the light goes: a little at dusk, fully at night.
            const lit = Math.min(1, dark * 1.6 + 0.12);

            ridges.forEach((ridge, ring) => {
                (ridge.material as MeshLambertMaterial).emissive.copy(sky.horizon).multiplyScalar(0.5 + ring * 0.2);
            });
            mist.material.color.copy(sky.horizon);

            for (const halo of lights) {
                halo.opacity = 0.2 + 0.7 * lit;
            }

            for (const lamp of lamps) {
                lamp.intensity = 14 * lit;
            }

            for (const arch of arches) {
                arch.bulbs?.color.set(PALETTE.bulb).multiplyScalar(0.35 + 0.65 * dark);

                if (arch.halo) {
                    arch.halo.opacity = 0.5 * dark;
                }

                if (arch.light) {
                    arch.light.intensity = 60 * dark;
                }
            }

            renderer.render(scene, camera);
        },
        resize,
        lighten() {
            if (quality.shadows) {
                quality.shadows = false;
                sky.shadows(false);
            } else if (quality.sharpness > 1) {
                quality.sharpness = Math.max(1, quality.sharpness - 0.5);
            } else {
                return false;
            }

            if (box) {
                resize(...box);
            }

            return true;
        },
        cost: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
        dispose() {
            scene.traverse((object) => {
                if (object instanceof Mesh || object instanceof Points) {
                    (object.geometry as { dispose: () => void }).dispose();

                    for (const used of [object.material as Material | Material[]].flat()) {
                        (used as MeshLambertMaterial).map?.dispose();
                        used.dispose();
                    }
                }

                if (object instanceof InstancedMesh) {
                    object.dispose();
                }
            });
            renderer.dispose();
        },
    };
}

/** An image once it has loaded, or nothing if it cannot be. */
function picture(url: string) {
    return new Promise<HTMLImageElement | null>((resolve) => {
        const image = new Image();

        // Assets may be served from another origin (the dev server, a CDN): without this the arch's skin could not be read back.
        image.crossOrigin = 'anonymous';

        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
    });
}

/** Lets the page breathe between two heavy steps of the build, so scrolling and taps are not held up by it. */
function breath() {
    return new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}

function pause(milliseconds: number) {
    return new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
}

/** A ground direction turned by `angle` degrees to the runner's right. */
function turned([x, z]: [number, number], angle: number): [number, number] {
    const [cos, sin] = [Math.cos(radians(angle)), Math.sin(radians(angle))];

    return [x * cos - z * sin, x * sin + z * cos];
}

function radians(value: number) {
    return (value * Math.PI) / 180;
}

function degrees(value: number) {
    return (value * 180) / Math.PI;
}
