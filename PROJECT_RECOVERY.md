# Studywithanuj — सिस्टम समझने और वापस लाने की गाइड

## Collection और Move नियंत्रण
My Space में ऊपरी दाएँ Eye बटन केवल शीर्षक, counts और add/create actions छिपाता/दिखाता है। बटन हमेशा उपलब्ध रहे; नीचे search, folders और PDFs नहीं छिपें। पसंद hydration के बाद existing local preference helpers से पढ़ी जाती है; Telegram/catalog में बदलाव न हो।
My Library में Collection, Filters जैसा अलग remembered toggle है; केवल folder cards छिपते हैं, PDF list और लागू filters नहीं बदलते। Move खिड़की लंबे नाम wrap करती है और छोटे फ़ोन पर पूरा Move here बटन दिखाती है। Create, Rename और virtual PDF moves दोनों screen sizes पर synthetic metadata से verified हैं; वास्तविक Telegram account/Android checks अलग हैं।

यह फ़ाइल भविष्य के Lovable को मौजूदा प्रोजेक्ट समझाने के लिए है। पहले `AGENTS.md`, यह गाइड और `roadmap.md` पढ़ें; फिर संबंधित वास्तविक कोड और परीक्षण पढ़ें। किसी पुराने चैट के आश्वासन को सत्यापित परिणाम न मानें।

Reusable master/import/update prompts `LOVABLE_SYSTEM_PROMPT.md` में हैं; हर बदलाव और import से पहले उसे भी पढ़ें। सभी संदर्भ repository में code के साथ रखें और बदले व्यवहार के साथ अद्यतन करें।

## 1. बिल्कुल यही सिस्टम वापस कैसे आएगा?

### Native hand-off safety (13 December 2026)

Normal PDF opens use `openWithDefault: true` (Android ACTION_VIEW): an existing default reader is respected, or Android offers its default-selection resolver. The explicit PDF menu “Open with…” uses `openWithDefault: false` to show a chooser even with a default. “Always” availability/wording is owned by the device OS; Studywithanuj never silently sets a default or stores installed reader IDs. The website's PDF opening is unchanged.

The phone recording shows Android “keeps stopping” during PDF loading, not a confirmed JS error; native cause is unknown without logcat. `native-file-open.ts` no longer uses capacitor-blob-writer or its local HTTP server. It copies 384 KiB slices sequentially with Capacitor Filesystem, verifies final byte count, discards incomplete temporary copies, blocks simultaneous hand-offs and opens the installed-reader chooser. Existing offline copies and memory limits remain unchanged. Ready native PDF bytes remain available for an explicit retry; browser PDF tabs are unchanged. All message-opening paths use TelegramMessageAnchor: canonical HTTPS catalog links become `tg://resolve` or `tg://privatepost` through AppLauncher inside the APK, never an embedded-browser fallback. No file upload, auto-join, incoming app-link scheme, new backend or MTProto authentication change. A rebuilt APK and actual phone verification are required; these precautions do not establish the cause or prove the recorded crash resolved.

- **सटीक कोड का स्रोत GitHub का सुरक्षित repository और उसका commit है, केवल prompt नहीं।** उसी snapshot में source, `public/` के assets, `package.json`, `bun.lock`, configuration और tests रखें। दोबारा शून्य से लिखने पर वही कोड या व्यवहार मिलने की गारंटी नहीं है।
- Lovable की **Project settings → Git** में GitHub जोड़ना उपयोगकर्ता का काम है। इससे नया private repository बनता है; यह गाइड लिखना GitHub connection का प्रमाण नहीं है। Sync स्थिति और नवीनतम commit GitHub पर स्वयं जाँचें।
- GitHub से **Code → Download ZIP** लें। Lovable dashboard में **+ → Import project to Lovable → Upload code**, यदि यह विकल्प खाते में उपलब्ध हो, से आयात करें। Import सुविधा का rollout सभी खातों में एक साथ उपलब्ध नहीं है।
- आयात के बाद पहले existing implementation बचाएँ; dependency lockfile और configuration को बिना कारण बदलना या UI फिर से बनाना नहीं है। Local setup: `bun install --frozen-lockfile`, फिर `bun run dev`; परीक्षण: `bun run test --maxWorkers=2`।
- GitHub code backup में **ब्राउज़र का catalog, Telegram login, local folder permissions या media bytes नहीं आते**। अलग **Export catalog** आवश्यक है। वास्तविक स्थानीय/Telegram फ़ाइलों का स्वतंत्र backup भी रखें।
- Catalog import 10 MiB से अधिक JSON स्वीकार नहीं करता। मूल folder दोबारा चुनना और permissions देना पड़ सकता है। नए domain/device/browser पर encrypted login अपने-आप नहीं आता; सुरक्षित form में दोबारा login करें। Credentials या session को GitHub/ZIP/catalog में जोड़कर इस सीमा को पार न करें।

### नए Lovable में चिपकाने के लिए पुनर्स्थापना निर्देश

> यह नया design request नहीं, attached repository snapshot की recovery है। पहले AGENTS.md, PROJECT_RECOVERY.md और roadmap.md पढ़ो। वास्तविक source और bun.lock को authoritative मानो। मौजूदा TanStack Start, local-first storage, सुरक्षित browser-only Telegram adapter और direct PDF/image tabs को जस का तस रखो। पुराने Telegram timeout, cancellation, FloodWait, refresh unlock और scan pagination fixes हटाना मत। इस गाइड की verification checklist के अनुसार tests और वास्तविक browser checks करो। account/device की आवश्यकता वाले checks बिना credentials के verified मत बताओ; secrets केवल सुरक्षित app form में उपयोगकर्ता भरेगा। केवल आयात के कारण आवश्यक compatibility fixes करो और उनका कारण बताओ। prompt से exact recovery, lifetime session, unlimited storage या zero security risk का दावा मत करो।

## 2. सिस्टम का मूल उद्देश्य और मौजूद सुविधाएँ

यह local-first, विज्ञापन-मुक्त personal study library है; Telegram इसका external media source/destination है, Lovable workspace का Files storage नहीं।

