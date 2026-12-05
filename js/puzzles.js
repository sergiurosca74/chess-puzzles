// Loads the puzzle files (one per 100-point rating band) and picks puzzles.

const bins = new Map()      // bin number -> Promise<array of raw puzzles>
let indexPromise = null

export function parsePuzzle(raw) {
    const [id, fen, moves, rating, themes] = raw
    return {id, fen, moves: moves.split(" "), rating, themes: themes ? themes.split(" ") : [], raw}
}

function loadIndex() {
    if (!indexPromise) {
        indexPromise = fetch("puzzles/index.json").then(r => {
            if (!r.ok) throw new Error("index " + r.status)
            return r.json()
        }).catch(e => {
            indexPromise = null
            throw e
        })
    }
    return indexPromise
}

function loadBin(bin) {
    if (!bins.has(bin)) {
        const name = `puzzles/b${String(bin).padStart(2, "0")}.json`
        bins.set(bin, fetch(name).then(r => {
            if (!r.ok) throw new Error(name + " " + r.status)
            return r.json()
        }).catch(e => {
            bins.delete(bin)
            throw e
        }))
    }
    return bins.get(bin)
}

/**
 * Pick an unseen puzzle close to `target` rating. The search window widens
 * until something is found; `minRating` (optional) is a hard floor.
 */
export async function pickPuzzle(target, seen, {minRating = 0, random = Math.random} = {}) {
    const index = await loadIndex()
    const available = new Set(index.bins.map(b => b.bin))
    for (const width of [75, 150, 250, 400, 700]) {
        const lo = Math.max(minRating, target - width), hi = target + width
        const wanted = []
        for (let b = Math.floor(lo / 100); b <= Math.floor(hi / 100); b++) {
            if (available.has(b)) wanted.push(b)
        }
        const lists = await Promise.all(wanted.map(loadBin))
        const candidates = []
        for (const list of lists) {
            for (const p of list) {
                if (p[3] >= lo && p[3] <= hi && !seen.has(p[0])) candidates.push(p)
            }
        }
        if (candidates.length) {
            return parsePuzzle(candidates[Math.floor(random() * candidates.length)])
        }
    }
    // everything nearby has been seen: allow repeats rather than stopping
    const b = Math.max(Math.min(Math.floor(target / 100), Math.max(...available)), Math.min(...available))
    const list = await loadBin(available.has(b) ? b : [...available][0])
    return parsePuzzle(list[Math.floor(random() * list.length)])
}

/** Load the bands around a rating in the background, so the next puzzle is instant. */
export function preload(rating) {
    loadIndex().then(index => {
        const b = Math.floor(rating / 100)
        for (const x of [b - 1, b, b + 1]) {
            if (index.bins.some(i => i.bin === x)) loadBin(x).catch(() => {})
        }
    }).catch(() => {})
}

// ---------- tournament sequences ----------

const rangeCache = new Map()

/**
 * All puzzles rated from `lo` up, in a fixed order. If there are few, the range grows
 * upwards only, so a tournament never gives easier puzzles than `lo`.
 */
async function puzzlesFrom(lo, hi) {
    const key = lo + ":" + hi
    if (rangeCache.has(key)) return rangeCache.get(key)
    const index = await loadIndex()
    const top = Math.max(...index.bins.map(b => b.bin)) * 100 + 99
    let list = []
    for (let h = hi; list.length < 300 && h <= top + 100; h += 100) {
        list = []
        for (let b = Math.floor(lo / 100); b <= Math.floor(h / 100); b++) {
            if (!index.bins.some(x => x.bin === b)) continue
            for (const p of await loadBin(b)) {
                if (p[3] >= lo && p[3] <= h) list.push(p)
            }
        }
    }
    rangeCache.set(key, list)
    return list
}

function hashString(s) {
    let h = 2166136261
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i)
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}

function seededRandom(seed) {
    let a = seed
    return () => {
        a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const orderCache = new Map()

/**
 * The n-th puzzle (from 1) of a tournament sequence: the same for the same seed,
 * on every device. Puzzles are rated from base-100 to base+50.
 */
export async function sequencePuzzle(base, seed, n) {
    const list = await puzzlesFrom(base - 100, base + 50)
    const key = seed + "|" + list.length
    let order = orderCache.get(key)
    if (!order) {
        const rnd = seededRandom(hashString(seed))
        order = list.map((_, i) => i)
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]]
        }
        orderCache.set(key, order)
    }
    return parsePuzzle(list[order[(n - 1) % order.length]])
}
