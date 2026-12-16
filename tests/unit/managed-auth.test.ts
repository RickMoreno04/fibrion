import { afterEach, expect, it, vi } from 'vitest'
import { login } from '@/lib/server/security'

const auth = vi.hoisted(() => ({
  signUp: { email: vi.fn() },
  signIn: { email: vi.fn() },
  getSession: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('@/lib/server/database', () => ({ managed: true }))
vi.mock('@aws-amplifygen3/backend-client-js', () => ({ createClientFromEnv: () => ({ auth }) }))
const email = 'test@example.com',
  password = 'local-test-only'
afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})
it('sends the hosted verification callback without granting an unverified account access', async () => {
  vi.stubEnv('PTP_ORIGIN', 'https://example.com')
  auth.signUp.email.mockResolvedValue({ error: null })
  auth.getSession.mockResolvedValue({ data: { session: null } })
  await expect(login(email, password, true)).rejects.toMatchObject({ status: 403 })
  expect(auth.signUp.email).toHaveBeenCalledWith({
    name: 'Player',
    email,
    password,
    callbackURL: 'https://example.com/?verified=1',
  })
  expect(auth.signIn.email).not.toHaveBeenCalled()
})
it('only accepts verified Amplify identities and closes the temporary SDK session', async () => {
  auth.signIn.email
    .mockResolvedValueOnce({ error: { code: 'EMAIL_NOT_VERIFIED' } })
    .mockResolvedValue({ error: null })
  await expect(login(email, password, false)).rejects.toMatchObject({ status: 403 })
  auth.getSession
    .mockResolvedValueOnce({ data: { session: { user: { id: 'player', emailVerified: false } } } })
    .mockResolvedValue({ data: { session: { user: { id: 'player', emailVerified: true } } } })
  await expect(login(email, password, false)).rejects.toMatchObject({ status: 403 })
  await expect(login(email, password, false)).resolves.toBe('u:player')
  expect(auth.signOut).toHaveBeenCalled()
})
