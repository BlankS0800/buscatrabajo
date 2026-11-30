import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { config, requireGeminiApiKey } from '../config/env.js';
import type { JobEvaluation, RawJob } from '../scrapers/types.js';
import { condenseJobDescription } from '../scrapers/utils.js';
import { COMPACT_CANDIDATE_PROFILE } from './cvLoader.js';

const TriageSchema = z.object({
  match_score: z.number().int().min(1).max(10),
  idioma_oferta: z.enum(['es', 'en']),
  razon_match: z.string().min(1),
});

const DraftSchema = z.object({
  propuesta_personalizada: z.string().min(1),
  ajustes_cv: z.tuple([z.string(), z.string(), z.string()]),
});

const TRIAGE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    match_score: {
      type: 'integer',
      description: 'Puntaje de compatibilidad del 1 al 10 con el perfil Junior/Mid Full-Stack.',
      minimum: 1,
      maximum: 10,
    },
    idioma_oferta: {
      type: 'string',
      enum: ['es', 'en'],
      description: 'Idioma principal de la oferta laboral: "es" o "en".',
    },
    razon_match: {
      type: 'string',
      description: 'Resumen conciso en 1 o 2 líneas de por qué encaja o qué requisito falta.',
    },
  },
  required: ['match_score', 'idioma_oferta', 'razon_match'],
  additionalProperties: false,
} as const;

const DRAFT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    propuesta_personalizada: {
      type: 'string',
      description:
        'Cover letter o propuesta freelance de máximo 150 palabras, directa, enfocada en resolver el problema del cliente usando proyectos reales del CV, sin clichés robóticos.',
    },
    ajustes_cv: {
      type: 'array',
      items: { type: 'string' },
      minItems: 3,
      maxItems: 3,
      description:
        'Exactamente 3 viñetas sugeridas con palabras clave ATS de la oferta para destacar en el CV.',
    },
  },
  required: ['propuesta_personalizada', 'ajustes_cv'],
  additionalProperties: false,
} as const;

export class GeminiEvaluator {
  private ai: GoogleGenAI;
  private draftModel: string;
  private triageModel: string;

  constructor() {
    const apiKey = requireGeminiApiKey();
    this.ai = new GoogleGenAI({ apiKey });
    this.draftModel = config.geminiModel;
    this.triageModel = config.geminiTriageModel;
  }

  private async callStructured<T>(
    models: string[],
    systemInstruction: string,
    input: string,
    schema: Record<string, unknown>,
    zodSchema: z.ZodType<T>
  ): Promise<T> {
    let lastError: unknown;
    for (const modelName of models) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const interaction = await this.ai.interactions.create({
            model: modelName,
            system_instruction: systemInstruction,
            input,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
          });

          const rawText = interaction.output_text;
          if (!rawText) {
            throw new Error('Gemini devolvió una respuesta vacía.');
          }
          return zodSchema.parse(JSON.parse(rawText));
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isTransient = /\b(429|503|500|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand)\b/i.test(msg);
          if (!isTransient) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  async evaluateJob(
    job: RawJob,
    cvContent: string,
    mode: 'job' | 'freelance' = 'job'
  ): Promise<{ evaluation: JobEvaluation; drafted: boolean }> {
    const condensedTriageDesc = condenseJobDescription(job.description, 1800);

    // FASE 1: Triage económico con perfil compacto y modelo flash-lite
    const triageSystem = [
      mode === 'freelance'
        ? 'Eres un Tech Lead evaluando proyectos freelance/ocasionales pequeños, medianos y grandes (webs de negocios, landing pages, sistemas para estudiantes, apps móviles, paneles admin, APIs, MVPs) para un desarrollador Junior/Mid Full-Stack.'
        : 'Eres un Senior Technical Recruiter. Evalúa compatibilidad (1-10) para un perfil Junior/Mid Full-Stack.',
      mode === 'freelance'
        ? 'Es un proyecto ocasional/por entregable: NO penalices por ausencia de salario mensual fijo ni por ser un proyecto pequeño. Si el cliente pide una web, tienda, sistema, dashboard o app que pueda construirse con React/Next.js, Laravel, Node.js, Kotlin o WordPress/HTML, califícalo alto (7-9) aunque el cliente no especifique tecnologías.'
        : `Mínimo salarial esperado: $${config.minMonthlyUsd} USD/mes (penaliza si es menor).`,
      'Si exige +3 años de experiencia, nivel Senior/Staff/Lead, visa/residencia restringida (US/EU only) o stack principal ajeno (C++, .NET, Rust, Go, Java puro), asigna match_score <= 3.',
      'Responde razon_match en máximo 25 palabras.',
    ].join('\n');

    const triageInput = [
      COMPACT_CANDIDATE_PROFILE,
      '',
      `Vacante: ${job.title} | ${job.company} | ${job.location} | Salario: ${job.salaryText || 'N/E'} | Tags: ${job.tags.join(', ')}`,
      condensedTriageDesc,
    ].join('\n');

    const triageModels =
      this.triageModel === this.draftModel
        ? [this.triageModel]
        : [this.triageModel, this.draftModel];

    const triage = await this.callStructured(
      triageModels,
      triageSystem,
      triageInput,
      TRIAGE_JSON_SCHEMA,
      TriageSchema
    );

    if (triage.match_score < config.minMatchScore) {
      return {
        evaluation: {
          ...triage,
          propuesta_personalizada: '',
          ajustes_cv: [],
        },
        drafted: false,
      };
    }

    // FASE 2: Solo para vacantes aprobadas (>= minMatchScore), redactar propuesta con CV completo
    const condensedDraftDesc = condenseJobDescription(job.description, 2400);
    const draftSystem = [
      mode === 'freelance'
        ? 'Eres un consultor freelance Full-Stack redactando una propuesta directa para ganar un proyecto ocasional (web, app, API o MVP).'
        : 'Eres un Career Coach experto en posicionamiento Full-Stack.',
      `Redacta la propuesta en idioma "${triage.idioma_oferta}" (si es "en", inglés claro y profesional B1/B2; si es "es", español directo). Máximo 150 palabras.`,
      'PROHIBIDO clichés robóticos ("I am thrilled to apply", "I am writing to express my keen interest", "Estoy emocionado de postular").',
      mode === 'freelance'
        ? 'Enfócate en cómo resolverás el entregable del cliente de forma rápida y clara (si el cliente no es técnico, evita jerga pesada y habla de resultados/solución), proponiendo cómo abordarlo y conectando con proyectos reales del CV (CMS de 24 módulos NestJS/React/PostgreSQL, BestCloset con Gemini API, app Laravel/Kotlin/React).'
        : 'Conecta directamente con proyectos reales del CV (CMS de 24 módulos NestJS/React/PostgreSQL para UMSA, sistema Laravel/Kotlin/React, BestCloset con Gemini API).',
      'Devuelve exactamente 3 viñetas en ajustes_cv con palabras clave ATS de la oferta.',
    ].join('\n');

    const draftInput = [
      '=== CV DEL CANDIDATO ===',
      cvContent,
      '',
      `=== VACANTE (${triage.match_score}/10) ===`,
      `${job.title} — ${job.company} (${job.location})`,
      condensedDraftDesc,
    ].join('\n');

    const draftModels =
      this.draftModel === this.triageModel
        ? [this.draftModel]
        : [this.draftModel, this.triageModel];

    const draft = await this.callStructured(
      draftModels,
      draftSystem,
      draftInput,
      DRAFT_JSON_SCHEMA,
      DraftSchema
    );

    return {
      evaluation: {
        ...triage,
        ...draft,
      },
      drafted: true,
    };
  }
}
