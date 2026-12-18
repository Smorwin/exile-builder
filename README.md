# Exile Builder Desktop

Windows desktop project for Exile Builder. GitHub Actions reconstructs the compressed source archive on a Windows runner, validates the bundled reference data, compiles the NSIS installer and uploads the resulting EXE.

## Build
Every push to `master` or `main` runs the Windows x64 build. You can also start it manually from the Actions tab using **Build Windows installer**.

## Download the installer
Open the latest successful **Build Windows installer** run in the repository's Actions tab. Download the `exile-builder-windows-installer` artifact ZIP; it contains `Exile-Builder-Setup-0.3.0.exe`.

## Source archive
The project archive is compressed with Brotli and stored in eight base64 parts:
`archive.part1.b64` through `archive.part8.b64`.
The Actions workflow joins and decodes the parts, decompresses the tar archive with Node.js, then extracts `exile-builder-windows/`.

## Local AI
The desktop app has a local AI model manager and chat interface. Model weights are not embedded in the installer; the app downloads its local model when the user chooses to start the AI for the first time. See the project README in the extracted source folder for runtime, model, privacy and setup information.
