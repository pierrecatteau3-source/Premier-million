import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { typography } from "./scripts/typography";

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@shared": here("./shared"), "@": here("./src") } },
  /* Sans ça, Vite prend la configuration Tailwind de l'ancienne appli, dans le dossier parent */
  css: { postcss: {} },
  /* Aucun fichier glissé dans le CSS : la politique de sécurité le refuserait.
     Le moteur 3D change rarement : à part, il n'est pas retéléchargé à chaque mise à jour */
  build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 900, rolldownOptions: { output: { codeSplitting: { groups: [{ name: "three", test: /node_modules[\\/]three/ }] } } } },
  plugins: [
    typography(),
    react(),
    cloudflare(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icone-180.png"],
      manifest: {
        name: "Premier Million",
        short_name: "1er Million",
        description: "Ton patrimoine en îles volantes. Tes montants restent sur ton appareil.",
        lang: "fr",
        display: "standalone",
        start_url: "/",
        background_color: "#14110d",
        theme_color: "#14110d",
        icons: [
          { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icone-512-pleine.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      /* Tout le jeu fonctionne hors ligne ; les appels au serveur ne sont jamais gardés */
      workbox: { importScripts: ["/push.js"], globPatterns: ["**/*.{js,css,html,webp,png,woff2}"], globIgnores: ["push.js", "**/*-ext-*.woff2", "**/*cyrillic*.woff2", "**/*vietnamese*.woff2"], navigateFallbackDenylist: [/^\/api\//], maximumFileSizeToCacheInBytes: 4_000_000 },
    }),
  ],
});
