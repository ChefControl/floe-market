Koota 0.6.6, ISC, https://github.com/pmndrs/koota/releases/tag/v0.6.6

The offline build uses the vanilla ESM entry, chunk and declarations
from npm pack koota@0.6.6, flattened from dist beside LICENSE and package.json.
Import the index explicitly. The React bindings and CJS bundles are omitted.
Tarball integrity sha512-Fn8lSooH3u9TIP+eAMugFrOju40Ec70+sB7x1eZBB3H0Lki2hyIbFAodk3NDB/RIRzoMs54O4422BVN6SbtWfw==

Local change in chunk-ZWIGMIL4.js for parallel simulations

The 32-bit entity handle uses 6 world bits and 18 entity bits in place of
4 and 20. Generation stays at 8 bits. This gives 64 simultaneous worlds
and 262,144 indices per world. Call stop() when a game finishes to release
its slot. Saves store domain data and never persist these handles.
