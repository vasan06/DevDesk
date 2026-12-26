import { PCFSoftShadowMap, SRGBColorSpace, WebGLRenderer } from 'three'

// One rendering policy across the public scene, builder and draft preview.
export const ULTRA = Object.freeze({
  shadows: 4096,
  antialias: true,
  name: 'Ultra',
  anisotropy: 16
})

export function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas, antialias: ULTRA.antialias, powerPreference: 'high-performance'
  })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.setPixelRatio(window.devicePixelRatio || 1)
  renderer.setSize(window.innerWidth, window.innerHeight)
  return renderer
}
