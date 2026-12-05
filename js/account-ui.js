// Screens for online accounts: welcome (create / join / log in / local), PIN prompt,
// the family board, and the account section in Settings.

import {t, LANGUAGES, getLanguage} from "./i18n.js"
import * as store from "./store.js"
import * as cloud from "./cloud.js"
import * as sync from "./sync.js"
import {levelForRating, todayKey, currentDayStreak, LEVEL_PIECES} from "./progress.js"
import {$, esc, pieceSvg, toast} from "./ui.js"

let app = null          // {showView, onPlayerReady}
let welcome = {mode: "choose", link: false, code: null, members: null, chosen: null}

export function initAccountUI(callbacks) {
    app = callbacks
    $("pinDialogForm").addEventListener("submit", e => e.preventDefault())
    sync.onStatus(() => {
        const el = document.getElementById("syncStatus")
        if (el) el.replaceWith(syncStatusEl())
        renderChipDot()
    })
}

function errorText(e) {
    const key = {
        familyNotFound: "errFamilyNotFound", nameTaken: "errNameTaken", wrongPin: "errWrongPin",
        network: "errNetwork", tooMany: "errTooMany", notFound: "errWrongPin",
    }[e?.code] || "errUnknown"
    return t(key)
}

// ---------- welcome ----------

/** mode: choose | local | create | join | login. link: attach the current local player to an account. */
export function showWelcome({mode = null, link = false} = {}) {
    welcome = {mode: mode || (cloud.isConfigured() ? "choose" : "local"), link, code: null, members: null, chosen: null}
    app.showView("welcome")
    renderWelcome()
}

function startLevelFields() {
    return `<fieldset>
        <legend>${t("startLevelQuestion")}</legend>
        ${[400, 800, 1200, 1600].map((r, i) => `<label class="choice"><input type="radio" name="start" value="${r}" ${i === 0 ? "checked" : ""}><span>${t("start" + r)}</span></label>`).join("")}
    </fieldset>`
}

function pinFields(twice) {
    return `<label>${t("pin")}
            <input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" class="pin-input" required></label>
        ${twice ? `<label>${t("pinAgain")}
            <input name="pin2" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" class="pin-input" required></label>
            <p class="muted small">${t("pinInfo")}</p>` : ""}`
}

