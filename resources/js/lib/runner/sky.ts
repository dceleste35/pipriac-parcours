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
import type { Camera, Scene } from 'three';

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
        zenith: '#184561',
        horizon: '#a5bcbc',
        sight: 164,
        sun: '#ffc578',
        sunlight: 3.0,
        sunHeight: 16,
        skylight: '#adccdf',
        groundlight: '#4a5a40',
        ambient: 2.25,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.36,
        zenith: '#1d395a',
        horizon: '#d8b092',
        sight: 155,
        sun: '#ffca8c',
        sunlight: 3.0,
        sunHeight: 12,
        skylight: '#c9bfb4',
        groundlight: '#4c4632',
        ambient: 1.8,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.54,
        zenith: '#252753',
        horizon: '#f49059',
        sight: 142,
        sun: '#ff9646',
        sunlight: 2.8,
        sunHeight: 7,
        skylight: '#dc9c6c',
        groundlight: '#281e17',
        ambient: 1.3,
        moonlight: 0,
        stars: 0.05,
        headlamp: 0,
    },
    {
        at: 0.72,
        zenith: '#161d46',
        horizon: '#ac5154',
        sight: 120,
        sun: '#ff5636',
        sunlight: 0.6,
        sunHeight: -3,
        skylight: '#584774',
        groundlight: '#14111e',
        ambient: 1.15,
        moonlight: 0.05,
        stars: 0.35,
        headlamp: 0.25,
    },
    {
        at: 0.87,
        zenith: '#04060f',
        horizon: '#27345b',
        sight: 115,
        sun: '#ff5636',
        sunlight: 0,
        sunHeight: -14,
        skylight: '#22305f',
        groundlight: '#08090f',
        ambient: 0.4,
        moonlight: 0.3,
        stars: 1,
        headlamp: 1,
    },
    {
        at: 1,
        zenith: '#03050c',
        horizon: '#1b2949',
        sight: 105,
        sun: '#ff5636',
        sunlight: 0,
        sunHeight: -20,
        skylight: '#1f2b56',
        groundlight: '#07080d',
        ambient: 0.3,
        moonlight: 0.32,
        stars: 1,
        headlamp: 1,
    },
];

/** The last turn of the sun before it slips behind the hills. */
export const SUNSET_AT = 0.56;
const DOME_RADIUS = 1500;
const HEADLAMP_CANDELA = 86;
const MOON_HEIGHT = 15;
const SHADOW_REACH = 37;

