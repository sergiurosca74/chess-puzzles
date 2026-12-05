#!/usr/bin/env python3
"""Build the app's puzzle files from the Lichess puzzle database.

Download https://database.lichess.org/lichess_db_puzzle.csv.zst (CC0), then run:

    pip install zstandard
    python3 tools/build_puzzles.py lichess_db_puzzle.csv.zst

It keeps well-tested, popular puzzles and writes up to PER_BIN (PER_BIN_LOW below
1000) of them for each 100-point rating band to puzzles/bNN.json (NN = rating // 100), plus
puzzles/index.json with the bands and their sizes.

Each puzzle is [id, fen, moves, rating, themes]:
- fen: position before the opponent's move (Lichess format)
- moves: space-separated UCI moves; the first is the opponent's move, then the
  player's and the opponent's replies alternate; the player always moves last
- themes: space-separated Lichess theme tags
"""
import csv, io, json, os, random, sys

PER_BIN = 1000
PER_BIN_LOW = 2000   # more puzzles below 1000, where beginners spend most time
MIN_RATING, MAX_RATING = 300, 3000
MAX_DEVIATION = 85      # rating is well established
MIN_POPULARITY = 80     # players liked it (-100..100)
MIN_PLAYS = 200

# Themes worth keeping (others are dropped to keep the files small).
KEEP_THEMES = set("""
advancedPawn advantage anastasiaMate arabianMate attackingF2F7 attraction backRankMate
bishopEndgame bodenMate capturingDefender castling clearance crushing defensiveMove
deflection discoveredAttack doubleBishopMate doubleCheck dovetailMate enPassant endgame
exposedKing fork hangingPiece hookMate interference intermezzo kingsideAttack knightEndgame
long mate mateIn1 mateIn2 mateIn3 mateIn4 mateIn5 middlegame oneMove opening pawnEndgame pin
promotion queenEndgame queenRookEndgame queensideAttack quietMove rookEndgame sacrifice
short skewer smotheredMate trappedPiece underPromotion veryLong xRayAttack zugzwang
""".split())


def rows(path):
    if path.endswith(".zst"):
        import zstandard
        fh = open(path, "rb")
        stream = zstandard.ZstdDecompressor().stream_reader(fh)
        text = io.TextIOWrapper(stream, encoding="utf-8")
    else:
        text = open(path, encoding="utf-8")
    yield from csv.DictReader(text)


def main():
    src = sys.argv[1]
    out = os.path.join(os.path.dirname(__file__), "..", "puzzles")
    os.makedirs(out, exist_ok=True)
    rnd = random.Random(20261205)
    bins, seen = {}, {}
    for r in rows(src):
        rating = int(r["Rating"])
        if not (MIN_RATING <= rating < MAX_RATING):
            continue
        if int(r["RatingDeviation"]) > MAX_DEVIATION or int(r["Popularity"]) < MIN_POPULARITY \
                or int(r["NbPlays"]) < MIN_PLAYS:
            continue
        themes = " ".join(t for t in r["Themes"].split() if t in KEEP_THEMES)
        item = [r["PuzzleId"], r["FEN"], r["Moves"], rating, themes]
        b = rating // 100
        # reservoir sampling: a uniform random sample of each band
        n = seen[b] = seen.get(b, 0) + 1
        lst = bins.setdefault(b, [])
        cap = PER_BIN_LOW if b < 10 else PER_BIN
        if len(lst) < cap:
            lst.append(item)
        else:
            j = rnd.randrange(n)
            if j < cap:
                lst[j] = item
    index = []
    for b in sorted(bins):
        lst = sorted(bins[b], key=lambda p: p[3])
        with open(os.path.join(out, f"b{b:02d}.json"), "w") as f:
            json.dump(lst, f, separators=(",", ":"))
        index.append({"bin": b, "count": len(lst), "available": seen[b]})
        print(f"{b*100}-{b*100+99}: {len(lst)} of {seen[b]}")
    with open(os.path.join(out, "index.json"), "w") as f:
        json.dump({"version": 1, "bins": index}, f, separators=(",", ":"))


if __name__ == "__main__":
    main()
