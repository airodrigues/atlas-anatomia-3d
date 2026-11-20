import * as THREE from 'three/webgpu';
import { emissive, mrt, output, pass, vec4 } from 'three/tsl';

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const backend: Backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05090f);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);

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
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  return { renderer, backend, scene, camera, pipeline, scenePass, idTexture, render: () => pipeline.render(), resize };
}