| क्षेत्र | मौजूदा व्यवहार |
|---|---|
| स्थानीय सामग्री | पूरा folder link/index; PDFs, images, videos; स्थानीय bytes का silent upload नहीं |
| Files library | Grid/compact list, खोज, sort, filters, multi-select, overflow menu, bookmarks |
| Collections | Virtual folders/subfolders, ordering, tags, notes; original files/posts को move/delete नहीं करते |
| Telegram | सुरक्षित API ID/Hash form, OTP/2FA, public search और account-accessible private/own channels |
| Sync | सीमित page scan या Scan all remaining; तारीख/type/filename-caption keyword; हर पूरी page सहेजना |
| चैनलवार पढ़ाई | Desktop sidebar में चैनल और कुल फ़ाइल संख्या; mobile/desktop पर ऊपर Channel, Media type और Date range; Local files अलग |
| PDF/image | local/offline/remote bytes से नया browser tab; compact StudyViewer नहीं |
| Video | bounded media preview, controls, header fullscreen/fallback, collapsible timestamp notes |
| Telegram link | स्पष्ट Open in Telegram और Copy Telegram link; PDF cards पर 100 MiB तक outline तथा उससे बड़ी PDF पर filled one-tap icon; सभी उसी validated message के लिए |
| Transfers | स्पष्ट upload queue, pause/resume, completed-message records, explicit download/forward; confirmed local PDF uploads का Telegram link Upload page पर |
| Offline | उपयोगकर्ता द्वारा चुनी सीमित cached copies; remove offline copy |
| Recovery | Export/Import catalog; optional encrypted login, refresh पर passphrase unlock |

### Backend का सही अर्थ

- **स्थायी architecture नियम:** Lovable Cloud या app database/auth/storage backend स्वतः enable/add नहीं करना है। मौजूदा local-first/direct Telegram workflow बचाएँ; भविष्य में इसकी जरूरत पड़े तो पहले अलग स्पष्ट अनुमति लें।
- इस destination में Lovable Cloud infrastructure पहले से enabled है, लेकिन application उसका database/auth/storage उपयोग नहीं करती। Cloud को disable/delete नहीं किया गया; live table state उपलब्ध tools से verify नहीं हुई। Study data और Telegram operations browser में हैं; Telegram स्वयं बाहरी server सेवा है।
- Framework **TanStack Start** है और hosting/SSR server runtime मौजूद है; इसलिए “किसी भी प्रकार का server बिल्कुल नहीं है” कहना सही नहीं। Study files के लिए custom intermediary storage/API आवश्यक नहीं है।
- Catalog metadata IndexedDB में **सामान्य validated metadata** है, उसका पूरा catalog AES-encrypted नहीं है। **केवल opt-in Telegram credential/session vault encrypted है।**
- API Hash और session सक्रिय उपयोग के दौरान memory में आवश्यक हैं। फोन/OTP/2FA/passphrase को persist/export/log नहीं करना है; Telegram को sign-in हेतु फोन देना आवश्यक है।

## 3. जिम्मेदारियों का नक्शा

| फ़ाइल | जिम्मेदारी |
|---|---|
| `src/routes/index.tsx`, `space.tsx`, `channels.tsx`, `upload.tsx`, `settings.tsx` | My Library, My Space, Channels, Telegram Upload और Settings के अलग pages तथा metadata |
| `src/routes/__root.tsx` | साझा shell, Outlet, providers; content route का विकल्प नहीं |
| `src/components/study-hub.tsx` | root में एक बार mounted shared library/setup/scan/transfer state; StudyWorkspaceContext से pages को views |
| `src/lib/study-search.ts` | root में shared validated filter/search/folder/size/tag/view state; page edit उसी current page पर रहे |
| `src/lib/media-memory-cache.ts` | Active app session में completed-preview reuse: अधिकतम 3 items/100 MiB; persistent या auto-download नहीं |
| `src/components/study-file-entry.tsx` | Grid/list item और समान action menu |
| `src/components/study-viewer.tsx` | मुख्यतः video/अन्य media; PDF/image का default path नहीं |
| `src/lib/local-pdf-store.ts` | directory handles, local File access, IndexedDB, explicit offline cache, disk save |
| `src/lib/study-library.ts` | catalog validation, optional folder color/creation metadata, virtual organization and moves |
| `src/lib/browser-runtime.ts` | GramJS import से पहले browser runtime preparation |
| `src/lib/telegram-bridge.ts` | direct MTProto, auth/restore, discovery, scan, transfer adapter |
| `src/lib/telegram-security.ts` | सुरक्षित error mapping, FloodWait parsing, deadlines, secure-browser guards |
| `src/lib/session-vault.ts` | passphrase encryption/decryption; plaintext persistence नहीं |
| `src/lib/open-media-tab.ts` | synchronous reserved tab और Blob lifecycle |
| `src/lib/telegram-plan.ts` | natural-order metadata-only batches/manifests; implicit upload नहीं |
| `src/test/` | व्यवहार और regression tests |

### Multi-page workspace (December 2026 update)

- My Library's six quick-filter controls have a Filters disclosure using StudyGlyph right/down arrows. The UI-only expanded preference is stored locally through local-pdf-store.ts and read after hydration; collapse does not alter URL filters. The collapsed label counts Source, Type, Date, Folder, Tag and Size groups (min/max together), excluding search/sort/view. Motion respects reduced-motion preferences.

