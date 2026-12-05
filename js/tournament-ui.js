// Family tournaments: the list in the Family tab, creating one, the standings page and playing.
//
// Rules: each player gets a fixed sequence of puzzles at their own level (never below their
// rating when the tournament was created). A puzzle counts as started as soon as it is shown,
// so leaving or reloading counts it as missed. A wrong move ends the puzzle. 1 point per solved
// puzzle; ties go to the better accuracy. Tournament puzzles do not change the training rating.

import {t, getLanguage} from "./i18n.js"
import * as store from "./store.js"
import * as cloud from "./cloud.js"
import * as sync from "./sync.js"
import {sequencePuzzle} from "./puzzles.js"
import {PuzzleBoard} from "./puzzle-board.js"
import {LEVEL_PIECES, levelForRating} from "./progress.js"
import {askPin} from "./account-ui.js"
import {$, esc, pieceSvg, toast} from "./ui.js"

const POLL = 15000
const MAX_LENGTH = 7 * 86400000
const UNIT_MS = {minutes: 60000, hours: 3600000, days: 86400000}

let app = null
let detail = null       // {id, tour, entries}
let play = null         // {tour, entry, puzzle, done}
let board = null
let tick = null
let poll = null
let nextAction = null   // what the button under the board does right now

export function initTournamentUI(callbacks) {
    app = callbacks
    $("tLeaveBtn").addEventListener("click", () => leavePlay())
    $("tNextBtn").addEventListener("click", () => nextAction?.())
}

/** Called by the app whenever the view changes. */
export function onViewChange(name) {
    if (name !== "tournament") clearInterval(poll)
    if (name !== "tournament" && name !== "tplay") clearInterval(tick)
    if (name !== "tplay") play = null
}

// ---------- helpers ----------

function phase(tour, now = Date.now()) {
    if (now < tour.start) return "upcoming"
    if (now <= tour.end) return "running"
    return "finished"
}

export function formatDuration(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000))
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
    const u = t("durationUnits")       // [d, h, m]
    if (d) return `${d}${u[0]} ${h}${u[1]}`
    if (h) return `${h}${u[1]} ${m}${u[2]}`
    return `${m}:${String(sec).padStart(2, "0")}`
}

