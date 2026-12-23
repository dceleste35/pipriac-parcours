import {
    ACESFilmicToneMapping,
    Fog,
    InstancedMesh,
    Mesh,
    PerspectiveCamera,
    PointLight,
    Points,
    Scene,
    WebGLRenderer,
} from 'three';
import type { Material, MeshBasicMaterial, MeshLambertMaterial } from 'three';

import logoUrl from '../../../images/logo-perdrilaise.webp';
import type { OutlinePoint } from '../../types';
import { air } from './air';
import { framing, radians } from './framing';
import { forwardAt, pathFromOutline, pointAt, proceduralPath } from './path';
import type { Vec3 } from './path';
import { renderRatio } from './resolution';
import {
    ARCH,
    DETAIL,
    PALETTE,
    archSkin,
    buildArch,
    buildRidges,
    buildShafts,
    buildFirs,
    buildGround,
    buildProp,
    buildTrack,
    buildUndergrowth,
} from './scenery';
import type { Lamp, RaceFlag, StageProp, Stand } from './scenery';
import { paintShade, shade } from './shade';
import type { Standing } from './shade';
import { buildSky, SUNSET_AT } from './sky';
import { noiseTile } from './textures';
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
    /** Draws the same view once more, as sharp as on a computer: for a phone whose runner stands still. */
    rest: (progress: number) => void;
    /** Fits the view to its box. The vanishing point moves away from where the panels sit. */
    resize: (width: number, height: number, panels: 'side' | 'below') => void;
    /** Gives up this many steps of sharpness for speed, or takes them back. */
    soften: (step: number) => void;
    /** What the last frame cost to draw, to keep the scene within what a phone can do. */
    cost: () => { triangles: number; calls: number };
    dispose: () => void;
}

