
const express = require('express');

const {
    Campeonato,
    Time,
    Partida,
    Usuario,
    ParticipacaoTime,
    EstatisticaAtleta
} = require('../models/relacionamentos');

const router = express.Router();

// Lista todos os campeonatos.
router.get('/', async (req, res) => {
    try {
        const resultados = await Campeonato.findAll({
            include: [
                { model: Time },
                { model: Partida }
            ],
            order: [['createdAt', 'DESC']]
        });

        const campeonatos = resultados.map(campeonato =>
            campeonato.toJSON()
        );

        res.render('campeonatos', {
            campeonatos,
            abrirFormulario: false
        });

    } catch (erro) {
        console.error('Erro ao listar campeonatos:', erro);
        res.status(500).send('Erro ao carregar os campeonatos.');
    }
});

// Abre a página de criação.
router.get('/criar', async (req, res) => {
    if (!req.session.usuarioId) {
        return res.redirect('/login');
    }

    try {
        const resultados = await Campeonato.findAll({
            include: [
                { model: Time },
                { model: Partida }
            ],
            order: [['createdAt', 'DESC']]
        });

        const campeonatos = resultados.map(campeonato =>
            campeonato.toJSON()
        );

        res.render('campeonatos', {
            campeonatos,
            abrirFormulario: true
        });

    } catch (erro) {
        console.error('Erro ao abrir criação:', erro);
        res.status(500).send('Erro ao carregar a página.');
    }
});

// Cadastra campeonato e seus times.
router.post('/criar', async (req, res) => {
    if (!req.session.usuarioId) {
        return res.redirect('/login');
    }

    let transaction;

    try {
        transaction = await Campeonato.sequelize.transaction();

        const {
            nome,
            modalidade,
            formato,
            descricao,
            times
        } = req.body;

        if (!nome || !modalidade || !formato || !times) {
            await transaction.rollback();
            return res.status(400).send('Preencha os campos obrigatórios.');
        }

        const listaTimes = times
            .split('\n')
            .map(nomeTime => nomeTime.trim())
            .filter(nomeTime => nomeTime);

        if (listaTimes.length < 2) {
            await transaction.rollback();
            return res.status(400).send('Cadastre pelo menos dois times.');
        }

        const campeonato = await Campeonato.create({
            nome,
            modalidade,
            formato,
            descricao,
            criadorId: req.session.usuarioId
        }, { transaction });

        await Time.bulkCreate(
            listaTimes.map(nomeTime => ({
                nome: nomeTime,
                campeonatoId: campeonato.id
            })),
            { transaction }
        );

        await transaction.commit();

        res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error('Erro ao criar campeonato:', erro);
        res.status(500).send('Erro ao criar campeonato.');
    }
});

// Solicitação de entrada enviada pelo atleta.
router.post('/times/:timeId/solicitar', async (req, res) => {
    try {
        const usuarioId = req.session.usuarioId;

        if (!usuarioId) {
            return res.redirect('/login');
        }

        const usuario = await Usuario.findByPk(usuarioId);

        if (!usuario || usuario.tipo !== 'atleta') {
            return res.status(403).send('Somente atletas podem solicitar entrada.');
        }

        const time = await Time.findByPk(req.params.timeId);

        if (!time) {
            return res.status(404).send('Time não encontrado.');
        }

        const existente = await ParticipacaoTime.findOne({
            where: {
                timeId: time.id,
                usuarioId
            }
        });

        if (existente && ['Aceito', 'Pendente'].includes(existente.status)) {
            return res.status(400).send('Você já participa ou possui uma solicitação pendente neste time.');
        }

        if (existente) {
            await existente.update({
                status: 'Pendente',
                origem: 'Solicitacao'
            });
        } else {
            await ParticipacaoTime.create({
                timeId: time.id,
                usuarioId,
                status: 'Pendente',
                origem: 'Solicitacao'
            });
        }

        return res.redirect('/campeonatos/' + time.campeonatoId);

    } catch (erro) {
        console.error('Erro ao solicitar entrada:', erro);
        res.status(500).send('Erro ao solicitar entrada no time.');
    }
});

