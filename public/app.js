// Default Assignment Questions for each subject
const defaultAssignmentQuestions = {
  "اللغة العربية": "دور البلاغة والنحو في إحياء التراث الأدبي المعاصر وتوظيفه في الكتابة الإبداعية الحديثة.",
  "التاريخ والوطنية": "تأثير ثورة 1919 والحركات الوطنية المصرية على تشكيل الهوية السياسية والاجتماعية لمصر الحديثة.",
  "البرمجة والذكاء الاصطناعي": "دور خوارزميات التعلم الآلي والذكاء الاصطناعي في حل المشكلات المرورية والبيئية في المدن الذكية بمصر.",
  "الرياضيات": "تطبيقات الهندسة الفراغية وحساب التفاضل والتكامل في النمذجة الاقتصادية وتحليل البيانات البيئية.",
  "الفيزياء": "تطبيقات الكهرومغناطيسية ومصادر الطاقة المتجددة (الشمسية وطاقة الرياح) في مشروعات التنمية المستدامة في مصر.",
  "اللغة الإنجليزية": "The Impact of Artificial Intelligence on Future Career Paths and Education Systems in the 21st Century.",
  "المحاسبة": "دور نظم المعلومات المحاسبية الإلكترونية في تعزيز الرقابة المالية واتخاذ القرار بالشركات الصغيرة والمتوسطة."
};

// Default Research Topics for each subject
const defaultTopics = {
  "اللغة العربية": "بلاغة الكلمة وسحر البيان في الأدب العربي المعاصر",
  "التاريخ والوطنية": "جذور الحركة الوطنية المصرية في القرن العشرين",
  "البرمجة والذكاء الاصطناعي": "الذكاء الاصطناعي ومستقبل المدن الذكية في مصر",
  "الرياضيات": "تطبيقات الرياضيات الحديثة في تحليل البيانات واقتصاد المعرفة",
  "الفيزياء": "الطاقة النظيفة والمتجددة في رؤية مصر 2030",
  "اللغة الإنجليزية": "Artificial Intelligence and Future Education in the 21st Century",
  "المحاسبة": "أهمية نظم الرقابة المالية والتحول الرقمي المحاسبي"
};

