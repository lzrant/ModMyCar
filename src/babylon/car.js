import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DracoCompression } from '@babylonjs/core/Meshes/Compression/dracoCompression'
import '@babylonjs/loaders/glTF/2.0'
import '@babylonjs/loaders/glTF/glTFFileLoader'

DracoCompression.Configuration = { decoder: {
  wasmUrl: '/decoders/draco_wasm_wrapper.js',
  wasmBinaryUrl: '/decoders/draco_decoder.wasm',
  fallbackUrl: '/decoders/draco_decoder.js',
} }

export async function loadCar(scene, profile) {
  const container = await LoadAssetContainerAsync(profile.assetUrl, scene)
  const root = new TransformNode('vehicle-root', scene)
  const chassis = new TransformNode('chassis', scene)
  chassis.parent = root
  container.addAllToScene()
  for (const node of [...container.transformNodes, ...container.meshes]) if (!node.parent) node.parent = chassis
  chassis.rotation.y = profile.rotationY ?? Math.PI / 2
  root.getDescendants().forEach(n => n.computeWorldMatrix(true))
  const bounds = chassis.getHierarchyBoundingVectors(true)
  const size = bounds.max.subtract(bounds.min)
  const scale = profile.dimensions.length / size.x
  if (!Number.isFinite(scale) || scale <= 0) { container.dispose(); root.dispose(); throw new Error('Invalid model bounds') }
  chassis.scaling.setAll(scale)
  chassis.position.set(-(bounds.min.x + size.x / 2) * scale, -bounds.min.y * scale, -(bounds.min.z + size.z / 2) * scale)
  root.getDescendants().forEach(n => n.computeWorldMatrix(true))
  const baseY = chassis.position.y
  const paintMaterials = container.materials.filter(m => m instanceof PBRMaterial && /paint/i.test(m.name))
  const glassMaterials = container.materials.filter(m => m instanceof PBRMaterial && /window|tintedglass/i.test(m.name))
  const glassDefaults = glassMaterials.map(m => m.alpha)
  const wheelNodes = container.transformNodes.filter(n => /^wheel_(back|front)(Left|Right)$/i.test(n.name) || /^tire\d*$/i.test(n.name))
  const rims = container.transformNodes.filter(n => /^FrdPerofrmcRim\d*$/i.test(n.name))
  const wheelLayout = wheelNodes.map(n => {
    const b = n.getHierarchyBoundingVectors(true)
    return { center: b.min.add(b.max).scale(0.5), size: b.max.subtract(b.min) }
  })
  ;[...wheelNodes, ...rims].forEach(n => n.setParent(root))
  const stockSpoilers = container.meshes.filter(m => /spoiler/i.test(m.name))
  let accessories
  return {
    root, container,
    update(paint, plan) {
      for (const m of paintMaterials) {
        m.albedoColor = Color3.FromHexString(paint).toLinearSpace()
        m.metallic = 0.65; m.roughness = plan.config.roughness
        m.clearCoat.isEnabled = true; m.clearCoat.intensity = plan.config.clearcoat; m.clearCoat.roughness = 0.12
      }
      glassMaterials.forEach((m, i) => { m.alpha = plan.config.tinted ? 0.85 : glassDefaults[i] })
      const replaceWheels = wheelNodes.length === 4 && plan.config.wheelStyle !== 'stock'
      ;[...wheelNodes, ...rims].forEach(n => n.setEnabled(!replaceWheels))
      stockSpoilers.forEach(n => { n.isVisible = !plan.operationIds.has('spoiler') })
      chassis.position.y = baseY + plan.config.rideDrop
      if (accessories) accessories.dispose(false, true)
      accessories = buildAccessories(scene, profile.dimensions, plan, replaceWheels ? wheelLayout : [])
      accessories.parent = root
    },
    dispose() { container.dispose(); root.dispose(false, true) },
  }
}

