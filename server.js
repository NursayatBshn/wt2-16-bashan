import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { calculateTempo } from "./lib/calculator.js";
import { validateInput } from "./lib/validate.js";
import { readHistory, appendHistory, clearHistory } from "./lib/storage.js";
import {
  sendJson,
  sendHtml,
  readBody,
  parseFormBody,
} from "./lib/http-utils.js";

const PORT = process.env.PORT || 3000;
const STUDENT_INFO = "Nursayat Bashan · Student ID: 253646 · Variant 16";

function renderLayout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <link rel="stylesheet" href="/style.css" />
</head>
<body>
  <main class="container">${bodyHtml}</main>
  <footer><p>${STUDENT_INFO}</p></footer>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const start = Date.now();
  res.on("finish", () => {
    console.log(
      `${new Date().toISOString()} ${req.method} ${req.url} ${res.statusCode} ${Date.now() - start}ms`,
    );
  });

  try {
    const url = new URL(req.url, "http://localhost");
    const { pathname, searchParams } = url;

    // 1. GET /
    if (pathname === "/") {
      if (req.method !== "GET") {
        res.writeHead(405, { Allow: "GET" });
        return res.end("Method Not Allowed");
      }
      const html = await readFile(path.resolve("public/index.html"), "utf-8");
      return sendHtml(res, 200, html);
    }

    // 2. GET /style.css
    if (pathname === "/style.css") {
      if (req.method !== "GET") {
        res.writeHead(405, { Allow: "GET" });
        return res.end("Method Not Allowed");
      }
      const css = await readFile(path.resolve("public/style.css"), "utf-8");
      res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" });
      return res.end(css);
    }

    // 3. POST /calculate (HTML form)
    if (pathname === "/calculate") {
      if (req.method !== "POST") {
        res.writeHead(405, { Allow: "POST" });
        return res.end("Method Not Allowed");
      }
      let rawBody;
      try {
        rawBody = await readBody(req, 10240);
      } catch (err) {
        if (err.statusCode === 413) {
          return sendHtml(
            res,
            413,
            renderLayout(
              "413 Too Large",
              '<h1>413 Payload Too Large</h1><a href="/">Back</a>',
            ),
          );
        }
        throw err;
      }

      const raw = parseFormBody(rawBody);
      const validation = validateInput(raw);

      if (!validation.ok) {
        const errorList = Object.values(validation.errors)
          .map((e) => `<li>${e}</li>`)
          .join("");
        const html = renderLayout(
          "Validation Error",
          `
          <h1>Validation Error</h1>
          <div class="error-box"><ul>${errorList}</ul></div>
          <form action="/calculate" method="POST" class="card">
            <label>BPM <input type="number" name="bpm" min="40" max="240" value="${raw.bpm ?? ""}" required /></label>
            <label>Time Signature
              <select name="timeSignature" required>
                <option value="4/4" ${raw.timeSignature === "4/4" ? "selected" : ""}>4/4</option>
                <option value="3/4" ${raw.timeSignature === "3/4" ? "selected" : ""}>3/4</option>
                <option value="6/8" ${raw.timeSignature === "6/8" ? "selected" : ""}>6/8</option>
              </select>
            </label>
            <label>Bars <input type="number" name="bars" min="1" value="${raw.bars ?? ""}" required /></label>
            <button type="submit">Calculate</button>
          </form>
        `,
        );
        return sendHtml(res, 400, html);
      }

      const result = calculateTempo(validation.values);
      await appendHistory({ input: validation.values, result });
      const history = await readHistory();
      const recentItems = history
        .slice(-10)
        .reverse()
        .map(
          (item) =>
            `<li>${item.input.bpm} BPM, ${item.input.timeSignature}, ${item.input.bars} bars → ${item.result.msPerBeat} ms/beat, total ${item.result.totalLengthSec} s</li>`,
        )
        .join("");

      const html = renderLayout(
        "Calculation Result",
        `
        <h1>Tempo & Delay Result</h1>
        <div class="card">
          <p><strong>Input:</strong> ${validation.values.bpm} BPM, ${validation.values.timeSignature}, ${validation.values.bars} bars</p>
          <p><strong>ms per beat:</strong> ${result.msPerBeat} ms</p>
          <p><strong>Delays:</strong> 1/4 = ${result.delaysMs.quarter} ms | 1/8 = ${result.delaysMs.eighth} ms | 1/16 = ${result.delaysMs.sixteenth} ms | dotted 1/8 = ${result.delaysMs.dottedEighth} ms</p>
          <p><strong>Bar length:</strong> ${result.barLengthSec} s</p>
          <p><strong>Total length:</strong> ${result.totalLengthSec} s</p>
        </div>
        <h2>Last 10 Calculations</h2>
        <div class="card"><ul>${recentItems}</ul></div>
        <nav class="links"><a href="/">Calculate again</a></nav>
      `,
      );
      return sendHtml(res, 200, html);
    }

    // 4. GET /api/calculate
    if (pathname === "/api/calculate") {
      if (req.method !== "GET") {
        res.writeHead(405, { Allow: "GET" });
        return res.end();
      }
      const raw = Object.fromEntries(searchParams.entries());
      const validation = validateInput(raw);
      if (!validation.ok) {
        return sendJson(res, 400, {
          error: "ValidationError",
          details: validation.errors,
        });
      }
      const result = calculateTempo(validation.values);
      const entry = await appendHistory({ input: validation.values, result });
      return sendJson(res, 200, {
        input: entry.input,
        result: entry.result,
        calculatedAt: entry.createdAt,
      });
    }

    // 5. GET & DELETE /api/history
    if (pathname === "/api/history") {
      if (req.method === "GET") {
        const limitRaw = searchParams.get("limit");
        let limit = 20;
        if (limitRaw !== null) {
          limit = Number(limitRaw);
          if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
            return sendJson(res, 400, {
              error: "ValidationError",
              details: { limit: "limit must be an integer between 1 and 100" },
            });
          }
        }
        const history = await readHistory();
        return sendJson(res, 200, history.slice().reverse().slice(0, limit));
      }
      if (req.method === "DELETE") {
        await clearHistory();
        res.writeHead(204);
        return res.end();
      }
      res.writeHead(405, { Allow: "GET, DELETE" });
      return res.end();
    }

    // 6. GET /about
    if (pathname === "/about") {
      if (req.method !== "GET") {
        res.writeHead(405, { Allow: "GET" });
        return res.end("Method Not Allowed");
      }
      const html = renderLayout(
        "About",
        `
        <h1>About</h1>
        <div class="card">
          <p><strong>Student:</strong> ${STUDENT_INFO}</p>
          <p><strong>Domain:</strong> Music Library and Playlists</p>
        </div>
        <nav class="links"><a href="/">Back to Calculator</a></nav>
      `,
      );
      return sendHtml(res, 200, html);
    }

    // 7. 404 Not Found
    if (pathname.startsWith("/api/")) {
      return sendJson(res, 404, {
        error: "NotFound",
        message: "Route not found",
      });
    }
    return sendHtml(
      res,
      404,
      renderLayout(
        "404 Not Found",
        '<h1>404 Page Not Found</h1><a href="/">Home</a>',
      ),
    );
  } catch (err) {
    console.error("Server error:", err);
    return sendJson(res, 500, {
      error: "InternalServerError",
      message: "Something went wrong",
    });
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
