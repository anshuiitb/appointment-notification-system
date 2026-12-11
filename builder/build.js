/**
 * Generates the CRUD backend in ../generated from the JSON spec in ./input,
 * using KeshavSoft's JSON API Builder (json-api-builder-orchestrator, v3 pipeline).
 *
 *   input/api.json                     resources, endpoints and their JSON data files
 *   input/source-of-truth/tree.json    folder/file layout of the generated routes
 *   input/source-of-truth/templates/   ESTree (AST) templates the files are printed from
 *   input/data/appointments.json       the initial (empty) data file
 *
 * Run with `npm run generate`. It REPLACES ../generated, including the data file.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import build from "json-api-builder-orchestrator";

const clientRoot = path.dirname(fileURLToPath(import.meta.url));
const outputRoot = path.resolve(clientRoot, "..", "generated");
const sourceRoot = path.join(clientRoot, "input", "source-of-truth");
const templatePath = path.join(sourceRoot, "templates");
const tree = JSON.parse(fs.readFileSync(path.join(sourceRoot, "tree.json"), "utf8"));

fs.rmSync(outputRoot, { recursive: true, force: true });
const result = build({ tree, outputRoot, clientRoot, templatePath, sourceRoot });

// The builder also writes a standalone app.js and package.json. This project
// composes the generated routers in server/index.js instead, so drop them to
// avoid two entry points (app.js starts its own server on import).
for (const file of ["app.js", "package.json"]) fs.rmSync(path.join(outputRoot, file), { force: true });

console.log(`Generated CRUD API in ${path.relative(process.cwd(), result.outputRoot) || "."}`);
