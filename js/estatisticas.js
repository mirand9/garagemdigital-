const MESES_ABREV = [
    "jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez"
];

function periodoSelecionado() {
    const seletor = document.getElementById("filtro-periodo");
    return seletor ? seletor.value : "tudo";
}

function nomeDoPeriodo() {
    const seletor = document.getElementById("filtro-periodo");
    return seletor ? seletor.options[seletor.selectedIndex].text : "Tudo";
}

function inicioDoPeriodo(periodo) {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();

    const voltar = { mes: 0, "3m": 2, "12m": 11 };

    if (periodo === "ano") return `${ano}-01-01`;

    if (periodo in voltar) {
        const inicio = new Date(ano, mes - voltar[periodo], 1);
        const mesInicio = String(inicio.getMonth() + 1).padStart(2, "0");

        return `${inicio.getFullYear()}-${mesInicio}-01`;
    }

    return "";
}

function filtrarPorPeriodo(lista, periodo) {
    const inicio = inicioDoPeriodo(periodo);

    if (!inicio) return lista;

    return lista.filter(item => item.data && item.data >= inicio);
}

function somaValores(lista) {
    return lista.reduce((total, item) => total + (Number(item.valor) || 0), 0);
}

function chaveDoMes(data) {
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    return `${data.getFullYear()}-${mes}`;
}

function renderizarResumo(despesas, manutencoes, periodo) {
    const todos = [...despesas, ...manutencoes].filter(item => item.data);

    const hoje = new Date();
    const chaveAtual = chaveDoMes(hoje);
    const chaveAnterior = chaveDoMes(
        new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)
    );

    const gastoDoMes = chave =>
        somaValores(todos.filter(item => item.data.slice(0, 7) === chave));

    const atual = gastoDoMes(chaveAtual);
    const anterior = gastoDoMes(chaveAnterior);

    let variacao = "Sem gastos nos dois meses";
    let sentido = "";

    if (anterior > 0) {
        const pct = ((atual - anterior) / anterior) * 100;
        const seta = pct > 0 ? "▲" : pct < 0 ? "▼" : "=";
        const valor = Math.abs(pct).toLocaleString("pt-BR", {
            maximumFractionDigits: 1
        });

        variacao = `${seta} ${valor}% vs mês anterior`;
        sentido = pct > 0 ? "sobe" : pct < 0 ? "desce" : "";
    } else if (atual > 0) {
        variacao = "Sem gastos no mês anterior";
    }

    const noPeriodo = filtrarPorPeriodo(todos, periodo);
    const total = somaValores(noPeriodo);

    let meses = 0;

    if (noPeriodo.length > 0) {
        const primeira = noPeriodo.map(item => item.data).sort()[0];
        const [ano, mes] = primeira.split("-").map(Number);

        meses = (hoje.getFullYear() - ano) * 12 + (hoje.getMonth() + 1 - mes) + 1;
        meses = Math.max(meses, 1);
    }

    const media = meses > 0 ? total / meses : 0;

    const escrever = (id, texto) => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = texto;
    };

    escrever("resumo-mes-atual", moedaGrafico(atual));
    escrever("resumo-mes-variacao", variacao);
    escrever("resumo-mes-anterior", moedaGrafico(anterior));
    escrever("resumo-media", moedaGrafico(media));
    escrever(
        "resumo-media-detalhe",
        meses > 0
            ? `${meses} ${meses === 1 ? "mês" : "meses"} considerados`
            : "Sem lançamentos no período"
    );
    escrever("resumo-total", moedaGrafico(total));
    escrever("resumo-total-periodo", nomeDoPeriodo());

    const alvoVariacao = document.getElementById("resumo-mes-variacao");

    if (alvoVariacao) {
        alvoVariacao.classList.toggle("sobe", sentido === "sobe");
        alvoVariacao.classList.toggle("desce", sentido === "desce");
    }
}

