# RowSix

To add or change a model, a poster, a room design or what stands where: read `public/library/README.md` and nothing else. It is
all plain files in `public/library`; you do not need the code in `public/js` for it. Look at one model that resembles what
you want to make, write the file, then run `node public/library/check.mjs`. Changes show up without a restart.

- The editor writes `public/library/level.json` too. Change only the lines you need, and pull first.
- Only change `public/js` for something a model file cannot do. `level.js` places things, `recipe.js` lists the parts, `editor.js`
  is the editor, `lobby.js` and the room files are the building.
- Never commit `opensubtitles-key.txt` or `.queues-*.json`.
