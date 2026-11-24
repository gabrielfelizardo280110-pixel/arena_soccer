const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const {
    Lance,
    LanceArquivo,
    Usuario
} = require('../models/relacionamentos');

const router = express.Router();

const pastaUploads = path.join(__dirname, '../../public/uploads');

fs.mkdirSync(pastaUploads, { recursive: true });

const extensoesImagem = new Set([
    '.jpg', '.jpeg', '.png', '.gif', '.webp',
    '.bmp', '.avif', '.heic', '.heif', '.tif', '.tiff'
]);

const extensoesVideo = new Set([
    '.mp4', '.webm', '.mov', '.m4v', '.avi',
    '.mkv', '.mpeg', '.mpg', '.3gp', '.ogv'
]);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, pastaUploads),

    filename: (req, file, cb) => {
        const extensao = path.extname(file.originalname).toLowerCase();

        const nome = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extensao}`;

        cb(null, nome);
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: 50 * 1024 * 1024,
        files: 10
    },

    fileFilter: (req, file, cb) => {
        const extensao = path.extname(file.originalname).toLowerCase();

        const imagem = extensoesImagem.has(extensao);
        const video = extensoesVideo.has(extensao);

        const mime = (file.mimetype || '').toLowerCase();

        const mimeCompativel =
            (imagem && (mime.startsWith('image/') || mime === 'application/octet-stream')) ||
            (video && (mime.startsWith('video/') || mime === 'application/octet-stream'));

        if ((imagem || video) && mimeCompativel) {
            return cb(null, true);
        }

        cb(new Error('Formato não permitido. Envie uma imagem ou vídeo em um formato compatível.'));
    }
});

function dataValida(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) {
        return false;
    }

    const [ano, mes, dia] = data.split('-').map(Number);

    const teste = new Date(Date.UTC(ano, mes - 1, dia));

    return teste.getUTCFullYear() === ano &&
        teste.getUTCMonth() === mes - 1 &&
        teste.getUTCDate() === dia;
}

// Listar publicações
router.get('/', async (req, res, next) => {
    try {
        const { modalidade, data } = req.query;

        const where = {};

        if (modalidade) {
            where.modalidade = modalidade;
        }

        if (data && dataValida(data)) {
            where.dataJogo = data;
        }

        const resultados = await Lance.findAll({
            where,

            include: [
                {
                    model: Usuario,
                    attributes: ['id', 'nome', 'tipo']
                },
                {
                    model: LanceArquivo,
                    as: 'arquivos',
                    required: false
                }
            ],

            order: [['createdAt', 'DESC']]
        });

        const lances = resultados.map((item) => {
            const lance = item.get({ plain: true });

            // Compatibilidade com publicações antigas.
            if (!lance.arquivos || lance.arquivos.length === 0) {
                lance.arquivos = [{
                    arquivo: lance.arquivo,
                    tipoArquivo: lance.tipoArquivo,
                    mimeType: null,
                    ordem: 0
                }];
            }

            return lance;
        });

        res.render('lances', {
            lances,
            modalidade: modalidade || '',
            data: data || ''
        });

    } catch (erro) {
        next(erro);
    }
});

// Formulário de publicação
router.get('/publicar', (req, res) => {
    if (!req.session.usuarioId) {
        return res.redirect('/login');
    }

    res.render('publicar');
});

// Criar publicação
router.post('/publicar', (req, res) => {
    if (!req.session.usuarioId) {
        return res.redirect('/login');
    }

    upload.array('arquivos', 10)(req, res, async (erroUpload) => {
        if (erroUpload) {
            const mensagem = erroUpload.code === 'LIMIT_FILE_SIZE'
                ? 'Cada arquivo pode ter no máximo 50 MB.'
                : erroUpload.code === 'LIMIT_FILE_COUNT'
                    ? 'Você pode enviar até 10 arquivos por publicação.'
                    : erroUpload.message;

            return res.status(400).send(mensagem);
        }

        const arquivosEnviados = req.files || [];

        try {
            const { descricao, modalidade, dataJogo } = req.body;

            if (!descricao || !descricao.trim()) {
                throw new Error('Escreva uma descrição para a publicação.');
            }

            if (!modalidade) {
                throw new Error('Selecione a modalidade.');
            }

            if (!dataValida(dataJogo)) {
                throw new Error('Informe uma data de jogo válida.');
            }

            if (arquivosEnviados.length === 0) {
                throw new Error('Selecione pelo menos uma imagem ou um vídeo.');
            }

            const primeiroArquivo = arquivosEnviados[0];

            const primeiroTipo =
                primeiroArquivo.mimetype.startsWith('video/') ||
                extensoesVideo.has(path.extname(primeiroArquivo.originalname).toLowerCase())
                    ? 'video'
                    : 'imagem';

            const sequelize = Lance.sequelize;

            const transacao = await sequelize.transaction();

            try {
                const lance = await Lance.create({
                    descricao: descricao.trim(),
                    modalidade,
                    dataJogo,

                    // Mantém compatibilidade com o modelo antigo.
                    arquivo: `/uploads/${primeiroArquivo.filename}`,
                    tipoArquivo: primeiroTipo,

                    usuarioId: req.session.usuarioId
                }, {
                    transaction: transacao
                });

                const registrosArquivos = arquivosEnviados.map((arquivo, indice) => {
                    const extensao = path.extname(arquivo.originalname).toLowerCase();

                    const tipoArquivo =
                        arquivo.mimetype.startsWith('video/') ||
                        extensoesVideo.has(extensao)
                            ? 'video'
                            : 'imagem';

                    return {
                        lanceId: lance.id,
                        arquivo: `/uploads/${arquivo.filename}`,
                        tipoArquivo,
                        mimeType: arquivo.mimetype,
                        nomeOriginal: arquivo.originalname.slice(0, 255),
                        ordem: indice
                    };
                });

                await LanceArquivo.bulkCreate(registrosArquivos, {
                    transaction: transacao
                });

                await transacao.commit();

            } catch (erroBanco) {
                await transacao.rollback();
                throw erroBanco;
            }

            res.redirect('/lances');

        } catch (erro) {
            arquivosEnviados.forEach((arquivo) => {
                fs.unlink(arquivo.path, () => {});
            });

            console.error('Erro ao publicar lance:', erro);

            res.status(400).send(
                erro.message || 'Erro ao publicar lance.'
            );
        }
    });
});

module.exports = router;