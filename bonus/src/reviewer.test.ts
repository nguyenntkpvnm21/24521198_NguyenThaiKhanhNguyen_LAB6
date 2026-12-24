import { expect, it } from 'vitest'
import { markdownReview } from './reviewer.js'
import { validateDatabaseUrl } from './governance.js'
it('formats a bounded advisory table without model-provided arbitrary messages or approval', () => {
  const sha = 'a'.repeat(40),
    text = markdownReview(
      { findings: [{ path: 'src/Demo.tsx', line: 3, code: 'BUTTON_NAME' }] },
      sha,
    )
  expect(text).toContain('src/Demo.tsx:3')
  expect(text).toContain('Human maintainer review is required')
  expect(text).not.toContain('APPROVE')
  for (const value of [
    { path: '../.env', line: 1, code: 'SECRET_LOCATION' },
    { path: 'src/file.ts', line: 1, code: 'BUTTON_NAME', message: 'untrusted arbitrary output' },
  ])
    expect(() => markdownReview({ findings: [value] }, sha)).toThrow()
})
it('refuses any PostgreSQL database other than the explicit Bonus database', () => {
  expect(validateDatabaseUrl('postgresql://127.0.0.1:5546/lab6_bonus')).toContain('/lab6_bonus')
  expect(() => validateDatabaseUrl('postgresql://127.0.0.1:5546/lab6')).toThrow(
    'BONUS_DATABASE_REQUIRED',
  )
})