function renderWelcome() {
    const {mode, link} = welcome
    const p = store.activeProfile()
    const langSelect = `<label>${t("language")}<select id="welcomeLang">${Object.entries(LANGUAGES).map(([c, n]) =>
        `<option value="${c}" ${c === getLanguage() ? "selected" : ""}>${n}</option>`).join("")}</select></label>`
    const cancel = p ? `<button type="button" class="btn" data-act="cancel">${t("cancel")}</button>` : ""
    const back = cloud.isConfigured() && !link ? `<button type="button" class="btn" data-act="back">${t("back")}</button>` : cancel
    const nameField = (value = "") => `<label>${t("yourName")}
        <input name="name" maxlength="24" autocomplete="off" required placeholder="${esc(t("namePlaceholder"))}" value="${esc(value)}"></label>`
    let body = ""

    if (mode === "choose") {
        body = `<div class="card form">${langSelect}</div>
        <div class="choices">
            <button type="button" class="big-choice" data-mode="create"><b>${t("accountCreateFamily")}</b><span>${t("accountCreateFamilyInfo")}</span></button>
            <button type="button" class="big-choice" data-mode="join"><b>${t("accountJoin")}</b><span>${t("accountJoinInfo")}</span></button>
            <button type="button" class="big-choice" data-mode="login"><b>${t("accountLogin")}</b><span>${t("accountLoginInfo")}</span></button>
        </div>
        <div class="row center">
            ${p ? cancel : ""}
            <button type="button" class="btn link" data-mode="local">${t("accountLocal")}</button>
        </div>`
    } else if (mode === "local") {
        body = `<form class="card form" data-form="local">
            ${cloud.isConfigured() ? "" : langSelect}
            ${nameField()}
            ${startLevelFields()}
            <p class="error" hidden></p>
            <div class="row">${cloud.isConfigured() ? back : (p ? cancel : "")}<button type="submit" class="btn primary big">${t("startButton")}</button></div>
        </form>`
    } else if (mode === "create") {
        body = `<form class="card form" data-form="create">
            <h2>${t("accountCreateFamily")}</h2>
            <label>${t("familyName")}<input name="familyName" maxlength="30" autocomplete="off" required placeholder="${esc(t("familyNamePlaceholder"))}"></label>
            ${nameField(link ? p.name : "")}
            ${pinFields(true)}
            ${link ? "" : startLevelFields()}
            <p class="error" hidden></p>
            <div class="row">${back}<button type="submit" class="btn primary big">${t("createButton")}</button></div>
        </form>`
    } else if (mode === "join") {
        body = `<form class="card form" data-form="join">
            <h2>${t("accountJoin")}</h2>
            <label>${t("familyCode")}<input name="code" maxlength="9" autocomplete="off" autocapitalize="characters" class="code-input" required placeholder="ABCD-2345"></label>
            ${nameField(link ? p.name : "")}
            ${pinFields(true)}
            ${link ? "" : startLevelFields()}
            <p class="error" hidden></p>
            <div class="row">${back}<button type="submit" class="btn primary big">${t("joinButton")}</button></div>
        </form>`
    } else if (mode === "login") {
        if (!welcome.members) {
            body = `<form class="card form" data-form="loginCode">
                <h2>${t("accountLogin")}</h2>
                <label>${t("familyCode")}<input name="code" maxlength="9" autocomplete="off" autocapitalize="characters" class="code-input" required placeholder="ABCD-2345" value="${esc(cloud.formatCode(welcome.code))}"></label>
                <p class="error" hidden></p>
                <div class="row">${back}<button type="submit" class="btn primary big">${t("continue")}</button></div>
            </form>`
        } else {
            const names = welcome.members.length ? welcome.members.map(m => `
                <button type="button" class="player-row ${welcome.chosen === m.uid ? "active" : ""}" data-member="${m.uid}">
                    ${pieceSvg("w" + LEVEL_PIECES[m.level || 0])}<span>${esc(m.name)}</span><small>${m.rating ?? ""}</small>
                </button>`).join("") : `<p class="muted">${t("noMembersYet")}</p>`
            body = `<form class="card form" data-form="login">
                <h2>${esc(welcome.familyName)}</h2>
                <div class="field"><span>${t("whoAreYou")}</span><div class="players">${names}</div></div>
                ${welcome.chosen ? pinFields(false) : ""}
                <p class="error" hidden></p>
                <div class="row">${back}<button type="submit" class="btn primary big" ${welcome.chosen ? "" : "disabled"}>${t("logIn")}</button></div>
            </form>`
        }
    }
    $("welcomeBody").innerHTML = body
    bindWelcome()
    $("welcomeBody").querySelector("input:not([type=radio])")?.focus({preventScroll: true})
}

function showError(form, text) {
    const el = form.querySelector(".error")
    el.textContent = text
    el.hidden = !text
}

function checkPins(form, data, twice) {
    if (!cloud.validPin(data.pin)) return t("errPinFormat")
    if (twice && data.pin !== data.pin2) return t("errPinMismatch")
    return ""
}

async function busy(form, fn) {
    const btn = form.querySelector("button[type=submit]")
    const label = btn.textContent
    btn.disabled = true
    btn.textContent = t("working")
    showError(form, "")
    try {
        await fn()
    } catch (e) {
        showError(form, errorText(e))
    } finally {
        if (btn.isConnected) {
            btn.disabled = false
            btn.textContent = label
        }
    }
}

