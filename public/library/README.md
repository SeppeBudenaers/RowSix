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
- The easter eggs too: `fixed-closet` (Gus), `fixed-phone`, `fixed-shelf`, `fixed-roll` (the screen that comes down), `fixed-shark-1` to `16` (its route),
  `fixed-starship-ducks`, `fixed-drivein-overtime-1` to `4` (where the time machine can stand), `fixed-drivein-slime-1` to `14`,
  `fixed-drivein-clock-tower`, `-banner-1955` and `-pennants`.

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
| `solid` | width, height, depth, x, y, z: you bump into it | |
| `floor` | width, height, depth, x, y, z: you can stand on top | |
| `repeat` | how often, a name for the counter (from 0), `[parts]` | |
| `if` | a sum, `[parts]`, `[other parts]` | |
| `spin` | degrees per second, `[parts]` | |

`turn` is `[x, y, z]` in degrees, around the middle of the part.

Materials: `kind:colour`, sometimes with a number. `paint` `gloss` `matte` `metal` (`metal:9a9da3:.3`, lower is shinier) `glass`
`wood` `slats` `velvet` `upholstery` `leather` `fabric` `damask` `carpet` (`carpet:colour:speckles`) `plaster` `concrete` `tile`
`hull` `grass`, and `glow` (`glow:ffd9a8:5`, the number is how bright).

How it should look: curved bodies, no parts that stick through each other, and lines that meet exactly. Parts that touch
should be at least 1 mm apart or sit clearly inside each other, otherwise they flicker. One room can have 128
lamps; the lobby has about 80.
