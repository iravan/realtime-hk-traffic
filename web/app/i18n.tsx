"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Mode } from "./stop-icon";
import { brandEn, brandJaTitle, brandZh } from "./brand";
import { convertForLocale, toSimplified } from "./opencc";

export type Locale = "zh-Hant" | "zh-Hans" | "en" | "ja";

export const LOCALE_OPTIONS: ReadonlyArray<{ value: Locale; label: string }> = [
  { value: "zh-Hant", label: "繁體中文" },
  { value: "zh-Hans", label: "简体中文" },
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
];

export const LOCALE_LABELS: Record<Locale, string> = {
  "zh-Hant": "繁體中文",
  "zh-Hans": "简体中文",
  en: "English",
  ja: "日本語",
};

// A feed publishes Chinese and English as two fields. Pick the reader's
// language, then either language, so every caller falls back alike.
export function localizedText(
  locale: Locale,
  zh: string | null | undefined,
  en: string | null | undefined,
): string {
  if (locale === "en") return en || zh || "";
  const text = zh || en || "";
  return convertForLocale(text, locale);
}

// Sentence-like feed text (route descriptions, taxi hours, document links).
// There is no Japanese feed text, so a Japanese reader gets the English
// version instead of Chinese run through OpenCC. Names and addresses keep
// using localizedText, where the kanji forms are proper nouns a Japanese
// reader can read directly.
export function localizedDescription(
  locale: Locale,
  zh: string | null | undefined,
  en: string | null | undefined,
): string {
  if (locale === "ja") return en || convertForLocale(zh || "", locale);
  return localizedText(locale, zh, en);
}

// Every sentence the page can show lives here, so a new locale is one object
// rather than a sweep of the components. Values that carry a number are
// functions, because the two languages count differently and English needs a
// singular form.
export type Messages = {
  appTitle: string;
  brand: string;
  stopsInView: (count: number) => string;
  mode: Record<Mode, string>;
  mtrLines: Record<string, string>;
  mapUi: {
    zoomIn: string;
    zoomOut: string;
    map: string;
    attribution: string;
  };
  switchLanguage: string;
  language: string;
  languageName: string;
  weekdaysShort: string[];
  directions: { outbound: string; inbound: string };
  search: {
    bus: string;
    minibus: string;
    ferry: string;
    tram: string;
    other: string;
    confirm: string;
    go: string;
    cancel: string;
  };
  legal: {
    label: string;
    back: string;
    map: string;
    privacy: string;
    terms: string;
    data: string;
    dataAndLicences: string;
  };
  routeInfo: {
    title: string;
    serviceHours: string;
    loading: string;
    noStops: string;
    operators: { ctb: string; kmb: string; nlb: string };
    regions: { HKI: string; KLN: string; NT: string };
  };
  bookmarks: {
    only: string;
    onlyCount: (count: number) => string;
    empty: string;
  };
  consent: {
    notice: string;
    privacy: string;
    reject: string;
    accept: string;
  };
  mtrClosedTitle: string;
  ferryClosedTitle: string;
  closedHours: (hours: string) => string;
  clock: (value: string) => string;
  nextDayHours: (from: string, to: string) => string;
  locate: {
    idle: string;
    locating: string;
    error: string;
  };
  locateHelp: {
    title: string;
    intro: string;
    unavailableIntro: string;
    browserLabel: string;
    browser: string[];
    ios: string[];
    android: string[];
    iosLabel: string;
    androidLabel: string;
    close: string;
  };
  report: string;
  menu: string;
  rainLayer: string;
  rainLayerHint: string;
  shareApp: string;
  shareText: string;
  shareHint: string;
  contactUs: string;
  sheet: {
    close: string;
    share: string;
    copy: string;
    copied: string;
    otherMaps: string;
    googleMaps: string;
    appleMaps: string;
    baiduMaps: string;
    amap: string;
    openStreetMap: string;
    taxiNote: string;
    tramDownloadApps: string;
    showAllRoutes: string;
    showFewerRoutes: string;
    hours: string;
    destination: string;
    firstBoat: string;
    lastBoat: string;
    taxiHours: string;
    taxiAllDay: string;
    delayed: string;
    timetable: string;
    ferryTimetable: string;
    everyMinutes: (frequency: string) => string;
    ferryDay: (day: string) => string;
    noTimetable: string;
    ferryTimetableLegend: string;
    toilet: string;
    toiletLayout: string;
    water: string;
    babycare: string;
    bookmark: string;
    removeBookmark: string;
    wifi: {
      label: string;
      scan: string;
      or: string;
      qrAlt: string;
      steps: string[];
      official: string;
    };
    busOperator: { ctb: string; kmb: string; nlb: string };
    ferryOperator: {
      hkkf: string;
      sun: string;
      star: string;
      tsuiwah: string;
      chuenkee: string;
      dbtsl: string;
      pitcl: string;
      fortune: string;
      coralsea: string;
      pckaito: string;
    };
    noArrivals: string;
    origin: string;
    notDeparted: string;
    minutes: (minutes: number) => string;
    updated: (age: string) => string;
    gone: string;
    feedError: string;
    waiting: string;
    loading: string;
  };
  age: {
    seconds: (seconds: number) => string;
    minutes: (minutes: number) => string;
    hours: (hours: number) => string;
  };
};

