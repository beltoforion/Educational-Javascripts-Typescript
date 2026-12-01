# Credits

## Bomb casing (3D model)

The transparent casing shown around the gun assembly is based on a third-party model.

| | |
|---|---|
| Title | Little Boy Atomic Bomb |
| Author | NishfuBercel ([@Nishfu](https://sketchfab.com/Nishfu)) |
| Source | <https://sketchfab.com/3d-models/little-boy-atomic-bomb-32c19b1054ad4a5690c71434f6cdc25d> |
| License | [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/) |
| Published on Sketchfab | 2025-08-05 |
| Retrieved | 2026-11-30 |

License as stated by Sketchfab on the day of retrieval (model record
`https://api.sketchfab.com/v3/models/32c19b1054ad4a5690c71434f6cdc25d`):
label "CC Attribution", full name "Creative Commons Attribution", requirements "Author must be credited.
Commercial use is allowed.", license URL `http://creativecommons.org/licenses/by/4.0/`.
The record lists the model as downloadable, with 10,162 faces, 5,092 vertices, one material and four textures.

### Changes made to the model

CC BY 4.0 asks that changes are indicated. In this applet the model is

- reduced to its geometry (positions, normals, triangles); the textures and the material are not used,
- scaled, rotated and moved so that it encloses the gun assembly of the simulation,
- stored as numeric data in `js/casing-mesh.js`,
- drawn semi-transparent in a single dark green, the colour the casing had in the original Unity applet.

### Credit line

Wherever the applet is shown (demo page, article), this line or its translation goes with it:

> Bomb casing: "[Little Boy Atomic Bomb](https://sketchfab.com/3d-models/little-boy-atomic-bomb-32c19b1054ad4a5690c71434f6cdc25d)"
> by [NishfuBercel](https://sketchfab.com/Nishfu), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
> geometry only, rescaled and drawn transparent.

German:

> Bombenhülle: „[Little Boy Atomic Bomb](https://sketchfab.com/3d-models/little-boy-atomic-bomb-32c19b1054ad4a5690c71434f6cdc25d)“
> von [NishfuBercel](https://sketchfab.com/Nishfu), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
> nur die Geometrie, neu skaliert und durchsichtig gezeichnet.

## Not used: the casing of the Unity original

The Unity project drew the casing from `Atomic bomb.OBJ` (exported from 3ds Max on 2012-01-17, no author or
license in the file). Its origin could not be established, so that file is deliberately not part of this applet.

## Title font

The title in the picture is set in Roboto Light, the typeface of the Unity original
(`assets/fonts/roboto-light-latin.woff2`, a Latin subset of `Roboto-Light.ttf`, version 2.137).
Copyright 2011 Google Inc., licensed under the
[Apache License, Version 2.0](https://www.apache.org/licenses/LICENSE-2.0).

## Original

The applet is a port of the Unity project [beltoforion/LittleBoy](https://github.com/beltoforion/LittleBoy)
by Ingo Berg. Dimensions, colors and rules were taken from its scene, prefabs, materials and scripts.
