import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '25mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// API endpoint for deep AI Banknote Verification
app.post('/api/verify-banknote', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', denomination } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in environment secrets.'
      });
    }

    if (!imageBase64) {
      return res.status(400).json({ error: 'Missing imageBase64 data.' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    const systemPrompt = `You are an expert currency inspection specialist for the National Bank of Ethiopia (NBE).
You analyze images of Ethiopian Birr (ETB) banknotes (5, 10, 50, 100, 200 ETB) according to official NBE Banknote Fitness and Recirculation Directives:
1. Denomination identification: 5 ETB, 10 ETB, 50 ETB, 100 ETB, 200 ETB.
2. Fitness evaluation:
   - FIT: Clean, crisp note, no tear > 15 mm, no hole > 10 mm², no heavy stains, no graffiti. Recirculation approved. Payout: 100% face value.
   - UNFIT: Genuine note with tear > 15 mm, hole > 10 mm², severe soil/stains, scotch tape, or burnt edges. Eligible for 100% face value exchange at commercial bank counter, withdrawn from circulation.
   - EXCHANGEABLE: Mutilated note:
     * 3/4 or more remaining: 100% face value.
     * 1/4 to 3/4 remaining (half note) with visible serial number: 50% face value.
     * Less than 1/4 remaining: 0 ETB (Unfit, non-exchangeable).
   - NON-EXCHANGEABLE: Political, religious, or defamatory writings/drawings: 0 ETB (Strictly rejected under NBE rules).
   - CHECK WITH UV: Suspicious paper brightness, missing Lion watermark, abnormal color, or serial discrepancy. Flag for UV verification.
Return structured JSON.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: `Inspect this Ethiopian Birr note (claimed/selected denomination: ${denomination || 'detect'} ETB). Assess condition, tears, holes, soiling, and authenticity under NBE directives. Output valid JSON.`,
        },
      ],
      system_instruction: systemPrompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedDenomination: { type: 'number', description: 'Detected face value: 5, 10, 50, 100, or 200' },
            status: { type: 'string', description: 'FIT, UNFIT, EXCHANGEABLE, or CHECK WITH UV' },
            payout: { type: 'number', description: 'Estimated payout in ETB' },
            confidence: { type: 'number', description: 'Confidence between 0 and 1' },
            defects: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', description: 'tear, hole, stain, writing, missing_portion, or uv_anomaly' },
                  severity: { type: 'string', description: 'minor, moderate, or severe' },
                  description: { type: 'string', description: 'Detail on location and dimension' },
                },
                required: ['type', 'severity', 'description'],
              },
            },
            securityFeatures: {
              type: 'object',
              properties: {
                watermarkVisible: { type: 'boolean' },
                securityThreadVisible: { type: 'boolean' },
                serialNumberIntact: { type: 'boolean' },
                paperTextureAuthentic: { type: 'boolean' },
              },
              required: ['watermarkVisible', 'securityThreadVisible', 'serialNumberIntact', 'paperTextureAuthentic'],
            },
            explanation: { type: 'string', description: 'Plain English NBE directive explanation' },
            nbeRuleCitation: { type: 'string', description: 'Specific NBE rule or guideline referenced' },
          },
          required: ['detectedDenomination', 'status', 'payout', 'confidence', 'defects', 'securityFeatures', 'explanation', 'nbeRuleCitation'],
        },
      },
      store: false,
    });

    const outputText = interaction.output_text?.trim() || '{}';
    const analysis = JSON.parse(outputText);
    return res.json({ success: true, analysis });
  } catch (error: any) {
    console.error('Gemini verification error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to analyze banknote with Gemini'
    });
  }
});

// API endpoint for fast automated Note Identification
app.post('/api/identify-note', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in environment secrets.'
      });
    }

    if (!imageBase64) {
      return res.status(400).json({ error: 'Missing imageBase64 data.' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    const systemPrompt = `You are an automated Ethiopian Birr banknote denomination identification scanner.
Recognize the Ethiopian banknote denomination from image visual features:
- 200 ETB: Violet/purple palette, dove of peace emblem, '200' numerals, 'ሁለት መቶ ብር'.
- 100 ETB: Cyan/light blue palette, Fasilides Gondar Castle (Enkulal Gemb), '100' numerals, 'አንድ መቶ ብር'.
- 50 ETB: Emerald green/olive palette, modern agriculture tractor, '50' numerals, 'ሃምሳ ብር'.
- 10 ETB: Warm amber/brown palette, coffee beans harvesting and camel, '10' numerals, 'አስር ብር'.
- 5 ETB: Blue/grey palette, cattle and coffee picking, '5' numerals, 'አምስት ብር'.
Return structured JSON with identified denomination, confidence (0.0 to 1.0), series, visualMotifs array, and amharicText.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: 'Automatically identify the Ethiopian Birr denomination of this banknote.',
        },
      ],
      system_instruction: systemPrompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            denomination: { type: 'number', description: '5, 10, 50, 100, or 200' },
            confidence: { type: 'number', description: 'Confidence between 0 and 1' },
            series: { type: 'string', description: 'e.g. 2020 Modern Series or Legacy Series' },
            visualMotifs: {
              type: 'array',
              items: { type: 'string' },
              description: 'Key visual motifs detected (e.g. Castle, Tractor, Violet palette)',
            },
            amharicText: { type: 'string', description: 'Amharic denomination label' },
          },
          required: ['denomination', 'confidence', 'series', 'visualMotifs', 'amharicText'],
        },
      },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const outputText = interaction.output_text?.trim() || '{}';
    const identification = JSON.parse(outputText);
    return res.json({ success: true, identification });
  } catch (error: any) {
    console.error('Note identification error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to identify banknote'
    });
  }
});

// Status check endpoint
app.get('/api/status', (req, res) => {
  res.json({
    status: 'ok',
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    time: new Date().toISOString()
  });
});

// Mount Vite in dev or static files in production
const isProduction = process.env.NODE_ENV === 'production';
if (!isProduction) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
  });
}

const portNum = Number(process.env.PORT) || 3000;
app.listen(portNum, '0.0.0.0', () => {
  console.log(`ETB Cash Check server running on http://0.0.0.0:${portNum}`);
});
