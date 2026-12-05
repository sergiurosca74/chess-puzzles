// All text shown in the app, in English and Romanian.
// To add a language: copy the `en` block, translate it, and add it to LANGUAGES.

export const LANGUAGES = {en: "English", ro: "Română"}

const STRINGS = {
    en: {
        appName: "Chess Puzzles",
        tabTrain: "Train",
        tabProgress: "Progress",
        tabSettings: "Settings",

        welcomeTitle: "Welcome!",
        welcomeText: "Solve chess puzzles, earn levels and get stronger every day.",
        yourName: "Your name",
        namePlaceholder: "e.g. Alex",
        startLevelQuestion: "How well do you play?",
        start400: "I just learned how the pieces move",
        start800: "I have played some games",
        start1200: "I play often",
        start1600: "I play in a club or tournaments",
        startButton: "Start",
        cancel: "Cancel",
        nameNeeded: "Please write your name.",

        yourTurnWhite: "Your turn: find the best move for White",
        yourTurnBlack: "Your turn: find the best move for Black",
        opponentMoving: "Watch your opponent's move…",
        goodMove: "Good move! Keep going…",
        solved: "Solved!",
        solvedWithHint: "Solved with a hint",
        missed: "Not the best move. This puzzle counts as missed.",
        solutionShown: "Here is the solution",
        reviewBadge: "Review",
        reviewInfo: "A puzzle you missed before. Try it again!",
        loading: "Loading puzzles…",
        loadError: "Could not load puzzles. Check your internet connection.",
        retry: "Try again",

        hint: "Hint",
        hintMore: "More help",
        showSolution: "Show solution",
        nextPuzzle: "Next puzzle",

        puzzleRating: "Puzzle rating",
        themes: "Themes",
        rating: "Rating",
        streak: "Streak",
        today: "Today",
        goalReached: "Daily goal reached!",

        levelUp: "New level!",
        levelUpText: "You reached level {level}: {name}",
        great: "Great!",

        progressTitle: "Your progress",
        solvedCount: "Solved",
        missedCount: "Missed",
        accuracy: "Accuracy",
        bestStreak: "Best streak",
        dayStreak: "Days in a row",
        ratingHistory: "Rating history",
        levels: "Levels",
        levelReached: "reached",
        nextLevelAt: "Next level at rating {rating}",
        maxLevel: "Top level reached!",
        strongThemes: "Your strengths",
        weakThemes: "Worth practising",
        notEnoughData: "Solve more puzzles to see this.",
        toReview: "Puzzles waiting for review",

        settingsTitle: "Settings",
        player: "Player",
        switchPlayer: "Switch player",
        addPlayer: "Add player",
        language: "Language",
        sound: "Sound",
        on: "On",
        off: "Off",
        difficulty: "Difficulty",
        diffEasier: "Easier",
        diffNormal: "Normal",
        diffHarder: "Harder",
        dailyGoal: "Daily goal (puzzles)",
        legalMoves: "Show where pieces can move",
        boardColors: "Board colors",
        backup: "Backup",
        exportProgress: "Save backup file",
        importProgress: "Load backup file",
        importDone: "Backup loaded.",
        importFailed: "That file is not a valid backup.",
        deletePlayer: "Delete this player",
        deleteConfirm: "Delete {name} and all their progress? This cannot be undone.",
        credits: "Puzzles from the Lichess puzzle database (CC0). Board by cm-chessboard (MIT), pieces from Wikimedia Commons (CC BY-SA 3.0), rules by chess.js (BSD).",
        offlineReady: "Ready to work offline.",
        installHint: "Tip: add this app to your home screen from the browser menu.",

        levelNames: ["Pawn", "Knight", "Bishop", "Rook", "Queen", "King"],
        levelSkills: [
            "Mate in one, grab free pieces",
            "Forks and checks",
            "Pins, skewers, mate in two",
            "Discovered attacks, back-rank mates",
            "Deflection, decoys, sacrifices, endgames",
            "Long combinations and quiet moves",
        ],
    },

    ro: {
        appName: "Probleme de șah",
        tabTrain: "Antrenament",
        tabProgress: "Progres",
        tabSettings: "Setări",

        welcomeTitle: "Bun venit!",
        welcomeText: "Rezolvă probleme de șah, urcă în nivel și devino mai puternic în fiecare zi.",
        yourName: "Numele tău",
        namePlaceholder: "de ex. Andrei",
        startLevelQuestion: "Cât de bine joci?",
        start400: "Abia am învățat cum se mută piesele",
        start800: "Am jucat câteva partide",
        start1200: "Joc des",
        start1600: "Joc la club sau în turnee",
        startButton: "Începe",
        cancel: "Renunță",
        nameNeeded: "Te rog scrie-ți numele.",

        yourTurnWhite: "Rândul tău: găsește cea mai bună mutare pentru Alb",
        yourTurnBlack: "Rândul tău: găsește cea mai bună mutare pentru Negru",
        opponentMoving: "Urmărește mutarea adversarului…",
        goodMove: "Mutare bună! Continuă…",
        solved: "Rezolvat!",
        solvedWithHint: "Rezolvat cu un indiciu",
        missed: "Nu e cea mai bună mutare. Problema se socotește ratată.",
        solutionShown: "Iată soluția",
        reviewBadge: "Recapitulare",
        reviewInfo: "O problemă pe care ai ratat-o. Încearcă din nou!",
        loading: "Se încarcă problemele…",
        loadError: "Problemele nu s-au putut încărca. Verifică conexiunea la internet.",
        retry: "Încearcă din nou",

        hint: "Indiciu",
        hintMore: "Mai mult ajutor",
        showSolution: "Arată soluția",
        nextPuzzle: "Problema următoare",

        puzzleRating: "Ratingul problemei",
        themes: "Teme",
        rating: "Rating",
        streak: "Serie",
        today: "Azi",
        goalReached: "Obiectivul zilei atins!",

        levelUp: "Nivel nou!",
        levelUpText: "Ai ajuns la nivelul {level}: {name}",
        great: "Super!",

        progressTitle: "Progresul tău",
        solvedCount: "Rezolvate",
        missedCount: "Ratate",
        accuracy: "Precizie",
        bestStreak: "Cea mai lungă serie",
        dayStreak: "Zile la rând",
        ratingHistory: "Evoluția ratingului",
        levels: "Niveluri",
        levelReached: "atins",
        nextLevelAt: "Nivelul următor la ratingul {rating}",
        maxLevel: "Ai atins nivelul maxim!",
        strongThemes: "Punctele tale forte",
        weakThemes: "De exersat",
        notEnoughData: "Rezolvă mai multe probleme ca să vezi asta.",
        toReview: "Probleme de recapitulat",

        settingsTitle: "Setări",
        player: "Jucător",
        switchPlayer: "Schimbă jucătorul",
        addPlayer: "Adaugă jucător",
        language: "Limba",
        sound: "Sunet",
        on: "Pornit",
        off: "Oprit",
        difficulty: "Dificultate",
        diffEasier: "Mai ușor",
        diffNormal: "Normal",
        diffHarder: "Mai greu",
        dailyGoal: "Obiectiv zilnic (probleme)",
        legalMoves: "Arată unde se pot muta piesele",
        boardColors: "Culorile tablei",
        backup: "Copie de siguranță",
        exportProgress: "Salvează copia",
        importProgress: "Încarcă copia",
        importDone: "Copia a fost încărcată.",
        importFailed: "Fișierul nu este o copie validă.",
        deletePlayer: "Șterge acest jucător",
        deleteConfirm: "Ștergi jucătorul {name} și tot progresul lui? Nu se poate anula.",
        credits: "Probleme din baza de date Lichess (CC0). Tabla: cm-chessboard (MIT), piese de pe Wikimedia Commons (CC BY-SA 3.0), reguli: chess.js (BSD).",
        offlineReady: "Gata de folosit fără internet.",
        installHint: "Sfat: adaugă aplicația pe ecranul principal din meniul browserului.",

        levelNames: ["Pion", "Cal", "Nebun", "Turn", "Damă", "Rege"],
        levelSkills: [
            "Mat într-o mutare, piese neapărate",
            "Furculițe și șahuri",
            "Legături, atacuri în linie, mat în două mutări",
            "Atacuri descoperite, mat pe ultima linie",
            "Deviere, atragere, sacrificii, finaluri",
            "Combinații lungi și mutări liniștite",
        ],
    },
}

