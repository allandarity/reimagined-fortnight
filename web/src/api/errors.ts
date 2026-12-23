import type { Problem } from './generated'

export function isProblem(error: unknown): error is Problem & { status: number } {
  return typeof error === 'object' && error !== null && typeof (error as Problem).status === 'number'
}

/** The service explains refusals in words meant for people. Anything else is an outage. */
export function errorText(error: unknown) {
  if (isProblem(error) && error.detail) return error.detail
  return "The server can't be reached right now. Try again in a moment."
}