- My Library में nested folders/create/rename/remove/re-parent, clickable breadcrumbs, folder-targeted local import, virtual file moves, Grid/List और Notion-style Source/Type/Date/Folder/Size/Tag filters हैं। Tags and notes existing file menu में हैं; PDF full-text search या new AND/OR query builder नहीं जोड़ा गया।
- My Space local catalog का opt-in reading collection है: केवल manually added items दिखते हैं; पुराने/अन्य Library items अपने-आप शामिल नहीं होते। Library menu से item जोड़ें, My Space के “Add from My Library” से पुराने items चुनें, या My Space पर नए local files import करें। जोड़ना IndexedDB metadata में सुरक्षित होता है; item menu से My Space से हटाने पर वह My Library में रहता है। Folders, tags, virtual moves और manual ordering बने रहते हैं; originals या Telegram posts नहीं बदलते। Walkthrough केवल inspiration था, exact UI copy नहीं की गई।
- My Space folders use a saved six-color palette, optional creation timestamps, clickable nested breadcrumbs and a current-location view with folders before files. Folder and file move dialogs choose a destination. In a cross-origin embedded preview, folder linking falls back from `showDirectoryPicker` to a directory-enabled file input and discloses session-only access.
- Bookmarking puts a file in My Space (preserving its folder or using General); removing its bookmark does not remove My Space membership.
- Telegram chunked PDF/video downloads show Cancel; cancellation stops before the next chunk, closes reserved tabs, aborts incomplete disk writes and discards buffered data. A currently in-flight Telegram request may finish its current chunk before the stop is observed; no transfer is resumed automatically.
- Opt-in membership was verified at 411×745 with a metadata-only imported catalog: My Space started empty; add/remove kept the Library entry; the selection returned after reload; and direct local import appeared only in the selected Space list. `bun run test --maxWorkers=2`: 132/132 passed. This did not exercise Telegram media fetching.
- Channels पर discovery और existing bounded scans; Telegram Upload पर local selection/drop area, destination और existing explicit pause/resume upload queue; Settings पर connection, vault, catalog import/export और explicit offline-copy clearing हैं।
- Root में StudyHub एक बार mounted है; routes बदलने से connection/selected Files/transfer state unmount नहीं होते। Refresh अभी भी memory-only login/selected Files खोता है; vault unlock और local reselection की पुरानी सीमाएँ वही हैं।
- Uploaded white isometric cube (export_2/svg-38.png) header और resized public/favicon.png में है; ZIP में PNG assets हैं, raw SVG नहीं। Uploaded matching icons CDN pointers हैं।
- Startup offline cache की keys पढ़ता है, हर media Blob नहीं। Local session File सीधे reuse होता है; completed remote previews का in-tab cache अधिकतम 3 items/100 MiB रखता है और StudyHub mounted रहने तक repeat opens में reuse होता है, फिर unmount पर clear होता है। Cache केवल explicit open/download के बाद भरता है; कोई background fetch या auto-save नहीं। Reload के बाद पुन: उपयोग के लिए explicit offline copy चाहिए। Large preview/download, Telegram 512 KiB और offline limits बदले नहीं।
- Desktop 1280×1800 और mobile 411×721 browser checks: actual synthetic local file import into folder, rename, URL filters/reload, pages/direct loads, catalog export/import read-back, local image display और PDF Blob-tab navigation pass। Native Android PDF plugin और real Telegram authenticated transfers unverified हैं।

## 4. Telegram में आई समस्याएँ और लागू समाधान

### A. Import/runtime समस्या: Buffer/process और browser-only dependency

- GramJS को SSR render/module evaluation में runtime setup के साथ import न करें। Hub में type-only import सुरक्षित है; runtime import browser action से होता है।
- पहले dynamically `prepareTelegramBrowser()` चलाएँ, उसके बाद Telegram adapter dynamically import करें। यह Buffer/process/global तैयार करता है।
- `vite.config.ts` में existing node-polyfills, `crypto` alias और node-polyfills का `crypto` override (`telegram/crypto/crypto.js`) बचाएँ। override के बिना built/published bundle में `crypto` खाली module बनता है और Connect पर "This browser could not run Telegram sign-in" आता है, जबकि editor preview ठीक चलता है; इसलिए sign-in को built bundle पर भी जाँचें। duplicate TanStack/React/Tailwind plugins, दूसरा router या असंबंधित bundler setup न जोड़ें।
- वर्तमान configuration package और lockfile को देखें; पुराने prompt में दिया Vite version actual installed version का प्रमाण नहीं है।

### B. “Connect” अटकना: handshake false, timeout और late connection

- GramJS `client.connect()` retries के बाद false दे सकता है; केवल exception न आने को success न मानें। `connectForAuth()` return और `client.connected` जाँचता है।
- `withTelegramConnectionDeadline()` handshake को **30 सेकंड** तक सीमित रखता है। failure/timeout/cancel पर client disconnect होता है।
- यदि abandoned connection बाद में सफल हो जाए, cancellation guard उसे दोबारा disconnect करता है। उससे OTP माँगना या पुरानी request को नई connection मानना नहीं है।
- केवल Promise.race लगाकर network client जीवित छोड़ देना पुरानी समस्या वापस लाएगा।

### C. OTP/2FA के बीच button freeze और Cancel

- `withTelegramAuthorizationDeadline()` **30 सेकंड network inactivity** bound रखता है।
- OTP/2FA input माँगने से पहले timer pause और user answer के बाद resume होता है; यह user typing के लिए 30 सेकंड का deadline नहीं है।
- Connecting state में Cancel उपलब्ध रहे। pending input, busy state और sensitive fields सही cleanup हों; बंद dialog की request वापस UI बदलने न लगे।
- `telegram-auth-connection.test.ts` और security tests में stalled request, false connect, cancellation और late completion cases बचाएँ।

### D. बार-बार generic sign-in failure और FloodWait

- “Telegram sign-in failed…” अपने-आप गलत password या rate limit का प्रमाण नहीं है। module/authentication/storage stages अलग map करें।
- GramJS FloodWait में literal `FLOOD_WAIT` हमेशा नहीं होता। `telegramWaitSeconds()` numeric `.seconds` या **“A wait of N seconds is required”** जाँचता है। अनजान error से कोई भी संख्या उठाने वाला broad regex मत लगाएँ; वह sensitive input को wait time समझ सकता है।
- वर्तमान UI wait को लगभग minute/hour में दिखाता है। rate limit मिलने पर बार-बार retry न करें; upload retry भी FloodWait मिलने पर रुकता है।
- बिना Telegram code वाली GramJS failures (connection टूटना, खाली OTP, code न भेजा जाना, browser runtime fault) `telegramAuthReason()` में केवल fixed fragments से पहचानी जाती हैं और अपना अलग safe message पाती हैं; generic fallback सिर्फ़ सच में अनजान error के लिए है।
- UI के तीनों sign-in catch `reportTelegramAuthError()` बुलाते हैं, जो console में `[telegram-auth] stage=… type=… code=… status=… reason=…` लिखता है। इस line में error message कभी न जोड़ें; केवल letter-only code, three-digit status और fixed reason tokens। Browser runtime fault (TypeError आदि) पर `at=` में stack के केवल identifier-only function names (अधिकतम चार) जुड़ते हैं ताकि फ़ोन पर असली जगह पता चले; message, URL या query कभी नहीं।
- `restore()` सीधे `updates.GetState` बुलाता है, GramJS का `checkAuthorization()` नहीं: वह हर failure को false बना देता था, जिससे टूटा connection या rate limit भी “session revoked” दिखता था और user को बेवजह saved session भुलाने को कहा जाता था।
- invalid API ID/Hash, expired OTP, गलत 2FA, revoked session, offline/HTTPS और storage failure के fixed safe messages बचाएँ। API ID और 32-character Hash उसी Telegram application से हों।

### E. Refresh/project move पर connection टूटना

