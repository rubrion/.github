#!/usr/bin/env node
// Store publishing secrets: one folder per app, filled by a person, sent by
// this script to GitHub (secrets/variables), Codemagic (env group), Infisical
// and Apple (bundle id). Values only travel on stdin or in API request bodies;
// nothing here prints a value. Node 20+, `gh` signed in, `openssl`, and the
// Infisical helper (~/.claude/skills/infisical-secrets) signed in.
//
//   node store-secrets.mjs init  <dir> --name Gestus --bundle br.app.gestus \
//        --repo rubrion/gestus --codemagic gestus --group gestus \
//        --infisical gestus-b76l
//   node store-secrets.mjs check <dir>     # what is filled, what each step will do
//   node store-secrets.mjs apply <dir> [--only apple,github,codemagic,infisical]
//
// See README.md next to this file.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const INFISICAL = path.join(os.homedir(), '.claude/skills/infisical-secrets/scripts/infisical-secret');

const [cmd, dirArg, ...rest] = process.argv.slice(2);
const flags = {};
for (let i = 0; i < rest.length; i++) {
	if (rest[i].startsWith('--')) flags[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') ? true : rest[++i];
}

function die(msg) {
	console.error(`✗ ${msg}`);
	process.exit(1);
}
const ok = (m) => console.log(`✓ ${m}`);
const skip = (m) => console.log(`· ${m}`);
const warn = (m) => console.log(`! ${m}`);

if (!cmd || !dirArg || !['init', 'check', 'apply'].includes(cmd)) {
	console.log('usage: store-secrets.mjs init|check|apply <dir> [flags]   (see README.md)');
	process.exit(cmd ? 1 : 0);
}
const DIR = path.resolve(dirArg.replace(/^~(?=$|\/)/, os.homedir()));

// ── helpers ──────────────────────────────────────────────────────────────────

/** Run a command; `input` goes on stdin. Output is captured, never echoed. */
function run(bin, args, { input, env } = {}) {
	const r = spawnSync(bin, args, { input, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 24 });
	return { code: r.status ?? 1, out: r.stdout ?? '', err: (r.stderr ?? '') + (r.error ? String(r.error) : '') };
}

function readEnv(file) {
	const env = {};
	for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
		const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
		if (!m) continue;
		let v = m[2];
		if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
		else v = v.replace(/\s+#.*$/, '');
		env[m[1]] = v;
	}
	return env;
}

const file = (name) => path.join(DIR, name);
const exists = (name) => fs.existsSync(file(name));
const firstMatch = (re) => fs.readdirSync(DIR).find((f) => re.test(f));

async function http(method, url, { headers = {}, body } = {}) {
	const res = await fetch(url, {
		method,
		headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
		body: body ? JSON.stringify(body) : undefined,
	});
	const text = await res.text();
	let json;
	try {
		json = text ? JSON.parse(text) : null;
	} catch {
		json = null;
	}
	return { status: res.status, json, text };
}

/** Error text from an API response, trimmed, without echoing what we sent. */
const why = (r) => `HTTP ${r.status}: ${(r.json?.errors?.[0]?.detail ?? r.json?.message ?? r.json?.error ?? r.text ?? '').toString().slice(0, 200)}`;

// ── init ─────────────────────────────────────────────────────────────────────

if (cmd === 'init') {
	fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
	fs.chmodSync(DIR, 0o700);
	const envPath = file('secrets.env');
	if (fs.existsSync(envPath)) {
		skip(`${envPath} already exists, left as is`);
	} else {
		const fill = {
			__APP_NAME__: flags.name ?? '',
			__IOS_BUNDLE_ID__: flags.bundle ?? '',
			__GITHUB_REPO__: flags.repo ?? '',
			__CODEMAGIC_APP__: flags.codemagic ?? '',
			__CODEMAGIC_GROUP__: flags.group ?? '',
			__INFISICAL_APP_PROJECT__: flags.infisical ?? '',
		};
		let t = fs.readFileSync(path.join(HERE, 'template.env'), 'utf8');
		for (const [k, v] of Object.entries(fill)) t = t.replaceAll(k, v);
		fs.writeFileSync(envPath, t, { mode: 0o600 });
		ok(`wrote ${envPath}`);
	}

	// Codemagic's certificate key: one per Apple account, reused by every app, so
	// Apple's limit on distribution certificates is never hit. If Infisical
	// already has it, do not generate another.
	if (!exists('certificate-private-key.pem')) {
		const listed = run(INFISICAL, ['list', '-p', 'infra', '-e', 'prod', '--path', '/apple']);
		if (listed.code === 0 && /^CERTIFICATE_PRIVATE_KEY$/m.test(listed.out)) {
			warn('infra:prod:/apple/CERTIFICATE_PRIVATE_KEY already exists: export it to certificate-private-key.pem here instead of making a new one');
		} else {
			const r = run('openssl', ['genrsa', '-out', file('certificate-private-key.pem'), '2048']);
			if (r.code) die(`openssl genrsa: ${r.err}`);
			fs.chmodSync(file('certificate-private-key.pem'), 0o600);
			ok('generated certificate-private-key.pem (Codemagic signs iOS builds with it)');
		}
	}
	if (!exists('devid.key')) {
		const r = run('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', file('devid.key'), '-out', file('devid.csr'), '-subj', `/CN=${flags.name ?? 'Developer ID'}`]);
		if (r.code) die(`openssl req: ${r.err}`);
		fs.chmodSync(file('devid.key'), 0o600);
		ok('generated devid.key + devid.csr (upload the .csr for the Developer ID certificate)');
	}
	console.log(`\nNext: fill ${envPath}, drop AuthKey_<KEY ID>.p8 and developerID_application.cer here, then run check.`);
	process.exit(0);
}

