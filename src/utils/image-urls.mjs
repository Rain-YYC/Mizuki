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

// SVG 站标使用稳定版本，隔离首次上传前已缓存的同路径 404。
export function cdnUrl(path) {
	return path && origin + path + (path.endsWith(".svg") ? "?v=1" : "");
}
