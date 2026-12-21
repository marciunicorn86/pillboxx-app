# Your Pillboxx

A static, patient-facing SMART on FHIR R4 demonstration app. It is for patients who want to review prescription information and organize a seven-day pillbox. The main improvement over the starter app is the patient-facing medication list plus cautious Pillboxx placement notes, saved schedule preferences, OTC entry, and a magnified bottle-label camera view.

## Reviewer launch instructions

**Start URL:** https://marciunicorn86.github.io/pillboxx-app-sandbox/

Use the **Sign in with the SMART sandbox** link. This is the certification path. Do not use **Open synthetic medication preview (no SMART sign-in)** to assess SMART authorization: that separate preview reads an open server and deliberately skips authorization.

1. Open the start URL above.
2. Select **Sign in with the SMART sandbox**. The app sends you to the SMART Health IT R4 simulator in standalone patient-launch mode.
3. Select one of the listed synthetic patients. The sandbox login page says any password is accepted for demonstration.
4. Select **Login**, review the requested permissions, and select **Approve**.
5. The sandbox redirects to the app at `index.html`. A successful launch shows the selected patient's name and date of birth, then prescription records if the sandbox returns them.

The app is configured for this deployed GitHub Pages origin. Start again from the start URL if you want to choose another synthetic patient. The launch instructions above were checked from the published site through sandbox login, approval, return to the app, and FHIR data display.

## Requirement 1: Working app and clear purpose

Pillboxx is a patient-facing aid for reviewing prescriptions and preparing a weekly pillbox. The patient can view the identity returned by the sandbox, review prescription names/status/directions/dates/prescriber when available, and see pillbox suggestions. When daily times are not clear, the app asks the patient to choose the needed number of distinct pillbox sections for a one-to-four-times-daily prescription, then saves that choice in the browser. Directions such as “twice daily with meals” do not automatically become morning and evening; the app asks the patient which two sections match their meals. It also supports manually entering OTC medicines and an optional UPC product lookup, plus a live camera magnifier for reading bottle labels.

The meaningful changes from the starter include a patient-oriented medication workflow, visible handling of missing or unclear directions, saved preferences, new-record highlighting, and OTC/camera features. The app is a read-only FHIR client; local OTC notes and preferences do not update the patient's FHIR chart.

## Requirement 2: FHIR data retrieval and use

The certification launch uses the SMART Health IT R4 simulator. In `launch.html`, `sandboxIss` is the FHIR base URL (`iss`) for the simulator. The fhirclient SDK uses SMART discovery metadata from that server to find the authorization and token endpoints.

In `index.html`, `FHIR.oauth2.ready()` completes the returned SMART session before calling `loadRecord`. `loadRecord` calls `client.patient.read()` to retrieve the Patient selected during launch. It then calls `searchMedications(client, client.patient.id)`, which sends a FHIR search for:

```text
MedicationRequest?patient=<selected-patient-id>&_sort=-authoredon&_count=100
```

The response is a FHIR Bundle. The app takes MedicationRequest resources from its entries and uses fields such as medication name, status, dosage instructions, authored date, and requester/prescriber when present. Patient context scopes the medication query to the selected patient. The current UI does not request allergies, conditions, observations, or immunizations.

## Requirement 3: SMART workflow and settings

This is a **standalone patient launch**. The patient opens the app and starts sign-in; there is no EHR launch context. The app builds a SMART simulator URL in `launch.html` and passes it as `iss`.

