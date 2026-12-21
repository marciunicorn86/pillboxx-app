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

The meaningful changes from the starter include a patient-oriented medication workflow, visible handling of missing or unclear directions, saved preferences, new-record highlighting, and OTC/camera features. The app is a read-only FHIR client; local OTC notes, patient reports that a medicine is not being taken, and preferences do not update the patient's FHIR chart. Each medicine has a compact red boxed X control. Selecting it records the patient's report locally, and the single legend below the list explains the symbol. A medication review list brings together patient-entered OTC medicines and supplements plus prescriptions the patient reports not taking. The sandbox can download this list as a text draft for sharing through a provider-approved secure channel, but it cannot send the list to a prescriber, record provider approval, or update the chart. OTC entries are clearly marked for review, not approved.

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

The app reads Patient and MedicationRequest resources only. It does not write to FHIR, reconcile conflicting prescriptions, check drug interactions, determine whether a medication is safe, or replace a clinician or pharmacist. OTC entries, patient-reported not-taking flags, and pillbox time preferences are stored in browser local storage on that device and are not synchronized to the chart. The generated review list is a downloadable draft only; do not send real patient information through the public sandbox. UPC matching is optional and may be wrong or unavailable; patients must check the package and enter its label directions. The camera magnifies a live preview but does not capture or send a photo.

## Patient-reported medication changes and prescriber review

Patients can select the red boxed X beside a medication to report “I’m not taking this medicine.” Selecting it again clears the local report. The symbol is explained once in a legend at the end of the medication list. This action does not stop, discontinue, or edit the FHIR prescription. The report stays in browser local storage and is separated by sandbox patient id.

The review list groups patient-entered OTC medicines and supplements with prescription medicines the patient reports not taking. The patient can download a text draft to share through a provider-approved secure channel. The list says “for prescriber review” and does not show an approval state because there is no prescriber workflow in this sandbox. Nothing is transmitted to a clinic, stored in an EHR, or approved by the app. A production send-and-review workflow would need an authenticated patient-to-provider channel, secure backend and storage, patient identity matching, prescriber authentication and authorization, audit logging, privacy/security controls, and a defined workflow to return provider decisions.

## CMS “Kill the Clipboard” connection

This workflow can contribute to the broader goal of reducing repeated paper medication histories by helping patients prepare a structured, patient-maintained medication review list. CMS describes “Kill the Clipboard” around secure FHIR-based information exchange at the point of care, including patient sharing through QR codes, Smart Health Cards, or Smart Health Links and return of visit records where possible. Pillboxx’s current sandbox review list is only a preparation aid: it does not transmit FHIR data, verify identity to CMS standards, connect to a CMS Aligned Network, or replace check-in forms. Describe it as supportive groundwork, not as a compliant or complete CMS “Kill the Clipboard” implementation. See [CMS: Kill the Clipboard](https://www.cms.gov/health-tech-ecosystem/early-adopters/kill-the-clipboard) and [CMS: Medicare App Library requirements](https://www.cms.gov/initiatives/health-technology-ecosystem/overview/submit-your-app/requirements-medicare-app-library).

## Planned refinements

The following work is planned, not implemented in this sandbox yet:

- **Specialist medication lists:** With patient authorization, retrieve medication records from participating specialist practices, compare them with the primary list, show the source and last-updated date, and bring changes into the Pillboxx review workflow. The app should surface differences for the patient and care team instead of silently choosing which record is correct. This requires supported EHR/FHIR connections and patient authorization.
- **Pharmacy communication and refills:** Connect to participating pharmacy systems so the patient can see available refill information, including refills remaining, and submit a refill request. The app should show which pharmacy received the request and its response/status. Actual refill requests need a secure pharmacy integration and appropriate patient authentication; a request is not a prescription or guarantee that a refill is available.
- **Prescriber review of patient reports:** Add an authenticated, auditable way for the patient to send OTC medicines, supplements, and “not taking” reports to a clinician review queue. For each item, an authorized provider should be able to mark approved, needs follow-up or more information, or not approved, add an optional note, and return the dated decision to the patient. The app should preserve the patient-entered source and never change a prescription automatically. The current sandbox only downloads a text draft locally. A future service needs secure transport, identity matching, access controls, retention rules, and a defined provider workflow.

These refinements could support a broader medication-reconciliation workflow and help reduce repeated paper medication histories. They do not by themselves meet CMS “Kill the Clipboard” requirements. That initiative describes secure, identity-verified FHIR exchange at the point of care, including shareable FHIR summaries such as QR codes or Smart Health Cards/Links and connected networks. Pillboxx currently provides no such live exchange.

## Requirement 6: Not applicable

**Requirement 6: Not applicable.** The app does not currently transmit an IPS summary, SMART Health Link, QR code, or another patient-to-provider health-record sharing payload. Its downloadable medication review draft and patient-reported changes can help patients prepare for a medication conversation, but they are not a CMS “Kill the Clipboard” exchange. The current implementation does not send FHIR data to an EHR, verify identity to CMS requirements, or connect to a CMS Aligned Network.

## Optional public-server preview

`launch_open.html` is a separate synthetic-record preview against the open `https://r4.smarthealthit.org` server. It uses a test-only fake token and skips SMART authorization, so it does **not** satisfy Requirement 3 and must not be used in place of the reviewer launch steps above.

## Source map

- `launch.html`: SMART simulator `iss`, client ID, scopes, redirect URI, and `FHIR.oauth2.authorize()`.
- `index.html`: `FHIR.oauth2.ready()`, Patient and MedicationRequest requests, rendering, missing-data states, OTC form, camera, and Pillboxx preferences.
- `launch_open.html`: optional open-server preview only; not the certification authorization flow.
- `upc-lookup-worker.js`: optional public UPC catalog proxy; no patient data is sent.
