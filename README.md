# Studywithanuj

स्थानीय फ़ाइलों और Telegram से पढ़ाई की सामग्री सँभालने वाला local-first study app। यह मौजूदा सिस्टम [Lovable](https://lovable.dev) में विकसित किया जाता है; नया सिस्टम बनाने के बजाय इसी को सुरक्षित रखें।

## ऐप में क्या है?

- **My Library:** स्थानीय और Telegram की indexed सामग्री, खोज, folders, tags, grid/list और चुनिंदा फ़ाइलों पर bulk actions।
- **Date filter:** Specific date / Jump to date, दो तारीखों वाला From–To range, Sunday–Saturday calendar और month/year चयन। ये पहले से indexed सामग्री छाँटते हैं; Telegram scan अलग है।
- **My Space:** चुनी हुई सामग्री, रंग वाले nested folders, virtual moves और bookmarks। Bookmark हटाने से सामग्री My Space से नहीं हटती। Search & filters खोलने/बंद करने का विकल्प है।
- **Channels:** खाते को उपलब्ध Telegram channels ढूँढना और सीमित, filtered scans।
- **Telegram Upload:** स्पष्ट upload queue, pause/resume और confirmed PDF uploads के Telegram links।
- **Settings:** catalog export/import, local folder access और वैकल्पिक passphrase-encrypted Telegram login।

## PDF और Telegram links

PDF की पूरी फ़ाइल आने तक उसके नीचे progress और Cancel दिखाई देते हैं। तैयार होने पर PDF browser के नए tab में खुलती है, ऐप के अंदर reader अपने-आप नहीं खुलता। Chrome tab रोक दे तो **Open PDF** दबाएँ; तैयार bytes दोबारा download नहीं करने पड़ते।

Telegram-linked PDF के lightning icon से उसका Telegram message खुलता है: **100 MiB तक outline**, उससे बड़ी PDF पर **filled** icon। Local-only PDF पर Telegram link नहीं होता। Phone पर Docs/Drive या Telegram app में खुलना browser और installed apps पर निर्भर है; यह सभी devices पर verified नहीं है।

## डेटा और सुरक्षा की सीमाएँ

- Study workflows browser memory, IndexedDB और direct browser Telegram MTProto (GramJS) पर चलते हैं। **Lovable Cloud या app database/auth/storage backend बिना अलग स्पष्ट अनुमति न जोड़ें।** TanStack Start की hosting/SSR मौजूद है; Telegram स्वयं बाहरी सेवा है।
- Local folder के केवल handles और metadata persist होते हैं; बड़े folder की File blobs IndexedDB में duplicate नहीं होतीं। Folder link/open करने से upload नहीं होता।
- Upload/download अलग user actions हैं और इंटरनेट खर्च करते हैं। Interrupted reads सुरक्षित recovery के बाद अधिकतम एक बार retry होते हैं; **upload, forward और delete अपने-आप retry नहीं होते**। दोबारा भेजने से पहले Telegram में परिणाम देखें।
- Telegram credentials/session chat, logs, screenshots, repository या catalog export में न रखें। वैकल्पिक saved login user-held passphrase से encrypted है; unlock key persist नहीं होती।
- सामान्य remote preview/offline item की सीमा 100 MiB, offline total 500 MiB और catalog import 10 MiB है। बड़े media के लिए supported browser में explicit direct-to-disk download उपलब्ध है; unlimited streaming का दावा नहीं है।

## स्थानीय development

[Bun](https://bun.sh) और इस private repository तक GitHub access आवश्यक हैं।

```sh
git clone https://github.com/MrAnujBabu/Yourstorage.git
cd Yourstorage
bun install --frozen-lockfile
bun run dev
```

हर बदलाव से **पहले और बाद में** tests चलाएँ:

```sh
bun run test --maxWorkers=2
```

**`vite.config.ts` की nodePolyfills settings और `crypto: "telegram/crypto/crypto.js"` override न बदलें।** Telegram को browser में चलाने के लिए ये आवश्यक हैं। मौजूदा source और `bun.lock` recovery के आधार हैं।

## पुराने ऐप से डेटा वापस लाना

1. पुराने ऐप की Settings से **Export catalog** करें।
2. नए ऐप की Settings में **Import catalog** करें।
3. Local folders फिर चुनें या उनकी permission दें; session-selected files फिर चुननी पड़ती हैं।
4. Telegram दोबारा connect करें या उसी browser/origin पर उपलब्ध encrypted login को passphrase से unlock करें।

**GitHub में code सुरक्षित होता है, browser catalog, folder permissions, Telegram login और media bytes नहीं।** Catalog export metadata backup है, वास्तविक PDF/video backup नहीं; media का स्वतंत्र backup रखें। नया URL, browser या device पुराने browser का डेटा अपने-आप नहीं लाता।

## बदलाव या recovery से पहले पढ़ें

| दस्तावेज़ | उपयोग |
|---|---|
| [AGENTS.md](./AGENTS.md) | architecture और बदलाव के नियम |
| [LOVABLE_SYSTEM_PROMPT.md](./LOVABLE_SYSTEM_PROMPT.md) | reusable update/import prompts |
| [PROJECT_RECOVERY.md](./PROJECT_RECOVERY.md) | मौजूदा व्यवहार, Telegram fixes, सीमाएँ और verification checklist |
| [roadmap.md](./roadmap.md) | पूरे और बाकी काम तथा blockers |
| [BENEFITS.md](./BENEFITS.md) | सुविधाएँ, डेटा खर्च और ईमानदार सीमाएँ |

पुराने test counts या synthetic browser checks को वास्तविक Telegram-account verification न मानें। वास्तविक account/device वाले बाकी checks roadmap में दिए गए हैं।

## GitHub और publishing

Repository: [MrAnujBabu/Yourstorage](https://github.com/MrAnujBabu/Yourstorage)। GitHub API से एक बार code भेजना ongoing two-way Git sync जोड़ना नहीं है। Lovable की **Project settings → Git** में sync स्थिति और GitHub पर नवीनतम commit अलग जाँचें; existing repository को Git sync से सीधे link नहीं किया जा सकता, नया connection नया repository बनाता है।

**Commit, remote delivery और app publishing अलग कार्रवाइयाँ हैं।** Code sync browser data नहीं ले जाता और ऐप को अपने-आप publish नहीं करता।

## तकनीक

TanStack Start / Router, React, TypeScript, Tailwind CSS, GramJS, IndexedDB और Vitest।
