// Strings of the GeoEPR trial: the Ethnic lens's second source, its card, its tooltip and its dossier.

import { registerStrings } from '../../i18n/strings';

registerStrings({
  ar: {
    'ep.source': 'مصدر النطاقات',
    'ep.src.atlas': 'نطاقات الأطلس الإرشادية',
    'ep.src.geoepr': 'GeoEPR 2021 (تجربة)',
    'ep.loading': 'يجري تحميل بيانات GeoEPR…',
    'ep.failed': 'تعذّر تحميل بيانات GeoEPR.',
    'ep.retry': 'أعد المحاولة',
    'ep.lg.year': 'مناطق الاستيطان المرمَّزة لعام {y}',
    'ep.lg.last': 'تنتهي بيانات GeoEPR عند عام {y}: تُعرض تلك السنة.',
    'ep.lg.first': 'تبدأ بيانات GeoEPR عام {y}: تُعرض تلك السنة لا عام {a}.',
    'ep.lg.noArea': 'مجموعات مرمَّزة لتلك السنة ولا منطقة تُرسم لها: {n}. منها حضرية {u}، متفرّقة {d}، متنقّلة {m}.',
    'ep.lg.statewide': 'المجموعة المرمَّزة «على امتداد الدولة» تُرسم على كامل حدود دولتها كما يعطيها المصدر، والمناطق الأخرى تظهر فوقها.',
    'ep.lg.trial': 'تجربة. هذه مناطق استيطان «المجموعات العرقية ذات الصلة السياسية» كما يرمّزها GeoEPR دولةً دولة، وهي تعريف المصدر لا تعريف الأطلس. المناطق تتراكب فعلاً وليست حدوداً. نطاقات الأطلس الإرشادية باقية: بدّل المصدر للمقارنة.',
    'ep.lg.shape': 'الخطوط مبسّطة للعرض على خريطة العالم، والجزر والجيوب الأصغر من نحو 200 كم² لا تُرسم.',
    'ep.lg.names': 'أسماء المجموعات كما يكتبها المصدر بالإنجليزية، إلا حيث يحمل أحد ملفات الأطلس الاسم نفسه. أسماء الدول معرَّبة.',
    'ep.lg.licence': 'الترخيص {l}: استخدام غير تجاري مع المشاركة بالمثل.',
    'dz.kind.epr': 'منطقة استيطان في GeoEPR',
  },
  en: {
    'ep.source': 'Source of the extents',
    'ep.src.atlas': 'The atlas\'s indicative extents',
    'ep.src.geoepr': 'GeoEPR 2021 (trial)',
    'ep.loading': 'Loading the GeoEPR data…',
    'ep.failed': 'The GeoEPR data could not be loaded.',
    'ep.retry': 'Try again',
    'ep.lg.year': 'Settlement areas coded for {y}',
    'ep.lg.last': 'The GeoEPR data ends in {y}: that year is shown.',
    'ep.lg.first': 'The GeoEPR data begins in {y}: that year is shown, not {a}.',
    'ep.lg.noArea': 'Groups coded for that year with no area to draw: {n}. Of these, urban {u}, dispersed {d}, migrant {m}.',
    'ep.lg.statewide': 'A group coded as statewide is drawn over the whole of its state, as the source gives it, and the other areas show on top of it.',
    'ep.lg.trial': 'A trial. These are the settlement areas of "politically relevant ethnic groups" as GeoEPR codes them state by state: the source\'s definition, not the atlas\'s. The areas do overlap and are not boundaries. The atlas\'s indicative extents remain: switch the source to compare.',
    'ep.lg.shape': 'Outlines are simplified for a world map, and islands and enclaves under about 200 km² are not drawn.',
    'ep.lg.names': 'Group names are as the source writes them, in English, except where an atlas file carries the same name. State names are in Arabic and English.',
    'ep.lg.licence': 'Licence {l}: non-commercial use, share-alike.',
    'dz.kind.epr': 'GeoEPR settlement area',
  },
});
