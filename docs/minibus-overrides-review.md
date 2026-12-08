# Minibus Stop Name Overrides Review

Full glanceable comparison of all **207** entries in [minibus-overrides.yaml](../web/data/minibus-overrides.yaml) against [stops-minibus.json](../server/data/stops-minibus.json).

- **Updated:** 0
- **Newly added:** 42
- **Unchanged:** 165

> **Note on English place names in `name_tc`:** Some places in Hong Kong have no official Chinese name at all (e.g., `D2 Place`, `Imperial Kennedy`, `MegaBox`, `Skypark`, `YOHO Midtown`, `NOVO LAND`, `TKO Gateway`, `One Bay East`, `Park Yoho`, `Savannah`, `Monterey Place`, `Miami Quay I`). Their `name_tc` entries intentionally keep the English landmark name alongside the Chinese street name (e.g., `長義街, D2 Place`, `卑路乍街, Imperial Kennedy`) instead of dropping the landmark or inventing a Chinese name.

## 1. Updated Overrides (0)

| Stop ID | Routes | Original (Feed) | Previous Override | New `name_tc` | New `name_en` |
| --- | --- | --- | --- | --- | --- |

## 2. Newly Added Overrides (42)

| Stop ID | Routes | Original (Feed) | New `name_tc` | New `name_en` |
| --- | --- | --- | --- | --- |
| `minibus:20000016` | 22, 22S, 56, 56B, 8 | 般咸道, 近西營盤站 C 出口 Bonham Road, near Sai Ying Pun Station Exit C | 港鐵西營盤站 | Sai Ying Pun Station |
| `minibus:20000024` | 1, 1A, 2, 3, 3A, 8, 9 | 畢打街, 近中環站 D1 出口 Pedder Street, near Central Station Exit D1 | 港鐵中環站 | Central Station |
| `minibus:20000267` | 49M, 56, 69 | 英皇道,近炮台山站入口 King's Road, near Fortress Hill Station | 港鐵炮台山站 | Fortress Hill Station |
| `minibus:20000315` | 56 | 英皇道, 近港鐵北角站 King's Road, near North Point MTR Station | 港鐵北角站 | North Point Station |
| `minibus:20000673` | 29A, 29B | 根德道, 近九龍塘站 Kent Road, near Kowloon Tong Station | 港鐵九龍塘站 | Kowloon Tong Station |
| `minibus:20001271` | 621 | 屏廈路近天水圍站巴士站 Ping Ha Road near Tin Shui Wai Station bus stop | 港鐵天水圍站 | Tin Shui Wai Station |
| `minibus:20002226` | 803, 805S, 808, 808P, 811B, 811S | 恆德街南行線, 近大水坑站 Hang Tak Street Southbound, near Tai Shui Hang Station | 港鐵大水坑站 | Tai Shui Hang Station |
| `minibus:20002436` | 608, 611, 611B, 611S, 71, 72, 79S | 朗日路(近元朗站) Long Yat Road (near MTR Yuen Long Station) | 港鐵元朗站 | Yuen Long Station |
| `minibus:20003394` | 34A, 621 | 屏廈路, 近天水圍站 Ping Ha Road, near Tin Shui Wai Station | 港鐵天水圍站 | Tin Shui Wai Station |
| `minibus:20004172` | 502, 506 | 百和路, 近粉嶺站 Pak Wo Road, near Fanling Station | 港鐵粉嶺站 | Fanling Station |
| `minibus:20007312` | 73, 74 | 媽橫路, 近朗屏站 Ma Wang Road, near Long Ping Station | 港鐵朗屏站 | Long Ping Station |
| `minibus:20010463` | 26, 26A, 26H, 26W, 26X, 8, 8S | 安運道, 近紅磡站 On Wan Road, near Hung Hom Station | 港鐵紅磡站 | Hung Hom Station |
| `minibus:20012125` | 503 | 新運路, 近上水站 San Wan Road, near Sheung Shui Station | 港鐵上水站 | Sheung Shui Station |
| `minibus:20012373` | 55 | 薄扶林道, 近香港大學站C1出口 Pok Fu Lam Road, near HKU Station Exit C1 | 港鐵香港大學站 | HKU Station |
| `minibus:20012395` | 809K | 逸泰街, 近沙田圍站 Shui Chuen Au Street, outside Sha Tin Wai Playground | 港鐵沙田圍站 | Sha Tin Wai Station |
| `minibus:20012879` | 52 | 黃竹坑道, 近海洋公園站 WONG CHUK HANG ROAD, near Ocean Park Station | 港鐵海洋公園站 | Ocean Park Station |
| `minibus:20012945` | 36X, 37 | 鴨脷洲大街,近港鐵利東站A1出口 Main Street, Ap Lei Chau, near MTR Lei Tung Station Exit A1 | 港鐵利東站 | Lei Tung Station |
| `minibus:20014224` | 63A, 63B, 63K, 64A, 64K | 村南道, 近大圍站 TSUEN NAM ROAD, near Tai Wai Station | 港鐵大圍站 | Tai Wai Station |
| `minibus:20014327` | 28MS, 8, 8M, 8S | 忠孝街, 近何文田站 CHUNG HAU STREET, near Ho Man Tin Station | 港鐵何文田站 | Ho Man Tin Station |
| `minibus:20014488` | 25M | 根德道, 近九龍塘站 KENT ROAD, near Kowloon Tong Station | 港鐵九龍塘站 | Kowloon Tong Station |
| `minibus:20014797` | 87A, 87M | 貨櫃碼頭南路,　近　荔景站 CONTAINER PORT ROAD SOUTH, near Lai King Station | 港鐵荔景站 | Lai King Station |
| `minibus:20014811` | 87A | 貨櫃碼頭南路, 近荔景站 CONTAINER PORT ROAD SOUTH, near Lai King Station | 港鐵荔景站 | Lai King Station |
| `minibus:20014820` | 87M | 貨櫃碼頭南路, 近荔景站 CONTAINER PORT ROAD SOUTH, near Lai King Station | 港鐵荔景站 | Lai King Station |
| `minibus:20014915` | 102, 102B, 102S | 觀塘道, 近牛頭角站 KWUN TONG ROAD, near Ngau Tau Kok Station | 港鐵牛頭角站 | Ngau Tau Kok Station |
| `minibus:20015596` | 611B | 朗日路(近元朗站) Long Yat Road (near MTR Yuen Long Station) | 港鐵元朗站 | Yuen Long Station |
| `minibus:20015741` | 68S | 車公廟路, 近顯徑站 Che Kung Miu Road, near Hin Keng Station | 港鐵顯徑站 | Hin Keng Station |
| `minibus:20016136` | 503K | 新運路, 近上水站 San Wan Road, near Sheung Shui Station | 港鐵上水站 | Sheung Shui Station |
| `minibus:20016300` | 8, 8S | 忠孝街, 近何文田站 CHUNG HAU STREET, near Ho Man Tin Station | 港鐵何文田站 | Ho Man Tin Station |
| `minibus:20016438` | 23B, 23C, 23M, 23P, 23S | 茜發道, 近藍田站 Sin Fat Road, Near Lam Tin Station | 港鐵藍田站 | Lam Tin Station |
| `minibus:20016498` | 23C | 茶果嶺道, 近油塘站 Cha Kwo Ling Road, Near Yau Tong Station | 港鐵油塘站 | Yau Tong Station |
| `minibus:20016826` | 88G | 葵仁路, 近葵芳站 Kwai Yan Road, Near Kwai Fong Station | 港鐵葵芳站 | Kwai Fong Station |
| `minibus:20016827` | 88C | 葵仁路, 近葵芳站 Kwai Yan Road, Near Kwai Fong Station | 港鐵葵芳站 | Kwai Fong Station |
| `minibus:20016925` | 606S | 屯門公路, 近兆康站 Tuen Mun Road, Near Siu Hong Station | 港鐵兆康站 | Siu Hong Station |
| `minibus:20018348` | 75X | 東京街近港鐵長沙灣站A3出口 Tonkin Street near Cheung Sha Wan Station Exit A3 | 港鐵長沙灣站 | Cheung Sha Wan Station |
| `minibus:20020067` | 5M | 彌敦道, 近旺角站E2出口 Nathan Road near Mong Kok MTR Station Exit E2 | 港鐵旺角站 | Mong Kok Station |
| `minibus:20022208` | 65X | 插桅杆街, 近第一城站 Chap Wai Kon Street, Near City One Station | 港鐵第一城站 | City One Station |
| `minibus:20022672` | 74 | 弼街, 近旺角東站天橋 Bute Street, near Mong Kok East Station footbridge | 港鐵旺角東站 | Mong Kok East Station |
| `minibus:20023333` | 59B | 新運路（西行）（近上水站D2出口） San Wan Road (westbound) (near Sheung Shui Station Exit D2) | 港鐵上水站 | Sheung Shui Station |
| `minibus:20013769` | 32 | 筲箕灣道,近富裕中心 SHAU KEI WAN ROAD, near Wealthy Plaza | 港鐵西灣河站 | Sai Wan Ho Station |
| `minibus:20011624` | 32, 61 | 康山道,近康山花園第９座 KORNHILL ROAD, near Kornhill Gardens Block 9 | 港鐵太古站 | Tai Koo Station |
| `minibus:20013712` | 33 | 英皇道,近多寶樓 KING'S ROAD, near Tor Po Mansion | 港鐵鰂魚涌站 | Quarry Bay Station |
| `minibus:20013750` | 32 | 望隆街,近峻峰花園Ｄ座 MONG LUNG STREET, near Perfect Mount Gardens Block D | 港鐵筲箕灣站 | Shau Kei Wan Station |

