// Runs one puzzle on a cm-chessboard: plays the opponent's moves, checks the
// player's moves against the solution, gives hints and shows the solution.

import {Chessboard, COLOR, INPUT_EVENT_TYPE, BORDER_TYPE} from "../vendor/cm-chessboard/src/Chessboard.js"
import {Markers} from "../vendor/cm-chessboard/src/extensions/markers/Markers.js"
import {Arrows, ARROW_TYPE} from "../vendor/cm-chessboard/src/extensions/arrows/Arrows.js"
import {PromotionDialog, PROMOTION_DIALOG_RESULT_TYPE} from "../vendor/cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js"
import {Chess} from "../vendor/chess.js/chess.js"
import {play} from "./sound.js"

const MARK = {
    last: {class: "marker-last", slice: "markerSquare"},
    hint: {class: "marker-hint", slice: "markerCircle"},
    wrong: {class: "marker-wrong", slice: "markerSquare"},
    good: {class: "marker-good", slice: "markerSquare"},
    select: {class: "marker-select", slice: "markerSquare"},
}

export const BOARD_STYLES = ["green", "blue", "chessboard-js", "chess-club", "default", "black-and-white"]

const OPPONENT_DELAY = 600

function parseUci(uci) {
    return {from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined}
}

export class PuzzleBoard {
    /**
     * onEvent({type}) is called with:
     *  "opponent" – the opponent is about to move
     *  "turn"     – the player must find a move
     *  "good"     – a correct move, the puzzle continues
     *  "solved"   – the puzzle is solved
     *  "missed"   – the first wrong move; the puzzle counts as missed
     *  "wrong"    – another wrong move after that
     *  "retry"    – the wrong move was taken back; the player may try again
     *  "solution" – the solution has been played out
     * With retryAfterMiss false (tournaments), a wrong move ends the puzzle.
     */
    constructor(element, {onEvent, boardStyle = "green", language = "en", retryAfterMiss = true} = {}) {
        this.onEvent = onEvent || (() => {})
        this.retryAfterMiss = retryAfterMiss
        this.showLegalMoves = true
        this.gen = 0
        this.board = new Chessboard(element, {
            assetsUrl: "vendor/cm-chessboard/assets/",
            style: {
                cssClass: boardStyle,
                borderType: BORDER_TYPE.none,
                pieces: {file: "pieces/standard.svg"},
                animationDuration: 250,
            },
            extensions: [
                {class: Markers, props: {autoMarkers: MARK.select}},
                {class: Arrows},
                {class: PromotionDialog, props: {language: language === "de" ? "de" : "en"}},
            ],
        })
    }

    setBoardStyle(style) {
        this.board.props.style.cssClass = style
        this.board.view.svg.setAttribute("class",
            "cm-chessboard border-type-" + this.board.props.style.borderType + " " + style)
    }

    /** Start a puzzle. */
    async load(puzzle) {
        const gen = ++this.gen
        this.puzzle = puzzle
        this.chess = new Chess(puzzle.fen)
        this.playerColor = this.chess.turn() === "w" ? COLOR.black : COLOR.white
        this.index = 0          // next move in puzzle.moves
        this.hintLevel = 0
        this.usedHint = false
        this.lastMove = null
        this.finished = false
        this.failed = false     // a wrong move was made
        this.solved = false
        this.board.disableMoveInput()
        this.board.removeMarkers()
        this.board.removeArrows()
        await this.board.setOrientation(this.playerColor)
        await this.board.setPosition(puzzle.fen, false)
        this.onEvent({type: "opponent"})
        await this.wait(OPPONENT_DELAY)
        if (gen !== this.gen) return
        await this.playNext()
        if (gen !== this.gen) return
        this.enableInput()
        this.onEvent({type: "turn"})
    }

    wait(ms) {
        return new Promise(r => setTimeout(r, ms))
    }

    /** Play puzzle.moves[index] on the board (used for the opponent and for the solution). */
    async playNext() {
        const uci = this.puzzle.moves[this.index]
        const move = this.chess.move(parseUci(uci))
        this.index++
        this.lastMove = move
        this.markLastMove(move.from, move.to)
        play(move.captured ? "capture" : "move")
        await this.board.setPosition(this.chess.fen(), true)
    }

    markLastMove(from, to) {
        this.board.removeMarkers(MARK.last)
        this.board.removeMarkers(MARK.hint)
        this.board.addMarker(MARK.last, from)
        this.board.addMarker(MARK.last, to)
    }

    enableInput() {
        this.board.enableMoveInput(e => this.handleInput(e), this.playerColor)
    }

