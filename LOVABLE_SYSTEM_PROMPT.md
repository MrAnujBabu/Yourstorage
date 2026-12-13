# Studywithanuj — Lovable के लिए स्थायी recovery और update निर्देश

यह repository के साथ रहने वाला निर्देश-पत्र है, अपने-आप चलने वाला prompt नहीं। नए import या update पर नीचे का prompt दें। केवल GitHub में फ़ाइल रखने से हर AI इसे स्वतः पढ़ेगा, इसकी गारंटी नहीं; `AGENTS.md` और `README.md` भी इसे पढ़ने का निर्देश देते हैं।

## कॉपी करने योग्य master prompt

```text
इस repository के मौजूदा Studywithanuj सिस्टम को सुरक्षित रखते हुए मेरा माँगा हुआ बदलाव करो; इसे नए सिरे से मत बनाओ।

सबसे पहले AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़ो। फिर बदलाव से संबंधित source, tests, package.json, bun.lock और configuration पढ़ो। वास्तविक code snapshot exact recovery का आधार है; prompt अकेले exact code वापस नहीं बना सकता।

इस सिस्टम में Lovable Cloud या कोई app database/auth/storage backend जोड़ना या enable करना नहीं है। Telegram login को Lovable login से बदलना नहीं है। IndexedDB, browser memory, user-selected local files और direct browser Telegram MTProto ही मौजूदा study workflow हैं। Telegram बाहरी सेवा है; TanStack Start hosting/SSR मौजूद है, इसलिए किसी भी प्रकार का server नहीं है ऐसा दावा नहीं करना। किसी नए अनुरोध में backend अनिवार्य लगे तो पहले उसकी आवश्यकता समझाओ और अलग स्पष्ट अनुमति लो; स्वतः architecture मत बदलो।

TanStack Start/Router, shared shell, route metadata, existing design और uploaded icons बचाओ। कोई दूसरा router, नया landing page या UI rewrite मत जोड़ो। Dependency lockfile और browser polyfills बिना कारण मत बदलो।

Local folder linking/indexing से केवल handles और metadata persist हों; 40 GB File blobs को IndexedDB में duplicate या silently upload मत करो। Nested folders, clickable breadcrumbs, rename/re-parent और virtual file moves हों; originals या Telegram posts edit/delete न हों। Telegram upload/download अलग स्पष्ट user actions रहें; इंटरनेट लगता है।

Telegram adapter browser action से dynamically load हो; पहले prepareTelegramBrowser चलाओ। SSR import में GramJS runtime initialization नहीं। Direct sliced transfers और bounded previews बचाओ; GramJS की 512 KiB request सीमा न बढ़ाओ, duplicate chunk copies हटाओ, और save picker को मूल tap में async काम से पहले बुलाओ। Picker न हो तो पूरा bounded file रखकर स्पष्ट Save tap दिखाओ। PDF के नीचे progress दिखाओ और पूरी फ़ाइल मिलने पर browser tab खोलो; popup blocked हो तो ready bytes बचाकर Open PDF tap दो, अंदर का reader स्वतः मत खोलो। Image download में tap पर tab reserve करके पूरी फ़ाइल आने पर खोलो; बड़ी in-memory download के समय app खुला रखो और पूरा होने पर स्पष्ट Save/Open actions दो। Video को पूरा आने पर StudyViewer में खोलो। Oversize disk saves bounded और स्पष्ट रहें; proxy server, bot fallback या provider restrictions का bypass मत जोड़ो।

PROJECT_RECOVERY.md के सभी Telegram regression fixes बचाओ: connect() false तथा connected state की जाँच, 30-second handshake/network-inactivity bounds, OTP/2FA typing पर timer pause, Cancel और late-client cleanup, safe stage-specific errors, FloodWait seconds parsing और retry रोकना। केवल Promise.race से abandoned client जीवित मत छोड़ो।

API Hash, phone, OTP, 2FA, session और passphrase chat, GitHub, logs, screenshots, telemetry या catalog export में न जाएँ। Credentials केवल सुरक्षित app form में। Phone masked हो और persist न हो। Raw provider exceptions/cause बाहर न जाएँ। Active login memory में; opt-in saved vault passphrase-encrypted हो, unlock key कभी persist न हो। Save login for refresh सक्रिय client से बिना फिर OTP माँगे चले; reload पर passphrase unlock जरूरी हो। Lifetime session या zero hack risk की guarantee मत दो।

Channel sync में date/type/filename-caption keyword filters merging से पहले लगें। Local calendar-day start inclusive और next-day end exclusive हो। Source/filter बदलने पर pagination reset; हर पूरी scan page अगले request से पहले persist; repeated offsets reject; पुराने दिन पर early stop। Private/own sources केवल authorized account-discovered channels से। Website ingestion या PDF OCR search मौजूद मत बताओ।

My Library, My Space, Channels, Telegram Upload और Settings के अलग pages, shared root-mounted connection/transfer state, cube logo/favicon और supplied icons बचाओ। My Library पूरा indexed catalog है; My Space केवल वे items दिखाता है जिन्हें उपयोगकर्ता उसमें जोड़ता है या tag करता है (हटाया हुआ item केवल tag के कारण वापस नहीं आता), और केवल वे folders जो My Space में बने या जिनमें ऐसे items हैं। /index हमेशा My Library पर redirect हो, 404 नहीं। पुराने catalog items अपने-आप My Space में न दिखें। My Space में folders, tags, virtual moves और manual ordering बचाओ। Catalog folder/tag/size/view सहित filters URL में रहें; page बदलने पर Telegram disconnect या transfer abort न हो।

My Space folder creation offers six saved colors (navy, magenta, emerald, teal, green, blue); creating inside a folder makes a child there automatically. Keep clickable nested breadcrumbs, folders above files in the same location, and a destination-choice dialog for moving files or folders. Bookmarking adds the file to My Space, keeping its folder or creating/reusing General; unbookmarking leaves it in My Space. Color and optional creation time are backward-compatible catalog metadata only; virtual moves never touch original files. In cross-origin embedded previews, avoid `showDirectoryPicker` and use the directory-enabled file input fallback with an honest session-only notice.

Telegram PDF/video downloads expose a visible Cancel control; pass an AbortSignal through bounded chunk reads, stop between network chunks, discard partial files, close reserved tabs and abort incomplete disk writes. Keep the existing chunk and memory limits.

Channel-wise sidebar और ऊपर quick channel/type/date filters बचाओ। ये केवल indexed catalog छाँटते हैं, Telegram requests नहीं करते। ज्ञात ID/username aliases एक source, पुराने sources और Local files उपलब्ध रहें। URL filter/search/sort/page state, refresh/Back और inclusive 7/30-day तथा current-month ranges बचाओ। My Library के Date control में Specific date / Jump to date तथा दो तारीखों वाला From–To range, Sunday–Saturday calendar और month/year dropdowns बचाओ; चुने हुए local calendar day को exact-day filter करे और existing presets बने रहें। Scan filters अलग रखें; originals कभी न बदलें।

PDF के सामान्य Open file action में library में per-entry progress रखो; bytes मिलने के बाद reserveMediaTab से browser PDF खोलो और blocked popup पर उन्हीं ready bytes से Open PDF tap दो। अंदर का reader स्वतः मत खोलो। Images के लिए async read से पहले tab reserve करो। Three-dot menu में Preview और Download PDF for Lovable हटाए गए हैं; उन्हें वापस न जोड़ो। सामान्य Download, बाकी actions, video reader और बड़े file के explicit choices बचाओ। Completed previews को bounded in-tab cache में active StudyHub session तक reuse करो; persistent offline copies explicit ही रहें। 100 MiB सामान्य limit रखें और केवल mobile पर no-disk-picker स्थिति में 100–200 MiB तक explicit warning वाला memory Preview दें। Native PDF display browser-dependent है। Validated Telegram message वाली PDF rows में one-tap icon link रखें: 100 MiB तक outline icon और उससे बड़ी पर filled icon; local-only PDFs और non-PDFs पर न दिखाएँ। Open in Telegram अलग explicit action रहे; opening/copy और icon opening दोनों validated message URL लें। Video header fullscreen, fallback, collapsible timestamp notes और चार-second notices बचाओ।

मौजूदा limits बचाओ: 2 GiB upload target, 512 KiB transfer slices, 100 MiB remote preview/offline item, 500 MiB offline total और 10 MiB catalog import। बड़े remote media के लिए supported desktop browser में explicit direct-to-disk download; unlimited streaming का दावा नहीं। Interrupted current upload फिर शुरू होता है, completed-message records बचते हैं। सफल local PDF uploads का validated Telegram message reference catalog में रहे और Upload page पर Open in Telegram लिंक दिखे; media bytes persist न हों।

काम से पहले roadmap.md में scoped tasks दर्ज करो। केवल माँगा गया बदलाव करो; relevant rules के concrete tests बचाओ/बढ़ाओ और bun run test --maxWorkers=2 चलाओ। Recovery checklist के अनुसार desktop/mobile और वास्तविक account/published-origin checks करो जहाँ access उपलब्ध हो। Mock, synthetic file या पुराने test results को fresh authenticated end-to-end verification मत कहो। Credentials/device/permissions न हों तो checks blocked लिखो।

काम के बाद roadmap.md में वास्तविक स्थिति, PROJECT_RECOVERY.md में बदली हुई सीमाएँ/समाधान और AGENTS.md में बदले architecture rules अपडेट करो; इस prompt को उनसे consistent रखो। Secrets/media/browser data repository में न जोड़ो। Diff और tests जाँचकर बदलाव commit करो। GitHub connection या remote sync बिना प्रमाण verified मत कहो; publish अलग कार्रवाई है।
```

