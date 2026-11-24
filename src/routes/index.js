
const express = require('express');

const {
    Lance,
    LanceArquivo,
    Campeonato,
    Partida,
    Time,
    Usuario
} = require('../models/relacionamentos');

const router = express.Router();

function prepararPublicacoes(publicacoes) {
    return publicacoes.map((item) => {
        const lance = item.get({ plain: true });

        // Compatibilidade com publicações antigas.
        if (!lance.arquivos || lance.arquivos.length === 0) {
            lance.arquivos = lance.arquivo
                ? [{
                    arquivo: lance.arquivo,
                    tipoArquivo: lance.tipoArquivo,
                    ordem: 0
                }]
                : [];
        }

        return lance;
    });
}

router.get('/', async (req, res, next) => {
    try {
        const resultados = await Lance.findAll({
            include: [
                {
                    model: Usuario,
                    attributes: ['id', 'nome', 'tipo']
                },
                {
                    model: LanceArquivo,
                    as: 'arquivos',
                    separate: true,
                    order: [['ordem', 'ASC']]
                }
            ],
            order: [['createdAt', 'DESC']],
            limit: 6
        });

        const lances = prepararPublicacoes(resultados);

        const partidas = await Partida.findAll({
            where: {
                status: 'Ao vivo'
            },
            include: [
                { model: Campeonato },
                { model: Time, as: 'timeCasa' },
                { model: Time, as: 'timeFora' }
            ],
            limit: 6
        });

        res.render('home', {
            lances,
            partidas
        });

    } catch (erro) {
        console.error('Erro ao carregar página inicial:', erro);
        next(erro);
    }
});

module.exports = router;
