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

      setTimeout(async () => {
        progressBox.style.display = 'none';
        formCard.style.display = 'none';
        resultContainer.style.display = 'block';
        await renderResearchPaper(data.metadata, data.researchContent);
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
/*          Measured A4 pagination: full pages + accurate page numbers        */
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
        text: headingMatch[2].trim()
      });
      continue;
    }

    paraLines.push(trimmed);
  }
  flushParagraph();
  return blocks;
}

function renderInlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function createParagraphNode(text) {
  const p = document.createElement('p');
  p.innerHTML = renderInlineMarkdown(text).replace(/\n/g, '<br>');
  return p;
}

function createBlockElement(block) {
  if (block.type === 'heading') {
    const tag = block.level <= 3 ? 'h2' : 'h3';
    const heading = document.createElement(tag);
    if (block.level <= 2) heading.className = 'page-main-heading';
    heading.innerHTML = renderInlineMarkdown(block.text);
    return heading;
  }

  const lines = block.text.split('\n').map(l => l.trim()).filter(Boolean);
  const isList = lines.length > 0 && lines.every(l => /^(\d+[\.\)\-:]|[-*•])\s+/.test(l));

  if (isList) {
    const isOrdered = /^(\d+[\.\)\-:])/.test(lines[0]);
    const list = document.createElement(isOrdered ? 'ol' : 'ul');
    list.className = 'page-list';
    lines.forEach(line => {
      const li = document.createElement('li');
      li.innerHTML = renderInlineMarkdown(line.replace(/^(\d+[\.\)\-:]|[-*•])\s+/, ''));
      list.appendChild(li);
    });
    return list;
  }

  return createParagraphNode(block.text);
}

function createBodyPageShell(meta) {
  const page = document.createElement('div');
  page.className = 'pdf-page research-section-page';
  page.innerHTML = `
    <div class="research-page-header">
      <span>بحث مادة ${escapeHtml(meta.subject)} — الصف الثاني الثانوي</span>
      <span>${escapeHtml(meta.researchTopic)}</span>
    </div>
    <div class="research-page-content"></div>
    <div class="research-page-footer">
      <span class="page-number-label">صفحة 1 من 1</span>
    </div>
  `;
  return page;
}

