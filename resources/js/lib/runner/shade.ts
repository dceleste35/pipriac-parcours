import { CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, Vector2 } from 'three';
import type { Texture, Vector3 } from 'three';

import type { Patch } from './air';
import type { RunnerPath, Vec3 } from './path';

/** A round spot on the ground: what touches it keeps the sky's light off, a lamp lights it. */
export interface Spot {
    x: number;
    z: number;
    radius: number;
    strength: number;
}

/** What stands on the ground and changes its light. Heights are above the ground. */
export interface Standing {
    firs: { position: Vec3; height: number; width: number; distance: number }[];
    /** Flat silhouettes, corner by corner, each with how far along the path it stands. */
    outlines: { corners: Vec3[]; distance: number }[];
    contacts: Spot[];
    lamps: Spot[];
}

/** The painted ground, shared by every surface that lies on it. */
export const shade = {
    shadeMap: { value: null as Texture | null },
    shadeFrom: { value: new Vector2() },
    shadeScale: { value: new Vector2() },
    /** The light of the lamps that hang over the ground. */
    shadeLamp: { value: new Color() },
    /** 1 while the sun shines, 0 once it is down: only then do its shadows show. */
    shadeSunny: { value: 0 },
};

/** Lights a surface lying on the ground with what was painted for the place it is at. */
export const SHADED: Patch = {
    key: 'shaded',
    uniforms: shade,
    vertex: {
        // Chunks of features the scene does not use are where code of its own goes.
        clipping_planes_pars_vertex: /* glsl */ `
            uniform vec2 shadeFrom;
            uniform vec2 shadeScale;
            varying vec2 vShade;
        `,
        shadowmap_vertex: 'vShade = (airPlace.xz - shadeFrom) * shadeScale;',
    },
    fragment: {
        aomap_pars_fragment: /* glsl */ `
            uniform sampler2D shadeMap;
            uniform vec3 shadeLamp;
            uniform float shadeSunny;
            varying vec2 vShade;
        `,
        aomap_fragment: /* glsl */ `
            vec3 shade = texture2D(shadeMap, vShade).rgb;

            reflectedLight.directDiffuse *= mix(1.0, shade.r, shadeSunny);
            reflectedLight.indirectDiffuse *= shade.g;
            reflectedLight.indirectDiffuse += diffuseColor.rgb * shadeLamp * shade.b;
        `,
    },
};

/** Shadows of a sun this low would run right across the picture: they stop getting longer. */
const LONGEST = 3.4;
/** How far around the path the ground is painted, in metres. */
const MARGIN = 32;

/** Where on the ground the shadow of a point falls, for a sun standing in the direction `sun`. */
export function shadowOf([x, height, z]: Vec3, sun: Pick<Vector3, 'x' | 'y' | 'z'>): [number, number] {
    const flat = Math.hypot(sun.x, sun.z) || 1;
    const reach = height * Math.min(flat / Math.max(sun.y, 1e-3), LONGEST);

    return [x - (sun.x / flat) * reach, z - (sun.z / flat) * reach];
}

/**
 * The light of the ground, painted once from above instead of being worked out at every frame: where the sun is
 * hidden (red), where the sky is (green), and where a lamp shines (blue). Each shadow points the way it will when
 * the runner gets there, since the sun moves along the run.
 */
export function paintShade(
    path: RunnerPath,
    size: number,
    { firs, outlines, contacts, lamps }: Standing,
    crown: HTMLCanvasElement,
    sunFrom: (distance: number) => Vector3,
) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    const [xs, zs] = [path.points.map((point) => point[0]), path.points.map((point) => point[2])];
    const [from, to] = [
        [Math.min(...xs) - MARGIN, Math.min(...zs) - MARGIN],
        [Math.max(...xs) + MARGIN, Math.max(...zs) + MARGIN],
    ];
    const scale = size / Math.max(to[0] - from[0], to[1] - from[1]);

    canvas.width = Math.ceil((to[0] - from[0]) * scale);
    canvas.height = Math.ceil((to[1] - from[1]) * scale);

    if (context) {
        const [shadow, contact, light] = [
            stamp(crown, '#00ffff'),
            stamp(softSpot(), '#ff00ff'),
            stamp(softSpot(), '#0000ff'),
        ];
        const place = ([x, z]: [number, number]): [number, number] => [(x - from[0]) * scale, (z - from[1]) * scale];

        context.fillStyle = '#ffff00';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.globalCompositeOperation = 'multiply';

        for (const { position, height, width, distance } of firs) {
            const [foot, tip] = [
                place([position[0], position[2]]),
                place(shadowOf([position[0], height, position[2]], sunFrom(distance))),
            ];
            const [alongX, alongY] = [tip[0] - foot[0], tip[1] - foot[1]];
            const across = (width * scale) / (Math.hypot(alongX, alongY) || 1);

            // The crown's picture laid on the ground: its foot at the tree's, its tip where the tip's shadow falls.
            context.setTransform(-alongY * across, alongX * across, -alongX, -alongY, tip[0], tip[1]);
            context.globalAlpha = 0.86;
            context.drawImage(shadow, -0.5, 0, 1, 1);
        }

        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalAlpha = 0.86;
        context.fillStyle = '#00ffff';

        for (const { corners, distance } of outlines) {
            const sun = sunFrom(distance);

            context.beginPath();
            corners.forEach((corner) => context.lineTo(...place(shadowOf(corner, sun))));
            context.fill();
        }

        const spread = (spots: Spot[], picture: HTMLCanvasElement) => {
            for (const { x, z, radius, strength } of spots) {
                const [left, top] = place([x - radius, z - radius]);

                context.globalAlpha = strength;
                context.drawImage(picture, left, top, radius * 2 * scale, radius * 2 * scale);
            }
        };

        spread(contacts, contact);
        context.globalCompositeOperation = 'lighter';
        spread(lamps, light);

        // Past the edge its last pixels go on repeating: they hold the light of any piece of forest floor.
        context.globalCompositeOperation = 'source-over';
        context.globalAlpha = 1;
        context.strokeStyle = '#88cc00';
        context.lineWidth = 4;
        context.strokeRect(0, 0, canvas.width, canvas.height);
    }

    const map = new CanvasTexture(canvas);

    map.colorSpace = NoColorSpace;
    map.flipY = false;
    map.magFilter = LinearFilter;
    map.minFilter = LinearMipmapLinearFilter;
    map.anisotropy = 2;
    shade.shadeMap.value = map;
    shade.shadeFrom.value.set(from[0], from[1]);
    shade.shadeScale.value.set(scale / canvas.width, scale / canvas.height);

    return map;
}

/** A picture's silhouette in one colour. */
function stamp(picture: HTMLCanvasElement, color: string) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = 64;
    canvas.height = Math.round((64 * picture.height) / picture.width);

    if (context) {
        context.drawImage(picture, 0, 0, canvas.width, canvas.height);
        context.globalCompositeOperation = 'source-in';
        context.fillStyle = color;
        context.fillRect(0, 0, canvas.width, canvas.height);
    }

    return canvas;
}

function softSpot() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = canvas.height = 64;

    if (context) {
        const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32);

        fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
        fade.addColorStop(0.35, 'rgba(0, 0, 0, 0.62)');
        fade.addColorStop(0.7, 'rgba(0, 0, 0, 0.17)');
        fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        context.fillStyle = fade;
        context.fillRect(0, 0, 64, 64);
    }

    return canvas;
}
