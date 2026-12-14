/**
 * Vercel Web Analytics bootstrap for the PurpleChess website.
 * This mirrors Vercel's recommended inline snippet while allowing every
 * page to load analytics through the shared script already in its <head>.
 */
window.va = window.va || function () {
  (window.vaq = window.vaq || []).push(arguments);
};

const analyticsScript = document.createElement("script");
analyticsScript.defer = true;
analyticsScript.src = "/_vercel/insights/script.js";
document.head.appendChild(analyticsScript);
