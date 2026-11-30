export interface CodeReviewRequest {
  codeSnippet: string;
  language?: string;
}

export interface ILlmProvider {
  analyzeCode(request: CodeReviewRequest): Promise<string>;
}