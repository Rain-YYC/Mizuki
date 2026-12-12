// 设备数据配置文件

export interface Device {
	name: string;
	image: string;
	specs: string;
	description: string;
	link: string;
}

// 设备类别类型，支持品牌和自定义类别
export type DeviceCategory = Record<string, Device[]> & {
	自定义?: Device[];
};

export const devicesData: DeviceCategory = {
	充电宝: [
		{
			name: "酷态科 15 号 Ultra",
			image: "/images/device/cuktech-pb200u.webp",
			specs: "20000mAh / 210W",
			description: "屏幕能同时显示各个接口的实时功率。",
			link: "https://cuktech.com.cn/products/pb200u.html",
		},
		{
			name: "酷态科 10 号 Plus",
			image: "/images/device/cuktech-pb150p.webp",
			specs: "15000mAh / 120W",
			description: "两个 C 口、一个 A 口，支持 100W 自充。",
			link: "https://cuktech.com.cn/products/pb150p.html",
		},
		{
			name: "酷态科 15 号 SE",
			image: "/images/device/cuktech-pb200.webp",
			specs: "20000mAh / 100W",
			description: "双口输出，可同时给笔记本和手机充电。",
			link: "https://cuktech.com.cn/products/pb200.html",
		},
	],
	充电头: [
		{
			name: "酷态科 10 号 Ultra",
			image: "/images/device/cuktech-ad1204u.webp",
			specs: "四口 / 1.57 英寸屏",
			description: "能在屏幕上看功率，用米家切换充电策略。",
			link: "https://cuktech.com.cn/products/ad1204u.html",
		},
		{
			name: "酷态科 10 号 SE",
			image: "/images/device/cuktech-ad1003.webp",
			specs: "氮化镓 / 2C1A",
			description: "插拔设备时，其他接口能继续供电。",
			link: "https://cuktech.com.cn/products/ad1003.html",
		},
		{
			name: "酷态科 10 号 Mini",
			image: "/images/device/cuktech-ad1203p.webp",
			specs: "氮化镓 / 120W",
			description: "小巧的三口充电头，按设备需求动态分配功率。",
			link: "https://cuktech.com.cn/products/ad1203p.html",
		},
		{
			name: "酷态科 6 号卡片",
			image: "/images/device/cuktech-ad652s.webp",
			specs: "氮化镓 / 65W",
			description: "扁平的电能卡片，适合插在家具背后的插座上。",
			link: "https://cuktech.com.cn/products/ad652s.html",
		},
		{
			name: "联想拯救者 C140",
			image: "/images/device/lenovo-c140.webp",
			specs: "氮化镓 / 140W",
			description: "给拯救者笔记本供电的单口 USB-C 充电头。",
			link: "https://item.lenovo.com.cn/product/1029120.html",
		},
	],
	测试设备: [
		{
			name: "炬为 DL24W",
			image: "/images/device/atorch-dl24w.webp",
			specs: "数控电子负载仪",
			description: "测试充电头的持续输出和充电宝的放电容量。",
			link: "https://www.kirich.blog/zh/reviews/measurement/1155-dl24ew-preview-of-the-updated-version-of-atorchs-popular-electronic-load.html#:~:text=DL24W",
		},
		{
			name: "维简 K2 功率表",
			image: "/images/device/witrn-k2.webp",
			specs: "USB-C / 纹波检测",
			description: "记录充电功率曲线，观察输出电压的波动。",
			link: "https://www.witrn.com/?p=2105",
		},
		{
			name: "维简 CC1 功率表",
			image: "/images/device/witrn-cc1.webp",
			specs: "USB-C / 双向测量",
			description: "查看电流方向，监听设备和充电头的 PD 协商。",
			link: "https://www.witrn.com/?p=1948",
		},
		{
			name: "瑞垦线阻套件",
			image: "/images/device/ryken-m001.webp",
			specs: "RK_M001 / USB-C",
			description: "搭配功率表，比较不同充电线的线阻与压降。",
			link: "https://ryken.cn/pd.jsp?id=21",
		},
	],
	摄影设备: [
		{
			name: "佳能 EOS 600D",
			image: "/images/device/canon-eos-600d.webp",
			specs: "APS-C / 1800 万像素",
			description: "带翻转屏的单反，低角度拍摄时也方便取景。",
			link: "https://global.canon/zh/c-museum/product/dslr806.html",
		},
		{
			name: "腾龙 18–200mm",
			image: "/images/device/tamron-a14.webp",
			specs: "A14 / F3.5–6.3",
			description: "一代大变焦镜头，从广角到长焦都能拍。",
			link: "https://www.tamron.com.cn/cameralens/products/a14.shtml",
		},
		{
			name: "永诺 50mm F1.8 II",
			image: "/images/device/yongnuo-50mm-ii.webp",
			specs: "佳能 EF / 定焦",
			description: "二代大光圈镜头，拍人像时能虚化背景。",
			link: "https://www.hkyongnuo.com/productinfo/332000.html",
		},
		{
			name: "DJI Osmo Action 4",
			image: "/images/device/dji-osmo-action-4.webp",
			specs: "运动相机 / 4K 120fps",
			description: "超广角运动相机，适合拍第一视角和慢动作。",
			link: "https://www.dji.com/cn/osmo-action-4",
		},
		{
			name: "DJI Mic Mini 2",
			image: "/images/device/dji-mic-mini-2.webp",
			specs: "无线麦 / 两级降噪",
			description: "夹在衣领上录人声，支持三种音色预设。",
			link: "https://www.dji.com/cn/mic-mini-2",
		},
	],
	手机: [
		{
			name: "OnePlus 13T",
			image: "/images/device/oneplus13t.webp",
			specs: "灰色 / 16GB + 1TB",
			description: "小屏手机，支持 80W 有线快充。",
			link: "https://www.oneplus.com/cn/13t",
		},
	],
	路由器: [
		{
			name: "GL-MT3000",
			image: "/images/device/mt3000.webp",
			specs: "1000Mbps / 2.5G",
			description: "便携式 Wi-Fi 6 路由器，出门也能搭建局域网。",
			link: "https://www.gl-inet.cn/products/gl-mt3000/",
		},
	],
};
