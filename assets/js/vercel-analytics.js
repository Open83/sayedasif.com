/*
 * Vercel Web Analytics.
 *
 * This is the loader Vercel documents for plain HTML sites (a window.va queue plus the script from /_vercel/insights/),
 * written as an external file because the site's Content-Security-Policy is script-src 'self' plus
 * https://www.googletagmanager.com (vercel.json), so an inline snippet would be blocked. The script is served from
 * this site's own origin, which 'self' already allows.
 *
 * Like analytics.js, it only runs on the live site. On localhost, the verify suite (127.0.0.1), Vercel preview URLs and
 * file:// it does nothing, so test traffic is not counted and /_vercel/insights/ (which only exists on a deployment with
 * Web Analytics enabled) is never requested.
 *
 * Web Analytics must be enabled once in the Vercel dashboard (Analytics tab of the project, Enable button), then
 * deployed; until then the script request returns 404 and nothing is collected.
 */
(function () {
    'use strict';

    var LIVE_HOSTS = ['sayedasif.com', 'www.sayedasif.com'];
    if (LIVE_HOSTS.indexOf(location.hostname) === -1) return;

    // Guard against a second copy of the tag on the same page.
    if (window.__vaLoaded) return;
    window.__vaLoaded = true;

    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };

    var tag = document.createElement('script');
    tag.defer = true;
    tag.src = '/_vercel/insights/script.js';
    document.head.appendChild(tag);
})();
