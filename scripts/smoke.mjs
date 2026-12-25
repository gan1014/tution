#!/usr/bin/env node
/**
 * Smoke test against a running server (demo mode).
 * Verifies: static assets, route protection, role separation, page rendering.
 * Usage: node scripts/smoke.mjs [baseUrl]
 */
const base = process.argv[2] ?? "http://localhost:3000";

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const teacherCookie = `tg_demo_session=${b64({
  id: "tch_demo_0001", role: "teacher", full_name: "Meena Krishnan",
  workspace_id: "ws_demo_0001", locale: "en", demo: true,
})}`;
const parentCookie = `tg_demo_session=${b64({
  id: "par_demo_0001", role: "parent", full_name: "Lakshmi Ramesh",
  workspace_id: "ws_demo_0001", locale: "en", demo: true,
})}`;

let pass = 0, fail = 0;
const results = [];

async function check(name, url, { cookie, expectStatus, expectBody, redirect, method = "GET" } = {}) {
  try {
    const res = await fetch(base + url, {
      method,
      redirect: "manual",
      headers: cookie ? { cookie } : {},
    });
    let ok = true;
    const notes = [];
    if (expectStatus && res.status !== expectStatus) { ok = false; notes.push(`status ${res.status} ≠ ${expectStatus}`); }
    if (redirect) {
      const loc = res.headers.get("location") ?? "";
      if (!loc.includes(redirect)) { ok = false; notes.push(`location "${loc}" missing "${redirect}"`); }
    }
    if (expectBody) {
      const text = await res.text();
      if (!text.includes(expectBody)) { ok = false; notes.push(`body missing "${expectBody}"`); }
    }
    if (ok) { pass++; results.push(`  ✓ ${name}`); }
    else { fail++; results.push(`  ✗ ${name} — ${notes.join("; ")}`); }
  } catch (e) {
    fail++;
    results.push(`  ✗ ${name} — ${e.message}`);
  }
}

console.log(`Smoke testing ${base}\n`);

// Public
await check("root redirects to login", "/", { redirect: "/login" });
await check("login page renders brand", "/login", { expectStatus: 200, expectBody: "The Girls" });
await check("login has demo entry points", "/login", { expectStatus: 200, expectBody: "demo" });
await check("offline fallback renders", "/offline", { expectStatus: 200, expectBody: "offline" });
await check("manifest is valid", "/manifest.webmanifest", { expectStatus: 200, expectBody: "standalone" });
await check("service worker served", "/sw.js", { expectStatus: 200, expectBody: "tg-v" });
await check("PWA icon 192", "/icons/icon-192.png", { expectStatus: 200 });
await check("favicon svg", "/icons/favicon.svg", { expectStatus: 200 });
await check("self-hosted woff2 font", "/fonts/12-v17-rP2Hp2ywxg089UriCZ2IHSeH.woff2", { expectStatus: 200 });
await check("login loads bundled css", "/login", { expectStatus: 200, expectBody: "/_next/static/css/" });

// Unauthenticated protection
await check("teacher area blocked", "/teacher", { redirect: "/login" });
await check("parent area blocked", "/parent", { redirect: "/login" });
await check("student detail blocked", "/teacher/students/stu_0001", { redirect: "/login" });

// Teacher session
await check("teacher dashboard renders", "/teacher", { cookie: teacherCookie, expectStatus: 200, expectBody: "Dashboard" });
await check("teacher dashboard shows data", "/teacher", { cookie: teacherCookie, expectStatus: 200, expectBody: "Active students" });
await check("teacher students list", "/teacher/students", { cookie: teacherCookie, expectStatus: 200, expectBody: "Aarathi" });
await check("teacher student profile", "/teacher/students/stu_0001", { cookie: teacherCookie, expectStatus: 200, expectBody: "Aarathi Ramesh" });
await check("teacher attendance", "/teacher/attendance", { cookie: teacherCookie, expectStatus: 200, expectBody: "Mark attendance" });
await check("teacher lessons", "/teacher/lessons", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher homework", "/teacher/homework", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher homework review", "/teacher/homework/hwk_0001", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher tests", "/teacher/tests", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher test marks", "/teacher/tests/tst_0001", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher fees", "/teacher/fees", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher announcements", "/teacher/announcements", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher leave", "/teacher/leave", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher reports", "/teacher/reports", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher groups", "/teacher/groups", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher parents", "/teacher/parents", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher progress", "/teacher/progress", { cookie: teacherCookie, expectStatus: 200 });
await check("teacher settings", "/teacher/settings", { cookie: teacherCookie, expectStatus: 200 });

// Parent session
await check("parent home renders", "/parent", { cookie: parentCookie, expectStatus: 200, expectBody: "Lakshmi" });
await check("parent sees own child", "/parent", { cookie: parentCookie, expectStatus: 200, expectBody: "Aarathi" });
await check("parent child detail", "/parent/child/stu_0001", { cookie: parentCookie, expectStatus: 200, expectBody: "Aarathi Ramesh" });
await check("parent homework", "/parent/homework", { cookie: parentCookie, expectStatus: 200 });
await check("parent fees", "/parent/fees", { cookie: parentCookie, expectStatus: 200 });
await check("parent notices", "/parent/notices", { cookie: parentCookie, expectStatus: 200 });
await check("parent leave", "/parent/leave", { cookie: parentCookie, expectStatus: 200 });
await check("parent messages", "/parent/messages", { cookie: parentCookie, expectStatus: 200 });
await check("parent settings", "/parent/settings", { cookie: parentCookie, expectStatus: 200 });

// Role separation — the critical isolation checks
await check("parent CANNOT open teacher area", "/teacher", { cookie: parentCookie, redirect: "/parent" });
await check("teacher CANNOT open parent area", "/parent", { cookie: teacherCookie, redirect: "/teacher" });
await check("parent blocked from another parent's child (stu_0002 = other family)", "/parent/child/stu_0002", {
  cookie: parentCookie, expectStatus: 404,
});
await check("parent blocked from unrelated child (stu_0003)", "/parent/child/stu_0003", {
  cookie: parentCookie, expectStatus: 404,
});

console.log(results.join("\n"));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