document.addEventListener('DOMContentLoaded', () => {
  // Set default start date to today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('startDateInput').value = today;

  // Theme Toggle
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeToggleText = document.getElementById('themeToggleText');
  const body = document.body;

  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = body.getAttribute('data-theme');
    if (currentTheme === 'light') {
      body.setAttribute('data-theme', 'dark');
      themeToggleText.textContent = 'الوضع النهاري';
      themeToggleBtn.querySelector('i').className = 'fa-solid fa-sun';
    } else {
      body.setAttribute('data-theme', 'light');
      themeToggleText.textContent = 'الوضع الليلي';
      themeToggleBtn.querySelector('i').className = 'fa-solid fa-moon';
    }
  });

  // Subject change auto-suggestion
  const subjectSelect = document.getElementById('subjectSelect');
  const assignmentQuestionInput = document.getElementById('assignmentQuestion');
  const researchTopicInput = document.getElementById('researchTopic');

  subjectSelect.addEventListener('change', (e) => {
    const subj = e.target.value;
    if (subj && defaultAssignmentQuestions[subj]) {
      assignmentQuestionInput.value = defaultAssignmentQuestions[subj];
      researchTopicInput.value = defaultTopics[subj] || '';
    }
  });

  // Form submission
  const researchForm = document.getElementById('researchForm');
  const formCard = document.getElementById('formCard');
  const progressBox = document.getElementById('progressBox');
  const progressBarFill = document.getElementById('progressBarFill');
  const progressStatusText = document.getElementById('progressStatusText');
  const resultContainer = document.getElementById('resultContainer');
  const paperPreview = document.getElementById('paperPreview');
  const generateBtn = document.getElementById('generateBtn');

  researchForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Validate page count
    const pageCount = parseInt(document.getElementById('pageCountInput').value, 10);
    if (pageCount < 1 || pageCount > 30) {
      alert('عدد الصفحات يجب أن يكون بين 1 و 30 صفحة كحد أقصى.');
      return;
    }

    const subject = subjectSelect.value;
    const assignmentQuestion = assignmentQuestionInput.value;
    const researchTopic = researchTopicInput.value;
    const groupName = document.getElementById('groupName').value;
    const supervisor = document.getElementById('supervisorInput').value;
    const school = document.getElementById('schoolInput').value;
    const startDate = document.getElementById('startDateInput').value;
    const wordCount = document.getElementById('wordCountSelect').value;

    const memberInputs = document.querySelectorAll('.memberNameInput');
    const members = Array.from(memberInputs).map(input => input.value.trim()).filter(Boolean);

    if (members.length === 0) {
      alert('يرجى إدخال اسم طالب واحد على الأقل في المجموعة.');
      return;
    }

    // Show progress tracker
    progressBox.style.display = 'block';
    generateBtn.disabled = true;
    progressBarFill.style.width = '10%';
    progressStatusText.textContent = 'جاري تحليل موضوع البحث وتجهيز هيكل الأقسام المتعددة...';

    // Simulate progress steps while waiting for API
    setTimeout(() => {
      progressBarFill.style.width = '35%';
      progressStatusText.textContent = `جاري توليد محتوى مفصل للأقسام (${pageCount} صفحات مستهدفة)...`;
    }, 2000);

    setTimeout(() => {
      progressBarFill.style.width = '70%';
      progressStatusText.textContent = 'جاري صياغة التحليلات والأمثلة بأسلوب بشري طبيعي...';
    }, 5000);

    try {
      const response = await fetch('/api/generate-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          assignmentQuestion,
          researchTopic,
          groupName,
          members,
          supervisor,
          school,
          date: startDate,
          wordCount,
          pageCount
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'فشل توليد البحث.');
      }

      progressBarFill.style.width = '100%';
      progressStatusText.textContent = 'تم إعداد وإنجاز البحث بالكامل!';

      setTimeout(() => {
        progressBox.style.display = 'none';
        formCard.style.display = 'none';
        renderResearchPaper(data.metadata, data.researchContent);
        resultContainer.style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 800);

    } catch (err) {
      console.error(err);
      alert('حدث خطأ: ' + err.message);
      progressBox.style.display = 'none';
      generateBtn.disabled = false;
    }
  });

  // Edit again button
  document.getElementById('editAgainBtn').addEventListener('click', () => {
    resultContainer.style.display = 'none';
    formCard.style.display = 'block';
    generateBtn.disabled = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Download PDF / Print button
  document.getElementById('downloadPdfBtn').addEventListener('click', () => {
    window.print();
  });
});

// Helper functions for members
window.addMember = function() {
  const container = document.getElementById('membersContainer');
  const row = document.createElement('div');
  row.className = 'member-row';
  row.innerHTML = `
    <input type="text" placeholder="اسم الطالب الرباعي" class="memberNameInput" required>
    <button type="button" class="remove-member-btn" onclick="removeMember(this)"><i class="fa-solid fa-trash"></i></button>
  `;
  container.appendChild(row);
};

window.removeMember = function(btn) {
  const container = document.getElementById('membersContainer');
  if (container.querySelectorAll('.member-row').length > 1) {
    btn.parentElement.remove();
  } else {
    alert('يجب أن تحتوي المجموعة على طالب واحد على الأقل.');
  }
};

/* -------------------------------------------------------------------------- */
/*     Pagination helpers: split markdown into blocks and fit exact pages     */
/* -------------------------------------------------------------------------- */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseContentBlocks(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paraLines = [];

  const flushParagraph = () => {
    if (paraLines.length === 0) return;
    const text = paraLines.join('\n').trim();
    if (text) {
      blocks.push({
        type: 'paragraph',
        text,
        words: text.split(/\s+/).filter(Boolean).length
      });
    }
    paraLines = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
        words: headingMatch[2].trim().split(/\s+/).filter(Boolean).length
      });
      continue;
    }

    paraLines.push(trimmed);
  }
  flushParagraph();
  return blocks;
}

