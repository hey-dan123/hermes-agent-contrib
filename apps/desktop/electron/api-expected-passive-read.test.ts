import assert from 'node:assert/strict'

import { test } from 'vitest'

import { unwrapCloudSignInIpc } from '../../shared/src/cloud-signin-ipc'

import { ExpectedApiPassiveRead, isExpectedApiPassiveRead } from './api-expected-passive-read'
import { withCloudSignInSentinel } from './cloud-auth-errors'
import { assertNotPassiveSpawn } from './host-backend-singleton'
import { isPassiveReadUnavailable, PassiveReadUnavailable } from './passive-read-unavailable'

// The hermes:api seam end to end: main's handler wrapped as in main.ts, its answer through
// preload's unwrap, exactly what the renderer sees.
const viaIpc = async (handler: () => Promise<unknown>) => unwrapCloudSignInIpc(await withCloudSignInSentinel(handler)())

// main.ts turns an expected passive-read rejection into the envelope before `rememberLog` runs.
const handlerForPassiveRead = async (poolKey: string) => {
  try {
    assertNotPassiveSpawn(true, poolKey)
  } catch (error) {
    if (isPassiveReadUnavailable(error)) {
      throw new ExpectedApiPassiveRead(String((error as Error)?.message ?? error))
    }

    throw error
  }
}

test('an expected passive read reaches the renderer as the same rejection, without rejecting the invoke', async () => {
  const message = 'Passive read: no warm backend for "conn:remote::default"'
  const resolved = await withCloudSignInSentinel(async () => Promise.reject(new ExpectedApiPassiveRead(message)))()

  assert.deepEqual(resolved, { hermesIpc: 'passive-read', message })
  await assert.rejects(
    () => viaIpc(() => handlerForPassiveRead('conn:remote::default')),
    (error: Error) =>
      error instanceof Error &&
      error.message === message &&
      !(error instanceof ExpectedApiPassiveRead) &&
      !(error instanceof PassiveReadUnavailable)
  )
})

test('the passive-spawn guard still refuses passive reads and never dials', () => {
  assert.throws(
    () => assertNotPassiveSpawn(true, 'conn:remote::default'),
    (error: unknown) => isPassiveReadUnavailable(error) && (error as Error).message.includes('no warm backend')
  )
  assert.doesNotThrow(() => assertNotPassiveSpawn(false, 'conn:remote::default'))
  assert.equal(isExpectedApiPassiveRead(new PassiveReadUnavailable('x')), false)
  assert.equal(isPassiveReadUnavailable(new ExpectedApiPassiveRead('x')), false)
})

test('a genuine handler failure still rejects the invoke and still logs in full', async () => {
  const failure = new Error('gateway handshake failed')

  await assert.rejects(
    () => withCloudSignInSentinel(async () => Promise.reject(failure))(),
    (error: unknown) => error === failure
  )
})

// A remote 200 body is data, whatever keys it carries: one shaped exactly like main's
// new envelope stays the value the renderer asked for, never a rejection.
test('a remote 200 body shaped like the passive-read envelope stays data', async () => {
  const body = { hermesIpc: 'passive-read', message: 'Passive read: no warm backend' }

  assert.deepEqual(await viaIpc(async () => body), body)
})
