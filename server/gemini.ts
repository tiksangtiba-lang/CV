import { GoogleGenAI } from '@google/genai';
import type { AppLanguage, CoverLetterTone, UserProfile } from '../src/types/cvforge.ts';

function getGeminiApiKey(): string {
  const raw = process.env.GEMINI_API_KEY ?? '';
  return raw.trim().replace(/^['"]|['"]$/g, '');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum terdeteksi di environment server. Pastikan nama secret persis GEMINI_API_KEY di Settings > Secrets, lalu restart/publish ulang aplikasi.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatLanguageDirective(language: AppLanguage): string {
  return language === 'id'
    ? 'Write strictly in natural, polished professional Indonesian (Bahasa Indonesia).'
    : 'Write strictly in clear, concise professional English.';
}

const ANTI_HALLUCINATION_RULES = `
STRICT ACCURACY RULES:
- Use ONLY facts explicitly supplied by the user.
- NEVER invent work experience, employers, degrees, certificates, tools, or achievements.
- NEVER fabricate percentages, dollar/rupiah amounts, KPIs, or numerical metrics.
- Avoid fluff, clichés, and unnecessary jargon.
- Preserve every factual detail accurately.
- If crucial context is missing, list brief, helpful clarification questions instead of guessing.
`.trim();

function mapGeminiError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const status =
    typeof (error as { status?: unknown })?.status === 'number'
      ? (error as { status: number }).status
      : undefined;

  if (
    status === 403 ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID') ||
    /\b403\b/.test(message)
  ) {
    return new Error(
      'API key Gemini ditolak atau belum memiliki izin. Periksa kembali nilai GEMINI_API_KEY di Settings > Secrets (tanpa spasi/tanda kutip), lalu publish ulang jika baru diperbarui.',
    );
  }
  if (status === 429 || message.includes('RESOURCE_EXHAUSTED') || /\b429\b/.test(message)) {
    return new Error(
      'Kuota layanan AI sedang penuh. Tunggu beberapa saat lalu coba lagi, atau periksa billing API key di Settings > Secrets.',
    );
  }
  if (status === 404 || message.includes('NOT_FOUND') || /\b404\b/.test(message)) {
    return new Error('Endpoint model Gemini tidak ditemukan. Silakan periksa konfigurasi model.');
  }
  return new Error(message || 'Tidak dapat menghasilkan konten AI saat ini.');
}

export async function improveTextField(params: {
  text: string;
  fieldType: 'summary' | 'experience' | 'achievements' | 'project' | 'education' | 'general';
  context?: string;
  targetRole?: string;
  language: AppLanguage;
}): Promise<{ improvedText: string }> {
  try {
    const ai = getGeminiClient();
    const prompt = [
      `Field type: ${params.fieldType}`,
      params.targetRole ? `Target role: ${params.targetRole}` : '',
      params.context ? `Role/Project context: ${params.context}` : '',
      `Original user text:\n"""\n${params.text}\n"""`,
      'Rewrite and strengthen grammar, clarity, and structure without inventing any facts or numbers. If the input describes work responsibilities, present them as crisp, action-oriented bullet lines separated by newline characters (no markdown asterisks).',
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are CVForge AI, a careful career document editor. ${formatLanguageDirective(params.language)}\n${ANTI_HALLUCINATION_RULES}\nReturn only the improved text with no preamble, quotes, or markdown headings.`,
      input: prompt,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const improvedText = interaction.output_text?.trim();
    if (!improvedText) {
      throw new Error('AI returned an empty response. Please try again with more detail.');
    }
    return { improvedText };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function generateCvOptimization(params: {
  profile: UserProfile;
  targetRole: string;
  jobDescription?: string;
  language: AppLanguage;
}): Promise<{
  summary: string;
  experienceUpdates: Array<{ id: string; responsibilities: string; achievements: string }>;
  organizedSkills: { technical: string[]; soft: string[]; languages: string[]; certifications: string[] };
  atsKeywords: string[];
  clarificationNotes: string[];
}> {
  try {
    const ai = getGeminiClient();
    const safeProfile = {
      personal: {
        fullName: params.profile.personal.fullName,
        professionalTitle: params.profile.personal.professionalTitle,
        location: params.profile.personal.location,
        summary: params.profile.personal.summary,
      },
      education: params.profile.education,
      experience: params.profile.experience.map((e) => ({
        id: e.id,
        company: e.company,
        jobTitle: e.jobTitle,
        employmentType: e.employmentType,
        startDate: e.startDate,
        endDate: e.isCurrent ? 'Present' : e.endDate,
        responsibilities: e.responsibilities,
        achievements: e.achievements,
      })),
      skills: params.profile.skills,
      projects: params.profile.projects.map((p) => ({
        name: p.name,
        role: p.role,
        description: p.description,
        technologies: p.technologies,
      })),
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are CVForge AI, an ATS-aware resume writer. ${formatLanguageDirective(params.language)}\n${ANTI_HALLUCINATION_RULES}\nReturn strict JSON matching the schema. Preserve every experience "id" exactly. For atsKeywords, suggest relevant keywords grounded in the target role and job description (do not falsely add missing tools into the user's skills list; put gaps inside clarificationNotes).`,
      input: JSON.stringify({
        targetRole: params.targetRole,
        jobDescription: params.jobDescription || '',
        profile: safeProfile,
      }),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            experienceUpdates: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  responsibilities: { type: 'string' },
                  achievements: { type: 'string' },
                },
                required: ['id', 'responsibilities', 'achievements'],
              },
            },
            organizedSkills: {
              type: 'object',
              properties: {
                technical: { type: 'array', items: { type: 'string' } },
                soft: { type: 'array', items: { type: 'string' } },
                languages: { type: 'array', items: { type: 'string' } },
                certifications: { type: 'array', items: { type: 'string' } },
              },
              required: ['technical', 'soft', 'languages', 'certifications'],
            },
            atsKeywords: { type: 'array', items: { type: 'string' } },
            clarificationNotes: { type: 'array', items: { type: 'string' } },
          },
          required: ['summary', 'experienceUpdates', 'organizedSkills', 'atsKeywords', 'clarificationNotes'],
        },
      },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('AI returned an empty CV draft.');
    return JSON.parse(raw);
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function generateCoverLetter(params: {
  applicantName: string;
  targetCompany: string;
  jobPosition: string;
  hiringManager?: string;
  jobDescription: string;
  relevantExperience: string;
  keySkills: string;
  tone: CoverLetterTone;
  language: AppLanguage;
}): Promise<{
  openingParagraph: string;
  experienceParagraph: string;
  alignmentParagraph: string;
  closingParagraph: string;
}> {
  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are CVForge AI, a precise cover letter writer. ${formatLanguageDirective(params.language)} Tone: ${params.tone}.\n${ANTI_HALLUCINATION_RULES}\nReturn strict JSON with four body paragraphs only (no salutation, date, or sign-off inside the paragraphs).`,
      input: JSON.stringify(params),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            openingParagraph: { type: 'string' },
            experienceParagraph: { type: 'string' },
            alignmentParagraph: { type: 'string' },
            closingParagraph: { type: 'string' },
          },
          required: ['openingParagraph', 'experienceParagraph', 'alignmentParagraph', 'closingParagraph'],
        },
      },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('AI returned an empty cover letter draft.');
    return JSON.parse(raw);
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function generatePortfolioCopy(params: {
  profile: UserProfile;
  purpose?: string;
  language: AppLanguage;
}): Promise<{
  headline: string;
  subheadline: string;
  aboutMe: string;
  availability: string;
}> {
  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are CVForge AI, a refined personal portfolio copywriter. ${formatLanguageDirective(params.language)}\n${ANTI_HALLUCINATION_RULES}\nWrite calm, confident, non-cliché copy. Never use buzzwords like "rockstar", "ninja", or "supercharge".`,
      input: JSON.stringify({
        purpose: params.purpose || 'General professional portfolio',
        name: params.profile.personal.fullName,
        title: params.profile.personal.professionalTitle,
        location: params.profile.personal.location,
        summary: params.profile.personal.summary,
        skills: params.profile.skills,
        experience: params.profile.experience.map((e) => ({
          company: e.company,
          jobTitle: e.jobTitle,
          achievements: e.achievements,
        })),
        projects: params.profile.projects.map((p) => ({
          name: p.name,
          role: p.role,
          description: p.description,
        })),
      }),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            subheadline: { type: 'string' },
            aboutMe: { type: 'string' },
            availability: { type: 'string' },
          },
          required: ['headline', 'subheadline', 'aboutMe', 'availability'],
        },
      },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('AI returned an empty portfolio copy draft.');
    return JSON.parse(raw);
  } catch (err) {
    throw mapGeminiError(err);
  }
}
