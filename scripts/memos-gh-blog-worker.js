export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("", { status: 405 });
    }

    const body = await request.text();
    let ok = false;
    try {
      ok = await verifySignature(env.WHSEC, body, request.headers);
    } catch {
      ok = false;
    }
    if (!ok) {
      return Response.json({ code: 1, message: "bad signature" }, { status: 401 });
    }

    const response = await fetch("https://api.github.com/repos/inchei/inchei.github.io/dispatches", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GH_PAT}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "memos-webhook",
      },
      body: JSON.stringify({ event_type: "memos" }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.log(`github dispatch failed: ${response.status} body=${detail}`);
      return Response.json({ code: 1, message: `github ${response.status}` }, { status: 502 });
    }

    return Response.json({ code: 0, message: "success" });
  },
};

async function verifySignature(secret, body, headers) {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!id || !timestamp || !signatures || !secret) {
    return false;
  }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) {
    return false;
  }

  const raw = base64UrlDecode(secret.replace(/^whsec_/, "").replace(/\s+/g, ""));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const signedContent = `${id}.${timestamp}.${body}`;
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedContent));
  const expected = base64UrlEncode(new Uint8Array(mac));

  return signatures
    .split(" ")
    .some((signature) =>
      timingSafeEqual(expected, signature.replace(/^v1,/, "").replace(/=+$/, "")),
    );
}

function base64UrlDecode(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0)).buffer;
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
