// Core strings used at boot (loading, errors). Features add their own.

import { registerStrings } from './strings';

registerStrings({
  ar: {
    appName: 'تشريح النزاع',
    appTitle: 'تشريح النزاع: أطلس تفاعلي للنزاعات في العالم',
    appTag: 'الجغرافيا السياسية والعرقية والدينية للعالم',
    loading: 'جارٍ تحميل الأطلس…',
    loadingFile: 'تحميل {name}',
    loadFailed: 'تعذّر تحميل بيانات الأطلس. تحقّق من الاتصال ثم أعد المحاولة.',
    partLoading: 'جارٍ تحميل البيانات…',
    partFailed: 'تعذّر تحميل هذه البيانات. تحقّق من الاتصال ثم أعد المحاولة.',
    retry: 'أعد المحاولة',
    noData: 'لا تتوفّر بيانات',
    close: 'إغلاق',
    skipMap: 'انتقل إلى الخريطة',
    rights: '© 2026 {name}. جميع الحقوق محفوظة.',
    rightsName: 'عبدالله بني فارس',
    rightsProfile: 'حساب عبدالله بني فارس على LinkedIn',
    rightsImage: '© 2026 عبدالله بني فارس · المحتوى بترخيص CC BY-NC-ND 4.0 · البيانات الخارجية برخص مصادرها',
  },
  en: {
    appName: 'Anatomy of Conflict',
    appTitle: 'Anatomy of Conflict: an interactive atlas of the world\'s conflicts',
    appTag: 'The political, ethnic and religious geography of the world',
    loading: 'Loading the atlas…',
    loadingFile: 'Loading {name}',
    loadFailed: 'The atlas data did not load. Check the connection and try again.',
    partLoading: 'Loading the data…',
    partFailed: 'This data did not load. Check the connection and try again.',
    retry: 'Try again',
    noData: 'No data',
    close: 'Close',
    skipMap: 'Skip to the map',
    rights: '© 2026 {name}. All rights reserved.',
    rightsName: 'Abdallah Bani Faris',
    rightsProfile: 'Abdallah Bani Faris on LinkedIn',
    rightsImage: '© 2026 Abdallah Bani Faris · Content CC BY-NC-ND 4.0 · Third-party data under its sources\' licences',
  },
});
