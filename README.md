Roda o servidor:
```bash
node src/server.js
```

O backend sobe em `http://localhost:3001`.

### 3. Frontend (em outro terminal)
```bash
cd frontend
npm install
npm run dev
```

O frontend sobe em `http://localhost:5173`.

## Endpoints

| Método | Rota                   | Descrição                                                                    |
|--------|------------------------|------------------------------------------------------------------------------|
| GET    | `/agendamentos`        | Lista paginada da tabela `base_geral`                                        |
| GET    | `/convocacoes`         | Lista paginada da tabela `convocacao_de_exames_geral`                        |
| GET    | `/relacao`             | JOIN entre as duas tabelas, mostrando o ciclo convocação → agendamento       |
| GET    | `/estatisticas`        | Métricas agregadas com `GROUP BY` para o dashboard                           |
| GET    | `/filtros-disponiveis` | Valores únicos (`SELECT DISTINCT`) usados pra montar os filtros dinâmicos    |

### Query parameters comuns

| Parâmetro    | Tipo   | Default | Descrição                  |
|--------------|--------|---------|----------------------------|
| `limit`      | int    | 100     | Quantos registros retornar |
| `offset`     | int    | 0       | A partir de qual posição   |
| `status`     | string | -       | Lista separada por vírgula (`?status=Concluído,Cancelado`) |
| `tipo_exame` | string | -       | Lista separada por vírgula |
| `cidade`     | string | -       | Lista separada por vírgula |

##  Decisões técnicas
- **Paginação no backend** com `LIMIT/OFFSET` em vez de carregar tudo: a `base_geral` tem 92k+ registros e a `convocacao_de_exames_geral` tem 179k+
- **Queries parametrizadas** com `$1`, `$2` em vez de interpolação de string — evita SQL Injection
- **`Promise.all`** nas estatísticas para rodar as 6 queries em paralelo, reduzindo o tempo de resposta
- **`ANY($1::text[])`** do PostgreSQL para filtros multi-valor, mais eficiente que múltiplos `OR`
- **`LEFT JOIN`** com `UPPER(TRIM())` nas chaves para tolerar diferenças de capitalização e espaços
- **Lazy loading** entre abas no frontend: o dashboard carrega imediatamente e as listagens só são buscadas quando o usuário entra na aba

## Dados
O banco contém duas tabelas em schemas distintos:

- `central_teste.base_geral` — agendamentos de exames (~92k registros)
- `relacionamento_teste.convocacao_de_exames_geral` — colaboradores convocados (~179k registros)

A relação entre elas é feita por nome do colaborador + tipo de exame.

## Autor
Mauricio Martins