// Names for the Lichess puzzle themes we keep.
const THEMES = {
    en: {
        advancedPawn: "Advanced pawn", advantage: "Win an advantage", anastasiaMate: "Anastasia's mate",
        arabianMate: "Arabian mate", attackingF2F7: "Attack on f2/f7", attraction: "Attraction",
        backRankMate: "Back-rank mate", bishopEndgame: "Bishop endgame", bodenMate: "Boden's mate",
        capturingDefender: "Remove the defender", castling: "Castling", clearance: "Clearance",
        crushing: "Crushing move", defensiveMove: "Defensive move", deflection: "Deflection",
        discoveredAttack: "Discovered attack", doubleBishopMate: "Double bishop mate",
        doubleCheck: "Double check", dovetailMate: "Dovetail mate", enPassant: "En passant",
        endgame: "Endgame", exposedKing: "Exposed king", fork: "Fork", hangingPiece: "Free piece",
        hookMate: "Hook mate", interference: "Interference", intermezzo: "In-between move",
        kingsideAttack: "Kingside attack", knightEndgame: "Knight endgame", long: "Long puzzle",
        mate: "Checkmate", mateIn1: "Mate in 1", mateIn2: "Mate in 2", mateIn3: "Mate in 3",
        mateIn4: "Mate in 4", mateIn5: "Mate in 5+", middlegame: "Middlegame", oneMove: "One move",
        opening: "Opening", pawnEndgame: "Pawn endgame", pin: "Pin", promotion: "Promotion",
        queenEndgame: "Queen endgame", queenRookEndgame: "Queen and rook endgame",
        queensideAttack: "Queenside attack", quietMove: "Quiet move", rookEndgame: "Rook endgame",
        sacrifice: "Sacrifice", short: "Short puzzle", skewer: "Skewer", smotheredMate: "Smothered mate",
        trappedPiece: "Trapped piece", underPromotion: "Underpromotion", veryLong: "Very long puzzle",
        xRayAttack: "X-ray attack", zugzwang: "Zugzwang",
    },
    ro: {
        advancedPawn: "Pion avansat", advantage: "Câștigă avantaj", anastasiaMate: "Matul Anastasiei",
        arabianMate: "Matul arab", attackingF2F7: "Atac pe f2/f7", attraction: "Atragere",
        backRankMate: "Mat pe ultima linie", bishopEndgame: "Final de nebuni", bodenMate: "Matul lui Boden",
        capturingDefender: "Eliminarea apărătorului", castling: "Rocadă", clearance: "Eliberare",
        crushing: "Mutare zdrobitoare", defensiveMove: "Mutare de apărare", deflection: "Deviere",
        discoveredAttack: "Atac descoperit", doubleBishopMate: "Mat cu doi nebuni",
        doubleCheck: "Șah dublu", dovetailMate: "Matul coadă de rândunică", enPassant: "En passant",
        endgame: "Final", exposedKing: "Rege expus", fork: "Furculiță", hangingPiece: "Piesă neapărată",
        hookMate: "Matul cârlig", interference: "Interceptare", intermezzo: "Mutare intermediară",
        kingsideAttack: "Atac pe flancul regelui", knightEndgame: "Final de cai", long: "Problemă lungă",
        mate: "Mat", mateIn1: "Mat într-o mutare", mateIn2: "Mat în 2", mateIn3: "Mat în 3",
        mateIn4: "Mat în 4", mateIn5: "Mat în 5+", middlegame: "Joc de mijloc", oneMove: "O singură mutare",
        opening: "Deschidere", pawnEndgame: "Final de pioni", pin: "Legătură", promotion: "Transformare",
        queenEndgame: "Final de dame", queenRookEndgame: "Final de damă și turn",
        queensideAttack: "Atac pe flancul damei", quietMove: "Mutare liniștită", rookEndgame: "Final de turnuri",
        sacrifice: "Sacrificiu", short: "Problemă scurtă", skewer: "Atac în linie", smotheredMate: "Mat înăbușit",
        trappedPiece: "Piesă prinsă", underPromotion: "Subtransformare", veryLong: "Problemă foarte lungă",
        xRayAttack: "Atac prin piesă (raze X)", zugzwang: "Zugzwang",
    },
}

// Themes that describe length or game phase rather than an idea; not shown as skills.
export const META_THEMES = new Set(["short", "long", "veryLong", "oneMove", "middlegame", "opening",
    "endgame", "advantage", "crushing", "mate"])

let current = "en"

export function setLanguage(lang) {
    current = STRINGS[lang] ? lang : "en"
    document.documentElement.lang = current
}

export function getLanguage() {
    return current
}

export function detectLanguage() {
    const nav = (navigator.language || "en").slice(0, 2).toLowerCase()
    return STRINGS[nav] ? nav : "en"
}

export function t(key, vars = {}) {
    let s = STRINGS[current][key] ?? STRINGS.en[key] ?? key
    if (typeof s === "string") {
        s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
    }
    return s
}

export function themeName(theme) {
    return THEMES[current][theme] || THEMES.en[theme] || theme
}