function ultimosMeses(quantidade) {
    const hoje = new Date();
    const meses = [];

    for (let i = quantidade - 1; i >= 0; i--) {
        const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
        const mes = String(data.getMonth() + 1).padStart(2, "0");

        meses.push({
            chave: `${data.getFullYear()}-${mes}`,
            rotulo: `${MESES_ABREV[data.getMonth()]}/${String(data.getFullYear()).slice(2)}`,
            despesas: 0,
            manutencoes: 0
        });
    }

    return meses;
}

function maximoDoEixo(valor) {
    const potencia = Math.pow(10, Math.floor(Math.log10(valor)));
    const fracao = valor / potencia;
    const passo = fracao <= 1 ? 1 : fracao <= 2 ? 2 : fracao <= 5 ? 5 : 10;

    return passo * potencia;
}

function criarSvg(nome, atributos = {}) {
    const elemento = document.createElementNS(SVG_NS, nome);

    Object.entries(atributos).forEach(([chave, valor]) =>
        elemento.setAttribute(chave, valor)
    );

    return elemento;
}

function renderizarEvolucaoMensal(despesas, manutencoes) {
    const alvo = document.getElementById("grafico-mensal");
    const vazio = document.getElementById("mensal-vazio");

    if (!alvo || !vazio) return;

    const meses = ultimosMeses(12);
    const porChave = new Map(meses.map(mes => [mes.chave, mes]));

    despesas.forEach(item => {
        const mes = porChave.get(String(item.data || "").slice(0, 7));
        if (mes) mes.despesas += Number(item.valor || 0);
    });

    manutencoes.forEach(item => {
        const mes = porChave.get(String(item.data || "").slice(0, 7));
        if (mes) mes.manutencoes += Number(item.valor || 0);
    });

    const maiorTotal = Math.max(
        ...meses.map(mes => mes.despesas + mes.manutencoes)
    );

    alvo.innerHTML = "";

    alvo.classList.toggle("hidden", maiorTotal <= 0);
    vazio.classList.toggle("hidden", maiorTotal > 0);

    if (maiorTotal <= 0) return;

    const largura = 640;
    const altura = 260;
    const margem = { esquerda: 58, direita: 8, topo: 12, base: 30 };
    const areaLargura = largura - margem.esquerda - margem.direita;
    const areaAltura = altura - margem.topo - margem.base;
    const teto = maximoDoEixo(maiorTotal);
    const faixa = areaLargura / meses.length;
    const larguraBarra = faixa * 0.6;

    const y = valor => margem.topo + areaAltura * (1 - valor / teto);

    const svg = criarSvg("svg", {
        viewBox: `0 0 ${largura} ${altura}`,
        role: "img",
        "aria-label":
            "Gráfico de barras dos gastos mensais: " +
            meses.map(mes =>
                `${mes.rotulo} ${moedaGrafico(mes.despesas + mes.manutencoes)}`
            ).join(", ")
    });

    for (let i = 0; i <= 4; i++) {
        const valor = (teto / 4) * i;
        const posicao = y(valor);

        svg.appendChild(criarSvg("line", {
            x1: margem.esquerda,
            x2: largura - margem.direita,
            y1: posicao,
            y2: posicao,
            class: "eixo-linha"
        }));

        const rotulo = criarSvg("text", {
            x: margem.esquerda - 8,
            y: posicao + 4,
            "text-anchor": "end",
            class: "eixo-texto"
        });

        rotulo.textContent = valor.toLocaleString("pt-BR", {
            notation: "compact",
            maximumFractionDigits: 1
        });

        svg.appendChild(rotulo);
    }

    meses.forEach((mes, indice) => {
        const grupo = criarSvg("g", { class: "barra-grupo" });
        const x = margem.esquerda + faixa * indice + (faixa - larguraBarra) / 2;
        const total = mes.despesas + mes.manutencoes;

        const dica = criarSvg("title");
        dica.textContent =
            `${mes.rotulo}\n` +
            `Manutenções: ${moedaGrafico(mes.manutencoes)}\n` +
            `Despesas: ${moedaGrafico(mes.despesas)}\n` +
            `Total: ${moedaGrafico(total)}`;

        grupo.appendChild(dica);

        grupo.appendChild(criarSvg("rect", {
            x: margem.esquerda + faixa * indice,
            y: margem.topo,
            width: faixa,
            height: areaAltura,
            class: "barra-area"
        }));

        const alturaManutencao = areaAltura * (mes.manutencoes / teto);
        const alturaDespesa = areaAltura * (mes.despesas / teto);
        const base = margem.topo + areaAltura;

        if (alturaManutencao > 0) {
            grupo.appendChild(criarSvg("rect", {
                x,
                y: base - alturaManutencao,
                width: larguraBarra,
                height: alturaManutencao,
                class: "barra barra-manutencao"
            }));
        }

        if (alturaDespesa > 0) {
            grupo.appendChild(criarSvg("rect", {
                x,
                y: base - alturaManutencao - alturaDespesa,
                width: larguraBarra,
                height: alturaDespesa,
                class: "barra barra-despesa"
            }));
        }

        const nomeMes = criarSvg("text", {
            x: x + larguraBarra / 2,
            y: altura - 10,
            "text-anchor": "middle",
            class: "eixo-texto"
        });

        nomeMes.textContent = mes.rotulo;

        grupo.appendChild(nomeMes);
        svg.appendChild(grupo);
    });

    alvo.appendChild(svg);
}

