import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '1mb' }));

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 401,
      message: 'Please check that your Gemini API key is configured in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'The service is briefly busy. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: 'Something went wrong while asking the guide. Please try again.',
  };
}

function parseJsonSafe<T>(text: string | undefined, fallbackLabel: string): T {
  const cleaned = (text ?? '').trim();
  if (!cleaned) {
    throw new Error(`Empty response returned for ${fallbackLabel}.`);
  }
  return JSON.parse(cleaned) as T;
}

async function runStructuredInteraction<T>(
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>,
  label: string,
): Promise<T> {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('API_KEY_INVALID');
    throw err;
  }

  const interaction = await ai.interactions.create({
    model: MODEL,
    input,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  return parseJsonSafe<T>(interaction.output_text, label);
}

app.post('/api/clarify', async (req: Request, res: Response) => {
  try {
    const casualInput = typeof req.body?.casualInput === 'string' ? req.body.casualInput.trim() : '';
    if (!casualInput) {
      res.status(400).json({ error: 'Please type or speak what you need help with first.' });
      return;
    }

    const systemInstruction = `You are a warm, extraordinarily patient teacher helping someone who is new to AI and technology.
Never use technical jargon like "system prompt", "few-shot", "parameters", "tokens", "syntax error", or "hallucination".
Your job right now is Step 1: check that you understood what the person meant before writing their prompt.
Offer 2 or 3 clear, everyday interpretations of what they might mean (the first being the most likely).
Also ask one short, gentle clarifying question with 3 or 4 simple tap-to-answer options so they feel comfortable choosing without typing a lot.
If their input includes code or asks about code/programming, set looksLikeCode to true.`;

    const schema = {
      type: 'object',
      properties: {
        understoodSummary: {
          type: 'string',
          description: 'One friendly sentence echoing what the user probably wants in simple words.',
        },
        category: {
          type: 'string',
          description: 'Short plain label like Email, Everyday Question, Simple Code, Planning, Reading Help, or Writing.',
        },
        looksLikeCode: {
          type: 'boolean',
          description: 'True if the user mentioned code, formulas, or programming.',
        },
        possibleMeanings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: {
                type: 'string',
                description: 'Short plain-English "Did you mean..." option title (under 10 words).',
              },
              description: {
                type: 'string',
                description: 'One simple sentence explaining this interpretation warmly.',
              },
            },
            required: ['id', 'title', 'description'],
          },
        },
        clarifyingQuestion: {
          type: 'string',
          description: 'One gentle optional question to help narrow it down (under 15 words).',
        },
        clarifyingOptions: {
          type: 'array',
          items: { type: 'string' },
          description: '3 or 4 short everyday choices the user can tap.',
        },
      },
      required: [
        'understoodSummary',
        'category',
        'looksLikeCode',
        'possibleMeanings',
        'clarifyingQuestion',
        'clarifyingOptions',
      ],
    };

    const result = await runStructuredInteraction(
      systemInstruction,
      `The person typed in casual everyday words: "${casualInput}". Check what they meant gently.`,
      schema,
      'clarify',
    );

    res.json(result);
  } catch (err) {
    console.error('Error in /api/clarify:', err);
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/craft-prompt', async (req: Request, res: Response) => {
  try {
    const casualInput = typeof req.body?.casualInput === 'string' ? req.body.casualInput.trim() : '';
    const chosenMeaning = typeof req.body?.chosenMeaning === 'string' ? req.body.chosenMeaning.trim() : '';
    const clarifyingAnswer =
      typeof req.body?.clarifyingAnswer === 'string' ? req.body.clarifyingAnswer.trim() : '';
    const userDraft = typeof req.body?.userDraft === 'string' ? req.body.userDraft.trim() : '';

    if (!casualInput || !chosenMeaning) {
      res.status(400).json({ error: 'Please share your words and pick what you meant first.' });
      return;
    }

    const systemInstruction = `You are a patient, practical AI coach teaching beginners how to write clear prompts in everyday language.
Zero jargon. Short, clear sentences. Warm, respectful tone — never patronizing.

Build a crisp, genuinely helpful, well-crafted prompt that the user can copy and paste into any AI.
Then break it down into 3 to 4 simple building blocks showing:
- label (e.g., "Who is asking", "What you want", "Tone and length", "Helpful detail")
- fromYourWords (what they casually said or implied)
- improvedPart (the exact clearer phrase used in the crafted prompt)
- whyItHelps (one plain sentence on why AI understands this better)

If the user also supplied a practice draft (userDraft), evaluate its meaning match on a 0–100 scale:
- 80 to 100 -> status "strong", verdictLabel "Strong match"
- 60 to 79 -> status "acceptable", verdictLabel "Good enough to work — let's polish it" (explicitly reassure them that 60–70%+ meaning is acceptable to get a useful answer, while kindly preferring the clearer version so they learn the practical habit!)
- 0 to 59 -> status "needs_work", verdictLabel "Almost there — needs a few details"`;

    const schema = {
      type: 'object',
      properties: {
        craftedPrompt: {
          type: 'string',
          description: 'The clear, ready-to-copy prompt written in natural, polite, plain English.',
        },
        simpleExplanation: {
          type: 'string',
          description: 'One or two short plain sentences summarizing how their casual words became a clear request.',
        },
        parts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              fromYourWords: { type: 'string' },
              improvedPart: { type: 'string' },
              whyItHelps: { type: 'string' },
            },
            required: ['label', 'fromYourWords', 'improvedPart', 'whyItHelps'],
          },
        },
        oneTipToRemember: {
          type: 'string',
          description: 'One simple golden rule the learner can reuse next time.',
        },
        hasPracticeFeedback: {
          type: 'boolean',
          description: 'True only if the user provided a non-empty userDraft.',
        },
        practiceScore: {
          type: 'integer',
          description: 'Meaning match percentage 0 to 100 if userDraft was provided, otherwise 0.',
        },
        practiceStatus: {
          type: 'string',
          description: 'One of: needs_work, acceptable, strong.',
        },
        practiceVerdict: {
          type: 'string',
          description: 'Plain status label for the score.',
        },
        practiceSummary: {
          type: 'string',
          description: 'Kind, specific feedback explaining what they got right and why the polished version is even clearer.',
        },
      },
      required: [
        'craftedPrompt',
        'simpleExplanation',
        'parts',
        'oneTipToRemember',
        'hasPracticeFeedback',
        'practiceScore',
        'practiceStatus',
        'practiceVerdict',
        'practiceSummary',
      ],
    };

    const userMessage = [
      `Original casual words: "${casualInput}"`,
      `Confirmed meaning: "${chosenMeaning}"`,
      clarifyingAnswer ? `Extra preference chosen: "${clarifyingAnswer}"` : '',
      userDraft ? `Learner's own practice prompt attempt: "${userDraft}"` : 'No practice draft provided.',
    ]
      .filter(Boolean)
      .join('\n');

    const result = await runStructuredInteraction(systemInstruction, userMessage, schema, 'craft-prompt');
    res.json(result);
  } catch (err) {
    console.error('Error in /api/craft-prompt:', err);
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/check-attempt', async (req: Request, res: Response) => {
  try {
    const mode = req.body?.mode === 'code' ? 'code' : 'prompt';
    const intendedMeaning =
      typeof req.body?.intendedMeaning === 'string' ? req.body.intendedMeaning.trim() : '';
    const userAttempt = typeof req.body?.userAttempt === 'string' ? req.body.userAttempt.trim() : '';
    const contextLabel =
      typeof req.body?.contextLabel === 'string' ? req.body.contextLabel.trim() : '';

    if (!intendedMeaning || !userAttempt) {
      res.status(400).json({ error: 'Please share both what you meant and your attempt.' });
      return;
    }

    const systemInstruction = `You are a patient, practical coach evaluating a beginner's ${
      mode === 'code' ? 'simple code or logic' : 'AI prompt'
    } against what they meant to say.

Apply this exact fair scoring philosophy:
- Evaluate based on MEANING and whether it gets the core idea across practically, NOT strict perfection.
- 80 to 100: status = "strong", acceptsAsWorking = true, verdictTitle = "Strong match"
- 60 to 79: status = "acceptable", acceptsAsWorking = true, verdictTitle = "Acceptable — recommended to correct". Reassure the learner warmly: reaching 60%–70%+ meaning is okay and workable, AND still show the clearer corrected version so they learn practically how to do it properly.
- 0 to 59: status = "needs_work", acceptsAsWorking = false, verdictTitle = "Needs a closer look". Gently explain what important piece is missing so they can try again without feeling discouraged.

Always provide:
- correctedVersion: a clean, properly written ${
      mode === 'code' ? 'code snippet (with brief plain comments if helpful)' : 'prompt'
    }
- keyDifferences: 1 to 3 simple comparisons showing what they had, the better way, and why in plain everyday English
- encouragementTip: one memorable takeaway for next time
- previewNote: a short 1-sentence note describing what an AI would actually do differently with the corrected version.`;

    const schema = {
      type: 'object',
      properties: {
        meaningScore: {
          type: 'integer',
          description: 'Honest 0 to 100 score for how closely the attempt matches the intended meaning.',
        },
        status: {
          type: 'string',
          description: 'Must be exactly one of: needs_work, acceptable, strong.',
        },
        acceptsAsWorking: {
          type: 'boolean',
          description: 'True if meaningScore is 60 or higher.',
        },
        verdictTitle: {
          type: 'string',
          description: 'Plain-English verdict title.',
        },
        patientMessage: {
          type: 'string',
          description: 'Two gentle sentences explaining the score and why the correction helps them learn.',
        },
        correctedVersion: {
          type: 'string',
          description: 'The clean corrected code or prompt.',
        },
        keyDifferences: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              area: { type: 'string' },
              whatYouHad: { type: 'string' },
              betterWay: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['area', 'whatYouHad', 'betterWay', 'reason'],
          },
        },
        encouragementTip: {
          type: 'string',
          description: 'One practical lesson to remember next time.',
        },
        previewNote: {
          type: 'string',
          description: 'How an AI responds better with the corrected version.',
        },
      },
      required: [
        'meaningScore',
        'status',
        'acceptsAsWorking',
        'verdictTitle',
        'patientMessage',
        'correctedVersion',
        'keyDifferences',
        'encouragementTip',
        'previewNote',
      ],
    };

    const userMessage = [
      contextLabel ? `Lesson context: ${contextLabel}` : '',
      `Type: ${mode === 'code' ? 'Code with meaning' : 'Prompt wording'}`,
      `What the person meant: "${intendedMeaning}"`,
      `What the person wrote:\n${userAttempt}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await runStructuredInteraction<{
      meaningScore: number;
      status: string;
      acceptsAsWorking: boolean;
      verdictTitle: string;
      patientMessage: string;
      correctedVersion: string;
      keyDifferences: Array<{ area: string; whatYouHad: string; betterWay: string; reason: string }>;
      encouragementTip: string;
      previewNote: string;
    }>(systemInstruction, userMessage, schema, 'check-attempt');

    const clampedScore = Math.max(0, Math.min(100, Math.round(result.meaningScore)));
    const normalizedStatus =
      clampedScore >= 80 ? 'strong' : clampedScore >= 60 ? 'acceptable' : 'needs_work';

    res.json({
      ...result,
      meaningScore: clampedScore,
      status: normalizedStatus,
      acceptsAsWorking: clampedScore >= 60,
    });
  } catch (err) {
    console.error('Error in /api/check-attempt:', err);
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/preview-ai-reply', async (req: Request, res: Response) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'No prompt provided to preview.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(401).json({
        error: 'Please check that your Gemini API key is configured in Settings > Secrets.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction:
        'Respond naturally, helpfully, and concisely in plain English to the user request. Keep the reply easy to read (under 200 words) so a beginner can immediately see the benefit of their well-crafted prompt.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json({ reply: interaction.output_text?.trim() || 'No reply text was generated.' });
  } catch (err) {
    console.error('Error in /api/preview-ai-reply:', err);
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlainAsk server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