// ── load ─────────────────────────────────────────────────────────────────────

if (!fs.existsSync(file('secrets.env'))) die(`${file('secrets.env')} not found: run init first`);
const E = readEnv(file('secrets.env'));
const p8Name = firstMatch(/^AuthKey_.*\.p8$/);
const cerName = firstMatch(/\.cer$/);
const has = (...keys) => keys.every((k) => E[k]);
const only = flags.only ? new Set(String(flags.only).split(',')) : null;
const want = (step) => !only || only.has(step);

if (p8Name && E.APPLE_API_KEY_ID && !p8Name.includes(E.APPLE_API_KEY_ID)) warn(`${p8Name} does not match APPLE_API_KEY_ID`);

const ascReady = has('APPLE_API_ISSUER', 'APPLE_API_KEY_ID') && !!p8Name;
const devidReady = !!cerName && exists('devid.key');
const cmReady = has('CODEMAGIC_API_TOKEN', 'CODEMAGIC_APP', 'CODEMAGIC_GROUP');
const msixReady = has('MSIX_IDENTITY_NAME', 'MSIX_PUBLISHER', 'MSIX_PUBLISHER_DISPLAY_NAME');

if (cmd === 'check') {
	const line = (label, ready, need) => console.log(`${ready ? '✓' : '·'} ${label}${ready ? '' : `  (needs ${need})`}`);
	line('Apple API key', ascReady, 'APPLE_API_ISSUER, APPLE_API_KEY_ID, AuthKey_*.p8');
	line('Developer ID certificate', devidReady, 'developerID_application.cer + devid.key');
	line('Codemagic certificate key', exists('certificate-private-key.pem'), 'certificate-private-key.pem (init)');
	line('Codemagic API', cmReady, 'CODEMAGIC_API_TOKEN, CODEMAGIC_APP, CODEMAGIC_GROUP');
	line('Microsoft Store identity', msixReady, 'MSIX_*');
	line('GitHub repo', !!E.GITHUB_REPO, 'GITHUB_REPO');
	line('iOS bundle id', !!E.IOS_BUNDLE_ID, 'IOS_BUNDLE_ID');
	process.exit(0);
}

// ── values (kept in memory, never printed) ──────────────────────────────────

const V = {};
if (ascReady) {
	V.APPLE_API_ISSUER = E.APPLE_API_ISSUER;
	V.APPLE_API_KEY = E.APPLE_API_KEY_ID;
	V.APPLE_API_KEY_P8 = fs.readFileSync(file(p8Name), 'utf8').trim();
}
if (E.APPLE_TEAM_ID) V.APPLE_TEAM_ID = E.APPLE_TEAM_ID;
if (exists('certificate-private-key.pem')) V.CERTIFICATE_PRIVATE_KEY = fs.readFileSync(file('certificate-private-key.pem'), 'utf8').trim();