function normalizeSchoolName(school) {
  return String(school || 'مدرسة الثانوية بنين')
    .replace(/(الثانوية)(?:\s+الثانوية)+/g, 'الثانوية')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Renders the paper as a dedicated cover page plus natural continuous body
 * pages. Every body page is measured against the real A4 content box, so
 * paragraphs flow to fill pages instead of forcing awkward page breaks, and
 * the printed PDF has exactly as many physical pages as the footers report.
 */
async function renderResearchPaper(meta, content) {
  const paperPreview = document.getElementById('paperPreview');
  const targetPages = Math.min(Math.max(parseInt(meta.pageCount, 10) || 9, 1), 30);
  const members = Array.isArray(meta.members) ? meta.members : [];
  const schoolName = normalizeSchoolName(meta.school);

  // Wait for the self-hosted Cairo font before measuring, otherwise a later
  // font swap could reflow lines and overflow the measured A4 pages.
  if (document.fonts && document.fonts.load) {
    try {
      const sampleText = 'س ABC abc 123';
      await Promise.race([
        Promise.all([
          document.fonts.load('400 16px Cairo', sampleText),
          document.fonts.load('600 16px Cairo', sampleText),
          document.fonts.load('700 16px Cairo', sampleText),
          document.fonts.load('900 16px Cairo', sampleText)
        ]).then(() => document.fonts.ready),
        new Promise(resolve => setTimeout(resolve, 4000))
      ]);
    } catch (_) {
      // Ignore font loading failures and continue with fallback fonts.
    }
  }

  const membersHtml = members
    .map((m, idx) => `<li>${idx + 1}. ${escapeHtml(m)}</li>`)
    .join('');

  paperPreview.innerHTML = '';

  // Page 1: Official Cover Page (dedicated page, clean break after it)
  const cover = document.createElement('div');
  cover.className = 'pdf-page cover-page';
  cover.setAttribute('data-page-number', '1');
  cover.innerHTML = `
    <div class="cover-header">
      <h3>جمهورية مصر العربية</h3>
      <h3>وزارة التربية والتعليم والتعليم الفني</h3>
      <h2>${escapeHtml(schoolName)}</h2>
    </div>

    <div class="cover-body">
      <div class="cover-subject-badge">مادة: ${escapeHtml(meta.subject)}</div>
      <div class="cover-title">${escapeHtml(meta.researchTopic)}</div>
      <div class="cover-subtitle">سؤال التكاليف: ${escapeHtml(meta.assignmentQuestion || '')}</div>
    </div>

    <div class="cover-footer-box">
      <div class="cover-info-grid">
        <div class="cover-info-item">
          <strong>اسم المجموعة:</strong> ${escapeHtml(meta.groupName || 'مجموعة البحث')}
        </div>
        <div class="cover-info-item">
          <strong>المشرف (أستاذ المادة):</strong> ${escapeHtml(meta.supervisor || 'أستاذ المادة')}
        </div>
        <div class="cover-info-item" style="grid-column: span 2;">
          <strong>أعضاء المجموعة (${members.length} طلاب):</strong>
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
  `;
  paperPreview.appendChild(cover);

  const blocks = parseContentBlocks(content);
  const pages = [];
  let currentContent = null;
  let lineHeightCache = null;

  function createPage() {
    const page = createBodyPageShell(meta);
    paperPreview.appendChild(page);
    pages.push(page);
    currentContent = page.querySelector('.research-page-content');
    return page;
  }

  function fits() {
    return currentContent.scrollHeight <= currentContent.clientHeight + 1;
  }

  // Content height actually used by children. (clientHeight - scrollHeight is
  // always zero when content fits, because scrollHeight includes the box.)
  function getContentUsedHeight() {
    const contentRect = currentContent.getBoundingClientRect();
    let maxBottom = 0;
    for (const child of currentContent.children) {
      const rect = child.getBoundingClientRect();
      const marginBottom = parseFloat(getComputedStyle(child).marginBottom) || 0;
      const bottom = rect.bottom - contentRect.top + marginBottom;
      if (bottom > maxBottom) maxBottom = bottom;
    }
    return maxBottom;
  }

  function getParagraphLineHeight() {
    if (lineHeightCache) return lineHeightCache;
    const probe = document.createElement('p');
    probe.style.visibility = 'hidden';
    probe.style.margin = '0';
    probe.textContent = 'س';
    currentContent.appendChild(probe);
    const lh = parseFloat(getComputedStyle(probe).lineHeight) || 20;
    currentContent.removeChild(probe);
    lineHeightCache = lh;
    return lh;
  }

  function maxWordsThatFit(words) {
    let low = 1;
    let high = words.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const node = createParagraphNode(words.slice(0, mid).join(' '));
      currentContent.appendChild(node);
      const ok = fits();
      currentContent.removeChild(node);
      if (ok) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return best;
  }

  function placeHeading(block, hasFollowingBlock) {
    const node = createBlockElement(block);
    const hadContent = currentContent.children.length > 0;
    currentContent.appendChild(node);

    if (!fits()) {
      currentContent.removeChild(node);
      if (hadContent) {
        createPage();
        currentContent.appendChild(node);
        return;
      }
      currentContent.appendChild(node);
    }

    // Never leave a heading orphaned at the bottom of a page: keep it only
    // when at least two lines of following prose can fit beneath it.
    if (hasFollowingBlock && currentContent.children.length > 1) {
      const remaining = currentContent.clientHeight - getContentUsedHeight();
      if (remaining < getParagraphLineHeight() * 2.6) {
        currentContent.removeChild(node);
        createPage();
        currentContent.appendChild(node);
      }
    }
  }

  function placeParagraph(block) {
    // First try the paragraph exactly as written.
    const fullNode = createParagraphNode(block.text);
    currentContent.appendChild(fullNode);
    if (fits()) return;
    currentContent.removeChild(fullNode);

    const words = block.text.split(/\s+/).filter(Boolean);
    let remainingWords = words;

    while (remainingWords.length > 0) {
      // Try the remaining text on the current page.
      const candidate = createParagraphNode(remainingWords.join(' '));
      currentContent.appendChild(candidate);
      if (fits()) return;
      currentContent.removeChild(candidate);

      const lineHeight = getParagraphLineHeight();
      const remainingSpace = currentContent.clientHeight - getContentUsedHeight();
      const pageHasContent = currentContent.children.length > 0;

      // If less than about two lines remain, start the paragraph on a fresh page.
      if (pageHasContent && remainingSpace < lineHeight * 1.8) {
        createPage();
        continue;
      }

      let fitCount = maxWordsThatFit(remainingWords);
      if (fitCount <= 0) {
        if (!pageHasContent) {
          // Safety: always make progress even with an unusually tall line.
          currentContent.appendChild(createParagraphNode(remainingWords[0]));
          remainingWords = remainingWords.slice(1);
          if (remainingWords.length > 0) createPage();
          continue;
        }
        createPage();
        continue;
      }

      // Avoid leaving a one-line widow fragment alone on the following page.
      const MIN_WIDOW_WORDS = 18;
      const tailCount = remainingWords.length - fitCount;
      if (tailCount > 0 && tailCount < MIN_WIDOW_WORDS && fitCount > MIN_WIDOW_WORDS) {
        fitCount = remainingWords.length - MIN_WIDOW_WORDS;
      }

      currentContent.appendChild(createParagraphNode(remainingWords.slice(0, fitCount).join(' ')));
      remainingWords = remainingWords.slice(fitCount);
      if (remainingWords.length > 0) createPage();
    }
  }

  function placeList(block) {
    const lines = block.text.split('\n').map(l => l.trim()).filter(Boolean);
    const items = lines.map(line => line.replace(/^(\d+[\.\)\-:]|[-*•])\s+/, ''));
    const isOrdered = /^(\d+[\.\)\-:])/.test(lines[0] || '');
    const startNumber = isOrdered ? (parseInt(lines[0], 10) || 1) : 1;
    let idx = 0;

    while (idx < items.length) {
      const list = document.createElement(isOrdered ? 'ol' : 'ul');
      list.className = 'page-list';
      if (isOrdered && startNumber + idx > 1) {
        list.setAttribute('start', String(startNumber + idx));
      }
      currentContent.appendChild(list);

      while (idx < items.length) {
        const li = document.createElement('li');
        li.innerHTML = renderInlineMarkdown(items[idx]);
        list.appendChild(li);

        if (fits()) {
          idx++;
          continue;
        }

        list.removeChild(li);
        if (list.children.length === 0) {
          if (currentContent.children.length > 1) {
            list.remove();
            createPage();
            break;
          }
          // Empty page and one item is taller than the page box.
          list.appendChild(li);
          idx++;
          if (idx < items.length) createPage();
          break;
        }

        // Keep the items that fit and continue the list on a new page.
        createPage();
        break;
      }

      if (list.isConnected && list.children.length === 0) list.remove();
    }
  }

  createPage();

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.type === 'heading') {
      placeHeading(block, i < blocks.length - 1);
    } else if (block.type === 'paragraph') {
      const lines = block.text.split('\n').map(l => l.trim()).filter(Boolean);
      const isList = lines.length > 0 && lines.every(l => /^(\d+[\.\)\-:]|[-*•])\s+/.test(l));
      if (isList) {
        placeList(block);
      } else {
        placeParagraph(block);
      }
    } else {
      currentContent.appendChild(createBlockElement(block));
      if (!fits()) createPage();
    }
  }

  // If the content was empty, make sure there is still one body page.
  if (pages.length === 0) createPage();

  // Safety: never keep a completely empty body page (which would print blank).
  for (let i = pages.length - 1; i >= 0 && pages.length > 1; i--) {
    const contentBox = pages[i].querySelector('.research-page-content');
    if (contentBox && contentBox.children.length === 0) {
      pages[i].remove();
      pages.splice(i, 1);
    }
  }

  const totalPages = pages.length + 1;
  const coverNumber = cover.querySelector('.cover-page-number');
  if (coverNumber) coverNumber.textContent = `صفحة 1 من ${totalPages}`;

  pages.forEach((page, idx) => {
    const pageNum = idx + 2;
    page.setAttribute('data-page-number', String(pageNum));
    const label = page.querySelector('.page-number-label');
    if (label) label.textContent = `صفحة ${pageNum} من ${totalPages}`;
  });

  paperPreview.setAttribute('data-total-pages', String(totalPages));
}
