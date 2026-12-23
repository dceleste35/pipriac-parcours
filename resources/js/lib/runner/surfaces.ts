import type { Texture } from 'three';

import { light } from './air';
import type { Patch } from './air';

/*
 * What the scene's surfaces do with light, as code put into three's own shaders. The chunks of features the scene does
 * not use, such as environment maps, are where code of its own goes.
 */

/** How much of the fine detail there is still to see: all of it underfoot, less and less further off. */
const CLOSE = 'vClose = 1.0 / (1.0 + 0.012 * airDistance * airDistance);';

/** The forest floor takes a second, finer look at its own picture close to the eye, so it never blurs underfoot. */
export const SOIL: Patch = {
    key: 'soil',
    vertex: {
        envmap_pars_vertex: 'varying float vClose;',
        envmap_vertex: CLOSE,
    },
    fragment: {
        envmap_pars_fragment: 'varying float vClose;',
        map_fragment: /* glsl */ `
            vec3 soil = texture2D(map, vMapUv).rgb * 1.25;

            diffuseColor.rgb *= soil * mix(1.0, 0.4 + texture2D(map, vMapUv * 4.3 + 0.37).g, vClose);
        `,
    },
};

/**
 * The path after rain: stones that stay sharp underfoot, worn ruts, edges the grass eats into, and damp patches that
 * take the colour of the sky they face, so the path gleams towards the sun. `sheets` is where the patches are cut from.
 */
export function gravel(sheets: Texture): Patch {
    return {
        key: 'gravel',
        uniforms: { sheets: { value: sheets } },
        vertex: {
            envmap_pars_vertex: /* glsl */ `
                varying float vClose;
                varying vec2 vSpot;
                varying vec4 vMirror;
            `,
            envmap_vertex: /* glsl */ `
                ${CLOSE}
                vSpot = airPlace.xz;
                // Water lies level: it shows the sky as far above the horizon as the eye looks below it.
                vMirror = vec4(
                    airShown(airColor(vec3(airWay.x, abs(airWay.y), airWay.z))),
                    pow(1.0 - abs(airWay.y), 5.0)
                );
            `,
        },
        fragment: {
            envmap_pars_fragment: /* glsl */ `
                uniform sampler2D sheets;
                varying float vClose;
                varying vec2 vSpot;
                varying vec4 vMirror;
            `,
            map_fragment: /* glsl */ `
                float grit = texture2D(map, vSpot).g - 0.22;
                vec2 sheet = texture2D(sheets, vSpot * 0.052).rg;
                float middle = abs(vMapUv.x - 0.5);
                float rut = 1.0 - smoothstep(0.03, 0.13, abs(middle - 0.2));
                float moss = 0.7 * smoothstep(0.12, 0.0, middle) * smoothstep(0.42, 0.62, sheet.g);
                float wet = smoothstep(0.58, 0.7, sheet.r + 0.12 * rut + 0.25 * (0.5 - sheet.g) - 0.16 * grit);

                diffuseColor.rgb *= mix(vec3(0.36, 0.27, 0.17), vec3(0.2, 0.2, 0.11), moss)
                    * (1.0 + (2.6 * grit - 0.1) * (0.6 + 0.2 * vClose))
                    * (0.3 + 1.4 * sheet.g) * (1.0 - 0.42 * rut) * (1.0 - 0.45 * wet);
                diffuseColor.a = smoothstep(
                    0.03,
                    0.08,
                    0.44 - middle + 0.26 * (sheet.g - 0.5) + (0.16 + 0.3 * vClose) * grit
                );
            `,
            colorspace_fragment: /* glsl */ `
                #include <colorspace_fragment>
                gl_FragColor.rgb = mix(gl_FragColor.rgb, vMirror.rgb, vMirror.a * (0.05 + 0.3 * wet));
            `,
        },
    };
}

/**
 * The forest is lit tree by tree rather than lamp by lamp: each crown has a side turned to the sun and one in the
 * shade, its foot stands in its neighbours' shadow, and its tips let the light through when the runner faces it.
 */
