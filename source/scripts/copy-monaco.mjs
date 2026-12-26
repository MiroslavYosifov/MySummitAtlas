import { copyFile, cp } from "node:fs/promises";

const module = new URL("../node_modules/monaco-editor/", import.meta.url);
const assets = new URL("../public/monaco/vs/", import.meta.url);
await cp(new URL("min/vs/", module), assets, { recursive: true });
await Promise.all([
  copyFile(new URL("LICENSE", module), new URL("LICENSE.txt", assets)),
  copyFile(new URL("ThirdPartyNotices.txt", module), new URL("ThirdPartyNotices.txt", assets)),
]);