// Convite enviado pelo organizador.
router.post('/times/:timeId/convidar', async (req, res) => {
    try {
        const usuarioId = req.session.usuarioId;
        const { email } = req.body;

        if (!usuarioId) {
            return res.redirect('/login');
        }

        const time = await Time.findByPk(req.params.timeId);

        if (!time) {
            return res.status(404).send('Time não encontrado.');
        }

        const campeonato = await Campeonato.findByPk(time.campeonatoId);

        if (
            !campeonato ||
            Number(campeonato.criadorId) !== Number(usuarioId)
        ) {
            return res.status(403).send('Somente o organizador pode convidar atletas.');
        }

        const usuario = await Usuario.findOne({
            where: { email }
        });

        if (!usuario) {
            return res.status(404).send('Nenhum usuário encontrado com esse e-mail.');
        }

        if (Number(usuario.id) === Number(usuarioId)) {
            return res.status(400).send('Você não pode convidar a si mesmo.');
        }

        if (usuario.tipo !== 'atleta') {
            return res.status(400).send('O usuário informado não é um atleta.');
        }

        const participacaoExistente = await ParticipacaoTime.findOne({
            where: {
                timeId: time.id,
                usuarioId: usuario.id
            }
        });

        if (
            participacaoExistente &&
            ['Aceito', 'Pendente'].includes(participacaoExistente.status)
        ) {
            return res.status(400).send('Esse atleta já participa ou possui um convite pendente.');
        }

        if (participacaoExistente) {
            await participacaoExistente.update({
                status: 'Pendente',
                origem: 'Convite'
            });
        } else {
            await ParticipacaoTime.create({
                timeId: time.id,
                usuarioId: usuario.id,
                status: 'Pendente',
                origem: 'Convite'
            });
        }

        return res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        console.error('Erro ao convidar atleta:', erro);
        res.status(500).send('Erro ao enviar convite.');
    }
});

// Aceita ou recusa convite ou solicitação.
router.post('/participacoes/:id/responder', async (req, res) => {
    try {
        const usuarioId = req.session.usuarioId;
        const { acao } = req.body;

        if (!usuarioId) {
            return res.redirect('/login');
        }

        if (!['Aceito', 'Recusado'].includes(acao)) {
            return res.status(400).send('Resposta inválida.');
        }

        const participacao = await ParticipacaoTime.findByPk(
            req.params.id,
            {
                include: [{
                    model: Time,
                    include: [{ model: Campeonato }]
                }]
            }
        );

        if (!participacao || !participacao.Time) {
            return res.status(404).send('Participação não encontrada.');
        }

        if (participacao.status !== 'Pendente') {
            return res.status(400).send('Essa participação já foi respondida.');
        }

        const campeonato = participacao.Time.Campeonato;

        if (!campeonato) {
            return res.status(404).send('Campeonato não encontrado.');
        }

        const ehDestinatario =
            Number(participacao.usuarioId) === Number(usuarioId);

        const ehOrganizador =
            Number(campeonato.criadorId) === Number(usuarioId);

        const podeResponderConvite =
            participacao.origem === 'Convite' && ehDestinatario;

        const podeResponderSolicitacao =
            participacao.origem === 'Solicitacao' && ehOrganizador;

        if (!podeResponderConvite && !podeResponderSolicitacao) {
            return res.status(403).send('Você não tem permissão para responder.');
        }

        await participacao.update({
            status: acao
        });

        return res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        console.error('Erro ao responder participação:', erro);
        res.status(500).send('Erro ao responder convite ou solicitação.');
    }
});

// Define um atleta como capitão.
router.post('/times/:timeId/capitao', async (req, res) => {
    try {
        const usuarioId = req.session.usuarioId;
        const { participacaoId } = req.body;

        if (!usuarioId) {
            return res.redirect('/login');
        }

        const time = await Time.findByPk(req.params.timeId);

        if (!time) {
            return res.status(404).send('Time não encontrado.');
        }

        const campeonato = await Campeonato.findByPk(time.campeonatoId);

        if (
            !campeonato ||
            Number(campeonato.criadorId) !== Number(usuarioId)
        ) {
            return res.status(403).send('Somente o organizador pode definir o capitão.');
        }

        const participacao = await ParticipacaoTime.findOne({
            where: {
                id: participacaoId,
                timeId: time.id,
                status: 'Aceito'
            }
        });

        if (!participacao) {
            return res.status(404).send('Atleta não encontrado neste time.');
        }

        await ParticipacaoTime.update(
            { capitao: false },
            { where: { timeId: time.id } }
        );

        await participacao.update({
            capitao: true
        });

        return res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        console.error('Erro ao definir capitão:', erro);
        res.status(500).send('Erro ao definir capitão.');
    }
});