export const FIR: Patch = {
    key: 'fir',
    uniforms: light,
    vertex: {
        envmap_pars_vertex: /* glsl */ `
            uniform vec3 skyLight;
            uniform vec3 keyLight;
            uniform vec3 keyWay;
            uniform vec3 beamLight;
            uniform vec3 beamWay;
            varying vec3 vLight;
            varying vec3 vThrough;
            varying float vThere;
        `,
        envmap_vertex: /* glsl */ `
            vec2 outward = (mat3(instanceMatrix) * vec3(position.x, 0.0, position.z)).xz;
            float facing = dot(outward, keyWay.xz) / max(length(outward) * length(keyWay.xz), 0.001);
            float open = smoothstep(0.05, 0.8, uv.y + 0.15 * facing);

            vLight = skyLight * (0.5 + 0.5 * uv.y)
                + keyLight * open * max(0.0, 0.2 + 0.8 * facing)
                + beamLight * smoothstep(0.84, 0.98, dot(airWay, beamWay)) / (1.0 + 0.01 * airDistance * airDistance);
            vThrough = 1.7 * keyLight * open * pow(max(dot(airWay, keyWay), 0.0), 6.0);
            // At the limit of sight a fir comes out of the mist needle by needle, instead of popping up before a hill.
            // Close by, a fan of branches seen edge on would give the cutout away: it thins out before that.
            vec2 along = normalize((mat3(instanceMatrix) * normal).xz);

            vThere = smoothstep(fogFar, 0.8 * fogFar, airDistance)
                * smoothstep(0.04, 0.22, abs(along.x * airWay.z - along.y * airWay.x));
        `,
    },
    fragment: {
        envmap_pars_fragment: /* glsl */ `
            varying vec3 vLight;
            varying vec3 vThrough;
            varying float vThere;
        `,
        color_fragment: /* glsl */ `
            diffuseColor.rgb *= vColor.rgb * (vLight + vThrough * smoothstep(0.03, 0.24, diffuseColor.g));
            diffuseColor.a *= vThere;
        `,
    },
};

/** Hills too far to have a colour of their own: the air at their feet, a little darker towards the crest. */
export const RIDGE: Patch = {
    key: 'ridge',
    vertex: {
        fog_vertex: 'vHaze = vec4(airShown(airColor(airWay)) * vColor.rgb, 1.0);',
    },
};

/** Blades and cloth let the light through when it comes from behind them, as much as `amount`, in GLSL. */
const sheer = (amount: string) => ({
    envmap_vertex: 'vSheer = keyLight * pow(max(dot(airWay, keyWay), 0.0), 3.0);',
    envmap_fragment: `outgoingLight += diffuseColor.rgb * vSheer * ${amount};`,
});

/** Grass bends from the root up, each tuft in its own time. Lies on shaded ground: see `SHADED`. */
export const GRASS: Patch = {
    key: 'grass',
    uniforms: light,
    vertex: {
        envmap_pars_vertex: /* glsl */ `
            uniform vec3 keyLight;
            uniform vec3 keyWay;
            varying vec3 vSheer;
        `,
        begin_vertex: /* glsl */ `
            float gust = sin(airWind + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.45);
            vec3 transformed = position + vec3(0.09, 0.0, 0.06) * gust * uv.y * uv.y;
        `,
        envmap_vertex: sheer('').envmap_vertex,
    },
    fragment: {
        envmap_pars_fragment: 'varying vec3 vSheer;',
        envmap_fragment: sheer('0.5 * vMapUv.y * mix(1.0, shade.r, shadeSunny)').envmap_fragment,
    },
};

/** Printed cloth gives back some of its own print, as shaded as the rest, without looking its picture up twice. */
export const PRINT: Patch = {
    key: 'print',
    fragment: { emissivemap_fragment: 'totalEmissiveRadiance *= diffuseColor.rgb;' },
};

/** Taut coated cloth full of air: it takes the sky at its edges, a soft glint of the sun, and one of the headlamp. */
export const INFLATED: Patch = {
    key: 'inflated',
    uniforms: light,
    vertex: {
        envmap_pars_vertex: /* glsl */ `
            uniform vec3 skyLight;
            uniform vec3 keyLight;
            uniform vec3 keyWay;
            uniform vec3 beamLight;
            uniform vec3 beamWay;
            varying vec3 vSheer;
            varying vec3 vGloss;
        `,
        envmap_vertex: /* glsl */ `
            ${sheer('').envmap_vertex}

            vec3 outside = inverseTransformDirection(transformedNormal, viewMatrix);
            float facing = max(-dot(airWay, outside), 0.0);

            vGloss = 0.1 * skyLight * pow(1.0 - facing, 3.0)
                + 0.16 * keyLight * pow(max(dot(outside, normalize(keyWay - airWay)), 0.0), 14.0)
                + 0.14 * beamLight * smoothstep(0.8, 0.98, dot(airWay, beamWay)) * pow(facing, 24.0);
            // Cloth painted darker is duller too: a banner hung flat would turn white all at once.
            vGloss *= color.r * color.r;
        `,
    },
    fragment: {
        envmap_pars_fragment: /* glsl */ `
            varying vec3 vSheer;
            varying vec3 vGloss;
        `,
        envmap_fragment: `${sheer('0.2').envmap_fragment}\noutgoingLight += vGloss;`,
    },
};

