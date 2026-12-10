"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cloneElement, isValidElement, useMemo, type ReactNode } from "react";
import { LanguageSelect, useI18n } from "./i18n";
import { brandEn, brandZh } from "./brand";
import { toSimplified } from "./opencc";
import catalogueStats from "./generated/catalogue-stats.json";

const fmt = (n: number) => n.toLocaleString("en-US");

const updated = "2 December 2026";
const updatedZh = "2026年12月2日";
const attributionUpdated = "8 December 2026";
const attributionUpdatedZh = "2026年12月8日";
const updatedJa = "2026年12月2日";
const attributionUpdatedJa = "2026年12月8日";

export function LegalPage({ kind }: { kind: "privacy" | "terms" | "attribution" }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const copy = useMemo(
    () =>
      locale === "zh-Hans"
        ? convertCopy(pages[kind]["zh-Hant"], toSimplified)
        : locale === "ja"
          ? pages[kind].ja
          : pages[kind][locale === "en" ? "en" : "zh-Hant"],
    [kind, locale],
  );
  return (
    <main className="legal">
      <header className="legal-bar">
        <button
          type="button"
          className="legal-back"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else router.push("/");
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
            <path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t.legal.back}
        </button>
        <Link className="legal-brand" href="/">{t.brand}</Link>
        <LanguageSelect variant="legal" />
      </header>
      <article>
        <h1>{copy.title}</h1>
        <p className="legal-updated">{copy.updated}</p>
        {copy.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body}
          </section>
        ))}
      </article>
      <footer className="legal-links">
        <Link href="/">{t.legal.map}</Link>
        <Link href="/privacy/">{t.legal.privacy}</Link>
        <Link href="/terms/">{t.legal.terms}</Link>
        <Link href="/attribution/">{t.legal.dataAndLicences}</Link>
        <a href="https://github.com/iravan/realtime-hk-traffic/issues/new" target="_blank" rel="noopener noreferrer">
          {t.report}
        </a>
      </footer>
    </main>
  );
}

type Section = { heading: string; body: ReactNode };
type Copy = { title: string; updated: string; sections: Section[] };

function convertNode(node: ReactNode, convert: (text: string) => string): ReactNode {
  if (typeof node === "string") return convert(node);
  if (Array.isArray(node)) return node.map((child) => convertNode(child, convert));
  if (isValidElement<{ children?: ReactNode }>(node)) {
    const { children } = node.props;
    if (children === undefined) return node;
    if (Array.isArray(children)) {
      return cloneElement(node, undefined, ...children.map((child) => convertNode(child, convert)));
    }
    return cloneElement(node, undefined, convertNode(children, convert));
  }
  return node;
}

function convertCopy(copy: Copy, convert: (text: string) => string): Copy {
  return {
    title: convert(copy.title),
    updated: convert(copy.updated),
    sections: copy.sections.map((section) => ({
      heading: convert(section.heading),
      body: convertNode(section.body, convert),
    })),
  };
}

const pages: Record<
  "privacy" | "terms" | "attribution",
  Record<"en" | "zh-Hant" | "ja", Copy>
