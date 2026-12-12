import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { cdnUrl, mapImages, origin } from "../src/utils/image-urls.mjs";
import { syncImages } from "./sync-images.mjs";

test("保留响应式宽度、灯箱、JSON 和 HTML 实体，不改视频或相似文件名", () => {
	const source =
		'<img src="/a.jpg" srcset="/a.jpg 200w, /b.jpg 400w"><a data-src="/a.jpg" href="/a.jpg">' +
		'<script>{"image":"/b.jpg"}</script><div props="&quot;https://q1.qlogo.cn/g?b=qq&amp;s=640&quot;"></div>' +
		'<img src="https://q1.qlogo.cn/g?b=qq&#38;s=640"><iframe src="https://open.douyin.com/player/video?vid=1"></iframe><img src="/x/a.jpg">';
	const links = {
		"/a.jpg": "A",
		"/b.jpg": "B",
		"https://q1.qlogo.cn/g?b=qq&s=640": "C",
	};
	assert.equal(
		mapImages(source, (url) => links[url]),
		'<img src="A" srcset="A 200w, B 400w"><a data-src="A" href="A"><script>{"image":"B"}</script><div props="&quot;C&quot;"></div><img src="C"><iframe src="https://open.douyin.com/player/video?vid=1"></iframe><img src="/x/a.jpg">',
	);
});

async function fixture(t) {
	const root = await mkdtemp(join(tmpdir(), "rainwheat-test-"));
	t.after(async () => {
		assert.equal(dirname(resolve(root)), resolve(tmpdir()));
		await rm(root, { recursive: true });
	});
	const dir = join(root, "dist");
	await mkdir(dir);
	return {
		root,
		dir,
		site: "https://rainwheat.cn/",
		upload: true,
		env: { IMGBED_TOKEN: "test-token" },
	};
}

test("手动上传仅处理已引用的文件，按内容去重，换图后普通构建回落原图", async (t) => {
	const options = await fixture(t);
	const file = join(options.dir, "index.html");
	const html =
		'<img src="/a.webp"><img src="/b.webp"><img src="https://other.invalid/x.webp">';
	await writeFile(file, html);
	await writeFile(join(options.dir, "a.webp"), "same bytes");
	await writeFile(join(options.dir, "b.webp"), "same bytes");
	await writeFile(join(options.dir, "hidden.webp"), "never publish");
	const requests = t.mock.method(globalThis, "fetch", async (url, init) => {
		assert.equal(new URL(url).origin, origin);
		assert.equal(init.redirect, "error");
		if (init.method === "HEAD") return new Response(null, { status: 404 });
		assert.equal(init.headers.Authorization, "Bearer test-token");
		const image = init.body.get("file");
		assert.equal(await image.text(), "same bytes");
		return Response.json([{ src: `/file/rainwheat/${image.name}` }]);
	});
	const stats = await syncImages(options);
	assert.equal(stats.total, 2);
	assert.equal(stats.uploaded, 1);
	const json = await readFile(join(options.root, "image-cdn.json"), "utf8");
	assert.ok(!json.includes("test-token"));
	const url = cdnUrl(JSON.parse(json)["/a.webp"]);
	assert.equal(
		await readFile(file, "utf8"),
		html.replace("/a.webp", url).replace("/b.webp", url),
	);
	await writeFile(file, html);
	await writeFile(join(options.dir, "b.webp"), "new bytes");
	const before = requests.mock.callCount();
	const offline = await syncImages({ ...options, upload: false });
	assert.equal(offline.fallback, 1);
	assert.equal(requests.mock.callCount(), before);
	assert.equal(await readFile(file, "utf8"), html.replace("/a.webp", url));
});

test("默认构建即使配置了令牌也不联网、不写清单，新图保留原地址", async (t) => {
	const { root, dir, site, env } = await fixture(t);
	const manifest = join(root, "image-cdn.json");
	const avatar = "https://q1.qlogo.cn/g?b=qq&s=640";
	const photo = "https://custom.invalid/photo.webp";
	const path = "/file/rainwheat/known.webp";
	const json = JSON.stringify({ [avatar]: path, [photo]: path });
	await writeFile(manifest, json);
	await writeFile(
		join(root, ".env"),
		"IMGBED_TOKEN=local-test-token\nIMGBED_REFRESH=1",
	);
	await writeFile(join(dir, "new.webp"), "new");
	const file = join(dir, "index.html");
	const html = `<img src="${avatar}"><img src="${photo}"><img src="/new.webp">`;
	await writeFile(file, html);
	const requests = t.mock.method(
		globalThis,
		"fetch",
		() => new Response(null, { status: 403 }),
	);
	const stats = await syncImages({ root, dir, site, env });
	assert.equal(requests.mock.callCount(), 0);
	assert.equal(stats.uploaded, 0);
	assert.equal(stats.fallback, 1);
	assert.equal(await readFile(manifest, "utf8"), json);
	assert.equal(
		await readFile(file, "utf8"),
		html.replace(avatar, cdnUrl(path)).replace(photo, cdnUrl(path)),
	);
});

test("手动上传没有令牌时明确报错", async (t) => {
	const options = await fixture(t);
	await assert.rejects(syncImages({ ...options, env: {} }), /IMGBED_TOKEN/);
});

test("只读取可信外链，已在图床的内容不重复上传，读取不携带凭据", async (t) => {
	const options = await fixture(t);
	const file = join(options.dir, "index.html");
	await writeFile(
		file,
		'<img src="https://imgcdn.236668.xyz/file/a.webp"><img src="https://imgcdn.236668.xyz.other.invalid/x.png">',
	);
	const requests = t.mock.method(globalThis, "fetch", async (url, init) => {
		assert.equal(init.headers?.Authorization, undefined);
		assert.equal(init.redirect, "error");
		return new Response(init.method === "HEAD" ? null : "ok", {
			headers: { "Content-Type": "image/webp" },
		});
	});
	const result = await syncImages(options);
	assert.equal(requests.mock.callCount(), 2);
	assert.equal(result.reused, 1);
	assert.equal(result.uploaded, 0);
	assert.match(
		await readFile(file, "utf8"),
		/https:\/\/img\.11452333\.xyz\/file\/rainwheat\/[a-f0-9]{64}\.webp/,
	);
});
