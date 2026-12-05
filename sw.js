// Offline support: the app itself is cached on install, puzzle files as they are used.
// Bump VERSION whenever any app file changes, so phones pick up the new version.
const VERSION = "v5"
const SHELL = "shell-" + VERSION
const PUZZLES = "puzzles-v1"   // bump only when the puzzle files are rebuilt

const SHELL_FILES = [
    "./",
    "css/app.css",
    "icons/icon-180.png",
    "icons/icon-192.png",
    "icons/icon-512.png",
    "icons/icon-maskable-512.png",
    "icons/icon.svg",
    "index.html",
    "js/account-ui.js",
    "js/app.js",
    "js/cloud.js",
    "js/firebase-config.js",
    "js/i18n.js",
    "js/progress.js",
    "js/puzzle-board.js",
    "js/puzzles.js",
    "js/sound.js",
    "js/store.js",
    "js/sync.js",
    "js/tournament-ui.js",
    "js/ui.js",
    "manifest.webmanifest",
    "vendor/chess.js/chess.js",
    "vendor/cm-chessboard/assets/chessboard.css",
    "vendor/cm-chessboard/assets/extensions/arrows/arrows.css",
    "vendor/cm-chessboard/assets/extensions/arrows/arrows.svg",
    "vendor/cm-chessboard/assets/extensions/markers/markers.css",
    "vendor/cm-chessboard/assets/extensions/markers/markers.svg",
    "vendor/cm-chessboard/assets/extensions/promotion-dialog/promotion-dialog.css",
    "vendor/cm-chessboard/assets/pieces/standard.svg",
    "vendor/cm-chessboard/src/Chessboard.js",
    "vendor/cm-chessboard/src/extensions/arrows/Arrows.js",
    "vendor/cm-chessboard/src/extensions/markers/Markers.js",
    "vendor/cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js",
    "vendor/cm-chessboard/src/lib/Svg.js",
    "vendor/cm-chessboard/src/lib/Utils.js",
    "vendor/cm-chessboard/src/model/ChessboardState.js",
    "vendor/cm-chessboard/src/model/Extension.js",
    "vendor/cm-chessboard/src/model/Position.js",
    "vendor/cm-chessboard/src/view/ChessboardView.js",
    "vendor/cm-chessboard/src/view/PositionAnimationsQueue.js",
    "vendor/cm-chessboard/src/view/VisualMoveInput.js",
    "vendor/firebase/firebase.js",
]

self.addEventListener("install", event => {
    event.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()))
})

self.addEventListener("activate", event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(
        keys.filter(k => k !== SHELL && k !== PUZZLES).map(k => caches.delete(k))
    )).then(() => self.clients.claim()))
})

self.addEventListener("fetch", event => {
    const url = new URL(event.request.url)
    if (event.request.method !== "GET" || url.origin !== location.origin) return
    if (url.pathname.includes("/puzzles/")) {
        // puzzles: from cache when we have them, otherwise download and keep
        event.respondWith(caches.open(PUZZLES).then(async cache => {
            const hit = await cache.match(event.request)
            if (hit) return hit
            const res = await fetch(event.request)
            if (res.ok) cache.put(event.request, res.clone())
            return res
        }))
        return
    }
    // app files: cached copy first, refreshed in the background
    event.respondWith(caches.open(SHELL).then(async cache => {
        const hit = await cache.match(event.request, {ignoreSearch: true})
        const update = fetch(event.request).then(res => {
            if (res.ok) cache.put(event.request, res.clone())
            return res
        }).catch(() => hit)
        return hit || update
    }))
})
