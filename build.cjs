let fs = require("fs"),
  read = (p) => fs.readFileSync(p, "utf8");
let js = require("esbuild").buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
let h = read("shell.html");
["barlow-condensed-latin-900", "barlow-latin-700"].forEach(
  (f, i) =>
    (h = h.replace(
      "FONT" + (i + 1),
      fs
        .readFileSync(
          "node_modules/@fontsource/" +
            f.split("-latin")[0] +
            "/files/" +
            f +
            "-normal.woff2",
        )
        .toString("base64"),
    )),
);
fs.writeFileSync(
  "index.html",
  h.replace("GAME", () => js),
);
let licenses = ["three", "@fontsource/barlow", "@fontsource/barlow-condensed"]
  .map((n) => n + "\n" + read("node_modules/" + n + "/LICENSE"))
  .join("\n");
fs.appendFileSync("index.html", "\n<!--\n" + licenses + "\n-->");

// Portable edition for browsers without an HTTP server.
if (process.argv.includes("--portable")) {
  const models = {};
  const { assets } = JSON.parse(read("assets/enhanced/manifest_low.json"));
  for (const {path} of assets) {
    models["enhanced/" + path] = "data:model/gltf-binary;base64," +
      fs.readFileSync("assets/enhanced/" + path).toString("base64");
  }
  for (const id of require("./src/landmarks.json")) {
    const path = "glb/03_Environment/" + id + ".glb";
    models[path] = "data:model/gltf-binary;base64," + fs.readFileSync("assets/" + path).toString("base64");
  }
  fs.mkdirSync("dist", {recursive: true});
  fs.writeFileSync("dist/Siren-Rush.html", read("index.html").replace(
    "<script>", () => "<script>window.rescueAssets=" + JSON.stringify(models) + ";"
  ));
}
