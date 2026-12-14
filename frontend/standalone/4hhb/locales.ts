import { FOUR_HHB_EN, type FourHHBCopy } from '../../src/components/references/CuratedStructureViewer';

const en = {
  language: 'Language',
  install: 'Install or download',
  eyebrow: 'GenoPedia · Research reference',
  title: 'Human hemoglobin 4HHB',
  intro: 'Explore an archived human structure measured by X-ray diffraction. The simplified backbone view is for research and education; it is not a prediction or a diagnostic tool.',
  chainView: 'Chain view', all: 'All chains (A, B, C and D)',
  alpha: 'Alpha (chains A and C)',
  beta: 'Beta (chains B and D)',
  privacy: 'This page uses only bundled 4HHB data and local graphics. It does not upload data or contact an AI service. Source links open the public archive or publication.',
};

type Copy = { page: typeof en; viewer: FourHHBCopy };
export const LANGUAGES = {
  en: 'English', ar: 'العربية', fr: 'Français', es: 'Español', de: 'Deutsch', ru: 'Русский', hi: 'हिन्दी', 'zh-hans': '简体中文',
} as const;
export type Locale = keyof typeof LANGUAGES;
export const tag = (locale: Locale) => locale === 'zh-hans' ? 'zh-Hans' : locale;
export function normalizeLocale(value: string | null): Locale {
  const key = value?.toLowerCase() ?? '';
  return Object.prototype.hasOwnProperty.call(LANGUAGES, key) ? key as Locale : 'en';
}
export const COPY: Record<Locale, Copy> = {
  en: { page: en, viewer: FOUR_HHB_EN },
  ar: {
    page: {
      language: 'اللغة', install: 'تثبيت أو تنزيل', eyebrow: 'GenoPedia · مرجع بحثي', title: 'الهيموغلوبين البشري 4HHB',
      intro: 'استكشف بنية بشرية مؤرشفة قِيست بحيود الأشعة السينية. يعرض المجسّم العمود الفقري للبروتين بشكل مبسّط لأغراض البحث والتعليم، وليس تنبؤًا ولا أداة تشخيصية.',
      chainView: 'السلاسل المعروضة', all: 'كل السلاسل (A وB وC وD)', alpha: 'ألفا (السلسلتان A وC)', beta: 'بيتا (السلسلتان B وD)',
      privacy: 'تستخدم هذه الصفحة بيانات 4HHB المضمّنة ورسومات تُعرض محليًا فقط. لا ترفع بيانات ولا تتصل بخدمة ذكاء اصطناعي. تفتح روابط المصادر الأرشيف العام أو الدراسة المنشورة.',
    },
    viewer: {
      heading: 'دوّر العمود الفقري للهيموغلوبين البشري', yaw: 'دوران أفقي', pitch: 'إمالة عمودية', reset: 'إعادة ضبط الدوران',
      isolate: 'الوحدة الفرعية المختارة فقط في 4HHB', image: 'العمود الفقري التجريبي لبنية 4HHB',
      experimental: 'بنية تجريبية', revision: 'مراجعة', method: 'حيود الأشعة السينية',
      chains: 'السلاسل التجريبية المعروضة', chain: 'السلسلة', alpha: 'ألفا', beta: 'بيتا', source: 'سجل RCSB PDB',
      notice: 'يعرض الرسم مسار ذرات الكربون ألفا فقط، من دون الربيطات أو السلاسل الجانبية. لا يعرض بنية متنبّأ بها حديثًا ولا محاذاة بنيوية. يعمل العرض المضمّن لبنية 4HHB من دون WebGL أو استعلامات مباشرة إلى مزوّدي البيانات.',
    },
  },
  fr: {
    page: {
      language: 'Langue', install: 'Installer ou télécharger', eyebrow: 'GenoPedia · Référence pour la recherche', title: 'Hémoglobine humaine 4HHB',
      intro: 'Explorez une structure humaine archivée, mesurée par diffraction des rayons X. Cette vue simplifiée du squelette sert à la recherche et à l’enseignement : ce n’est ni une prédiction ni un outil de diagnostic.',
      chainView: 'Chaînes à afficher', all: 'Toutes les chaînes (A, B, C et D)', alpha: 'Alpha (chaînes A et C)', beta: 'Bêta (chaînes B et D)',
      privacy: 'Cette page utilise uniquement les données 4HHB intégrées et des graphiques locaux. Elle ne transmet aucune donnée et ne contacte aucun service d’IA. Les liens ouvrent l’archive publique ou la publication.',
    },
    viewer: {
      heading: 'Faire pivoter le squelette de l’hémoglobine humaine', yaw: 'Rotation horizontale', pitch: 'Inclinaison verticale', reset: 'Réinitialiser la rotation',
      isolate: 'Afficher uniquement la sous-unité sélectionnée dans 4HHB', image: 'Squelette expérimental de 4HHB',
      experimental: 'Structure expérimentale', revision: 'révision', method: 'diffraction des rayons X',
      chains: 'Chaînes expérimentales affichées', chain: 'Chaîne', alpha: 'alpha', beta: 'bêta', source: 'Fiche RCSB PDB',
      notice: 'Seul le tracé expérimental des carbones alpha est affiché. Les ligands et les chaînes latérales ne sont pas représentés. Aucune nouvelle prédiction ni aucun alignement de structures n’est affiché. La vue 4HHB intégrée fonctionne sans WebGL ni requête externe de données.',
    },
  },
  es: {
    page: {
      language: 'Idioma', install: 'Instalar o descargar', eyebrow: 'GenoPedia · Referencia de investigación', title: 'Hemoglobina humana 4HHB',
      intro: 'Explora una estructura humana archivada, medida mediante difracción de rayos X. La vista simplificada del esqueleto proteico sirve para investigación y enseñanza; no es una predicción ni una herramienta de diagnóstico.',
      chainView: 'Cadenas que se muestran', all: 'Todas las cadenas (A, B, C y D)', alpha: 'Alfa (cadenas A y C)', beta: 'Beta (cadenas B y D)',
      privacy: 'Esta página solo usa los datos 4HHB incluidos y gráficos locales. No sube datos ni contacta con un servicio de IA. Los enlaces a las fuentes abren el repositorio público o la publicación.',
    },
    viewer: {
      heading: 'Girar el esqueleto de la hemoglobina humana', yaw: 'Giro horizontal', pitch: 'Inclinación vertical', reset: 'Restablecer el giro',
      isolate: 'Mostrar solo la subunidad seleccionada en 4HHB', image: 'Esqueleto experimental de 4HHB',
      experimental: 'Estructura experimental', revision: 'revisión', method: 'difracción de rayos X',
      chains: 'Cadenas experimentales mostradas', chain: 'Cadena', alpha: 'alfa', beta: 'beta', source: 'Ficha de RCSB PDB',
      notice: 'Solo se visualiza el trazado experimental de carbonos alfa, sin ligandos ni cadenas laterales. No se muestran nuevas predicciones ni alineamientos estructurales. La vista 4HHB incluida funciona sin WebGL ni consultas externas de datos.',
    },
  },
  de: {
    page: {
      language: 'Sprache', install: 'Installieren oder herunterladen', eyebrow: 'GenoPedia · Forschungsreferenz', title: 'Menschliches Hämoglobin 4HHB',
      intro: 'Erkunden Sie eine archivierte menschliche Proteinstruktur, die mithilfe von Röntgenbeugung bestimmt wurde. Die vereinfachte Darstellung des Proteinrückgrats dient der Forschung und Lehre. Sie ist weder eine Vorhersage noch ein Diagnosewerkzeug.',
      chainView: 'Angezeigte Ketten', all: 'Alle Ketten (A, B, C und D)', alpha: 'Alpha (Ketten A und C)', beta: 'Beta (Ketten B und D)',
      privacy: 'Diese Seite verwendet ausschließlich die mitgelieferten 4HHB-Daten und lokal erzeugte Grafiken. Sie lädt keine Daten hoch und kontaktiert keinen KI-Dienst. Die Quellenlinks führen zum öffentlichen Archiv oder zur Fachpublikation.',
    },
    viewer: {
      heading: 'Das Rückgrat des menschlichen Hämoglobins drehen', yaw: 'Horizontale Drehung', pitch: 'Vertikale Neigung', reset: 'Drehung zurücksetzen',
      isolate: 'Nur die ausgewählte Untereinheit in 4HHB anzeigen', image: 'Experimentell bestimmtes Rückgrat von 4HHB',
      experimental: 'Experimentell bestimmte Struktur', revision: 'Revision', method: 'Röntgenbeugung',
      chains: 'Angezeigte Ketten der experimentell bestimmten Struktur', chain: 'Kette', alpha: 'Alpha', beta: 'Beta', source: 'Eintrag in der RCSB PDB',
      notice: 'Dargestellt ist nur der experimentell bestimmte Verlauf der Alpha-Kohlenstoffatome, ohne Liganden oder Seitenketten. Die Ansicht zeigt weder neu vorhergesagte Strukturen noch Strukturüberlagerungen. Die mitgelieferte 4HHB-Ansicht funktioniert ohne WebGL und ohne externe Datenabfragen.',
    },
  },
  ru: {
    page: {
      language: 'Язык', install: 'Установить или скачать', eyebrow: 'GenoPedia · Справочник для исследований', title: 'Гемоглобин человека 4HHB',
      intro: 'Изучите архивную структуру белка человека, полученную методом рентгеновской дифракции. Упрощённое изображение белкового остова предназначено для исследований и обучения, а не для предсказания структуры или диагностики.',
      chainView: 'Отображаемые цепи', all: 'Все цепи (A, B, C и D)', alpha: 'Альфа (цепи A и C)', beta: 'Бета (цепи B и D)',
      privacy: 'Страница использует только встроенные данные 4HHB и локальную графику. Она не отправляет данные и не обращается к сервисам ИИ. Ссылки ведут к открытому архиву или публикации.',
    },
    viewer: {
      heading: 'Вращение остова гемоглобина человека', yaw: 'Горизонтальный поворот', pitch: 'Вертикальный наклон', reset: 'Сбросить поворот',
      isolate: 'Показать только выбранную субъединицу 4HHB', image: 'Экспериментальный остов 4HHB',
      experimental: 'Экспериментальная структура', revision: 'редакция', method: 'рентгеновская дифракция',
      chains: 'Отображаемые экспериментальные цепи', chain: 'Цепь', alpha: 'альфа', beta: 'бета', source: 'Запись RCSB PDB',
      notice: 'Показана только экспериментальная траектория атомов альфа-углерода, без лигандов и боковых цепей. Новые предсказанные структуры и структурные выравнивания не отображаются. Встроенная модель 4HHB работает без WebGL и внешних запросов данных.',
    },
  },
  hi: {
    page: {
      language: 'भाषा', install: 'इंस्टॉल या डाउनलोड करें', eyebrow: 'GenoPedia · शोध संदर्भ', title: 'मानव हीमोग्लोबिन 4HHB',
      intro: 'एक्स-रे विवर्तन से मापी गई और अभिलेख में रखी गई मानव प्रोटीन संरचना देखें। प्रोटीन के मुख्य ढाँचे का यह सरल चित्र शोध और शिक्षा के लिए है। यह कोई पूर्वानुमान या निदान उपकरण नहीं है।',
      chainView: 'दिखाई जाने वाली शृंखलाएँ', all: 'सभी शृंखलाएँ (A, B, C और D)', alpha: 'अल्फ़ा (शृंखलाएँ A और C)', beta: 'बीटा (शृंखलाएँ B और D)',
      privacy: 'यह पेज केवल शामिल 4HHB डेटा और स्थानीय ग्राफ़िक्स का इस्तेमाल करता है। यह कोई डेटा अपलोड नहीं करता और किसी AI सेवा से कनेक्ट नहीं होता। स्रोत के लिंक सार्वजनिक अभिलेख या शोधपत्र खोलते हैं।',
    },
    viewer: {
      heading: 'मानव हीमोग्लोबिन का मुख्य ढाँचा घुमाएँ', yaw: 'क्षैतिज घुमाव', pitch: 'ऊर्ध्वाधर झुकाव', reset: 'घुमाव रीसेट करें',
      isolate: '4HHB में केवल चुनी गई उपइकाई दिखाएँ', image: '4HHB का प्रायोगिक मुख्य ढाँचा',
      experimental: 'प्रायोगिक संरचना', revision: 'संशोधन', method: 'एक्स-रे विवर्तन',
      chains: 'दिखाई गई प्रायोगिक शृंखलाएँ', chain: 'शृंखला', alpha: 'अल्फ़ा', beta: 'बीटा', source: 'RCSB PDB प्रविष्टि',
      notice: 'चित्र में केवल प्रयोग में दर्ज अल्फ़ा-कार्बन परमाणुओं का पथ दिखता है। लिगैंड और पार्श्व शृंखलाएँ शामिल नहीं हैं। कोई नई पूर्वानुमानित संरचना या संरचनात्मक संरेखण नहीं दिखाया गया है। शामिल 4HHB दृश्य WebGL या बाहरी डेटा अनुरोधों के बिना चलता है।',
    },
  },
  'zh-hans': {
    page: {
      language: '语言', install: '安装或下载', eyebrow: 'GenoPedia · 研究参考', title: '人血红蛋白 4HHB',
      intro: '查看通过 X 射线衍射测定并存档的人类蛋白质结构。简化的主链视图仅供研究与教学使用，不是预测结果，也不是诊断工具。',
      chainView: '显示范围', all: '所有链（A、B、C 和 D）', alpha: 'α 亚基（A 链和 C 链）', beta: 'β 亚基（B 链和 D 链）',
      privacy: '本页仅使用随附的 4HHB 数据和本地绘图，不上传数据，不调用人工智能服务。来源链接可打开公开档案或原论文。',
    },
    viewer: {
      heading: '旋转人血红蛋白主链', yaw: '水平旋转', pitch: '垂直倾斜', reset: '重置旋转',
      isolate: '仅显示 4HHB 中选定的亚基', image: '4HHB 实验结构主链',
      experimental: '实验结构', revision: '修订版', method: 'X 射线衍射',
      chains: '当前显示的实验结构链', chain: '链', alpha: 'α 亚基', beta: 'β 亚基', source: 'RCSB PDB 条目',
      notice: '仅显示实验测定的 α 碳轨迹，不包括配体或侧链，也不显示新预测的结构或结构比对。随附的 4HHB 视图无需 WebGL 或外部数据请求。',
    },
  },
};
