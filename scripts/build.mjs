import { rmSync, mkdirSync, cpSync } from "node:fs";
rmSync("public", { recursive: true, force: true });
mkdirSync("public", { recursive: true });
for (const f of ["index.html", "styles.css", "minutas"]) cpSync(f, `public/${f}`, { recursive: true });
console.log("public/ listo");
