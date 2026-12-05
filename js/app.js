import {t, setLanguage, getLanguage, detectLanguage, LANGUAGES, themeName, META_THEMES} from "./i18n.js"
import * as store from "./store.js"
import {PuzzleBoard, BOARD_STYLES} from "./puzzle-board.js"
import {pickPuzzle, parsePuzzle, preload} from "./puzzles.js"
import {recordResult, levelForRating, currentDayStreak, dueReviews, todayKey,
    LEVEL_MIN, LEVEL_PIECES, DIFFICULTY_OFFSET} from "./progress.js"
import {play, setSoundEnabled} from "./sound.js"

const $ = id => document.getElementById(id)
const PIECES_SPRITE = "vendor/cm-chessboard/assets/pieces/standard.svg"
const SEEN_LIMIT = 20000

let board = null
let current = null          // {puzzle, review, outcome}
let puzzlesSinceReview = 0
let currentView = null
let loadingNext = false

// ---------- helpers ----------

function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]))
}

function pieceSvg(piece, cls = "") {
    return `<svg class="piece-icon ${cls}" viewBox="0 0 40 40"><use href="${PIECES_SPRITE}#${piece}"/></svg>`
}

function translateStatic() {
    document.querySelectorAll("[data-t]").forEach(el => {
        el.textContent = t(el.dataset.t)
    })
    document.title = t("appName")
}

let toastTimer = null
function toast(text) {
    const el = $("toast")
    el.textContent = text
    el.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (el.hidden = true), 2500)
}

function profile() {
    return store.activeProfile()
}

// ---------- views ----------

function showView(name) {
    currentView = name
    for (const v of ["welcome", "train", "progress", "settings"]) {
        $("view-" + v).hidden = v !== name
    }
    $("tabs").hidden = name === "welcome"
    $("playerChip").hidden = name === "welcome"
    document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b.dataset.view === name))
    if (name === "progress") renderProgress()
    if (name === "settings") renderSettings()
    if (name === "train") startTraining()
    window.scrollTo(0, 0)
}

function renderPlayerChip() {
    const p = profile()
    if (!p) return
    $("playerChip").innerHTML = `${pieceSvg("w" + LEVEL_PIECES[p.level])}<span>${esc(p.name)}</span>`
}

// ---------- welcome / add player ----------

function showWelcome() {
    const select = $("welcomeLang")
    select.innerHTML = Object.entries(LANGUAGES)
        .map(([code, name]) => `<option value="${code}" ${code === getLanguage() ? "selected" : ""}>${name}</option>`).join("")
    $("welcomeName").value = ""
    $("welcomeName").placeholder = t("namePlaceholder")
    $("welcomeError").hidden = true
    $("welcomeCancel").hidden = !profile()
    showView("welcome")
}

function setupWelcome() {
    $("welcomeLang").addEventListener("change", e => {
        store.prefs().language = e.target.value
        store.save()
        setLanguage(e.target.value)
        translateStatic()
        $("welcomeName").placeholder = t("namePlaceholder")
    })
    $("welcomeCancel").addEventListener("click", () => showView("settings"))
    $("welcomeForm").addEventListener("submit", e => {
        e.preventDefault()
        const name = $("welcomeName").value.trim()
        if (!name) {
            $("welcomeError").textContent = t("nameNeeded")
            $("welcomeError").hidden = false
            return
        }
        const rating = Number(new FormData(e.target).get("start")) || 400
        const p = store.newProfile(name, rating)
        p.level = levelForRating(rating)
        store.addProfile(p)
        current = null
        renderPlayerChip()
        showView("train")
    })
}

// ---------- training ----------

function ensureBoard() {
    if (board) return
    board = new PuzzleBoard($("board"), {
        onEvent: onBoardEvent,
        boardStyle: store.prefs().boardStyle,
        language: getLanguage(),
    })
    board.showLegalMoves = store.prefs().legalMoves
}

let lastStatus = ["loading", ""]

// key is a text key from i18n.js, so the message can be re-translated
function setStatus(key, kind = "") {
    lastStatus = [key, kind]
    const el = $("status")
    el.textContent = t(key)
    el.className = "status " + kind
}

