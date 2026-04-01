const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

const TEST_EMPRESA_ID = '00000000-0000-0000-0000-000000000000'; // ID de teste padrão ou substitua pelo real
const TEST_USER_ID = '00000000-0000-0000-0000-000000000000';

async function seed() {
    console.log('🚀 Iniciando seeding de dados para Kirax...');

    try {
        // 1. Garantir que a empresa de teste existe
        const { data: empresa } = await supabase
            .from('empresas')
            .upsert({
                id: TEST_EMPRESA_ID,
                nome: 'Empresa de Teste Neural',
                slug: 'teste-neural',
                plano: 'enterprise',
                ativo: true
            })
            .select()
            .single();

        console.log('✅ Empresa de teste verificada.');

        // 2. Criar Leads
        const leadsData = [
            { id: '11111111-1111-1111-1111-111111111111', empresa_id: TEST_EMPRESA_ID, nome: 'Bruno Silva', empresa: 'LimpFlix Tech', email: 'bruno@limpflix.com', status: 'reuniao_agendada', valor: 50000 },
            { id: '22222222-2222-2222-2222-222222222222', empresa_id: TEST_EMPRESA_ID, nome: 'Ana Costa', empresa: 'Padaria Artesanal', email: 'ana@padaria.com', status: 'proposta_enviada', valor: 15000 },
            { id: '33333333-3333-3333-3333-333333333333', empresa_id: TEST_EMPRESA_ID, nome: 'Carlos Oliveira', empresa: 'Logística Express', email: 'carlos@express.com', status: 'novo', valor: 120000 }
        ];

        await supabase.from('leads').upsert(leadsData);
        console.log('✅ Leads criados.');

        // 3. Criar Deals
        const dealsData = [
            { empresa_id: TEST_EMPRESA_ID, lead_id: leadsData[0].id, titulo: 'Contrato de IA Anual', valor: 45000, estagio: 'proposta' },
            { empresa_id: TEST_EMPRESA_ID, lead_id: leadsData[1].id, titulo: 'PDV Inteligente', valor: 12000, estagio: 'negociacao' },
            { empresa_id: TEST_EMPRESA_ID, lead_id: leadsData[2].id, titulo: 'Otimização de Frotas', valor: 95000, estagio: 'qualificacao' }
        ];

        await supabase.from('deals').upsert(dealsData);
        console.log('✅ Negócios (Deals) criados.');

        // 4. Criar Transações (Financeiro)
        const transacoesData = [
            { empresa_id: TEST_EMPRESA_ID, tipo: 'receita', descricao: 'Mensalidade Setor A', valor: 12500, categoria: 'Assinaturas', metodo: 'PIX', data_transacao: new Date().toISOString() },
            { empresa_id: TEST_EMPRESA_ID, tipo: 'despesa', descricao: 'Servidores AWS', valor: 4200, categoria: 'Infraestrutura', metodo: 'Cartão', data_transacao: new Date().toISOString() },
            { empresa_id: TEST_EMPRESA_ID, tipo: 'despesa', descricao: 'Aluguel Escritório', valor: 3500, categoria: 'Operacional', metodo: 'Boleto', data_transacao: new Date().toISOString() }
        ];

        await supabase.from('transacoes').upsert(transacoesData);
        console.log('✅ Transações financeiras criadas.');

        // 5. Criar Cargas (Logística)
        const cargasData = [
            { empresa_id: TEST_EMPRESA_ID, cidade: 'São Paulo', status: 'em_transito', paletes_atuais: 12, paletes_maximos: 14 },
            { empresa_id: TEST_EMPRESA_ID, cidade: 'Rio de Janeiro', status: 'aberta', paletes_atuais: 5, paletes_maximos: 14 },
            { empresa_id: TEST_EMPRESA_ID, cidade: 'Curitiba', status: 'fechada', paletes_atuais: 14, paletes_maximos: 14 }
        ];

        await supabase.from('cargas').upsert(cargasData);
        console.log('✅ Cargas logísticas criadas.');

        console.log('✨ Seeding concluído com sucesso!');
    } catch (error) {
        console.error('❌ Erro durante o seeding:', error);
    }
}

seed();
