# Studywithanuj — Lovable के लिए स्थायी recovery और update निर्देश

यह repository के साथ रहने वाला निर्देश-पत्र है, अपने-आप चलने वाला prompt नहीं। नए import या update पर नीचे का prompt दें। केवल GitHub में फ़ाइल रखने से हर AI इसे स्वतः पढ़ेगा, इसकी गारंटी नहीं; `AGENTS.md` और `README.md` भी इसे पढ़ने का निर्देश देते हैं।

## कॉपी करने योग्य master prompt

```text
इस repository के मौजूदा Studywithanuj सिस्टम को सुरक्षित रखते हुए मेरा माँगा हुआ बदलाव करो; इसे नए सिरे से मत बनाओ।

सबसे पहले AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़ो। फिर बदलाव से संबंधित source, tests, package.json, bun.lock और configuration पढ़ो। वास्तविक code snapshot exact recovery का आधार है; prompt अकेले exact code वापस नहीं बना सकता।

इस सिस्टम में Lovable Cloud या कोई app database/auth/storage backend जोड़ना या enable करना नहीं है। Telegram login को Lovable login से बदलना नहीं है। IndexedDB, browser memory, user-selected local files और direct browser Telegram MTProto ही मौजूदा study workflow हैं। Telegram बाहरी सेवा है; TanStack Start hosting/SSR मौजूद है, इसलिए किसी भी प्रकार का server नहीं है ऐसा दावा नहीं करना। किसी नए अनुरोध में backend अनिवार्य लगे तो पहले उसकी आवश्यकता समझाओ और अलग स्पष्ट अनुमति लो; स्वतः architecture मत बदलो।

TanStack Start/Router, shared shell, route metadata, existing design और uploaded icons बचाओ। कोई दूसरा router, नया landing page या UI rewrite मत जोड़ो। Dependency lockfile और browser polyfills बिना कारण मत बदलो।

Local folder linking/indexing से केवल handles और metadata persist हों; 40 GB File blobs को IndexedDB में duplicate या silently upload मत करो। Nested folders, clickable breadcrumbs, rename/re-parent और virtual file moves हों; originals या Telegram posts edit/delete न हों। Telegram upload/download अलग स्पष्ट user actions रहें; इंटरनेट लगता है।

Telegram adapter browser action से dynamically load हो; पहले prepareTelegramBrowser चलाओ। SSR import में GramJS runtime initialization नहीं। Direct sliced transfers और bounded previews बचाओ; GramJS की 512 KiB request सीमा न बढ़ाओ, duplicate chunk copies हटाओ, और save picker को मूल tap में async काम से पहले बुलाओ। Picker न हो तो पूरा bounded file रखकर स्पष्ट Save tap दिखाओ। 100 MiB तक Telegram PDF/image download में tap पर tab reserve करके पूरी फ़ाइल आने पर खोलो; इससे बड़ी in-memory download के समय app खुला रखो और पूरा होने पर स्पष्ट Save/Open actions दो। Video को पूरा आने पर StudyViewer में खोलो। Oversize disk saves bounded और स्पष्ट रहें; proxy server, bot fallback या provider restrictions का bypass मत जोड़ो।

PROJECT_RECOVERY.md के सभी Telegram regression fixes बचाओ: connect() false तथा connected state की जाँच, 30-second handshake/network-inactivity bounds, OTP/2FA typing पर timer pause, Cancel और late-client cleanup, safe stage-specific errors, FloodWait seconds parsing और retry रोकना। केवल Promise.race से abandoned client जीवित मत छोड़ो।

API Hash, phone, OTP, 2FA, session और passphrase chat, GitHub, logs, screenshots, telemetry या catalog export में न जाएँ। Credentials केवल सुरक्षित app form में। Phone masked हो और persist न हो। Raw provider exceptions/cause बाहर न जाएँ। Active login memory में; opt-in saved vault passphrase-encrypted हो, unlock key कभी persist न हो। Save login for refresh सक्रिय client से बिना फिर OTP माँगे चले; reload पर passphrase unlock जरूरी हो। Lifetime session या zero hack risk की guarantee मत दो।

Channel sync में date/type/filename-caption keyword filters merging से पहले लगें। Local calendar-day start inclusive और next-day end exclusive हो। Source/filter बदलने पर pagination reset; हर पूरी scan page अगले request से पहले persist; repeated offsets reject; पुराने दिन पर early stop। Private/own sources केवल authorized account-discovered channels से। Website ingestion या PDF OCR search मौजूद मत बताओ।

My Library, My Space, Channels, Telegram Upload और Settings के अलग pages, shared root-mounted connection/transfer state, cube logo/favicon और supplied icons बचाओ। My Library पूरा indexed catalog है; My Space केवल वे items दिखाता है जिन्हें उपयोगकर्ता उसमें जोड़ता है या tag करता है (हटाया हुआ item केवल tag के कारण वापस नहीं आता), और केवल वे folders जो My Space में बने या जिनमें ऐसे items हैं। /index हमेशा My Library पर redirect हो, 404 नहीं। पुराने catalog items अपने-आप My Space में न दिखें। My Space में folders, tags, virtual moves और manual ordering बचाओ। Catalog folder/tag/size/view सहित filters URL में रहें; page बदलने पर Telegram disconnect या transfer abort न हो।

My Space folder creation offers six saved colors (navy, magenta, emerald, teal, green, blue); creating inside a folder makes a child there automatically. Keep clickable nested breadcrumbs, folders above files in the same location, and a destination-choice dialog for moving files or folders. Bookmarking adds the file to My Space, keeping its folder or creating/reusing General; unbookmarking leaves it in My Space. Color and optional creation time are backward-compatible catalog metadata only; virtual moves never touch original files. In cross-origin embedded previews, avoid `showDirectoryPicker` and use the directory-enabled file input fallback with an honest session-only notice.

Telegram PDF/video downloads expose a visible Cancel control; pass an AbortSignal through bounded chunk reads, stop between network chunks, discard partial files, close reserved tabs and abort incomplete disk writes. Keep the existing chunk and memory limits.

Channel-wise sidebar और ऊपर quick channel/type/date filters बचाओ। ये केवल indexed catalog छाँटते हैं, Telegram requests नहीं करते। ज्ञात ID/username aliases एक source, पुराने sources और Local files उपलब्ध रहें। URL filter/search/sort/page state, refresh/Back और inclusive 7/30-day तथा current-month ranges बचाओ। Scan filters अलग रखें; originals कभी न बदलें।

PDF/images के सामान्य Open file action में reserveMediaTab से async read से पहले tab reserve करो। Three-dot menu का Preview supported Telegram PDF/image/video को StudyViewer में temporary memory से दिखाए; device पर automatic save नहीं। Completed previews को bounded in-tab cache में active StudyHub session तक reuse करो; persistent offline copies explicit ही रहें। 100 MiB सामान्य limit रखें और केवल mobile पर no-disk-picker स्थिति में 100–200 MiB तक explicit warning वाला memory Preview दें। Native PDF display browser-dependent है। Open in Telegram अलग explicit action रहे; opening/copy दोनों telegramMessageLink का वही validated URL लें। Video header fullscreen, fallback, collapsible timestamp notes और चार-second notices बचाओ।

मौजूदा limits बचाओ: 2 GiB upload target, 512 KiB transfer slices, 100 MiB remote preview/offline item, 500 MiB offline total और 10 MiB catalog import। बड़े remote media के लिए supported desktop browser में explicit direct-to-disk download; unlimited streaming का दावा नहीं। Interrupted current upload फिर शुरू होता है, completed-message records बचते हैं।

काम से पहले roadmap.md में scoped tasks दर्ज करो। केवल माँगा गया बदलाव करो; relevant rules के concrete tests बचाओ/बढ़ाओ और bun run test --maxWorkers=2 चलाओ। Recovery checklist के अनुसार desktop/mobile और वास्तविक account/published-origin checks करो जहाँ access उपलब्ध हो। Mock, synthetic file या पुराने test results को fresh authenticated end-to-end verification मत कहो। Credentials/device/permissions न हों तो checks blocked लिखो।

काम के बाद roadmap.md में वास्तविक स्थिति, PROJECT_RECOVERY.md में बदली हुई सीमाएँ/समाधान और AGENTS.md में बदले architecture rules अपडेट करो; इस prompt को उनसे consistent रखो। Secrets/media/browser data repository में न जोड़ो। Diff और tests जाँचकर बदलाव commit करो। GitHub connection या remote sync बिना प्रमाण verified मत कहो; publish अलग कार्रवाई है।
```

