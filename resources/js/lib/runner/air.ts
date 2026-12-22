import { Color, ShaderChunk, Vector2, Vector3 } from 'three';
import type { IUniform, Material } from 'three';

/**
 * The air of the scene, shared by the sky and by everything the distance fades: one function of where the eye
 * looks gives both, so a far fir melts into the very piece of sky behind it, brighter towards the sun.
 */
export const air = {
    airHorizon: { value: new Color() },
    airZenith: { value: new Color() },
    /** What the sun adds to the sky around it. */
    airGlow: { value: new Color() },
    airSun: { value: new Vector3(0, 1, 0) },
    airMoon: { value: new Vector3(0, 1, 0) },
    /** 0 by day, 1 in the dark. */
    airNight: { value: 0 },
    /** Size of the picture in pixels, for its darker rim. */
    airFrame: { value: new Vector2(1, 1) },
    /** Shifts the grain from one frame to the next. */
    airGrain: { value: 0 },
    /** Moves the grass and the flags. It follows the runner: nothing stirs, or is drawn, while they stand still. */
    airWind: { value: 0 },
};

/** The light of the moment, for what grows: the forest and the grass are not lit by three's own lamps alone. */
export const light = {
    /** What the whole sky gives. */
    skyLight: { value: new Color() },
    /** The sun, then the moon once it has taken over: its light, and where it stands. */
    keyLight: { value: new Color() },
    keyWay: { value: new Vector3(0, 1, 0) },
    /** The runner's headlamp, and where it points. */
    beamLight: { value: new Color() },
    beamWay: { value: new Vector3(0, 0, -1) },
};

/** The colour of the air in a direction. */
export const AIR = /* glsl */ `
    uniform vec3 airHorizon;
    uniform vec3 airZenith;
    uniform vec3 airGlow;
    uniform vec3 airSun;
    uniform vec3 airMoon;
    uniform float airNight;

    vec3 airColor(vec3 way) {
        vec3 color = mix(airHorizon, airZenith, 1.0 - exp(-6.5 * max(way.y, 0.0)));
        float sun = max(0.0, 1.0 - dot(way, airSun));
        float moon = max(0.0, 1.0 - dot(way, airMoon));
        vec3 light = airGlow * (0.8 / (1.0 + 11.0 * sun + 230.0 * sun * sun) + 1.5 / (1.0 + 110.0 * sun))
            + airNight * vec3(0.44, 0.65, 1.0) * 0.12 / (1.0 + 60.0 * moon);

        // Light is laid over the colour like a screen: it turns to white without ever clipping.
        return 1.0 - (1.0 - color) * exp(-light);
    }

    // To the shades a screen shows, where three mixes its own fog too.
    vec3 airShown(vec3 color) {
        return mix(1.055 * pow(color, vec3(0.41666)) - 0.055, color * 12.92, vec3(lessThanEqual(color, vec3(0.0031308))));
    }
`;

/** The finish of the picture: a darker rim, and the grain of a film. */
export const FINISH = /* glsl */ `
    uniform vec2 airFrame;
    uniform float airGrain;

    float airRim() {
        vec2 off = gl_FragCoord.xy / airFrame - 0.5;

        return 0.45 * clamp(3.0 * dot(off, off) - 0.5, 0.0, 1.0);
    }

    // The grain also hides the steps of a sky drawn in 256 shades.
    vec3 airFinish(vec3 color) {
        vec3 seed = fract(vec3(gl_FragCoord.xyx + airGrain) * 0.1031);
        seed += dot(seed, seed.yzx + 33.33);

        // What shines holds against the rim, as it does on film: the sun keeps its white in a corner.
        return mix(color, vec3(0.051, 0.051, 0.059), airRim() * (1.0 - 0.75 * color.g * color.g))
            + (fract((seed.x + seed.y) * seed.z) - 0.5) * 0.024;
    }
`;

/** Code put in place of three's own shader chunks, by chunk name. */
type Chunks = Record<string, string>;

export interface Patch {
    /** Tells one patch from another, for three's cache of compiled programs. */
    key: string;
    uniforms?: Record<string, IUniform>;
    vertex?: Chunks;
    fragment?: Chunks;
}

// Haze changes so slowly from place to place that each corner works it out for its face: for every pixel, it weighed on phones.
const VERTEX: Chunks = {
    fog_pars_vertex: /* glsl */ `
        uniform float fogNear;
        uniform float fogFar;
        uniform float airWind;
        varying vec4 vHaze;
        ${AIR}
    `,
    worldpos_vertex: /* glsl */ `
        vec4 airPlace = vec4(transformed, 1.0);

        #ifdef USE_INSTANCING
            airPlace = instanceMatrix * airPlace;
        #endif

        airPlace = modelMatrix * airPlace;

        // From the eye to here, in metres.
        vec3 airWay = airPlace.xyz - cameraPosition;
        float airDistance = length(airWay);
        airWay /= airDistance;
    `,
    fog_vertex: /* glsl */ `
        // Mist lies low among the trees; at the limit of sight everything is sky.
        float airMist = 0.42 * exp(-0.2 * max(airPlace.y - cameraPosition.y + 1.6, 0.0))
            * (1.0 - exp(-0.014 * max(airDistance - 9.0, 0.0)));

        vHaze = vec4(
            airShown(airColor(airWay)),
            1.0 - (1.0 - smoothstep(fogNear, fogFar, airDistance)) * (1.0 - airMist)
        );
    `,
};

const FRAGMENT: Chunks = {
    fog_pars_fragment: /* glsl */ `
        varying vec4 vHaze;
        ${FINISH}
    `,
    fog_fragment: 'gl_FragColor.rgb = airFinish(mix(gl_FragColor.rgb, vHaze.rgb, vHaze.a));',
};

/** Lamps are skipped while they are off, which is most of the run. three works them out all the same. */
export const LAMPS = ShaderChunk.lights_fragment_begin.replace(
    /(get(?:Point|Spot)LightInfo\( (\w+), geometryPosition, directLight \);)([^]*?)(RE_Direct\([^\n]+;)/g,
    'if ( $2.color.r > 0.0 ) {\n$1$3$4\n}',
);

/** Puts a material in the scene's air: it fades with distance, and takes the finish of the picture. */
export function airy<M extends Material>(material: M, ...patches: Patch[]): M {
    const lamps = 'isMeshLambertMaterial' in material ? { lights_fragment_begin: LAMPS } : {};

    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, air, ...patches.map((patch) => patch.uniforms));
        shader.vertexShader = put(
            Object.assign({}, VERTEX, ...patches.map((patch) => patch.vertex)),
            shader.vertexShader,
        );
        shader.fragmentShader = put(
            Object.assign({}, FRAGMENT, lamps, ...patches.map((patch) => patch.fragment)),
            shader.fragmentShader,
        );
    };
    material.customProgramCacheKey = () => ['air', ...patches.map((patch) => patch.key)].join();

    return material;
}

/** Fails loudly when a new version of three no longer has a chunk, rather than drawing without it. */
export function put(chunks: Chunks, shader: string) {
    return Object.entries(chunks).reduce((source, [name, code]) => {
        const include = `#include <${name}>`;

        if (!source.includes(include)) {
            throw new Error(`three no longer includes ${name}`);
        }

        return source.replace(include, () => code);
    }, shader);
}
