const fs = require('node:fs');
const path = require('node:path');

const API_URL = 'https://api-directchannel.jonathanbufon.tech/api';

function ensureApiEnv(envFile = path.resolve(__dirname, '../.env')) {
    const current = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
    const newline = current.includes('\r\n') ? '\r\n' : '\n';
    const assignment = `EXPO_PUBLIC_API_URL=${API_URL}`;
    let found = false;
    let updated = current.replace(/^[\t ]*(?:export[\t ]+)?EXPO_PUBLIC_API_URL[\t ]*=[^\r\n]*/gm, () => {
        if (found) return '';
        found = true;
        return assignment;
    });
    if (!found) {
        updated += (updated && !updated.endsWith('\n') ? newline : '') + assignment + newline;
    }
    if (updated === current) return false;
    fs.writeFileSync(envFile, updated, { mode: 0o600 });
    console.log(`mobile/.env: URL da API ajustada para ${API_URL}`);
    return true;
}

module.exports = { API_URL, ensureApiEnv };
if (require.main === module) ensureApiEnv();
