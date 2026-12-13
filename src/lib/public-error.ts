/** Deliberately discard raw provider causes before an error reaches UI or telemetry. */
export function throwPublicError(message: string): never { throw new Error(message); }
