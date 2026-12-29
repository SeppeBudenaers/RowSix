# RowSix

A cinema you can walk around in, in your browser. Four themed rooms, YouTube or your own
films on the screen, and seats for your friends.

## Start

You need Python 3.10 or newer and an internet connection. Nothing to install.

- **Just you:** double-click `Open RowSix.bat`, or run `python server.py --open`.
- **With friends on your network:** double-click `Open RowSix for friends.bat`, or run
  `python server.py --lan --open`. Press Esc and choose *Socials* for the link.
- **With friends anywhere:** double-click `Open RowSix online.bat`, or run
  `python server.py --online --open`. The window prints a link, and *Socials* shows it too.

The online link runs through a free Cloudflare tunnel, for which `cloudflared.exe` has to be in
the `tools` folder. Without it RowSix falls back to localhost.run, which is very slow. It works
while that window is open and your computer is awake, and it is a new link each time. Whoever has the link sees the front page; what they get into from there depends on the lobby.

## Lobbies

On the front page you make a private lobby, type the code of one, or walk into an open lobby. Every
lobby is a cinema of its own, with its own people, queues and chat, for up to 24 people.

- **Private:** six letters and numbers, such as `K7QF4M`. The link in *Socials* has the code in it, so whoever
  opens that goes straight there. The code keeps working after everybody left, with the queues, until it has not
  been used for 60 days. Whoever made the lobby is the host; while they are away it is whoever has been there longest.
- **The host** can remove people, and chooses in *Socials* who works the screens: everybody (as it starts), only
  the host, or by vote.
- **Open:** Matinee and Late Show, for anybody. They have no host. Pausing, skipping, moving through the film and changing the
  queue go by vote; going on after a pause does not. Everybody can add films to the end, three waiting at a time, and
  take their own out again. YouTube only, links in the chat are left out, and the poster in the entrance does not interrupt films.
  When the last person leaves, everything starts afresh.
- **Votes:** press Y or N, or use the buttons on the tablet. More than half of the people in the room decide at once. After
  20 seconds those who voted decide, if at least two people and a third of the room said yes. Alone in a room you just do it.
- **Trouble:** *Mute* in *Socials* hides somebody's messages for you alone. In a lobby that votes, *Vote to remove* puts somebody
  out: for 15 minutes in an open lobby. This keeps out the casual pest, not somebody determined with another connection.
- The words in `blocked-words.txt` become stars in open lobbies. Edit the file as you like; it is read again when you save it.

The first time this version starts, the queues from before go into a private lobby. Its code is in the RowSix window.

## Keys

| Key | Does |
| --- | --- |
| W A S D | walk (the same positions work on AZERTY) |
| Shift, Space | run, jump |
| F | use, sit down, stand up, pick up something you threw |
| Esc | your tablet: YouTube, Movies, My list, Queue, Socials, Character, Achievements, Settings, Bugs & ideas |
| Click | throw what you hold; keep the button down to throw harder |
| Right click | toss a handful of popcorn |
| E | eat or drink, until it is empty; F at the bar fills it up |
| X | put away what you hold |
| T or Enter | chat; it stays open until Esc |
| B | shush: a finger to your lips and a "shh" the whole room hears; press it again right away for a louder one |
| 1 to 6 | react (6 is the shush too) |
| Y or N | answer a vote |
| H | hold to honk, when you sit behind the wheel at the drive-in |
| G | ask whoever you look at to take their hat off; they press G to do it or N to refuse |
| V | fill your view with the film; V again to go back |
| Mouse wheel | zoom |
| L | the level editor, only on the PC that RowSix runs on |

With the tablet and the chat closed, the mouse looks around; with one of them open, you have the pointer. Esc closes
them again. After switching windows the view follows the pointer right away, and your first click or key takes hold of
the mouse. To click the YouTube player itself, for instance to skip an ad, press Esc and choose *Click the player*.

## Rooms

The foyer borrows from Kinepolis Hasselt: glass front, navy ticket wall, candy shop. The
posters beside each door show what is on in that room and what is next. The other posters are for
films that will never come out. There is a small museum of film props, and a popcorn bucket
shaped like a sandworm. You can sit on the sofas by the window. Gus from
the night shift lives behind the closet door on the left. The place runs on laughter: every 😂 fills its canister. Typing "chicken jockey" in the chat, spelled however you like, has consequences. There are sixteen secrets in
the building. The Achievements app on the tablet counts what you found and says where the others are, not what they are.
Whoever finds them all gets into a room that is on no map. Your browser remembers them, and the server does too under
your name (not for Guest), so they also survive a new link.

