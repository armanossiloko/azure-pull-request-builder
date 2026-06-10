# PR Builder

Azure DevOps extension that adds a **Build Description** tab to the pull request details page.

![PR Builder tab in Azure DevOps](docs/demo.png)

Click **Build Description from Commits** to build a PR description from commit messages in that pull request. Merge commits (more than one parent) are excluded. Only the commit message text is used — no hashes, authors, or dates — formatted as a markdown bullet list.

Use the **Append to existing description** checkbox to either:

- **Replace** the PR description entirely (default), or
- **Append** the commit messages to the current description

## Using the extension

1. Open a pull request in Azure Repos.
2. Select the **Build Description** tab.
3. Optionally check **Append to existing description**.
4. Click **Build Description from Commits**.
5. Check the **Overview** tab to see the updated description.

## Updating the package

After you change the code, create a new `.vsix` and upload it to [Manage Extensions](https://marketplace.visualstudio.com/manage).

### First time setup

1. Open this folder in VS Code or Cursor.
2. Run `npm install` in the terminal.

### Release a new version

1. Open the **Run and Debug** panel (Play icon in the sidebar, or **Ctrl+Shift+D**).
2. Choose **Bump & Package (patch)** from the dropdown at the top.
3. Press **F5** (or click the green play button).
4. When it finishes, find the new file in the project root, e.g. `armanossiloko.azure-pull-request-builder-1.0.0.vsix`.
5. Upload it at [Manage Extensions](https://marketplace.visualstudio.com/manage) → **PR Builder** → **Update**.
6. In Azure DevOps, update the extension under **Organization settings** → **Extensions** if prompted.

Use **Bump & Package (minor)** or **Bump & Package (major)** when you want a larger version bump.

### Other launch profiles

| Profile | When to use |
| --- | --- |
| **Package Extension** | Build and package without bumping the version |
| **Dev Server (npm start)** | Local development with hot reload |
| **Package Extension (dev)** | Package the dev manifest for local testing |
| **Publish Extension** | Publish directly to the Marketplace (requires auth) |

### Run and debug locally

This extension runs inside Azure DevOps, not as a standalone web app. Local development uses two pieces working together:

1. **`npm run start`** — a webpack dev server that builds and serves your UI from `https://localhost:3000`.
2. **A dev `.vsix`** — tells Azure DevOps to load that UI from localhost instead of bundled files in the package.

Running the dev server alone does not show anything useful in the browser. Azure DevOps must have the dev extension installed so it knows to fetch assets from localhost.

#### What `npm run start` does

The command runs `webpack serve --mode development`, which:

- Compiles `src/pr-description/pr-description.tsx` into `dist/`
- Serves files over **HTTPS** at **https://localhost:3000**
- Rebuilds automatically when you save source files
- Stays running until you stop it (**Ctrl+C**)

Your browser may warn about a self-signed certificate for localhost — that is expected for local HTTPS.

#### One-time dev setup

1. Run `npm install` if you have not already.
2. Start the dev server and leave it running:
   - Terminal: `npm run start`, or
   - **Run and Debug** → **Dev Server (npm start)** → **F5**
3. Package the dev manifest:
   - **Run and Debug** → **Package Extension (dev)** → **F5**
   - Or: `npx tfx extension create --manifest-globs vss-extension-dev.json`
4. Install the generated `.vsix` in your Azure DevOps organization:
   - **Organization settings** → **Extensions** → upload the dev package
   - The dev manifest uses `"baseUri": "https://localhost:3000"` so the **Build Description** tab loads from your machine

You only need to reinstall the dev `.vsix` when the manifest or extension metadata changes — not after every code edit.

#### Day-to-day workflow

1. Keep `npm run start` running while you work.
2. Edit code under `src/`.
3. Open a pull request in Azure Repos and select the **Build Description** tab.
4. After webpack finishes rebuilding, **reload the PR page** to pick up changes.

To test without the dev server, use **Package Extension** (production manifest) and install that `.vsix` instead. That bundles files from `dist/` and does not require localhost, but you must rebuild and repackage after each change.

#### Debugging

- **Source maps** — development builds include inline source maps, so browser DevTools can map bundled code back to your TypeScript/React files.
- **Where to debug** — open DevTools on the Azure DevOps PR page (the extension UI loads in an iframe on the **Build Description** tab). Use the iframe’s context in DevTools if breakpoints do not hit in the top-level page.
- **Console errors** — check the browser console on the PR page if the tab is blank or actions fail; also confirm the dev server is still running on port 3000.
- **Extension host logs** — for deeper issues, use Azure DevOps extension debugging guidance and verify the dev `.vsix` is installed and enabled in your org.

#### When you can skip the dev server

You do not need `npm run start` if you are:

- Bumping version or packaging a release (use **Bump & Package** or **Package Extension**)
- Changing only manifest metadata with no UI work
- Testing a production `.vsix` that bundles `dist/` directly

Use the dev server when you are changing UI or extension logic and want fast iteration without rebuilding and reinstalling a `.vsix` every time.
