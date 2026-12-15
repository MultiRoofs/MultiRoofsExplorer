# MultiRoofs Explorer

See the [changelog](CHANGELOG.md) for recent changes.

## Lint and format

For host development, use Node.js 24. If you use Nix, run `nix develop` to enter the development shell.

From the project root, install the locked dependencies and run the same Biome check that GitHub Actions runs on every push.

```sh
npm ci
npm run check
```

Apply formatting and safe lint fixes with `npm run check:fix`. Address any remaining diagnostics in the reported files, then run `npm run check` again before pushing.

## Run the explorer

Use `npm ci` and `npm run dev`, then open the local URL printed by Next.js.
Drop a CityJSON or CityJSONSeq file anywhere in the window, or use
**MultiRoofs → Open CityJSON…**. The file picker accepts `.json` and `.jsonl`,
including `.city.json` and `.city.jsonl`. A successful import replaces the
current model and zooms to its extent. Files are processed in the browser.

Standard CityJSON supports map navigation and attribute coloring. Roof assessment
and rooftop function coloring require the `multiroofs` extension version `0.4.0`.
Files that declare another version show an import error.

Models open in their original colors. Use the bar in the lower-left corner
to choose an object or semantic surface attribute for coloring. Click the **X**
at the end of the bar to clear the mapping. Drag the outer tick marks on the
colorbar to set the mapped minimum and maximum.
For categorical fields, scroll the legend sideways to see each category's
label and color. The toolbar shows the selected palette and lets you reverse it.
With **Random** selected, click a category's swatch to edit it or use
**Randomize** to regenerate the colors. Object attributes can come from parent
objects. Each referenced semantic surface counts once, even if it spans several
faces.

When a rooftop function is selected, **Load-bearing check** in **Filters**
limits map coloring to roofs that pass the check for that function.

Click a LoD2.2 roof surface in a MultiRoofs model to open the **Building inspector**,
or choose **MultiRoofs → Building inspector** to browse buildings and surfaces.
Select a rooftop function and a criterion to see how its observed value affects
capacity. Drag along the graph or enter a **Test value** to preview a change.
The original observations, map colors and applied rules stay unchanged. Choose
**Use observed value** to clear the preview.

Use **MultiRoofs → Roof assessment → Rules** to edit the scoring curves across
all surfaces. **Apply parameters** recalculates capacities and clears previous
combination results. Recalculate layouts in the **Combinations** tab.

Open **Filters**, choose **Add filter**, then search or browse for a numeric
attribute. The filter is added and enabled with its full range. Use the switch
in its header to enable or disable it, and expand the header to edit or delete
it. Drag across the histogram, move its handles, or enter exact bounds in the
fields below it. While the editor is open, the map previews that filter alone
in dark grey. Select **Apply** to commit
changes or collapse the editor to keep the current range.
Each face must meet all enabled object filters on its owner and all enabled
surface filters on its semantic surface. Either end of a range can be left
blank. Excluded faces use the same near-white color as faces without a
colormap value. The histogram and legend count only matching values. The
colormap keeps its range when filters change. Turn off all filters to include
the full model.

The explorer installs its shared renderer from
[3DGI/vimoc on GitHub](https://github.com/3DGI/vimoc). The dependency in
`package.json` pins the revision used by the explorer.

To update VIMOC to a published commit, pass its full SHA. npm installs that
revision and updates both `package.json` and `package-lock.json`.

```sh
npm run vimoc:pin -- <commit-sha>
```

The map opens after a model is imported and uses the OpenFreeMap Positron
basemap. Set
`NEXT_PUBLIC_CITYJSON_HEIGHT_MODE` before running `npm run dev` or `npm run build`
to choose how object heights are displayed.

- **`flat` (default).** Disable terrain and place each CityObject at base
  height zero. Use its numeric `+ground-elevation`, then the lowest vertex
  of its `GroundSurface` faces, then the lowest vertex in its geometry.
- **`egm2008`.** Enable Re:Earth terrain and add the EGM2008 offset sampled at
  the model center for supported compound CRSs.
- **`datum-grid`.** Enable Re:Earth terrain and use the national vertical grid
  at each vertex for supported compound CRSs.

See the [map configuration](app/map-config.js) and the
[height placement ADR](docs/adr/0001-cityjson-heights-over-terrain.md).

Dutch RD New (EPSG:28992, EPSG:7415) uses the [NSGI RDTRANS2018 grid](https://cdn.proj.org/nl_nsgi_README.txt)
and Belgian Lambert 72 (EPSG:31370, EPSG:6190) uses the [Belgian IGN horizontal grid](https://cdn.proj.org/be_ign_README.txt)
in all modes.

| Area | Compound CRS | Vertical datum | National grid |
| --- | --- | --- | --- |
| Netherlands | EPSG:7415 | NAP | NLGEO2018 |
| Belgium | EPSG:6190, EPSG:8370 | Ostend (TAW) | hBG18 |
| Mainland France | EPSG:5698 | NGF-IGN69 | RAF18 |
| Germany | EPSG:5555 | DHHN92 | GCG2011 |

The French and German CRS codes follow the [bertt/epsg inventory](https://github.com/bertt/epsg#europe).
France's RAF18 grid comes from the [PROJ CDN](https://cdn.proj.org/fr_ign_README.txt).
The German GeoTIFF is served with the app. See its [source and license](public/datum-grids/README.md).

CityJSON and CityJSONSeq imports require `metadata.referenceSystem`. With
terrain enabled, heights without a recognized orthometric datum are treated
as ellipsoidal.

The UI theme tokens are defined in `app/globals.css`.

## Browser tests

Run `npx playwright install chromium` once, then `npm test`.
Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an existing Chromium executable.


### PyCharm DevContainer

The Dev Container uses Node.js 26 and the `devcontainer-tools` JavaScript wrapper. It installs the locked project dependencies on creation and shares the host's Codex, Claude Code, and Mistral Vibe state directories. [Upstream wrapper](https://github.com/balazsdukai/devcontainer-tools/tree/main/examples/wrappers/javascript)

With Docker running, prepare the host environment from a shell that has access to your SSH agent and your GitHub CLI login. If the repository's SSH key is missing from the agent, load it with `ssh-add ~/.ssh/id_ed25519` or use the agent that already has it. If GitHub CLI needs a login, run `gh auth login --hostname github.com` on the host.

```sh
mkdir -p ~/.codex ~/.claude
ssh-add -l
export GH_TOKEN="$(gh auth token --hostname github.com)"
pycharm .
```

If PyCharm is already running, quit it before launching from this shell so it inherits `SSH_AUTH_SOCK` and `GH_TOKEN`. In PyCharm, open `.devcontainer/devcontainer.json` and use the gutter action **Create Dev Container and Mount Sources**. Choose PyCharm as the backend if prompted. [PyCharm Dev Container documentation](https://www.jetbrains.com/help/pycharm/start-dev-container-inside-ide.html)

Run these commands in the container terminal to check authentication and start the app.

```sh
codex login status
claude auth status --text
gh auth status
ssh-add -l
npm run dev -- --hostname 0.0.0.0
```

If JetBrains Client prompts to forward port 3000, accept it, then open `http://localhost:3000`. To check Vibe authentication, run `vibe` and use `/whoami`. First-time sign-in and renewal steps are in the upstream wrapper documentation. [Authentication instructions](https://github.com/balazsdukai/devcontainer-tools#Wrapper-Contract)

To run the browser tests in the container, install Chromium and its system dependencies once, then run Playwright.

```sh
npx playwright install --with-deps chromium
npx playwright test
```
