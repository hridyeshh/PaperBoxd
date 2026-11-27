// Run: node lib/taste-match.check.mts   (Node 22.18+ strips the types)
import assert from "node:assert/strict";
import { tasteMatches } from "./taste-match.ts";

const b = (id: string, ...tags: string[]) => ({ id, tags });
const all = [b("dune", "scifi"), b("circe", "myth"), b("klara", "lit", "scifi"), b("gatsby", "classic"), b("piranesi", "myth", "dark"), b("babel", "dark", "myth")];
const picks = [b("hailmary", "scifi"), b("martian", "scifi"), b("achilles", "myth")];

const m = tasteMatches(picks, all);
assert.deepEqual(m.map((x) => x.id), ["dune", "klara", "circe", "piranesi", "babel"]); // scifi ×2 outranks myth ×1; no-overlap books dropped
assert.equal(tasteMatches([all[0]], all).some((x) => x.id === "dune"), false); // a pick never matches itself
assert.deepEqual(tasteMatches([b("x", "nonfic")], all), []);

console.log("taste-match ok");
