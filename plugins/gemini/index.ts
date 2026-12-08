import { GoogleGenAI } from '@google/genai';
import { PluginConfigError, TransientPluginError, type LlmProvider, type LlmRequest, type PluginContext } from '../../src/framework/core/plugins/types';

/**
 * LLM Gemini. API key lấy từ secret của tenant ("gemini.apiKey"); nếu server được cấu hình
 * khóa dùng chung (sharedApiKey) thì dùng khi tenant chưa nhập khóa riêng.
 */
export const createGeminiProvider = (opts: { sharedApiKey?: string; model?: string } = {}): LlmProvider => ({
  id: 'gemini',
  kind: 'llm',
  displayName: 'Google Gemini',
  secrets: [{ key: 'apiKey', label: 'Gemini API key', required: !opts.sharedApiKey }],
  async generate(ctx: PluginContext, req: LlmRequest) {
    const apiKey = ctx.secrets.get('apiKey') ?? opts.sharedApiKey;
    if (!apiKey) throw new PluginConfigError('Tenant chưa nhập Gemini API key.', 'gemini');
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: opts.model ?? 'gemini-2.5-flash',
        contents: req.prompt,
        config: {
          ...(req.system ? { systemInstruction: req.system } : {}),
          ...(req.json ? { responseMimeType: 'application/json' } : {}),
          maxOutputTokens: req.maxOutputTokens ?? 1024,
          abortSignal: ctx.signal
        }
      });
      return res.text ?? '';
    } catch (e) {
      ctx.log.warn('Gemini lỗi', { message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' });
      throw new TransientPluginError('Gemini tạm thời không trả lời.', 'gemini');
    }
  }
});
