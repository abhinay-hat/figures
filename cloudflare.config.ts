// Figures is static: `cf deploy ./dist` publishes dist/ as an assets-only Worker on figures.iamabhinay.com.
// (A plain object, so the repo needs no cf package; defineConfig from "cf/config" only adds types.)
export default {
  worker: {
    name: "figures",
    compatibilityDate: "2026-12-01",
    assets: { htmlHandling: "auto-trailing-slash", notFoundHandling: "404-page" },
    domains: ["figures.iamabhinay.com"],
  },
};