## प्रत्येक update पर छोटा prompt

My Library के छह quick filters का Filters टॉगल, right/down StudyGlyph, बंद होने पर active group count और स्थानीय remembered preference बचाएँ। Collapse से URL में लागू filters साफ न हों; search/sort/view count में न आएँ और size की min/max सीमा एक ही group हो।

Channel-scan recovery must preserve bounded transport recovery, one read-only retry for recognized interruptions, and numeric peer resolution from authorized dialogs only. Never retry permission/FloodWait/unknown failures or delete a saved login because a scan fails.

```text
AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़कर केवल यह बदलाव करो: [अपना बदलाव लिखें]। Local-first, बिना Lovable Cloud/app backend वाली architecture और सभी Telegram/media/security fixes बचाओ। संबंधित tests और उपलब्ध वास्तविक flows verify करो। बदले दस्तावेज़ तथा roadmap update करके commit करो; बाकी blockers साफ बताओ।
```

## Import पर छोटा prompt

```text
Attached repository snapshot को restore करो, नया सिस्टम मत बनाओ। पहले AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md और roadmap.md पढ़ो। Lovable Cloud/app backend enable मत करो। Source, assets और lockfile बचाओ; केवल आवश्यक compatibility fixes करो। Catalog export अलग import होगा, local permissions फिर देनी होंगी और Telegram login/unlock नए origin पर अलग होगा। Recovery checklist चलाकर वास्तविक परिणाम और blocked checks बताओ।
```

## दस्तावेज़ों की जिम्मेदारी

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