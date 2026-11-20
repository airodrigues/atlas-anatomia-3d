/**
 * Vista inicial do atlas: para onde a câmera olha, de que altura e de que distância.
 * Sem dependências: o motor usa para posicionar a câmera, e a abertura para a figura humana terminar exatamente
 * sobre o corpo do atlas.
 */
export const HOME_VIEW = {
  /** Ponto para onde a câmera olha (m). */
  target: [0, 0.87, 0],
  /** Altura da câmera (m): um pouco acima do centro, para a plataforma aparecer. */
  cameraY: 1.0,
  /** Distância da câmera ao eixo do corpo (m). */
  distance: 3.2,
  /** Campo de visão vertical (graus). */
  fov: 35,
} as const;