function bindWelcome() {
    const root = $("welcomeBody")
    root.querySelector("#welcomeLang")?.addEventListener("change", e => {
        app.setLanguage(e.target.value)
        renderWelcome()
    })
    root.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => {
        welcome.mode = b.dataset.mode
        renderWelcome()
    }))
    root.querySelector("[data-act=back]")?.addEventListener("click", () => {
        if (welcome.mode === "login" && welcome.members) {
            welcome.members = null
            welcome.chosen = null
        } else {
            welcome.mode = "choose"
        }
        renderWelcome()
    })
    root.querySelector("[data-act=cancel]")?.addEventListener("click", () => app.showView("settings"))
    root.querySelectorAll("[data-member]").forEach(b => b.addEventListener("click", () => {
        welcome.chosen = b.dataset.member
        renderWelcome()
    }))
    const form = root.querySelector("form")
    if (!form) return
    form.addEventListener("submit", e => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(form))
        const name = (data.name || "").trim()
        const rating = Number(data.start) || 400
        switch (form.dataset.form) {
            case "local":
                if (!name) return showError(form, t("nameNeeded"))
                newLocalPlayer(name, rating)
                break
            case "create": {
                const familyName = (data.familyName || "").trim()
                if (!familyName) return showError(form, t("familyNameNeeded"))
                if (!name) return showError(form, t("nameNeeded"))
                const err = checkPins(form, data, true)
                if (err) return showError(form, err)
                busy(form, async () => {
                    const {code, uid} = await cloud.createFamily(familyName, name, data.pin)
                    await accountReady({uid, code, familyName, name, rating})
                    showFamilyCode(code, familyName)
                })
                break
            }
            case "join": {
                const code = cloud.normalizeCode(data.code)
                if (!code) return showError(form, t("errBadCode"))
                if (!name) return showError(form, t("nameNeeded"))
                const err = checkPins(form, data, true)
                if (err) return showError(form, err)
                busy(form, async () => {
                    const {family, uid} = await cloud.joinFamily(code, name, data.pin)
                    await accountReady({uid, code, familyName: family.name, name, rating})
                })
                break
            }
            case "loginCode": {
                const code = cloud.normalizeCode(data.code)
                if (!code) return showError(form, t("errBadCode"))
                busy(form, async () => {
                    const family = await cloud.getFamily(code)
                    if (!family) throw new cloud.CloudError("familyNotFound")
                    const members = await cloud.listMembers(code)
                    members.sort((a, b) => a.name.localeCompare(b.name))
                    Object.assign(welcome, {code, familyName: family.name, members, chosen: null})
                    renderWelcome()
                })
                break
            }
            case "login": {
                const member = welcome.members.find(m => m.uid === welcome.chosen)
                if (!member) return
                const err = checkPins(form, data, false)
                if (err) return showError(form, err)
                busy(form, async () => {
                    await loginAs(welcome.code, welcome.familyName, member.name, data.pin)
                    app.onPlayerReady()
                })
                break
            }
        }
    })
}

function newLocalPlayer(name, rating) {
    const p = store.newProfile(name, rating)
    p.level = levelForRating(rating)
    store.addProfile(p)
    sync.setSignedIn(sync.signedInUid())
    app.onPlayerReady()
}

/** After creating or joining: make (or convert) the local player and upload it. */
async function accountReady({uid, code, familyName, name, rating}) {
    const link = {id: uid, uid, family: code, familyName, name, synced: 0}
    if (welcome.link && store.activeProfile()) {
        const old = store.activeProfile()
        store.replaceProfile(old.id, Object.assign({}, old, link, {updated: Date.now()}))
    } else {
        const p = Object.assign(store.newProfile(name, rating), link)
        p.level = levelForRating(rating)
        store.addProfile(p)
    }
    sync.setSignedIn(uid)
    await sync.push()
    app.onPlayerReady()
}

