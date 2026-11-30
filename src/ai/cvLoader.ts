import fs from 'node:fs';

export function loadMasterCv(cvPath: string): string {
  if (!fs.existsSync(cvPath)) {
    throw new Error(`No se encontró el archivo del CV maestro en: ${cvPath}`);
  }
  const content = fs.readFileSync(cvPath, 'utf-8').trim();
  if (!content) {
    throw new Error(`El archivo ${cvPath} está vacío.`);
  }
  return content;
}

/**
 * Perfil ultra-compacto (~130 tokens) para la Fase 1 (triage/scoring),
 * evitando enviar las ~3,800 letras del CV completo en vacantes descartadas.
 */
export const COMPACT_CANDIDATE_PROFILE = [
  'Candidato: Hernán Yazid Pérez Ovando | Nivel: Junior/Mid Full-Stack | Bolivia (Remoto) | Inglés B1 | Español nativo.',
  'Stack principal: TypeScript, JavaScript, React, Next.js, Node.js, NestJS, Laravel (PHP), PostgreSQL, Kotlin, Tailwind CSS, Docker, Gemini API, Supabase.',
  'Experiencia y proyectos: Intern Full-Stack en Estadística UMSA (CMS de 24 módulos con NestJS, React, PostgreSQL y RBAC/JWT); 2do lugar UCB Neurotech Hackathon 2025 (Arduino + Node.js + MediaPipe); BestCloset (React + Gemini Vision API); Sistema de pasantías multiplataforma (Laravel + Kotlin + React + PostgreSQL).',
  'Educación: Licenciatura en Informática (UMSA, último año).',
].join('\n');
