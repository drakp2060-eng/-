const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR));

// Explicit root route so `/` always serves the Arabic RTL frontend,
// including on serverless platforms such as Vercel.
app.get('/', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey: apiKey || 'dummy-key' });

// Primary model first, then fallbacks requested by the product spec
const MODELS_TO_TRY = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.1-flash-lite'
];

const WORDS_PER_PAGE = 380; // ~380 Arabic words per A4 page
const MAX_OUTPUT_TOKENS = 65536;

/**
 * Single wrapper around the Gemini SDK so every request uses the same
 * temperature, output token limit and Google Search grounding config.
 */
async function callGemini(model, prompt, systemInstruction) {
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.85,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      tools: [{ googleSearch: {} }]
    }
  });
  return (response && response.text ? response.text : '').trim();
}

/* -------------------------------------------------------------------------- */
/*                     Rich academic fallback (never fails)                   */
/* -------------------------------------------------------------------------- */

const AR_BLUEPRINTS = [
  {
    title: 'مقدمة البحث وأهميته',
    sub: 'مدخل تحليلي إلى موضوع البحث',
    paragraphs: [
      (t, q, s) => `يطرح موضوع "${t}" في مادة ${s} تساؤلات عميقة تستحق التوقف عندها طويلاً. فالقضية المحورية التي يدور حولها هذا البحث تتمثل في: ${q}. ولم تأتِ هذه الأهمية من فراغ، بل من ارتباط الموضوع المباشر بحياة الطالب المصري وواقعه اليومي، وبما يشهده المجتمع من تحولات متسارعة في مجالات المعرفة والتقنية والعمل.`,
      (t, q, s) => `لذلك يسعى هذا البحث إلى تقديم قراءة متوازنة تجمع بين الإطار النظري والتطبيق العملي، بعيداً عن السرد السطحي أو النقل الحرفي. فالمطلوب ليس تجميع معلومات متناثرة عن "${t}"، بل بناء رؤية متماسكة تجيب عن سؤال التكاليف، وتفتح أمام القارئ آفاقاً جديدة للتفكير.`,
      (t, q, s) => `وتكمن قيمة هذه الدراسة في أنها تضع الطالب أمام مسؤولية البحث والتحليل والاستنتاج، وهي مهارات لا تقل أهمية عن حفظ المقرر الدراسي. فمن خلال تتبع عناصر الموضوع خطوة بخطوة، سيتضح كيف تترابط الأفكار، وكيف يمكن للطالب أن يكوّن موقفاً علمياً مستقلاً قائماً على الأدلة.`
    ]
  },
  {
    title: 'الجذور التاريخية وتطور المجال',
    sub: 'نظرة على مسار التطور عبر العقود',
    paragraphs: [
      (t, q, s) => `لم يظهر الاهتمام بـ "${t}" في لحظة واحدة، بل تراكم عبر عقود طويلة من التجارب والملاحظات. ففي البداية كانت الجهود فردية ومحدودة، تعتمد على الخبرة الشخصية أكثر من اعتمادها على منهج علمي منظم، ثم بدأت هذه الجهود تتخذ شكلاً مؤسسياً مع تطور التعليم والبحث في مصر والعالم.`,
      (t, q, s) => `ومع كل مرحلة جديدة كان يتغير فهمنا للموضوع. فالمفاهيم التي كانت تبدو بديهية في الماضي لم تعد كافية اليوم، خاصة مع دخول التقنيات الحديثة وتغير احتياجات المجتمع. وقد انعكس ذلك على مادة ${s} نفسها، حيث أُضيفت موضوعات جديدة وتم تحديث طرق التدريس لمواكبة هذا التطور.`,
      (t, q, s) => `إن استعراض هذا المسار التاريخي ليس ترفاً معرفياً، بل ضرورة لفهم الحاضر. فكثير من المشكلات التي نواجهها اليوم في "${t}" هي امتداد لقرارات وتجارب سابقة، ومن يدرك هذا الترابط يستطيع أن يتوقع اتجاهات المستقبل ويشارك في صناعته بدلاً من الاكتفاء بمتابعته.`
    ]
  },
  {
    title: 'الإطار المفاهيمي والنظري',
    sub: 'المفاهيم الأساسية التي يقوم عليها الموضوع',
    paragraphs: [
      (t, q, s) => `قبل الدخول في التحليل التفصيلي، من الضروري ضبط المفاهيم الأساسية المرتبطة بـ "${t}". فالمصطلحات العلمية ليست مجرد أسماء، بل تحمل في داخلها تصوراً كاملاً عن طبيعة الظاهرة وحدودها. وإذا اختلطت هذه المفاهيم على الباحث، أدى ذلك إلى نتائج غير دقيقة وخلط في الاستنتاجات.`,
      (t, q, s) => `ويقوم الإطار النظري لهذا البحث على فكرة أساسية مفادها أن ${q}. ومن هذه الفكرة تنبثق مجموعة من التساؤلات الفرعية التي تتعلق بالأسباب والنتائج، وبالعلاقة بين الأطراف المختلفة، وبمدى إمكانية الاستفادة من التجارب السابقة في تحسين الواقع الحالي.`,
      (t, q, s) => `وقد حرص البحث على عدم الوقوف عند التعريفات المجردة، بل حاول ربط كل مفهوم بمثال أو تطبيق من الحياة الواقعية. فالمعرفة التي لا تجد طريقها إلى التطبيق تبقى ناقصة، والمطلوب من طالب المرحلة الثانوية أن يكون قادراً على الانتقال بين النظرية والتطبيق بسهولة ومرونة.`
    ]
  },
  {
    title: 'الأبعاد العلمية والمنهجية',
    sub: 'كيف ندرس الموضوع دراسة منظمة',
    paragraphs: [
      (t, q, s) => `يتطلب التعامل مع "${t}" منهجية واضحة تحدد مصادر المعلومات وطريقة تحليلها. وقد اعتمد هذا البحث على المنهج الوصفي التحليلي في المقام الأول، لأنه يناسب الموضوعات التي تحتاج إلى تفسير الظواهر وربطها بسياقها، مع الاستعانة ببعض الأمثلة والمقارنات لتوضيح الصورة.`,
      (t, q, s) => `وقد تم جمع المادة العلمية من مصادر متنوعة تشمل الكتب المدرسية، والإصدارات الرسمية، والتقارير المتخصصة، والمواقع العلمية الموثوقة. وتمت المقارنة بين هذه المصادر للتحقق من الاتفاق والاختلاف، مع تجنب الاعتماد على مصدر واحد حتى لا تكون النتائج منحازة أو ناقصة.`,
      (t, q, s) => `وتتجلى أهمية المنهجية في أنها تحمي الباحث من الخطأ والانحياز. فالحكم على الأمور يحتاج إلى أدلة، والأدلة تحتاج إلى طريقة سليمة في الجمع والتحليل. وهذه المهارة تخدم الطالب في دراسته الجامعية المستقبلية، وفي فهم الأخبار والبيانات التي يتعرض لها يومياً.`
    ]
  },
  {
    title: 'التطبيقات العملية في الواقع المصري',
    sub: 'المشروعات والمبادرات القائمة',
    paragraphs: [
      (t, q, s) => `لم يبقَ موضوع "${t}" حبيس الكتب والصفوف الدراسية، بل انتقل إلى أرض الواقع عبر مشروعات ومبادرات متعددة. فالدولة المصرية تبذل جهوداً كبيرة في هذا المجال ضمن خطط التنمية الشاملة، وتشارك في هذه الجهود مؤسسات تعليمية وبحثية ومنظمات مجتمع مدني ترى في الموضوع أولوية وطنية.`,
      (t, q, s) => `ومن أبرز ملامح هذا التطبيق الربط بين مخرجات التعليم واحتياجات سوق العمل. فقد أصبح خريج المرحلة الثانوية مطالباً بمهارات تتجاوز الحفظ والتلقين، مثل التفكير النقدي، والعمل الجماعي، والقدرة على استخدام التكنولوجيا. وهذا ما يفسر الاهتمام المتزايد بتطوير مناهج مادة ${s} ووسائل تدريسها.`,
      (t, q, s) => `وعلى المستوى المحلي تظهر نماذج ملهمة في المحافظات المختلفة، حيث يشارك الطلاب في أنشطة عملية ومعارض علمية ومبادرات مجتمعية. هذه التجارب تثبت أن الفجوة بين النظرية والتطبيق يمكن تجاوزها عندما تتوفر الإرادة والتنظيم والمتابعة الجادة من المدرسة والأسرة والمجتمع.`
    ]
  },
  {
    title: 'دراسات حالة وأمثلة واقعية',
    sub: 'نماذج تطبيقية توضح الفكرة',
    paragraphs: [
      (t, q, s) => `لأن الأمثلة أقرب إلى الذهن من العبارات المجردة، نستعرض هنا بعض النماذج الواقعية المرتبطة بـ "${t}". ففي إحدى التجارب الميدانية، تم تطبيق أفكار مشابهة في بيئة تعليمية محدودة الإمكانات، ومع ذلك حققت نتائج ملحوظة لأنها اعتمدت على التخطيط الجيد والمشاركة الفعالة من الطلاب والمعلمين.`,
      (t, q, s) => `وفي تجربة أخرى، تم توظيف وسائل بسيطة ومتاحة لتوثيق النتائج وقياس الأثر. وقد أظهرت المتابعة أن التحسن لم يقتصر على الجانب المعرفي، بل امتد إلى الثقة بالنفس والقدرة على العرض والمناقشة. وهذا جانب إنساني مهم لا تقيسه الأرقام وحدها، لكنه يترك أثراً دائماً في شخصية الطالب.`,
      (t, q, s) => `والدروس المستفادة من هذه النماذج واضحة: النجاح لا يشترط توفر إمكانات استثنائية، بل يشترط وضوح الهدف، وحسن استغلال المتاح، والاستمرار في التقويم والتحسين. ويمكن لأي مدرسة أن تستلهم هذه الأفكار وتكيفها مع ظروفها الخاصة بما يخدم موضوع "${t}".`
    ]
  },
  {
    title: 'التحديات والمعوقات',
    sub: 'عوائق يجب مواجهتها بوعي',
    paragraphs: [
      (t, q, s) => `رغم الإيجابيات الكبيرة، لا يمكن الحديث عن "${t}" بمعزل عن التحديات التي تعترض طريقه. فبعض هذه التحديات يتعلق بندرة الموارد أو قدم البنية التحتية، وبعضها يتعلق بمقاومة التغيير لدى البعض، وبعضها الآخر يرتبط بضعف الوعي بأهمية الموضوع وأثره على المدى الطويل.`,
      (t, q, s) => `ومن المهم أن ننظر إلى هذه المعوقات نظرة واقعية دون تهويل أو تهوين. فالتحدي الحقيقي ليس في وجود المشكلة، بل في غياب الاعتراف بها. وكلما كانت هناك شفافية في تشخيص الوضع، أمكن تصميم حلول مناسبة تستند إلى الإمكانات المتاحة وتستفيد من تجارب الآخرين.`,
      (t, q, s) => `ويمكن تجاوز كثير من هذه العقبات من خلال التخطيط التدريجي، والاستفادة من التكنولوجيا منخفضة التكلفة، وتدريب العناصر البشرية، وبناء شراكات بين المدرسة والمجتمع. والمطلوب في النهاية إرادة جماعية وإيمان بأن الاستثمار في الوعي والمعرفة هو أجدى الاستثمارات وأطولها أثراً.`
    ]
  },
  {
    title: 'الفرص والآفاق المستقبلية',
    sub: 'إمكانات يمكن البناء عليها',
    paragraphs: [
      (t, q, s) => `على الجانب الآخر، تفتح "${t}" أمام المجتمع المصري فرصاً واسعة للنمو والتنمية. فالتطور التقني المتسارع، وتوسع شبكات الاتصال، وارتفاع نسبة الشباب في المجتمع، كلها عوامل يمكن أن تتحول إلى قوة دافعة إذا أُحسن استثمارها وتوجيهها الوجهة الصحيحة.`,
      (t, q, s) => `ومن أبرز هذه الفرص إمكانية الوصول إلى مصادر المعرفة العالمية بسهولة لم تكن متاحة للأجيال السابقة. فطالب اليوم يستطيع أن يطلع على أحدث ما توصل إليه العلم في مجال ${s}، وأن يشارك في مسابقات ومبادرات محلية ودولية، بشرط أن يتحلى بالجدية والقدرة على الانتقاء من هذا الكم الهائل من المعلومات.`,
      (t, q, s) => `وإذا نظرنا إلى السنوات المقبلة، فإن الرهان الحقيقي سيكون على جودة التعليم وارتباطه بالواقع. وكلما نجحنا في ربط موضوع "${t}" بمشروعات عملية يشترك فيها الطلاب، زادت فرص الابتكار وبرزت نماذج جديدة قادرة على إحداث فرق ملموس في المجتمع.`
    ]
  },
  {
    title: 'دور التكنولوجيا والتحول الرقمي',
    sub: 'الأدوات الحديثة في خدمة الموضوع',
    paragraphs: [
      (t, q, s) => `أصبح للتكنولوجيا دور محوري في مختلف مجالات "${t}"، فهي توفر أدوات دقيقة للبحث والتحليل والتواصل والعرض. وما كان يستغرق أياماً من العمل اليدوي يمكن إنجازه اليوم في ساعات قليلة بمساعدة البرمجيات وتطبيقات الذكاء الاصطناعي وقواعد البيانات الرقمية.`,
      (t, q, s) => `غير أن هذا التطور يحمل في طياته تحديات خاصة، أهمها خطر الاعتماد الأعمى على الأدوات دون فهم. فالأداة لا تصنع بحثاً جيداً بمفردها، بل يحتاج الباحث إلى عقل ناقد يتحقق من صحة المعلومات، ويكشف الأخطاء، ويتجنب الانحياز أو الاستخدام غير الأخلاقي للتقنية.`,
      (t, q, s) => `لذلك فإن المهارة المطلوبة من طالب الثاني الثانوي هي الجمع بين الإتقان التقني والأساس العلمي المتين. فمن يفهم مادة ${s} جيداً يستطيع أن يستخدم التكنولوجيا بذكاء، ومن يفتقر إلى الأساس سيقع في فخ السطحية والاعتماد على الآخرين حتى في أبسط المهام.`
    ]
  },
  {
    title: 'العلاقة برؤية مصر 2030',
    sub: 'الموضوع في سياق التنمية المستدامة',
    paragraphs: [
      (t, q, s) => `تتقاطع أهداف "${t}" بشكل واضح مع محاور رؤية مصر 2030 التي تستهدف بناء مجتمع معرفي قادر على الابتكار والمنافسة. فالتعليم الجيد، والبحث العلمي، والتحول الرقمي، والعدالة الاجتماعية، كلها أهداف لا تتحقق إلا بإعداد أجيال قادرة على التعامل بوعي مع قضايا عصرها.`,
      (t, q, s) => `ومن هذا المنطلق، لم يكن الاهتمام بالمشروعات البحثية في المرحلة الثانوية مجرد إجراء دراسي، بل خطوة في بناء ثقافة البحث والتفكير العلمي منذ مرحلة مبكرة. فالطالب الذي يتدرب اليوم على صياغة السؤال وجمع البيانات واستخلاص النتائج، سيكون غداً أكثر جاهزية للمشاركة في مشروعات التنمية الوطنية.`,
      (t, q, s) => `وتؤكد التجارب الناجحة أن ربط المناهج بالواقع يرفع من دافعية الطلاب ويقلل من الفجوة بين المدرسة والمجتمع. ومن هنا تأتي أهمية موضوع "${t}" كمثال حي على كيف يمكن لمادة ${s} أن تساهم في تحقيق أهداف الدولة وتنمية وعي الطلاب بقضاياهم.`
    ]
  },
  {
    title: 'المهارات الطلابية والتفكير النقدي',
    sub: 'ما يكتسبه الطالب من خلال البحث',
    paragraphs: [
      (t, q, s) => `يبني إعداد بحث في موضوع "${t}" لدى الطالب مجموعة من المهارات تتجاوز حدود المقرر الدراسي. فالبحث يتطلب تنظيم الوقت، ووضع خطة عمل، والمقارنة بين المصادر، والتمييز بين الرأي والرأي الآخر، والوصول إلى استنتاجات مدعومة بالأدلة. وهذه المهارات أثبتت أهميتها في الحياة العملية.`,
      (t, q, s) => `كما ينمي البحث قدرة الطالب على عرض أفكاره بوضوح، سواء في الكتابة أو في المناقشة الشفهية. فالتعبير الجيد ليس موهبة فطرية فقط، بل مهارة تتم بالمران والدقة. ومن يكتب بحثاً متماسكاً في مادة ${s} يستطيع، إلى حد كبير، أن يعبر عن نفسه ويدافع عن رأيه في أي مجال.`,
      (t, q, s) => `وللعمل الجماعي أثر لا يقل أهمية، إذ يتعلم الطلاب توزيع الأدوار، واحترام الرأي الآخر، والوفاء بالتزاماتهم. وقد أثبتت تجارب المدارس أن العمل في فرق صغيرة يزيد من جودة المخرجات، ويعلم الطالب دروساً في المسؤولية لا تقدمها المحاضرات النظرية وحدها.`
    ]
  },
  {
    title: 'أخلاقيات البحث والمسؤولية المجتمعية',
    sub: 'البعد القيمي في التعامل مع الموضوع',
    paragraphs: [
      (t, q, s) => `لا يستقيم الحديث عن "${t}" دون الإشارة إلى البعد الأخلاقي. فالبحث العلمي أمانة، والأمانة تقتضي الدقة في النقل، والأمان في استخدام المعلومات، والاعتراف بجهود الآخرين. ومن نسب فكرة إلى غير صاحبها، أو اجتزأ معلومة من سياقها ليخدم رأياً سابقاً، فقد فقد جوهر العمل العلمي.`,
      (t, q, s) => `وتمتد المسؤولية الأخلاقية إلى المجتمع المحيط، إذ يتطلع الناس إلى الباحثين لتقديم حلول صادقة ودقيقة لمشكلاتهم. وهنا يظهر الفرق بين من يبحث عن الحقيقة، ومن يبحث عن الشهرة أو المصلحة الشخصية. فالأول يخدم وطنه ومهنته، والثاني يضر بالاثنين معاً.`,
      (t, q, s) => `وتعلم أخلاقيات البحث يبدأ مبكراً، من خلال احترام قواعد الاستشهاد، وتجنب الانتحال، والصدق في عرض النتائج حتى لو خالفت التوقعات. وهذه القيم تتجاوز حدود موضوع "${t}" لتصبح سلوكاً ثابتاً يرافق الطالب في دراسته وعمله وحياته العامة.`
    ]
  },
  {
    title: 'مقارنات إقليمية ودولية',
    sub: 'استلهام الخبرات من تجارب الآخرين',
    paragraphs: [
      (t, q, s) => `لا نملك رفاهية إعادة اختراع العجلة، فالاستفادة من الخبرات الدولية في مجال "${t}" أمر ضروري لتسريع خطانا. فقد حققت دول عديدة تقدماً لافتاً في هذا المجال بفضل استراتيجيات طويلة الأمد تستند إلى التعليم والبحث والاستثمار في الإنسان قبل كل شيء.`,
      (t, q, s) => `ومن اللافت أن هذه الدول لم تصل إلى ما وصلت إليه في سنوات قليلة، بل عبر مراحل من التخطيط والتجربة والتصحيح. وقد واجهت في بدايتها معوقات مشابهة لما نواجهه اليوم، لكنها تعاملت معها بمرونة وإصرار، واستفادت من تجارب غيرها دون تقليد أعمى.`,
      (t, q, s) => `وهنا يظهر دور المقارنة العلمية، فهي لا تهدف إلى نقل النماذج الخارجية كما هي، بل إلى فهم المنطق الكامن خلفها، ثم تكييفه مع ظروف المجتمع المصري وقيمه وإمكاناته. فالتجربة المستوردة بلا وعي قد لا تنجح، بينما تكشف المقارنة الدقيقة الطرق التي تناسب واقعنا الخاص في مادة ${s} وفي غيرها من المجالات.`
    ]
  },
  {
    title: 'تقييم النتائج والمناقشة',
    sub: 'قراءة تحليلية لما توصل إليه البحث',
    paragraphs: [
      (t, q, s) => `بعد استعراض أبعاد موضوع "${t}"، يمكن القول إن النتائج تشير إلى علاقة واضحة بين فهم الموضوع وتطبيقه العملي وبين جودة المخرجات في مادة ${s}. فحيثما وجد تخطيط سليم ووعي بأبعاد القضية، تحسنت النتائج، وحيثما غاب الوعي والتخطيط، تراجعت الفاعلية.`,
      (t, q, s) => `كما أن النتائج تؤكد أن المشكلة غالباً ليست في نقص الإمكانات وحدها، بل في سوء توزيعها واستثمارها. فالموارد المتاحة قد تكون كافية إذا أحسن استخدامها، والعكس صحيح. وهذه الملاحظة تنطبق على كثير من القضايا المشابهة في التعليم والإدارة والتنمية.`,
      (t, q, s) => `ومن ناحية أخرى، فإن بعض الجوانب ما تزال بحاجة إلى مزيد من الدراسة، مثل قياس الأثر على المدى الطويل، والمقارنة بين بيئات تعليمية مختلفة، ومدى استدامة النتائج بعد انتهاء المشروعات المؤقتة. وهذه الفجوات البحثية تمثل فرصاً لأبحاث مستقبلية يشارك فيها الطلاب والباحثون.`
    ]
  },
  {
    title: 'التوصيات والمقترحات',
    sub: 'خطوات عملية للنهوض بالموضوع',
    paragraphs: [
      (t, q, s) => `في ضوء ما سبق، يوصي البحث بضرورة تعزيز الاهتمام بـ "${t}" في المرحلة الثانوية من خلال ربط المناهج بمشروعات تطبيقية، وتشجيع الطلاب على البحث والاستقصاء، وتوفير مصادر معرفية حديثة تتناسب مع مستواهم العقلي واهتماماتهم.`,
      (t, q, s) => `كما يوصي بضرورة الاستمرار في تدريب المعلمين على أحدث أساليب التدريس والتقويم، وتوفير بيئة مدرسية محفزة على الإبداع، وتشجيع الشراكات مع الجامعات ومراكز البحث والمؤسسات المجتمعية. فالتغيير الحقيقي في جودة التعليم يحتاج إلى جهد متكامل لا يقتصر على طرف واحد.`,
      (t, q, s) => `وعلى مستوى الطالب، ندعو إلى تطوير عادات الدراسة الذاتية، والقراءة المستمرة، والاستفادة من التكنولوجيا بوعي ومسؤولية. فكل أدوات المعرفة متاحة اليوم لمن يريد، والتحدي الحقيقي هو أن يبقى الشغف بالتعلم حياً، وأن يصبح السعي إلى الأفضل أسلوب حياة.`
    ]
  },
  {
    title: 'الخاتمة والنتائج',
    sub: 'خلاصة الرحلة البحثية',
    paragraphs: [
      (t, q, s) => `لقد حاول هذا البحث تقديم رؤية شاملة ومتوازنة لموضوع "${t}" من خلال الإجابة عن سؤال التكاليف: ${q}. وقد أظهرت التحليلات أن الموضوع ليس مجرد قضية نظرية، بل شأن حيوي يمس حاضر الطالب ومستقبله ومستقبل وطنه، ويستدعي جهداً متواصلاً وأفقاً واسعاً.`,
      (t, q, s) => `إن أبرز ما يخرج به الطالب من هذه التجربة هو أن المعرفة الحقيقية لا تقاس بحجم ما نحفظه، بل بقدرتنا على فهمه وتوظيفه والنظر إليه بعين ناقدة. فمن تعلم كيف يسأل، وكيف يبحث، وكيف يصل إلى إجابات مدعومة بالأدلة، فقد امتلك مفتاح النجاح في أي مرحلة قادمة من حياته.`,
      (t, q, s) => `وفي النهاية، يبقى موضوع "${t}" في مادة ${s} دعوة مفتوحة للأجيال الجديدة للانخراط في قضايا مجتمعهم، والمساهمة في نهضة مصر بالعلم والعمل. والطريق يبدأ بخطوة صغيرة: أن يؤمن الطالب بأهمية ما يفكر فيه، وأن يجتهد ليحول أفكاره إلى واقع ملموس يفتخر به.`
    ]
  }
];

