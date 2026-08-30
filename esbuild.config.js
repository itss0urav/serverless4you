const path = require("path");
const pathAlias = require("esbuild-plugin-path-alias");

module.exports = () => ({
  bundle: true,
  minify: false,
  sourcemap: true,
  target: "node20",
  platform: "node",
  plugins: [
    pathAlias({
      "@lib": path.resolve(__dirname, "src/lib"),
      "@functions": path.resolve(__dirname, "src/functions"),
    }),
  ],
});
