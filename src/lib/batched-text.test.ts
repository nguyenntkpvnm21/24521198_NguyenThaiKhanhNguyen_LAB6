import { expect, it, vi } from 'vitest'
import { createBatchedText } from './batched-text'
it('coalesces a token burst, preserves ordering, flushes final text and cleans the frame', () => {
  let callback: FrameRequestCallback = () => {}
  const schedule = vi.fn((cb: FrameRequestCallback) => {
      callback = cb
      return 7
    }),
    cancel = vi.fn(),
    output = vi.fn()
  const sink = createBatchedText(output, { schedule, cancel })
  for (const token of ['A', 'B', 'C']) sink.append(token)
  expect(schedule).toHaveBeenCalledTimes(1)
  expect(output).not.toHaveBeenCalled()
  callback(0)
  expect(output).toHaveBeenLastCalledWith('ABC')
  sink.append('D')
  sink.finish()
  expect(output).toHaveBeenLastCalledWith('ABCD')
  expect(cancel).toHaveBeenCalledWith(7)
  sink.append('ignored')
  expect(output).toHaveBeenCalledTimes(2)
})
it('cancels without late writes and bounds memory even before the next frame', () => {
  let callback: FrameRequestCallback = () => {}
  const output = vi.fn(),
    cancel = vi.fn()
  const sink = createBatchedText(output, {
    schedule: (cb) => {
      callback = cb
      return 1
    },
    cancel,
    maxCharacters: 3,
  })
  sink.append('abc')
  expect(() => sink.append('d')).toThrow('STREAM_LIMIT')
  sink.cancel()
  callback(0)
  expect(output).not.toHaveBeenCalled()
  expect(cancel).toHaveBeenCalledWith(1)
})
