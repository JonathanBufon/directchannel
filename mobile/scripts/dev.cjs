// Usa a API HTTPS configurada ou cria um túnel para a API local e para o Expo Go.
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');

const projectRoot = path.resolve(__dirname, '..');
const projectRequire = createRequire(path.join(projectRoot, 'package.json'));
const expoRoot = path.dirname(projectRequire.resolve('expo/package.json'));
const lan = process.argv.includes('--lan');
const remoteApi = process.argv.includes('--remote-api');
let child;
let proxy;
let tunnel;
let stopping = false;

async function stop(code = 0) {
    if (stopping) return;
    stopping = true;
    if (child && child.exitCode === null && child.signalCode === null) {
        await new Promise(resolve => {
            const timer = setTimeout(() => {
                child.kill('SIGKILL');
                resolve();
            }, 4000);
            child.once('exit', () => { clearTimeout(timer); resolve(); });
            child.kill('SIGINT');
        });
    }
    if (tunnel) await tunnel.stopAsync();
    if (proxy) { proxy.closeAllConnections(); proxy.close(); }
    process.exit(code);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

async function availablePort(port = 8081) {
    const probe = net.createServer();
    return new Promise((resolve, reject) => {
        probe.once('error', error => {
            if (error.code === 'EADDRINUSE' && port < 8091) resolve(availablePort(port + 1));
            else reject(error);
        });
        probe.listen(port, () => probe.close(() => resolve(port)));
    });
}

async function apiTunnel() {
    const port = Number(process.env.DIRECTCHANNEL_API_PORT || 8010);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Porta da API inválida.');
    const origin = `http://127.0.0.1:${port}`;
    try {
        const health = await fetch(`${origin}/api/me`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(5000),
        });
        if (health.status !== 401) throw new Error(`HTTP ${health.status}`);
        await health.body.cancel();
    } catch (error) {
        throw new Error(`A API não respondeu em ${origin}. Execute make dev antes de make mobile. (${error.message})`);
    }

    proxy = http.createServer((req, res) => {
        let pathname;
        try { pathname = new URL(req.url, origin).pathname; }
        catch { res.writeHead(400).end(); return; }
        // Publica apenas /api; a página raiz do Laravel permanece local.
        if (pathname !== '/api' && !pathname.startsWith('/api/')) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ message: 'Not found' }));
            return;
        }
        const headers = { ...req.headers, host: `127.0.0.1:${port}`, accept: 'application/json' };
        delete headers.connection;
        const upstream = http.request({ hostname: '127.0.0.1', port, path: req.url, method: req.method, headers }, reply => {
            res.writeHead(reply.statusCode, reply.headers);
            reply.pipe(res);
        });
        upstream.on('error', () => {
            if (res.headersSent) { res.destroy(); return; }
            res.writeHead(502, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ message: 'API local indisponível.' }));
        });
        req.on('aborted', () => upstream.destroy());
        res.on('close', () => upstream.destroy());
        req.pipe(upstream);
    });
    await new Promise((resolve, reject) => {
        proxy.once('error', reject);
        proxy.listen(0, '127.0.0.1', resolve);
    });

    // Usa o cliente e a autenticação já fornecidos pelo Expo SDK 58.
    // Este adaptador depende da estrutura interna do CLI; revisar ao atualizar o SDK.
    const expoRequire = createRequire(path.join(expoRoot, 'package.json'));
    const cliRoot = path.dirname(expoRequire.resolve('@expo/cli/package.json'));
    const cliRequire = createRequire(path.join(cliRoot, 'package.json'));
    const { getExpoAccountTunnelUrlAsync } = require(path.join(cliRoot, 'build/src/start/server/AsyncWsTunnel.js'));
    tunnel = cliRequire('@expo/ws-tunnel');
    const apiUrl = await getExpoAccountTunnelUrlAsync(projectRoot);
    if (!apiUrl) throw new Error('Entre na conta Expo em mobile/ com npx expo login e tente novamente.');
    const url = await tunnel.startAsync({
        apiUrl,
        targetUrl: `http://127.0.0.1:${proxy.address().port}`,
        onStatusChange(status) {
            if (status === 'disconnected') console.error('Túnel da API desconectado. Reinicie make mobile se a conexão não voltar.');
        },
    });
    return `${url.origin}/api`;
}

async function main() {
    if (process.argv.slice(2).some(arg => !['--lan', '--remote-api'].includes(arg))) {
        throw new Error('Uso: node scripts/dev.cjs [--lan] [--remote-api]');
    }
    process.env.NODE_ENV ??= 'development';
    if (remoteApi) {
        const { API_URL, ensureApiEnv } = require('./ensure-api-env.cjs');
        ensureApiEnv();
        // Também prevalece sobre variáveis antigas do terminal e de .env.local.
        process.env.EXPO_PUBLIC_API_URL = API_URL;
    }
    const expoRequire = createRequire(path.join(expoRoot, 'package.json'));
    expoRequire('@expo/env').load(projectRoot);
    const env = { ...process.env };
    if (!lan) {
        const configuredApi = env.EXPO_PUBLIC_API_URL;
        if (configuredApi && new URL(configuredApi).protocol === 'https:') {
            console.log('Usando API HTTPS configurada; preparando o túnel do Expo...');
        } else {
            console.log('Preparando túneis do Expo e da API local...');
            env.EXPO_PUBLIC_API_URL = await apiTunnel();
        }
        console.log(`API HTTPS: ${env.EXPO_PUBLIC_API_URL}`);
    }
    const port = await availablePort();
    console.log(`Node ${process.versions.node} | Expo na porta ${port} | ${lan ? 'rede local' : 'túnel'}`);
    child = spawn(process.execPath, [path.join(expoRoot, 'bin/cli'), 'start', '--go', lan ? '--lan' : '--tunnel', '--port', String(port), '--clear'], {
        cwd: projectRoot,
        env,
        stdio: 'inherit',
    });
    child.once('error', error => { console.error(error.message); void stop(1); });
    child.once('exit', code => void stop(code ?? 1));
}
main().catch(error => { console.error(error.message); void stop(1); });
