import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CameraCapture from './CameraCapture'

function fakeStream() {
  const track = { stop: vi.fn() }
  return { stream: { getTracks: () => [track] } as unknown as MediaStream, track }
}

const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')

function setMediaDevices(value: unknown) {
  Object.defineProperty(navigator, 'mediaDevices', { value, configurable: true })
}

// 카메라 화면이 준비됐다고 알린다 (jsdom에는 실제 영상이 없다)
function videoReady() {
  const video = screen.getByLabelText('카메라 화면') as HTMLVideoElement
  Object.defineProperty(video, 'videoWidth', { value: 1280, configurable: true })
  Object.defineProperty(video, 'videoHeight', { value: 960, configurable: true })
  fireEvent.loadedMetadata(video)
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb, type) {
    cb(new Blob(['jpeg'], { type: type ?? 'image/png' }))
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  if (originalMediaDevices) Object.defineProperty(navigator, 'mediaDevices', originalMediaDevices)
  else delete (navigator as { mediaDevices?: unknown }).mediaDevices
})

describe('CameraCapture', () => {
  it('카메라를 쓸 수 없는 브라우저 → 기기 카메라 앱으로 찍는 입력을 바로 보여준다', () => {
    setMediaDevices(undefined)
    render(<CameraCapture disabled={false} onCapture={vi.fn()} />)
    const input = screen.getByLabelText('카메라로 진열대 찍기')
    expect(input).toHaveAttribute('capture', 'environment')
    expect(screen.queryByRole('button', { name: /카메라로 찍기/ })).not.toBeInTheDocument()
  })

  it('켜기 → 후면 카메라 요청, 찍기 → jpeg File을 넘기고 카메라를 끈다', async () => {
    const { stream, track } = fakeStream()
    const getUserMedia = vi.fn().mockResolvedValue(stream)
    setMediaDevices({ getUserMedia })
    const onCapture = vi.fn()
    const user = userEvent.setup()
    render(<CameraCapture disabled={false} onCapture={onCapture} />)

    await user.click(screen.getByRole('button', { name: /카메라로 찍기/ }))
    expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: 'environment' }, audio: false })
    const shutter = await screen.findByRole('button', { name: '찍기' })
    expect(shutter).toBeDisabled() // 화면이 준비되기 전에는 못 찍는다
    videoReady()
    await user.click(shutter)

    expect(onCapture).toHaveBeenCalledTimes(1)
    const file = onCapture.mock.calls[0][0] as File
    expect(file).toBeInstanceOf(File)
    expect(file.type).toBe('image/jpeg')
    expect(track.stop).toHaveBeenCalled()
    expect(screen.queryByLabelText('카메라 화면')).not.toBeInTheDocument()
  })

  it('읽는 중(disabled)에는 셔터를 누를 수 없다', async () => {
    const { stream } = fakeStream()
    setMediaDevices({ getUserMedia: vi.fn().mockResolvedValue(stream) })
    const user = userEvent.setup()
    const { rerender } = render(<CameraCapture disabled={false} onCapture={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /카메라로 찍기/ }))
    await screen.findByLabelText('카메라 화면')
    videoReady()
    rerender(<CameraCapture disabled onCapture={vi.fn()} />)
    expect(screen.getByRole('button', { name: '찍기' })).toBeDisabled()
  })

  it('닫기·화면 이탈 시 카메라를 끈다', async () => {
    const first = fakeStream()
    const second = fakeStream()
    setMediaDevices({ getUserMedia: vi.fn().mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream) })
    const user = userEvent.setup()
    const { unmount } = render(<CameraCapture disabled={false} onCapture={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: /카메라로 찍기/ }))
    await user.click(await screen.findByRole('button', { name: '닫기' }))
    expect(first.track.stop).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /카메라로 찍기/ }))
    await screen.findByLabelText('카메라 화면')
    unmount()
    expect(second.track.stop).toHaveBeenCalled()
  })

  it('카메라가 켜지기 전에 화면을 떠나도 늦게 온 카메라를 끈다', async () => {
    const { stream, track } = fakeStream()
    let resolve!: (s: MediaStream) => void
    setMediaDevices({ getUserMedia: vi.fn(() => new Promise<MediaStream>((r) => (resolve = r))) })
    const user = userEvent.setup()
    const { unmount } = render(<CameraCapture disabled={false} onCapture={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /카메라로 찍기/ }))
    unmount()
    resolve(stream)
    await waitFor(() => expect(track.stop).toHaveBeenCalled())
  })

  it('권한 거부 → 안내와 기기 카메라 입력으로 바꾼다', async () => {
    setMediaDevices({ getUserMedia: vi.fn().mockRejectedValue(new DOMException('denied', 'NotAllowedError')) })
    const onCapture = vi.fn()
    const user = userEvent.setup()
    render(<CameraCapture disabled={false} onCapture={onCapture} />)
    await user.click(screen.getByRole('button', { name: /카메라로 찍기/ }))

    expect(await screen.findByText(/카메라를 열 수 없어요/)).toBeInTheDocument()
    const input = screen.getByLabelText('카메라로 진열대 찍기')
    const file = new File(['x'], 'shelf.jpg', { type: 'image/jpeg' })
    await user.upload(input, file)
    expect(onCapture).toHaveBeenCalledWith(file)
  })
})
