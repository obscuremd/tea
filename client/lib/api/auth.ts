import { http, request, tokenStore } from './client';
import * as db from './mock-data';
import type { AuthResponse, OnboardingInput, OtpPurpose, User } from './types';

const mockAuth = (needsOnboarding = false): AuthResponse => ({
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  expiresIn: 3600,
  user: db.me,
  needsOnboarding,
});

export const authApi = {
  /** POST /auth/login */
  login: (email: string, password: string) =>
    request(
      'auth',
      () => http.post<AuthResponse>('/auth/login', { email, password }),
      () => mockAuth()
    ),

  /**
   * POST /auth/external/{provider} { idToken }: sign in with Google / Apple / Facebook.
   * The app gets `idToken` from the provider's own sign-in sheet (expo-auth-session, Backend Stage 9).
   */
  external: (provider: 'google' | 'apple' | 'facebook', idToken = '') =>
    request(
      'auth',
      () => http.post<AuthResponse>(`/auth/external/${provider}`, { idToken }),
      () => mockAuth()
    ),

  /** POST /auth/register: creates the account and emails a 6-digit code. */
  register: (email: string, password: string) =>
    request(
      'auth',
      () => http.post<{ otpSentTo: string }>('/auth/register', { email, password }),
      () => ({ otpSentTo: email })
    ),

  /** POST /auth/otp/send: (re)send a code to an email or phone number. */
  sendOtp: (destination: string, purpose: OtpPurpose) =>
    request(
      'auth',
      () => http.post<void>('/auth/otp/send', { destination, purpose }),
      () => undefined
    ),

  /** POST /auth/otp/verify: confirms sign-up or phone login and returns tokens. Mock accepts any 6 digits. */
  verifyOtp: (destination: string, code: string, purpose: Exclude<OtpPurpose, 'reset'>) =>
    request(
      'auth',
      () => http.post<AuthResponse>('/auth/otp/verify', { destination, code, purpose }),
      () => mockAuth(purpose === 'verify')
    ),

  /** POST /auth/password/forgot */
  forgotPassword: (email: string) =>
    request(
      'auth',
      () => http.post<void>('/auth/password/forgot', { email }),
      () => undefined
    ),

  /** POST /auth/password/verify-otp: exchanges the emailed code for a short-lived reset token. */
  verifyResetOtp: (email: string, code: string) =>
    request(
      'auth',
      () => http.post<{ resetToken: string }>('/auth/password/verify-otp', { email, code }),
      () => ({ resetToken: 'mock-reset-token' })
    ),

  /** POST /auth/password/reset */
  resetPassword: (resetToken: string, newPassword: string) =>
    request(
      'auth',
      () => http.post<void>('/auth/password/reset', { resetToken, newPassword }),
      () => undefined
    ),

  /** POST /users/me/onboarding: the "Tell us about yourself" form. */
  completeOnboarding: (input: OnboardingInput) =>
    request(
      'auth',
      () => http.post<User>('/users/me/onboarding', input),
      () => {
        Object.assign(db.me, {
          username: input.username,
          displayName: `${input.firstName} ${input.lastName}`.trim() || db.me.displayName,
          phone: input.phone,
          avatarUrl: input.avatarUrl ?? db.me.avatarUrl,
        });
        return db.me;
      }
    ),

  /** GET /users/me: used on app start to check the saved token is still valid. */
  me: () =>
    request(
      'auth',
      () => http.get<User>('/users/me'),
      () => db.me
    ),

  /** POST /auth/logout: revokes the refresh token server-side. */
  logout: () =>
    request(
      'auth',
      () => http.post<void>('/auth/logout', { refreshToken: tokenStore.getRefresh() }),
      () => undefined
    ),
};
