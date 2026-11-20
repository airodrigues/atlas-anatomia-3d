"""Exporta um FBX do Z-Anatomy para GLB + nodes.json.

Uso: blender -b --factory-startup --python-exit-code 1 -P export_system.py -- <fbx> <system> <outDir>

- Remove rótulos (.j/.i), planos de corte (Cross Section*) e meshes sem polígonos,
  preservando a transformação de mundo dos filhos.
- Remove EMPTYs sem nenhum MESH descendente.
- Aplica todas as transformações (matrizes viram identidade).
- Grava <system>.glb (Y-up, sem materiais/UV) e <system>.nodes.json.
"""
import json
import os
import re
import sys

import bpy

LABEL = re.compile(r"\.(j|i)(\.\d{3})?$")
CROSS = re.compile(r"^Cross Section [XYZ]\b")


def to_yup(v):
    # Mesma conversão do exportador glTF com export_yup=True: (x, y, z) -> (x, z, -y)
    return (v[0], v[2], -v[1])


def remove_keeping_children(obj):
    """Remove obj sem mover os filhos: eles passam para o pai de obj, mantendo matrix_world."""
    new_parent = obj.parent
    for child in list(obj.children):
        world = child.matrix_world.copy()
        child.parent = new_parent
        child.matrix_world = world
    bpy.data.objects.remove(obj, do_unlink=True)


def has_mesh_below(obj):
    return any(c.type == "MESH" or has_mesh_below(c) for c in obj.children)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :]
    fbx_path, system, out_dir = argv[0], argv[1], argv[2]
    os.makedirs(out_dir, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=fbx_path)

    labels = []
    for obj in list(bpy.data.objects):
        if LABEL.search(obj.name):
            labels.append({"name": obj.name, "position": list(to_yup(obj.matrix_world.translation))})
            remove_keeping_children(obj)

    for obj in list(bpy.data.objects):
        is_cross = CROSS.search(obj.name) is not None
        is_empty_mesh = obj.type == "MESH" and len(obj.data.polygons) == 0
        is_other = obj.type not in ("MESH", "EMPTY")
        if is_cross or is_empty_mesh or is_other:
            remove_keeping_children(obj)

    # EMPTYs sem malha embaixo (repete até estabilizar)
    changed = True
    while changed:
        changed = False
        for obj in list(bpy.data.objects):
            if obj.type == "EMPTY" and not has_mesh_below(obj):
                remove_keeping_children(obj)
                changed = True

    # Aplica transformações: malhas com dados próprios e matrizes identidade
    bpy.ops.object.select_all(action="SELECT")
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.data.users > 1:
            obj.data = obj.data.copy()
    if bpy.context.view_layer.objects:
        bpy.context.view_layer.objects.active = bpy.context.view_layer.objects[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    nodes = []
    for obj in bpy.data.objects:
        node = {
            "key": obj.name,
            "parentKey": obj.parent.name if obj.parent else None,
            "name": obj.name,
            "type": obj.type,
            "bbox": None,
            "tris": 0,
            "verts": 0,
            "hasUV": False,
        }
        if obj.type == "MESH":
            mw = obj.matrix_world
            pts = [to_yup(mw @ v.co) for v in obj.data.vertices]
            node["bbox"] = [
                [min(p[i] for p in pts) for i in range(3)],
                [max(p[i] for p in pts) for i in range(3)],
            ]
            node["tris"] = sum(len(p.vertices) - 2 for p in obj.data.polygons)
            node["verts"] = len(obj.data.vertices)
            node["hasUV"] = len(obj.data.uv_layers) > 0
        nodes.append(node)

    with open(os.path.join(out_dir, f"{system}.nodes.json"), "w", encoding="utf-8") as f:
        json.dump({"system": system, "nodes": nodes, "labels": labels}, f, ensure_ascii=False)

    bpy.ops.export_scene.gltf(
        filepath=os.path.join(out_dir, f"{system}.glb"),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="NONE",
        export_extras=False,
        export_normals=True,
        export_texcoords=False,
        export_animations=False,
        use_selection=False,
    )
    print(f"EXPORT_OK {system} nodes={len(nodes)} meshes={sum(1 for n in nodes if n['type'] == 'MESH')} labels={len(labels)}")


main()
