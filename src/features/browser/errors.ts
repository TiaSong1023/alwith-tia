import { toast } from "sonner"

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error)
export const logBackgroundError = (scope: string, error: unknown) => console.error(scope, error)
export const reportBackgroundError = logBackgroundError
export function reportActionError(scope: string, error: unknown, options?: { suppressEmptyMessage?: boolean }) {
  const message = errorMessage(error)
  if (!message && options?.suppressEmptyMessage) return
  logBackgroundError(scope, error)
  toast.error(message || scope)
}
