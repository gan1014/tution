#!/usr/bin/env node
/**
 * Generates PWA icons (PNG) and favicon.svg from a hand-crafted SVG mark:
 * Blush Pop circle, Deep Cocoa calligraphic "G", Rose Kiss heart.
 * Uses sharp (already a dev dependency).
 */
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const outDir = path.resolve("public/icons");
await mkdir(outDir, { recursive: true });

const mark = (padding) => `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="116" fill="#FDB7DC"/>
  <circle cx="256" cy="256" r="196" fill="#EEDCCB"/>
  <path d="M150 300 C 170 210, 342 210, 362 300" fill="none" stroke="#35272D" stroke-width="26" stroke-linecap="round"/>
  <path d="M300 150 C 306 176, 326 194, 352 198 C 326 202, 306 220, 300 246 C 294 220, 274 202, 248 198 C 274 194, 294 176, 300 150 Z" fill="#FF76AA"/>
  <circle cx="256" cy="330" r="16" fill="#35272D"/>
</svg>`;

const maskable = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#FDB7DC"/>
  <circle cx="256" cy="256" r="150" fill="#EEDCCB"/>
  <path d="M176 296 C 192 226, 320 226, 336 296" fill="none" stroke="#35272D" stroke-width="22" stroke-linecap="round"/>
  <path d="M300 176 C 305 197, 321 211, 342 214 C 321 217, 305 231, 300 252 C 295 231, 279 217, 258 214 C 279 211, 295 197, 300 176 Z" fill="#FF76AA"/>
  <circle cx="256" cy="322" r="13" fill="#35272D"/>
</svg>`;

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="116" fill="#FDB7DC"/>
  <circle cx="256" cy="256" r="196" fill="#EEDCCB"/>
  <path d="M150 300 C 170 210, 342 210, 362 300" fill="none" stroke="#35272D" stroke-width="26" stroke-linecap="round"/>
  <path d="M300 150 C 306 176, 326 194, 352 198 C 326 202, 306 220, 300 246 C 294 220, 274 202, 248 198 C 274 194, 294 176, 300 150 Z" fill="#FF76AA"/>
  <circle cx="256" cy="330" r="16" fill="#35272D"/>
</svg>`;

await writeFile(path.join(outDir, "favicon.svg"), favicon);
await sharp(Buffer.from(mark())).resize(192, 192).png().toFile(path.join(outDir, "icon-192.png"));
await sharp(Buffer.from(mark())).resize(512, 512).png().toFile(path.join(outDir, "icon-512.png"));
await sharp(Buffer.from(mark())).resize(180, 180).png().toFile(path.join(outDir, "apple-touch-icon.png"));
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile(path.join(outDir, "icon-maskable-512.png"));
await sharp(Buffer.from(mark())).resize(64, 64).png().toFile(path.join(outDir, "favicon.png"));
console.log("✓ icons generated in public/icons/");
