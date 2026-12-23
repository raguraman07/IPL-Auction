# Local Player Photographs (`assets/players/`)

Store player photographs locally in this folder so no Firebase Storage billing is required.

## Recommended Naming Convention
Use lowercase kebab-case matching the player's name:
- `virat-kohli.jpg`
- `ms-dhoni.png`
- `jasprit-bumrah.webp`

## Referencing in the App
In **Admin Console → Players → Add/Edit Player**, enter the relative path string:
```text
./assets/players/virat-kohli.jpg
```
This string is stored in Firebase Realtime Database at `iplAuction/players/{playerId}/photoUrl`.

If a player has no image path set (or the file is missing), the app automatically falls back to `./assets/default-player.svg`.