## My Space heading eye control

My Space का ऊपरी दाएँ Eye नियंत्रण केवल heading/counts/create-add actions hide/show करे। नियंत्रण छिपे हुए state में भी रहे, folders/PDFs/search सुरक्षित रहें और पसंद केवल existing browser-local helpers से hydration के बाद restore हो। Telegram और external Android reader logic न बदलें।

## प्रत्येक update पर छोटा prompt

Chapter/resource खोज में scan और catalog के shared normalized all-keyword metadata matcher को बचाएँ; underscores, punctuation, line breaks और case से परिणाम न छूटें। PDF के अंदर का OCR, MBI/DPP synonyms या पूरे unscanned channel की गिनती verified मत बताओ।

Channels के My sources में confirmed local-only Remove channel बचाएँ: source और उसी के Telegram-only indexed rows हटें, local files/folders तथा Telegram originals सुरक्षित रहें; ID/username aliases दोनों हटें और चुना source/scan reset हो। यह Telegram channel delete/leave action नहीं है।

My Library के छह quick filters का Filters टॉगल, right/down StudyGlyph, बंद होने पर active group count और स्थानीय remembered preference बचाएँ। Collapse से URL में लागू filters साफ न हों; search/sort/view count में न आएँ और size की min/max सीमा एक ही group हो।

