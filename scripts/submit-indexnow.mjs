const HOST = "www.davisgarnettsells.com"; // the canonical host, with www if you redirect to www
const KEY = "09302b7fe38476e69ab537321e8efd2e";
const SITEMAP_URL = `https://${HOST}/sitemap.xml`;
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const keyRes = await fetch(KEY_LOCATION);
if (!keyRes.ok || (await keyRes.text()).trim() !== KEY) {
  throw new Error(`Key file not live at ${KEY_LOCATION} (HTTP ${keyRes.status})`);
}

const sitemapRes = await fetch(SITEMAP_URL);
if (!sitemapRes.ok) {
  throw new Error(`Failed to fetch sitemap at ${SITEMAP_URL} (HTTP ${sitemapRes.status})`);
}

const xml = await sitemapRes.text();
const urlList = [
  ...new Set(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
      m[1].trim().replace(/&amp;/g, "&")
    )
  ),
];

console.log(`Submitting ${urlList.length} URLs...`);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList }),
});

console.log(`IndexNow: HTTP ${res.status} ${await res.text()}`);
if (res.status !== 200 && res.status !== 202) process.exit(1);

