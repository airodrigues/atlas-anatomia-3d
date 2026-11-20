import * as THREE from 'three/webgpu';
import { max, min, mix, renderOutput, screenSize, screenUV, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { fxaa } from 'three/examples/jsm/tsl/display/FXAANode.js';
import type { RenderContext } from './renderer.ts';

export interface PostFxOptions {
  outlineColor: THREE.Color;
  /** Espessura do contorno em pixels do alvo. */
  outlinePx: number;
  bloom: { strength: number; radius: number; threshold: number };
}

const DIRS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707],
];

/**
 * Saída final = FXAA( contorno sobre [ tom + espaço de cor( cena + bloom do destaque ) ] ).
 * O contorno vem do canal `b` do alvo de id (intensidade do destaque); o bloom, do alvo `emissive`.
 */
export function buildPostFx(scenePass: RenderContext['scenePass'], opts: PostFxOptions) {
  const scene = scenePass.getTextureNode('output');
  const id = scenePass.getTextureNode('id');
  const glow = scenePass.getTextureNode('emissive');

  const texel = vec2(1).div(screenSize);
  const center = id.sample(screenUV).b;
  const samples = DIRS.map(([dx, dy]) => id.sample(screenUV.add(vec2(dx, dy).mul(texel).mul(opts.outlinePx))).b);
  const around = samples.reduce((a, s) => max(a, s) as typeof s);
  const lowest = samples.reduce((a, s) => min(a, s) as typeof s);
  // fora da peça, colado nela: linha cheia · dentro, junto à borda: linha fina
  const outside = around.mul(smoothstep(0.5, 1, center.oneMinus()));
  const inside = center.mul(smoothstep(0.5, 1, lowest.oneMinus())).mul(0.6);
  const outline = max(outside, inside);

  const outlineRgb = vec3(opts.outlineColor.r, opts.outlineColor.g, opts.outlineColor.b);
  const bloomPass = bloom(glow, opts.bloom.strength, opts.bloom.radius, opts.bloom.threshold);
  // tom + espaço de cor primeiro; o contorno entra depois, já em cor de tela, para continuar ciano sobre o brilho
  const display = renderOutput(vec4(scene.rgb.add(bloomPass.rgb), scene.a));
  const composed = vec4(mix(display.rgb, outlineRgb, outline.clamp(0, 1)), display.a);

  return fxaa(composed);
}
