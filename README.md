# Chess Puzzles

Chess puzzles for the whole family, on phones and in the browser. It starts easy
(mate in one, grabbing a free piece) and gets harder as each player improves.

- A puzzle rating for every player, and puzzles chosen to match it
- Six levels to reach: Pawn, Knight, Bishop, Rook, Queen, King
- Hints, solutions, streaks, a daily goal, and review of missed puzzles
- Progress page: rating history, levels, strongest and weakest puzzle themes
- Family accounts: log in with a family code, your name and a 4-digit PIN; progress is
  saved online and continues on any device; a family board shows everyone's level
- Several players on one device (online players need their PIN to switch), backup and restore
- English and Romanian
- Works offline and can be added to the home screen; progress is uploaded when back online

Coming next: family tournaments. See [docs/PLAN.md](docs/PLAN.md).

## Running it

It is a static site: open it through any web server, for example GitHub Pages
(Settings → Pages → deploy from the `main` branch). Opening `index.html` directly
from disk does not work, because browsers block loading modules and puzzle files that way.

## Online accounts (Firebase)

Accounts and sync use a free Firebase project (Authentication with Email/Password, and
Firestore). Put the project's web config in `js/firebase-config.js` and publish the rules
from `firestore.rules` in the Firebase console (Firestore Database → Rules). With no
config, the app works on each device only.

To test against the local Firebase emulator (needs Java), open the app on `localhost`
with `?emulator` in the address, while running:

```bash
npx firebase-tools emulators:start --only auth,firestore --project demo-chess-puzzles
```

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
- Online accounts: [Firebase JavaScript SDK](https://github.com/firebase/firebase-js-sdk), Apache 2.0
  (bundled in `vendor/firebase`, rebuild with `tools/build_firebase.sh`)
- Chess rules: [chess.js](https://github.com/jhlywa/chess.js), BSD 2-Clause (`vendor/chess.js/LICENSE`)
