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

/** The request for one map tile of the surface model: `size` heights a side, as raw 32-bit numbers. */
export function surfaceUrl(zoom: number, column: number, row: number, size: number) {
    const side = (2 * WORLD) / 2 ** zoom;
    const [west, north] = [-WORLD + column * side, WORLD - row * side];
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
