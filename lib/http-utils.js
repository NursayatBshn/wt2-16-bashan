export function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8'});
    res.end(JSON.stringify(data));
}

export function sendHtml(res, statusCode, html) {
    res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8'});
    res.end(html);
}

export async function readBody(req, maxBytes = 10240) {
    const chunks = [];
    let totalBytes = 0;

    for await (const chunk of req) {
        totalBytes += chunk.length;
        if (totalBytes > maxBytes) {
            const err = new Error('Payload Too Large');
            err.statusCode = 413;
            throw err;
        }
        chunks.push(chunk);
    }
    
    return Buffer.concat(chunks).toString('utf-8');
}

export function parseFormBody(rawBody) {
    return Object.fromEntries(new URLSearchParams(rawBody));
}