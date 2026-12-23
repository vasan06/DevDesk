"""Run blender -b -t 2 -P models/probe.py from repository root."""
import bpy, math, os
bpy.ops.wm.read_factory_settings(use_empty=True)
def part(name, r, z, h, color, bevel):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=h, location=(0,0,z))
    o=bpy.context.object
    o.name=name
    b=o.modifiers.new('Rolled edge','BEVEL')
    b.width=bevel
    b.segments=3
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=.8
    bs.inputs['Roughness'].default_value=.32
    o.data.materials.append(m)
part('Ceramic base',.45,.07,.14,(.08,.09,.09),.03)
part('Steel shell',.395,.34,.48,(.38,.42,.46),.025)
part('Crimp',.42,.17,.07,(.62,.65,.68),.015)
part('Upper lip',.415,.58,.065,(.56,.59,.61),.014)
part('Screen',.355,.616,.018,(.12,.15,.16),.006)
os.makedirs('public',exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/mq3.glb'),export_apply=True,export_format='GLB')