// The day groups in the ferry stop catalogue (server/scripts/ferry_timetables.py).
const FERRY_DAY_ZH: Record<string, string> = {
  "Mondays to Fridays except public holidays": "星期一至五（公眾假期除外）",
  "Saturdays except public holidays": "星期六（公眾假期除外）",
  "Sundays and public holidays": "星期日及公眾假期",
  Daily: "每日",
  "Mondays to Fridays (school days only)": "星期一至五（只限上課日）",
};

function translateFerryDay(day: string): string {
  return FERRY_DAY_ZH[day] ?? day;
}

const FERRY_DAY_JA: Record<string, string> = {
  "Mondays to Fridays except public holidays": "月曜日〜金曜日（祝日を除く）",
  "Saturdays except public holidays": "土曜日（祝日を除く）",
  "Sundays and public holidays": "日曜日と祝日",
  Daily: "毎日",
  "Mondays to Fridays (school days only)": "月曜日〜金曜日（学校がある日のみ）",
};

function translateFerryDayJa(day: string): string {
  return FERRY_DAY_JA[day] ?? day;
}

function clockParts(value: string): { hour: number; minute: string } {
  const [hourText, minuteText] = value.split(":");
  let hour = Number(hourText);
  if (hour === 24) hour = 0;
  return { hour, minute: (minuteText ?? "00").slice(0, 2).padStart(2, "0") };
}

