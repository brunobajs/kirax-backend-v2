const { chatWithAI } = require('../config/gemini');
const supabase = require('../config/supabase');

class AIProactiveService {
  /**
   * Analisa os dados de uma empresa e gera insights proativos
   * @param {string} empresa_id 
   */
  async analyzeAndNotify(empresa_id) {
    try {
      console.log(`[AI Proativa] Iniciando análise para empresa: ${empresa_id}`);

      // 1. Coletar dados de múltiplos módulos
      const [
        { data: leads },
        { data: deals },
        { data: transactions },
        { data: products },
        { data: loads }
      ] = await Promise.all([
        supabase.from('leads').select('*').eq('empresa_id', empresa_id).limit(10),
        supabase.from('deals').select('*').eq('empresa_id', empresa_id).limit(10),
        supabase.from('transacoes').select('*').eq('empresa_id', empresa_id).order('data_transacao', { ascending: false }).limit(20),
        supabase.from('produtos').select('*').eq('empresa_id', empresa_id).filter('estoque_atual', 'lt', 'estoque_minimo'),
        supabase.from('cargas').select('*').eq('empresa_id', empresa_id).limit(5)
      ]);

      // 2. Construir contexto para a IA
      const context = {
        leads_recentes: leads?.length || 0,
        negocios_ativos: deals?.length || 0,
        transacoes_recentes: transactions?.length || 0,
        produtos_baixo_estoque: products?.length || 0,
        cargas_pendentes: loads?.filter(l => l.status === 'aberta').length || 0
      };

      const prompt = `Analise os seguintes dados do CRM/ERP e gere 3 insights de negócio proativos e acionáveis.
      
      Dados atuais:
      ${JSON.stringify(context, null, 2)}

      Detalhes Relevantes:
      - Transações: ${JSON.stringify(transactions?.slice(0, 5))}
      - Produtos Críticos: ${JSON.stringify(products)}

      Responda APENAS com um array JSON no seguinte formato:
      [
        {
          "titulo": "Título Curto",
          "mensagem": "Descrição detalhada do insight ou recomendação",
          "tipo": "insight|alerta|sugestao",
          "prioridade": "baixa|media|alta"
        }
      ]`;

      // 3. Obter resposta da IA
      const response = await chatWithAI(prompt);
      let insights = [];

      try {
        // Extrair o array JSON da resposta (lidar com textos extras da IA)
        const jsonMatch = response.match(/\[\s*\{[\s\S]*\}\s*\]/);
        if (jsonMatch) {
          insights = JSON.parse(jsonMatch[0]);
        } else {
          // Fallback se não encontrar o padrão de array
          const cleanResponse = response.replace(/```json|```/g, '').trim();
          insights = JSON.parse(cleanResponse);
        }
      } catch (e) {
        console.error('[AI Proativa] Erro ao processar JSON da IA:', e.message);
        console.log('[AI Proativa] Resposta bruta da IA:', response);
        return;
      }

      // 4. Salvar insights no banco de dados
      if (Array.isArray(insights)) {
        for (const insight of insights) {
          await supabase
            .from('notificacoes_ia')
            .insert({
              empresa_id,
              titulo: insight.titulo,
              mensagem: insight.mensagem,
              tipo: insight.tipo || 'insight',
              prioridade: insight.prioridade || 'media',
              created_at: new Date().toISOString()
            });
        }
      }

      console.log(`[AI Proativa] ${insights.length} insights gerados para empresa: ${empresa_id}`);
    } catch (error) {
      console.error(`[AI Proativa] Falha na análise da empresa ${empresa_id}:`, error.message);
    }
  }

  /**
   * Executa a análise para todas as empresas ativas
   */
  async runGlobalAnalysis() {
    try {
      const { data: empresas, error } = await supabase
        .from('empresas')
        .select('id');

      if (error) throw error;

      for (const empresa of empresas) {
        await this.analyzeAndNotify(empresa.id);
      }
    } catch (error) {
      console.error('[AI Proativa] Erro na análise global:', error.message);
    }
  }
}

module.exports = new AIProactiveService();
