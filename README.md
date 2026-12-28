# RowSix

A cinema you can walk around in, in your browser. Four themed rooms, any YouTube
playlist on the screen, and seats for your friends.

## Start

You need Python 3.10 or newer and an internet connection. Nothing to install.

- **Just you:** double-click `Open RowSix.bat`, or run `python server.py --open`.
- **With friends on your network:** double-click `Open RowSix for friends.bat`, or run
  `python server.py --lan --open`. Press Esc and choose *Invite friends* for the link.
- **With friends anywhere:** double-click `Open RowSix online.bat`, or run
  `python server.py --online --open`. The window prints a link, and *Invite friends* shows it too.

The online link runs through a free Cloudflare tunnel, for which `cloudflared.exe` has to be in
the `tools` folder. Without it RowSix falls back to localhost.run, which is very slow. It works while that window is open and your computer is awake, and
it is a new link each time. Anyone who has it can walk in, so only share it with people you know.
Add `?party=some-name` to the address for a separate cinema with its own programme.

## Keys

| Key | Does |
| --- | --- |
| W A S D | walk (the same positions work on AZERTY) |
| Shift, Space | run, jump |
| F | use, sit down, stand up, pick up something you threw |
| R | remote: playlist, pause, skip, volume |
| Click | throw what you hold: popcorn, drink, nachos, sweets or milkshake |
| Right click | toss a handful of popcorn |
| E | eat or drink |
| T | chat |
| 1 to 6 | react |
| Mouse wheel | zoom |
| C | free the mouse to click the YouTube player, for instance to skip an ad |
| Esc | menu |

## Rooms

The foyer borrows from Kinepolis Hasselt: glass front, navy ticket wall, candy shop.

- **IMAX**: steep stadium rows, a 21 metre screen and blue light along the stairs
- **The Palace**: golden age velvet, gilding and curtains that open for the film
- **Deck Nine**: a starship with a button you should not press
- **Starlite**: a fifties drive-in; pick a car

The show starts when the first person sits down. A film pauses when its room empties
and resumes when somebody walks back in.

## Good to know

- Public and unlisted playlists open, up to 200 videos. So do YouTube mixes, about 25 videos
  at a time. Private lists, such as Watch later, do not.
- Pausing shows a film-break slide and brings the lights up.
- The picture lowers its resolution by itself on slower computers. *Lighter graphics* in the
  Esc menu goes further and turns off reflections and soft shadows.
- Some owners do not allow their videos outside YouTube. RowSix skips those.
- The light in the room follows still images of the film, because browsers do not let a
  page read the pixels of a YouTube video.
- Starting programmes are set in `PROGRAMMES` at the top of `server.py`.

## Files

`server.py` serves the page and keeps everyone in sync. In `public/js`: `main.js` ties it
together, `lobby.js` and `rooms.js` build the spaces, `beam.js` is the projector light,
`show.js` the YouTube screen, `lamps.js` the lighting, `post.js` glow and reflections,
`items.js` everything you can throw, `people.js` the visitors, `audio.js` the sound effects.
