import { useState, useEffect, useRef, useCallback } from "react";
import "./App.css";

const API = "http://localhost:3001";
const PAGE_SIZE = 100;

const CONFIG_FILTROS = {
  agendamentos: [
    { campo: "status", label: "Status" },
    { campo: "tipo_exame", label: "Tipo de Exame" },
    { campo: "cidade", label: "Cidade" },
  ],
  convocacoes: [
    { campo: "exame", label: "Exame" },
    { campo: "situacao", label: "Situação" },
    { campo: "estado", label: "Estado" },
  ],
  relacao: [
    { campo: "exame_convocado", label: "Exame Convocado" },
    { campo: "situacao_geral", label: "Situação Geral" },
  ],
};

function FiltroGrupo({ label, opcoes, selecionados, onToggle, onLimpar }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const dropdownRef = useRef(null);

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    function handleClickFora(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setAberto(false);
        setBusca("");
      }
    }
    if (aberto) {
      document.addEventListener("mousedown", handleClickFora);
      return () => document.removeEventListener("mousedown", handleClickFora);
    }
  }, [aberto]);

  const termoBusca = busca.toLowerCase().trim();
  const opcoesFiltradas = termoBusca
    ? opcoes.filter((o) => String(o).toLowerCase().includes(termoBusca))
    : opcoes;

  // Selecionados sempre no topo
  const ordenadas = [
    ...opcoesFiltradas.filter((o) => selecionados.includes(o)),
    ...opcoesFiltradas.filter((o) => !selecionados.includes(o)),
  ];

  const totalSelecionados = selecionados.length;
  const resumo =
    totalSelecionados === 0
      ? "Todos"
      : totalSelecionados === 1
        ? selecionados[0]
        : `${totalSelecionados} selecionados`;

  return (
    <div className="dropdown-filtro" ref={dropdownRef}>
      <div className="dropdown-label">{label}</div>

      <button
        className={`dropdown-trigger ${aberto ? "aberto" : ""} ${totalSelecionados > 0 ? "ativo" : ""}`}
        onClick={() => setAberto(!aberto)}
      >
        <span className="dropdown-resumo">{resumo}</span>
        <span className="dropdown-arrow">▾</span>
      </button>

      {aberto && (
        <div className="dropdown-menu">
          {opcoes.length > 5 && (
            <div className="dropdown-busca-wrapper">
              <input
                type="text"
                className="dropdown-busca"
                placeholder={`Buscar ${label.toLowerCase()}...`}
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                autoFocus
              />
            </div>
          )}

          <div className="dropdown-lista">
            {ordenadas.length === 0 ? (
              <div className="dropdown-vazio">Nenhuma opção encontrada</div>
            ) : (
              ordenadas.map((opcao) => {
                const marcado = selecionados.includes(opcao);
                return (
                  <label key={opcao} className="dropdown-item">
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => onToggle(opcao)}
                    />
                    <span>{opcao}</span>
                  </label>
                );
              })
            )}
          </div>

          {totalSelecionados > 0 && (
            <div className="dropdown-rodape">
              <button className="dropdown-btn-limpar" onClick={onLimpar}>
                Limpar
              </button>
              <button
                className="dropdown-btn-aplicar"
                onClick={() => setAberto(false)}
              >
                Fechar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function App() {
  const [abaAtiva, setAbaAtiva] = useState("dashboard");
  const [estatisticas, setEstatisticas] = useState(null);
  const [filtrosDisponiveis, setFiltrosDisponiveis] = useState(null);
  const [filtrosAtivos, setFiltrosAtivos] = useState({
    agendamentos: {},
    convocacoes: {},
    relacao: {},
  });

  const [agendamentos, setAgendamentos] = useState([]);
  const [offsetAgend, setOffsetAgend] = useState(0);
  const [temMaisAgend, setTemMaisAgend] = useState(true);
  const [carregandoAgend, setCarregandoAgend] = useState(false);

  const [convocacoes, setConvocacoes] = useState([]);
  const [offsetConv, setOffsetConv] = useState(0);
  const [temMaisConv, setTemMaisConv] = useState(true);
  const [carregandoConv, setCarregandoConv] = useState(false);

  const [relacao, setRelacao] = useState([]);
  const [offsetRel, setOffsetRel] = useState(0);
  const [temMaisRel, setTemMaisRel] = useState(true);
  const [carregandoRel, setCarregandoRel] = useState(false);

  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [erro, setErro] = useState(null);
  const [filtro, setFiltro] = useState("");

  // CARGA INICIAL: estatísticas + filtros disponíveis
  useEffect(() => {
    async function carregarInicial() {
      try {
        const [resStats, resFiltros] = await Promise.all([
          fetch(`${API}/estatisticas`),
          fetch(`${API}/filtros-disponiveis`),
        ]);
        if (!resStats.ok || !resFiltros.ok)
          throw new Error("Falha ao buscar dados");
        const stats = await resStats.json();
        const filtros = await resFiltros.json();
        setEstatisticas(stats);
        setFiltrosDisponiveis(filtros);
      } catch (error) {
        console.error("Erro:", error);
        setErro(error.message);
      } finally {
        setCarregandoInicial(false);
      }
    }
    carregarInicial();
  }, []);

  // Helper pra montar a query string com filtros
  const montarQuery = useCallback(
    (aba, offset = 0) => {
      const params = new URLSearchParams();
      params.append("limit", PAGE_SIZE);
      params.append("offset", offset);

      const filtros = filtrosAtivos[aba] || {};
      Object.entries(filtros).forEach(([campo, valores]) => {
        if (valores && valores.length > 0) {
          params.append(campo, valores.join(","));
        }
      });
      return params.toString();
    },
    [filtrosAtivos],
  );

  // Toggle de filtro (adiciona/remove valor do array)
  function toggleFiltro(aba, campo, valor) {
    setFiltrosAtivos((prev) => {
      const atuais = prev[aba][campo] || [];
      const novos = atuais.includes(valor)
        ? atuais.filter((v) => v !== valor)
        : [...atuais, valor];
      return {
        ...prev,
        [aba]: { ...prev[aba], [campo]: novos },
      };
    });
  }

  // Limpa filtros da aba ativa
  function limparFiltros(aba) {
    setFiltrosAtivos((prev) => ({ ...prev, [aba]: {} }));
  }

  // Recarrega quando filtros mudam
  useEffect(() => {
    if (abaAtiva === "agendamentos") {
      setAgendamentos([]);
      setOffsetAgend(0);
      setTemMaisAgend(true);
      carregarAgendamentosInicial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtrosAtivos.agendamentos]);

  useEffect(() => {
    if (abaAtiva === "convocacoes") {
      setConvocacoes([]);
      setOffsetConv(0);
      setTemMaisConv(true);
      carregarConvocacoes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtrosAtivos.convocacoes]);

  useEffect(() => {
    if (abaAtiva === "relacao") {
      setRelacao([]);
      setOffsetRel(0);
      setTemMaisRel(true);
      carregarRelacaoInicial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtrosAtivos.relacao]);

  // LAZY LOAD ao trocar de aba
  useEffect(() => {
    if (
      abaAtiva === "agendamentos" &&
      agendamentos.length === 0 &&
      !carregandoAgend
    ) {
      carregarAgendamentosInicial();
    }
    if (
      abaAtiva === "convocacoes" &&
      convocacoes.length === 0 &&
      !carregandoConv
    ) {
      carregarConvocacoes();
    }
    if (abaAtiva === "relacao" && relacao.length === 0 && !carregandoRel) {
      carregarRelacaoInicial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abaAtiva]);

  async function carregarAgendamentosInicial() {
    setCarregandoAgend(true);
    try {
      const res = await fetch(
        `${API}/agendamentos?${montarQuery("agendamentos", 0)}`,
      );
      const data = await res.json();
      setAgendamentos(data);
      setOffsetAgend(data.length);
      setTemMaisAgend(data.length === PAGE_SIZE);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregandoAgend(false);
    }
  }

  async function carregarConvocacoes() {
    setCarregandoConv(true);
    try {
      const res = await fetch(
        `${API}/convocacoes?${montarQuery("convocacoes", 0)}`,
      );
      const data = await res.json();
      setConvocacoes(data);
      setOffsetConv(data.length);
      setTemMaisConv(data.length === PAGE_SIZE);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregandoConv(false);
    }
  }

  async function carregarRelacaoInicial() {
    setCarregandoRel(true);
    try {
      const res = await fetch(`${API}/relacao?${montarQuery("relacao", 0)}`);
      const data = await res.json();
      setRelacao(data);
      setOffsetRel(data.length);
      setTemMaisRel(data.length === PAGE_SIZE);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregandoRel(false);
    }
  }

  const carregarMaisAgendamentos = useCallback(async () => {
    if (carregandoAgend || !temMaisAgend) return;
    setCarregandoAgend(true);
    try {
      const res = await fetch(
        `${API}/agendamentos?${montarQuery("agendamentos", offsetAgend)}`,
      );
      const novos = await res.json();
      setAgendamentos((prev) => [...prev, ...novos]);
      setOffsetAgend((prev) => prev + novos.length);
      if (novos.length < PAGE_SIZE) setTemMaisAgend(false);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregandoAgend(false);
    }
  }, [offsetAgend, carregandoAgend, temMaisAgend, montarQuery]);

  const carregarMaisConvocacoes = useCallback(async () => {
    if (carregandoConv || !temMaisConv) return;
    setCarregandoConv(true);
    try {
      const res = await fetch(
        `${API}/convocacoes?${montarQuery("convocacoes", offsetConv)}`,
      );
      const novos = await res.json();
      setConvocacoes((prev) => [...prev, ...novos]);
      setOffsetConv((prev) => prev + novos.length);
      if (novos.length < PAGE_SIZE) setTemMaisConv(false);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregandoConv(false);
    }
  }, [offsetConv, carregandoConv, temMaisConv, montarQuery]);

  const carregarMaisRelacao = useCallback(async () => {
    if (carregandoRel || !temMaisRel) return;
    setCarregandoRel(true);
    try {
      const res = await fetch(
        `${API}/relacao?${montarQuery("relacao", offsetRel)}`,
      );
      const novos = await res.json();
      setRelacao((prev) => [...prev, ...novos]);
      setOffsetRel((prev) => prev + novos.length);
      if (novos.length < PAGE_SIZE) setTemMaisRel(false);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregandoRel(false);
    }
  }, [offsetRel, carregandoRel, temMaisRel, montarQuery]);

  const sentinelaRef = useRef(null);
  useEffect(() => {
    if (!sentinelaRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          if (abaAtiva === "agendamentos") carregarMaisAgendamentos();
          if (abaAtiva === "convocacoes") carregarMaisConvocacoes();
          if (abaAtiva === "relacao") carregarMaisRelacao();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(sentinelaRef.current);
    return () => observer.disconnect();
  }, [
    abaAtiva,
    carregarMaisAgendamentos,
    carregarMaisConvocacoes,
    carregarMaisRelacao,
  ]);

  if (carregandoInicial) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Carregando dados...</p>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="error">
        <h2>Erro ao carregar dados</h2>
        <p>{erro}</p>
        <p className="hint">
          Verifique se o backend está rodando em http://localhost:3001
        </p>
      </div>
    );
  }

  function filtrar(dados) {
    if (!filtro.trim()) return dados;
    const termo = filtro.toLowerCase();
    return dados.filter((item) =>
      Object.values(item).some(
        (v) =>
          v !== null &&
          v !== undefined &&
          String(v).toLowerCase().includes(termo),
      ),
    );
  }

  function formatarValor(valor) {
    if (valor === null || valor === undefined || valor === "") return "-";
    if (typeof valor === "object") return JSON.stringify(valor);
    const str = String(valor);
    if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
      return new Date(str).toLocaleDateString("pt-BR");
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [a, m, d] = str.split("-");
      return `${d}/${m}/${a}`;
    }
    return str;
  }

  function renderFiltros(aba) {
    const config = CONFIG_FILTROS[aba];
    if (!config || !filtrosDisponiveis) return null;

    const filtrosDaAba = filtrosDisponiveis[aba] || {};
    const ativos = filtrosAtivos[aba] || {};
    const totalAtivos = Object.values(ativos).reduce(
      (acc, arr) => acc + (arr?.length || 0),
      0,
    );

    function limparGrupo(campo) {
      setFiltrosAtivos((prev) => ({
        ...prev,
        [aba]: { ...prev[aba], [campo]: [] },
      }));
    }

    return (
      <div className="filtros-toggle">
        <div className="filtros-header">
          <span className="filtros-titulo">
            Filtros{" "}
            {totalAtivos > 0 && (
              <span className="filtros-badge">{totalAtivos}</span>
            )}
          </span>
          {totalAtivos > 0 && (
            <button className="btn-limpar" onClick={() => limparFiltros(aba)}>
              Limpar todos
            </button>
          )}
        </div>
        <div className="dropdowns-grid">
          {config.map(({ campo, label }) => {
            const opcoes = filtrosDaAba[campo] || [];
            if (opcoes.length === 0) return null;
            const selecionados = ativos[campo] || [];
            return (
              <FiltroGrupo
                key={campo}
                label={label}
                opcoes={opcoes}
                selecionados={selecionados}
                onToggle={(valor) => toggleFiltro(aba, campo, valor)}
                onLimpar={() => limparGrupo(campo)}
              />
            );
          })}
        </div>
      </div>
    );
  }

  function renderTabela(
    dados,
    carregando,
    mostrarSentinela = false,
    temMais = false,
  ) {
    if (carregando && dados.length === 0) {
      return (
        <div className="loading-aba">
          <div className="spinner"></div>
          <p>Carregando registros...</p>
        </div>
      );
    }

    const dadosFiltrados = filtrar(dados);
    if (dadosFiltrados.length === 0) {
      return <div className="empty">Nenhum registro encontrado</div>;
    }
    const colunas = Object.keys(dadosFiltrados[0]);

    return (
      <>
        <div className="table-info">
          <strong>{dadosFiltrados.length.toLocaleString("pt-BR")}</strong>
          {filtro && (
            <>
              {" "}
              de <strong>{dados.length.toLocaleString("pt-BR")}</strong>
            </>
          )}{" "}
          registros{filtro ? " (filtrados)" : " carregados"}
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                {colunas.map((coluna) => (
                  <th key={coluna}>{coluna.replace(/_/g, " ")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dadosFiltrados.map((item, index) => (
                <tr key={index}>
                  {colunas.map((coluna) => (
                    <td key={coluna}>{formatarValor(item[coluna])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {mostrarSentinela && temMais && (
          <div ref={sentinelaRef} className="sentinela">
            {carregando ? (
              <>
                <div className="spinner-small"></div>
                <span>Carregando mais registros...</span>
              </>
            ) : (
              <span>Role para carregar mais</span>
            )}
          </div>
        )}
        {mostrarSentinela && !temMais && dados.length > PAGE_SIZE && (
          <div className="sentinela final">
            ✓ Todos os registros foram carregados
          </div>
        )}
      </>
    );
  }

  function renderBarras(titulo, dados, campo) {
    const total = dados.reduce((a, b) => a + parseInt(b.total), 0);
    return (
      <div className="chart-card">
        <h3>{titulo}</h3>
        {dados.map((item) => {
          const valor = parseInt(item.total);
          const percentual = total > 0 ? ((valor / total) * 100).toFixed(1) : 0;
          return (
            <div key={item[campo] || "sem"} className="bar-row">
              <div className="bar-label">
                <span className="bar-name">
                  {item[campo] || "Não informado"}
                </span>
                <span className="bar-value">
                  {valor.toLocaleString("pt-BR")}{" "}
                  <span className="bar-percent">({percentual}%)</span>
                </span>
              </div>
              <div className="bar-bg">
                <div
                  className="bar-fill"
                  style={{ width: `${percentual}%` }}
                ></div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  function renderDashboard() {
    return (
      <div className="dashboard">
        <div className="stats">
          <div className="stat-card">
            <span className="stat-number">
              {estatisticas.total_agendamentos.toLocaleString("pt-BR")}
            </span>
            <span className="stat-label">Agendamentos</span>
          </div>
          <div className="stat-card">
            <span className="stat-number">
              {estatisticas.total_convocacoes.toLocaleString("pt-BR")}
            </span>
            <span className="stat-label">Convocações</span>
          </div>
          <div className="stat-card highlight">
            <span className="stat-number">
              {(
                estatisticas.total_agendamentos / estatisticas.total_convocacoes
              ).toFixed(1)}
              x
            </span>
            <span className="stat-label">Agendamentos por Convocação</span>
          </div>
        </div>

        <div className="section-title">
          Relação entre Convocações e Agendamentos
        </div>
        <div className="charts">
          {renderBarras(
            "Situação das Convocações",
            estatisticas.relacao_convocacoes,
            "situacao",
          )}
          {renderBarras("SLA do Agendamento", estatisticas.por_sla, "sla")}
        </div>

        <div className="section-title">Análise dos Agendamentos</div>
        <div className="charts">
          {renderBarras("Por Status", estatisticas.por_status, "status")}
          {renderBarras(
            "Top Tipos de Exame",
            estatisticas.por_tipo_exame,
            "tipo_exame",
          )}
        </div>

        <div className="charts">
          {renderBarras("Top Cidades", estatisticas.por_cidade, "cidade")}
        </div>
      </div>
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>Painel Nexus</h1>
          <p>Análise de exames</p>
        </div>

        <nav className="sidebar-nav">
          <button
            className={
              abaAtiva === "dashboard" ? "nav-item active" : "nav-item"
            }
            onClick={() => {
              setAbaAtiva("dashboard");
              setFiltro("");
            }}
          >
            <span>Dashboard</span>
          </button>
          <button
            className={
              abaAtiva === "agendamentos" ? "nav-item active" : "nav-item"
            }
            onClick={() => {
              setAbaAtiva("agendamentos");
              setFiltro("");
            }}
          >
            <span>Agendamentos</span>
          </button>
          <button
            className={
              abaAtiva === "convocacoes" ? "nav-item active" : "nav-item"
            }
            onClick={() => {
              setAbaAtiva("convocacoes");
              setFiltro("");
            }}
          >
            <span>Convocações</span>
          </button>
          <button
            className={abaAtiva === "relacao" ? "nav-item active" : "nav-item"}
            onClick={() => {
              setAbaAtiva("relacao");
              setFiltro("");
            }}
          >
            <span>Relação (JOIN)</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-info">
            {estatisticas && (
              <>
                <div className="info-item">
                  <span className="info-label">Agendamentos</span>
                  <span className="info-value">
                    {estatisticas.total_agendamentos.toLocaleString("pt-BR")}
                  </span>
                </div>
                <div className="info-item">
                  <span className="info-label">Convocações</span>
                  <span className="info-value">
                    {estatisticas.total_convocacoes.toLocaleString("pt-BR")}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      <main className="main-content">
        <div className="main-header">
          <h2>
            {abaAtiva === "dashboard" && "Dashboard"}
            {abaAtiva === "agendamentos" && "Agendamentos"}
            {abaAtiva === "convocacoes" && "Convocações"}
            {abaAtiva === "relacao" &&
              "Relação entre Convocações e Agendamentos"}
          </h2>
          <p className="main-subtitle">
            {abaAtiva === "dashboard" && "Visão geral dos dados"}
            {abaAtiva === "agendamentos" && "Lista de exames agendados"}
            {abaAtiva === "convocacoes" && "Lista de colaboradores convocados"}
            {abaAtiva === "relacao" && "Cruzamento entre as duas tabelas"}
          </p>
        </div>

        {abaAtiva !== "dashboard" && (
          <>
            {renderFiltros(abaAtiva)}
            <div className="filtro-container">
              <input
                type="text"
                className="filtro"
                placeholder="🔍 Filtrar registros carregados..."
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
              />
              {filtro && (
                <button className="filtro-clear" onClick={() => setFiltro("")}>
                  ✕
                </button>
              )}
            </div>
          </>
        )}

        {abaAtiva === "dashboard" && renderDashboard()}
        {abaAtiva === "agendamentos" &&
          renderTabela(agendamentos, carregandoAgend, true, temMaisAgend)}
        {abaAtiva === "convocacoes" &&
          renderTabela(convocacoes, carregandoConv, true, temMaisConv)}
        {abaAtiva === "relacao" &&
          renderTabela(relacao, carregandoRel, true, temMaisRel)}
      </main>
    </div>
  );
}

export default App;