// Abre os detalhes do campeonato.
router.get('/:id', async (req, res) => {
    try {
        const resultado = await Campeonato.findByPk(req.params.id, {
            include: [
                {
                    model: Time,
                    include: [{
                        model: ParticipacaoTime,
                        as: 'membros',
                        include: [{
                            model: Usuario,
                            attributes: ['id', 'nome', 'email']
                        }]
                    }]
                },
                {
                    model: Partida,
                    include: [
                        { model: Time, as: 'timeCasa' },
                        { model: Time, as: 'timeFora' },
                        {
                            model: EstatisticaAtleta,
                            as: 'estatisticasAtletas',
                            include: [{
                                model: Usuario,
                                attributes: ['id', 'nome']
                            }]
                        }
                    ]
                }
            ]
        });

        if (!resultado) {
            return res.status(404).send('Campeonato não encontrado.');
        }

        const campeonato = resultado.toJSON();

        campeonato.Partidas.sort((a, b) =>
            new Date(a.data) - new Date(b.data)
        );

        const ehOrganizador =
            Number(campeonato.criadorId) ===
            Number(req.session.usuarioId);

        const usuarioAtual = req.session.usuarioId
            ? await Usuario.findByPk(req.session.usuarioId)
            : null;

        const ehAtleta = usuarioAtual?.tipo === 'atleta';

        // Calcula a classificação automaticamente.
        const classificacao = campeonato.Times.map(time => ({
            id: time.id,
            nome: time.nome,
            jogos: 0,
            vitorias: 0,
            empates: 0,
            derrotas: 0,
            golsPro: 0,
            golsContra: 0,
            saldo: 0,
            pontos: 0
        }));

        campeonato.Partidas
            .filter(partida => partida.status === 'Encerrada')
            .forEach(partida => {
                const casa = classificacao.find(
                    time => Number(time.id) === Number(partida.timeCasaId)
                );

                const fora = classificacao.find(
                    time => Number(time.id) === Number(partida.timeForaId)
                );

                if (!casa || !fora) return;

                const golsCasa = Number(partida.placarCasa);
                const golsFora = Number(partida.placarFora);

                casa.jogos++;
                fora.jogos++;

                casa.golsPro += golsCasa;
                casa.golsContra += golsFora;
                fora.golsPro += golsFora;
                fora.golsContra += golsCasa;

                if (golsCasa > golsFora) {
                    casa.vitorias++;
                    casa.pontos += 3;
                    fora.derrotas++;
                } else if (golsFora > golsCasa) {
                    fora.vitorias++;
                    fora.pontos += 3;
                    casa.derrotas++;
                } else {
                    casa.empates++;
                    fora.empates++;
                    casa.pontos++;
                    fora.pontos++;
                }
            });

        classificacao.forEach(time => {
            time.saldo = time.golsPro - time.golsContra;
        });

        classificacao.sort((a, b) =>
            b.pontos - a.pontos ||
            b.saldo - a.saldo ||
            b.golsPro - a.golsPro ||
            a.nome.localeCompare(b.nome)
        );

        // Busca todas as participações do usuário.
        const participacoesUsuario = req.session.usuarioId
            ? await ParticipacaoTime.findAll({
                where: {
                    usuarioId: req.session.usuarioId
                }
            })
            : [];

        const timesComParticipacao = participacoesUsuario
            .filter(item =>
                ['Aceito', 'Pendente'].includes(item.status)
            )
            .map(item => Number(item.timeId));

        // Lista os convites pendentes recebidos pelo atleta.
        const convitesRecebidos = ehAtleta
            ? campeonato.Times.flatMap(time =>
                (time.membros || [])
                    .filter(membro =>
                        Number(membro.usuarioId) === Number(req.session.usuarioId) &&
                        membro.status === 'Pendente' &&
                        membro.origem === 'Convite'
                    )
                    .map(membro => ({
                        id: membro.id,
                        timeId: time.id,
                        timeNome: time.nome
                    }))
            )
            : [];

        // Lista os times nos quais o atleta ainda pode solicitar entrada.
        const timesParaSolicitar = ehAtleta
            ? campeonato.Times.filter(
                time => !timesComParticipacao.includes(Number(time.id))
            )
            : [];

        res.render('campeonato', {
            campeonato,
            ehOrganizador,
            ehAtleta,
            classificacao,
            timesParaSolicitar,
            convitesRecebidos
        });

    } catch (erro) {
        console.error('Erro ao abrir campeonato:', erro);
        res.status(500).send('Erro ao carregar o campeonato.');
    }
});

