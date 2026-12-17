import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'

export function createGarage(canvas) {
  const engine = new Engine(canvas, true, { stencil: true }, true)
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0.88, 0.90, 0.92, 1)
  scene.imageProcessingConfiguration.toneMappingEnabled = true
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  scene.imageProcessingConfiguration.exposure = 1.1
  scene.environmentTexture = new HDRCubeTexture('/environments/studio.hdr', scene, 128, false, true, false, true)
  scene.environmentIntensity = 0.8
  const camera = new ArcRotateCamera('showroom-camera', -2.3, 1.18, 8.8, new Vector3(0, 0.85, 0), scene)
  camera.attachControl(canvas, true)
  camera.lowerRadiusLimit = 3.2
  camera.upperRadiusLimit = 13
  camera.lowerBetaLimit = 0.15
  camera.upperBetaLimit = Math.PI / 2 - 0.02
  camera.wheelDeltaPercentage = 0.015
  camera.pinchDeltaPercentage = 0.015
  camera.panningSensibility = 0
  camera.minZ = 0.05
  const ambient = new HemisphericLight('fill', new Vector3(0, 1, 0), scene)
  ambient.intensity = 0.35
  const light = new DirectionalLight('softbox', new Vector3(0.3, -1, 0.4), scene)
  light.position = new Vector3(-3, 7, -4)
  light.intensity = 3
  const shadows = new ShadowGenerator(2048, light)
  shadows.useBlurExponentialShadowMap = true
  shadows.blurKernel = 24
  shadows.bias = 0.002
  const floor = CreateGround('studio-floor', { width: 200, height: 200 }, scene)
  floor.receiveShadows = true
  const material = new PBRMaterial('studio-floor-material', scene)
  material.albedoColor = Color3.FromHexString('#d6dbe0').toLinearSpace()
  material.roughness = 0.7
  material.metallic = 0
  floor.material = material
  const observer = new ResizeObserver(() => engine.resize())
  observer.observe(canvas)
  engine.runRenderLoop(() => scene.render())
  return {
    scene, shadows,
    view(name) {
      const views = { studio: [-2.3, 1.18, 8.8], front: [Math.PI, 1.35, 7], side: [-Math.PI / 2, 1.35, 8], rear: [0, 1.35, 7] }
      const [alpha, beta, radius] = views[name] || views.studio
      camera.alpha = alpha; camera.beta = beta; camera.radius = radius
      camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0
    },
    dispose() { observer.disconnect(); scene.dispose(); engine.dispose() },
  }
}
