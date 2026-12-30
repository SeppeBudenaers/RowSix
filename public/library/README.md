# The library: everything you can place in RowSix

Every model, picture and room is a small file in this folder. Add or change one and it shows up in every open cinema within
two seconds, without a restart. The level editor (`Open level editor.bat`, or L in the cinema on the PC it runs on) uses the
same files. After a change by hand, check it: `node public/library/check.mjs`.

| Where | What |
| --- | --- |
| `pictures/` | Posters and other pictures: SVG (best), PNG, JPG or WebP |
| `models/` | Things to place: `.json` recipes, or `.glb` from Blender or the internet |
| `designs/` | Ready-made rooms for Room 5, listed under Rooms in the editor |
| `level.json` | What stands where, and the size and materials of Room 5 |

File names use a-z, 0-9 and `-`.

## Posters
Make an SVG of 740 x 1090 (any size in that shape works). Text may use the cinema's own fonts: `Urbanist` (400 to 900),
`Limelight`, `Yellowtail`, `Michroma`. A designer can also turn text into outlines. Put pictures inside the SVG file itself;
links to other files do not load. Save over an existing file to change that poster everywhere.

## level.json
One thing per line:

    {"id": "my-sofa", "model": "sofa", "zone": "studio", "at": [2, 0, -8], "turn": [0, 180, 0], "size": [1, 1, 1], "set": {"n": 4, "cloth": "1f5a4c"}}

- `zone`: `lobby`, `imax`, `palace`, `starship`, `drivein`, or `studio` (Room 5).
- `at`: metres in that room, `[x, height, z]`. In a hall you come in at z 0 and the screen is at minus z. The lobby is 36 wide
  (x -18 to 18), the glass front is at z 9 and the candy shop at z -9.
- `turn`: degrees. The front of a model looks at plus z, so seats that face a screen have `[0, 180, 0]`. A thing on the left
  wall has 90, on the right wall -90, on the back wall 0.
- Wall models: `at` is the middle of the thing, on the wall. Ceiling models: `at` is where they hang. Floor models: the foot.
- `size` is a factor. `set` changes the options of the model. `name`, `lock` and `gone` (hidden) are optional.
- Lines that start with `fixed-` move or hide (`"gone": true`) something that belongs to the building; `model` is `""`. Without a
  line it is where it was. In the halls: `fixed-imax-row-a-left` (rows a to l, `left` or `right`), `fixed-imax-speaker-1-left`,
  `fixed-imax-letters-left`, `fixed-imax-railing-left`; `fixed-palace-row-a-left` (a to h), `fixed-palace-niche-1-left`,
  `fixed-palace-box-low-left`, `fixed-palace-chandelier`; `fixed-starship-row-a-left` (a to h), `-helm`, `-chart`, `-phone`,
  `-robot`, `-eye`, `-screen-1` to `10`; `fixed-drivein-car-1` to `12`, `-snack-bar`, `-sign`. The exit signs: `fixed-imax-exit`,
  `fixed-palace-exit` and `fixed-drivein-exit`.
- The candy shop and other things to use in the lobby: `fixed-popcorn-machine`, `fixed-popcorn` (its counter), `fixed-pick-and-mix`,
  `fixed-sweets`, `fixed-fridge`, `fixed-soda`, `fixed-nachos`, `fixed-shake`, `fixed-menu`, `fixed-word-crunchy`, `fixed-word-ice-cold`,
  `fixed-ticket-counter` and `fixed-bucket` (the stand with the sandworm).
- A parking place at Starlite, `fixed-drivein-car-1` to `12` (1 to 4 in front, 9 to 12 at the back), takes the models that may stand
  there: `"set": {"models": "comet,minnow"}`, out of `comet` (convertible), `hauler` (truck), `ranger` (family wagon), `roadie` (van),
  `minnow` (sports car) and `empty` (no car). Every morning it draws one of them, the same for everybody. `at` and `turn` are always
  needed: x is -9.75, -3.25, 3.25 or 9.75, z is -13, -21 or -29, and they do not turn.
- The lobby itself: `fixed-wall-imax-left`, `-right` and `-top` (also `palace`, `starship`, `drivein`), `fixed-column-1` to `4`, `fixed-shop-side-left`,
  `fixed-shop-front-left` (and `-right`), `fixed-shop-sign`, `fixed-ticket-wall`, `fixed-banner`, `fixed-belt-imax-left`, `fixed-cove-left`, `fixed-glass-front`,
  `fixed-floor-hall`, `fixed-floor-doors`, `fixed-ceiling`, `fixed-low-ceiling`, `fixed-beams`. You cannot walk out of the building where a wall is gone.
