/**
 * A passive (background) read that had no warm backend to serve it.
 *
 * `assertNotPassiveSpawn` (#103375) and the Cloud roster-awake check both
 * reject passive reads rather than cold-starting a backend or waking a
 * sleeping machine. That rejection is an expected "nothing to refresh yet"
 * outcome, not a handler failure: the renderer already catches it and retries
 * on the next reconcile tick.
 *
 * Giving it its own type lets the `hermes:api` seam carry it as an expected
 * envelope (see `api-expected-passive-read.ts`) instead of logging a stack,
 * without weakening the rule that passive reads never dial a backend.
 */
export class PassiveReadUnavailable extends Error {
  readonly passiveReadUnavailable = true

  constructor(message: string) {
    super(message)
    this.name = 'PassiveReadUnavailable'
  }
}

export function isPassiveReadUnavailable(error: unknown): error is PassiveReadUnavailable {
  return error instanceof PassiveReadUnavailable
}