- **IMAX**: steep stadium rows, a 21 metre screen and blue light along the stairs
- **The Palace**: golden age velvet, gilding and curtains that open for the film
- **Deck Nine**: a starship with a button you should not press. The star chart picks one of six
  places to jump to, and everybody aboard travels along
- **Starlite**: a fifties drive-in; pick a car. There are five models, each with its own horn (real recordings, credits in `public/sounds/README.md`)
- **Room 5**: yours. Its size, its materials and everything in it come from the level editor

## Level editor

Double-click `Open level editor.bat`, or press L in a RowSix that runs on your own PC. It works while friends are walking
around: they see every change. Friends themselves cannot edit.

- **Place**: pick a model or a poster on the left and click where it goes. Floors, walls and other things all count.
- **Change**: click a thing. Drag it, use Move, Turn and Size, or type exact numbers on the right, together with its colours,
  number of seats and so on. Shift+click picks several, to line them up or spread them evenly.
- **Snap**: while you move something it lines up with what is near: edges, middles, against each other, and the same distance as
  between its neighbours. Green lines show with what. The Snap button or N turns it off; hold Ctrl to leave it out for a moment.
- **Easter eggs**: they have their own heading in the list on the right, also those that are not there all the time. Move them,
  or hide one to switch it off. The shark and the slime follow a route: pick it as a whole, or point by point. An achievement
  cannot be found while its egg is hidden.
- **Cars**: pick a parking place at Starlite and light up the models that may stand there, or *No car*. Every morning each place
  draws one, the same for everybody; a car somebody sits in stays. *Show another day* lets only you look ahead.
- **Posters**: drop an SVG on the window, or choose *Add your own files*. 3D models work the same way, as .glb.
- **Rooms**: with nothing picked in Room 5, the right side sets its size, screen, walls, floor and light. The Rooms tab has
  ready-made designs to start from.

Hold the right mouse button to look around and fly with W A S D, E and Q for up and down and Shift for faster; let go and you stand still. R turns, F flies to what you picked,
Delete removes, Ctrl+D doubles, Ctrl+Z undoes. Changes are saved right away in `public/library/level.json`. Seat rows,
cars, exit signs and most of the decoration of the four halls can be moved or hidden too. Walls, floors, stairs, screens and doors of the
lobby and those halls are still code and stay where they are.

To add models or posters as files: [public/library/README.md](public/library/README.md).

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
of the programme. Anyone in the room can move a video up, remove it or skip to it, unless the lobby votes or leaves that to the host. A link to a
video inside a playlist adds just that video; a link to the playlist itself adds all of it.

RowSix remembers every queue and where each film was, also after everybody left or RowSix was
closed. Shared films are the exception. *Back to the house programme* in Queue starts afresh. The
queues are kept in `.queues-6066.json` next to `server.py`, and forgotten after 60 days without use.

**Breaks and start times:** in Queue, take a break of 5, 10 or 15 minutes or set a time to start.
The screen counts down, everybody gets a call one minute before, and the film goes on by itself.
If the room is empty by then, it waits for the first person to walk in.

## Friends and your own list

- **Socials** shows who is where and takes you to them: in the closest free seat, or beside them. It also takes you straight to any room, and has the invitation link and all messages.
- **Chat** works without the tablet: messages show in the corner of the screen for half a minute. Press T to answer, and choose whether everybody hears it or only your room. Whoever comes in later can read the last 50 messages that went to everybody; they are forgotten when the last person leaves.
- **party** in the chat, as the whole message, starts a party in the room you are in: arms up, clapping, yelling and popcorn everywhere, while the film goes on. A room can have one every 15 seconds, in the open lobbies one every two minutes.
- **My list** has the YouTube films you saved and what you watched, with *Go on at* to continue where
  you stopped. It stays in your own browser.

## Subtitles

They sit with the controls of the film, in Home and in Queue; everybody picks their own language and size.

- RowSix looks for subtitles for every shared film by itself, on OpenSubtitles.com: first by the file
  itself, which gives subtitles that fit exactly, otherwise by the title in its name. Pick a language
  marked *found online*; *Try another* takes the next one when they do not fit. If it had the wrong
  film in mind, press *Find subtitles* in Movies and type the title.
  This needs a free key, once: run `Add subtitle key.bat` on the computer that runs RowSix. The key
  stays in `opensubtitles-key.txt` there. Without an account signed in, OpenSubtitles gives 5
  subtitle files a day; searching has no limit. Only the title and the fingerprint of the film go there.
- For your own film, choose or drop the `.srt` or `.vtt` file together with it, or use *Add subtitles*
  in Movies. `Film.nl.srt` is listed as Dutch.
