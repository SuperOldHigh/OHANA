import { MAX_AVATAR_LENGTH } from './model'

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('無法讀取這張照片，請選擇可開啟的圖片。'))
    image.src = src
  })
}

export async function compressPhoto(file: File): Promise<string> {
  if (file.size > 30 * 1024 * 1024) throw new Error('照片請小於 30 MB。')
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const size = Math.min(320, image.naturalWidth, image.naturalHeight)
    const crop = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('此裝置目前無法處理照片。')
    context.fillStyle = '#eef1e9'
    context.fillRect(0, 0, size, size)
    context.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop, 0, 0, size, size)
    const photo = canvas.toDataURL('image/jpeg', 0.78)
    if (photo.length > MAX_AVATAR_LENGTH) throw new Error('處理後的照片過大，請選擇另一張照片。')
    return photo
  } finally {
    URL.revokeObjectURL(url)
  }
}
