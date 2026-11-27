
const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const {
    Usuario,
    Lance,
    LanceArquivo
} = require('../models/relacionamentos');

const router = express.Router();

// Configuração do armazenamento das fotos de perfil.
const pastaUploads = path.join(__dirname, '../../public/uploads');

fs.mkdirSync(pastaUploads, { recursive: true });

const armazenamento = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, pastaUploads);
    },

    filename: (req, file, callback) => {
        const extensao = path.extname(file.originalname).toLowerCase();
        const nomeArquivo = `perfil-${crypto.randomBytes(16).toString('hex')}${extensao}`;

        callback(null, nomeArquivo);
    }
});

const uploadFoto = multer({
    storage: armazenamento,
    limits: {
        fileSize: 5 * 1024 * 1024
    },
    fileFilter: (req, file, callback) => {
        if (!file.mimetype.startsWith('image/')) {
            return callback(new Error('Envie apenas arquivos de imagem.'));
        }

        callback(null, true);
    }
});

// Validação da data de nascimento.
function dataValida(data) {
    if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return false;
    }

    const [ano, mes, dia] = data.split('-').map(Number);
    const nascimento = new Date(ano, mes - 1, dia);

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return (
        nascimento.getFullYear() === ano &&
        nascimento.getMonth() === mes - 1 &&
        nascimento.getDate() === dia &&
        nascimento <= hoje
    );
}

// Prepara as publicações e mantém compatibilidade com as antigas.
function prepararPublicacoes(publicacoes) {
    return publicacoes.map((item) => {
        const lance = item.get({ plain: true });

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

// Cadastro.
router.get('/cadastro', (req, res) => {
    res.render('cadastro');
});

router.post('/cadastro', async (req, res) => {
    try {
        const {
            nome,
            email,
            senha,
            tipo,
            modalidade,
            dataNascimento
        } = req.body;

        if (
            !nome ||
            !email ||
            !senha ||
            !['atleta', 'usuario'].includes(tipo)
        ) {
            return res.status(400).send(
                'Preencha os campos corretamente.'
            );
        }

        if (senha.length < 8) {
            return res.status(400).send(
                'A senha precisa ter pelo menos 8 caracteres.'
            );
        }

        if (tipo === 'atleta') {
            if (!modalidade || !dataValida(dataNascimento)) {
                return res.status(400).send(
                    'Informe uma modalidade e uma data de nascimento válida.'
                );
            }
        }

        const emailNormalizado = email.trim().toLowerCase();

        const existente = await Usuario.findOne({
            where: {
                email: emailNormalizado
            }
        });

        if (existente) {
            return res.status(400).send(
                'Este email já está cadastrado.'
            );
        }

        const senhaHash = await bcrypt.hash(senha, 10);

        const usuario = await Usuario.create({
            nome: nome.trim(),
            email: emailNormalizado,
            senha: senhaHash,
            tipo,
            modalidade: tipo === 'atleta' ? modalidade : null,
            dataNascimento: tipo === 'atleta' ? dataNascimento : null
        });

        req.session.usuarioId = usuario.id;

        res.redirect('/');

    } catch (erro) {
        console.error('Erro no cadastro:', erro);

        res.status(500).send(
            'Erro ao realizar cadastro.'
        );
    }
});

// Login.
router.get('/login', (req, res) => {
    res.render('login');
});

router.post('/login', async (req, res) => {
    try {
        const { email, senha } = req.body;

        if (!email || !senha) {
            return res.status(400).render('login', {
                mensagemErro: 'Informe seu e-mail e sua senha.',
                emailDigitado: email || ''
            });
        }

        const usuario = await Usuario.findOne({
            where: {
                email: email.trim().toLowerCase()
            }
        });

        if (!usuario) {
            return res.status(401).render('login', {
                mensagemErro: 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.',
                emailDigitado: email
            });
        }

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha
        );

        if (!senhaCorreta) {
            return res.status(401).render('login', {
                mensagemErro: 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.',
                emailDigitado: email
            });
        }

        req.session.usuarioId = usuario.id;

        res.redirect('/');

    } catch (erro) {
        console.error('Erro no login:', erro);

        res.status(500).render('login', {
            mensagemErro: 'Ocorreu um erro ao realizar o login. Tente novamente.',
            emailDigitado: req.body.email || ''
        });
    }
});

// Logout.
router.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/');
    });
});