function renderizarRanking(lista, vazio, itens) {
    if (!lista || !vazio) return;

    const total = itens.reduce((soma, item) => soma + item.valor, 0);
    const maior = itens.length > 0 ? itens[0].valor : 0;

    lista.innerHTML = "";

    lista.classList.toggle("hidden", itens.length === 0);
    vazio.classList.toggle("hidden", itens.length > 0);

    itens.forEach(item => {
        const linha = document.createElement("li");

        linha.style.setProperty(
            "--largura",
            `${(item.valor / maior) * 100}%`
        );

        const nome = document.createElement("span");
        nome.className = "ranking-nome";
        nome.textContent = item.nome;

        const porcentagem = document.createElement("span");
        porcentagem.className = "ranking-porcentagem";
        porcentagem.textContent = `${(item.valor / total * 100)
            .toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

        const valor = document.createElement("strong");
        valor.className = "ranking-valor";
        valor.textContent = moedaGrafico(item.valor);

        const barra = document.createElement("span");
        barra.className = "ranking-barra";

        const preenchimento = document.createElement("span");
        preenchimento.className = "ranking-preenchimento";

        barra.appendChild(preenchimento);
        linha.append(nome, porcentagem, valor, barra);
        lista.appendChild(linha);
    });
}

function ordenarPorValor(mapa) {
    return Array.from(mapa, ([nome, valor]) => ({ nome, valor }))
        .sort((a, b) => b.valor - a.valor);
}

function renderizarGastoPorMotorista(despesas, manutencoes) {
    const veiculos = lerLista("garagem_veiculos");
    const motoristas = lerLista("garagem_motoristas");
    const mapa = new Map();

    const nomeDoMotorista = registro => {
        const veiculo = veiculos.find(item => item.id === registro.veiculoId);

        if (!veiculo) return "Veículo removido";

        const motoristaId = "motoristaId" in registro
            ? registro.motoristaId
            : veiculo.motoristaId;

        if (!motoristaId) return "Sem motorista";

        const motorista = motoristas.find(item => item.id === motoristaId);

        return motorista ? motorista.nome : "Sem motorista";
    };

    [...despesas, ...manutencoes].forEach(item => {
        const valor = Number(item.valor || 0);

        if (!Number.isFinite(valor) || valor <= 0) return;

        const nome = nomeDoMotorista(item);
        mapa.set(nome, (mapa.get(nome) || 0) + valor);
    });

    renderizarRanking(
        document.getElementById("gasto-motoristas"),
        document.getElementById("motoristas-vazio"),
        ordenarPorValor(mapa)
    );
}

function renderizarGastoPorPagamento(despesas) {
    const mapa = new Map();

    despesas.forEach(item => {
        const valor = Number(item.valor || 0);

        if (!Number.isFinite(valor) || valor <= 0) return;

        const forma = item.pagamento || "Não informado";
        mapa.set(forma, (mapa.get(forma) || 0) + valor);
    });

    renderizarRanking(
        document.getElementById("gasto-pagamento"),
        document.getElementById("pagamento-vazio"),
        ordenarPorValor(mapa)
    );
}

function renderizarCustoPorKm(despesas, manutencoes) {
    const corpo = document.getElementById("corpo-custo-km");
    const vazio = document.getElementById("custo-km-vazio");

    if (!corpo || !vazio) return;

    const veiculos = lerLista("garagem_veiculos");
    const motoristas = lerLista("garagem_motoristas");

    corpo.innerHTML = "";
    vazio.classList.toggle("hidden", veiculos.length > 0);

    veiculos.forEach(veiculo => {
        const motorista = motoristas.find(
            item => item.id === veiculo.motoristaId
        );

        const base = manutencoes
            .filter(item =>
                item.veiculoId === veiculo.id &&
                item.data &&
                Number.isFinite(Number(item.quilometragem))
            )
            .sort((a, b) =>
                a.data.localeCompare(b.data) ||
                Number(a.quilometragem) - Number(b.quilometragem)
            )[0];

        let desde = "Sem manutenção registrada";
        let rodados = "—";
        let gasto = "—";
        let custo = "—";

        if (base) {
            desde = base.data.split("-").reverse().join("/");

            const kmRodados =
                Number(veiculo.quilometragem || 0) - Number(base.quilometragem);

            if (kmRodados > 0) {
                const gastoPeriodo =
                    despesas
                        .filter(item =>
                            item.veiculoId === veiculo.id &&
                            item.data >= base.data
                        )
                        .reduce((soma, item) => soma + Number(item.valor || 0), 0) +
                    manutencoes
                        .filter(item =>
                            item.veiculoId === veiculo.id &&
                            item.id !== base.id &&
                            item.data >= base.data
                        )
                        .reduce((soma, item) => soma + Number(item.valor || 0), 0);

                rodados = `${kmRodados.toLocaleString("pt-BR")} km`;
                gasto = moedaGrafico(gastoPeriodo);
                custo = `${moedaGrafico(gastoPeriodo / kmRodados)}/km`;
            } else {
                rodados = "Sem km rodados";
            }
        }

        const linha = document.createElement("tr");

        [
            `${veiculo.marca} ${veiculo.modelo}`,
            motorista ? motorista.nome : "Sem motorista",
            desde,
            rodados,
            gasto,
            custo
        ].forEach(texto => {
            const celula = document.createElement("td");
            celula.textContent = texto;
            linha.appendChild(celula);
        });

        corpo.appendChild(linha);
    });
}

function renderizarEstatisticas(despesas, manutencoes) {
    const periodo = periodoSelecionado();

    const despesasPeriodo = filtrarPorPeriodo(despesas, periodo);
    const manutencoesPeriodo = filtrarPorPeriodo(manutencoes, periodo);

    renderizarResumo(despesas, manutencoes, periodo);
    renderizarEvolucaoMensal(despesas, manutencoes);
    renderizarGastoPorMotorista(despesasPeriodo, manutencoesPeriodo);
    renderizarGastoPorPagamento(despesasPeriodo);
    renderizarCustoPorKm(despesas, manutencoes);
}

function atualizarEstatisticas() {
    renderizarEstatisticas(
        lerLista("garagem_despesas"),
        lerLista("garagem_manutencoes")
    );
}

atualizarEstatisticas();

const seletorPeriodo = document.getElementById("filtro-periodo");

if (seletorPeriodo) {
    seletorPeriodo.addEventListener("change", atualizarEstatisticas);
}