function formatDate(ms) {
    return new Date(ms).toLocaleString(getLanguage(), {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"})
}

function phaseText(tour) {
    const now = Date.now()
    switch (phase(tour, now)) {
        case "upcoming": return t("tUpcoming", {time: formatDuration(tour.start - now)})
        case "running": return t("tRunning", {time: formatDuration(tour.end - now)})
        default: return t("tFinished")
    }
}

/** Players in order: most solved, then best accuracy, then fewest puzzles. */
function standings(tour, entries) {
    const rows = tour.players.map(uid => {
        const e = entries.find(x => x.uid === uid)
        const started = e?.started || 0, solved = e?.solved || 0
        return {
            uid, name: tour.names?.[uid] || e?.name || "?", base: e?.base ?? tour.ratings?.[uid] ?? 0,
            started, solved, acc: started ? solved / started : 0,
        }
    })
    rows.sort((a, b) => b.solved - a.solved || b.acc - a.acc || a.started - b.started)
    return rows
}

async function ensureSignedIn(p) {
    if (sync.signedInUid() === p.uid) return true
    return askPin(p)
}

// ---------- list in the Family tab ----------

export async function fillTournamentsSlot() {
    const slot = $("tournamentsSlot")
    const p = store.activeProfile()
    if (!slot || !p?.uid) return
    slot.innerHTML = `<div class="card">
        <div class="row between"><h2>${t("tournaments")}</h2>
            <button type="button" class="btn small primary" id="newTournamentBtn">+ ${t("newTournament")}</button></div>
        <div id="tournamentList"><p class="muted">${t("loading")}</p></div>
    </div>`
    $("newTournamentBtn").addEventListener("click", () => showNewTournament())
    try {
        const list = await cloud.listTournaments(p.family)
        const order = {running: 0, upcoming: 1, finished: 2}
        list.sort((a, b) => order[phase(a)] - order[phase(b)] ||
            (phase(a) === "finished" ? b.end - a.end : a.start - b.start))
        const shown = list.filter((x, i) => phase(x) !== "finished" || i < 20).slice(0, 12)
        const el = $("tournamentList")
        if (!el) return
        if (!shown.length) {
            el.innerHTML = `<p class="muted">${t("noTournaments")}</p>`
            return
        }
        el.innerHTML = `<div class="tour-list">${shown.map(x => `
            <button type="button" class="tour-row ${phase(x)}" data-tour="${x.id}">
                <span class="tour-dot"></span>
                <div><b>${esc(x.name)}</b><small>${esc(phaseText(x))} · ${x.players.length} ${t("tPlayersShort")}</small></div>
                <span class="chev">›</span>
            </button>`).join("")}</div>`
        el.querySelectorAll("[data-tour]").forEach(b => b.addEventListener("click", () => showTournament(b.dataset.tour)))
    } catch (e) {
        const el = $("tournamentList")
        if (el) el.innerHTML = `<p class="error">${esc(t("errNetwork"))}</p>`
    }
}

// ---------- new tournament ----------

function localInputValue(ms) {
    const d = new Date(ms)
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
    return d.toISOString().slice(0, 16)
}

export async function showNewTournament() {
    const p = store.activeProfile()
    app.showView("tournament")
    const view = $("view-tournament")
    const later = Math.ceil((Date.now() + 3600000) / 900000) * 900000
    view.innerHTML = `<h1>${t("newTournament")}</h1>
        <form class="card form" id="newTourForm">
            <label>${t("tournamentName")}<input name="name" maxlength="40" required value="${esc(t("tournamentDefaultName"))}"></label>
            <div class="field"><span>${t("tStart")}</span>
                <div class="segmented" id="startChoice">
                    <button type="button" data-value="now" class="active">${t("tStartNow")}</button>
                    <button type="button" data-value="later">${t("tStartLater")}</button>
                </div>
                <input type="datetime-local" name="startAt" value="${localInputValue(later)}" hidden>
            </div>
            <div class="field"><span>${t("tLength")}</span>
                <div class="length-row">
                    <input type="number" name="amount" min="1" max="999" value="1" inputmode="numeric">
                    <select name="unit">
                        <option value="minutes">${t("unitMinutes")}</option>
                        <option value="hours">${t("unitHours")}</option>
                        <option value="days" selected>${t("unitDays")}</option>
                    </select>
                </div>
            </div>
            <div class="field"><span>${t("tPlayers")}</span><div id="playerChecks"><p class="muted">${t("loading")}</p></div></div>
            <p class="muted small">${t("tRules")}</p>
            <p class="error" hidden></p>
            <div class="row">
                <button type="button" class="btn" id="newTourCancel">${t("cancel")}</button>
                <button type="submit" class="btn primary big">${t("tCreate")}</button>
            </div>
        </form>`
    const form = $("newTourForm")
    let startLater = false
    $("startChoice").addEventListener("click", e => {
        const b = e.target.closest("button")
        if (!b) return
        startLater = b.dataset.value === "later"
        $("startChoice").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b))
        form.startAt.hidden = !startLater
    })
    $("newTourCancel").addEventListener("click", () => app.showView("family"))

    let members = []
    try {
        await sync.push().catch(() => {})
        members = await cloud.listMembers(p.family)
        const me = members.find(m => m.uid === p.uid)
        if (me) Object.assign(me, cloud.memberSummary(p))
        members.sort((a, b) => (a.uid === p.uid ? -1 : b.uid === p.uid ? 1 : a.name.localeCompare(b.name)))
        $("playerChecks").innerHTML = members.map(m => `
            <label class="choice"><input type="checkbox" name="players" value="${m.uid}" checked>
                ${pieceSvg("w" + LEVEL_PIECES[m.level || 0])}<span>${esc(m.name)}</span><small class="muted">${m.rating}</small></label>`).join("")
    } catch (e) {
        $("playerChecks").innerHTML = `<p class="error">${esc(t("errNetwork"))}</p>`
    }

    form.addEventListener("submit", async e => {
        e.preventDefault()
        const err = form.querySelector(".error")
        const fail = text => {
            err.textContent = text
            err.hidden = false
        }
        err.hidden = true
        const name = form.name.value.trim() || t("tournamentDefaultName")
        const length = Number(form.amount.value) * UNIT_MS[form.unit.value]
        if (!(length >= 60000 && length <= MAX_LENGTH)) return fail(t("errLength"))
        let start = Date.now()
        if (startLater) {
            start = new Date(form.startAt.value).getTime()
            if (!start) return fail(t("errStartTime"))
            if (start < Date.now()) start = Date.now()
        }
        const chosen = [...form.querySelectorAll("input[name=players]:checked")].map(x => x.value)
        if (chosen.length < 2) return fail(t("errPlayers"))
        const picked = members.filter(m => chosen.includes(m.uid))
        const btn = form.querySelector("button[type=submit]")
        btn.disabled = true
        try {
            if (!(await ensureSignedIn(p))) return
            const id = await cloud.createTournament(p.family, {
                name,
                createdByName: p.name,
                start: Math.round(start),
                end: Math.round(start + length),
                players: picked.map(m => m.uid),
                names: Object.fromEntries(picked.map(m => [m.uid, m.name])),
                ratings: Object.fromEntries(picked.map(m => [m.uid, Math.round(m.rating)])),
            })
            showTournament(id)
        } catch (ex) {
            fail(ex.code === "network" ? t("errNetwork") : t("errUnknown"))
        } finally {
            btn.disabled = false
        }
    })
}

