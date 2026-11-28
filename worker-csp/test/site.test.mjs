import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';

test('retired chat and MCP routes return 410 without fetching the origin', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('Retired endpoints must not fetch origin'); };
  try {
    for (const path of ['/api/portfolio-chat', '/api/portfolio-chat/', '/mcp', '/mcp/tools']) {
      const response = await worker.fetch(new Request('https://claudiaochoa.co' + path), {});
      assert.equal(response.status, 410);
      assert.equal(response.headers.get('X-Robots-Tag'), 'noindex');
      assert.equal((await response.json()).error, 'gone');
    }
  } finally { globalThis.fetch = original; }
});

test('cloud homepage uses first-party policy and never advertises portfolio tools', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html><body><canvas></canvas></body></html>', {
    headers: {'Content-Type':'text/html', 'Link':'</mcp>; rel="service"'}
  });
  try {
    const response = await worker.fetch(new Request('https://claudiaochoa.co/'), {});
    assert.equal(response.status, 200);
    assert.match(response.headers.get('Content-Security-Policy'), /script-src 'self';/);
    assert.doesNotMatch(response.headers.get('Content-Security-Policy'), /google|web3forms|spotify/);
    assert.equal(response.headers.get('Link'), null);
    assert.equal(response.headers.get('X-Robots-Tag'), null);
    assert.match(await response.text(), /canvas/);
  } finally { globalThis.fetch = original; }
});

test('homepage Markdown describes the recreation instead of a professional portfolio', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html></html>', {headers:{'Content-Type':'text/html','Content-Length':'13'}});
  try {
    const response = await worker.fetch(new Request('https://claudiaochoa.co/', {headers:{Accept:'text/markdown'}}), {});
    assert.match(response.headers.get('Content-Type'), /text\/markdown/);
    assert.equal(response.headers.get('Content-Length'), null);
    assert.match(await response.text(), /not documentary footage/);
  } finally { globalThis.fetch = original; }
});

test('archived HTML preserves its response body, nonce processing, and legacy permissions', async () => {
  const originalFetch = globalThis.fetch;
  const originalRewriter = globalThis.HTMLRewriter;
  globalThis.fetch = async () => new Response('<html>Archived page</html>', {headers:{'Content-Type':'text/html'}});
  globalThis.HTMLRewriter = class {
    on(selector) { assert.equal(selector, 'script'); return this; }
    transform(response) { return response; }
  };
  try {
    const response = await worker.fetch(new Request('https://claudiaochoa.co/work/nebulae.html'), {});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, follow');
    assert.match(response.headers.get('Content-Security-Policy'), /api.web3forms.com/);
    assert.match(await response.text(), /Archived page/);
  } finally { globalThis.fetch = originalFetch; globalThis.HTMLRewriter = originalRewriter; }
});
