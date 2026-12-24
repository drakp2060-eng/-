const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const PUBLIC_DIR = path.join(__dirname, 'public');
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
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(String(process.env.GEMINI_API_KEY || '').trim()),
    models: MODELS_TO_TRY
  });
});

// Current working Gemini models. The lite model is tried first because it
// answers quickly without long reasoning delays (important for Vercel's
// serverless time limit); full flash models handle fallback if needed.
const MODELS_TO_TRY = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash'
];

const WORDS_PER_PAGE = 380; // ~380 Arabic words per A4 page
const MAX_OUTPUT_TOKENS = 65536;

function getApiKey() {
  return String(process.env.GEMINI_API_KEY || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

let aiClient = null;
let aiClientKey = '';

function getAIClient() {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!aiClient || aiClientKey !== apiKey) {
    aiClient = new GoogleGenAI({ apiKey });
    aiClientKey = apiKey;
  }
  return aiClient;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Single wrapper around the Gemini SDK so every request uses the same
 * temperature and output token limit.
 */
async function callGemini(model, prompt, systemInstruction) {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.85,
      maxOutputTokens: MAX_OUTPUT_TOKENS
    }
  });
  return (response && response.text ? response.text : '').trim();
}

const RETRYABLE_API_PATTERN = /(429|rate.?limit|quota|resource_exhausted|unavailable|503|500|502|504|timeout|timed out|econn|fetch failed|socket|network)/i;
const NON_RETRYABLE_MODEL_PATTERN = /(404|not found|invalid model|unsupported model|400)/i;

async function callGeminiWithShortRetry(model, prompt, systemInstruction, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const text = await callGemini(model, prompt, systemInstruction);
      if (text) return text;
      lastError = new Error('Empty response from Gemini');
    } catch (err) {
      lastError = err;
      const message = String(err && err.message ? err.message : err);
      console.warn(`[${label}] ${model} attempt ${attempt} failed: ${message}`);
      if (attempt < 2 && RETRYABLE_API_PATTERN.test(message)) {
        await sleep(700);
        continue;
      }
      break;
    }
  }
  throw lastError || new Error(`Model ${model} failed`);
}

/**
 * Tries the primary model and then the fallback models. Every attempt gets a
 * short retry for transient/quota errors. Throws if all models fail so the
 * route can return a clear error instead of fake template content.
 */
async function generateWithFallback(prompt, systemInstruction, label) {
  let lastError = null;
  for (const model of MODELS_TO_TRY) {
    try {
      console.log(`[${label}] Trying model: ${model}`);
      const text = await callGeminiWithShortRetry(model, prompt, systemInstruction, label);
      if (text) {
        return { text, model };
      }
    } catch (err) {
      lastError = err;
      const message = String(err && err.message ? err.message : err);
      console.warn(`[${label}] Model ${model} failed: ${message}`);
      if (NON_RETRYABLE_MODEL_PATTERN.test(message)) {
        continue;
      }
    }
  }
  throw lastError || new Error('All Gemini models failed');
}

/* -------------------------------------------------------------------------- */
/*                     Subject-specific academic guidance                     */
/* -------------------------------------------------------------------------- */