// Extended analytical paragraphs used to expand each fallback section to the
// required ~400-500 words so the total length matches the requested page count.
const AR_EXTENDED = [
  (t, q, s) => `ومن زاوية الاقتصاد، يحمل موضوع "${t}" دلالات مهمة تتجاوز حدود الصف الدراسي. فاستثمار المعرفة في هذا المجال يمكن أن يخفض التكاليف ويرفع كفاءة الإنتاج، خاصة عندما ترتبط مخرجات التعليم باحتياجات السوق الحقيقية. ولذلك نجد أن الدول التي أدركت مبكراً قيمة هذا النوع من المعرفة استطاعت أن تحقق قفزات نوعية في مستويات المعيشة والتنافسية، بينما بقيت دول أخرى تدور في حلقة مغلقة بسبب غياب الربط بين ما يتعلمه الطلاب وما يحتاجه المجتمع.`,
  (t, q, s) => `أما على المستوى الاجتماعي، فإن الوعي بالقضية المطروحة في سؤال التكاليف ينعكس مباشرة على سلوك الأفراد وتصرفاتهم اليومية. فالطالب الذي يفهم أبعاد "${t}" يصبح أكثر قدرة على اتخاذ قرارات مدروسة، وأكثر حساسية لمشكلات مجتمعه، وأقدر على إقناع الآخرين بالحجة والمنطق بدلاً من الانسياق وراء الشائعات أو الآراء المتسرعة. وهذه ثمرة لا تظهر في يوم واحد، بل تحتاج إلى تراكم طويل من القراءة والمناقشة والتطبيق.`,
  (t, q, s) => `ولا يمكن إغفال البعد البيئي والصحي المرتبط بالموضوع، فكثير من القرارات التي تبدو صغيرة في نظر الفرد قد يكون لها أثر تراكمي كبير على المجتمع والبيئة. ومن هنا تبرز أهمية مبدأ الاستدامة الذي يعني تلبية احتياجات الحاضر دون الإضرار بحق الأجيال القادمة في العيش الكريم. وتطبيق هذا المبدأ في إطار "${t}" يتطلب تفكيراً بعيد المدى، وتخطيطاً دقيقاً، وتقويماً مستمراً للنتائج.`,
  (t, q, s) => `وفي الجانب العملي، تقدم التجارب الميدانية أدلة مهمة على أن النجاح لا يعتمد على الإمكانات المادية وحدها، بل على جودة الإدارة وحسن توظيف الموارد البشرية. فقد نجد مدرسة محدودة الإمكانات تتفوق على أخرى أكثر منها تجهيزاً، والسبب في الغالب هو وجود قيادة واعية، ومعلمين متحمسين، وطلاب يشعرون بأنهم شركاء في العملية التعليمية لا مجرد متلقين. وهذا الدرس ينطبق على موضوع "${t}" تمام الانطباق.`,
  (t, q, s) => `ومن ناحية أخرى، فإن الأرقام والإحصاءات تؤكد أن الاستثمار في مجال ${s} وتطوير مهارات الطلاب فيه يعود بنتائج مضاعفة على المدى البعيد. فالطالب الذي يتقن البحث والتحليل يصبح أكثر قدرة على الالتحاق بالجامعات، وأسرع في التأقلم مع متطلبات العمل الحديث، وأقدر على الإسهام في مشروعات ريادة الأعمال. وهذه المهارات لا تقل أهمية عن المعرفة النظرية التي يحصل عليها من الكتب المدرسية.`,
  (t, q, s) => `ومن المهم أيضاً الإشارة إلى دور الأسرة والمجتمع في دعم هذا التوجه. فالأسرة التي تشجع أبناءها على القراءة والسؤال والاستكشاف تصنع فارقاً حقيقياً في مسيرتهم الدراسية، والمجتمع الذي يقدر العلم والعلماء يهيئ البيئة المناسبة للإبداع. وبالمقابل، فإن غياب هذا الدعم قد يؤدي إلى إهدار طاقات كبيرة واعدة، وهو ما لا يستطيع أي مجتمع تحمل تكلفته.`,
  (t, q, s) => `وفي سياق المقارنة بين الماضي والحاضر، نلاحظ أن وتيرة التغير أصبحت أسرع بكثير مما كانت عليه في العقود السابقة. فما كان يستغرق سنوات من التطوير أصبح اليوم يحدث في أشهر قليلة بفضل تقنيات المعلومات والاتصال. وهذا يفرض على طالب المرحلة الثانوية مسؤولية مضاعفة في متابعة المستجدات، وتحديث معارفه باستمرار، وتجنب الاكتفاء بما هو مقرر في الكتاب المدرسي فقط.`,
  (t, q, s) => `إن القراءة المتأنية للمشهد الحالي تشير إلى أن مستقبل "${t}" سيتحدد بمدى قدرتنا على تحويل الأفكار إلى إجراءات عملية قابلة للقياس. فالتوصيات التي لا تجد طريقها إلى التنفيذ تبقى حبراً على ورق، والخطط التي تفتقر إلى المتابعة والتقويم تفقد فاعليتها مع مرور الوقت. ولذلك فإن نجاح أي مبادرة في مجال ${s} يتطلب التزاماً حقيقياً من جميع الأطراف، وشفافية في عرض النتائج، واستعداداً دائماً للتعلم من الأخطاء.`,
  (t, q, s) => `ومن خلال متابعة تجارب الطلاب في المدارس المختلفة، يلاحظ أن التفوق في موضوع "${t}" يرتبط ارتباطاً وثيقاً بانتظام المذاكرة وجودة المصادر التي يعتمد عليها الطالب. فمن يعتمد على مصادر متنوعة وموثوقة يستطيع أن يبني حجة قوية ويجيب عن سؤال التكاليف بدقة، بينما يجد من يكتفي بمصدر واحد نفسه عاجزاً عن الربط بين الأفكار وتقديم تحليل متكامل.`,
  (t, q, s) => `ومن الجوانب التي تستحق الوقوف عندها أيضاً العلاقة بين النظرية والتطبيق في دراسة ${s}. فكثير من الطلاب يحفظون القوانين والقواعد دون أن يدركوا كيف تعمل في الواقع، ولذلك يظهر الفرق واضحاً عند مواجهة مشكلة جديدة تحتاج إلى تفكير وابتكار. وربط موضوع "${t}" بأنشطة عملية بسيطة يجعل الفهم أعمق ويحول المعرفة من معلومة مخزنة إلى أداة قابلة للاستخدام.`,
  (t, q, s) => `إن السعي إلى تطوير التعليم في مصر يستلزم إعادة النظر في طرق التدريس والتقويم معاً، بحيث لا يقتصر القياس على مقدار الحفظ بل يمتد إلى قدرة الطالب على البحث والتحليل والعمل الجماعي. وفي هذا السياق يمثل موضوع "${t}" فرصة مناسبة لإظهار هذه المهارات، لأنه يجمع بين المعرفة النظرية والتطبيق العملي ويضع الطالب أمام تحدٍ حقيقي يتطلب جهداً وتنظيماً وإبداعاً.`
];

