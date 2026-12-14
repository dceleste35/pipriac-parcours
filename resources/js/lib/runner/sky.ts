import {
    BackSide,
    BufferAttribute,
    BufferGeometry,
    CircleGeometry,
    Color,
    DirectionalLight,
    Fog,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    Points,
    PointsMaterial,
    ShaderMaterial,
    SphereGeometry,
    SpotLight,
    Vector3,
} from 'three';
import type { Camera, MeshLambertMaterial, Scene } from 'three';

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

/** A run that starts in full daylight, meets the sunset three quarters of the way and finishes by headlamp. */
const DAY: Moment[] = [
    {
        at: 0,
        zenith: '#3f8ad8',
        horizon: '#cfe7f6',
        sight: 330,
        sun: '#fff3da',
        sunlight: 2.3,
        sunHeight: 52,
        skylight: '#dcefff',
        groundlight: '#6d8f58',
        ambient: 1.7,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.36,
        zenith: '#4788d2',
        horizon: '#ecdfc2',
        sight: 320,
        sun: '#ffe6bb',
        sunlight: 2.2,
        sunHeight: 26,
        skylight: '#e6e6f0',
        groundlight: '#75895a',
        ambient: 1.5,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.54,
        zenith: '#5a79c0',
        horizon: '#f6b36a',
        sight: 290,
        sun: '#ffab52',
        sunlight: 2.0,
        sunHeight: 9,
        skylight: '#ffd6a3',
        groundlight: '#6f5c3c',
        ambient: 1.05,
        moonlight: 0,
        stars: 0,
        headlamp: 0,
    },
    {
        at: 0.72,
        zenith: '#2a2c63',
        horizon: '#df6f68',
        sight: 240,
        sun: '#ff6f4f',
        sunlight: 0.75,
        sunHeight: -2,
        skylight: '#8a72ad',
        groundlight: '#322a44',
        ambient: 0.7,
        moonlight: 0.05,
        stars: 0.25,
        headlamp: 0.15,
    },
    {
        at: 0.87,
        zenith: '#060a1c',
        horizon: '#121938',
        sight: 150,
        sun: '#ff5a3c',
        sunlight: 0,
        sunHeight: -14,
        skylight: '#2a3a78',
        groundlight: '#0b0e1a',
        ambient: 0.42,
        moonlight: 0.32,
        stars: 1,
        headlamp: 1,
    },
    {
        at: 1,
        zenith: '#050818',
        horizon: '#0f1530',
        sight: 140,
        sun: '#ff5a3c',
        sunlight: 0,
        sunHeight: -20,
        skylight: '#27356f',
        groundlight: '#0a0c17',
        ambient: 0.4,
        moonlight: 0.34,
        stars: 1,
        headlamp: 1,
    },
];

const DOME_RADIUS = 1500;
const HEADLAMP_CANDELA = 70;
const MOON_HEIGHT = 34;

