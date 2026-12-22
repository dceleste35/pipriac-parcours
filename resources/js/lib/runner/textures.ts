import {
    CanvasTexture,
    DataTexture,
    LinearFilter,
    LinearMipmapLinearFilter,
    RGFormat,
    RepeatWrapping,
    SRGBColorSpace,
} from 'three';

import { ease } from './timeline';

/** From the dark heart of a fir to the tips that catch the sky. */
const NEEDLES = ['#0a1713', '#14291b', '#21402a', '#355b38', '#547847', '#83a062'];

/** A sequence of repeatable numbers between 0 and 1, for drawing the same texture on every visit. */
export function sequence(seed: number) {
    let state = seed;

    return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;

        return state / 4294967296;
    };
}

/** Two sheets of smooth noise that repeat without a seam: what the clouds and the damp of the path are cut from. */
export function noiseTile(size: number) {
    const data = new Uint8Array(size * size * 2);

    for (const sheet of [0, 1]) {
        const heights = new Float32Array(size * size);
        const next = sequence(101 + sheet * 57);
        // The first sheet is smooth, the second rougher: each step adds detail half the size of the one before.
        const [first, keep] = sheet === 0 ? [0.5, 0.52] : [0.36, 0.68];

        for (let [cells, weight] = [4, first]; cells <= size / 4; [cells, weight] = [cells * 2, weight * keep]) {
            const lattice = Float32Array.from({ length: cells * cells }, next);
            // Where each row or column of pixels falls between two lines of the lattice.
            const lines = Array.from({ length: size }, (_, pixel) => {
                const from = Math.floor((pixel / size) * cells);

                return { from, to: (from + 1) % cells, share: ease((pixel / size) * cells - from) };
            });
            let pixel = 0;

            for (const row of lines) {
                for (const column of lines) {
                    const [a, b] = [lattice[row.from * cells + column.from], lattice[row.from * cells + column.to]];
                    const [c, d] = [lattice[row.to * cells + column.from], lattice[row.to * cells + column.to]];
                    const top = a + (b - a) * column.share;

                    heights[pixel++] += weight * (top + (c + (d - c) * column.share - top) * row.share);
                }
            }
        }

        heights.forEach((height, index) => {
            data[index * 2 + sheet] = Math.min(255, height * 255);
        });
    }

    const texture = new DataTexture(data, size, size, RGFormat);

    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;

    return texture;
}

/**
 * A fir seen from the side, storey by storey from its foot up. Three boughs are drawn needle by needle, then laid
 * all around the trunk: that is what gives the crown its depth without drawing a hundred thousand needles.
 */
export function firPicture(scale: number) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(31);

    canvas.width = 512 * scale;
    canvas.height = 1024 * scale;

    if (!context) {
        return canvas;
    }

    const boughs = [bough(next), bough(next), bough(next)];
    const bark = context.createLinearGradient(0, 700, 0, 900);
    const storeys = 30;

    context.scale(scale, scale);
    // Lost in its own shade as soon as the branches start.
    bark.addColorStop(0, NEEDLES[0]);
    bark.addColorStop(1, '#33271f');
    context.fillStyle = bark;
    context.beginPath();
    // Never thinner than what a far fir can still show of its tip.
    context.moveTo(245, 1024);
    context.lineTo(253, 2);
    context.lineTo(259, 2);
    context.lineTo(267, 1024);
    context.fill();

    for (let storey = storeys; storey >= 0; storey--) {
        const share = storey / storeys;
        const [y, reach] = [12 + share * 788, 22 + share ** 0.9 * 208];
        const count = storey < 3 ? 5 : 8;
        const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1);

        // Each storey keeps the light off the one below, drawn before it.
        shadow.addColorStop(0, 'rgba(5, 13, 13, 0.5)');
        shadow.addColorStop(0.55, 'rgba(5, 13, 13, 0.34)');
        shadow.addColorStop(1, 'rgba(5, 13, 13, 0)');
        context.save();
        context.globalCompositeOperation = 'source-atop';
        context.translate(256, y + reach * 0.3);
        context.scale(reach * 0.95, reach * 0.5);
        context.fillStyle = shadow;
        context.fillRect(-1, -1, 2, 2);
        context.restore();

        for (let index = 0; index < count; index++) {
            // Those on the sides first, then those that come towards us: they look short, hang, and cross the trunk.
            const order = index % 2 ? count - 1 - (index >> 1) : index >> 1;
            const turn = (-1 + (2 * (order + 0.2 + next() * 0.6)) / count) * 1.5;
            const forward = Math.max(0, 1 - Math.abs(turn) / 0.95);
            const length = reach * (0.64 + next() * 0.4);
            const width = Math.max(Math.abs(Math.sin(turn)), 0.34) * length;
            const side = Math.sign(turn) || 1;
            // The top of the tree reaches up, its middle out, its foot hangs.
            const slope = -0.34 + share * 0.62 + next() * 0.18 + Math.cos(turn) * 0.62;

            context.save();
            context.translate(256 - side * width * 0.62 * forward, y + (next() - 0.5) * 16 - forward * length * 0.1);
            context.transform(
                (side * width) / 240,
                (slope * width) / 240,
                0,
                (length / 240) * (0.95 + next() * 0.45),
                0,
                0,
            );
            context.drawImage(boughs[Math.floor(next() * boughs.length)], -6, -52);
            context.restore();
        }
    }

    return canvas;
}

