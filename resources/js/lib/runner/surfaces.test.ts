import { MeshBasicMaterial, MeshLambertMaterial, ShaderLib, Texture } from 'three';
import type { WebGLProgramParametersWithUniforms, WebGLRenderer } from 'three';
import { describe, expect, test } from 'vite-plus/test';

import { LAMPS, airy, put } from './air';
import { SHADED } from './shade';
import { CLOTH, FIR, GRASS, HALO, INFLATED, PRINT, RIDGE, SHAFT, SOIL, gravel } from './surfaces';

// Shaders are patched by the name of three's own chunks: a new version of three may move them.
describe('surfaces', () => {
    test.each([
        ['soil', new MeshLambertMaterial(), [SHADED, SOIL]],
        ['gravel', new MeshLambertMaterial(), [SHADED, gravel(new Texture())]],
        ['grass', new MeshLambertMaterial(), [SHADED, GRASS]],
        ['cloth', new MeshLambertMaterial(), [PRINT, CLOTH]],
        ['inflated cloth', new MeshLambertMaterial(), [PRINT, INFLATED]],
        ['fir', new MeshBasicMaterial(), [FIR]],
        ['ridge', new MeshBasicMaterial(), [RIDGE]],
        ['halo', new MeshBasicMaterial(), [HALO]],
        ['shaft', new MeshBasicMaterial(), [SHAFT]],
    ])('%s finds its place in the shaders of three', (_, material, patches) => {
        const { vertexShader, fragmentShader } =
            material instanceof MeshBasicMaterial ? ShaderLib.basic : ShaderLib.lambert;
        const shader = { vertexShader, fragmentShader, uniforms: {} } as WebGLProgramParametersWithUniforms;

        airy(material, ...patches).onBeforeCompile(shader, {} as WebGLRenderer);

        for (const patch of patches) {
            expect(shader.uniforms).toMatchObject(patch.uniforms ?? {});
            Object.values(patch.vertex ?? {}).forEach((code) => expect(shader.vertexShader).toContain(code));
            Object.values(patch.fragment ?? {}).forEach((code) => expect(shader.fragmentShader).toContain(code));
        }
    });

    test('skips the point lamps and the headlamp while they are off', () => {
        expect(LAMPS.match(/if \( (point|spot)Light\.color\.r > 0\.0 \)/g)).toHaveLength(2);
    });

    test('says which chunk is missing rather than drawing without it', () => {
        expect(() => put({ fog_vertex: '' }, 'void main() {}')).toThrow('fog_vertex');
    });
});