// ---------- tournament page ----------

export async function showTournament(id) {
    const p = store.activeProfile()
    app.showView("tournament")
    const view = $("view-tournament")
    view.innerHTML = `<p class="muted">${t("loading")}</p>`
    detail = {id, tour: null, entries: []}
    try {
        detail.tour = await cloud.getTournament(p.family, id)
        if (!detail.tour) {
            view.innerHTML = `<div class="card"><p>${t("tDeleted")}</p>
                <button type="button" class="btn" id="tBack">${t("back")}</button></div>`
            $("tBack").addEventListener("click", () => app.showView("family"))
            return
        }
        detail.entries = await cloud.listEntries(p.family, id)
    } catch (e) {
        view.innerHTML = `<div class="card"><p class="error">${esc(t("errNetwork"))}</p>
            <button type="button" class="btn" id="tBack">${t("back")}</button></div>`
        $("tBack").addEventListener("click", () => app.showView("family"))
        return
    }
    renderDetail()
    clearInterval(tick)
    clearInterval(poll)
    tick = setInterval(() => {
        const el = $("tPhase")
        if (!el || !detail?.tour) return
        const before = el.dataset.phase
        el.textContent = phaseText(detail.tour)
        if (before !== phase(detail.tour)) renderDetail()
    }, 1000)
    poll = setInterval(async () => {
        if (!detail || phase(detail.tour) === "finished" && el("tStandings")?.dataset.final) return
        try {
            detail.entries = await cloud.listEntries(p.family, id)
            renderDetail()
        } catch (e) { /* try again later */ }
    }, POLL)
}

function el(id) {
    return document.getElementById(id)
}

function renderDetail() {
    const p = store.activeProfile()
    const {tour, entries} = detail
    const ph = phase(tour)
    const rows = standings(tour, entries)
    const medal = i => ph === "finished" && rows[i].solved > 0 ? ["🥇", "🥈", "🥉"][i] || i + 1 : i + 1
    const amPlayer = tour.players.includes(p.uid)
    const myEntry = entries.find(e => e.uid === p.uid)
    $("view-tournament").innerHTML = `
        <div class="row between"><h1>${esc(tour.name)}</h1></div>
        <div class="card tour-head ${ph}">
            <p class="tour-phase" id="tPhase" data-phase="${ph}">${esc(phaseText(tour))}</p>
            <p class="muted small">${esc(formatDate(tour.start))} – ${esc(formatDate(tour.end))} · ${esc(t("tCreatedBy", {name: tour.createdByName || ""}))}</p>
            ${ph === "running" && amPlayer ? `<button type="button" class="btn primary big" id="tPlayBtn">${t(myEntry ? "tContinue" : "tPlay")}</button>
                <p class="muted small">${t("tLeaveWarning")}</p>` : ""}
            ${ph === "upcoming" && amPlayer ? `<p class="muted">${t("tNotStarted")}</p>` : ""}
            ${!amPlayer && ph !== "finished" ? `<p class="muted">${t("tNotPlayer")}</p>` : ""}
        </div>
        <div class="card">
            <h2>${t(ph === "finished" ? "tResults" : "tStandings")}</h2>
            <ol class="board-list" id="tStandings" ${ph === "finished" ? 'data-final="1"' : ""}>${rows.map((r, i) => `
                <li class="${r.uid === p.uid ? "me" : ""}">
                    <span class="place">${medal(i)}</span>
                    ${pieceSvg("w" + LEVEL_PIECES[levelForRating(r.base)])}
                    <div class="who"><b>${esc(r.name)}${r.uid === p.uid ? ` <small>(${t("you")})</small>` : ""}</b>
                        <small>${t("tLevel", {rating: r.base})} · ${t("tPuzzles")}: ${r.started} · ${t("accuracy")}: ${Math.round(r.acc * 100)}%</small></div>
                    <span class="score">${r.solved}</span>
                </li>`).join("")}</ol>
            <p class="muted small">${t("tRules")}</p>
        </div>
        <div class="row wrap">
            <button type="button" class="btn" id="tBack">← ${t("tabFamily")}</button>
            ${tour.createdBy === p.uid && ph !== "finished" ? `<button type="button" class="btn danger" id="tCancel">${t("tCancel")}</button>` : ""}
        </div>`
    $("tBack").addEventListener("click", () => app.showView("family"))
    el("tPlayBtn")?.addEventListener("click", () => startPlay(tour))
    el("tCancel")?.addEventListener("click", async () => {
        if (!confirm(t("tCancelConfirm"))) return
        try {
            if (!(await ensureSignedIn(p))) return
            await cloud.deleteTournament(p.family, tour.id)
            app.showView("family")
        } catch (e) {
            toast(t("errUnknown"))
        }
    })
}