- Memory-only login refresh पर खोता है; यह runtime session है, lifetime connection नहीं।
- connected account से **Save login for refresh** उपलब्ध है; इसे save करने के लिए अनावश्यक नया OTP login न करवाएँ।
- `session-vault.ts`: PBKDF2-SHA256 **250,000 iterations**, AES-GCM **256-bit**, random **16-byte salt**, **12-byte IV**, न्यूनतम **12-character** passphrase।
- vault में encrypted API ID/Hash/session रहते हैं; फोन, OTP, 2FA और unlock key नहीं। passphrase Telegram password नहीं है।
- Refresh पर **Unlock Telegram** → decrypt → bounded connect → authorization check। गलत passphrase पर safe failure; encryption save failure से पहले से active connection नष्ट न करें।
- Telegram session revoke/expire कर सकता है; ऐसे में सुरक्षित re-login आवश्यक है। नया origin/browser vault या folder handle खुद नहीं पाता। shared/compromised passphrase दोबारा उपयोग न करें।
- GramJS के `UpdateConnectionState` events से live reconnect स्थिति दिखाएँ; stale React `connected` flag को live socket proof न मानें। Interrupted read-only requests recovery का इंतज़ार करके केवल एक बार retry हों। लगातार 60 सेकंड reconnect न होने पर पुराना client बंद करके, यदि device-sealed login मौजूद है, उससे नया client restore करें। Upload/forward/delete को कभी स्वतः दोहराएँ नहीं—Telegram ने स्वीकार किया हो सकता है; retry से पहले destination में जाँचें।

### F. Credentials सुरक्षा और browser सीमाएँ

- Channel scans check the transport before reading a page and retry that read once only for a recognized connection interruption. Permission errors, FloodWait and unknown errors are not automatically replayed. A restored numeric channel missing its access hash is resolved from at most 1,000 authorized account dialogs; absent channels require searching/selecting again. No invites are joined, no permissions bypassed, and no session is deleted by scan recovery.

- फोन input masked रहे। सभी sensitive form fields failure/cancel/close पर साफ हों। screenshots, test output, repository और telemetry में credentials न जाएँ।
- GramJS logging disabled रहे। operational errors `safeTelegramRequest()`/`safeTelegramOperationError()` से sanitized हों; raw exception या उसकी `cause` को बाहर न भेजें।
- secure context और online checks रखें। Emergency disconnect/forget controls को सामान्य transport disconnect और Telegram server logout से अलग समझें; वास्तविक server logout का परीक्षण अलग आवश्यक है।
- ऐप browser malware, हर suspicious activity या account hack का शून्य जोखिम प्रमाणित नहीं करता। सामान्य dependency scan भी इस बात की guarantee नहीं है।

## 5. Sync और media की छोटी लेकिन ज़रूरी बातें

- पढ़ने वाले quick filters केवल पहले से indexed catalog पर लागू हैं; channel चुनना नया scan, upload या media download नहीं करता। Scan filters अलग हैं। Sidebar/quick selector channel बदलते समय collection को All पर लौटाते हैं; अन्य चुने filters साथ लागू रहते हैं।
- Channel ID और ज्ञात username एक source माने जाते हैं; पुराने catalog के अनजान source भी सूची में रहते हैं। Local files अलग चयन है। Counts पूरे channel के हैं; results चुने type/date/search के हैं। Originals नहीं बदलते।
- Channel/type/date/search/sort/page URL में रहते हैं; refresh और Back/Forward पर लौटते हैं। Last 7/30 days में आज शामिल है; This month पहली तारीख से आज तक। Custom dates और advanced size filters उपलब्ध हैं। Filter बदलने पर page/selection reset, Clear library filters से पढ़ने वाले filters साफ होते हैं।
- Date filters **local calendar days** हैं: शुरुआत inclusive, To की अगली midnight exclusive। उलटी/invalid range reject करें।
- पहली request में end-date `offsetDate`, API-level document/video/photo filter; PDFs के लिए documents आने पर filename/type predicate भी आवश्यक है। keyword filename/caption पर है, PDF की अंदरूनी OCR/full-text search नहीं।
- Telegram newest-to-oldest scan में start से पुराना मिलने पर history रोकें। **90% savings या निश्चित 10× speed guarantee नहीं**; परिणाम channel/network पर निर्भर है।
- Source/filter बदलते ही pagination offset/done reset। `scanChannelPages()` से हर पूरी page अगले request से पहले persist करें; repeated offset reject करें। Stop पूरी saved pages बचाता है, अधूरी page का वादा नहीं।
- Added private sources केवल account-discovered accessible channels से resolve करें। invite auto-join या saving/forwarding restrictions bypass नहीं। website ingestion इस feature में नहीं है।
- सामान्य PDF Open file में library में फ़ाइल के नीचे progress रखें; पूरी bytes मिलने के बाद `reserveMediaTab()` से native browser PDF खोलें। Chrome रोके तो 100% ready bytes और Open PDF tap रखें, दोबारा download न करें और अंदर का reader स्वतः न खोलें। Image के लिए async bytes से पहले tab reserve करें।
- सही PDF/image MIME के Blob URL पर tab navigate करें। `opener=null`; tab close होने पर URL revoke। native PDF rendering हर mobile browser में समान नहीं—कहीं download हो सकता है।
- तीन-बिंदु menu से Preview हटाया गया है; video reader और बड़े files के explicit in-app choices बचते हैं। सामान्य सीमा 100 MiB है; disk picker न होने वाले mobile browser पर ही स्पष्ट warning के बाद 100–200 MiB memory preview दें।
- 100 MiB तक Telegram PDF download के bounded-memory path में entry progress के साथ प्रतीक्षा करें और bytes पूरी होने पर tab खोलें; image के लिए tap पर tab reserve करें। इससे बड़ी in-memory download के समय app खुला रखें; पूरी होने के बाद ready panel में स्पष्ट Save और Open file taps दें। Video को पूरा आने पर StudyViewer में खोलें। बड़े direct-to-disk downloads bounded रहें और blank tab न खोलें।
- “Opened in a new tab.” compact success notice **4 सेकंड** में हटे; progress bounded और percentage-deduplicated रहे।
- **Open in Telegram** अलग explicit action है; default PDF/image open Telegram redirect नहीं। Public links `https://t.me/<username>/<message_id>`, private IDs `https://t.me/c/<id_without_-100>/<message_id>`; validated helper opening/copy दोनों में साझा है।
- Browser बिना file-save picker के async transfer पूरा होने के बाद synthetic download click रोक सकता है। ऐसे में app पूरी हुई bounded file को अस्थायी रूप से रखता है और स्पष्ट **Save PDF / Save file** button दिखाता है; उसी user tap से browser download शुरू होता है। Desktop picker को पहली tap में async read से पहले खोलें और “saved” तभी कहें जब writable close हो जाए।
- PDF menu से Download PDF for Lovable हटाया गया है; सामान्य Download बना रहता है। ऐप फ़ाइल को Chat में खुद नहीं भेजता या account से connect नहीं करता। Catalog JSON में metadata है, PDF bytes नहीं।
- Video के visible header में fullscreen control; native video fullscreen जहाँ संभव, अन्यथा full-viewport fallback। notes collapsible; Timestamp notes खोलता है। browser codec support और native fullscreen capability की guarantee नहीं।
- Remote preview पहले bounded media bytes download करके Blob बनाता है; यह unlimited instant CDN streaming नहीं है। बड़े video के लिए explicit disk download रखें।

