# ESP32 × motoBlockly 物聯網創客課程

給國中生使用的 ESP32 軟硬整合課程網站。課程以積木程式、實體接線、除錯與小組專題為主線，並提供 XML 作業的 AI 自評功能。

> 本專案的課程頁是靜態 HTML；「學生自評」、「教師管理」與選用的「接線自動收件」連到共用 Flask 後端（Colab 或 Cloud Run）；其餘課程工具不需要啟動後端。

## 目錄

- [課程流程與功能](#課程流程與功能)
- [檔案說明](#檔案說明)
- [快速開始](#快速開始)
- [接線自動收件](#接線自動收件)
- [15 分鐘設定檢查表](#15-分鐘設定檢查表首次啟用-ai-自評)
- [發布靜態網站](#發布靜態網站)
- [程式評測後端](#程式評測後端)
- [帳號申請與服務設定](#帳號申請與服務設定)
- [後端必改清單](#後端必改清單)
- [設定評測標準](#設定評測標準)
- [測試與故障排除](#測試與故障排除)
- [安全注意事項](#安全注意事項)

目前使用 **XMLGrader 整合版 `2026-10-04-unified`**。

只想使用 AI 評分系統，請下載 [Releases 的 XMLGrader 獨立版 ZIP](https://github.com/suyungsheng-kh/esp32-2026/releases/latest/download/XMLGrader_Standalone.zip)，依 [獨立版安裝說明](XML_Grader/STANDALONE.md) 操作。ZIP 內有自己的首頁、教師／學生頁及完整 README，不需要其他課程檔案，也不沿用此網站的後端網址。

### 選一種下載方式，不要混用

| 使用目的 | 唯一下載入口 | 不需要另外下載 |
| --- | --- | --- |
| 使用完整 ESP32 課程 | 本儲存庫的 Code → Download ZIP，或複製儲存庫 | Releases 獨立版 |
| 只使用 XML 作業評分 | 上方 Releases 的 `XMLGrader_Standalone.zip` 附件 | 本儲存庫原始碼；Releases 下方自動附帶的 Source code ZIP／tar.gz |

儲存庫只保留一份後端原始碼、一個根目錄 Colab 啟動檔及一份 Dockerfile；不再放獨立版資料夾與 ZIP 副本。兩種下載方式使用相同評分核心，不是兩套系統。

**一般教師只需設定：**Notebook 步驟 4 的部署選項、Colab Secrets，以及 `grader-settings.js` 的 `serverUrl`。評分規則從教師網頁管理；不需改後端 Python 或 Notebook 步驟 2。

## 課程流程與功能

| 階段 | 學生任務 | 對應頁面／工具 |
| --- | --- | --- |
| 課前／Day 1 | 認識 ESP32、motoBlockly、G/V/S 與用電安全 | `index.html` |
| Day 1 | 有聲紅綠燈：輸出、按鈕與控制邏輯 | `day-1.html` |
| Day 2 | 光影與閘門：類比輸入、伺服馬達與條件控制 | `day-2.html` |
| Day 3 | 感測器整合、專題設計、實作與發表 | `day-3.html` |
| 延伸課 | 將資料送至 Google 表單／試算表 | `day-n.html` |
| 全程 | 接線練習、除錯流程、程式自評 | `circuit.html`、`debug-passport.html`、`student.html` |

### 新增的教學鷹架

- **接線與安全闖關**：在前導課程中複習 G/V/S，並以「找錯接線」題目確認 VCC、GND 不可接反。
- **除錯闖關護照**：依「描述現象 → 接線 → 程式 → 查資源 → 問 AI → 求助 → 反思」七步驟逐步解鎖徽章。紀錄只存於學生目前的瀏覽器。
- **專題設計單**：Day 3 內用浮動視窗開啟，學生先規劃問題、輸入／輸出、判斷邏輯與成功條件，再接線實作。
- **分層任務卡**：每組從基礎關開始，可再進入挑戰關、創意關，降低整合專題的門檻。
- **每日最低完成線**：Day 1～3 都先列出當日必達的小目標，讓學生先完成可驗證的核心功能，再延伸挑戰。
- **上電前互相檢核**：小組在接上 USB 前共同確認 G/V/S、腳位與短路風險，完成三項才可上電。
- **三分鐘下課回饋**：每一天都有可儲存、複製的回饋單，記錄成功內容、卡關點、嘗試方法與下一步需要的協助。
- **三句式成果發表**：Day 3 以「問題 → 系統規則 → 解法」引導每組完成簡短且有重點的發表。

## 檔案說明

| 檔案 | 用途 | 是否需要後端 |
| --- | --- | --- |
| `index.html` | 前導課程、G/V/S 接線與安全闖關 | 否 |
| `day-1.html`～`day-3.html` | 三天的教學頁與互動模擬 | 否 |
| `day-n.html` | 雲端資料庫延伸課 | 否 |
| [接線練習器](circuit.html) | 2D／3D 自由接線、10 個挑戰關、7 個故障關與模擬通電，實物對照、接線成績與教師派題 | 本機練習否；自動收件是 |
| `pre-power-check.html` | 上電前小組互相檢核卡 | 否 |
| `debug-passport.html` | 除錯闖關護照與徽章 | 否 |
| `daily-reflection.html` | 每日三分鐘回饋單；依 `?day=1`、`?day=2`、`?day=3` 切換 | 否 |
| `project-design.html` | 專題設計單；由 Day 3 的浮動視窗載入，也可單獨開啟列印 | 否 |
| `student.html` | 上傳 `.xml` 作品、取得 AI 自評結果 | **是** |
| `teacher.html` | 教師登入、作業規則、XML 試評、XML 成績與接線學習紀錄 | **是** |
| `grader-settings.js` | 教師與學生共用的公開後端根網址 | 否 |
| `XML_Grader/*.py` | Colab／Cloud Run 共用評分核心、API 與啟動器 | **是** |
| `XMLGrader_Colab.ipynb` | 整合版 Colab 啟動檔；由共用後端自動產生 | **是** |
| `example.7z` | 各天可測試的 motoBlockly XML 範例 | 否 |

## 快速開始

課程網站與 AI 自評可以分開使用。課程頁、接線、安全、除錯、設計單與回饋單不需要後端；學生自評與教師管理需要啟動後端。

1. 將網站資料夾發布到 GitHub Pages、學校網站空間或其他靜態主機。
2. 開啟 `index.html`，依前導、Day 1～3 的順序上課。
3. 要啟用自評，再完成下方檢查表。
4. 首頁「教師管理」會開啟 `teacher.html`；學生從「程式評測」進入 `student.html`。

請透過 HTTP／HTTPS 使用網站。專題設計單會在 Day 3 的浮動視窗中載入，回饋與除錯護照保存在目前瀏覽器。

### 立體接線練習

開啟 [接線練習器](https://suyungsheng-kh.github.io/esp32-2026/circuit.html#3d)，在「自由沙盒」加入模組，或選「關卡挑戰」。同一頁切換 2D 和 3D 會保留已接線材、感測器數值與過關結果。接線會暫存在目前瀏覽器，再次開啟可選「繼續上次練習」。只留一份最近的工作區；開始另一題前請先匯出要保留的成果。

- 拖曳桌面旋轉視角，右鍵拖曳平移，滑鼠滾輪縮放。觸控螢幕可用雙指平移或縮放。點「俯視」查看腳位，點「全景」找回整張桌面。
- 點選模組後按「特寫」，可近看排針、接頭和元件。工作桌上沒有模組時，「特寫」會對準擴充板。
- 3D 的「自動取景」會對準教學或追蹤中的兩個腳位。滑鼠停在排針或觸控按住時可用「放大鏡」看細節，兩項都能關閉。
- 點兩端或拖曳接線，靠近排針會吸附至最近腳位，不會自動挑正確答案。自由接線時，重接已占用的腳位會取代原線。
- 3D 點線身或使用「追蹤線路」選單，可標出兩端並淡化其他線。要拆線請再按「拔除此線」。2D 仍是點線直接拆除。
- 小螢幕可用「模組與關卡」展開清單。在下方選模組與腳位，再按「選排針」指定 GPIO 和 G、V、S。接好後按「檢查接線邏輯」。
- 試玩 Day 2「停車場閘門」時，接妥 LCD、超音波與伺服馬達後按「模擬通電」，選超音波模組，把距離調到 5 cm，觀察閘門角度與 LCD。

**三種 3D 練習方式（V2.0～V2.2）**

- **完整示範**：先選關卡或加入模組。預覽會從第一條線依序示範插入接頭，可暫停、跳到下一步或從頭播放。預覽不寫入學生接線、不計分；離開時回到原來的接線，電源維持關閉。
- **逐步教學**：看完一條，自己接一條。可從未完成處接續，接錯會指出差異。原有線材可以用追蹤功能檢查。
- **獨立練習**：不顯示逐條答案，自行接線，再按「檢查接線邏輯」驗收。

**第一次試用逐步教學**（3D，無須啟動 AI 評分或連接實體 ESP32）

1. 選「關卡挑戰」→ Day 1「蜂鳴器發聲」→「逐步教學」。先看光點從模組腳位移到擴充板，學生再自行點選兩端或拖曳。也可以用畫面下方的腳位按鈕和排針選單。
2. 依序完成 GND → IO13 G、VCC → IO13 V、IO → IO13 S。每條線接對才前進，接錯會列出選到的腳位和本步目標，不會覆蓋原線。最後一條接對時自動檢查整關。
3. 「暫停」只暫停示範，仍可操作。「重播」會重播本步；開啟自動取景時會重新對準兩端。若裝置偏好減少動態效果，預設顯示靜態路徑，按「繼續」即可播放。
4. 「結束教學」會保留接線。切換到 2D 可自由操作，回到 3D 時依現有接線繼續。要重新練習同一關，按「重置所有連線」。沙盒若有兩個模組需要同一個訊號腳，請先移除其中一個。

**虛擬電源與故障排除**

1. 一般關卡和沙盒可按「模擬通電」檢查整組接線；「檢查接線邏輯」通過時也會自動開啟模組互動。按「已通電 · 斷電」即可停止。新增、移除模組或更動接線會自動斷電，教學完成時重新驗收。
2. 開啟 [故障排除](https://suyungsheng-kh.github.io/esp32-2026/circuit.html#repair)，選擇燈不亮、蜂鳴器無聲、電源警報、螢幕空白、測距失效、訊號衝突，或至少三處隨機故障的魔王關。建議先獨立查線，卡關再開逐步教學。「重設故障」會重新出題。
3. 故障關的「檢查接線邏輯」只診斷。修好後還要按「模擬通電」才能過關。未通過時模組不會啟動。可切到 2D 修線，再回到 3D 驗收。
4. [除錯護照](debug-passport.html) 另列 7 個故障關卡章，不會代填自評與筆記。關卡章保存在同一瀏覽器、同一網站的本機儲存空間，不會上傳；停用儲存時可能無法保留。護照的「重設這次紀錄」會一併清除自評、筆記及關卡章。

**檢查範圍**：兩種視圖的「檢查接線邏輯」都會依課程規則指出漏接、誤接及建議腳位。檢查的是畫面中的虛擬連線，不能讀取實體接線、量測電壓或判定通電安全。

3D 模型依本課程排針配置繪製，外觀及比例為教學示意。擴充板上的 USB、圓形電源插座及跳線帽用於辨識外觀，沒有模擬供電與切換電壓。實作前仍需核對手上板子的型號、腳位與電壓。

建模時參考了 [ESP32 30 針擴充板](https://gleanntronics.ie/en/products/esp32-devkit-v1-power-expansion-board-for-30-pin-boards-4866.html)、[常見感測模組](https://www.keyestudio.com/products/keyestudio-37-in-1-sensor-kit-upgrade-v30-gift-box-for-arduino-starter-kit-w-37-projects-tutorial-stem-kids-programing)、[SG90 伺服馬達](https://bestarduino.com/p1788/SG90-9G-micro-servo-motor--90-degree-.html)、[HC-SR04 探頭](https://blog.csdn.net/m0_62569287/article/details/128425048)及 [LCD 1602](https://www.robotics.org.za/W23991) 的實物照片。模型由程式繪製，一般接線不需載入照片。

### V2.3 實物對照與 V2.4 接線成績

**實物對照**：先選模組，按「實物對照」查看近照、觀察重點及課程腳位。3D 版會並排顯示模型，可在選單切換擴充板或已加入的器材。18 種模組與擴充板使用 15 組同類器材照片，單色 LED 與按鈕依類別共用。照片不是接線規格書，請以手上版本的標示為準。

參考照片按需從 [Keyestudio 模組教材](https://docs.keyestudio.com/projects/KS0399-KS0400-KS0401/en/latest/KS0399%2C0400%2C0401.html)、[LCD](https://docs.keyestudio.com/projects/KS0061A/en/latest/docs/KS0061A.html)、[土壤感測器](https://docs.keyestudio.com/projects/KS0576/en/latest/docs/2.KidsBlock/KidsBlock.html#soil-moisture-sensor)、[Adafruit 環形燈](https://www.adafruit.com/product/1643)、[微型伺服機](https://www.adafruit.com/product/169)、[防水探頭](https://www.adafruit.com/product/381) 與 [Probots 擴充板](https://probots.co.in/esp-32-wroom-devkitc-30pin-gpio-expansion-board-type-c-usb.html) 載入。圖片權利歸各來源所有，不包含在專案或匯出的成果圖中。來源無法連線時可重試、開啟來源或選用本機 JPG、PNG、WebP（12 MB 以下）；本機照片只在這次視窗使用，不上傳。

### 接線自動收件

1. **更新後端**：使用新版 [XMLGrader_Colab.ipynb](XMLGrader_Colab.ipynb) 從頭執行，或重新部署 Cloud Run。沿用原本的教師密碼及儲存設定。檢查後端 `/api/health` 回應含 `"wiring": true`；舊後端即使版本號相同也需更新。首次設定依下方 15 分鐘檢查表操作。
2. **連接網站**：在 [grader-settings.js](grader-settings.js) 填入 `serverUrl`（HTTPS 根網址），確認後端允許網站來源，發布更新後的靜態網站。留白只在本機練習，不自動補傳以前的歷史成績。請勿把密碼、金鑰或個資寫進派題網址。
3. **教師派題**：在 [教師派題](circuit.html#teacher) 填班級（如 801）、關卡及難度，複製連結給學生，例如 [801 蜂鳴器](circuit.html?task=d1-2&level=guided&class=801#3d)。沒有班級的連結歸入「未分班」。
4. **學生驗收**：在「學習紀錄」套用班內唯一代號。逐步教學完成後自動檢查；獨立練習按「檢查接線邏輯」或「模擬通電」，故障關須模擬通電通過。看到「已同步」即收件。未署名會先留在本機，套用代號後補送。已具名的待送或已送紀錄不會因改名而更新。
5. **教師查看**：登入 [教師管理](teacher.html)，開啟「⑧ 接線學習紀錄」，依班級、關卡、代號篩選。登入時自動讀取，可手動更新或勾選每分鐘更新（分頁可見時）。Firestore 每次更新會讀取全部接線紀錄，使用後請登出。第 ⑦ 區仍只顯示 XML 自評。

每次練習只送第一次成功的接線與當下統計，重送不重複計分，重開新練習才新增一筆。後端核對腳位後僅保存代號、班級、關卡、難度、線數、正確率、秒數、錯誤、提示、驗收次數、輔助狀態、紀錄識別碼及台灣收件時間。**不呼叫 Gemini**。只收通關，所以正確率為 100%；可參考錯誤與提示次數了解過程。未過關、沙盒及完整示範不送出。代號、班級和操作統計由學生端提供，無法驗證本人或列出未交名單。

- 斷線時先保留在同一瀏覽器，恢復連線、重新開頁或每 30 秒重試，也可按「立即補送」。後端網址改變時不把舊成績送往新網址，請恢復原設定或用下方 JSON 備援。看到「待補送」時不要清除資料或換人。請使用同一分頁練習。
- 未啟用 Firestore 時，成績在後端 SQLite；Colab 執行階段回收或 Cloud Run 更換執行個體可能遺失。長期使用請啟用 Firestore，預設集合為 `xmlgrader_submissions_wiring`。啟用後若寫入失敗，學生端會保留待補送。更換儲存方式不會搬移舊成績。
- 上課前先用測試代號通關並在教師端核對。若尚無後端或需要交回未通過紀錄，可使用以下方式。

**離線備援：教師派題與手動收件**（不需要 XMLGrader、API 金鑰或登入）

1. 開啟[教師派題](https://suyungsheng-kh.github.io/esp32-2026/circuit.html#teacher)，選一般或故障關卡及難度。基礎從逐步教學開始、進階使用獨立練習、挑戰再加隨機線色。這是起始設定，不鎖定模式。
2. 複製網址給學生，例如 [蜂鳴器引導練習](https://suyungsheng-kh.github.io/esp32-2026/circuit.html?task=d1-2&level=guided#3d)。學生開啟「學習紀錄」，輸入班級座號等代號後按「套用代號」。同一派題連結會接續未完成的同一題；已完成則開始新一次練習。
3. 學生按「檢查接線邏輯」或「模擬通電」驗收，再從「學習紀錄」下載個人 JSON，透過班級平台交回。可另存 CSV 或列印成績單。若忘記先填代號，「套用代號」會更新同一代號的舊紀錄。
4. 教師按「匯入成績檔」多選學生 JSON，依代號、關卡與驗收日期時間合併重複紀錄。檔案格式錯誤會列出檔名。彙整只在本頁記憶體內，重新整理前請下載 CSV 或列印。
5. 要交專題成果，可另按「匯出接線圖 PNG」（3D 含當前視圖，2D 為腳位清單），或按「備妥專題接線」，再到同站的[專題設計單](project-design.html)第 6 欄按「匯入接線」，將文字附加在原筆記後。

**評量與儲存範圍**

- 本機每次練習保留最後一次驗收，最多 100 筆。正確率按正確且未衝突的線數除以應接線數，四捨五入至整數；故障關必須通過模擬通電才算過關。自由沙盒不列入關卡成績。
- 錯誤次數計入誤接嘗試和未通過的整組檢查；提示計入開啟示範、引導、重播及實物對照。用時為練習頁面可見的秒數，排除完整示範、工具視窗與完成後時間。這是可編輯的本機學習紀錄，非防作弊考試或雲端點名簿。
- 進度包含模組、位置、線色、接線與練習計數。還原時不通電，不恢復按住狀態或感測讀值。請在同一瀏覽器和網站操作，避免多個分頁同時練習。停用或清除網站資料、無痕視窗關閉後可能無法保留資料。
- 共用裝置請先交回成績，再按「清除接線紀錄 / 換人」。這會清除本機接線草稿、代號、成績與待匯入接線；護照和已匯入的專題內容請到各自頁面另外重設。

自行架站時請將 `circuit.html`、`grader-settings.js`、`wiring-3d.css`、`wiring-3d.js`、`wiring-lab.js`、`debug-passport.html` 和 `project-design.html` 放在同一層。網頁沿用線上 React 等資源，切換 3D 時另載入 Three.js。若無法載入 Three.js 或裝置缺少 WebGL 2，頁面會保留已完成的接線並切回 2D。

## 15 分鐘設定檢查表（首次啟用 AI 自評）

適合帳號已準備好的教師；第一次申請帳號、等待驗證或發布網站可能需要額外時間。先使用 Colab、關閉 Firestore，就能啟用自評與本次課程的成績紀錄。

### 0～3 分鐘｜準備帳號、網站與三個 Secret

- [ ] 在 [Google AI Studio](https://aistudio.google.com/apikey) 取得自己的 Gemini API Key。
- [ ] 在 [ngrok Dashboard](https://dashboard.ngrok.com/) 取得自己的 Authtoken。
- [ ] 自行設定一組教師管理密碼，建議使用密碼管理器產生。
- [ ] 確認課程網站已發布，而且能修改 `grader-settings.js`。

### 3～6 分鐘｜開啟 Colab

- [ ] 上傳根目錄的 [XMLGrader_Colab.ipynb](XMLGrader_Colab.ipynb) 到自己的 Google Drive，以 [Google Colab](https://colab.research.google.com/) 開啟。
- [ ] 左側 **Secrets** 新增下列三個名稱，填入對應值，逐項允許 Notebook 存取。

| Secret 名稱（逐字相同） | 填入內容 | 必填 |
| --- | --- | --- |
| `XMLGRADER_NGROK_AUTHTOKEN` | 自己的 ngrok Authtoken | 是 |
| `XMLGRADER_GEMINI_API_KEY_1` | 自己的 Gemini API Key | 是 |
| `XMLGRADER_ADMIN_TOKEN` | 自己設定的教師管理密碼 | 是 |
| `XMLGRADER_GEMINI_API_KEY_2` | 第二把 Gemini Key | 選填備援 |

不要把實際值貼入 HTML、Notebook 程式碼或公開 repository。

### 6～9 分鐘｜步驟 4 的集中設定

- [ ] `USE_FIREBASE = False`：初次測試不需要 Firebase 帳號。
- [ ] `NGROK_STATIC_DOMAIN = ""`：有自己保留的固定網域才填入，格式不含 `https://`。
- [ ] `SHOW_SCORE_TO_STUDENT` 決定學生是否立即看分數。
- [ ] `REPLACE_SAVED_RUBRICS = False` 保持預設，避免重跑 Notebook 時覆蓋教師已修改的作業。
- [ ] 首次可保留範例 `RUBRICS`，連線後從教師網頁調整規則。

### 9～12 分鐘｜啟動與共用網址

- [ ] 由上到下執行 Notebook；看到「✅ API 已上線」。
- [ ] 開啟輸出的 `<根網址>/api/health`，確認 `"ok": true` 與版本 `2026-10-04-unified`。
- [ ] 🔴 修改網站 [grader-settings.js](grader-settings.js)，只更動 `serverUrl`：

```javascript
window.XMLGRADER_SETTINGS = Object.freeze({
  serverUrl: 'https://<你的-ngrok-網域>',
  expectedVersion: '2026-10-04-unified'
});
```

- [ ] 重新發布網站。教師與學生會共用同一網址，無需分別改 HTML。

### 12～15 分鐘｜教師登入與試評

- [ ] 開啟首頁「教師管理」，輸入 `XMLGRADER_ADMIN_TOKEN` 的密碼登入。
- [ ] 若使用接線自動收件，依[接線自動收件](#接線自動收件)用測試代號通關，確認教師端第 ⑧ 區出現一筆紀錄。
- [ ] 確認畫面顯示「後端已設定 Gemini 金鑰」。
- [ ] 修改或新增作業名稱、主題、配分規則，勾選「開放學生自評」，按「儲存設定」。
- [ ] 用 `XML_Grader/esp32/` 或 `example.7z` 的 XML 做「單檔試評」。
- [ ] 開啟學生頁，輸入測試學號，選作業並上傳 XML，確認收到評語。
- [ ] 回教師頁讀取成績：學生自評會記錄；教師試評不會記錄。

完成後，Colab 必須維持執行。沒有固定 ngrok 網域時，每次重啟要重新更新 `grader-settings.js`。教師密碼只存在頁面記憶體，重新整理後需重新登入。

## 發布靜態網站

本網站沒有前端建置步驟，可直接發布 HTML 與 `grader-settings.js`。

### GitHub Pages

1. 將課程 HTML、`wiring-lab.js`、`wiring-3d.js`、`wiring-3d.css`、`teacher.html`、`student.html`、`grader-settings.js` 與文件上傳 repository。
2. **Settings → Pages** 選擇從分支發布，指定根目錄。
3. 待網址建立後，開啟 `https://<帳號>.github.io/<repository>/`。
4. 確認課程頁、設計單、教師登入與學生自評入口可開啟。

網站內部導覽已改成相對路徑，更換帳號或 repository 不需逐頁修改網址。只需在 `grader-settings.js` 更新後端根網址。請勿上傳 `.venv/`、`runtime/`、SQLite 成績檔或服務帳戶 JSON；專案的 `.gitignore` 已列出本機執行資料。

## 程式評測後端

整合版版本為 `2026-10-04-unified`，兩種部署共用相同解析、評分與 API：

```text
teacher.html ── 教師密碼 ──┐
circuit.html ─ 班級／代號 ─┤  接線由後端核對，不送 Gemini
                          ├─ api_server.py ── xml_grader_core.py ── Gemini
student.html ── XML／學號 ─┘                        └─ Firestore 或本機暫存
                     └─ Colab＋ngrok / Cloud Run
```

- 教師可管理多份作業、上傳範本與參考解答、生成規則、單檔試評及查詢成績。
- 學生只取得開放中的作業名稱、主題與規則，不取得金鑰、教師密碼、未開放作業或參考解答。
- 教師 API 全部驗證 `X-Admin-Token`。未設定教師密碼時，管理功能保持關閉。
- Gemini 額度／速率限制與服務異常不算成 0 分，也不建立成績。
- 成功的學生評測會記錄真實分數；「學生不顯示分數」只影響畫面，不影響教師成績。
- 教師／學生入口僅使用根目錄 `teacher.html`／`student.html`，不再保留舊版入口副本。

### 選擇部署方式

| 方式 | 適用情況 | 操作 |
| --- | --- | --- |
| Colab＋ngrok | 先試用、單次工作坊、教師手動啟動 | 依 15 分鐘檢查表 |
| Cloud Run | 需要持續可用、固定服務網址 | 依 [Cloud Run 部署說明](XML_Grader/cloudrun/部署說明_CloudRun.md) |

Cloud Run 的服務建立與計費須依自己的 Google Cloud 帳戶確認；本專案不保證免費。學生不用登入 Google Cloud，教師仍須輸入管理密碼。

## 帳號申請與服務設定

### Colab、Gemini 與 ngrok（必需）

1. 使用 Google 帳號登入 [Colab](https://colab.research.google.com/)，上傳 Notebook。
2. 在 [Google AI Studio API Keys](https://aistudio.google.com/apikey) 建立 Gemini Key；若頁面要求專案，依頁面完成建立／選擇。
3. 註冊 [ngrok](https://dashboard.ngrok.com/)，複製自己的 Authtoken；固定網域可選填。
4. 在 Colab Secrets 新增三個必填值。教師管理密碼是你自己設定的，不是 Google 密碼。

### Firestore（需要跨課保存時才啟用）

未啟用時，設定與成績存在 Colab 本機；重跑儲存格不會清除，但 Colab 執行環境被釋放後就不保留。Cloud Run 本機檔案也不是永久儲存。

新版透過服務帳戶存取 Firestore，移除舊版 Web API key 與匿名公開讀寫方式。OAuth 服務帳戶請求依 IAM 授權，與 Firebase 使用者的安全規則不同，詳見 [Firestore REST 驗證文件](https://firebase.google.com/docs/firestore/use-rest-api)。

1. 在 [Firebase Console](https://console.firebase.google.com/) 建立自己的專案與 Cloud Firestore 資料庫，使用 `(default)` 資料庫。
2. 建立專用服務帳戶，授予該專案 **Cloud Datastore User**（`roles/datastore.user`）。
3. **Colab**：為該服務帳戶建立 JSON 金鑰，整份 JSON 放進 `XMLGRADER_FIREBASE_SERVICE_ACCOUNT_JSON` Secret，專案 ID 放進 `XMLGRADER_FIREBASE_PROJECT_ID` Secret。
4. 在 Notebook 步驟 4 改為 `USE_FIREBASE = True`，重跑設定與啟動。
5. **Cloud Run**：直接使用執行服務帳戶的權限；不需下載 JSON，依 Cloud Run 文件操作。

前端不直接讀寫 Firestore；若此專案沒有其他需要用戶端直接存取的功能，可使用：

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} { allow read, write: if false; }
  }
}
```

不要把此規則套用到另有其他應用程式共用的資料庫；請先確認它們的存取需求。

## 後端必改清單

🔴 私密值只設在 Colab Secrets 或 Cloud Run Secrets；公開網域只設在 `grader-settings.js`。

| 設定 | Colab | Cloud Run |
| --- | --- | --- |
| Gemini 主金鑰 | `XMLGRADER_GEMINI_API_KEY_1` Secret | 同名 Secret |
| Gemini 備援金鑰 | `XMLGRADER_GEMINI_API_KEY_2` Secret（可選） | 同名 Secret（可選） |
| 教師管理密碼 | `XMLGRADER_ADMIN_TOKEN` Secret | 同名 Secret |
| ngrok Token | `XMLGRADER_NGROK_AUTHTOKEN` Secret | 不需要 |
| 固定 ngrok 網域 | 步驟 4 的 `NGROK_STATIC_DOMAIN` | 不需要 |
| 網站來源 | 步驟 4 的 `CORS_ORIGINS` | `XMLGRADER_CORS_ORIGINS` |
| Firestore 啟用 | `USE_FIREBASE` | `XMLGRADER_FIREBASE_ENABLED=true` |
| Firestore 專案 | `XMLGRADER_FIREBASE_PROJECT_ID` Secret | 同名環境變數 |
| Firestore 授權 | `XMLGRADER_FIREBASE_SERVICE_ACCOUNT_JSON` Secret | 執行服務帳戶與 IAM |
| 前端共用根網址 | `grader-settings.js` 的 `serverUrl` | 同一欄填 Service URL |

`CORS_ORIGINS` 填網站 **origin**（例 `https://your-name.github.io`），不加 `/repository/` 路徑；多個來源以逗號分隔。它限制瀏覽器來源，教師授權仍由密碼驗證。

### 從舊版遷移

1. 以新版 Notebook 取代原啟動檔；原 `xmlgrader/config` 與 `xmlgrader_submissions` 集合名稱保留，可讀取原規則與成績。
2. 重新設定自己的金鑰與教師密碼，不沿用原檔內建的憑證與網域。
3. 啟用 Firestore 時，改用服務帳戶授權；不再需要 `XMLGRADER_FIREBASE_API_KEY`。
4. 在新版教師頁載入舊作業後儲存。新版會移除設定內的 `api_key_1`、`api_key_2`、`admin_token` 欄位，金鑰改從後端 Secrets 取得。
5. 更新 `grader-settings.js` 後重新發布。若曾分享舊版入口，改提供根目錄的 `teacher.html`／`student.html`。
6. 若舊憑證曾公開分享，請撤銷並換新。

## 設定評測標準

從首頁「教師管理」登入後：

1. 在「③ 作業主題與評分規則」新增一份，填標準名稱、主題、規則與配分。
2. 固定練習可用標準答案模式；創意專題取消「標準答案題型」。
3. 視需要在④上傳初始範本或老師參考解答，系統會轉成虛擬碼。
4. 可用 AI 生成規則，但需由教師檢查後儲存。
5. 勾選「開放學生自評」，按⑤儲存。取消勾選會使學生看不到且無法提交該作業。
6. 先做⑥教師試評，再讓學生上傳。
7. 從⑦讀取成績。學生輸入的學號與 XML 屬作業資料，請依學校的保存與使用安排管理。

Gemini 金鑰不能從教師網頁修改；要變更時回後端 Secrets。模型可以由教師頁的「讀取可用模型」選取，以目前帳號實際可用的清單為準。

### 本機暫存與 Firestore

| 模式 | 規則 | 成績 | 保留範圍 |
| --- | --- | --- | --- |
| 未啟用 Firestore | `grader_config.json` | `submissions.sqlite3` | 目前後端的檔案系統 |
| 啟用 Firestore | `xmlgrader/config` | `xmlgrader_submissions` | 跨執行環境保留 |

Firestore 失敗時會退回本機保存；教師頁的儲存回應及本機紀錄提示可用來確認。Cloud Run 的本機暫存不會跨執行個體同步，正式長期使用請啟用 Firestore。

## 測試與故障排除

### 開課前驗收

- [ ] 手機與電腦能開啟首頁、Day 1～3、接線、安全、除錯護照、回饋與設計單。
- [ ] `/api/health` 顯示整合版版本。
- [ ] 正確密碼可登入教師管理；錯誤密碼無法讀取設定與成績。
- [ ] 新增與儲存一份開放作業後，學生能選到；關閉後學生不再看見。
- [ ] 教師試評與學生自評各一次，確認學生那筆出現在成績清單。
- [ ] 若取消顯示學生分數，學生只看評語，教師仍能讀到真實分數。

### 常見問題

| 現象 | 檢查與處理 |
| --- | --- |
| 老師尚未設定自評服務 | 填寫 `grader-settings.js` 的 `serverUrl`，重新發布網站 |
| 無法連線 | 先開 `/api/health`；檢查 Colab／ngrok 是否停止、網址是否已變 |
| 教師密碼錯誤 | 核對後端 `XMLGRADER_ADMIN_TOKEN`；不是 Gemini Key 或 Google 密碼 |
| 教師管理尚未啟用 | 在後端設好 `XMLGRADER_ADMIN_TOKEN` 後重啟 |
| 學生沒有可選作業 | 教師勾選「開放學生自評」，儲存後讓學生重新整理 |
| 尚未設定 Gemini 金鑰 | 檢查主金鑰 Secret 名稱、存取許可與後端是否重啟 |
| 額度／速率限制 | 等待後重試，或使用自己的備援金鑰；這次不評分也不記錄 |
| Firestore 失敗／只顯示本機紀錄 | 核對專案 ID、資料庫與服務帳戶 IAM，不要改成公開讀寫 |
| 網站／後端版本不同 | 同步新版 Notebook、HTML 與 `grader-settings.js`，再重啟與發布 |

### 維護者驗證

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r XML_Grader/cloudrun/requirements.txt
python XML_Grader/scripts/build_notebook.py
.venv\Scripts\python.exe tests/test_grader.py
```

離線測試使用模擬 Gemini 回應，不消耗 API 額度。涵蓋教師驗證、金鑰隔離、作業開放、正常評分、額度與服務失敗、真實分數紀錄，以及附帶的 XML 範例解析。

瀏覽器整合測試：以 `.venv\Scripts\python.exe tests/preview_server.py` 啟動本機暫存後端，另開終端在已安裝 Playwright 與 Edge 的環境執行 `node tests/browser_wiring_sync.cjs`。使用模擬資料，不連正式資料庫。

## 安全注意事項

教師密碼與 Gemini Key 只存在後端環境／Secrets，不寫入 HTML、Notebook 程式碼或設定資料庫。學生可免登入提交作業，學號為自行輸入，不能視為已驗證身分。對外大規模使用時，請依需求加入學生身分與流量限制。

## 維護建議

後端只維護 `XML_Grader/xml_grader_core.py`、`api_server.py`、`colab_server.py`。修改後執行：

```powershell
python XML_Grader/scripts/build_notebook.py
```

這只產生根目錄的 `XMLGrader_Colab.ipynb`。其步驟 2 是供 Colab 自足執行的自動產生區，請勿直接修改；部署選項可在步驟 4 調整。Cloud Run 直接使用 `XML_Grader/` 的共用核心與唯一 Dockerfile，不複製另一套後端。

更新後要重新產生獨立分享包，於本專案根目錄執行：

```powershell
python XML_Grader/scripts/package_standalone.py
```

它只打包指定的程式、文件與 XML 範例，不包含本機執行環境、成績或憑證。產物只存於已忽略的 `.publish/dist/XMLGrader_Standalone.zip`；不會在儲存庫建立第二份可修改的原始碼資料夾。獨立版文件的維護來源是 `XML_Grader/STANDALONE.md`。

發布前執行 `.venv\Scripts\python.exe tests/test_package.py`，確認 ZIP 能獨立使用。通過後，在 GitHub **Releases → Draft a new release** 選擇這次提交、建立版本標籤，附上該 ZIP，並發布為最新版本。README 的下載連結會指向最新 Release 的附件；不要把 ZIP 或解壓資料夾提交回 `main`。

若有不相容變更，同步更新 `api_server.py` 的 `SERVER_VERSION` 與 `grader-settings.js` 的 `expectedVersion`。備份作業規則與成績時，不要把私密憑證一起分享。