if (devidReady) {
	// .cer from Apple is DER; accept PEM too.
	let pem = run('openssl', ['x509', '-inform', 'der', '-in', file(cerName)]);
	if (pem.code) pem = run('openssl', ['x509', '-in', file(cerName)]);
	if (pem.code) die(`${cerName} is not a certificate`);
	const certPem = pem.out;
	const subject = run('openssl', ['x509', '-noout', '-subject', '-nameopt', 'RFC2253'], { input: certPem }).out;
	const cn = subject.match(/CN=((?:\\,|[^,])+)/)?.[1]?.replace(/\\,/g, ',').trim();
	if (!cn?.startsWith('Developer ID Application')) die(`${cerName} is not a "Developer ID Application" certificate (${cn ?? 'no CN'})`);
	const pubCert = crypto.createPublicKey(certPem).export({ type: 'spki', format: 'der' });
	const pubKey = crypto.createPublicKey(fs.readFileSync(file('devid.key'))).export({ type: 'spki', format: 'der' });
	if (!pubCert.equals(pubKey)) die(`${cerName} was not made from devid.csr (key mismatch)`);
	const password = crypto.randomBytes(24).toString('base64url');
	const p12 = path.join(DIR, 'devid.p12');
	fs.writeFileSync(file('devid.pem'), certPem);
	const r = run('openssl', ['pkcs12', '-export', '-legacy', '-inkey', file('devid.key'), '-in', file('devid.pem'), '-out', p12, '-passout', 'env:P12PASS'], {
		env: { P12PASS: password },
	});
	if (r.code) die(`openssl pkcs12: ${r.err.slice(0, 200)}`);
	fs.chmodSync(p12, 0o600);
	V.APPLE_CERTIFICATE = fs.readFileSync(p12).toString('base64');
	V.APPLE_CERTIFICATE_PASSWORD = password;
	V.APPLE_SIGNING_IDENTITY = cn;
	V.DEVELOPER_ID_PRIVATE_KEY = fs.readFileSync(file('devid.key'), 'utf8').trim();
	ok(`Developer ID certificate checked: ${cn}`);
}
if (msixReady) {
	V.MSIX_IDENTITY_NAME = E.MSIX_IDENTITY_NAME;
	if (E.MSIX_DISPLAY_NAME) V.MSIX_DISPLAY_NAME = E.MSIX_DISPLAY_NAME;
	V.MSIX_PUBLISHER = E.MSIX_PUBLISHER;
	V.MSIX_PUBLISHER_DISPLAY_NAME = E.MSIX_PUBLISHER_DISPLAY_NAME;
}

let failed = false;
const fail = (m) => {
	failed = true;
	console.log(`✗ ${m}`);
};

// ── Apple: bundle id + app record ────────────────────────────────────────────

function ascToken() {
	const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
	const now = Math.floor(Date.now() / 1000);
	const data = `${b64({ alg: 'ES256', kid: V.APPLE_API_KEY, typ: 'JWT' })}.${b64({ iss: V.APPLE_API_ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
	const sig = crypto.sign('sha256', Buffer.from(data), { key: V.APPLE_API_KEY_P8, dsaEncoding: 'ieee-p1363' });
	return `${data}.${sig.toString('base64url')}`;
}

if (want('apple')) {
	if (!ascReady || !E.IOS_BUNDLE_ID) skip('apple: no API key or IOS_BUNDLE_ID');
	else {
		const auth = { authorization: `Bearer ${ascToken()}` };
		const api = 'https://api.appstoreconnect.apple.com/v1';
		const id = E.IOS_BUNDLE_ID;
		const found = await http('GET', `${api}/bundleIds?filter[identifier]=${encodeURIComponent(id)}&limit=200`, { headers: auth });
		if (found.status !== 200) fail(`apple: API key refused (${why(found)})`);
		else {
			if (found.json.data.some((b) => b.attributes.identifier === id)) ok(`apple: bundle id ${id} registered`);
			else {
				const made = await http('POST', `${api}/bundleIds`, {
					headers: auth,
					body: { data: { type: 'bundleIds', attributes: { identifier: id, name: (E.APP_NAME || '').normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').trim() || id.replace(/\./g, ' '), platform: 'IOS' } } },
				});
				if (made.status === 201) ok(`apple: registered bundle id ${id}`);
				else fail(`apple: could not register ${id} (${why(made)})`);
			}
			const app = await http('GET', `${api}/apps?filter[bundleId]=${encodeURIComponent(id)}`, { headers: auth });
			if (app.json?.data?.length) ok(`apple: App Store Connect app exists (Apple ID ${app.json.data[0].id})`);
			else warn(`apple: no App Store Connect app for ${id} yet; create it at https://appstoreconnect.apple.com/apps (+ → New App). Apple's API cannot.`);
		}
	}
}

