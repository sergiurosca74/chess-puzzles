// Small sounds made with the Web Audio API (no sound files to download).

let ctx = null
let enabled = true

export function setSoundEnabled(on) {
    enabled = on
}

// Browsers only allow sound after the user has touched the page: unlock it on the first touch.
document.addEventListener("pointerdown", () => {
    if (enabled) audio()
}, {once: true, capture: true})

function audio() {
    if (!ctx && !navigator.userActivation?.hasBeenActive) return null
    if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return null
        ctx = new AC()
    }
    if (ctx.state === "suspended") ctx.resume()
    return ctx
}

function tone(freq, start, duration, {type = "sine", volume = 0.15} = {}) {
    const a = audio()
    if (!a) return
    const t0 = a.currentTime + start
    const osc = a.createOscillator(), gain = a.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    osc.connect(gain).connect(a.destination)
    osc.start(t0)
    osc.stop(t0 + duration + 0.02)
}

export function play(name) {
    if (!enabled) return
    try {
        switch (name) {
            case "move":
                tone(520, 0, 0.07, {type: "triangle", volume: 0.12})
                break
            case "capture":
                tone(330, 0, 0.09, {type: "triangle", volume: 0.18})
                tone(250, 0.03, 0.08, {type: "triangle", volume: 0.12})
                break
            case "good":
                tone(660, 0, 0.12)
                tone(880, 0.08, 0.15)
                break
            case "solved":
                tone(523, 0, 0.15)
                tone(659, 0.1, 0.15)
                tone(784, 0.2, 0.15)
                tone(1047, 0.3, 0.3)
                break
            case "wrong":
                tone(220, 0, 0.25, {type: "sawtooth", volume: 0.08})
                tone(185, 0.12, 0.3, {type: "sawtooth", volume: 0.08})
                break
            case "level":
                [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2))
                break
        }
    } catch (e) {
        // sound is optional
    }
}
