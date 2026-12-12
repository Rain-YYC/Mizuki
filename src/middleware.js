import { readFile } from "node:fs/promises";

import { defineMiddleware } from "astro:middleware";

import { cdnUrl, imageKey, mapImages } from "./utils/image-urls.mjs";

// 开发预览只复用已有的直链。新图片及 Astro 的 /_image 动态尺寸仍可在本地即时预览。
// 正式构建必须等 Astro 生成所有尺寸后再同步，不能提前用旧清单覆盖原地址。
export const onRequest = defineMiddleware(async (_, next) => {
	const response = await next();
	if (
		!import.meta.env.DEV ||
		!response.body ||
		!response.headers.get("content-type")?.includes("text/html")
	) {
		return response;
	}
	let manifest;
	try {
		manifest = JSON.parse(await readFile("image-cdn.json", "utf8"));
	} catch (error) {
		if (error.code === "ENOENT") {
			return response;
		}
		throw error;
	}
	const html = mapImages(await response.text(), (src) =>
		cdnUrl(manifest[imageKey(src)], src),
	);
	const headers = new Headers(response.headers);
	headers.delete("content-length");
	return new Response(html, {
		headers,
		status: response.status,
		statusText: response.statusText,
	});
});
