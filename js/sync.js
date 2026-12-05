// Keeps the active player's progress in step with their online account.
// The device copy is always used for playing; changes are uploaded a few seconds
// later, or when the device is back online.

import * as store from "./store.js"
import * as cloud from "./cloud.js"

const PUSH_DELAY = 3000

let timer = null
let pushing = null
let signedIn = null          // uid signed in on this device (null until known)
let status = "local"         // local | synced | pending | offline | login
const listeners = []

export function onStatus(fn) {
    listeners.push(fn)
}

function setStatus(s) {
    status = s
    listeners.forEach(fn => fn(s))
}

export function getStatus() {
    return status
}

function linked(p) {
    return !!(p && p.uid && p.family)
}

function refreshStatus() {
    const p = store.activeProfile()
    if (!linked(p)) return setStatus("local")
    if (signedIn !== p.uid) return setStatus("login")
    if (p.updated > (p.synced || 0)) return setStatus(navigator.onLine ? "pending" : "offline")
    setStatus("synced")
}

export function schedulePush(delay = PUSH_DELAY) {
    clearTimeout(timer)
    timer = setTimeout(push, delay)
    refreshStatus()
}

/** Upload the active player's progress if it changed since the last upload. */
export async function push() {
    clearTimeout(timer)
    const p = store.activeProfile()
    if (!linked(p) || signedIn !== p.uid || p.updated <= (p.synced || 0)) return refreshStatus()
    if (pushing) return pushing
    const version = p.updated
    pushing = cloud.pushProfile(p).then(() => {
        p.synced = Math.max(p.synced || 0, version)
        store.saveQuietly()
    }).catch(e => {
        if (e.code === "network" || !navigator.onLine) setStatus("offline")
        else console.warn("sync failed", e)
        schedulePush(30000)
    }).finally(() => {
        pushing = null
        refreshStatus()
        // more changes arrived while uploading
        if (p.updated > (p.synced || 0)) schedulePush()
    })
    return pushing
}

/**
 * Bring the device copy and the online copy together: the newer one wins.
 * Returns true if the device copy was replaced by the online one.
 */
export async function pull() {
    const p = store.activeProfile()
    if (!linked(p) || signedIn !== p.uid) return false
    const remote = await cloud.pullProfile(p.uid)
    if (remote && remote.updated > p.updated) {
        const fresh = Object.assign(store.newProfile(p.name, p.rating), remote.profile, {
            id: p.uid, uid: p.uid, family: p.family, familyName: p.familyName,
            updated: remote.updated, synced: remote.updated,
        })
        store.replaceProfile(p.id, fresh)
        refreshStatus()
        return true
    }
    if (!remote || p.updated > (p.synced || 0)) await push()
    refreshStatus()
    return false
}

/** Call after a login or account creation on this device. */
export function setSignedIn(uid) {
    signedIn = uid
    refreshStatus()
}

export function signedInUid() {
    return signedIn
}

/** Start syncing: restore the Firebase session and listen for changes. */
export async function start(onProfileReplaced) {
    store.onChange(p => {
        if (linked(p)) schedulePush()
    })
    window.addEventListener("online", () => push())
    window.addEventListener("offline", () => refreshStatus())
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") push()
    })
    refreshStatus()
    if (!cloud.isConfigured()) return
    try {
        signedIn = await cloud.signedInUid()
        refreshStatus()
        if (await pull()) onProfileReplaced?.()
    } catch (e) {
        console.warn("sync start", e)
        refreshStatus()
    }
}