function getSubjectGuidance(subject, isEnglish) {
  if (isEnglish) {
    return `SUBJECT-SPECIFIC REQUIREMENTS: Write fluent academic English suitable for an Egyptian second-year secondary student. Ground every section in accurate facts, dates, names, mechanisms, definitions, formulas, or literary/rhetorical terms that directly match the exact topic and assignment question. Use concrete Egyptian and international examples. Never write generic filler about studying hard, family support, or vague "importance" unless the assignment question itself is about those.`;
  }

  const s = String(subject || '');
  if (/برمجة|ذكاء\s*اصطناعي|حاسب|programming|artificial/i.test(s)) {
    return `إرشادات إلزامية لمادة البرمجة والذكاء الاصطناعي: يجب أن يتضمن البحث شرحاً تقنياً حقيقياً ومحدداً لا كلاماً عاماً. اشرح كيف تعمل الخوارزميات والنماذج فعلياً: الرؤية الحاسوبية (Computer Vision، مثل الشبكات العصبية الالتفافية CNN وخوارزميات كشف الأجسام YOLO وتتبع المركبات)، وتحليل السلاسل الزمنية والتنبؤ بالازدحام المروري (Traffic Prediction Models، مثل LSTM والانحدار الخطي والمتعدد ونماذج التعلم العميق المعتمدة على بيانات المستشعرات)، وإنترنت الأشياء وحساسات إنترنت الأشياء (IoT / IoT Sensors: حساسات الطرق والكاميرات والعدادات الذكية والحوسبة الطرفية)، وأنظمة النقل الذكي وإشارات المرور المتكيفة. اربط ذلك بمشروعات حقيقية في مصر مثل العاصمة الإدارية الجديدة ومدينة العلمين الجديدة والحي الحكومي وشبكات النقل الذكية بها، ووضح التحديات مثل جودة البيانات وزمن الاستجابة والخصوصية والأمن السيبراني وتكلفة البنية التحتية.`;
  }
  if (/تاريخ|وطنية/i.test(s)) {
    return `إرشادات إلزامية لمادة التاريخ والوطنية: التزم بتواريخ وأحداث وشخصيات تاريخية دقيقة وصحيحة. عند الحديث عن الحركة الوطنية المصرية استخدم معلومات موثقة مثل ثورة 1919م وزعامة سعد زغلول وحزب الوفد ولجنة ميلنر وتصريح 28 فبراير 1922م ودستور 1923م ومقتل السير لي ستاك 1924م، وثورة 23 يوليو 1952م وتأميم قناة السويس 1956م والعدوان الثلاثي وحرب أكتوبر 1973م ودستور 1971م، وثورتي 25 يناير 2011م و30 يونيو 2013م ودستور 2014م حسب صلة الموضوع. حلل الأسباب والنتائج والظروف السياسية والاجتماعية والاقتصادية، واذكر أسماء الشخصيات والأحزاب والمؤسسات والمعاهدات والمواد الدستورية ذات الصلة، وتجنب المعلومات المرسلة أو غير الدقيقة.`;
  }
  if (/لغة\s*عربية|عربي/i.test(s)) {
    return `إرشادات إلزامية لمادة اللغة العربية: قدّم تحليلاً بلاغياً ونحوياً وأدبياً حقيقياً ومتخصصاً. استخدم المصطلحات الصحيحة: التشبيه (البليغ والمرسل والمؤكد) وأركانه، والاستعارة (التصريحية والمكانية/المكنية)، والكناية والمجاز المرسل، والمحسنات البديعية مثل الجناس والطباق والمقابلة والسجع وحسن التقسيم، والصور البيانية والأساليب الإنشائية والخبرية، وأبواب النحو والإعراب. استشهد بأمثلة وأبيات ومقتطفات أدبية صحيحة ومنسوبة لأصحابها مثل المتنبي وأحمد شوقي وحافظ إبراهيم ومحمود درويش وطه حسين ونجيب محفوظ وأبيات من الشعر الجاهلي والأموي والعباسي والحديث، وحللها تحليلاً دقيقاً يوضح موضع الصورة وسر جمالها وأثرها في المعنى.`;
  }
  if (/فيزياء/i.test(s)) {
    return `إرشادات إلزامية لمادة الفيزياء: التزم بقوانين فيزيائية صحيحة ومعادلات ووحدات قياس وأمثلة رقمية واقعية. يمكن الاستعانة بما يناسب الموضوع مثل قانون فاراداي للحث الكهرومغناطيسي ومعادلات ماكسويل، وكفاءة الخلايا الشمسية وتأثير درجة الحرارة، وقانون القدرة في توربينات الرياح، وقانون أوم والقدرة الكهربائية، والمحولات ونقل الطاقة. اربط ذلك بمشروعات مصرية حقيقية مثل مجمع بنبان للطاقة الشمسية في أسوان ومزارع الرياح في الزعفرانة وجبل الزيت ومحطات الشبكة القومية للكهرباء، مع أرقام ونسب موثقة بقدر الإمكان وتجنب الأرقام المفترضة.`;
  }
  if (/رياضيات/i.test(s)) {
    return `إرشادات إلزامية لمادة الرياضيات: التزم بنظريات وقوانين رياضية صحيحة ومحددة، واعرض خطوات الاستنتاج والمعادلات ورموزها ووحدات القياس عند الاقتضاء. يمكن استخدام موضوعات مثل التفاضل والتكامل والنهايات والمشتقات والتكامل المحدد والهندسة التحليلية والفراغية والمتجهات والمصفوفات والإحصاء والاحتمالات والنمذجة الرياضية، مع أمثلة عددية محلولة وتطبيقات واقعية في الاقتصاد وتحليل البيانات والطاقة والهندسة.`;
  }
  if (/محاسبة/i.test(s)) {
    return `إرشادات إلزامية لمادة المحاسبة: التزم بالمفاهيم والمعايير المحاسبية الصحيحة مثل القيد المزدوج والمعادلة المحاسبية والميزانية العمومية وقائمة الدخل والتدفقات النقدية ومعايير المحاسبة المصرية وIFRS والرقابة الداخلية والمراجعة ونظم المعلومات المحاسبية الإلكترونية والفاتورة الإلكترونية ومنظومة الضرائب المصرية. استخدم أمثلة عملية بأرقام وقيود محاسبية توضيحية واضحة، وتجنب التعميمات غير الدقيقة.`;
  }
  return `إرشادات إلزامية للمادة: التزم بمفاهيم ومصطلحات وأمثلة متخصصة ودقيقة ترتبط مباشرة بموضوع البحث وسؤال التكاليف، واستخدم أسماء وتواريخ وأرقاماً وآليات محددة، وابتعد عن العبارات العامة والحشو.`;
}

