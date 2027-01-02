/* Linkboard v3 — full English UI.
   Arabic strings are the source language; this module keeps an ar→en dictionary,
   translates the rendered DOM (text nodes + placeholder/title/aria-label), and
   switches direction automatically. User content (titles, tags, page names) is
   left alone so English mode never renames what the user wrote. */
(function () {
  var DICT = {
    "% · رياح": "% · wind",
    "0 جديد": "0 new",
    "Linkboard — لوحة روابطك": "Linkboard — your link board",
    "PDF أو صورة أو أي ملف — أقصى حجم 10 ميجا": "PDF, image or any file — 10 MB max",
    "Supabase Auth + RLS · بياناتك تخصك وحدك": "Supabase Auth + RLS · your data stays yours",
    "· آخر مرة": "· last time",
    "آخر الأخبار": "Latest news",
    "آخر ما أضفت": "Recently added",
    "آخر محاولة فشلت": "Last attempt failed",
    "آخر نسخة": "Last version",
    "آخر نسخة معروفة": "Last known version",
    "آلة حاسبة": "Calculator",
    "أداء وتجربة المستخدم": "Performance and UX",
    "أدوات يومية": "Daily tools",
    "أسهم": "Stocks",
    "أضف": "Add",
    "أفكار سريعة:\n• شريط جانبي أهدى\n• خط عربي أوضح\n• حالات فاضية محترمة": "Quick ideas:\n• calmer sidebar\n• clearer Arabic font\n• better empty states",
    "أفكار واجهات ومكوّنات": "UI ideas and components",
    "أهلاً بيك": "Welcome back",
    "أو": "or",
    "أوفلاين — آخر نسخة محفوظة": "Offline — last saved copy",
    "أيقونات": "Icons",
    "أيقونات SVG موحّدة": "Unified SVG icons",
    "أيقونات كبيرة": "Large icons",
    "إحصاءات الكليكات": "Click stats",
    "إدارة الوسوم": "Manage tags",
    "إضافات": "Extras",
    "إضافة": "Add",
    "إضافة روابط متعددة": "Add multiple links",
    "إضافة روابط متعددة (لصق قائمة)": "Add multiple links (paste a list)",
    "إضافة سريعة من الحافظة": "Quick add from clipboard",
    "إضافة لمجموعة": "Add to a group",
    "إغلاق": "Close",
    "إغلاق أي نافذة / وضع": "Close any dialog or mode",
    "إلغاء": "Cancel",
    "إنشاء حساب": "Create account",
    "إيقاف": "Stop",
    "ابحث في كل الروابط…": "Search all links…",
    "ابدأ": "Start",
    "اتترجم العنوان": "Title translated",
    "اتثبّت": "Installed",
    "اتحدّثت": "Updated",
    "اتحذف": "Deleted",
    "اتحفظ": "Saved",
    "اتحفظ الترتيب": "Order saved",
    "اتحفظ المفتاح": "Key saved",
    "اتحفظ ترتيب المجموعات": "Group order saved",
    "اتحفظت": "Saved",
    "اتركها فاضية لو مش عايز قفل": "Leave it empty if you don't want a lock",
    "اتستورد": "Imported",
    "اتشال": "Removed",
    "اتشال القفل": "Lock removed",
    "اتشالت كلمة السر": "Password removed",
    "اتضاف": "Added",
    "اتضاف الوسم": "Tag added",
    "اتضاف من الحافظة": "Added from clipboard",
    "اتضافت الودجة": "Widget added",
    "اتضافت وسوم": "Tags added",
    "اتضفت للصفحة": "You joined the page",
    "اتعمل الحساب — افتح الإيميل وأكد الحساب وبعدها سجّل دخول.": "Account created — confirm it from your email, then sign in.",
    "اتغيّرت الصلاحية": "Role updated",
    "اتفتح": "Open",
    "اتقفلت بكلمة سر": "Locked with a password",
    "اتلغت المشاركة": "Sharing turned off",
    "اتمسح": "Cleared",
    "اتنسخ": "Copied",
    "اتنسخت لمساحتك": "Copied to your workspace",
    "اتنقل للمجموعة": "Moved to the group",
    "اتنقلوا": "Moved",
    "اتوسم": "Tagged",
    "اختار روابط": "Select links",
    "اختار مجموعة": "Pick a group",
    "اختبار": "Test",
    "اختبر": "Test",
    "اختصارات لوحة المفاتيح": "Keyboard shortcuts",
    "اختياري": "Optional",
    "ارفع مستندات من حسابك — الديمو مش متصل بالسحابة": "Upload documents from your own account — the demo isn't connected",
    "استخرج وأضف": "Extract and add",
    "استورد": "Import",
    "استيراد": "Import",
    "استيراد روابط من نص": "Import links from text",
    "اسحب الزر ده لشريط المفضلة: أي صفحة بتفتحها، دوس عليه يتضاف رابطها هنا.": "Drag this button to your bookmarks bar: on any page, click it and the link lands here.",
    "اسحب الكارت لحد مجموعة تانية وهو هيتنقل لها.": "Drag a card onto another group and it moves there.",
    "اسحب لترتيب المجموعات": "Drag to reorder groups",
    "اسحب للترتيب": "Drag to reorder",
    "اسحب ملف هنا أو اضغط للاختيار": "Drop a file here or click to choose",
    "اعمل رابط دعوة": "Create invite link",
    "اعمل رابط وابعته لأي حد — يفتح الصفحة بصلاحية محددة. الإيميل مش مطلوب.": "Create a link and send it to anyone — it opens the page with the role you pick. No email needed.",
    "اعمل مشاركة الأول": "Share the page first",
    "اعمل مشاركة للصفحة الأول، وبعدين تقدر تقفلها بكلمة سر": "Share the page first, then you can lock it with a password",
    "افتح Linkboard": "Open Linkboard",
    "افتح الرابط": "Open link",
    "افتح الكل": "Open all",
    "افتح في Wayback": "Open in Wayback",
    "افتح في تاب واحد": "Open in one tab",
    "افتح في نافذة واحدة": "Open in one window",
    "افتح كل روابط الصفحة": "Open every link on the page",
    "افتراضي": "Default",
    "افحص الرابط": "Check link",
    "افحص كل الروابط": "Check all links",
    "اقتراح وسوم": "Suggest tags",
    "اكتب أمر أو ابحث في الروابط والصفحات…": "Type a command, or search links and pages…",
    "اكتب اسم": "Enter a name",
    "اكتب الرابط": "Enter the URL",
    "اكتب تيكر واحد على الأقل": "Enter at least one ticker",
    "اكتب عنوان": "Enter a title",
    "اكتب كلمة: تمام": "Write the word: OK",
    "الأعضاء": "Members",
    "الأعضاء بيديرهم صاحب الصفحة بس": "Only the page owner manages members",
    "الأعضاء والدعوات": "Members and invites",
    "الإحصاءات": "Stats",
    "الإعدادات": "Settings",
    "الإعدادات دي بتتخزن لكل صفحة.": "These settings are saved per page.",
    "الإيميل": "Email",
    "البريد": "Mail",
    "البريك خلص — ابدأ تاني": "Break over — start again",
    "التثبيت مش متاح في المتصفح ده": "Install isn't available in this browser",
    "الترتيب": "Sorting",
    "التركيز على البحث": "Focus search",
    "التصميم": "Design",
    "التطبيق": "App",
    "التعلّم": "Learning",
    "التيكرات": "Tickers",
    "الحافظة فاضية": "Clipboard is empty",
    "الحافظة مفيهاش رابط — هفتح نافذة الإضافة": "No link in the clipboard — opening the add dialog",
    "الحالة": "Status",
    "الحد الأقصى": "Max size",
    "الحد الأقصى للملف": "Max file size",
    "الحساب": "Account",
    "الدخول بحساب Google (غير مفعّل)": "Sign in with Google (not enabled)",
    "الدعوة انتهت": "The invite expired",
    "الدعوة مش موجودة": "The invite doesn't exist",
    "الذكاء الاصطناعي": "AI",
    "الرئيسية": "Home",
    "الرابط": "Link",
    "الرابط اتحذف": "Link deleted",
    "الرابط شغال": "Link works",
    "الرابط مكسور": "Link is broken",
    "الرابط وقع — آخر نسخة": "Link is down — last version",
    "الساعة": "Clock",
    "الشاشة دي": "This screen",
    "الشغل": "Work",
    "الصفحات": "Pages",
    "الصفحات العامة": "Public pages",
    "الصفحة فاضية": "The page is empty",
    "الصفحة مش موجودة أو اتلغت المشاركة.": "The page doesn't exist or sharing was turned off.",
    "الصفحة مقفولة بكلمة سر حاليًا. اكتب كلمة سر جديدة أو سيبها فاضية وشيل القفل.": "The page is locked with a password. Enter a new one, or leave it empty to remove the lock.",
    "الصق نص فيه روابط (إيميل، محادثة، مقال) والذكاء الاصطناعي هيطلّع الروابط بعناوينها.": "Paste text with links (an email, a chat, an article) and AI pulls out the links with their titles.",
    "الطقس": "Weather",
    "العنوان": "Title",
    "القائمة": "Menu",
    "القوائم": "Menus",
    "الكليكات": "Clicks",
    "المتصفح منع القراءة من الحافظة — الصق يدوي": "The browser blocked clipboard access — paste it manually",
    "المجموعة": "Group",
    "المجموعة فاضية": "The group is empty",
    "المخزن المجاني في Supabase 1 جيجا — امتداد للحد الأقصى 10 ميجا للملف.": "Supabase's free storage is 1 GB, on top of the 10 MB per-file limit.",
    "المستحق": "Due",
    "المستندات": "Documents",
    "المستندات وتنظيم الشغل": "Documents and getting work done",
    "المستودعات والكود والمشاريع": "Repos, code and projects",
    "المشاركة انتهت.": "Sharing has ended.",
    "المفتاح": "API key",
    "المفتاح بيتخزن في حسابك على Supabase ومحدش غيرك يقدر يقراه. الاستدعاء من المتصفح مباشرة.": "The key is stored in your Supabase account and only you can read it. Calls go straight from the browser.",
    "المفتاح مش شغال": "The key doesn't work",
    "الملف مش بتاع Linkboard": "That file isn't a Linkboard file",
    "الملفات والمستندات": "Files and documents",
    "النسخ المحفوظة": "Saved versions",
    "النطاقات والعاملين والتحليلات": "Domains, workers and analytics",
    "النهارده": "Today",
    "النوع": "Type",
    "الودجات المتصلة": "Connected widgets",
    "الوسوم": "Tags",
    "الوصف": "Description",
    "الوضع الليلي": "Dark mode",
    "الوضع الليلي/النهاري": "Dark / light mode",
    "الوضع النهاري": "Light mode",
    "انسخ الصفحة لمساحتي": "Copy this page to my workspace",
    "بحث": "Search",
    "بحث سريع": "Quick search",
    "بحث فوري بيطبّع العربي — همزات وتشكيل وتاء مربوطة.": "Instant search that normalises Arabic — hamzas, diacritics, taa marbuta.",
    "بحري": "Navy",
    "بدون مجموعة": "No group",
    "برمجة": "Programming",
    "بعد التثبيت، أي رابط بتشاركه من متصفح أو تطبيق هيتفتح في Linkboard ويتضاف على طول.": "Once installed, any link you share from a browser or app opens in Linkboard and gets added.",
    "بناء تطبيقات بالذكاء الاصطناعي": "Building apps with AI",
    "بنحفظ عنوان الصفحة ووصفها وصورتها أول ما تضيف الرابط، فلو الرابط وقع بتشوف آخر نسخة.": "The title, description and image are saved when you add a link, so if it goes down you still see the last version.",
    "بومودورو": "Pomodoro",
    "بيترجم…": "Translating…",
    "بيجرّب المفتاح بسؤال صغير.": "Tests the key with a small prompt.",
    "بيجهّز الرابط…": "Preparing the link…",
    "بيجيب النسخ الناقصة للصفحة اللي مفتوحة.": "Fetches the missing versions for the open page.",
    "بيجيب النسخة…": "Fetching the version…",
    "بيجيب وسوم…": "Suggesting tags…",
    "بيحمّل…": "Loading…",
    "بيرفع": "Uploading",
    "بيستخرج…": "Extracting…",
    "بيفتح": "Opening",
    "بيفحص": "Checking",
    "بيلخّص…": "Summarising…",
    "تاب — أكمل؟": "tabs — continue?",
    "تبديل الوضع الليلي": "Toggle dark mode",
    "تتبّع العادات": "Habit tracker",
    "تثبيت": "Install",
    "تثبيت Linkboard": "Install Linkboard",
    "تثبيت التطبيق": "Install the app",
    "تثبيت على الجهاز": "Install on this device",
    "تجهيز نسخة الموبايل": "Preparing the mobile version",
    "تحديث": "Refresh",
    "تحديث الكل": "Refresh all",
    "تحديد الكل": "Select all",
    "تحديد كل الروابط": "Select every link",
    "تحذف الصفحة وكل روابطها؟": "Delete the page and all its links?",
    "تحذف المجموعة؟ الروابط هتفضل موجودة.": "Delete the group? The links stay.",
    "تحذف الملف ده؟": "Delete this file?",
    "تحذف الوسم من كل الروابط؟": "Remove this tag from every link?",
    "تحريك الرابط المحدد": "Move the selected link",
    "تحويل وضغط الصور محليًا": "Convert and compress images locally",
    "تراجع": "Undo",
    "ترجمة العنوان": "Translate title",
    "تسجيل خروج": "Sign out",
    "تشيل العضو ده من الصفحة؟": "Remove this member from the page?",
    "تصدير / استيراد": "Export / import",
    "تصغير القائمة": "Collapse the sidebar",
    "تصميم": "Design",
    "تصميم الواجهات والتعاون": "Interface design and collaboration",
    "تضمين": "Embed",
    "تضمين صفحة/فيديو": "Embed a page or video",
    "تطوير": "Development",
    "تعديل": "Edit",
    "تعديل الرابط": "Edit link",
    "تعديل الصفحة": "Edit page",
    "تعديل المجموعة": "Edit group",
    "تعديل المساحة الحالية": "Edit the current workspace",
    "تعديل الودجة": "Edit widget",
    "تعديل مساحة العمل": "Edit workspace",
    "تعديل ودجة متصلة": "Edit connected widget",
    "تعلّم": "Learn",
    "تغيير مساحة العمل": "Switch workspace",
    "تفريغ السلة نهائي؟": "Empty the trash for good?",
    "تقويم (ICS)": "Calendar (ICS)",
    "تقويم ومهام عبر رابط ICS، لوحة Trello، وأسهم — كلها من مصادر عامة بدون ربط حسابات.": "Calendar and tasks over an ICS link, a Trello board, and stocks — all from public sources, no account linking.",
    "تلخيص": "Summary",
    "تلخيص الصفحة": "Summarise the page",
    "تلقائي": "Auto",
    "تم": "Done",
    "تم الرفع": "Uploaded",
    "تنزيل": "Download",
    "تنسيق وفحص JSON": "Format and check JSON",
    "تنظيم بالمساحات والصفحات والمجموعات، وسحب وإفلات بسيط.": "Organise with workspaces, pages and groups, with simple drag and drop.",
    "توليد باليتات ألوان": "Generate colour palettes",
    "توليد تصاميم من وصف": "Generate designs from a description",
    "ثبّت Linkboard كتطبيق على الموبايل أو الكمبيوتر.": "Install Linkboard as an app on your phone or computer.",
    "ثلج": "Snow",
    "ثلج خفيف": "Light snow",
    "ثلج كثيف": "Heavy snow",
    "جاهز لإضافة": "Ready to add",
    "جدول": "Table",
    "حالة الرابط": "Link status",
    "حجم البطاقات": "Card size",
    "حجم البطاقات والخط": "Card and font size",
    "حجم الخط": "Font size",
    "حدد التاريخ من التعديل": "Pick the date when editing",
    "حدّث": "Refresh",
    "حدّث النسخة": "Refresh the version",
    "حذف": "Delete",
    "حذف (لسلة المحذوفات)": "Delete (to trash)",
    "حذف الصفحة": "Delete page",
    "حذف المجموعة": "Delete group",
    "حذف المحدد (لسلة المحذوفات)": "Delete selected (to trash)",
    "حذف الودجة": "Delete widget",
    "حساب جديد": "New account",
    "حسابي": "My account",
    "حصل خطأ": "Something went wrong",
    "حفظ": "Save",
    "حفظ / إزالة": "Save / remove",
    "حفظ في Linkboard": "Save to Linkboard",
    "حفظ كوصف": "Save as description",
    "حلول ووصفات CSS": "CSS solutions and recipes",
    "خرجت من وضع التركيز": "Left focus mode",
    "خطأ": "Error",
    "خطأ في الذكاء الاصطناعي": "AI error",
    "خطأ:": "Error:",
    "خطوط جوجل": "Google fonts",
    "خطوط عربية ولاتينية مجانية": "Free Arabic and Latin fonts",
    "خلص": "Done",
    "خلصت جلسة — خد بريك": "Session done — take a break",
    "خلفية الصفحة": "Page background",
    "خيارات العرض": "View options",
    "دائري": "Circle",
    "دخول": "Sign in",
    "دروس ومقاطع محفوظة": "Saved lessons and clips",
    "دعوة بالرابط": "Invite by link",
    "دقيقة": "min",
    "ذكاء اصطناعي": "AI",
    "رابط": "link",
    "رابط ICS": "ICS link",
    "رابط اللوحة JSON": "Board JSON link",
    "رابط جديد": "New link",
    "رابط جديد (N)": "New link (N)",
    "رابط لمجموعة": "Link to a group",
    "رابط مكسور": "Broken link",
    "رجعت الشبكة": "Back online",
    "رذاذ": "Drizzle",
    "رذاذ خفيف": "Light drizzle",
    "رذاذ كثيف": "Heavy drizzle",
    "رمادي دخاني": "Smoke grey",
    "رملي": "Sand",
    "روابطي": "My links",
    "زخات": "Showers",
    "زخات قوية": "Heavy showers",
    "زخات مطر": "Rain showers",
    "زر إضافة سريع": "Quick add button",
    "زيتي هادي": "Calm olive",
    "ساعات العالم": "World clocks",
    "ساعة رقمية": "Digital clock",
    "سجّل دخولك تكمل من مكانك، أو ابدأ حساب جديد في ثانية.": "Sign in to pick up where you left off, or start a new account in a second.",
    "سحب للترتيب": "Drag to sort",
    "سلة المحذوفات": "Trash",
    "شبكة": "Grid",
    "شبورة": "Mist",
    "شبورة متجمدة": "Freezing mist",
    "شخصي": "Personal",
    "شغال": "Working",
    "شغل": "Work",
    "شغّله كتطبيق مستقل على الموبايل أو الكمبيوتر.": "Run it as a standalone app on your phone or computer.",
    "شكل البطاقات": "Card shape",
    "شيل الوسوم": "Remove tags",
    "صافي": "Clear",
    "صافي غالبًا": "Mostly clear",
    "صفحة": "page",
    "صفحة جديدة": "New page",
    "صفحة مشتركة": "Shared page",
    "صفحة مقفولة": "Locked page",
    "صور معاينة على البطاقات": "Preview images on cards",
    "ضغط الصور": "Image compression",
    "ضيف": "Add",
    "طباعة / PDF": "Print / PDF",
    "طريقة العرض": "View mode",
    "طنطا": "Tanta",
    "عاصفة برد": "Hail storm",
    "عاصفة رعدية": "Thunderstorm",
    "عاصفة قوية": "Severe storm",
    "عام": "General",
    "عامة": "Public",
    "عدد الأعمدة": "Columns",
    "عدد الأيام": "Days ahead",
    "عدّاد": "Counter",
    "عدّاد تنازلي": "Countdown",
    "عربي أو إنجليزي — الاتجاه بيتغيّر تلقائي.": "Arabic or English — the direction switches automatically.",
    "عرض": "View",
    "غائم": "Cloudy",
    "غيوم خفيفة": "Partly cloudy",
    "فتح": "Open",
    "فتح كل روابط المجموعة": "Open every link in the group",
    "فحص كل روابط الصفحة": "Check every link on the page",
    "فشل الحفظ": "Save failed",
    "فشل الرفع": "Upload failed",
    "فيه نسخة جديدة": "A new version is ready",
    "قائمة": "List",
    "قاعدة البيانات والمصادقة": "Database and auth",
    "قراءة فقط": "Read only",
    "قفل": "Lock",
    "قواعد تصميم الواجهات": "Interface design rules",
    "كشف الروابط المكررة": "Find duplicate links",
    "كل روابطك في مكان واحد،": "Every link in one place,",
    "كلمة السر": "Password",
    "كلمة السر غلط": "Wrong password",
    "كلمة سر للصفحة": "Page password",
    "لسه ما اتفحصش": "Not checked yet",
    "لسه محتاج تفعيل مزود Google في Supabase": "The Google provider still needs enabling in Supabase",
    "لسه محدش انضم. ابعت رابط الدعوة.": "Nobody has joined yet. Send the invite link.",
    "لسه مفيش روابط": "No links yet",
    "لسه مفيش نسخة محفوظة": "No saved version yet",
    "لغة الواجهة": "Interface language",
    "لقيت رابط في الحافظة": "Found a link in the clipboard",
    "لما حد يدعوك لصفحة، هتلاقيها هنا.": "When someone invites you to a page, it shows up here.",
    "لوحة Trello": "Trello board",
    "لوحة الأوامر": "Command palette",
    "لوحة الأوامر والبحث": "Command palette and search",
    "لوحة روابطك": "Your link board",
    "متصفح": "Browser",
    "متصل": "Online",
    "مثبّت": "Installed",
    "مجموعة": "Group",
    "مجموعة جديدة": "New group",
    "محتاج رابط ICS": "An ICS link is required",
    "محتاج رابط اللوحة": "The board link is required",
    "محتاج مفتاح AI الأول — ضيفه من الإعدادات": "You need an AI key first — add it in Settings",
    "محدد": "selected",
    "محرر": "Editor",
    "محرر — يضيف ويعدل": "Editor — can add and edit",
    "محفوظ": "Saved",
    "محوّل عملات": "Currency converter",
    "مراجع واجهات": "UI references",
    "مربع": "Square",
    "مرتّبة زي ما بتحب.": "arranged the way you like.",
    "مرجع الويب الأساسي": "The web's main reference",
    "مزامنة لحظية على كل الأجهزة، وبياناتك محمية بسياسات صفوف.": "Live sync across devices, with row-level security on your data.",
    "مزوّد الذكاء الاصطناعي": "AI provider",
    "مساحات وصفحات ومجموعات، بحث عربي ذكي، مشاركة، وودجات — على كل أجهزتك.": "Workspaces, pages and groups, smart Arabic search, sharing and widgets — on all your devices.",
    "مساحة العمل": "Workspace",
    "مساحة عمل جديدة": "New workspace",
    "مساحتي": "My workspace",
    "مستدير": "Rounded",
    "مستندات": "Documents",
    "مستندات الصفحة": "Page documents",
    "مسح": "Clear",
    "مش قادر أتأكد": "Couldn't verify",
    "مش قادر أجيب البيانات": "Couldn't load the data",
    "مش قادر أحذف الملف": "Couldn't delete the file",
    "مش قادر أحفظ": "Couldn't save",
    "مش قادر أحفظ الترتيب": "Couldn't save the order",
    "مش قادر أعمل دعوة": "Couldn't create the invite",
    "مش قادر أفتح الملف": "Couldn't open the file",
    "مش قادر أقبل الدعوة": "Couldn't accept the invite",
    "مش قادر أنزّل الملف": "Couldn't download the file",
    "مش قادر أنسخ": "Couldn't copy",
    "مش قادر أنسخ — انسخ يدوي": "Couldn't copy — copy it manually",
    "مش متأكد من الرابط": "Not sure about this link",
    "مشاركة": "Share",
    "مشاركة الصفحة": "Share the page",
    "مشاركة من تطبيق تاني": "Share from another app",
    "مشاهد": "Viewer",
    "مشاهد — يقرأ بس": "Viewer — read only",
    "مشترك معايا": "Shared with me",
    "مشروع جديد": "New project",
    "مشكلة في الاتصال:": "Connection problem:",
    "مطر": "Rain",
    "مطر خفيف": "Light rain",
    "مطر غزير": "Heavy rain",
    "معرض صور": "Image gallery",
    "مفتاح Gemini المجاني من aistudio.google.com — و OpenRouter عنده موديلات مجانية.": "A free Gemini key comes from aistudio.google.com — OpenRouter also has free models.",
    "مفيش أسعار": "No prices",
    "مفيش اقتراحات": "No suggestions",
    "مفيش ترجمة": "No translation",
    "مفيش روابط": "No links",
    "مفيش روابط في الملف": "No links in the file",
    "مفيش روابط لسه": "No links yet",
    "مفيش روابط مفهومة": "No readable links",
    "مفيش صفحات مشتركة": "No shared pages",
    "مفيش قفل. اكتب كلمة سر وهتتطلب من أي حد يفتح رابط المشاركة.": "No lock. Set a password and anyone opening the share link will need it.",
    "مفيش مجموعات — اعمل مجموعة الأول": "No groups — create one first",
    "مفيش مستندات على الرابط ده لسه.": "No documents on this link yet.",
    "مفيش مفتاح محفوظ — الميزات معطلة.": "No key saved — the features are off.",
    "مفيش مواعيد قريبة": "No upcoming events",
    "مفيش نت — بتشوف آخر نسخة محفوظة، والتعديلات هتستنى النت": "No connection — you're seeing the last saved copy, and changes will wait",
    "مفيش وصف محفوظ.": "No saved description.",
    "مقدرتش أجيب النسخة — جرّب تاني بعدين": "Couldn't fetch the version — try again later",
    "مقفولة — اكتب كلمة سر جديدة أو سيبها فاضية وتشيل القفل": "Locked — set a new password, or leave it empty to remove the lock",
    "ملاحظات": "Notes",
    "ملف CSV فاضي": "The CSV file is empty",
    "ملف JSON غير صالح": "Invalid JSON file",
    "ملفاتك محفوظة في مخزن خاص بحسابك، ومحدش غيرك يشوفها.": "Your files sit in a private bucket on your account; nobody else can see them.",
    "من": "from",
    "من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».": "From the browser menu (⋮) pick \"Install app\" or \"Add to home screen\".",
    "مهام": "Tasks",
    "مهام (ICS)": "Tasks (ICS)",
    "نسخ": "Copy",
    "نسخ الرابط": "Copy link",
    "نسخ الروابط": "Copy links",
    "نسخ الصفحة": "Copy page",
    "نسخ العنوان": "Copy title",
    "نشر الواجهات والمراجعات": "Publishing and reviews",
    "نقل": "Move",
    "نقل لمجموعة": "Move to a group",
    "نقل لمجموعة تانية": "Move to another group",
    "نهار": "Daylight",
    "هفتح": "Opening",
    "ودجات متصلة": "Connected widgets",
    "ودجة": "Widget",
    "ودجة جديدة": "New widget",
    "ودجة متصلة": "Connected widget",
    "وسم": "Tag",
    "وسوم": "Tags",
    "وضع التحديد المتعدد": "Multi-select mode",
    "وضع التركيز": "Focus mode",
    "وضع التركيز — Esc للخروج": "Focus mode — Esc to exit",
    "وقت الراحة": "Break time",
    "وقت الشغل": "Work time",
    "يعرض صورة الصفحة المحفوظة كخلفية للكارت.": "Shows the saved page image as the card background.",
    "اسحب روابط هنا أو أضف روابط للمجموعة.": "Drag links here, or add links to the group.",
    "روابط غير مجمّعة": "Ungrouped links",
    "مفيش روابط مكررة 👌": "No duplicate links 👌",
    "فتح الكل": "Open all",
    "خيارات المجموعة": "Group options",
    "مهمة جديدة": "New task",
    "اكتب أي حاجة…": "Write anything…",
    "من مقبض السحب في الكارت (⋮) رتّب الروابط، ومن مقبض المجموعة رتّب المجموعات. بيشتغل باللمس والماوس، والترتيب بيتحفظ في الداتابيز.": "Use the card handle (⋮) to reorder links and the group handle to reorder groups. Works with mouse and touch, and the order is saved to the database.",
    "من غير OAuth: بتلصق رابط تقويم سري (ICS) أو رابط لوحة Trello العام أو تيكرات، والودجة بتقرأ من المصدر العام.": "No OAuth: paste a secret calendar link (ICS), a public Trello board link, or tickers, and the widget reads the public source.",
    "رطوبة": "humidity",
    "رياح": "wind",
    "كم/س": "km/h",
    "الصفحة": "Page",
    "روابط": "links",
    "مجموعات": "groups",
    "كليكات": "clicks",
    "مساحة": "workspace",
    "ودجات": "widgets",
    "مهمة": "task",
    "ملاحظة": "note",
    "الملاحظات": "Notes",
    "الوقت": "Time",
    "التاريخ": "Date",
    "الإعدادات": "Settings",
    "يوم": "day",
    "يومي": "Daily",
    "عام": "General",
    "النهارده": "Today",

    /* Page background dialog (all tabs) */
    "تدرجات": "Gradients",
    "أنماط": "Patterns",
    "صورة / CSS": "Image / CSS",
    "شدة التعتيم": "Overlay",
    "ضبابية": "Blur",
    "اتجاه": "Angle",
    "حجم النمط": "Pattern size",
    "إرجاع للافتراضي": "Reset to default",
    "بدون": "None",
    "لون النمط": "Pattern color",
    "بيتطبق فوق لون الصفحة": "Applied over the page color",
    "رابط صورة": "Image URL",
    "استخدم الصورة": "Use image",
    "مسح": "Clear",
    "أو CSS مخصص": "Or custom CSS",
    "تدرج مخصص": "Custom gradient",
    "CSS مخصص": "Custom CSS",
    "اكتب رابط صحيح": "Enter a valid URL",
    "الصورة بتتحمّل lazy وبتتخزن كرابط — لو الرابط وقع الصفحة بترجع للخلفية العادية.": "The image loads lazily and is stored as a link — if it breaks, the page falls back to the normal background.",

    /* ready-made photos tab (Page background) */
    "صور جاهزة · Photos": "Photos",
    "الكل · All": "All",
    "طبيعة · Nature": "Nature",
    "مينيمال · Minimal": "Minimal",
    "تقنية وكود · Tech & code": "Tech & code",
    "مجرد · Abstract": "Abstract",
    "داكنة · Dark": "Dark",
    "ألوان · Colors": "Colors",
    "ابحث في الصور… · Search photos": "Search photos…",
    "بحث في الصور · Search photos": "Search photos",
    "دوس على أي صورة تتطبّق على الصفحة على طول، وبعدين «حفظ».": "Click a photo to apply it right away, then press Save.",
    "معاينة حية — دوس «حفظ» تحتفظ بيها": "Live preview — press Save to keep it",
    "مواقع صور · Wallpaper sites": "Wallpaper sites",
    "بتفتح في تاب جديد · opens in a new tab": "opens in a new tab",
    "المصدر: Unsplash — مجاني وبدون مفاتيح API.": "Source: Unsplash, free and with no API keys.",
    "مفيش صورة بالبحث ده · No photos match that search": "No photos match that search",
    "تصفير": "Reset",
    "مفيش مهام — أضف واحدة تحت": "No tasks yet — add one below",
    "نسخة التطبيق": "App version",
    "فحص التحديثات": "Check for updates",
    "بيفحص…": "Checking…",
    "إنت على آخر نسخة": "You are on the latest version",
    "فيه نسخة جديدة متاحة — اضغط للتحديث": "A new version is available — tap to update",
    "تحديث": "Update",
    "إخفاء": "Dismiss",
    "حدد التاريخ من التعديل": "Pick a date from edit",
    "أضف عادة من التعديل": "Add a habit from edit",
    "أضف روابط صور من التعديل": "Add image links from edit",
    "بيحمّل…": "Loading…"
  };

  /* composed strings (counts, joiners) */
  var RULES = [
    [/^رطوبة (\d+)%$/, 'humidity $1%'],
    [/^رياح (\d+) كم\/س$/, 'wind $1 km/h'],
    [/^1\s*رابط$/, '1 link'],
    [/^1\s*مجموعة$/, '1 group'],
    [/^1\s*صفحة$/, '1 page'],
    [/^(\d+)\s*رابط$/, '$1 links'],
    [/^(\d+)\s*روابط$/, '$1 links'],
    [/^(\d+)\s*مجموعة$/, '$1 groups'],
    [/^(\d+)\s*صفحة$/, '$1 pages'],
    [/^(\d+)\s*كليكات$/, '$1 clicks'],
    [/^(\d+)\s*جديد$/, '$1 new'],
    [/^رابط (\d+)$/, 'link $1'],
    [/^روابط مكررة \((\d+)\)$/, 'Duplicate links ($1)'],
    [/^خلص الفحص — (\d+)$/, 'Check finished — $1'],
    [/^· آخر مرة (.+)$/, '· last $1'],
    [/^ساعة · (.+)$/, 'clock · $1'],
    [/^رابط · (.+)$/, 'link · $1'],
    [/^صفحة: (.+)$/, 'page: $1'],
    [/^مشاركة: (.+)$/, 'shared: $1'],
    [/^كلمة سر: (.+)$/, 'password: $1'],
    [/^كليكات: (.+)$/, 'clicks: $1'],
    [/^وسوم: (.+)$/, 'tags: $1'],
    [/^مش قادر أنسخ: (.+)$/, "Couldn't copy: $1"],
    [/^خطأ: (.+)$/, 'Error: $1'],
    [/^مشكلة في الاتصال: (.+)$/, 'Connection problem: $1'],
    [/^(\d+)\s*رابط\s*·\s*ينفع ترجعهم في أي وقت$/, '$1 links · restore them any time'],
    [/^(\d+)\s*رابط\s*·\s*آخر نسخة$/, '$1 links · last version']
  ];

  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP_SELECTOR = '#pages-nav, .card, .group-head h3, .tag-item, .ws-meta b, #share-body, .lb3-recent .rc, .lb3-shared .sp, #page-head h1, .brand-text small, [data-notrans]';

  function translateStr(input) {
    if (LB3.lang !== 'en') return input;
    var s = String(input == null ? '' : input);
    if (!/[\u0600-\u06FF]/.test(s)) return input;
    var lead = (s.match(/^\s*/) || [''])[0];
    var trail = (s.match(/\s*$/) || [''])[0];
    var core = s.trim();
    if (!core) return input;
    if (DICT[core]) return lead + DICT[core] + trail;
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i][0].test(core)) return lead + core.replace(RULES[i][0], RULES[i][1]) + trail;
    }
    /* composed strings: "part · part" */
    if (core.indexOf(' · ') >= 0) {
      var parts = core.split(' · ');
      var done = parts.map(function (p) {
        var t = p.trim();
        if (!/[\u0600-\u06FF]/.test(t)) return t;
        if (DICT[t]) return DICT[t];
        for (var j = 0; j < RULES.length; j++) if (RULES[j][0].test(t)) return t.replace(RULES[j][0], RULES[j][1]);
        return t;
      });
      if (done.join(' · ') !== core) return lead + done.join(' · ') + trail;
    }
    return input;
  }

  function skip(node) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    if (el.closest && el.closest(SKIP_SELECTOR)) return true;
    if (el.closest('script, style, textarea')) return true;
    return false;
  }

  function translateNode(node) {
    if (!node || skip(node)) return;
    if (node.nodeType === 3) {
      var next = translateStr(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== 1) return;
    ['placeholder', 'title', 'aria-label', 'alt'].forEach(function (attr) {
      var v = node.getAttribute && node.getAttribute(attr);
      if (v) {
        var nv = translateStr(v);
        if (nv !== v) node.setAttribute(attr, nv);
      }
    });
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
    var n;
    var batch = [];
    while ((n = walker.nextNode())) batch.push(n);
    batch.forEach(function (t) {
      if (skip(t)) return;
      var next = translateStr(t.nodeValue);
      if (next !== t.nodeValue) t.nodeValue = next;
    });
    var els = node.querySelectorAll ? node.querySelectorAll('[placeholder],[title],[aria-label],[alt]') : [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest(SKIP_SELECTOR)) continue;
      for (var a = 0; a < ATTRS.length; a++) {
        var v = el.getAttribute(ATTRS[a]);
        if (!v) continue;
        var nv = translateStr(v);
        if (nv !== v) el.setAttribute(ATTRS[a], nv);
      }
    }
  }

  var pending = null;
  function schedule(root) {
    if (LB3.lang !== 'en') return;
    if (pending) { pending.push(root); return; }
    pending = [root];
    setTimeout(function () {
      var list = pending; pending = null;
      list.forEach(function (r) { try { translateNode(r); } catch (e) {} });
      translateNode(document.body);
    }, 40);
  }

  function applyLang() {
    document.documentElement.lang = LB3.lang;
    document.documentElement.dir = LB3.lang === 'en' ? 'ltr' : 'rtl';
    document.title = LB3.lang === 'en' ? 'Linkboard — your link board' : 'Linkboard — لوحة روابطك';

    /* dates and numbers follow the interface language */
    if (!Date.prototype.__lb3) {
      var origDate = Date.prototype.toLocaleDateString, origTime = Date.prototype.toLocaleTimeString, origBoth = Date.prototype.toLocaleString;
      var mapLoc = function (loc) {
        if (LB3.lang !== 'en') return loc;
        if (!loc || /^ar/i.test(String(loc))) return 'en-GB';
        return loc;
      };
      Date.prototype.toLocaleDateString = function (l, o) { return origDate.call(this, mapLoc(l), o); };
      Date.prototype.toLocaleTimeString = function (l, o) { return origTime.call(this, mapLoc(l), o); };
      Date.prototype.toLocaleString = function (l, o) { return origBoth.call(this, mapLoc(l), o); };
      Date.prototype.__lb3 = true;
    }
    if (LB3.lang === 'en') translateNode(document.body);
    var btn = document.getElementById('lb3-lang-btn');
    if (btn) btn.textContent = LB3.lang === 'en' ? 'ع' : 'EN';
  }

  function mountToggle() {
    if (document.getElementById('lb3-lang-btn')) return;
    var bar = document.querySelector('.topbar');
    if (!bar) return;
    var btn = LB3.el('<button class="icon-btn" id="lb3-lang-btn" title="English / عربي" aria-label="Language">' + (LB3.lang === 'en' ? 'ع' : 'EN') + '</button>');
    var theme = bar.querySelector('#theme-btn');
    if (theme) bar.insertBefore(btn, theme); else bar.appendChild(btn);
    btn.onclick = function () { LB3.setLang(LB3.lang === 'en' ? 'ar' : 'en'); };
  }

  LB3.register('i18n', {
    init: function () {
      LB3.translate = translateStr;
      LB3.applyLang = applyLang;
      LB3.setLang(LB3.lang, true);
      LB3.hook(function () {
        mountToggle();
        if (LB3.lang === 'en') schedule(document.body);
      });
      var obs = new MutationObserver(function (muts) {
        if (LB3.lang !== 'en') return;
        muts.forEach(function (m) {
          if (m.type === 'childList') {
            m.addedNodes.forEach(function (n) { schedule(n); });
          } else if (m.type === 'characterData') {
            schedule(m.target);
          } else if (m.type === 'attributes') {
            schedule(m.target);
          }
        });
      });
      obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
      if (LB3.lang === 'en') applyLang();
    },
    dict: DICT,
    translate: translateStr
  });
})();
