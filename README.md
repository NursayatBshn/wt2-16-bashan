# Tempo & Delay Calculator — Variant 16 (Music Library and Playlists)

**Course:** Web Technologies 2 (Back End) · Assignment 1 (A1)  
**Variant:** 16 — Music Library and Playlists  
**Student:** Bashan Nursayat (253646)

## Installation & Running

This project uses only built-in Node.js modules (no external runtime dependencies).

1. Clone the repository:
   ```bash
   git clone https://github.com/NursayatBshn/wt2-16-bashan.git
   cd wt2-16-bashan
   ```
2. (Optional) Configure environment variables based on `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Start the server:
   ```bash
   npm start
   ```
   Or run in watch mode during development:
   ```bash
   npm run dev
   ```
4. Run unit tests:
   ```bash
   npm test
   ```

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port on which the HTTP server listens |

## Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/` | HTML form for Tempo & Delay calculation |
| `GET` | `/style.css` | Stylesheet for HTML pages |
| `POST` | `/calculate` | Validates form data, calculates result, saves to history, returns HTML |
| `GET` | `/api/calculate` | Calculates tempo & delay from query params (`?bpm=&timeSignature=&bars=`), returns JSON |
| `GET` | `/api/history` | Returns calculation history in JSON (`?limit=1..100`, default `20`, newest first) |
| `DELETE` | `/api/history` | Clears calculation history (`204 No Content`) |
| `GET` | `/about` | Student info, variant number, and domain |

## Screenshots


![Form](image-1.png)
![Result](image-2.png)
![400 request](image-3.png)
![Postman Get request](image-4.png)
## Decisions Made

- Separate calculation module (`lib/calculator.js`): The logic for calculating speed and latency has been decoupled from HTTP and file operations. This facilitates unit testing using `node:test` and allows the code to be reused for the second task.
- ES modules (`"type": "module"`): The standard `import`/`export` syntax is used; CommonJS is not employed.
- Promise queue in `lib/storage.js`: Read-modify-write operations—performed via `fs/promises`—are now handled within a promise chain (`writeQueue`). This prevents race conditions when multiple requests attempt to update the `data/history.json` file simultaneously.
- Request body size limit: The `readBody` function in `lib/http-utils.js` monitors the number of bytes received. If the request body exceeds 10 KB, execution is terminated with a `413 Payload Too Large` error.