- **A copy** of something from the building has its own id and the name of the original as `model`, in any room:
  `{"id": "bar-popcorn", "model": "fixed-popcorn", "zone": "imax", "at": [0, 0, -2], "turn": [0, 90, 0]}`. Counters give snacks, sofas and rows have
  seats, and Gus comes out of every copy at once. A copied parking place takes `models` too, may turn, and has its own car. Only the shark route, the
  screen that comes down and the 1955 things cannot be copied.
- The shells of the halls: `fixed-imax-wall-left`, `-right`, `-back`, `-screen`, `-ceiling`, `-stands`, `-masking`; `fixed-palace-` with the same walls,
  `-ceiling`, `-floor`, `-stage`, `-stage-arch`, `-column-left`, `-footlights`, `-valance`, `-pilaster-1-left` to `5`; `fixed-starship-` walls, `-ceiling`, `-floor`,
  `-rib-1` to `6`, `-panels-1-left` to `5`; `fixed-drivein-wall-back`, `-fence-left`, `-right`, `-back`, `-screen-tower`, `-neon-lines`, `-lines`, `-asphalt`, `-grass`.
  Hiding a floor does not change where you walk.
- The easter eggs too: `fixed-closet` (Gus), `fixed-phone`, `fixed-shelf`, `fixed-roll` (the screen that comes down), `fixed-shark-1` to `16` (its route),
  `fixed-starship-ducks`, `fixed-drivein-overtime-1` to `4` (where the time machine can stand), `fixed-drivein-slime-1` to `14`,
  `fixed-drivein-clock-tower`, `-banner-1955` and `-pennants`.

### Walls, floors and stairs
What the Build tab draws is in `level.json` too, in every room:

    {"id": "bar-wall", "model": "drawn-wall", "zone": "lobby", "at": [-12, 0, 4], "turn": [0, 0, 0], "set": {"l": 6, "h": 3, "stuff": "damask", "color": "7a1f2b", "stuff2": "slats", "color2": "7a4c2c", "holes": "door:3:0.95:2.1 window:1:1.4:1.2:0.9"}}
    {"id": "bar-floor", "model": "drawn-floor", "zone": "lobby", "at": [-12, 3, 1.5], "turn": [0, 0, 0], "set": {"w": 6.16, "d": 5.16, "h": 0.2}}
    {"id": "bar-stairs", "model": "stairs", "zone": "lobby", "at": [-14, 0, 4.25], "turn": [0, 0, 0], "set": {"h": 3.2}}

- `drawn-wall`: `at` is the middle of its foot, `l` the length between the corners. `stuff` is the side that looks at plus z, `stuff2` the back.
  `holes`: `kind:place:width:height:above the floor`, where place is measured from the left end when you look at the front; kinds are `door`,
  `window` and `opening`. They may not overlap and stay 3 cm below the top. Walls that meet share the same corner point.
- `drawn-floor`: `at` is the middle of its underside. For another shape than `w` by `d`, `shape` lists the corners around the middle: `-2:-1,2:-1,0:2`.
  A room has one of 0.02 thick on the ground and one of 0.2 on top of its walls; that ceiling is the floor of the next level.
- `stairs`: `at` is the front of the first step, they climb towards minus z. If `h` ends at the top of a drawn floor, that floor opens by itself.
  Without a floor around the top: `"guard": false`.

- Anything of the building can be made of something else: `"set": {"m1": "wood:4a2413", "m2": "paint:20243a:.4"}` on its `fixed-` line (or on a copy). The parts are numbered
  in the order in which the editor shows them under Materials; the materials are those at the end of this page.
- In front of the lobby: `fixed-outside-car-1` to `11`, `fixed-outside-tree-1` to `5`, `fixed-outside-lamp-1` to `4`. Such a car takes `models` like a place at Starlite, and also
  `plain`. All cars take `color`: `"set": {"models": "comet,plain", "color": "22aa66"}`. The sign near the doors is `fixed-invite`.
- The film screen of a hall: `{"id": "screen-imax", "model": "screen", "zone": "imax", "at": [0, 0, 0], "turn": [0, 0, 0], "set": {"w": 14, "y": 1.5, "out": 3}}`: its width, the height
  of its middle, and how far it hangs from the wall. Also `screen-palace`, `screen-starship`, `screen-drivein`.

### Your own Easter eggs
"When this happens, do that" is one line in `level.json` too (the Eggs tab in the editor). Things are named by their id and stand in the same room:

    {"id": "egg-chair", "model": "rule", "zone": "lobby", "at": [0, 0, 0], "turn": [0, 0, 0], "name": "Chair with hiccups", "set": {"in1": "press:then:0:1:1.5:my-chair:Tickle it", "rest": 5, "do1": "hop:0:2:my-chair:0.4", "do2": "sound:0:0:giggle", "do3": "say:2:0:Hihihi!"}}

