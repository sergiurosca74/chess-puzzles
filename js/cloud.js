// Online accounts and data, with Firebase (Authentication + Firestore).
//
// Players log in with a family code, their name and a 4-digit PIN. Firebase needs an
// email and a password, so these are made from them:
//   email:    <name>.<family code>@chess-puzzles.example.com   (never sent anything)
//   password: <family code>:<PIN>
//
// Firestore:
//   families/{code}                 {name, createdBy, created}
//   families/{code}/members/{uid}   name and scores, for the family board and the login screen
//   users/{uid}                     the player's full progress (only they can read it)

import {firebaseConfig} from "./firebase-config.js"

const EMULATOR = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("emulator")
const EMULATOR_CONFIG = {apiKey: "demo-key", authDomain: "demo-chess-puzzles.firebaseapp.com", projectId: "demo-chess-puzzles"}
const EMAIL_DOMAIN = "chess-puzzles.example.com"
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"   // no 0/O, 1/I/L
const CODE_LENGTH = 8

let fb = null
let initPromise = null

export function isConfigured() {
    return EMULATOR || !!(firebaseConfig && firebaseConfig.apiKey)
}

function init() {
    if (!initPromise) {
        initPromise = (async () => {
            const m = await import("../vendor/firebase/firebase.js")
            const app = m.initializeApp(EMULATOR ? EMULATOR_CONFIG : firebaseConfig)
            const auth = m.initializeAuth(app, {persistence: [m.indexedDBLocalPersistence, m.browserLocalPersistence]})
            const db = m.getFirestore(app)
            if (EMULATOR) {
                m.connectAuthEmulator(auth, "http://127.0.0.1:9099", {disableWarnings: true})
                m.connectFirestoreEmulator(db, "127.0.0.1", 8080)
            }
            fb = {m, app, auth, db}
            return fb
        })().catch(e => {
            initPromise = null
            throw e
        })
    }
    return initPromise
}

export class CloudError extends Error {
    constructor(code, cause) {
        super(code)
        this.code = code      // a key for the UI: see errorCode()
        this.cause = cause
    }
}

function errorCode(e) {
    if (e instanceof CloudError) return e.code
    const c = e?.code || ""
    if (c.includes("network") || c === "unavailable" || c.includes("failed-to-fetch")) return "network"
    if (c.includes("too-many-requests")) return "tooMany"
    if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("invalid-login")) return "wrongPin"
    if (c.includes("user-not-found")) return "notFound"
    if (c.includes("email-already-in-use")) return "nameTaken"
    if (c.includes("permission-denied")) return "denied"
    return "unknown"
}

async function guard(fn) {
    try {
        return await fn()
    } catch (e) {
        if (!(e instanceof CloudError)) console.warn("cloud:", e)
        throw e instanceof CloudError ? e : new CloudError(errorCode(e), e)
    }
}

// ---------- codes and names ----------

export function normalizeCode(text) {
    const code = String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "")
        .replace(/0/g, "O")
    if (code.length !== CODE_LENGTH || [...code].some(c => !CODE_CHARS.includes(c))) return null
    return code
}

export function formatCode(code) {
    return code ? code.slice(0, 4) + "-" + code.slice(4) : ""
}

function newCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
    return [...bytes].map(b => CODE_CHARS[b % CODE_CHARS.length]).join("")
}

/** "Ana-Maria Ștefănescu" -> "ana-maria-stefanescu". Names in other scripts are hex-encoded. */
export function nameKey(name) {
    const plain = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    if (plain) return plain.slice(0, 40)
    return [...new TextEncoder().encode(name.trim().toLowerCase())].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 40)
}

export function validPin(pin) {
    return /^\d{4}$/.test(pin)
}

function credentials(code, name, pin) {
    return {email: `${nameKey(name)}.${code.toLowerCase()}@${EMAIL_DOMAIN}`, password: `${code}:${pin}`}
}

// ---------- families and accounts ----------

export async function getFamily(code) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDoc(m.doc(db, "families", code))
        return snap.exists() ? {code, ...snap.data()} : null
    })
}

export async function listMembers(code) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDocs(m.collection(db, "families", code, "members"))
        return snap.docs.map(d => ({uid: d.id, ...d.data()}))
    })
}

async function createAccount(code, name, pin) {
    const {m, auth} = await init()
    const {email, password} = credentials(code, name, pin)
    const cred = await m.createUserWithEmailAndPassword(auth, email, password)
    return cred.user.uid
}

/** Create a family and its first player. Returns {code, uid}. */
export async function createFamily(familyName, name, pin) {
    return guard(async () => {
        const {m, db} = await init()
        let code
        for (let i = 0; i < 5 && !code; i++) {
            const c = newCode()
            if (!(await m.getDoc(m.doc(db, "families", c))).exists()) code = c
        }
        if (!code) throw new CloudError("unknown")
        const uid = await createAccount(code, name, pin)
        await m.setDoc(m.doc(db, "families", code), {name: familyName, createdBy: uid, created: m.serverTimestamp()})
        return {code, uid}
    })
}

/** Join an existing family as a new player. Returns {family, uid}. */
export async function joinFamily(code, name, pin) {
    return guard(async () => {
        const family = await getFamily(code)
        if (!family) throw new CloudError("familyNotFound")
        const key = nameKey(name)
        const members = await listMembers(code)
        if (members.some(x => x.nameKey === key)) throw new CloudError("nameTaken")
        const uid = await createAccount(code, name, pin)
        return {family, uid}
    })
}

