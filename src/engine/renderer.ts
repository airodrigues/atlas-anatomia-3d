import * as THREE from 'three/webgpu';
import { HOME_VIEW } from './home-view.ts';
import { emissive, mrt, output, pass, vec4 } from 'three/tsl';
import { renderScale } from './color-math.ts';

export type Backend = 'webgpu' | 'webgl2';

export interface RenderContext {
  renderer: THREE.WebGPURenderer;
  backend: Backend;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pipeline: THREE.RenderPipeline;
  scenePass: ReturnType<typeof pass>;
  /** Alvo RGBA8: r,g = gid · b = destaque · a = 1. */
  idTexture: THREE.Texture;
  render(): void;
  resize(): void;
}

/**
 * WebGPURenderer (reserva WebGL2 automática) + passada de cena com MRT { output, id, emissive }.
 * Sem MSAA: a média de amostras corromperia os ids nas bordas.
 */
export async function createRenderer(canvas: HTMLCanvasElement, opts: { forceWebGL?: boolean } = {}): Promise<RenderContext> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: opts.forceWebGL ?? false, powerPreference: 'high-performance' });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // AgX testado no Plano 3: apagava as cores; o dono pediu cores vivas
  const backend: Backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(HOME_VIEW.fov, 1, 0.01, 50);

  const scenePass = pass(scene, camera, { samples: 0 });
  const sceneMRT = mrt({ output, id: vec4(0, 0, 0, 0), emissive });
  // Sem isto o alvo `id` ignora a mistura e a pele de vidro (que grava vec4(0)) apagaria o id de trás.
  sceneMRT.setBlendMode('id', new THREE.BlendMode(THREE.MaterialBlending));
  sceneMRT.setBlendMode('emissive', new THREE.BlendMode(THREE.MaterialBlending));
  scenePass.setMRT(sceneMRT);
  const idTexture = scenePass.getTexture('id');
  idTexture.type = THREE.UnsignedByteType;

  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputNode = scenePass.getTextureNode('output');

  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    // superamostragem (até 1,5×) com teto de pixels — é o nosso anti-serrilhado junto com o FXAA
    renderer.setPixelRatio(window.devicePixelRatio * renderScale(w, h, window.devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  return { renderer, backend, scene, camera, pipeline, scenePass, idTexture, render: () => pipeline.render(), resize };
}
