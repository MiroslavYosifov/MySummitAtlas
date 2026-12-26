import { copyFile, cp } from "node:fs/promises";

const monaco = new URL("../node_modules/monaco-editor/", import.meta.url);
const assets = new URL("../public/monaco/vs/", import.meta.url);
await cp(new URL("min/vs/", monaco), assets, { recursive: true });
await Promise.all([
  copyFile(new URL("LICENSE", monaco), new URL("LICENSE.txt", assets)),
  copyFile(new URL("ThirdPartyNotices.txt", monaco), new URL("ThirdPartyNotices.txt", assets)),
]);