Channel-scan recovery must preserve bounded transport recovery, one read-only retry for recognized interruptions, and numeric peer resolution from authorized dialogs only. Never retry permission/FloodWait/unknown failures or delete a saved login because a scan fails.

```text
AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़कर केवल यह बदलाव करो: [अपना बदलाव लिखें]। Local-first, बिना Lovable Cloud/app backend वाली architecture और सभी Telegram/media/security fixes बचाओ। संबंधित tests और उपलब्ध वास्तविक flows verify करो। बदले दस्तावेज़ तथा roadmap update करके commit करो; बाकी blockers साफ बताओ।
```

## Import पर छोटा prompt

```text
Attached repository snapshot को restore करो, नया सिस्टम मत बनाओ। पहले AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़ो। Lovable Cloud/app backend enable मत करो। Source, assets और lockfile बचाओ; केवल आवश्यक compatibility fixes करो। Catalog export अलग import होगा, local permissions फिर देनी होंगी और Telegram login/unlock नए origin पर अलग होगा। Recovery checklist चलाकर वास्तविक परिणाम और blocked checks बताओ।
```

## नए प्रोजेक्ट में import के लिए पूरा master prompt

```text
इस repository के मौजूदा Studywithanuj सिस्टम को restore करो, नया सिस्टम मत बनाओ और न ही architecture बदलो।

सख्त नियम (Strict Rules - बिल्कुल न तोड़ें):
1. 100% Local-First Architecture:
   - कोई भी backend (Lovable Cloud, Supabase, external database, auth backend या AI Gateway) बिल्कुल न जोड़ें और न ही enable करें।
   - यह ऐप पूरी तरह यूजर के ब्राउज़र आधारित है (IndexedDB, browser memory और direct browser Telegram MTProto via gramjs)।

2. vite.config.ts को बिल्कुल न छुएं:
   - nodePolyfills सेटिंग्स और { crypto: "telegram/crypto/crypto.js" } ओवरराइड को कभी न हटाएं या बदलें। इसके बिना Telegram MTProto ब्राउज़र में क्रैश हो जाएगा।

3. काम शुरू करने से पहले अनिवार्य दस्तावेज़ पढ़ें:
   - सबसे पहले AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़ें।
   - हर बदलाव से पहले और बाद में `bun run test` चलाएं; सभी टेस्ट हमेशा पास रहने चाहिए और अपेक्षित संख्या इसी checkout के test output से जाँचें।

4. मौजूदा आर्किटेक्चर और हालिया फीचर्स सुरक्षित रखें:
   - My Space Layout: Search/sort बार सबसे ऊपर (breadcrumb के ऊपर) है; Root स्तर पर केवल फ़ोल्डर्स दिखते हैं, कोई खुली फ़ाइल अलग से नहीं दिखती; बिना फ़ोल्डर वाली फ़ाइलें स्वतः "General" फ़ोल्डर में जाती हैं।
   - Mobile Back Navigation: PDF/Video viewer खुला होने पर फ़ोन का hardware Back बटन सिर्फ viewer बंद करता है, ऐप या पेज से बाहर नहीं जाता।
   - PDF Resume: पढ़ी जा रही PDF का आखिरी पेज याद रहता है और वहीं से दोबारा खुलती है ("Back to page 1" विकल्प के साथ)।
   - One-tap Clear: My Library और My Space दोनों सर्च बार में एक टैप में 'X' बटन से सर्च साफ़ होती है और फ़ोकस बना रहता है।
   - Bulk Actions: चुनी गई फ़ाइलों पर एक साथ "Add to My Space" और "Add tag" की सुविधा।
   - Folder Access Re-grant: ब्राउज़र रीलोड के बाद लोकल फ़ोल्डर की अनुमति दोबारा माँगने का बैनर व सेटिंग्स बटन।
   - Backup Reminder: हर 7 दिन में कैटलॉग बैकअप का हल्का रिमाइंडर।
   - Telegram & Memory: Offline, reconnecting और session revoked के अलग-अलग स्पष्ट संदेश; Logout या फ़ाइल हटने पर temporary memory cache की तत्काल सफ़ाई।
   - Telegram reconnect: GramJS की live transport स्थिति दिखाएँ; interrupted read-only action को recovery के बाद केवल एक बार retry करें; 60 सेकंड में recovery न हो और device-saved login हो तो नया client restore करें। Upload, forward या delete को auto-retry न करें, ताकि duplicate न बनें।
   - My Space & Bookmarks: बुकमार्क करने से फ़ाइल My Space में जुड़ती है; बुकमार्क हटाने पर My Space से फ़ाइल कभी बाहर नहीं निकलती।
   - 40 GB Local Folder Safety: लोकल फ़ोल्डर से केवल handles और metadata persist होते हैं, बड़े File Blobs कभी IndexedDB में डुप्लीकेट नहीं होते।
   - Telegram Security: Phone masked रहता है, API Hash या unencrypted session कभी चैट, logs या export में नहीं जाते; encrypted vault केवल यूजर के passphrase से ही अनलॉक होता है।

केवल माँगा गया बदलाव करो, संबंधित tests पास रखो, और दस्तावेज़ (roadmap.md / PROJECT_RECOVERY.md / AGENTS.md) अपडेट करके commit करो।
```

