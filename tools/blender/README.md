# Blender authoring setup (prepared, not connected)

The website now uses Babylon.js for interactive rendering. Blender prepares GLB
assets; React handles configuration. Three.js remains a development dependency
for historical geometry tests. Blender MCP is not connected yet.

## Export workflow

The detailed Mustang asset and its attribution are in `public/models/mustang/`.
Run in a separate Blender process (the script owns its scene):

```sh
/Applications/Blender.app/Contents/MacOS/blender --background --factory-startup \
  --python tools/blender/prepare-car.py -- \
  --input public/models/mustang/mustang-2005.glb \
  --output /tmp/mmc-mustang-export
```

Choose a new output folder each time. This writes a packed `car.blend`, `car.glb`
and `inspection.json`, preserving separate parts and textures. Review proportions,
direction and wheel mounts before updating the catalog asset URL. Copy the source
attribution with exports. The script needs Blender; syntax checks do not validate
the actual import/export behavior.

After starting the add-on, `node tools/blender/check-connection.mjs` reads scene
information from localhost:9876. Then verify the MCP client's scene tools appear.

## Connection

Upstream: https://github.com/ahujasid/mcp-for-blender (formerly blender-mcp).
This is a community integration, not a Blender Foundation product.

1. Install Blender from https://www.blender.org/download/ and open it once.
2. Install uv using its official instructions: https://docs.astral.sh/uv/getting-started/installation/.
3. Run `uvx mcp-for-blender install-addon` in your terminal.
4. In Blender Preferences > Add-ons, enable Interface: MCP for Blender.
5. Configure a local MCP client using `mcp.example.json`. Merge its blender entry
   into the client's configuration; do not overwrite other server entries.
   Set command to the absolute path reported by `which uvx` if needed.
6. Restart the client. In Blender's viewport, press N, open MCP for Blender,
   and start the server on localhost port 9876.
7. Verify with the MCP tools `get_addon_status` and `get_scene_info` before edits.

This file is a configuration example, not an active ChatGPT connector. The host
client must support local stdio MCP servers. Keep the add-on bound to localhost:
its socket can execute Blender Python and has no authentication.

## Local planning model

Suggested starting point: Qwen2.5-Coder-7B-Instruct (Apache-2.0):
https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct
Ollama tag: https://ollama.com/library/qwen2.5-coder:7b (about 4.7 GB weights;
runtime memory is additional). This is a candidate to evaluate, not a guarantee
of accurate vehicle modeling or the newest available model.

With Ollama running and that model downloaded:

```sh
ollama pull qwen2.5-coder:7b
node tools/blender/plan-car.mjs "2016 Ford Mustang GT"
node tools/blender/plan-car.mjs "2018 Dodge Challenger R/T"
```

The script uses only the local Ollama endpoint, streams a modeling plan to stdout,
and never executes the output. The existing llama3.1:8b installation can be tested
by supplying that model as the second argument; its custom community license is
different from the Apache-licensed Qwen candidate. An Ollama chat request alone
does not connect the model to Blender: an MCP-capable host must drive that link.

### Initial local evaluation

Queried the installed `llama3.1:8b` for a 2016 Mustang GT and 2018 Challenger
R/T. Treat these outputs as rough suggestions only. The Mustang response told
us to merge all objects (breaking independent part customization), referred to
an unspecified camera "Orbit" tool, and assumed body details without references.
The Challenger response returned placeholder source URLs and generic modeling
steps, moved its camera in a straight line instead of an orbit, and reached the
token limit before finishing. Neither establishes dimensions or accurate geometry. Do not execute or
accept these plans automatically. Use a camera parented to an animated Empty
for a controlled orbit, keep parts separate, and validate trim details against
actual references. Qwen has not been downloaded or evaluated here yet.

## Candidate assets

These are research leads, not imported or cleared assets. Search-index listings
report CC0; direct page access returned 403 during review. Check the actual
download's license, textures and provenance before integrating. Do not infer a
model's year from appearance or reuse these for physical fitment claims.

| Vehicle | Listing | Qualification |
| --- | --- | --- |
| Ford Mustang GT | https://blendswap.com/blend/21904 | Author describes it as possibly 2016; indexed as CC0, older Blender 2.7x file |
| 1968 Mustang GT Fastback | https://blendswap.com/blend/16609 | Indexed as CC0; classic alternative |
| 1970 Dodge Challenger R/T | https://blendswap.com/blend/4046 | Indexed as CC0; classic generation, not a modern Challenger |

## Asset contract and review

For the first modern cars, use 2016 Mustang GT and 2018 Challenger R/T as planning
targets, pending reference verification. Obtain front/side/rear reference views
and manufacturer dimensions. Make a proportion blockout, then body panels,
wheel arches, glass, wheels, lights, exhaust and aero. Keep wheels and accessories
separate. Use meters, Z up and +Y forward, name the editable body material
`MMC_Paint`, and record any exceptions from imported assets.

Inspect silhouettes and wheelbase in orthographic views before detailing. Review
the actual mesh from multiple angles after each stage. Save a new .blend file
with packed textures; preserve its source license and attribution alongside it.
Only add catalog fitment after independent product fitment verification.

## Browser delivery decision

- Blender render route: render a camera orbit to PNG frames, encode a web video,
  and display with an HTML video element. Paint/part changes require additional
  renders. A production implementation needs a job queue, render worker, cache
  keyed by exact vehicle/paint/part/asset version, and clear queued/error states.
- Interactive route: author in Blender and export glTF/GLB to a browser renderer.
  This preserves orbit, zoom and immediate customization. Blender authoring can
  improve geometry while Three.js continues displaying it.

Do not use a clip of a different car or configuration as a live preview. Connect
Blender, verify one asset and render one working example before switching the
existing app to the render route.