- `in1` to `in6` are the inputs: `kind:join:within:people:leeway:...`. `within`: seconds since the step before, 0 is no limit. `people`: how many must do it.
  `leeway`: how many seconds apart still counts as together. `join`: `then` (a new step), `with` (together with the one before, by somebody else) or
  `also` (together, the same person may). Then what it needs:
  `press:then:0:1:1.5:thing:What F says`, `code:then:0:1:1.5:thing:4821` (thing: `fixed-phone` in the lobby, `fixed-starship-phone` with 4 numbers, or a `keypad`),
  `keys:then:0:1:1.5:thing or nothing:arrowup arrowup b a` (`g+h` is held down together), `sit:then:0:1:1.5:thing`, `near:then:0:1:1.5:thing:metres`,
  `hold:then:0:1:1.5:popcorn` (soda shake nachos sweets worm), `say:then:0:1:1.5:word, other word`. Only alone: `time:then:0:1:1.5:minutes`, `after:then:0:1:1.5:id of an egg`.
- `chain`: `row` or `any` (order), `all` or `one` (who may help), `start` or `stay` (after a mistake): `"row:all:start"`. `good` and `wrong`: what you notice after a right
  step or a mistake, `sound:1 for light:text`. `rest`: seconds before it works again. `off`: true turns it off. An older egg with `when` still works.
- The code on the matrix phone, then two people who press together within 1.5 seconds: `"in1": "code:then:0:1:1.5:fixed-phone:4821", "in2":
  "press:then:60:1:1.5:red-button:Press", "in3": "press:with:0:1:1.5:blue-button:Press"`.
- `do1` to `do8`: `what:start:seconds:...`, where start is how many seconds after the beginning.
  With a thing: `hop:0:2:thing:height`, `spin:0:3:thing:turns`, `shake:0:2:thing:cm`, `move:0:8:thing:x:up:z:degrees` (slides there and comes back),
  `size:0:6:thing:times`, `hide:0:10:thing`, `show:0:15:thing` (such a thing is hidden until then; do not give it `gone`).
  `fly:0:0:planet-sugar` flies Deck Nine to a planet of your own, or to one of its own seven stops (`0` Ringside to `6` Bathtub).
  For the room: `sound:0:0:boom`, `say:0:0:Text`, `dark:0:6:percent of light left`, `corn:0:5` (popcorn rain), `go:0:0:palace` (takes whoever did it there).
- Sounds: bell chime ring coin award pop gulp quack giggle moan fright bot cheer clap creak door stone whoosh splash thud snap boom thunder power warp alarm horn.
- Everything goes back by itself, except that the ship stays where it flew.

### Planets and skies
Also lines in `level.json` (the Sky tab in the editor). What you leave out is as it always was; every setting with its limits is in `public/js/heavens.js`.

    {"id": "planet-sugar", "model": "planet", "zone": "starship", "at": [0, 0, 0], "turn": [0, 0, 0], "name": "Sugar Rush", "set": {"kind": "swirl", "c1": "ff5aa8", "c2": "fff2f8", "c3": "6ad8e8", "moons": 3, "float": "out:12:popcorn-box,disco-ball", "round": false, "code": "4242"}}
    {"id": "sky-drivein", "model": "sky", "zone": "drivein", "at": [0, 0, 0], "turn": [0, 0, 0], "set": {"top": "1a1c3c", "glow": "e0704a", "stars": 0.4, "body": "planet-sugar", "size": 5}}

- A planet: `kind` is `gas` `rock` `ocean` `ice` `lava` `sun` `swirl` or `picture:file.png`. `c1` `c2` `c3` colours (sea, land and beach for `ocean`), `size`, `x`, `y`,
  `ring` and `ringc`, `moons` (0 to 4) and `moonc`, `air` (glow), `cloud`, `lights` (cities at night), `sky` (mist), `stars`, `line` (text under the name).
  `round: false` keeps it off the star chart, `code` is for the star phone. `float`: `out` (outside the windows) or `in`, how many, which models. The id has at most 25 letters.
- `{"id": "stops", "model": "stops", "zone": "starship", ..., "set": {"off": "1,4"}}` skips stops of the ship itself on the star chart.
- On the ground: zone `surface`, 40 by 50 m, screen at `z` -44, reached with the lift on Deck Nine. How it looks follows from the planet by itself. Every planet except a `sun` has one, and so do
  the stops `1` `2` `4` `5`. Add `"where": "planet-sugar"` (or `"stop-2"`) next to `zone` for something that stands on that planet only; without it, or with `"*"`, it stands on all of them.
- A sky: only `sky-drivein` and `sky-lobby`. `top`, `glow` (horizon), `stars`, `clouds`, `cloudc`, `body` (`moon` `sun` `none` or a planet), `bodyc`, `size`, `round` and
  `high` (where it hangs, in degrees), `aurora`, `auroc`, `shoot` (shooting stars), `light` and `lightc` (on the ground), `picture` (all around, twice as wide as high).