function turnKey() {
    return board.playerIsWhite ? "yourTurnWhite" : "yourTurnBlack"
}

function refreshTrainTexts() {
    if (!board) return
    setStatus(...lastStatus)
    renderPuzzleInfo()
    updateButtons()
}

function updateStatsBar() {
    const p = profile()
    if (!p) return
    const lvl = p.level
    $("levelBadge").innerHTML = `${pieceSvg("w" + LEVEL_PIECES[lvl])}<div><small>${lvl + 1}</small><b>${esc(t("levelNames")[lvl])}</b></div>`
    $("ratingValue").textContent = p.rating
    $("streakValue").textContent = p.streak
    const today = p.today.date === todayKey() ? p.today.count : 0
    $("todayValue").textContent = `${today}/${p.settings.goal}`
    $("goalFill").style.width = Math.min(100, (100 * today) / p.settings.goal) + "%"
    $("goalFill").classList.toggle("done", today >= p.settings.goal)
}

function showDelta(delta) {
    const el = $("ratingDelta")
    if (!delta) {
        el.textContent = ""
        return
    }
    el.textContent = (delta > 0 ? "+" : "") + delta
    el.className = "delta " + (delta > 0 ? "up" : "down")
    el.classList.remove("pop")
    void el.offsetWidth
    el.classList.add("pop")
}

function updateButtons() {
    const playing = current && !current.outcome
    const helpAllowed = playing && !board.finished
    $("hintBtn").disabled = !helpAllowed || board.hintLevel >= 2
    $("hintBtn").textContent = board && board.hintLevel >= 1 ? t("hintMore") : t("hint")
    $("solutionBtn").disabled = !current || current.solutionShown || (playing && board.finished)
    $("nextBtn").hidden = !current || !current.outcome
    $("solutionBtn").hidden = current && current.outcome === "solved"
}

function renderPuzzleInfo() {
    const el = $("puzzleInfo")
    if (!current) {
        el.innerHTML = ""
        return
    }
    const parts = []
    if (current.review) parts.push(`<span class="tag review">${t("reviewBadge")}</span>`)
    if (current.outcome) {
        const themes = current.puzzle.themes.filter(x => !META_THEMES.has(x) || x.startsWith("mateIn"))
        parts.push(`<div>${t("puzzleRating")}: <b>${current.puzzle.rating}</b></div>`)
        if (themes.length) {
            parts.push(`<div class="themes">${themes.map(x => `<span class="tag">${esc(themeName(x))}</span>`).join("")}</div>`)
        }
    }
    el.innerHTML = parts.join("")
}

async function startTraining() {
    ensureBoard()
    updateStatsBar()
    if (!current) await nextPuzzle()
    else updateButtons()
}

async function nextPuzzle() {
    const p = profile()
    if (!p || loadingNext) return
    loadingNext = true
    showDelta(0)
    setStatus("loading")
    current = null
    updateButtons()
    renderPuzzleInfo()
    try {
        let puzzle, review = false
        const due = dueReviews(p)
        if (p.current) {
            // continue the puzzle that was open when the app was closed
            puzzle = parsePuzzle(p.current.p)
            review = p.current.review
        } else if (due.length && puzzlesSinceReview >= 3) {
            puzzle = parsePuzzle(due[0].p)
            review = true
        } else {
            const target = p.rating + DIFFICULTY_OFFSET[p.settings.difficulty]
            puzzle = await pickPuzzle(target, new Set(p.seen))
        }
        puzzlesSinceReview = review ? 0 : puzzlesSinceReview + 1
        if (!review && !p.seen.includes(puzzle.id)) {
            p.seen.push(puzzle.id)
            if (p.seen.length > SEEN_LIMIT) p.seen.splice(0, p.seen.length - SEEN_LIMIT)
        }
        p.current = {p: puzzle.raw, review}
        store.save()
        current = {puzzle, review, outcome: null, solutionShown: false}
        renderPuzzleInfo()
        updateButtons()
        loadingNext = false
        await board.load(puzzle)
        preload(p.rating)
    } catch (e) {
        console.error(e)
        loadingNext = false
        setStatus("loadError", "bad")
        $("nextBtn").hidden = false
        $("nextBtn").textContent = t("retry")
    }
}

