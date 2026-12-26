import * as T from 'three'

// Imported models often share a material between hundreds of meshes.
// Isolate the moulding before tinting it so nearby parts retain their finish.
export function finishBoard(root) {
  const mouldings = new Map()
  function finish(m) {
    if (!m?.isMeshStandardMaterial || m.metalness > .35 || m.map ||
        m.color.r <= .65 || m.color.b <= .6) return m
    if (!mouldings.has(m)) {
      const resin = m.clone()
      resin.color.multiplyScalar(.73)
      resin.roughness = .8
      mouldings.set(m, resin)
    }
    return mouldings.get(m)
  }
  root.traverse(mesh => {
    if (!mesh.isMesh) return
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(finish) : finish(mesh.material)
  })
}

// Fine directional tool marks catch the bench lights without baking in a highlight.
export function brushedSteel() {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  let seed = 41
  function noise() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed / 4294967296
  }
  for (let y=0;y<size;y++) {
    const line = 100 + 105 * noise()
    for (let x=0;x<size;x++) {
      const level = Math.round(line + 20 * noise())
      pixels.set([level,level,level,255],4*(y*size+x))
    }
  }
  const grain = new T.DataTexture(pixels,size,size)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(2,5)
  grain.generateMipmaps = true
  grain.minFilter = T.LinearMipmapLinearFilter
  grain.magFilter = T.LinearFilter
  grain.needsUpdate = true
  return new T.MeshStandardMaterial({color:0xb4c0ca,roughness:.45,metalness:.85,roughnessMap:grain})
}
