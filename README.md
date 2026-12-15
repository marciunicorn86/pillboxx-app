# SMART Patient App

A static, patient-facing SMART on FHIR R4 app hosted on GitHub Pages. It reads the signed-in patient's identity and medication requests, and lets the patient add OTC products to a device-local list. It does not write FHIR resources.

## Files

| File | Purpose |
| --- | --- |
| `launch.html` | Starts the SMART patient sign-in. |
| `index.html` | Shows identity, prescriptions, OTC entries, and Pillboxx placement notes. |
| `upc-lookup-worker.js` | Optional Cloudflare Worker proxy for UPCitemdb product-name lookup. |
| `health.html` | Static hosting smoke check. |
| `.nojekyll` | Serves files as-is on GitHub Pages. |

## Publish the static app

Put the static files at the root of the GitHub project repository and enable **Settings → Pages → Deploy from a branch → main → /(root)**. The app uses the existing fhirclient 3.0.1 browser bundle and the SMART Health IT R4 sandbox. Open `launch.html` to sign in.

The OAuth scopes are:

```text
launch/patient openid fhirUser patient/Patient.read patient/MedicationRequest.read
```

`index.html` reads the authorized Patient and searches MedicationRequest for that patient's id. FHIR access is read-only. OTC medication names, label directions, and pillbox selections stay in browser `localStorage`; they are not uploaded to FHIR or to the UPC service. Clearing browser storage removes those entries. They are not synchronized between devices.

After a patient's first successful medication search, the app saves that patient's MedicationRequest ids in this browser. Later successful searches label records whose ids were not in the saved list with **Added since last sign-in** and a visible outline. The marker means a new prescription record was returned; a renewal or replacement can also create a new record, so it does not prove that the patient has started a new medicine. The comparison is per patient and per browser. A failed search does not replace the saved list.

## Enable UPC product lookup

The camera scan is optional. If the browser supports `BarcodeDetector`, camera permission is requested after the patient selects **Scan UPC with camera**. Manual UPC entry remains available on other browsers. GitHub Pages is served over HTTPS, which is needed for camera access.

The **Read a prescription bottle** control opens a rear-facing live preview and a 1×–4× digital magnification slider. The zoom crops and enlarges the preview, so clarity depends on the phone camera and lighting. The app does not capture, store, or upload an image. Camera permission is requested only after the patient activates the control; the **Turn off camera** button stops the stream.

The app calls a small Cloudflare Worker, which forwards only the UPC to UPCitemdb and returns up to five possible product names. It does not store UPCs or medication entries. The product match can be wrong or incomplete: the patient must compare the name and strength with the package and enter the actual label directions. A barcode lookup must never be treated as dosing guidance.

1. In the Cloudflare dashboard, create a Worker and paste the contents of `upc-lookup-worker.js` into its editor. Deploy it to a `workers.dev` address.
2. In the Worker settings, add the variable `ALLOWED_ORIGIN` with the exact GitHub Pages origin, for example `https://marciunicorn86.github.io`. Do not include a path. The Worker has this as its default for this app if the setting is omitted.
3. In `index.html`, set `UPC_LOOKUP_ENDPOINT` to the deployed Worker base URL plus `/lookup`, for example `https://break-app-upc.example-account.workers.dev/lookup`. Commit and publish the changed `index.html` on GitHub Pages.
4. Confirm `https://<your-worker-host>/health` returns `{"ok":true}`, then try a UPC in the signed-in app.

The Worker uses UPCitemdb's public trial endpoint. Its free service has request limits and catalog coverage can vary; no API key is embedded in the static app. The Worker is a public lookup endpoint, so keep the catalog request volume within the provider's current limits. It handles browser CORS preflight and allows the configured app origin.

## Sandbox checks

Run these harnesses from the repository checkout with:

```text
node test-medication.cjs
node test-worker.mjs
```

For a live check, sign in again, confirm patient identity remains visible, verify medication rows or the no-medication message, add an OTC test entry and verify it appears in the medication and Pillboxx lists, then verify the page remains usable with a patient who has no medication data. Test camera scanning only on a camera-capable HTTPS browser; use manual UPC entry as the fallback.
