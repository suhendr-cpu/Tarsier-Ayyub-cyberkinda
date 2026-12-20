# CYBER CLOWNE

**CYBER CLOWNE** is an Indonesian-language AI client for chatting with AI
models, testing prompts, and managing API keys and account credits. The source
is public in this repository.

## Preview

[Open the live app](https://cyber-clowne-ai-by-ayyub-k-p-93427156469.asia-southeast1.run.app).
The preview and app features require the hosted service and an internet
connection.

## Features

- **AI Tester** for everyday AI conversations.
- **Playground** for experimenting with prompts and models.
- **Model & API Key** management, including an OpenAI-compatible chat endpoint.
- **Credits and top-ups**, transaction history, and voucher redemption.
- **Account and legal settings**, in-app notifications, and WhatsApp support.
- Android APK and Windows desktop installer builds through GitHub Actions.

## Install on Windows

1. Open [Releases](https://github.com/suhendr-cpu/Tarsier-Ayyub-cyberkinda/releases/latest)
   and download either the `.msi` or `.exe` installer.
2. Run the installer and follow the Windows prompts.
3. Launch **CYBER CLOWNE** from the Start menu.

Windows installers are currently unsigned, so SmartScreen may show a warning.
The desktop app loads the hosted web app; it is not an offline application.

To build an installer from source, set the repository Actions variable
`APP_URL` to the HTTPS app URL, then push to `main` or run **Build Windows App**
in GitHub Actions. A manual run also accepts `app_url`. Download the MSI and
EXE from the run's `cyber-clowne-windows` artifact, or supply a `release_tag`
such as `v1.0.0` to publish them on the public Releases page.

## Install on Android

Download the APK from
[the latest public Release](https://github.com/suhendr-cpu/Tarsier-Ayyub-cyberkinda/releases/latest).
The initial APK is debug-signed and intended for installation/testing. It needs
the hosted backend for login, AI, credits, and API features.

## Run locally

Requirements: Node.js 22+, Bun, and a `GEMINI_API_KEY` for server-side AI
requests.

```sh
bun install
cp .env.example .env
# Set GEMINI_API_KEY in .env
bun run dev
```

The development server serves the app and its API at `http://localhost:3000`.

## Technology

React, TypeScript, Vite, Express, Capacitor (Android), and Tauri 2 (desktop).