function finishPuzzle(outcome) {
    if (!current || current.outcome) return
    const p = profile()
    current.outcome = outcome
    p.current = null
    const res = recordResult(p, current.puzzle, outcome, {review: current.review})
    store.save()
    updateStatsBar()
    showDelta(res.delta)
    renderPlayerChip()
    renderPuzzleInfo()
    updateButtons()
    $("nextBtn").textContent = t("nextPuzzle")
    if (res.levelUp) {
        setTimeout(() => celebrateLevel(p.level), 900)
    } else if (res.goalReached) {
        toast(t("goalReached"))
    }
}

function onBoardEvent(e) {
    if (!current) return
    switch (e.type) {
        case "opponent":
            setStatus(current.review ? "reviewInfo" : "opponentMoving")
            break
        case "turn":
            if (!current.outcome) setStatus(turnKey(), "turn")
            break
        case "good":
            setStatus("goodMove", "good")
            break
        case "solved":
            setStatus(board.usedHint ? "solvedWithHint" : "solved", "good")
            finishPuzzle(board.usedHint ? "hint" : "solved")
            break
        case "missed":
            setStatus("missed", "bad")
            finishPuzzle("missed")
            break
        case "solution":
            setStatus("solutionShown")
            updateButtons()
            break
    }
    updateButtons()
}

function celebrateLevel(level) {
    play("level")
    $("levelDialogPiece").innerHTML = pieceSvg("w" + LEVEL_PIECES[level])
    $("levelDialogText").textContent = t("levelUpText", {level: level + 1, name: t("levelNames")[level]})
    $("levelDialog").showModal()
}

function setupTraining() {
    $("hintBtn").addEventListener("click", () => {
        board.hint()
        updateButtons()
    })
    $("solutionBtn").addEventListener("click", () => {
        if (!current) return
        if (!current.outcome) finishPuzzle("missed")
        current.solutionShown = true
        updateButtons()
        setStatus("solutionShown")
        board.showSolution()
    })
    $("nextBtn").addEventListener("click", () => nextPuzzle())
}

// ---------- progress ----------

function ratingChart(history) {
    if (history.length < 2) return `<p class="muted">${t("notEnoughData")}</p>`
    const w = 600, h = 200, pad = 52
    const values = history.map(x => x[1])
    let lo = Math.min(...values), hi = Math.max(...values)
    if (hi - lo < 100) {
        const mid = (hi + lo) / 2
        lo = mid - 50
        hi = mid + 50
    }
    const x = i => pad + (i * (w - pad - 8)) / (values.length - 1)
    const y = v => 8 + (h - 24) * (1 - (v - lo) / (hi - lo))
    const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")
    const lines = LEVEL_MIN.filter(m => m > lo && m < hi)
        .map(m => `<line x1="${pad}" x2="${w - 8}" y1="${y(m)}" y2="${y(m)}" class="lvl-line"/><text x="2" y="${y(m) + 7}" class="axis">${m}</text>`).join("")
    return `<svg class="chart" viewBox="0 0 ${w} ${h}">
        ${lines}
        <text x="2" y="22" class="axis">${Math.round(hi)}</text>
        <text x="2" y="${h - 10}" class="axis">${Math.round(lo)}</text>
        <polyline points="${pts}" class="line"/>
        <circle cx="${x(values.length - 1)}" cy="${y(values[values.length - 1])}" r="4" class="dot"/>
    </svg>`
}

function themeLists(p) {
    const rows = Object.entries(p.themes)
        .filter(([k, v]) => v[0] >= 5 && (!META_THEMES.has(k)))
        .map(([k, v]) => ({k, n: v[0], pct: Math.round((100 * v[1]) / v[0])}))
    if (rows.length < 2) return `<p class="muted">${t("notEnoughData")}</p>`
    rows.sort((a, b) => b.pct - a.pct || b.n - a.n)
    const item = r => `<li><span>${esc(themeName(r.k))}</span><b>${r.pct}%</b><small>(${r.n})</small></li>`
    const strong = rows.slice(0, 4), weak = rows.slice(-4).reverse().filter(r => !strong.includes(r) && r.pct < 100)
    return `<div class="two-col">
        <div><h3>${t("strongThemes")}</h3><ul class="theme-list good">${strong.map(item).join("")}</ul></div>
        <div><h3>${t("weakThemes")}</h3>${weak.length ? `<ul class="theme-list bad">${weak.map(item).join("")}</ul>`
            : `<p class="muted">${t("notEnoughData")}</p>`}</div>
    </div>`
}