सावधानी: नया प्रोजेक्ट नए URL/origin पर खुलता है, इसलिए पुराने ब्राउज़र का IndexedDB catalog, सहेजा Telegram login और local folder permissions साथ नहीं आते। Settings से Import catalog करें, folders फिर चुनें और Telegram दोबारा connect करें।

## दस्तावेज़ों की जिम्मेदारी

My Library Collection toggle uses the existing disclosure with an independent preference key; folder cards alone collapse, never PDF results or filters. Keep long Move dialog titles wrapping within the phone viewport and all destination/submit controls reachable.

Normal native PDF opens respect Android's chosen default reader via ACTION_VIEW; the explicit Open with menu forces the chooser only on demand. Never force a chooser on every open or claim the app can silently set OS defaults. Android owns its Just once/Always selection UI.

Native PDF/image copies use bounded sequential Capacitor Filesystem slices and the installed-reader chooser, not capacitor-blob-writer/local HTTP or full-file base64. Keep ready PDF retries and unchanged offline limits. All Telegram message actions use TelegramMessageAnchor to launch the Telegram application inside Android without a browser fallback; website/copy links remain canonical HTTPS. Device crash resolution requires actual phone evidence, not a passing web test.

The Capacitor Android app (`com.studywithanuj.app`) is built only by `.github/workflows/android-apk.yml` from `bun run build:apk-web`; pages are packaged inside the APK, no backend or remote server URL, `vite.config.ts` untouched, icon copies in `capacitor/icons`. Inside that app PDFs/images are handed to the phone's own apps through `native-file-open.ts`; the website keeps the browser PDF tab. Signing uses GitHub secrets only. The older website-wrapper APK updates are packaged outside the repository and signed locally with the existing identity. Never put keystores or passwords in app source, replace native browser PDF behavior, or claim fullscreen/trust checks prove the reported Android browser toolbar is gone; that requires device evidence.

