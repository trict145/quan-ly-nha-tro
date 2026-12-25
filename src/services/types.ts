import type { AppState } from '../types'
/** Tầng lưu trữ: giao diện chỉ làm việc qua hai hợp đồng này */
export interface Repo {
  load(): Promise<AppState | null>
  save(s: AppState): Promise<void>
  getPhoto(id: string): Promise<string | null>
  putPhoto(id: string, dataUrl: string): Promise<void>
  delPhoto(id: string): Promise<void>
  replaceAll(s: AppState, photos: Record<string, string>): Promise<void>
}
export interface Auth {
  current(): Promise<{ email: string; id?: string; role?: 'admin' | 'user'; name?: string } | null>
  needsSetup(): boolean                       // chỉ chế độ cục bộ
  signIn(email: string, password: string): Promise<void>
  setup(email: string, password: string): Promise<void>
  changePassword?(oldPassword: string, newPassword: string): Promise<void>
  usingTemporary?(): Promise<boolean>
  signOut(): Promise<void>
}
