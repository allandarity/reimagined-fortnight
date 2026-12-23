/** Enough to look closely on any screen, at about 300 kB. */
const FULL = 1600
/** For in a row with many others. */
const SMALL = 320

export interface PhotoFiles {
  full: Blob
  small: Blob
}

/**
 * Makes a photo from a camera or phone small enough to upload. Drawing it again also leaves out everything a camera writes
 * in the file, such as where it was taken.
 */
export async function preparePhoto(file: Blob): Promise<PhotoFiles> {
  // Without this, a photo taken upright can end up on its side
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return { full: await draw(photo, FULL), small: await draw(photo, SMALL) }
  } finally {
    photo.close()
  }
}

async function draw(photo: ImageBitmap, longestSide: number) {
  const scale = Math.min(1, longestSide / Math.max(photo.width, photo.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(photo.width * scale)
  canvas.height = Math.round(photo.height * scale)
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(photo, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/jpeg', 0.85),
  )
}
