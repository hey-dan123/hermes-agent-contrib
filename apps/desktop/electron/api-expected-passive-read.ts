// The `hermes:api` expected-passive-read seam.
//
// Electron logs "Error occurred in handler for 'hermes:api'" with a full stack
// for every rejected `ipcMain.handle` invoke, and main additionally persists
// a stack through `rememberLog`. A passive background read with no warm backend
// (#103375) is an expected outcome: the renderer already catches the
// rejection and retries on the next tick. Left rejecting, each cold remote
// connection printed a stack per profile per reconcile tick — pure noise that
// buries genuine handler failures.
//
// Mirrors `ExpectedApiNotFound`: the handler throws this for that one expected
// case, and the IPC envelope (`withCloudSignInSentinel`,
// apps/shared/src/cloud-signin-ipc.ts) resolves it as its `passive-read`
// variant; preload rethrows it as an ordinary `Error` with the identical
// message. The renderer sees exactly the rejection it saw before; only the
// logging is bypassed. The variant is main's own envelope, so no response
// body can pose as one.

export class ExpectedApiPassiveRead extends Error {
  readonly expectedApiPassiveRead = true
}

export function isExpectedApiPassiveRead(error: unknown): error is ExpectedApiPassiveRead {
  return error instanceof ExpectedApiPassiveRead
}
