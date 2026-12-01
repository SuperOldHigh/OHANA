import { useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { RotateCw } from 'lucide-react'
import { compressPhoto, fitCrop, initialCrop, loadImage, maxPhotoZoom, photoSize } from './photos'
import { Dialog } from './ui'

type Point = { x: number; y: number }

function gesture(points: Map<number, Point>) {
  const [first, second = first] = points.values()
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  }
}

export function PhotoCropDialog({ file, close, confirm }: {
  file: File; close: () => void; confirm: (photo: string) => void
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [crop, setCrop] = useState(initialCrop)
  const [error, setError] = useState('')
  const points = useRef(new Map<number, Point>())
  const zoomId = useId()
  const hintId = useId()

  useEffect(() => {
    if (file.size > 30 * 1024 * 1024) {
      setError('照片請小於 30 MB。')
      return
    }
    const url = URL.createObjectURL(file)
    let active = true
    // HTMLImageElement applies the camera's EXIF orientation when decoding.
    loadImage(url).then(photo => {
      if (active) setImage(photo)
    }, () => {
      if (active) setError('無法讀取這張照片，請選擇可開啟的圖片。')
    })
    return () => {
      active = false
      URL.revokeObjectURL(url)
    }
  }, [file])

  function position(event: PointerEvent<HTMLDivElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: (event.clientX - bounds.left) / bounds.width - 0.5,
      y: (event.clientY - bounds.top) / bounds.height - 0.5,
    }
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || points.current.size >= 2) return
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    points.current.set(event.pointerId, position(event))
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (!image || !points.current.has(event.pointerId)) return
    const before = gesture(points.current)
    points.current.set(event.pointerId, position(event))
    const after = gesture(points.current)
    setCrop(previous => {
      const nextZoom = before.distance > 0 ? previous.zoom * after.distance / before.distance : previous.zoom
      const zoom = Math.min(maxPhotoZoom, Math.max(1, nextZoom))
      const ratio = zoom / previous.zoom
      return fitCrop(image, {
        ...previous, zoom,
        x: after.x + (previous.x - before.x) * ratio,
        y: after.y + (previous.y - before.y) * ratio,
      })
    })
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    points.current.delete(event.pointerId)
  }

  const size = image && photoSize(image, crop.zoom)
  return <Dialog title="裁切大頭貼" close={close}>
    <div className="form">
      {image && size ? <>
        <div className="photo-crop-stage" tabIndex={0} role="group" aria-label="大頭貼裁切預覽" aria-describedby={hintId}
          onPointerDown={startDrag} onPointerMove={drag} onPointerUp={endDrag}
          onPointerCancel={endDrag} onLostPointerCapture={endDrag}
          onKeyDown={event => {
            const offsets: Record<string, Point> = {
              ArrowLeft: { x: -0.03, y: 0 }, ArrowRight: { x: 0.03, y: 0 },
              ArrowUp: { x: 0, y: -0.03 }, ArrowDown: { x: 0, y: 0.03 },
            }
            const offset = offsets[event.key]
            if (!offset || !event.key.startsWith('Arrow')) return
            event.preventDefault()
            setCrop(previous => fitCrop(image, { ...previous, x: previous.x + offset.x, y: previous.y + offset.y }))
          }}>
          <img src={image.src} alt="" draggable={false} style={{
            width: `${size.width * 100}%`, height: `${size.height * 100}%`,
            left: `${(0.5 + crop.x) * 100}%`, top: `${(0.5 + crop.y) * 100}%`,
            transform: `translate(-50%, -50%) rotate(${crop.turns * 90}deg)`,
          }} />
        </div>
        <p className="photo-crop-hint muted" id={hintId}>拖曳照片或按方向鍵移動，可用雙指或滑桿縮放。</p>
        <div className="photo-crop-controls">
          <label htmlFor={zoomId}>縮放</label>
          <input id={zoomId} type="range" min={1} max={maxPhotoZoom} step="any" value={crop.zoom}
            aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
            onChange={event => {
              const zoom = Number(event.currentTarget.value)
              setCrop(previous => fitCrop(image, { ...previous, zoom, x: previous.x * zoom / previous.zoom, y: previous.y * zoom / previous.zoom }))
            }} />
        </div>
        <div className="photo-crop-tools">
          <button type="button" className="button secondary" onClick={() => setCrop(previous => fitCrop(image, {
            ...previous, turns: (previous.turns + 1) % 4, x: -previous.y, y: previous.x,
          }))}><RotateCw size={17} />旋轉 90°</button>
          <button type="button" className="button secondary" onClick={() => setCrop(initialCrop)}>重設</button>
        </div>
      </> : !error && <p className="muted" role="status">正在讀取照片…</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={close}>取消</button>
        <button type="button" className="button primary" disabled={!image} onClick={() => {
          if (!image) return
          try {
            confirm(compressPhoto(image, crop))
          } catch (problem) {
            setError(problem instanceof Error ? problem.message : '此裝置目前無法處理照片。')
          }
        }}>確認裁切</button>
      </div>
    </div>
  </Dialog>
}