/* -------------------------------------------------------------------------- */
/*                 Sanitization, validation & anti-repetition                 */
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

  cleaned = cleaned.replace(/^```(?:markdown|md|text|html)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();

  const paragraphs = cleaned.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  while (paragraphs.length > 0 && isMetaParagraph(paragraphs[0], isEnglish)) {
    paragraphs.shift();
  }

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

  const topLines = result.split('\n').map(l => l.trim());
  if (topLines.length > 1 && /^(?:#+\s*)?(?:مخطط البحث|خطة البحث|خطوات الكتابة|هيكل البحث|Research Outline|Research Plan|Writing Steps)\s*[:：]?$/i.test(topLines[0])) {
    result = topLines.slice(1).join('\n').trim().replace(/^```\s*|\s*```$/g, '');
  }

  return result.trim();
}

function countWords(text) {
  return String(text || '').replace(/[#*`>_\-]/g, ' ').split(/\s+/).filter(Boolean).length;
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
  if (listLines.length >= 4 && proseWords < 220) return true;
  if (proseWords < 80 && longProseLines.length === 0) return true;
  if (/(?:مخطط البحث|خطة البحث|خطوات الكتابة|خطوات إعداد البحث|هيكل البحث|Research Outline|Research Plan|Writing Steps|Table of Contents)/i.test(text) && proseWords < 300) return true;
  if (proseLines.length >= 5 && longProseLines.length === 0 && proseWords / proseLines.length < 10) return true;

  const metaCount = (text.match(/(?:سأقوم بكتابة|سنتناول في هذا البحث|فيما يلي مخطط|إليك مخطط|خطوات إعداد البحث|I will write|Here is an outline|I'll research|Writing steps|Let me outline)/gi) || []).length;
  if (metaCount >= 2 && proseWords < 300) return true;

  return false;
}

function looksLikeFinalProse(text, isEnglish, minWords) {
  if (!text) return false;
  if (looksLikeOutline(text, isEnglish)) return false;
  const proseWords = countProseWords(text);
  if (proseWords < minWords) return false;
  const hasNarrative = text
    .split(/\n+/)
    .some(line => {
      const l = line.trim();
      return l.split(/\s+/).filter(Boolean).length >= 30 && !/^([*\-•]|\d+[\.\)])\s+/.test(l);
    });
  return hasNarrative;
}

function parseOutline(outlineText, sectionCount, isEnglish) {
  const rawLines = String(outlineText || '').replace(/\r\n?/g, '\n').split('\n');
  const titles = [];

  for (const raw of rawLines) {
    let line = raw
      .replace(/^[\s>*\-•]+/, '')
      .replace(/^\d+[\.\)\-:]\s*/, '')
      .replace(/^#{1,6}\s*/, '')
      .trim();

    if (!line) continue;
    if (/^(?:sure|certainly|okay|of course|بالتأكيد|بالطبع|حسناً|إليك|فيما يلي|هذا هو|أدناه)\b/i.test(line)) continue;
    if (/^(?:write|do not write|اكتب|لا تكتب|ملاحظة|note)\b/i.test(line)) continue;
    line = line.replace(/[:：]+$/, '').trim();
    if (line.length < 3 || line.length > 220) continue;
    if (/^(?:outline|المخطط|الخطة|هيكل البحث|research outline|قائمة العناوين|قائمة الأقسام)\b/i.test(line) && line.split(/\s+/).length <= 6) continue;
    titles.push(line);
  }

  return titles.slice(0, sectionCount);
}

function dedupeParagraphs(text) {
  const paragraphs = String(text || '').split(/\n{2,}/);
  const seen = new Set();
  const kept = [];
  for (const paragraph of paragraphs) {
    const normalized = paragraph
      .replace(/^#+\s*/, '')
      .replace(/[*_`>#\-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (normalized.length > 80) {
      if (seen.has(normalized)) {
        console.warn('[Dedupe] Removed an exact duplicate paragraph from final output.');
        continue;
      }
      seen.add(normalized);
    }
    kept.push(paragraph);
  }
  return kept.join('\n\n');
}

/**
 * Ensures a section always starts with a clean, short Markdown heading from
 * the outline. Some fast model runs occasionally merge the first paragraph
 * into the heading line; in that case the merged text is preserved as prose.
 */
function normalizeSectionText(sectionText, sectionNo, sectionTitle) {
  let text = String(sectionText || '').trim();
  const firstNewline = text.indexOf('\n');
  const firstLine = (firstNewline === -1 ? text : text.slice(0, firstNewline)).trim();
  const remainder = firstNewline === -1 ? '' : text.slice(firstNewline + 1).trim();
  let body = remainder;

  if (/^#{1,4}\s/.test(firstLine)) {
    let headingContent = firstLine
      .replace(/^#{1,4}\s*/, '')
      .replace(new RegExp('^' + sectionNo + '[.)\\-:]?\\s*'), '')
      .trim();

    if (headingContent.startsWith(sectionTitle)) {
      const trailing = headingContent.slice(sectionTitle.length).trim();
      if (trailing) body = `${trailing}\n\n${body}`.trim();
    } else {
      const words = headingContent.split(/\s+/).filter(Boolean).length;
      const looksMerged = /[.!؟?]\s+\S/.test(headingContent) || headingContent.length > 180 || words > 24;
      if (looksMerged) {
        body = `${headingContent}\n\n${body}`.trim();
      }
    }
  } else {
    body = text;
  }

  return `### ${sectionNo}. ${sectionTitle}${body ? `\n\n${body}` : ''}`;
}

const AR_RETRY_STRICT_SUFFIX = `\n\nتنبيه إلزامي: ردّك السابق لم يكن نصاً بحثياً نهائياً صالحاً (كان مخططاً أو خطوات أو تعليقاً ميتا أو قصيراً جداً). يُمنع تماماً كتابة أي مخطط أو خطة أو خطوات أو تعليقات عن طريقة الكتابة. اكتب الآن نص القسم النهائي فقط: عنوان Markdown واحد بصيغة "### " ثم فقرات سردية كاملة ومتصلة ومفصلة تلبي الطول المطلوب. ابدأ مباشرة بالمحتوى ولا تذكر أي شيء عن المخطط.`;

const EN_RETRY_STRICT_SUFFIX = `\n\nMANDATORY CORRECTION: Your previous response was NOT valid final research prose (it was an outline, steps, meta-commentary, or far too short). Do NOT write any outline, plan, writing steps, or explanation of how you will write. Output ONLY the final section now: one Markdown "### " heading followed by complete, detailed narrative paragraphs meeting the requested length. Start directly with the content and never mention any outline.`;

const AR_OUTLINE_STRICT_SUFFIX = `\n\nتنبيه: يجب أن يكون الرد قائمة عناوين محددة فقط، سطر واحد لكل عنوان، بعدد مطابق تماماً للمطلوب، ودون أي مقدمات أو شروح أو نص بحثي.`;

const EN_OUTLINE_STRICT_SUFFIX = `\n\nMANDATORY: Return ONLY the exact requested number of specific section titles, one per line, with no introduction, explanation, or research prose.`;

/* -------------------------------------------------------------------------- */
/*                              Prompt builders                               */
/* -------------------------------------------------------------------------- */

function buildSystemInstruction(isEnglish) {
  if (isEnglish) {
    return `You are a smart, articulate second-year secondary student in Egypt and the sole author of a complete academic research paper in English.
YOUR ROLE: Act directly as the student author. Output ONLY the final, polished, ready-to-submit research prose. Never act as an assistant, planner, or tutor.

STRICT CONTENT RULES (MANDATORY):
- NEVER write a plan, outline, table of contents, list of steps, bulleted checklist, or instructions on how to conduct research. Do not write phrases such as "Research plan", "Outline", "Steps", "First I will...", "In this paper we will cover...", "Below is the research", "Here is the essay", or any meta-commentary about the writing process.
- Start immediately with the actual research content. Do not announce what you are about to write.
- Write full, continuous narrative paragraphs only; never use bullet-point lists in the body (only the numbered References list at the very end).
- Every section must contain specific, accurate, topic-relevant facts, mechanisms, dates, names, numbers, real-world examples, and deep analysis. Never use generic filler about studying hard, family support, or vague importance unless the topic itself is about those.
- Strictly avoid repetition: do not repeat ideas, examples, facts, sentences, or paragraphs from other sections or within the same section.
- Never invent fake references. Cite only real, verifiable books, studies, official reports, or websites that directly match the subject and topic.
- Write at the target length in full prose, with cohesive paragraphs and varied sentence lengths.
- Zero AI clichés (never use "In conclusion", "It is important to note", "In today's fast-paced world", "plays a vital role", "delve into", "tapestry").
- Tone: clear, natural, academic English suitable for an Egyptian second-year secondary student.`;
  }

  return `أنت طالب متفوق وذكي في الصف الثاني الثانوي في مصر، وأنت المؤلف الوحيد لبحث أكاديمي مدرسي كامل باللغة العربية الفصحى المعاصرة.
دورك: اكتب مباشرة بصفتك الطالب مؤلف البحث. أخرج فقط النص البحثي النهائي الجاهز للتسليم. لا تتحدث أبداً كمساعد أو مخطط أو معلم.

قواعد المحتوى الإلزامية:
- يُمنع منعاً باتاً كتابة أي مخطط للبحث، أو خطة عمل، أو فهرس، أو خطوات للكتابة، أو قائمة إجراءات، أو تعليمات عن كيفية إعداد البحث. يُمنع كتابة عبارات مثل: "مخطط البحث"، "خطة البحث"، "خطوات الكتابة"، "سأقوم بكتابة"، "سنتناول في هذا البحث"، "فيما يلي البحث"، "إليك البحث"، "أولاً سنبدأ"، أو أي تعليق وصفي أو ميتا عن عملية الكتابة.
- ابدأ مباشرة بالمحتوى البحثي الفعلي دون مقدمة عن نيتك أو إعلان عما ستفعله.
- اكتب فقرات سردية متصلة فقط؛ يُمنع استخدام القوائم النقطية في صلب المحتوى (يُسمح فقط بقائمة المصادر والمراجع المرقمة في النهاية).
- ضمّن كل قسم معلومات محددة ودقيقة ترتبط مباشرة بموضوع البحث وسؤال التكاليف: أسماء، تواريخ، أرقام، آليات، تعريفات، أمثلة مصرية وعالمية، وتحليلاً عميقاً. يُمنع الحشو العام والعبارات الإنشائية عن الاجتهاد أو الأسرة أو التعليم العام إلا إذا كان سؤال التكاليف نفسه يتعلق بذلك.
- يُمنع التكرار: لا تكرر أي فكرة أو مثال أو حقيقة أو جملة أو فقرة داخل القسم أو بين الأقسام المختلفة.
- لا تختلق مراجع وهمية؛ استخدم فقط مصادر حقيقية موثقة وذات صلة مباشرة بالمادة والموضوع.
- التزم بالطول المطلوب كتابةً كاملة، ونوّع أطوال الجمل مع ترابط الفقرات.
- يُمنع استخدام العبارات الروبوتية المستهلكة مثل: "مما لا شك فيه"، "في الختام"، "تُعد هذه الظاهرة"، "في عصرنا الحالي"، "يلعب دوراً حيوياً"، "مما لا ريب فيه"، "لا شك أن"، "ومن الجدير بالذكر".
- النبرة: لغة عربية فصحى معاصرة مناسبة لطالب مصري في الصف الثاني الثانوي، أكاديمية وعميقة لكنها طبيعية ومقروءة.`;
}

function buildOutlinePrompt(isEnglish, subject, researchTopic, assignmentQuestion, sectionCount, effectiveWords, subjectGuide) {
  if (isEnglish) {
    return `INTERNAL PLANNING ONLY — this list is never shown to the reader and is not part of the final paper.
Create a detailed, non-repetitive outline for an academic research paper for a second-year secondary student in Egypt.
Subject: ${subject}
Research Topic: ${researchTopic}
Main Assignment Question: ${assignmentQuestion}
${subjectGuide}
Total length needed: about ${effectiveWords} words across ${sectionCount} sections.

Return ONLY a numbered list of exactly ${sectionCount} section titles, one per line, with no introduction or explanation.
Rules for the titles:
- Every title must be specific to "${researchTopic}" and directly serve the assignment question; no generic titles.
- Each section must cover a clearly different angle/subtopic (e.g., mechanisms, historical context, technical analysis, Egyptian case studies, challenges, ethics, future prospects), so no two sections overlap.
- The first section is an engaging introduction; the middle sections are analytical chapters with specific subtopics; the final section is the conclusion/results and ends with references.
- Include concrete technical, historical, or literary concepts within relevant titles where appropriate.
Do not write any actual research prose in this step.`;
  }

  return `تخطيط داخلي فقط للمعالجة الخلفية — هذه القائمة لن تظهر للقارئ ولن تدخل في البحث النهائي.
أنشئ مخططاً تفصيلياً غير مكرر لبحث أكاديمي مدرسي لطالب في الصف الثاني الثانوي في مصر.
المادة: ${subject}
موضوع البحث: ${researchTopic}
سؤال التكاليف: ${assignmentQuestion}
${subjectGuide}
الحجم المطلوب: حوالي ${effectiveWords} كلمة موزعة على ${sectionCount} أقسام.

أعد فقط قائمة مرقمة تحتوي على ${sectionCount} عنواناً للقسم، كل عنوان في سطر مستقل دون أي مقدمات أو شروح.
شروط العناوين:
- كل عنوان محدد ومرتبط مباشرة بموضوع "${researchTopic}" ويخدم سؤال التكاليف؛ يُمنع تكرار العناوين العامة.
- كل قسم يتناول زاوية فرعية مختلفة تماماً عن غيره (مثل الآليات التقنية، السياق التاريخي، التحليل العلمي، نماذج وتطبيقات مصرية، التحديات، الأخلاقيات، الآفاق المستقبلية) حتى لا يتكرر المحتوى بين الأقسام.
- القسم الأول مقدمة مشوقة، والأقسام الوسطى فصول تحليلية بعناوين فرعية محددة، والقسم الأخير خاتمة ونتائج تنتهي بالمصادر والمراجع.
- أدرج المفاهيم الدقيقة المناسبة للمادة (خوارزميات/تواريخ/مصطلحات بلاغية/قوانين) في صلب العناوين عند الاقتضاء.
لا تكتب أي نص بحثي فعلي في هذه الخطوة.`;
}

function buildSectionPrompt({
  isEnglish,
  subject,
  researchTopic,
  assignmentQuestion,
  subjectGuide,
  outlineList,
  sectionNo,
  sectionCount,
  sectionTitle,
  targetSectionWords,
  isLastSection
}) {
  if (isEnglish) {
    return `You are the student author writing section ${sectionNo} of ${sectionCount} of a complete high-school research paper for second-year secondary students in Egypt.
Subject: ${subject}
Research Topic: ${researchTopic}
Main Assignment Question: ${assignmentQuestion}
${subjectGuide}

INTERNAL section plan (private backend context — NEVER print, repeat, quote, or refer to this list):
${outlineList}

YOUR TASK: Write ONLY the ACTUAL, FINAL, READY-TO-SUBMIT research prose for section ${sectionNo}, titled "${sectionTitle}".

Strict anti-repetition rules:
- All other sections are being written simultaneously. Do NOT repeat any idea, fact, number, example, sentence, or reference that belongs to another section.
- Focus exclusively on the specific angle of your section title; do not drift into the topics of other titles above.
- Every paragraph must add new, specific information (a name, date, mechanism, definition, number, Egyptian or international example) directly tied to "${researchTopic}".
- Never write generic filler about studying hard, family support, or vague importance unless the assignment question itself is about those.

Output rules:
- Output ONLY the final section text. Start with the Markdown heading "### ${sectionNo}. ${sectionTitle}" and then immediately write full narrative paragraphs.
- Length: ${targetSectionWords}-${targetSectionWords + 70} words of rich, continuous, detailed prose (at least 4 full paragraphs).
- ABSOLUTELY FORBIDDEN: outlines, plans, table of contents, bullet points, numbered steps, writing instructions, meta-commentary such as "Here is section...", "In this section I will...", or any reference to an outline. Do not announce what you will write; just write it.
- Use accurate, specific facts and concrete Egyptian or international examples. Never invent citations.
- If this is the introduction, hook the reader and present the assignment question. If this is a middle analytical section, analyze causes/effects/mechanisms with accurate examples. If this is the conclusion, answer the assignment question with thoughtful takeaways without repeating earlier wording.${isLastSection ? ' End the section with a numbered "### References and Sources" list of 5-7 real, verifiable, topic-relevant sources.' : ' Do NOT include a references list in this section; references belong only in the final section.'}
- Natural human-like student writing with varied sentence lengths and zero AI clichés. Never stop early.`;
  }

  return `أنت الطالب المؤلف الذي يكتب القسم رقم ${sectionNo} من إجمالي ${sectionCount} أقسام لبحث أكاديمي مدرسي كامل لطالب في الصف الثاني الثانوي في مصر.
المادة: ${subject}
موضوع البحث: ${researchTopic}
سؤال التكاليف: ${assignmentQuestion}
${subjectGuide}

مخطط الأقسام الداخلي (سياق خلفي خاص فقط لمعرفة موضوعات الأقسام الأخرى؛ يُمنع منعاً باتاً طباعته أو تكراره أو الاقتباس منه أو الإشارة إليه):
${outlineList}

مهمتك: اكتب النص البحثي الفعلي النهائي الجاهز للتسليم للقسم رقم ${sectionNo} بعنوان "${sectionTitle}" فقط.

قواعد منع التكرار الصارمة:
- جميع الأقسام الأخرى تُكتب الآن بالتوازي. لا تكرر أي فكرة أو حقيقة أو رقم أو مثال أو جملة أو مرجع يخص أي قسم آخر.
- اكتفِ بالزاوية المحددة لعنوان قسمك فقط، ولا تتوسع في موضوعات العناوين الأخرى المذكورة في المخطط الداخلي.
- كل فقرة يجب أن تضيف معلومة محددة جديدة (اسم، تاريخ، رقم، آلية، تعريف، مثال مصري أو عالمي) مرتبطة مباشرة بموضوع "${researchTopic}".
- يُمنع الحشو العام والكلام عن الاجتهاد أو الأسرة أو "أهمية التعليم" إلا إذا كان سؤال التكاليف نفسه يدور حول ذلك.

قواعد الإخراج:
- أخرج نص القسم النهائي فقط. ابدأ بعنوان Markdown بالصيغة "### ${sectionNo}. ${sectionTitle}" ثم اكتب فقرات سردية كاملة مباشرة.
- الطول المطلوب: من ${targetSectionWords} إلى ${targetSectionWords + 70} كلمة من النثر الغني المفصل (أربع فقرات كاملة على الأقل).
- يُمنع منعاً باتاً: كتابة أي مخطط، أو خطة موضوع، أو فهرس، أو قوائم نقطية، أو خطوات مرقمة، أو تعليمات كتابة، أو أي تعليق ميتا مثل "إليك القسم..." أو "في هذا القسم سأكتب..." أو "دعني أكتب..." أو أي إشارة إلى المخطط. لا تعلن عما ستفعله؛ اكتب المحتوى مباشرة.
- ضمّن حقائق ومعلومات دقيقة ومحددة، وأسماء وتواريخ وأرقاماً وآليات، وأمثلة ملموسة من مصر أو العالم. لا تختلق مراجع وهمية.
- إذا كان هذا القسم مقدمة فاجذب القارئ واطرح سؤال التكاليف. وإذا كان قسماً تحليلياً وسيطاً فحلل الآليات والأسباب والنتائج بأمثلة دقيقة. وإذا كان خاتمة فلخّص الإجابة عن سؤال التكاليف وقدّم خلاصات فكرية مقنعة دون إعادة صياغة ما سبق حرفياً.${isLastSection ? ' واختم القسم بقائمة "### المصادر والمراجع" المرقمة وتضم من 5 إلى 7 مصادر حقيقية موثقة وذات صلة مباشرة بالموضوع والمادة.' : ' لا تضف قائمة مصادر أو مراجع في هذا القسم؛ فالمصادر تُكتب في القسم الأخير فقط.'}
- اكتب بأسلوب طالب بشري طبيعي، ونوّع أطوال الجمل، وتجنب العبارات الروبوتية المستهلكة تماماً. لا تتوقف مبكراً.`;
}

function buildSingleShotPrompt({ isEnglish, subject, researchTopic, assignmentQuestion, subjectGuide, effectiveWords, targetPages }) {
  if (isEnglish) {
    return `Write the COMPLETE, FINAL, READY-TO-SUBMIT high-school research paper for second-year secondary students in Egypt. You are the student author. Output only the finished research prose, never a plan or outline.
Subject: ${subject}
Main Assignment Question: ${assignmentQuestion}
Research Topic / Title: ${researchTopic}
Target Word Count: ${effectiveWords} words
Target Page Count: ${targetPages} pages
${subjectGuide}

MANDATORY RULES:
- NEVER output an outline, plan, table of contents, bulleted steps, list of topics, instructions, or meta-commentary. Start directly with the paper's actual content.
- Write full, continuous narrative paragraphs with accurate, specific facts, mechanisms, dates, names, numbers, and concrete examples from Egypt or the world relevant to "${researchTopic}".
- Strictly avoid repeating ideas, examples, sentences, or paragraphs between sections.
- Never use generic filler about studying hard, family support, or vague importance unless the assignment question itself is about those.
- Do not stop early, do not summarize instead of writing, and do not write placeholders.
- Organize the finished paper as: Introduction, Main Analytical Sections with clear subheadings, Practical Examples / Applications, Conclusion & Key Takeaways, References (numbered list of 5-7 real, verifiable, topic-relevant sources). Do not invent citations.
- Natural human-like student writing with varied sentence lengths and zero AI clichés.`;
  }

  return `اكتب البحث المدرسي الكامل النهائي الجاهز للتسليم لطلاب الصف الثاني الثانوي في مصر. أنت الطالب المؤلف. أخرج فقط النص البحثي النهائي، ولا تكتب أبداً مخططاً أو خطة.
المادة الدراسية: ${subject}
سؤال التكاليف الرئيسي: ${assignmentQuestion}
عنوان موضوع البحث: ${researchTopic}
عدد الكلمات المستهدف: ${effectiveWords} كلمة
عدد الصفحات المستهدف: ${targetPages} صفحات
${subjectGuide}

قواعد إلزامية:
- يُمنع منعاً باتاً إخراج مخطط للبحث، أو خطة، أو فهرس، أو خطوات مرقمة، أو قائمة موضوعات، أو تعليمات، أو أي تعليقات ميتا. ابدأ مباشرة بالمحتوى الفعلي للبحث.
- اكتب فقرات سردية كاملة تتضمن حقائق ومعلومات دقيقة ومحددة (أسماء، تواريخ، أرقام، آليات، تعريفات) وأمثلة ملموسة من مصر أو العالم مرتبطة مباشرة بموضوع "${researchTopic}" وسؤال التكاليف.
- يُمنع التكرار: لا تكرر أي فكرة أو مثال أو جملة أو فقرة داخل البحث، وكل قسم يجب أن يضيف معلومات جديدة.
- يُمنع الحشو العام والكلام عن الاجتهاد أو الأسرة أو التعليم العام إلا إذا كان سؤال التكاليف نفسه يدور حول ذلك.
- لا تتوقف مبكراً، ولا تختصر بدلاً من الكتابة، ولا تضع عبارات مكان المحتوى.
- نظّم البحث النهائي في: مقدمة البحث، عناصر وموضوع البحث (بعناوين فرعية واضحة ومختلفة)، تطبيقات وأمثلة واقعية، الخاتمة والنتائج، ثم "### المصادر والمراجع" (قائمة مرقمة من 5 إلى 7 مصادر حقيقية موثقة وذات صلة مباشرة بالموضوع والمادة). لا تختلق مراجع وهمية.
- أسلوب طالب بشري طبيعي، ونوّع أطوال الجمل، وتجنب العبارات الروبوتية المستهلكة تماماً.`;
}

/* -------------------------------------------------------------------------- */
/*                                Main route                                  */
/* -------------------------------------------------------------------------- */

app.post('/api/generate-research', async (req, res) => {
  try {
    const {
      subject,
      assignmentQuestion: rawAssignmentQuestion,
      researchTopic,
      groupName,
      members,
      supervisor,
      school,
      wordCount,
      pageCount,
      date
    } = req.body || {};

    const assignmentQuestion = String(rawAssignmentQuestion || '').trim();

    if (!subject || !researchTopic) {
      return res.status(400).json({
        success: false,
        error: 'المادة الدراسية وموضوع البحث مطلوبان.'
      });
    }

    if (!getApiKey()) {
      return res.status(500).json({
        success: false,
        error: 'مفتاح Gemini API غير موجود على الخادم. يرجى إعداد المتغير GEMINI_API_KEY في إعدادات البيئة ثم إعادة المحاولة.'
      });
    }

    const isEnglish = subject === 'اللغة الإنجليزية';
    const targetPages = Math.min(Math.max(parseInt(pageCount, 10) || 9, 1), 30);
    const requestedWords = Math.max(parseInt(wordCount, 10) || 0, 0);
    const effectiveWords = Math.max(requestedWords, targetPages * WORDS_PER_PAGE);
    const isLongRequest = targetPages > 3 || effectiveWords > 1000;
    const subjectGuide = getSubjectGuidance(subject, isEnglish);
    const systemInstruction = buildSystemInstruction(isEnglish);

    let responseText = '';

    if (isLongRequest) {
      // Fewer, slightly longer sections keep parallel calls fast and reduce the
      // chance of hitting per-minute API rate limits on serverless.
      const requestedSectionCount = Math.min(
        Math.max(Math.ceil(effectiveWords / 800), 3),
        16
      );

      console.log(
        `Long-form request: ${targetPages} pages, ~${effectiveWords} words, ` +
        `~${requestedSectionCount} sections`
      );

      const outlinePrompt = buildOutlinePrompt(
        isEnglish,
        subject,
        researchTopic,
        assignmentQuestion || (isEnglish ? 'General research question' : 'سؤال بحثي عام'),
        requestedSectionCount,
        effectiveWords,
        subjectGuide
      );

      let outlineTitles = [];
      try {
        const outlineResult = await generateWithFallback(outlinePrompt, systemInstruction, 'Outline');
        outlineTitles = parseOutline(outlineResult.text, requestedSectionCount, isEnglish);

        if (outlineTitles.length < requestedSectionCount) {
          console.warn(`[Outline] Expected ${requestedSectionCount} titles, got ${outlineTitles.length}; retrying once with strict instruction.`);
          const retryPrompt = outlinePrompt + (isEnglish ? EN_OUTLINE_STRICT_SUFFIX : AR_OUTLINE_STRICT_SUFFIX);
          const retryResult = await generateWithFallback(retryPrompt, systemInstruction, 'Outline-Retry');
          const retryTitles = parseOutline(retryResult.text, requestedSectionCount, isEnglish);
          if (retryTitles.length > outlineTitles.length) {
            outlineTitles = retryTitles;
          }
        }
      } catch (outlineError) {
        console.warn('[Outline] Failed for all models:', outlineError.message);
      }

      if (outlineTitles.length >= 2) {
        const sectionCount = outlineTitles.length;
        console.log(`[Outline] Titles: ${outlineTitles.map((t, i) => `${i + 1}. ${t}`).join(' | ')}`);
        const wordsPerSection = Math.min(
          900,
          Math.max(400, Math.round(effectiveWords / sectionCount))
        );
        const outlineList = outlineTitles.map((t, i) => `${i + 1}. ${t}`).join('\n');

        console.log(`[Sections] Generating ${sectionCount} sections in parallel (~${wordsPerSection} words/section)...`);

        const sectionResults = await Promise.all(
          outlineTitles.map(async (sectionTitle, i) => {
            const sectionNo = i + 1;
            const isLastSection = i === sectionCount - 1;
            const targetSectionWords = Math.min(900, Math.max(400, wordsPerSection));
            const minSectionProseWords = Math.min(
              260,
              Math.max(160, Math.round(targetSectionWords * 0.4))
            );

            const sectionPrompt = buildSectionPrompt({
              isEnglish,
              subject,
              researchTopic,
              assignmentQuestion: assignmentQuestion || (isEnglish ? 'General research question' : 'سؤال بحثي عام'),
              subjectGuide,
              outlineList,
              sectionNo,
              sectionCount,
              sectionTitle,
              targetSectionWords,
              isLastSection
            });

            let rawText;
            try {
              rawText = (await generateWithFallback(sectionPrompt, systemInstruction, `Section ${sectionNo}/${sectionCount}`)).text;
            } catch (err) {
              throw new Error(`تعذر توليد القسم ${sectionNo} من خدمة Gemini: ${err.message}`);
            }

            let sectionText = sanitizeModelOutput(rawText, isEnglish);

            if (!looksLikeFinalProse(sectionText, isEnglish, minSectionProseWords)) {
              console.warn(`[Section ${sectionNo}] Invalid/outline/short output; retrying once with strict prose instruction.`);
              const retryRaw = (await generateWithFallback(
                sectionPrompt + (isEnglish ? EN_RETRY_STRICT_SUFFIX : AR_RETRY_STRICT_SUFFIX),
                systemInstruction,
                `Section ${sectionNo}-Retry`
              )).text;
              sectionText = sanitizeModelOutput(retryRaw, isEnglish);

              if (!looksLikeFinalProse(sectionText, isEnglish, minSectionProseWords)) {
                throw new Error(`لم يُرجع نموذج Gemini نصاً بحثياً صالحاً للقسم ${sectionNo} بعد إعادة المحاولة.`);
              }
            }

            sectionText = normalizeSectionText(sectionText, sectionNo, sectionTitle);
            return sectionText.trim();
          })
        );

        responseText = sectionResults.join('\n\n');
      } else {
        console.warn(`[Outline] Only ${outlineTitles.length} usable title(s); trying single-shot Gemini generation.`);
      }
    }

    /* ---------------------------------------------------------------------- */
    /*  Single-shot Gemini call (short papers, or if outline failed)          */
    /* ---------------------------------------------------------------------- */
    if (!responseText) {
      const prompt = buildSingleShotPrompt({
        isEnglish,
        subject,
        researchTopic,
        assignmentQuestion: assignmentQuestion || (isEnglish ? 'General research question' : 'سؤال بحثي عام'),
        subjectGuide,
        effectiveWords,
        targetPages
      });

      const minSingleProseWords = Math.min(
        1200,
        Math.max(400, Math.round(effectiveWords * 0.5))
      );

      const firstRaw = (await generateWithFallback(prompt, systemInstruction, 'SingleShot')).text;
      let cleaned = sanitizeModelOutput(firstRaw, isEnglish);

      if (!looksLikeFinalProse(cleaned, isEnglish, minSingleProseWords)) {
        console.warn('[SingleShot] Invalid/outline/short output; retrying once with strict prose instruction.');
        const retryRaw = (await generateWithFallback(
          prompt + (isEnglish ? EN_RETRY_STRICT_SUFFIX : AR_RETRY_STRICT_SUFFIX),
          systemInstruction,
          'SingleShot-Retry'
        )).text;
        cleaned = sanitizeModelOutput(retryRaw, isEnglish);
      }

      if (!looksLikeFinalProse(cleaned, isEnglish, minSingleProseWords)) {
        return res.status(503).json({
          success: false,
          error: 'لم تُرجع خدمة Gemini نصاً بحثياً كاملاً وصالحاً لهذا البحث. يرجى إعادة المحاولة أو تقليل عدد الصفحات قليلاً.'
        });
      }

      responseText = dedupeParagraphs(cleaned);
    }

    if (!responseText || looksLikeOutline(responseText, isEnglish)) {
      return res.status(503).json({
        success: false,
        error: 'تعذر الحصول على نص بحثي نهائي صالح من خدمة Gemini. يرجى المحاولة مرة أخرى.'
      });
    }

    // A paper is only complete with an authentic, topic-relevant references
    // list. Accept any explicit references heading (even if the model used a
    // shorter title), otherwise request one and fail clearly if unavailable.
    const hasReferences = /(?:^|\n)#{1,4}\s*[^\n]*(?:المصادر|المراجع|References|Sources|Bibliography)[^\n]*(?:\n|$)/i.test(responseText);
    if (!hasReferences) {
      console.warn('[References] Final output had no references section; requesting authentic references from Gemini.');
      const refsPrompt = isEnglish
        ? `Return ONLY a numbered Markdown list under the heading "### References and Sources" containing 5-7 real, verifiable, topic-relevant sources (books, official reports, academic studies, or reliable websites) for this exact research paper. Never invent citations.\nSubject: ${subject}\nResearch Topic: ${researchTopic}\nAssignment Question: ${assignmentQuestion || 'General research question'}`
        : `أعد فقط قائمة مرقمة تحت عنوان "### المصادر والمراجع" تضم من 5 إلى 7 مصادر حقيقية وموثقة وذات صلة مباشرة بهذا البحث (كتب، تقارير رسمية، دراسات أكاديمية، أو مواقع موثوقة). لا تختلق أي مرجع وهمي.\nالمادة: ${subject}\nموضوع البحث: ${researchTopic}\nسؤال التكاليف: ${assignmentQuestion || 'سؤال بحثي عام'}`;
      let refsText = '';
      try {
        const refsRaw = (await generateWithFallback(refsPrompt, systemInstruction, 'References')).text;
        refsText = sanitizeModelOutput(refsRaw, isEnglish);
      } catch (refsError) {
        console.warn('[References] Could not generate a separate references list:', refsError.message);
      }

      if (!refsText) {
        return res.status(503).json({
          success: false,
          error: 'تعذر توليد قائمة مصادر ومراجع موثقة لهذا البحث حالياً. يرجى إعادة المحاولة لاحقاً.'
        });
      }

      responseText = responseText.trim() + '\n\n' + refsText.trim();
    }

    responseText = dedupeParagraphs(responseText);

    return res.json({
      success: true,
      researchContent: responseText,
      metadata: {
        subject,
        assignmentQuestion,
        researchTopic,
        groupName: groupName || 'مجموعة البحث',
        members: Array.isArray(members) ? members : [],
        supervisor: supervisor || 'أستاذ المادة',
        school: school || 'مدرسة النور الثانوية بنين',
        date: date || new Date().toISOString().split('T')[0],
        wordCount: effectiveWords,
        requestedWords,
        pageCount: targetPages
      }
    });
  } catch (error) {
    console.error('Error generating research:', error);

    const message = String(error && error.message ? error.message : error);
    if (message === 'GEMINI_API_KEY_MISSING') {
      return res.status(500).json({
        success: false,
        error: 'مفتاح Gemini API غير موجود على الخادم. يرجى إعداد المتغير GEMINI_API_KEY ثم إعادة المحاولة.'
      });
    }

    if (/(?:API_KEY_INVALID|API key not valid|invalid api key|PERMISSION_DENIED|UNAUTHENTICATED)/i.test(message)) {
      return res.status(500).json({
        success: false,
        error: 'مفتاح Gemini API غير صالح أو غير مفعّل. يرجى التحقق من قيمة GEMINI_API_KEY ثم إعادة المحاولة.'
      });
    }

    const isSectionOrModelFailure = /(?:Gemini|model|api key|quota|429|rate|unavailable|fetch failed|ECONN|timeout|تعذر توليد|لم يُرجع)/i.test(message);
    return res.status(503).json({
      success: false,
      error: isSectionOrModelFailure
        ? 'تعذر الاتصال بخدمة Gemini لتوليد البحث حالياً (قد يكون بسبب تجاوز حد الطلبات أو تعطل مؤقت في الخدمة أو عدم توفر النماذج). يرجى الانتظار دقيقة وإعادة المحاولة. لم يتم استخدام أي محتوى احتياطي ثابت.'
        : 'حدث خطأ غير متوقع أثناء توليد البحث. يرجى المحاولة مرة أخرى.'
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
