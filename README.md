<p align="center">
  <img src="docs/assets/banner.svg" alt="Facturín: a private invoice and receipt reader with hybrid AI" width="100%">
</p>

# Facturín

**A private invoice and receipt reader for small shops in Chile, built on hybrid AI.** Take a photo of a paper invoice or receipt. Facturín reads it with Gemma 4 (the on-device Gemini Nano model in Chrome) through **Firebase AI Logic**, checks the math with plain code, and only asks the cloud for help, with your explicit consent, when the on-device reading does not add up or the device cannot run the model.

Built for **#BuildHybridAI 2026** (Web track). Licensed under [Apache 2.0](LICENSE).

- **Live app:** https://facturin-b6e95.web.app (open the app from the landing page, or go straight to `/inicio`)
- **Demo video:** _YouTube link: added on the Devpost submission_
- **Source:** https://github.com/BlasterLc/facturin

## The problem

Small shops in Chile run on paper: supplier invoices, receipts and a notebook of prices. Someone has to copy each document by hand, and one wrong digit can hide a price that went up. Typical online scanners upload every document, including your cost prices, to a server you do not control, and many small-shop computers and phones cannot run a large model locally.

## What Facturín does

| Step | What happens |
|---|---|
| **Scan** | Take a photo or upload a JPG/PNG of an invoice or receipt. Three fictional sample documents are built in, so you can try it without paper. |
| **Read on your device** | Gemma 4 reads the document locally through Firebase AI Logic. The photo does not leave your computer. |
| **Check with plain code** | Deterministic Chilean tax rules verify items, net, VAT (19 %), total and RUT. A reading that does not add up is never saved silently: you see exactly which number is off. |
| **Ask before the cloud** | If the local reading does not add up, or the device has no local model (for example a phone), Facturín says what would be sent and to whom, and waits for your yes. Only then is the photo read in the cloud (Gemini through Firebase AI Logic). If the cloud fails, the local reading is kept with a warning. |
| **Review and save** | Edit any field. Documents are saved on the device (IndexedDB). |
| **What changed** | Price increases against your last purchase from the same supplier, with a suggested selling price from a target margin. Facturín never changes a price without your confirmation. |
| **Before you sign** | Count what arrived, mark what is missing, and get a ready-to-send message to the supplier, with a reminder of the 8-day window for a formal claim with the tax service (SII). |
| **Payments and export** | Payment terms and due dates, history, and export to Excel (`.xlsx`) or CSV. |

The app is available in **English and Spanish** (English by default) and installs as a **PWA**.

## How the hybrid flow works

```mermaid
flowchart TD
    A[Photo of an invoice or receipt] --> B{On-device model available?}
    B -- yes --> C["On-device read<br/>Firebase AI Logic · ONLY_ON_DEVICE<br/>Chrome Prompt API · Gemma 4"]
    B -- no --> F
    C --> D{"Plain-code validation<br/>items · net · VAT · total · RUT"}
    D -- adds up --> G[Review and save on the device]
    D -- does not add up --> F["Consent dialog<br/>what is sent, and to whom"]
    F -- "Keep it on my device" --> H[Review the local reading<br/>with the warnings]
    F -- "Analyze in the cloud" --> I["Cloud read<br/>Firebase AI Logic · ONLY_IN_CLOUD<br/>Gemini · App Check"]
    I --> D2{Validation again}
    D2 --> G
    I -. cloud error .-> H
```

Design decisions that follow from the code in [`packages/core/src/firebase/proveedorFirebase.ts`](packages/core/src/firebase/proveedorFirebase.ts):

- Local and cloud reads are two separate, explicit modes (`ONLY_ON_DEVICE` and `ONLY_IN_CLOUD`). We do not use `PREFER_ON_DEVICE`, because it falls back to the cloud silently and that would break the consent rule.
- If the page has no on-device adapter (for example, it runs on a server), the local mode is refused instead of calling the cloud.
- Both modes ask for structured JSON that follows the same schema, and the same validation code runs on whatever comes back.

## How Firebase is used

