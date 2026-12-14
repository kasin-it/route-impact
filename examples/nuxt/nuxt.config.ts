export default defineNuxtConfig({ css: ['~/assets/main.css'], routeRules: { '/about': { prerender: true } }, telemetry: false, buildId: 'fixed' });
