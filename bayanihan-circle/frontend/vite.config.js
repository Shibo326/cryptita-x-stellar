import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            // @metamask/connect-stellar imports the kit by its old npm name; we install it from JSR under @creit-tech.
            "@creit.tech/stellar-wallets-kit": "@creit-tech/stellar-wallets-kit/types",
        },
    },
    define: {
        // The Stellar SDK uses Node-style globals in some branches.
        global: "globalThis",
    },
});
