// Why each stop is on its tour: one written sentence per stop, shown in the tour card above the record's own text.
// The sentences place a stop in the tour's story and carry no figures: the figures are in the record's file, with
// their sources. This file is fetched when the first tour starts, not with the first load.

import type { Bi } from '../../i18n/format';

export type TourNotes = Readonly<Record<string, Readonly<Record<string, Bi>>>>;

export const TOUR_NOTES: TourNotes = {
  energy: {
    hormuz: { ar: 'نبدأ من هنا لأنه المخرج البحري الوحيد لنفط الخليج وغازه إلى العالم.', en: 'We start here: it is the only way out by sea for the Gulf’s oil and gas.' },
    'bab-al-mandab': { ar: 'البوابة الجنوبية للبحر الأحمر: ما يخرج من هرمز نحو أوروبا يمرّ منها قبل السويس.', en: 'The southern gate of the Red Sea: what leaves Hormuz for Europe passes here before Suez.' },
    suez: { ar: 'أقصر طريق بين آسيا وأوروبا، وإغلاقها يعني الدوران حول أفريقيا كلها.', en: 'The shortest route between Asia and Europe; closing it means sailing round all of Africa.' },
    malacca: { ar: 'الممر الذي يصل نفط الخليج بمصانع شرق آسيا، وأكثر ما تخشاه الصين على إمداداتها.', en: 'The lane that takes Gulf oil to East Asia’s factories, and China’s chief worry for its supplies.' },
    bosphorus: { ar: 'المنفذ الوحيد للبحر الأسود، ومنه يخرج نفط روسيا وكازاخستان وحبوب أوكرانيا.', en: 'The Black Sea’s only exit, for Russian and Kazakh oil and for Ukraine’s grain.' },
    panama: { ar: 'يصل المحيطين الأطلسي والهادئ، وتتحكّم في طاقته مياه الأمطار لا السياسة وحدها.', en: 'It joins the Atlantic and the Pacific, and rainfall, not politics alone, sets its capacity.' },
    'cape-of-good-hope': { ar: 'نختم بالطريق البديل: إليه تتحوّل السفن كلما أُغلق البحر الأحمر أو السويس.', en: 'We end with the way round: ships turn to it whenever the Red Sea or Suez is closed.' },
  },
  mideast: {
    'israel-palestine': { ar: 'نبدأ بالملف الذي تتصل به بقية ملفات المنطقة منذ عام 1948.', en: 'We start with the file every other one in the region has touched since 1948.' },
    'lebanon-israel': { ar: 'الجبهة الشمالية للملف نفسه، حيث يتداخل سلاح حزب الله مع أزمة الدولة اللبنانية.', en: 'The same file’s northern front, where Hezbollah’s arms meet the crisis of the Lebanese state.' },
    'syria-transition': { ar: 'الساحة التي تلاقت فيها جيوش المنطقة والعالم، وهي اليوم تختبر انتقالاً سياسياً.', en: 'The arena where regional and world armies met, now testing a political transition.' },
    'iraq-kurdistan': { ar: 'دولة يتقاسمها النفط والهوية والجوار، بين بغداد وأربيل وما حولهما.', en: 'A state pulled between oil, identity and its neighbours, from Baghdad to Erbil.' },
    'iran-us-israel': { ar: 'المواجهة التي تربط معظم المحطات السابقة ببعضها عبر حلفاء إيران وخصومها.', en: 'The confrontation that ties most of the earlier stops together through Iran’s allies and rivals.' },
    yemen: { ar: 'حرب أهلية تحوّلت إلى ورقة ضغط على الملاحة في البحر الأحمر وباب المندب.', en: 'A civil war that became leverage over shipping in the Red Sea and Bab al-Mandab.' },
    'gulf-security': { ar: 'نختم حيث تلتقي كل هذه الملفات بنفط العالم: الخليج ومضيق هرمز.', en: 'We end where all these files meet the world’s oil: the Gulf and the Strait of Hormuz.' },
  },
  europe: {
    'russia-ukraine': { ar: 'نبدأ بأكبر حرب في أوروبا منذ 1945، وهي الحرب المفتوحة الوحيدة في هذه الجولة.', en: 'We start with Europe’s largest war since 1945, the one open war on this tour.' },
    'georgia-breakaway': { ar: 'إقليمان خرجا عن سلطة جورجيا، واعترفت بهما روسيا بعد حرب 2008.', en: 'Two regions outside Georgia’s control, recognised by Russia after the war of 2008.' },
    transnistria: { ar: 'شريط على حدود أوكرانيا مجمّد منذ تفكّك الاتحاد السوفييتي، وفيه قوات روسية.', en: 'A strip on Ukraine’s border, frozen since the Soviet breakup, with Russian troops in it.' },
    'armenia-azerbaijan': { ar: 'نزاع حسمه السلاح بعد ثلاثة عقود، وينتظر معاهدة تثبّت نتيجته.', en: 'A dispute settled by arms after three decades, still waiting for a treaty to fix the outcome.' },
    'kosovo-serbia': { ar: 'ننتقل إلى إرث يوغوسلافيا: دولة أعلنت استقلالها ولا تعترف بها صربيا.', en: 'On to Yugoslavia’s legacy: a state that declared independence and that Serbia does not recognise.' },
    bosnia: { ar: 'نختم بسلام أوقف حرباً ولم يبنِ دولة موحّدة: نظام دايتون وأزماته المتكرّرة.', en: 'We end with a peace that stopped a war without building one state: Dayton and its recurring crises.' },
  },
  asia: {
    'taiwan-strait': { ar: 'نبدأ بالنقطة التي قد تضع أكبر قوتين في العالم وجهاً لوجه.', en: 'We start with the point that could set the world’s two largest powers face to face.' },
    'south-china-sea': { ar: 'امتداد بحري للتنافس نفسه: جزر وشعاب تتنازعها ستّ جهات على طريق تجاري رئيسي.', en: 'The same rivalry at sea: islands and reefs claimed by six parties on a main trade route.' },
    'korean-peninsula': { ar: 'حرب لم تنتهِ بمعاهدة منذ 1953، وأضيف إليها السلاح النووي.', en: 'A war that never ended in a treaty since 1953, with nuclear arms added to it.' },
    kashmir: { ar: 'ننتقل إلى جنوب آسيا: إقليم تتنازعه قوتان نوويتان منذ تقسيم الهند.', en: 'On to South Asia: a region two nuclear powers have disputed since the partition of India.' },
    myanmar: { ar: 'الحرب الأهلية المفتوحة في هذه الجولة، بين الجيش وعشرات الجماعات المسلحة.', en: 'This tour’s open civil war, between the army and dozens of armed groups.' },
    xinjiang: { ar: 'نختم بملف بلا قتال: سياسة دولة تجاه أقلية صارت قضية دولية.', en: 'We end with a file without fighting: a state’s policy toward a minority that became a world issue.' },
  },
  africa: {
    sudan: { ar: 'نبدأ بالحرب التي أنتجت أكبر أزمة نزوح في العالم اليوم.', en: 'We start with the war behind the world’s largest displacement crisis today.' },
    sahel: { ar: 'حزام من الدول تتقدّم فيه الجماعات المسلحة وتتراجع سلطة العواصم.', en: 'A belt of states where armed groups advance and the capitals’ authority recedes.' },
    'drc-east': { ar: 'حرب تتغذّى على المعادن والجوار منذ تسعينيات القرن الماضي.', en: 'A war fed by minerals and neighbours since the 1990s.' },
    ethiopia: { ar: 'ثاني أكبر دول أفريقيا سكاناً، وصراع بين المركز والأقاليم لم يُحسم.', en: 'Africa’s second most populous state, and an unsettled contest between centre and regions.' },
    somalia: { ar: 'دولة تعيد بناء نفسها منذ ثلاثة عقود في مواجهة تمرّد حركة الشباب.', en: 'A state rebuilding itself for three decades against the al-Shabaab insurgency.' },
    'south-sudan': { ar: 'نختم بأحدث دول العالم: سلام هشّ يتأثر مباشرة بحرب جاره الشمالي.', en: 'We end with the world’s youngest state: a fragile peace directly exposed to its northern neighbour’s war.' },
  },
  century: {
    wwi: { ar: 'نبدأ بالحرب التي أسقطت أربع إمبراطوريات وفتحت باب رسم الحدود من جديد.', en: 'We start with the war that brought down four empires and reopened the drawing of borders.' },
    'sykes-picot': { ar: 'في أثناء تلك الحرب اتُّفق على تقاسم المشرق العربي، وما زال الاسم رمزاً للحدود المرسومة من الخارج.', en: 'During that war the Levant’s division was agreed; the name still stands for borders drawn from outside.' },
    wwii: { ar: 'الحرب التي أنهت النظام الأوروبي القديم وأنتجت الأمم المتحدة والقطبين.', en: 'The war that ended the old European order and produced the United Nations and two blocs.' },
    'india-partition': { ar: 'أول تفكيك كبير للاستعمار، ومنه وُلد نزاع كشمير.', en: 'The first great act of decolonisation, and the birth of the Kashmir dispute.' },
    'israel-1948': { ar: 'بعد عام واحد، حدث ما زال يحدّد صراع الشرق الأوسط المركزي.', en: 'A year later, the event that still defines the Middle East’s central conflict.' },
    'africa-year': { ar: 'عام استقلّت فيه دول أفريقية كثيرة بحدود ورثتها عن الاستعمار.', en: 'The year many African states became independent within borders inherited from colonial rule.' },
    'iran-revolution': { ar: 'ثورة غيّرت موازين الخليج، وما زالت آثارها في ملفات المنطقة اليوم.', en: 'A revolution that changed the Gulf’s balance and still marks the region’s files today.' },
    'soviet-collapse': { ar: 'نهاية القطبين: خمس عشرة دولة جديدة ونزاعات مجمّدة على أطرافها.', en: 'The end of two blocs: fifteen new states, and frozen conflicts on their edges.' },
    'arab-spring': { ar: 'موجة احتجاج أسقطت حكومات وفتحت حروب سوريا وليبيا واليمن.', en: 'A wave of protest that toppled governments and opened the wars in Syria, Libya and Yemen.' },
    'ukraine-invasion': { ar: 'نختم بعودة الحرب الكبرى بين الدول إلى أوروبا.', en: 'We end with the return of large-scale war between states to Europe.' },
  },
  religion: {
    LBN: { ar: 'نبدأ بدولة يوزّع نظامها السياسي المناصب على الطوائف.', en: 'We start with a state whose political system shares out offices by sect.' },
    IRQ: { ar: 'هنا تُظهر الخريطة الإيزيديين، الأقلية التي استهدفها تنظيم داعش عام 2014.', en: 'Here the map shows the Yazidis, the minority that ISIS targeted in 2014.' },
    BHR: { ar: 'أغلبية ومؤسسة حكم من مذهبين مختلفين في أصغر دول الخليج.', en: 'A majority and a ruling house of different sects, in the Gulf’s smallest state.' },
    SYR: { ar: 'تُظهر الخريطة العلويين، الطائفة التي ارتبط بها الحكم السابق طوال عقود.', en: 'The map shows the Alawites, the community the former government was tied to for decades.' },
    YEM: { ar: 'نختم بالزيدية، المذهب الذي خرجت من مناطقه حركة الحوثيين.', en: 'We end with the Zaydis, the tradition whose heartland the Houthi movement came from.' },
  },
  minerals: {
    COD: { ar: 'نبدأ بالكوبالت: معظم إنتاج العالم منه يخرج من هذا البلد.', en: 'We start with cobalt: most of the world’s output comes from this one country.' },
    IDN: { ar: 'النيكل: صعدت إندونيسيا إلى الصدارة بعد أن منعت تصدير خامه.', en: 'Nickel: Indonesia rose to the top after it banned exports of the ore.' },
    CHN: { ar: 'العناصر الأرضية النادرة: الصين أكبر منتج لها، وتتحكّم بتصديرها.', en: 'Rare earths: China is the largest producer, and it controls their export.' },
    CHL: { ar: 'النحاس، معدن شبكات الكهرباء: تشيلي أكبر منتجيه.', en: 'Copper, the metal of power grids: Chile is its largest producer.' },
    AUS: { ar: 'الليثيوم، معدن البطاريات: أستراليا أكبر منتجيه.', en: 'Lithium, the battery metal: Australia is its largest producer.' },
    ZAF: { ar: 'البلاتين: جنوب أفريقيا تنتج معظمه من حزام جيولوجي واحد.', en: 'Platinum: South Africa mines most of it from a single geological belt.' },
    BRA: { ar: 'نختم بأشدّ المعادن تركّزاً: يكاد النيوبيوم كله يأتي من البرازيل.', en: 'We end with the most concentrated of all: nearly all niobium comes from Brazil.' },
  },
  petro: {
    USA: { ar: 'نبدأ بأكبر منتج للنفط في العالم اليوم، بفضل النفط الصخري.', en: 'We start with the world’s largest oil producer today, thanks to shale.' },
    SAU: { ar: 'المنتج الذي يملك أكبر طاقة فائضة، وبها يؤثّر في السوق.', en: 'The producer with the most spare capacity, and through it a hand on the market.' },
    RUS: { ar: 'ننتقل إلى الغاز: روسيا ثاني أكبر منتجيه، وقد خسرت معظم سوقها الأوروبية.', en: 'On to gas: Russia is its second-largest producer and has lost most of its European market.' },
    IRQ: { ar: 'نعود إلى النفط: دولة تعتمد موازنتها عليه اعتماداً شبه كامل.', en: 'Back to oil: a state whose budget rests on it almost entirely.' },
    IRN: { ar: 'من أكبر منتجي الغاز في العالم، تستهلك معظمه في الداخل تحت العقوبات.', en: 'One of the world’s largest gas producers, burning most of it at home under sanctions.' },
    QAT: { ar: 'هنا تُظهر الخريطة صادرات الغاز: قطر من أكبر مصدّريه مسالاً.', en: 'Here the map shows gas exports: Qatar is one of the largest exporters of it as LNG.' },
    NOR: { ar: 'نختم بالمورّد الذي صار المصدر الأول لغاز أوروبا عبر الأنابيب.', en: 'We end with the supplier that became Europe’s first source of piped gas.' },
  },
  displacement: {
    SDN: { ar: 'نبدأ بأكبر عدد من النازحين داخل بلدهم في العالم.', en: 'We start with the largest number of people displaced inside their own country.' },
    SYR: { ar: 'تُظهر الخريطة الآن من غادروا: لجوء عمره أكثر من عقد.', en: 'The map now shows those who left: an exile more than a decade old.' },
    UKR: { ar: 'أكبر موجة لجوء في أوروبا منذ الحرب العالمية الثانية.', en: 'Europe’s largest refugee movement since the Second World War.' },
    AFG: { ar: 'لجوء متواصل منذ أربعة عقود، معظمه إلى الجارتين إيران وباكستان.', en: 'Four decades of flight, mostly to the neighbours Iran and Pakistan.' },
    VEN: { ar: 'خروج بالملايين بلا حرب: أزمة اقتصادية وسياسية.', en: 'Millions leaving without a war: an economic and political crisis.' },
    COL: { ar: 'ننتقل إلى المستضيفين: كولومبيا تستقبل أكبر عدد من الفنزويليين.', en: 'On to the hosts: Colombia receives the largest number of Venezuelans.' },
    DEU: { ar: 'نختم بأكبر مستضيف في الاتحاد الأوروبي، للسوريين ثم للأوكرانيين.', en: 'We end with the European Union’s largest host, of Syrians and then of Ukrainians.' },
  },
  sanctions: {
    RUS: { ar: 'نبدأ بأكثر الدول ارتباطاً بالمدرجين على القوائم الثلاث منذ غزو أوكرانيا.', en: 'We start with the state tied to the most listed parties on all three lists since the invasion of Ukraine.' },
    IRN: { ar: 'من أقدم برامج العقوبات الأمريكية القائمة، وأوسعها بعد روسيا.', en: 'One of the oldest standing US programmes, and the widest after Russia’s.' },
    PRK: { ar: 'تنتقل الخريطة إلى قائمة الاتحاد الأوروبي: عقوبات مرتبطة بالبرنامج النووي.', en: 'The map moves to the EU’s list: sanctions tied to the nuclear programme.' },
    BLR: { ar: 'على القائمة الأوروبية أيضاً: إدراجات بدأت بقمع الاحتجاجات ثم اتسعت مع الحرب.', en: 'Also on the EU’s list: listings that began with the crackdown on protests and widened with the war.' },
    SYR: { ar: 'تنتقل الخريطة إلى القائمة البريطانية: إدراجات عهد الحرب، وبعضها رُفع بعد تغيّر الحكم.', en: 'The map moves to the UK’s list: wartime listings, some lifted after the change of government.' },
    MEX: { ar: 'نختم بنوع آخر: إدراجات أمريكية تستهدف شبكات المخدرات لا الدولة.', en: 'We end with another kind: US listings aimed at drug networks, not at the state.' },
  },
};
