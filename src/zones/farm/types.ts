export type CropId = 'cabbage' | 'pumpkin' | 'lingzhi';

export type GuestId = 'guanyu' | 'zhangfei' | 'zhugeliang';

export type WeatherMode = 'clear' | 'rain' | 'blossom';

export interface WeatherSpec {
  id: WeatherMode;
  label: string;
  shortLabel: string;
  effect: string;
}

export interface CropSpec {
  id: CropId;
  name: string;
  cost: number;
  growTime: number;
  rewardCoins: number;
  rewardFood: number;
}

export interface MansionStageInfo {
  name: string;
  nextCost: number | null;
  nextName: string;
  passiveCoins: number;
  multiplier: number;
}

export interface GuestSpec {
  id: GuestId;
  name: string;
  role: string;
  cost: number;
  shortLabel: string;
  quote: string;
}

export interface GameHudState {
  coins: number;
  food: number;
  prosperity: number;
  mansionStage: number;
  selectedCrop: CropId;
  weather: WeatherMode;
  guests: Record<GuestId, boolean>;
  guestCount: number;
  chickenCount: number;
  maxChickens: number;
  nextChickenCost: number;
}

export interface ModalInfo {
  seal: string;
  title: string;
  body: string;
}

export interface FloatingItem {
  id: number;
  x: number;
  y: number;
  text: string;
  isGold: boolean;
}

export const CROPS: Record<CropId, CropSpec> = {
  cabbage: {
    id: 'cabbage',
    name: '三國大白菜',
    cost: 10,
    growTime: 8,
    rewardCoins: 28,
    rewardFood: 2,
  },
  pumpkin: {
    id: 'pumpkin',
    name: '黃金南瓜',
    cost: 25,
    growTime: 12,
    rewardCoins: 68,
    rewardFood: 4,
  },
  lingzhi: {
    id: 'lingzhi',
    name: '靈芝草藥',
    cost: 50,
    growTime: 16,
    rewardCoins: 145,
    rewardFood: 6,
  },
};

export const MANSION_STAGES: Record<number, MansionStageInfo> = {
  1: {
    name: '山間竹棚小築',
    nextCost: 300,
    nextName: '青瓦四合院',
    passiveCoins: 4,
    multiplier: 1,
  },
  2: {
    name: '青瓦紅柱四合院',
    nextCost: 900,
    nextName: '隱世豪華大宅',
    passiveCoins: 12,
    multiplier: 2,
  },
  3: {
    name: '三國隱世豪華大宅',
    nextCost: null,
    nextName: '已達巔峰',
    passiveCoins: 28,
    multiplier: 3,
  },
};

export const GUEST_ORDER: GuestSpec[] = [
  {
    id: 'guanyu',
    name: '美髯公 · 關羽',
    role: '劈砍柴火 · 全島產錢 +30%',
    cost: 150,
    shortLabel: '關羽來劈柴 (150幣)',
    quote: '「關某放下青龍刀不砍敵將，改劈山間硬柴，倒也清心快活！全園收益提升三成！」',
  },
  {
    id: 'zhangfei',
    name: '猛張飛 · 翼德',
    role: '釀造美酒 · 作物生長 2 倍速',
    cost: 350,
    shortLabel: '張飛來釀酒 (350幣)',
    quote: '「俺老張不喝悶酒，專在桃源釀這百花仙露！菜園作物長得飛快，定時還出美酒錢！」',
  },
  {
    id: 'zhugeliang',
    name: '臥龍 · 諸葛亮',
    role: '品茶弈棋 · 每12秒送錦囊寶箱',
    cost: 650,
    shortLabel: '諸葛來品茶 (650幣)',
    quote: '「山間風清竹綠，正好煮茶觀雲。每隔片刻便贈主公錦囊一隻，內藏豐富資財！」',
  },
];

export const ZHUGE_TIPS: string[] = [
  '「錦囊妙計第一條：曹操八十萬大軍在赤壁吃癟，咱在山裡吃剛摘的有機大白菜。」',
  '「錦囊妙計第二條：與其天天算計糧草軍餉，不如算算今天母雞下了幾顆土雞蛋。」',
  '「錦囊妙計第三條：山中無甲子，唯有紅冠大公雞每日準時司晨。附上禮金聊表心意！」',
  '「錦囊妙計第四條：今日夜觀天象，紫微星偏愛世外桃源，主公宜即刻笑納這筆銅錢！」',
];

export const WEATHER_CYCLE: WeatherMode[] = ['clear', 'rain', 'blossom'];

export const WEATHER_SPECS: Record<WeatherMode, WeatherSpec> = {
  clear: {
    id: 'clear',
    label: '晴朗暖陽',
    shortLabel: '☀️ 晴朗',
    effect: '和風日麗・正常生長',
  },
  rain: {
    id: 'rain',
    label: '細雨綿綿',
    shortLabel: '🌧️ 細雨',
    effect: '甘霖潤土・作物生長 +50%',
  },
  blossom: {
    id: 'blossom',
    label: '落英繽紛',
    shortLabel: '🌸 落英',
    effect: '花香漫園・母雞產蛋 +35%',
  },
};