## 3. Unchanged Overrides (165)

| Stop ID | Routes | Original (Feed) | `name_tc` | `name_en` |
| --- | --- | --- | --- | --- |
| `minibus:20000089` | 23, 23M | 士美菲路12R No.12R Smithfield | 士美菲路, 慧華閣 | Smithfield, Wai Wah Court |
| `minibus:20000289` | 12, 13, 54 | 卑路乍街, 近Imperial Kennedy Belcher's Street, near Imperial Kennedy | 卑路乍街, Imperial Kennedy | Belcher's Street, Imperial Kennedy |
| `minibus:20000716` | 27M, 27MS | 洗衣街, Skypark外 Sai Yee Street, outside Skypark | 洗衣街, Skypark | Sai Yee Street, Skypark |
| `minibus:20001287` | 36, 36A, 37, 38, 608, 71, 72, 75, 76, 79S | 青山公路－元朗段, 近YOHO Midtown Castle Peak Road - Yuen Long, near YOHO Midtown | 青山公路－元朗段, YOHO Midtown | Castle Peak Road (Yuen Long), YOHO Midtown |
| `minibus:20002115` | 402S | 眾安街, 近荃灣千色匯I Chung On Street, near KOLOUR I | 眾安街, 荃灣千色匯I | Chung On Street, KOLOUR Tsuen Wan I |
| `minibus:20002563` | 102, 102B, 102S, 11, 113, 11M | 重華路, 近厚德邨TKO Gateway CHUNG WA ROAD, near TKO Gateway, HAU TAK ESTATE | 重華路, 厚德邨 TKO Gateway | Chung Wa Road, TKO Gateway, Hau Tak Estate |
| `minibus:20004529` | 501A, 501C, 56C | 聯發街,燈柱EA8498外 Luen Fat Street (Lamp Post EA8498) | 聯發街, 聯和墟 | Luen Fat Street, Luen Wo Hui |
| `minibus:20007310` | 27A, 27B, 28S | 科進路停車灣近DC2431燈柱 Fo Chun Road lay-by near Lamp Post DE2431 | 科進路, 逸瓏灣 | Fo Chun Road, Mayfair by the Sea |
| `minibus:20007692` | 621 | 洪水橋大街近燈柱FA4208 Hung Shui Kiu Main Street near L/F FA4208 | 洪水橋大街 | Hung Shui Kiu Main Street |
| `minibus:20011242` | 5 | 深水灣道, 近Rockybank Deep Water Bay Road, near Rockybank | 深水灣道, Rockybank | Deep Water Bay Road, Rockybank |
| `minibus:20011261` | 5 | 深水灣道, 近Lynx Hill Deep Water Bay Road, near Lynx Hill | 深水灣道, Lynx Hill | Deep Water Bay Road, Lynx Hill |
| `minibus:20012318` | 44, 44A, 44M | 長義街, 近D2 Place Cheung Yee Street near D2 Place | 長義街, D2 Place | Cheung Yee Street, D2 Place |
| `minibus:20012814` | 114A | 至善街, 近Savannah 雍明苑澤明閣 CHI SHIN STREET, near Savannah  Yung Ming Court Chak Ming House | 至善街, Savannah / 雍明苑 | Chi Shin Street, Savannah / Yung Ming Court |
| `minibus:20012817` | 114A | 唐俊街, 近Monterey TONG CHUN STREET, near Monterey Place | 唐俊街, Monterey Place | Tong Chun Street, Monterey Place |
| `minibus:20012838` | 114B | 唐賢街, 近天晉3A TONG YIN STREET, near The Wings IIIA | 唐賢街, 天晉IIIA | Tong Yin Street, The Wings IIIA |
| `minibus:20012841` | 114B | 唐賢街, 近Capri Tower 8 TONG YIN STREET, near Capri Tower 8 | 唐賢街, Capri 第8座 | Tong Yin Street, Capri Tower 8 |
| `minibus:20012964` | 3, 3A, 45A, 45S | 干德道, 近The Icon Conduit Road, near The Icon | 干德道, The Icon | Conduit Road, The Icon |
| `minibus:20013038` | 63S, 812 | 顯徑街, 近顯田羅氏宗祠 HIN KENG STREET, near 羅氏宗祠, HIN TIN | 顯徑街, 顯田村 | Hin Keng Street, Hin Tin Village |
| `minibus:20013703` | 32, 32A, 33 | 基利路,近南豐新邨第５座 GREIG ROAD, near Nam Fung Sun Chuen Block 5 | 基利路40號, 南豐新邨第5座 | 40 Greig Road, Nam Fung Sun Chuen Block 5 |
| `minibus:20017331` | 505, 65M, 67A | 安明街, 近碩門邨健碩樓 On Ming Street, Near Kin Shek House, Shek Mun Estate | 港鐵石門站 | Shek Mun Station |
| `minibus:20007465` | 65A, 65M, 806B, 806M | 安明街, 石門站外 On Ming Street, outside Shek Mun Station | 港鐵石門站 | Shek Mun Station |
| `minibus:20013744` | 32 | 筲箕灣道,近興祥大樓 SHAU KEI WAN ROAD, near Hing Cheong Building | 太祥街, 翠湖台 | Tai Cheung Street, Tsui Woo Terrace |
| `minibus:20013745` | 32 | 筲箕灣道,近Island Residence SHAU KEI WAN ROAD, near Island Residence | 筲箕灣道, 海晏街 | Shau Kei Wan Road, Hoi An Street |
| `minibus:20013839` | 22A, 90A | 海濱道, One Bay East對面 Hoi Bun Road, Opposite One Bay East | 海濱道, One Bay East對面 | Hoi Bun Road, Opposite One Bay East |
| `minibus:20013842` | 22A, 90A, 90B | 海濱道, 近One Bay East Hoi Bun Road, Near One Bay East | 海濱道, One Bay East | Hoi Bun Road, One Bay East |
| `minibus:20013843` | 22A | 海濱道123號, 香港綠景NEO 123 Hoi Bun Road, outside Hong Kong LVGEM NEO | 海濱道123號, 綠景NEO | 123 Hoi Bun Road, LVGEM NEO |
| `minibus:20013967` | 72, 73 | 歌和老街, 近畢架山峰Mount Beacon Tower 1 CORNWALL STREET, near Mount Beacon Tower 1 | 歌和老街, 畢架山峰第1座 | Cornwall Street, Mount Beacon Tower 1 |
| `minibus:20014251` | 63S | 顯徑街, 近下徑口德安苑 HIN KENG STREET, near 德安苑, HA KENG HAU | 顯徑街, 下徑口村 | Hin Keng Street, Ha Keng Hau Village |
| `minibus:20014518` | 2 | 梅道, 近Gladdon MAY ROAD, near Gladdon | 梅道, Gladdon | May Road, Gladdon |
| `minibus:20014520` | 2 | 梅道, 近Gladdon May Road, near Gladdon | 梅道, Gladdon | May Road, Gladdon |
| `minibus:20014543` | 3, 3A | 干德道, 近Conduit 18 Conduit Road, near Conduit 18 | 干德道, Conduit 18 | Conduit Road, Conduit 18 |
| `minibus:20014860` | 10, 10P, 31, N31 | 駱克道, 近COMO COMO LOCKHART ROAD, near COMO COMO | 駱克道, COMO COMO | Lockhart Road, COMO COMO |
| `minibus:20014866` | 10, 31, N31 | 軒尼詩道, 近The Hennessy HENNESSY ROAD, near The Hennessy | 軒尼詩道, The Hennessy | Hennessy Road, The Hennessy |
| `minibus:20014872` | 10, 10P | 碧荔道, 近Bisney Cove BISNEY ROAD, near Bisney Cove | 碧荔道, Bisney Cove | Bisney Road, Bisney Cove |
| `minibus:20014882` | 10 | 軒尼詩道, 近One Hennessy HENNESSY ROAD, near One Hennessy | 軒尼詩道, One Hennessy | Hennessy Road, One Hennessy |
| `minibus:20014889` | 10P, 31, 31X, N31 | 軒尼詩道, 近One Hennessy HENNESSY ROAD, near One Hennessy | 軒尼詩道, One Hennessy | Hennessy Road, One Hennessy |
| `minibus:20015622` | 116 | 唐明街TKO Spot外的巴士停車灣 Bus lay-by on Tong Ming Street outside TKO Spot | 唐明街, TKO Spot | Tong Ming Street, TKO Spot |
| `minibus:20015871` | 27A | 科進路西行海日灣一期外停車灣近GE 3106燈柱 Fo Chun Road westbound lay-by near L/P GE 3106 outside The Horizon I | 科進路, 海日灣一期 | Fo Chun Road, The Horizon Phase 1 |
| `minibus:20015872` | 27A | 科進路西行雲匯外停車灣近DE 2448燈柱 Fo Chun Road westbound lay-by near L/P DE 2448 outside St. Martin | 科進路, 雲滙 | Fo Chun Road, St. Martin |
| `minibus:20015873` | 27A | 創新路南行巴士停車灣近CE2135燈柱 Chong San Road southbound bus lay-by near L/P CE 2135 | 創新路, 雲滙 | Chong San Road, St. Martin |
| `minibus:20015874` | 27A, 27B | 創新路南行巴士停車灣近BE2989燈柱 Chong San Road southbound bus lay-by near L/P BE 2989 | 創新路, 海日灣II | Chong San Road, Centra Horizon |
| `minibus:20015875` | 27A | 科研路東行近BE3114燈柱 Fo Yin Road eastbound near L/P BE3114 | 科研路, 逸瓏灣8 | Fo Yin Road, Mayfair by the Sea 8 |
| `minibus:20015876` | 27A | 科研路東行近GE2327燈柱 Fo Yin Road eastbound near L/P GE2327 | 科研路, 朗濤 | Fo Yin Road, Ontolo |
| `minibus:20015878` | 27A | 科學園路南行近A AE1858號燈柱 Science Park Road southbound near L/P A AE1858 | 科學園路, 香港生物科技研究院 | Science Park Road, HK Institute of Biotechnology |
| `minibus:20015881` | 27A | 科學園路北行近B AE1859號燈柱 Science Park Road northbound near L/P B AE1859 | 科學園路, 香港生物科技研究院 | Science Park Road, HK Institute of Biotechnology |
| `minibus:20015883` | 27A | 創新路北行巴士停車灣近BE2989燈柱 Chong San Road northbound bus lay-by near L/P BE 2989 | 創新路, 雲滙 | Chong San Road, St. Martin |
| `minibus:20015885` | 27A | 科進路東行逸瓏灣外停車灣近DE 2446B燈柱 Fo Chun Road eastbound lay-by near L/P DE 2446B outside Mayfair By the Sea | 科進路, 逸瓏灣 | Fo Chun Road, Mayfair by the Sea |
| `minibus:20015886` | 27A | 科進路西行海日灣一期外停車灣近GE 3106燈柱 Fo Chun Road westbound lay-by near L/P GE 3106 outside The Horizon I | 科進路, 海日灣一期 | Fo Chun Road, The Horizon Phase 1 |
| `minibus:20015887` | 27A | 創新路南行巴士停車灣近BE 3012號燈柱 Chong San Road southbound bus lay-by near L/P BE 3012 | 創新路, 科學園第一期 | Chong San Road, Science Park Phase 1 |
| `minibus:20015889` | 27A | 創新路北行巴士停車灣近BE 3011號燈柱 Chong San Road northbound bus lay-by near L/P BE 3011 | 創新路, 科學園第一期 | Chong San Road, Science Park Phase 1 |
| `minibus:20015890` | 27A | 創新路北行巴士停車灣近BE 3002號燈柱 Chong San Road northbound bus lay-by near L/P BE 3002 | 創新路, 科學園第三期 | Chong San Road, Science Park Phase 3 |
| `minibus:20015907` | 68 | 企業廣場第五期MegaBox MegaBox, Enterprise Square Five | 企業廣場五期, MegaBox | Enterprise Square Five, MegaBox |
| `minibus:20015938` | 89, 89A | 楊屋道, 近Jumbo iAdvantage Yeung Uk Road, Near Jumbo iAdvantage | 楊屋道, Jumbo iAdvantage | Yeung Uk Road, Jumbo iAdvantage |
| `minibus:20016675` | 74 | 福順街, 近盛屋村廣陵堂 Fuk Shun Street, Near 廣陵堂, Shing Uk Tsuen | 福順街, 盛屋村廣陵堂 | Fuk Shun Street, Kwong Ling Tong, Shing Uk Tsuen |
| `minibus:20016756` | 611B | 鈞樂里, 近尚豪庭One Regent Place House 1 Kwan Lok Lane, Near One Regent Place House 1 | 鈞樂里, 尚豪庭 | Kwan Lok Lane, One Regent Place |
| `minibus:20016763` | 611P | 寶業街, 近鈞樂新邨C1 Po Yip Street, Near Kwan Lok Sun Chuen C1 | 寶業街, 鈞樂新邨 | Po Yip Street, Kwan Lok Sun Chuen |
| `minibus:20016820` | 36, 36A | 青山公路－潭尾段, 近悅富豪苑Merry Garden House 1 Castle Peak Road - Tam Mi, Near Merry Garden House 1 | 青山公路－潭尾段, 悅富豪苑 | Castle Peak Road (Tam Mi), Merry Garden |
| `minibus:20016824` | 36, 36A | 青山公路－潭尾段, 近Park Yoho Castle Peak Road - Tam Mi, Near Park Yoho | 青山公路－潭尾段, Park Yoho | Castle Peak Road (Tam Mi), Park Yoho |
| `minibus:20016829` | 37, 38 | 青山公路－潭尾段, 近Park Yoho Castle Peak Road - Tam Mi, Near Park Yoho | 青山公路－潭尾段, Park Yoho | Castle Peak Road (Tam Mi), Park Yoho |
| `minibus:20016832` | 37, 38 | 青山公路－潭尾段, 近悅富豪苑Merry Garden House 1 Castle Peak Road - Tam Mi, Near Merry Garden House 1 | 青山公路－潭尾段, 悅富豪苑 | Castle Peak Road (Tam Mi), Merry Garden |
| `minibus:20016848` | 37, 38 | 新潭路, 近Park Yoho Venezia San Tam Road, Near Park Yoho Venezia | 新潭路, Park Yoho Venezia | San Tam Road, Park Yoho Venezia |
| `minibus:20016895` | 602 | 江大路, 近Kam Kwong Nepali Christian Church Kong Tai Road, Near Kam Kwong Nepali Christian Church | 江大路, 大江埔 | Kong Tai Road, Tai Kong Po |
| `minibus:20016897` | 602 | 江大路, 近Kam Kwong Nepali Christian Church Kong Tai Road, Near Kam Kwong Nepali Christian Church | 江大路, 大江埔 | Kong Tai Road, Tai Kong Po |
| `minibus:20017027` | 48S | 湖翠路, 近蝴蝶邨民政事務總署蝴蝶灣社區中心 Wu Chui Road, Near 民政事務總署蝴蝶灣社區中心, Butterfly Estate | 湖翠路, 蝴蝶灣社區中心 | Wu Chui Road, Butterfly Bay Community Centre |
| `minibus:20017230` | 4A | 康健路, 近萬宜漁村明發樓 Hong Kin Road, Near 明發樓, Man Yee Fishermen Estate | 康健路, 萬宜漁村明發樓 | Hong Kin Road, Ming Fat House, Man Yee Fishermen Estate |
| `minibus:20017952` | 20S | 馬窩路北行新峰花園二期對面(燈柱編號 EA7771前) Ma Wo Road North Bound, opposite to Classical Garden Phase 2 (Lamppost EA7771 Front) | 馬窩路, 新峰花園二期對面 | Ma Wo Road, Opposite Classical Garden Phase 2 |
| `minibus:20019766` | 83B | 坪石一樓公共運輸交匯處 1/F Ping Shek Public Transport Interchange | 坪石公共運輸交匯處 (一樓) | Ping Shek Public Transport Interchange (1/F) |
| `minibus:20020333` | 48 | Mega Box 內避車處 The layby inside Mega Box | MegaBox | MegaBox |
| `minibus:20020527` | 78 | 東匯路, 近燈柱編號AD7102 Tung Wui Road, near Lamp Post No. AD7102 | 東匯路, 沙田坑 | Tung Wui Road, Sha Tin Hang |
| `minibus:20021384` | 88, 88A | 彩虹道東行線盛景工業大廈對面(近燈柱AA6798) Choi Hung Road eastbound opposite to Shing King Industrial Building (near L/P AA6798) | 彩虹道, 盛景工業大廈對面 | Choi Hung Road, Opposite Shing King Industrial Building |
| `minibus:20021713` | 86 | 承豐道, 近Miami Quay I Shing Fung Road, near Miami Quay I | 承豐道, Miami Quay I | Shing Fung Road, Miami Quay I |
| `minibus:20022108` | 52B | 沙頭角公路–龍躍頭段近燈柱CD1667號(逸峯對面) Sha Tau Kok Road – Lung Yeuk Tau near L/P CD1667 (opposite Green Code) | 沙頭角公路－龍躍頭段, 逸峯對面 | Sha Tau Kok Road (Lung Yeuk Tau), Opposite Green Code |
| `minibus:20022741` | 88 | 沐和街東行線停車灣(近電燈柱DF4948) Muk Wo Street westbound near Lamp Post DF4948 | 沐和街, 啟悅苑 | Muk Wo Street, Kai Yuet Court |
| `minibus:20022900` | 40, 40A | 興貴街NOVO WALK外 Hing Kwai Street outside NOVO WALK | 興貴街, NOVO WALK | Hing Kwai Street, NOVO WALK |
| `minibus:20023131` | 24S | 東源街, 近親海駅II Tung Yuen Street, Near The Coast Line II | 東源街, 親海駅II | Tung Yuen Street, The Coast Line II |
| `minibus:20023135` | 24S | 東源街, 近親海駅I Tung Yuen Street, Near The Coast Line I | 東源街, 親海駅I | Tung Yuen Street, The Coast Line I |
| `minibus:20023136` | 24S | 東源街, 近親海駅II Tung Yuen Street, Near The Coast Line II | 東源街, 親海駅II | Tung Yuen Street, The Coast Line II |
| `minibus:20023430` | 40A | 欣寶路, NOVO LAND外 Yan Po Road, outside NOVO LAND | 欣寶路, NOVO LAND | Yan Po Road, NOVO LAND |
| `minibus:20023431` | 40A | 欣寶路, NOVO LAND對面 Yan Po Road, opposite to NOVO LAND | 欣寶路, NOVO LAND對面 | Yan Po Road, Opposite NOVO LAND |
| `minibus:20018742` | 32, 32A | 基利路,近南豐新邨第 3 座 GREIG ROAD, near Nam Fung Sun Chuen Block 3 | 基利路36號, 南豐新邨第3座 | 36 Greig Road, Nam Fung Sun Chuen Block 3 |
| `minibus:20018743` | 32, 32A | 英皇道,近仁孚工業大廈 KING'S ROAD, near Zung Fu Industrial Building | 英皇道, 康山 | King's Road, Kornhill |
| `minibus:20001572` | 803, 804, 812 | 車公廟路, 五育中學外 Che Kung Miu Road, outside Ng Yuk Secondary School | 車公廟路, 新翠邨 | Che Kung Miu Road, Sun Chui Estate |
| `minibus:20007863` | 89A, 89B | 安茵街南行近的士站 On Yan Street, near taxi stand (near Lamp Post No. GF2596) | 安茵街, 的士站 | On Yan Street, Taxi Stand |
| `minibus:20015087` | 76B | 曉光街曉麗苑對面近燈柱 AB3148 Hiu Kwong Street opposite Hiu Lai Court near L/P AB3148 | 曉光街, 曉麗苑對面 | Hiu Kwong Street, Opposite Hiu Lai Court |
| `minibus:20020169` | 87 | 碧雲道南行近燈柱編號 AA 0454 Pik Wan Road southbound near Lamp Post No. AA 0454 | 碧雲道, 高俊苑 | Pik Wan Road, Ko Chun Court |
| `minibus:20020171` | 76A | 連德道興田邨外近燈柱 AA6591 Lin Tak Road outside Hing Tin Estate near L/P AA6591 | 連德道, 興田邨 | Lin Tak Road, Hing Tin Estate |
| `minibus:20020174` | 76A | 秀雅道近燈柱 AF0631 Sau Nga Road near L/P AF0631 | 秀雅道, 秀雅道遊樂場 | Sau Nga Road, Sau Nga Road Playground |
| `minibus:20020175` | 76A | 連德道康華苑對面近燈柱 AA6583 Lin Tak Road opposite Hong Wah Court near L/P AA6583 | 連德道, 康華苑對面 | Lin Tak Road, Opposite Hong Wah Court |
| `minibus:20020179` | 76B | 啟田道基孝中學外近燈柱 AB0241 Kai Tin Road outside SKH Kei Hau Secondary School near L/P AB0241 | 啟田道, 基孝中學 | Kai Tin Road, SKH Kei Hau Secondary School |
| `minibus:20013725` | 41M | 達之路, 近禮賢會堂 TAT CHEE AVENUE, near 禮賢會堂 | 達之路, 禮賢會堂 | Tat Chee Avenue, Rhenish Church |
| `minibus:20013838` | 22A, 68, 90B | 海濱道, 香港綠景NEO對面 Hoi Bun Road, Opposite to Hong Kong LVGEM NEO | 海濱道, 綠景NEO對面 | Hoi Bun Road, Opposite LVGEM NEO |
| `minibus:20015411` | 36, 36A, 37, 38, 75, 76 | 青山公路－潭尾段, 近元朗菜聯聯誼會有限公司天光墟蔬菜批發市場 Castle Peak Road - Tam Mi, near 元朗菜聯聯誼會有限公司天光墟蔬菜批發市場 | 青山公路－潭尾段, 元朗蔬菜批發市場 | Castle Peak Road (Tam Mi), Yuen Long Wholesale Vegetable Market |
| `minibus:20015412` | 36, 37, 38, 75, 76 | 青山公路－潭尾段, 近金翠軒 Castle Peak Road - Tam Mi, near 金翠軒 | 青山公路－潭尾段, 金翠軒 | Castle Peak Road (Tam Mi), Kam Chui Hin |
| `minibus:20015423` | 75, 76 | 青山公路－新田段, 近文天祥公園 Castle Peak Road - San Tin, near 文天祥公園 | 青山公路－新田段, 文天祥公園 | Castle Peak Road (San Tin), Man Tin Cheung Park |
| `minibus:20015425` | 75, 76 | 新潭路, 近宏園 San Tam Road, near 宏園 | 新潭路, 宏園 | San Tam Road, Wang Yuen |
| `minibus:20015452` | 618, 618B | 屏廈路, 近榮江園 Ping Ha Road, near 榮江園 | 屏廈路, 榮江園 | Ping Ha Road, Wing Kong Yuen |
| `minibus:20016442` | 23B, 23C | 茶果嶺道, 近海珠樓 Cha Kwo Ling Road, Near 海珠樓 | 茶果嶺道, 海珠樓 | Cha Kwo Ling Road, Hoi Chu Building |
| `minibus:20016466` | 23B, 23C, 90A | 茶果嶺道, 近茶果嶺鄉公所 Cha Kwo Ling Road, Near 茶果嶺鄉公所 | 茶果嶺道, 茶果嶺鄉公所 | Cha Kwo Ling Road, Cha Kwo Ling Rural Committee |
| `minibus:20016804` | 36, 36A | 新潭路, 近金翠軒 San Tam Road, Near 金翠軒 | 新潭路, 金翠軒 | San Tam Road, Kam Chui Hin |
| `minibus:20016822` | 36, 36A | 青山公路－潭尾段, 近金翠軒 Castle Peak Road - Tam Mi, Near 金翠軒 | 青山公路－潭尾段, 金翠軒 | Castle Peak Road (Tam Mi), Kam Chui Hin |
| `minibus:20016846` | 37, 38 | 新潭路, 近金翠軒 San Tam Road, Near 金翠軒 | 新潭路, 金翠軒 | San Tam Road, Kam Chui Hin |
| `minibus:20016861` | 38 | 竹攸路, 近康泰護老院 Chuk Yau Road, Near 康泰護老院 | 竹攸路, 康泰護老院 | Chuk Yau Road, Hong Tai Elderly Home |
| `minibus:20016862` | 38 | 竹攸路, 近香港政府環境保護署牛潭尾堆肥廠 Chuk Yau Road, Near 香港政府環境保護署牛潭尾堆肥廠 | 竹攸路, 牛潭尾堆肥廠 | Chuk Yau Road, Ngau Tam Mei Composting Plant |
| `minibus:20016866` | 601 | 未命名通道, 近水頭泝流園 Unnamed Access Road, Near 泝流園, Shui Tau | 水頭, 泝流園 | Shui Tau, So Lau Yuen |
| `minibus:20016902` | 603 | 逢吉鄉路, 近妙覺園 Fung Kat Heung Road, Near 妙覺園 | 逢吉鄉路, 妙覺園 | Fung Kat Heung Road, Miu Kok Yuen |
| `minibus:20017226` | 3A | 南山新村路, 近南山村公所 Nam Shan San Tsuen Road, Near 南山村公所 | 南山新村路, 南山村公所 | Nam Shan San Tsuen Road, Nam Shan Village Office |
| `minibus:20000049` | 69X | 摩理臣山道32號 32 Morrison Hill Road | 摩理臣山道, 南洋酒店 | Morrison Hill Road, South Pacific Hotel |
| `minibus:20000121` | 21A, 21M, 25 | 大坑道9號 9 Tai Hang Road | 大坑道, 光明臺 | Tai Hang Road, Illumination Terrace |
| `minibus:20000240` | 29, 35M, 39M, 4A, 4B, 4C, 5, 52, 59B, 69, N4A, N4C, N4X | 黃竹坑道49號 49 Wong Chuk Hang Road | 黃竹坑道, 得力工業大廈 | Wong Chuk Hang Road, Derrick Industrial Building |
| `minibus:20003132` | 28M, 79K | 新填地街437號 437 Reclamation Street | 新填地街437號 | 437 Reclamation Street |
| `minibus:20003354` | 21M | 大坑道27號 27 Tai Hang Road | 大坑道, 昍逵閣 | Tai Hang Road, Morengo Court |
| `minibus:20005085` | 69 | 英皇道943-947號 943-947 King's Road | 港鐵鰂魚涌站 | Quarry Bay Station |
| `minibus:20005089` | 69 | 英皇道1018-1024號 1018-1024 King's Road | 英皇道, 海山樓 | King's Road, Montane Mansion |
| `minibus:20007225` | 12B | 西洋菜南街152號 152 Sai Yeung Choi Street South | 港鐵旺角站 | Mong Kok Station |
| `minibus:20008856` | 806B, 806C, 806X | 廣福道71號 71 Kwong Fuk Road | 廣福道, 寶鄉街 | Kwong Fuk Road, Po Heung Street |
| `minibus:20009073` | 806C | 科技大道西11號 11 Science Park West Avenue | 科技大道西, 生物科技中心二座 | Science Park West Avenue, Biotech Centre 2 |
| `minibus:20014653` | 105 | 馬頭圍道232號 232 Ma Tau Wai Road | 馬頭圍道, 江西街 | Ma Tau Wai Road, Kiang Hsi Street |
| `minibus:20014654` | 105 | 馬頭圍道416號, 樂意居外 416 Ma Tau Wai Road | 馬頭圍道, 樂意居 | Ma Tau Wai Road, Delight Court |
| `minibus:20016716` | 90A | 海濱道163號 163 Hoi Bun Road | 海濱道163號 | 163 Hoi Bun Road |
| `minibus:20018485` | 31 | 唐人新村路134號 / 廣記商店 134 Tong Yan San Tsuen Road / Kwong Kee Shop | 唐人新村路134號, 廣記商店 | 134 Tong Yan San Tsuen Road, Kwong Kee Shop |
| `minibus:20018514` | 31, 31A | 唐人新村路127號 / 廣記商店 Tong Yan San Tsuen Road / Kwong Kee Shop | 唐人新村路127號, 廣記商店 | 127 Tong Yan San Tsuen Road, Kwong Kee Shop |
| `minibus:20020359` | 35M | 皇后大道東271號, 近循道衛理聯合教會 271 Queen's Road East, near Methodist Church | 皇后大道東271號, 循道衛理聯合教會 | 271 Queen's Road East, Methodist Church |
| `minibus:20020958` | 8 | 堅道144號 144 Caine Road | 堅道, 樓梯街 | Caine Road, Ladder Street |
| `minibus:20020959` | 8 | 堅道119-125號 119-125 Caine Road | 堅道, 城皇街 | Caine Road, Shing Wong Street |
| `minibus:20021583` | 508 | 新豐路97-103號近石湖墟郵政局 97-103 San Fung Avenue near Shek Wu Hui Post Office | 新豐路97-103號, 石湖墟郵政局 | 97-103 San Fung Avenue, Shek Wu Hui Post Office |
| `minibus:20003238` | 33 | 稔灣路, 近未命名通道 Nim Wan Road, near UNNAMED ACCESS ROAD | 稔灣路 | Nim Wan Road |
| `minibus:20007262` | 34A | 未命名通道,近金莎花園 Unnamed Access Road, near Windsor Villa | 金莎花園 | Windsor Villa |
| `minibus:20013060` | 67K, 813A | 未命名通道, 近沙田醫院賽馬會耆智園 Unnamed Access Road, Near Jockey Club Centre For Positive Ageing, Shatin Hospital | 沙田醫院賽馬會耆智園 | Jockey Club Centre for Positive Ageing, Shatin Hospital |
| `minibus:20014798` | 87A, 87M | 未命名通道,　近　二號貨櫃碼頭 UNNAMED ACCESS ROAD, near CONTAINER TERMINAL 2 | 二號貨櫃碼頭 | Container Terminal 2 |
| `minibus:20015420` | 75 | 未命名通道, 近落馬洲站 UNNAMED ACCESS ROAD, near Lok Ma Chau Station | 港鐵落馬洲站 | Lok Ma Chau Station |
| `minibus:20015674` | 810A | 未命名通道, 近利安邨利榮樓 Unnamed Access Road, Near Lee Wing House, Lee On Estate | 利安邨利榮樓 | Lee Wing House, Lee On Estate |
| `minibus:20016666` | 73, 73A | 未命名通道, 近塘頭埔村 Unnamed Access Road, Near Tong Tau Po Tsuen | 塘頭埔村 | Tong Tau Po Tsuen |
| `minibus:20016667` | 73, 73A | 未命名通道, 近建造業機械技術訓練中心 Unnamed Access Road, Near Construction Machinery Technical Training Center | 建造業機械技術訓練中心 | Construction Machinery Technical Training Centre |
| `minibus:20016669` | 73, 73A | 未命名通道, 近建造業機械技術訓練中心 Unnamed Access Road, Near Construction Machinery Technical Training Center | 建造業機械技術訓練中心 | Construction Machinery Technical Training Centre |
| `minibus:20016670` | 73, 73A | 未命名通道, 近塘頭埔村 Unnamed Access Road, Near Tong Tau Po Tsuen | 塘頭埔村 | Tong Tau Po Tsuen |
| `minibus:20016811` | 36 | 未命名通道, 近文苑村 Unnamed Access Road, Near Man Yuen Chuen | 文苑村 | Man Yuen Chuen |
| `minibus:20016812` | 36 | 未命名通道, 近神樂院牛奶廠有限公司 Unnamed Access Road, Near Trappist Dairy Ltd | 神樂院牛奶廠 | Trappist Dairy |
| `minibus:20016814` | 36 | 未命名通道, 近錦綉花園 Unnamed Access Road, Near Fairview Park | 錦綉花園 | Fairview Park |
| `minibus:20016815` | 36 | 未命名通道, 近港澳信義會黃陳淑英紀念學校 Unnamed Access Road, Near Hong Kong And Macau Lutheran Church Wong Chan Sook Ying Memorial School | 黃陳淑英紀念學校 | HKMLC Wong Chan Sook Ying Memorial School |
| `minibus:20016863` | 602C | 未命名通道, 近爾巒 Unnamed Access Road, Near Riva | 爾巒 | Riva |
| `minibus:20016865` | 601, 601B | 未命名通道, 近錦慶圍 Unnamed Access Road, Near Kam Hing Wai | 錦慶圍 | Kam Hing Wai |
| `minibus:20016867` | 601, 601B | 未命名通道, 近水頭 Unnamed Access Road, Near Shui Tau | 水頭村 | Shui Tau Tsuen |
| `minibus:20016869` | 601, 601B | 未命名通道, 近錦田市兒童遊樂場 Unnamed Access Road, Near Kam Tin Shi Children'S Playground | 錦田市兒童遊樂場 | Kam Tin Shi Children's Playground |
| `minibus:20016877` | 601B | 未命名通道, 近錦慶圍 Unnamed Access Road, Near Kam Hing Wai | 錦慶圍 | Kam Hing Wai |
| `minibus:20016909` | 605 | 未命名通道, 近麒麟村遊樂場 Unnamed Access Road, Near Ki Lun Tsuen Playground | 麒麟村遊樂場 | Ki Lun Tsuen Playground |
| `minibus:20016910` | 605 | 未命名通道, 近新田軍營 Unnamed Access Road, Near San Tin Barracks | 新田軍營 | San Tin Barracks |
| `minibus:20016913` | 605 | 未命名通道, 近新田軍營 Unnamed Access Road, Near San Tin Barracks | 新田軍營 | San Tin Barracks |
| `minibus:20016914` | 605 | 未命名通道, 近麒麟村遊樂場 Unnamed Access Road, Near Ki Lun Tsuen Playground | 麒麟村遊樂場 | Ki Lun Tsuen Playground |
| `minibus:20002190` | 501S | 牛頭角道,近牛頭角上邨商場 NGAU TAU KOK ROAD, UPPER NGAU TAU KOK ESTATE | 牛頭角道, 牛頭角上邨商場 | Ngau Tau Kok Road, Upper Ngau Tau Kok Shopping Centre |
| `minibus:20012805` | 88, 88B | 葵芳站 KWAI FONG STATION | 港鐵葵芳站 | Kwai Fong Station |
| `minibus:20013797` | 46, 46X | 富泰邨服務設施大樓 FU TAI ESTATE | 富泰邨服務設施大樓 | Fu Tai Estate Ancillary Facilities Block |
| `minibus:20013807` | 46, 46X | 富泰邨服務設施大樓 FU TAI ESTATE | 富泰邨服務設施大樓 | Fu Tai Estate Ancillary Facilities Block |
| `minibus:20014617` | 52K | 軍地(北) KWAN TEI (NORTH) | 軍地(北) | Kwan Tei (North) |
| `minibus:20014819` | 87M | 四號貨櫃碼頭 CONTAINER TERMINAL 4 | 四號貨櫃碼頭 | Container Terminal 4 |
| `minibus:20015842` | 27A, 27B | 科研路, 近朗濤 Fo Yin Road, near Ontolo | 科研路, 朗濤 | Fo Yin Road, Ontolo |
| `minibus:20007049` | 27A, 27B, 29, 806A, 806B, 806M | 創新路, 近科學園第三期 Chong San Road, near Science Park Phase 3 | 創新路, 科學園第三期 | Chong San Road, Science Park Phase 3 |
| `minibus:20002415` | 27, 27A, 29, 806A, 806B, 806M | 科學園路, 水上活動中心外 Science Park Road, outside Water Sports Centre | 科學園路, 水上活動中心 | Science Park Road, Water Sports Centre |
| `minibus:20000066` | 24A, 24M | 德立街, 近港鐵站入口 Drake Street, near MTR exit | 港鐵金鐘站 | Admiralty Station |
| `minibus:20000749` | 30A | 運動場道近太子港鐵站D出口 Playing Field Road near Prince Edward MTR Station Exit D | 港鐵太子站 | Prince Edward Station |
| `minibus:20000815` | 56, 62S, 90B | 牛頭角道, 牛頭角港鐵站外 Ngau Tau Kok Road, outside Ngau Tau Kok Station | 港鐵牛頭角站 | Ngau Tau Kok Station |
| `minibus:20001174` | 107, 10M, 115, 15M, 17A, 17M | 貿業路, 寶琳港鐵站外 Po Lam Station | 港鐵寶琳站 | Po Lam Station |
| `minibus:20004143` | 75, 75X | 東京街近長沙灣港鐵站A1出口 Tonkin Street near Cheung Sha Wan MTR Station Exit A1 | 港鐵長沙灣站 | Cheung Sha Wan Station |
| `minibus:20008380` | 43M | 砵蘭街近油麻地港鐵站 Portland Street near Yau Ma Tei MTR Station | 港鐵油麻地站 | Yau Ma Tei Station |
| `minibus:20012089` | 59, 59M | 福塘道, 港鐵站 Fuk Tong Road, MTR Station | 港鐵觀塘站 | Kwun Tong Station |
| `minibus:20022772` | 88 | 黃大仙港鐵站 東頭邨道近龍慧樓 Wong Tai Sin MTR station, TUNG TAU TSUEN ROAD, nesr Lung Wai House | 港鐵黃大仙站 | Wong Tai Sin Station |
