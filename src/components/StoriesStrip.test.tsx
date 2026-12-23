import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { StoriesStrip } from './StoriesStrip'
import { stories } from '../data/demo'

it('provides named controls and keyboard navigation for the focusable demo carousel', async () => {
  render(<StoriesStrip stories={stories} />)
  const list = screen.getByRole('list', { name: 'Incident Stories minh họa' })
  const scrollBy = vi.fn(); const scrollTo = vi.fn()
  Object.defineProperties(list, { clientWidth: { value: 500 }, scrollWidth: { value: 1100 }, scrollBy: { value: scrollBy }, scrollTo: { value: scrollTo } })
  const user = userEvent.setup()
  const next = screen.getByRole('button', { name: 'Stories tiếp' })
  expect(next).toHaveAttribute('aria-controls', list.id)
  await user.click(next)
  expect(scrollBy).toHaveBeenLastCalledWith({ left: 425, behavior: 'instant' })
  await user.click(screen.getByRole('button', { name: 'Stories trước' }))
  expect(scrollBy).toHaveBeenLastCalledWith({ left: -425, behavior: 'instant' })
  list.focus(); expect(list).toHaveFocus()
  fireEvent.keyDown(list, { key: 'ArrowRight' })
  expect(scrollBy).toHaveBeenLastCalledWith({ left: 425, behavior: 'instant' })
  fireEvent.keyDown(list, { key: 'End' })
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 1100, behavior: 'instant' })
  fireEvent.keyDown(list, { key: 'Home' })
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'instant' })
  expect(screen.getByText('Minh họa · Demo')).toBeVisible()
})