export interface Sky {
    /** Sets the sky, the lights and the fog for a moment of the run, around where the camera now stands. */
    update: (at: number, camera: Camera) => void;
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
    sunset: [number, number],
    moonrise: [number, number],
    haze: MeshLambertMaterial[],
): Sky {
    const dome = new Mesh(
        new SphereGeometry(DOME_RADIUS, 24, 12),
        new ShaderMaterial({
            side: BackSide,
            depthWrite: false,
            depthTest: false,
            fog: false,
            uniforms: {
                zenith: { value: new Color() },
                horizon: { value: new Color() },
                glow: { value: new Color() },
                towardsSun: { value: new Vector3() },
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
                varying vec3 vDirection;

                void main() {
                    vec3 direction = normalize(vDirection);
                    float height = max(direction.y, 0.0);
                    vec3 color = mix(horizon, zenith, pow(height, 0.5));

                    color += glow * pow(max(dot(direction, towardsSun), 0.0), 5.0) * (1.0 - height);
                    gl_FragColor = vec4(color, 1.0);

                    #include <colorspace_fragment>
                }
            `,
        }),
    );
    dome.renderOrder = -2;
    dome.frustumCulled = false;

    const sun = new Mesh(new CircleGeometry(46, 14), new MeshBasicMaterial({ fog: false, depthWrite: false }));
    const moon = new Mesh(
        new CircleGeometry(30, 14),
        new MeshBasicMaterial({ color: '#eef1ff', fog: false, depthWrite: false, transparent: true }),
    );
    sun.renderOrder = moon.renderOrder = -1;

    const stars = new Points(
        starField(),
        new PointsMaterial({
            color: '#ffffff',
            size: 1.6 * Math.min(window.devicePixelRatio, 2),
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
    const headlamp = new SpotLight('#fff0d4', 0, 75, 0.55, 0.7, 1.35);

    // The lamp sits on the runner's forehead and looks a little down, where the feet will land.
    headlamp.position.set(0, 0.15, 0);
    headlamp.target.position.set(0, -0.2, -1);
    camera.add(headlamp, headlamp.target);

    scene.fog = new Fog('#ffffff', 30, 300);
    scene.add(dome, sun, moon, stars, skylight, sunlight, sunlight.target, moonlight, moonlight.target);

    const [towardsSun, towardsMoon, horizon, tint] = [new Vector3(), new Vector3(), new Color(), new Color()];
    let dark = 0;

    return {
        update(at, viewer) {
            const [from, to, share] = around(at);
            const blend = (pick: (moment: Moment) => number) => pick(from) + (pick(to) - pick(from)) * share;
            const shade = (target: Color, pick: (moment: Moment) => string) =>
                target.set(pick(from)).lerp(tint.set(pick(to)), share);
            const fog = scene.fog as Fog;

            aim(
                towardsSun,
                sunset,
                blend((moment) => moment.sunHeight),
            );
            aim(towardsMoon, moonrise, MOON_HEIGHT * blend((moment) => moment.stars));
            shade(horizon, (moment) => moment.horizon);
            dark = blend((moment) => moment.stars);

            shade(dome.material.uniforms.zenith.value as Color, (moment) => moment.zenith);
            (dome.material.uniforms.horizon.value as Color).copy(horizon);
            shade(dome.material.uniforms.glow.value as Color, (moment) => moment.sun).multiplyScalar(0.55 * (1 - dark));
            (dome.material.uniforms.towardsSun.value as Vector3).copy(towardsSun);
            dome.position.copy(viewer.position);

            fog.color.copy(horizon);
            fog.far = blend((moment) => moment.sight);
            fog.near = fog.far * 0.12;

            // Far hills and clouds are beyond the fog: they take a share of the horizon's colour instead.
            for (const material of haze) {
                material.emissive.copy(horizon).multiplyScalar(0.45);
            }

            shade(sun.material.color, (moment) => moment.sun);
            sun.position.copy(viewer.position).addScaledVector(towardsSun, DOME_RADIUS * 0.9);
            sun.lookAt(viewer.position);
            moon.position.copy(viewer.position).addScaledVector(towardsMoon, DOME_RADIUS * 0.9);
            moon.lookAt(viewer.position);
            moon.material.opacity = dark;
            stars.position.copy(viewer.position);
            stars.material.opacity = dark;

            shade(skylight.color, (moment) => moment.skylight);
            shade(skylight.groundColor, (moment) => moment.groundlight);
            skylight.intensity = blend((moment) => moment.ambient);

            shade(sunlight.color, (moment) => moment.sun);
            sunlight.intensity = blend((moment) => moment.sunlight);
            sunlight.position.copy(viewer.position).addScaledVector(towardsSun, 100);
            sunlight.target.position.copy(viewer.position);

            moonlight.intensity = blend((moment) => moment.moonlight);
            moonlight.position.copy(viewer.position).addScaledVector(towardsMoon, 100);
            moonlight.target.position.copy(viewer.position);

            headlamp.intensity = HEADLAMP_CANDELA * blend((moment) => moment.headlamp);
        },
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
    const positions = new Float32Array(420 * 3);

    for (let star = 0; star < 420; star++) {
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
