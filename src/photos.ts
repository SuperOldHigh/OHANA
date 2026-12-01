import { MAX_AVATAR_LENGTH } from './model'

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('無法讀取這張照片，請選擇可開啟的圖片。'))
    image.src = src
  })
}

export type PhotoCrop = { x: number; y: number; zoom: number; turns: number }

export const initialCrop: PhotoCrop = { x: 0, y: 0, zoom: 1, turns: 0 }
export const maxPhotoZoom = 5

// All lengths are fractions of the crop viewport width.
export function photoSize(image: HTMLImageElement, zoom: number) {
  const scale = zoom / Math.min(image.naturalWidth, image.naturalHeight)
  return { width: image.naturalWidth * scale, height: image.naturalHeight * scale }
}

export function fitCrop(image: HTMLImageElement, crop: PhotoCrop): PhotoCrop {
  const zoom = Math.min(maxPhotoZoom, Math.max(1, crop.zoom))
  const { width, height } = photoSize(image, zoom)
  const rotated = crop.turns % 2 !== 0
  const maxX = Math.max(0, ((rotated ? height : width) - 1) / 2)
  const maxY = Math.max(0, ((rotated ? width : height) - 1) / 2)
  return {
    ...crop, zoom,
    x: Math.min(maxX, Math.max(-maxX, crop.x)),
    y: Math.min(maxY, Math.max(-maxY, crop.y)),
  }
}

export function compressPhoto(image: HTMLImageElement, crop: PhotoCrop): string {
  const size = Math.max(1, Math.min(320, Math.floor(Math.min(image.naturalWidth, image.naturalHeight) / crop.zoom)))
  const { width, height } = photoSize(image, crop.zoom)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('此裝置目前無法處理照片。')
  context.fillStyle = '#eef1e9'
  context.fillRect(0, 0, size, size)
  context.translate((0.5 + crop.x) * size, (0.5 + crop.y) * size)
  context.rotate(crop.turns * Math.PI / 2)
  context.drawImage(image, -width * size / 2, -height * size / 2, width * size, height * size)
  const photo = canvas.toDataURL('image/jpeg', 0.78)
  if (!photo.startsWith('data:image/jpeg;base64,')) throw new Error('此裝置目前無法處理照片。')
  if (photo.length > MAX_AVATAR_LENGTH) throw new Error('處理後的照片過大，請選擇另一張照片。')
  return photo
}
