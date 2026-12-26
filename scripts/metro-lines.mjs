/**
 * 地圖要畫的捷運路線設定，給 build-metro.mjs 用。加城市、加路線改這裡。
 *
 * 每個城市：box 是範圍 [南, 西, 北, 東]，要和 src/data/metro/index.ts 一樣；showZh 是站名顯示中文（韓文看不懂），原文照樣認得
 * 每條線：
 *   code     路線代號，同一個城市不能重複
 *   name     畫面上的名稱（台灣習慣的寫法）
 *   aliases  行程裡可能寫的其他名稱（漢字寫法不同會自動當成一樣，不用列）
 *   color    官方路線色
 *   osm      軌道在 OpenStreetMap 的名稱（正規表示式）
 *   ref      車站編號（正規表示式），例如 G01；用來挑出這條線的車站
 *   tracks   每條路徑經過的車站（OSM 的站名），至少起點和終點。有支線就多寫一條，從共用的那頭寫到支線終點
 *   loop     環狀線：tracks 第一條的起點和終點是同一站，中間要多寫幾站，才知道往哪邊繞
 *   count    應該有幾站，產生時會核對
 *   skip     別家路線的車站剛好貼著軌道，要排除的
 *   names    車站編號不齊時，直接列出站名
 */
const line = (code, name, aliases, color, osm, ref, tracks, extra = {}) => ({ code, name, aliases, color, osm, ref, tracks, ...extra })
const t = (s) => s.split(' ')

/** OSM 沒有中文名、或名稱不清楚的常去車站 */
export const ZH_NAMES = {
  이태원: '梨泰院', 압구정: '狎鷗亭', 신사: '新沙', 고속터미널: '高速巴士客運站', 어린이대공원: '兒童大公園', 봉은사: '奉恩寺', 청량리: '清涼里', 서울역: '首爾站',
  동대입구: '東國大學', 독립문: '獨立門', 서대문: '西大門', 청담: '清潭', 논현: '論峴', 언주: '彥州', 선정릉: '宣靖陵', 삼성중앙: '三成中央', 회기: '回基', 대공원: '大公園', 천호: '千戶', 강동: '江東'
}

