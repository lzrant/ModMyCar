import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { createRenderPlan } from '../../shared/renderPresets.js'
import { createGarage } from '../babylon/garage.js'
import { loadCar } from '../babylon/car.js'
import { profileType, partType } from '../lib/propTypes.js'

export default function CarPreview({ carProfile, paint, parts }) {
  const canvas = useRef(null), garage = useRef(null), car = useRef(null)
  const latest = useRef({ paint, parts })
  const [status, setStatus] = useState('Loading 3D model…')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let disposed = false
    let instance
    setStatus('Loading 3D model…')
    try {
      instance = createGarage(canvas.current)
      garage.current = instance
      loadCar(instance.scene, carProfile).then(model => {
        if (disposed) { model.dispose(); return }
        car.current = model
        model.update(latest.current.paint, createRenderPlan(latest.current.parts))
        instance.shadows.addShadowCaster(model.root, true)
        setStatus('3D model ready · drag to orbit · scroll to zoom')
      }).catch(() => {
        if (!disposed) setStatus('Model could not load. Your build can still be saved.')
      })
    } catch {
      setStatus('3D preview unavailable. Your build can still be saved.')
    }
    return () => {
      disposed = true
      car.current = null
      garage.current = null
      instance?.dispose()
    }
  }, [carProfile, retry])
  useEffect(() => {
    latest.current = { paint, parts }
    car.current?.update(paint, createRenderPlan(parts))
    if (car.current) garage.current?.shadows.addShadowCaster(car.current.root, true)
  }, [paint, parts])
  return <>
    <div className="car-canvas"><canvas ref={canvas} aria-label={`${carProfile.label} interactive 3D preview`} /></div>
    <div className="preview-status" role="status">{status}</div>
    <div className="camera-views" aria-label="Camera views">
      {['studio', 'front', 'side', 'rear'].map(view => <button key={view} onClick={() => garage.current?.view(view)}>{view}</button>)}
      {status.includes('could not') && <button onClick={() => setRetry(r => r + 1)}>Retry model</button>}
    </div>
    {carProfile.attribution && <a className="model-credit" href={carProfile.attribution.url} target="_blank" rel="noreferrer">{carProfile.attribution.label}</a>}
  </>
}
CarPreview.propTypes = { carProfile: profileType.isRequired, paint: PropTypes.string.isRequired, parts: PropTypes.arrayOf(partType).isRequired }
