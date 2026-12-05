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
