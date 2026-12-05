# Chess Puzzles

Chess puzzles for the whole family, on phones and in the browser. It starts easy
(mate in one, grabbing a free piece) and gets harder as each player improves.

- A puzzle rating for every player, and puzzles chosen to match it
- Six levels to reach: Pawn, Knight, Bishop, Rook, Queen, King
- Hints, solutions, streaks, a daily goal, and review of missed puzzles
- Progress page: rating history, levels, strongest and weakest puzzle themes
- Several players on one device, with backup and restore
- English and Romanian
- Works offline and can be added to the home screen

Coming next: online accounts with progress sync and a family leaderboard, then
family tournaments. See [docs/PLAN.md](docs/PLAN.md).

## Running it

It is a static site: open it through any web server, for example GitHub Pages
(Settings → Pages → deploy from the `main` branch). Opening `index.html` directly
from disk does not work, because browsers block loading modules and puzzle files that way.

## Puzzles

About 30,000 puzzles from the [Lichess puzzle database](https://database.lichess.org/#puzzles)
(CC0), stored in `puzzles/` by 100-point rating band. To rebuild them:

```bash
curl -O https://database.lichess.org/lichess_db_puzzle.csv.zst
pip install zstandard
python3 tools/build_puzzles.py lichess_db_puzzle.csv.zst
```

When the puzzle files change, bump `PUZZLES` in `sw.js`; when app files change,
bump `VERSION` there, so installed copies update.

## Credits

- Puzzles: Lichess puzzle database, CC0
- Board: [cm-chessboard](https://github.com/shaack/cm-chessboard), MIT (`vendor/cm-chessboard/LICENSE`)
- Pieces: Wikimedia Commons standard chess pieces, CC BY-SA 3.0
- Chess rules: [chess.js](https://github.com/jhlywa/chess.js), BSD 2-Clause (`vendor/chess.js/LICENSE`)
