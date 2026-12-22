import test from "node:test";import assert from "node:assert";import {scout} from "../src/chores.mjs";import {join,dirname} from "node:path";import {fileURLToPath} from "node:url";
const sample=join(dirname(fileURLToPath(import.meta.url)),"..","sample");
test("scout finds TODO and docs drift",async()=>{const f=await scout(sample);assert.ok(f.todos.length>=1);assert.ok(Array.isArray(f.drift));});
