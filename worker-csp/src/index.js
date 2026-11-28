function randomNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function buildCSP(nonce) {
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval' (not the broader 'unsafe-eval') is required for
    // Google's vector map renderer, which compiles WebAssembly for tile
    // decoding. 'strict-dynamic' lets browsers that honor it ignore the host
    // allowlist (host allowlists can be bypassed via JSONP-style endpoints on
    // those domains) and trust only scripts the nonce'd scripts themselves
    // load; 'unsafe-inline' is a no-op fallback for browsers too old to
    // support nonces (they ignore it once a nonce is present).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://maps.googleapis.com https://portfolio-poll.claudiajochoa.workers.dev`,
    // No nonce here: a nonce- or hash-source in a directive makes browsers
    // ignore 'unsafe-inline' in that same directive, which would break every
    // style="..." attribute on the site. style-src stays unsafe-inline-only
    // until those attributes are converted to classes.
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    "font-src 'self' https://fonts.gstatic.com",
    // data: is for the map SDK's own inlined control icons (zoom, pan), not
    // user content.
    "img-src 'self' data: https://maps.googleapis.com https://maps.gstatic.com https://www.google-analytics.com https://www.googletagmanager.com",
    "connect-src 'self' https://api.web3forms.com https://maps.googleapis.com https://www.gstatic.com https://portfolio-poll.claudiajochoa.workers.dev https://www.google-analytics.com https://www.googletagmanager.com",
    // Google's vector map rendering spawns Web Workers from blob: URLs for
    // tile decoding; without this they fall back to script-src, which has
    // no blob: source and silently blocks them.
    "worker-src 'self' blob:",
    // Same-origin frames power the expanded PageSpeed report modals.
    "frame-src 'self' https://open.spotify.com https://www.tiktok.com https://www.youtube.com",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self' https://api.web3forms.com",
    "require-trusted-types-for 'script'",
    // `case-study-html`, `site-analytics`, and `lovesac-store-finder` are
    // this site's own policies. Safari Web Inspector creates
    // `decodeHTMLEntitiesPolicy` inside the inspected page when displaying
    // selected DOM nodes, so it is named explicitly to keep inspection from
    // producing a false-positive console error. `goog#html` is what the Maps JS API
    // actually creates internally when loaded via a raw script tag
    // (confirmed by live console testing — public docs describe
    // `google-maps-api#html`, used by the separate @googlemaps/js-api-loader
    // npm package, which this site doesn't use; kept below in case any Maps
    // feature does end up using it). `'allow-duplicates'` is required
    // because Maps' library creates `goog#html` more than once per page
    // load. Verified clean via Report-Only testing (headless page loads
    // plus manual click-through of the store finder, Maps, room-fit
    // calculator, and product filters) before switching this to enforcing.
    "trusted-types case-study-html site-analytics lovesac-store-finder decodeHTMLEntitiesPolicy goog#html google-maps-api-loader google-maps-api#html lit-html 'allow-duplicates'",
  ].join("; ");
}

const PERMISSIONS_POLICY =
  "geolocation=(), microphone=(), camera=(), payment=(), usb=(), interest-cohort=()";

// Allow AI search, citation, and agentic use while reserving model-training
// rights. This mirrors the site's Cloudflare-managed robots.txt policy, but
// makes the intent explicit on negotiated Markdown responses too.
const CONTENT_SIGNAL = "ai-train=no, search=yes, ai-input=yes";

function markdownRequested(acceptHeader) {
  if (!acceptHeader) return false;

  let markdownQuality = -1;
  let htmlQuality = -1;
  let explicitlyRequestsMarkdown = false;

  for (const range of acceptHeader.toLowerCase().split(",")) {
    const [mediaType, ...parameters] = range.trim().split(";");
    const qualityParameter = parameters.find((parameter) =>
      parameter.trim().startsWith("q="),
    );
    const quality = qualityParameter
      ? Number.parseFloat(qualityParameter.trim().slice(2))
      : 1;
    const normalizedQuality = Number.isFinite(quality) ? quality : 0;

    if (mediaType === "text/markdown" || mediaType === "text/*") {
      explicitlyRequestsMarkdown = true;
      markdownQuality = Math.max(markdownQuality, normalizedQuality);
    }
    if (
      mediaType === "text/html" ||
      mediaType === "application/xhtml+xml" ||
      mediaType === "*/*"
    ) {
      htmlQuality = Math.max(htmlQuality, normalizedQuality);
    }
  }

  return (
    explicitlyRequestsMarkdown &&
    markdownQuality > 0 &&
    markdownQuality >= htmlQuality
  );
}

