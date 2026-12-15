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
    name: '海風大白菜',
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
    name: '森林香菇',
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
    nextName: '海風豪華宅院',
    passiveCoins: 12,
    multiplier: 2,
  },
  3: {
    name: '海風豪華宅院',
    nextCost: null,
    nextName: '已達巔峰',
    passiveCoins: 28,
    multiplier: 3,
  },
};

export const GUEST_ORDER: GuestSpec[] = [
  {
    id: 'guanyu',
    name: '水豚阿杉',
    role: '劈柴師傅 · 全園收益 +30%',
    cost: 150,
    shortLabel: '水豚阿杉來劈柴 (150)',
    quote: '「劈柴這件事，慢慢來最療癒。我幫你把柴火備好，田園的收入也會多三成喔！」',
  },
  {
    id: 'zhangfei',
    name: '水獺小桃',
    role: '果露釀造師 · 作物生長 2 倍速',
    cost: 350,
    shortLabel: '水獺小桃來釀果露 (350)',
    quote: '「我用島上的花和果子釀甜甜的果露！田裡的作物會長得飛快，還能定時賣果露賺錢。」',
  },
  {
    id: 'zhugeliang',
    name: '雪猴雲伯',
    role: '茶會主人 · 每 12 秒送福袋',
    cost: 650,
    shortLabel: '雪猴雲伯來品茶 (650)',
    quote: '「海風、熱茶、慢慢下一盤棋。我每隔一會兒就送你一個福袋，裡面有不少金幣呢。」',
  },
];

export const ZHUGE_TIPS: string[] = [
  '「福袋小語：泡完溫泉再吃一碗熱湯，是島上最奢侈的享受。」',
  '「福袋小語：母雞今天心情很好，多下了幾顆蛋，記得拿去咖啡吧和溫泉谷。」',
  '「福袋小語：種田不用急，作物會在你喝完一杯茶的時間裡慢慢長大。」',
  '「福袋小語：今天的海風很溫柔，適合多邀幾位客人來島上走走。」',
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
