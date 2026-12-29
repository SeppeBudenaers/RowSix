# RowSix

A cinema you can walk around in, in your browser. Four themed rooms, YouTube or your own
films on the screen, and seats for your friends.

## Start

You need Python 3.10 or newer and an internet connection. Nothing to install.

- **Just you:** double-click `Open RowSix.bat`, or run `python server.py --open`.
- **With friends on your network:** double-click `Open RowSix for friends.bat`, or run
  `python server.py --lan --open`. Press Esc and choose *Invite friends* for the link.
- **With friends anywhere:** double-click `Open RowSix online.bat`, or run
  `python server.py --online --open`. The window prints a link, and *Invite friends* shows it too.

The online link runs through a free Cloudflare tunnel, for which `cloudflared.exe` has to be in
the `tools` folder. Without it RowSix falls back to localhost.run, which is very slow. It works
while that window is open and your computer is awake, and it is a new link each time. Anyone who has it can walk in, so only share it with people you know.
Add `?party=some-name` to the address for a separate cinema with its own programme.

## Keys

| Key | Does |
| --- | --- |
| W A S D | walk (the same positions work on AZERTY) |
| Shift, Space | run, jump |
| F | use, sit down, stand up, pick up something you threw |
| Esc | your tablet: YouTube, Movies, Queue, Character, Invite, Settings |
| R | the queue: pause, skip, volume |
| Click | throw what you hold; keep the button down to throw harder |
| Right click | toss a handful of popcorn |
| E | eat or drink, until it is empty; F at the bar fills it up |
| X | put away what you hold |
| T | chat |
| 1 to 6 | react |
| Mouse wheel | zoom |
| C | free the mouse to click the YouTube player, for instance to skip an ad; C again to go back |

## Rooms

The foyer borrows from Kinepolis Hasselt: glass front, navy ticket wall, candy shop. The
posters beside each door show what is on in that room and what is next. The other posters are for
films that will never come out. There is a small museum of film props, and a popcorn bucket
shaped like a sandworm. Typing "chicken jockey" in the chat has consequences.

- **IMAX**: steep stadium rows, a 21 metre screen and blue light along the stairs
- **The Palace**: golden age velvet, gilding and curtains that open for the film
- **Deck Nine**: a starship with a button you should not press. The star chart picks one of six
  places to jump to, and everybody aboard travels along
- **Starlite**: a fifties drive-in; pick a car

The show starts when the first person sits down. A film pauses when its room empties
and resumes when somebody walks back in.

## The queue

Everyone in a room shares one queue. Press Esc, open YouTube on the tablet and scroll, search or
paste a link; *Like this film* starts from what is on screen. Watch a preview on the tablet, then
add it to the queue, play it next, or play it now for everyone.

The timeline in Home and Queue moves the film for everyone in the room: drag it, or select it and
press the arrow keys for 5 seconds, with Shift for 1 second.
A small picture shows what is on at that moment.
Added videos play after the current one, in the order people added them, and before the rest
of the programme. Anyone in the room can move a video up, remove it or skip to it. A link to a
video inside a playlist adds just that video; a link to the playlist itself adds all of it.

## Your character

Press Esc and open Character to pick an outfit, hair, a face, a hat and glasses. Friends see the
change right away, and RowSix remembers it in your browser. An outfit brings its own hat and
glasses, which you can swap afterwards. Tall hats come off when you sit down, so the row behind
you can see the film.

## Films from your own computer

Anyone in a room can press Esc, open Movies and choose one or more films, or drop them on
the window. It joins the queue like any other video.

- Browsers play `.mp4` with H.264 video and AAC sound best. `.webm` and many `.mkv` files work
  too. RowSix checks the file first; HandBrake can convert one that does not play.
- Watching starts after a few seconds of film are in, or about 25 when it comes in slowly; the rest
  follows while you watch, from wherever you skip to. If it catches up with the upload, the
  film waits and goes on by itself. Whoever shares it keeps the page open until it is all in.
- After a skip or a pause everybody goes on together, once the new place has loaded for all in the
  room. Somebody whose connection hangs holds up the rest for ten seconds at most.
- The film goes to the computer that runs RowSix, and from there to every viewer. That computer's
  upload speed is the limit: a 5 Mbit/s film for four friends needs about 20 Mbit/s.
- Files stay in the temporary folder and are deleted ten minutes after they leave the queue, and
  when RowSix closes or next starts. The limits are 20 GB per film and 8 films per party.
- Only share films you are allowed to show.

## Good to know

- Public and unlisted playlists open, up to 200 videos. So do YouTube mixes, about 25 videos
  at a time. Private lists, such as Watch later, do not.
- Pausing shows a film-break slide and brings the lights up.
- The picture lowers its resolution by itself on slower computers. *Lighter graphics* in the
  Esc menu goes further and turns off reflections and soft shadows.
- Some owners do not allow their videos outside YouTube. RowSix skips those.
- The light in the room follows the picture of a shared film. For YouTube it follows still
  images, because browsers do not let a page read those pixels.
- Starting programmes are set in `PROGRAMMES` at the top of `server.py`.

## Files

`server.py` serves the page and keeps everyone in sync. In `public/js`: `main.js` ties it
together, `lobby.js`, `rooms.js` and `starship.js` build the spaces, `kit.js` has the shapes and materials they share,
`posters.js` draws the posters, `museum.js` the glass cases, `beam.js` is the projector light,
`show.js` the screen, `films.js` films from your own computer, `lamps.js` the lighting, `post.js` glow and reflections,
`items.js` everything you can throw, `people.js` the visitors, `looks.js` their outfits, `character.js` the Character app, `audio.js` the sound effects.
