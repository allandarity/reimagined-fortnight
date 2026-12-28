import { afterEach, expect, it, vi } from 'vitest'
import { preparePhoto } from './photos'

/** jsdom can't draw, so this only keeps track of the sizes. */
function fakeCanvas(width: number, height: number, blob: Blob | null = new Blob(['jpeg'])) {
  const close = vi.fn()
  const drawn: number[][] = []
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width, height, close })))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: (_photo: unknown, ...[, , drawnWidth, drawnHeight]: number[]) => drawn.push([drawnWidth!, drawnHeight!]),
  } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(blob))
  return { close, drawn }
}

afterEach(() => vi.restoreAllMocks())

it('makes a large and a small one, however the camera was held', async () => {
  const { drawn, close } = fakeCanvas(3000, 4000)
  expect(await preparePhoto(new Blob())).toEqual({ full: expect.any(Blob), small: expect.any(Blob) })
  expect(drawn).toEqual([
    [1200, 1600],
    [240, 320],
  ])
  expect(close).toHaveBeenCalled()
})

it('does not blow up a small photo', async () => {
  const { drawn } = fakeCanvas(640, 400)
  await preparePhoto(new Blob())
  expect(drawn).toEqual([
    [640, 400],
    [320, 200],
  ])
})

it('frees the memory when it fails too', async () => {
  const { close } = fakeCanvas(3000, 4000, null)
  await expect(preparePhoto(new Blob())).rejects.toThrow('No image')
  expect(close).toHaveBeenCalled()
})
