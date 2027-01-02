import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
const icons = [192, 512].map((size) => ({
  src: "/icon-" + size + ".png",
  sizes: size + "x" + size,
  type: "image/png",
}));
export default defineConfig({
  plugins: [
    {
      name: "vault-icons",
      async buildStart() {
        for (const icon of icons)
          this.emitFile({
            type: "asset",
            fileName: icon.src.slice(1),
            source: await sharp(
              fileURLToPath(new URL("./public/icon.svg", import.meta.url)),
            )
              .resize(parseInt(icon.sizes))
              .png()
              .toBuffer(),
          });
      },
    },
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "script",
      manifest: {
        name: "Memory Vault",
        short_name: "Memory Vault",
        lang: "hu",
        start_url: "/",
        display: "standalone",
        theme_color: "#264f45",
        background_color: "#fcfaf4",
        icons,
      },
      workbox: {importScripts:["/push.js"],
        navigateFallbackAllowlist: [/^\/$/],
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
