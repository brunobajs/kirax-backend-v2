require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fallback = require('./gemini-fallback');

const apiKey = process.env.GEMINI_API_KEY;

let genAI = null;
let chatModel = null;
let embeddingModel = null;

// Tentar inicializar Gemini
if (apiKey && apiKey !== 'COLE_SUA_CHAVE_GEMINI_AQUI') {
  try {
    genAI = new GoogleGenerativeAI(apiKey);
    chatModel = genAI.getGenerativeModel({ model: 'gemini-pro' });
    embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    console.log('✅ Gemini API inicializada com sucesso');
  } catch (error) {
    console.warn('⚠️ Erro ao inicializar Gemini API, usando modo fallback:', error.message);
  }
} else {
  console.log('📝 Usando modo fallback (sem API key Gemini)');
}

const generationConfig = {
  temperature: parseFloat(process.env.TEMPERATURE) || 0.7,
  topK: 40,
  topP: 0.95,
  maxOutputTokens: parseInt(process.env.MAX_TOKENS) || 4096,
};

// Função para chat com IA
async function chatWithAI(prompt, context = '') {
  if (chatModel) {
    try {
      const fullPrompt = context ? `${context}\n\n${prompt}` : prompt;
      
      const result = await chatModel.generateContent({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig,
      });

      return result.response.text();
    } catch (error) {
      console.warn('⚠️ Erro na API Gemini, usando fallback:', error.message);
      return fallback.chatWithAI(prompt, context);
    }
  } else {
    return fallback.chatWithAI(prompt, context);
  }
}

// Função para gerar embeddings
async function generateEmbeddings(text) {
  if (embeddingModel) {
    try {
      const result = await embeddingModel.embedContent(text);
      return result.embedding.values;
    } catch (error) {
      console.warn('⚠️ Erro na API Gemini embeddings, usando fallback:', error.message);
      return fallback.generateEmbeddings(text);
    }
  } else {
    return fallback.generateEmbeddings(text);
  }
}

module.exports = {
  chatWithAI,
  generateEmbeddings,
  genAI
};