/** Log in as a family member on this device and load their progress. */
async function loginAs(code, familyName, name, pin) {
    await sync.push().catch(() => {})        // save the previous player's last changes
    const {uid} = await cloud.login(code, name, pin)
    if (!store.getProfile(uid)) {
        const p = Object.assign(store.newProfile(name, 400), {id: uid, uid, family: code, familyName, updated: 0, synced: 0})
        store.addProfile(p)
    } else {
        store.setActive(uid)
    }
    sync.setSignedIn(uid)
    await sync.pull()
    return uid
}

function showFamilyCode(code, familyName) {
    $("codeDialogFamily").textContent = familyName
    $("codeDialogCode").textContent = cloud.formatCode(code)
    $("codeDialog").showModal()
}

// ---------- switching players ----------

/** Switch to another player on this device; online players must enter their PIN. */
export async function switchTo(id) {
    const target = store.getProfile(id)
    if (!target) return false
    if (!target.uid || sync.signedInUid() === target.uid) {
        store.setActive(id)
        return true
    }
    return askPin(target)
}

/** Ask for a player's PIN and log them in. Resolves true when done. */
export function askPin(target) {
    const dialog = $("pinDialog"), form = $("pinDialogForm"), input = $("pinDialogInput"), error = $("pinDialogError")
    $("pinDialogTitle").textContent = t("enterPin", {name: target.name})
    input.value = ""
    error.hidden = true
    dialog.showModal()
    input.focus()
    return new Promise(resolve => {
        const done = ok => {
            form.removeEventListener("submit", onSubmit)
            $("pinDialogCancel").removeEventListener("click", onCancel)
            dialog.close()
            resolve(ok)
        }
        const onCancel = () => done(false)
        const onSubmit = async e => {
            e.preventDefault()
            if (!cloud.validPin(input.value)) {
                error.textContent = t("errPinFormat")
                error.hidden = false
                return
            }
            const btn = form.querySelector("button[type=submit]")
            btn.disabled = true
            try {
                await loginAs(target.family, target.familyName, target.name, input.value)
                done(true)
            } catch (err) {
                error.textContent = errorText(err)
                error.hidden = false
            } finally {
                btn.disabled = false
            }
        }
        form.addEventListener("submit", onSubmit)
        $("pinDialogCancel").addEventListener("click", onCancel)
    })
}

// ---------- settings: account card ----------

function syncStatusEl() {
    const s = sync.getStatus()
    const span = document.createElement("span")
    span.id = "syncStatus"
    span.className = "sync-status " + s
    span.textContent = t({synced: "syncSynced", pending: "syncPending", offline: "syncOffline", login: "syncLogin", local: "syncLocal"}[s])
    return span
}

function renderChipDot() {
    const chip = $("playerChip")
    chip.dataset.sync = sync.getStatus()
}

export function accountCard() {
    const p = store.activeProfile()
    const card = document.createElement("div")
    card.className = "card"
    if (p.uid) {
        card.innerHTML = `<h2>${t("account")}</h2>
            <p>${t("familyLabel")}: <b>${esc(p.familyName)}</b></p>
            <p class="code-line">${t("codeLabel")}: <b class="family-code">${cloud.formatCode(p.family)}</b>
                <button type="button" class="btn small" data-act="copy">${t("copy")}</button></p>
            <p class="status-line"></p>
            <div class="row wrap">
                ${sync.getStatus() === "login" ? `<button type="button" class="btn primary" data-act="pin">${t("logIn")}</button>` : ""}
                <button type="button" class="btn" data-act="logout">${t("logOut")}</button>
            </div>`
        card.querySelector(".status-line").append(syncStatusEl())
        card.querySelector("[data-act=copy]").addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(cloud.formatCode(p.family))
                toast(t("copied"))
            } catch (e) {
                toast(cloud.formatCode(p.family))
            }
        })
        card.querySelector("[data-act=pin]")?.addEventListener("click", async () => {
            if (await askPin(p)) app.onPlayerReady()
        })
        card.querySelector("[data-act=logout]").addEventListener("click", () => logoutActive())
    } else if (cloud.isConfigured()) {
        card.innerHTML = `<h2>${t("connectFamily")}</h2>
            <p class="muted">${t("connectInfo")}</p>
            <div class="row wrap">
                <button type="button" class="btn primary" data-act="create">${t("accountCreateFamily")}</button>
                <button type="button" class="btn" data-act="join">${t("accountJoin")}</button>
            </div>`
        card.querySelector("[data-act=create]").addEventListener("click", () => showWelcome({mode: "create", link: true}))
        card.querySelector("[data-act=join]").addEventListener("click", () => showWelcome({mode: "join", link: true}))
    } else {
        return null
    }
    return card
}

