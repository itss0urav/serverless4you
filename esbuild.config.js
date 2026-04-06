const path = require("path");
const pathAlias = require("esbuild-plugin-path-alias");

module.exports = () => ({
  plugins: [
    pathAlias({
      "@lib": path.resolve(__dirname, "src/lib"),
      "@functions": path.resolve(__dirname, "src/functions"),
    }),
  ],
});
