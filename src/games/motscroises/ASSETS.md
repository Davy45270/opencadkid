# Crossword: image credits

Every picture of the game is cut, not redrawn, from the asset sheet drawn by Davy45270 for this game
(`OpenCadeKids_Mots_Croises_transparent.png`, sha256
`51cd6a86b6d016185ba3bd7a6560b4a8a58d4e5f65f7fdc74136b32c6d94f96d`). Nothing is drawn by code in their place.

- Licence of these images: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0), attribution
  « Davy45270 ». The code of the game stays under the MIT licence of the repository.
- Pictures: the owl (`motscroises-chouette.webp`), the game logo (`motscroises-logo.webp`), the hint and eraser
  buttons (`motscroises-indice.webp`, `motscroises-gomme.webp`) and 21 word pictures (`motscroises-mot-*.webp`: cat,
  dog, horse, apple, rocket, tree, flower, helmet, chest, snowflake, fir, house, plane, boat, wave, volcano, magnifying
  glass, potion, book, note, ball).
- Cutting table: `decoupe.json` (box `width, height, x, y` on the sheet with a 6 px margin, only the parts lying mostly
  inside the box, so nothing bleeds from a neighbour; alpha under 4 % set to 0; trimmed, fitted in 120/128 of the
  size and centred; then encoded with cwebp).
- Measure: RMSE between each WebP and the same crop before encoding, both flattened on grey: 0.015 to 0.026. A circle
  drawn by code in place of the owl gives 0.26.
- A word without a picture on the sheet is not in the game: its drawing is asked for first.