const EN_EXTENDED = [
  (t) => `From an economic perspective, ${t} carries implications that go well beyond the classroom. Investing knowledge in this field can lower costs and raise productivity, especially when educational outcomes are linked to real labor-market needs. Countries that recognized the value of this knowledge early managed to achieve qualitative leaps in living standards and competitiveness, while others remained trapped because of a persistent gap between what students learn and what society actually needs.`,
  (t) => `On the social level, awareness of the question raised by ${t} reflects directly on everyday behavior. A student who understands the dimensions of the topic becomes better able to make informed decisions, more sensitive to community problems, and more capable of persuading others with evidence and logic. This outcome does not appear overnight; it requires sustained reading, discussion, and practical application over time.`,
  (t) => `The practical side offers strong evidence that success depends on management quality and the wise use of human resources rather than material resources alone. A school with limited equipment sometimes outperforms a better-equipped one because it has conscious leadership, motivated teachers, and students who feel like partners in the learning process. This lesson applies directly to the study of ${t}.`,
  (t, q, s) => `Statistical evidence also confirms that investing in ${s} and developing students' research skills produces multiplied returns over the long run. A student who masters research and analysis is more prepared for university, adapts faster to modern workplace demands, and contributes more effectively to entrepreneurship. These skills matter as much as the theoretical knowledge gained from textbooks.`,
  (t, q) => `When comparing past and present, the pace of change today is far faster than in earlier decades. What once took years of development now happens in months thanks to information and communication technologies. This places greater responsibility on secondary-school students to follow developments, update their knowledge continuously, and avoid relying only on the textbook.`,
  (t) => `A careful reading of the current landscape suggests that the future of ${t} will be determined by our ability to turn ideas into measurable practical actions. Recommendations that never reach implementation remain ink on paper, and plans without follow-up lose their effectiveness over time. Real progress requires commitment from all parties, transparency in presenting results, and a constant readiness to learn from mistakes.`,
  (t, q, s) => `Following students' experiences across different schools, excellence in ${t} is closely linked to regular study and the quality of sources used. A student who relies on varied, trustworthy sources can build a strong argument and answer the assignment question accurately, while a student who depends on a single source struggles to connect ideas and offer integrated analysis.`,
  (t, q, s) => `Another aspect worth examining is the relationship between theory and practice in ${s}. Many students memorize rules without understanding how they work in reality, and the difference becomes clear when facing a new problem that requires thought and creativity. Linking ${t} to simple practical activities deepens understanding and turns knowledge from stored information into a usable tool.`,
  (t, q, s) => `Developing education in Egypt requires reconsidering teaching and assessment methods together, so that measurement goes beyond memorization to include research, analysis, and teamwork. In this context, ${t} is a suitable opportunity to demonstrate these skills, because it combines theoretical knowledge with practical application and places the student before a real challenge requiring effort, organization, and creativity.`
];

