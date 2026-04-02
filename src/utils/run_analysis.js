const aiProactiveService = require('../services/aiProactiveService');

async function run() {
    const TEST_EMPRESA_ID = '00000000-0000-0000-0000-000000000000';
    console.log(`🚀 Iniciando análise manual de IA Proativa para empresa: ${TEST_EMPRESA_ID}...`);
    await aiProactiveService.analyzeAndNotify(TEST_EMPRESA_ID);
    console.log('✅ Análise concluída.');
    process.exit(0);
}

run();
