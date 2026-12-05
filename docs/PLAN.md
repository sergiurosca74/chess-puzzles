# Plan

A chess puzzle trainer for the family: phone and browser, one player per device,
from a 9-year-old beginner up to strong adult players.

## Decisions

- Static web app (HTML, CSS, JavaScript modules, no build step), hosted on GitHub Pages,
  installable on the home screen and usable offline.
- Puzzles: the Lichess puzzle database (CC0), filtered to well-tested popular puzzles,
  split into 100-point rating bands (`tools/build_puzzles.py`).
- Board: cm-chessboard (MIT) with the Wikimedia pieces (CC BY-SA 3.0); rules: chess.js (BSD).
- Languages: English and Romanian (`js/i18n.js`).
- Each player has a puzzle rating (Elo-style). Puzzles are chosen near the rating
  (difficulty setting: easier / normal / harder).
- Six levels: Pawn, Knight, Bishop, Rook, Queen, King (at rating 0, 600, 900, 1200, 1500, 1900).
  A level, once reached, is kept.
- A wrong move is a miss: the puzzle ends and the player goes on to a new one
  (in training they may first look at the solution). Missed puzzles come back for review
  after 1, 3 and 7 days.
- Hints: first the piece to move, then the move itself. A puzzle solved with a hint gives no rating points.
- Online accounts and sync: Firebase (free plan; it does not pause when unused, unlike Supabase's).
  Login with family code, name and 4-digit PIN.

## Build order

1. Board and solving a puzzle — done
2. Puzzle files from the Lichess database — done
3. Rating, puzzle choice, levels, streaks, daily goal, review of missed puzzles — done
4. English/Romanian, phone layout, install and offline support — done
5. Firebase: family login, progress sync between devices, family leaderboard
6. Tournaments

## Tournaments (step 6)

- Any family member creates a tournament: name, start date and time, and a length
  from a few minutes up to 7 days (set in minutes, hours or days). Then invites players.
- Each player's difficulty is fixed at their own rating when the tournament starts,
  and never goes lower: missing puzzles on purpose does not make them easier.
- Each player gets a fixed sequence of puzzles chosen when the tournament starts.
  Reloading or abandoning a puzzle counts as a miss.
- A wrong move is a miss and the player gets the next puzzle right away.
- Score: 1 point per solved puzzle. Ties go to the better accuracy.
- No daily limit and no timer per puzzle.
- Tournament puzzles do not change the normal training rating.
- Board: countdown before the start, live ranking, final standings with medals.
- Online rules stop players writing to someone else's score or scoring outside the tournament time.
  Puzzles are checked on the player's device, so a determined cheater (e.g. using an engine)
  cannot be stopped completely; for a family that is acceptable.
