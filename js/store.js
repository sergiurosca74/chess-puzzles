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

export function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(state))
    } catch (e) {
        console.warn("Could not save", e)
    }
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
    save()
}

export function setActive(id) {
    if (state.profiles[id]) {
        state.active = id
        save()
    }
}

export function deleteProfile(id) {
    delete state.profiles[id]
    if (state.active === id) state.active = allProfiles()[0]?.id || null
    save()
}

export function exportProfile(profile) {
    return JSON.stringify({type: "chess-puzzles-backup", version: 1, profile}, null, 1)
}

export function importProfile(text) {
    const data = JSON.parse(text)
    if (data?.type !== "chess-puzzles-backup" || !data.profile?.id || typeof data.profile.rating !== "number") {
        throw new Error("invalid backup")
    }
    const profile = Object.assign(newProfile(data.profile.name, data.profile.rating), data.profile)
    addProfile(profile)
    return profile
}