// ── GitHub: repository secrets + variables (desktop workflow) ───────────────

if (want('github')) {
	if (!E.GITHUB_REPO) skip('github: no GITHUB_REPO');
	else {
		const secrets = ['APPLE_API_ISSUER', 'APPLE_API_KEY', 'APPLE_API_KEY_P8', 'APPLE_TEAM_ID', 'APPLE_CERTIFICATE', 'APPLE_CERTIFICATE_PASSWORD', 'APPLE_SIGNING_IDENTITY'];
		for (const k of secrets) {
			if (!V[k]) continue;
			const r = run('gh', ['secret', 'set', k, '-R', E.GITHUB_REPO], { input: V[k] });
			r.code ? fail(`github: secret ${k}: ${r.err.trim().slice(0, 200)}`) : ok(`github: secret ${k}`);
		}
		for (const k of ['MSIX_DISPLAY_NAME', 'MSIX_IDENTITY_NAME', 'MSIX_PUBLISHER', 'MSIX_PUBLISHER_DISPLAY_NAME']) {
			if (!V[k]) continue;
			const r = run('gh', ['variable', 'set', k, '-R', E.GITHUB_REPO], { input: V[k] });
			r.code ? fail(`github: variable ${k}: ${r.err.trim().slice(0, 200)}`) : ok(`github: variable ${k}`);
		}
	}
}

// ── Codemagic: app env group ─────────────────────────────────────────────────

if (want('codemagic')) {
	if (!cmReady) skip('codemagic: no CODEMAGIC_API_TOKEN / CODEMAGIC_APP / CODEMAGIC_GROUP');
	else {
		const h = { 'x-auth-token': E.CODEMAGIC_API_TOKEN };
		const list = (j) => (Array.isArray(j) ? j : (j?.results ?? j?.data ?? j?.items ?? j?.variables ?? j?.variable_groups ?? []));
		let appId = /^[0-9a-f]{24}$/.test(E.CODEMAGIC_APP) ? E.CODEMAGIC_APP : null;
		if (!appId) {
			const apps = await http('GET', 'https://api.codemagic.io/apps', { headers: h });
			if (apps.status !== 200) fail(`codemagic: token refused (${why(apps)})`);
			else {
				const want = E.CODEMAGIC_APP.toLowerCase();
				const all = apps.json.applications ?? [];
				let hit = all.filter((a) => a.appName?.toLowerCase() === want);
				// Codemagic names an app after its repo but allows renames: fall back to the repository URL
				if (!hit.length) hit = all.filter((a) => new RegExp(`[/:]${want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.git)?"`, 'i').test(JSON.stringify(a.repository ?? a)));
				if (hit.length === 1) appId = hit[0]._id;
				else fail(`codemagic: ${hit.length ? 'several apps' : 'no app'} named ${E.CODEMAGIC_APP} (apps: ${all.map((a) => a.appName).join(', ')}); put its id (from its codemagic.io/app/<id> URL) in CODEMAGIC_APP`);
			}
		}
		if (appId) {
			const v3 = 'https://codemagic.io/api/v3';
			const groups = await http('GET', `${v3}/apps/${appId}/variable-groups?page_size=100`, { headers: h });
			let group = list(groups.json).find((g) => g.name === E.CODEMAGIC_GROUP);
			if (!group && groups.status === 200) {
				const made = await http('POST', `${v3}/apps/${appId}/variable-groups`, { headers: h, body: { name: E.CODEMAGIC_GROUP } });
				group = made.json?.data ?? made.json;
				if (made.status >= 300 || !group?.id) {
					fail(`codemagic: could not create group ${E.CODEMAGIC_GROUP} (${why(made)})`);
					group = null;
				} else ok(`codemagic: created group ${E.CODEMAGIC_GROUP}`);
			} else if (!group) fail(`codemagic: could not list groups (${why(groups)})`);

			if (group) {
				const vars = {
					APP_STORE_CONNECT_ISSUER_ID: V.APPLE_API_ISSUER,
					APP_STORE_CONNECT_KEY_IDENTIFIER: V.APPLE_API_KEY,
					APP_STORE_CONNECT_PRIVATE_KEY: V.APPLE_API_KEY_P8,
					CERTIFICATE_PRIVATE_KEY: V.CERTIFICATE_PRIVATE_KEY,
				};
				const current = list((await http('GET', `${v3}/variable-groups/${group.id}/variables?page_size=100`, { headers: h })).json);
				for (const [name, value] of Object.entries(vars)) {
					if (!value) continue;
					const there = current.find((x) => x.name === name);
					const r = there
						? await http('PATCH', `${v3}/variable-groups/${group.id}/variables/${there.id}`, { headers: h, body: { value, secure: true } })
						: await http('POST', `${v3}/variable-groups/${group.id}/variables`, { headers: h, body: { secure: true, variables: [{ name, value }] } });
					r.status < 300 ? ok(`codemagic: ${E.CODEMAGIC_GROUP}/${name} (secure)`) : fail(`codemagic: ${name} (${why(r)})`);
				}
			}
		}
	}
}

