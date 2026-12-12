import posts from "./douyin-diary.json";

export interface DiaryItem {
	id: string; // 抖音作品 ID 不能转为 JS number
	content: string;
	date: string;
	images?: string[];
	video?: { width: number; height: number };
	tags?: string[];
}

const diaryData: DiaryItem[] = posts;

export function getDiaryList(limit = 30): DiaryItem[] {
	return diaryData.slice(0, limit).map((post) => {
		// 只把末尾的话题移到卡片的标签区，保留正文中的换行和 # 字符。
		const topics = post.content.match(/(?:\s*#[^#\s]+)+$/u)?.[0];
		const title = topics
			? post.content.slice(0, -topics.length).trim()
			: post.content;
		if (!topics || !title) return post;
		return {
			...post,
			content: title,
			tags: topics.match(/#[^#\s]+/gu) ?? [],
		};
	});
}