> = {
  privacy: {
    en: {
      title: "Privacy notice",
      updated: `Last updated ${updated}`,
      sections: [
        {
          heading: "Who is responsible",
          body: (
            <>
              <p>
                {brandZh} ({brandEn}) is an independent, free website. It is not operated by the
                Hong Kong SAR Government, the MTR Corporation, any franchised bus or ferry operator, or
                the Hong Kong Observatory.
              </p>
              <p>
                The person responsible for personal data under the Personal Data (Privacy) Ordinance
                (Cap. 486) can be reached through a{" "}
                <a href="https://github.com/iravan/realtime-hk-traffic/issues/new">GitHub issue</a>.
                There is no account, and this site does not ask for your name, email, phone number, or
                Hong Kong identity card number.
              </p>
            </>
          ),
        },
        {
          heading: "What stays on your device",
          body: (
            <>
              <p>These items are written only in your browser. They are not uploaded as an account or profile:</p>
              <ul>
                <li>your language choice;</li>
                <li>the stop last opened on each tab, so the map can reopen it;</li>
                <li>stops you bookmark;</li>
                <li>a local copy of map tiles, stop catalogues, route details, and the weather reading, so a return visit does not download them again;</li>
                <li>your choice, if you make one, about optional audience measurement.</li>
              </ul>
              <p>
                You can delete them in your browser&apos;s site data settings. Private browsing may refuse
                the write; the page still works for that visit.
              </p>
            </>
          ),
        },
        {
          heading: "Location",
          body: (
            <p>
              The map asks the browser for your location so it can centre on you and open a nearby stop.
              The browser asks permission first. A fix is used in that page session to draw your position
              and pick a stop. It is not stored in a server profile and is not sold. If you refuse, the map
              still opens on Hong Kong. You can withdraw permission in the browser or device settings.
            </p>
          ),
        },
        {
          heading: "What the server receives",
          body: (
            <>
              <p>
                Opening a stop asks this site&apos;s API for the latest published arrivals. The request
                carries the stop id, not your location. Like any web request, the host and its platform
                (Vercel) may process the connection&apos;s IP address, time, and user-agent to deliver the
                response, limit abuse, and keep the service available. This API does not run its own
                analytics database of visitors.
              </p>
              <p>
                Arrival answers are cached for about 60 seconds so the same stop is not fetched again
                immediately. That cache is the public timetable snapshot, not a record of who asked.
              </p>
            </>
          ),
        },
        {
          heading: "Cookies and measurement",
          body: (
            <>
              <p>
                This site does not use advertising cookies and does not sell personal data. Optional
                Vercel Web Analytics and Speed Insights measure anonymous page views and performance
                (such as country derived from IP, browser, and device type). They are off until you
                choose Accept. Rejecting leaves the map fully usable. You can change the choice by
                clearing this site&apos;s data; the notice appears again.
              </p>
              <p>
                A direct visit to the API host can receive a platform cookie used to route the request.
                The map itself does not set that cookie.
              </p>
            </>
          ),
        },
        {
          heading: "Other sites",
          body: (
            <p>
              Share, route details, report-a-problem, and external-map links leave this site. Those
              services have their own privacy notices. Map tiles and transport data are described on the{" "}
              <Link href="/attribution/">data and licences</Link> page.
            </p>
          ),
        },
        {
          heading: "Children",
          body: (
            <p>
              The site is a public timetable. It is not directed at children and does not knowingly
              collect a child&apos;s personal data.
            </p>
          ),
        },
        {
          heading: "Your rights",
          body: (
            <p>
              Under the PDPO you may ask whether personal data is held, and request access or correction.
              Because no account is kept, there is usually no identifiable record to produce. Complaints
              about personal data handling may also be made to the Office of the Privacy Commissioner for
              Personal Data at <a href="https://www.pcpd.org.hk/">pcpd.org.hk</a>.
            </p>
          ),
        },
        {
          heading: "Changes",
          body: (
            <p>
              If this notice changes, the date above changes with it. Continued use after the date means
              the updated notice applies.
            </p>
          ),
        },
      ],
    },
    "zh-Hant": {
      title: "私隱聲明",
      updated: `最後更新：${updatedZh}`,
      sections: [
        {
          heading: "誰負責",
          body: (
            <>
              <p>
                {brandZh}是一個獨立、免費的網站，並非由香港特別行政區政府、港鐵公司、任何專營巴士或渡輪公司，或香港天文台營運。
              </p>
              <p>
                《個人資料（私隱）條例》（第486章）下的個人資料負責人，可經{" "}
                <a href="https://github.com/iravan/realtime-hk-traffic/issues/new">GitHub 問題</a>
                聯絡。本網站沒有帳戶，不會要求你的姓名、電郵、電話或香港身份證號碼。
              </p>
            </>
          ),
        },
        {
          heading: "留在你裝置上的資料",
          body: (
            <>
              <p>以下項目只寫入你的瀏覽器，不會作為帳戶或個人檔案上傳：</p>
              <ul>
                <li>語言選擇；</li>
                <li>每個分頁最後開啟的站點，以便地圖再次打開；</li>
                <li>你收藏的站點；</li>
                <li>地圖圖磚、站點目錄、路線詳情和天氣讀數的本地複本，避免回訪時再下載一次；</li>
                <li>你對可選用量統計所做的選擇（如有）。</li>
              </ul>
              <p>你可在瀏覽器的網站資料設定中刪除。無痕模式可能拒絕寫入；該次瀏覽仍然可用。</p>
            </>
          ),
        },
        {
          heading: "位置",
          body: (
            <p>
              地圖會向瀏覽器索取位置，以便把畫面移到你附近並開啟鄰近站點。瀏覽器會先徵求許可。位置只在該次頁面使用，用來繪製你的位置及挑選站點，不會存成伺服器上的個人檔案，亦不會出售。若你拒絕，地圖仍會在香港打開。你可在瀏覽器或裝置設定中撤回許可。
            </p>
          ),
        },
        {
          heading: "伺服器收到什麼",
          body: (
            <>
              <p>
                開啟站點時，會向本網站的 API 查詢最新公布的到站資料。請求帶有站點編號，而不是你的位置。與任何網頁請求一樣，主機及其平台（Vercel）可能處理連線的 IP
                地址、時間和用戶代理，以傳送回應、限制濫用並維持服務。此 API 本身不設訪客分析資料庫。
              </p>
              <p>到站回覆會暫存約 60 秒，以免同一站點被立刻再取一次。該暫存是公開班次快照，不是誰曾查詢的紀錄。</p>
            </>
          ),
        },
        {
          heading: "Cookie 與統計",
          body: (
            <>
              <p>
                本網站不使用廣告 Cookie，亦不出售個人資料。可選的 Vercel Web Analytics 與 Speed
                Insights 統計匿名頁面瀏覽和效能（例如由 IP 推算的國家、瀏覽器和裝置類型）。在你選擇「接受」之前，它們不會啟動。拒絕後地圖仍可完整使用。清除本網站資料後，通知會再次出現。
              </p>
              <p>直接造訪 API 主機時，平台可能設置用於路由請求的 Cookie。地圖本身不會設置該 Cookie。</p>
            </>
          ),
        },
        {
          heading: "其他網站",
          body: (
            <p>
              分享、路線詳情、回報問題及外部地圖連結會離開本網站。該等服務有自己的私隱聲明。地圖圖磚和交通資料見{" "}
              <Link href="/attribution/">資料與特許</Link>。
            </p>
          ),
        },
        {
          heading: "兒童",
          body: <p>本網站是公開時間表，並非針對兒童，亦不會故意收集兒童的個人資料。</p>,
        },
        {
          heading: "你的權利",
          body: (
            <p>
              根據《個人資料（私隱）條例》，你可查詢是否持有個人資料，並要求查閱或改正。由於沒有帳戶，通常沒有可識別的紀錄可以提供。有關個人資料處理的投訴，亦可向個人資料私隱專員公署提出：
              <a href="https://www.pcpd.org.hk/">pcpd.org.hk</a>。
            </p>
          ),
        },
        {
          heading: "更改",
          body: <p>本聲明如有更改，上方日期會一併更新。在該日期後繼續使用，即適用已更新的聲明。</p>,
        },
      ],
    },
    ja: {
      title: "プライバシー声明",
      updated: `最終更新：${updatedJa}`,
      sections: [
        {
          heading: "管理者について",
          body: (
            <>
              <p>
                {brandZh}（{brandEn}）は独立した無料のウェブサイトです。香港特別行政区政府、香港MTR公司、専営バス・フェリー事業者、香港天文台のいずれかが運営しているものではありません。
              </p>
              <p>
                個人情報（プライバシ）条例（第486章）に基づく個人データの管理者については、{" "}
                <a href="https://github.com/iravan/realtime-hk-traffic/issues/new">GitHubのIssue</a>から連絡できます。
                このサイトにアカウントはなく、氏名、メールアドレス、電話番号、香港身分証番号をお聞きすることはありません。
              </p>
            </>
          ),
        },
        {
          heading: "デバイスに残る情報",
          body: (
            <>
              <p>以下の項目はブラウザ内のみに保存され、アカウントやプロファイルとしてアップロードされることはありません：</p>
              <ul>
                <li>言語設定；</li>
                <li>地図を再表示できるように、各タブで最後に開いた停留所；</li>
                <li>ブックマークした停留所；</li>
                <li>地図タイル、停留所カタログ、路線詳細、天気情報のローカルコピー（再訪時に再ダウンロードしないため）；</li>
                <li>任意のオーディエンス計測に関する選択（行った場合）。</li>
              </ul>
              <p>
                ブラウザのサイトデータ設定から削除できます。プライベートブラウジングでは保存が拒否されることがありますが、その訪問でもページは利用できます。
              </p>
            </>
          ),
        },
        {
          heading: "位置情報",
          body: (
            <p>
              地図は、現在地を中心に表示し、近くの停留所を開くためにブラウザへ位置情報を求めます。ブラウザは事前に許可を求めます。取得した位置はそのページのセッション内でのみ、現在地の描画と停留所の選択に使われます。サーバーのプロファイルに保存されることも販売されることもありません。拒否しても地図は香港の表示で開きます。許可はブラウザやデバイスの設定から取り消せます。
            </p>
          ),
        },
        {
          heading: "サーバーが受け取る情報",
          body: (
            <>
              <p>
                停留所を開くと、このサイトのAPIに最新の到着情報を問い合わせます。リクエストに含まれるのは現在地ではなく停留所IDです。他のWebリクエストと同様に、ホストとそのプラットフォーム（Vercel）は、応答の配信、不正利用の制限、サービス維持のために、接続元のIPアドレス、時刻、ユーザーエージェントを処理する場合があります。このAPI自体は訪問者を追跡する分析データベースを運用していません。
              </p>
              <p>
                到着情報の応答は約60秒間キャッシュされ、同じ停留所をすぐに再取得しないようにします。このキャッシュは公開時刻表のスナップショットであり、誰が問い合わせたかの記録ではありません。
              </p>
            </>
          ),
        },
        {
          heading: "Cookieと計測",
          body: (
            <>
              <p>
                このサイトは広告Cookieを使用せず、個人データを販売しません。任意のVercel Web AnalyticsとSpeed Insightsは、匿名のページビューとパフォーマンス（IPから推定される国、ブラウザ、デバイス種別など）を計測します。これらは「同意」を選択するまでオフです。拒否しても地図は完全に利用できます。選択を変更するにはこのサイトのデータを消去してください。通知が再び表示されます。
              </p>
              <p>
                APIホストへ直接アクセスした場合、リクエストの振り分けに使われるプラットフォームCookieが発行されることがあります。地図自体がそのCookieを設定することはありません。
              </p>
            </>
          ),
        },
        {
          heading: "その他のサイト",
          body: (
            <p>
              共有、路線詳細、問題報告、外部地図へのリンクはこのサイトを離れます。そうしたサービスにはそれぞれのプライバシー声明があります。地図タイルと交通データについては{" "}
              <Link href="/attribution/">データとライセンス</Link>ページに記載しています。
            </p>
          ),
        },
        {
          heading: "子どもについて",
          body: (
            <p>
              このサイトは公開時刻表であり、子どもを対象としたものではありません。子どもの個人データを意図的に収集することもありません。
            </p>
          ),
        },
        {
          heading: "あなたの権利",
          body: (
            <p>
              個人情報（プライバシ）条例に基づき、個人データが保持されているかどうかを確認し、開示や訂正を求めることができます。アカウントを保持していないため、通常は提示できる個人を特定できる記録はありません。個人データの取り扱いに関する苦情は、個人資料私隱專員公署（Office of the Privacy Commissioner for Personal Data）の{" "}
              <a href="https://www.pcpd.org.hk/">pcpd.org.hk</a>へ申し立てることもできます。
            </p>
          ),
        },
        {
          heading: "変更について",
          body: (
            <p>
              この声明を変更した場合、上記の日付も合わせて更新されます。その日付以降もサイトを利用し続けた場合、更新された声明が適用されます。
            </p>
          ),
        },
      ],
    },
  },
  terms: {
    en: {
      title: "Terms of use",
      updated: `Last updated ${updated}`,
      sections: [
        {
          heading: "What this site is",
          body: (
            <p>
              {brandZh} is a free map of published Hong Kong public-transport information. Using the site
              means you accept these terms and the <Link href="/privacy/">privacy notice</Link>. If you
              do not accept them, do not use the site.
            </p>
          ),
        },
        {
          heading: "Not an official service",
          body: (
            <p>
              Times, service status, facilities, and stop positions come from third-party open data and
              can be late, incomplete, or wrong. This site does not operate any vehicle, pier, station,
              or stand. Do not rely on it as the only source when a missed connection would matter. Check
              the operator, station notice, or pier board. Walking and cycling routes are not provided.
            </p>
          ),
        },
        {
          heading: "No warranty",
          body: (
            <p>
              The site is provided &quot;as is&quot; and &quot;as available&quot;, without warranty of
              accuracy, availability, fitness for a particular purpose, or non-infringement. Arrivals are
              estimates published by the operator feeds, not a promise that a vehicle will arrive.
            </p>
          ),
        },
        {
          heading: "Acceptable use",
          body: (
            <>
              <p>You may use the site for personal journey planning. You may not:</p>
              <ul>
                <li>scrape, overload, or interfere with the site or its API;</li>
                <li>resell the site or present it as an official government or operator service;</li>
                <li>use it to track a person, or to collect data you are not entitled to hold;</li>
                <li>attempt to break, probe, or bypass the service except as the law allows for security research that does not harm other users.</li>
              </ul>
            </>
          ),
        },
        {
          heading: "Third-party data and maps",
          body: (
            <p>
              Stop lists, arrivals, weather, and map tiles belong to their publishers. Their terms and
              licences are listed on the <Link href="/attribution/">data and licences</Link> page and
              continue to apply. Opening an external map sends that stop&apos;s coordinates to the map
              provider you choose.
            </p>
          ),
        },
        {
          heading: "Liability",
          body: (
            <p>
              To the extent permitted by Hong Kong law, the operator of this site is not liable for loss
              or damage arising from use of, or inability to use, the site, including a missed vehicle,
              a wrong stop, or a decision made from a displayed time. Nothing in these terms limits
              liability that cannot legally be limited, including liability for fraud or for death or
              personal injury caused by negligence.
            </p>
          ),
        },
        {
          heading: "Law",
          body: (
            <p>
              These terms are governed by the laws of the Hong Kong Special Administrative Region. The
              courts of Hong Kong have jurisdiction, without limiting any right you have as a consumer
              that cannot be waived.
            </p>
          ),
        },
      ],
    },
    "zh-Hant": {
      title: "使用條款",
      updated: `最後更新：${updatedZh}`,
      sections: [
        {
          heading: "本網站是什麼",
          body: (
            <p>
              {brandZh}是顯示已公布香港公共交通資料的免費地圖。使用本網站即表示你接受本條款及{" "}
              <Link href="/privacy/">私隱聲明</Link>。若不接受，請勿使用。
            </p>
          ),
        },
        {
          heading: "並非官方服務",
          body: (
            <p>
              時間、服務狀況、設施和站點位置來自第三方公開資料，可能延遲、不完整或錯誤。本網站不營運任何車輛、碼頭、車站或的士站。若錯過班次會造成重要後果，請勿只依賴本網站。請核對營辦商、車站告示或碼頭告示板。本網站不提供步行或單車路線。
            </p>
          ),
        },
        {
          heading: "不作出保證",
          body: (
            <p>
              本網站按「現況」及「現有」提供，不保證準確、可供使用、適合某特定用途或不侵權。到站時間是營辦商資料源公布的估計，並非車輛必定到達的承諾。
            </p>
          ),
        },
        {
          heading: "可接受的使用",
          body: (
            <>
              <p>你可將本網站用於個人行程規劃。你不得：</p>
              <ul>
                <li>抓取、超載或干擾本網站或其 API；</li>
                <li>轉售本網站，或將其表述為政府或營辦商的官方服務；</li>
                <li>用於追蹤他人，或收集你無權持有的資料；</li>
                <li>試圖破壞、探測或繞過服務，但法律允許、且不損害其他使用者的保安研究除外。</li>
              </ul>
            </>
          ),
        },
        {
          heading: "第三方資料與地圖",
          body: (
            <p>
              站點列表、到站資料、天氣和地圖圖磚屬各自發布者。其條款和特許列於{" "}
              <Link href="/attribution/">資料與特許</Link>，並繼續適用。開啟外部地圖會把該站點座標發送給你選擇的地圖供應商。
            </p>
          ),
        },
        {
          heading: "法律責任",
          body: (
            <p>
              在香港法律允許的範圍內，本網站營運者不對因使用或無法使用本網站而產生的損失或損害負責，包括錯過車輛、錯誤站點，或根據所顯示時間作出的決定。本條款不限制法律上不能限制的責任，包括欺詐，或因疏忽造成的死亡或人身傷害。
            </p>
          ),
        },
        {
          heading: "適用法律",
          body: (
            <p>
              本條款受香港特別行政區法律管轄。香港法院具有司法管轄權，但不減損你作為消費者而不能被放棄的權利。
            </p>
          ),
        },
      ],
    },
    ja: {
      title: "利用規約",
      updated: `最終更新：${updatedJa}`,
      sections: [
        {
          heading: "このサイトについて",
          body: (
            <p>
              {brandZh}は、公表されている香港の公共交通情報を表示する無料の地図です。サイトを利用することで、本規約と{" "}
              <Link href="/privacy/">プライバシー声明</Link>に同意したものとみなします。同意できない場合は、サイトを利用しないでください。
            </p>
          ),
        },
        {
          heading: "公式サービスではありません",
          body: (
            <p>
              時刻、運行状況、施設、停留所の位置は第三者のオープンデータに由来し、遅延、不完全、誤りを含む場合があります。このサイトは車両、桟橋、駅、乗り場を運営していません。乗り継ぎを逃すと重大な影響がある場面では、唯一の情報源として依存しないでください。事業者、駅の掲示、桟橋の掲示板を確認してください。徒歩・自転車ルートは提供していません。
            </p>
          ),
        },
        {
          heading: "保証の否認",
          body: (
            <p>
              本サイトは、正確性、可用性、特定目的への適合性、権利侵害がないことについて保証なく、「現状有姿」および「提供可能な範囲で」提供されます。到着時刻は事業者のフィードが公表する推定値であり、車両の到着を約束するものではありません。
            </p>
          ),
        },
        {
          heading: "利用の範囲",
          body: (
            <>
              <p>個人の移動計画のためにサイトを利用できます。以下は禁止されています：</p>
              <ul>
                <li>スクレイピング、過負荷、サイトやAPIへの干渉；</li>
                <li>サイトの転売、または政府や事業者の公式サービスであるかのような表示；</li>
                <li>他者を追跡すること、または保持する権利のないデータの収集；</li>
                <li>他の利用者に害を与えないセキュリティ調査など、法律が認める場合を除き、サービスの破壊、探索、回避を試みること。</li>
              </ul>
            </>
          ),
        },
        {
          heading: "第三者のデータと地図",
          body: (
            <p>
              停留所リスト、到着情報、天気、地図タイルはそれぞれの発行元に属します。その規約とライセンスは{" "}
              <Link href="/attribution/">データとライセンス</Link>ページに記載されており、引き続き適用されます。外部地図を開くと、その停留所の座標が選択した地図プロバイダーへ送信されます。
            </p>
          ),
        },
        {
          heading: "責任",
          body: (
            <p>
              香港法が認める範囲で、このサイトの運営者は、サイトの利用または利用できないことから生じる損失・損害について責任を負いません。これには、乗り遅れ、誤った停留所、表示された時刻に基づく判断が含まれます。本規約は、法的に制限できない責任を制限するものではありません。これには詐欺、および過失による死亡・人身傷害に対する責任が含まれます。
            </p>
          ),
        },
        {
          heading: "準拠法",
          body: (
            <p>
              本規約は香港特別行政区の法律に準拠します。香港の裁判所が管轄権を有します。ただし、消費者としての放棄できない権利は制限されません。
            </p>
          ),
        },
      ],
    },
  },
  attribution: {
    en: {
      title: "Data and licences",
      updated: `Last updated ${attributionUpdated}`,
      sections: [
        {
          heading: "Dataset metrics",
          body: (
            <>
              <p>
                Stop and station counts are computed at build time from the bundled catalogues.
              </p>
              <table className="legal-table">
                <thead>
                  <tr>
                    <th>Dataset</th>
                    <th>Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>MTR</td>
                    <td>
                      {fmt(catalogueStats.mtr.stations)} stations ({fmt(catalogueStats.mtr.lines)} lines)
                    </td>
                  </tr>
                  <tr>
                    <td>Light Rail</td>
                    <td>{fmt(catalogueStats.mtr.lightRailStops)} stops</td>
                  </tr>
                  <tr>
                    <td>KMB &amp; Long Win Bus (LWB)</td>
                    <td>{fmt(catalogueStats.bus.kmb)} stops</td>
                  </tr>
                  <tr>
                    <td>Citybus</td>
                    <td>{fmt(catalogueStats.bus.ctb)} stops</td>
                  </tr>
                  <tr>
                    <td>New Lantao Bus (NLB)</td>
                    <td>{fmt(catalogueStats.bus.nlb)} stops</td>
                  </tr>
                  <tr>
                    <td>Green Minibus (GMB)</td>
                    <td>
                      {fmt(catalogueStats.minibus.stops)} stops ({fmt(catalogueStats.minibus.routes)} routes /{" "}
                      {fmt(catalogueStats.minibus.routeVariants)} route variants)
                    </td>
                  </tr>
                  <tr>
                    <td>Ferries</td>
                    <td>
                      {fmt(catalogueStats.ferry.piers)} piers ({fmt(catalogueStats.ferry.withTimetable)} with
                      timetables, {fmt(catalogueStats.ferry.withLiveEta)} with live ETA)
                    </td>
                  </tr>
                  <tr>
                    <td>Taxi stands</td>
                    <td>{fmt(catalogueStats.taxi.stands)} stands</td>
                  </tr>
                  <tr>
                    <td>Trams</td>
                    <td>
                      {fmt(catalogueStats.tram.stops)} stops ({fmt(catalogueStats.tram.routes)} routes)
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th>Total</th>
                    <td>{fmt(catalogueStats.totalStops)} stops &amp; stations</td>
                  </tr>
                </tfoot>
              </table>
            </>
          ),
        },
        {
          heading: "Map",
          body: (
            <p>
              The basemap is © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>{" "}
              contributors, served by <a href="https://openfreemap.org/">OpenFreeMap</a> (
              <code>tiles.openfreemap.org/styles/liberty</code>). MTR line geometry and station
              coordinates are also derived from OpenStreetMap via the Overpass API (
              <code>overpass-api.de</code>). OpenStreetMap data is available under the{" "}
              <a href="https://opendatacommons.org/licenses/odbl/">Open Database Licence</a>. Tile
              rendering follows the OpenFreeMap and OpenMapTiles attribution shown on the map.
            </p>
          ),
        },
        {
          heading: "Transport and public holiday open data APIs",
          body: (
            <>
              <p>
                Arrival times, timetables, and stop catalogues are fetched from official Hong Kong
                open data APIs and shown with the publisher&apos;s own names. They remain the
                publishers&apos; data. Using them here does not grant you a licence to republish
                those feeds beyond what each publisher allows.
              </p>
              <ul>
                <li>
                  MTR &amp; Light Rail: MTR Next Train API (
                  <code>rt.data.gov.hk/v1/transport/mtr/getSchedule.php</code>), Light Rail Next
                  Train API (<code>rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule</code>), and
                  MTR lines, stations &amp; facilities datasets (
                  <code>opendata.mtr.com.hk/data/mtr_lines_and_stations.csv</code>) — MTR
                  Corporation via{" "}
                  <a href="https://data.gov.hk/en/" target="_blank" rel="noopener noreferrer">
                    DATA.GOV.HK
                  </a>
                  .
                </li>
                <li>
                  KMB &amp; Long Win Bus (LWB): KMB / LWB Open Data API (
                  <code>data.etabus.gov.hk/v1/transport/kmb/...</code> — <code>stop</code>,{" "}
                  <code>route</code>, <code>route-stop</code>, <code>stop-eta</code>) — Kowloon
                  Motor Bus &amp; Long Win Bus via Transport Department / DATA.GOV.HK.
                </li>
                <li>
                  Citybus: Citybus Open Data API (<code>rt.data.gov.hk/v2/transport/citybus/...</code>
                  ) and batch stop ETA API (
                  <code>rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/...</code>) — Citybus
                  Limited via Transport Department / DATA.GOV.HK.
                </li>
                <li>
                  New Lantao Bus (NLB): NLB Open Data API (
                  <code>rt.data.gov.hk/v2/transport/nlb/route.php</code>, <code>stop.php</code>) —
                  New Lantao Bus via Transport Department / DATA.GOV.HK.
                </li>
                <li>
                  Green Minibus (GMB): GMB ETA &amp; Route API (<code>data.etagmb.gov.hk</code> —{" "}
                  <code>/route</code>, <code>/route-stop</code>, <code>/stop</code>,{" "}
                  <code>/eta/stop</code>) and route archives (
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_GMB.zip</code>,{" "}
                  <code>ROUTE_GMB.xml</code>) — Transport Department via DATA.GOV.HK.
                </li>
                <li>
                  Bus &amp; GMB route metadata / service hours: Transport Department Routes and
                  Fares KML feeds (<code>static.data.gov.hk/td/routes-fares-kml/KML_BUS.zip</code>
                  , <code>KML_GMB.zip</code>) via DATA.GOV.HK.
                </li>
                <li>
                  Ferries: Transport Department ferry pier list (
                  <code>static.data.gov.hk/td/routes-fares-xml/RSTOP_FERRY.xml</code>), pier
                  coordinates from the Common Spatial Data Infrastructure (CSDI) Portal (
                  <code>portal.csdi.gov.hk</code>), live ETA APIs from Hong Kong &amp; Kowloon
                  Ferry (<code>hkkfeta.com/opendata/eta/...</code>) and Sun Ferry (
                  <code>sunferry.com.hk/eta/...</code>), and operator / Transport Department
                  timetable files.
                </li>
                <li>
                  Taxi stands: CSDI Taxi Stands GeoJSON API (<code>portal.csdi.gov.hk</code>,
                  dataset <code>td_rcd_1697081907714_17556</code>) — Transport Department /
                  Spatial Data Office (CSDI) via DATA.GOV.HK.
                </li>
                <li>
                  Trams: Transport Department tram route KML (
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_TRAM.zip</code>) and Hong Kong
                  Tramways stop-code CSV (
                  <code>
                    static.data.gov.hk/tramways/datasets/tram_stops/summary_tram_stops_en.csv
                  </code>
                  ) via DATA.GOV.HK. Live tram ETAs are not shown; the sheet links to the operator.
                </li>
                <li>
                  Hong Kong public holidays: 1823 Hong Kong Public Holidays JSON feed (
                  <code>www.1823.gov.hk/common/ical/en.json</code>) — 1823, Digital Policy Office
                  (HKSAR Government) via DATA.GOV.HK (used for public-holiday schedules).
                </li>
              </ul>
              <p>
                DATA.GOV.HK datasets are used on the terms published with each dataset, commonly the
                Conditions of Re-use of DATA.GOV.HK and the licence named on that dataset page.
              </p>
            </>
          ),
        },
        {
          heading: "Weather",
          body: (
            <p>
              The weather icon, temperature, and rainfall overlay are powered by the{" "}
              <strong>
                Hong Kong Observatory (HKO), Government of the Hong Kong Special Administrative
                Region
              </strong>{" "}
              via the Hong Kong Observatory Open Data API — Current Weather Report (
              <code>dataType=rhrread</code>) at{" "}
              <code>data.weather.gov.hk/weatherAPI/opendata/weather.php</code>. See the{" "}
              <a
                href="https://www.hko.gov.hk/en/weatherAPI/doc/files/HKO_Open_Data_API_Documentation.pdf"
                target="_blank"
                rel="noopener noreferrer"
              >
                Hong Kong Observatory Open Data API documentation
              </a>
              .
            </p>
          ),
        },
        {
          heading: "This website",
          body: (
            <p>
              The source code of this website is released under the MIT licence. See the repository
              licence file. That licence covers the code, not the transport feeds, weather data, map
              data, or operator names and logos, which stay with their owners. Names of operators are
              used to identify the service shown and do not imply endorsement.
            </p>
          ),
        },
      ],
    },
    "zh-Hant": {
      title: "資料與特許",
      updated: `最後更新：${attributionUpdatedZh}`,
      sections: [
        {
          heading: "數據規模",
          body: (
            <>
              <p>以下站點及路綫數量於建置時按隨附目錄自動統計。</p>
              <table className="legal-table">
                <thead>
                  <tr>
                    <th>數據集</th>
                    <th>收錄規模</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>港鐵</td>
                    <td>
                      {fmt(catalogueStats.mtr.stations)} 個車站（{fmt(catalogueStats.mtr.lines)} 條路綫）
                    </td>
                  </tr>
                  <tr>
                    <td>輕鐵</td>
                    <td>{fmt(catalogueStats.mtr.lightRailStops)} 個車站</td>
                  </tr>
                  <tr>
                    <td>九巴及龍運（LWB）</td>
                    <td>{fmt(catalogueStats.bus.kmb)} 個巴士站</td>
                  </tr>
                  <tr>
                    <td>城巴</td>
                    <td>{fmt(catalogueStats.bus.ctb)} 個巴士站</td>
                  </tr>
                  <tr>
                    <td>新大嶼山巴士（NLB）</td>
                    <td>{fmt(catalogueStats.bus.nlb)} 個巴士站</td>
                  </tr>
                  <tr>
                    <td>綠色專線小巴</td>
                    <td>
                      {fmt(catalogueStats.minibus.stops)} 個小巴站（{fmt(catalogueStats.minibus.routes)} 條路綫／
                      {fmt(catalogueStats.minibus.routeVariants)} 個路綫組合）
                    </td>
                  </tr>
                  <tr>
                    <td>渡輪</td>
                    <td>
                      {fmt(catalogueStats.ferry.piers)} 個碼頭（{fmt(catalogueStats.ferry.withTimetable)} 個含時間表、
                      {fmt(catalogueStats.ferry.withLiveEta)} 個支援實時到站）
                    </td>
                  </tr>
                  <tr>
                    <td>的士站</td>
                    <td>{fmt(catalogueStats.taxi.stands)} 個的士站</td>
                  </tr>
                  <tr>
                    <td>電車</td>
                    <td>
                      {fmt(catalogueStats.tram.stops)} 個電車站（{fmt(catalogueStats.tram.routes)} 條路綫）
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th>合計</th>
                    <td>共 {fmt(catalogueStats.totalStops)} 個站點</td>
                  </tr>
                </tfoot>
              </table>
            </>
          ),
        },
        {
          heading: "地圖",
          body: (
            <p>
              底圖為 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>{" "}
              貢獻者，由 <a href="https://openfreemap.org/">OpenFreeMap</a>（
              <code>tiles.openfreemap.org/styles/liberty</code>）提供。港鐵路綫幾何及車站座標亦透過
              Overpass API（<code>overpass-api.de</code>）源自 OpenStreetMap。OpenStreetMap
              資料可在{" "}
              <a href="https://opendatacommons.org/licenses/odbl/">開放資料庫特許</a>
              下使用。圖磚繪製遵循地圖上顯示的 OpenFreeMap 及 OpenMapTiles 署名。
            </p>
          ),
        },
        {
          heading: "交通及公眾假期開放數據 API",
          body: (
            <>
              <p>
                到站時間、時間表及站點目錄取自香港官方開放數據 API，並以發布者自身的名稱顯示。該等資料仍屬發布者所有。在此使用並不賦予你超出各發布者所允許範圍而再發布該等資料的特許。
              </p>
              <ul>
                <li>
                  港鐵及輕鐵：港鐵下班車 API（
                  <code>rt.data.gov.hk/v1/transport/mtr/getSchedule.php</code>）、輕鐵下班車 API（
                  <code>rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule</code>），以及港鐵路綫、車站及設施數據集（
                  <code>opendata.mtr.com.hk/data/mtr_lines_and_stations.csv</code>）—— 港鐵公司，經「
                  <a href="https://data.gov.hk/tc/" target="_blank" rel="noopener noreferrer">
                    資料一線通
                  </a>
                  」（DATA.GOV.HK）。
                </li>
                <li>
                  九巴及龍運：九巴／龍運開放數據 API（
                  <code>data.etabus.gov.hk/v1/transport/kmb/...</code> —— <code>stop</code>、
                  <code>route</code>、<code>route-stop</code>、<code>stop-eta</code>）——
                  九龍巴士及龍運巴士，經運輸署／DATA.GOV.HK。
                </li>
                <li>
                  城巴：城巴開放數據 API（<code>rt.data.gov.hk/v2/transport/citybus/...</code>
                  ）及批量車站到站預報 API（
                  <code>rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/...</code>）——
                  城巴有限公司，經運輸署／DATA.GOV.HK。
                </li>
                <li>
                  新大嶼山巴士：新大嶼山巴士開放數據 API（
                  <code>rt.data.gov.hk/v2/transport/nlb/route.php</code>、<code>stop.php</code>）——
                  新大嶼山巴士，經運輸署／DATA.GOV.HK。
                </li>
                <li>
                  綠色專線小巴：專線小巴到站及路綫 API（<code>data.etagmb.gov.hk</code> ——{" "}
                  <code>/route</code>、<code>/route-stop</code>、<code>/stop</code>、
                  <code>/eta/stop</code>）及路綫檔案（
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_GMB.zip</code>、
                  <code>ROUTE_GMB.xml</code>）—— 運輸署，經 DATA.GOV.HK。
                </li>
                <li>
                  巴士及小巴路綫資料／服務時間：運輸署路綫及車費 KML 數據（
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_BUS.zip</code>、
                  <code>KML_GMB.zip</code>），經 DATA.GOV.HK。
                </li>
                <li>
                  渡輪：運輸署渡輪碼頭列表（
                  <code>static.data.gov.hk/td/routes-fares-xml/RSTOP_FERRY.xml</code>）、空間數據共享平台（CSDI）碼頭座標（
                  <code>portal.csdi.gov.hk</code>）、港九小輪實時到站 API（
                  <code>hkkfeta.com/opendata/eta/...</code>）、新渡輪實時到站 API（
                  <code>sunferry.com.hk/eta/...</code>），以及營辦商／運輸署時間表檔案。
                </li>
                <li>
                  的士站：CSDI 的士站 GeoJSON API（<code>portal.csdi.gov.hk</code>，數據集{" "}
                  <code>td_rcd_1697081907714_17556</code>）—— 運輸署／空間數據辦事處（CSDI），經
                  DATA.GOV.HK。
                </li>
                <li>
                  電車：運輸署電車路綫 KML（
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_TRAM.zip</code>）及香港電車車站代號
                  CSV（
                  <code>
                    static.data.gov.hk/tramways/datasets/tram_stops/summary_tram_stops_en.csv
                  </code>
                  ），經 DATA.GOV.HK。本網站不顯示電車實時到站，站頁連結至營辦商。
                </li>
                <li>
                  香港公眾假期：1823 香港公眾假期 JSON 數據源（
                  <code>www.1823.gov.hk/common/ical/en.json</code>）——
                  香港特別行政區政府數字政策辦公室 1823，經 DATA.GOV.HK（用於識別公眾假期班次）。
                </li>
              </ul>
              <p>
                DATA.GOV.HK 數據集按其頁面公布的條款使用，通常包括 DATA.GOV.HK
                資料再使用條款，以及該數據集頁面所列的特許。
              </p>
            </>
          ),
        },
        {
          heading: "天氣",
          body: (
            <p>
              天氣圖示、氣溫及降雨圖層由<strong>香港特別行政區政府香港天文台（Hong Kong Observatory）</strong>
              提供，經香港天文台開放數據 API ——「本港地區天氣報告」（<code>dataType=rhrread</code>，
              <code>data.weather.gov.hk/weatherAPI/opendata/weather.php</code>）取得。詳情請參閱
              <a
                href="https://www.hko.gov.hk/tc/weatherAPI/doc/files/HKO_Open_Data_API_Documentation.pdf"
                target="_blank"
                rel="noopener noreferrer"
              >
                香港天文台開放數據 API 文件
              </a>
              。
            </p>
          ),
        },
        {
          heading: "本網站",
          body: (
            <p>
              本網站的源碼以 MIT 特許發布，見儲存庫的特許檔。該特許涵蓋程式碼，不包括交通資料、天氣資料、地圖資料，或營辦商名稱和標誌；該等項目仍屬其擁有人。使用營辦商名稱是為識別所顯示的服務，並不表示獲得認可。
            </p>
          ),
        },
      ],
    },
    ja: {
      title: "データとライセンス",
      updated: `最終更新：${attributionUpdatedJa}`,
      sections: [
        {
          heading: "データセットの概要",
          body: (
            <>
              <p>停留所と駅の数は、ビルド時に同梱カタログから計算しています。</p>
              <table className="legal-table">
                <thead>
                  <tr>
                    <th>データセット</th>
                    <th>収録規模</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>MTR</td>
                    <td>
                      {fmt(catalogueStats.mtr.stations)} 駅（{fmt(catalogueStats.mtr.lines)} 路線）
                    </td>
                  </tr>
                  <tr>
                    <td>軽鉄（ライトレール）</td>
                    <td>{fmt(catalogueStats.mtr.lightRailStops)} 駅</td>
                  </tr>
                  <tr>
                    <td>KMB・龍運バス（LWB）</td>
                    <td>{fmt(catalogueStats.bus.kmb)} 停留所</td>
                  </tr>
                  <tr>
                    <td>シティバス</td>
                    <td>{fmt(catalogueStats.bus.ctb)} 停留所</td>
                  </tr>
                  <tr>
                    <td>新大嶼山バス（NLB）</td>
                    <td>{fmt(catalogueStats.bus.nlb)} 停留所</td>
                  </tr>
                  <tr>
                    <td>グリーンミニバス（GMB）</td>
                    <td>
                      {fmt(catalogueStats.minibus.stops)} 停留所（{fmt(catalogueStats.minibus.routes)} 路線／
                      {fmt(catalogueStats.minibus.routeVariants)} 路線バリエーション）
                    </td>
                  </tr>
                  <tr>
                    <td>フェリー</td>
                    <td>
                      {fmt(catalogueStats.ferry.piers)} 桟橋（時刻表あり {fmt(catalogueStats.ferry.withTimetable)}、ライブETAあり{" "}
                      {fmt(catalogueStats.ferry.withLiveEta)}）
                    </td>
                  </tr>
                  <tr>
                    <td>タクシー乗り場</td>
                    <td>{fmt(catalogueStats.taxi.stands)} か所</td>
                  </tr>
                  <tr>
                    <td>路面電車</td>
                    <td>
                      {fmt(catalogueStats.tram.stops)} 停留所（{fmt(catalogueStats.tram.routes)} 路線）
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th>合計</th>
                    <td>{fmt(catalogueStats.totalStops)} 停留所・駅</td>
                  </tr>
                </tfoot>
              </table>
            </>
          ),
        },
        {
          heading: "地図",
          body: (
            <p>
              ベースマップは © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>{" "}
              contributorsのデータで、<a href="https://openfreemap.org/">OpenFreeMap</a>（
              <code>tiles.openfreemap.org/styles/liberty</code>）から配信されています。MTRの路線形状と駅座標も、Overpass API（
              <code>overpass-api.de</code>）経由でOpenStreetMapから派生しています。OpenStreetMapのデータは{" "}
              <a href="https://opendatacommons.org/licenses/odbl/">Open Database Licence</a>の下で利用できます。タイルのレンダリングは、地図に表示されるOpenFreeMapおよびOpenMapTilesの表記に従います。
            </p>
          ),
        },
        {
          heading: "交通・祝日のオープンデータAPI",
          body: (
            <>
              <p>
                到着時刻、時刻表、停留所カタログは香港公式のオープンデータAPIから取得し、発行元自身の名称で表示しています。これらは発行元のデータであり続けます。ここで利用しても、各発行元が認める範囲を超えてフィードを再配布するライセンスが付与されるものではありません。
              </p>
              <ul>
                <li>
                  MTR・軽鉄：MTR次発列車API（
                  <code>rt.data.gov.hk/v1/transport/mtr/getSchedule.php</code>）、軽鉄次発列車API（
                  <code>rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule</code>）、およびMTR路線・駅・施設データセット（
                  <code>opendata.mtr.com.hk/data/mtr_lines_and_stations.csv</code>）—{" "}
                  <a href="https://data.gov.hk/en/" target="_blank" rel="noopener noreferrer">
                    DATA.GOV.HK
                  </a>{" "}
                  経由の香港MTR公司。
                </li>
                <li>
                  KMB・龍運バス（LWB）：KMB / LWBオープンデータAPI（
                  <code>data.etabus.gov.hk/v1/transport/kmb/...</code> — <code>stop</code>、<code>route</code>、
                  <code>route-stop</code>、<code>stop-eta</code>）— 運輸署／DATA.GOV.HK経由の九龍モーターバス・龍運バス。
                </li>
                <li>
                  シティバス：CitybusオープンデータAPI（<code>rt.data.gov.hk/v2/transport/citybus/...</code>
                  ）および一括停留所ETA API（<code>rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/...</code>）—
                  運輸署／DATA.GOV.HK経由のCitybus社。
                </li>
                <li>
                  新大嶼山バス（NLB）：NLBオープンデータAPI（
                  <code>rt.data.gov.hk/v2/transport/nlb/route.php</code>、<code>stop.php</code>）—
                  運輸署／DATA.GOV.HK経由の新大嶼山バス。
                </li>
                <li>
                  グリーンミニバス（GMB）：GMB ETA・路線API（<code>data.etagmb.gov.hk</code> — <code>/route</code>、
                  <code>/route-stop</code>、<code>/stop</code>、<code>/eta/stop</code>）および路線アーカイブ（
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_GMB.zip</code>、<code>ROUTE_GMB.xml</code>）—
                  DATA.GOV.HK経由の香港運輸署。
                </li>
                <li>
                  バス・GMBの路線メタデータ／運行時刻：運輸署の路線・料金KMLフィード（
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_BUS.zip</code>、<code>KML_GMB.zip</code>）、
                  DATA.GOV.HK経由。
                </li>
                <li>
                  フェリー：運輸署のフェリー桟橋リスト（
                  <code>static.data.gov.hk/td/routes-fares-xml/RSTOP_FERRY.xml</code>）、CSDIポータル（
                  <code>portal.csdi.gov.hk</code>）からの桟橋座標、香港・九龍フェリー（
                  <code>hkkfeta.com/opendata/eta/...</code>）とサン・フェリー（<code>sunferry.com.hk/eta/...</code>
                  ）のライブETA API、および事業者／運輸署の時刻表ファイル。
                </li>
                <li>
                  タクシー乗り場：CSDIのタクシー乗り場GeoJSON API（<code>portal.csdi.gov.hk</code>、データセット{" "}
                  <code>td_rcd_1697081907714_17556</code>）— DATA.GOV.HK経由の香港運輸署／空間データ事務所（CSDI）。
                </li>
                <li>
                  路面電車：運輸署のトラム路線KML（
                  <code>static.data.gov.hk/td/routes-fares-kml/KML_TRAM.zip</code>）および香港電車の停留所コードCSV（
                  <code>static.data.gov.hk/tramways/datasets/tram_stops/summary_tram_stops_en.csv</code>
                  ）、DATA.GOV.HK経由。路面電車のライブETAは表示せず、シートから事業者へリンクします。
                </li>
                <li>
                  香港の祝日：1823の香港祝日JSONフィード（<code>www.1823.gov.hk/common/ical/en.json</code>）—
                  DATA.GOV.HK経由の1823（香港特別行政区政府デジタル政策弁公室）（祝日の運行スケジュールに使用）。
                </li>
              </ul>
              <p>
                DATA.GOV.HKのデータセットは、各データセットに公表された条件（一般的にはDATA.GOV.HK再利用条件およびデータセットのページに記載のライセンス）に基づき利用しています。
              </p>
            </>
          ),
        },
        {
          heading: "天気",
          body: (
            <p>
              天気アイコン、気温、降雨オーバーレイは、香港天文台のオープンデータAPI — 現在の天気報告（
              <code>dataType=rhrread</code>、<code>data.weather.gov.hk/weatherAPI/opendata/weather.php</code>
              ）経由で、<strong>香港特別行政区政府の香港天文台（Hong Kong Observatory）</strong>から提供されています。詳しくは{" "}
              <a
                href="https://www.hko.gov.hk/en/weatherAPI/doc/files/HKO_Open_Data_API_Documentation.pdf"
                target="_blank"
                rel="noopener noreferrer"
              >
                香港天文台オープンデータAPIのドキュメント
              </a>
              を参照してください。
            </p>
          ),
        },
        {
          heading: "このサイトについて",
          body: (
            <p>
              このウェブサイトのソースコードはMITライセンスで公開されています。リポジトリのライセンスファイルを参照してください。このライセンスの対象はコードであり、交通フィード、天気データ、地図データ、事業者の名称やロゴには及びません。それらは各所有者に帰属します。事業者名は表示中のサービスを識別するために使われており、推奨や提携を示すものではありません。
            </p>
          ),
        },
      ],
    },
  },
};
