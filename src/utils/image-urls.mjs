export const origin = "https://img.11452333.xyz";
export const folder = "rainwheat";

// 只匹配独立的 URL：含 srcset 的后续候选、灯箱、设备筛选 JSON 和 Astro island 的转义属性。
// 不重新序列化 HTML，以免改变内联脚本、模板或水合数据。
const reference =
	/(["'(]|&quot;|,\s+)((?:\/(?!\/)|https:\/\/)(?:(?!&quot;)[^\s"'<>])+?)(?=[\s"'<>]|&quot;|\)|$)/g;

export function mapImages(text, resolve) {
	return text.replace(reference, (match, prefix, value) => {
		const url = value.replace(/&(?:amp|#38|#x26);/gi, "&");
		const target = resolve(url);
		return target ? prefix + target : match;
	});
}

// 本地图片按文件路径去重，不把查询参数写进公开清单；外链保留原始查询参数。
export function imageKey(src, siteOrigin) {
	const key =
		siteOrigin && src.startsWith(siteOrigin + "/")
			? src.slice(siteOrigin.length)
			: src;
	return key.startsWith("/") ? key.split(/[?#]/, 1)[0] : key;
}

// SVG 站标使用稳定版本隔离已缓存的 404；保留指向具体图形的片段标识符。
export function cdnUrl(path, src = "") {
	if (!path) {
		return;
	}
	const fragment = src.includes("#") ? src.slice(src.indexOf("#")) : "";
	return origin + path + (path.endsWith(".svg") ? "?v=1" : "") + fragment;
}
