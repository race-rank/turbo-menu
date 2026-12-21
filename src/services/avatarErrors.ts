/** The picked file could not be decoded, or the browser could not encode it. */
export class UnreadablePictureError extends Error {
  /** What the browser threw, kept for the console log (the lib target predates Error.cause). */
  readonly reason?: unknown;

  constructor(reason?: unknown) {
    super('That picture could not be read');
    this.name = 'UnreadablePictureError';
    this.reason = reason;
  }
}

/** The toast for a failed "Change picture": only blame the file when it was the file. */
export const pictureSaveErrorTitle = (error: unknown): string =>
  error instanceof UnreadablePictureError
    ? 'That picture could not be read.'
    : 'Could not save your picture. Please try again.';
