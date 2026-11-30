import { loadMasterCv } from './ai/cvLoader.js';
import { GeminiEvaluator } from './ai/geminiService.js';
import { config } from './config/env.js';
import { buildJobSignature, JobDatabase } from './db/sqlite.js';
import { exportApprovedToMarkdown } from './outputs/markdownExporter.js';
import type { JobCategory, RawJob } from './scrapers/types.js';
import { calculateLocalRelevance, matchesSearchCriteria } from './scrapers/utils.js';

const EVAL_CONCURRENCY = 5;

export interface ScanPipelineOptions {
  mode: JobCategory;
  relevanceMode?: 'job' | 'freelance';
  title: string;
  scrape: () => Promise<RawJob[]>;
  minMonthlyUsd: number;
  minLocalRelevance: number;
  exportPrefix?: string;
  skipAi?: boolean;
}

export async function runScanPipeline(options: ScanPipelineOptions): Promise<void> {
  const startedAt = Date.now();
  console.log(`🔎 EmpleoRadar — ${options.title}\n`);

  const relevanceMode = options.relevanceMode ?? (options.mode === 'job' ? 'job' : 'freelance');
  const cvContent = options.skipAi ? '' : loadMasterCv(config.cvPath);
  const evaluator = options.skipAi ? null : new GeminiEvaluator();
  const db = new JobDatabase(config.sqliteDbPath);

  try {
    console.log('1) Consultando fuentes públicas (APIs y RSS)...');
    const rawJobs = await options.scrape();
    console.log(`\nTotal bruto obtenido: ${rawJobs.length} resultados.`);

    let skippedDuplicate = 0;
    let preFiltered = 0;
    const candidates: RawJob[] = [];
    const batchSignatures = new Set<string>();

    for (const job of rawJobs) {
      const sig = buildJobSignature(job.company, job.title);
      if (db.exists(job.url, job.source, job.externalId, sig) || (sig && batchSignatures.has(sig))) {
        skippedDuplicate++;
        continue;
      }

      const preCheck = matchesSearchCriteria(
        job,
        config.searchKeywords,
        config.excludedKeywords,
        options.minLocalRelevance,
        options.minMonthlyUsd,
        relevanceMode
      );
      if (!preCheck.matches) {
        db.markSeen(job);
        preFiltered++;
        continue;
      }

      if (sig) batchSignatures.add(sig);
      candidates.push({ ...job, jobType: options.mode });
    }

    candidates.sort(
      (a, b) =>
        calculateLocalRelevance(b, config.searchKeywords, relevanceMode) -
        calculateLocalRelevance(a, config.searchKeywords, relevanceMode)
    );
    const selectedCandidates = candidates.slice(0, config.maxJobsPerScan);

    if (options.skipAi) {
      let savedCount = 0;
      for (const job of selectedCandidates) {
        const localScore = calculateLocalRelevance(job, config.searchKeywords, relevanceMode);
        const normalizedScore = Math.min(10, Math.max(1, localScore));
        const jobId = db.insertRawJob(job, 'pending');
        if (jobId === null) {
          skippedDuplicate++;
          continue;
        }
        db.saveEvaluation(
          jobId,
          {
            match_score: normalizedScore,
            idioma_oferta: /\b(página|pagina|sitio|sistema|tienda|aplicación|aplicacion|español|remoto)\b/i.test(
              `${job.title} ${job.description}`
            )
              ? 'es'
              : 'en',
            razon_match: `Evaluación local (${localScore} pts) — Listo para revisión manual sin consumo de Gemini.`,
            propuesta_personalizada: '',
            ajustes_cv: [],
          },
          true
        );
        savedCount++;
      }

      const filteredJobs = db.getJobs({ status: 'all', jobType: options.mode });
      const mdFile = exportApprovedToMarkdown(
        filteredJobs,
        config.outputDir,
        undefined,
        options.exportPrefix
      );
      const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

      console.log(`\n=== Resumen Proyectos Pequeños (${elapsedSec}s, 0 tokens Gemini) ===`);
      console.log(`• Duplicadas omitidas     : ${skippedDuplicate}`);
      console.log(`• Pre-filtradas/eliminadas: ${preFiltered}`);
      console.log(`• Guardadas para revisión : ${savedCount}`);
      console.log(`• Markdown exportado      : ${mdFile}`);
      console.log('\nEjecuta `npm run ui` y abre la pestaña "🛠️ Proyectos Pequeños" en http://localhost:' + config.port);
      return;
    }

    let evaluatedCount = 0;
    let approvedCount = 0;
    let draftedCount = 0;
    let discardedUnder5 = 0;
    let errorCount = 0;
    let cursor = 0;

    console.log(
      `\n2) Candidatas locales: ${candidates.length} | Evaluando top ${selectedCandidates.length} con Gemini (Fase 1: ${config.geminiTriageModel}, Fase 2: ${config.geminiModel}, concurrencia: ${EVAL_CONCURRENCY})...`
    );

    async function worker(): Promise<void> {
      while (true) {
        const idx = cursor++;
        if (idx >= selectedCandidates.length) return;

        const job = selectedCandidates[idx];
        const jobId = db.insertRawJob(job, 'pending');
        if (jobId === null) {
          skippedDuplicate++;
          continue;
        }

        const label = `[${idx + 1}/${selectedCandidates.length}] "${job.title}" (${job.company})`;
        try {
          const { evaluation, drafted } = await evaluator!.evaluateJob(job, cvContent, relevanceMode);
          evaluatedCount++;
          if (drafted) draftedCount++;

          if (evaluation.match_score < 5) {
            db.deleteAndRemember(jobId, job);
            discardedUnder5++;
            console.log(`  🗑 ${label} -> Score ${evaluation.match_score}/10 (eliminada < 5)`);
            continue;
          }

          const approved = evaluation.match_score >= config.minMatchScore;
          db.saveEvaluation(jobId, evaluation, approved);

          if (approved) {
            approvedCount++;
            console.log(`  ✅ ${label} -> Score ${evaluation.match_score}/10 (${evaluation.idioma_oferta})`);
          } else {
            console.log(`  ❌ ${label} -> Score ${evaluation.match_score}/10 (sin propuesta)`);
          }
        } catch (err) {
          errorCount++;
          const msg = err instanceof Error ? err.message : String(err);
          db.markError(jobId, msg);
          console.log(`  ⚠ ${label} -> Error: ${msg}`);
        }
      }
    }

    const workerCount = Math.min(EVAL_CONCURRENCY, selectedCandidates.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    const filteredJobs = db.getJobs({ status: 'all', jobType: options.mode });
    const mdFile = exportApprovedToMarkdown(
      filteredJobs,
      config.outputDir,
      undefined,
      options.exportPrefix
    );
    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

    console.log(`\n=== Resumen del Escaneo (${elapsedSec}s) ===`);
    console.log(`• Duplicadas omitidas     : ${skippedDuplicate}`);
    console.log(`• Pre-filtradas/eliminadas: ${preFiltered}`);
    console.log(`• Fase 1 (Triage Gemini)  : ${evaluatedCount}`);
    console.log(`• Fase 2 (Propuestas)     : ${draftedCount}`);
    console.log(`• Eliminadas (< 5/10)     : ${discardedUnder5}`);
    console.log(`• Aprobadas (>= ${config.minMatchScore}/10)     : ${approvedCount}`);
    if (errorCount > 0) {
      console.log(`• Errores de API          : ${errorCount}`);
    }
    console.log(`• Markdown exportado      : ${mdFile}`);
    console.log('\nEjecuta `npm run ui` para revisar tus propuestas en http://localhost:' + config.port);
  } finally {
    db.close();
  }
}
