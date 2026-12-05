// Players and settings, saved in this browser (localStorage).
// Online accounts and sync between devices come later and build on this shape.

const KEY = "chessPuzzles.v1"

function newId() {
    return Math.random().toString(36).slice(2, 10)
}

export function newProfile(name, rating) {
    return {
        id: newId(),
        name,
        created: Date.now(),
        rating,
        rated: 0,          // rated puzzles played
        level: 0,          // highest level reached (never goes down)
        solved: 0,
        missed: 0,
        streak: 0,
        bestStreak: 0,
        dayStreak: 0,
        lastGoalDate: null,
        today: {date: null, count: 0},
        history: [[Date.now(), rating]],
        themes: {},        // theme -> [attempts, solved]
        seen: [],          // puzzle ids already shown
        review: [],        // missed puzzles to try again: {p, due, step}
        settings: {difficulty: "normal", goal: 10},
        updated: Date.now(),  // last change, for sync between devices
        // set once the player has an online account:
        uid: null,            // Firebase user id (then also the profile id)
        family: null,         // family code
        familyName: null,
        synced: 0,            // `updated` value that was last saved online
    }
}

function emptyState() {
    return {active: null, profiles: {}, prefs: {language: null, sound: true, legalMoves: true, boardStyle: "green"}}
}

let state = load()

function load() {
    try {
        const s = JSON.parse(localStorage.getItem(KEY))
        if (s && s.profiles) {
            s.prefs = Object.assign(emptyState().prefs, s.prefs)
            return s
        }
    } catch (e) {
        console.warn("Could not read saved data", e)
    }
    return emptyState()
}

const listeners = []

/** Called with the active profile after every change to it. */
export function onChange(fn) {
    listeners.push(fn)
}

function write() {
    try {
        localStorage.setItem(KEY, JSON.stringify(state))
    } catch (e) {
        console.warn("Could not save", e)
    }
}

/** Save after a change to the active player (or to the device preferences). */
export function save({profileChanged = true} = {}) {
    const p = activeProfile()
    if (p && profileChanged) p.updated = Date.now()
    write()
    if (p && profileChanged) listeners.forEach(fn => fn(p))
}

/** Save without counting it as a change by the player (e.g. after a sync). */
export function saveQuietly() {
    write()
}

export function prefs() {
    return state.prefs
}

export function activeProfile() {
    return state.profiles[state.active] || null
}

export function allProfiles() {
    return Object.values(state.profiles).sort((a, b) => a.created - b.created)
}

export function addProfile(profile) {
    state.profiles[profile.id] = profile
    state.active = profile.id
    write()
}

/** Put a profile in place of another one (e.g. under its new online id, or as downloaded). */
export function replaceProfile(oldId, profile) {
    const wasActive = state.active === oldId
    delete state.profiles[oldId]
    state.profiles[profile.id] = profile
    if (wasActive) state.active = profile.id
    write()
}

export function getProfile(id) {
    return state.profiles[id] || null
}

export function setActive(id) {
    if (state.profiles[id]) {
        state.active = id
        write()
    }
}

export function deleteProfile(id) {
    delete state.profiles[id]
    if (state.active === id) state.active = allProfiles()[0]?.id || null
    write()
}

export function exportProfile(profile) {
    const {uid, family, familyName, synced, ...rest} = profile
    return JSON.stringify({type: "chess-puzzles-backup", version: 1, profile: rest}, null, 1)
}

export function importProfile(text) {
    const data = JSON.parse(text)
    if (data?.type !== "chess-puzzles-backup" || !data.profile?.id || typeof data.profile.rating !== "number") {
        throw new Error("invalid backup")
    }
    const {uid, family, familyName, synced, ...rest} = data.profile
    const profile = Object.assign(newProfile(rest.name, rest.rating), rest)
    if (state.profiles[profile.id]) profile.id = newProfile("", 0).id   // a copy, not a replacement
    addProfile(profile)
    return profile
}
