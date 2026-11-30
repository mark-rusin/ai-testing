import Groq from 'groq-sdk';
import { ILlmProvider, CodeReviewRequest } from '../types';
import { CODE_REVIEW_PROMPT } from '../prompts/review-prompt';

export class GroqLlmProvider implements ILlmProvider {
  private client: Groq;
  private model: string;

  constructor() {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY не найден в файле .env!");
    }
    this.client = new Groq({ apiKey });
    this.model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  }

  async analyzeCode(request: CodeReviewRequest): Promise<string> {
    const promptText = CODE_REVIEW_PROMPT
      .replace('{codeSnippet}', request.codeSnippet)
      .replace(/{language}/g, request.language || 'typescript');

    const response = await this.client.chat.completions.create({
      messages: [{ role: 'user', content: promptText }],
      model: this.model,
      temperature: 0.1,
    });

    return response.choices?.[0]?.message?.content || 'Получен пустой ответ.';
  }
}