/** Log in on this device. Returns {family, uid}. */
export async function login(code, name, pin) {
    return guard(async () => {
        const {m, auth} = await init()
        const family = await getFamily(code)
        if (!family) throw new CloudError("familyNotFound")
        const {email, password} = credentials(code, name, pin)
        const cred = await m.signInWithEmailAndPassword(auth, email, password)
        return {family, uid: cred.user.uid}
    })
}

export async function logout() {
    if (!initPromise) return
    const {m, auth} = await init()
    await m.signOut(auth)
}

/** The uid of the player signed in on this device, once Firebase has restored the session. */
export async function signedInUid() {
    if (!isConfigured()) return null
    const {m, auth} = await init()
    await auth.authStateReady()
    return auth.currentUser?.uid || null
}

// ---------- progress ----------

/** Save the full progress, and the summary the family can see. */
export async function pushProfile(profile) {
    return guard(async () => {
        const {m, db, auth} = await init()
        if (auth.currentUser?.uid !== profile.uid) throw new CloudError("notSignedIn")
        const {synced, ...data} = profile
        const batch = m.writeBatch(db)
        batch.set(m.doc(db, "users", profile.uid), {
            family: profile.family,
            name: profile.name,
            updated: profile.updated,
            data: JSON.stringify(data),
        })
        batch.set(m.doc(db, "families", profile.family, "members", profile.uid), memberSummary(profile))
        await batch.commit()
    })
}

export function memberSummary(p) {
    return {
        name: p.name,
        nameKey: nameKey(p.name),
        rating: p.rating,
        level: p.level,
        solved: p.solved,
        missed: p.missed,
        bestStreak: p.bestStreak,
        dayStreak: p.dayStreak,
        lastGoalDate: p.lastGoalDate || null,
        today: p.today || {date: null, count: 0},
        updated: p.updated || Date.now(),
    }
}

/** Read the saved progress: {updated, profile} or null. */
export async function pullProfile(uid) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDoc(m.doc(db, "users", uid))
        if (!snap.exists()) return null
        const d = snap.data()
        return {updated: d.updated || 0, profile: JSON.parse(d.data)}
    })
}

// ---------- tournaments ----------
//   families/{code}/tournaments/{id}           {name, createdBy, createdByName, start, end, players, names, ratings}
//   families/{code}/tournaments/{id}/entries/{uid}   {name, base, started, solved, lastSolved, updated}

export async function createTournament(code, data) {
    return guard(async () => {
        const {m, db, auth} = await init()
        const ref = m.doc(m.collection(db, "families", code, "tournaments"))
        await m.setDoc(ref, {...data, createdBy: auth.currentUser.uid, created: Date.now()})
        return ref.id
    })
}

export async function listTournaments(code) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDocs(m.collection(db, "families", code, "tournaments"))
        return snap.docs.map(d => ({id: d.id, ...d.data()}))
    })
}

export async function getTournament(code, id) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDoc(m.doc(db, "families", code, "tournaments", id))
        return snap.exists() ? {id, ...snap.data()} : null
    })
}

export async function deleteTournament(code, id) {
    return guard(async () => {
        const {m, db} = await init()
        await m.deleteDoc(m.doc(db, "families", code, "tournaments", id))
    })
}

export async function listEntries(code, id) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDocs(m.collection(db, "families", code, "tournaments", id, "entries"))
        return snap.docs.map(d => ({uid: d.id, ...d.data()}))
    })
}

function entryRef(m, db, code, id) {
    return m.doc(db, "families", code, "tournaments", id, "entries", fb.auth.currentUser.uid)
}

/**
 * Start the player's next tournament puzzle (the first one creates their entry).
 * Any earlier puzzle that was not solved stays missed. Returns the entry.
 */
export async function startTournamentPuzzle(code, id, {name, base}) {
    return guard(async () => {
        const {m, db} = await init()
        const ref = entryRef(m, db, code, id)
        return m.runTransaction(db, async tx => {
            const snap = await tx.get(ref)
            let entry
            if (!snap.exists()) {
                entry = {name, base, started: 1, solved: 0, lastSolved: 0, updated: Date.now()}
                tx.set(ref, entry)
            } else {
                const e = snap.data()
                entry = {...e, started: e.started + 1, updated: Date.now()}
                tx.set(ref, entry)
            }
            return entry
        })
    })
}

/** Count the current tournament puzzle as solved. Returns the entry. */
export async function solveTournamentPuzzle(code, id) {
    return guard(async () => {
        const {m, db} = await init()
        const ref = entryRef(m, db, code, id)
        return m.runTransaction(db, async tx => {
            const snap = await tx.get(ref)
            const e = snap.data()
            if (e.lastSolved >= e.started) return e
            const entry = {...e, solved: e.solved + 1, lastSolved: e.started, updated: Date.now()}
            tx.set(ref, entry)
            return entry
        })
    })
}

export async function getMyEntry(code, id) {
    return guard(async () => {
        const {m, db} = await init()
        const snap = await m.getDoc(entryRef(m, db, code, id))
        return snap.exists() ? snap.data() : null
    })
}
