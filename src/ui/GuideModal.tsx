import { X } from 'lucide-react';

const SECTIONS: { title: string; lines: string[] }[] = [
  {
    title: '🖐️ 操作方式',
    lines: [
      '點一下：和島上的東西互動（收成、點客人、擺裝潢）。',
      '拖曳：旋轉視角。雙指或滑鼠滾輪：放大縮小。',
      '下方分頁可以切換「全島、溫泉谷、咖啡吧、田園」，也可以在全島畫面直接點某一區飛過去。',
    ],
  },
  {
    title: '🏝️ 三個區域，一個錢包',
    lines: [
      '♨️ 溫泉谷：動物客人來泡湯，蓋柚子溫泉、茶攤、按摩椅多賺小費；記得換水、打掃。',
      '☕ 海景咖啡吧：種番茄、草莓、小麥，做料理端給客人，擴建咖啡吧。',
      '🌾 田園宅院：播種收成、養雞撿蛋、邀請原創島民、擴建宅院。',
      '三區共用同一個金幣錢包，哪一區賺的錢都能拿去別區用。',
    ],
  },
  {
    title: '🧺 食材串連',
    lines: [
      '田園收成的白菜、南瓜、香菇和撿到的雞蛋，會放進頂端顯示的食材箱。',
      '咖啡吧用它們做「田園南瓜濃湯」「香菇白菜歐姆蛋」，客人會點。',
      '溫泉茶攤會用南瓜、雞蛋做點心，賣給正在泡湯的客人。',
    ],
  },
  {
    title: '🎒 逛全島的遊客',
    lines: [
      '動物遊客從中央廣場出發，走過三座木橋，在每一區消費。',
      '三區都逛完的遊客，離開前會再留一筆小費。',
    ],
  },
  {
    title: '🛋️ 裝潢商店',
    lines: [
      '在「全島」分頁點「裝潢商店」，鏡頭會飛到中央廣場。',
      '買下裝潢後，點黃色光圈擺放；點藍色光圈可以收起來。',
      '擺出來的裝潢會提高島嶼魅力：遊客來得更勤、人數上限更高、小費更多。金框的是「特別裝潢」。',
    ],
  },
  {
    title: '🌤️ 日夜與天氣',
    lines: [
      '一整天約 5 分鐘：清晨、白天、黃昏、夜晚。點頂端的時段按鈕可以快轉。',
      '天氣會自己變：🌧️ 細雨時田園作物長得快、泡湯收入 ×1.2，但遊客少一點；🌸 落英時母雞多下蛋、遊客變多、小費加成。雨停後天邊會出現彩虹。',
      '點頂端的天氣按鈕也可以自己換天氣。',
    ],
  },
  {
    title: '⚙️ 設定與存檔',
    lines: [
      '右上角 ⚙️ 設定裡可以選背景音樂（跟著區域自動換曲、固定播某一首，或關閉）、開關音效。',
      '畫質有高畫質、標準、省電三種。手機預設標準；畫面卡頓或手機發燙時選省電。沒自己選過的話，太卡時會自動降一級。',
      '手機直放、橫放都能玩。下方操作區可以用箭頭收起來，讓畫面更大。',
      '進度會自動存在這台裝置的瀏覽器裡。要重新開始，在 ⚙️ 設定最下面。',
    ],
  },
];

export function GuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-label="遊戲說明"
        data-testid="guide-modal"
        className="animate-modal-bounce flex max-h-[88vh] w-full max-w-[520px] flex-col rounded-3xl border-[3px] border-[#5a3e2b] bg-[#fffdf5] text-[#5a3e2b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[#ead9bf] px-4 py-2.5">
          <h2 className="m-0 text-[18px] font-black">📖 療癒島嶼 玩法說明</h2>
          <button
            type="button"
            aria-label="關閉說明"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#5a3e2b] bg-[#fff4d6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-4 py-3">
          {SECTIONS.map((s) => (
            <section key={s.title} className="mb-3">
              <h3 className="m-0 mb-1 text-[15px] font-extrabold">{s.title}</h3>
              <ul className="m-0 list-disc space-y-0.5 pl-5 text-[13px] leading-relaxed font-bold text-[#785842]">
                {s.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="border-t-2 border-[#ead9bf] px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-2xl border-[2.5px] border-[#5a3e2b] bg-gradient-to-b from-[#ffe08a] to-[#f5b942] text-[15px] font-black shadow-[0_3px_0_#bfa58e]"
          >
            開始經營小島！
          </button>
        </div>
      </div>
    </div>
  );
}