function renderProgress() {
    const p = profile()
    const total = p.solved + p.missed
    const acc = total ? Math.round((100 * p.solved) / total) : 0
    const next = LEVEL_MIN[p.level + 1]
    const levels = t("levelNames").map((name, i) => `
        <li class="${i <= p.level ? "reached" : ""} ${i === p.level ? "current" : ""}">
            ${pieceSvg((i <= p.level ? "w" : "b") + LEVEL_PIECES[i])}
            <div><b>${i + 1}. ${esc(name)}</b><small>${esc(t("levelSkills")[i])}</small></div>
            <span class="lvl-rating">${LEVEL_MIN[i] || ""}</span>
        </li>`).join("")
    $("view-progress").innerHTML = `
        <h1>${t("progressTitle")}: ${esc(p.name)}</h1>
        <div class="tiles">
            <div class="tile"><small>${t("rating")}</small><b>${p.rating}</b></div>
            <div class="tile"><small>${t("solvedCount")}</small><b>${p.solved}</b></div>
            <div class="tile"><small>${t("accuracy")}</small><b>${acc}%</b></div>
            <div class="tile"><small>${t("bestStreak")}</small><b>${p.bestStreak}</b></div>
            <div class="tile"><small>${t("dayStreak")}</small><b>${currentDayStreak(p)}</b></div>
            <div class="tile"><small>${t("toReview")}</small><b>${p.review.length}</b></div>
        </div>
        <div class="card"><h2>${t("ratingHistory")}</h2>${ratingChart(p.history)}</div>
        <div class="card"><h2>${t("levels")}</h2>
            <p class="muted">${next ? t("nextLevelAt", {rating: next}) : t("maxLevel")}</p>
            <ol class="levels">${levels}</ol></div>
        <div class="card">${themeLists(p)}</div>`
}

// ---------- settings ----------

function segmented(name, value, options) {
    return `<div class="segmented" data-name="${name}">${options.map(([v, label]) =>
        `<button type="button" data-value="${v}" class="${String(v) === String(value) ? "active" : ""}">${esc(label)}</button>`).join("")}</div>`
}

