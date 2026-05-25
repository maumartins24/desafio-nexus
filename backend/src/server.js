const express = require('express')
const cors = require('cors')
const pool = require('./db')

const app = express()
app.use(cors())
app.use(express.json())

// ============================================
// AGENDAMENTOS (com filtros)
// ============================================
app.get('/agendamentos', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100
    const offset = parseInt(req.query.offset) || 0
    const status = req.query.status ? req.query.status.split(',') : []
    const tipo_exame = req.query.tipo_exame ? req.query.tipo_exame.split(',') : []
    const cidade = req.query.cidade ? req.query.cidade.split(',') : []

    const condicoes = []
    const valores = []
    let idx = 1

    if (status.length > 0) {
      condicoes.push(`status = ANY($${idx}::text[])`)
      valores.push(status)
      idx++
    }
    if (tipo_exame.length > 0) {
      condicoes.push(`tipo_exame = ANY($${idx}::text[])`)
      valores.push(tipo_exame)
      idx++
    }
    if (cidade.length > 0) {
      condicoes.push(`cidade_preferencia = ANY($${idx}::text[])`)
      valores.push(cidade)
      idx++
    }

    const where = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : ''
    valores.push(limit, offset)

    const result = await pool.query(`
      SELECT 
        id, ticket, solicitante, data_solicitacao,
        etapa_atual, status, nome_colaborador, 
        tipo_exame, data_exame, cidade_preferencia,
        status_sla_agendamento
      FROM central_teste.base_geral 
      ${where}
      ORDER BY data_solicitacao DESC, id DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, valores)

    res.json(result.rows)
  } catch (error) {
    console.error(error)
    res.status(500).json({ erro: 'Falha ao buscar agendamentos' })
  }
})

// ============================================
// CONVOCAÇÕES (com filtros)
// ============================================
app.get('/convocacoes', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100
    const offset = parseInt(req.query.offset) || 0
    const exame = req.query.exame ? req.query.exame.split(',') : []
    const situacao = req.query.situacao ? req.query.situacao.split(',') : []
    const estado = req.query.estado ? req.query.estado.split(',') : []

    const condicoes = []
    const valores = []
    let idx = 1

    if (exame.length > 0) {
      condicoes.push(`exame = ANY($${idx}::text[])`)
      valores.push(exame)
      idx++
    }
    if (situacao.length > 0) {
      condicoes.push(`situacao = ANY($${idx}::text[])`)
      valores.push(situacao)
      idx++
    }
    if (estado.length > 0) {
      condicoes.push(`estado_unidade = ANY($${idx}::text[])`)
      valores.push(estado)
      idx++
    }

    const where = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : ''
    valores.push(limit, offset)

    const result = await pool.query(`
      SELECT 
        cargo, nome, matricula, exame,
        ultimo_pedido, data_resultado, periodicidade,
        refazer_em, dt_admissao, situacao,
        cidade_unidade, estado_unidade
      FROM relacionamento_teste.convocacao_de_exames_geral
      ${where}
      ORDER BY ultimo_pedido DESC NULLS LAST
      LIMIT $${idx} OFFSET $${idx + 1}
    `, valores)
    res.json(result.rows)
  } catch (error) {
    console.error(error)
    res.status(500).json({ erro: 'Falha ao buscar convocacoes' })
  }
})

// ============================================
// RELAÇÃO (JOIN com filtros)
// ============================================
app.get('/relacao', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100
    const offset = parseInt(req.query.offset) || 0
    const exame_convocado = req.query.exame_convocado ? req.query.exame_convocado.split(',') : []
    const situacao_geral = req.query.situacao_geral ? req.query.situacao_geral.split(',') : []

    const condicoes = []
    const valores = []
    let idx = 1

    if (exame_convocado.length > 0) {
      condicoes.push(`c.exame = ANY($${idx}::text[])`)
      valores.push(exame_convocado)
      idx++
    }

    let havingClause = ''
    if (situacao_geral.length > 0) {
      const placeholders = situacao_geral.map((_, i) => `$${idx + i}`).join(',')
      havingClause = `WHERE situacao_geral IN (${placeholders})`
      valores.push(...situacao_geral)
      idx += situacao_geral.length
    }

    const where = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : ''
    valores.push(limit, offset)

    const result = await pool.query(`
      SELECT * FROM (
        SELECT 
          c.nome AS colaborador,
          c.matricula,
          c.cargo,
          c.cidade_unidade,
          c.exame AS exame_convocado,
          c.ultimo_pedido AS data_convocacao,
          c.situacao AS situacao_convocacao,
          b.tipo_exame AS exame_agendado,
          b.data_solicitacao,
          b.data_exame,
          b.status AS status_agendamento,
          b.status_sla_agendamento,
          CASE 
            WHEN b.id IS NULL THEN 'Pendente'
            WHEN b.status = 'Concluído' THEN 'Concluído'
            ELSE 'Em andamento'
          END AS situacao_geral
        FROM relacionamento_teste.convocacao_de_exames_geral c
        LEFT JOIN central_teste.base_geral b 
          ON UPPER(TRIM(c.nome)) = UPPER(TRIM(b.nome_colaborador))
          AND UPPER(TRIM(c.exame)) = UPPER(TRIM(b.tipo_exame))
        ${where}
      ) AS sub
      ${havingClause}
      ORDER BY data_convocacao DESC NULLS LAST
      LIMIT $${idx} OFFSET $${idx + 1}
    `, valores)

    res.json(result.rows)
  } catch (error) {
    console.error(error)
    res.status(500).json({ erro: 'Falha ao buscar relação' })
  }
})

// ============================================
// FILTROS DISPONÍVEIS
// ============================================
app.get('/filtros-disponiveis', async (req, res) => {
  try {
    const [
      statusAgend, tiposAgend, cidadesAgend,
      examesConv, situacoesConv, estadosConv
    ] = await Promise.all([
      pool.query(`SELECT DISTINCT status FROM central_teste.base_geral WHERE status IS NOT NULL ORDER BY status`),
      pool.query(`SELECT DISTINCT tipo_exame FROM central_teste.base_geral WHERE tipo_exame IS NOT NULL ORDER BY tipo_exame`),
      pool.query(`SELECT DISTINCT cidade_preferencia FROM central_teste.base_geral WHERE cidade_preferencia IS NOT NULL ORDER BY cidade_preferencia LIMIT 30`),
      pool.query(`SELECT DISTINCT exame FROM relacionamento_teste.convocacao_de_exames_geral WHERE exame IS NOT NULL ORDER BY exame`),
      pool.query(`SELECT DISTINCT situacao FROM relacionamento_teste.convocacao_de_exames_geral WHERE situacao IS NOT NULL ORDER BY situacao`),
      pool.query(`SELECT DISTINCT estado_unidade FROM relacionamento_teste.convocacao_de_exames_geral WHERE estado_unidade IS NOT NULL ORDER BY estado_unidade`)
    ])

    res.json({
      agendamentos: {
        status: statusAgend.rows.map(r => r.status),
        tipo_exame: tiposAgend.rows.map(r => r.tipo_exame),
        cidade: cidadesAgend.rows.map(r => r.cidade_preferencia)
      },
      convocacoes: {
        exame: examesConv.rows.map(r => r.exame),
        situacao: situacoesConv.rows.map(r => r.situacao),
        estado: estadosConv.rows.map(r => r.estado_unidade)
      },
      relacao: {
        exame_convocado: examesConv.rows.map(r => r.exame),
        situacao_geral: ['Pendente', 'Em andamento', 'Concluído']
      }
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ erro: 'Falha ao buscar filtros' })
  }
})

// ============================================
// ESTATÍSTICAS GERAIS
// ============================================
app.get('/estatisticas', async (req, res) => {
  try {
    const [totais, porStatus, porTipo, porCidade, porSla, relacao] = await Promise.all([
      pool.query(`
        SELECT 
          (SELECT COUNT(*) FROM central_teste.base_geral) AS total_agendamentos,
          (SELECT COUNT(*) FROM relacionamento_teste.convocacao_de_exames_geral) AS total_convocacoes
      `),
      pool.query(`
        SELECT status, COUNT(*) as total 
        FROM central_teste.base_geral 
        WHERE status IS NOT NULL
        GROUP BY status
        ORDER BY total DESC
      `),
      pool.query(`
        SELECT tipo_exame, COUNT(*) as total 
        FROM central_teste.base_geral 
        WHERE tipo_exame IS NOT NULL
        GROUP BY tipo_exame
        ORDER BY total DESC
        LIMIT 8
      `),
      pool.query(`
        SELECT cidade_preferencia as cidade, COUNT(*) as total 
        FROM central_teste.base_geral 
        WHERE cidade_preferencia IS NOT NULL
        GROUP BY cidade_preferencia
        ORDER BY total DESC
        LIMIT 8
      `),
      pool.query(`
        SELECT status_sla_agendamento as sla, COUNT(*) as total 
        FROM central_teste.base_geral 
        WHERE status_sla_agendamento IS NOT NULL
        GROUP BY status_sla_agendamento
        ORDER BY total DESC
      `),
      pool.query(`
        SELECT 
          CASE 
            WHEN b.id IS NULL THEN 'Sem agendamento'
            ELSE 'Com agendamento'
          END AS situacao,
          COUNT(*) as total
        FROM relacionamento_teste.convocacao_de_exames_geral c
        LEFT JOIN central_teste.base_geral b 
          ON UPPER(TRIM(c.nome)) = UPPER(TRIM(b.nome_colaborador))
          AND UPPER(TRIM(c.exame)) = UPPER(TRIM(b.tipo_exame))
        GROUP BY 
          CASE 
            WHEN b.id IS NULL THEN 'Sem agendamento'
            ELSE 'Com agendamento'
          END
      `)
    ])

    res.json({
      total_agendamentos: parseInt(totais.rows[0].total_agendamentos),
      total_convocacoes: parseInt(totais.rows[0].total_convocacoes),
      por_status: porStatus.rows,
      por_tipo_exame: porTipo.rows,
      por_cidade: porCidade.rows,
      por_sla: porSla.rows,
      relacao_convocacoes: relacao.rows
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ erro: 'Falha ao buscar estatísticas' })
  }
})

app.listen(3001, () => {
  console.log('Backend rodando em http://localhost:3001')
})