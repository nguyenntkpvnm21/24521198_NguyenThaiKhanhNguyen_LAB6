import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { AuthSession } from '../hooks/useAuth'
import { authErrorMessage } from '../lib/firebase'
import { loginSchema, registerSchema } from '../lib/schemas'

type FieldErrors = Partial<Record<'displayName' | 'email' | 'password', string>>
export function AuthControls({ session }: { session: AuthSession }) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [values, setValues] = useState({ displayName: '', email: '', password: '' })
  const registering = mode === 'register'

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) {
      element.showModal()
      element.querySelector('input')?.focus()
    } else if (!open && element.open) element.close()
  }, [open])

  function closed() {
    const element = dialog.current
    // A queued close event can arrive after reopening or after focus moved on.
    if (element?.open) return
    setOpen(false)
    const active = document.activeElement
    if (!active || active === document.body || element?.contains(active)) opener.current?.focus()
  }
  function show(nextMode: typeof mode, button: HTMLButtonElement) {
    opener.current = button
    setMode(nextMode)
    setValues({ displayName: '', email: '', password: '' })
    setErrors({})
    setMessage('')
    setOpen(true)
  }
  function keepFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return
    const fields = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]')
    const first = fields[0]
    const last = fields[fields.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const parsed = (registering ? registerSchema : loginSchema).safeParse(values)
    setMessage('')
    setErrors({})
    if (!parsed.success) {
      const next: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FieldErrors
        next[field] ??= issue.message
      }
      setErrors(next)
      const firstField = parsed.error.issues[0]?.path[0]
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${String(firstField)}"]`)?.focus()
      return
    }
    if (!session.available || session.initializing) return
    setPending(true)
    try {
      let warning: string | null = null
      if (registering) warning = await session.register(registerSchema.parse(values))
      else await session.login(parsed.data)
      setOpen(false)
      setValues({ displayName: '', email: '', password: '' })
      setMessage(warning ?? (registering ? 'Đã tạo tài khoản và đăng nhập.' : 'Đã đăng nhập.'))
    } catch (error) { setMessage(authErrorMessage(error)) }
    finally { setPending(false) }
  }
  async function logout() {
    setPending(true)
    setMessage('')
    try { await session.logout(); setMessage('Đã đăng xuất.') }
    catch (error) { setMessage(authErrorMessage(error)) }
    finally { setPending(false) }
  }

  return (
    <div className="auth-controls">
      {session.initializing ? <p role="status">Đang khởi tạo phiên…</p> : session.user ? (
        <>
          <span className="session-name">{session.user.displayName || session.user.email}</span>
          <button className="button secondary" disabled={pending} onClick={logout}>Đăng xuất</button>
        </>
      ) : (
        <>
          <button className="button secondary" onClick={(event) => show('login', event.currentTarget)}>Đăng nhập</button>
          <button className="button" onClick={(event) => show('register', event.currentTarget)}>Đăng ký</button>
        </>
      )}
      {session.error && <p role="alert">{session.error}</p>}
      {message && !open && <p className="auth-message" role="status">{message}</p>}
      <dialog ref={dialog} onKeyDown={keepFocus} aria-labelledby={`${id}-title`} onCancel={() => setOpen(false)} onClose={closed}>
        <div className="dialog-heading">
          <h2 id={`${id}-title`}>{registering ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
          <button type="button" className="icon-button" aria-label="Đóng hộp thoại" onClick={() => setOpen(false)}>×</button>
        </div>
        <p className="muted">Cùng theo dõi và đối chiếu thông tin có trách nhiệm.</p>
        <form onSubmit={submit} noValidate aria-busy={pending}>
          {registering && <div className="field">
            <label htmlFor={`${id}-name`}>Tên hiển thị</label>
            <input id={`${id}-name`} name="displayName" autoComplete="nickname" required maxLength={60} value={values.displayName} onChange={(event) => setValues({ ...values, displayName: event.target.value })} aria-invalid={Boolean(errors.displayName)} aria-describedby={errors.displayName ? `${id}-name-error` : undefined} />
            {errors.displayName && <p className="field-error" id={`${id}-name-error`}>{errors.displayName}</p>}
          </div>}
          <div className="field">
            <label htmlFor={`${id}-email`}>Email</label>
            <input id={`${id}-email`} name="email" type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? `${id}-email-error` : undefined} />
            {errors.email && <p className="field-error" id={`${id}-email-error`}>{errors.email}</p>}
          </div>
          <div className="field">
            <label htmlFor={`${id}-password`}>Mật khẩu</label>
            <input id={`${id}-password`} name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} aria-invalid={Boolean(errors.password)} aria-describedby={`${id}-password-hint${errors.password ? ` ${id}-password-error` : ''}`} />
            <small id={`${id}-password-hint`}>{registering ? 'Ít nhất 6 ký tự; có thể cần đáp ứng thêm chính sách của dự án.' : 'Dùng mật khẩu của tài khoản Firebase.'}</small>
            {errors.password && <p className="field-error" id={`${id}-password-error`}>{errors.password}</p>}
          </div>
          {!session.available && <p role="status">Đăng nhập chưa được kết nối. Bạn vẫn có thể xem feed demo.</p>}
          {message && <p role="alert">{message}</p>}
          {Object.keys(errors).length > 0 && <p className="sr-only" role="alert">Vui lòng kiểm tra các trường được đánh dấu.</p>}
          <button className="button full-width" disabled={pending || session.initializing || !session.available} type="submit">{pending ? 'Đang gửi…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
        </form>
      </dialog>
    </div>
  )
}