APK packaging must use the fresh `_shell.html` and assets together: standard Nitro outputs `.output/public`, Lovable uses `dist/client`; both become `dist/capacitor`. Preserve `scripts/capacitor-output.mjs` and its layout regression tests. Never replace a missing SPA shell with a website index.

Keep icon generation mandatory and run `scripts/fix-android-icons.mjs` afterward: normal and round adaptive launcher backgrounds must resolve to the defined Android color, not missing mipmap resources. Preserve the cube foreground and existing signing identity. The four polished workspace skills guide audits, deep links, crash checks and offline use; adding a skill does not enable a new app feature.

Preserve explicit PDF menu offline saving/removal within the existing Cache Storage budgets; saved bytes must be read before an expired session-picked local file after refresh. Settings Refresh app saves the catalog before reload and is disabled during active work or unsaved downloads. Telegram labels must agree across screens; clear only the recorded reconnect warning on a fresh connected event, preserving write-retry precautions and all existing MTProto logic. Never put personal API key, API ID, API Hash or mobile number in GitHub.

| दस्तावेज़ | भूमिका |
|---|---|
| `AGENTS.md` | भविष्य के agents के architecture नियम और अनिवार्य reading |
| `LOVABLE_SYSTEM_PROMPT.md` | इस फ़ाइल के reusable import/update prompts |
| `PROJECT_RECOVERY.md` | सुविधाएँ, पुराने Telegram bugs के exact code-level fixes, सीमाएँ और verification checklist |
| `roadmap.md` | खुले काम, blockers और उपलब्ध historical evidence |
| `README.md` | शुरुआत, documentation links और development commands |

