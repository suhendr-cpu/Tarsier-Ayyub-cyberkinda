# Windows app

The **Build Windows App** workflow creates both an MSI installer and an EXE
installer (NSIS). It runs on pushes to `main` when the `APP_URL` Actions
variable is set, or can be started from
**GitHub Actions > Build Windows App > Run workflow**.

Set the repository Actions variable `APP_URL` to the HTTPS URL of the deployed
CYBER CLOWNE app, or provide `app_url` when manually starting the workflow.
The Windows app loads that hosted app, so an internet connection and a
reachable backend are required.

Download `cyber-clowne-windows` from the completed workflow run's **Artifacts**.
For a permanent public download, set `release_tag` (for example `v1.0.0`) on a
manual run; the MSI and EXE will be attached to a GitHub Release. A `v*` tag
push also publishes a release when `APP_URL` is configured.

The installers are unsigned; Windows SmartScreen may show a warning during
installation.
