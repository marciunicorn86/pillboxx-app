// Small offline test harness: load the page's JavaScript without a real browser
// or health server, then provide simple stand-ins for the browser and SMART client.
// Offline test harness: load the page script without a real browser or health server.
// Simple stand-ins below imitate only the browser and SMART features the app uses.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const inline = html.match(/<script>\s*([\s\S]*?)<\/script>/i);
assert.ok(inline, 'inline app script exists');

// The app only needs these few DOM methods in its tests. This stand-in stores
// visible text and child elements so assertions can inspect what the page rendered.
// The app needs only a few DOM methods in these tests. This stand-in stores visible
// text and child elements so the checks can inspect what the page rendered.
function element(id = '') {
  return {
    id, hidden: false, className: '', children: [], _text: '', handler: null, style: {},
    set textContent(value) { this._text = String(value); this.children = []; },
    get textContent() { return this._text + this.children.map((child) => child.textContent || '').join(''); },
    appendChild(child) { this.children.push(child); return child; },
    setAttribute(name, value) { this[name] = value; },
    reset() {},
    play() { return Promise.resolve(); },
    pause() {},
    addEventListener(type, callback) { this.handler = callback; }
  };
}

// Run one simulated page load. The fake client returns one Patient and either a
// medication search Bundle or an error; preferences mimic this browser's storage.
// Simulate one page load. The fake client returns a Patient and either prescription
// results or an error; preferences represent this browser's saved local storage.
async function runCase(bundle, shouldFail = false, patient = null, preferences = {}) {
  const elements = new Map(['signed-out','record','identity','loading','medication-error','empty-state','medications','sign-out','error'].map((id) => [id, element(id)]));
  ['record','medication-error','empty-state','error'].forEach((id) => { elements.get(id).hidden = true; });
  const document = {
    getElementById(id) { if (!elements.has(id)) elements.set(id, element(id)); return elements.get(id); },
    createElement(tag) { return element(tag); },
    createTextNode(text) { const node = element('#text'); node.textContent = text; return node; }
  };
  const queries = [];
  let patientReads = 0;
  const client = {
    patient: {
      id: 'sandbox-patient-42',
      read() { patientReads++; return Promise.resolve(patient || {name:[{use:'official',family:'Example',given:['Casey']}],gender:'female',birthDate:'1994-03-02'}); }
    },
    request(query) {
      queries.push(query);
      return shouldFail ? Promise.reject(new Error('synthetic network error')) : Promise.resolve(bundle);
    }
  };
  const context = {
    document,
    FHIR: {oauth2:{ready(){return Promise.resolve(client);}}},
    location: {search:'?code=mock-code'},
    URLSearchParams,
    sessionStorage: {clear(){}},
    localStorage: {getItem(key){return preferences[key] || null;},setItem(key,value){preferences[key] = value;}},
    console,
    Date,
    Number,
    String,
    Array,
    Promise,
    encodeURIComponent
    ,window: {setInterval, clearInterval}
    ,navigator: {}
    ,crypto: {randomUUID() { return 'otc-test-id'; }}
  };
  vm.runInNewContext(inline[1], context, {filename:'index-inline.js'});
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(patientReads, 1, 'authorized client reads Patient once');
  assert.equal(queries.length, 1, 'one medication search is made');
  assert.match(queries[0], /^MedicationRequest\?patient=sandbox-patient-42/);
  assert.doesNotMatch(queries[0], /Observation|Condition|Allergy|Medication\?/);
  return {elements, query:queries[0], preferences, context};
}