## 6. आकार, offline और upload की वास्तविक सीमाएँ

| नियम | वास्तविक मान/अर्थ |
|---|---|
| Upload target | `2 * 1024 ** 3` bytes = **2 GiB**, UI में 2 GB; non-empty file; provider acceptance की guarantee नहीं |
| Remote in-memory preview | सामान्य preview अधिकतम **100 MiB**; no-picker mobile पर स्पष्ट warning के साथ explicit Preview/Download अधिकतम **200 MiB**; actual Telegram size भी जाँचें |
| Offline copy | अधिकतम **100 MiB** प्रति item, कुल **500 MiB**, स्पष्ट user action |
| Transfer slices | **512 KiB** upload Blob slices; GramJS document-download request की अधिकतम सीमा भी **512 KiB** है. Keep transfers sliced and avoid redundant copies; increasing this value does not increase Telegram throughput. |
| Upload resume | completed message records बचते हैं; interrupted current file फिर शुरू होती है, partial byte resume नहीं |
| Local folder | लगभग 40 GB को duplicate करके IndexedDB में नहीं भरना; handles/metadata ही persist |
| Disk download | `showSaveFilePicker/createWritable` को मूल tap से शुरू करें; unsupported mobile/Firefox पर completed bounded file के लिए explicit Save tap दें. Browser destination/behavior की guarantee नहीं |
| Large remote file (>100 MiB) | error नहीं, **Large file** box: Open in Telegram, disk picker हो तो Save to disk, न हो तो 100–200 MiB के लिए चेतावनी सहित explicit memory download (`largeMediaOptions`, `MEMORY_DOWNLOAD_LIMIT`); tab reserve करने से पहले तय होता है |

- FileSystem/IndexedDB access केवल browser flow में रखें। session-selected File objects memory में; directory snapshot में File blobs नहीं। explicit offline media Cache अलग सीमित opt-in सुविधा है।
- Successful local PDF uploads keep their validated Telegram message reference in the local catalog. The Upload page lists confirmed uploaded PDFs and opens supported channel messages with `telegramMessageLink`; Saved Messages may not have a direct message URL. Catalogs store metadata, not media bytes.
- Catalog export metadata/collections/notes है; media backup नहीं। import से original file access या Telegram permission नहीं बनती।
- स्थानीय पढ़ने में upload data नहीं लगता, लेकिन website पहली बार load करना और Telegram transfers इंटरनेट इस्तेमाल करते हैं। 40 GB remotely भेजना zero-data नहीं हो सकता।
- Browser storage साफ/evict हो सकती है। website को fresh offline start करना अभी supported नहीं। Telegram permanent या unlimited backup guarantee नहीं; independent backup रखें।
- Original local files या Telegram posts virtual organization से नहीं बदलते। स्थानीय original तभी हटाएँ जब वास्तविक remote copy और recovery पढ़कर verify हो, और स्वतंत्र backup हो।

## 7. सत्यापन: क्या प्रमाणित है और क्या बाकी है?

`roadmap.md` में दर्ज पुराने checks को historical evidence मानें, हर नए import/publish का fresh proof नहीं।

- पिछले snapshot में **86 tests pass** दर्ज हैं; local mobile/desktop video और **116 MB synthetic local PDF** opening checks हुए थे। यह वास्तविक heavy Telegram download की जाँच नहीं है।
- Current regression coverage verifies a mocked 116 MiB Telegram PDF stays in the app until transfer completion, then offers Save/Open; the tab opens only after the user taps Open. Preview tests verify supported files open inside the app without a device save, including the warned 116 MiB memory path. These are not real Telegram or Android/Firefox transfer checks.
- December 12 verification: `bun run test` passes 196/196 tests, including user-visible Telegram download cancellation. A synthetic local browser flow verified bookmarking an unfiled PDF into General and keeping it in My Space after unbookmarking at 411×745; nested Parent > Child creation, breadcrumb return, and navigation passed at 411×745 and 1280×1800. The `/` preview logged a React hydration mismatch warning for empty input style attributes; these interactions completed, but that warning's cause is unconfirmed.
- पहले live checks में Telegram connection, public search, **1,714 media items / 17 pages** का full scan और Saved Messages में एक dummy PDF confirmation दर्ज है। ये हर channel/device/session पर success की guarantee नहीं हैं।
- native PDF plugin headless browser में visibly verify नहीं हुआ था; वास्तविक phone/browser display अलग check है।
- वास्तविक filtered Telegram scan, heavy download/forward, encrypted account restore, server emergency logout, **40 GB transfer** और **published origin** पर पूरा flow अभी सभी end-to-end verified नहीं है।
- Biology original PDFs merge और pinned hyperlink index **मौजूद completed feature नहीं**: channel, chapter sequence, files और posting/pinning permissions मिलने तक blocked workflow है। पुराने posts edit/delete या duplicate repost नहीं करने हैं; missing chapters plain text रहें।

### नई recovery/release की checklist

