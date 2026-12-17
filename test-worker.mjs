// Exercise the Worker without deploying it or contacting the real product catalog.
// Stub the catalog response below so the result is repeatable and costs no lookup.
// Exercise the Worker without deploying it or contacting the live product catalog.
// A stubbed catalog response below keeps the checks repeatable.
import assert from 'node:assert/strict';
import worker from './upc-lookup-worker.js';

// Only this website should be allowed to read the Worker response in a browser.
// Only this website should be allowed to read the Worker's response in a browser.
const origin = 'https://marciunicorn86.github.io';
const env = {ALLOWED_ORIGIN: origin};
// Invalid UPCs are rejected, while a valid app-origin request gets CORS permission.
// Invalid UPC values should be rejected; a valid app-origin request gets CORS access.
let response = await worker.fetch(new Request('https://worker.example/lookup?upc=bad', {headers:{Origin:origin}}), env);
assert.equal(response.status, 400);
assert.equal(response.headers.get('access-control-allow-origin'), origin);

response = await worker.fetch(new Request('https://worker.example/lookup?upc=123', {headers:{Origin:origin}}), env);
assert.equal(response.status, 400);

// A different website origin must be blocked and must not receive permission headers.
// A different website origin must be blocked and receive no permission header.
response = await worker.fetch(new Request('https://worker.example/lookup?upc=012345678905', {headers:{Origin:'https://attacker.example'}}), env);
assert.equal(response.status, 403);
assert.equal(response.headers.get('access-control-allow-origin'), null);

response = await worker.fetch(new Request('https://worker.example/lookup', {method:'OPTIONS', headers:{Origin:origin}}), env);
assert.equal(response.status, 204);
assert.equal(response.headers.get('access-control-allow-origin'), origin);

// Pretend the catalog found one usable item and one blank item. The Worker should
// return the usable candidate and explicitly remind the app to verify the package.
// Pretend the catalog found one usable item and one blank one. The Worker should
// keep the usable candidate and remind the app to verify the package.
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => new Response(JSON.stringify({items:[
  {title:'Vitamin C 500 mg', brand:'Example', size:'100 tablets', description:'Label text'},
  {title:'', brand:'Ignored'}
]}), {status:200, headers:{'content-type':'application/json'}});
response = await worker.fetch(new Request('https://worker.example/lookup?upc=012345678905', {headers:{Origin:origin}}), env);
const data = await response.json();
assert.equal(response.status, 200);
assert.deepEqual(data.items, [{title:'Vitamin C 500 mg', brand:'Example', size:'100 tablets', description:'Label text'}]);
assert.equal(data.confirmAgainstPackage, true);
globalThis.fetch = originalFetch;
console.log('PASS Worker UPC validation, CORS, and safe candidate mapping');
