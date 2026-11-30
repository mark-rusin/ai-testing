import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { GroqLlmProvider } from './services/groq-provider';

dotenv.config();

async function main() {
  // Путь к файлу автотеста
  const targetFilePath = path.join(process.cwd(), 'tests', 'saucedemo.spec.ts');

  if (!fs.existsSync(targetFilePath)) {
    console.error(`❌ Файл не найден по пути: ${targetFilePath}`);
    console.log('Создайте папку tests и положите туда файл saucedemo.spec.ts');
    return;
  }

  // Чтение кода из файла
  const codeToReview = fs.readFileSync(targetFilePath, 'utf-8');

  console.log(`🚀 Запуск QA Code Reviewer для файла: ${targetFilePath}...`);

  try {
    const reviewer = new GroqLlmProvider();
    const reviewResult = await reviewer.analyzeCode({
      codeSnippet: codeToReview,
      language: 'typescript'
    });

    const reportPath = path.join(process.cwd(), 'review-report.md');
    fs.writeFileSync(reportPath, reviewResult, 'utf-8');

    console.log(`✅ Ревью завершено! Отчет сохранен в файл: review-report.md\n`);
  } catch (error) {
    console.error('❌ Ошибка при выполнении ревью:', error);
  }
}

main();