- Subtitles from the internet often start at another moment, or drift because they were made for another
  frame rate. The computer that shares the film listens to it for a minute while you watch, and lines
  them up with the voices. If it is not sure, or gets it wrong, press *Line up* there and click the line you
  hear: that fixes it for everybody in the room. A second click, five minutes or more later in the
  film, also takes out the drift.
- For YouTube, the captions the video has itself are listed once it plays.

## Your character

Press Esc and open Character to pick an outfit, hair, a face, a hat and glasses. Friends see the
change right away, and RowSix remembers it in your browser. An outfit brings its own hat and
glasses, which you can swap afterwards. The school uniform comes in four houses: pick yours above
the outfits. Hats stay on when you sit down, so a tall one blocks the
view of whoever sits behind you, and the really tall top hat reaches past the top of the screen. They can ask
you to take it off, which is up to you.

## Bugs and ideas

Anyone can press Esc, open Bugs & ideas and send one. It becomes an issue on GitHub, labelled `bug` or `enhancement`;
the sender needs no account. Issues are public, so a name only goes along when the sender ticks that, bad words become stars
and links are left out. One person can send three in ten minutes, and everybody together forty a day.

This needs a key, once: run `Add GitHub key.bat` on the computer that runs RowSix. The key stays in `github-key.txt` there
and can do nothing but issues of this project. Without a key, or while GitHub is away, reports wait in
`.reports-<port>.json` and go out by themselves later.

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
  when RowSix closes or next starts. The limits are 20 GB per film and 8 films per lobby.
- Only share films you are allowed to show.

### From a magnet link

Anyone in a room can paste one in Movies. The computer that runs RowSix fetches the film. It joins the queue and plays while the rest comes in, with subtitles like any shared film.

- It needs libtorrent, once: run `Add magnet links.bat`. That puts it in `tools/torrent`; delete that folder
  to be rid of it. On a Raspberry Pi: `python3 -m pip install --target tools/torrent libtorrent==2.1.3`.
- Nobody has the film, or it takes too long? Press Cancel, and paste another link.
- Three films come in at a time. Start RowSix with `--no-magnets` to switch magnet links off.
- Only the biggest video file is fetched, with the limits above. A link cannot make RowSix contact your home network. RowSix uses the trackers in the link and the
  public peer network, and does not search for films.
- Others who have the film can see the internet address of this computer. It sends them at most 60 KB a second,
  and nothing once the film is in or taken out of the queue.

## Good to know

- Public and unlisted playlists open, up to 200 videos. So do YouTube mixes, about 25 videos
  at a time. Private lists, such as Watch later, do not.
- Pausing shows a film-break slide and brings the lights up.
- Settings on the tablet shows which graphics card draws RowSix. A chip inside the processor gets a lighter picture.
- Your name, looks and My list stay in your browser, per address. A new link starts empty; `http://localhost:6066` on
  the computer that runs RowSix always stays the same.
- The picture lowers its resolution by itself on slower computers. *Lighter graphics* in the
  Esc menu goes further and turns off reflections and soft shadows.
- Some owners do not allow their videos outside YouTube. RowSix skips those.
- The light in the room follows the picture of a shared film. For YouTube it follows still
  images, because browsers do not let a page read those pixels.
- Starting programmes are set in `PROGRAMMES` at the top of `server.py`.

## Files

`server.py` serves the page and keeps everyone in sync; `lobbies.py` has the codes, votes and word filter. In `public/js`: `main.js` ties it
together, `lobby.js`, `rooms.js` and `starship.js` build the spaces, `kit.js` has the shapes and materials they share,
`grain.js` and `cook.js` make those materials on the spare processor cores while the page loads,
`posters.js` draws the posters beside the doors, `level.js` places everything from `public/library` with `recipe.js` for its parts,
`editor.js` is the level editor, `studio.js` Room 5, `museum.js` the glass cases, `closet.js` the closet door, `garage.js` the cars with `cars.js` as the toolbox that shapes them, `secrets.js` the achievements, `eggs.js` the secrets themselves (spoilers), `bookshelf.js`, `vault.js`, `below.js` and `overtime.js` some of them, `sabers.js` the swords of light, `beam.js` is the projector light,
`show.js` the screen, `films.js` films from your own computer, `lamps.js` the lighting, `post.js` glow and reflections,
`subs.js` subtitles, `lineup.js` lining them up, `subsapp.js` their controls, `chat.js` the messages, `party.js` the party, `lobbies.js` the front page and the votes, `socials.js` and `mylist.js` those two apps,
`items.js` everything you can throw, `people.js` the visitors, `looks.js` their outfits, `character.js` the Character app, `audio.js` the sound effects.