// ---------- playing ----------

function ensureBoard() {
    if (board) return
    board = new PuzzleBoard($("tBoard"), {
        onEvent: onBoardEvent,
        boardStyle: store.prefs().boardStyle,
        language: getLanguage(),
        retryAfterMiss: false,
    })
}

function setPlayStatus(key, kind = "", vars) {
    const s = $("tStatus")
    s.textContent = t(key, vars)
    s.className = "status " + kind
}

function updatePlayHeader() {
    if (!play) return
    const left = play.tour.end - Date.now()
    $("tTimeLeft").textContent = formatDuration(left)
    $("tScore").textContent = play.entry ? play.entry.solved : 0
    $("tCount").textContent = play.entry ? play.entry.started : 0
    if (left <= 0 && !play.timeUp) timeUp()
}

async function startPlay(tour) {
    const p = store.activeProfile()
    if (!(await ensureSignedIn(p))) return
    app.showView("tplay")
    play = {tour, entry: null, puzzle: null, done: false, timeUp: false}
    board?.setBoardStyle(store.prefs().boardStyle)
    ensureBoard()
    board.showLegalMoves = store.prefs().legalMoves
    $("tName").textContent = tour.name
    $("tNextBtn").hidden = true
    clearInterval(tick)
    tick = setInterval(updatePlayHeader, 1000)
    updatePlayHeader()
    nextPuzzle()
}

async function nextPuzzle() {
    if (!play || play.loading) return
    const p = store.activeProfile()
    const {tour} = play
    if (Date.now() > tour.end) return timeUp()
    play.loading = true
    $("tNextBtn").hidden = true
    setPlayStatus("loading")
    try {
        const base = play.entry?.base ?? Math.max(tour.ratings[p.uid] ?? p.rating, Math.round(p.rating))
        play.entry = await cloud.startTournamentPuzzle(p.family, tour.id, {name: p.name, base})
        updatePlayHeader()
        play.puzzle = await sequencePuzzle(play.entry.base, tour.id + ":" + p.uid, play.entry.started)
        play.done = false
        play.loading = false
        if (!play) return
        await board.load(play.puzzle)
    } catch (e) {
        if (!play) return
        play.loading = false
        if (Date.now() > tour.end) return timeUp()
        setPlayStatus(e.code === "network" ? "errNetwork" : "errUnknown", "bad")
        showButton("retry", nextPuzzle)
    }
}

function onBoardEvent(e) {
    if (!play || play.timeUp) return
    switch (e.type) {
        case "opponent":
            setPlayStatus("opponentMoving")
            break
        case "turn":
            setPlayStatus(board.playerIsWhite ? "yourTurnWhite" : "yourTurnBlack", "turn")
            break
        case "good":
            setPlayStatus("goodMove", "good")
            break
        case "solved":
            play.done = true
            setPlayStatus("tSolvedNext", "good")
            saveSolved()
            break
        case "missed":
            play.done = true
            setPlayStatus("tMissedNext", "bad")
            setTimeout(() => play && !play.timeUp && nextPuzzle(), 2200)
            break
    }
}

async function saveSolved() {
    const p = store.activeProfile()
    const tour = play.tour
    for (let attempt = 0; attempt < 3 && play; attempt++) {
        try {
            play.entry = await cloud.solveTournamentPuzzle(p.family, tour.id)
            updatePlayHeader()
            setTimeout(() => play && !play.timeUp && nextPuzzle(), 1500)
            return
        } catch (e) {
            if (Date.now() > tour.end + 60000) return timeUp()
            await new Promise(r => setTimeout(r, 1500))
        }
    }
    if (play) {
        setPlayStatus("errNetwork", "bad")
        showButton("retry", saveSolved)
    }
}

function timeUp() {
    if (!play || play.timeUp) return
    // a puzzle solved just before the end is still being saved
    if (play.done === false && board && !board.finished) board.finish()
    play.timeUp = true
    setPlayStatus("tTimeUp", "good")
    showButton("tSeeResults", leavePlay)
}

function showButton(key, action) {
    $("tNextBtn").textContent = t(key)
    $("tNextBtn").hidden = false
    nextAction = action
}

function leavePlay() {
    const id = play?.tour.id
    play = null
    clearInterval(tick)
    if (id) showTournament(id)
    else app.showView("family")
}
