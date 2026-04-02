require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const mockDatabase = require('./database-mock');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

// Verificação para desenvolvimento
if (!supabaseUrl || supabaseUrl.includes('SEU_PROJETO')) {
  console.warn('⚠️ Supabase não configurado. Usando banco de dados simulado.');
  console.warn('   Para configurar Supabase:');
  console.warn('   1. Vá para https://supabase.com');
  console.warn('   2. Crie novo projeto');
  console.warn('   3. Copie URL e keys de Settings > API');
  console.warn('   4. Atualize seu arquivo .env');
  module.exports = mockDatabase;
  return;
}

// Criar cliente Supabase real
try {
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
  console.log('✅ Supabase conectado com sucesso');
  module.exports = supabase;
} catch (error) {
  console.warn('⚠️ Erro ao conectar Supabase, usando modo simulado:', error.message);
  module.exports = mockDatabase;
}
