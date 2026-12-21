// Better Auth returns English error text. Known codes map to a key under
// auth.errors; an unknown code keeps the server text (see authErrorKey users).
const AUTH_ERROR_KEYS = {
  INVALID_EMAIL_OR_PASSWORD: "invalidCredentials",
  INVALID_EMAIL: "invalidEmail",
  EMAIL_NOT_VERIFIED: "emailNotVerified",
  USER_NOT_FOUND: "userNotFound",
  INVALID_TOKEN: "invalidToken",
  PASSWORD_TOO_SHORT: "passwordTooShort",
  PASSWORD_TOO_LONG: "passwordTooLong",
  FAILED_TO_CREATE_SESSION: "sessionFailed",
} as const;

type AuthErrorKey =
  | (typeof AUTH_ERROR_KEYS)[keyof typeof AUTH_ERROR_KEYS]
  | "tooManyRequests";

export function authErrorKey(error: {
  code?: string;
  status?: number;
}): AuthErrorKey | undefined {
  // The rate limiter answers 429 without a code.
  if (error.status === 429) return "tooManyRequests";
  return AUTH_ERROR_KEYS[error.code as keyof typeof AUTH_ERROR_KEYS];
}