function material(scene, name, color, metallic = 0, roughness = 0.4) {
  const m = new PBRMaterial(name, scene)
  m.albedoColor = Color3.FromHexString(color).toLinearSpace()
  m.metallic = metallic; m.roughness = roughness
  return m
}

export function buildAccessories(scene, d, plan, wheelLayout = []) {
  const group = new TransformNode('configuration', scene)
  const metal = material(scene, 'accessory-metal', '#bcc4ce', 0.9, 0.18)
  const dark = material(scene, 'accessory-carbon', '#171a20', 0.15, 0.35)
  const rubber = material(scene, 'accessory-rubber', '#131518', 0, 0.85)
  const box = (name, size, position, mat = dark) => {
    const mesh = CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene)
    mesh.position.set(...position); mesh.material = mat; mesh.parent = group
    return mesh
  }
  const drop = plan.config.rideDrop
  if (plan.builders.includes('spoiler')) {
    box('wing', [0.4, 0.065, d.width * 0.94], [d.length * 0.36, 1.65 + drop, 0])
    for (const side of [-1, 1]) box('wing-support', [0.08, 0.45, 0.07], [d.length * 0.36, 1.4 + drop, side * d.width * 0.28])
  }
  if (plan.builders.includes('splitter')) box('splitter', [0.38, 0.06, d.width * 1.06], [-d.length / 2, 0.3 + drop, 0])
  if (plan.builders.includes('intercooler')) box('intercooler', [0.1, 0.24, d.width * 0.55], [-d.length / 2, 0.45 + drop, 0], metal)
  if (plan.builders.includes('widebody')) for (const x of [-d.wheelBase / 2, d.wheelBase / 2]) for (const side of [-1, 1]) box('arch-extension', [1.05, 0.18, 0.22], [x, 0.95 + drop, side * d.width / 2])
  if (plan.builders.includes('exhaust')) {
    const offsets = plan.config.exhaustStyle === 'quad-polished' ? [-0.36, -0.24, 0.24, 0.36] : plan.config.exhaustStyle === 'single-blue-tip' ? [-0.3] : [-0.3, 0.3]
    for (const offset of offsets) {
      const tip = CreateCylinder('exhaust-tip', { diameter: 0.21, height: 0.32, tessellation: 32 }, scene)
      tip.rotation.z = Math.PI / 2
      tip.position.set(d.length / 2 + 0.05, 0.4 + drop, offset * d.width)
      tip.material = metal; tip.parent = group
      box('exhaust-opening', [0.005, 0.14, 0.14], [d.length / 2 + 0.213, 0.4 + drop, offset * d.width], rubber)
    }
  }
  for (const { center, size } of wheelLayout) {
    const radius = size.y / 2
    const z = center.z + Math.sign(center.z) * plan.config.trackExtra
    const tire = CreateCylinder('tire', { diameter: radius * 2, height: size.z, tessellation: 48 }, scene)
    tire.rotation.x = Math.PI / 2; tire.position.set(center.x, radius, z); tire.parent = group; tire.material = rubber
    for (const side of [-1, 1]) {
      const rim = CreateTorus('rim', { diameter: radius * 1.5, thickness: 0.035, tessellation: 48 }, scene)
      rim.rotation.x = Math.PI / 2; rim.position.set(center.x, radius, z + side * size.z * 0.51); rim.parent = group; rim.material = metal
      const count = plan.config.wheelStyle === 'mesh-wheel' ? 10 : 6
      for (let i = 0; i < count; i++) for (const split of [-0.04, 0.04]) {
        const a = i * Math.PI * 2 / count + split
        const spoke = box('spoke', [0.028, radius * 0.72, 0.025], [center.x + Math.sin(a) * radius * 0.35, radius + Math.cos(a) * radius * 0.35, z + side * size.z * 0.52], metal)
        spoke.rotation.z = -a
      }
    }
  }
  group.onDisposeObservable.add(() => { metal.dispose(); dark.dispose(); rubber.dispose() })
  return group
}
