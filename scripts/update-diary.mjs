// 在构建端读取公开作品。独立的无登录渲染环境，不读取浏览器资料或 Cookie。
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const output = new URL("src/data/douyin-diary.json", root);
const images = new URL("public/images/diary/douyin/", root);
const limit = 30;

async function readPosts(page, profile) {
	await page.goto(profile, { waitUntil: "domcontentloaded" });
	const cards = page.locator('[data-e2e="user-post-list"] li a[href]');
	await cards.first().waitFor({ state: "attached" });
	// 滚动到当前列表末尾以触发下一批。作品总数也可能包含访客不可见的条目。
	const label = await page.locator("#semiTabpost").allInnerTexts();
	const total = Number(label[0]?.match(/\d+/)?.[0]) || limit;
	let count = await cards.count();
	while (count < Math.min(total, limit)) {
		await cards.last().scrollIntoViewIfNeeded();
		try {
			await cards
				.nth(count)
				.waitFor({ state: "attached", timeout: 3500 });
		} catch (error) {
			if (error.name !== "TimeoutError") throw error;
			break;
		}
		const next = await cards.count();
		if (next <= count) break;
		count = next;
	}
	const posts = await cards.evaluateAll((links) =>
		links.map((link) => ({
			path: link.pathname,
			caption: link.querySelector("p")?.innerText.trim(),
		})),
	);
	const unique = new Map();
	for (const { path, caption } of posts) {
		const match = /^\/(video|note)\/(\d{18,20})\/?$/.exec(path);
		if (!match) continue;
		const [, type, id] = match;
		// 作品 ID 超过 JS 安全整数范围，保留字符串；高 32 位是创建时间（秒）。
		const date = new Date(Number(BigInt(id) >> 32n) * 1000).toISOString();
		unique.set(id, { id, type, date, caption });
	}
	if (!unique.size) throw new Error("未能读取公开作品列表");
	return [...unique.values()]
		.sort((a, b) => b.date.localeCompare(a.date))
		.slice(0, limit);
}

async function readVideo(post) {
	const url = new URL(
		"https://open.douyin.com/api/douyin/v1/video/get_iframe_by_video",
	);
	url.searchParams.set("video_id", post.id);
	const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`播放器接口 HTTP ${response.status}`);
	const { err_no, data } = await response.json();
	if (
		err_no !== 0 ||
		!data?.iframe_code ||
		!(data.video_width > 0 && data.video_height > 0)
	) {
		throw new Error(`抖音未提供可嵌入的播放器 (${err_no})`);
	}
	return {
		id: post.id,
		date: post.date,
		content: data.video_title?.trim() || post.caption || "",
		video: { width: data.video_width, height: data.video_height },
	};
}

async function readNote(page, profile, post) {
	await page.goto(`https://www.douyin.com/note/${post.id}`, {
		waitUntil: "domcontentloaded",
	});
	const photos = page.locator(
		'main [data-e2e="player-container"] img[src*="~tplv-dy-aweme-images"]',
	);
	await photos.first().waitFor({ state: "attached" });
	const authorPath = new URL(profile).pathname;
	await page
		.locator(`main a[href$="${authorPath}"]`)
		.first()
		.waitFor({ state: "attached" });
	const main = await page.locator("main").first().innerText();
	const count = main.match(/(?:^|\s)\d+\s*\/\s*(\d+)(?:\s|$)/)?.[1];
	// 抖音轮播会逐张加载相片，每张还有一份同源背景层。
	if (count) {
		await page.waitForFunction(
			(total) => {
				const items = document.querySelectorAll(
					'main [data-e2e="player-container"] img[src*="~tplv-dy-aweme-images"]',
				);
				return new Set([...items].map((img) => img.src)).size >= total;
			},
			Number(count),
			{ timeout: 25000 },
		);
	}
	const urls = await photos.evaluateAll((items) => [
		...new Set(items.map((img) => img.src)),
	]);
	if (!urls.length || (count && Number(count) !== urls.length)) {
		throw new Error(`图集尚未加载完整 (${urls.length}/${count})`);
	}

	// 抖音图片地址有时效，只缓存图集内的静态图片，不引用配乐或临时链接。
	const files = [];
	for (const [index, value] of urls.entries()) {
		const url = new URL(value);
		if (
			url.protocol !== "https:" ||
			!url.hostname.endsWith(".douyinpic.com")
		) {
			throw new Error("非抖音图片地址");
		}
		const response = await fetch(url, {
			redirect: "error",
			signal: AbortSignal.timeout(15000),
		});
		if (!response.ok) throw new Error(`照片 HTTP ${response.status}`);
		const photo = await sharp(Buffer.from(await response.arrayBuffer()))
			.rotate()
			.resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
			.webp({ quality: 85 })
			.toBuffer();
		const name = `${post.id}-${index + 1}.webp`;
		await writeFile(new URL(name, images), photo);
		files.push(`/images/diary/douyin/${name}`);
	}
	return {
		id: post.id,
		date: post.date,
		content: post.caption || "",
		images: files,
	};
}

async function sync() {
	const config = await readFile(new URL("src/config.ts", root), "utf8");
	const profile = config.match(
		/https:\/\/www\.douyin\.com\/user\/[\w-]+/,
	)?.[0];
	if (!profile) throw new Error("未配置抖音主页");
	const previous = existsSync(output) ? await readFile(output, "utf8") : "[]";
	const cache = new Map(JSON.parse(previous).map((item) => [item.id, item]));
	const browser = await chromium.launch({
		channel:
			process.env.DIARY_BROWSER ||
			(process.platform === "win32" ? "msedge" : "chrome"),
		headless: true,
	});
	try {
		const page = await browser.newPage({
			locale: "zh-CN",
			viewport: { width: 1440, height: 2500 },
		});
		page.setDefaultTimeout(12000);
		const posts = await readPosts(page, profile);
		console.log(`[日记] 读取到 ${posts.length} 条公开作品`);
		await mkdir(images, { recursive: true });
		const entries = [];
		for (const post of posts) {
			const old = cache.get(post.id);
			if (
				old &&
				(old.video ||
					old.images?.every((file) =>
						existsSync(new URL(`public${file}`, root)),
					))
			) {
				entries.push({ ...old, content: post.caption || old.content });
				continue;
			}
			try {
				const item =
					post.type === "video"
						? await readVideo(post)
						: await readNote(page, profile, post);
				console.log(
					`[日记] ${item.id}：${item.video ? "原视频" : item.images.length + " 张照片"}`,
				);
				entries.push(item);
			} catch (error) {
				console.warn(
					`[日记] ${post.id}：${error.message.split("\n")[0]}`,
				);
			}
		}
		if (!entries.length) throw new Error("未取得有效媒体");
		const json = JSON.stringify(entries, null, "\t") + "\n";
		if (json !== previous) {
			const temp = fileURLToPath(output) + ".tmp";
			await writeFile(temp, json);
			await rename(temp, output);
		}
		console.log(
			`[日记] 当前 ${entries.length} 条，视频 ${entries.filter((item) => item.video).length} 条，图文 ${entries.filter((item) => item.images).length} 条`,
		);
	} finally {
		await browser.close();
	}
}

sync().catch((error) => {
	console.warn(
		`[日记] 同步失败，保留上次内容：${error.message.split("\n")[0]}`,
	);
	if (!process.argv.includes("--optional")) process.exitCode = 1;
});
