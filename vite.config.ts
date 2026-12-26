import { defineConfig } from "vite"; 
import react from "@vitejs/plugin-react"; 
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({ 
  plugins: [
     react(), VitePWA({
       registerType: "autoUpdate",
        includeAssets: ["favicon.ico"], 
          workbox: {
            navigateFallback: "/index.html",
            runtimeCaching: [
              {
                urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith("/api/products"),
                handler: "NetworkFirst",
                options: {
                  cacheName: "kporgas-seller-products",
                  networkTimeoutSeconds: 4,
                  expiration: { maxEntries: 20, maxAgeSeconds: 7 * 24 * 60 * 60 },
                },
              },
              {
                urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith("/api/auth/me"),
                handler: "NetworkFirst",
                options: {
                  cacheName: "kporgas-auth",
                  networkTimeoutSeconds: 4,
                  expiration: { maxEntries: 5, maxAgeSeconds: 24 * 60 * 60 },
                },
              },
            ],
          },
        manifest: {
            id: "/",
           name: "KPORGAS POS",
            short_name: "KPORGAS"
            , description: "KPORGAS Point of Sale System",
             theme_color: "#15803d", background_color: "#ffffff",
              display: "standalone", 
              start_url: "/", 
              scope: "/",
               icons: [ 
                { src: "/pwa-192x192.png",
                   sizes: "192x192",
                    type: "image/png"
                   }, 
                   {
                     src: "/pwa-512x512.png",
                      sizes: "512x512",
                       type: "image/png"
                   } 
                      ]
                  }
                     }
                    )
             ],
                 
             
             server:
                     { 
                      proxy: { "/api": { target: "https://kporgas-pos-backend.onrender.com", 
                      changeOrigin: true, 
                      secure: true,
                       cookieDomainRewrite: "localhost",
                        configure:
                         (proxy) => { proxy.on("proxyRes",
                           (proxyRes) => { 
                            const cookies = proxyRes.headers["set-cookie"];
                             if (cookies) { proxyRes.headers["set-cookie"] = cookies.map((cookie:string) => cookie .replace(/;\s*Secure/gi, "") 
                              .replace(/;\sSameSite=None/gi, "; SameSite=Lax"
                            )
                           );
                           }
                           }
                          );
                         },
                         },
                         }, }, });