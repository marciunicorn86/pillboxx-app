import assert from 'node:assert/strict';
import worker from './upc-lookup-worker.js';

const origin = 'https://marciunicorn86.github.io';
const env = {ALLOWED_ORIGIN: origin};
let response = await worker.fetch(new Request('https://worker.example/lookup?upc=bad', {headers:{Origin:origin}}), env);
assert.equal(response.status, 400);
assert.equal(response.headers.get('access-control-allow-origin'), origin);

response = await worker.fetch(new Request('https://worker.example/lookup?upc=123', {headers:{Origin:origin}}), env);
assert.equal(response.status, 400);

response = await worker.fetch(new Request('https://worker.example/lookup?upc=012345678905', {headers:{Origin:'https://attacker.example'}}), env);
assert.equal(response.status, 403);
assert.equal(response.headers.get('access-control-allow-origin'), null);

response = await worker.fetch(new Request('https://worker.example/lookup', {method:'OPTIONS', headers:{Origin:origin}}), env);
assert.equal(response.status, 204);
assert.equal(response.headers.get('access-control-allow-origin'), origin);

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
