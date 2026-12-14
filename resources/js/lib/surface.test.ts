import { describe, expect, test } from 'vite-plus/test';

import { surfaceUrl, terrarium } from './surface';

/** The height a terrarium pixel stands for, as the map decodes it. */
function decoded(pixels: Uint8ClampedArray, index: number) {
    return pixels[index * 4] * 256 + pixels[index * 4 + 1] + pixels[index * 4 + 2] / 256 - 32768;
}

describe('surfaceUrl', () => {
    const url = new URL(surfaceUrl(16, 32413, 22832, 256));

    test('asks IGN for the surface model as raw heights, in the size wanted', () => {
        expect(url.origin + url.pathname).toBe('https://data.geopf.fr/wms-r/wms');
        expect(url.searchParams.get('LAYERS')).toBe('ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES.MNS');
        expect(url.searchParams.get('FORMAT')).toBe('image/x-bil;bits=32');
        expect(url.searchParams.get('WIDTH')).toBe('256');
        expect(url.searchParams.get('HEIGHT')).toBe('256');
    });

    test('frames exactly the tile asked for: the one over the middle of Pipriac', () => {
        const [west, south, east, north] = url.searchParams.get('BBOX')!.split(',').map(Number);
        // Pipriac's church, 1.9455° W 47.8097° N, in the map's projection.
        const radius = 6_378_137;
        const x = (-1.9455 * Math.PI * radius) / 180;
        const y = radius * Math.log(Math.tan(Math.PI / 4 + (47.8097 * Math.PI) / 360));

        expect(url.searchParams.get('CRS')).toBe('EPSG:3857');
        expect(west).toBeLessThan(x);
        expect(east).toBeGreaterThan(x);
        expect(south).toBeLessThan(y);
        expect(north).toBeGreaterThan(y);
        // A tile at zoom 16 is about 611 m a side at the equator's scale, and square.
        expect(east - west).toBeCloseTo(611.5, 0);
        expect(north - south).toBeCloseTo(east - west, 6);
    });
});

describe('terrarium', () => {
    test('keeps heights to within a centimetre', () => {
        const heights = new Float32Array([39.2, 54.92, 92.04, -3.5, 0]);
        const pixels = terrarium(heights)!;

        heights.forEach((height, index) => {
            expect(decoded(pixels, index)).toBeCloseTo(height, 2);
            expect(pixels[index * 4 + 3]).toBe(255);
        });
    });

    test('fills a gap with the lowest height around, not with a pit', () => {
        const pixels = terrarium(new Float32Array([61, -9999, 48.5, 70]))!;

        expect(decoded(pixels, 1)).toBeCloseTo(48.5, 2);
    });

    test('says so when a tile has no height at all', () => {
        expect(terrarium(new Float32Array([-9999, -9999]))).toBeNull();
    });
});