export const CITIES = {
  tokyo: {
    box: [35.5, 139.5, 35.86, 140.0],
    lines: [
      line('JY', '山手線', ['Yamanote'], '#80C241', /^(JR)?山手線|Yamanote|^東海道本線$|^東北本線$/, /^JY\d/, [t('東京 品川 渋谷 新宿 池袋 日暮里 上野 東京')], { count: 30,
        loop: true,
        names: t('東京 有楽町 新橋 浜松町 田町 高輪ゲートウェイ 品川 大崎 五反田 目黒 恵比寿 渋谷 原宿 代々木 新宿 新大久保 高田馬場 目白 池袋 大塚 巣鴨 駒込 田端 西日暮里 日暮里 鶯谷 上野 御徒町 秋葉原 神田')
      }),
      line('G', '銀座線', ['Ginza Line'], '#FF9500', /銀座線|Ginza Line/, /^G\d/, [t('渋谷 浅草')], { count: 19 }),
      line('M', '丸之內線', ['Marunouchi Line'], '#F62E36', /丸ノ内線|Marunouchi/, /^Mb?\d/, [t('荻窪 中野坂上 池袋'), t('方南町 中野坂上 池袋')], { count: 28, skip: t('向原') }),
      line('H', '日比谷線', ['Hibiya Line'], '#B5B5AC', /日比谷線|Hibiya/, /^H\d/, [t('中目黒 北千住')], { count: 22 }),
      line('T', '東西線', ['Tozai Line'], '#009BBF', /東京メトロ東西線|Tozai/, /^T\d/, [t('中野 西船橋')], { count: 23 }),
      line('C', '千代田線', ['Chiyoda Line'], '#00BB85', /千代田線|Chiyoda/, /^C\d/, [t('代々木上原 綾瀬 北綾瀬')], { count: 20, skip: t('代々木八幡') }),
      line('Y', '有樂町線', ['Yurakucho Line'], '#C1A470', /東京メトロ有楽町線|Yurakucho Line/, /^Y\d/, [t('和光市 新木場')], { count: 24, skip: t('東池袋四丁目') }),
      line('Z', '半藏門線', ['Hanzomon Line'], '#8F76D6', /半蔵門線|Hanzomon/, /^Z\d/, [t('渋谷 押上')], { count: 14, skip: t('外苑前') }),
      line('N', '南北線', ['Namboku Line'], '#00AC9B', /東京メトロ南北線|Namboku/, /^N\d/, [t('目黒 赤羽岩淵')], { count: 19, skip: t('市ヶ谷駅 西ヶ原駅 王子駅前') }),
      line('F', '副都心線', ['Fukutoshin Line'], '#9C5E31', /副都心線|Fukutoshin|東京メトロ有楽町線/, /^F\d/, [t('渋谷 池袋 和光市')], { count: 16, skip: t('鬼子母神前') }),
      line('A', '淺草線', ['Asakusa Line'], '#EC6E65', /浅草線|Asakusa/, /^A\d/, [t('西馬込 押上')], { count: 20 }),
      line('I', '三田線', ['Mita Line'], '#006CB6', /三田線|Mita Line|東京メトロ南北線|Namboku/, /^I\d/, [t('目黒 西高島平')], { count: 27, skip: t('新庚申塚 二重橋前') }),
      line('S', '都營新宿線', ['都営地下鉄新宿線', 'Toei Shinjuku Line'], '#B0BF1E', /都営(地下鉄)?新宿線/, /^S\d/, [t('新宿 本八幡')], { count: 21, skip: t('新線新宿 市ケ谷') }),
      line('E', '大江戶線', ['Oedo Line'], '#B6007A', /大江戸線|Oedo/, /^E\d/, [t('都庁前 飯田橋 両国 六本木 都庁前 光が丘')], { count: 38, skip: t('新線新宿 上野広小路') }),
      line('U', '百合海鷗線', ['ゆりかもめ', '臨海線百合海鷗號', 'Yurikamome'], '#1B4F9C', /ゆりかもめ|Yurikamome/, /^U\d/, [t('新橋 豊洲')], { count: 16 }),
      line('R', '臨海線', ['りんかい線', 'Rinkai Line'], '#0091C9', /りんかい線|Rinkai/, /^R\d/, [t('新木場 大崎')], { count: 8 }),
      line('MO', '東京單軌電車', ['東京モノレール', '東京單軌', 'Tokyo Monorail'], '#E85298', /東京モノレール( |$)|Tokyo Monorail/, /^MO\d/, [t('モノレール浜松町 羽田空港第2ターミナル')], { count: 11 })
    ]
  },
  osaka: {
    box: [34.5, 135.35, 34.87, 135.66],
    lines: [
      line('JR-O', '大阪環狀線', ['JR環狀線', '環狀線', 'Osaka Loop Line'], '#E8380D', /大阪環状線|Osaka-Ring/, /^JR-O\d/, [t('大阪 京橋 鶴橋 天王寺 弁天町 大阪')], { count: 19,
        loop: true,
        names: t('大阪 天満 桜ノ宮 京橋 大阪城公園 森ノ宮 玉造 鶴橋 桃谷 寺田町 天王寺 新今宮 今宮 芦原橋 大正 弁天町 西九条 野田 福島')
      }),
      line('M', '御堂筋線', ['Midosuji Line'], '#E5171F', /御堂筋線|Midosuji|北大阪急行/, /^M\d/, [t('箕面萱野 江坂 なかもず')], { count: 25, skip: t('東梅田 我孫子') }),
      line('T', '谷町線', ['Tanimachi Line'], '#522886', /谷町線|Tanimachi/, /^T\d/, [t('大日 八尾南')], { count: 26, skip: t('天王寺駅前') }),
      line('Y', '四橋線', ['四つ橋線', '四ツ橋線', 'Yotsubashi Line'], '#0078BA', /四つ橋線|Yotsubashi/, /^Y\d/, [t('西梅田 住之江公園')], { count: 11 }),
      line('C', '中央線', ['Chuo Line'], '#019A66', /(Osaka Metro|地下鉄)中央線|Chuo Line|けいはんな線/, /^C\d/, [t('夢洲 長田')], { count: 15 }),
      line('S', '千日前線', ['Sennichimae Line'], '#E44D93', /千日前線|Sennichimae/, /^S\d/, [t('野田阪神 南巽')], { count: 14 }),
      line('K', '堺筋線', ['Sakaisuji Line'], '#814721', /堺筋線|Sakaisuji/, /^K\d/, [t('天神橋筋六丁目 天下茶屋')], { count: 10 }),
      line('N', '長堀鶴見綠地線', ['Nagahori'], '#7FA21B', /長堀鶴見緑地線|Nagahori/, /^N\d/, [t('大正 門真南')], { count: 17 }),
      line('I', '今里筋線', ['Imazatosuji Line'], '#EE7B1A', /今里筋線|Imazatosuji/, /^I\d/, [t('井高野 今里')], { count: 11 }),
      line('P', '新電車', ['ニュートラム', '南港港城線', '南港ポートタウン線', 'New Tram'], '#00A0DE', /ニュートラム|New Tram/, /^P\d/, [t('コスモスクエア 住之江公園')], { count: 10 })
    ]
  },
  kyoto: {
    box: [34.89, 135.65, 35.09, 135.85],
    lines: [
      line('K', '烏丸線', ['Karasuma Line'], '#00994F', /烏丸線|Karasuma/, /^K\d/, [t('国際会館 竹田')], { count: 15 }),
      line('T', '東西線', ['Tozai Line'], '#F04E23', /東西線|Tozai/, /^T\d/, [t('六地蔵 太秦天神川')], { count: 17 })
    ]
  },
  nagoya: {
    box: [35.05, 136.8, 35.26, 137.08],
    lines: [
      line('H', '東山線', ['Higashiyama Line'], '#F2B200', /東山線|Higashiyama/, /^H\d/, [t('高畑 藤が丘')], { count: 22 }),
      line('M', '名城線', ['Meijo Line'], '#8B4A97', /名城線|名港線|Meijo/, /^M\d/, [t('金山 栄 大曽根 本山 八事 新瑞橋 金山')], { count: 28, loop: true }),
      line('E', '名港線', ['Meiko Line'], '#B57FC0', /名港線|Meiko/, /^E\d/, [t('金山 名古屋港')], { count: 7 }),
      line('T', '鶴舞線', ['Tsurumai Line'], '#0098D8', /鶴舞線|Tsurumai/, /^T-?\d/, [t('上小田井 赤池')], { count: 20, names: t('上小田井 庄内緑地公園 庄内通 浄心 浅間町 丸の内 伏見 大須観音 上前津 鶴舞 荒畑 御器所 川名 いりなか 八事 塩釜口 植田 原 平針 赤池') }),
      line('S', '櫻通線', ['Sakuradori Line'], '#DE0A1E', /桜通線|사쿠라도리|Sakuradori/, /^S\d/, [t('太閤通 徳重')], { count: 21 })
    ]
  },
  sapporo: {
    box: [42.96, 141.24, 43.14, 141.5],
    lines: [
      line('N', '南北線', ['Namboku Line'], '#00873C', /南北線|Namboku/, /^N\d/, [t('麻生 真駒内')], { count: 16 }),
      line('T', '東西線', ['Tozai Line'], '#F08300', /東西線|Tozai/, /^T\d/, [t('宮の沢 新さっぽろ')], { count: 19 }),
      line('H', '東豐線', ['Toho Line'], '#0099D9', /東豊線|Toho/, /^H\d/, [t('栄町 福住')], { count: 14 })
    ]
  },
  fukuoka: {
    box: [33.53, 130.3, 33.645, 130.465],
    lines: [
      line('K', '機場線', ['空港線', '1號線', '공항선', 'Kuko Line', 'Airport Line'], '#F07F09', /福岡市地下鉄空港線|Fukuoka City Subway K/, /^K\d/, [t('姪浜 福岡空港')], { count: 13 }),
      line('H', '箱崎線', ['2號線', '하코자키선', 'Hakozaki Line'], '#0072BC', /箱崎線/, /^H\d/, [t('中洲川端 貝塚')], { count: 7 }),
      line('N', '七隈線', ['3號線', '나나쿠마선', 'Nanakuma Line'], '#00A05A', /七隈線/, /^N\d/, [t('橋本 博多')], { count: 18 })
    ]
  },
  taipei: {
    box: [24.92, 121.17, 25.21, 121.65],
    lines: [
      line('R', '淡水信義線', ['紅線', '淡水線', '信義線', 'Tamsui-Xinyi', 'Red Line'], '#E3002C', /淡水信義線|新北投支線|Tamsui-Xinyi|信義線東延/, /^R\d/, [t('淡水 象山'), t('新北投 北投 象山')], { count: 28 }),
      line('BL', '板南線', ['藍線', '南港線', '板橋線', '土城線', 'Bannan', 'Blue Line'], '#0070BD', /板南線|Bannan/, /^BL\d/, [t('頂埔 南港展覽館')], { count: 23 }),
      line('G', '松山新店線', ['綠線', '新店線', '松山線', 'Songshan-Xindian', 'Green Line'], '#008659', /松山新店線|小碧潭支線|Songshan-Xindian/, /^G\d/, [t('新店 松山'), t('小碧潭 七張 松山')], { count: 20 }),
      line('O', '中和新蘆線', ['橘線', '黃橘線', '中和線', '新蘆線', '新莊線', '蘆洲線', 'Zhonghe-Xinlu', 'Orange Line'], '#F8A51C', /中和新蘆線|Zhonghe-Xinlu/, /^O\d/, [t('南勢角 大橋頭 迴龍'), t('南勢角 大橋頭 蘆洲')], { count: 26 }),
      line('BR', '文湖線', ['棕線', '木柵線', '內湖線', 'Wenhu', 'Brown Line'], '#C48C31', /文湖線|Wenhu/, /^BR\d/, [t('動物園 南港展覽館')], { count: 24 }),
      line('Y', '環狀線', ['黃線', 'Circular Line', 'Yellow Line'], '#E8C400', /捷運環狀線$/, /^Y\d/, [t('大坪林 新北產業園區')], { count: 14 }),
      line('A', '機場捷運', ['桃園捷運', '機捷', '機場線', 'Airport MRT'], '#8246AF', /桃園機場捷運$|Airport MRT/, /^A\d/, [t('台北車站 老街溪')], { count: 22 }),
      line('LB', '三鶯線', ['Sanying Line'], '#79BCE8', /捷運三鶯線/, /^LB\d/, [t('頂埔 鶯桃福德')], { count: 12 }),
      line('V', '淡海輕軌', ['綠山線', '藍海線', 'Danhai'], '#D9637A', /淡海輕軌/, /^V\d/, [t('紅樹林 濱海沙崙 崁頂'), t('淡水漁人碼頭 濱海沙崙 紅樹林')], { count: 14 }),
      line('K', '安坑輕軌', ['Ankeng'], '#A79A6B', /安坑輕軌/, /^K\d/, [t('雙城 十四張')], { count: 9 })
    ]
  },
  taichung: {
    box: [24.08, 120.54, 24.22, 120.75],
    lines: [line('G', '台中捷運綠線', ['綠線', '台中捷運', '烏日文心北屯線', 'Green Line'], '#6DB82C', /臺中捷運綠線$/, /^\d{3}[a-z]?$/, [t('北屯總站 高鐵臺中站')], { count: 18 })]
  },
  kaohsiung: {
    box: [22.54, 120.23, 22.84, 120.43],
    lines: [
      line('R', '高雄紅線', ['紅線', 'Red Line'], '#E2211C', /捷運紅線$|MRT Red Line|岡山路竹延伸線/, /^RK?\d/, [t('小港 岡山車站')], { count: 25, skip: t('高雄 愛河之心') }),
      line('O', '高雄橘線', ['橘線', 'Orange Line'], '#F39A1E', /橘線/, /^OT?\d/, [t('哈瑪星 大寮')], { count: 14 }),
      line('C', '高雄輕軌', ['環狀輕軌', '輕軌', 'Circular'], '#7CBD52', /環狀輕軌/, /^C\d/, [t('籬仔內 旅運中心 哈瑪星 臺鐵美術館 愛河之心 凱旋公園 籬仔內')], { count: 38, skip: t('鼓山'), loop: true })
    ]
  },
  seoul: {
    showZh: true,
    box: [37.22, 126.4, 37.8, 127.29],
    lines: [
      line('1', '1號線', ['1호선', 'Line 1'], '#0052A4', /1호선|^경원선$|^경인선$|^경부선$|^경부본선$|^경부제2선$|^경원본선$/, /^(P?1\d\d)$/, [t('의정부 청량리 서울역 구로 인천'), t('의정부 청량리 서울역 구로 수원')], { count: 66 }),
      line('2', '2號線', ['2호선', 'Line 2'], '#00A84D', /^(서울 지하철 )?2호선|성수지선|신정지선/, /^2\d\d(-\d)?$/, [t('시청 왕십리 잠실 강남 신도림 홍대입구 시청'), t('성수 신설동'), t('신도림 까치산')], { count: 51, loop: true }),
      line('3', '3號線', ['3호선', 'Line 3'], '#EF7C1C', /^(서울 지하철 )?3호선$|일산선/, /^3\d\d$/, [t('대화 오금')], { count: 44 }),
      line('4', '4號線', ['4호선', 'Line 4'], '#00A5DE', /^(서울 지하철 )?4호선$|진접선|과천선|안산선|수인선/, /^4\d\d$/, [t('진접 사당 금정 오이도')], { count: 52, skip: t('이수') }),
      line('5', '5號線', ['5호선', 'Line 5'], '#996CAC', /5호선|하남선|마천지선/, /^P?5\d\d$/, [t('방화 강동 하남검단산'), t('방화 강동 마천')], { count: 56 }),
      line('6', '6號線', ['6호선', 'Line 6'], '#CD7C2F', /^(서울 지하철 )?6호선$/, /^6\d\d$/, [t('응암 신내'), t('응암 불광 연신내 구산')], { count: 39 }),
      line('7', '7號線', ['7호선', 'Line 7'], '#747F00', /^(서울 지하철 )?7호선$/, /^7\d\d$/, [t('장암 석남')], { count: 53 }),
      line('8', '8號線', ['8호선', 'Line 8'], '#E6186C', /^(서울 지하철 )?8호선$|별내선/, /^8\d\d$/, [t('별내 모란')], { count: 24 }),
      line('9', '9號線', ['9호선', 'Line 9'], '#BDB092', /^(서울 지하철 )?9호선$/, /^9\d\d$/, [t('개화 중앙보훈병원')], { count: 38 }),
      line('A', '機場鐵路', ['공항철도', '인천국제공항선', '機場快線', '機場線', 'AREX', "A'REX"], '#0090D2', /인천국제공항선/, /^A\d/, [t('서울역 인천공항2터미널')], { count: 14, skip: t('효창공원앞 서강대 송정') }),
      line('D', '新盆唐線', ['신분당선', 'Shinbundang'], '#D4003B', /신분당선/, /^D\d/, [t('신사 광교')], { count: 16 })
    ]
  },
  busan: {
    showZh: true,
    box: [35.02, 128.84, 35.36, 129.25],
    lines: [
      line('1', '1號線', ['1호선', 'Line 1'], '#F06A00', /부산 도시철도 1호선$/, /^\d+$/, [t('다대포해수욕장 노포')], { count: 40, skip: t('부산역') }),
      line('2', '2號線', ['2호선', 'Line 2'], '#81BF48', /부산 도시철도 2호선$|양산선/, /^2\d\d$/, [t('장산 양산')], { count: 43 }),
      line('3', '3號線', ['3호선', 'Line 3'], '#BB8C00', /부산 도시철도 3호선$/, /^3\d\d$/, [t('수영 대저')], { count: 17 }),
      line('4', '4號線', ['4호선', 'Line 4'], '#217DCB', /부산 도시철도 4호선$/, /^4\d\d$/, [t('미남 안평')], { count: 14, skip: t('영신대') }),
      line('BG', '釜山金海輕軌', ['부산김해경전철', '金海輕軌', 'Busan-Gimhae'], '#8652A1', /부산김해경전철/, /^5\d\d$/, [t('사상 가야대')], { count: 21 })
    ]
  }
}
