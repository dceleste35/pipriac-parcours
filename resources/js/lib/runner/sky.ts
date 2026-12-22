import {
    BackSide,
    BufferAttribute,
    BufferGeometry,
    Color,
    DirectionalLight,
    Fog,
    HemisphereLight,
    Mesh,
    Points,
    PointsMaterial,
    ShaderMaterial,
    SphereGeometry,
    SpotLight,
    Vector3,
} from 'three';
import type { Camera, Scene, Texture } from 'three';

import { AIR, FINISH, air, light } from './air';
import { shade } from './shade';
import { ease } from './timeline';

/** The sky and its light at one moment of the run. `at` goes from 0, at the start line, to 1, at the finish. */
interface Moment {
    at: number;
    zenith: string;
    /** Also the colour of the fog, so the plain melts into the sky. */
    horizon: string;
    /** How far one sees before the fog takes over, in metres. */
    sight: number;
    sun: string;
    sunlight: number;
    /** Degrees above the horizon. */
    sunHeight: number;
    skylight: string;
    groundlight: string;
    ambient: number;
    moonlight: number;
    stars: number;
    headlamp: number;
}

/** A run that starts under a low, hazy afternoon sun, meets the sunset three quarters of the way and ends by headlamp. */
const DAY: Moment[] = [
    {
        at: 0,
        zenith: '#0f4f82',
        horizon: '#a6bcbc',
        sight: 168,
        sun: '#ffbf6b',
        sunlight: 5.2,
        sunHeight: 13,
        skylight: '#a3c4de',
        groundlight: '#4b5638',
        ambient: 1.75,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.34,
        zenith: '#1c4678',
        horizon: '#d6b596',
        sight: 160,
        sun: '#ffb45c',
        sunlight: 5.2,
        sunHeight: 11,
        skylight: '#a9b4cc',
        groundlight: '#4c4632',
        ambient: 1.5,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.54,
        zenith: '#2c2c60',
        horizon: '#ee8b52',
        sight: 146,
        sun: '#ff8a3c',
        sunlight: 5.6,
        sunHeight: 7,
        skylight: '#9a86ac',
        groundlight: '#3a2a20',
        ambient: 1.35,
        moonlight: 0,
        stars: 0.05,
        headlamp: 0,
    },
    {
        at: 0.72,
        zenith: '#171d4c',
        horizon: '#a84c58',
        sight: 124,
        sun: '#ff5636',
        sunlight: 0,
        sunHeight: -3,
        skylight: '#86619a',
        groundlight: '#2a1a34',
        ambient: 1.7,
        moonlight: 0,
        stars: 0.35,
        headlamp: 0.3,
    },
    {
        at: 0.87,
        zenith: '#050818',
        horizon: '#283965',
        sight: 118,
        sun: '#ff5636',
        sunlight: 0,
        sunHeight: -14,
        skylight: '#2b3c74',
        groundlight: '#0e111e',
        ambient: 0.85,
        moonlight: 0.5,
        stars: 1,
        headlamp: 1,
    },
    {
        at: 1,
        zenith: '#040713',
        horizon: '#1f3056',
        sight: 108,
        sun: '#ff5636',
        sunlight: 0,
        sunHeight: -20,
        skylight: '#28376c',
        groundlight: '#0d101c',
        ambient: 0.78,
        moonlight: 0.55,
        stars: 1,
        headlamp: 1,
    },
];

/** The last turn of the sun before it slips behind the hills. */
export const SUNSET_AT = 0.56;
const DOME_RADIUS = 1500;
const HEADLAMP_CANDELA = 86;
const MOON_HEIGHT = 15;

export interface Sky {
    /** Sets the sky, the lights and the fog for a moment of the run, around where the camera now stands. */
    update: (at: number, camera: Camera) => void;
    /** Where the sun stands at a moment of the run, as a direction. */
    sunAt: (at: number) => Vector3;
    /** 0 by day, 1 in the dark: for what should only glow at night. */
    darkness: () => number;
}

/**
 * Builds the sky into the scene. The sun sets in `sunset`, a compass-like direction on the ground chosen so the
 * runner faces it at dusk, and the moon rises in `moonrise`.
 */
