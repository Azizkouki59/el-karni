/** Every text the app shows, in Tunisian derja. Money arrives already formatted. */

const CURRENCY = 'د.ت';
const money = (amount: string) => `${amount} ${CURRENCY}`;

/** 1 كليان, 2 زوز كليانات, 3 to 10 plural, then singular again. */
function countCustomers(n: number): string {
  if (n === 1) return 'كليان واحد';
  if (n === 2) return 'زوز كليانات';
  return n <= 10 ? `${n} كليانات` : `${n} كليان`;
}

export const S = {
  currency: CURRENCY,
  money,
  trial: 'نسخة تجربة',
  optional: '(موش لازم)',
  back: 'ارجع',
  save: 'احفظ',
  cancel: 'لا، سيّبها',
  loadFailed: 'ما نجّمناش نحلّو الكرني',
  loadFailedHelp: 'سكّر التطبيقة وعاود حلّها. ما تفسّخش التطبيقة وما تفسّخش بيانات المتصفّح: الكرني متاعك فيهم.',
  reload: 'عاود حلّ',

  nav: { label: 'القائمة', customers: 'الكرني', stock: 'السلعة', today: 'اليوم' },

  dates: {
    today: 'اليوم',
    yesterday: 'البارح',
    before: 'قبل',
    weekdays: ['الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعة', 'السبت'],
    months: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  },

  update: { ready: 'فمّا نسخة جديدة من التطبيقة', apply: 'حدّث توّا' },

  welcome: {
    top: 'مرحبا بيك',
    sub: 'الكريدي والسلعة، في تليفونك',
    shopName: 'شنوّا اسم الحانوت؟',
    shopHint: 'الاسم يظهر للكليان في رسالة الواتساب',
    start: 'نبدا نخدم',
    haveBackup: 'عندي نسخة محفوظة، رجّعها',
    signedIn: (email: string) => `دخلت بـ ${email}. اكتب اسم الحانوت وابدا.`,
    fetching: 'نلوّجو على الكرني متاعك في الكونت...',
  },

  customers: {
    owed: (n: number) => (n === 0 ? 'ما عندك فلوس عند حتى حد' : `فلوسك عند ${countCustomers(n)}`),
    search: 'لوّج على كليان',
    add: '+ كليان',
    settings: 'الإعدادات والنسخة المحفوظة',
    empty: 'الكرني فارغ',
    emptyHelp: 'زيد أوّل كليان، وقيّد عليه الكريدي متاعو.',
    addFirst: 'زيد أوّل كليان',
    notFound: 'ما لقينا حد بالاسم هذا',
    erased: 'كليان ممسوح',
    backupDue: 'احفظ نسخة من الكرني: كان التليفون يضيع، الكرني يضيع معاه.',
    backupNow: 'احفظ نسخة',
    accountDue: 'الكرني موجود كان في التليفون هذا. اعمل كونت باش ما يضيعش.',
    accountNow: 'اعمل كونت',
  },

  limit: { near: 'قريب للحد', over: 'فات الحد', clear: 'خالص' },

  customer: {
    owes: 'باقي في الكرني',
    owesNothing: 'خالص، ما عندو شي',
    edit: 'بدّل معلومات الكليان',
    credit: '+ كريدي',
    payment: 'خلاص',
    limit: 'حدّ الكريدي',
    limitDown: 'نقّص الحد',
    limitUp: 'زيد في الحد',
    remaining: (amount: string) => `مازال ينجم ياخو ${money(amount)}`,
    exceeded: (amount: string) => `فات الحد بـ ${money(amount)}`,
    whatsapp: 'ابعثلو حسابو في واتساب',
    reminder: (customer: string, balance: string, shop: string) =>
      `عسلامة ${customer}، باقي في الكرني ${money(balance)} عند ${shop}. وقت إلي يساعدك.`,
    noHistory: 'مازال ما فمّا حتى قيد',
    more: 'وري القديم',
  },

  entry: {
    payment: 'خلاص',
    opening: 'كريدي قديم',
    other: 'حاجة أخرى',
    reversal: (what: string) => `ترجّع: ${what}`,
    undone: 'ترجّع',
    overLimit: 'فات الحد، وإنت قبلت',
    undo: 'رجّع',
    undoThis: 'رجّع القيد هذا',
    creditSaved: 'تقيّد.',
    paymentSaved: 'الخلاص تقيّد.',
    undoneNow: 'ترجّع، والحساب ولّى كيما كان.',
  },

  credit: {
    title: (name: string) => `كريدي جديد: ${name}`,
    howMuch: 'بقدّاش خذا بالدينار؟',
    what: 'شنوّا خذا؟',
    write: 'اكتب بقدّاش خذا',
    after: (amount: string) => `الكرني يولّي ${money(amount)}`,
    warning: (amount: string) => `رد بالك: يفوت الحد بـ ${money(amount)}`,
    save: 'قيّد',
    saveOver: 'قيّد، وأنا نتحمّل',
  },

  payment: {
    title: (name: string) => `خلاص: ${name}`,
    howMuch: 'قدّاش خلّص بالدينار؟',
    all: 'الكل',
    write: 'اكتب قدّاش خلّص',
    tooMuch: 'أكثر ملّي في الكرني',
    left: (amount: string) => `يبقى عندو ${money(amount)}`,
    save: 'قيّد الخلاص',
  },

  amount: {
    unclear: 'المبلغ موش واضح',
    didYouMean: 'قدّاش تقصد؟',
  },

  customerForm: {
    newTop: 'الكرني',
    newBig: 'كليان جديد',
    newSub: 'اسم وحدّ، وبرّا',
    editBig: 'المعلومات',
    editSub: 'الاسم والنومرو',
    editHint: 'الاسم يظهر في رسالة الواتساب',
    name: 'اسم الكليان',
    limit: 'حدّ الكريدي',
    opening: 'كريدي قديم من الكرني الورقي',
    openingAdd: 'قيّد الكريدي القديم',
    phone: 'نومرو التليفون',
    phoneBad: 'النومرو موش صحيح',
    hint: 'الحد تنجّم تبدّلو وقت إلي تحب',
    sameName: 'رد بالك: عندك كليان بنفس الاسم',
    add: 'زيدو في الكرني',
    archive: 'خبّي الكليان',
    archiveHint: 'ما عادش يظهر في الكرني، وحسابو يبقى محفوظ.',
    erase: 'امسح اسمو ونومروه',
    eraseHint: 'الاسم والنومرو يتمسحو نهائيا من التليفون. المبالغ تبقى بلا اسم. النسخ إلي حفظتهم قبل مازال فيهم الاسم.',
    eraseConfirm: 'إيه، امسح نهائيا',
    onlyWhenClear: 'لازم يكون خالص باش تخبّيه ولا تمسح اسمو.',
  },

  stock: {
    ranOut: (n: number) => (n === 1 ? 'سلعة وفات' : 'وفاو'),
    sub: 'أنزل على إلي وفى، وعاود أنزل كي تشريه',
    out: 'وفى',
    /** Ready names, so that the owner taps instead of typing. */
    common: [
      'حليب', 'خبز', 'سكّر', 'زيت', 'ماء', 'عظم', 'قهوة', 'تاي', 'ياغرت', 'مقرونة', 'كسكسي', 'سميد', 'فرينة', 'روز', 'طماطم',
      'هريسة', 'تن', 'جبن', 'زبدة', 'ملح', 'حمص', 'عدس', 'قازوز', 'عصير', 'بسكوي', 'شكلاطة', 'جافيل', 'صابون', 'غبرة صابون', 'كلينكس',
    ],
    other: 'حاجة أخرى وفات؟',
    add: 'زيدها',
    empty: 'ما وفى شي',
    remove: (name: string) => `امسح من القايمة: ${name}`,
  },

  today: {
    title: 'اليوم',
    sub: 'آش صار في الحانوت',
    credit: 'طلع كريدي',
    payments: 'دخل خلاص',
    limits: 'فاتو الحد ولا قريب',
    noLimits: 'حتى حد ما قرّب للحد',
    buy: 'لازمك تشري',
  },

  settings: {
    top: 'الإعدادات',
    big: 'الحانوت',
    sub: 'الاسم والنسخة المحفوظة',
    shopName: 'اسم الحانوت',
    backup: 'النسخة المحفوظة',
    backupText: 'الكرني موجود كان في التليفون هذا. احفظ نسخة كل جمعة وابعثها لروحك.',
    backupTextWithAccount: 'ملف فيه الكرني الكل، تنجّم تخلّيه عندك زيادة على الكونت.',
    lastNever: 'مازلت ما حفظت حتى نسخة',
    last: (day: string) => `آخر نسخة: ${day}`,
    download: 'احفظ نسخة في التليفون',
    share: 'ابعث النسخة',
    privacy: 'النسخة فيها أسامي الكليانات ونوامرهم. ما تبعثها كان لروحك.',
    restore: 'رجّع نسخة محفوظة',
    exported: 'النسخة تحفظت.',
    storageSafe: 'المتصفّح وعد باش ما يفسّخش الكرني وحدو',
    storageUnsafe: 'المتصفّح ما وعدش باش يحافظ على الكرني. ثبّت التطبيقة على الشاشة، واحفظ نسخة ديما.',
    archived: 'الكليانات المخبّيين',
    unarchive: 'رجّعو',
  },

  account: {
    title: 'الكونت',
    why: 'كي تدخل بكونت، الكرني يتحفظ وحدو في الأنترنات. كان التليفون يضيع، تدخل من تليفون آخر ويرجع كل شي.',
    google: 'أدخل بـ Google',
    haveAccount: 'عندي كونت، أدخل بـ Google',
    expired: 'خرجت من الكونت. أدخل مرّة أخرى باش الكرني يتحفظ.',
    signInFailed: 'ما دخلتش. عاود مرّة أخرى.',
    needsInternet: 'لازم الأنترنات باش تدخل.',
    signOut: 'أخرج من الكونت',
    signedOut: 'خرجت. الكرني قعد في التليفون هذا.',
    saved: 'كل شي محفوظ في الكونت',
    busy: 'قاعد يتحفظ...',
    waiting: (n: number) => (n === 1 ? 'مازالت حاجة وحدة ما تحفظتش في الكونت' : `مازالو ${n} حاجات ما تحفظوش في الكونت`),
    last: (day: string) => `آخر مرّة: ${day}`,
    unreachable: 'ما فمّاش أنترنات. الكرني محفوظ في التليفون، ويمشي للكونت وحدو كي ترجع.',
    failed: 'ما تحفظش في الكونت. الكرني محفوظ في التليفون. نعاودو بعد دقيقة.',
    notYours: 'الحانوت إلي في التليفون هذا متاع كونت آخر. أخرج، وأدخل بالكونت إلي بديت بيه.',
    again: 'احفظ توّا',
    otherShop: (name: string) => `الكونت هذا فيه حانوت آخر: ${name}. ما تبدّل شي في التليفون.`,
    keepPhone: 'خلّي إلي في التليفون وأخرج من الكونت',
    takeAccount: 'حلّ حانوت الكونت',
    takeTitle: (name: string) => `تحلّ ${name}؟`,
    takeWarning: 'كل شي موجود توّا في التليفون هذا يتبدّل بحانوت الكونت. احفظ نسخة قبل.',
    takeConfirm: 'إيه، بدّل',
  },

  restore: {
    title: 'ترجّع النسخة هذي؟',
    from: (day: string) => `تحفظت: ${day}`,
    contains: (shop: string, customers: number, entries: number) => `${shop}: ${countCustomers(customers)}، ${entries} قيد`,
    owed: (amount: string) => `مجموع الكريدي: ${money(amount)}`,
    warning: 'كل شي موجود توّا في التليفون هذا يتبدّل بالنسخة هذي.',
    confirm: 'إيه، رجّعها',
    done: 'النسخة رجعت.',
    errors: {
      not_a_backup: 'الملف هذا موش نسخة من الكرني. ما تبدّل شي.',
      newer_version: 'النسخة هذي من تطبيقة أجدد. حدّث التطبيقة قبل. ما تبدّل شي.',
      damaged: 'النسخة هذي فيها غلط. ما تبدّل شي.',
    },
  },

  errors: {
    invalid_amount: 'المبلغ موش واضح',
    over_limit: 'يفوت الحد',
    payment_above_balance: 'أكثر ملّي في الكرني',
    already_reversed: 'القيد هذا ترجّع قبل',
    reversal_below_zero: 'الكليان خلّص عليه. رجّع الخلاص قبل.',
    opening_exists: 'الكريدي القديم مقيّد من قبل',
    balance_not_zero: 'لازم يكون خالص قبل',
    not_found: 'ما لقيناهاش',
    saveFailed: 'ما تقيّدش! عاود مرّة أخرى.',
  },
} as const;