`room` holds the size of Room 5 (`w`, `d`, `h`), the screen (`screen` is its width, `up` its height above the floor), the
materials and the light. While the editor is open, let the editor write this file.

## A model
`models/round-stool.json`:

    {
      "name": "Round stool", "group": "Seats", "on": "floor",
      "options": {
        "cloth": {"name": "Cloth", "is": "8c0f1c"},
        "h": {"name": "Height (m)", "is": 0.45, "min": 0.3, "max": 0.8, "step": 0.01}
      },
      "parts": [
        ["cyl", "metal:b98235:.3", 0.02, 0.02, "h-.08", 0, 0, 0],
        ["cushion", "velvet:$cloth", 0.4, 0.08, 0.4, 0, "h-.04", 0, {"round": 0.03}],
        ["seat", 0, "h-.51", 0],
        ["solid", 0.4, "h", 0.4, 0, 0, 0]
      ]
    }

`on` is `floor`, `wall` or `ceiling`. Options become controls in the editor: a six-digit colour, a number with `min`, `max` and
`step`, `true` or `false`, a text, or `pick` with a list (and `names` for how they read). An option called `picture` chooses a
picture. Use an option as `$cloth` in a text, and by its name in a sum: `"w/2-.1"`, `"sin(i*30)*r"`. Sums know
`+ - * / %`, `sin`, `cos` (degrees), `floor`, `<`, `>` and `==`. Inside `{}` a sum starts with `=`: `{"glow": "=light"}`.

Sizes are metres. x is right, y up, z to the front. Anything in `{}` may be left out.

| Part | Numbers after it | In `{}` |
| --- | --- | --- |
| `box` | material, width, height, depth, x, y, z (y is the underside) | `round`, `turn` |
| `cyl` | material, radius on top, radius below, height, x, y, z (y is the underside) | `sides`, `turn` |
| `ball` | material, radius, x, y, z | `squash: [1, .5, 1]`, `turn` |
| `cushion` | material, width, height, depth, x, y, z (the middle) | `round`, `puff`, `turn` |
| `ring` | material, large radius, thickness, x, y, z (stands upright) | `arc`, `squash`, `turn` |
| `lathe` | material, `[[radius, height], ...]`, x, y, z: a shape turned around, such as a vase | `smooth`, `turn` |
| `tube` | material, thickness, `[[x, y, z], ...]`: a smooth bent bar | `closed` |
| `slab` | material, depth, `[[x, y], ...]`, x, y, z: a flat outline made thick | `bevel`, `smooth`, `turn` |
| `picture` | file, width, height, x, y, z (the middle) | `glow`, `fit: "contain"`, `turn` |
| `text` | words, width, height, x, y, z (the middle); `\|` starts a new line | `font`: `plain` `cinema` `script` `space`, `color`, `glow`, `bg`, `turn` |
| `lamp` | colour, power, x, y, z | `to: [x, y, z]`, `cone: [inner, outer]`, `reach`, `stay` (burns during the film) |
| `halo` | colour, size, x, y, z: a soft glow | `strength` |
| `chair` | `modern`, `velvet` or `pod`, material, x, y, z: a cinema seat, 0.7 m apart | `arms` |
| `seat` | x, y, z: a place to sit; 0 is a normal chair height | `turn` |
| `wall`, `plate` | what `drawn-wall` and `drawn-floor` are made of | |
| `dial` | x, y, z: twelve keys and a display, for a code (0.14 x 0.27) | `turn` |
| `solid` | width, height, depth, x, y, z: you bump into it | |
| `floor` | width, height, depth, x, y, z: you can stand on top | |
| `repeat` | how often, a name for the counter (from 0), `[parts]` | |
| `let` | a name, a sum, `[parts]` that can use it | |
| `if` | a sum, `[parts]`, `[other parts]` | |
| `spin` | degrees per second, `[parts]` | |

`turn` is `[x, y, z]` in degrees, around the middle of the part.

Materials: `kind:colour`, sometimes with a number. `paint` `gloss` `matte` `metal` (`metal:9a9da3:.3`, lower is shinier) `glass`
`wood` `slats` `velvet` `upholstery` `leather` `fabric` `damask` `carpet` (`carpet:colour:speckles`) `plaster` `concrete` `tile`
`hull` `grass`, and `glow` (`glow:ffd9a8:5`, the number is how bright).

How it should look: curved bodies, no parts that stick through each other, and lines that meet exactly. Parts that touch
should be at least 1 mm apart or sit clearly inside each other, otherwise they flicker. One room can have 128
lamps; the lobby has about 80.
