/**
 * Aplicación Interactiva — El Gran Libro SQL FED 2026-2027
 * 100% Offline (Vanilla ES6, cero dependencias externas)
 */
(function () {
  const RAW = window.FED_SQL_RAW || {};
  const PED = (window.FED_PEDAGOGIA && window.FED_PEDAGOGIA.indicadores) || {};
  const GLOSARIO = (window.FED_PEDAGOGIA && window.FED_PEDAGOGIA.glosarioSql) || [];

  const STORAGE_DONE = 'fed2027_libro_estudiados_v1';
  const STORAGE_THEME = 'fed2027_libro_tema_v1';

  let currentCode = 'SI-02.02';
  let currentFilter = 'all';
  let searchQuery = '';
  let viewMode = 'split'; // split | book | code
  let codeFontSize = 13;
  let searchHits = [];
  let searchHitIdx = -1;
  let studiedMap = {};

  try {
    studiedMap = JSON.parse(localStorage.getItem(STORAGE_DONE) || '{}');
  } catch (e) {
    studiedMap = {};
  }

  const orderedCodes = Object.keys(PED).sort((a, b) => (PED[a].orden || 99) - (PED[b].orden || 99));
  if (!RAW[currentCode] && orderedCodes.length) {
    currentCode = orderedCodes[0];
  }

  // ================= ESCAPE & RESALTADOR SINTÁCTICO T-SQL =================
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const KW_REGEX = /\b(use|go|if|is|not|null|drop|table|create|select|distinct|into|from|with|nolock|where|and|or|in|between|inner|left|right|outer|apply|join|on|group|by|having|order|asc|desc|union|all|insert|delete|declare|set|while|begin|end|as|case|when|then|else|print|over|partition|top)\b/gi;
  const FN_REGEX = /\b(object_id|convert|try_convert|cast|try_cast|dateadd|datediff|year|month|day|iif|isnull|coalesce|row_number|sum|min|max|count|len|substring|left|right|concat|ltrim|rtrim)\b/gi;

  function highlightSqlLine(rawLine, inBlockComment) {
    let line = rawLine;
    let nextBlock = inBlockComment;

    if (inBlockComment) {
      const closeIdx = line.indexOf('*/');
      if (closeIdx === -1) {
        return { html: `<span class="tok-cmt">${escHtml(line)}</span>`, inBlock: true };
      }
      const before = escHtml(line.slice(0, closeIdx + 2));
      const rest = highlightSqlLine(line.slice(closeIdx + 2), false);
      return { html: `<span class="tok-cmt">${before}</span>` + rest.html, inBlock: rest.inBlock };
    }

    const openIdx = line.indexOf('/*');
    const dashIdx = line.indexOf('--');

    if (openIdx !== -1 && (dashIdx === -1 || openIdx < dashIdx)) {
      const before = tokenizeCodePart(line.slice(0, openIdx));
      const closeIdx = line.indexOf('*/', openIdx + 2);
      if (closeIdx === -1) {
        return {
          html: before + `<span class="tok-cmt">${escHtml(line.slice(openIdx))}</span>`,
          inBlock: true
        };
      }
      const mid = `<span class="tok-cmt">${escHtml(line.slice(openIdx, closeIdx + 2))}</span>`;
      const after = highlightSqlLine(line.slice(closeIdx + 2), false);
      return { html: before + mid + after.html, inBlock: after.inBlock };
    }

    if (dashIdx !== -1) {
      const codePart = tokenizeCodePart(line.slice(0, dashIdx));
      const cmtPart = `<span class="tok-cmt">${escHtml(line.slice(dashIdx))}</span>`;
      return { html: codePart + cmtPart, inBlock: false };
    }

    return { html: tokenizeCodePart(line), inBlock: nextBlock };
  }

  function tokenizeCodePart(part) {
    // Extraer literales 'string' primero para no colorear palabras dentro de comillas
    const strings = [];
    const safe = part.replace(/'[^']*'/g, (m) => {
      strings.push(m);
      return `___STR${strings.length - 1}___`;
    });

    let h = escHtml(safe);
    h = h.replace(/(#[A-Za-z0-9_ñÑáéíóúÁÉÍÓÚ]+)/g, '<span class="tok-tmp">$1</span>');
    h = h.replace(FN_REGEX, '<span class="tok-fn">$1</span>');
    h = h.replace(KW_REGEX, '<span class="tok-kw">$1</span>');
    h = h.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');

    h = h.replace(/___STR(\d+)___/g, (_, idx) => {
      return `<span class="tok-str">${escHtml(strings[Number(idx)])}</span>`;
    });

    return h;
  }

  // ================= RENDER SIDEBAR =================
  function renderSidebar() {
    const listEl = document.getElementById('chapterList');
    const q = searchQuery.trim().toLowerCase();
    let html = '';

    orderedCodes.forEach((code) => {
      const p = PED[code];
      const r = RAW[code] || { lineCount: 0, sizeKb: 0 };

      if (currentFilter === 'nuevos' && p.estado2027 !== 'NUEVO 2027') return;
      if (currentFilter !== 'all' && currentFilter !== 'nuevos' && p.familia !== currentFilter) return;

      if (q) {
        const hay = [
          code, p.tituloCorto, p.tituloOficial, p.compromiso, p.exCodigo || '',
          ...(p.codigosHis || []).map((c) => c.codigo + ' ' + c.descripcion)
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return;
      }

      let badgeHtml = '';
      if (p.estado2027 === 'NUEVO 2027') badgeHtml = '<span class="tag tag-new">NUEVO</span>';
      else if (p.estado2027 === 'RENUMERADO') badgeHtml = `<span class="tag tag-renum">Ex ${escHtml(p.exCodigo)}</span>`;
      else if (p.estado2027 === 'REFACTOR 2027') badgeHtml = '<span class="tag tag-ref">REFACTOR</span>';
      else badgeHtml = '<span class="tag tag-upd">2027</span>';

      const doneBadge = studiedMap[code] ? '<span class="tag tag-done" title="Capítulo estudiado">✓</span>' : '';

      html += `
        <div class="chapter-item ${code === currentCode ? 'active' : ''}" data-code="${code}" data-color="${p.color}">
          <div class="ch-top">
            <span class="ch-code">${escHtml(code)}</span>
            <div class="ch-badges">${badgeHtml}${doneBadge}</div>
          </div>
          <div class="ch-title">${escHtml(p.tituloCorto)}</div>
          <div class="ch-meta">
            <span>${escHtml(p.dificultad.split('·')[1] || p.dificultad)}</span>
            <span>${r.lineCount} lín. · ${r.sizeKb} KB</span>
          </div>
        </div>
      `;
    });

    listEl.innerHTML = html || '<div style="padding:18px;font-size:12.5px;color:var(--text-muted);text-align:center;">No se encontraron scripts con ese filtro.</div>';

    listEl.querySelectorAll('.chapter-item').forEach((el) => {
      el.addEventListener('click', () => {
        currentCode = el.getAttribute('data-code');
        renderAll();
      });
    });

    updateProgress();
  }

  function updateProgress() {
    const doneCount = orderedCodes.filter((c) => !!studiedMap[c]).length;
    const total = orderedCodes.length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    document.getElementById('progressText').textContent = `${doneCount} de ${total} scripts estudiados (${pct}%)`;
    document.getElementById('progressFill').style.width = `${pct}%`;
  }

  // ================= RENDER LIBRO (PANEL IZQUIERDO) =================
  function renderBookPane() {
    const p = PED[currentCode];
    const r = RAW[currentCode] || { fileName: '', lineCount: 0, sizeKb: 0, landmarks: [] };
    const pane = document.getElementById('bookPane');
    if (!p) return;

    const isDone = !!studiedMap[currentCode];
    const findLine = (lmKey) => {
      const found = (r.landmarks || []).find((x) => x.key === lmKey);
      return found ? found.line : 1;
    };

    const tlHtml = (p.lineaTiempo || []).map((t) => `
      <div class="tl-node" data-c="${escHtml(t.color)}">
        <div class="tl-step">${escHtml(t.etiqueta)}</div>
        <div class="tl-win">${escHtml(t.ventana)}</div>
        <div class="tl-det">${escHtml(t.detalle)}</div>
      </div>
    `).join('');

    const stepsHtml = (p.pasosLibro || []).map((s, idx) => {
      const targetLine = findLine(s.landmarkKey);
      const temps = (s.tablasTemp || []).map((tb) => `<span class="temp-pill">${escHtml(tb)}</span>`).join('');
      return `
        <div class="step-card">
          <div class="step-header">
            <div class="step-num-title">
              <span class="step-badge">${idx + 1}</span>
              <span>${escHtml(s.titulo)}</span>
            </div>
            <button type="button" class="btn-jump" data-jump-line="${targetLine}">
              🔍 Ver en línea ${targetLine}
            </button>
          </div>
          <p class="step-desc">${escHtml(s.queHace)}</p>
          <div class="sql-secret">
            <strong>💡 Secreto del Profesor de Base de Datos:</strong> ${escHtml(s.secretoSql)}
          </div>
          <div class="temp-pills">${temps}</div>
        </div>
      `;
    }).join('');

    const hisRows = (p.codigosHis || []).map((c) => `
      <tr>
        <td><span class="code-chip">${escHtml(c.codigo)}</span></td>
        <td><strong>${escHtml(c.tipo)}</strong></td>
        <td><code>${escHtml(c.lab)}</code></td>
        <td>${escHtml(c.rol)}</td>
        <td>${escHtml(c.descripcion)}</td>
      </tr>
    `).join('');

    const audits = (p.alertasAuditor || []).map((a) => `<li>⚠️ ${escHtml(a)}</li>`).join('');

    // Navegación Anterior / Siguiente capítulo
    const curIdx = orderedCodes.indexOf(currentCode);
    const prevCode = curIdx > 0 ? orderedCodes[curIdx - 1] : null;
    const nextCode = curIdx < orderedCodes.length - 1 ? orderedCodes[curIdx + 1] : null;

    pane.innerHTML = `
      <div class="hero-card">
        <div class="hero-eyebrow">
          <span class="hero-compromiso">${escHtml(p.compromiso)}</span>
          <button type="button" id="btnToggleDone" class="btn-mastered ${isDone ? 'done' : ''}">
            ${isDone ? '✓ Capítulo Dominado' : '☆ Marcar como Estudiado'}
          </button>
        </div>
        <h1 class="hero-title">${escHtml(p.codigo)} — ${escHtml(p.tituloCorto)}</h1>
        <p class="hero-official">${escHtml(p.tituloOficial)}</p>
        <div class="hero-stats">
          <span class="stat-chip">📌 Estado: <strong>${escHtml(p.estado2027)}${p.exCodigo && p.exCodigo !== p.codigo ? ' (Antes ' + escHtml(p.exCodigo) + ')' : ''}</strong></span>
          <span class="stat-chip">🧠 Complejidad: <strong>${escHtml(p.dificultad)}</strong></span>
          <span class="stat-chip">📄 Archivo: <strong>${r.lineCount} líneas (${r.sizeKb} KB)</strong></span>
          <span class="stat-chip">🗄️ Fuentes: <strong>${escHtml((p.fuentes || []).join(' + '))}</strong></span>
        </div>
      </div>

      <div class="prof-box">
        <div class="prof-avatar">👨‍🏫</div>
        <div>
          <div class="prof-label">Explicación Magistral (En Cristiano)</div>
          <p class="prof-text">${escHtml(p.analogiaProfesor)}</p>
        </div>
      </div>

      <div class="section-card">
        <div class="section-title">⚖️ Arquitectura Matemática del Indicador</div>
        <div class="formula-grid">
          <div class="formula-box den">
            <div class="f-head" style="color:var(--cyan);">1. ¿Quiénes entran al Denominador?</div>
            <div class="f-body">${escHtml(p.formulaVisual.denominador)}</div>
          </div>
          <div class="formula-box num">
            <div class="f-head" style="color:var(--emerald);">2. ¿Quiénes suman al Numerador?</div>
            <div class="f-body">${escHtml(p.formulaVisual.numerador)}</div>
          </div>
          <div class="formula-box corte">
            <div class="f-head" style="color:var(--amber);">⏱️ Regla de Corte y Ventana de Medición</div>
            <div class="f-body">${escHtml(p.formulaVisual.corte)}</div>
          </div>
        </div>
      </div>

      <div class="section-card">
        <div class="section-title">🗓️ Línea de Tiempo Clínica y Ventanas DATEADD</div>
        <div class="timeline-track">${tlHtml}</div>
      </div>

      <div class="section-card">
        <div class="section-title">📖 Recorrido Paso a Paso por el Script SQL (Haz clic en "Ver en línea" para iluminar el código)</div>
        <div class="steps-stack">${stepsHtml}</div>
      </div>

      <div class="section-card">
        <div class="section-title">🩺 Diccionario de Códigos HISMINSA (CIE-10 / CPMS / LAB)</div>
        <div style="overflow-x:auto;">
          <table class="his-table">
            <thead>
              <tr>
                <th>Código HIS</th>
                <th>Tipo Dx</th>
                <th>Campo LAB</th>
                <th>Rol en Script</th>
                <th>Significado Clínico</th>
              </tr>
            </thead>
            <tbody>${hisRows}</tbody>
          </table>
        </div>
      </div>

      <div class="section-card">
        <div class="section-title">🔌 Traducción a Nuestra Base Productiva (BDInfoHis_2020)</div>
        <div class="bridge-box">
          <strong>Cómo trabaja en SIGES-SALUD:</strong> ${escHtml(p.puenteBdInfoHis)}
        </div>
      </div>

      <div class="section-card">
        <div class="section-title">🚨 Trampas de Hiseo y Notas de Auditoría SQL</div>
        <ul class="audit-list">${audits}</ul>
      </div>

      <div style="display:flex;justify-content:space-between;gap:12px;padding-top:6px;">
        ${prevCode ? `<button type="button" class="btn-action" id="btnPrevCh">← Anterior: ${escHtml(prevCode)} (${escHtml(PED[prevCode].tituloCorto)})</button>` : '<span></span>'}
        ${nextCode ? `<button type="button" class="btn-action highlight" id="btnNextCh">Siguiente: ${escHtml(nextCode)} (${escHtml(PED[nextCode].tituloCorto)}) →</button>` : '<span></span>'}
      </div>
    `;

    pane.scrollTop = 0;

    document.getElementById('btnToggleDone').addEventListener('click', () => {
      studiedMap[currentCode] = !studiedMap[currentCode];
      try {
        localStorage.setItem(STORAGE_DONE, JSON.stringify(studiedMap));
      } catch (e) {}
      renderSidebar();
      renderBookPane();
    });

    pane.querySelectorAll('[data-jump-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ln = Number(btn.getAttribute('data-jump-line') || 1);
        if (viewMode === 'book') {
          setViewMode('split');
        }
        jumpToSqlLine(ln);
      });
    });

    const prevBtn = document.getElementById('btnPrevCh');
    if (prevBtn) prevBtn.addEventListener('click', () => { currentCode = prevCode; renderAll(); });
    const nextBtn = document.getElementById('btnNextCh');
    if (nextBtn) nextBtn.addEventListener('click', () => { currentCode = nextCode; renderAll(); });
  }

  // ================= RENDER CÓDIGO SQL COMPLETO (PANEL DERECHO) =================
  function renderCodePane() {
    const r = RAW[currentCode];
    const fileEl = document.getElementById('sqlFileName');
    const lmBar = document.getElementById('landmarksBar');
    const scroller = document.getElementById('sqlScroller');

    if (!r) {
      fileEl.textContent = 'Script no encontrado';
      scroller.innerHTML = '';
      return;
    }

    fileEl.textContent = `${r.fileName} (${r.lineCount} líneas)`;

    lmBar.innerHTML = (r.landmarks || []).map((lm) => `
      <button type="button" class="lm-btn" data-lm-line="${lm.line}">
        L${lm.line}: ${escHtml(lm.label)}
      </button>
    `).join('');

    lmBar.querySelectorAll('[data-lm-line]').forEach((b) => {
      b.addEventListener('click', () => jumpToSqlLine(Number(b.getAttribute('data-lm-line'))));
    });

    const lines = r.sql.split(/\r?\n/);
    let inBlock = false;
    const out = new Array(lines.length);

    for (let i = 0; i < lines.length; i++) {
      const res = highlightSqlLine(lines[i], inBlock);
      inBlock = res.inBlock;
      const ln = i + 1;
      out[i] = `<div class="sql-line" id="sqlln-${ln}" data-ln="${ln}"><span class="ln-num">${ln}</span><span class="ln-code">${res.html || ' '}</span></div>`;
    }

    scroller.innerHTML = out.join('');
    scroller.scrollTop = 0;
    searchHits = [];
    searchHitIdx = -1;
    document.getElementById('codeSearchCount').textContent = '';
  }

  function jumpToSqlLine(lineNumber) {
    const scroller = document.getElementById('sqlScroller');
    scroller.querySelectorAll('.sql-line.spotlight').forEach((el) => el.classList.remove('spotlight'));

    for (let i = lineNumber; i < lineNumber + 18; i++) {
      const row = document.getElementById(`sqlln-${i}`);
      if (row) row.classList.add('spotlight');
    }

    const target = document.getElementById(`sqlln-${lineNumber}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // ================= BÚSQUEDA DENTRO DEL CÓDIGO SQL =================
  function runCodeSearch(query) {
    const scroller = document.getElementById('sqlScroller');
    scroller.querySelectorAll('.sql-line.search-hit').forEach((el) => el.classList.remove('search-hit'));
    searchHits = [];
    searchHitIdx = -1;

    const q = query.trim().toLowerCase();
    if (!q || !RAW[currentCode]) {
      document.getElementById('codeSearchCount').textContent = '';
      return;
    }

    const lines = RAW[currentCode].sql.split(/\r?\n/);
    lines.forEach((txt, idx) => {
      if (txt.toLowerCase().includes(q)) {
        const ln = idx + 1;
        searchHits.push(ln);
        const row = document.getElementById(`sqlln-${ln}`);
        if (row) row.classList.add('search-hit');
      }
    });

    if (searchHits.length > 0) {
      searchHitIdx = 0;
      focusSearchHit();
    } else {
      document.getElementById('codeSearchCount').textContent = '0 hallazgos';
    }
  }

  function focusSearchHit() {
    if (!searchHits.length) return;
    const ln = searchHits[searchHitIdx];
    document.getElementById('codeSearchCount').textContent = `${searchHitIdx + 1}/${searchHits.length}`;
    const el = document.getElementById(`sqlln-${ln}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ================= MODOS Y TEMAS =================
  function setViewMode(mode) {
    viewMode = mode;
    const ws = document.getElementById('workspace');
    ws.classList.remove('mode-split', 'mode-book', 'mode-code');
    ws.classList.add(`mode-${mode}`);
    document.querySelectorAll('[data-view-mode]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-view-mode') === mode);
    });
  }

  function renderGlossaryModal() {
    const body = document.getElementById('glossaryBody');
    body.innerHTML = GLOSARIO.map((g) => `
      <div class="glossary-card">
        <div style="font-size:10.5px;font-weight:900;text-transform:uppercase;color:var(--cyan);margin-bottom:4px;">${escHtml(g.nivel)}</div>
        <h3 style="font-size:15px;font-weight:900;margin-bottom:8px;">${escHtml(g.termino)}</h3>
        <p style="font-size:13px;line-height:1.58;color:var(--text-soft);">${escHtml(g.explicacion)}</p>
        <pre class="glossary-pre">${escHtml(g.ejemplo)}</pre>
      </div>
    `).join('');
  }

  function renderAll() {
    renderSidebar();
    renderBookPane();
    renderCodePane();
  }

  // ================= INICIALIZACIÓN DE EVENTOS =================
  document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem(STORAGE_THEME);
    if (savedTheme === 'paper') {
      document.body.classList.add('theme-paper');
    }

    document.getElementById('globalSearch').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderSidebar();
    });

    document.querySelectorAll('.pill[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pill[data-filter]').forEach((x) => x.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.getAttribute('data-filter');
        renderSidebar();
      });
    });

    document.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => setViewMode(btn.getAttribute('data-view-mode')));
    });

    document.getElementById('btnTheme').addEventListener('click', () => {
      document.body.classList.toggle('theme-paper');
      try {
        localStorage.setItem(STORAGE_THEME, document.body.classList.contains('theme-paper') ? 'paper' : 'dark');
      } catch (e) {}
    });

    document.getElementById('btnGlossary').addEventListener('click', () => {
      document.getElementById('glossaryModal').classList.add('open');
    });

    document.getElementById('btnCloseGlossary').addEventListener('click', () => {
      document.getElementById('glossaryModal').classList.remove('open');
    });

    document.getElementById('glossaryModal').addEventListener('click', (e) => {
      if (e.target.id === 'glossaryModal') {
        document.getElementById('glossaryModal').classList.remove('open');
      }
    });

    document.getElementById('codeSearchInput').addEventListener('input', (e) => {
      runCodeSearch(e.target.value);
    });

    document.getElementById('btnNextHit').addEventListener('click', () => {
      if (!searchHits.length) return;
      searchHitIdx = (searchHitIdx + 1) % searchHits.length;
      focusSearchHit();
    });

    document.getElementById('btnFontPlus').addEventListener('click', () => {
      codeFontSize = Math.min(20, codeFontSize + 1);
      document.documentElement.style.setProperty('--code-size', `${codeFontSize}px`);
    });

    document.getElementById('btnFontMinus').addEventListener('click', () => {
      codeFontSize = Math.max(10, codeFontSize - 1);
      document.documentElement.style.setProperty('--code-size', `${codeFontSize}px`);
    });

    document.getElementById('btnCopySql').addEventListener('click', async () => {
      const r = RAW[currentCode];
      if (!r) return;
      try {
        await navigator.clipboard.writeText(r.sql);
        const btn = document.getElementById('btnCopySql');
        const old = btn.textContent;
        btn.textContent = '✓ ¡Copiado!';
        setTimeout(() => { btn.textContent = old; }, 1600);
      } catch (e) {}
    });

    document.getElementById('btnDownloadSql').addEventListener('click', () => {
      const r = RAW[currentCode];
      if (!r) return;
      const blob = new Blob([r.sql], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = r.fileName;
      a.click();
      URL.revokeObjectURL(url);
    });

    renderGlossaryModal();
    renderAll();
  });
})();
