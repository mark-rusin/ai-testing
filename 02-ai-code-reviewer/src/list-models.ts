import Groq from 'groq-sdk';
import dotenv from 'dotenv';

dotenv.config();

async function checkModels() {
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const models = await groq.models.list();
  console.log('📋 Доступные модели Groq:');
  models.data.forEach((m) => console.log(` - ${m.id}`));
}

checkModels();