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
    next: 'كمّل',
    haveBackup: 'عندي نسخة محفوظة، رجّعها',
  },

  starter: {
    top: 'شنوّا تبيع؟',
    big: 'السلعة',
    sub: 'كل شي حاضر، بدّل إلي تحب',
    name: 'الاسم',
    priceOf: (name: string) => `سوم ${name}`,
    unpriced: 'اكتب سومهم كان تبيعهم',
    check: 'الأسوام تقريبية، ثبّتها قبل ما تبدا',
    addOther: '+ سلعة أخرى',
    none: 'تنجّم تزيد السلعة من بعد',
    missingName: 'فمّا سلعة ناقصها الاسم',
    missingPrice: (name: string) => `اكتب سوم: ${name}`,
    start: 'نبدا نخدم',
    products: {
      milk: 'حليب', sugar: 'سكّر', coffee: 'قهوة', oil: 'زيت', water: 'ماء', pasta: 'مقرونة', tomato: 'طماطم', harissa: 'هريسة',
      couscous: 'كسكسي', semolina: 'سميد', eggs: 'عظم', tea: 'تاي', flour: 'فرينة', rice: 'روز', bread: 'خبز', yogurt: 'ياغرت',
      butter: 'زبدة', cheese: 'جبن', tuna: 'تن', salt: 'ملح', chickpeas: 'حمص', lentils: 'عدس', soda: 'قازوز', juice: 'عصير',
      biscuits: 'بسكوي', chocolate: 'شكلاطة', bleach: 'جافيل', soap: 'صابون', detergent: 'غبرة صابون', tissues: 'كلينكس',
    },
    /** What each starting price is for. */
    sizes: {
      milk: '1 ل', bread: 'باقات', sugar: '1 كغ', oil: '1 ل', water: '1,5 ل', eggs: '4 عظمات',
      coffee: '250 غ', tea: '100 غ', yogurt: '100 غ', couscous: '1 كغ', semolina: '1 كغ', flour: '1 كغ',
      tomato: '800 غ', harissa: '135 غ', tuna: '160 غ', bleach: '1,5 ل', tissues: '250 ورقة',
    } as Record<string, string>,
  },

  customers: {
    owed: (n: number) => (n === 0 ? 'ما عندك فلوس عند حتى حد' : `فلوسك عند ${countCustomers(n)}`),
    search: 'لوّج على كليان',
    add: '+ كليان',
    settings: 'الإعدادات والنسخة المحفوظة',
    empty: 'مازال ما عندك حتى كليان. زيد أوّل واحد.',
    notFound: 'ما لقينا حد بالاسم هذا',
    erased: 'كليان ممسوح',
    backupDue: 'احفظ نسخة من الكرني: كان التليفون يضيع، الكرني يضيع معاه.',
    backupNow: 'احفظ نسخة',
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
    creditSaved: 'تقيّد، والسلعة نقصت وحدها.',
    freeCreditSaved: 'تقيّد.',
    paymentSaved: 'الخلاص تقيّد.',
    undoneNow: 'ترجّع، والحساب ولّى كيما كان.',
  },

  credit: {
    title: (name: string) => `كريدي جديد: ${name}`,
    sub: 'أنزل على السلعة إلي خذاها',
    choose: 'اختار سلعة',
    after: (amount: string) => `الكرني يولّي ${money(amount)}`,
    warning: (amount: string) => `رد بالك: يفوت الحد بـ ${money(amount)}`,
    save: 'قيّد',
    saveOver: 'قيّد، وأنا نتحمّل',
    minusOne: (name: string) => `نقّص واحد: ${name}`,
    out: 'وفى',
    other: 'حاجة أخرى',
    otherHint: 'مبلغ حرّ',
    otherAmount: 'بقدّاش؟',
    otherLabel: 'شنوّا هي؟ (موش لازم)',
    otherAdd: 'زيدها',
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
    opening: 'كريدي قديم من الكرني الورقي (موش لازم)',
    openingAdd: 'قيّد الكريدي القديم',
    phone: 'نومرو التليفون (موش لازم)',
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
    toRefill: 'لازمهم يتعاودو',
    of: (n: number) => (n === 0 ? 'مازال ما زدت حتى سلعة' : `من ${n} نوع سلعة`),
    add: '+ سلعة جديدة',
    minus: (name: string) => `نقّص واحد: ${name}`,
    plus: (name: string) => `زيد واحد: ${name}`,
    status: { needs_count: 'ثبّت العدد', out: 'وفى', low: 'قريب يوفى', ok: 'موجود' },
    archived: (n: number) => `السلع المخبّية (${n})`,
    unarchive: 'رجّعها',
  },

  product: {
    newTop: 'السلعة',
    newBig: 'سلعة جديدة',
    newSub: 'اسم وسوم، وبرّا',
    inShop: 'في الحانوت',
    restock: 'دخلت سلعة جديدة؟',
    restockSave: 'زيدهم',
    count: 'حسبت الرفّ؟ قدّاش لقيت؟',
    countSave: 'ثبّت العدد',
    details: 'المعلومات',
    name: 'اسم السلعة',
    price: 'السوم بالدينار',
    min: 'فكّرني كي يبقى',
    qty: 'قدّاش عندك توّا؟ (موش لازم)',
    icon: 'التصويرة',
    icons: { carton: 'علبة حليب', bottle: 'دبّوزة', bag: 'باكو', can: 'حكّة', egg: 'عظمة', glass: 'كاس' },
    priceHint: 'السوم الجديد ما يبدّلش الكريدي القديم',
    fill: 'اكتب الاسم والسوم',
    bad: 'فمّا رقم موش واضح',
    add: 'زيدها',
    archive: 'خبّي السلعة',
    saved: 'تحفظ.',
  },

  today: {
    title: 'اليوم',
    sub: 'آش صار في الحانوت',
    credit: 'طلع كريدي',
    payments: 'دخل خلاص',
    limits: 'فاتو الحد ولا قريب',
    noLimits: 'حتى حد ما قرّب للحد',
    buy: 'لازمك تشري',
    noBuy: 'السلعة الكل موجودة',
  },

  settings: {
    top: 'الإعدادات',
    big: 'الحانوت',
    sub: 'الاسم والنسخة المحفوظة',
    shopName: 'اسم الحانوت',
    backup: 'النسخة المحفوظة',
    backupText: 'الكرني موجود كان في التليفون هذا. احفظ نسخة كل جمعة وابعثها لروحك.',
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