    handleInput(event) {
        switch (event.type) {
            case INPUT_EVENT_TYPE.moveInputStarted: {
                const moves = this.chess.moves({square: event.squareFrom, verbose: true})
                if (this.showLegalMoves) this.board.addLegalMovesMarkers(moves)
                return moves.length > 0
            }
            case INPUT_EVENT_TYPE.validateMoveInput: {
                this.board.removeLegalMovesMarkers()
                const moves = this.chess.moves({square: event.squareFrom, verbose: true})
                    .filter(m => m.to === event.squareTo)
                if (!moves.length) return false
                if (moves.some(m => m.promotion)) {
                    this.board.showPromotionDialog(event.squareTo, this.playerColor, result => {
                        if (result.type === PROMOTION_DIALOG_RESULT_TYPE.pieceSelected) {
                            this.playerMove(event.squareFrom, event.squareTo, result.piece.charAt(1))
                        } else {
                            this.board.setPosition(this.chess.fen(), true)
                        }
                    })
                    return true
                }
                // let the board finish its own move, then check it
                setTimeout(() => this.playerMove(event.squareFrom, event.squareTo), 0)
                return true
            }
            case INPUT_EVENT_TYPE.moveInputCanceled:
                this.board.removeLegalMovesMarkers()
                break
        }
    }

    async playerMove(from, to, promotion) {
        if (this.finished) return
        const gen = this.gen
        const expected = this.puzzle.moves[this.index]
        const move = this.chess.move({from, to, promotion})
        const uci = move.from + move.to + (move.promotion || "")
        this.board.removeArrows()
        this.markLastMove(move.from, move.to)
        // castling, en passant and promotion need the full position redrawn
        this.board.setPosition(this.chess.fen(), true)

        // the solution move, or any move that gives checkmate, is correct
        if (uci === expected || this.chess.isCheckmate()) {
            this.index++
            if (this.index >= this.puzzle.moves.length || this.chess.isCheckmate()) {
                this.finish()
                this.solved = true
                this.board.addMarker(MARK.good, move.to)
                play("solved")
                this.onEvent({type: "solved"})
                return
            }
            this.board.disableMoveInput()
            play("good")
            this.onEvent({type: "good"})
            this.hintLevel = 0
            await this.wait(OPPONENT_DELAY)
            if (gen !== this.gen) return
            await this.playNext()
            if (gen !== this.gen) return
            this.enableInput()
            this.onEvent({type: "turn"})
            return
        }

        // wrong move: show it briefly, then take it back
        const first = !this.failed
        this.failed = true
        if (this.retryAfterMiss) {
            this.board.disableMoveInput()
            this.board.removeLegalMovesMarkers()
        } else {
            this.finish()
        }
        this.board.addMarker(MARK.wrong, move.to)
        play("wrong")
        this.onEvent({type: first ? "missed" : "wrong"})
        await this.wait(900)
        if (gen !== this.gen) return
        this.chess.undo()
        this.board.removeMarkers(MARK.wrong)
        if (this.lastMove) this.markLastMove(this.lastMove.from, this.lastMove.to)
        await this.board.setPosition(this.chess.fen(), true)
        if (gen !== this.gen || this.finished) return
        if (this.retryAfterMiss) {
            this.enableInput()
            this.onEvent({type: "retry"})
        }
    }

    finish() {
        this.finished = true
        this.board.disableMoveInput()
        this.board.removeLegalMovesMarkers()
    }

    /** First call marks the piece to move, the second shows the move as an arrow. */
    hint() {
        if (this.finished || this.index >= this.puzzle.moves.length) return 0
        const {from, to} = parseUci(this.puzzle.moves[this.index])
        this.hintLevel = Math.min(2, this.hintLevel + 1)
        this.usedHint = true
        this.board.removeMarkers(MARK.hint)
        this.board.addMarker(MARK.hint, from)
        if (this.hintLevel >= 2) this.board.addArrow(ARROW_TYPE.info, from, to)
        return this.hintLevel
    }

    /** Play the remaining solution moves, slowly. */
    async showSolution() {
        const gen = this.gen
        this.finish()
        this.board.removeArrows()
        this.board.removeMarkers(MARK.hint)
        this.board.removeMarkers(MARK.wrong)
        await this.board.setPosition(this.chess.fen(), false)
        while (this.index < this.puzzle.moves.length) {
            const {from, to} = parseUci(this.puzzle.moves[this.index])
            const isPlayer = this.chess.turn() === this.playerColor
            if (isPlayer) this.board.addArrow(ARROW_TYPE.success, from, to)
            await this.wait(isPlayer ? 900 : 500)
            if (gen !== this.gen) return
            this.board.removeArrows()
            await this.playNext()
            if (gen !== this.gen) return
            await this.wait(400)
        }
        this.onEvent({type: "solution"})
    }

    get playerIsWhite() {
        return this.playerColor === COLOR.white
    }
}