- **FHIR server base URL (`iss`):** `https://launch.smarthealthit.org/v/r4/sim/<encoded-launch-options>/fhir`. The launch options choose the SMART Health IT R4 simulator. The fhirclient SDK discovers the server's SMART endpoints from its SMART configuration metadata.
- **Client ID:** `my_web_app` in `launch.html`. It identifies this public browser app to the sandbox. It is not a client secret and is not an access token. Because browser source is public, the app has no client secret.
- **Scopes:** `launch/patient` requests patient context; `openid` requests OpenID Connect sign-in; `fhirUser` requests the signed-in user's FHIR identity; `patient/Patient.read` permits reading the selected patient's Patient resource; `patient/MedicationRequest.read` permits reading that patient's prescription requests. No write scope is requested. The server's approval screen shows the permissions it grants.
- **Redirect URI:** `index.html`, resolved relative to the deployed app URL. After authorization the browser returns there. The exact deployed callback URL must be allowed by the SMART client configuration.
- **Start authorization:** `FHIR.oauth2.authorize({...})` in `launch.html` starts the authorization-code flow and sends the browser to the sandbox's patient login and approval screens. The SDK creates state and PKCE values for the browser authorization request.
- **Complete authorization:** `FHIR.oauth2.ready()` in `index.html` handles the return from the sandbox, checks the authorization response, exchanges the authorization code at the token endpoint when needed, and prepares the authorized client used by `loadRecord`.

The flow is: launch page → SMART authorization server → patient login and consent → redirect back with an authorization code → SDK token exchange → authorized Patient and MedicationRequest requests. The access token is used by the SDK for those FHIR API calls.

## Requirement 4: Accurate and understandable information

The UI labels medication status, directions, added date, and prescriber when the source includes them. If the medication request cannot be loaded, it shows an error; if no prescription records are returned, it shows an empty state. A missing or unclear dose or time is not converted into a guessed pillbox schedule. The app asks the patient to check the prescription label or pharmacist, and it never treats missing allergy data as “no allergies” because it does not request allergy resources.

The data may be incomplete, stale, or unsuitable for pillbox use. The app shows prescription requests returned by this sandbox, not a verified complete medication reconciliation. Some records omit usable instructions or represent non-pill medicines. For daily prescriptions up to four times a day, Pillboxx uses named times when the directions provide enough of them. Otherwise it asks the patient to choose the same number of distinct sections. “With meals” does not identify which meals, so the patient chooses the matching sections. Preferences are saved on the device and can be changed. Pillboxx notes are organizational suggestions, not prescribing directions. Patients should follow the current bottle label and ask a clinician or pharmacist when anything is unclear.

## Requirement 5: Responsible development

All patient records used in this demonstration come from the SMART Health IT synthetic-data sandbox. Do not enter real patient information. The repository contains no patient login passwords, client secrets, or access tokens. The browser app is a public client and therefore does not contain a client secret. The fhirclient SDK manages the authorization session and access token in the browser; tokens should not be copied into source, screenshots, the README, or the recording.

The app reads Patient and MedicationRequest resources only. It does not write to FHIR, reconcile conflicting prescriptions, check drug interactions, determine whether a medication is safe, or replace a clinician or pharmacist. OTC entries and pillbox time preferences are stored in browser local storage on that device and are not synchronized to the chart. UPC matching is optional and may be wrong or unavailable; patients must check the package and enter its label directions. The camera magnifies a live preview but does not capture or send a photo.

## Requirement 6: Not applicable

**Requirement 6: Not applicable.** The app does not currently create an IPS summary, SMART Health Link, QR code, or another patient-to-provider health-record sharing feature. The medication review and pillbox workflow alone is not a Kill the Clipboard sharing component.

## Optional public-server preview

`launch_open.html` is a separate synthetic-record preview against the open `https://r4.smarthealthit.org` server. It uses a test-only fake token and skips SMART authorization, so it does **not** satisfy Requirement 3 and must not be used in place of the reviewer launch steps above.

## Source map

- `launch.html`: SMART simulator `iss`, client ID, scopes, redirect URI, and `FHIR.oauth2.authorize()`.
- `index.html`: `FHIR.oauth2.ready()`, Patient and MedicationRequest requests, rendering, missing-data states, OTC form, camera, and Pillboxx preferences.
- `launch_open.html`: optional open-server preview only; not the certification authorization flow.
- `upc-lookup-worker.js`: optional public UPC catalog proxy; no patient data is sent.
