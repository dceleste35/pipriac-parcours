/** Half the width of the world in the map's projection, in metres. */
const WORLD = 20_037_508.342789244;
const SERVICE = 'https://data.geopf.fr/wms-r/wms';
/**
 * IGN's surface model: the height of whatever the aerial photos saw first, roofs and treetops included, at
 * under a metre a point. It is what makes houses and woods stand up under the photo.
 */
const LAYER = 'ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES.MNS';
/** What IGN writes where it has no height. */
const NO_DATA = -1000;

/** A point in the map's projection, in its own metres: east of Greenwich, north of the equator. */
export type Projected = [number, number];

/** Where a longitude and latitude fall in the map's projection. */
export function projected(longitude: number, latitude: number): Projected {
    const radius = WORLD / Math.PI;

    return [
        (longitude * Math.PI * radius) / 180,
        radius * Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360)),
    ];
}

/** The ground a map tile covers in the map's projection: its north-west corner and the length of its side. */
export function tileGround(zoom: number, column: number, row: number) {
    const side = (2 * WORLD) / 2 ** zoom;

    return { west: -WORLD + column * side, north: WORLD - row * side, side };
}

/** The course is laid on the ground this far either side of its line, the cut easing back to the surface beyond. */
const CORRIDOR = { flat: 6, eased: 11 };
/** The ground under a tree is taken to be the lowest point within this distance of it. */
const GROUND_WITHIN = 16;

/**
 * Brings the surface down to the ground along a course, in place. The surface model follows the treetops, so a
 * line drawn on it climbs every hedge that overhangs the road; cut down to the lowest height nearby, the hedge
 * opens where the course goes through and the line lies on the road.
 *
 * `heights` is a square of `size` a side over `ground`; `course` and the distances are in the projection's
 * metres, which `stretch` relates to real ones (it is 1 at the equator and grows towards the poles).
 */
export function layCourse(
    heights: Float32Array,
    size: number,
    ground: { west: number; north: number; side: number },
    course: Projected[],
    stretch: number,
) {
    const pixel = ground.side / size;
    const [flat, eased] = [CORRIDOR.flat * stretch, CORRIDOR.eased * stretch];

    // From too far up a pixel is wider than the cut, and there is nothing to lay.
    if (pixel > eased) {
        return;
    }

    const legs = course
        .slice(1)
        .map((to, index) => [course[index], to] as const)
        .filter(
            ([from, to]) =>
                Math.max(from[0], to[0]) > ground.west - eased &&
                Math.min(from[0], to[0]) < ground.west + ground.side + eased &&
                Math.min(from[1], to[1]) < ground.north + eased &&
                Math.max(from[1], to[1]) > ground.north - ground.side - eased,
        );

    if (legs.length === 0) {
        return;
    }

    const original = heights.slice();
    const reach = Math.min(Math.ceil((GROUND_WITHIN * stretch) / pixel), 10);

    for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
            const [x, y] = [ground.west + (column + 0.5) * pixel, ground.north - (row + 0.5) * pixel];
            let away = Infinity;

            for (const [from, to] of legs) {
                const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
                const length = dx * dx + dy * dy;
                const along =
                    length === 0 ? 0 : Math.min(Math.max(((x - from[0]) * dx + (y - from[1]) * dy) / length, 0), 1);

                away = Math.min(away, Math.hypot(x - from[0] - along * dx, y - from[1] - along * dy));
            }

            if (away >= eased) {
                continue;
            }

            let lowest = Infinity;

            for (let dy = -reach; dy <= reach; dy++) {
                for (let dx = -reach; dx <= reach; dx++) {
                    const [nearColumn, nearRow] = [column + dx, row + dy];

                    if (nearColumn >= 0 && nearColumn < size && nearRow >= 0 && nearRow < size) {
                        const height = original[nearRow * size + nearColumn];

                        if (height > NO_DATA && height < lowest) {
                            lowest = height;
                        }
                    }
                }
            }

            const here = original[row * size + column];

            if (lowest !== Infinity && here > NO_DATA) {
                const keep = Math.min(Math.max((away - flat) / (eased - flat), 0), 1);

                heights[row * size + column] = lowest + (here - lowest) * keep * keep * (3 - 2 * keep);
            }
        }
    }
}

/** The request for one map tile of the surface model: `size` heights a side, as raw 32-bit numbers. */
export function surfaceUrl(zoom: number, column: number, row: number, size: number) {
    const { west, north, side } = tileGround(zoom, column, row);
    const query = new URLSearchParams({
        SERVICE: 'WMS',
        VERSION: '1.3.0',
        REQUEST: 'GetMap',
        LAYERS: LAYER,
        STYLES: '',
        CRS: 'EPSG:3857',
        BBOX: [west, north - side, west + side, north].join(','),
        WIDTH: String(size),
        HEIGHT: String(size),
        FORMAT: 'image/x-bil;bits=32',
    });

    return `${SERVICE}?${query.toString()}`;
}

/**
 * Heights in metres as the pixels of a "terrarium" relief tile, the encoding the map reads: red, green and blue
 * together hold the height to a few millimetres. Returns `null` when the tile holds no height at all. A gap
 * in an otherwise good tile takes the tile's lowest height, so it reads as ground rather than as a pit.
 */
export function terrarium(heights: Float32Array): Uint8ClampedArray | null {
    let lowest = Infinity;

    for (const height of heights) {
        if (height > NO_DATA && height < lowest) {
            lowest = height;
        }
    }

    if (lowest === Infinity) {
        return null;
    }

    const pixels = new Uint8ClampedArray(heights.length * 4);

    heights.forEach((height, index) => {
        const value = (height > NO_DATA ? height : lowest) + 32768;

        pixels[index * 4] = Math.floor(value / 256);
        pixels[index * 4 + 1] = Math.floor(value % 256);
        pixels[index * 4 + 2] = Math.floor((value - Math.floor(value)) * 256);
        pixels[index * 4 + 3] = 255;
    });

    return pixels;
}
