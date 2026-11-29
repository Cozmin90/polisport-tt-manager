# PoliSport Arcade 3D asset provenance

The model pack is downloaded at build time, pinned to commit
852e48f316b90a0937234886630e4fb4cdfd1f78 of kblood/CharacterCreator.
Only generated GLB artwork and the joint sidecar are used. No GPL program code
from that project is incorporated. The upstream author explicitly dedicates
these generated files to CC0 1.0 Universal; the underlying MakeHuman core
assets are also CC0. See:
- https://github.com/kblood/CharacterCreator/blob/852e48f316b90a0937234886630e4fb4cdfd1f78/LICENSE-NOTES.md
- https://www.makehumancommunity.org/about/license.html
- https://creativecommons.org/publicdomain/zero/1.0/

All downloaded source files are verified against their Git blob hashes.
The preparation script removes unused morph targets and repacks buffers,
keeping the male base, female morph, textures, rig, and garment fitting data.
All rendered files are served from the PoliSport deployment, not from an
external avatar service. Three.js 0.180.0 is a pinned MIT dependency.

The app never shows the body before all clothes are loaded, and removes
covered body triangles according to the asset's _CCZONE attribute.
The paddle, glasses, cap, poses and rendering integration are PoliSport
original work. Hair "bun" is represented by a tied ponytail model in this
prototype. The beard is a procedural skin detail rather than a separate groom.
The existing vector renderer remains only as an explicit fallback when WebGL
or asset loading is unavailable.