1. GitHub commit/lockfile/assets पहचानें; credentials रहित source restore करें। route `/` खुले; root Outlet और route-specific head metadata बचें।
2. `bun run test --maxWorkers=2` चलाएँ। विशेष रूप से `telegram-security`, `telegram-auth-connection`, `telegram-refresh`, `session-vault`, `channel-sync`, `channel-scan`, `local-pdf-store`, `open-media-tab`, `study-viewer` tests बचें। असफल tests ठीक किए बिना पूर्ण verification न कहें।
3. Desktop/mobile browser में folder/file import, grid/list/menu, collections/notes और export/import read-back करें। My Space में six colors, nested breadcrumbs, folder/file destination moves और embedded directory-picker fallback भी जाँचें। PDF/image browser tab में, blocked PDF पर Open PDF tap बिना दोबारा download, download के बाद auto-open, mobile का अलग Save tap, video playback/fullscreen/notes और toast dismissal जाँचें। File menu में Preview और Download PDF for Lovable नहीं हैं; सामान्य Download और अन्य actions बचाएँ।
4. blocked-network connect, 30-second recovery, Cancel, wrong-passphrase और repeated reload जाँचें; output में कोई private field न आए।
5. उपयोगकर्ता सुरक्षित form में login करे। actual account से channel खोजें, छोटा selected-date scan चलाएँ, UI में तारीख/type/keyword और Stop/resume का परिणाम read-back करें।
6. अपने authorized destination में छोटा upload करें; Telegram-confirmed message वापस UI से पढ़ें। वास्तविक remote preview, बड़ी direct-to-disk download, restore और logout जाँचें; dummy/demo-only result को real-account verification न कहें।
7. Publish के बाद नए HTTPS origin में catalog import, local permissions और login setup करके वही central flow दोहराएँ। dev success को production guarantee नहीं मानें।
8. Console/build/runtime signals देखें; बिना secrets के परिणाम, device/browser और बाकी blockers लिखें। नहीं हुए tests को साफ **बाकी** कहें।

## 8. भविष्य में बदलाव का अनुशासन

- हर update/import पर `LOVABLE_SYSTEM_PROMPT.md` के संबंधित prompt और इस guide की checklist इस्तेमाल करें। Git sync code/markdown का है, browser data या prompt execution का नहीं; remote latest commit की पुष्टि अलग करें।
- केवल माँगे गए बदलाव करें। Zotero/Obsidian migration, custom backend, website scraper, नया compact PDF viewer या automatic upload इस recovery का हिस्सा नहीं।
- Technical architecture rules `AGENTS.md` में रखें; यह guide उनका विस्तार है। pending और live-verification blockers `roadmap.md` में रहें।
- prompt को guarantee न बनाएँ: exact source recovery के लिए repository snapshot और actual tests आवश्यक हैं। वास्तविक login सफल होने तक “100% connected/verified” न लिखें।

## 9. December 2026 update: /index, My Space rule, pending stay-connected work

- `/index` और `/index.html` अब root `beforeLoad` में `isHomeAlias` से My Library (`/`) पर redirect होते हैं; पहले यहाँ "Page not found" आता था।
- My Space की सदस्यता `isInMySpace` तय करता है: उपयोगकर्ता द्वारा जोड़ा गया item, या tag किया गया item जिसे हटाया नहीं गया। हटाना (`inMySpace: false`) याद रहता है; नए tags उसे फिर जोड़ते हैं। My Space केवल `mySpaceFolderIds` वाले folders दिखाता है (वहीं बने, या जिनमें उसका item है, और उनके parents)। Tag chips एक tap में सभी tagged files दिखाते हैं।
- **अब UI से जुड़ा:** "Stay connected on this device" (`session-vault.ts` का AES-GCM device seal) sign-in पर default है और refresh पर अपने-आप reconnect करता है; passphrase lock विकल्प रहता है (`telegram-refresh.test.tsx`)। Settings में Saved Messages के लिए "Back up now", "Find backups", automatic catalog backup और खाली library पर restore offer जुड़े हैं। Bridge की backup/restore methods असली account पर पूरी तरह जाँचनी बाकी हैं।

## 10. December 2026 import: Back button, resume reading, search clear

- `useCloseOnBack` adds one same-address history step while StudyViewer is open; browser Back closes the reader, and closing with X steps back so nothing is left behind. It spreads the router's existing history state; do not replace it with a bare `pushState({})`.
- `lastPage` is optional, backward-compatible item metadata (`resumePdfPage` in `study-library.ts`); rescans keep it. Only the in-app reader tracks it; PDFs opened in a browser tab do not.
- Search clear buttons in My Library and My Space keep focus in the box.
- Verified 12 December: 201/201 tests; Back/close and search clear in a 432×727 browser with a synthetic local video. PDF resume is unit-tested only; a real Android phone and a real Telegram Preview remain unchecked.

## 11. December 2026: bulk actions, folder access, backup reminder

- `tagStudyItems` (study-library.ts) adds tags to many files and follows the My Space tagging rule; bulk "Add to My Space" reuses `addItemsToMySpace`.
- `foldersNeedingAccess` only reads permission state; `regrantFolderAccess` prompts and must be called from a tap. Both stay in `local-pdf-store.ts`.
- `backupReminderDue` (workspace-backup.ts) uses optional `remindAt`, `lastExportAt`, `lastExportFingerprint` in the saved backup settings; older settings stay readable. The reminder only offers Export; it never sends anything to Telegram.
- Verified 12 December: 210/210 tests; bulk tag/My Space and the reminder in a 432×752 browser. Folder re-grant is unit-tested only.

## 12. December 2026: temporary file-tab cleanup

- `open-media-tab.ts` releases its Blob URL and closure poll immediately on explicit close, even before the browser updates `tab.closed`. Replacing the displayed file releases the previous URL and retains one poll; failed navigation releases the new URL without starting a poll.
- Active native PDF/image tabs keep their bytes available until closed; do not replace this lifecycle with a fixed expiration that breaks lazy reading or native downloads. The bounded repeat-open memory cache and explicit offline storage are unchanged.
- The in-app StudyViewer already revokes its own URL when the file changes or the reader unmounts. Explicit download URLs retain their existing bounded grace period so mobile downloads can start.
- Verification: 221/221 tests pass, including three tab-lifecycle regressions. At 432×752 and 1280×1800, a selected local image opened in a Blob tab and closed without page errors; these checks do not exercise real Telegram downloads.

## 13. December 2026: rounded Add to My Space dialog

- The existing picker opens at the bottom on mobile with rounded upper corners and stays centered with rounded corners on desktop. Search does not autofocus on opening, avoiding an unsolicited phone keyboard; search, checkboxes and catalog membership actions are unchanged.
- At 432×752 and 1280×1800, searching and selecting a local image, adding it to General and reloading preserved the item. Screenshots confirmed the rounded shape and viewport placement with no page errors. Native phone keyboard behavior remains device-dependent.

## 14. December 2026: simplified file menu and video bookmarks

