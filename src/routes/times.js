
const express = require('express');

const {
    Usuario,
    Campeonato,
    Time,
    ParticipacaoTime
} = require('../models/relacionamentos');

const router = express.Router();

// Solicitar entrada em um time
router.post('/campeonatos/:campeonatoId/times/:timeId/solicitar', async (req, res) => {
    try {
        if (!req.session.usuarioId) {
            return res.redirect('/login');
        }

        const usuario = await Usuario.findByPk(req.session.usuarioId);

        if (!usuario || usuario.tipo !== 'atleta') {
            return res.status(403).send('Somente atletas podem solicitar entrada.');
        }

        const time = await Time.findOne({
            where: {
                id: req.params.timeId,
                campeonatoId: req.params.campeonatoId
            }
        });

        if (!time) {
            return res.status(404).send('Time não encontrado.');
        }

        const participacao = await ParticipacaoTime.findOne({
            where: {
                usuarioId: usuario.id,
                timeId: time.id
            }
        });

        if (participacao && participacao.status === 'Aceito') {
            return res.status(400).send('Você já faz parte deste time.');
        }

        if (participacao && participacao.status === 'Pendente') {
            return res.status(400).send('Você já possui uma solicitação ou convite pendente.');
        }

        if (participacao) {
            await participacao.update({
                status: 'Pendente',
                origem: 'Solicitacao',
                capitao: false
            });
        } else {
            await ParticipacaoTime.create({
                usuarioId: usuario.id,
                timeId: time.id,
                status: 'Pendente',
                origem: 'Solicitacao'
            });
        }

        res.redirect('/campeonatos/' + time.campeonatoId);

    } catch (erro) {
        console.error('Erro ao solicitar entrada:', erro);
        res.status(500).send('Erro ao solicitar entrada no time.');
    }
});

// Organizador convida atleta por e-mail
router.post('/campeonatos/:campeonatoId/times/:timeId/convidar', async (req, res) => {
    try {
        if (!req.session.usuarioId) {
            return res.redirect('/login');
        }

        const campeonato = await Campeonato.findByPk(req.params.campeonatoId);

        if (!campeonato) {
            return res.status(404).send('Campeonato não encontrado.');
        }

        if (Number(campeonato.criadorId) !== Number(req.session.usuarioId)) {
            return res.status(403).send('Somente o organizador pode convidar atletas.');
        }

        const time = await Time.findOne({
            where: {
                id: req.params.timeId,
                campeonatoId: campeonato.id
            }
        });

        if (!time) {
            return res.status(404).send('Time não encontrado.');
        }

        const email = (req.body.email || '').trim().toLowerCase();

        if (!email) {
            return res.status(400).send('Informe o e-mail do atleta.');
        }

        const atleta = await Usuario.findOne({
            where: { email }
        });

        if (!atleta || atleta.tipo !== 'atleta') {
            return res.status(404).send('Atleta não encontrado.');
        }

        const participacao = await ParticipacaoTime.findOne({
            where: {
                usuarioId: atleta.id,
                timeId: time.id
            }
        });

        if (participacao && participacao.status === 'Aceito') {
            return res.status(400).send('Este atleta já faz parte do time.');
        }

        if (participacao && participacao.status === 'Pendente') {
            return res.status(400).send('Já existe um convite ou solicitação pendente.');
        }

        if (participacao) {
            await participacao.update({
                status: 'Pendente',
                origem: 'Convite',
                capitao: false
            });
        } else {
            await ParticipacaoTime.create({
                usuarioId: atleta.id,
                timeId: time.id,
                status: 'Pendente',
                origem: 'Convite'
            });
        }

        res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        console.error('Erro ao convidar atleta:', erro);
        res.status(500).send('Erro ao enviar convite.');
    }
});

// Atleta responde ao convite
router.post('/times/convite/:id/responder', async (req, res) => {
    try {
        if (!req.session.usuarioId) {
            return res.redirect('/login');
        }

        const participacao = await ParticipacaoTime.findOne({
            where: {
                id: req.params.id,
                usuarioId: req.session.usuarioId,
                status: 'Pendente',
                origem: 'Convite'
            },
            include: [{ model: Time }]
        });

        if (!participacao) {
            return res.status(404).send('Convite não encontrado.');
        }

        const resposta = req.body.resposta;

        if (!['Aceito', 'Recusado'].includes(resposta)) {
            return res.status(400).send('Resposta inválida.');
        }

        await participacao.update({
            status: resposta
        });

        res.redirect('/campeonatos/' + participacao.Time.campeonatoId);

    } catch (erro) {
        console.error('Erro ao responder convite:', erro);
        res.status(500).send('Erro ao responder convite.');
    }
});

// Organizador responde à solicitação de entrada
router.post('/times/solicitacao/:id/responder', async (req, res) => {
    try {
        if (!req.session.usuarioId) {
            return res.redirect('/login');
        }

        const participacao = await ParticipacaoTime.findByPk(req.params.id, {
            include: [{
                model: Time,
                include: [{ model: Campeonato }]
            }]
        });

        if (!participacao || participacao.status !== 'Pendente' ||
            participacao.origem !== 'Solicitacao') {
            return res.status(404).send('Solicitação não encontrada.');
        }

        const campeonato = participacao.Time.Campeonato;

        if (Number(campeonato.criadorId) !== Number(req.session.usuarioId)) {
            return res.status(403).send('Ação não permitida.');
        }

        const resposta = req.body.resposta;

        if (!['Aceito', 'Recusado'].includes(resposta)) {
            return res.status(400).send('Resposta inválida.');
        }

        await participacao.update({
            status: resposta
        });

        res.redirect('/campeonatos/' + campeonato.id);

    } catch (erro) {
        console.error('Erro ao responder solicitação:', erro);
        res.status(500).send('Erro ao responder solicitação.');
    }
});

// Organizador define o capitão
router.post('/times/:timeId/capitao/:usuarioId', async (req, res) => {
    const transaction = await ParticipacaoTime.sequelize.transaction();

    try {
        if (!req.session.usuarioId) {
            await transaction.rollback();
            return res.redirect('/login');
        }

        const time = await Time.findByPk(req.params.timeId, {
            include: [{ model: Campeonato }],
            transaction
        });

        if (!time) {
            await transaction.rollback();
            return res.status(404).send('Time não encontrado.');
        }

        if (Number(time.Campeonato.criadorId) !== Number(req.session.usuarioId)) {
            await transaction.rollback();
            return res.status(403).send('Somente o organizador pode definir o capitão.');
        }

        const participacao = await ParticipacaoTime.findOne({
            where: {
                timeId: time.id,
                usuarioId: req.params.usuarioId,
                status: 'Aceito'
            },
            transaction
        });

        if (!participacao) {
            await transaction.rollback();
            return res.status(400).send('O atleta precisa fazer parte do time.');
        }

        await ParticipacaoTime.update(
            { capitao: false },
            {
                where: { timeId: time.id },
                transaction
            }
        );

        await participacao.update(
            { capitao: true },
            { transaction }
        );

        await transaction.commit();

        res.redirect('/campeonatos/' + time.campeonatoId);

    } catch (erro) {
        if (!transaction.finished) {
            await transaction.rollback();
        }

        console.error('Erro ao definir capitão:', erro);
        res.status(500).send('Erro ao definir capitão.');
    }
});

module.exports = router;
