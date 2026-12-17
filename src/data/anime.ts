// 本地番剧数据配置
export interface AnimeItem {
	title: string;
	status: "watching" | "completed" | "planned";
	rating: number;
	cover: string;
	description: string;
	episodes: string;
	year: string;
	genre: string[];
	studio: string;
	link: string;
	progress: number;
	totalEpisodes: number;
	startDate: string;
	endDate: string;
}

// 评分、观看进度为 0 表示未记录；起止日期为作品播出时间。
const localAnimeList: AnimeItem[] = [
	{
		title: "葬送的芙莉莲",
		status: "watching",
		rating: 0,
		cover: "/assets/anime/frieren.webp",
		description: "勇者一行的冒险结束后，芙莉莲才开始了解曾经的旅伴。",
		episodes: "全 28 话",
		year: "2023",
		genre: ["奇幻", "冒险"],
		studio: "MADHOUSE",
		link: "https://bgm.tv/subject/400602",
		progress: 0,
		totalEpisodes: 28,
		startDate: "2023-09",
		endDate: "2024-03",
	},
	{
		title: "【我推的孩子】",
		status: "watching",
		rating: 0,
		cover: "/assets/anime/oshi-no-ko.webp",
		description: "一对双胞胎带着前世的记忆，走进偶像光环背后的演艺圈。",
		episodes: "全 11 话",
		year: "2023",
		genre: ["偶像", "悬疑"],
		studio: "动画工房",
		link: "https://bgm.tv/subject/386809",
		progress: 0,
		totalEpisodes: 11,
		startDate: "2023-04",
		endDate: "2023-06",
	},
	{
		title: "超时空辉夜姬！",
		status: "watching",
		rating: 0,
		cover: "/assets/anime/cosmic-princess-kaguya.webp",
		description:
			"彩叶遇见了来自月球的辉夜，两人一起登上虚拟世界的音乐舞台。",
		episodes: "电影",
		year: "2026",
		genre: ["音乐", "科幻"],
		studio: "Studio Colorido / Studio Chromato",
		link: "https://bgm.tv/subject/604826",
		progress: 0,
		totalEpisodes: 1,
		startDate: "2026-01",
		endDate: "2026-01",
	},
	{
		title: "别当欧尼酱了！",
		status: "watching",
		rating: 0,
		cover: "/assets/anime/onimai.webp",
		description:
			"妹妹的一场实验，让宅家两年的真寻变成了女孩，重新过起校园生活。",
		episodes: "全 12 话",
		year: "2023",
		genre: ["日常", "喜剧"],
		studio: "Studio Bind",
		link: "https://bgm.tv/subject/378862",
		progress: 0,
		totalEpisodes: 12,
		startDate: "2023-01",
		endDate: "2023-03",
	},
];

export default localAnimeList;