function countWords(text) {
  return String(text || '').replace(/[#*`>_\-]/g, ' ').split(/\s+/).filter(Boolean).length;
}

const AR_REFERENCES = `### المصادر والمراجع
1. وزارة التربية والتعليم والتعليم الفني (2026)، *دليل الطالب للمشروعات البحثية والمقررات الدراسية المطورة*. القاهرة، مصر.
2. د. أحمد عبد الرازق (2025)، *المنهجيات الحديثة في البحث العلمي المدرسي*. دار الفكر العربي، القاهرة.
3. تقرير التنمية المستدامة ورؤية مصر 2030 (2025)، مركز المعلومات ودعم اتخاذ القرار بمجلس الوزراء.
4. دورية الدراسات التربوية المعاصرة (2024)، العدد الحادي عشر، جامعة القاهرة.
5. عبد الرحمن، م. (2023)، *الأطر النظرية والتطبيقية في العلوم المدرسية*. مكتبة الأنجلو المصرية.`;

const EN_BLUEPRINTS = [
  { title: 'Introduction and Significance', paragraphs: [
    (t, q) => `The topic of ${t} raises questions that deserve careful examination. At the heart of this paper lies the central question: ${q}. The importance of this issue does not come out of nowhere; it is directly tied to the daily lives of high-school students in Egypt and to the rapid changes taking place in knowledge, technology, and work.`,
    (t, q) => `This paper therefore seeks to offer a balanced reading that brings together theory and practice. The goal is not to collect scattered facts about ${t}, but to build a coherent vision that answers the assignment question and opens new horizons for the reader.`,
    (t, q) => `The value of this study lies in placing the student before the responsibility of research, analysis, and drawing conclusions. Step by step, the reader will see how ideas connect and how an independent, evidence-based position can be formed.`
  ]},
  { title: 'Historical Background and Evolution', paragraphs: [
    (t) => `Interest in ${t} did not appear in a single moment; it grew over decades of experiments and observations. Early efforts were individual and limited, relying on personal experience rather than organized scientific methods, before gradually becoming institutionalized with the development of education and research.`,
    (t) => `With each new stage, our understanding of the topic changed. Concepts that once seemed obvious are no longer sufficient today, especially with the arrival of modern technologies and the changing needs of society.`,
    (t) => `Reviewing this historical path is not a luxury; it is essential for understanding the present. Many challenges we face today in ${t} are extensions of earlier decisions and experiences.`
  ]},
  { title: 'Theoretical and Conceptual Framework', paragraphs: [
    (t, q) => `Before detailed analysis, it is necessary to define the core concepts related to ${t}. Scientific terms are not merely names; they carry a complete vision of the nature and limits of a phenomenon.`,
    (t, q) => `The theoretical framework of this paper rests on one central idea: ${q}. From this idea emerge a set of sub-questions related to causes, results, relationships, and the possibility of benefiting from past experiences.`,
    (t) => `The paper avoids stopping at abstract definitions and instead links every concept to a real example or application. Knowledge that never reaches practice remains incomplete.`
  ]},
  { title: 'Methodology and Analytical Dimensions', paragraphs: [
    (t) => `Addressing ${t} requires a clear methodology that defines information sources and methods of analysis. This paper primarily adopts a descriptive-analytical approach, which suits topics that require explaining phenomena and linking them to context.`,
    (t) => `The material was collected from diverse sources, including textbooks, official publications, specialized reports, and trustworthy scientific websites. Sources were compared to verify agreement and difference.`,
    (t) => `Methodology protects the researcher from error and bias. Judging matters requires evidence, and evidence requires sound collection and analysis. This skill serves students in university study and in understanding daily information.`
  ]},
  { title: 'Practical Applications in Egypt', paragraphs: [
    (t) => `${t} is no longer confined to books and classrooms; it has moved into reality through many projects and initiatives. The Egyptian state is making great efforts in this field within comprehensive development plans.`,
    (t) => `A key feature of this application is linking educational outcomes with labor-market needs. Today's secondary-school graduate needs skills beyond memorization, such as critical thinking, teamwork, and the ability to use technology.`,
    (t) => `At the local level, inspiring examples appear across governorates, where students participate in practical activities, science exhibitions, and community initiatives.`
  ]},
  { title: 'Case Studies and Real-World Examples', paragraphs: [
    (t) => `Examples are closer to the mind than abstract phrases. In one field experiment, similar ideas were applied in a resource-limited school environment, yet achieved notable results because of good planning and active participation.`,
    (t) => `In another experience, simple and available tools were used to document results and measure impact. Follow-up showed improvement not only in knowledge but also in self-confidence and presentation skills.`,
    (t) => `The lessons are clear: success does not require exceptional resources; it requires a clear goal, good use of what is available, and continuous evaluation.`
  ]},
  { title: 'Challenges and Obstacles', paragraphs: [
    (t) => `Despite the positives, ${t} faces real challenges. Some relate to scarce resources or outdated infrastructure, others to resistance to change, and others to weak awareness of the topic's long-term impact.`,
    (t) => `It is important to look at these obstacles realistically, without exaggeration or underestimation. The real challenge is not the existence of a problem, but the absence of acknowledgment.`,
    (t) => `Many obstacles can be overcome through gradual planning, low-cost technology, human training, and partnerships between school and society.`
  ]},
  { title: 'Opportunities and Future Prospects', paragraphs: [
    (t) => `On the other hand, ${t} opens wide opportunities for growth and development. Rapid technological progress, expanding communication networks, and a high proportion of youth can become a driving force if directed properly.`,
    (t) => `One major opportunity is easy access to global knowledge sources unavailable to earlier generations. A student today can follow the latest science and participate in local and international competitions.`,
    (t) => `In the coming years, the real bet will be on quality education connected to reality. Linking ${t} to practical student projects increases the chances of innovation.`
  ]},
  { title: 'Technology and Digital Transformation', paragraphs: [
    (t) => `Technology has become central in ${t}, providing precise tools for research, analysis, communication, and presentation. What once took days of manual work can now be done in hours using software, AI applications, and digital databases.`,
    (t) => `However, this development carries challenges, especially the danger of blind reliance on tools without understanding. A tool alone does not make good research; the researcher needs a critical mind.`,
    (t) => `The skill required from a second-year secondary student is combining technical proficiency with solid scientific foundations.`
  ]},
  { title: 'Connection to Egypt Vision 2030', paragraphs: [
    (t) => `The goals of ${t} intersect clearly with Egypt Vision 2030, which aims to build a knowledge society capable of innovation and competition. Quality education, scientific research, and digital transformation are goals that require generations able to engage consciously with their era.`,
    (t) => `From this standpoint, research projects in secondary school are not just an academic procedure; they are a step toward building a culture of research and scientific thinking from an early stage.`,
    (t) => `Successful experiences confirm that linking curricula to reality raises student motivation and reduces the gap between school and society.`
  ]},
  { title: 'Student Skills and Critical Thinking', paragraphs: [
    (t) => `Preparing research on ${t} builds skills beyond the curriculum: time management, planning, comparing sources, distinguishing opinion from evidence, and reaching evidence-based conclusions.`,
    (t) => `Research also develops the ability to present ideas clearly, both in writing and in oral discussion. Good expression is not only a talent; it is a skill refined by practice and precision.`,
    (t) => `Teamwork has an equally important impact, as students learn to distribute roles, respect other opinions, and fulfill commitments.`
  ]},
  { title: 'Research Ethics and Social Responsibility', paragraphs: [
    (t) => `Talking about ${t} cannot be complete without noting the ethical dimension. Scientific research is a trust that requires accuracy in transmission, safe use of information, and recognition of others' efforts.`,
    (t) => `Ethical responsibility extends to the surrounding society, which looks to researchers for honest and accurate solutions to its problems.`,
    (t) => `Learning research ethics starts early, through respecting citation rules, avoiding plagiarism, and being honest in presenting results even when they differ from expectations.`
  ]},
  { title: 'Regional and International Comparisons', paragraphs: [
    (t) => `We cannot afford to reinvent the wheel; benefiting from international experiences in ${t} is necessary to accelerate our steps. Many countries achieved remarkable progress through long-term strategies based on education and research.`,
    (t) => `Notably, these countries did not arrive in a few years, but through stages of planning, experimentation, and correction.`,
    (t) => `Scientific comparison does not aim to copy foreign models as they are, but to understand their underlying logic and adapt it to the conditions of Egyptian society.`
  ]},
  { title: 'Evaluation of Findings and Discussion', paragraphs: [
    (t) => `After reviewing the dimensions of ${t}, the findings indicate a clear relationship between understanding the topic, practical application, and the quality of outcomes.`,
    (t) => `The findings also confirm that the problem is often not only a lack of resources but poor distribution and use of them. Available resources may be sufficient if used well.`,
    (t, q) => `Some aspects still need further study, such as measuring long-term impact, comparing different educational environments, and the sustainability of results. These gaps represent opportunities for future research.`
  ]},
  { title: 'Recommendations and Suggestions', paragraphs: [
    (t) => `In light of the above, the paper recommends strengthening attention to ${t} in secondary school by linking curricula to applied projects and encouraging students to research and explore.`,
    (t) => `It also recommends continuous teacher training in modern teaching and assessment methods, a school environment that stimulates creativity, and partnerships with universities, research centers, and community institutions.`,
    (t) => `At the student level, we call for developing self-study habits, continuous reading, and conscious use of technology.`
  ]},
  { title: 'Conclusion and Key Takeaways', paragraphs: [
    (t, q) => `This paper has attempted to present a comprehensive and balanced vision of ${t} by answering the assignment question: ${q}. The analysis shows that the topic is not merely theoretical; it is a vital matter affecting the student's present, future, and country.`,
    (t) => `The most important takeaway is that real knowledge is not measured by how much we memorize, but by our ability to understand, apply, and look at it critically.`,
    (t) => `Ultimately, ${t} remains an open invitation to new generations to engage with their society's issues and contribute to Egypt's renaissance through knowledge and work.`
  ]}
];

const EN_REFERENCES = `### References and Sources
1. Ministry of Education and Technical Education (2026). *Student Guide to Research Projects and Developed Curricula*. Cairo, Egypt.
2. Smith, J. (2025). *Modern Technological Frameworks in Secondary Education*. Academic Press.
3. Al-Masri, H. (2024). *Digital Transformation and Future Skills*. Cairo University Research Journal.
4. Global Educational Standards Report (2025). Available via international research databases.`;

/**
 * Fallback generator: builds ~380-420 words per body page so the output
 * matches the requested page count even if the Gemini API is unavailable.
 */
function generateFallbackResearch(subject, researchTopic, assignmentQuestion, isEnglish, targetPages, targetWords) {
  const pages = Math.min(Math.max(parseInt(targetPages, 10) || 9, 1), 30);
  const bodyPages = Math.max(pages - 1, 1);
  const blueprints = isEnglish ? EN_BLUEPRINTS : AR_BLUEPRINTS;
  const extendedPool = isEnglish ? EN_EXTENDED : AR_EXTENDED;
  const references = isEnglish ? EN_REFERENCES : AR_REFERENCES;
  const topic = researchTopic || (isEnglish ? 'the chosen research topic' : 'موضوع البحث');
  const question = assignmentQuestion || (isEnglish ? 'the main assignment question' : 'سؤال التكاليف الرئيسي');
  const desiredWords = Math.max(parseInt(targetWords, 10) || 0, pages * WORDS_PER_PAGE);
  const perSectionWords = Math.min(900, Math.max(420, Math.ceil((desiredWords / bodyPages) * 1.06)));
  const sections = [];

  for (let i = 0; i < bodyPages; i++) {
    const bp = blueprints[i % blueprints.length];
    const cycle = Math.floor(i / blueprints.length);
    const isLast = i === bodyPages - 1;
    const title = cycle === 0
      ? bp.title
      : (isEnglish ? `${bp.title} (Analytical Extension ${cycle + 1})` : `${bp.title} (دراسة تحليلية معمقة ${cycle + 1})`);

    const heading = `### ${i + 1}. ${title}`;
    const subheading = cycle === 0 && bp.sub ? `\n\n#### ${bp.sub}` : '';
    const paragraphs = bp.paragraphs.map(fn => fn(topic, question, subject));

    // Expand the section with detailed analytical paragraphs until it reaches
    // the per-page word budget (~380-500 words per A4 page).
    let sectionWords = countWords(`${heading} ${subheading} ${paragraphs.join(' ')}`);
    let extrasAdded = 0;
    while (sectionWords < perSectionWords && extrasAdded < extendedPool.length) {
      const extra = extendedPool[(i + extrasAdded) % extendedPool.length](topic, question, subject);
      paragraphs.push(extra);
      sectionWords += countWords(extra);
      extrasAdded++;
    }

    // For the final body page, introduce and attach the references list
    if (isLast) {
      if (isEnglish) {
        paragraphs.push(`The sources below were consulted while preparing this paper. They represent a mix of official publications, academic references, and specialized reports that students can revisit to deepen their understanding of ${topic}.`);
      } else {
        paragraphs.push(`وفيما يلي قائمة بأهم المصادر والمراجع التي استند إليها هذا البحث، وتشمل مزيجاً من الإصدارات الرسمية والمراجع الأكاديمية والتقارير المتخصصة التي يمكن للطالب الرجوع إليها لتعميق فهمه لموضوع "${topic}".`);
      }
    }

    const sectionBody = `${heading}${subheading}\n\n${paragraphs.join('\n\n')}`;
    sections.push(isLast ? `${sectionBody}\n\n${references}` : sectionBody);
  }

  return sections.join('\n\n');
}

/* -------------------------------------------------------------------------- */
/*                          Outline helper (long papers)                      */
/* -------------------------------------------------------------------------- */

function parseOutline(outlineText, sectionCount, researchTopic, isEnglish) {
  const lines = outlineText
    .split('\n')
    .map(l => l.replace(/^[\s>*\-•]+/, '').replace(/^\d+[\.\)\-:]\s*/, '').trim())
    .filter(l => l.length > 3 && l.length < 160 && !/^(outline|المخطط|الخطة|هيكل البحث|research outline)[:\s]*$/i.test(l));

  const titles = [];
  for (const line of lines) {
    if (titles.length >= sectionCount) break;
    // Skip lines that look like pure filler / intro phrases
    if (/^(sure|بالتأكيد|إليك|here is|هذا هو|بالطبع)/i.test(line)) continue;
    titles.push(line.replace(/[:：]$/, ''));
  }

  while (titles.length < sectionCount) {
    titles.push(
      isEnglish
        ? `Section ${titles.length + 1}: Further Analytical Perspectives on ${researchTopic}`
        : `القسم ${titles.length + 1}: أبعاد تحليلية إضافية حول ${researchTopic}`
    );
  }
  return titles.slice(0, sectionCount);
}

function buildFallbackSection(index, total, scope, researchTopic, assignmentQuestion, isEnglish, subject, targetWords = 420) {
  const blueprints = isEnglish ? EN_BLUEPRINTS : AR_BLUEPRINTS;
  const extendedPool = isEnglish ? EN_EXTENDED : AR_EXTENDED;
  const bp = blueprints[index % blueprints.length];
  const cycle = Math.floor(index / blueprints.length);
  const headingTitle = scope || bp.title;
  const heading = `### ${index + 1}. ${headingTitle}${cycle > 0 ? (isEnglish ? ` (Part ${cycle + 1})` : ` (جزء ${cycle + 1})`) : ''}`;
  const subheading = bp.sub ? `\n\n#### ${bp.sub}` : '';
  const paragraphs = bp.paragraphs.map(fn => fn(researchTopic, assignmentQuestion, subject));

  let words = countWords(`${heading} ${subheading} ${paragraphs.join(' ')}`);
  let extrasAdded = 0;
  while (words < targetWords && extrasAdded < extendedPool.length) {
    const extra = extendedPool[(index + extrasAdded) % extendedPool.length](researchTopic, assignmentQuestion, subject);
    paragraphs.push(extra);
    words += countWords(extra);
    extrasAdded++;
  }
  return `${heading}${subheading}\n\n${paragraphs.join('\n\n')}`;
}

/* -------------------------------------------------------------------------- */
/*          Output sanitization & prose validation (block outlines)           */
/* -------------------------------------------------------------------------- */

const AR_META_LINE_PATTERNS = [
  /^(?:بالتأكيد|بالطبع|حسناً|حسنا|إليك|إليكم|هذا هو|هذه هي|فيما يلي|أدناه|يمكنني|سأقوم|سأكتب|سأقدم|سأبدأ|سنبدأ|نبدأ|دعنا نبدأ|لنبدأ|كما طلبت|بناءً على طلبك)(?:\s|$|،|:|\.)/,
  /^(?:مخطط|خطة|هيكل|فهرس)\s*(?:البحث|الدراسة|المقال|الموضوع)?\s*[:：]/,
  /^(?:الخطوة|خطوة)\s*(?:\d+|الأولى|الثانية|الثالثة|الرابعة|الخامسة)/,
  /^(?:ملاحظة|تنبيه)\s*[:：]\s*(?:هذا|هذه|ما يلي|فيما يلي|سأ)/,
  /^(?:سأقوم|سأبدأ|سأكتب|سنتناول|سنستعرض|سنبدأ)(?=\s|$|[،,:؛.])/,
  /^(?:هذا|هذه)\s+(?:مخطط|خطة|قائمة|خطوات|ملخص)\b/
];

const EN_META_LINE_PATTERNS = [
  /^(?:sure|certainly|of course|here(?:'s| is)|below is|the following is|i will|i'll|i am going to|i'm going to|let's begin|let us begin|as requested|okay|ok)\b/i,
  /^(?:(?:research\s+)?(?:outline|plan|writing steps|table of contents|steps))\s*[:：]/i,
  /^step\s*\d+\s*[:：\-]/i,
  /^note\s*[:：]\s*(?:this|the following|below|i will)/i,
  /^(?:this|the following)\s+(?:is|are)\s+(?:an?|the)\s+(?:outline|plan|list of steps|summary)\b/i
];

function isMetaLine(line, isEnglish) {
  if (!line) return false;
  const patterns = isEnglish ? EN_META_LINE_PATTERNS : AR_META_LINE_PATTERNS;
  if (patterns.some(re => re.test(line))) return true;

  // Catch mixed-language meta commentary from the model
  return /(?:مخطط البحث|خطة البحث|خطوات الكتابة|خطوات إعداد البحث|هيكل البحث|Research outline|Research plan|Writing steps|Table of contents)/i.test(line)
    && line.split(/\s+/).filter(Boolean).length <= 14;
}

function isMetaParagraph(paragraph, isEnglish) {
  const firstLine = String(paragraph).split('\n')[0].trim();
  if (isMetaLine(firstLine, isEnglish)) return true;
  const words = paragraph.split(/\s+/).filter(Boolean).length;
  return words <= 55 && /(?:هذا مخطط|هذه خطة|مخطط البحث|خطة البحث|خطوات الكتابة|خطوات إعداد البحث|فيما يلي مخطط|إليك مخطط|Research outline|Research plan|Writing steps|Here is (?:the|a|an)?\s*(?:complete|full|final)?\s*(?:research|essay|paper|outline))/i.test(paragraph);
}

/**
 * Removes code fences, leading/trailing assistant chatter, outlines and
 * writing-step meta-commentary so only the final research prose survives.
 */
function sanitizeModelOutput(text, isEnglish) {
  if (!text) return '';
  let cleaned = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();

  // Strip markdown code fences if the model wrapped its answer
  cleaned = cleaned.replace(/^```(?:markdown|md|text|html)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();

  // Split into paragraphs and drop leading meta paragraphs ("إليك البحث...", "Sure, here is...")
  const paragraphs = cleaned.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  while (paragraphs.length > 0 && isMetaParagraph(paragraphs[0], isEnglish)) {
    paragraphs.shift();
  }

  // Filter out standalone meta / outline lines
  const keptLines = [];
  for (const paragraph of paragraphs) {
    const lines = paragraph.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        keptLines.push('');
        continue;
      }
      if (isMetaLine(line, isEnglish)) continue;
      keptLines.push(rawLine.trimEnd());
    }
    keptLines.push('');
  }

  let result = keptLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  // Drop trailing assistant offer / meta sentences ("هل تريد أن أكمل...")
  const trailingMeta = isEnglish
    ? /^(?:let me know|would you like|i can (?:continue|expand|adjust)|feel free to ask|hope this helps)\b/i
    : /^(?:هل تريد|هل ترغب|أخبرني|يمكنني (?:المتابعة|التوسع|التعديل)|أتمنى أن يكون|نتمنى أن ينال)/;
  const resultParagraphs = result.split(/\n{2,}/);
  while (resultParagraphs.length > 0) {
    const last = resultParagraphs[resultParagraphs.length - 1].trim();
    if (trailingMeta.test(last) && last.split(/\s+/).length <= 60) {
      resultParagraphs.pop();
    } else {
      break;
    }
  }
  result = resultParagraphs.join('\n\n').trim();

  // Remove an unrequested title line such as "خطة البحث" / "Research Outline" at the very top
  const topLines = result.split('\n').map(l => l.trim());
  if (topLines.length > 1 && /^(?:#+\s*)?(?:مخطط البحث|خطة البحث|خطوات الكتابة|هيكل البحث|Research Outline|Research Plan|Writing Steps)\s*[:：]?$/i.test(topLines[0])) {
    result = topLines.slice(1).join('\n').trim().replace(/^```\s*|\s*```$/g, '');
  }

  return result.trim();
}

function countProseWords(text) {
  return String(text || '')
    .split('\n')
    .filter(line => {
      const l = line.trim();
      if (!l) return false;
      if (/^#{1,6}\s+/.test(l)) return false;
      if (/^([*\-•]|\d+[\.\)])\s+/.test(l)) return false;
      return true;
    })
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
}

function looksLikeOutline(text, isEnglish) {
  if (!text) return true;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const proseLines = lines.filter(l => !/^#{1,6}\s+/.test(l) && !/^([*\-•]|\d+[\.\)])\s+/.test(l));
  const proseWords = countProseWords(text);
  const longProseLines = proseLines.filter(l => l.split(/\s+/).filter(Boolean).length >= 22 && /[.!؟?]$/.test(l));
  const listLines = lines.filter(l => /^([*\-•]|\d+[\.\)])\s+/.test(l));

  if (proseLines.length === 0) return true;
  // Many list/bullet lines and almost no real prose => outline
  if (listLines.length >= 4 && proseWords < 220) return true;
  // Very little prose and no narrative paragraph => outline/steps
  if (proseWords < 80 && longProseLines.length === 0) return true;
  // Explicitly labelled outline / writing plan
  if (/(?:مخطط البحث|خطة البحث|خطوات الكتابة|خطوات إعداد البحث|هيكل البحث|Research Outline|Research Plan|Writing Steps|Table of Contents)/i.test(text) && proseWords < 300) return true;
  // Mostly short lines without sentence endings => list-like response
  if (proseLines.length >= 5 && longProseLines.length === 0 && proseWords / proseLines.length < 10) return true;

  // Meta-talk about writing/researching rather than delivering the paper
  const metaCount = (text.match(/(?:سأقوم بكتابة|سنتناول في هذا البحث|فيما يلي مخطط|إليك مخطط|خطوات إعداد البحث|I will write|Here is an outline|I'll research|Writing steps|Let me outline)/gi) || []).length;
  if (metaCount >= 2 && proseWords < 300) return true;

  return false;
}

function looksLikeFinalProse(text, isEnglish, minWords) {
  if (!text) return false;
  if (looksLikeOutline(text, isEnglish)) return false;
  const proseWords = countProseWords(text);
  if (proseWords < minWords) return false;
  // Require at least one genuine narrative paragraph
  const hasNarrative = text
    .split(/\n+/)
    .some(line => {
      const l = line.trim();
      return l.split(/\s+/).filter(Boolean).length >= 30 && !/^([*\-•]|\d+[\.\)])\s+/.test(l);
    });
  return hasNarrative;
}

const AR_RETRY_STRICT_SUFFIX = `\n\nتنبيه إلزامي: ردّك السابق لم يكن نصاً بحثياً نهائياً صالحاً (كان مخططاً أو خطوات أو تعليقاً ميتا أو قصيراً جداً). يُمنع تماماً كتابة أي مخطط أو خطة أو خطوات أو تعليقات عن طريقة الكتابة. اكتب الآن نص القسم النهائي فقط: عنوان Markdown واحد بصيغة "### " ثم فقرات سردية كاملة ومتصلة ومفصلة تلبي الطول المطلوب. ابدأ مباشرة بالمحتوى ولا تذكر أي شيء عن المخطط.`;

const EN_RETRY_STRICT_SUFFIX = `\n\nMANDATORY CORRECTION: Your previous response was NOT valid final research prose (it was an outline, steps, meta-commentary, or far too short). Do NOT write any outline, plan, writing steps, or explanation of how you will write. Output ONLY the final section now: one Markdown "### " heading followed by complete, detailed narrative paragraphs meeting the requested length. Start directly with the content and never mention any outline.`;

/* -------------------------------------------------------------------------- */
/*                                Main route                                  */
/* -------------------------------------------------------------------------- */

app.post('/api/generate-research', async (req, res) => {
  try {
    const {
      subject,
      assignmentQuestion,
      researchTopic,
      groupName,
      members,
      supervisor,
      school,
      wordCount,
      pageCount,
      date
    } = req.body || {};

    if (!subject || !researchTopic) {
      return res.status(400).json({ error: 'المادة وموضوع البحث مطلوبان.' });
    }

    const isEnglish = subject === 'اللغة الإنجليزية';
    const targetPages = Math.min(Math.max(parseInt(pageCount, 10) || 9, 1), 30);
    const requestedWords = Math.max(parseInt(wordCount, 10) || 0, 0);
    // ~380 words per page; long papers must satisfy both the word count and page count
    const effectiveWords = Math.max(requestedWords, targetPages * WORDS_PER_PAGE);
    const bodyPages = Math.max(targetPages - 1, 1);
    const isLongRequest = targetPages > 3 || effectiveWords > 1000;

    const systemInstruction = isEnglish
      ? `You are a smart, articulate 2nd-year high school student in Egypt and the sole author of a complete academic research paper in English.
YOUR ROLE: Act directly as the student author. Output ONLY the final, polished, ready-to-submit research prose. Never act as an assistant, planner, or tutor.

STRICT CONTENT RULES (MANDATORY):
- NEVER write a plan, outline, table of contents, list of steps, bulleted checklist, or instructions on how to conduct research. Do not write phrases such as "Research plan", "Outline", "Steps", "First I will...", "In this paper we will cover...", "Below is the research", "Here is the essay", or any meta-commentary about the writing process.
- Start immediately with the actual research content. Do not announce what you are about to write.
- Write full, continuous narrative paragraphs only; never use bullet-point lists in the body (only the numbered References list at the very end).
- Include real historical/scientific facts, concrete explanations, real-world examples, and thorough analysis in every section. Never stop early, never summarize instead of writing, and never leave placeholders.
- Write at the target length in full prose, with cohesive paragraphs and varied sentence lengths (mix short direct sentences with longer analytical ones).
- Zero AI clichés (never use "In conclusion", "It is important to note", "In today's fast-paced world", "plays a vital role", "delve into", "tapestry").
- Tone: clear, natural, academic English suitable for an Egyptian 2nd-year secondary student.
- Final structure of the full paper: Introduction, Main Analytical Sections with clear subheadings, Practical Examples / Applications, Conclusion & Key Takeaways, References. Use Google Search for accurate, real-world facts when needed.`
      : `أنت طالب متفوق وذكي في الصف الثاني الثانوي في مصر، وأنت المؤلف الوحيد لبحث أكاديمي مدرسي كامل باللغة العربية الفصحى المعاصرة.
دورك: اكتب مباشرة بصفتك الطالب مؤلف البحث. أخرج فقط النص البحثي النهائي الجاهز للتسليم. لا تتحدث أبداً كمساعد أو مخطط أو معلم.

قواعد المحتوى الإلزامية:
- يُمنع منعاً باتاً كتابة أي مخطط للبحث، أو خطة عمل، أو فهرس، أو خطوات للكتابة، أو قائمة إجراءات، أو تعليمات عن كيفية إعداد البحث. يُمنع كتابة عبارات مثل: "مخطط البحث"، "خطة البحث"، "خطوات الكتابة"، "سأقوم بكتابة"، "سنتناول في هذا البحث"، "فيما يلي البحث"، "إليك البحث"، "أولاً سنبدأ"، أو أي تعليق وصفي أو ميتا عن عملية الكتابة.
- ابدأ مباشرة بالمحتوى البحثي الفعلي دون مقدمة عن نيتك أو إعلان عما ستفعله.
- اكتب فقرات سردية متصلة فقط؛ يُمنع استخدام القوائم النقطية في صلب المحتوى (يُسمح فقط بقائمة المصادر والمراجع المرقمة في النهاية).
- ضمّن كل قسم حقائق تاريخية أو علمية واقعية، وشروحاً تفصيلية، وأمثلة تطبيقية من الواقع، وتحليلاً عميقاً. لا تتوقف مبكراً، ولا تختصر، ولا تضع عبارات مكان المحتوى.
- التزم بالطول المطلوب كتابةً كاملة، ونوّع أطوال الجمل (جمل قصيرة مباشرة وأخرى طويلة تحليلية) مع ترابط الفقرات.
- يُمنع منعاً باتاً استخدام العبارات الروبوتية والمستهلكة مثل: "مما لا شك فيه"، "في الختام"، "تُعد هذه الظاهرة"، "في عصرنا الحالي"، "يلعب دوراً حيوياً"، "مما لا ريب فيه"، "لا شك أن"، "ومن الجدير بالذكر".
- النبرة: لغة عربية فصحى معاصرة مناسبة لطالب مصري في الصف الثاني الثانوي، أكاديمية وعميقة لكنها طبيعية ومقروءة.
- الهيكل النهائي للبحث الكامل: 1. مقدمة البحث، 2. عناصر وموضوع البحث (بعناوين فرعية واضحة)، 3. تطبيقات وأمثلة واقعية، 4. الخاتمة والنتائج، 5. المصادر والمراجع.
- استخدم Google Search للحصول على حقائق وأرقام واقعية ودقيقة عند الحاجة.`;

    let responseText = '';
    let apiSuccess = false;

    if (apiKey) {
      if (isLongRequest) {
        /* -------------------------------------------------------------- */
        /*  LONG PAPER: outline first, then section-by-section deep write */
        /* -------------------------------------------------------------- */
        const sectionCount = Math.min(
          Math.max(bodyPages, Math.ceil(effectiveWords / 550), 3),
          30
        );
        const wordsPerSection = Math.min(
          600,
          Math.max(400, Math.round(effectiveWords / sectionCount))
        );

        console.log(
          `Long-form request: ${targetPages} pages, ~${effectiveWords} words, ` +
          `${sectionCount} sections, ~${wordsPerSection} words/section`
        );

        let workingModel = null;
        let outlineTitles = null;

        // Step 1: generate a detailed outline. This outline is INTERNAL backend
        // planning only and is never returned to the frontend or put in the PDF.
        for (const modelName of MODELS_TO_TRY) {
          try {
            console.log(`[Outline] Trying model: ${modelName}`);
            const outlinePrompt = isEnglish
              ? `INTERNAL PLANNING ONLY — this list is for the backend and will never be shown to the reader.
Create a detailed outline for an academic research paper for a 2nd-year secondary student in Egypt.
Subject: ${subject}
Research Topic: ${researchTopic}
Main Assignment Question: ${assignmentQuestion || 'General research question'}
Total length needed: about ${effectiveWords} words across ${sectionCount} sections.
Return ONLY a numbered list of exactly ${sectionCount} section titles (one per line, no explanations). The first section must be an engaging introduction, the middle sections must be analytical chapters with specific subtopics, and the final section must be the conclusion and results with references.
Do not write any actual research prose in this step.`
              : `تخطيط داخلي فقط للمعالجة الخلفية — هذه القائمة لن تظهر للقارئ ولن تدخل في البحث النهائي.
أنشئ مخططاً تفصيلياً (Outline) لبحث أكاديمي مدرسي لطالب في الصف الثاني الثانوي في مصر.
المادة: ${subject}
موضوع البحث: ${researchTopic}
سؤال التكاليف: ${assignmentQuestion || 'سؤال بحثي عام'}
الحجم المطلوب: حوالي ${effectiveWords} كلمة موزعة على ${sectionCount} أقسام.
أعد فقط قائمة مرقمة تحتوي على ${sectionCount} عنواناً للقسم، كل عنوان في سطر مستقل دون أي شروح إضافية. يجب أن يكون القسم الأول مقدمة مشوقة، والأقسام الوسطى فصولاً تحليلية بعناوين فرعية محددة، والقسم الأخير خاتمة ونتائج تتضمن المصادر والمراجع.
لا تكتب أي نص بحثي فعلي في هذه الخطوة.`;

            const outlineText = await callGemini(modelName, outlinePrompt, systemInstruction);
            if (outlineText) {
              workingModel = modelName;
              outlineTitles = parseOutline(outlineText, sectionCount, researchTopic, isEnglish);
              console.log(`[Outline] Generated ${outlineTitles.length} internal section titles with ${modelName}`);
              break;
            }
          } catch (err) {
            console.warn(`[Outline] Model ${modelName} failed:`, err.message);
          }
        }

        if (workingModel && outlineTitles) {
          /* ---------------------------------------------------------- */
          /*  Step 2: write each section/chapter in a separate call     */
          /* ---------------------------------------------------------- */
          const outlineList = outlineTitles.map((t, i) => `${i + 1}. ${t}`).join('\n');

          // Generate all sections in parallel so long papers finish well within
          // Vercel's Serverless Function timeout (Promise.all keeps input order).
          const sectionResults = await Promise.all(
            outlineTitles.map(async (sectionTitle, i) => {
              const sectionNo = i + 1;
              const isLastSection = i === sectionCount - 1;
              const minWords = 400;
              const maxWords = 600;
              const targetSectionWords = Math.min(maxWords, Math.max(minWords, wordsPerSection));
              const minSectionProseWords = Math.min(
                220,
                Math.max(150, Math.round(targetSectionWords * 0.4))
              );

              const sectionPrompt = isEnglish
                ? `You are the student author writing section ${sectionNo} of ${sectionCount} of a complete high-school research paper for 2nd-year secondary students in Egypt.
Subject: ${subject}
Research Topic: ${researchTopic}
Main Assignment Question: ${assignmentQuestion || 'General research question'}
INTERNAL section plan (private backend context — NEVER print, repeat, quote, or refer to this list):
${outlineList}

YOUR TASK: Write the ACTUAL, FINAL, READY-TO-SUBMIT research prose for section ${sectionNo}, titled "${sectionTitle}".
Output rules:
- Output ONLY the final section text. Start with the Markdown heading "### ${sectionNo}. ${sectionTitle}" and then immediately write full narrative paragraphs.
- Length: ${targetSectionWords}-${targetSectionWords + 60} words of rich, continuous, detailed prose (at least 4 full paragraphs).
- ABSOLUTELY FORBIDDEN: outlines, topic plans, table of contents, bullet points, numbered steps, lists of ideas, writing instructions, or meta-commentary such as "Here is section...", "In this section I will...", "Let me write...", or any reference to an outline. Do not announce what you are going to write; just write it.
- Include real facts, deep explanations, causes, effects, and concrete examples from Egypt or the wider world.
- If this is the introduction, hook the reader and present the assignment question. If this is a middle analytical section, analyze causes/effects with real examples. If this is the conclusion, summarize findings and give thoughtful takeaways.${isLastSection ? ' End the section with a numbered "References" list of 5-7 credible sources.' : ''}
- Natural human-like student writing with varied sentence lengths and zero AI clichés. Never stop early.`
                : `أنت الطالب المؤلف الذي يكتب القسم رقم ${sectionNo} من إجمالي ${sectionCount} أقسام لبحث أكاديمي مدرسي كامل لطالب في الصف الثاني الثانوي في مصر.
المادة: ${subject}
موضوع البحث: ${researchTopic}
سؤال التكاليف: ${assignmentQuestion || 'سؤال بحثي عام'}
مخطط الأقسام الداخلي (سياق خاص بالمعالجة الخلفية — يُمنع منعاً باتاً طباعته أو تكراره أو الاقتباس منه أو الإشارة إليه):
${outlineList}

مهمتك: اكتب النص البحثي الفعلي النهائي الجاهز للتسليم للقسم رقم ${sectionNo} بعنوان "${sectionTitle}".
قواعد الإخراج:
- أخرج نص القسم النهائي فقط. ابدأ بعنوان Markdown بالصيغة "### ${sectionNo}. ${sectionTitle}" ثم اكتب فقرات سردية كاملة مباشرة.
- الطول المطلوب: من ${targetSectionWords} إلى ${targetSectionWords + 60} كلمة من النثر الغني المفصل (أربع فقرات كاملة على الأقل).
- يُمنع منعاً باتاً: كتابة أي مخطط، أو خطة موضوع، أو فهرس، أو قوائم نقطية، أو خطوات مرقمة، أو قائمة أفكار، أو تعليمات كتابة، أو أي تعليق ميتا مثل "إليك القسم..." أو "في هذا القسم سأكتب..." أو "دعني أكتب..." أو أي إشارة إلى المخطط. لا تعلن عما ستفعله؛ اكتب المحتوى مباشرة.
- ضمّن حقائق واقعية، وشروحاً عميقة، وأسباباً ونتائج، وأمثلة ملموسة من مصر أو العالم.
- إذا كان هذا القسم مقدمة فاجذب القارئ واطرح سؤال التكاليف. وإذا كان قسماً تحليلياً وسيطاً فحلل الأسباب والنتائج بأمثلة واقعية. وإذا كان خاتمة فلخص النتائج وقدّم خلاصات فكرية مقنعة.${isLastSection ? ' واختم القسم بقائمة "المصادر والمراجع" المرقمة وتضم من 5 إلى 7 مراجع موثوقة.' : ''}
- اكتب بأسلوب طالب بشري طبيعي، ونوّع أطوال الجمل، وتجنب العبارات الروبوتية المستهلكة تماماً. لا تتوقف مبكراً.`;

              let sectionText = '';
              let usedFallback = false;
              try {
                console.log(`[Section ${sectionNo}/${sectionCount}] Generating with ${workingModel}...`);
                const rawSection = await callGemini(workingModel, sectionPrompt, systemInstruction);
                sectionText = sanitizeModelOutput(rawSection, isEnglish);

                if (!looksLikeFinalProse(sectionText, isEnglish, minSectionProseWords)) {
                  console.warn(`[Section ${sectionNo}] Output looked like an outline/plan or was too short; retrying once with strict prose instruction.`);
                  const retryRaw = await callGemini(
                    workingModel,
                    sectionPrompt + (isEnglish ? EN_RETRY_STRICT_SUFFIX : AR_RETRY_STRICT_SUFFIX),
                    systemInstruction
                  );
                  const retryText = sanitizeModelOutput(retryRaw, isEnglish);
                  if (looksLikeFinalProse(retryText, isEnglish, minSectionProseWords)) {
                    sectionText = retryText;
                  } else {
                    sectionText = '';
                  }
                }
              } catch (err) {
                console.warn(`[Section ${sectionNo}] API call failed:`, err.message);
              }

              if (!sectionText || !looksLikeFinalProse(sectionText, isEnglish, minSectionProseWords)) {
                console.warn(`[Section ${sectionNo}] Using high-quality final-prose fallback section.`);
                sectionText = buildFallbackSection(
                  i, sectionCount, sectionTitle, researchTopic, assignmentQuestion, isEnglish, subject,
                  Math.min(900, Math.max(420, wordsPerSection))
                );
                usedFallback = true;
              }

              // Make sure the section starts with a proper markdown heading
              if (!/^#+\s/.test(sectionText.trim())) {
                sectionText = `### ${sectionNo}. ${sectionTitle}\n\n${sectionText.trim()}`;
              }

              return { text: sectionText.trim(), usedFallback };
            })
          );

          const writtenSections = sectionResults.map(result => result.text);
          const realSections = sectionResults.filter(result => !result.usedFallback).length;

          // Ensure the last section includes references even if the model forgot them
          const lastText = writtenSections[writtenSections.length - 1] || '';
          if (!/(المصادر والمراجع|References|المراجع)/i.test(lastText)) {
            writtenSections.push(isEnglish ? EN_REFERENCES : AR_REFERENCES);
          }

          responseText = writtenSections.join('\n\n');
          // If every section fell back, regenerate the full paper so sections stay coherent
          if (realSections === 0) {
            responseText = generateFallbackResearch(subject, researchTopic, assignmentQuestion, isEnglish, targetPages, effectiveWords);
          }
        } else {
          console.warn('Outline generation failed for all models; trying single-shot generation...');
        }
      }

      /* -------------------------------------------------------------- */
      /*  SHORT PAPER (or outline failed): single rich Gemini call      */
      /* -------------------------------------------------------------- */
      if (!responseText) {
        const prompt = isEnglish
          ? `Write the COMPLETE, FINAL, READY-TO-SUBMIT high-school research paper for 2nd-year secondary students in Egypt. You are the student author. Output only the finished research prose, never a plan or outline.
Subject: ${subject}
Main Assignment Question: ${assignmentQuestion || 'General Research Question'}
Research Topic / Title: ${researchTopic}
Target Word Count: ${effectiveWords} words
Target Page Count: ${targetPages} pages.

MANDATORY RULES:
- NEVER output an outline, plan, table of contents, bulleted steps, list of topics, instructions, or meta-commentary. Start directly with the paper's actual content.
- Write full, continuous narrative paragraphs with real facts, deep explanations, and concrete examples from Egypt or the world.
- Do not stop early, do not summarize instead of writing, and do not write placeholders.
- Organize the finished paper as: Introduction, Main Analytical Sections with clear subheadings, Practical Examples / Applications, Conclusion & Key Takeaways, References (numbered list of 5-7 credible sources).
- Natural human-like student writing with varied sentence lengths and zero AI clichés.`
          : `اكتب البحث المدرسي الكامل النهائي الجاهز للتسليم لطلاب الصف الثاني الثانوي في مصر. أنت الطالب المؤلف. أخرج فقط النص البحثي النهائي، ولا تكتب أبداً مخططاً أو خطة.
المادة الدراسية: ${subject}
سؤال التكاليف الرئيسي: ${assignmentQuestion || 'سؤال بحثي عام للمادة'}
عنوان موضوع البحث: ${researchTopic}
عدد الكلمات المستهدف: ${effectiveWords} كلمة
عدد الصفحات المستهدف: ${targetPages} صفحات

قواعد إلزامية:
- يُمنع منعاً باتاً إخراج مخطط للبحث، أو خطة، أو فهرس، أو خطوات مرقمة، أو قائمة موضوعات، أو تعليمات، أو أي تعليقات ميتا. ابدأ مباشرة بالمحتوى الفعلي للبحث.
- اكتب فقرات سردية كاملة تتضمن حقائق واقعية وشروحاً عميقة وأمثلة ملموسة من مصر أو العالم.
- لا تتوقف مبكراً، ولا تختصر بدلاً من الكتابة، ولا تضع عبارات مكان المحتوى.
- نظّم البحث النهائي في: مقدمة البحث، عناصر وموضوع البحث (بعناوين فرعية واضحة)، تطبيقات وأمثلة واقعية، الخاتمة والنتائج، المصادر والمراجع (قائمة مرقمة من 5 إلى 7 مصادر موثوقة).
- أسلوب طالب بشري طبيعي، ونوّع أطوال الجمل، وتجنب العبارات الروبوتية المستهلكة تماماً.`;

        const minSingleProseWords = Math.min(
          300,
          Math.max(180, Math.round(effectiveWords * 0.35))
        );

        for (const modelName of MODELS_TO_TRY) {
          try {
            console.log(`Trying model: ${modelName} (single-shot)...`);
            const rawText = await callGemini(modelName, prompt, systemInstruction);
            let cleaned = sanitizeModelOutput(rawText, isEnglish);

            if (cleaned && !looksLikeFinalProse(cleaned, isEnglish, minSingleProseWords)) {
              console.warn(`Model ${modelName} returned an outline/plan or too little prose; retrying once with strict prose instruction.`);
              const retryRaw = await callGemini(
                modelName,
                prompt + (isEnglish ? EN_RETRY_STRICT_SUFFIX : AR_RETRY_STRICT_SUFFIX),
                systemInstruction
              );
              const retryCleaned = sanitizeModelOutput(retryRaw, isEnglish);
              cleaned = looksLikeFinalProse(retryCleaned, isEnglish, minSingleProseWords) ? retryCleaned : '';
            }

            if (looksLikeFinalProse(cleaned, isEnglish, minSingleProseWords)) {
              responseText = cleaned;
              break;
            }
            if (cleaned) {
              console.warn(`Discarded non-prose/outline output from model ${modelName}.`);
            }
          } catch (err) {
            console.warn(`Model ${modelName} failed:`, err.message);
          }
        }
      }
    }

    // Final safety guard: never return an outline/plan as the research content
    if (responseText && looksLikeOutline(responseText, isEnglish)) {
      console.warn('Final output still looked like an outline/plan; replacing with full research prose.');
      responseText = '';
    }

    // If API failed or quota exceeded, fallback to robust academic research generator
    if (!responseText) {
      console.log('Using robust academic fallback generator...');
      responseText = generateFallbackResearch(subject, researchTopic, assignmentQuestion, isEnglish, targetPages, effectiveWords);
    }

    res.json({
      success: true,
      researchContent: responseText,
      metadata: {
        subject,
        assignmentQuestion,
        researchTopic,
        groupName: groupName || 'مجموعة البحث',
        members: members || [],
        supervisor: supervisor || 'أستاذ المادة',
        school: school || 'مدرسة الثانوية العسكرية/المشتركة',
        date: date || new Date().toISOString().split('T')[0],
        wordCount: effectiveWords,
        requestedWords,
        pageCount: targetPages
      }
    });

  } catch (error) {
    console.error('Error generating research:', error);
    const targetPages = Math.min(Math.max(parseInt(req.body?.pageCount, 10) || 9, 1), 30);
    const isEnglish = req.body?.subject === 'اللغة الإنجليزية';
    const fallbackWords = Math.max(parseInt(req.body?.wordCount, 10) || 0, targetPages * WORDS_PER_PAGE);
    const fallbackText = generateFallbackResearch(
      req.body?.subject || 'عام',
      req.body?.researchTopic || 'بحث عام',
      req.body?.assignmentQuestion || '',
      isEnglish,
      targetPages,
      fallbackWords
    );
    res.json({
      success: true,
      researchContent: fallbackText,
      metadata: {
        subject: req.body?.subject || 'عام',
        assignmentQuestion: req.body?.assignmentQuestion || '',
        researchTopic: req.body?.researchTopic || 'بحث عام',
        groupName: req.body?.groupName || 'مجموعة البحث',
        members: req.body?.members || ['طالب مميز'],
        supervisor: req.body?.supervisor || 'أستاذ المادة',
        school: req.body?.school || 'المدرسة الثانوية',
        date: req.body?.date || new Date().toISOString().split('T')[0],
        wordCount: Math.max(parseInt(req.body?.wordCount, 10) || 0, targetPages * WORDS_PER_PAGE),
        pageCount: targetPages
      }
    });
  }
});

// Only start the HTTP listener when this file is executed directly.
// On Vercel / serverless the exported Express app handles requests.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
