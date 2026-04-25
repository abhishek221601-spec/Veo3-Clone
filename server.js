const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8080;
const DIR = __dirname;

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webm': 'video/webm',
    '.mp4': 'video/mp4',
    '.ico': 'image/x-icon'
};

// Follow redirects (up to 5 times)
function httpsGetFollow(targetUrl, maxRedirects = 5) {
    return new Promise((resolve, reject) => {
        function doGet(reqUrl, redirectsLeft) {
            https.get(reqUrl, { 
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                timeout: 120000 // 2 minute timeout for AI generation
            }, (res) => {
                if ((res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 307 || res.statusCode === 308) && res.headers.location) {
                    if (redirectsLeft <= 0) {
                        reject(new Error('Too many redirects'));
                        return;
                    }
                    let loc = res.headers.location;
                    // Handle relative redirects
                    if (loc.startsWith('/')) {
                        const parsed = new URL(reqUrl);
                        loc = parsed.origin + loc;
                    }
                    console.log(`  ↳ Redirect → ${loc.substring(0, 80)}...`);
                    res.resume(); // consume response
                    doGet(loc, redirectsLeft - 1);
                    return;
                }
                resolve(res);
            }).on('error', reject).on('timeout', () => reject(new Error('Request timed out')));
        }
        doGet(targetUrl, maxRedirects);
    });
}

const server = http.createServer(async (req, res) => {
    // ── CORS headers for all responses ──
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // ── CORS Proxy for Pollinations Image API ──
    if (req.url.startsWith('/api/image/')) {
        const rawPath = req.url.replace('/api/image/', '');
        const targetUrl = `https://image.pollinations.ai/prompt/${rawPath}`;
        console.log(`[Proxy] → ${targetUrl.substring(0, 100)}...`);

        try {
            const apiRes = await httpsGetFollow(targetUrl);
            
            if (apiRes.statusCode !== 200) {
                console.log(`  ✗ Status: ${apiRes.statusCode}`);
                res.writeHead(apiRes.statusCode, { 'Content-Type': 'text/plain' });
                res.end(`API returned ${apiRes.statusCode}`);
                apiRes.resume();
                return;
            }

            const contentType = apiRes.headers['content-type'] || 'image/jpeg';
            console.log(`  ✓ OK (${contentType})`);
            
            res.writeHead(200, {
                'Content-Type': contentType,
                'Cache-Control': 'public, max-age=3600'
            });
            apiRes.pipe(res);
        } catch (err) {
            console.error(`  ✗ Error: ${err.message}`);
            res.writeHead(502, { 'Content-Type': 'text/plain' });
            res.end('Proxy error: ' + err.message);
        }
        return;
    }

    // ── Static file server ──
    let filePath = req.url === '/' ? '/index.html' : req.url;
    filePath = path.join(DIR, decodeURIComponent(filePath.split('?')[0]));

    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not Found');
            return;
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

server.listen(PORT, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║   🎬 Veo3 AI - Free Video Generator         ║');
    console.log('║                                              ║');
    console.log('║   Open: http://localhost:' + PORT + '                ║');
    console.log('║   AI:   Pollinations.ai (FREE, no key)      ║');
    console.log('╚══════════════════════════════════════════════╝');
    console.log('');
});
