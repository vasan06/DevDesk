import { Group, Vector3, Box3, MathUtils } from "three";

import {catalog} from '../../shared/catalog.js'
import {catalogModel} from '../components/catalog-model.js'
import {stock,defaultLayout,availableSignals} from '../../shared/placement.js'
export {defaultLayout,availableSignals,canPlace} from '../../shared/placement.js'
// Register one pivot per module so dragging works before, during and after batching.
function pivots(hw) {
  const scene = hw.models.arduino.root.parent;
  const originals = new Map();
  for (const { kind, x, z } of defaultLayout()) {
    const model = hw.models[kind],
      root = new Group();
    root.name = kind;
    root.position.set(x, 0, z);
    scene.add(root);
    root.attach(model.root);
    for (const part of hw.extras.children.slice())
      if (part.userData.owner === kind) root.attach(part);
    model.root = root;
    originals.set(kind, {
      model,
      local: model.bounds.clone().translate(new Vector3(-x, 0, -z)),
    });
  }
  const structures = hw.footprints
    .map((f, i) => [f, hw.obstacles[i]])
    .filter(([f]) => !originals.has(f.key));
  return { scene, originals, structures };
}
function createTemplate(kind,originals){
 const root=catalogModel(catalog[kind]);
 const local=new Box3().setFromObject(root);
 const source={model:{root,scale:1},local};originals.set(kind,source);return source;
}
export function applyLayout(hw, layout = defaultLayout()) {
  const { scene, originals, structures } = (hw.pivots ??= pivots(hw));
  const ids = new Set(layout.map((v) => v.id));
  for (const item of hw.layout ?? []) {
    if (ids.has(item.id)) continue;
    const old = hw.models[item.id];
    old.root.removeFromParent();
    if (!originals.has(item.id)) delete hw.models[item.id];
  }
  hw.footprints = structures.map(([f]) => f);
  hw.obstacles = structures.map(([, o]) => o);
  hw.layout = layout.map((item) => ({ ...item }));
  for (const item of hw.layout) {
    const { kind, id, x, z, angle = 0 } = item,
      source = originals.get(kind) ?? (Object.hasOwn(catalog,kind) ? createTemplate(kind,originals) : undefined);
    if (
      !source ||
      typeof id !== "string" ||
      !id ||
      id in Object.prototype ||
      (id in hw.models && id !== kind && !hw.models[id].root.userData.sensorId)
    )
      throw Error("Invalid module ID or kind");
    let model = hw.models[id];
    if (!model || (model.kind && model.kind !== kind)) {
      model?.root.removeFromParent();
      model = hw.models[id] = {
        root: source.model.root.clone(),
        scale: source.model.scale,
        bounds: new Box3(),
        center: new Vector3(),
      };
    }
    const root = model.root;
    model.kind = kind;
    root.name = root.userData.sensorId = id;
    if (!root.parent) scene.add(root);
    root.position.set(x, 0, z);
    root.rotation.y = MathUtils.degToRad(angle);
    root.updateMatrixWorld(true);
    model.bounds.copy(source.local).applyMatrix4(root.matrixWorld);
    model.bounds.getCenter(model.center);
    const { min, max } = model.bounds;
    hw.obstacles.push([
      min.x - 0.05,
      max.x + 0.05,
      min.z - 0.05,
      max.z + 0.05,
      max.y,
    ]);
    hw.footprints.push({
      key: id,
      minX: min.x,
      maxX: max.x,
      minZ: min.z,
      maxZ: max.z,
    });
    item.signal ??= stock[id]?.[3] ?? availableSignals(hw.layout, id)[0];
  }
  return hw.layout;
}