const EYE_HEIGHT = 1.62;
const LOOK_AHEAD = 14;
/** The eyes rest a little below the horizon, on the path rather than on the sky. */
const LOOK_DOWN = 0.35;
/** The camera rises and falls a little with the ground covered, like a head does over a few strides. */
const SWAY = { height: 0.05, every: 9 };
/** How far before each line the run starts and ends, so the arch fills the view at both stops. */
const BEFORE_LINE = { start: 15, finish: 20 };
const PAST_LAST_STOP = 60;
/** How steeply the runner looks up at the top of the start arch from the first stop. */
const CROWN = (ARCH.leg + ARCH.radius + ARCH.tube - EYE_HEIGHT + LOOK_DOWN) / BEFORE_LINE.start;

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
    const renderer = new WebGLRenderer({
        canvas,
        // A phone smooths edges almost for free, on the tile it draws. An old laptop pays for them in full.
        antialias: detail === 'full' || window.matchMedia('(pointer: coarse)').matches,
        powerPreference: detail === 'light' ? 'low-power' : 'default',
    });
    let softened = 0;
    let resting = false;
    let box: [number, number, 'side' | 'below'] | null = null;
    let aside = 0;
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

    renderer.toneMapping = ACESFilmicToneMapping;

    const sheets = noiseTile(level.fineTextures ? 256 : 128);
    const ground = buildGround(path, level);

    await breath();
    const track = buildTrack(path, sheets, level);
    const clearings: Vec3[] = [];
    const lights: MeshBasicMaterial[] = [];
    const lamps: Lamp[] = [];
    const stands: Stand[] = [...ground.stands];
    const standing: Standing = { firs: [], outlines: [], contacts: [], lamps: [] };

    scene.add(camera, ground.mesh, track);

    props.forEach((kind, stage) => {
        if (kind) {
            const prop = buildProp(kind, path, stops[stage], flags, emblems, logo);

            scene.add(prop.group);
            const [x, , z] = pointAt(path, stops[stage] + 16);
            stands.push({ object: prop.group, centre: [x, z], radius: 22 });
            clearings.push(...prop.clearings);
            lights.push(...prop.lights);
            lamps.push(...prop.lamps);
            standing.outlines.push(...prop.standing.outlines);
            standing.contacts.push(...prop.standing.contacts);
            standing.lamps.push(...prop.standing.lamps);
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
    const ridges = buildRidges(ground);
    await breath();

    const forest = buildFirs(ground, clearings, level, renderer.getContextAttributes().antialias === true);
    const undergrowth = buildUndergrowth(path, ground, level);

    await breath();
    stands.push(...forest.stands, ...undergrowth.stands);
    for (const { group } of arches) {
        stands.push({ object: group, centre: [group.position.x, group.position.z], radius: 10 });
    }

    const shafts = buildShafts(path, distanceAt(SUNSET_AT * legs) + 40);

    scene.add(...arches.map((arch) => arch.group), forest.group, undergrowth.group, ridges, shafts);

    for (const { outlines, contacts, lamp } of arches) {
        standing.outlines.push(...outlines);
        standing.contacts.push(...contacts);

        if (lamp) {
            lamps.push(lamp);
        }
    }

    // Never hidden with the props: a change in the number of lights would recompile every shader on scroll.
    const lamp = new PointLight(PALETTE.bulb, 0, 30, 1.5);

    scene.add(lamp);

    // The runner should face the sunset when it happens, and find the moon over the finish.
    const [eyeX, , eyeZ] = pointAt(path, last);
    const [archX, , archZ] = pointAt(path, path.finish);
    const sky = buildSky(
        scene,
        camera,
        turned(forwardAt(path, first), 14),
        turned(forwardAt(path, distanceAt(SUNSET_AT * legs)), 10),
        turned([archX - eyeX, archZ - eyeZ], 6),
        sheets,
    );

    // Each shadow falls the way it will when the runner sees it, a few strides before getting there.
    const ahead = 16;

    for (const fir of forest.firs) {
        standing.firs.push(fir);
        standing.contacts.push({
            x: fir.position[0],
            z: fir.position[2],
            radius: fir.width * 0.42,
            strength: 0.55,
        });
    }

    const shadows = paintShade(path, level.fineTextures ? 2048 : 1024, standing, forest.crown, (distance) =>
        sky.sunAt((distance - ahead - first) / (last - first)),
    );

    // The driver compiles the shaders while the page goes on answering, rather than all at once at the first frame.
    await renderer.compileAsync(scene, camera);

    const refreshments = props.indexOf('refreshments');
    const resize = (width: number, height: number, panels: 'side' | 'below') => {
        box = [width, height, panels];
        const ratio = renderRatio(width, height, window.devicePixelRatio, resting ? 'full' : detail, softened);

        if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
            renderer.setDrawingBufferSize(width, height, ratio);
        }
        renderer.getDrawingBufferSize(air.airFrame.value);

        const view = framing(width, height, panels, CROWN);

        aside = view.aside;
        camera.aspect = width / height;
        camera.fov = view.fov;
        camera.setViewOffset(width, height, -width * view.right, height * view.up, width, height);
    };

    const settle = (rest: boolean) => {
        if (rest !== resting) {
            resting = rest;

            if (box) {
                resize(...box);
            }
        }
    };

    const draw = (progress: number) => {
        const distance = distanceAt(progress);
        const [x, y, z] = pointAt(path, distance);
        const [aheadX, aheadY, aheadZ] = pointAt(path, lookAt(distance));
        const sway = Math.sin((distance / SWAY.every) * Math.PI * 2) * SWAY.height;

        camera.position.set(x, y + EYE_HEIGHT + sway, z);
        camera.lookAt(aheadX, aheadY + EYE_HEIGHT - LOOK_DOWN, aheadZ);
        // Until the runner sets off, the arch stands clear of the title.
        camera.rotateY(radians(aside) * ease(1 - progress / 0.35));
        // In portrait, glance towards the stand so the sign stays inside the narrow field of view.
        if (refreshments >= 0 && camera.aspect < 0.9) {
            const glance = ease(1 - Math.abs(progress - refreshments) / 0.35);
            camera.rotateY(-radians(10) * glance * ease((0.9 - camera.aspect) / 0.4));
        }
        sky.update(progress / legs, camera);
        air.airGrain.value = (distance * 61) % 97;
        air.airWind.value = distance * 0.15;

        // Past what the fog lets through, a part of the forest costs its triangles and shows nothing.
        const sight = scene.fog instanceof Fog ? scene.fog.far : Infinity;

        for (const stand of stands) {
            const dx = stand.centre[0] - x;
            const dz = stand.centre[1] - z;
            const range = Math.min(sight, stand.within ?? Infinity) + stand.radius;

            stand.object.visible = dx * dx + dz * dz < range * range;
        }

        shafts.visible = shade.shadeSunny.value > 0;

        const dark = sky.darkness();
        // What shines comes on as the light goes: a little at dusk, fully at night.
        const lit = Math.min(1, dark * 1.6 + 0.4 * ease((progress / legs - 0.3) / 0.2));

        shade.shadeLamp.value.set(PALETTE.bulb).multiplyScalar(2.2 * lit);

        for (const halo of lights) {
            halo.opacity = 0.35 + 0.65 * lit;
        }

        if (lamps.length > 0) {
            const gap = (spot: Lamp) => Math.abs(spot.distance - distance);
            const nearest = lamps.reduce((best, spot) => (gap(spot) < gap(best) ? spot : best));

            lamp.position.copy(nearest.position);
            lamp.distance = nearest.range;
            // Out by the time the runner is between two of them, where it changes place.
            lamp.intensity = nearest.power * lit * ease((52 - gap(nearest)) / 12);

            for (const { cloth } of lamps) {
                if (cloth) {
                    cloth.emissiveIntensity = 0.55 * lit;
                }
            }
        }

        for (const arch of arches) {
            if (arch.bulbs) {
                arch.bulbs.opacity = 0.2 + 0.8 * dark;
            }
        }

        renderer.render(scene, camera);
    };

    return {
        render(progress) {
            settle(false);
            draw(progress);
        },
        rest(progress) {
            // A device that struggles has other things to do than one more, larger frame.
            if (detail === 'light' && softened === 0) {
                settle(true);
                draw(progress);
            }
        },
        resize,
        soften(step) {
            if (step === softened) {
                return;
            }

            softened = step;

            if (box) {
                resize(...box);
            }
        },
        cost: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
        dispose() {
            const resources = new Set<{ dispose: () => void }>();

            scene.traverse((object) => {
                if (object instanceof Mesh || object instanceof Points) {
                    resources.add(object.geometry);

                    for (const used of [object.material as Material | Material[]].flat()) {
                        const map = (used as MeshLambertMaterial).map;
                        if (map) {
                            resources.add(map);
                        }
                        resources.add(used);
                    }
                }

                if (object instanceof InstancedMesh) {
                    object.dispose();
                }
            });
            resources.forEach((resource) => resource.dispose());
            shadows.dispose();
            sheets.dispose();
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
