import { useSearch } from '@tanstack/react-router'

/**
 * The friend whose training is on screen, or undefined for your own. It is in the address of every page, so all of them
 * work for friends too, as long as they pass it on to the api.
 */
export function usePerson(): string | undefined {
  return useSearch({ strict: false }).person
}
