import { createHash } from "node:crypto";
import { readFile, readdir, rename, writeFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import {
	cdnUrl,
	folder,
	imageKey,
	mapImages,
	origin,
} from "../src/utils/image-urls.mjs";

const types = {
	webp: "image/webp",
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	avif: "image/avif",
	gif: "image/gif",
	svg: "image/svg+xml",
	ico: "image/x-icon",
};
const prefix = `/file/${folder}/`;
const maxBytes = 20 * 1024 * 1024;
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function optionalFile(file, fallback) {
	try {
		return await readFile(file, "utf8");
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
		return fallback;
	}
}

// 重试时重新 HEAD，避免服务端已经收到文件、但响应中断时再次上传。
async function retry(operation) {
	for (const wait of [0, 3000, 12000]) {
		if (wait) await delay(wait);
		try {
			return await operation();
		} catch (error) {
			if (
				wait === 12000 ||
				(error.status && error.status < 500 && error.status !== 429)
			)
				throw error;
		}
	}
}

function httpError(stage, response) {
	return Object.assign(new Error(`${stage} HTTP ${response.status}`), {
		status: response.status,
	});
}

// 仅下载明确许可的公开图片。绝不向来源站或重定向目标发送上传凭据。
async function download(url) {
	const response = await fetch(url, {
		redirect: "error",
		signal: AbortSignal.timeout(20000),
	});
	const type = response.headers.get("content-type")?.split(";")[0];
	const ext = Object.keys(types).find((key) => types[key] === type);
	if (!response.ok) throw httpError("来源", response);
	if (!ext || ext === "svg") throw Error("来源不是支持的图片格式");
	const chunks = [];
	let total = 0;
	for await (const chunk of response.body) {
		total += chunk.length;
		if (total > maxBytes) throw Error("外部图片超过 20 MiB");
		chunks.push(chunk);
	}
	return { bytes: Buffer.concat(chunks), ext };
}

// 上传前按内容查重；探测使用独立查询串，避免 CDN 把上传前的 404 缓存到直链。
async function publish(bytes, ext, name, token, stats) {
	const path = prefix + name;
	const check = await fetch(`${origin}${path}?check=${Date.now()}`, {
		method: "HEAD",
		redirect: "error",
		signal: AbortSignal.timeout(15000),
	});
	if (check.ok && check.headers.get("content-type")?.startsWith("image/")) {
		stats.reused++;
		return path;
	}
	if (check.status !== 404) throw httpError("图床检查", check);

	const form = new FormData();
	form.append("file", new Blob([bytes], { type: types[ext] }), name);
	const response = await fetch(
		`${origin}/upload?uploadFolder=${folder}&uploadNameType=origin&serverCompress=false`,
		{
			method: "POST",
			body: form,
			redirect: "error",
			signal: AbortSignal.timeout(60000),
			headers: { Authorization: `Bearer ${token}` },
		},
	);
	if (!response.ok) throw httpError("上传", response);
	const result = await response.json();
	const item = result[0] ?? result;
	if (item.src !== path || item.expiresAt)
		throw Error("图床未返回预期的永久 src");
	stats.uploaded++;
	return item.src;
}

export async function syncImages({
	dir,
	site,
	root = process.cwd(),
	upload = false,
	localOnly = false,
	env = process.env,
}) {
	const out = dir instanceof URL ? fileURLToPath(dir) : dir;
	const manifest = join(root, "image-cdn.json");
	const previous = await optionalFile(manifest, "{}\n");
	const cache = JSON.parse(previous);
	// 只有手动镜像外链时读取 .env；Actions 上传仅使用该步骤注入的密钥。
	const settings =
		upload && !localOnly
			? {
					...parseEnv(await optionalFile(join(root, ".env"), "")),
					...env,
				}
			: env;
	const token = upload ? settings.IMGBED_TOKEN?.trim() : undefined;
	if (upload && !token) throw Error("上传图片需要设置 IMGBED_TOKEN");
	const hosts = new Set([
		"rainimg.236668.xyz",
		"imgcdn.236668.xyz",
		"q1.qlogo.cn",
		"img.alicdn.com",
		...(settings.IMGBED_REMOTE_HOSTS || "")
			.split(",")
			.map((host) => host.trim())
			.filter(Boolean),
	]);
	const siteOrigin = new URL(site).origin;
	// 只接受构建目录内的普通文件，不跟随指向其他位置的符号链接。
	const files = (await readdir(out, { recursive: true, withFileTypes: true }))
		.filter((entry) => entry.isFile())
		.map((entry) =>
			relative(out, join(entry.parentPath, entry.name)).replaceAll(
				"\\",
				"/",
			),
		);
	const local = new Set(
		files
			.filter((file) =>
				Object.hasOwn(types, extname(file).slice(1).toLowerCase()),
			)
			.map((file) => `/${file}`),
	);
	const documents = files.filter((file) => /\.(html|xml|css)$/.test(file));
	const sources = new Map();

	for (const file of documents) {
		const text = await readFile(join(out, file), "utf8");
		mapImages(text, (src) => {
			const key = imageKey(src, siteOrigin);
			if (sources.has(key)) return;
			if (key.startsWith("/")) {
				// 以构建产物清单为边界，不扫描源码、草稿或未引用的相册。
				let path;
				try {
					path = decodeURIComponent(key);
				} catch {
					return;
				}
				if (local.has(path)) sources.set(key, path);
			} else {
				// 已镜像的自定义外链也可离线替换，无需在部署环境重复配置来源白名单。
				if (localOnly || !token) {
					if (Object.hasOwn(cache, key)) sources.set(key, null);
					return;
				}
				if (!URL.canParse(key)) return;
				const url = new URL(key);
				if (
					url.username ||
					url.password ||
					url.port ||
					!hosts.has(url.hostname)
				)
					return;
				if (
					url.hostname === "q1.qlogo.cn" ||
					Object.hasOwn(
						types,
						extname(url.pathname).slice(1).toLowerCase(),
					)
				)
					sources.set(key, null);
			}
		});
	}
	const stats = { total: sources.size, uploaded: 0, reused: 0, fallback: 0 };
	const ready = new Map();
	const known = new Set(Object.values(cache));
	// 该图床使用 Telegram，批量并发写入容易被限流。只对真正需要上传的文件串行限速。
	let lastUpload = 0;
	for (const [key, path] of sources) {
		const old = cache[key];
		const refresh =
			settings.IMGBED_REFRESH === "1" ||
			key.startsWith("https://q1.qlogo.cn/");
		if (!path && (localOnly || !token || (old && !refresh))) {
			if (old) ready.set(key, old);
			continue;
		}
		try {
			const { bytes, ext } = path
				? {
						bytes: await readFile(join(out, path)),
						ext: extname(path).slice(1).toLowerCase(),
					}
				: await retry(() => download(key));
			const name = `${digest(bytes)}.${ext}`;
			let target = prefix + name;
			if (!known.has(target)) {
				if (!token) continue;
				const wait = 3200 - (Date.now() - lastUpload);
				if (wait > 0) await delay(wait);
				lastUpload = Date.now();
				target = await retry(() =>
					publish(bytes, ext, name, token, stats),
				);
				known.add(target);
				if (stats.uploaded && stats.uploaded % 10 === 0)
					console.log(`[图床] 已上传 ${stats.uploaded} 张`);
			}
			ready.set(key, target);
		} catch (error) {
			console.warn(`[图床] ${key.split("?")[0]}：${error.message}`);
			if (!path && old) ready.set(key, old);
		}
	}
	if (token && ready.size) {
		const merged = { ...cache, ...Object.fromEntries(ready) };
		const next =
			JSON.stringify(merged, Object.keys(merged).sort(), "\t") + "\n";
		if (next !== previous) {
			await writeFile(manifest + ".tmp", next);
			await rename(manifest + ".tmp", manifest);
		}
	}
	for (const file of documents) {
		const target = join(out, file);
		const text = await readFile(target, "utf8");
		const result = mapImages(text, (src) =>
			cdnUrl(ready.get(imageKey(src, siteOrigin)), src),
		);
		if (result !== text) await writeFile(target, result);
	}
	stats.fallback = sources.size - ready.size;
	console.log(
		`[图床] ${ready.size}/${sources.size} 个图片地址使用 CDN，新上传 ${stats.uploaded} 张，保留原地址 ${stats.fallback} 个`,
	);
	return stats;
}