// Cadastra uma partida.
router.post('/:id/partida', async (req, res) => {
    try {
        if (!req.session.usuarioId) {
            return res.redirect('/login');
        }

        const campeonato = await Campeonato.findByPk(req.params.id);

        if (!campeonato) {
            return res.status(404).send('Campeonato não encontrado.');
        }

        if (
            Number(campeonato.criadorId) !==
            Number(req.session.usuarioId)
        ) {
            return res.status(403).send('Ação não permitida.');
        }

        const {
            timeCasaId,
            timeForaId,
            data,
            grupo
        } = req.body;

        if (!timeCasaId || !timeForaId || !data) {
            return res.status(400).send('Preencha os dados da partida.');
        }

        if (Number(timeCasaId) === Number(timeForaId)) {
            return res.status(400).send('Selecione dois times diferentes.');
        }

        const dataPartida = new Date(data);

        if (Number.isNaN(dataPartida.getTime())) {
            return res.status(400).send('Data da partida inválida.');
        }

        const casa = await Time.findOne({
            where: {
                id: timeCasaId,
                campeonatoId: campeonato.id
            }
        });

        const fora = await Time.findOne({
            where: {
                id: timeForaId,
                campeonatoId: campeonato.id
            }
        });

        if (!casa || !fora) {
            return res.status(400).send('Selecione dois times válidos.');
        }

        await Partida.create({
            campeonatoId: campeonato.id,
            timeCasaId: casa.id,
            timeForaId: fora.id,
            data: dataPartida,
            grupo: grupo || null
        });

        res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        console.error('Erro ao cadastrar partida:', erro);
        res.status(500).send('Erro ao cadastrar partida.');
    }
});

// Atualiza o placar e o status da partida.
router.post('/partida/:id/atualizar', async (req, res) => {
    try {
        if (!req.session.usuarioId) {
            return res.redirect('/login');
        }

        const partida = await Partida.findByPk(req.params.id, {
            include: [{ model: Campeonato }]
        });

        if (!partida) {
            return res.status(404).send('Partida não encontrada.');
        }

        if (
            !partida.Campeonato ||
            Number(partida.Campeonato.criadorId) !==
            Number(req.session.usuarioId)
        ) {
            return res.status(403).send('Ação não permitida.');
        }

        const {
            placarCasa,
            placarFora,
            status
        } = req.body;

        const casa = Number(placarCasa);
        const fora = Number(placarFora);

        const statusPermitidos = [
            'Agendada',
            'Ao vivo',
            'Encerrada'
        ];

        if (
            placarCasa === '' ||
            placarFora === '' ||
            !Number.isInteger(casa) ||
            !Number.isInteger(fora) ||
            casa < 0 ||
            fora < 0 ||
            !statusPermitidos.includes(status)
        ) {
            return res.status(400).send('Dados da partida inválidos.');
        }

        await partida.update({
            placarCasa: casa,
            placarFora: fora,
            status
        });

        res.redirect('/campeonatos/' + partida.campeonatoId);

    } catch (erro) {
        console.error('Erro ao atualizar partida:', erro);
        res.status(500).send('Erro ao atualizar partida.');
    }
});

module.exports = router;
