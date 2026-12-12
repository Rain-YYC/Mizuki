import { readFile } from "node:fs/promises";
import { syncImages } from "./sync-images.mjs";

// 在构建结束后独立运行，不给 Astro、内容同步脚本和依赖安装步骤传递图床令牌。
// 站点源来自本次构建的 sitemap，以便识别 RSS 等文件中包含域名的本地资源。
const dir = "dist";
const sitemap = await readFile(`${dir}/sitemap-index.xml`, "utf8");
const site = sitemap.match(/<loc>([^<]+)<\/loc>/)?.[1];
if (!site) throw Error("无法从构建产物中确认站点域名");

const stats = await syncImages({ dir, site, upload: true, localOnly: true });
if (stats.fallback) {
	throw Error(`${stats.fallback} 个本地图片地址上传失败，保留原链接，请重试`);
}
