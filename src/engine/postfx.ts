import { float, max, min, mix, renderOutput, screenSize, screenUV, smoothstep, uniform, vec2, vec4 } from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { fxaa } from 'three/examples/jsm/tsl/display/FXAANode.js';
import type { RenderContext } from './renderer.ts';
import type { ThemeUniforms } from './theme-uniforms.ts';

const DIRS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707],
];

/**
 * Saída final = FXAA( contorno sobre { fundo do tema por trás de [ tom + espaço de cor( cena + bloom do destaque ) ] } ).
 * - O fundo (gradiente + vinheta) entra depois do ajuste de tom, para ter a cor exata do tema.
 * - O contorno vem do canal `b` do alvo de id (intensidade do destaque); o bloom, do alvo `emissive`.
 */
export function buildPostFx(scenePass: RenderContext['scenePass'], U: ThemeUniforms) {
  const scene = scenePass.getTextureNode('output');
  const id = scenePass.getTextureNode('id');
  const glow = scenePass.getTextureNode('emissive');

  /** Espessura do contorno em pixels do alvo (o motor atualiza no resize). */
  const outlinePx = uniform(2);
  const texel = vec2(1).div(screenSize);
  const center = id.sample(screenUV).b;
  const samples = DIRS.map(([dx, dy]) => id.sample(screenUV.add(vec2(dx, dy).mul(texel).mul(outlinePx))).b);
  const around = samples.reduce((a, s) => max(a, s) as typeof s);
  const lowest = samples.reduce((a, s) => min(a, s) as typeof s);
  // fora da peça, colado nela: linha cheia · dentro, junto à borda: linha fina
  const outside = around.mul(smoothstep(0.5, 1, center.oneMinus()));
  const inside = center.mul(smoothstep(0.5, 1, lowest.oneMinus())).mul(0.6);
  const outline = max(outside, inside);

  const bloomPass = bloom(glow, 0.7, 0.5, 0);

  // A cena chega pré-multiplicada sobre fundo transparente. Para o translúcido (pele de vidro) sair com o peso certo,
  // desfaz a pré-multiplicação ANTES do tom/espaço de cor e só então mistura com o fundo do tema pelo alfa.
  const alpha = scene.a.clamp(0, 1);
  const straight = scene.rgb.div(alpha.max(0.001));
  const display = renderOutput(vec4(straight.add(bloomPass.rgb), 1));
  const halo = renderOutput(vec4(bloomPass.rgb, 1)).rgb.mul(alpha.oneMinus()); // brilho que vaza para fora das peças
  const c = screenUV.sub(0.5);
  const background = mix(U.bgTop, U.bgBottom, smoothstep(0, 1, screenUV.y)).mul(float(1).sub(U.vignette.mul(c.dot(c)).mul(2)));
  const composed = mix(background, display.rgb, alpha).add(halo);

  const node = fxaa(vec4(mix(composed, U.outline, outline.clamp(0, 1)), 1));
  return { node, outlinePx, bloomPass };
}