## GitHub sync की सही सीमा

- उपयोगकर्ता ने GitHub पर code भेजने की पुष्टि की है; agent इससे connection status या remote में नवीनतम commit होने की पुष्टि नहीं कर सकता।
- Active Git sync होने पर connected branch के code और markdown commits sync होते हैं। दूसरे branch के changes के लिए merge/branch selection आवश्यक है। Draft होने पर acceptance/merge आवश्यक हो सकता है।
- Project settings → Git और GitHub की connected branch में नवीनतम commit तथा ये दस्तावेज़ जाँचें। केवल commit करना remote delivery या publishing का प्रमाण नहीं।
- Markdown reference अपने-आप नई सुविधाएँ नहीं बनाता या tests नहीं चलाता; हर बदलाव करने वाले agent को इसे पढ़कर अद्यतन करना होगा।
- Code sync में catalog, encrypted vault, folder permissions और media bytes शामिल नहीं। अलग Export catalog तथा independent media backup रखें। API credentials/session कभी repository में न रखें।
- नए project में import उपलब्ध होने पर repository ZIP upload करें; पुराने browser origin का data साथ नहीं आएगा। Git sync नया project जोड़ते समय नया repository बना सकता है; पुराने repository को अपने-आप दोबारा link होने का वादा नहीं।

## Release / recovery acceptance

`PROJECT_RECOVERY.md` की पूरी checklist authoritative है। कम-से-कम source/lockfile/assets, tests, local import/export read-back, direct media opening, download-completion opening, mobile का अलग Save tap, video fullscreen, auth timeout/cancel, encrypted refresh restore, filtered scan और authorized transfer जाँचें। Published HTTPS origin पर फिर परीक्षण करें। पहले दर्ज 86 passing tests और 1,714-item scan historical evidence हैं, हर नई release का fresh proof नहीं। Biology merge/pin, real 40 GB transfer और बाकी blocked काम पूर्ण घोषित न करें।
## Single-page catalog and Today
My Library and My Space render all filtered metadata on one scrollable page without Previous/Next controls; legacy page URL values never hide results. Today uses the local calendar day with inclusive start and exclusive next-day end. No file bytes load from listing alone, and existing media limits remain unchanged. Success notices appear at the top with safe-area spacing.

## Bounded image grid and clear icon
Visible image cards show 256px-wide session thumbnails from already-authorized local files, explicit offline copies or loaded preview bytes only. Two decodes run at once; sources over 10 MiB and extreme resized heights are skipped. URLs release on scroll-out/replacement/unmount; no Telegram requests, permission prompts or persistent thumbnail cache. Size badges remain visible even with the fallback icon. The blue filter-lines/orange-dot icon replaces Clear text while retaining the existing reset action and accessible label.

## Explicit saved PDF reader
Native Settings lists only installed PDF-compatible exported activities through StudyPdfReader. An explicitly saved per-app choice persists in the existing browser-local preference helpers; normal PDF hand-off targets it without a chooser. Change/Remove is available; removal returns to Android default and Open with always bypasses the saved choice. No system-default change, installed-package-wide permission, backend or internal PDF reader. Missing/uninstalled readers show a fixed actionable error. The generated Android project receives the plugin and narrow PDF intent query through scripts/setup-pdf-reader.mjs. Actual installed-reader launch needs a phone.