function duration(minutes: number, hour: string, minute: string, due: string): string {
  if (minutes <= 0) return due;
  if (minutes < 60) return `${minutes} ${minute}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return `${hours} ${hour}`;
  return `${hours} ${hour} ${rest} ${minute}`;
}

function englishClock(value: string): string {
  const { hour, minute } = clockParts(value);
  const suffix = hour < 12 ? "am" : "pm";
  const shown = hour % 12 || 12;
  return `${shown}:${minute} ${suffix}`;
}

function chineseClock(value: string): string {
  const { hour, minute } = clockParts(value);
  if (hour === 0) return `午夜12:${minute}`;
  if (hour < 6) return `凌晨${hour}:${minute}`;
  if (hour < 12) return `上午${hour}:${minute}`;
  if (hour === 12) return `中午12:${minute}`;
  if (hour < 18) return `下午${hour - 12}:${minute}`;
  return `晚上${hour - 12}:${minute}`;
}

function japaneseClock(value: string): string {
  const { hour, minute } = clockParts(value);
  return hour < 12 ? `午前${hour}:${minute}` : `午後${hour - 12}:${minute}`;
}

// Words shared by more than one section are translated once per locale, so a
// wording change cannot leave the copy disagreeing with itself.
const enShared = { privacy: "Privacy", close: "Close" };
const zhShared = { privacy: "私隱", close: "關閉" };
const jaShared = { privacy: "プライバシー", close: "閉じる" };

const en: Messages = {
  appTitle: `${brandEn} - A site for waiting estimation`,
  brand: brandEn,
  stopsInView: (count) => `${count} stop${count === 1 ? "" : "s"} in view`,
  mode: { mtr: "MTR", bus: "Bus", minibus: "Minibus", ferry: "Ferry", taxi: "Taxi", tram: "Tram" },
  mtrLines: {
    AEL: "Airport Express",
    DRL: "Disneyland Resort Line",
    EAL: "East Rail Line",
    ISL: "Island Line",
    KTL: "Kwun Tong Line",
    SIL: "South Island Line",
    TCL: "Tung Chung Line",
    TKL: "Tseung Kwan O Line",
    TML: "Tuen Ma Line",
    TWL: "Tsuen Wan Line",
  },
  switchLanguage: "Switch language",
  language: "Language",
  mapUi: {
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    map: "Map",
    attribution: "Toggle attribution",
  },
  languageName: "English",
  weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu.", "Fri", "Sat"],
  directions: { outbound: "Outbound", inbound: "Inbound" },
  search: {
    bus: "Route, e.g. 86, 281A, 1",
    minibus: "Route, e.g. 804, 65M",
    ferry: "Destination, e.g. Central",
    tram: "Route or stop, e.g. Happy Valley",
    other: "Station or stop name",
    confirm: "Confirm search",
    go: "Go",
    cancel: "Cancel",
  },
  legal: {
    label: "Legal",
    back: "Back",
    map: "Map",
    privacy: enShared.privacy,
    terms: "Terms",
    data: "Data",
    dataAndLicences: "Data and licences",
  },
  routeInfo: {
    title: "Route details",
    serviceHours: "Service hours",
    loading: "Loading…",
    noStops: "No stop sequence available.",
    operators: { ctb: "Citybus", kmb: "KMB", nlb: "NLB" },
    regions: { HKI: "HKI", KLN: "KLN", NT: "NT" },
  },
  bookmarks: {
    only: "Show bookmarked stops only",
    onlyCount: (count) => `Show bookmarked stops only, ${count} total`,
    empty: "No bookmarked stops yet.",
  },
  consent: {
    notice: "Optional, anonymous page-view measurement is off. The map works either way.",
    privacy: enShared.privacy,
    reject: "Reject",
    accept: "Accept",
  },
  mtrClosedTitle: "MTR has stopped for the night",
  ferryClosedTitle: "Ferries have stopped for the night",
  closedHours: (hours) => `Service hours ${hours}, Hong Kong time`,
  clock: englishClock,
  nextDayHours: (from, to) => `${from}–${to} (next day)`,
  locate: {
    idle: "Show my location",
    locating: "Finding your location…",
    error: "Could not get your location. Try again.",
  },
  locateHelp: {
    title: "Can't find your location",
    intro: "This site cannot use your location. Turn on location for your browser, then tap the location button again.",
    unavailableIntro: "No GPS position could be found. Check the steps below, then tap the location button again.",
    browserLabel: "Browser",
    browser: [
      "Allow location for this site in your browser's site settings.",
      "Chrome: tap ⋮, then Settings, Site settings, Location.",
      "Safari: tap aA, then Website Settings, Location.",
      "Stay outdoors or near a window for a better GPS signal.",
    ],
    ios: [
      "Open the Settings app.",
      "Go to Privacy & Security, then Location Services, and turn it on.",
      "Scroll down to your browser (Safari or Chrome) and choose While Using the App.",
      "Come back to this page and tap the location button again.",
    ],
    android: [
      "Make sure location is on in your phone's quick settings.",
      "Tap the lock or site icon in the address bar.",
      "Open Permissions or Site settings, then Location.",
      "Choose Allow.",
      "Come back to this page and tap the location button again.",
    ],
    iosLabel: "iPhone / iPad",
    androidLabel: "Android",
    close: enShared.close,
  },
  report: "Report a problem",
  menu: "Menu",
  rainLayer: "Rain layer",
  rainLayerHint: "Show the rain overlay when the weather feed reports rain.",
  shareApp: "Share this app",
  shareText: "Live Hong Kong public transport map: MTR, bus, minibus, ferry and taxi stand arrivals.",
  shareHint: "Instagram copies the share text first — paste it into your post or story.",
  contactUs: "Contact us",
  sheet: {
    close: enShared.close,
    share: "Share",
    copy: "Copy",
    copied: "Copied",
    otherMaps: "Other maps",
    googleMaps: "Google Maps",
    appleMaps: "Apple Maps",
    baiduMaps: "Baidu Maps",
    amap: "Amap",
    openStreetMap: "OpenStreetMap",
    taxiNote: "A taxi stand has no arrival list.",
    tramDownloadApps: "Download official apps",
    showAllRoutes: "Show all routes",
    showFewerRoutes: "Show fewer routes",
    hours: "Working hours",
    destination: "Destination",
    firstBoat: "First",
    lastBoat: "Last",
    taxiHours: "Working hours",
    taxiAllDay: "Open all day",
    delayed: "Delayed",
    timetable: "Not live. These are timetable times.",
    ferryTimetable: "Timetable",
    everyMinutes: (frequency) => `every ${frequency} min`,
    ferryDay: (day) => day,
    noTimetable: "No timetable available.",
    ferryTimetableLegend: "Bold times: ordinary ferry with freight service available.",
    toilet: "Toilet",
    toiletLayout: "Layout",
    water: "Water dispenser",
    babycare: "Babycare room",
    bookmark: "Bookmark",
    removeBookmark: "Remove bookmark",
    wifi: {
      label: "Wi-Fi",
      scan: "Scan QR code",
      or: "Or",
      qrAlt: "MTR Free Wi-Fi QR code",
      steps: [
        "Open your device Wi-Fi settings.",
        'Select "MTR Free Wi-Fi".',
        "Follow the on-screen prompts to connect.",
      ],
      official: "Visit official site",
    },
    busOperator: { ctb: "Citybus", kmb: "KMB", nlb: "NLB" },
    ferryOperator: {
      hkkf: "Hong Kong & Kowloon Ferry",
      sun: "Sun Ferry",
      star: "Star Ferry",
      tsuiwah: "Tsui Wah Ferry",
      chuenkee: "Chuen Kee Ferry",
      dbtsl: "Discovery Bay Transportation",
      pitcl: "Park Island Transport",
      fortune: "Fortune Ferry",
      coralsea: "Coral Sea Ferry",
      pckaito: "Peng Chau Kaito",
    },
    noArrivals: "No arrivals right now.",
    origin: "Origin",
    notDeparted: "Not yet departed",
    minutes: (minutes) => duration(minutes, "h", "min", "Due"),
    updated: (age) => `Updated ${age}`,
    gone: "The snapshot is gone.",
    feedError: "The arrivals feed did not answer.",
    waiting: "Waiting for the live feed…",
    loading: "Loading arrivals…",
  },
  age: {
    seconds: (seconds) => `${seconds}s ago`,
    minutes: (minutes) => `${minutes} min ago`,
    hours: (hours) => `${hours} h ago`,
  },
};

const zhHant: Messages = {
  appTitle: brandZh,
  brand: brandZh,
  stopsInView: (count) => `畫面中有 ${count} 個站點`,
  mode: { mtr: "港鐵", bus: "巴士", minibus: "小巴", ferry: "渡輪", taxi: "的士", tram: "電車" },
  mtrLines: {
    AEL: "機場快綫",
    DRL: "迪士尼綫",
    EAL: "東鐵綫",
    ISL: "港島綫",
    KTL: "觀塘綫",
    SIL: "南港島綫",
    TCL: "東涌綫",
    TKL: "將軍澳綫",
    TML: "屯馬綫",
    TWL: "荃灣綫",
  },
  switchLanguage: "切換語言",
  language: "語言",
  mapUi: {
    zoomIn: "放大",
    zoomOut: "縮小",
    map: "地圖",
    attribution: "顯示或隱藏資料來源",
  },
  languageName: "繁體中文",
  weekdaysShort: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  directions: { outbound: "去程", inbound: "回程" },
  search: {
    bus: "路線，例如 86、281A、1",
    minibus: "路線，例如 804、65M",
    ferry: "目的地，例如 中環",
    tram: "路線或站點，例如 跑馬地",
    other: "車站或站點名稱",
    confirm: "確認搜尋",
    go: "搜尋",
    cancel: "取消",
  },
  legal: {
    label: "法律資訊",
    back: "返回",
    map: "地圖",
    privacy: zhShared.privacy,
    terms: "條款",
    data: "資料",
    dataAndLicences: "資料與特許",
  },
  routeInfo: {
    title: "路線詳情",
    serviceHours: "服務時間",
    loading: "載入中…",
    noStops: "未有站序資料。",
    operators: { ctb: "城巴", kmb: "九巴", nlb: "嶼巴" },
    regions: { HKI: "港島", KLN: "九龍", NT: "新界" },
  },
  bookmarks: {
    only: "只顯示收藏站點",
    onlyCount: (count) => `只顯示收藏站點，共 ${count} 個`,
    empty: "尚未收藏任何站點。",
  },
  consent: {
    notice: "可選的匿名瀏覽統計現為關閉。不論選擇，地圖都可使用。",
    privacy: zhShared.privacy,
    reject: "拒絕",
    accept: "接受",
  },
  mtrClosedTitle: "港鐵已收車",
  ferryClosedTitle: "渡輪已收船",
  closedHours: (hours) => `服務時間 ${hours}（香港時間）`,
  clock: chineseClock,
  nextDayHours: (from, to) => `${from}–翌日${to}`,
  locate: {
    idle: "顯示我的位置",
    locating: "正在定位…",
    error: "無法取得你的位置，請再試一次。",
  },
  locateHelp: {
    title: "無法取得你的位置",
    intro: "此網站無法使用你的位置。請為瀏覽器開啟定位權限，然後再按一次定位按鈕。",
    unavailableIntro: "無法取得 GPS 定位。請參考以下步驟，然後再按一次定位按鈕。",
    browserLabel: "瀏覽器",
    browser: [
      "在瀏覽器的網站設定中，允許此網站使用位置。",
      "Chrome：點擊 ⋮，然後選擇設定、網站設定、位置。",
      "Safari：點擊 aA，然後選擇網站設定、位置。",
      "請到戶外或窗邊，GPS 訊號會較好。",
    ],
    ios: [
      "打開「設定」App。",
      "進入「私隱與安全性」，再進入「定位服務」，並將其開啟。",
      "向下找到你使用的瀏覽器（Safari 或 Chrome），選擇「使用 App 時」。",
      "返回此頁面，再按一次定位按鈕。",
    ],
    android: [
      "確保手機的定位功能已開啟（可於快速設定中開啟）。",
      "點擊網址列旁的鎖頭或網站圖示。",
      "選擇「權限」或「網站設定」，再進入「位置」。",
      "選擇「允許」。",
      "返回此頁面，再按一次定位按鈕。",
    ],
    iosLabel: "iPhone / iPad",
    androidLabel: "Android",
    close: zhShared.close,
  },
  report: "回報問題",
  menu: "選單",
  rainLayer: "降雨圖層",
  rainLayerHint: "天氣資料顯示下雨時顯示降雨圖層。",
  shareApp: "分享此應用程式",
  shareText: "香港公共交通實時地圖：港鐵、巴士、小巴、渡輪及的士站的到站預報。",
  shareHint: "Instagram 會先複製分享文字，請貼上至帖子或限時動態。",
  contactUs: "聯絡我們",
  sheet: {
    close: zhShared.close,
    share: "分享",
    copy: "複製",
    copied: "已複製",
    otherMaps: "其他地圖",
    googleMaps: "Google 地圖",
    appleMaps: "Apple 地圖",
    baiduMaps: "百度地圖",
    amap: "高德地圖",
    openStreetMap: "OpenStreetMap",
    taxiNote: "的士站沒有到站時間。",
    tramDownloadApps: "下載官方應用程式",
    showAllRoutes: "顯示所有路線",
    showFewerRoutes: "收起路線",
    hours: "服務時間",
    destination: "目的地",
    firstBoat: "頭班",
    lastBoat: "尾班",
    taxiHours: "開放時間",
    taxiAllDay: "全日開放",
    delayed: "延誤",
    timetable: "非即時，以下為時間表班次。",
    ferryTimetable: "時間表",
    everyMinutes: (frequency) => `每 ${frequency} 分鐘`,
    ferryDay: (day) => translateFerryDay(day),
    noTimetable: "暫無時間表。",
    ferryTimetableLegend: "粗體時間：普通渡輪，可載貨。",
    toilet: "洗手間",
    toiletLayout: "平面圖",
    water: "飲水機",
    babycare: "育嬰室",
    bookmark: "收藏",
    removeBookmark: "取消收藏",
    wifi: {
      label: "Wi-Fi",
      scan: "掃描 QR 碼",
      or: "或",
      qrAlt: "港鐵免費 Wi-Fi QR 碼",
      steps: [
        "開啟裝置的 Wi-Fi 設定。",
        "選擇「MTR Free Wi-Fi」。",
        "按照畫面提示完成連線。",
      ],
      official: "前往官方網站",
    },
    busOperator: { ctb: "城巴", kmb: "九巴", nlb: "新大嶼山巴士" },
    ferryOperator: {
      hkkf: "港九小輪",
      sun: "新渡輪",
      star: "天星小輪",
      tsuiwah: "翠華船務",
      chuenkee: "全記渡輪",
      dbtsl: "愉景灣航運",
      pitcl: "珀麗灣客運",
      fortune: "富裕小輪",
      coralsea: "珊瑚海船務",
      pckaito: "坪洲街渡",
    },
    noArrivals: "暫無到站班次。",
    origin: "始站",
    notDeparted: "未開出",
    minutes: (minutes) => duration(minutes, "小時", "分鐘", "即將到站"),
    updated: (age) => `更新於 ${age}`,
    gone: "資料已失效。",
    feedError: "到站資料未能回應。",
    waiting: "正在等待即時資料…",
    loading: "正在載入到站資料…",
  },
  age: {
    seconds: (seconds) => `${seconds} 秒前`,
    minutes: (minutes) => `${minutes} 分鐘前`,
    hours: (hours) => `${hours} 小時前`,
  },
};

// Japanese is a full translation (not an OpenCC script conversion): the
// passages opened by the sheet and the map are written in Japanese here.
// Feed-supplied names still arrive in Chinese/English and are handled by
// localizedText / stop-name.ts, where the kanji forms are proper nouns.
const ja: Messages = {
  appTitle: brandJaTitle,
  brand: brandZh,
  stopsInView: (count) => `表示中の停留所 ${count} 件`,
  mode: { mtr: "MTR", bus: "バス", minibus: "ミニバス", ferry: "フェリー", taxi: "タクシー", tram: "路面電車" },
  mtrLines: {
    AEL: "エアポート・エクスプレス",
    DRL: "ディズニーランド・リゾート線",
    EAL: "東鉄線",
    ISL: "港島線",
    KTL: "観塘線",
    SIL: "南港島線",
    TCL: "東涌線",
    TKL: "将軍澳線",
    TML: "屯馬線",
    TWL: "荃湾線",
  },
  switchLanguage: "言語を切り替え",
  language: "言語",
  mapUi: {
    zoomIn: "拡大",
    zoomOut: "縮小",
    map: "地図",
    attribution: "出典表示の切り替え",
  },
  languageName: "日本語",
  weekdaysShort: ["日", "月", "火", "水", "木", "金", "土"],
  directions: { outbound: "行き", inbound: "帰り" },
  search: {
    bus: "路線（例：86、281A、1）",
    minibus: "路線（例：804、65M）",
    ferry: "行き先（例：中環）",
    tram: "路線または停留所（例：跑馬地）",
    other: "駅または停留所名",
    confirm: "検索を確認",
    go: "検索",
    cancel: "キャンセル",
  },
  legal: {
    label: "法律情報",
    back: "戻る",
    map: "地図",
    privacy: jaShared.privacy,
    terms: "利用規約",
    data: "データ",
    dataAndLicences: "データとライセンス",
  },
  routeInfo: {
    title: "路線詳細",
    serviceHours: "運行時刻",
    loading: "読み込み中…",
    noStops: "停留所順序のデータがありません。",
    operators: { ctb: "シティバス", kmb: "KMB", nlb: "NLB" },
    regions: { HKI: "香港島", KLN: "九龍", NT: "新界" },
  },
  bookmarks: {
    only: "ブックマークした停留所のみ表示",
    onlyCount: (count) => `ブックマークした停留所のみ表示（合計 ${count} 件）`,
    empty: "ブックマークした停留所はまだありません。",
  },
  consent: {
    notice: "任意の匿名ページビュー計測はオフです。どちらを選んでも地図は利用できます。",
    privacy: jaShared.privacy,
    reject: "拒否",
    accept: "同意",
  },
  mtrClosedTitle: "MTRは運行を終了しています",
  ferryClosedTitle: "フェリーは運行を終了しています",
  closedHours: (hours) => `運行時間 ${hours}（香港時間）`,
  clock: japaneseClock,
  nextDayHours: (from, to) => `${from}〜翌日${to}`,
  locate: {
    idle: "現在地を表示",
    locating: "位置情報を取得中…",
    error: "位置情報を取得できませんでした。もう一度お試しください。",
  },
  locateHelp: {
    title: "現在地を取得できません",
    intro: "このサイトでは現在地を利用できません。ブラウザの位置情報設定をオンにして、位置情報ボタンをもう一度タップしてください。",
    unavailableIntro: "GPS位置を取得できませんでした。下記の手順を確認して、位置情報ボタンをもう一度タップしてください。",
    browserLabel: "ブラウザ",
    browser: [
      "ブラウザのサイト設定で、このサイトの位置情報の利用を許可してください。",
      "Chrome：⋮ をタップし、「設定」「サイトの設定」「位置情報」の順に選択します。",
      "Safari：aA をタップし、「Webサイトの設定」「位置情報」の順に選択します。",
      "屋外や窓の近くでは、GPSの受信状態がよくなります。",
    ],
    ios: [
      "「設定」アプリを開きます。",
      "「プライバシーとセキュリティ」→「位置情報サービス」へ進み、オンにします。",
      "下にスクロールして使用中のブラウザ（SafariまたはChrome）を選び、「Appの使用中のみ許可」を選択します。",
      "このページに戻り、位置情報ボタンをもう一度タップします。",
    ],
    android: [
      "スマートフォンの位置情報設定がオンになっていることを確認します（クイック設定からオンにできます）。",
      "アドレスバーの横にある南京錠アイコンまたはサイトアイコンをタップします。",
      "「権限」または「サイトの設定」を選び、「位置情報」へ進みます。",
      "「許可」を選択します。",
      "このページに戻り、位置情報ボタンをもう一度タップします。",
    ],
    iosLabel: "iPhone / iPad",
    androidLabel: "Android",
    close: jaShared.close,
  },
  report: "問題を報告",
  menu: "メニュー",
  rainLayer: "降雨レイヤー",
  rainLayerHint: "天気情報で雨が報告されたときに降雨レイヤーを表示します。",
  shareApp: "このアプリを共有",
  shareText: "香港の公共交通リアルタイムマップ：MTR・バス・ミニバス・フェリー・タクシー乗り場の到着情報。",
  shareHint: "Instagramは共有テキストをコピーしてから開きます。投稿やストーリーズに貼り付けてください。",
  contactUs: "お問い合わせ",
  sheet: {
    close: jaShared.close,
    share: "共有",
    copy: "コピー",
    copied: "コピーしました",
    otherMaps: "他の地図",
    googleMaps: "Google マップ",
    appleMaps: "Apple マップ",
    baiduMaps: "百度マップ",
    amap: "高徳マップ",
    openStreetMap: "OpenStreetMap",
    taxiNote: "タクシー乗り場には到着案内はありません。",
    tramDownloadApps: "公式アプリをダウンロード",
    showAllRoutes: "すべての路線を表示",
    showFewerRoutes: "路線を折りたたむ",
    hours: "運行時刻",
    destination: "行き先",
    firstBoat: "始発",
    lastBoat: "終発",
    taxiHours: "営業時間",
    taxiAllDay: "終日営業",
    delayed: "遅延",
    timetable: "ライブ情報ではありません。時刻表の時刻です。",
    ferryTimetable: "時刻表",
    everyMinutes: (frequency) => `${frequency}分ごと`,
    ferryDay: (day) => translateFerryDayJa(day),
    noTimetable: "時刻表はありません。",
    ferryTimetableLegend: "太字の時刻：貨物サービスのある通常フェリーです。",
    toilet: "トイレ",
    toiletLayout: "見取り図",
    water: "飲料水ディスペンサー",
    babycare: "育児室",
    bookmark: "ブックマーク",
    removeBookmark: "ブックマークを解除",
    wifi: {
      label: "Wi-Fi",
      scan: "QRコードをスキャン",
      or: "または",
      qrAlt: "MTR無料Wi-Fi QRコード",
      steps: [
        "デバイスのWi-Fi設定を開きます。",
        "「MTR Free Wi-Fi」を選択します。",
        "画面の指示に従って接続します。",
      ],
      official: "公式サイトへ",
    },
    busOperator: { ctb: "シティバス", kmb: "KMB", nlb: "NLB" },
    ferryOperator: {
      hkkf: "香港・九龍フェリー",
      sun: "サン・フェリー",
      star: "スター・フェリー",
      tsuiwah: "翠華フェリー",
      chuenkee: "全記フェリー",
      dbtsl: "愉景湾フェリー",
      pitcl: "珀麗湾フェリー",
      fortune: "富裕フェリー",
      coralsea: "珊瑚海フェリー",
      pckaito: "坪洲フェリー",
    },
    noArrivals: "現在到着予定はありません。",
    origin: "起点",
    notDeparted: "未出発",
    minutes: (minutes) => duration(minutes, "時間", "分", "まもなく"),
    updated: (age) => `${age}に更新`,
    gone: "データは期限切れです。",
    feedError: "到着情報フィードから応答がありませんでした。",
    waiting: "ライブ情報を待機中…",
    loading: "到着情報を読み込み中…",
  },
  age: {
    seconds: (seconds) => `${seconds}秒前`,
    minutes: (minutes) => `${minutes}分前`,
    hours: (hours) => `${hours}時間前`,
  },
};

function convertMessages<T>(value: T, convert: (text: string) => string): T {
  if (typeof value === "string") return convert(value) as T;
  if (typeof value === "function") {
    return ((...args: unknown[]) => convert((value as (...a: unknown[]) => string)(...args))) as T;
  }
  if (Array.isArray(value)) return value.map((item) => convertMessages(item, convert)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = convertMessages(entry, convert);
    }
    return out as T;
  }
  return value;
}

const zhHans: Messages = {
  ...convertMessages(zhHant, toSimplified),
  languageName: "简体中文",
};

const messages: Record<Locale, Messages> = { en, "zh-Hant": zhHant, "zh-Hans": zhHans, ja };

// The static export is prerendered in this locale, and `layout.tsx` declares the
// same one on <html>, so the server and the first client render agree.
const defaultLocale: Locale = "zh-Hant";
const storageKey = "hk-traffic.locale";

function storedLocale(): Locale | null {
  try {
    const value = window.localStorage.getItem(storageKey);
    return value === "en" || value === "zh-Hant" || value === "zh-Hans" || value === "ja"
      ? value
      : null;
  } catch {
    return null;
  }
}

// Readers in Hong Kong usually run a Traditional Chinese browser, Mainland/SG
// readers run Simplified Chinese, and everyone else opens in English. An
// explicit choice always wins over the browser hint.
function preferredLocale(): Locale {
  // The /ja/ landing routes are the Japanese entry point (see app/ja/):
  // arriving there means Japanese, whatever was stored or preferred before.
  if (typeof window !== "undefined") {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    let path = window.location.pathname;
    if (basePath && (path === basePath || path.startsWith(`${basePath}/`))) {
      path = path.slice(basePath.length);
    }
    if (path.split("/").filter(Boolean)[0] === "ja") return "ja";
  }
  const stored = storedLocale();
  if (stored) return stored;
  const language = typeof navigator === "undefined" ? "" : navigator.language.toLowerCase();
  if (language.startsWith("ja")) return "ja";
  if (!language.startsWith("zh")) return "en";
  if (
    language.includes("hans") ||
    language.startsWith("zh-cn") ||
    language.startsWith("zh-sg") ||
    language.startsWith("zh-my")
  ) {
    return "zh-Hans";
  }
  return "zh-Hant";
}

// A layout effect applies the stored language before the first paint, so a
// visitor who picked English never sees a frame of Chinese. On the server it
// degrades to a plain effect.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type I18nValue = {
  locale: Locale;
  t: Messages;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);

  useIsomorphicLayoutEffect(() => {
    setLocaleState(preferredLocale());
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((current) => {
      const next: Locale =
        current === "zh-Hant"
          ? "zh-Hans"
          : current === "zh-Hans"
            ? "en"
            : current === "en"
              ? "ja"
              : "zh-Hant";
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Private mode: the choice lasts for this page only.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    const expected = messages[locale].appTitle;
    document.title = expected;
    if (expected === brandZh) return;
    const observer = new MutationObserver(() => {
      if (document.title === brandZh) {
        document.title = expected;
        observer.disconnect();
      }
    });
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [locale]);

  const value = useMemo<I18nValue>(
    () => ({ locale, t: messages[locale], setLocale, toggleLocale }),
    [locale, setLocale, toggleLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside <I18nProvider>");
  return value;
}

export function LanguageSelect({ variant = "map" }: { variant?: "map" | "legal" }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className={variant === "legal" ? "lang-select legal-lang-select" : "lang-toggle lang-select"}>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
      </svg>
      <span className="lang-select-label" aria-hidden="true">
        {LOCALE_LABELS[locale]}
      </span>
      <svg
        className="lang-select-chevron"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
      <select
        className="lang-select-native"
        aria-label={t.switchLanguage}
        title={t.switchLanguage}
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
      >
        {LOCALE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
