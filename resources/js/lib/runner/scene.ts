import {
    ACESFilmicToneMapping,
    Fog,
    InstancedMesh,
    Mesh,
    PCFShadowMap,
    PerspectiveCamera,
    Points,
    Scene,
    Sprite,
    DirectionalLight,
    WebGLRenderer,
} from 'three';
import type { Material, MeshLambertMaterial, PointLight, SpriteMaterial } from 'three';

import logoUrl from '../../../images/logo-perdrilaise.webp';
import type { OutlinePoint } from '../../types';
import { forwardAt, pathFromOutline, pointAt, proceduralPath } from './path';
import type { Vec3 } from './path';
import { renderRatio } from './resolution';
import {
    DETAIL,
    PALETTE,
    archSkin,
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
import type { RaceFlag, StageProp, Stand } from './scenery';
import { buildSky, SUNSET_AT } from './sky';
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

export async function createRunnerScene({
    canvas,
    outline,
    props,
    flags,
    detail,
}: RunnerSceneOptions): Promise<RunnerScene> {
    // Arches and flags are printed in the site's display face and with logos: worth a short wait, not a long one.
    const deadline = pause(1500).then(() => null);
    const [logo, emblems] = await Promise.all([
        Promise.race([picture(logoUrl), deadline]),
        Promise.all(
            flags
                .slice(0, 10)
                .map((flag) => (flag.logo ? Promise.race([picture(flag.logo), deadline]) : Promise.resolve(null))),
        ),
        Promise.race([document.fonts.load('800 176px "Barlow Condensed"').catch(() => null), pause(1200)]),
    ]);

    const level = DETAIL[detail];
    // Smoothed edges are a luxury of sharp, fast screens: the light scene draws fewer, larger pixels without them.
    const renderer = new WebGLRenderer({
        canvas,
        antialias: detail === 'full',
        powerPreference: detail === 'light' ? 'low-power' : 'default',
    });
    const quality = { step: 0, shadows: detail === 'full' };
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
    renderer.shadowMap.type = PCFShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;

    const ground = buildGround(path, level);

    await breath();
    const [plain, track] = [buildPlain(ground), buildTrack(path, level)];
    const clearings: Vec3[] = [];
    const lights: SpriteMaterial[] = [];
    const lamps: PointLight[] = [];
    const stands: Stand[] = [...ground.stands];

    plain.receiveShadow = true;
    scene.add(camera, ground.mesh, plain, track);

    props.forEach((kind, stage) => {
        if (kind) {
            const prop = buildProp(kind, path, stops[stage], flags, emblems);

            scene.add(prop.group);
            const [x, , z] = pointAt(path, stops[stage] + 16);
            stands.push({ object: prop.group, centre: [x, z], radius: 22 });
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

    const skin = archSkin(logo);
    const arches = path.loop
        ? [buildArch(path, path.start, true, skin)]
        : [buildArch(path, path.start, false, skin), buildArch(path, path.finish, true, skin)];
    const [ridges, mist] = [buildRidges(ground), buildMist(path, ground)];
    await breath();

    const forest = buildFirs(ground, clearings, level);
    const undergrowth = buildUndergrowth(path, ground, level);

    await breath();
    stands.push(...forest.stands, ...undergrowth.stands, ...mist.stands);
    for (const { group } of arches) {
        stands.push({ object: group, centre: [group.position.x, group.position.z], radius: 10 });
    }

    scene.add(...arches.map((arch) => arch.group), forest.group, undergrowth.group, ridges, mist.group);

    // Keep the number of lights constant when hiding distant props, avoiding shader recompiles on scroll.
    for (const light of [...lamps, ...arches.map((arch) => arch.light)]) {
        if (light) {
            scene.attach(light);
        }
    }

    // The runner should face the sunset when it happens, and find the moon over the finish.
    const [eyeX, , eyeZ] = pointAt(path, last);
    const [archX, , archZ] = pointAt(path, path.finish);
    const sky = buildSky(
        scene,
        camera,
        turned(forwardAt(path, first), 19),
        turned(forwardAt(path, distanceAt(SUNSET_AT * legs)), 10),
        turned([archX - eyeX, archZ - eyeZ], 6),
    );

    sky.shadows(quality.shadows);

    const refreshments = props.indexOf('refreshments');
    const resize = (width: number, height: number, panels: 'side' | 'below') => {
        box = [width, height, panels];
        const ratio = renderRatio(width, height, window.devicePixelRatio, detail, quality.step);

        if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
            renderer.setDrawingBufferSize(width, height, ratio);
        }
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
            // In portrait, glance towards the stand so the sign stays inside the narrow field of view.
            if (refreshments >= 0 && camera.aspect < 0.9) {
                const glance = ease(1 - Math.abs(progress - refreshments) / 0.35);
                camera.rotateY(-radians(10) * glance * ease((0.9 - camera.aspect) / 0.4));
            }
            sky.update(progress / legs, camera);

            // Past what the fog lets through, a part of the forest costs its triangles and shows nothing.
            const sight = scene.fog instanceof Fog ? scene.fog.far : Infinity;

            for (const stand of stands) {
                const dx = stand.centre[0] - x;
                const dz = stand.centre[1] - z;
                const range = Math.min(sight, stand.within ?? Infinity) + stand.radius;

                stand.object.visible = dx * dx + dz * dz < range * range;
            }

            const dark = sky.darkness();
            // What shines comes on as the light goes: a little at dusk, fully at night.
            const lit = Math.min(1, dark * 1.6 + 0.12);

            ridges.material.color.copy(sky.horizon);
            forest.material.color.copy(sky.foliage);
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
                    arch.halo.opacity = 0.37 * dark;
                }

                if (arch.light) {
                    arch.light.intensity = 40 * dark;
                }
            }

            renderer.render(scene, camera);
        },
        resize,
        lighten() {
            if (quality.shadows) {
                quality.shadows = false;
                sky.shadows(false);
                renderer.shadowMap.enabled = false;
            } else if (quality.step < 2) {
                quality.step++;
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
            const resources = new Set<{ dispose: () => void }>();

            scene.traverse((object) => {
                if (object instanceof Mesh || object instanceof Points || object instanceof Sprite) {
                    // Sprites share an internal quad across scenes.
                    if (!(object instanceof Sprite)) {
                        resources.add(object.geometry);
                    }

                    for (const used of [object.material as Material | Material[]].flat()) {
                        const map = (used as MeshLambertMaterial).map;
                        if (map) {
                            resources.add(map);
                        }
                        resources.add(used);
                    }
                }

                if (object instanceof DirectionalLight) {
                    object.shadow.dispose();
                }

                if (object instanceof InstancedMesh) {
                    object.dispose();
                }
            });
            resources.forEach((resource) => resource.dispose());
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

    const length = Math.hypot(x, z) || 1;

    return [(x * cos - z * sin) / length, (x * sin + z * cos) / length];
}

function radians(value: number) {
    return (value * Math.PI) / 180;
}

function degrees(value: number) {
    return (value * 180) / Math.PI;
}