- Only the Preview and Download PDF for Lovable entries were removed from the file menu. Normal Download, Open file/Watch video, Telegram links and all organization/removal actions are unchanged; no new Delete action was requested. Internal reader and large-file dialog choices remain available through their existing paths.
- Video bookmarks follow the existing rule: keep an assigned folder or use General for an unfiled video. There is no automatically created Bookmarker folder. Removing the bookmark leaves the video in My Space.
- At 432×727 and 1280×1800, metadata-imported PDF/video entries verified the menu exclusions, General/assigned-folder destinations and membership after reload/unbookmark, without page errors. All 221/221 tests pass before and after the change. These checks do not verify Telegram video bytes or playback.


## Restore log

- Verification for channel removal and normalized chapter filters: 252/252 tests pass, with 244/244 before changes. Mobile 411×721 and desktop 1280×1800 checks used metadata-only fixtures; removal cancellation/persistence, Library read-back, combined chapter filters and reload passed with no page errors. Actual tarun_sir_vedantu scanning requires a Telegram login unavailable to the test browser; its total chapter-document count is unverified, not zero. No backend or Vite configuration changes.

- Chapter/resource search now matches every entered word across normalized filename/caption metadata (catalog search also includes tags); case, punctuation, underscores and line breaks do not require an exact contiguous phrase. Scan uses the same matcher before merging. Query “Molecular Basis of Inheritance practice sheet” narrows to metadata containing all those words; omit “practice sheet” to include other chapter resources. Abbreviations such as MBI, synonyms such as DPP and text only inside a PDF are not automatically inferred. Full-channel completeness still requires a completed authorized scan without restrictive dates/type filters.

- Channel removal: Channels → My sources has a confirmed Remove channel action. It removes the source and matching Telegram-only catalog rows from My Library/My Space, not Telegram messages/channels. Local-file rows retain their organization/notes but lose that source's remote link; folders are unchanged. Removal is unavailable during active work, clears affected temporary previews and resets a selected source/scan. Re-adding and scanning/importing a source may bring its entries back.

- 12 December 2026: README replaced the generic starter instructions with the existing Studywithanuj features, Bun setup/testing commands, catalog recovery and explicit code/data/sync/publishing boundaries. Documentation-only; application architecture and Vite configuration unchanged.

- 12 December 2026: restored `project-revival-75eb9f2e-main.zip` without rebuilding; only the icon asset pointers were re-registered (pointers are tied to their Lovable project, so re-register them after every import). 232/232 tests passed. Browser data (catalog, folder permissions, Telegram login) does not move with the code.

## Browser PDF preference (12 December 2026)

- User requested native browser PDF opening instead of the internal reader for browser Open with tools. Completed PDFs attempt a native tab; blocked attempts retain bytes with Open PDF. Progress, Cancel, bounded memory and tab URL cleanup remain unchanged.
- Native Android Docs/Drive handoff depends on the browser and installed apps; desktop Chromium tests cannot verify it. Native browser tabs do not update the internal reader’s last-page metadata.
- Verification: 234/234 tests pass. Local PDF UI checks at 411×721 and 1280×1800 exercised blocked automatic opening, 100% ready state, Open PDF to a native Blob PDF tab, cleared progress and repeat opening without page errors. Telegram account and Android app handoff remain unverified.

## Telegram PDF quick-open icons (12 December 2026)

- Telegram-linked PDF cards show the supplied outline lightning icon at or below `PREVIEW_LIMIT` (100 MiB) and the filled icon above it. Tapping the icon opens the validated `telegramMessageLink` in a new browser target so Android may offer the Telegram app. Local-only PDFs, invalid message links and non-PDF files show no shortcut.
- The shortcut does not download media or replace the separate browser PDF-opening action. Native Android Telegram-app handoff depends on the user's browser/device and remains device-gated.
- Verification: `bun run test` passes 240/240. A synthetic metadata-only catalog verified both icons, exact Telegram links, exclusions, and layout at 432×752 and 1280×900; both icon assets returned 200 and there were no page errors. The test did not sign in or verify Android's installed Telegram-app prompt.

## My Library date jump filter (12 December 2026)

- The Date quick filter includes **Specific date / Jump to date** and **Date range · From–To** modes, with an inline Sunday–Saturday calendar and month/year dropdowns. From and To stay editable even when equal; selecting a specific date applies the full local day. Existing presets, URL bounds, pagination reset and clear behavior remain intact. The scrollable calendar panel fits mobile screens; this only filters indexed metadata and does not scan Telegram.
- Extended-calendar verification: 244/244 tests passed. At 411×721 and 1280×1800, a synthetic metadata-only catalog showed December 2 and 13 within the chosen range, excluded December 1 and 14, persisted after reload, and reduced to December 13 after a calendar tap, with no page errors. This is not a real Telegram-account test.
- Verification: `bun run test` passes 241/241. At 432×752, selecting 2026-12-13 produced equal `after`/`before` URL bounds without page errors. A unit test confirms the full local day is included and adjacent days excluded; the preview catalog was empty, so visible result rows were not verified with real catalog entries.

## Android APK and browser toolbar verification

- The Android package is a Trusted Web Activity using the published HTTPS site, not a separate copy of the study library. Its website association must match the installed APK's actual signing certificate.
- The original APK, version 1.0.0/code 1, matches the published `/.well-known/assetlinks.json`; Google's Digital Asset Links check returned `linked=true`. The launch URL and association endpoint returned 200 without origin redirects. These checks do not prove the user's Chrome enters trusted display mode.
- The user still reports the browser toolbar when opening the downloaded APK. Do not remove the in-app brand or route titles to hide it, and do not bypass browser security checks. Fullscreen package settings control trusted-mode system bars, not failed-verification browser chrome.
- Generate Android packages outside the repository. Keep the existing package ID, signing key and origin for compatible updates; signing secrets stay local and are excluded from project code. Phone-side toolbar removal, Telegram, PDF handoff and local permissions require physical-device verification.
- Rebuilt download: `Studywithanuj_v2.apk`, version 1.0.1/code 2, generated with fullscreen display and signed locally using the original key. Actual APK metadata has `android.support.customtabs.trusted.DISPLAY_MODE=immersive`; signature verification, original-certificate match and Google trust pass. The user can install it as an update without uninstalling the existing package. 254/254 app tests pass; the live launch page renders at 411×721 with no runtime errors or horizontal overflow. Android-device installation and removal of the reported browser toolbar remain unverified; fullscreen does not bypass failed trust checks. No study-app source or Vite changes were needed.


## Capacitor Android app built on GitHub (13 December 2026)