/** One bough from the side, its stem starting on the left, needle by needle. */
function bough(next: () => number) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const strokes: number[][] = NEEDLES.map(() => []);

    canvas.width = 256;
    canvas.height = 176;

    for (let twig = 0; twig < 30; twig++) {
        const along = (twig + next() * 0.7) / 30;
        const x = 6 + 240 * along;
        const y = 52 + 46 * along ** 1.3 - 16 * Math.sin(along * Math.PI) - 22 * Math.max(0, along - 0.75);

        // One short twig above the stem for two long ones that hang below it.
        for (const way of [-1, 1, 1]) {
            const spray = (way < 0 ? 26 : 52) * (1.08 - 0.72 * along) * (0.55 + next() * 0.6);
            const angle = way < 0 ? -0.25 - next() * 0.75 : 0.35 + next() * 0.95;
            const needles = 3 + Math.round(spray / 3);

            for (let needle = 0; needle < needles; needle++) {
                const out = needle / needles;
                const lean = angle + (needle % 2 ? 1 : -1) * (0.4 + next() * 0.55);
                const size = 4 + next() * 5.5;
                const [fromX, fromY] = [
                    x + Math.cos(angle) * spray * out,
                    y + (Math.sin(angle) + out * 0.12) * spray * out,
                ];
                const light = (way < 0 ? 0.5 : 0.16) + 0.3 * out + 0.26 * along + (next() - 0.5) * 0.36;
                const tone = Math.min(Math.max(Math.floor(light * NEEDLES.length), 0), NEEDLES.length - 1);

                strokes[tone].push(fromX, fromY, fromX + Math.cos(lean) * size, fromY + Math.sin(lean) * size);
            }
        }
    }

    if (context) {
        context.lineCap = 'round';
        strokes.forEach((ends, tone) => {
            context.strokeStyle = NEEDLES[tone];
            context.lineWidth = tone < 2 ? 3 : 2;
            context.beginPath();

            for (let index = 0; index < ends.length; index += 4) {
                context.moveTo(ends[index], ends[index + 1]);
                context.lineTo(ends[index + 2], ends[index + 3]);
            }

            context.stroke();
        });
    }

    return canvas;
}

function tiling(canvas: HTMLCanvasElement, fine: boolean) {
    const texture = new CanvasTexture(canvas);

    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = fine ? 8 : 2;
    texture.colorSpace = SRGBColorSpace;

    return texture;
}

