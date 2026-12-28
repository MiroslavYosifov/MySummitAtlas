import { preview } from "@/shared/labs/types";
import { octopusGenerated } from "./generated/octopus";

// Reports the content height to the public page, which cannot read inside the sandbox.
const measure = `<script>(()=>{const send=()=>parent.postMessage({labHeight:document.body.getBoundingClientRect().height},"*");addEventListener("message",send);addEventListener("load",()=>{document.documentElement.style.overflow="hidden";new ResizeObserver(send).observe(document.body);send()})})()</script>`;

export const publicDemo = preview(octopusGenerated.replace(/<\/body>/i, () => measure + "</body>"));
