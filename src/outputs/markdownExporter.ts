import fs from 'node:fs';
import path from 'node:path';
import type { StoredJob } from '../scrapers/types.js';

export function exportApprovedToMarkdown(
  jobs: StoredJob[],
  outputDir: string,
  dateStr?: string,
  prefix?: string
): string {
  fs.mkdirSync(outputDir, { recursive: true });
  const targetDate = dateStr || new Date().toISOString().slice(0, 10);
  const fileName = prefix ? `${prefix}-${targetDate}.md` : `${targetDate}.md`;
  const filePath = path.join(outputDir, fileName);

  const approved = jobs
    .filter((j) => j.status === 'approved' || j.status === 'applied')
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));

  const lines: string[] = [
    `# Vacantes Aprobadas — ${targetDate}`,
    '',
    `Total de vacantes listas para revisión humana: **${approved.length}**`,
    '',
    '---',
    '',
  ];

  if (approved.length === 0) {
    lines.push('_No hay vacantes aprobadas registradas para esta fecha._');
  } else {
    for (const job of approved) {
      const score = job.match_score ?? 0;
      const lang = job.idioma_oferta === 'es' ? 'Español' : 'Inglés';
      const statusBadge = job.status === 'applied' ? '✅ Postulada' : '🟢 Lista para aplicar';

      lines.push(`## [${score}/10] ${job.title} — ${job.company}`);
      lines.push('');
      lines.push(`- **Estado:** ${statusBadge}`);
      lines.push(`- **Fuente:** \`${job.source}\` | **Idioma:** ${lang} | **Ubicación:** ${job.location || 'Remote'}`);
      if (job.salary_text) {
        lines.push(`- **Salario:** ${job.salary_text}`);
      }
      lines.push(`- **Enlace directo:** ${job.url}`);
      lines.push(`- **Resumen del match:** ${job.razon_match ?? 'N/A'}`);
      lines.push('');
      lines.push('### Propuesta Personalizada');
      lines.push('');
      lines.push('```text');
      lines.push(job.propuesta_personalizada ?? '');
      lines.push('```');
      lines.push('');
      lines.push('### Ajustes sugeridos para tu CV (ATS)');
      lines.push('');
      for (const bullet of job.ajustes_cv) {
        lines.push(`- ${bullet}`);
      }
      lines.push('');
      lines.push('---');
      lines.push('');
    }
  }

  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
  return filePath;
}
