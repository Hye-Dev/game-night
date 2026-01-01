## Game Night Companion

Game Night helps keep multi-round party tournaments moving. Track scores, manage King-of-the-Hill matchups, and surface quick insights like magic numbers, projected winners, and highlight badges.

## Supported Modes

- **Mario Kart 8 Deluxe – VS Race** (all players, lowest total points wins)
- **Smash Ultimate – Stock 1v1** (KOTH, 8 matches, stock scoring)
- **Ultimate Chicken Horse – Party** (3 party rounds, highest total points wins — max 5 pts per round)
- **Rocket League – Soccar Duel** (new!) Eight 1v1 matches scored by goals; a 10-goal lead ends the set early.

Each mode exposes its own round length, inputs, and configuration fields inside the setup flow.

## Developing Locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) to run matches. The UI auto-refreshes as you edit code.

### Production Build

```bash
npm run build
npm start
```

## Folder Highlights

- `app/` – Next.js App Router entry point and global styles.
- `components/` – UI widgets (score input, leaderboard, overlays, etc.).
- `lib/logic/` – Shared game engine plus individual mode implementations.
- `public/audio/` – Theme music used when triggering celebrations or tiebreakers.

## Contributing

Feel free to open issues or PRs with new modes, balance tweaks, or UI polish. Include screenshots or a short clip when adding brand-new interactions—it helps keep the party hype!
