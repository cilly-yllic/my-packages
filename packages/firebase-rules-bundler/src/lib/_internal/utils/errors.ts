/** An expected, user-facing error. The CLI prints only its message (no stack trace). */
export class FrbError extends Error {
  override name = 'FrbError'
}
