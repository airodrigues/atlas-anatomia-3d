import * as THREE from 'three/webgpu';
import { float, length, max, mix, positionLocal, smoothstep } from 'three/tsl';
import type { RenderContext } from './renderer.ts';
import type { ThemeUniforms } from './theme-uniforms.ts';
import type { Theme, ThemeId } from './themes.ts';

const FLOOR_RADIUS = 1.4;
const RINGS = [0.3, 0.55, 0.8];

/**
 * Cenário: luzes, sombra, plataforma e ambiente de estúdio procedural (reflexos + luz indireta).
 * O fundo em gradiente é composto no pós (ver postfx.ts), para ter a cor exata do tema.
 */
export function createEnvironment(ctx: RenderContext, U: ThemeUniforms) {
  const { scene, renderer } = ctx;
  renderer.shadowMap.enabled = true;
  renderer.setClearColor(0x000000, 0); // fundo transparente: o gradiente entra no pós
  scene.background = null;

  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  const rim = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  const cam = key.shadow.camera;
  cam.left = -1.3;
  cam.right = 1.3;
  cam.top = 2.1;
  cam.bottom = -0.3;
  cam.near = 0.1;
  cam.far = 9;
  cam.updateProjectionMatrix();
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.003;
  key.shadow.radius = 4;
  // a sombra só é recalculada quando algo muda (ver invalidateShadows): metade dos triângulos por quadro a menos
  key.shadow.autoUpdate = false;
  key.shadow.needsUpdate = true;
  key.target.position.set(0, 0.9, 0);
  scene.add(hemi, key, key.target, rim);

  // Plataforma: disco que some em direção à borda, com anéis na cor do tema
  const r = length(positionLocal.xy).div(FLOOR_RADIUS);
  const rings = RINGS.map((at) => smoothstep(0.012, 0.0, r.sub(at).abs())).reduce((a, b) => max(a, b) as typeof a);
  const floorMat = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false });
  floorMat.colorNode = mix(U.floorColor, U.floorRing, rings.mul(0.85));
  floorMat.emissiveNode = U.floorRing.mul(rings).mul(U.floorGlow);
  floorMat.opacityNode = float(1).sub(smoothstep(0.5, 1.0, r)).mul(0.92);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_RADIUS, 128), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.003;
  floor.receiveShadow = true;
  floor.renderOrder = -1;
  scene.add(floor);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envCache = new Map<ThemeId, THREE.Texture>();
  const envFor = (t: Theme): THREE.Texture => {
    let tex = envCache.get(t.id);
    if (!tex) {
      const env = new THREE.Scene();
      env.background = new THREE.Color(t.envBackground);
      for (const p of t.envPanels) {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(p.size[0], p.size[1]),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.intensity), side: THREE.DoubleSide }),
        );
        m.position.set(...p.position);
        m.lookAt(0, 0, 0);
        env.add(m);
      }
      tex = pmrem.fromScene(env, 0.03).texture;
      envCache.set(t.id, tex);
    }
    return tex;
  };

  return {
    keyLight: key,
    apply(t: Theme): void {
      hemi.color.setHex(t.lights.hemi.sky);
      hemi.groundColor.setHex(t.lights.hemi.ground);
      hemi.intensity = t.lights.hemi.intensity;
      key.color.setHex(t.lights.key.color);
      key.intensity = t.lights.key.intensity;
      key.position.set(...t.lights.key.position);
      rim.color.setHex(t.lights.rim.color);
      rim.intensity = t.lights.rim.intensity;
      rim.position.set(...t.lights.rim.position);
      floorMat.roughness = t.floor.roughness;
      scene.environment = envFor(t);
      scene.environmentIntensity = t.envIntensity;
      renderer.toneMappingExposure = t.exposure;
      key.shadow.needsUpdate = true;
    },
    /** Lotes opacos projetam e recebem sombra; translúcidos (pele de vidro) não. */
    setShadowFlags(batch: THREE.BatchedMesh): void {
      const opaque = !(batch.material as THREE.Material).transparent;
      batch.castShadow = opaque;
      batch.receiveShadow = opaque;
    },
    setShadows(on: boolean): void {
      key.castShadow = on;
      key.shadow.needsUpdate = true;
    },
    /** Pede o recálculo da sombra no próximo quadro (peça mexeu, camada mudou, bloco carregou…). */
    invalidateShadows(): void {
      key.shadow.needsUpdate = true;
    },
  };
}
