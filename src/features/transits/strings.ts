// The chokepoint transits' strings (map.ck.tip, map.ck.tr*), registered when the card or the data loads. The ones shown
// before either arrives (the heading, loading, failed) stay in the map's own strings.

import { registerStrings } from '../../i18n/strings';

registerStrings({
  ar: {
    'map.ck.trFailed': 'تعذّر تحميل عدد السفن العابرة.',
    'map.ck.tip': 'سفن عابرة: {v} يومياً آخر أسبوع ({pct} عن متوسط \u2066{a}–{b}\u2069)',
    'map.ck.trWeek': 'متوسط السفن العابرة يومياً في الأسبوع المنتهي في {d}، مقارنة بمتوسط \u2066{a}–{b}\u2069. الأكبر تراجعاً أولاً:',
    'map.ck.trRow': '{v} سفينة يومياً مقابل {base} في المعتاد',
    'map.ck.trNote': 'عدد سفن من إشارات التتبّع (AIS)، لا حجم بضائع. طول الشريط عدد السفن، ولونه حجم التراجع. الممر الأوسط لا يرصده المصدر.',
  },
  en: {
    'map.ck.trFailed': 'The ship transits could not be loaded.',
    'map.ck.tip': 'Ships crossing: {v} a day, newest week ({pct} on the \u2066{a}–{b}\u2069 average)',
    'map.ck.trWeek': 'Ships crossing a day over the week to {d}, against the \u2066{a}–{b}\u2069 average. The largest fall first:',
    'map.ck.trRow': '{v} ships a day against {base} usually',
    'map.ck.trNote': 'A number of ships from tracking signals (AIS), not a volume of cargo. The bar is the number of ships, its colour the size of the fall. The source does not track the Middle Corridor.',
  },
});