/** Only repeat marks that cross an edge, with the same shape on both sides of the seam. */
function speckle(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    aspect: number,
    angle: number,
) {
    const { width, height } = context.canvas;

    for (let u = x + radius > width ? x - width : x; u < width + radius; u += width) {
        for (let v = y + radius > height ? y - height : y; v < height + radius; v += height) {
            context.beginPath();
            context.ellipse(u, v, radius, radius * aspect, angle, 0, Math.PI * 2);
            context.fill();
        }
    }
}

/** The floor of the forest from above: moss mottled light and dark, under needles, blades and a few fallen leaves. */
export function soilTexture(fine: boolean) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(7);
    const size = fine ? 512 : 256;
    const [grain, amount] = [size / 512, fine ? 1 : 0.6];

    canvas.width = canvas.height = size;

    if (context) {
        context.fillStyle = '#bcbcbc';
        context.fillRect(0, 0, size, size);

        for (let patch = 0; patch < 1500 * amount; patch++) {
            context.fillStyle = next() > 0.5 ? 'rgba(255, 255, 240, 0.07)' : 'rgba(20, 18, 10, 0.09)';
            speckle(
                context,
                next() * size,
                next() * size,
                (4 + next() * 15) * grain,
                0.4 + next() * 0.5,
                next() * Math.PI,
            );
        }

        for (const [color, count, length] of [
            ['rgba(22, 18, 10, 0.2)', 4200, 8],
            ['rgba(255, 250, 214, 0.26)', 4600, 9],
            ['rgba(214, 164, 100, 0.26)', 1500, 8],
        ] as const) {
            context.fillStyle = color;

            for (let blade = 0; blade < count * amount; blade++) {
                const reach = (0.4 + next() * 0.6) * length * grain;

                speckle(context, next() * size, next() * size, reach, 0.6 / length, next() * Math.PI);
            }
        }

        for (let leaf = 0; leaf < 200; leaf++) {
            context.fillStyle = `rgba(${190 + next() * 40}, ${140 + next() * 50}, 84, ${0.15 + next() * 0.3})`;
            speckle(context, next() * size, next() * size, (2 + next() * 3) * grain, 0.55, next() * Math.PI);
        }
    }

    return tiling(canvas, fine);
}

/** Small stones seen from close by, each lit from one side: laid over the path under the runner's feet. */
export function gritTexture(fine: boolean) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const next = sequence(43);
    const size = fine ? 512 : 256;

    canvas.width = canvas.height = size;

    if (context) {
        context.fillStyle = '#7a7672';
        context.fillRect(0, 0, size, size);

        // Mostly sand and grit, a few real stones, each with its shadow on one side.
        for (let stone = 0; stone < (fine ? 5200 : 3100); stone++) {
            const [x, y, turn] = [next() * size, next() * size, next() * Math.PI];
            const radius = ((0.8 + next() ** 7 * 9) * size) / 512;
            const [aspect, shade] = [0.5 + next() * 0.45, 88 + (next() + next()) * 42];

            context.fillStyle = 'rgba(24, 20, 16, 0.42)';
            speckle(context, x + radius * 0.3, y + radius * 0.36, radius, aspect, turn);
            context.fillStyle = `rgb(${shade + 5}, ${shade}, ${shade - 6})`;
            speckle(context, x, y, radius * 0.94, aspect, turn);
        }
    }

    return tiling(canvas, fine);
}

/** What the eye sees around a flame: a white heart, then its colour, then a long fade. */
export function haloPicture() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = canvas.height = 128;

    if (context) {
        const fade = context.createRadialGradient(64, 64, 0, 64, 64, 64);

        fade.addColorStop(0, 'rgba(255, 246, 222, 1)');
        fade.addColorStop(0.06, 'rgba(255, 226, 164, 0.85)');
        fade.addColorStop(0.16, 'rgba(255, 184, 98, 0.38)');
        fade.addColorStop(0.42, 'rgba(255, 146, 60, 0.11)');
        fade.addColorStop(0.72, 'rgba(255, 126, 44, 0.03)');
        fade.addColorStop(1, 'rgba(255, 120, 40, 0)');
        context.fillStyle = fade;
        context.fillRect(0, 0, 128, 128);
    }

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;

    return texture;
}
