// Banco de dados simulado para desenvolvimento

let mockData = {
  usuarios: [],
  empresas: [],
  leads: [],
  deals: [],
  conversas: [],
  ai_usage_logs: [],
  whatsapp_messages: [],
  payment_preferences: [],
  assinaturas: []
};

// Simula as operações do Supabase
const mockSupabase = {
  from: (table) => ({
    select: (columns = '*') => ({
      eq: (column, value) => ({
        single: () => {
          const data = mockData[table]?.find(item => item[column] === value);
          return Promise.resolve({ data, error: !data ? { code: 'PGRST116' } : null });
        },
        then: (resolve) => {
          const data = mockData[table]?.filter(item => item[column] === value) || [];
          return Promise.resolve({ data, error: null });
        }
      }),
      or: (condition) => ({
        limit: (limit) => ({
          range: (offset, offsetEnd) => ({
            then: (resolve) => {
              let data = mockData[table] || [];
              // Simulação simples de busca
              if (condition.includes('ilike')) {
                const searchTerm = condition.match(/ilike\.%([^%]+)%/)?.[1];
                if (searchTerm) {
                  data = data.filter(item => 
                    Object.values(item).some(val => 
                      String(val).toLowerCase().includes(searchTerm.toLowerCase())
                    )
                  );
                }
              }
              const paginatedData = data.slice(offset, offsetEnd + 1);
              return Promise.resolve({ data: paginatedData, error: null });
            }
          })
        })
      }),
      order: (column, options) => ({
        limit: (limit) => ({
          range: (offset, offsetEnd) => ({
            then: (resolve) => {
              let data = mockData[table] || [];
              if (options?.ascending === false) {
                data = data.reverse();
              }
              const paginatedData = data.slice(offset, offsetEnd + 1);
              return Promise.resolve({ data: paginatedData, error: null });
            }
          })
        })
      }),
      gte: (column, date) => ({
        then: (resolve) => {
          const data = mockData[table]?.filter(item => 
            new Date(item[column]) >= new Date(date)
          ) || [];
          return Promise.resolve({ data, error: null });
        }
      })
    }),
    insert: (data) => ({
      select: (columns = '*') => ({
        single: () => {
          const newItem = Array.isArray(data) ? data[0] : data;
          newItem.id = 'mock-' + Date.now();
          newItem.created_at = new Date().toISOString();
          
          if (!mockData[table]) mockData[table] = [];
          mockData[table].push(newItem);
          
          return Promise.resolve({ data: newItem, error: null });
        }
      })
    }),
    update: (data) => ({
      eq: (column, value) => ({
        eq: (column2, value2) => ({
          select: () => ({
            single: () => {
              const index = mockData[table]?.findIndex(item => 
                item[column] === value && item[column2] === value2
              );
              
              if (index >= 0) {
                mockData[table][index] = { 
                  ...mockData[table][index], 
                  ...data, 
                  updated_at: new Date().toISOString() 
                };
                return Promise.resolve({ data: mockData[table][index], error: null });
              }
              
              return Promise.resolve({ data: null, error: { code: 'PGRST116' } });
            }
          })
        })
      })
    }),
    delete: () => ({
      eq: (column, value) => ({
        then: () => {
          const initialLength = mockData[table]?.length || 0;
          mockData[table] = mockData[table]?.filter(item => item[column] !== value) || [];
          return Promise.resolve({ 
            error: mockData[table].length < initialLength ? null : { code: 'PGRST116' } 
          });
        }
      })
    })
  })
};

module.exports = mockSupabase;