(async () => {
  // First check a normal response containing an active and a completed prescription.
  const sample = {resourceType:'Bundle',entry:[
    {resource:{resourceType:'MedicationRequest',id:'request-inhaler',status:'active',authoredOn:'2026-12-01',medicationCodeableConcept:{text:'Sample inhaler'},requester:{display:'Dr. Example'},dosageInstruction:[{text:'Use one puff as needed'}]}},
    {resource:{resourceType:'MedicationRequest',id:'request-tablet',status:'completed',medicationReference:{display:'Sample tablet'}}}
  ]};
  const data = await runCase(sample);
  assert.equal(data.elements.get('identity').textContent, 'Casey Example · 1994-03-02 · 32 years');
  assert.match(data.elements.get('medications').textContent, /Sample inhaler/);
  assert.match(data.elements.get('medications').textContent, /Prescription status: Current/);
  assert.match(data.elements.get('medications').textContent, /How to take it: Use one puff as needed/);
  assert.match(data.elements.get('medications').textContent, /Added on: 2026-12-01/);
  assert.match(data.elements.get('medications').textContent, /Prescribed by: Dr. Example/);
  assert.match(data.elements.get('medications').textContent, /Sample tablet/);
  assert.equal(data.elements.get('loading').hidden, true);
  assert.equal(data.elements.get('empty-state').hidden, true);
  assert.equal(data.elements.get('medications').children[0].className, '');
  console.log('PASS medication data and identity');

  // Reuse the saved ids to model a later visit where one additional record appears.
  // Reuse saved ids to simulate a later visit where one additional record appears.
  const nextVisitBundle = {resourceType:'Bundle',entry:[...sample.entry,
    {resource:{resourceType:'MedicationRequest',id:'request-new',status:'active',medicationCodeableConcept:{text:'New prescription'}}}
  ]};
  const nextVisit = await runCase(nextVisitBundle, false, null, data.preferences);
  assert.equal(nextVisit.elements.get('medications').children[0].className, '');
  assert.equal(nextVisit.elements.get('medications').children[2].className, 'new-medication');
  assert.match(nextVisit.elements.get('medications').children[2].textContent, /Added since last sign-in/);
  console.log('PASS new MedicationRequest is labeled after a saved baseline');

  const empty = await runCase({resourceType:'Bundle',entry:[]}, false, {name:[{family:'Student'}]});
  assert.equal(empty.elements.get('identity').textContent.startsWith('Student'), true);
  assert.equal(empty.elements.get('empty-state').hidden, false);
  assert.equal(empty.elements.get('medications').children.length, 0);
  console.log('PASS patient with no medications');

  const preference = await runCase({resourceType:'Bundle',entry:[{resource:{resourceType:'MedicationRequest',id:'aspirin-81',status:'active',medicationCodeableConcept:{text:'ASPIRIN 81 mg'},dosageInstruction:[{text:'One every day'}]}}]});
  const plan = preference.elements.get('pillboxx-list');
  assert.match(plan.textContent, /Choose where to place 1 pill each day/);
  const choice = plan.children[0].children.find((child) => child.id === 'pillboxx-choice-0');
  assert.ok(choice);
  assert.deepEqual(choice.children.map((option) => option.textContent), ['Choose a section','Morning','Noon','Evening','Bedtime']);
  choice.value = 'Morning';
  choice.handler();
  assert.match(plan.textContent, /Place 1 pill in the Morning section every day/);
  assert.equal(preference.preferences['pillboxx-slot-aspirin-81'], 'Morning');
  const changeButton = plan.children[0].children.find((child) => child.textContent === 'Change preferred section');
  assert.ok(changeButton);
  changeButton.handler();
  const editChoice = plan.children[0].children.find((child) => child.id === 'pillboxx-choice-0');
  assert.equal(editChoice.value, 'Morning');
  editChoice.value = 'Evening';
  editChoice.handler();
  assert.match(plan.textContent, /Place 1 pill in the Evening section every day/);
  assert.equal(preference.preferences['pillboxx-slot-aspirin-81'], 'Evening');
  const reopened = await runCase({resourceType:'Bundle',entry:[{resource:{resourceType:'MedicationRequest',id:'aspirin-81',status:'active',medicationCodeableConcept:{text:'ASPIRIN 81 mg'},dosageInstruction:[{text:'One every day'}]}}]}, false, null, preference.preferences);
  assert.match(reopened.elements.get('pillboxx-list').textContent, /Place 1 pill in the Evening section every day/);
  console.log('PASS Pillboxx preference persists and can be changed');

  const failed = await runCase(null, true);
  assert.equal(failed.elements.get('identity').textContent.includes('Casey Example'), true);
  assert.equal(failed.elements.get('medication-error').hidden, false);
  assert.match(failed.elements.get('medication-error').textContent, /could not be loaded/i);
  assert.equal(failed.elements.get('loading').hidden, true);
  assert.equal(Object.keys(failed.preferences).some((key) => key.startsWith('break-app-seen-medication-requests-v1-')), false);
  console.log('PASS medication search error keeps identity visible');

  const otc = await runCase({resourceType:'Bundle',entry:[]});
  const fields = {
    'otc-upc':'012345678905', 'otc-name':'Vitamin C', 'otc-strength':'500 mg',
    'otc-directions':'Take one tablet daily', 'otc-count':'1',
    'otc-day-mon':true, 'otc-day-tue':true, 'otc-day-wed':true,
    'otc-day-thu':true, 'otc-day-fri':true, 'otc-day-sat':true, 'otc-day-sun':true,
    'otc-slot-morning':true
  };
  Object.entries(fields).forEach(([id, value]) => {
    const input = otc.context.document.getElementById(id);
    if (id.startsWith('otc-day-') || id.startsWith('otc-slot-')) input.checked = value;
    else input.value = value;
  });
  otc.elements.get('otc-save').handler();
  assert.match(otc.elements.get('medications').textContent, /Vitamin C 500 mg/);
  assert.match(otc.elements.get('pillboxx-list').textContent, /Place 1 pill in the Morning section every day/);
  assert.equal(JSON.parse(otc.preferences['break-app-otc-medications-v1'])[0].barcode, '012345678905');
  assert.equal(otc.elements.get('empty-state').hidden, true);
  console.log('PASS OTC entry saves locally and appears in medication and Pillboxx lists');

  const lookup = await runCase({resourceType:'Bundle',entry:[]});
  lookup.context.document.getElementById('otc-upc').value = '012345678905';
  await lookup.context.lookupProductByUpc();
  assert.match(lookup.elements.get('lookup-status').textContent, /not configured/i);
  console.log('PASS UPC lookup shows manual-entry fallback until Worker URL is configured');

  const camera = await runCase({resourceType:'Bundle',entry:[]});
  const stoppedTracks = [];
  let cameraConstraints;
  camera.context.navigator.mediaDevices = {getUserMedia(constraints) {
    cameraConstraints = constraints;
    return Promise.resolve({getTracks() { return [{stop() { stoppedTracks.push(true); }}]; }});
  }};
  await camera.context.startLabelCamera();
  assert.equal(cameraConstraints.video.facingMode.ideal, 'environment');
  assert.equal(camera.elements.get('label-camera-panel').hidden, false);
  const zoom = camera.context.document.getElementById('label-zoom');
  zoom.value = '2.5';
  camera.context.updateLabelZoom();
  assert.equal(camera.context.document.getElementById('label-camera-video').style.transform, 'scale(2.5)');
  assert.equal(camera.context.document.getElementById('label-zoom-value').textContent, '2.5×');
  camera.context.stopLabelCamera();
  assert.equal(stoppedTracks.length, 1);
  assert.equal(camera.elements.get('label-camera-panel').hidden, true);
  console.log('PASS bottle camera preview zooms and releases the camera when stopped');
})();














