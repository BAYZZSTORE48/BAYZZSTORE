/**
 * FlickReels Scraper
 * Creator: IzzXd
 * Base: https://www.flickreels.net/id/
 * Saluran: https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325
 * Note: pliss guys jangan di klaim 100% buatan lu, lu boleh kok modifikasi trs share lagi tapi tolong jangan ilangin header creator sama ch-nya
 */

const fs = require('fs');
const crypto = require('crypto');
const axios = require('axios');
const cheerio = require('cheerio');

const _p = ["fJMupwGtP5IrlSHzB608x3nEdfsErTvFeMd081GnP5Ap", "w3XyVqs9w32RI6cD+GrEeJYnpgT4PsEolCOiAao8xw=="];
const _k = [0x4d, 0xa1, 0x17, 0xc3, 0x62, 0x9e, 0x0b, 0xf4];

function _ld() {
    const raw = Buffer.from(_p.join(''), 'base64');
    const out = Buffer.alloc(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ _k[i % _k.length];
    return out.toString('utf8');
}

function _hd() {
    try {
        const src = fs.readFileSync(__filename, 'utf8');
        const m = src.match(/^\s*\/\*\*[\s\S]*?\*\//);
        if (!m) return '';
        const keys = ['Creator:', 'Saluran:', 'Note:'];
        const lines = m[0].split('\n').map(l => l.replace(/^\s*\*?\s*/, '').replace(/\s+/g, ''));
        const pick = keys.map(k => lines.find(l => l.startsWith(k)));
        if (pick.some(x => !x)) return '';
        return crypto.createHash('sha256').update(pick.join('')).digest('hex');
    } catch (_) {
        return '';
    }
}

function _ck() {
    const h = _hd();
    if (!h || h !== _ld()) throw new Error('ctx invalid');
}

const BASE_URL = 'https://www.flickreels.net';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchHtml(pathOrUrl) {
    _ck();
    const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${BASE_URL}${pathOrUrl}`;
    const res = await axios.get(url, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8' },
        timeout: 20000
    });
    return cheerio.load(res.data);
}

async function home() {
    _ck();
    const $ = await fetchHtml('/id/');
    const categories = [];
    $('a[href^="/id/classify/"]').each((_, el) => {
        const name = $(el).text().trim();
        const href = $(el).attr('href');
        if (name && href) categories.push({ name, url: `${BASE_URL}${href}` });
    });
    const dramas = [];
    $('a[href*="/id/drama/"], a[href*="/id/play/"]').each((_, el) => {
        const href = $(el).attr('href');
        const title = $(el).attr('title') || $(el).text().trim();
        const img = $(el).find('img').attr('src') || $(el).find('img').attr('data-src');
        if (href && title) {
            dramas.push({ title, url: href.startsWith('http') ? href : `${BASE_URL}${href}`, cover: img || null });
        }
    });
    return { categories, dramas };
}

async function classify(urlOrPath = '/id/classify') {
    _ck();
    const $ = await fetchHtml(urlOrPath);
    const items = [];
    $('a[href*="/id/drama/"], a[href*="/id/play/"]').each((_, el) => {
        const href = $(el).attr('href');
        const title = $(el).attr('title') || $(el).text().trim();
        const img = $(el).find('img').attr('src') || $(el).find('img').attr('data-src');
        if (href && title) {
            items.push({ title, url: href.startsWith('http') ? href : `${BASE_URL}${href}`, cover: img || null });
        }
    });
    return items;
}

async function detail(urlOrPath) {
    _ck();
    if (!urlOrPath) throw new Error('URL drama wajib diisi.');
    const $ = await fetchHtml(urlOrPath);
    const title = $('h1').first().text().trim() || $('title').text().trim();
    const description = $('meta[name="description"]').attr('content') || '';
    const cover = $('meta[property="og:image"]').attr('content') || null;
    const video = $('video source').attr('src') || $('video').attr('src') || null;
    return { title, description, cover, video };
}

function printUsage() {
    console.log([
        'Usage:',
        ' node flickreels.js home',
        ' node flickreels.js classify [url_or_path]',
        ' node flickreels.js detail <url_or_path>'
    ].join('\n'));
}

async function main() {
    const [, , action, ...rest] = process.argv;
    const arg = rest.join(' ').trim();
    const start = Date.now();

    if (!action) {
        printUsage();
        process.exit(0);
    }

    try {
        let data;
        if (action === 'home') {
            data = await home();
        } else if (action === 'classify') {
            data = await classify(arg || '/id/classify');
        } else if (action === 'detail') {
            if (!arg) { printUsage(); process.exit(1); }
            data = await detail(arg);
        } else {
            printUsage();
            process.exit(1);
        }

        console.log(JSON.stringify({
            Creator: 'IzzXd',
            Saluran: 'https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325',
            time: `${Date.now() - start}ms`,
            status: true,
            data
        }, null, 2));
    } catch (err) {
        console.log(JSON.stringify({
            Creator: 'IzzXd',
            Saluran: 'https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325',
            time: `${Date.now() - start}ms`,
            status: false,
            error: err.message
        }, null, 2));
        process.exit(1);
    }
}

module.exports = {
    home,
    classify,
    detail
};

if (require.main === module) {
    main();
}