export interface Sky {
    /** Sets the sky, the lights and the fog for a moment of the run, around where the camera now stands. */
    update: (at: number, camera: Camera) => void;
    /** Turns the sun's cast shadows on or off: they are the first thing to go on a device that struggles. */
    shadows: (on: boolean) => void;
    /** 0 by day, 1 in the dark: for what should only glow at night. */
    darkness: () => number;
    /** The colour of the horizon and of the fog, for what must melt into them. Changes with each update. */
    horizon: Color;
    /** Diffuse tint for the forest, shared by every tree. */
    foliage: Color;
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
): Sky {
    const dome = new Mesh(
        new SphereGeometry(DOME_RADIUS, 24, 12),
        new ShaderMaterial({
            side: BackSide,
            depthWrite: false,
            depthTest: true,
            fog: false,
            uniforms: {
                zenith: { value: new Color() },
                horizon: { value: new Color() },
                glow: { value: new Color() },
                towardsSun: { value: new Vector3() },
                towardsMoon: { value: new Vector3() },
                darkness: { value: 0 },
            },
            vertexShader: `
                varying vec3 vDirection;

                void main() {
                    vDirection = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 zenith;
                uniform vec3 horizon;
                uniform vec3 glow;
                uniform vec3 towardsSun;
                uniform vec3 towardsMoon;
                uniform float darkness;
                varying vec3 vDirection;

                void main() {
                    vec3 direction = normalize(vDirection);
                    float height = max(direction.y, 0.0);
                    vec3 color = mix(horizon, zenith, min(1.0, sqrt(height * 2.0)));

                    // A broad scattering lobe and a tight corona, with no bloom pass or render target.
                    float sun = max(0.0, 1.0 - dot(direction, towardsSun));
                    float moon = max(0.0, 1.0 - dot(direction, towardsMoon));
                    color += glow * (0.57 / (1.0 + 24.0 * sun) + 1.14 / (1.0 + 500.0 * sun));
                    color += glow * (1.0 - smoothstep(0.00015, 0.00021, sun)) * 3.0;
                    color += darkness * vec3(0.44, 0.65, 1.0) * (0.08 / (1.0 + 110.0 * moon)
                        + 0.33 / (1.0 + 1900.0 * moon) + 1.5 * (1.0 - smoothstep(0.00016, 0.0002, moon)));
                    gl_FragColor = vec4(color, 1.0);

                    #include <colorspace_fragment>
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
            size: 1.4,
            sizeAttenuation: false,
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

    // Keep shadow texels close to the runner, where footprints and branches are visible.
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.setScalar(1024);
    sunlight.shadow.camera.left = sunlight.shadow.camera.bottom = -SHADOW_REACH;
    sunlight.shadow.camera.right = sunlight.shadow.camera.top = SHADOW_REACH;
    sunlight.shadow.camera.near = 1;
    sunlight.shadow.camera.far = 420;
    sunlight.shadow.normalBias = 0.6;
    const headlamp = new SpotLight('#fff0d4', 0, 75, 0.55, 0.7, 1.35);

    // The lamp sits on the runner's forehead and looks a little down, where the feet will land.
    headlamp.position.set(0, 0.15, 0);
    headlamp.target.position.set(0, -0.2, -1);
    camera.add(headlamp, headlamp.target);

    scene.fog = new Fog('#ffffff', 30, 300);
    scene.add(dome, stars, skylight, sunlight, sunlight.target, moonlight, moonlight.target);

    const [towardsSun, towardsMoon, horizon, tint] = [new Vector3(), new Vector3(), new Color(), new Color()];
    const foliage = new Color();
    const start = Math.atan2(afternoon[1], afternoon[0]);
    const turn = Math.atan2(sunset[1], sunset[0]) - start;
    const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
    let dark = 0;
    let shadowed = true;

    return {
        update(at, viewer) {
            const [from, to, share] = around(at);
            const blend = (pick: (moment: Moment) => number) => pick(from) + (pick(to) - pick(from)) * share;
            const shade = (target: Color, pick: (moment: Moment) => string) =>
                target.set(pick(from)).lerp(tint.set(pick(to)), share);
            const fog = scene.fog as Fog;

            const azimuth = start + arc * ease(at / SUNSET_AT);
            aim(
                towardsSun,
                [Math.cos(azimuth), Math.sin(azimuth)],
                blend((moment) => moment.sunHeight),
            );
            aim(towardsMoon, moonrise, MOON_HEIGHT * blend((moment) => moment.stars));
            shade(horizon, (moment) => moment.horizon);
            dark = blend((moment) => moment.stars);

            shade(dome.material.uniforms.zenith.value as Color, (moment) => moment.zenith);
            (dome.material.uniforms.horizon.value as Color).copy(horizon);
            shade(dome.material.uniforms.glow.value as Color, (moment) => moment.sun).multiplyScalar(
                (1 - dark) * ease((towardsSun.y + 0.2) / 0.2),
            );
            (dome.material.uniforms.towardsSun.value as Vector3).copy(towardsSun);
            (dome.material.uniforms.towardsMoon.value as Vector3).copy(towardsMoon);
            dome.material.uniforms.darkness.value = dark;
            dome.position.copy(viewer.position);

            fog.color.copy(horizon);
            fog.far = blend((moment) => moment.sight);
            fog.near = fog.far * 0.035;

            stars.visible = dark > 0;
            stars.position.copy(viewer.position);
            stars.material.opacity = dark;

            shade(skylight.color, (moment) => moment.skylight);
            shade(skylight.groundColor, (moment) => moment.groundlight);
            skylight.intensity = blend((moment) => moment.ambient);

            shade(sunlight.color, (moment) => moment.sun);
            sunlight.intensity = blend((moment) => moment.sunlight);
            sunlight.position.copy(viewer.position).addScaledVector(towardsSun, 200);
            sunlight.castShadow = shadowed && sunlight.intensity > 0.05 && towardsSun.y > 0.02;
            sunlight.target.position.copy(viewer.position);

            moonlight.intensity = blend((moment) => moment.moonlight);
            moonlight.position.copy(viewer.position).addScaledVector(towardsMoon, 100);
            moonlight.target.position.copy(viewer.position);

            foliage
                .copy(skylight.color)
                .multiplyScalar(skylight.intensity * 0.46)
                .add(tint.copy(sunlight.color).multiplyScalar(sunlight.intensity * 0.17))
                .add(tint.copy(moonlight.color).multiplyScalar(moonlight.intensity * 0.21));

            headlamp.intensity = HEADLAMP_CANDELA * blend((moment) => moment.headlamp);
        },
        shadows: (on) => {
            shadowed = on;
        },
        darkness: () => dark,
        horizon,
        foliage,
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
    }

    return new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3));
}

function scatter(index: number, salt: number) {
    const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;

    return value - Math.floor(value);
}
