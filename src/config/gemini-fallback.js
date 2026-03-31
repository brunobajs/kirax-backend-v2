// Configuração Fallback para Gemini (quando API não está disponível)

// Função de fallback para chat
async function chatWithAI(prompt, context = '') {
  // Respostas simuladas baseadas no contexto
  const responses = {
    'oi': 'Olá! Sou o assistente IA do Kirax CRM. Como posso ajudar com seu negócio hoje?',
    'lead': 'Para cadastrar um novo lead, vá em Leads > Novo Lead. Preencha nome, email e telefone. O sistema automaticamente qualificará o lead.',
    'venda': 'O pipeline de vendas do Kirax CRM ajuda a acompanhar cada etapa: Lead > Qualificação > Proposta > Negociação > Fechamento.',
    'relatorio': 'Você pode acessar relatórios em Dashboard > Analytics. Veja métricas de conversão, performance e previsão de receita.',
    'default': `Entendi sua solicitação sobre "${prompt}". Como assistente do Kirax CRM, estou aqui para ajudar com gestão de leads, automação de vendas e otimização do seu CRM. Que aspecto específico você gostaria de explorar?`
  };

  // Procurar resposta baseada em palavras-chave
  const lowerPrompt = prompt.toLowerCase();
  let response = responses.default;
  
  for (const [key, value] of Object.entries(responses)) {
    if (lowerPrompt.includes(key)) {
      response = value;
      break;
    }
  }

  // Adicionar contexto personalizado
  if (context) {
    response = `[Contexto: ${context.substring(0, 100)}...] ${response}`;
  }

  return response;
}

// Função de fallback para embeddings
async function generateEmbeddings(text) {
  // Gerar hash simples como embedding simulado
  const hash = text.split('').reduce((acc, char) => {
    return acc + char.charCodeAt(0);
  }, 0);
  
  // Gerar vetor de 768 dimensões (tamanho padrão)
  const embedding = [];
  for (let i = 0; i < 768; i++) {
    embedding.push(Math.sin(hash + i) * 0.1);
  }
  
  return embedding;
}

module.exports = {
  chatWithAI,
  generateEmbeddings
};
