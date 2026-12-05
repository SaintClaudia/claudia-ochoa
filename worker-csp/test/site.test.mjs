import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';

test('restored portfolio pages use nonce processing and permit indexing', async () => {
  const originalFetch = globalThis.fetch;
  const originalRewriter = globalThis.HTMLRewriter;
  globalThis.fetch = async () => new Response('<html>Portfolio page</html>', {headers:{'Content-Type':'text/html'}});
  globalThis.HTMLRewriter = class {
    on(selector) { assert.equal(selector, 'script'); return this; }
    transform(response) { return response; }
  };
  try {
    for (const path of ['/', '/index.html', '/work/nebulae.html']) {
      const response = await worker.fetch(new Request('https://claudiaochoa.co' + path), {});
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('X-Robots-Tag'), null);
      assert.match(response.headers.get('Content-Security-Policy'), /nonce-/);
      assert.match(response.headers.get('Content-Security-Policy'), /api.web3forms.com/);
      assert.equal(response.headers.get('Permissions-Policy'), 'geolocation=(), microphone=(), camera=(), payment=(), usb=()');
      assert.match(await response.text(), /Portfolio page/);
    }
  } finally { globalThis.fetch = originalFetch; globalThis.HTMLRewriter = originalRewriter; }
});

test('homepage Markdown reflects restored portfolio content', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html><body><main><h1>Claudia Ochoa</h1><p>Design portfolio</p></main></body></html>', {headers:{'Content-Type':'text/html'}});
  try {
    const response = await worker.fetch(new Request('https://claudiaochoa.co/', {headers:{Accept:'text/markdown'}}), {});
    assert.match(response.headers.get('Content-Type'), /text\/markdown/);
    assert.equal(response.headers.get('X-Robots-Tag'), null);
    assert.match(await response.text(), /Design portfolio/);
  } finally { globalThis.fetch = original; }
});