export function buildSky(
    scene: Scene,
    camera: Camera,
    afternoon: [number, number],
    sunset: [number, number],
    moonrise: [number, number],
    sheets: Texture,
): Sky {
    const dome = new Mesh(
        new SphereGeometry(DOME_RADIUS, 24, 12),
        new ShaderMaterial({
            side: BackSide,
            depthWrite: false,
            fog: false,
            uniforms: { ...air, sheets: { value: sheets } },
            vertexShader: /* glsl */ `
                varying vec3 vDirection;

                void main() {
                    vDirection = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform sampler2D sheets;
                varying vec3 vDirection;
                ${AIR}
                ${FINISH}

                void main() {
                    vec3 way = normalize(vDirection);
                    vec3 color = airColor(way);
                    float sun = max(0.0, 1.0 - dot(way, airSun));
                    float moon = max(0.0, 1.0 - dot(way, airMoon));

                    // Thin, high clouds combed by the wind, lit from where the sun is.
                    vec2 ceiling = way.xz / (max(way.y, 0.0) + 0.16);
                    float veil = texture2D(sheets, ceiling * vec2(0.05, 0.13)).r * 0.62
                        + texture2D(sheets, ceiling * vec2(0.17, 0.47)).g * 0.38;

                    veil = smoothstep(0.45, 0.78, veil) * smoothstep(0.015, 0.2, way.y);
                    vec3 lining = airHorizon * 0.9 + airGlow * (0.12 + 0.5 / (1.0 + 7.0 * sun))
                        + airNight * vec3(0.05, 0.07, 0.1) / (1.0 + 12.0 * moon);
                    color = mix(color, min(lining, 1.0), veil * 0.55);

                    // The sun has no edge: a white heart that spills into its own colour.
                    vec3 light = (airGlow + 0.55 * airGlow.r) * (3.2 / (1.0 + 1500.0 * sun) + 3.0 * exp(-9000.0 * sun));

                    if (airNight > 0.0) {
                        // The moon keeps its grey seas.
                        float seas = 1.0 - 0.5 * smoothstep(0.42, 0.66, texture2D(sheets, way.xy * 9.0).g);

                        light += airNight * vec3(0.6, 0.75, 1.0) * 0.34 / (1.0 + 1500.0 * moon)
                            + airNight * vec3(1.0, 0.98, 0.93) * 1.9 * seas * smoothstep(0.0002, 0.00017, moon);
                    }

                    gl_FragColor = vec4(airFinish(airShown(1.0 - (1.0 - color) * exp(-light))), 1.0);
                }
            `,
        }),
    );
    // Shade only the sky pixels left uncovered by the opaque scenery.
    dome.renderOrder = 2;
    dome.frustumCulled = false;

    const stars = new Points(
        starField(),
        new PointsMaterial({
            color: '#ffffff',
            size: 1.6,
            sizeAttenuation: false,
            vertexColors: true,
            transparent: true,
            depthWrite: false,
            fog: false,
        }),
    );
    stars.renderOrder = -1;
    stars.frustumCulled = false;

    const skylight = new HemisphereLight();
    const sunlight = new DirectionalLight();
    const moonlight = new DirectionalLight('#8fa6ff');

    const headlamp = new SpotLight('#fff0d4', 0, 75, 0.55, 0.7, 1.35);

    // The lamp sits on the runner's forehead and looks a little down, where the feet will land.
    headlamp.position.set(0, 0.15, 0);
    headlamp.target.position.set(0, -0.2, -1);
    camera.add(headlamp, headlamp.target);

    scene.fog = new Fog('#ffffff', 30, 300);
    scene.add(dome, stars, skylight, sunlight, sunlight.target, moonlight, moonlight.target);

    const [towardsSun, towardsMoon, horizon] = [air.airSun.value, air.airMoon.value, air.airHorizon.value];
    const tint = new Color();
    const start = Math.atan2(afternoon[1], afternoon[0]);
    const turn = Math.atan2(sunset[1], sunset[0]) - start;
    const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
    let dark = 0;

    const aimSun = (target: Vector3, at: number) => {
        const [from, to, share] = around(at);
        const azimuth = start + arc * ease(at / SUNSET_AT);

        return aim(
            target,
            [Math.cos(azimuth), Math.sin(azimuth)],
            from.sunHeight + (to.sunHeight - from.sunHeight) * share,
        );
    };

    return {
        update(at, viewer) {
            const [from, to, share] = around(at);
            const blend = (pick: (moment: Moment) => number) => pick(from) + (pick(to) - pick(from)) * share;
            const tinted = (target: Color, pick: (moment: Moment) => string) =>
                target.set(pick(from)).lerp(tint.set(pick(to)), share);
            const fog = scene.fog as Fog;

            aimSun(towardsSun, at);
            aim(towardsMoon, moonrise, MOON_HEIGHT * blend((moment) => moment.stars));
            tinted(horizon, (moment) => moment.horizon);
            dark = blend((moment) => moment.stars);

            tinted(air.airZenith.value, (moment) => moment.zenith);
            tinted(air.airGlow.value, (moment) => moment.sun).multiplyScalar(
                (1 - dark) * ease((towardsSun.y + 0.2) / 0.2),
            );
            air.airNight.value = dark;
            dome.position.copy(viewer.position);

            fog.far = blend((moment) => moment.sight);
            fog.near = fog.far * 0.035;

            stars.visible = dark > 0;
            stars.position.copy(viewer.position);
            stars.material.opacity = dark;

            tinted(skylight.color, (moment) => moment.skylight);
            tinted(skylight.groundColor, (moment) => moment.groundlight);
            skylight.intensity = blend((moment) => moment.ambient);

            tinted(sunlight.color, (moment) => moment.sun);
            sunlight.intensity = blend((moment) => moment.sunlight);
            sunlight.position.copy(viewer.position).addScaledVector(towardsSun, 200);
            sunlight.target.position.copy(viewer.position);

            moonlight.intensity = blend((moment) => moment.moonlight);
            moonlight.position.copy(viewer.position).addScaledVector(towardsMoon, 100);
            moonlight.target.position.copy(viewer.position);

            headlamp.intensity = HEADLAMP_CANDELA * blend((moment) => moment.headlamp);
            shade.shadeSunny.value = ease(sunlight.intensity / 0.5);

            // The moon takes over once the sun has nothing left to give, so the change of side never shows.
            const key = sunlight.intensity > 0 ? sunlight : moonlight;

            light.keyWay.value.copy(key === sunlight ? towardsSun : towardsMoon);
            light.keyLight.value.copy(key.color).multiplyScalar(key.intensity * 0.6);
            light.skyLight.value.copy(skylight.color).multiplyScalar(skylight.intensity * 0.5);
            light.beamLight.value.copy(headlamp.color).multiplyScalar(headlamp.intensity * 0.012);
            light.beamWay.value.copy(headlamp.target.position).sub(headlamp.position).normalize();
            light.beamWay.value.applyQuaternion(viewer.quaternion);
        },
        sunAt: (at) => aimSun(new Vector3(), at),
        darkness: () => dark,
    };
}