- PDF file menus now offer explicit Save offline copy / Remove offline copy. Saves reuse bounded existing byte reads without opening a viewer; saved Cache Storage bytes are checked before missing session-picked local files after reload. Existing 100 MiB/item, 500 MiB total and 3 items/100 MiB reading-memory limits remain unchanged.
- Settings offers Refresh app: save catalog before reload, preserve offline copies and saved logins, disable during active work or unsaved downloads. Device-saved reconnect and passphrase unlock remain unchanged; refresh never guarantees provider authorization.
- Channels and Upload use shared live connection labels. A recorded reconnect warning is cleared only after a fresh connected event, with a notice to check Telegram before retrying writes. No automatic replay or transport changes.
- A second Android package exists beside the older website-wrapper APK: a Capacitor app, `com.studywithanuj.app`, whose pages are packaged inside the APK so it starts without internet. No backend and no remote server URL; `capacitor.config.ts` has no `server.url`.
- `bun run build:apk-web` (`scripts/build-capacitor.mjs`) copies `vite.config.ts` to a temporary file with the single-page shell turned on, builds, deletes the copy, and writes `dist/capacitor` (`index.html` from the shell, website-only worker files removed). `vite.config.ts` itself is never edited. Every `src/assets/*.asset.json` pointer needs the same image in `capacitor/icons/<original_filename>`; the script fails when one is missing, because hosted icon paths do not exist inside an APK.
- Standard GitHub Nitro builds put `_shell.html` and client assets in `.output/public`; Lovable sandbox builds use `dist/client`. `scripts/capacitor-output.mjs` selects the directory containing the actual SPA shell. The build script clears both client-output candidates before building to prevent stale shells from being reused; never substitute a website index for a missing shell. Both layouts package into the same `dist/capacitor` consumed by Capacitor.
- Android APK run 49059083225 passed web packaging but failed resource linking: the asset generator emitted missing `@mipmap/ic_launcher_background` references for normal and round adaptive launchers. CI now runs `scripts/fix-android-icons.mjs` after mandatory icon generation; both variants use a defined white Android color while the cube foreground stays unchanged. Four regression tests cover both variants, repeated execution and changed resource names. Do not edit generated Android files in the repository or rotate signing keys for this issue.
- `.github/workflows/android-apk.yml` runs on pushes to `main` and on demand: install, tests, packaged pages, `npx cap add android`, version from the run number, APK upload as an artifact. The `android/` folder is generated there and is not committed. With the four `ANDROID_*` signing secrets the APK is release-signed with the user's key; without them it is test-signed and cannot update an APK signed with another key. Keystores and passwords never enter the repository.
- Inside the app there is no browser tab or built-in PDF viewer. `reserveMediaTab` detects the app (`isNativeApp`) and `src/lib/native-file-open.ts` writes the ready bytes to the app cache folder `opened/` (at most three copies, safe single file names) and asks Android to open them, which offers Drive PDF viewer, Docs, Files or any installed reader. A failure raises `NATIVE_OPEN_ERROR` and StudyHub shows a fixed message. The website path is unchanged: PDFs still open in the native browser tab and StudyViewer is not substituted.
- The offline worker is not registered inside the app. The app's storage is separate from the website's: import the catalog and sign in to Telegram again there. Folder linking is not available in the Android app view; files are picked instead.
- GitHub snapshot recovery: the imported repository contained base64 text instead of actual source/configuration and encoded image bytes. Restore the verified decoded snapshot, including bunfig.toml, without altering Vite polyfills. Release signing uses one stable identity stored only as encrypted GitHub Actions secrets; do not rotate it for later builds. New signing cannot update an older differently signed or differently named package.
- Verified in the sandbox: tests, the packaged pages offline in a browser, YAML syntax. Not verified: the Gradle build, installation, viewer hand-off, Telegram inside the app, Back button and external links; these need a GitHub run and a phone.

## Single-page catalog and Today
My Library and My Space render all filtered metadata on one scrollable page without Previous/Next controls; legacy page URL values never hide results. Today uses the local calendar day with inclusive start and exclusive next-day end. No file bytes load from listing alone, and existing media limits remain unchanged. Success notices appear at the top with safe-area spacing.

## Bounded image grid and clear icon
Visible image cards show 256px-wide session thumbnails from already-authorized local files, explicit offline copies or loaded preview bytes only. Two decodes run at once; sources over 10 MiB and extreme resized heights are skipped. URLs release on scroll-out/replacement/unmount; no Telegram requests, permission prompts or persistent thumbnail cache. Size badges remain visible even with the fallback icon. The blue filter-lines/orange-dot icon replaces Clear text while retaining the existing reset action and accessible label.

## Explicit saved PDF reader
Native Settings lists only installed PDF-compatible exported activities through StudyPdfReader. An explicitly saved per-app choice persists in the existing browser-local preference helpers; normal PDF hand-off targets it without a chooser. Change/Remove is available; removal returns to Android default and Open with always bypasses the saved choice. No system-default change, installed-package-wide permission, backend or internal PDF reader. Missing/uninstalled readers show a fixed actionable error. The generated Android project receives the plugin and narrow PDF intent query through scripts/setup-pdf-reader.mjs. Actual installed-reader launch needs a phone.

## Latest restoration checks — 13 December 2026

- Current suite after reader update: 313/313 tests in 39 files; lint: 0 warnings, 0 errors; platform build OK.
- Desktop 1280×1800 and phone-size 411×721 Chromium checks: My Library, fully loaded original cube image and Create Folder dialog pass.
- Stalled-read Cancel tests now assert cancellation before the provider resolves; late completion cleanup is tested. Actual Telegram speed and Android background/default-reader operation remain unverified.
- PROJECT_HANDOFF.md records the project-move status and new-origin catalog/folder/login requirements.

## PDF and image viewer selection — latest update

Settings now shows both Default PDF reader and Default image viewer. In the website, these explain that installed-app selection requires the Android APK. The existing Android plugin supports separate saved PDF/image choices; normal taps select the matching viewer, while explicit Open with bypasses it for both kinds. The original PDF preference key remains compatible. The setup script adds image intent visibility without removing PDF visibility; a rebuilt APK and real-phone checks are still required.

Website storage is a browser quota estimate, not all free device space. Temporary preview RAM stays bounded, and the existing 100 MiB/item and 500 MiB offline budgets remain unchanged. No unlimited-storage or two-second-opening guarantee is made. GitHub API connection can read MrAnujBabu/Yourstorage; no code was written to that repository and automatic Git sync was not verified.