function decodeHtml(text) {
  const namedEntities = {
    amp: "&",
    apos: "'",
    gt: ">",
    hellip: "…",
    laquo: "«",
    ldquo: "“",
    lsquo: "‘",
    lt: "<",
    mdash: "—",
    middot: "·",
    nbsp: " ",
    ndash: "–",
    quot: '"',
    raquo: "»",
    rdquo: "”",
    rsquo: "’",
  };

  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi,
    (entity, value) => {
      if (value.startsWith("#x") || value.startsWith("#X")) {
        return String.fromCodePoint(Number.parseInt(value.slice(2), 16));
      }
      if (value.startsWith("#")) {
        return String.fromCodePoint(Number.parseInt(value.slice(1), 10));
      }
      return namedEntities[value.toLowerCase()] ?? entity;
    },
  );
}

function stripTags(value) {
  return decodeHtml(value.replace(/<[^>]*>/g, ""))
    .replace(/[\t ]+/g, " ")
    .trim();
}

function attributeValue(tag, attribute) {
  const match = tag.match(
    new RegExp(`${attribute}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"),
  );
  return match ? decodeHtml(match[1] ?? match[2] ?? "") : "";
}

function metaContent(html, key, value) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (attributeValue(tag, key).toLowerCase() === value.toLowerCase()) {
      return attributeValue(tag, "content");
    }
  }
  return "";
}

function yamlValue(value) {
  return JSON.stringify(value)
    .replaceAll(String.fromCharCode(0x2028), " ")
    .replaceAll(String.fromCharCode(0x2029), " ");
}

function absoluteUrl(value, sourceUrl) {
  if (!value || value.startsWith("#") || value.startsWith("mailto:")) {
    return value;
  }
  try {
    return new URL(value, sourceUrl).href;
  } catch {
    return value;
  }
}

function htmlToMarkdown(html, sourceUrl) {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : "";
  const description = metaContent(html, "name", "description");
  const author = metaContent(html, "name", "author");
  const canonicalTag = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i);
  const canonical = canonicalTag
    ? absoluteUrl(attributeValue(canonicalTag[0], "href"), sourceUrl)
    : sourceUrl;
  const jsonLd = [...html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )].map((match) => match[1].trim());

  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let body = mainMatch
    ? mainMatch[1]
    : html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;

  body = body
    .replace(/<(script|style|svg|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(nav|header|footer|dialog)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--([\s\S]*?)-->/g, "")
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const alt = attributeValue(tag, "alt");
      const src = absoluteUrl(attributeValue(tag, "src"), sourceUrl);
      return alt && src ? `\n\n![${alt}](${src})\n\n` : "";
    })
    .replace(
      /<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi,
      (_match, doubleQuoted, singleQuoted, label) => {
        const text = stripTags(label);
        const href = absoluteUrl(doubleQuoted ?? singleQuoted ?? "", sourceUrl);
        return text && href ? `[${text}](${href})` : text;
      },
    )
    .replace(
      /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi,
      (_match, level, heading) =>
        `\n\n${"#".repeat(Number(level))} ${stripTags(heading)}\n\n`,
    )
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_match, item) =>
      `\n- ${stripTags(item)}\n`,
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<hr\b[^>]*>/gi, "\n\n---\n\n")
    .replace(
      /<\/(p|div|section|article|aside|figure|figcaption|blockquote|ul|ol|dl|dt|dd)>/gi,
      "\n\n",
    )
    .replace(/<[^>]*>/g, " ");

  body = decodeHtml(body)
    .replace(/\r/g, "")
    .replace(/[\t ]+\n/g, "\n")
    .replace(/\n[\t ]+/g, "\n")
    .replace(/[\t ]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const metadata = [
    title && `title: ${yamlValue(title)}`,
    description && `description: ${yamlValue(description)}`,
    author && `author: ${yamlValue(author)}`,
    `url: ${yamlValue(canonical)}`,
  ].filter(Boolean);
  const structuredData = jsonLd.length
    ? `\n\n## Structured data\n\n${jsonLd
        .map((value) => `\`\`\`json\n${value}\n\`\`\``)
        .join("\n\n")}`
    : "";

  return `---\n${metadata.join("\n")}\n---\n\n${body}${structuredData}\n`;
}

function addVary(headers, value) {
  const existing = headers.get("Vary");
  const values = new Set(
    (existing ? existing.split(",") : [])
      .map((item) => item.trim())
      .filter(Boolean),
  );
  values.add(value);
  headers.set("Vary", [...values].join(", "));
}

function addLink(headers, value) {
  const existing = headers.get("Link");
  headers.set("Link", existing ? `${existing}, ${value}` : value);
}

function addAgentDiscoveryHeaders(headers, pageUrl, includeMarkdownAlternate) {
  if (includeMarkdownAlternate) {
    addLink(
      headers,
      `<${pageUrl}>; rel="alternate"; type="text/markdown"`,
    );
  }
  addLink(
    headers,
    '<https://claudiaochoa.co/llms.txt>; rel="describedby"; type="text/markdown"',
  );
}

class NonceInjector {
  constructor(nonce) {
    this.nonce = nonce;
  }
  element(element) {
    element.setAttribute("nonce", this.nonce);
  }
}

export { htmlToMarkdown, markdownRequested };

export default {
  async fetch(request, env, ctx) {
    // fetch(request) re-enters the zone's routing and falls through to the
    // real origin once this worker has a production route on claudiaochoa.co.
    // Under `wrangler dev` there's no zone route to fall through to, so
    // proxy explicitly to the live site for local testing only.
    const url = new URL(request.url);
    if (url.pathname === "/api/portfolio-chat" || url.pathname.startsWith("/api/portfolio-chat/") ||
        url.pathname === "/mcp" || url.pathname.startsWith("/mcp/")) {
      return new Response(request.method === "HEAD" ? null : JSON.stringify({ error: "gone", message: "The portfolio assistant is retired." }), {
        status: 410,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
      });
    }
    const homepage = url.pathname === "/" || url.pathname === "/index.html";
    const isLocalDev = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    const upstreamRequest = isLocalDev
      ? new Request("https://claudiaochoa.co" + url.pathname + url.search, request)
      : request;

    const response = await fetch(upstreamRequest);

    if (homepage && response.ok) {
      const headers = new Headers(response.headers);
      headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'none'; require-trusted-types-for 'script'");
      headers.set("Permissions-Policy", PERMISSIONS_POLICY);
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Content-Signal", CONTENT_SIGNAL);
      headers.delete("Link");
      if (markdownRequested(request.headers.get("Accept"))) {
        headers.set("Content-Type", "text/markdown; charset=utf-8");
        for (const name of ["Content-Length", "Content-Encoding", "ETag", "Last-Modified"]) headers.delete(name);
        addVary(headers, "Accept");
        return new Response(request.method === "HEAD" ? null : "# Above the clouds — Corcovado\n\nAn AI-generated artistic recreation of Corcovado's cloud waterfall, animated locally with WebGL. This is not documentary footage. Historical portfolio pages remain at /work/, /about.html, /contact.html, and /blog/.\n", { status: 200, headers });
      }
      addVary(headers, "Accept");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }

    const contentType = response.headers.get("Content-Type") || "";
    if (!contentType.includes("text/html")) {
      return response;
    }

    if (markdownRequested(request.headers.get("Accept"))) {
      const html = await response.text();
      const markdown = htmlToMarkdown(html, request.url);
      const headers = new Headers(response.headers);
      headers.set("Content-Type", "text/markdown; charset=utf-8");
      headers.set("X-Robots-Tag", "noindex, follow");
      headers.set("Content-Signal", CONTENT_SIGNAL);
      headers.set("X-Markdown-Tokens", String(Math.ceil(markdown.length / 4)));
      headers.set("X-Original-Tokens", String(Math.ceil(html.length / 4)));
      addVary(headers, "Accept");
      addAgentDiscoveryHeaders(headers, request.url, false);
      for (const header of [
        "Content-Encoding",
        "Content-Length",
        "Content-Range",
        "ETag",
        "Last-Modified",
        "Transfer-Encoding",
      ]) {
        headers.delete(header);
      }
      return new Response(markdown, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    const nonce = randomNonce();
    // Only <script> gets a nonce; see the style-src comment in buildCSP for why
    // <style> doesn't.
    const rewriter = new HTMLRewriter().on("script", new NonceInjector(nonce));

    const rewritten = rewriter.transform(response);
    const newResponse = new Response(rewritten.body, rewritten);
    newResponse.headers.set("X-Robots-Tag", "noindex, follow");
    newResponse.headers.set("Content-Security-Policy", buildCSP(nonce));
    newResponse.headers.set("Permissions-Policy", PERMISSIONS_POLICY);
    newResponse.headers.set("Content-Signal", CONTENT_SIGNAL);
    addVary(newResponse.headers, "Accept");
    addAgentDiscoveryHeaders(newResponse.headers, request.url, true);
    // Isolates the top-level browsing context from cross-origin popups/openers
    // (the site opens no windows via window.open, so this has no UX impact).
    newResponse.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    return newResponse;
  },
};
