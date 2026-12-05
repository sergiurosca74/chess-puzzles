// Small helpers shared by the screens.

export const $ = id => document.getElementById(id)

const PIECES_SPRITE = "vendor/cm-chessboard/assets/pieces/standard.svg"

export function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]))
}

export function pieceSvg(piece, cls = "") {
    return `<svg class="piece-icon ${cls}" viewBox="0 0 40 40"><use href="${PIECES_SPRITE}#${piece}"/></svg>`
}

let toastTimer = null

export function toast(text) {
    const el = $("toast")
    el.textContent = text
    el.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (el.hidden = true), 2800)
}