async function logoutActive() {
    const p = store.activeProfile()
    await sync.push().catch(() => {})
    const unsynced = p.updated > (p.synced || 0)
    if (!confirm(unsynced ? t("logOutUnsynced") : t("logOutConfirm", {name: p.name}))) return
    if (sync.signedInUid() === p.uid) {
        await cloud.logout().catch(() => {})
        sync.setSignedIn(null)
    }
    store.deleteProfile(p.id)
    if (store.activeProfile()) {
        const next = store.activeProfile()
        if (next.uid && !(await switchTo(next.id))) {
            // stays on that player without syncing until the PIN is entered
        }
        app.onPlayerReady()
    } else {
        showWelcome()
    }
}

// ---------- family board ----------

export async function renderFamily() {
    const view = $("view-family")
    const p = store.activeProfile()
    if (!cloud.isConfigured()) {
        view.innerHTML = `<h1>${t("tabFamily")}</h1><div class="card"><p class="muted">${t("familyNotSetUp")}</p></div>`
        return
    }
    if (!p.uid) {
        view.innerHTML = `<h1>${t("tabFamily")}</h1>`
        view.append(accountCard())
        return
    }
    view.innerHTML = `<h1>${esc(p.familyName)}</h1>
        <div class="card">
            <div class="row between"><h2>${t("familyBoard")}</h2>
                <button type="button" class="btn small" id="familyRefresh">${t("refresh")}</button></div>
            <div id="familyList"><p class="muted">${t("loading")}</p></div>
        </div>
        <div id="tournamentsSlot"></div>
        <p class="muted small">${t("codeLabel")}: <b class="family-code">${cloud.formatCode(p.family)}</b></p>`
    $("familyRefresh").addEventListener("click", () => loadFamilyList(p))
    await sync.push().catch(() => {})
    loadFamilyList(p)
}

async function loadFamilyList(p) {
    const list = $("familyList")
    if (!list) return
    try {
        const members = await cloud.listMembers(p.family)
        // show this device's own numbers, which may be newer than the online copy
        const me = members.find(m => m.uid === p.uid)
        if (me) Object.assign(me, cloud.memberSummary(p))
        members.sort((a, b) => b.rating - a.rating)
        const today = todayKey()
        list.innerHTML = `<ol class="board-list">${members.map((m, i) => {
            const todayCount = m.today?.date === today ? m.today.count : 0
            const days = currentDayStreak({lastGoalDate: m.lastGoalDate, dayStreak: m.dayStreak || 0})
            return `<li class="${m.uid === p.uid ? "me" : ""}">
                <span class="place">${i + 1}</span>
                ${pieceSvg("w" + LEVEL_PIECES[m.level || 0])}
                <div class="who"><b>${esc(m.name)}${m.uid === p.uid ? ` <small>(${t("you")})</small>` : ""}</b>
                    <small>${esc(t("levelNames")[m.level || 0])} · ${t("solvedCount")}: ${m.solved || 0} · ${t("today")}: ${todayCount}${days ? ` · 🔥 ${days}` : ""}</small></div>
                <span class="score">${m.rating}</span>
            </li>`
        }).join("")}</ol>`
    } catch (e) {
        list.innerHTML = `<p class="error">${esc(errorText(e))}</p>`
    }
}
