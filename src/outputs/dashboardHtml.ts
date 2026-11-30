export function renderDashboardHtml(minMonthlyUsd: number): string {
  return `<!DOCTYPE html>
<html lang="es" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>EmpleoRadar — Dashboard de Vacantes</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    .copy {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
    .copy-button {
      min-inline-size: 24px;
      min-block-size: 24px;
    }
    .copy-button .icon-check { display: none; }
    .copy-button[data-copied] .icon-copy { display: none; }
    .copy-button[data-copied] .icon-check { display: inline-flex; }
    .tip {
      opacity: 0;
      transition: opacity 0.15s ease;
      pointer-events: none;
    }
    .copy-button[data-copied] + .tip,
    .copy-button[data-failed] + .tip {
      opacity: 1;
    }
    @media (prefers-reduced-motion: reduce) {
      .tip { transition: opacity 0.01ms; }
    }
  </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen antialiased">
  <header class="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-20">
    <div class="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <span class="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
          EmpleoRadar
          <span id="mode-badge" class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">...</span>
        </h1>
        <p class="text-xs text-slate-400">Revisión humana en 1 clic — Full-Stack &amp; Freelance ($${minMonthlyUsd}+ USD/mes)</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <select id="scan-mode-select" class="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
          <option value="small_project">🛠️ Proyectos Pequeños (0 tokens)</option>
          <option value="freelance">🚀 Freelance / Proyectos</option>
          <option value="job">💼 Empleos Remotos</option>
          <option value="all">⚡ Escanear Todo</option>
        </select>
        <button id="run-scan-btn" type="button" class="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer inline-flex items-center gap-1.5">
          <span>▶ Ejecutar Escaneo</span>
        </button>
        <button id="export-md-btn" type="button" class="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition cursor-pointer">
          Exportar Markdown
        </button>
        <button id="gh-token-btn" type="button" class="hidden px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition cursor-pointer" title="Configurar Token de GitHub para disparar Actions">
          🔑 Token GitHub
        </button>
      </div>
    </div>
    <div id="action-banner" class="hidden max-w-6xl mx-auto px-4 pb-3">
      <div id="action-banner-text" class="text-xs px-3 py-2 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-200"></div>
    </div>
  </header>

  <main class="max-w-6xl mx-auto px-4 py-6 space-y-6">
    <!-- Mode Tabs (Empleos vs Freelance vs Proyectos Pequeños) -->
    <section class="flex flex-wrap items-center gap-2">
      <button type="button" data-job-type="job" class="type-tab px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/40 cursor-pointer">
        💼 Empleos Remotos <span id="tab-count-job" class="ml-1 text-xs opacity-75"></span>
      </button>
      <button type="button" data-job-type="freelance" class="type-tab px-4 py-2 text-sm font-semibold rounded-xl bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 cursor-pointer">
        🚀 Freelance / Proyectos <span id="tab-count-freelance" class="ml-1 text-xs opacity-75"></span>
      </button>
      <button type="button" data-job-type="small_project" class="type-tab px-4 py-2 text-sm font-semibold rounded-xl bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 cursor-pointer">
        🛠️ Proyectos Pequeños <span id="tab-count-small_project" class="ml-1 text-xs opacity-75"></span>
      </button>
      <button type="button" data-job-type="all" class="type-tab px-4 py-2 text-sm font-semibold rounded-xl bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 cursor-pointer">
        Todos <span id="tab-count-all" class="ml-1 text-xs opacity-75"></span>
      </button>
    </section>

    <!-- Stats -->
    <section id="stats-grid" class="grid grid-cols-2 sm:grid-cols-5 gap-3">
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div class="text-xs text-slate-400">Aprobadas</div>
        <div id="stat-approved" class="text-2xl font-bold text-emerald-400 mt-1">-</div>
      </div>
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div class="text-xs text-slate-400">Postuladas</div>
        <div id="stat-applied" class="text-2xl font-bold text-sky-400 mt-1">-</div>
      </div>
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div class="text-xs text-slate-400">Descartadas</div>
        <div id="stat-rejected" class="text-2xl font-bold text-slate-400 mt-1">-</div>
      </div>
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div class="text-xs text-slate-400">Total procesadas</div>
        <div id="stat-total" class="text-2xl font-bold text-white mt-1">-</div>
      </div>
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3.5 col-span-2 sm:col-span-1">
        <div class="text-xs text-slate-400">Score promedio</div>
        <div id="stat-avg" class="text-2xl font-bold text-amber-400 mt-1">-</div>
      </div>
    </section>

    <!-- Filters -->
    <section class="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
      <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar por estado">
        <button type="button" data-status="approved" class="filter-tab px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-pointer">Aprobadas</button>
        <button type="button" data-status="applied" class="filter-tab px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 cursor-pointer">Postuladas</button>
        <button type="button" data-status="rejected" class="filter-tab px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 cursor-pointer">Descartadas</button>
        <button type="button" data-status="all" class="filter-tab px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 cursor-pointer">Todas</button>
      </div>
      <div class="flex items-center gap-2 text-xs">
        <label for="source-filter" class="text-slate-400">Fuente:</label>
        <select id="source-filter" class="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200">
          <option value="all">Todas</option>
          <option value="remoteok">Remote OK</option>
          <option value="remotive">Remotive</option>
          <option value="weworkremotely">WeWorkRemotely</option>
          <option value="getonboard">Get on Board</option>
          <option value="jobicy">Jobicy</option>
          <option value="himalayas">Himalayas</option>
          <option value="freelancer">Freelancer.com</option>
          <option value="hackernews">Hacker News</option>
          <option value="hn_freelance">HN Freelance</option>
          <option value="github_bounties">GitHub Bounties</option>
          <option value="wordpress_jobs">WordPress Jobs</option>
          <option value="larajobs">LaraJobs</option>
          <option value="lobsters">Lobste.rs</option>
        </select>
      </div>
    </section>

    <!-- Jobs List -->
    <section id="jobs-container" class="space-y-4">
      <div class="text-sm text-slate-400 py-8 text-center">Cargando vacantes...</div>
    </section>
  </main>

  <script>
    const GITHUB_REPO = 'BlankS0800/buscatrabajo';
    const WORKFLOW_FILE = 'scan-and-deploy.yml';
    const state = { status: 'approved', source: 'all', jobType: 'job', isStatic: false, staticJobs: [] };
    const timers = new WeakMap();
    let lastMessage = '';

    function showBanner(msg, isError = false) {
      const box = document.getElementById('action-banner');
      const text = document.getElementById('action-banner-text');
      box.classList.remove('hidden');
      text.className = isError
        ? 'text-xs px-3 py-2 rounded-lg bg-rose-950/80 border border-rose-700 text-rose-200'
        : 'text-xs px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-700/70 text-emerald-200';
      text.innerHTML = msg;
    }

    function legacyCopy(text) {
      const previousFocus = document.activeElement;
      const field = Object.assign(document.createElement('textarea'), { value: text });
      field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
      document.body.append(field);
      field.select();
      try {
        return document.execCommand('copy');
      } finally {
        field.remove();
        previousFocus?.focus({ preventScroll: true });
      }
    }

    function report(button, ok) {
      const tip = button.nextElementSibling;
      clearTimeout(timers.get(button));
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      let message = ok ? 'Copiado' : 'Error al copiar';
      if (message === lastMessage) message += '\u00A0';
      lastMessage = message;
      tip.textContent = '';
      void button.offsetWidth;
      button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
      requestAnimationFrame(() => (tip.textContent = message));
      timers.set(button, setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        tip.textContent = '';
      }, 2000));
    }

    async function copy(button, target) {
      const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        report(button, true);
      } catch {
        if (legacyCopy(text)) {
          report(button, true);
        } else {
          report(button, false);
        }
      }
    }

    document.addEventListener('command', (event) => {
      if (event.command.startsWith('--copy')) {
        copy(event.source, event.target);
      }
    }, true);

    if (!('CommandEvent' in window)) {
      document.addEventListener('click', (event) => {
        if (event.defaultPrevented) return;
        const button = event.target.closest('button[command^="--copy"]');
        if (!button) return;
        const target = document.getElementById(button.getAttribute('commandfor'));
        if (target) copy(button, target);
      });
    }

    function escapeHtmlClient(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function scoreBadgeClass(score) {
      if (score >= 8) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      if (score >= 6) return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    }

    function getLocalStatusOverrides() {
      try {
        return JSON.parse(localStorage.getItem('empleo_status_overrides') || '{}');
      } catch {
        return {};
      }
    }

    async function updateStatus(id, status) {
      if (state.isStatic) {
        const overrides = getLocalStatusOverrides();
        overrides[String(id)] = status;
        localStorage.setItem('empleo_status_overrides', JSON.stringify(overrides));
        await loadData();
        return;
      }
      await fetch('/api/jobs/' + id + '/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      await loadData();
    }

    function renderJobCard(job) {
      const score = job.match_score ?? '-';
      const proposalId = 'proposal-' + job.id;
      const tagsHtml = (job.tags || []).slice(0, 6).map(
        (t) => '<span class="px-2 py-0.5 text-[11px] rounded bg-slate-800 text-slate-300 border border-slate-700">' + escapeHtmlClient(t) + '</span>'
      ).join('');
      const cvHtml = (job.ajustes_cv || []).map(
        (item) => '<li class="text-xs text-slate-300 leading-relaxed">' + escapeHtmlClient(item) + '</li>'
      ).join('');

      return \`
        <article class="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 text-xs font-bold rounded-full border \${scoreBadgeClass(job.match_score ?? 0)}">
                  Match \${score}/10
                </span>
                <span class="px-2 py-0.5 text-[11px] font-medium uppercase rounded bg-slate-800 text-slate-400">\${escapeHtmlClient(job.source)}</span>
                \${job.job_type === 'freelance' ? '<span class="px-2 py-0.5 text-[11px] font-medium uppercase rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">Freelance</span>' : ''}
                \${job.job_type === 'small_project' ? '<span class="px-2 py-0.5 text-[11px] font-medium uppercase rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">Proyecto Pequeño</span>' : ''}
                \${job.idioma_oferta ? '<span class="px-2 py-0.5 text-[11px] font-medium uppercase rounded bg-indigo-500/20 text-indigo-300">' + escapeHtmlClient(job.idioma_oferta) + '</span>' : ''}
                \${job.salary_text ? '<span class="px-2 py-0.5 text-[11px] rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/60">' + escapeHtmlClient(job.salary_text) + '</span>' : ''}
              </div>
              <h2 class="text-lg font-semibold text-white">\${escapeHtmlClient(job.title)}</h2>
              <p class="text-sm text-slate-400">\${escapeHtmlClient(job.company)} · \${escapeHtmlClient(job.location || 'Remote')}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <a href="\${escapeHtmlClient(job.url)}" target="_blank" rel="noopener noreferrer"
                 class="px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition">
                Abrir oferta ↗
              </a>
              \${job.status !== 'applied' ? \`
                <button type="button" onclick="updateStatus(\${job.id}, 'applied')"
                  class="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 transition cursor-pointer">
                  Marcar Postulada
                </button>\` : ''}
              \${job.status !== 'rejected' ? \`
                <button type="button" onclick="updateStatus(\${job.id}, 'rejected')"
                  class="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer">
                  Descartar
                </button>\` : ''}
            </div>
          </div>

          \${tagsHtml ? '<div class="flex flex-wrap gap-1.5">' + tagsHtml + '</div>' : ''}

          \${job.razon_match ? \`
            <div class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Análisis</div>
              <p class="text-sm text-slate-200 leading-relaxed">\${escapeHtmlClient(job.razon_match)}</p>
            </div>\` : ''}

          \${job.propuesta_personalizada ? \`
            <div class="grid md:grid-cols-3 gap-4">
              <div class="md:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-semibold uppercase tracking-wider text-emerald-400">Propuesta personalizada</span>
                  <span class="copy">
                    <button type="button" class="copy-button px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                            command="--copy" commandfor="\${proposalId}" aria-label="Copiar propuesta para \${escapeHtmlClient(job.title)}">
                      <span class="icon-copy" aria-hidden="true">📋</span>
                      <span class="icon-check" aria-hidden="true">✓</span>
                      <span>Copiar</span>
                    </button>
                    <span class="tip text-xs text-emerald-400 font-medium" role="status"></span>
                  </span>
                </div>
                <p id="\${proposalId}" class="text-sm text-slate-200 whitespace-pre-line leading-relaxed">\${escapeHtmlClient(job.propuesta_personalizada)}</p>
              </div>
              <div class="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <div class="text-xs font-semibold uppercase tracking-wider text-amber-400">Ajustes CV (ATS)</div>
                <ul class="list-disc pl-4 space-y-1.5">\${cvHtml}</ul>
              </div>
            </div>\` : \`
            <div class="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
              <div class="text-xs font-semibold uppercase tracking-wider text-teal-400">Resumen del proyecto (revisión manual)</div>
              <p class="text-xs text-slate-300 whitespace-pre-line leading-relaxed">\${escapeHtmlClient((job.description || '').slice(0, 500))}\${(job.description || '').length > 500 ? '...' : ''}</p>
            </div>\`}
        </article>
      \`;
    }

    async function loadData() {
      let jobs = [];
      let stats = { total: 0, approved: 0, applied: 0, rejected: 0, avgScore: 0 };

      if (!state.isStatic) {
        try {
          const params = new URLSearchParams({ status: state.status, source: state.source, jobType: state.jobType });
          const statsParams = new URLSearchParams({ jobType: state.jobType });
          const [jobsRes, statsRes] = await Promise.all([
            fetch('/api/jobs?' + params.toString()),
            fetch('/api/stats?' + statsParams.toString()),
          ]);
          if (!jobsRes.ok || !statsRes.ok) throw new Error('No API');
          jobs = await jobsRes.json();
          stats = await statsRes.json();
          document.getElementById('mode-badge').textContent = 'Local Express';
        } catch {
          state.isStatic = true;
        }
      }

      if (state.isStatic) {
        document.getElementById('mode-badge').textContent = 'GitHub Pages';
        document.getElementById('gh-token-btn').classList.remove('hidden');
        document.getElementById('export-md-btn').classList.add('hidden');
        if (!state.staticJobs.length) {
          const res = await fetch('./data/jobs.json?_=' + Date.now());
          state.staticJobs = res.ok ? await res.json() : [];
        }
        const overrides = getLocalStatusOverrides();
        const merged = state.staticJobs.map((j) => ({
          ...j,
          status: overrides[String(j.id)] || j.status,
        }));
        const byType = state.jobType === 'all' ? merged : merged.filter((j) => j.job_type === state.jobType);
        document.getElementById('tab-count-job').textContent = '(' + merged.filter((j) => j.job_type === 'job').length + ')';
        document.getElementById('tab-count-freelance').textContent = '(' + merged.filter((j) => j.job_type === 'freelance').length + ')';
        document.getElementById('tab-count-small_project').textContent = '(' + merged.filter((j) => j.job_type === 'small_project').length + ')';
        document.getElementById('tab-count-all').textContent = '(' + merged.length + ')';
        const scored = byType.filter((j) => j.match_score !== null);
        stats = {
          total: byType.length,
          approved: byType.filter((j) => j.status === 'approved').length,
          applied: byType.filter((j) => j.status === 'applied').length,
          rejected: byType.filter((j) => j.status === 'rejected').length,
          avgScore: scored.length ? Number((scored.reduce((a, b) => a + b.match_score, 0) / scored.length).toFixed(1)) : 0,
        };
        jobs = byType.filter((j) => {
          if (state.status !== 'all' && j.status !== state.status) return false;
          if (state.source !== 'all' && j.source !== state.source) return false;
          return true;
        });
      }

      document.getElementById('stat-approved').textContent = stats.approved;
      document.getElementById('stat-applied').textContent = stats.applied;
      document.getElementById('stat-rejected').textContent = stats.rejected;
      document.getElementById('stat-total').textContent = stats.total;
      document.getElementById('stat-avg').textContent = stats.avgScore;

      const container = document.getElementById('jobs-container');
      if (!jobs.length) {
        container.innerHTML = '<div class="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">No hay vacantes en esta vista. Usa el botón <strong>▶ Ejecutar Escaneo</strong> arriba para buscar nuevas ofertas.</div>';
        return;
      }
      container.innerHTML = jobs.map(renderJobCard).join('');
    }

    document.getElementById('gh-token-btn').addEventListener('click', () => {
      const current = localStorage.getItem('gh_actions_pat') || '';
      const token = prompt('Ingresa tu GitHub Personal Access Token (permiso Actions: Read & Write) para disparar el workflow desde esta página:', current);
      if (token !== null) {
        localStorage.setItem('gh_actions_pat', token.trim());
        showBanner('Token de GitHub guardado en este navegador.');
      }
    });

    document.getElementById('run-scan-btn').addEventListener('click', async () => {
      const btn = document.getElementById('run-scan-btn');
      const mode = document.getElementById('scan-mode-select').value;

      if (!state.isStatic) {
        btn.disabled = true;
        btn.classList.add('opacity-60');
        showBanner('⏳ Ejecutando escaneo (' + mode + ') en segundo plano... Esto puede tardar unos segundos.');
        try {
          const res = await fetch('/api/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Error en escaneo');
          showBanner('✅ Escaneo (' + mode + ') completado. Actualizando resultados...');
          await loadData();
        } catch (err) {
          showBanner('❌ ' + err.message, true);
        } finally {
          btn.disabled = false;
          btn.classList.remove('opacity-60');
        }
        return;
      }

      // Modo GitHub Pages: dispara workflow_dispatch en GitHub Actions
      let token = localStorage.getItem('gh_actions_pat') || '';
      if (!token) {
        token = (prompt('Para disparar el escaneo en GitHub Actions desde la web, pega un GitHub Personal Access Token (con permiso Actions: Write):') || '').trim();
        if (!token) return;
        localStorage.setItem('gh_actions_pat', token);
      }

      btn.disabled = true;
      btn.classList.add('opacity-60');
      try {
        const res = await fetch('https://api.github.com/repos/' + GITHUB_REPO + '/actions/workflows/' + WORKFLOW_FILE + '/dispatches', {
          method: 'POST',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ref: 'main', inputs: { scan_type: mode } }),
        });
        if (res.status === 204) {
          showBanner('🚀 Workflow <strong>' + mode + '</strong> iniciado en GitHub Actions. <a class="underline font-semibold" target="_blank" rel="noopener noreferrer" href="https://github.com/' + GITHUB_REPO + '/actions">Ver progreso en Actions ↗</a> (la página se actualizará al terminar el despliegue).');
        } else {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || ('HTTP ' + res.status));
        }
      } catch (err) {
        showBanner('❌ No se pudo iniciar GitHub Actions: ' + err.message + '. Revisa tu token con el botón 🔑 Token GitHub.', true);
      } finally {
        btn.disabled = false;
        btn.classList.remove('opacity-60');
      }
    });

    document.querySelectorAll('.type-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.jobType = btn.dataset.jobType;
        document.querySelectorAll('.type-tab').forEach((b) => {
          const active = b.dataset.jobType === state.jobType;
          b.className = active
            ? 'type-tab px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/40 cursor-pointer'
            : 'type-tab px-4 py-2 text-sm font-semibold rounded-xl bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 cursor-pointer';
        });
        loadData();
      });
    });

    document.querySelectorAll('.filter-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.status = btn.dataset.status;
        document.querySelectorAll('.filter-tab').forEach((b) => {
          const active = b.dataset.status === state.status;
          b.className = active
            ? 'filter-tab px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-pointer'
            : 'filter-tab px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 cursor-pointer';
        });
        loadData();
      });
    });

    document.getElementById('source-filter').addEventListener('change', (e) => {
      state.source = e.target.value;
      loadData();
    });

    document.getElementById('export-md-btn').addEventListener('click', async () => {
      const res = await fetch('/api/export-markdown', { method: 'POST' });
      const data = await res.json();
      showBanner('📄 Markdown exportado en: <code>' + escapeHtmlClient(data.file) + '</code>');
    });

    loadData();
  </script>
</body>
</html>`;
}