| Service | Where | What for |
|---|---|---|
| **Firebase AI Logic** | [`apps/web/src/lib/firebase.ts`](apps/web/src/lib/firebase.ts) (`getAI` with the Gemini Developer API backend) and [`packages/core/src/firebase/proveedorFirebase.ts`](packages/core/src/firebase/proveedorFirebase.ts) (`getGenerativeModel` with `InferenceMode`) | Both the on-device reading (Chrome's built-in model) and the cloud reading, called at runtime on every scan. |
| **App Check** | [`apps/web/src/lib/firebase.ts`](apps/web/src/lib/firebase.ts) (`ReCaptchaEnterpriseProvider`) | Protects the AI Logic calls. In development a debug token is used. |
| **Remote Config** | [`apps/web/src/lib/configRemota.ts`](apps/web/src/lib/configRemota.ts) | `umbral_alza_pct` (price-rise threshold, default 3), `margen_objetivo_pct` (target margin, default 25) and `modelo_nube` (cloud model, default `gemini-3.5-flash-lite`). Invalid or missing values fall back to the defaults. |
| **Hosting** | `firebase.json` | Serves the static export of the app. |

Firestore and Auth are intentionally not used: documents never leave the device unless the user approves a cloud reading.

## Try it

### Quickest: the live app

1. Open https://facturin-b6e95.web.app in **Google Chrome on desktop** and enter the app.
2. In **Scan**, pick one of the sample documents ("Invoice 1", "Invoice 2" or "Receipt") or upload your own photo.
3. Without the local model, Facturín asks your permission to read the photo in the cloud and shows what would be sent. With the local model it reads on your device.

### Enable the on-device model (Gemma 4)

Chrome offers the Gemma 4 model behind a flag. The hackathon guidance from Firebase is that this is fine as long as the model is accessed through the Firebase AI Logic SDK, which is how Facturín does it.

1. Open `chrome://flags/#gemma4-for-built-in-ai`, set it to **Enabled** and relaunch Chrome.
2. In Facturín, choose **Activate on-device reading**. The first time, Chrome downloads the model (about 2.5 GB in our tests).
3. When the app shows "On-device reading is on", scan a document: it is read without leaving your device.

Without the flag, Chrome uses its default on-device model. Facturín works with either; the quality of the reading differs (see Limitations).

### Phones and other browsers

The phones we tested had no on-device model. Facturín works there too: it asks for consent before every cloud reading. The app can be installed to the home screen (PWA).

## Run it locally

Requirements: Node.js 22 and npm 11 (npm 10 drops some platform fields from the lockfile).

```bash
npm install
npm test                      # core and web tests
npm run dev -w apps/web       # http://localhost:3000 (landing) and /inicio (app), open in Google Chrome
npm run build -w apps/web     # static export in apps/web/out
```

Copy `.env.example` to `apps/web/.env.local` and fill in your own Firebase web config and reCAPTCHA Enterprise site key (create a Firebase project, enable **AI Logic** with the Gemini Developer API, and register App Check). Without that file the app compiles and tells you which variables are missing. In development the app uses an App Check debug token (register the one printed in the browser console in the Firebase console). **Never commit keys or debug tokens.**

Deploy: `npm run build -w apps/web` and `firebase deploy --only hosting`.

Tests: 409 in `packages/core` and 248 in `apps/web` pass.

## Repository layout

```
packages/core/   Framework-free core: types, normalisation, tax validation, hybrid reading
                 flow, price analysis, receiving, payments, CSV, Firebase AI Logic adapter
apps/web/        Next.js (static export) app: scan, review, history, receiving, payments, landing, PWA
spikes/          Throwaway experiments used to measure on-device models (Chrome only)
docs/            Design documents (in Spanish) and brand assets
```

## Privacy

- Documents are saved on the device (IndexedDB). There is no account and no server-side storage of documents.
- A photo is sent to the cloud only after the user approves it in the consent dialog, which states what is sent (the photo of the document) and to whom (Google, which reads it with Gemini).
- All documents in the sample set and in the video are fictional: invented companies, RUTs and prices.

## Limitations (what we measured, and what we did not)

- On-device reading is **not deterministic**: the same photo can read differently between runs. That is why every reading goes through the validation code and through human review before saving.
- In our own small bench (4 fictional documents, 5 reads each, Gemma 4, desktop Chrome), 15 of 20 reads were exact and every wrong read raised a warning. Dense invoices with many columns read worse on device than simple receipts in our tests; the validation flags them and the cloud is offered.
- The on-device model could not be tested on phones or iPhone. Mobile is served through the cloud with consent.
- Cloud reads depend on the free tier of the Gemini Developer API and can return quota (429) or high-demand (500) errors; the app offers a retry.
- Discounts applied to the whole document and exempt lines inside the net are not modelled in the validation yet.

## Prior work and what was built during the submission period

Facturín was created during the submission period (Nov 11 to Nov 30, 2026): the first commit in this repository is from Nov 22, 2026. No code from a pre-existing application is included. Everything in this repository was built during the period: the core package (types, validation, hybrid reading flow, price analysis, receiving, payments, CSV), the Firebase AI Logic adapter, the web app (scan, review, history, receiving, payments, Excel export, English and Spanish, PWA), the landing page and the tests.

Standard tools and libraries used: Next.js, React, Tailwind CSS, the Firebase JavaScript SDK, `write-excel-file`, Lucide icons and Jest. An AI coding assistant (Claude Code) was used during development.

## Design documents (Spanish)

The design and contracts live in [`docs/superpowers/`](docs/superpowers/): [general design](docs/superpowers/specs/2026-11-22-facturin-design.md), [core contract](docs/superpowers/specs/2026-11-22-facturin-core-contract.md), [API guide for the screens](docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md) and [receiving and payments](docs/superpowers/specs/2026-11-25-facturin-recepcion-y-pagos-design.md).

## Team

Built by [@BlasterLc](https://github.com/BlasterLc) and [@augus01](https://github.com/augus01).

## License

[Apache License 2.0](LICENSE).
