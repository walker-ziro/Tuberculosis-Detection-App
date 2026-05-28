const path = require("path");
const react = require("@vitejs/plugin-react");
const { defineConfig } = require("vite");

module.exports = defineConfig({
  base: "/admin/",
  plugins: [react()],
  root: __dirname,
  build: {
    emptyOutDir: true,
    outDir: path.resolve(__dirname, "../public/admin"),
  },
});
