import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_MATERIALS = [
  'nhua-pet',
  'giay-carton',
  'lon-kim-loai',
  'thuy-tinh',
  'hop-giay-trang-nhua',
  'pin-dien-tu',
  'tui-nilon',
  'rac-huu-co',
  'khong-tai-che',
] as const;

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const app = express();
app.use(express.json({ limit: '10mb' }));

app.post('/api/scan', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  try {
    const { imageBase64, mimeType } = req.body as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Thiếu dữ liệu ảnh đầu vào.' });
      return;
    }

    const safeMime =
      typeof mimeType === 'string' && ALLOWED_MIME_TYPES.includes(mimeType)
        ? mimeType
        : 'image/jpeg';

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
    if (cleanBase64.length < 100 || cleanBase64.length > 8_500_000) {
      res.status(400).json({ error: 'Kích thước ảnh không hợp lệ (tối đa 6MB sau nén).' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Chưa cấu hình khóa dịch vụ AI trên máy chủ. Vui lòng kiểm tra mục Secrets.',
      });
      return;
    }

    const promptText = `Bạn là bộ nhận diện chất liệu rác thải của EcoScan (Việt Nam).
Hãy quan sát kỹ vật phẩm chính trong ảnh và phân loại chính xác vào MỘT trong các mã chất liệu sau:
- nhua-pet: Chai nhựa PET, ly nhựa trong suốt, can nhựa sạch
- giay-carton: Thùng carton, hộp giấy kraft, giấy văn phòng, báo cũ
- lon-kim-loai: Lon nhôm nước ngọt/bia, hộp thiếc, nắp kim loại
- thuy-tinh: Chai lọ thủy tinh, hũ thủy tinh
- hop-giay-trang-nhua: Vật liệu ghép nhiều lớp như hộp sữa Tetra Pak, ly giấy tráng nhựa PE, gói snack tráng nhôm
- pin-dien-tu: Pin tiểu, pin sạc, củ sạc, tai nghe, rác thải điện tử nhỏ
- tui-nilon: Túi nilon, màng bọc nhựa mềm
- rac-huu-co: Thức ăn thừa, vỏ trái cây, bã cà phê, lá cây
- khong-tai-che: Rác thải y tế, khẩu trang dùng 1 lần, hộp xốp bẩn, đồ sành sứ vỡ hoặc vật phẩm không thể tái chế

Trả về JSON đúng schema yêu cầu bằng tiếng Việt ngắn gọn, dễ hiểu. Nếu ảnh quá mờ, tối, không rõ vật phẩm hoặc là vật liệu ghép nhiều lớp khó xác định, hãy đặt confidence thấp (< 70) và needsConfirmation = true để người dùng xác nhận lại.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: safeMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      system_instruction:
        'Bạn là chuyên gia phân loại rác tái chế tại Việt Nam. Luôn trả lời súc tích, chính xác, trung thực về độ tin cậy và hướng dẫn sơ chế thực tế.',
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            materialId: {
              type: 'string',
              enum: [...ALLOWED_MATERIALS],
              description: 'Mã chất liệu chuẩn khớp với thư viện EcoScan',
            },
            detectedItem: {
              type: 'string',
              description: 'Tên cụ thể món đồ trong ảnh bằng tiếng Việt (ví dụ: Chai nước khoáng nhựa PET 500ml)',
            },
            confidence: {
              type: 'number',
              description: 'Độ tin cậy từ 0 đến 100',
            },
            recyclable: {
              type: 'boolean',
              description: 'Có thể tái chế tại điểm thu gom thông thường hay không',
            },
            needsConfirmation: {
              type: 'boolean',
              description: 'true nếu ảnh mờ, nhiều vật phẩm hoặc là vật liệu ghép dễ nhầm',
            },
            reasoning: {
              type: 'string',
              description: 'Lý do ngắn gọn 1 câu vì sao nhận diện ra chất liệu này',
            },
            quickPrepTips: {
              type: 'array',
              items: { type: 'string' },
              description: '2 đến 4 bước sơ chế cụ thể cho món đồ này',
            },
          },
          required: [
            'materialId',
            'detectedItem',
            'confidence',
            'recyclable',
            'needsConfirmation',
            'reasoning',
            'quickPrepTips',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Mô hình AI không trả về kết quả hợp lệ.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      materialId: string;
      detectedItem: string;
      confidence: number;
      recyclable: boolean;
      needsConfirmation: boolean;
      reasoning: string;
      quickPrepTips: string[];
    };

    const safeMaterialId = ALLOWED_MATERIALS.includes(
      parsed.materialId as (typeof ALLOWED_MATERIALS)[number]
    )
      ? parsed.materialId
      : 'khong-tai-che';

    const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 0)));
    const durationMs = Date.now() - startedAt;

    res.json({
      materialId: safeMaterialId,
      detectedItem: String(parsed.detectedItem || 'Vật phẩm chưa rõ tên').slice(0, 120),
      confidence,
      recyclable: Boolean(parsed.recyclable),
      needsConfirmation: Boolean(parsed.needsConfirmation || confidence < 70 || safeMaterialId === 'hop-giay-trang-nhua'),
      reasoning: String(parsed.reasoning || '').slice(0, 300),
      quickPrepTips: Array.isArray(parsed.quickPrepTips)
        ? parsed.quickPrepTips.slice(0, 5).map((t) => String(t).slice(0, 160))
        : [],
      durationMs,
    });
  } catch (error) {
    console.error('Scan API error:', error);
    const message = error instanceof Error ? error.message : 'Lỗi không xác định khi phân tích ảnh.';
    res.status(500).json({
      error: `Không thể phân tích ảnh lúc này: ${message}`,
    });
  }
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'ecoscan-api' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoScan server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EcoScan server:', err);
  process.exit(1);
});