// Editar foto de perfil e biografia.
// Somente o usuário logado pode editar o próprio perfil.
router.post('/perfil/editar', (req, res) => {
    if (!req.session.usuarioId) {
        return res.redirect('/login');
    }

    uploadFoto.single('fotoPerfil')(req, res, async (erroUpload) => {
        if (erroUpload) {
            console.error('Erro no envio da foto:', erroUpload);

            if (req.file) {
                fs.unlink(req.file.path, () => {});
            }

            return res.status(400).send(
                erroUpload.code === 'LIMIT_FILE_SIZE'
                    ? 'A foto deve ter no máximo 5 MB.'
                    : erroUpload.message
            );
        }

        try {
            const usuario = await Usuario.findByPk(req.session.usuarioId);

            if (!usuario) {
                return res.status(404).send(
                    'Usuário não encontrado.'
                );
            }

            const bio = (req.body.bio || '').trim();

            if (bio.length > 500) {
                return res.status(400).send(
                    'A biografia deve ter no máximo 500 caracteres.'
                );
            }

            const dadosAtualizados = {
                bio: bio || null
            };

            if (req.file) {
                dadosAtualizados.fotoPerfil = `/uploads/${req.file.filename}`;
            }

            await usuario.update(dadosAtualizados);

            res.redirect(`/perfil/${usuario.id}`);

        } catch (erro) {
            console.error('Erro ao editar perfil:', erro);

            res.status(500).send(
                'Erro ao salvar as alterações do perfil.'
            );
        }
    });
});

// Perfil do próprio usuário.
router.get('/perfil', (req, res) => {
    if (!req.session.usuarioId) {
        return res.redirect('/login');
    }

    res.redirect(`/perfil/${req.session.usuarioId}`);
});

// Perfil público de qualquer usuário.
router.get('/perfil/:id', async (req, res) => {
    try {
        const usuario = await Usuario.findByPk(req.params.id, {
            attributes: [
                'id',
                'nome',
                'tipo',
                'modalidade',
                'dataNascimento',
                'bio',
                'fotoPerfil'
            ]
        });

        if (!usuario) {
            return res.status(404).send(
                'Usuário não encontrado.'
            );
        }

        const resultados = await Lance.findAll({
            where: {
                usuarioId: usuario.id
            },
            include: [
                {
                    model: LanceArquivo,
                    as: 'arquivos',
                    separate: true,
                    order: [['ordem', 'ASC']]
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        const publicacoes = prepararPublicacoes(resultados);
        const dadosUsuario = usuario.get({ plain: true });

        const idade = dadosUsuario.dataNascimento
            ? calcularIdade(dadosUsuario.dataNascimento)
            : null;

        res.render('perfil', {
            usuario: dadosUsuario,
            publicacoes,
            idade,
            ehDono: Boolean(
                req.session.usuarioId &&
                Number(req.session.usuarioId) === Number(usuario.id)
            )
        });

    } catch (erro) {
        console.error('Erro ao carregar perfil:', erro);

        res.status(500).send(
            'Erro ao carregar o perfil.'
        );
    }
});

// Calcula a idade.
function calcularIdade(dataNascimento) {
    const [ano, mes, dia] = String(dataNascimento)
        .slice(0, 10)
        .split('-')
        .map(Number);

    const hoje = new Date();

    let idade = hoje.getFullYear() - ano;

    const aindaNaoFezAniversario =
        hoje.getMonth() + 1 < mes ||
        (
            hoje.getMonth() + 1 === mes &&
            hoje.getDate() < dia
        );

    if (aindaNaoFezAniversario) {
        idade--;
    }

    return idade;
}

module.exports = router;