/**
 * Folds start at the pole and run down the cloth of a flag: they travel along it as the runner goes by. Its geometry
 * holds, for depth, how far each point is from the pole. Flags are printed side by side on one picture, in order.
 */
export const CLOTH: Patch = {
    key: 'cloth',
    uniforms: light,
    vertex: {
        envmap_pars_vertex: /* glsl */ `
            uniform vec3 keyLight;
            uniform vec3 keyWay;
            varying vec3 vSheer;
            varying float vFold;
        `,
        beginnormal_vertex: /* glsl */ `
            float gust = airWind * 1.7 + float(gl_InstanceID) * 2.1;
            float fold = position.y * 2.3 + position.x * 6.5 - gust;
            float ripple = position.x * 9.0 - position.y * 5.0 - gust * 1.6;
            float slack = 0.13 * position.z;
            vec3 objectNormal = normalize(vec3(
                -0.1 * sin(fold) - slack * (6.5 * cos(fold) + 2.7 * cos(ripple)),
                -slack * (2.3 * cos(fold) - 1.5 * cos(ripple)),
                1.0
            ));
        `,
        begin_vertex: /* glsl */ `
            vec3 transformed = vec3(position.xy, slack * (sin(fold) + 0.3 * sin(ripple)));

            vFold = 0.7 * cos(fold) + 0.3 * cos(ripple);
            vMapUv.x += float(gl_InstanceID) * mapTransform[0][0];
        `,
        envmap_vertex: sheer('').envmap_vertex,
    },
    fragment: {
        envmap_pars_fragment: /* glsl */ `
            varying vec3 vSheer;
            varying float vFold;
        `,
        color_fragment: 'diffuseColor.rgb *= 0.82 + 0.32 * vFold;',
        envmap_fragment: sheer('0.5').envmap_fragment,
    },
};

/** Light adds up: it fades with distance rather than turn into sky, and takes no grain. */
const ADDED = 'gl_FragColor.rgb *= (1.0 - airRim()) * (1.0 - vHaze.a);';

/** Halos turn to face the runner. */
export const HALO: Patch = {
    key: 'halo',
    vertex: {
        project_vertex: /* glsl */ `
            vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);

            mvPosition.xy += position.xy * instanceMatrix[0].x;
            gl_Position = projectionMatrix * mvPosition;
        `,
    },
    fragment: { fog_fragment: ADDED },
};

/** A shaft of sunlight: a strip that lies along the light and turns about it to face the runner. */
export const SHAFT: Patch = {
    key: 'shaft',
    uniforms: light,
    vertex: {
        envmap_pars_vertex: /* glsl */ `
            uniform vec3 keyLight;
            uniform vec3 keyWay;
            varying vec3 vShaft;
            varying vec2 vAcross;
        `,
        project_vertex: /* glsl */ `
            vec3 middle = instanceMatrix[3].xyz;
            vec3 across = normalize(cross(keyWay, middle - cameraPosition)) * instanceMatrix[0].x;
            vec4 mvPosition = viewMatrix * vec4(
                middle + keyWay * instanceMatrix[1].y * position.y + across * position.x,
                1.0
            );

            gl_Position = projectionMatrix * mvPosition;

            // As deep as its middle all along: a fir stands before it or behind it, and is never sliced by it.
            vec4 depth = projectionMatrix * viewMatrix * vec4(middle, 1.0);
            gl_Position.z = depth.z / depth.w * gl_Position.w;
        `,
        envmap_vertex: /* glsl */ `
            // Seen when looking towards the light, but neither end on nor while running through it.
            float towards = max(dot(airWay, keyWay), 0.0);

            vShaft = keyLight * 1.6 * towards * towards * (1.0 - pow(towards, 8.0)) * smoothstep(0.1, 0.17, keyWay.y)
                * smoothstep(7.0, 20.0, airDistance) * smoothstep(75.0, 40.0, airDistance);
            vAcross = position.xy * 2.0;
        `,
    },
    fragment: {
        envmap_pars_fragment: /* glsl */ `
            varying vec3 vShaft;
            varying vec2 vAcross;
        `,
        map_fragment: /* glsl */ `
            vec2 soft = 1.0 - vAcross * vAcross;

            diffuseColor.rgb = vShaft * soft.x * soft.x * soft.y * soft.y;
        `,
        fog_fragment: ADDED,
    },
};