// ── Infisical: copies of everything ─────────────────────────────────────────

if (want('infisical')) {
	if (!fs.existsSync(INFISICAL)) skip(`infisical: helper not found at ${INFISICAL}`);
	else {
		const put = (project, p, name, value, comment) => {
			if (!value) return;
			const r = run(INFISICAL, ['put', '-p', project, '-e', 'prod', '--path', p, name, '--comment', comment], { input: value });
			if (r.code === 2) die(`infisical: not signed in. Run:  ! infisical login --domain https://infisical.rubrion.ai/api   then apply again (--only infisical)`);
			r.code ? fail(`infisical: ${project}:prod:${p}/${name}: ${r.err.trim().slice(0, 200)}`) : ok(`infisical: ${project}:prod:${p}/${name}`);
		};
		const A = [E.INFISICAL_APPLE_PROJECT || 'infra', E.INFISICAL_APPLE_PATH || '/apple'];
		put(...A, 'APPLE_API_ISSUER', V.APPLE_API_ISSUER, 'App Store Connect API: Issuer ID');
		put(...A, 'APPLE_API_KEY_ID', V.APPLE_API_KEY, 'App Store Connect API: Key ID');
		put(...A, 'APPLE_API_KEY_P8', V.APPLE_API_KEY_P8, 'App Store Connect API: AuthKey .p8 contents');
		put(...A, 'APPLE_TEAM_ID', V.APPLE_TEAM_ID, 'Apple Developer Team ID');
		put(...A, 'CERTIFICATE_PRIVATE_KEY', V.CERTIFICATE_PRIVATE_KEY, 'Codemagic fetch-signing-files key; ONE per Apple account, reuse for every app');
		put(...A, 'DEVELOPER_ID_PRIVATE_KEY', V.DEVELOPER_ID_PRIVATE_KEY, 'Developer ID Application certificate private key');
		put(...A, 'DEVELOPER_ID_P12_BASE64', V.APPLE_CERTIFICATE, 'Developer ID Application .p12, base64 (GitHub APPLE_CERTIFICATE)');
		put(...A, 'DEVELOPER_ID_P12_PASSWORD', V.APPLE_CERTIFICATE_PASSWORD, 'password of DEVELOPER_ID_P12_BASE64');
		put(...A, 'DEVELOPER_ID_IDENTITY', V.APPLE_SIGNING_IDENTITY, 'GitHub APPLE_SIGNING_IDENTITY');
		if (E.INFISICAL_APP_PROJECT) {
			const P = [E.INFISICAL_APP_PROJECT, E.INFISICAL_APP_PATH || '/stores'];
			put(...P, 'MSIX_DISPLAY_NAME', V.MSIX_DISPLAY_NAME, 'Partner Center → Product identity (reserved name)');
			put(...P, 'MSIX_IDENTITY_NAME', V.MSIX_IDENTITY_NAME, 'Partner Center → Product identity');
			put(...P, 'MSIX_PUBLISHER', V.MSIX_PUBLISHER, 'Partner Center → Product identity');
			put(...P, 'MSIX_PUBLISHER_DISPLAY_NAME', V.MSIX_PUBLISHER_DISPLAY_NAME, 'Partner Center → Product identity');
			put(...P, 'CODEMAGIC_API_TOKEN', E.CODEMAGIC_API_TOKEN, 'Codemagic API token (personal)');
		}
	}
}

console.log(failed ? '\nSome steps failed (above). Fix and run apply again: every step is an upsert.' : `\nDone. Once Infisical has everything, delete ${DIR}.`);
process.exit(failed ? 1 : 0);
