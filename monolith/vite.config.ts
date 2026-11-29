import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],

    server: {
        host: "127.0.0.1",
        port: 5188,
        strictPort: true,

        proxy: {
            "/api": {
                target: "http://127.0.0.1:8878",
                changeOrigin: true,

                configure(proxy) {
                    proxy.on("proxyReq", request => {
                        request.setHeader(
                            "origin",
                            "http://127.0.0.1:8878"
                        );
                    });
                }
            },

            "/classic": {
                target: "http://127.0.0.1:8878",
                changeOrigin: true
            },

            "/classic-assets": {
                target: "http://127.0.0.1:8878",
                changeOrigin: true
            }
        }
    },

    build: {
        outDir: "dist",
        sourcemap: false,
        emptyOutDir: true
    }
});
