export type JobSource =
  | 'remoteok'
  | 'remotive'
  | 'weworkremotely'
  | 'getonboard'
  | 'jobicy'
  | 'himalayas'
  | 'freelancer'
  | 'hackernews'
  | 'hn_freelance'
  | 'github_bounties'
  | 'wordpress_jobs'
  | 'larajobs'
  | 'lobsters';

export type JobCategory = 'job' | 'freelance' | 'small_project';

export interface RawJob {
  externalId: string;
  source: JobSource;
  jobType?: JobCategory;
  url: string;
  title: string;
  company: string;
  location: string;
  salaryText: string;
  tags: string[];
  description: string;
  publishedAt: string;
}

export interface JobEvaluation {
  match_score: number;
  idioma_oferta: 'es' | 'en';
  razon_match: string;
  propuesta_personalizada: string;
  ajustes_cv: string[];
}

export type JobStatus = 'pending' | 'approved' | 'rejected' | 'applied' | 'error';

export interface StoredJob {
  id: number;
  external_id: string;
  source: JobSource;
  job_type: JobCategory;
  url: string;
  title: string;
  company: string;
  location: string;
  salary_text: string;
  tags: string[];
  description: string;
  published_at: string;
  status: JobStatus;
  match_score: number | null;
  idioma_oferta: 'es' | 'en' | null;
  razon_match: string | null;
  propuesta_personalizada: string | null;
  ajustes_cv: string[];
  error_message: string | null;
  created_at: string;
  evaluated_at: string | null;
}
