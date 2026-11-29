import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi } from "./api.js";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const staticRoot = resolve(projectRoot, "dist");
const contentTypes = new Map([
    [".css", "text/css; charset=utf-8"],
    [".html", "text/html; charset=utf-8"],
    [".ico", "image/x-icon"],
    [".js", "text/javascript; charset=utf-8"],
    [".json", "application/json; charset=utf-8"],
    [".png", "image/png"],
    [".svg", "image/svg+xml"],
    [".webp", "image/webp"],
]);

const server = createServer((request, response) => {
    if (handleApi(request, response)) return;

    const requestedPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const relativePath = requestedPath === "/" ? "index.html" : requestedPath.replace(/^\/+/, "");
    const filePath = resolve(staticRoot, relativePath);
    if (filePath !== staticRoot && !filePath.startsWith(`${staticRoot}${sep}`)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
    }

    let finalPath = filePath;
    try {
        if (!statSync(finalPath).isFile()) throw new Error("Not a file");
    } catch {
        finalPath = resolve(staticRoot, "index.html");
    }

    response.setHeader("Content-Type", contentTypes.get(extname(finalPath)) ?? "application/octet-stream");
    response.setHeader("X-Content-Type-Options", "nosniff");
    createReadStream(finalPath)
        .on("error", (error) => {
            console.error("No se pudo servir el archivo estático:", error);
            if (!response.headersSent) response.writeHead(500);
            response.end("Internal server error");
        })
        .pipe(response);
});

const port = Number(process.env.PORT ?? 5173);
server.listen(port, process.env.HOST ?? "127.0.0.1", () => {
    console.log(`PokeStore disponible en http://127.0.0.1:${port}`);
});