function splitParagraphBlock(block, ratio = 0.5) {
  const words = block.text.split(/\s+/).filter(Boolean);
  if (words.length < 40) return null;
  const cut = Math.max(20, Math.min(words.length - 20, Math.round(words.length * ratio)));
  return [
    { type: 'paragraph', text: words.slice(0, cut).join(' '), words: cut },
    { type: 'paragraph', text: words.slice(cut).join(' '), words: words.length - cut }
  ];
}

/**
 * Distribute blocks across exactly `targetPages` pages.
 * Keeps headings attached to the paragraph that follows them.
 */
function paginateBlocks(blocks, targetPages) {
  const pages = Math.max(parseInt(targetPages, 10) || 1, 1);
  if (blocks.length === 0) {
    return Array.from({ length: pages }, () => []);
  }

  const totalWords = blocks.reduce((sum, b) => sum + (b.words || 0), 0) || 1;
  const wordsPerPage = (totalWords / pages) * 1.12;

  const result = [[]];
  let currentWords = 0;
  let currentHasParagraph = false;

  for (const block of blocks) {
    const isHeading = block.type === 'heading';
    const isFirstPage = result.length === 1;
    const canBreak = currentHasParagraph && !isHeading && result.length < pages;
    const wouldOverflow = currentWords + block.words > wordsPerPage;

    // Avoid breaking right after a lone heading (keep heading with its content)
    if (canBreak && wouldOverflow && !(result[result.length - 1].length === 1 && result[result.length - 1][0].type === 'heading')) {
      result.push([]);
      currentWords = 0;
      currentHasParagraph = false;
    }

    result[result.length - 1].push(block);
    currentWords += block.words || 0;
    if (!isHeading) currentHasParagraph = true;
  }

  // If we have too many pages, merge trailing pages into the previous one
  while (result.length > pages) {
    const last = result.pop();
    result[result.length - 1].push(...last);
  }

  // If we have too few pages, split the fullest page that still has splittable content
  let safety = 0;
  while (result.length < pages && safety < pages * 20) {
    safety++;
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < result.length; i++) {
      const score = result[i].reduce((s, b) => s + (b.words || 0), 0);
      if (result[i].length > 1 && score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx === -1 || bestScore < 60) break;

    const page = result[bestIdx];

    // Prefer splitting at a heading boundary
    let splitAt = -1;
    for (let i = Math.floor(page.length / 2); i < page.length; i++) {
      if (page[i].type === 'heading' && i > 0) {
        splitAt = i;
        break;
      }
    }
    for (let i = Math.floor(page.length / 2) - 1; i >= 1; i--) {
      if (splitAt === -1 && page[i].type === 'heading') {
        splitAt = i;
        break;
      }
    }

    if (splitAt > 0 && splitAt < page.length) {
      const moved = page.splice(splitAt);
      result.splice(bestIdx + 1, 0, moved);
      continue;
    }

    // Otherwise split the longest paragraph in half
    let longestIdx = -1;
    let longestLen = 0;
    page.forEach((b, i) => {
      if (b.type === 'paragraph' && b.words > longestLen) {
        longestLen = b.words;
        longestIdx = i;
      }
    });

    if (longestIdx !== -1 && longestLen >= 40) {
      const halves = splitParagraphBlock(page[longestIdx], 0.5);
      if (halves) {
        page.splice(longestIdx, 1, halves[0]);
        result.splice(bestIdx + 1, 0, [halves[1], ...page.splice(longestIdx)]);
        continue;
      }
    }
    break;
  }

  // Final fallback: pad with empty pages if content was too short to split
  while (result.length < pages) {
    result.push([]);
  }

  return result;
}

function renderInlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function renderBlock(block) {
  if (block.type === 'heading') {
    const tag = block.level <= 1 ? 'h2' : (block.level <= 3 ? 'h2' : 'h3');
    const cls = block.level <= 2 ? ' class="page-main-heading"' : '';
    return `<${tag}${cls}>${renderInlineMarkdown(block.text)}</${tag}>`;
  }

  const lines = block.text.split('\n').map(l => l.trim()).filter(Boolean);
  const isList = lines.length > 0 && lines.every(l => /^(\d+[\.\)\-:]|[-*•])\s+/.test(l));

  if (isList) {
    const isOrdered = /^(\d+[\.\)\-:])/.test(lines[0]);
    const tag = isOrdered ? 'ol' : 'ul';
    const items = lines
      .map(l => l.replace(/^(\d+[\.\)\-:]|[-*•])\s+/, ''))
      .map(l => `<li>${renderInlineMarkdown(l)}</li>`)
      .join('');
    return `<${tag} class="page-list">${items}</${tag}>`;
  }

  return `<p>${renderInlineMarkdown(block.text).replace(/\n/g, '<br>')}</p>`;
}

// Render research paper into Cover Page (Page 1) + exact requested pages (2..N)
function renderResearchPaper(meta, content) {
  const membersHtml = meta.members.map((m, idx) => `<li>${idx + 1}. ${escapeHtml(m)}</li>`).join('');
  const targetPages = Math.min(Math.max(parseInt(meta.pageCount, 10) || 9, 1), 30);
  const totalBodyPages = Math.max(targetPages - 1, 1);

  const allBlocks = parseContentBlocks(content);
  const bodyPages = paginateBlocks(allBlocks, totalBodyPages);

  let pagesHtml = '';

  // Page 1: Official Cover Page
  pagesHtml += `
    <div class="cover-page" data-page-number="1">
      <div class="cover-header">
        <h3>جمهورية مصر العربية</h3>
        <h3>وزارة التربية والتعليم والتعليم الفني</h3>
        <h2>${escapeHtml(meta.school)}</h2>
      </div>

      <div class="cover-body">
        <div class="cover-subject-badge">مادة: ${escapeHtml(meta.subject)}</div>
        <div class="cover-title">${escapeHtml(meta.researchTopic)}</div>
        <div class="cover-subtitle">سؤال التكاليف: ${escapeHtml(meta.assignmentQuestion)}</div>
      </div>

      <div class="cover-footer-box">
        <div class="cover-info-grid">
          <div class="cover-info-item">
            <strong>اسم المجموعة:</strong> ${escapeHtml(meta.groupName)}
          </div>
          <div class="cover-info-item">
            <strong>المشرف (أستاذ المادة):</strong> ${escapeHtml(meta.supervisor)}
          </div>
          <div class="cover-info-item" style="grid-column: span 2;">
            <strong>أعضاء المجموعة (${meta.members.length} طلاب):</strong>
            <ul style="list-style-type: none; padding-right: 0; margin-top: 0.25rem;">
              ${membersHtml}
            </ul>
          </div>
          <div class="cover-info-item" style="grid-column: span 2; border-top: 1px solid #E5E7EB; padding-top: 0.5rem; margin-top: 0.5rem;">
            <strong>تاريخ بدء المشروع:</strong> ${escapeHtml(meta.date)} | <strong>الصف الدراسي:</strong> الثاني الثانوي (الثانوية العامة المصرية)
          </div>
        </div>
      </div>

      <div class="cover-page-number">صفحة 1 من ${targetPages}</div>
    </div>
  `;

  // Pages 2..N: body pages with header + footer page numbers
  bodyPages.forEach((blocks, idx) => {
    const pageNum = idx + 2;
    const contentHtml = blocks.map(renderBlock).join('\n');
    const isEmpty = !contentHtml.trim();

    pagesHtml += `
      <div class="research-section-page" data-page-number="${pageNum}">
        <div class="research-page-header">
          <span>بحث مادة ${escapeHtml(meta.subject)} — الصف الثاني الثانوي</span>
          <span>${escapeHtml(meta.researchTopic)}</span>
        </div>
        <div class="research-page-content">
          ${isEmpty ? `<p>${pageNum === 2 ? 'يرجى إعادة توليد البحث للحصول على محتوى أكثر تفصيلاً.' : 'تكملة البحث.'}</p>` : contentHtml}
        </div>
        <div class="research-page-footer">
          <span>صفحة ${pageNum} من ${targetPages}</span>
        </div>
      </div>
    `;
  });

  document.getElementById('paperPreview').innerHTML = pagesHtml;
}
