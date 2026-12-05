// Rating, levels and per-player statistics.

// Level i starts at LEVEL_MIN[i] puzzle rating. A level, once reached, is kept
// even if the rating drops again for a while.
export const LEVEL_MIN = [0, 600, 900, 1200, 1500, 1900]
export const LEVEL_PIECES = ["p", "n", "b", "r", "q", "k"]

export const MIN_RATING = 300
export const MAX_RATING = 2900

// How far the chosen puzzles sit from the player's rating, by difficulty setting.
export const DIFFICULTY_OFFSET = {easier: -150, normal: -50, harder: 100}

export function levelForRating(rating) {
    let level = 0
    for (let i = 0; i < LEVEL_MIN.length; i++) {
        if (rating >= LEVEL_MIN[i]) level = i
    }
    return level
}

function expected(playerRating, puzzleRating) {
    return 1 / (1 + Math.pow(10, (puzzleRating - playerRating) / 400))
}

// Elo-style update. New players move faster so they find their level quickly.
export function ratingChange(profile, puzzleRating, score) {
    const k = profile.rated < 20 ? 60 : profile.rated < 60 ? 40 : 24
    return Math.round(k * (score - expected(profile.rating, puzzleRating)))
}

export function todayKey(date = new Date()) {
    const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, "0"),
        d = String(date.getDate()).padStart(2, "0")
    return `${y}-${m}-${d}`
}

function dayDiff(a, b) {
    return Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 86400000)
}

/**
 * Record a finished puzzle.
 * outcome: "solved" | "hint" (solved with help) | "missed"
 * Returns {delta, levelUp, goalReached} for the UI.
 */
export function recordResult(profile, puzzle, outcome, {review = false} = {}) {
    const result = {delta: 0, levelUp: false, goalReached: false}
    const ok = outcome !== "missed"

    // rating: review puzzles were already counted; a hint-solved puzzle never costs points
    if (!review) {
        let delta = 0
        if (outcome === "solved") delta = ratingChange(profile, puzzle.rating, 1)
        else if (outcome === "missed") delta = ratingChange(profile, puzzle.rating, 0)
        profile.rating = Math.max(MIN_RATING, Math.min(MAX_RATING, profile.rating + delta))
        profile.rated++
        result.delta = delta
        profile.history.push([Date.now(), profile.rating])
        if (profile.history.length > 300) profile.history.splice(0, profile.history.length - 300)
        const level = levelForRating(profile.rating)
        if (level > profile.level) {
            profile.level = level
            result.levelUp = true
        }
    }

    // counters
    if (ok) {
        profile.solved++
        profile.streak++
        profile.bestStreak = Math.max(profile.bestStreak, profile.streak)
    } else {
        profile.missed++
        profile.streak = 0
    }

    // themes: what the player is good at, and what to practise
    for (const theme of puzzle.themes) {
        const s = profile.themes[theme] || (profile.themes[theme] = [0, 0])
        s[0]++
        if (outcome === "solved") s[1]++
    }

    // daily goal and days-in-a-row
    const today = todayKey()
    if (profile.today.date !== today) profile.today = {date: today, count: 0}
    if (ok) {
        profile.today.count++
        if (profile.today.count === profile.settings.goal) {
            result.goalReached = true
            if (profile.lastGoalDate && dayDiff(profile.lastGoalDate, today) === 1) profile.dayStreak++
            else if (profile.lastGoalDate !== today) profile.dayStreak = 1
            profile.lastGoalDate = today
        }
    }

    // spaced review of missed puzzles: 1 day, then 3, then 7, then done
    const queued = profile.review.findIndex(r => r.p[0] === puzzle.id)
    if (!ok) {
        const entry = {p: puzzle.raw, due: Date.now() + 86400000, step: 0}
        if (queued >= 0) profile.review[queued] = entry
        else profile.review.push(entry)
        if (profile.review.length > 200) profile.review.shift()
    } else if (queued >= 0 && review) {
        const r = profile.review[queued]
        r.step++
        if (r.step >= 3) profile.review.splice(queued, 1)
        else r.due = Date.now() + [1, 3, 7][r.step] * 86400000
    }
    return result
}

/** Days-in-a-row counter, shown as 0 if the player skipped a day. */
export function currentDayStreak(profile) {
    if (!profile.lastGoalDate) return 0
    const gap = dayDiff(profile.lastGoalDate, todayKey())
    return gap <= 1 ? profile.dayStreak : 0
}

export function dueReviews(profile) {
    const now = Date.now()
    return profile.review.filter(r => r.due <= now)
}
