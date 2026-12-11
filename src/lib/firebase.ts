import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { firebaseSettings } from './config'

let client: Auth | null = null
if (firebaseSettings.success) {
  try {
    const app = getApps().length ? getApp() : initializeApp(firebaseSettings.data)
    client = getAuth(app)
  } catch {
    // Invalid client configuration must not prevent the public feed from rendering.
  }
}
export const auth = client

export function authErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password': return 'Email hoặc mật khẩu chưa đúng.'
    case 'auth/email-already-in-use': return 'Email đã được sử dụng. Hãy đăng nhập.'
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements': return 'Mật khẩu chưa đáp ứng chính sách Firebase của dự án.'
    case 'auth/too-many-requests': return 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.'
    case 'auth/network-request-failed': return 'Không kết nối được Firebase. Kiểm tra mạng và thử lại.'
    case 'auth/operation-not-allowed': return 'Email/Password chưa được bật trong Firebase Authentication.'
    case 'auth/unauthorized-domain': return 'Tên miền này chưa được cho phép trong Firebase Authentication.'
    case 'auth/invalid-api-key': return 'Cấu hình Firebase chưa hợp lệ.'
    default: return 'Không hoàn tất được yêu cầu đăng nhập. Vui lòng thử lại.'
  }
}
