/*
 * Google Analytics 4 (gtag.js).
 *
 * The <script> tag that loads this file carries the Measurement ID in data-ga4. That tag is written into the
 * <head> of every page by scripts/sync-site-chrome.js, so the ID is defined in exactly one place.
 *
 * This is an external file (not an inline snippet) because the site's Content-Security-Policy is script-src 'self'
 * plus https://www.googletagmanager.com (vercel.json); an inline snippet would be blocked.
 *
 * It only runs on the live site. On localhost, the verify suite (127.0.0.1), Vercel preview URLs and file:// it does
 * nothing, so test traffic never reaches the property and the checks never call Google.
 */
(function () {
    'use strict';

    var LIVE_HOSTS = ['sayedasif.com', 'www.sayedasif.com'];
    var script = document.currentScript;
    var id = script && script.getAttribute('data-ga4');

    if (LIVE_HOSTS.indexOf(location.hostname) === -1) return;

    if (!id || !/^G-[A-Z0-9]{6,}$/.test(id)) {
        // Visible in the console on the live site, so a missing or mistyped ID is not silent.
        if (window.console) console.warn('analytics.js: missing or invalid data-ga4 Measurement ID; Google Analytics not loaded.');
        return;
    }

    // Guard against a second copy of the tag on the same page.
    if (window.__ga4Loaded) return;
    window.__ga4Loaded = true;

    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;

    gtag('js', new Date());
    // Every page is a separate document load, so the default page_view on config is correct (no SPA routing here).
    gtag('config', id);

    var tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(tag);
})();