/** The two moments `at` falls between, and how far it is from the first to the second. */
function around(at: number): [Moment, Moment, number] {
    const clamped = Math.min(Math.max(at, 0), 1);
    const next = Math.max(
        1,
        DAY.findIndex((moment) => moment.at >= clamped),
    );
    const [from, to] = [DAY[next - 1], DAY[next]];

    return [from, to, (clamped - from.at) / (to.at - from.at)];
}

/** Points `target` from the ground direction `[x, z]`, raised `height` degrees above the horizon. */
function aim(target: Vector3, [x, z]: [number, number], height: number) {
    const angle = (height * Math.PI) / 180;

    return target.set(x * Math.cos(angle), Math.sin(angle), z * Math.cos(angle)).normalize();
}

function starField() {
    const positions = new Float32Array(700 * 3);
    const colors = new Float32Array(positions.length);

    for (let star = 0; star < positions.length / 3; star++) {
        // Repeatable: the same sky on every visit. Stars stay off the horizon, where the fog would hide them.
        const turn = scatter(star, 1) * Math.PI * 2;
        const height = 0.12 + scatter(star, 2) * 0.88;
        const flat = Math.sqrt(1 - height * height);

        positions.set(
            [
                Math.cos(turn) * flat * DOME_RADIUS * 0.9,
                height * DOME_RADIUS * 0.9,
                Math.sin(turn) * flat * DOME_RADIUS * 0.9,
            ],
            star * 3,
        );
        // A few bright ones among many faint.
        colors.fill(0.12 + 0.88 * scatter(star, 3) ** 3, star * 3, star * 3 + 3);
    }

    return new BufferGeometry()
        .setAttribute('position', new BufferAttribute(positions, 3))
        .setAttribute('color', new BufferAttribute(colors, 3));
}

function scatter(index: number, salt: number) {
    const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;

    return value - Math.floor(value);
}