function renderSettings() {
    const p = profile(), prefs = store.prefs()
    const players = store.allProfiles().map(x => `
        <button type="button" class="player-row ${x.id === p.id ? "active" : ""}" data-player="${x.id}">
            ${pieceSvg("w" + LEVEL_PIECES[x.level])}<span>${esc(x.name)}</span><small>${x.rating}</small>
        </button>`).join("")
    $("view-settings").innerHTML = `
        <h1>${t("settingsTitle")}</h1>
        <div class="card">
            <h2>${t("switchPlayer")}</h2>
            <div class="players">${players}</div>
            <button type="button" class="btn" id="addPlayerBtn">+ ${t("addPlayer")}</button>
        </div>
        <div class="card form">
            <label>${t("language")}
                <select id="setLang">${Object.entries(LANGUAGES).map(([c, n]) =>
                    `<option value="${c}" ${c === getLanguage() ? "selected" : ""}>${n}</option>`).join("")}</select></label>
            <div class="field"><span>${t("difficulty")}</span>${segmented("difficulty", p.settings.difficulty,
                [["easier", t("diffEasier")], ["normal", t("diffNormal")], ["harder", t("diffHarder")]])}</div>
            <div class="field"><span>${t("dailyGoal")}</span>${segmented("goal", p.settings.goal,
                [[5, "5"], [10, "10"], [20, "20"], [30, "30"]])}</div>
            <div class="field"><span>${t("sound")}</span>${segmented("sound", prefs.sound ? 1 : 0, [[1, t("on")], [0, t("off")]])}</div>
            <div class="field"><span>${t("legalMoves")}</span>${segmented("legalMoves", prefs.legalMoves ? 1 : 0, [[1, t("on")], [0, t("off")]])}</div>
            <div class="field"><span>${t("boardColors")}</span>
                <div class="swatches">${BOARD_STYLES.map(s =>
                    `<button type="button" class="swatch ${s} ${s === prefs.boardStyle ? "active" : ""}" data-style="${s}" aria-label="${s}"><i></i><i></i></button>`).join("")}</div>
            </div>
        </div>
        <div class="card">
            <h2>${t("backup")}</h2>
            <div class="row wrap">
                <button type="button" class="btn" id="exportBtn">${t("exportProgress")}</button>
                <label class="btn">${t("importProgress")}<input type="file" id="importFile" accept=".json,application/json" hidden></label>
            </div>
        </div>
        <div class="card">
            <button type="button" class="btn danger" id="deleteBtn">${t("deletePlayer")}: ${esc(p.name)}</button>
        </div>
        <p class="muted small">${t("credits")}</p>
        <p class="muted small">${t("installHint")}</p>`

    const v = $("view-settings")
    v.querySelectorAll("[data-player]").forEach(b => b.addEventListener("click", () => {
        if (b.dataset.player === p.id) return
        store.setActive(b.dataset.player)
        current = null
        puzzlesSinceReview = 0
        renderPlayerChip()
        renderSettings()
        toast(profile().name)
    }))
    $("addPlayerBtn").addEventListener("click", showWelcome)
    $("setLang").addEventListener("change", e => {
        prefs.language = e.target.value
        store.save()
        setLanguage(e.target.value)
        translateStatic()
        refreshTrainTexts()
        renderSettings()
    })
    v.querySelectorAll(".segmented").forEach(seg => seg.addEventListener("click", e => {
        const btn = e.target.closest("button")
        if (!btn) return
        const val = btn.dataset.value
        switch (seg.dataset.name) {
            case "difficulty":
                p.settings.difficulty = val
                break
            case "goal":
                p.settings.goal = Number(val)
                break
            case "sound":
                prefs.sound = val === "1"
                setSoundEnabled(prefs.sound)
                if (prefs.sound) play("good")
                break
            case "legalMoves":
                prefs.legalMoves = val === "1"
                if (board) board.showLegalMoves = prefs.legalMoves
                break
        }
        store.save()
        seg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn))
    }))
    v.querySelectorAll("[data-style]").forEach(b => b.addEventListener("click", () => {
        prefs.boardStyle = b.dataset.style
        store.save()
        if (board) board.setBoardStyle(prefs.boardStyle)
        v.querySelectorAll("[data-style]").forEach(x => x.classList.toggle("active", x === b))
    }))
    $("exportBtn").addEventListener("click", () => {
        const blob = new Blob([store.exportProfile(p)], {type: "application/json"})
        const a = document.createElement("a")
        a.href = URL.createObjectURL(blob)
        a.download = `chess-puzzles-${p.name.replace(/[^\w-]+/g, "_")}-${todayKey()}.json`
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    })
    $("importFile").addEventListener("change", async e => {
        const file = e.target.files[0]
        if (!file) return
        try {
            store.importProfile(await file.text())
            current = null
            renderPlayerChip()
            renderSettings()
            toast(t("importDone"))
        } catch (err) {
            toast(t("importFailed"))
        }
    })
    $("deleteBtn").addEventListener("click", () => {
        if (!confirm(t("deleteConfirm", {name: p.name}))) return
        store.deleteProfile(p.id)
        current = null
        if (profile()) {
            renderPlayerChip()
            renderSettings()
        } else {
            showWelcome()
        }
    })
}

// ---------- start ----------

function init() {
    const prefs = store.prefs()
    setLanguage(prefs.language || detectLanguage())
    setSoundEnabled(prefs.sound)
    translateStatic()
    setupWelcome()
    setupTraining()
    document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)))
    $("playerChip").addEventListener("click", () => showView("settings"))
    if (profile()) {
        renderPlayerChip()
        showView("train")
    } else {
        showWelcome()
    }
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
        navigator.serviceWorker.register("sw.js").catch(e => console.warn("Service worker", e))
    }
}

init()
